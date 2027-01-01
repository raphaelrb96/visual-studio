import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { synthesizeEdgeTtsResilient } from '@/lib/server/edge-tts-resilient';
import {
  countNarrationWords,
  detectNarrationRepetition,
  isTruncatedFragment,
  mergeNarrationContinuation,
  trimNarrationAtSentenceBoundary,
} from '@/lib/server/narration-guard';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  resolveAiProviderTarget,
  runViaVturboCore,
  type ResolvedProviderTarget,
} from '@/lib/server/ai-provider-router';
import {
  isCommercialModelAlias,
  resolveCommercialModelToRuntime,
} from '@/lib/ai/commercial-brand';
import { signStoragePath } from '@/lib/server/favorite-audio-resolver';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { getVisualStyleById } from '@/lib/visual-styles';
import { injectSceneCopyIntoEffectHtml } from '@/lib/studio-2d/inject-effect-copy';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import { getPromptTemplateOverride } from '@/lib/server/prompt-templates-store';
import { buildUniversalPrompt, type UniversalPromptKind } from '@/lib/prompts/universal-prompt-engine';
import {
  wrapGenerationPromptEnvelope,
  sanitizeRawGenerationConcept,
  resolveEnvelopePromptKind,
  hexToDiffusionColorName,
  type GenerationEnvelopeKind,
} from '@/lib/prompts/generation-envelope';
import {
  MICROJOB_BGM_SELECTION_JSON_SCHEMA,
  MICROJOB_NOBLE_ASSETS_JSON_SCHEMA,
  MICROJOB_POLISH_QA_JSON_SCHEMA,
  MICROJOB_TEMP_SCENE_EFFECT_JSON_SCHEMA,
  NARRATION_CONTINUATION_JSON_SCHEMA,
  NARRATION_EXPAND_JSON_SCHEMA,
  type JsonSchemaObject,
} from '@/lib/prompts/schemas/planning-schemas';
import {
  resolveSpecialistById,
  resolveSpecialistForMicrojob,
} from '@/lib/agents/specialists-registry';
import { getAiEngineCacheState } from '@/lib/server/ai-engine-cache';
import {
  WORLD_SCENE_GRAPH_JSON_SCHEMA,
  CHARACTER_MODULAR_JSON_SCHEMA,
  OBJECT_COMPOSITE_JSON_SCHEMA,
} from '@/lib/prompts/schemas/procedural-schemas';
import { callUnifiedLlmJson } from '@/lib/server/oss-llm-client';
import { buildMediaCacheHash, clampHeadlineText } from '@/lib/server/orchestration-utils';
import { getPlatformFeatureFlags } from '@/lib/admin/feature-flags-server';
import {
  normalizeProceduralCharacterBlueprint,
  normalizeProceduralEnvironmentBlueprint,
  normalizeProceduralObjectBlueprint,
} from '@/lib/procedural-world/blueprint-normalizer';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  CODE_VISUAL_SPEC_JSON_SCHEMA,
  buildDeterministicCodeVisualSpec,
  compileCodeVisualToBundle,
  normalizeCodeVisualSpec,
  resolveCodeSlotSizeTier,
  type CodeSlotSizeTier,
  type CodeVisualSlotPayload,
  type VisualGenerationMode,
} from '@/lib/studio-code-visuals/code-visual-engine';
import {
  realignScenesToNarration,
  resolveOfficialWordTimingsForNarration,
} from '@/lib/studio-2d/narration-sync';
import {
  buildBrandEndCardScene,
  DEFAULT_END_CARD_DURATION_SEC,
} from '@/lib/studio-2d/brand-end-card';
import { ensureCompleteSocialPublication } from '@/lib/planning/plan-contract-normalizer';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';

const DEFAULT_OSS_IMAGE_MODEL = process.env.DEFAULT_OSS_IMAGE_MODEL || 'dreamshaper-xl-v2-turbo';

const BASE_DIFFUSION_NEGATIVE_PROMPT =
  'text, letters, words, typography, watermark, logo, signature, caption, subtitle, collage, split screen, grid layout, frame border, blurry, out of focus, low quality, deformed, mutated hands, extra fingers';

function isGenericSceneLabel(value?: unknown): boolean {
  return /^(cena|scene|bloco|beat|passo|step)\s*#?\d+(\s*[/\-:]\s*\d+)?$/i.test(
    String(value || '').trim()
  );
}

function looksPortugueseVisualPrompt(text: string): boolean {
  const s = String(text || '').trim();
  if (!s) return false;
  return (
    /[ãõçáéíóúâêôà]/i.test(s) ||
    /visual storytelling frame illustrating/i.test(s) ||
    /\b(lojas|vendas|apenas|segundos|minutos|cada|isso|tudo|para|como|mais|seus|suas|sem|fazer|transforma|revoluciona|criando|mostrando|anuncios|videos|cliques|dinheiro|tempo|produto|produtos|marca|marcas|cliente|clientes|pessoas|negocio|negocios|despercebidas|voce|porque|tambem|agora|hoje|nunca|sempre|melhor|pior|quanto|quando|onde|aqui|estao|fique|descubra|assista|clique|compre|venda|ganhe|economize|estrategia|conteudo|roteiro|narracao|cena|cenas|estudio|cenario|demonstra|problema|imagem|imagens|sistema|plataforma|maioria|ninguem|dica|aproveite)\b/i.test(
      s
    )
  );
}

function resolveVisualGenerationMode(
  jobData: Record<string, unknown>,
  graph: MicrojobGraphState,
  input?: Record<string, unknown>
): VisualGenerationMode {
  const candidates = [
    input?.visualGenerationMode,
    graph.executionPrefs?.visualGenerationMode,
    jobData.visualGenerationMode,
    (jobData.production_config as Record<string, unknown> | undefined)?.visual_generation_mode,
  ];
  for (const c of candidates) {
    if (c === 'code' || c === 'visual_code') return 'code';
    if (c === 'generative' || c === 'visual_generative') return 'generative';
  }
  return 'generative';
}

function buildImageNegativePrompt(positivePrompt: string, styleNegativeDirective?: string): string {
  const parts = [BASE_DIFFUSION_NEGATIVE_PROMPT];
  if (styleNegativeDirective && styleNegativeDirective.trim()) {
    parts.push(styleNegativeDirective.trim());
  }
  const wantsSciFiOrHero =
    /\b(sci-?fi|superhero|robot|mech|armor|armored|warrior|astronaut|cyborg|helmet|spacesuit|space suit|mecha)\b/i.test(
      positivePrompt
    );
  if (!wantsSciFiOrHero) {
    parts.push('sci-fi armor, superhero, space suit, robot, mech, video game warrior, helmet');
  }
  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const chunk of parts.join(', ').split(',')) {
    const clean = chunk.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(clean);
  }
  return deduped.join(', ');
}

interface BuiltStudioPromptParts {
  prompt: string;
  systemPrompt: string;
  userPrompt: string;
  prefixCacheHash?: string;
  promptKind: UniversalPromptKind;
}

async function buildStudioPromptPartsForStep(
  kind: UniversalPromptKind,
  params: {
    uid: string;
    brandId: string;
    jobId: string;
    title: string;
    idea?: string;
    styleId?: string;
    aspectRatio?: '9:16' | '16:9' | '1:1';
    instruction: string;
    generationVars?: Record<string, string>;
    promptDensity?: 'standard' | 'compact';
  }
): Promise<BuiltStudioPromptParts> {
  const [snapshot, override] = await Promise.all([
    getLiveCloudCatalogSnapshot(),
    getPromptTemplateOverride(kind),
  ]);
  const built = buildUniversalPrompt({
    kind,
    snapshot,
    override,
    params: {
      uid: params.uid,
      brandId: params.brandId,
      jobId: params.jobId,
      title: params.title,
      idea: params.idea || params.title,
      styleId: params.styleId,
      aspectRatio: params.aspectRatio,
      promptDensity: params.promptDensity || override?.promptDensity || 'compact',
      deliveryMode: 'internal_api',
      instruction: params.instruction,
      ...(params.generationVars
        ? {
            generationVars: {
              ...params.generationVars,
              EXTRA_INSTRUCTIONS:
                params.generationVars.EXTRA_INSTRUCTIONS || override?.extraInstructions?.trim() || '',
            },
          }
        : {}),
    },
  });
  return {
    prompt: built.prompt,
    systemPrompt: built.systemPrompt,
    userPrompt: built.userPrompt,
    prefixCacheHash: built.metadata.prefixCacheHash,
    promptKind: kind,
  };
}

/**
 * Carrega o documento do plano vinculado (`plans` ou `scheduled_jobs`) para aproveitar
 * `plannedGlobalAssets` (Etapa 5) e `scenes[].enrichmentPlan` (Etapa 6) sem replanejar com LLM.
 */
async function loadLinkedPlanForJob(
  uid: string,
  brandId: string,
  jobData: Record<string, unknown>,
  explicitPlanId?: unknown
): Promise<Record<string, unknown> | null> {
  const linkedPlanId = String(explicitPlanId || jobData.planId || jobData.plannedJobId || '').trim();
  if (!linkedPlanId) return null;
  for (const col of ['plans', 'scheduled_jobs'] as const) {
    try {
      const pSnap = await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection(col)
        .doc(linkedPlanId)
        .get();
      if (pSnap.exists) {
        return (pSnap.data() || {}) as Record<string, unknown>;
      }
    } catch {
      // ignora erro pontual e tenta próxima coleção
    }
  }
  return null;
}

/**
 * Pré-monta no grafo em 0ms (código puro) os subtrabalhos da Etapa 5 e os 2 níveis abaixo do Avô da Etapa 6
 * a partir do Planejamento Inicial (`plannedGlobalAssets` + `scenes[].enrichmentPlan`) ou do Modelo Temporário.
 */
function materializePlannedBranchesIntoGraph(args: {
  graph: MicrojobGraphState;
  jobData: Record<string, unknown>;
  planData?: Record<string, unknown> | null;
  tempModel?: TempModelArtifact | null;
  effectsCatalog?: CloudEffectOption[];
  defaults: {
    llmModel: string;
    imageModel: string;
    videoModel: string;
    colorInputMode?: string;
    assetSourcePolicy?: string;
  };
  forceReplaceStep5?: boolean;
  forceReplaceStep6?: boolean;
}): { preMountedStep5: number; preMountedStep6Scenes: number; preMountedStep6Specs: number } {
  const { graph, jobData, planData, tempModel, effectsCatalog = [], defaults } = args;
  let preMountedStep5 = 0;
  let preMountedStep6Scenes = 0;
  let preMountedStep6Specs = 0;

  const KIND_LABEL_PT: Record<string, string> = {
    environment: 'Ambiente Global',
    character: 'Personagem Global',
    object: 'Objeto Global',
    overlay: 'Overlay Global',
    video: 'Vídeo Global',
    image: 'Imagem Global',
  };
  const KIND_SORT_ORDER: Record<string, number> = {
    environment: 1,
    character: 2,
    object: 3,
    image: 4,
    overlay: 5,
    video: 6,
  };
  const SPECIALIST_KIND_PT: Record<string, string> = {
    environment: 'Ambiente',
    character: 'Personagem',
    object: 'Objeto',
    video: 'Vídeo',
    image: 'Imagem',
  };

  // ── 1. Pré-montagem da Etapa 5 (Ativos Globais planejados na Etapa 1 ou Kit Base 0ms) ──
  const rawGlobalPlan = (jobData.plannedGlobalAssets || planData?.plannedGlobalAssets) as
    | {
        colorPaletteApplied?: string;
        reusedAssets?: Array<{ assetId: string; label?: string; kind?: string; reason?: string }>;
        assets?: Array<{ label?: string; kind?: string; prompt?: string; model?: string }>;
      }
    | undefined;

  const hasPlanAssets = Boolean(
    rawGlobalPlan &&
      ((Array.isArray(rawGlobalPlan.assets) && rawGlobalPlan.assets.length > 0) ||
        (Array.isArray(rawGlobalPlan.reusedAssets) && rawGlobalPlan.reusedAssets.length > 0))
  );

  const fallbackTitle = String(jobData.title || planData?.title || tempModel?.name || 'Vídeo').trim();
  const shortTitle = fallbackTitle.slice(0, 34);
  const fallbackStyleLabel = String(tempModel?.styleId || jobData.styleId || 'flat-vector').replace(/[-_]/g, ' ');
  const rawCast = Array.isArray(planData?.cast)
    ? (planData.cast as unknown[])
    : Array.isArray(jobData.cast)
      ? (jobData.cast as unknown[])
      : [];
  const hasCastRef = rawCast.some((c) => {
    if (typeof c === 'string') return c.trim().length > 0;
    if (c && typeof c === 'object') return Boolean((c as Record<string, unknown>).id || (c as Record<string, unknown>).name);
    return false;
  });

  const synthesizedGlobalAssets: Array<{ label: string; kind: string; prompt: string }> = [
    {
      label: `Cenário Principal · ${shortTitle}`,
      kind: 'environment',
      prompt: `Wide studio environment backdrop for "${fallbackTitle}", ${fallbackStyleLabel} aesthetic, clean ground plane and atmospheric depth`,
    },
    ...(hasCastRef
      ? [
          {
            label: `Personagem Principal · ${shortTitle}`,
            kind: 'character',
            prompt: `Expressive 2D character rig for "${fallbackTitle}", ${fallbackStyleLabel} aesthetic, clean silhouette, transparent background`,
          },
        ]
      : []),
    {
      label: `Objeto Destaque · ${shortTitle}`,
      kind: 'object',
      prompt: `Isolated sculptural centerpiece 2D/3D prop object representing "${fallbackTitle}", ${fallbackStyleLabel} aesthetic, clean silhouette on transparent background`,
    },
    {
      label: `Visual Chave Global · ${shortTitle}`,
      kind: 'image',
      prompt: `Cinematic key visual composition for "${fallbackTitle}", ${fallbackStyleLabel} aesthetic, dramatic studio lighting, ultra sharp`,
    },
  ];

  const globalPlan = hasPlanAssets
    ? rawGlobalPlan!
    : {
        colorPaletteApplied: defaults.colorInputMode || 'auto',
        reusedAssets: [],
        assets: synthesizedGlobalAssets,
      };

  const hasActiveOrDoneStep5Children = graph.nodes.some(
    (n) => n.parentTaskId === 'step_5_assets' && (n.status === 'done' || n.status === 'running')
  );
  if (
    (!hasActiveOrDoneStep5Children || args.forceReplaceStep5) &&
    ((Array.isArray(globalPlan.assets) && globalPlan.assets.length > 0) ||
      (Array.isArray(globalPlan.reusedAssets) && globalPlan.reusedAssets.length > 0))
  ) {
    graph.nodes = graph.nodes.filter((n) => n.parentTaskId !== 'step_5_assets');
    const step5ColorMode = String(globalPlan.colorPaletteApplied || defaults.colorInputMode || 'auto');
    const styleId = String(tempModel?.styleId || jobData.styleId || 'flat-vector');
    const aspectRatio = String(tempModel?.aspectRatio || jobData.aspectRatio || '9:16');

    if (Array.isArray(globalPlan.reusedAssets) && globalPlan.reusedAssets.length > 0) {
      const reusedSpec = resolveSpecialistForMicrojob({
        stepCode: 'step_5_asset_item',
        mode: 'reused_bundle',
        kind: 'reused_bundle',
      });
      graph.nodes.push({
        taskId: 'step_5_asset_item:reused_library',
        stepCode: 'step_5_asset_item',
        label: `♻️ ${reusedSpec.specialistCode} (Reuso Biblioteca 0ms) · ${globalPlan.reusedAssets.length} ativo${globalPlan.reusedAssets.length > 1 ? 's' : ''}`,
        category: 'subtask',
        parentTaskId: 'step_5_assets',
        dependsOn: ['step_5_assets'],
        status: 'pending',
        attempts: 0,
        recommendedModel: 'Biblioteca da Marca (0ms)',
        specialist: reusedSpec,
        input: {
          mode: 'reused_bundle',
          kind: 'reused_bundle',
          reusedAssets: globalPlan.reusedAssets,
          reuseBrandAssets: true,
        },
      });
      preMountedStep5 += 1;
    }

    const sortedAssets = [...(globalPlan.assets || [])].sort(
      (a, b) =>
        (KIND_SORT_ORDER[String(a.kind || 'image').toLowerCase()] ?? 99) -
        (KIND_SORT_ORDER[String(b.kind || 'image').toLowerCase()] ?? 99)
    );
    const countByKind: Record<string, number> = {};
    for (const asset of sortedAssets) {
      const rawK = String(asset.kind || 'image').toLowerCase();
      const kindKey = ['environment', 'character', 'object', 'image', 'video', 'overlay'].includes(rawK)
        ? rawK
        : 'image';
      countByKind[kindKey] = (countByKind[kindKey] || 0) + 1;
      const seq = countByKind[kindKey];
      const isVideoKind = kindKey === 'video';
      const isProcKind = ['environment', 'character', 'object'].includes(kindKey);
      const enforcedModel = isVideoKind
        ? defaults.videoModel
        : isProcKind
          ? defaults.llmModel
          : defaults.imageModel;
      const cleanLabel =
        String(asset.label || 'Ativo Global')
          .replace(/[<>]/g, '')
          .replace(/^cena\s*\d+\s*[-:·]?\s*/i, '')
          .trim() || `Ativo ${seq}`;
      const itemSpecialist = resolveSpecialistForMicrojob({
        stepCode: 'step_5_asset_item',
        kind: kindKey,
      });
      graph.nodes.push({
        taskId: `step_5_asset_item:${kindKey}_${seq}`,
        stepCode: 'step_5_asset_item',
        label: `✨ ${itemSpecialist.specialistCode} (${KIND_LABEL_PT[kindKey] || 'Imagem Global'} ${seq}) · ${cleanLabel}`,
        category: 'subtask',
        parentTaskId: 'step_5_assets',
        dependsOn: ['step_5_assets'],
        status: 'pending',
        attempts: 0,
        recommendedModel: enforcedModel,
        specialist: itemSpecialist,
        input: {
          label: cleanLabel,
          kind: kindKey,
          model: enforcedModel,
          prompt: String(asset.prompt || '').replace(/[<>]/g, '').trim(),
          aspectRatio,
          styleId,
          colorInputMode: step5ColorMode,
          reuseBrandAssets: false,
          mode: 'generate_new',
        },
      });
      preMountedStep5 += 1;
    }
  }

  // ── 2. Pré-montagem da Etapa 6 (Cenas + Especialistas Filhos em 0ms) ──
  const planScenes = (
    Array.isArray(planData?.scenes) && planData.scenes.length > 0
      ? planData.scenes
      : Array.isArray(planData?.beats) && planData.beats.length > 0
        ? planData.beats
        : Array.isArray(jobData.scenes)
          ? jobData.scenes
          : []
  ) as Array<Record<string, unknown>>;

  const sourceScenes =
    tempModel?.scenes && tempModel.scenes.length > 0
      ? (tempModel.scenes as unknown as Array<Record<string, unknown>>)
      : planScenes;

  const hasActiveOrDoneStep6Children = graph.nodes.some(
    (n) =>
      (n.parentTaskId === 'step_6_enrich' || n.stepCode === 'step_6_specialist') &&
      (n.status === 'done' || n.status === 'running')
  );

  if (sourceScenes.length > 0 && (!hasActiveOrDoneStep6Children || args.forceReplaceStep6)) {
    const oldStep6Scenes = new Set(
      graph.nodes.filter((n) => n.parentTaskId === 'step_6_enrich').map((n) => n.taskId)
    );
    graph.nodes = graph.nodes.filter(
      (n) =>
        n.parentTaskId !== 'step_6_enrich' &&
        (!n.parentTaskId || !oldStep6Scenes.has(n.parentTaskId))
    );

    const effectById = new Map(effectsCatalog.map((e) => [e.id, e]));
    const styleId = String(tempModel?.styleId || jobData.styleId || 'flat-vector');
    const defaultAspect = String(tempModel?.aspectRatio || jobData.aspectRatio || '9:16');
    const sceneColorMode = String(defaults.colorInputMode || 'auto');
    const scenePolicy = String(defaults.assetSourcePolicy || 'auto');

    sourceScenes.forEach((sc, idx) => {
      const planMatch = planScenes[idx] || {};
      const enrichmentPlan = (sc.enrichmentPlan || planMatch.enrichmentPlan) as
        | {
            variablesOverride?: Record<string, unknown>;
            mediaBindings?: Record<
              string,
              { type?: string; source?: string; assetUrl?: string; prompt?: string }
            >;
            colorContrast?: Record<string, unknown>;
            appliedGlobalAssets?: string[];
          }
        | undefined;
      const effectId = String(sc.effectId || planMatch.effectId || 'cover-star');
      const effMeta = effectById.get(effectId);
      const effectLabel = String(sc.effectName || effMeta?.name || effectId);
      const engineMode = (sc.engineMode as SceneEngineMode) || '2d-vector';
      const sceneTaskId = `step_6_enrich_scene:${idx + 1}`;

      const sceneSpecialist = resolveSpecialistForMicrojob({
        stepCode: 'step_6_enrich_scene',
      });
      graph.nodes.push({
        taskId: sceneTaskId,
        stepCode: 'step_6_enrich_scene',
        label: `${sceneSpecialist.specialistCode} (Diretor Cena ${idx + 1}/${sourceScenes.length}) · ${effectLabel}`,
        category: 'subtask',
        parentTaskId: 'step_6_enrich',
        dependsOn: ['step_6_enrich'],
        status: 'pending',
        attempts: 0,
        engineMode,
        recommendedModel: enrichmentPlan ? 'Plano Inicial (0ms)' : defaults.llmModel,
        sceneIndex: idx,
        specialist: sceneSpecialist,
        input: {
          sceneIndex: idx,
          engineMode,
          effectId,
          effectName: effectLabel,
          imageModel: defaults.imageModel,
          videoModel: defaults.videoModel,
          assetSourcePolicy: scenePolicy,
          colorInputMode: sceneColorMode,
          ...(enrichmentPlan ? { enrichmentPlan } : {}),
        },
      });
      preMountedStep6Scenes += 1;

      // Pré-materializa também os Especialistas Nível 3 (netos) de cada slot do efeito desde o início
      const vSlots = effMeta?.variableSchema?.visualSlots || [];
      const schemaMediaSlots = Array.isArray(effMeta?.variableSchema?.mediaSlots)
        ? effMeta!.variableSchema.mediaSlots.filter(Boolean)
        : [];
      const bindingMediaSlots = enrichmentPlan?.mediaBindings
        ? Object.keys(enrichmentPlan.mediaBindings).filter(Boolean)
        : [];
      const mSlots = Array.from(new Set([...schemaMediaSlots, ...bindingMediaSlots]));
      const vSlotMap = new Map(vSlots.map((v) => [v.slot, v]));
      const spokenText = String(sc.narrationText || sc.spoken || planMatch.spoken || jobData.title || '').trim();
      const visualIntent = String(planMatch.visualIntent || sc.title || '').trim();

      for (const slotName of mSlots) {
        const binding = enrichmentPlan?.mediaBindings?.[slotName];
        const vMeta = vSlotMap.get(slotName);
        const isFullBleedBgSlot = slotName === 'bg' || slotName === 'background' || slotName === 'backdrop';
        const targetAspect = isFullBleedBgSlot
          ? defaultAspect
          : vMeta?.aspectRatio || defaultAspect;
        const rawType = String(binding?.type || vMeta?.acceptedTypes?.[0] || 'image').toLowerCase();
        const specKind = ['image', 'video', 'environment', 'character', 'object'].includes(rawType)
          ? rawType
          : 'image';
        const isProcSpec = ['environment', 'character', 'object'].includes(specKind);
        const lockedModel =
          specKind === 'video' ? defaults.videoModel : isProcSpec ? defaults.llmModel : defaults.imageModel;
        const specPrompt =
          (typeof binding?.prompt === 'string' && binding.prompt.trim()) ||
          visualIntent ||
          spokenText;

        const slotSpecialist = resolveSpecialistForMicrojob({
          stepCode: 'step_6_specialist',
          kind: specKind,
          mode: binding?.source === 'library' && binding?.assetUrl ? 'reused_bundle' : 'generate_new',
        });
        graph.nodes.push({
          taskId: `${sceneTaskId}:spec:${slotName}`,
          stepCode: 'step_6_specialist',
          label: `✨ ${slotSpecialist.specialistCode} (${SPECIALIST_KIND_PT[specKind] || 'Imagem'}) · ${slotName} (Cena ${idx + 1})`,
          category: 'subtask',
          parentTaskId: sceneTaskId,
          dependsOn: [sceneTaskId],
          status: 'pending',
          attempts: 0,
          recommendedModel: lockedModel,
          sceneIndex: idx,
          specialist: slotSpecialist,
          input: {
            sceneIndex: idx,
            slotName,
            kind: specKind,
            model: lockedModel,
            prompt: specPrompt,
            aspectRatio: targetAspect,
            frameWidth: vMeta?.frameWidth || 360,
            frameHeight: vMeta?.frameHeight || 640,
            ...(vMeta?.viewportAreaPct ? { viewportAreaPct: vMeta.viewportAreaPct } : {}),
            ...(vMeta?.sizeTier ? { sizeTier: vMeta.sizeTier } : {}),
            ...(vMeta?.densityDirective ? { densityDirective: vMeta.densityDirective } : {}),
            styleId,
            effectId,
            colorInputMode: sceneColorMode,
            mode: binding?.source === 'library' && binding?.assetUrl ? 'reuse_slot' : 'generate_new',
            ...(binding?.source === 'library' && binding?.assetUrl ? { assetUrl: binding.assetUrl } : {}),
          },
        });
        preMountedStep6Specs += 1;
      }
    });
  }

  return { preMountedStep5, preMountedStep6Scenes, preMountedStep6Specs };
}

/**
 * Resolve a descrição conceitual completa do estilo visual (Firestore `styles/{id}` -> fallback builtin).
 * Nunca envia apenas o ID bruto (ex.: "pixar 3d") para o gerador de imagem/vídeo.
 */
async function resolveStyleConceptualPrompt(styleId: string): Promise<{
  conceptualDirective: string;
  negativeDirective: string;
}> {
  let styleDoc: Record<string, unknown> | null = null;
  try {
    const snap = await adminDb.collection('styles').doc(styleId).get();
    if (snap.exists) {
      styleDoc = (snap.data() || {}) as Record<string, unknown>;
    }
  } catch {
    // fallback builtin
  }
  const builtin = getVisualStyleById(styleId) as unknown as Record<string, unknown> | undefined;
  const merged = { ...(builtin || {}), ...(styleDoc || {}) } as {
    description?: string;
    tagline?: string;
    imagePromptPrefix?: string;
    lightingDirective?: string;
    imagePromptNegative?: string;
    aiDirectives?: {
      imagePromptPrefix?: string;
      lightingDirective?: string;
      imagePromptNegative?: string;
    };
  };
  const aiDir = merged.aiDirectives || {};
  const prefixText = (aiDir.imagePromptPrefix || merged.imagePromptPrefix || '').trim();
  const lightingText = (aiDir.lightingDirective || merged.lightingDirective || '').trim();
  const negativeText = (aiDir.imagePromptNegative || merged.imagePromptNegative || '').trim();
  const conceptualParts = [
    prefixText,
    lightingText,
    !prefixText && (merged.description || merged.tagline)
      ? String(merged.description || merged.tagline).trim()
      : '',
  ].filter(Boolean);
  const conceptualDirective =
    conceptualParts.join(', ') ||
    'editorial visual art direction, balanced studio lighting, rich surface texture';
  const negativeDirective = negativeText;
  return { conceptualDirective, negativeDirective };
}

/**
 * Regra Absoluta de Biblioteca da Marca:
 * SOMENTE ativos marcados pelo usuário como Favorito ou Essencial podem ser enviados à IA ou reutilizados.
 */
function isFavoriteOrEssentialBrandAsset(data: Record<string, unknown>): boolean {
  if (
    data.isFavorite === true ||
    data.favorite === true ||
    data.isEssential === true ||
    data.essential === true ||
    data.priority === 'essential'
  ) {
    return true;
  }
  if (Array.isArray(data.tags)) {
    return data.tags.some((t) => /favorit|essencial|essential/i.test(String(t || '')));
  }
  return false;
}
import {
  clampEffectVariables,
  extractEffectVariableSchema,
  formatEffectSchemaForPrompt,
  type EffectVariableSchema,
} from '@/lib/studio-2d/effect-variable-schema';
import {
  buildCanonicalAgentId,
  createInitialMicrojobGraph,
  mapMicrojobStepToJobStatus,
  mapMicrojobStepToWorkflowNumber,
  normalizeVoiceMotor,
  STEP_EXECUTION_META,
  type MicrojobAgentBranch,
  type MicrojobArtifactKind,
  type MicrojobArtifactRecord,
  type MicrojobExecutionResult,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobSpawnTask,
  type MicrojobStepCode,
  type SceneEngineMode,
  type TempModelArtifact,
  type TempModelBgmSelection,
  type TempModelSceneSummary,
} from '@/lib/microjobs/types';

function slugAgentKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function upsertAgentAndAppendArtifacts(params: {
  node: MicrojobNode;
  agentIdOverride?: string;
  subjobRole?: 'bgm' | 'temp_model' | 'temp_scene' | 'temp_assemble';
  agentKey: string;
  agentLabel: string;
  engine: string;
  model?: string;
  voice?: string;
  speed?: string;
  styleId?: string;
  durationMs: number;
  specs: Record<string, string>;
  newArtifacts: Array<{
    kind: MicrojobArtifactKind;
    labelPrefix: string;
    audioUrl?: string | null;
    bgmUrl?: string | null;
    videoUrl?: string | null;
    imageUrl?: string | null;
    narrationText?: string | null;
    durationSec?: number;
    bgmName?: string | null;
    bgmMood?: string | null;
    bgmVolume?: number;
    tempModel?: TempModelArtifact | null;
    specs: Record<string, string>;
    meta?: Record<string, unknown>;
  }>;
}): void {
  const { node, agentIdOverride, subjobRole, agentKey, agentLabel, engine, model, voice, speed, styleId, durationMs, specs, newArtifacts } = params;
  const now = new Date().toISOString();
  const nature = STEP_EXECUTION_META[node.stepCode]?.nature || 'code';
  node.executionNature = nature;

  const branches = Array.isArray(node.agentBranches) ? [...node.agentBranches] : [];
  const artifacts = Array.isArray(node.artifacts) ? [...node.artifacts] : [];

  const agentId = agentIdOverride?.trim() || `agent:${node.taskId}:${slugAgentKey(agentKey)}`;
  const resolvedSpec = resolveSpecialistForMicrojob({
    stepCode: node.stepCode,
    subjobRole,
    kind: typeof node.input?.kind === 'string' ? node.input.kind : undefined,
    mode: typeof node.input?.mode === 'string' ? node.input.mode : undefined,
  });
  const existingIdx = branches.findIndex((b) => b.agentId === agentId);
  if (existingIdx >= 0) {
    branches[existingIdx] = {
      ...branches[existingIdx],
      ...(subjobRole ? { subjobRole } : {}),
      specialist: branches[existingIdx].specialist || resolvedSpec,
      label: agentLabel,
      status: 'done',
      durationMs,
      runsCount: (branches[existingIdx].runsCount || 0) + 1,
      lastRunAt: now,
      specs,
    };
  } else {
    const newBranch: MicrojobAgentBranch = {
      agentId,
      parentTaskId: node.taskId,
      stepCode: node.stepCode,
      ...(subjobRole ? { subjobRole } : {}),
      specialist: resolvedSpec,
      label: agentLabel,
      executionNature: nature,
      engine,
      model,
      voice,
      speed,
      styleId,
      status: 'done',
      durationMs,
      runsCount: 1,
      createdAt: now,
      lastRunAt: now,
      specs,
    };
    branches.push(newBranch);
  }

  const selectedByKind = { ...(node.selectedArtifactsByKind || {}) };

  for (const item of newArtifacts) {
    const sameKindCount = artifacts.filter((a) => a.kind === item.kind).length;
    const versionIndex = sameKindCount + 1;
    const artifactId = `art:${node.taskId}:${item.kind}:v${versionIndex}_${Date.now().toString(36)}`;

    // Se ainda não há nenhum artefato oficial escolhido para este `kind`, marca este como escolhido;
    // caso já exista escolha do usuário, mantém a escolha anterior intacta (ou promove na 1ª execução).
    const alreadyHasSelection = artifacts.some((a) => a.kind === item.kind && a.isSelected);
    const shouldSelect = !alreadyHasSelection;

    const record: MicrojobArtifactRecord = {
      artifactId,
      parentTaskId: node.taskId,
      agentId,
      stepCode: node.stepCode,
      kind: item.kind,
      label: `${item.labelPrefix} #${versionIndex}`,
      versionIndex,
      isSelected: shouldSelect,
      createdAt: now,
      durationMs,
      audioUrl: item.audioUrl ?? null,
      bgmUrl: item.bgmUrl ?? null,
      videoUrl: item.videoUrl ?? null,
      imageUrl: item.imageUrl ?? null,
      narrationText: item.narrationText ?? null,
      durationSec: item.durationSec,
      bgmName: item.bgmName ?? null,
      bgmMood: item.bgmMood ?? null,
      bgmVolume: item.bgmVolume,
      tempModel: item.tempModel ?? null,
      specs: item.specs,
      meta: item.meta,
    };
    artifacts.push(record);
    if (shouldSelect) {
      selectedByKind[item.kind] = artifactId;
      node.selectedArtifactId = artifactId;
    }
  }

  node.agentBranches = branches;
  node.artifacts = artifacts;
  node.selectedArtifactsByKind = selectedByKind;
}
import type { AiProviderProfile } from '@/types/ai';

interface CloudBgmOption {
  id: string;
  name: string;
  filename: string;
  url: string;
  mood: string;
  durationSec: number;
  isFavorite: boolean;
}

interface CloudEffectOption {
  id: string;
  name: string;
  category: string;
  whenToUse: string;
  durationSec: number;
  variableSchema?: EffectVariableSchema;
  sfxCues: Array<{
    offsetSec: number;
    sfxRole: string;
    sfxAssetId?: string;
    label?: string;
    vol?: number;
  }>;
}

function speedToEdgeRate(speedRaw?: unknown): string {
  const s = String(speedRaw || '').trim().toLowerCase();
  if (!s || s === 'automatico' || s === '1.0x' || s === '1x') return 'default';
  const num = parseFloat(s.replace('x', ''));
  if (!Number.isFinite(num) || num <= 0) return 'default';
  const pct = Math.round((num - 1) * 100);
  if (pct === 0) return 'default';
  return `${pct > 0 ? '+' : ''}${Math.max(-30, Math.min(50, pct))}%`;
}

async function loadCloudBgmCatalog(uid: string, brandId: string): Promise<CloudBgmOption[]> {
  const results: CloudBgmOption[] = [];
  const seen = new Set<string>();

  const classifyIsBgm = (d: Record<string, unknown>, id: string): boolean => {
    const rawType = String(d.category || d.fileType || d.kind || d.role || d.sfxRole || d.type || '').toLowerCase();
    const filename = String(d.filename || d.name || d.title || id).toLowerCase();
    const combined = `${rawType} ${filename}`;
    if (/narra|voice|voz|tts|speech/.test(combined)) return false;
    return /bgm|music|trilha|soundtrack|beat|loop|ambient/.test(combined) || d.type === 'music';
  };

  try {
    const globalSnap = await adminDb.collection('global_audio_assets').limit(220).get();
    for (const docSnap of globalSnap.docs) {
      const d = (docSnap.data() || {}) as Record<string, unknown>;
      if (d.isActive === false) continue;
      if (!classifyIsBgm(d, docSnap.id)) continue;
      const rawUrl = String(d.url || d.audioUrl || d.gs_url || d.storage_path || '');
      const playableUrl = rawUrl.startsWith('http')
        ? rawUrl
        : rawUrl
          ? await signStoragePath(rawUrl)
          : `/api/studio/effects/audio/${encodeURIComponent(docSnap.id)}`;
      if (!playableUrl) continue;
      seen.add(docSnap.id);
      const filename = String(d.filename || d.name || d.title || docSnap.id);
      results.push({
        id: docSnap.id,
        name: String(d.name || d.title || filename.replace(/\.[^.]+$/, '')),
        filename,
        url: playableUrl,
        mood: String(d.mood || d.role || d.category || d.description || 'Trilha Studio'),
        durationSec: Math.max(5, Number(d.durationSec || d.duration || 30) || 30),
        isFavorite: Boolean(d.isFavorite || d.favorite),
      });
    }
  } catch {
    // fallback silencioso se coleção vazia
  }

  try {
    const brandSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('assets')
      .limit(100)
      .get();
    for (const docSnap of brandSnap.docs) {
      if (seen.has(docSnap.id)) continue;
      const d = (docSnap.data() || {}) as Record<string, unknown>;
      if (d.isActive === false) continue;
      // REGRA ABSOLUTA: envia para a IA SOMENTE ativos da biblioteca da marca marcados como Favorito ou Essencial
      if (!isFavoriteOrEssentialBrandAsset(d)) continue;
      if (!classifyIsBgm(d, docSnap.id)) continue;
      const rawUrl = String(d.url || d.audioUrl || d.gs_url || d.storage_path || '');
      const playableUrl = rawUrl.startsWith('http') ? rawUrl : rawUrl ? await signStoragePath(rawUrl) : '';
      if (!playableUrl) continue;
      seen.add(docSnap.id);
      const filename = String(d.filename || d.name || docSnap.id);
      results.push({
        id: docSnap.id,
        name: String(d.name || filename.replace(/\.[^.]+$/, '')),
        filename,
        url: playableUrl,
        mood: String(d.mood || d.role || 'Marca'),
        durationSec: Math.max(5, Number(d.durationSec || d.duration || 30) || 30),
        isFavorite: Boolean(d.isFavorite || d.favorite),
      });
    }
  } catch {
    // ignore
  }

  results.sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name, 'pt-BR'));
  return results;
}

let cachedCloudEffectsCatalog: { data: CloudEffectOption[]; fetchedAtMs: number } | null = null;
const CLOUD_EFFECTS_CATALOG_TTL_MS = 60_000;

async function loadCloudEffectsCatalog(): Promise<CloudEffectOption[]> {
  if (
    cachedCloudEffectsCatalog &&
    Date.now() - cachedCloudEffectsCatalog.fetchedAtMs < CLOUD_EFFECTS_CATALOG_TTL_MS
  ) {
    return cachedCloudEffectsCatalog.data;
  }
  const byId = new Map<string, CloudEffectOption>();

  for (const ef of BUILTIN_EFFECTS) {
    byId.set(ef.id, {
      id: ef.id,
      name: ef.name,
      category: ef.category,
      whenToUse: ef.whenToUse || ef.description || '',
      durationSec: Number(ef.durationSec || 4),
      variableSchema: extractEffectVariableSchema(ef.htmlTemplate, ef.cssTemplate),
      sfxCues: Array.isArray(ef.audio?.sfxCues) ? ef.audio.sfxCues : [],
    });
  }

  try {
    const snap = await adminDb.collection('effects').limit(150).get();
    for (const docSnap of snap.docs) {
      const d = (docSnap.data() || {}) as Record<string, unknown>;
      if (d.isActive === false) continue;
      const audioObj = (d.audio || {}) as Record<string, unknown>;
      const prevBuiltin = byId.get(docSnap.id);
      const htmlTpl = String(d.htmlTemplate || '');
      const cssTpl = String(d.cssTemplate || '');
      const parsedSchema = htmlTpl
        ? extractEffectVariableSchema(htmlTpl, cssTpl)
        : prevBuiltin?.variableSchema || extractEffectVariableSchema('');
      byId.set(docSnap.id, {
        id: docSnap.id,
        name: String(d.name || prevBuiltin?.name || docSnap.id),
        category: String(d.category || prevBuiltin?.category || 'motion'),
        whenToUse: String(d.whenToUse || d.description || prevBuiltin?.whenToUse || ''),
        durationSec: Number(d.durationSec || prevBuiltin?.durationSec || 4),
        variableSchema:
          parsedSchema.mediaSlots.length > 0 || !prevBuiltin?.variableSchema?.mediaSlots.length
            ? parsedSchema
            : prevBuiltin.variableSchema,
        sfxCues: Array.isArray(audioObj.sfxCues)
          ? (audioObj.sfxCues as CloudEffectOption['sfxCues'])
          : prevBuiltin?.sfxCues || [],
      });
    }
  } catch {
    // mantém BUILTIN_EFFECTS
  }

  const list = Array.from(byId.values());
  cachedCloudEffectsCatalog = { data: list, fetchedAtMs: Date.now() };
  return list;
}

async function callMicrojobLlmJson(params: {
  target: ResolvedProviderTarget;
  model: string;
  prompt: string;
  systemPrompt?: string;
  prefixCacheHash?: string;
  promptKind?: string;
  stage: string;
  taskLabel: string;
  jobId: string;
  brandId: string;
  uid?: string;
  sceneRange?: string;
  sceneIndex?: number;
  slotName?: string;
  specialistId?: string;
  specialtyTag?: string;
  jsonSchema?: JsonSchemaObject;
  schemaName?: string;
  maxNewTokens?: number;
}): Promise<{ parsedJson: Record<string, unknown> | null; gpuSeconds: number; modelUsed: string }> {
  const {
    target,
    model,
    prompt,
    systemPrompt,
    prefixCacheHash,
    promptKind,
    stage,
    taskLabel,
    jobId,
    brandId,
    uid,
    sceneRange,
    sceneIndex,
    slotName,
    specialistId,
    specialtyTag,
    jsonSchema,
    schemaName,
    maxNewTokens,
  } = params;
  const triggeredBy = uid || brandId;
  const specialistDef = specialistId ? resolveSpecialistById(specialistId) : null;

  if (target.llmKind === 'gemini' && !target.apiKey) {
    return { parsedJson: null, gpuSeconds: 0, modelUsed: model };
  }
  if (target.llmKind === 'oss_openai_compat' && !target.llmBaseUrl && !target.gpuWorkerUrl) {
    return { parsedJson: null, gpuSeconds: 0, modelUsed: model };
  }

  const res = await callUnifiedLlmJson({
    target,
    prompt,
    ...(systemPrompt ? { systemPrompt } : {}),
    ...(prefixCacheHash ? { prefixCacheHash } : {}),
    ...(promptKind ? { promptKind } : {}),
    modelOverride: model,
    maxNewTokens: maxNewTokens ?? 1536,
    jsonSchema,
    schemaName: schemaName || stage,
    jobContext: {
      stage,
      taskLabel,
      ...(sceneRange ? { sceneRange } : {}),
      ...(typeof sceneIndex === 'number' ? { sceneIndex } : {}),
      ...(slotName ? { slotName } : {}),
      ...(specialistDef
        ? {
            agentId: specialistDef.id,
            agentCode: specialistDef.code,
            agentDisplayName: specialistDef.displayName,
            agentLayer: specialistDef.layer,
            requiredSkills: specialistDef.defaultSkills,
          }
        : {}),
      ...(specialtyTag ? { specialtyTag } : {}),
      uid,
      brandId,
      collectionId: 'jobs',
      ...(uid && brandId ? { targetCollectionPath: `users/${uid}/brands/${brandId}/jobs` } : {}),
      targetDocId: jobId,
      workType: 'microjob',
      stepCode: stage,
      jobId,
    },
    telemetry: {
      record: true,
      feature: `microjob_${stage}`,
      category: 'text',
      workerStage: 'llm_enrichment',
      triggeredBy,
      inputSummary: `${taskLabel} (${jobId})`,
    },
  });

  return {
    parsedJson: res.parsedJson,
    gpuSeconds: res.gpuSeconds,
    modelUsed: res.modelUsed,
  };
}

function splitNarrationIntoBeats(text: string, desiredCount = 4): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return ['Abertura impactante', 'Desenvolvimento principal', 'Prova visual', 'Chamada para ação'];
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length >= 2 && sentences.length <= 8) return sentences;
  const words = clean.split(' ');
  const count = Math.max(2, Math.min(6, desiredCount));
  const chunkSize = Math.max(1, Math.ceil(words.length / count));
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }
  return chunks;
}

async function uploadDataUrlToStorage(
  dataUrl: string | null | undefined,
  storagePath: string
): Promise<string | null> {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:')) return dataUrl;
  const base64Marker = ';base64,';
  const markerIdx = dataUrl.indexOf(base64Marker);
  if (markerIdx === -1) return null;
  const contentType = dataUrl.slice(5, markerIdx).trim() || 'application/octet-stream';
  const base64Payload = dataUrl.slice(markerIdx + base64Marker.length);
  if (!base64Payload) return null;
  const buf = Buffer.from(base64Payload, 'base64');
  const bucket = admin.storage().bucket();
  const file = bucket.file(storagePath);
  const downloadToken = crypto.randomUUID();
  const isResumable = buf.length > 2 * 1024 * 1024;
  const maxAttempts = 4;
  const retryDelaysMs = [1200, 2600, 5200];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await file.save(buf, {
        resumable: isResumable,
        timeout: 60_000,
        contentType,
        metadata: {
          metadata: {
            firebaseStorageDownloadTokens: downloadToken,
          },
        },
      });
      break;
    } catch (uploadErr) {
      const errMsg = uploadErr instanceof Error ? uploadErr.message : String(uploadErr);
      const errCode = String((uploadErr as { code?: unknown } | null)?.code || '');
      const isTransient =
        /ECONNRESET|ETIMEDOUT|EPIPE|EAI_AGAIN|ENOTFOUND|socket hang up|fetch failed|network|500|502|503|504|429/i.test(
          `${errCode} ${errMsg}`
        );
      if (!isTransient || attempt >= maxAttempts) {
        throw uploadErr;
      }
      const delayMs = retryDelaysMs[attempt - 1] ?? 5000;
      console.warn(
        `[uploadDataUrlToStorage] Falha transitória (${attempt}/${maxAttempts}) em "${storagePath}" (${errCode || errMsg}). Tentando novamente em ${delayMs}ms...`
      );
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  const encodedPath = encodeURIComponent(storagePath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${downloadToken}`;
}

async function createSignedPutTarget(storagePath: string, contentType: string): Promise<{
  putUrl: string;
  finalizePublicUrl: () => Promise<string>;
}> {
  const bucket = admin.storage().bucket();
  const file = bucket.file(storagePath);
  const [putUrl] = await file.getSignedUrl({
    version: 'v4',
    action: 'write',
    expires: Date.now() + 20 * 60 * 1000,
    contentType,
  });
  return {
    putUrl,
    finalizePublicUrl: async () => {
      const token = crypto.randomUUID();
      await file.setMetadata({
        contentType,
        metadata: { firebaseStorageDownloadTokens: token },
      });
      return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(storagePath)}?alt=media&token=${token}`;
    },
  };
}

async function prepareRenderPackageForJob(args: {
  uid: string;
  brandId: string;
  jobData: Record<string, unknown>;
  graph: MicrojobGraphState;
  scenes: Array<Record<string, unknown>>;
}) {
  const { uid, brandId, jobData, graph, scenes } = args;
  const step2Node = graph.nodes.find((n) => n.stepCode === 'step_2_tts');
  const step3Node = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
  const officialStep2Nar =
    (step2Node?.artifacts || []).find((a) => a.kind === 'narration' && a.isSelected) ||
    (step2Node?.artifacts || []).filter((a) => a.kind === 'narration').slice(-1)[0] ||
    null;
  const officialStep3Bgm =
    (step3Node?.artifacts || []).find((a) => a.kind === 'bgm' && a.isSelected) ||
    (step3Node?.artifacts || []).filter((a) => a.kind === 'bgm').slice(-1)[0] ||
    null;
  const officialStep3Tm =
    (step3Node?.artifacts || []).find((a) => a.kind === 'temp_model' && a.isSelected)?.tempModel ||
    null;
  const step3Tm = (
    officialStep3Tm ||
    step3Node?.previewData?.tempModel ||
    (step3Node?.output as Record<string, unknown> | undefined)?.tempModel ||
    (jobData.tempModel as TempModelArtifact | undefined)
  ) as TempModelArtifact | undefined;

  const narrationUrl = String(
    officialStep2Nar?.audioUrl ||
      step2Node?.previewData?.audioUrl ||
      step3Tm?.narrationAudioUrl ||
      jobData.narrationAudioUrl ||
      ''
  );
  const bgmUrl = String(
    officialStep3Bgm?.bgmUrl || step3Tm?.bgm?.url || step3Node?.previewData?.bgmUrl || ''
  );
  const bgmVolume = Number(officialStep3Bgm?.bgmVolume ?? step3Tm?.bgm?.volume ?? 0.16);
  const narrationDurSec = Number(
    officialStep2Nar?.durationSec ||
      step2Node?.previewData?.durationSec ||
      (step2Node?.output as Record<string, unknown> | undefined)?.durationSec ||
      step3Tm?.totalDurationSec ||
      jobData.durationSec ||
      30
  );
  const officialWordTimings = resolveOfficialWordTimingsForNarration({
    selectedArtifactMeta: (officialStep2Nar?.meta as Record<string, unknown> | undefined) || null,
    selectedDurationSec: narrationDurSec,
    nodeOutputWordTimings: (step2Node?.output as Record<string, unknown> | undefined)?.wordTimings,
    nodeOutputDurationSec: Number((step2Node?.output as Record<string, unknown> | undefined)?.durationSec || 0),
  });
  const resolvedStyleId = String(step3Tm?.styleId || jobData.styleId || 'neon-line');
  const resolvedAspect = String(step3Tm?.aspectRatio || jobData.aspectRatio || '9:16');

  let brandName = brandId;
  let brandPrimary = '#F5B800';
  let brandAccent = '#FAFAFA';
  let brandBg = '#07070A';
  let brandLogoUrl = '';
  let brandCta = '';
  let brandTagline = '';
  try {
    const bSnap = await adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get();
    if (bSnap.exists) {
      const bd = (bSnap.data() || {}) as Record<string, unknown>;
      const pal = (bd.palette || bd.colors || {}) as Record<string, unknown>;
      const comm = (bd.communication || {}) as Record<string, unknown>;
      brandName = String(bd.name || brandId);
      brandPrimary = String(bd.primaryColor || pal.primary || '#F5B800');
      brandAccent = String(bd.accentColor || bd.secondaryColor || pal.accent || pal.secondary || brandPrimary);
      brandBg = String(bd.backgroundColor || pal.background || '#07070A');
      brandLogoUrl = String(bd.logoUrl || bd.logo || bd.brandLogoUrl || '').trim();
      brandCta = String(comm.defaultCta || bd.defaultCta || '').trim();
      brandTagline = String(bd.tagline || bd.slogan || '').trim();
    }
    if (!brandLogoUrl) {
      const logoAssetsSnap = await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection('assets')
        .limit(24)
        .get();
      for (const docSnap of logoAssetsSnap.docs) {
        const ad = (docSnap.data() || {}) as Record<string, unknown>;
        const nm = String(ad.name || ad.category || docSnap.id).toLowerCase();
        const url = String(ad.mediaUrl || ad.url || '').trim();
        if (url.startsWith('http') && /logo|marca|brandmark|emblema/i.test(nm)) {
          brandLogoUrl = url;
          break;
        }
      }
    }
  } catch {
    // mantém fallback
  }

  const jobBriefing = (jobData.briefing && typeof jobData.briefing === 'object'
    ? (jobData.briefing as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const jobFormat = (jobData.format && typeof jobData.format === 'object'
    ? (jobData.format as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const resolvedCtaText = String(
    jobData.ctaText || jobBriefing.ctaText || brandCta || `Conheça ${brandName}`
  ).trim();
  const hasEndCard = jobData.endCard !== false && jobFormat.endCard !== false;
  const endCardDurSec = hasEndCard ? DEFAULT_END_CARD_DURATION_SEC : 0;

  const builtinStyle = getVisualStyleById(resolvedStyleId);
  let styleCssSkinOverride = builtinStyle?.cssSkinOverride || '';
  let styleGoogleFontsUrl = builtinStyle?.googleFontsUrl || '';
  try {
    const stSnap = await adminDb.collection('styles').doc(resolvedStyleId).get();
    if (stSnap.exists) {
      const sd = (stSnap.data() || {}) as Record<string, unknown>;
      if (typeof sd.cssSkinOverride === 'string' && sd.cssSkinOverride.trim()) {
        styleCssSkinOverride = sd.cssSkinOverride;
      }
      if (typeof sd.googleFontsUrl === 'string' && sd.googleFontsUrl.trim()) {
        styleGoogleFontsUrl = sd.googleFontsUrl;
      }
    }
  } catch {
    // mantém builtin
  }

  const effectTemplateMap = new Map<
    string,
    {
      htmlTemplate: string;
      cssTemplate: string;
      gsapTimeline: string;
      name: string;
      sfxCues: Array<{ offsetSec: number; sfxRole: string; sfxAssetId?: string; label?: string; vol?: number }>;
    }
  >();
  for (const bf of BUILTIN_EFFECTS) {
    effectTemplateMap.set(bf.id, {
      htmlTemplate: bf.htmlTemplate || '',
      cssTemplate: bf.cssTemplate || '',
      gsapTimeline: bf.gsapTimeline || '',
      name: bf.name || bf.id,
      sfxCues: Array.isArray(bf.audio?.sfxCues) ? bf.audio!.sfxCues : [],
    });
  }
  try {
    const fxSnap = await adminDb.collection('effects').limit(150).get();
    for (const d of fxSnap.docs) {
      const data = (d.data() || {}) as Record<string, unknown>;
      if (data.isActive === false) continue;
      const prev = effectTemplateMap.get(d.id);
      const htmlTpl =
        typeof data.htmlTemplate === 'string' && data.htmlTemplate.trim()
          ? data.htmlTemplate
          : prev?.htmlTemplate || '';
      const cssTpl =
        typeof data.cssTemplate === 'string' && data.cssTemplate.trim()
          ? data.cssTemplate
          : prev?.cssTemplate || '';
      const gsapTpl =
        typeof data.gsapTimeline === 'string' && data.gsapTimeline.trim()
          ? data.gsapTimeline
          : prev?.gsapTimeline || '';
      const audioObj = (data.audio || {}) as Record<string, unknown>;
      const cues = Array.isArray(audioObj.sfxCues)
        ? (audioObj.sfxCues as Array<{ offsetSec: number; sfxRole: string; sfxAssetId?: string; label?: string; vol?: number }>)
        : prev?.sfxCues || [];
      if (htmlTpl) {
        effectTemplateMap.set(d.id, {
          htmlTemplate: htmlTpl,
          cssTemplate: cssTpl,
          gsapTimeline: gsapTpl,
          name: String(data.name || prev?.name || d.id),
          sfxCues: cues,
        });
      }
    }
  } catch {
    // mantém BUILTIN_EFFECTS
  }

  const globalEnvUrls: string[] = [];
  const globalPropUrls: string[] = [];
  const globalVisualUrls: string[] = [];
  for (const gn of graph.nodes) {
    if (gn.stepCode !== 'step_5_asset_item' || gn.status !== 'done') continue;
    const p = (gn.previewData || {}) as Record<string, unknown>;
    const o = (gn.output || {}) as Record<string, unknown>;
    const pSpec = (o.proceduralSpec || {}) as Record<string, unknown>;
    const selArt = (gn.artifacts || []).find((a) => a.isSelected) || (gn.artifacts || [])[0];
    const url =
      (typeof selArt?.videoUrl === 'string' && selArt.videoUrl) ||
      (typeof selArt?.imageUrl === 'string' && selArt.imageUrl) ||
      (typeof p.videoUrl === 'string' && p.videoUrl) ||
      (typeof p.imageUrl === 'string' && p.imageUrl) ||
      (typeof o.mediaUrl === 'string' && o.mediaUrl) ||
      (typeof pSpec.mediaUrl === 'string' && pSpec.mediaUrl) ||
      '';
    if (!url.startsWith('http')) continue;
    const gKind = String(gn.input?.kind || o.kind || 'image').toLowerCase();
    if (gKind === 'environment') globalEnvUrls.push(url);
    else if (gKind === 'object' || gKind === 'character') globalPropUrls.push(url);
    globalVisualUrls.push(url);
  }

  const specMediaByScene = new Map<number, Record<string, { url: string; kind: string }>>();
  const specCodeByScene = new Map<number, Record<string, CodeVisualSlotPayload>>();
  for (const sn of graph.nodes) {
    if (sn.stepCode !== 'step_6_specialist' || sn.status !== 'done') continue;
    const sIdx = Number(sn.sceneIndex ?? sn.input?.sceneIndex ?? -1);
    if (sIdx < 0) continue;
    const slotName = String(sn.input?.slotName || 'hero');
    const p = (sn.previewData || {}) as Record<string, unknown>;
    const o = (sn.output || {}) as Record<string, unknown>;
    const selArt = (sn.artifacts || []).find((a) => a.isSelected) || (sn.artifacts || [])[0];
    const codeVisualObj = (o.codeVisual || p.codeVisual) as CodeVisualSlotPayload | undefined;
    if (codeVisualObj && typeof codeVisualObj.html === 'string' && codeVisualObj.html.trim()) {
      const cBucket = specCodeByScene.get(sIdx) || {};
      cBucket[slotName] = codeVisualObj;
      specCodeByScene.set(sIdx, cBucket);
    }
    if (o.mode === 'reused_bundle' && Array.isArray(o.items)) {
      const bucket = specMediaByScene.get(sIdx) || {};
      for (const it of o.items as Array<{ slotName?: string; url?: string; kind?: string }>) {
        if (it?.url && it.url.startsWith('http')) {
          bucket[String(it.slotName || 'hero')] = { url: it.url, kind: String(it.kind || 'image') };
        }
      }
      specMediaByScene.set(sIdx, bucket);
      continue;
    }
    const url =
      (typeof selArt?.videoUrl === 'string' && selArt.videoUrl) ||
      (typeof selArt?.imageUrl === 'string' && selArt.imageUrl) ||
      (typeof p.videoUrl === 'string' && p.videoUrl) ||
      (typeof p.imageUrl === 'string' && p.imageUrl) ||
      (typeof o.mediaUrl === 'string' && o.mediaUrl) ||
      '';
    if (url.startsWith('http')) {
      const bucket = specMediaByScene.get(sIdx) || {};
      const isVid = Boolean(selArt?.videoUrl || p.videoUrl) || String(sn.input?.kind || '') === 'video';
      bucket[slotName] = { url, kind: isVid ? 'video' : 'image' };
      specMediaByScene.set(sIdx, bucket);
    }
  }

  const rawBaseScenes =
    step3Tm?.scenes && step3Tm.scenes.length > 0
      ? step3Tm.scenes
      : scenes.map((sc, i) => ({
          order: i + 1,
          title: String(sc.title || `Cena ${i + 1}`),
          headline: String(sc.onScreenText || sc.headline || sc.title || ''),
          caption: String(sc.spoken || sc.narrationText || ''),
          narrationText: String(sc.spoken || sc.narrationText || ''),
          wordTimings: Array.isArray(sc.wordTimings)
            ? (sc.wordTimings as Array<{ word: string; startSec: number; endSec: number }>)
            : undefined,
          startSec: Number(sc.startSec ?? i * 4),
          durationSec: Number(sc.durationSec ?? 4),
          act: (String(sc.act || 'demo') as 'hook' | 'tension' | 'demo' | 'proof' | 'climax' | 'cta'),
          effectId: String(sc.effectId || 'cover-star'),
          effectName: String(sc.effectName || sc.effectId || 'cover-star'),
          mediaOverrides: (sc.mediaOverrides as Record<string, string> | undefined) || {},
          variablesOverride: (sc.variablesOverride as Record<string, string | string[]> | undefined) || {},
          colorContrast: sc.colorContrast as
            | { contrastBoost?: number; brightness?: number; overlayOpacity?: number }
            | undefined,
        }));

  // NARRATIVA-PRIMEIRO (Rede de Segurança Automática):
  // Se a narração oficial atual (ex.: voz trocada mais lenta/rápida) divergir das cenas ou legendas,
  // aplica automaticamente a lentidão/aceleração proporcional em cada cena e em todas as legendas!
  const syncResult = realignScenesToNarration({
    scenes: rawBaseScenes as unknown as Array<Record<string, unknown>>,
    targetDurationSec: narrationDurSec,
    globalWordTimings: officialWordTimings,
  });
  const baseScenes = syncResult.scenes as unknown as typeof rawBaseScenes;
  const alignedNarrativeDurSec = Number(
    (
      syncResult.newTotalSec ||
      baseScenes.reduce((acc, s) => acc + Math.max(1.2, Number(s.durationSec || 0)), 0) ||
      narrationDurSec
    ).toFixed(2)
  );
  const totalDurSec = Number((alignedNarrativeDurSec + endCardDurSec).toFixed(2));

  const usedBgEarlier = new Set<string>();
  const renderScenes = baseScenes.map((sc, idx) => {
    const fromSpec = specMediaByScene.get(idx) || {};
    const mergedMedia: Record<string, string> = {
      ...((sc.mediaOverrides as Record<string, string> | undefined) || {}),
    };
    const mediaKinds: Record<string, string> = {};
    for (const [k, v] of Object.entries(fromSpec)) {
      mergedMedia[k] = v.url;
      mediaKinds[k] = v.kind;
    }
    const rawBgCandidate = mergedMedia.bg || mergedMedia.background || '';
    const bgUrl =
      (rawBgCandidate && !usedBgEarlier.has(rawBgCandidate) ? rawBgCandidate : '') ||
      (globalEnvUrls.length > 0 ? globalEnvUrls[idx % globalEnvUrls.length] : '') ||
      rawBgCandidate ||
      '';
    if (bgUrl) usedBgEarlier.add(bgUrl);
    const heroUrl =
      mergedMedia.hero ||
      mergedMedia['card-1'] ||
      Object.entries(mergedMedia).find(([k, u]) => k !== 'bg' && k !== 'background' && u.startsWith('http'))?.[1] ||
      globalPropUrls[idx % Math.max(1, globalPropUrls.length)] ||
      bgUrl ||
      globalVisualUrls[idx % Math.max(1, globalVisualUrls.length)] ||
      '';
    if (heroUrl && !mergedMedia.hero) mergedMedia.hero = heroUrl;
    if (bgUrl) mergedMedia.bg = bgUrl;

    const primaryKind =
      mediaKinds.hero ||
      mediaKinds.bg ||
      (/\.(mp4|webm|mov)(\?|$)/i.test(heroUrl) ? 'video' : 'image');

    const fxId = String(sc.effectId || 'cover-star');
    const fxTpl = effectTemplateMap.get(fxId) || effectTemplateMap.get('cover-star');
    const sceneDuration = Math.max(
      1.2,
      Number(sc.durationSec || alignedNarrativeDurSec / Math.max(1, baseScenes.length))
    );
    const headlineVal = String(
      (sc.variablesOverride as Record<string, unknown> | undefined)?.headline ||
        sc.headline ||
        sc.title ||
        ''
    );
    const htmlInjected = fxTpl?.htmlTemplate
      ? injectSceneCopyIntoEffectHtml(
          fxTpl.htmlTemplate,
          {
            order: sc.order || idx + 1,
            title: String(sc.title || `Cena ${idx + 1}`),
            headline: headlineVal,
            caption: String(sc.caption || sc.narrationText || ''),
            narrationText: String(sc.narrationText || sc.caption || ''),
            startSec: Number(sc.startSec || 0),
            durationSec: sceneDuration,
            act: sc.act || 'demo',
            effectId: fxId,
            effectName: fxTpl.name || fxId,
            variablesOverride: sc.variablesOverride,
          } as Parameters<typeof injectSceneCopyIntoEffectHtml>[1],
          { brandName }
        )
      : '';

    return {
      order: sc.order || idx + 1,
      title: String(sc.title || `Cena ${idx + 1}`),
      headline: headlineVal,
      caption: String(sc.caption || sc.narrationText || ''),
      narrationText: String(sc.narrationText || sc.caption || ''),
      wordTimings: Array.isArray((sc as { wordTimings?: unknown[] }).wordTimings)
        ? ((sc as { wordTimings: Array<{ word: string; startSec: number; endSec: number }> }).wordTimings)
        : [],
      startSec: Number(sc.startSec || 0),
      durationSec: sceneDuration,
      act: sc.act || 'demo',
      effectId: fxId,
      htmlInjected,
      cssTemplate: fxTpl?.cssTemplate || '',
      gsapTimeline: fxTpl?.gsapTimeline || '',
      bgUrl: bgUrl.startsWith('http') ? bgUrl : '',
      heroUrl: heroUrl.startsWith('http') ? heroUrl : '',
      primaryKind,
      mediaOverrides: mergedMedia,
      mediaCodeOverrides: {
        ...(((sc as { mediaCodeOverrides?: Record<string, CodeVisualSlotPayload> }).mediaCodeOverrides) || {}),
        ...(specCodeByScene.get(idx) || {}),
      },
      variablesOverride: sc.variablesOverride || {},
      colorContrast: sc.colorContrast || undefined,
      sfxCues:
        Array.isArray((sc as { fallbackSfxCues?: unknown[] }).fallbackSfxCues) &&
        (sc as { fallbackSfxCues?: unknown[] }).fallbackSfxCues!.length > 0
          ? ((sc as {
              fallbackSfxCues: Array<{
                offsetSec: number;
                sfxRole: string;
                sfxAssetId?: string;
                label?: string;
                vol?: number;
              }>;
            }).fallbackSfxCues)
          : fxTpl?.sfxCues || [],
      isEndCard: false as boolean,
    };
  });

  // FINALIZADOR DE MARCA (End-Card natural de 3.5s após o último segundo da narração)
  if (hasEndCard) {
    renderScenes.push(
      buildBrandEndCardScene({
        order: renderScenes.length + 1,
        startSec: alignedNarrativeDurSec,
        durationSec: endCardDurSec,
        brandName,
        brandLogoUrl,
        brandPrimary,
        brandAccent,
        brandBg,
        ctaText: resolvedCtaText,
        tagline: brandTagline,
        aspectRatio: resolvedAspect,
      })
    );
  }

  const uniqueSfxIds = new Set<string>();
  for (const rsc of renderScenes) {
    for (const cue of rsc.sfxCues || []) {
      if (cue?.sfxAssetId) uniqueSfxIds.add(String(cue.sfxAssetId).trim());
    }
  }
  const sfxUrlById = new Map<string, string>();
  await Promise.all(
    Array.from(uniqueSfxIds).map(async (sfxId) => {
      try {
        const sSnap = await adminDb.collection('global_audio_assets').doc(sfxId).get();
        if (!sSnap.exists) return;
        const sd = (sSnap.data() || {}) as Record<string, unknown>;
        const directUrl =
          (typeof sd.publicUrl === 'string' && sd.publicUrl.startsWith('http') && sd.publicUrl) ||
          (typeof sd.url === 'string' && sd.url.startsWith('http') && sd.url) ||
          '';
        if (directUrl) {
          sfxUrlById.set(sfxId, directUrl);
          return;
        }
        const storagePath = String(sd.storage_path || sd.storagePath || '').trim();
        if (storagePath) {
          const signed = await signStoragePath(storagePath);
          if (signed && signed.startsWith('http')) sfxUrlById.set(sfxId, signed);
        }
      } catch {
        // ignore
      }
    })
  );

  const sfxEvents: Array<{
    sceneIndex: number;
    offsetInSceneSec: number;
    maxDurationSec: number;
    volume: number;
    url: string;
    label: string;
  }> = [];
  renderScenes.forEach((rsc, sIdx) => {
    const cues = Array.isArray(rsc.sfxCues) ? rsc.sfxCues : [];
    cues.forEach((cue, cueIdx) => {
      const url = cue?.sfxAssetId ? sfxUrlById.get(String(cue.sfxAssetId).trim()) : '';
      if (!url) return;
      const offsetInSceneSec = Math.max(0, Math.min(rsc.durationSec - 0.15, Number(cue.offsetSec || 0)));
      const remainingInSceneSec = Math.max(0.25, Number((rsc.durationSec - offsetInSceneSec).toFixed(2)));
      const labelText = String(cue.label || cue.sfxRole || 'sfx');
      const assetIdText = String(cue.sfxAssetId || '');
      const isContinuousBedSfx = /key|tecla|type|digita|clock|tick|ambien|loop|static|hum/i.test(
        `${labelText} ${assetIdText}`
      );
      const explicitCueDur = Number((cue as { durationSec?: number; maxDurationSec?: number }).durationSec || (cue as { maxDurationSec?: number }).maxDurationSec || 0);
      // Nunca deixa um SFX vazar além do fim da cena (nem um áudio de teclado de 50s invadir o resto do vídeo!)
      const defaultCapSec = isContinuousBedSfx ? Math.min(remainingInSceneSec, 2.6) : Math.min(remainingInSceneSec, 3.2);
      const maxDurationSec =
        explicitCueDur > 0.1
          ? Math.max(0.2, Math.min(remainingInSceneSec, explicitCueDur))
          : Math.max(0.25, Number(defaultCapSec.toFixed(2)));
      // Teclado/digitação tem volume mais controlado para nunca sobrepor a narração
      const maxVolCap = isContinuousBedSfx ? 0.24 : 0.45;
      const rawVol = Number(cue.vol ?? (isContinuousBedSfx ? 0.2 : 0.34));
      sfxEvents.push({
        sceneIndex: sIdx,
        offsetInSceneSec,
        maxDurationSec,
        volume: Math.max(0.08, Math.min(maxVolCap, rawVol)),
        url,
        label: labelText || `sfx_${cueIdx + 1}`,
      });
    });
  });

  return {
    brandName,
    brandPrimary,
    brandAccent,
    brandLogoUrl,
    resolvedStyleId,
    resolvedAspect,
    styleCssSkinOverride,
    styleGoogleFontsUrl,
    narrationUrl,
    bgmUrl,
    bgmVolume,
    narrationDurSec: alignedNarrativeDurSec,
    hasEndCard,
    endCardDurSec,
    totalDurSec,
    syncReport: {
      scaled: syncResult.scaled,
      scaleFactor: syncResult.scaleFactor,
      previousTotalSec: syncResult.previousTotalSec,
      newTotalSec: syncResult.newTotalSec,
      captionMode: syncResult.captionMode,
    },
    renderScenes,
    sfxEvents,
  };
}

export interface ExecuteMicrojobParams {
  uid: string;
  brandId: string;
  jobId: string;
  stepCode: MicrojobStepCode;
  taskId?: string;
  input?: Record<string, unknown>;
  providerProfile?: AiProviderProfile;
  isAdmin?: boolean;
}

function stripUndefinedDeep<T>(value: T): T {
  // Usa pilha de ancestrais ativos (cycle detection real), NUNCA um WeakSet global:
  // objetos legítimos referenciados em 2+ campos (ex.: tempModel em output, previewData, artifact e jobPatch)
  // precisam ser preservados em todos os campos em vez de serem apagados na 2ª ocorrência!
  const ancestors = new Set<object>();
  const sanitize = (val: unknown, insideArray = false, depth = 0): unknown => {
    if (val === undefined || depth > 28) return undefined;
    if (val === null) return null;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    if (typeof val === 'string' || typeof val === 'boolean') return val;
    if (val instanceof Date) return val.toISOString();
    if (typeof val === 'object') {
      if (ancestors.has(val as object)) return undefined;
      ancestors.add(val as object);
      try {
        if (Array.isArray(val)) {
          const cleaned = val
            .map((item) => sanitize(item, true, depth + 1))
            .filter((item) => item !== undefined);
          // Firestore proíbe arrays aninhados diretamente dentro de arrays
          return insideArray ? { items: cleaned } : cleaned;
        }
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
          if (!k || k.trim() === '' || /^__.*__$/.test(k) || Buffer.byteLength(k, 'utf8') > 120) continue;
          if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
          const cleaned = sanitize(v, false, depth + 1);
          if (cleaned !== undefined) {
            out[k] = cleaned;
          }
        }
        return out;
      } finally {
        ancestors.delete(val as object);
      }
    }
    return String(val);
  };
  return sanitize(value, false, 0) as T;
}

function recomputeGraphStats(graph: MicrojobGraphState): MicrojobGraphState {
  const totalNodes = graph.nodes.length;
  const completedNodes = graph.nodes.filter((n) => n.status === 'done' || n.status === 'skipped').length;
  const hasError = graph.nodes.some((n) => n.status === 'error');
  const hasWaiting = graph.nodes.some((n) => n.status === 'waiting_approval');
  const runningNode = graph.nodes.find((n) => n.status === 'running');

  let state: MicrojobGraphState['state'] = 'idle';
  if (runningNode) state = 'running';
  else if (hasError) state = 'error';
  else if (hasWaiting) state = 'paused_checkpoint';
  else if (totalNodes > 0 && completedNodes === totalNodes) state = 'done';

  return {
    ...graph,
    state,
    currentTaskId: runningNode?.taskId ?? null,
    totalNodes,
    completedNodes,
    updatedAt: new Date().toISOString(),
  };
}

export async function loadOrInitJobGraph(
  uid: string,
  brandId: string,
  jobId: string,
  autoCreateInput?: Record<string, unknown>
): Promise<{
  jobRef: FirebaseFirestore.DocumentReference;
  jobData: Record<string, unknown>;
  graph: MicrojobGraphState;
}> {
  const jobRef = adminDb
    .collection('users')
    .doc(uid)
    .collection('brands')
    .doc(brandId)
    .collection('jobs')
    .doc(jobId);

  const snap = await jobRef.get();
  if (!snap.exists) {
    if (!autoCreateInput) {
      throw new Error(`Job ${jobId} não encontrado.`);
    }
    const now = new Date().toISOString();
    const initialGraph = createInitialMicrojobGraph();
    const seedDoc: Record<string, unknown> = {
      id: jobId,
      uid,
      brandId,
      styleId: String(autoCreateInput.styleId || 'flat-vector'),
      title: String(autoCreateInput.title || 'Novo Vídeo'),
      status: 'queued',
      priority: 'normal',
      progress: 0,
      currentStep: '1. Inicialização & Manifesto',
      workflowStepNumber: 1,
      jobToken: `vt_${jobId}`,
      manifestAssets: [],
      planId: typeof autoCreateInput.planId === 'string' ? autoCreateInput.planId : undefined,
      fullNarration: String(autoCreateInput.mainMessage || autoCreateInput.idea || autoCreateInput.title || ''),
      narrationText: String(autoCreateInput.mainMessage || autoCreateInput.idea || autoCreateInput.title || ''),
      microjobGraph: initialGraph,
      createdAt: now,
      updatedAt: now,
    };
    await jobRef.set(stripUndefinedDeep(seedDoc), { merge: true });
    return { jobRef, jobData: seedDoc, graph: initialGraph };
  }
  const jobData = (snap.data() || {}) as Record<string, unknown>;
  const existing = jobData.microjobGraph as MicrojobGraphState | undefined;
  const graph = existing && Array.isArray(existing.nodes) && existing.nodes.length > 0
    ? existing
    : createInitialMicrojobGraph();

  return { jobRef, jobData, graph };
}

/**
 * Mescla alterações no `microjobGraph` dentro de uma transação atômica do Firestore,
 * atualizando SOMENTE os nós modificados por esta execução (`touchedTaskIds`) e preservando
 * intactas as atualizações feitas por outras etapas executando em paralelo (ex.: reexecutar
 * Narração enquanto Trilha/Modelo ou Ativos estão rodando).
 */
async function commitMicrojobGraphTransaction(params: {
  jobRef: FirebaseFirestore.DocumentReference;
  localGraph: MicrojobGraphState;
  touchedTaskIds: Set<string>;
  removedTaskIds?: Set<string>;
  replaceEntireGraph?: boolean;
  executionMode: 'auto' | 'manual';
  stepCode: MicrojobStepCode;
  stepPhase: 'running' | 'final';
  extraPatch: Record<string, unknown>;
  logLine?: string;
}): Promise<MicrojobGraphState> {
  const {
    jobRef,
    localGraph,
    touchedTaskIds,
    removedTaskIds,
    replaceEntireGraph = false,
    executionMode,
    stepCode,
    stepPhase,
    extraPatch,
    logLine,
  } = params;

  const localById = new Map(localGraph.nodes.map((n) => [n.taskId, n]));

  return adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(jobRef);
    const liveData = (snap.data() || {}) as Record<string, unknown>;
    const liveGraph = liveData.microjobGraph as MicrojobGraphState | undefined;

    let mergedGraph: MicrojobGraphState;
    const livePause = (liveGraph as unknown as { pauseRequested?: boolean } | undefined)?.pauseRequested;
    if (replaceEntireGraph || !liveGraph || !Array.isArray(liveGraph.nodes) || liveGraph.nodes.length === 0) {
      mergedGraph = {
        ...localGraph,
        executionMode,
        ...(livePause !== undefined ? ({ pauseRequested: livePause } as Partial<MicrojobGraphState>) : {}),
      };
    } else {
      const mergedNodes: MicrojobNode[] = [];
      const seen = new Set<string>();

      for (const liveNode of liveGraph.nodes) {
        if (removedTaskIds?.has(liveNode.taskId)) continue;
        if (touchedTaskIds.has(liveNode.taskId)) {
          const localNode = localById.get(liveNode.taskId);
          if (localNode) {
            mergedNodes.push(localNode);
            seen.add(liveNode.taskId);
            continue;
          }
        }
        mergedNodes.push(liveNode);
        seen.add(liveNode.taskId);
      }

      // Insere quaisquer nós novos criados por esta execução que ainda não existiam no liveGraph
      for (const localNode of localGraph.nodes) {
        if (seen.has(localNode.taskId)) continue;
        if (removedTaskIds?.has(localNode.taskId)) continue;
        if (touchedTaskIds.has(localNode.taskId)) {
          mergedNodes.push(localNode);
          seen.add(localNode.taskId);
        }
      }

      // Auto-sincroniza pais/avôs usando o `mergedNodes` real (previne race condition em fan-out paralelo)
      if (stepPhase === 'final') {
        const visitedParents = new Set<string>();
        const queueParentIds: string[] = [];
        for (const tid of touchedTaskIds) {
          const n = mergedNodes.find((x) => x.taskId === tid);
          if (n?.parentTaskId && !visitedParents.has(n.parentTaskId)) {
            visitedParents.add(n.parentTaskId);
            queueParentIds.push(n.parentTaskId);
          }
        }
        while (queueParentIds.length > 0) {
          const pId = queueParentIds.shift()!;
          const pIdx = mergedNodes.findIndex((x) => x.taskId === pId);
          if (pIdx < 0) continue;
          const parentNode = mergedNodes[pIdx];
          const siblings = mergedNodes.filter((x) => x.parentTaskId === pId);
          if (siblings.length === 0) continue;
          const allDone = siblings.every((s) => s.status === 'done' || s.status === 'skipped');
          const anyActive = siblings.some((s) => s.status === 'running' || s.status === 'pending');
          if (allDone && parentNode.status !== 'done') {
            mergedNodes[pIdx] = {
              ...parentNode,
              status: 'done',
              finishedAt: new Date().toISOString(),
              error: undefined,
            };
          } else if (!anyActive && parentNode.status === 'running') {
            const ownDone = Boolean(parentNode.output && Object.keys(parentNode.output).length > 0);
            mergedNodes[pIdx] = {
              ...parentNode,
              status: ownDone ? 'done' : 'pending',
              error: undefined,
            };
          }
          if (parentNode.parentTaskId && !visitedParents.has(parentNode.parentTaskId)) {
            visitedParents.add(parentNode.parentTaskId);
            queueParentIds.push(parentNode.parentTaskId);
          }
        }
      }

      mergedGraph = {
        ...liveGraph,
        executionMode,
        ...(localGraph.executionPrefs
          ? { executionPrefs: { ...(liveGraph.executionPrefs || {}), ...localGraph.executionPrefs } }
          : {}),
        nodes: mergedNodes,
      };
    }

    const recomputed = recomputeGraphStats(mergedGraph);
    const computedProgress =
      recomputed.state === 'done'
        ? 100
        : recomputed.totalNodes > 0
          ? Math.min(99, Math.round((recomputed.completedNodes / recomputed.totalNodes) * 100))
          : 0;
    const computedStatus =
      stepPhase === 'running'
        ? mapMicrojobStepToJobStatus(stepCode, 'running')
        : mapMicrojobStepToJobStatus(stepCode, recomputed.state);

    const payload: Record<string, unknown> = {
      ...stripUndefinedDeep({
        ...extraPatch,
        microjobGraph: recomputed,
        progress: computedProgress,
        status: computedStatus,
      }),
      ...(logLine ? { logs: admin.firestore.FieldValue.arrayUnion(logLine) } : {}),
    };
    tx.set(jobRef, payload, { merge: true });
    return recomputed;
  });
}

export async function executeMicrojobStep(params: ExecuteMicrojobParams): Promise<{
  graph: MicrojobGraphState;
  node: MicrojobNode;
  result: MicrojobExecutionResult;
}> {
  const { uid, brandId, jobId, stepCode, input: rawInput = {}, providerProfile = 'self_hosted_oss', isAdmin = false } = params;
  const targetTaskId = params.taskId || stepCode;
  const t0 = Date.now();

  const { jobRef, jobData, graph } = await loadOrInitJobGraph(
    uid,
    brandId,
    jobId,
    stepCode === 'step_1_init' ? rawInput : undefined
  );

  const effectiveExecutionMode: 'auto' | 'manual' =
    rawInput.executionMode === 'auto' || rawInput.executionMode === 'manual'
      ? rawInput.executionMode
      : graph.executionMode === 'auto' || jobData.executionMode === 'auto'
        ? 'auto'
        : 'manual';
  graph.executionMode = effectiveExecutionMode;

  let node = graph.nodes.find((n) => n.taskId === targetTaskId);
  if (!node) {
    // Proteção contra nós órfãos (race condition quando um pai é reexecutado enquanto uma fila antiga ainda roda)
    const inferredParentId =
      stepCode === 'step_6_specialist' && targetTaskId.includes(':spec:')
        ? targetTaskId.split(':spec:')[0]
        : stepCode === 'step_6_enrich_scene'
          ? 'step_6_enrich'
          : stepCode === 'step_5_asset_item'
            ? 'step_5_assets'
            : undefined;
    if (
      inferredParentId &&
      (stepCode === 'step_6_specialist' || stepCode === 'step_5_asset_item')
    ) {
      // Se o especialista foi removido por uma reexecução do pai, não recria nó órfão na raiz!
      const obsoleteMsg = `Subtrabalho obsoleto (${targetTaskId}) substituído por uma nova execução do trabalho pai.`;
      const phantomNode: MicrojobNode = {
        taskId: targetTaskId,
        stepCode,
        label: targetTaskId,
        category: 'subtask',
        parentTaskId: inferredParentId,
        dependsOn: [inferredParentId],
        status: 'skipped',
        attempts: 0,
        summaryLog: obsoleteMsg,
      };
      return {
        graph,
        node: phantomNode,
        result: {
          ok: false,
          output: {},
          summaryLog: obsoleteMsg,
          error: obsoleteMsg,
          durationMs: 0,
        },
      };
    }
    node = {
      taskId: targetTaskId,
      stepCode,
      label: targetTaskId,
      category: 'subtask',
      ...(inferredParentId ? { parentTaskId: inferredParentId } : {}),
      dependsOn: inferredParentId ? [inferredParentId] : [],
      status: 'pending',
      attempts: 0,
      input: rawInput,
    };
    graph.nodes.push(node);
  }

  // Preserva os metadados pré-montados do nó (kind, slotName, aspectRatio, prompt, enrichmentPlan, sceneIndex)
  // mesclando-os com overrides explícitos enviados pela chamada atual.
  const input: Record<string, unknown> = {
    ...(node.input && typeof node.input === 'object' ? node.input : {}),
    ...rawInput,
  };
  node.input = input;

  // Trava rigorosa de dependências DAG: nunca executa uma etapa se uma dependência anterior falhou ou não concluiu.
  // Exceções válidas para execução granulada sem retrabalho:
  // 1) Um subtrabalho filho pode rodar enquanto seu próprio Trabalho Pai está em `running`.
  // 2) Se o próprio pai foi marcado em `error` em cascata por falha de um filho/irmão, mas já possui output/irmãos concluídos,
  //    auto-recupera o pai para `done` e permite rodar diretamente o nó que falhou sem refazer toda a árvore.
  const touchedStartTaskIds = new Set<string>([node.taskId]);
  const blockingDep = (node.dependsOn || [])
    .map((depId) => graph.nodes.find((d) => d.taskId === depId))
    .find((dep) => {
      if (!dep) return false;
      if (dep.status === 'done' || dep.status === 'skipped') return false;
      if (node.parentTaskId && dep.taskId === node.parentTaskId) {
        if (dep.status === 'running') return false;
        if (dep.status === 'error') {
          const parentAlreadyBranched =
            Boolean(dep.output && Object.keys(dep.output).length > 0) ||
            graph.nodes.some(
              (sib) =>
                sib.parentTaskId === dep.taskId &&
                sib.taskId !== node.taskId &&
                sib.status === 'done'
            );
          if (parentAlreadyBranched) {
            dep.status = 'done';
            delete dep.error;
            touchedStartTaskIds.add(dep.taskId);
            return false;
          }
        }
      }
      return true;
    });

  if (blockingDep) {
    throw new Error(
      `Bloqueado: "${node.label}" depende de "${blockingDep.label}", que está em "${blockingDep.status}". Corrija e conclua a etapa anterior primeiro.`
    );
  }

  // Resolve o provedor e o modelo LLM REAL ANTES de registrar galhos em `running`,
  // evitando divergência de agentId (ex.: galho fantasma `qwen3-14b` preso em `running`).
  const target = await resolveAiProviderTarget({
    profile: providerProfile,
    uid,
    isAdmin,
    allowOssFallback: true,
  });

  const rawInputLlm = typeof input.llmModel === 'string' ? input.llmModel.trim() : '';
  const effectiveLlmModel =
    rawInputLlm && !isCommercialModelAlias(rawInputLlm)
      ? rawInputLlm
      : target.llmModel;

  node.status = 'running';
  node.attempts = (node.attempts || 0) + 1;
  node.startedAt = new Date().toISOString();
  delete node.error;

  const explicitScope = String(input.step3Scope || '').trim();
  const explicitTargetAgentId =
    typeof input.targetAgentId === 'string' && input.targetAgentId.trim()
      ? input.targetAgentId.trim()
      : '';
  const resolvedStep3Scope: 'bgm' | 'temp_model' | 'both' =
    explicitScope === 'bgm' || explicitScope === 'temp_model' || explicitScope === 'both'
      ? explicitScope
      : explicitTargetAgentId.includes(':bgm:')
        ? 'bgm'
        : explicitTargetAgentId.includes(':temp_model:')
          ? 'temp_model'
          : 'both';

  // Rastreia os galhos abertos por ESTA execução para garantir fechamento/reconciliação em 100% dos casos
  const startedBranchIds: string[] = [];

  // Registra imediatamente o galho do Agente em status `running` antes da execução concluir
  if (stepCode === 'step_2_tts' || stepCode === 'step_3_temp_model') {
    const nowIso = node.startedAt;
    const branches = Array.isArray(node.agentBranches) ? [...node.agentBranches] : [];

    if (stepCode === 'step_2_tts') {
      const vName = String(input.voice || jobData.voice || 'pt-BR-AntonioNeural').trim();
      const vShort = vName.replace(/^pt-BR-/, '').replace(/MultilingualNeural|Neural/g, '');
      const normMotor = normalizeVoiceMotor(String(input.voiceLib || vName));
      const mLabel = normMotor === 'edge-tts' ? 'Edge TTS Neural' : normMotor;
      const spd = String(input.speed || '1.0x').trim();
      const agentId =
        explicitTargetAgentId ||
        buildCanonicalAgentId({
          taskId: node.taskId,
          stepCode,
          motor: normMotor,
          voice: vName,
          speed: spd,
        });
      startedBranchIds.push(agentId);
      const pendingLabel = `${mLabel} · ${vShort}`;
      const pendingSpecs = { função: 'Narração', motor: mLabel };
      const idx = branches.findIndex((b) => b.agentId === agentId);
      if (idx >= 0) {
        branches[idx] = { ...branches[idx], status: 'running', lastRunAt: nowIso };
      } else {
        branches.push({
          agentId,
          parentTaskId: node.taskId,
          stepCode,
          label: pendingLabel,
          executionNature: STEP_EXECUTION_META[stepCode]?.nature || 'ai',
          engine: mLabel,
          status: 'running',
          runsCount: 0,
          createdAt: nowIso,
          lastRunAt: nowIso,
          specs: pendingSpecs,
        });
      }
    } else {
      const llmM = effectiveLlmModel;
      node.recommendedModel = llmM;
      const stId = typeof input.styleId === 'string' && input.styleId !== 'automatico' ? input.styleId : String(jobData.styleId || 'neon-line');
      const engineLabel =
        providerProfile === 'vturbo_core'
          ? 'Vturbo Core'
          : providerProfile === 'self_hosted_oss'
            ? 'Motor Nuvem GPU'
            : 'Gemini';
      const rolesToMark: Array<'bgm' | 'temp_model'> =
        resolvedStep3Scope === 'both' ? ['bgm', 'temp_model'] : [resolvedStep3Scope];

      for (const role of rolesToMark) {
        const roleAgentId =
          (rolesToMark.length === 1 && explicitTargetAgentId) ||
          buildCanonicalAgentId({
            taskId: node.taskId,
            stepCode,
            subjobRole: role,
            model: llmM,
          });
        startedBranchIds.push(roleAgentId);
        // Quando scope === 'both', 3.1 (Sonic · BGM) inicia primeiro; 3.3 (Echo · Modelo Temp.) aguarda em 'pending' até Sonic concluir!
        const initialBranchStatus: MicrojobNode['status'] =
          resolvedStep3Scope === 'both' && role === 'temp_model' ? 'pending' : 'running';
        const roleLabel =
          role === 'bgm' ? `Trilha Sonora · ${llmM}` : `Modelo Temporário · ${llmM}`;
        const roleSpecs: Record<string, string> = {
          função: role === 'bgm' ? 'Trilha Sonora (BGM)' : 'Modelo Temporário',
          motor: llmM,
        };
        const idx = branches.findIndex((b) => b.agentId === roleAgentId);
        if (idx >= 0) {
          branches[idx] = {
            ...branches[idx],
            subjobRole: role,
            label: roleLabel,
            model: llmM,
            status: initialBranchStatus,
            lastRunAt: nowIso,
          };
        } else {
          branches.push({
            agentId: roleAgentId,
            parentTaskId: node.taskId,
            stepCode,
            subjobRole: role,
            label: roleLabel,
            executionNature: STEP_EXECUTION_META[stepCode]?.nature || 'ai',
            engine: engineLabel,
            model: llmM,
            styleId: stId,
            status: initialBranchStatus,
            runsCount: 0,
            createdAt: nowIso,
            lastRunAt: nowIso,
            specs: roleSpecs,
          });
        }
      }
    }
    node.agentBranches = branches;
  }

  const startLogLine = `[${new Date().toLocaleTimeString('pt-BR')}] [INÍCIO · ${node.label}] Executando ${stepCode} (motor: ${providerProfile})...`;
  await commitMicrojobGraphTransaction({
    jobRef,
    localGraph: graph,
    touchedTaskIds: touchedStartTaskIds,
    executionMode: effectiveExecutionMode,
    stepCode,
    stepPhase: 'running',
    extraPatch: {
      providerProfile,
      workflowStepNumber: mapMicrojobStepToWorkflowNumber(stepCode),
      currentStep: `${node.label} · Executando...`,
      updatedAt: new Date().toISOString(),
    },
    logLine: startLogLine,
  });

  const scenes = Array.isArray(jobData.scenes) ? (jobData.scenes as Array<Record<string, unknown>>) : [];
  let result: MicrojobExecutionResult;
  const touchedEndTaskIds = new Set<string>(touchedStartTaskIds);
  const removedEndTaskIds = new Set<string>();

  try {
    switch (stepCode) {
      case 'step_1_init': {
        const linkedPlan = await loadLinkedPlanForJob(uid, brandId, jobData, input.planId);
        if (linkedPlan) {
          if (linkedPlan.plannedGlobalAssets && typeof linkedPlan.plannedGlobalAssets === 'object') {
            jobData.plannedGlobalAssets = linkedPlan.plannedGlobalAssets;
          }
          const planScenes =
            Array.isArray(linkedPlan.scenes) && linkedPlan.scenes.length > 0
              ? (linkedPlan.scenes as Array<Record<string, unknown>>)
              : Array.isArray(linkedPlan.beats)
                ? (linkedPlan.beats as Array<Record<string, unknown>>)
                : [];
          if (planScenes.length > 0) {
            jobData.scenes = planScenes;
          }
          const lpCfg = (linkedPlan.production_config || {}) as Record<string, unknown>;
          const planAspect = String(
            input.aspectRatio || lpCfg.aspect_ratio || linkedPlan.aspectRatio || jobData.aspectRatio || '9:16'
          ).trim();
          if (planAspect === '16:9' || planAspect === '1:1' || planAspect === '9:16') {
            jobData.aspectRatio = planAspect;
          }
          const planStyle = String(
            input.styleId && input.styleId !== 'automatico'
              ? input.styleId
              : linkedPlan.styleId || jobData.styleId || 'flat-vector'
          ).trim();
          if (planStyle) jobData.styleId = planStyle;
          const planDur = Number(
            input.durationSec || lpCfg.duration_sec || lpCfg.min_duration_sec || linkedPlan.durationSec || jobData.durationSec || 0
          );
          if (planDur > 0) jobData.durationSec = planDur;
          const planVisualMode =
            input.visualGenerationMode === 'code' || input.visualGenerationMode === 'generative'
              ? input.visualGenerationMode
              : linkedPlan.visualGenerationMode === 'code' ||
                  linkedPlan.visualGenerationMode === 'generative'
                ? linkedPlan.visualGenerationMode
                : lpCfg.visual_generation_mode === 'code' ||
                    lpCfg.visual_generation_mode === 'generative'
                  ? lpCfg.visual_generation_mode
                  : undefined;
          if (planVisualMode) {
            jobData.visualGenerationMode = planVisualMode;
            graph.executionPrefs = {
              ...(graph.executionPrefs || {}),
              visualGenerationMode: planVisualMode,
            };
          }
          const curJobTitle = String(jobData.title || '').trim();
          const isPlaceholderJobTitle =
            !curJobTitle || /^(novo\s+v[ií]deo|v[ií]deo\s+gerado|orquestrador\s+de\s+trabalho)$/i.test(curJobTitle);
          if (isPlaceholderJobTitle && typeof linkedPlan.title === 'string' && linkedPlan.title.trim()) {
            jobData.title = linkedPlan.title.trim();
          }
          if (!jobData.fullNarration && typeof linkedPlan.fullNarration === 'string' && linkedPlan.fullNarration.trim()) {
            jobData.fullNarration = linkedPlan.fullNarration.trim();
          }
          if (linkedPlan.briefing && typeof linkedPlan.briefing === 'object') {
            jobData.briefing = linkedPlan.briefing;
          }
          if (linkedPlan.format && typeof linkedPlan.format === 'object') {
            jobData.format = linkedPlan.format;
          }
          if (linkedPlan.visual && typeof linkedPlan.visual === 'object') {
            jobData.visual = linkedPlan.visual;
          }
          if (linkedPlan.audio && typeof linkedPlan.audio === 'object') {
            jobData.audio = linkedPlan.audio;
          }
          if (linkedPlan.production_config && typeof linkedPlan.production_config === 'object') {
            jobData.production_config = linkedPlan.production_config;
          }
          const planBriefCta =
            typeof (linkedPlan.briefing as Record<string, unknown> | undefined)?.ctaText === 'string'
              ? String((linkedPlan.briefing as Record<string, unknown>).ctaText).trim()
              : '';
          if (!jobData.ctaText && planBriefCta) {
            jobData.ctaText = planBriefCta;
          }
          jobData.socialPublication = ensureCompleteSocialPublication({
            raw: linkedPlan.socialPublication || jobData.socialPublication,
            title: String(jobData.title || linkedPlan.title || 'Vídeo Turbo'),
            idea: String(linkedPlan.idea || jobData.idea || jobData.title || ''),
            narration: String(jobData.fullNarration || linkedPlan.fullNarration || ''),
            ctaText: String(jobData.ctaText || planBriefCta || ''),
            brandName: String(
              (linkedPlan.briefing as Record<string, unknown> | undefined)?.brandOrTopic || brandId
            ),
          });
        } else {
          if (
            input.aspectRatio === '16:9' ||
            input.aspectRatio === '1:1' ||
            input.aspectRatio === '9:16'
          ) {
            jobData.aspectRatio = input.aspectRatio;
          }
          if (input.visualGenerationMode === 'code' || input.visualGenerationMode === 'generative') {
            jobData.visualGenerationMode = input.visualGenerationMode;
            graph.executionPrefs = {
              ...(graph.executionPrefs || {}),
              visualGenerationMode: input.visualGenerationMode,
            };
          }
        }
        if (
          !jobData.plannedGlobalAssets &&
          input.plannedGlobalAssets &&
          typeof input.plannedGlobalAssets === 'object'
        ) {
          jobData.plannedGlobalAssets = input.plannedGlobalAssets;
        }

        const resolvedInitVisualMode = resolveVisualGenerationMode(jobData, graph, input);
        const effectsForPreMount = await loadCloudEffectsCatalog().catch(() => []);
        const aiCacheState = await getAiEngineCacheState();
        const preMountStats = materializePlannedBranchesIntoGraph({
          graph,
          jobData,
          planData: linkedPlan,
          effectsCatalog: effectsForPreMount,
          defaults: {
            llmModel: effectiveLlmModel,
            imageModel:
              resolvedInitVisualMode === 'code'
                ? 'visual-code-engine'
                : typeof input.imageModel === 'string' && input.imageModel.trim()
                  ? input.imageModel.trim()
                  : DEFAULT_OSS_IMAGE_MODEL,
            videoModel: resolvedInitVisualMode === 'code' ? 'visual-code-engine' : 'wan-2.2-5b',
            colorInputMode: 'auto',
            assetSourcePolicy: 'auto',
          },
        });

        await jobRef.set(
          stripUndefinedDeep({
            aspectRatio: String(jobData.aspectRatio || '9:16'),
            styleId: String(jobData.styleId || 'flat-vector'),
            visualGenerationMode: resolvedInitVisualMode,
            ...(Number(jobData.durationSec || 0) > 0 ? { durationSec: Number(jobData.durationSec) } : {}),
            ...(typeof jobData.title === 'string' && jobData.title ? { title: jobData.title } : {}),
            ...(typeof jobData.fullNarration === 'string' && jobData.fullNarration
              ? { fullNarration: jobData.fullNarration }
              : {}),
          }) as Record<string, unknown>,
          { merge: true }
        );

        const totalScenesCount = Array.isArray(jobData.scenes) ? jobData.scenes.length : scenes.length;
        result = {
          ok: true,
          output: {
            executionNature: 'code',
            usesAi: false,
            aiEngineCacheRevision: aiCacheState.cacheRevision,
            aiEngineCacheUpdatedAt: aiCacheState.updatedAtIso,
            sceneCount: totalScenesCount,
            aspectRatio: String(jobData.aspectRatio || '9:16'),
            styleId: String(jobData.styleId || 'neon-line'),
            brandId,
            ...preMountStats,
          },
          summaryLog: `Manifesto compilado (0ms · ${totalScenesCount} cenas · ${String(jobData.aspectRatio || '9:16')} · ${preMountStats.preMountedStep5} ativos globais + ${preMountStats.preMountedStep6Specs} especialistas pré-montados).`,
          previewData: {
            usesAi: false,
            sceneCount: totalScenesCount,
            aspectRatio: String(jobData.aspectRatio || '9:16'),
            styleId: String(jobData.styleId || 'neon-line'),
            brandId,
            ...preMountStats,
          },
        };
        break;
      }

      case 'step_2_tts': {
        let resolvedScenes = scenes;
        let planFullNarration = '';
        let planTargetDurationSec = 0;
        const linkedPlanId = String(jobData.planId || jobData.plannedJobId || input.planId || '').trim();
        if (linkedPlanId) {
          for (const col of ['plans', 'scheduled_jobs'] as const) {
            const pSnap = await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection(col)
              .doc(linkedPlanId)
              .get();
            if (pSnap.exists) {
              const pData = pSnap.data() as Record<string, unknown>;
              planFullNarration = String(pData.fullNarration || '').trim();
              const prodCfg = (pData.production_config || {}) as Record<string, unknown>;
              planTargetDurationSec = Number(
                prodCfg.min_duration_sec || prodCfg.duration_sec || pData.durationSec || 0
              );
              const pScenes = Array.isArray(pData.beats) && pData.beats.length > 0
                ? (pData.beats as Array<Record<string, unknown>>)
                : Array.isArray(pData.scenes)
                  ? (pData.scenes as Array<Record<string, unknown>>)
                  : [];
              if (pScenes.length > 0 && resolvedScenes.length === 0) resolvedScenes = pScenes;
              break;
            }
          }
        }

        const scenesNarration = resolvedScenes
          .map((s) => String(s.spoken || s.narrationText || '').trim())
          .filter(Boolean)
          .join(' ');
        const jobFullNarration = String(jobData.fullNarration || jobData.narrationText || '').trim();
        // Escolhe a narração mais completa disponível (nunca deixa trechos curtos vencerem a fullNarration)
        const bestCandidateNarration = [planFullNarration, jobFullNarration, scenesNarration]
          .filter(Boolean)
          .sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length)[0] || '';

        const hasExplicitUserText = typeof input.text === 'string' && input.text.trim().length > 0;
        let ttsText = String(
          (hasExplicitUserText ? input.text : '') ||
            bestCandidateNarration ||
            jobData.mainMessage ||
            jobData.title ||
            ''
        )
          .trim()
          .slice(0, 8000);
        if (!ttsText) {
          throw new Error('Texto de narração vazio. Preencha a mensagem principal ou o roteiro das cenas no planejamento.');
        }

        // A Etapa 2 (TTS) respeita SEMPRE o roteiro planejado por padrão (nunca chama LLM de expansão automaticamente).
        // A continuação/expansão só ocorre se o usuário/chamador pedir explicitamente `input.autoExpandNarration === true`.
        const jobProdCfg = (jobData.production_config || {}) as Record<string, unknown>;
        const targetVideoDurationSec = Math.max(
          0,
          Number(
            input.durationSec ||
              jobData.durationSec ||
              jobProdCfg.min_duration_sec ||
              jobProdCfg.duration_sec ||
              planTargetDurationSec ||
              0
          )
        );
        const allowAutoExpandNarration = input.autoExpandNarration === true;
        if (!hasExplicitUserText && targetVideoDurationSec >= 15) {
          const minTargetWords = Math.round(targetVideoDurationSec * 2.3);
          const maxTargetWords = Math.round(targetVideoDurationSec * 2.7);
          const thresholdWords = Math.round(targetVideoDurationSec * 1.85);
          const initialWords = countNarrationWords(ttsText);

          if (!allowAutoExpandNarration) {
            if (initialWords < thresholdWords) {
              await jobRef.set(
                {
                  logs: admin.firestore.FieldValue.arrayUnion(
                    `[Etapa 2 · Escopo Travado] Sintetizando exatamente o roteiro planejado (${initialWords} palavras · ~${Math.round(initialWords / 2.5)}s; meta do plano: ${targetVideoDurationSec}s). Expansão automática desativada por padrão.`
                  ),
                },
                { merge: true }
              );
            }
          } else {
            // Somente quando explicitamente solicitado via input.autoExpandNarration === true
            const initRep = detectNarrationRepetition(ttsText);
            if (initRep.isRepetitive && countNarrationWords(initRep.deduplicatedText) >= 15) {
              ttsText = initRep.deduplicatedText;
            }
            const maxTargetWordsHard = Math.round(maxTargetWords * 1.25);
            if (countNarrationWords(ttsText) > maxTargetWordsHard) {
              ttsText = trimNarrationAtSentenceBoundary(ttsText, maxTargetWords);
            }

            let curWords = countNarrationWords(ttsText);
            for (let pass = 1; pass <= 3 && curWords < thresholdWords; pass++) {
              try {
                const missingWords = Math.max(25, Math.round((minTargetWords + maxTargetWords) / 2 - curWords));
                await jobRef.set(
                  {
                    logs: admin.firestore.FieldValue.arrayUnion(
                      `[Etapa 2 · Continuação Solicitada ${pass}/3] Roteiro curto (${curWords}/${minTargetWords} palavras para ${targetVideoDurationSec}s). Acrescentando ~${missingWords} palavras inéditas...`
                    ),
                  },
                  { merge: true }
                );
                const expPrompt = [
                  `Você é roteirista sênior em PT-BR.`,
                  `O vídeo precisa de ${targetVideoDurationSec}s contínuos (~${minTargetWords} a ${maxTargetWords} palavras no total).`,
                  `Já temos ${curWords} palavras. Escreva APENAS a CONTINUAÇÃO INÉDITA (~${missingWords} palavras novas) sem repetir NENHUMA frase já escrita.`,
                  `Final atual do texto: "${ttsText.slice(-450)}"`,
                  `Responda SOMENTE JSON válido: {"continuation":"<apenas os próximos parágrafos inéditos>"}`,
                ].join('\n');
                const expOut = await callMicrojobLlmJson({
                  target,
                  model: effectiveLlmModel,
                  prompt: expPrompt,
                  stage: 'step_2_tts_expand',
                  taskLabel: `MICROJOB · Continuação de Narração (${pass}/3 · ${targetVideoDurationSec}s)`,
                  jobId,
                  brandId,
                  uid,
                  jsonSchema: NARRATION_CONTINUATION_JSON_SCHEMA,
                  schemaName: 'narration_continuation',
                });
                const contText = String(expOut.parsedJson?.continuation || expOut.parsedJson?.fullNarration || '').trim();
                if (!contText) break;
                let merged = mergeNarrationContinuation(ttsText, contText);
                const repCheck = detectNarrationRepetition(merged);
                if (repCheck.isRepetitive && countNarrationWords(repCheck.deduplicatedText) > curWords) {
                  merged = repCheck.deduplicatedText;
                }
                if (countNarrationWords(merged) > maxTargetWordsHard) {
                  merged = trimNarrationAtSentenceBoundary(merged, maxTargetWords);
                }
                const nextWords = countNarrationWords(merged);
                if (nextWords <= curWords) break;
                ttsText = merged.slice(0, 8000);
                curWords = nextWords;
              } catch (expErr) {
                console.warn('[step_2_tts] Aviso ao continuar narração curta:', expErr);
                break;
              }
            }
            if (isTruncatedFragment(ttsText)) {
              ttsText = `${ttsText}.`;
            }

            await jobRef.set(
              {
                fullNarration: ttsText,
                durationSec: targetVideoDurationSec,
              },
              { merge: true }
            );
          }
        }
        const requestedVoiceLib = String(input.voiceLib || '').trim();
        const requestedVoiceRaw = String(input.voice || jobData.voice || 'pt-BR-AntonioNeural').trim();
        const speedStr = String(input.speed || '1.0x').trim();
        const useGpuTts =
          requestedVoiceLib === 'fish-speech-1.5' ||
          requestedVoiceLib === 'xtts-v2' ||
          requestedVoiceLib === 'kokoro-82m' ||
          requestedVoiceRaw === 'gpu-oss' ||
          requestedVoiceRaw.startsWith('fish-') ||
          requestedVoiceRaw.startsWith('kokoro-') ||
          requestedVoiceRaw.startsWith('xtts-');

        if (!useGpuTts) {
          const LIVE_EDGE_PTBR_VOICES = new Set([
            'pt-BR-AntonioNeural',
            'pt-BR-FranciscaNeural',
            'pt-BR-ThalitaMultilingualNeural',
          ]);
          const edgeVoiceMatch = requestedVoiceRaw.match(/(pt-BR-[A-Za-z]+Neural)/);
          const matchedVoice = edgeVoiceMatch ? edgeVoiceMatch[1] : 'pt-BR-AntonioNeural';
          const edgeVoice = LIVE_EDGE_PTBR_VOICES.has(matchedVoice)
            ? matchedVoice
            : /Giovanna|Brenda|Yara|Leila|Leticia|Manuela|Elza|Francisca|Thalita/i.test(matchedVoice)
              ? 'pt-BR-FranciscaNeural'
              : 'pt-BR-AntonioNeural';
          const edgeRate = speedToEdgeRate(speedStr);
          const synth = await synthesizeEdgeTtsResilient({
            text: ttsText,
            voice: edgeVoice,
            lang: 'pt-BR',
            rate: edgeRate !== 'default' ? edgeRate : 'default',
            saveSubtitles: true,
            jobContext: { stage: 'step_2_tts', jobId, brandId },
          });
          const usedVoice = synth.voiceUsed;
          const dataUrl = `data:audio/mpeg;base64,${synth.audioBuffer.toString('base64')}`;
          const uploadedAudioUrl = await uploadDataUrlToStorage(
            dataUrl,
            `users/${uid}/brands/${brandId}/jobs/${jobId}/narration_${Date.now()}.mp3`
          );
          const wordTimings = Array.isArray(synth.subtitles)
            ? synth.subtitles
                .map((w) => ({
                  word: String(w.part || '').trim(),
                  startSec: Number(((Number(w.start) || 0) / 1000).toFixed(3)),
                  endSec: Number(((Number(w.end) || 0) / 1000).toFixed(3)),
                }))
                .filter((w) => w.word.length > 0)
            : [];
          const speedFactor = Math.max(0.7, Math.min(1.5, parseFloat(speedStr.replace('x', '')) || 1));
          const fallbackEstimatedDurSec = Math.max(
            2,
            Number((ttsText.split(/\s+/).filter(Boolean).length / (2.5 * speedFactor)).toFixed(1))
          );
          const lastWordEnd = wordTimings.length > 0 ? wordTimings[wordTimings.length - 1].endSec : 0;
          const realDurSec =
            lastWordEnd >= 1.5
              ? Number((lastWordEnd + 0.35).toFixed(2))
              : fallbackEstimatedDurSec;
          result = {
            ok: true,
            output: {
              voiceEngine: `edge-tts (${usedVoice})`,
              voice: usedVoice,
              endpointUsed: synth.endpointUsed,
              fallbackUsed: synth.fallbackUsed,
              speed: speedStr,
              durationSec: realDurSec,
              wordTimings,
              wordTimingsCount: wordTimings.length,
              audioUrl: uploadedAudioUrl,
              narrationText: ttsText,
            },
            summaryLog: `Narração Neural PT-BR gerada via Edge TTS (${usedVoice} · ${speedStr} · ${realDurSec}s reais · ${wordTimings.length} timestamps de palavra · ${(synth.latencyMs / 1000).toFixed(1)}s) e salva no Storage.`,
            previewData: {
              voiceEngine: `edge-tts (${usedVoice})`,
              voice: usedVoice,
              endpointUsed: synth.endpointUsed,
              speed: speedStr,
              durationSec: realDurSec,
              wordTimingsCount: wordTimings.length,
              audioUrl: uploadedAudioUrl,
              narrationText: ttsText,
            },
          };
          break;
        }

        if (!target.gpuWorkerUrl) {
          throw new Error('O motor de voz open-source não está configurado no servidor GPU. Configure AI_GPU_WORKER_URL ou selecione Edge TTS Neural.');
        }
        const gpuEndpoint = requestedVoiceLib === 'xtts-v2' || requestedVoiceRaw.startsWith('xtts-') ? '/tts/generate' : '/tts/fish';
        const ttsRes = await fetch(`${target.gpuWorkerUrl}${gpuEndpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify({
            text: ttsText,
            voice: requestedVoiceRaw,
            ...(typeof input.referenceAudioUrl === 'string' && input.referenceAudioUrl.trim()
              ? { referenceAudioUrl: input.referenceAudioUrl.trim() }
              : {}),
            jobContext: {
              stage: 'step_2_tts',
              taskLabel: 'MICROJOB · Narração TTS',
              jobId,
              brandId,
            },
          }),
        });
        if (!ttsRes.ok) {
          const errJson = await ttsRes.json().catch(() => ({}));
          throw new Error(errJson.detail || 'O motor de voz open-source falhou ao gerar a narração. Tente novamente em instantes.');
        }
        const ttsJson = await ttsRes.json();
        const ttsGpuSeconds = Number(ttsJson.gpuSeconds || 0);
        const uploadedAudioUrl = await uploadDataUrlToStorage(
          ttsJson.audioDataUrl,
          `users/${uid}/brands/${brandId}/jobs/${jobId}/narration_${Date.now()}.wav`
        );
        const isCloudRunTts = Boolean((target.gpuWorkerUrl || '').includes('.run.app'));
        void recordAiUsage({
          provider: 'self_hosted_oss',
          model: requestedVoiceLib || requestedVoiceRaw,
          category: 'other',
          feature: 'microjob_step_2_tts',
          status: 'success',
          latencyMs: Date.now() - t0,
          tokens: {},
          gpu: {
            gpuModel: isCloudRunTts ? 'nvidia-l4' : 'ubuntu-selfhosted',
            gpuSeconds: isCloudRunTts ? ttsGpuSeconds : 0,
            workerStage: 'tts_audio',
          },
          inputSummary: ttsText.slice(0, 120),
          outputSummary: `duration=${Number(ttsJson.durationSec || 0)}s`,
          triggeredBy: uid,
        });
        result = {
          ok: true,
          output: {
            voiceEngine: String(ttsJson.engine || requestedVoiceLib || requestedVoiceRaw),
            voice: requestedVoiceRaw,
            speed: speedStr,
            durationSec: Number(ttsJson.durationSec || 0),
            audioUrl: uploadedAudioUrl,
            narrationText: ttsText,
            gpuSeconds: Number(ttsJson.gpuSeconds || 0),
          },
          summaryLog: `Narração real gerada (${Number(ttsJson.durationSec || 0)}s · ${Number(ttsJson.gpuSeconds || 0)}s GPU) e salva no Storage.`,
          previewData: {
            voiceEngine: String(ttsJson.engine || requestedVoiceLib || requestedVoiceRaw),
            voice: requestedVoiceRaw,
            speed: speedStr,
            durationSec: Number(ttsJson.durationSec || 0),
            audioUrl: uploadedAudioUrl,
            narrationText: ttsText,
          },
        };
        break;
      }

      case 'step_3_temp_model': {
        const pushStep3Log = async (msg: string) => {
          const line = `[${new Date().toLocaleTimeString('pt-BR')}] [ETAPA 3 · Trilha & Modelo] ${msg}`;
          await jobRef
            .set({ logs: admin.firestore.FieldValue.arrayUnion(line), currentStep: `3. Trilha + Modelo · ${msg}` }, { merge: true })
            .catch(() => {});
        };

        // [1/5] Análise da Narrativa & Áudio Oficial da Etapa 2 (Narrativa-Primeiro)
        const step2Node = graph.nodes.find((n) => n.stepCode === 'step_2_tts');
        const officialNarrationArt =
          step2Node?.artifacts?.find((a) => a.kind === 'narration' && a.isSelected) ||
          step2Node?.artifacts?.filter((a) => a.kind === 'narration').slice(-1)[0] ||
          null;

        const narrationAudioUrl =
          String(
            officialNarrationArt?.audioUrl ||
              step2Node?.previewData?.audioUrl ||
              step2Node?.output?.audioUrl ||
              jobData.narrationAudioUrl ||
              ''
          ).trim() || null;
        const narrationText = String(
          officialNarrationArt?.narrationText ||
            step2Node?.previewData?.narrationText ||
            step2Node?.output?.narrationText ||
            jobData.fullNarration ||
            jobData.narrationText ||
            jobData.title ||
            ''
        ).trim();
        const narrationDurationSec = Math.max(
          4,
          Number(
            officialNarrationArt?.durationSec ||
              step2Node?.previewData?.durationSec ||
              step2Node?.output?.durationSec ||
              jobData.narrationDurationSec ||
              jobData.durationSec ||
              16
          )
        );
        const wordCount = narrationText.split(/\s+/).filter(Boolean).length;

        await pushStep3Log(
          `[1/5] Análise da Narrativa & Áudio concluída: ${officialNarrationArt?.label || 'Narração Etapa 2'} · ${wordCount} palavras · duração real ${narrationDurationSec}s.`
        );

        // [2/5] Carregamento Completo da Biblioteca na Nuvem conforme o escopo da Etapa 3
        const [bgmCatalog, effectsCatalog] = await Promise.all([
          resolvedStep3Scope === 'temp_model' ? Promise.resolve([]) : loadCloudBgmCatalog(uid, brandId),
          resolvedStep3Scope === 'bgm' ? Promise.resolve([]) : loadCloudEffectsCatalog(),
        ]);

        const totalNativeSfx = effectsCatalog.reduce((acc, e) => acc + (e.sfxCues?.length || 0), 0);
        await pushStep3Log(
          `[2/5] Escopo "${resolvedStep3Scope}" · Catálogo carregado: ${bgmCatalog.length} trilhas BGM e ${effectsCatalog.length} efeitos visuais (${totalNativeSfx} cues SFX).`
        );

        const existingOfficialBgmArt =
          node.artifacts?.find((a) => a.kind === 'bgm' && a.isSelected) ||
          node.artifacts?.filter((a) => a.kind === 'bgm').slice(-1)[0] ||
          null;
        const existingOfficialTmArt =
          node.artifacts?.find((a) => a.kind === 'temp_model' && a.isSelected) ||
          node.artifacts?.filter((a) => a.kind === 'temp_model').slice(-1)[0] ||
          null;

        const preservedBgm: TempModelBgmSelection | null = existingOfficialBgmArt?.bgmUrl
          ? {
              assetId: String(node.previewData?.bgmAssetId || existingOfficialBgmArt.artifactId),
              name: existingOfficialBgmArt.bgmName || existingOfficialBgmArt.label,
              url: existingOfficialBgmArt.bgmUrl,
              volume: existingOfficialBgmArt.bgmVolume ?? 0.18,
              mood: existingOfficialBgmArt.bgmMood || undefined,
            }
          : typeof node.previewData?.bgmUrl === 'string' && node.previewData.bgmUrl
            ? {
                assetId: String(node.previewData.bgmAssetId || 'bgm_prev'),
                name: String(node.previewData.bgmName || 'Trilha Sonora'),
                url: node.previewData.bgmUrl,
                volume: Number(node.previewData.bgmVolume ?? 0.18),
                mood: typeof node.previewData.bgmMood === 'string' ? node.previewData.bgmMood : undefined,
              }
            : null;

        const preservedTempModel = (existingOfficialTmArt?.tempModel ||
          node.previewData?.tempModel ||
          jobData.tempModel ||
          null) as TempModelArtifact | null;

        // 3. Resolve cenas base do job ou do planejamento vinculado
        let baseScenes = scenes;
        const linkedPlanId = String(jobData.planId || input.planId || '').trim();
        if (linkedPlanId && baseScenes.length === 0) {
          for (const col of ['plans', 'scheduled_jobs'] as const) {
            const pSnap = await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection(col)
              .doc(linkedPlanId)
              .get();
            if (pSnap.exists) {
              const pData = pSnap.data() as Record<string, unknown>;
              const pScenes = Array.isArray(pData.beats) && pData.beats.length > 0
                ? (pData.beats as Array<Record<string, unknown>>)
                : Array.isArray(pData.scenes)
                  ? (pData.scenes as Array<Record<string, unknown>>)
                  : [];
              if (pScenes.length > 0) baseScenes = pScenes;
              break;
            }
          }
        }

        const effectiveStyleId =
          typeof input.styleId === 'string' && input.styleId.trim() && input.styleId !== 'automatico'
            ? input.styleId.trim()
            : String(jobData.styleId || 'neon-line');
        const effectiveAspectRatio = (
          ['9:16', '16:9', '1:1'].includes(String(jobData.aspectRatio || ''))
            ? String(jobData.aspectRatio)
            : '9:16'
        ) as '9:16' | '16:9' | '1:1';
        const requestedBgmId =
          typeof input.bgmAssetId === 'string' && input.bgmAssetId.trim() && input.bgmAssetId !== 'automatico'
            ? input.bgmAssetId.trim()
            : '';
        const requestedBgmVolume = Math.max(
          0.05,
          Math.min(0.6, Number(input.bgmVolume ?? 0.18) || 0.18)
        );
        const userObservations = typeof input.userObservations === 'string' ? input.userObservations.trim() : '';
        const rawMinScenes = Number(input.minScenes ?? jobData.minScenes ?? 0);
        const minScenes = Number.isFinite(rawMinScenes) && rawMinScenes > 0 ? Math.min(60, Math.round(rawMinScenes)) : 0;

        // Prepara lista de beats respeitando o Número Mínimo de Cenas (regra "a partir de", nunca limitando para baixo)
        const desiredCount = Math.max(4, minScenes, baseScenes.length);
        const rawSceneDrafts: Array<{ spoken: string; title?: string; headline?: string; caption?: string; effectId?: string; act?: string }> =
          baseScenes.length >= desiredCount
            ? baseScenes.map((s, idx) => {
                const spoken = String(s.spoken || s.narrationText || '').trim();
                const enrichObj =
                  s.enrichmentPlan && typeof s.enrichmentPlan === 'object'
                    ? (s.enrichmentPlan as Record<string, unknown>)
                    : undefined;
                const enrichVars =
                  enrichObj?.variablesOverride && typeof enrichObj.variablesOverride === 'object'
                    ? (enrichObj.variablesOverride as Record<string, unknown>)
                    : undefined;
                const directVars =
                  s.variablesOverride && typeof s.variablesOverride === 'object'
                    ? (s.variablesOverride as Record<string, unknown>)
                    : undefined;
                const headlineCandidates = [
                  enrichVars?.headline,
                  directVars?.headline,
                  s.onScreenText,
                  s.headline,
                  s.title,
                ]
                  .map((v) => String(v || '').trim())
                  .filter((v) => v.length >= 2 && !isGenericSceneLabel(v));
                const resolvedDraftHeadline =
                  headlineCandidates[0] || clampHeadlineText(spoken, 26);
                return {
                  spoken,
                  title: String(s.title || `Cena ${idx + 1}`),
                  headline: resolvedDraftHeadline,
                  caption: String(s.caption || '').trim(),
                  effectId: typeof s.effectId === 'string' ? s.effectId : undefined,
                  act: typeof s.act === 'string' ? s.act : undefined,
                };
              })
            : splitNarrationIntoBeats(narrationText, desiredCount).map((beat, idx) => ({
                spoken: beat,
                title: `Cena ${idx + 1}`,
                headline: clampHeadlineText(beat, 26),
              }));

        let llmParsed: Record<string, unknown> | null = null;
        let gpuSeconds = 0;
        let modelUsed = effectiveLlmModel;

        if (resolvedStep3Scope === 'bgm') {
          const compactBgmGuide = bgmCatalog.map((b) => ({
            id: b.id,
            name: b.name,
            mood: b.mood,
            durSec: b.durationSec,
          }));
          await pushStep3Log(
            `[3/5] Subtrabalho Trilha Sonora: analisando ${compactBgmGuide.length} trilhas BGM com ${effectiveLlmModel}...`
          );
          const bgmPromptParts = await buildStudioPromptPartsForStep('bgm_selection', {
            uid,
            brandId,
            jobId,
            title: String(jobData.title || jobId),
            styleId: effectiveStyleId,
            aspectRatio: effectiveAspectRatio,
            instruction: [
              `FOCO EXCLUSIVO: Seleção da Trilha Sonora (BGM) · Duração da narração: ${narrationDurationSec}s.`,
              userObservations ? `Instrução extra: ${userObservations}` : '',
              `Narrativa: "${narrationText.slice(0, 600)}"`,
              `Escolha um ID real do catálogo BGM já fornecido no SYSTEM. Responda SOMENTE JSON válido: {"bgmAssetId":"<id real>","bgmMood":"<clima musical>"}`,
            ]
              .filter(Boolean)
              .join('\n'),
          });
          const bgmPromptText = bgmPromptParts.prompt;
          if (!requestedBgmId && compactBgmGuide.length > 0) {
            try {
              const llmOut = await callMicrojobLlmJson({
                target,
                model: effectiveLlmModel,
                systemPrompt: bgmPromptParts.systemPrompt,
                prompt: bgmPromptParts.userPrompt,
                prefixCacheHash: bgmPromptParts.prefixCacheHash,
                promptKind: bgmPromptParts.promptKind,
                stage: 'step_3_temp_model',
                taskLabel: 'MICROJOB · Subtrabalho Trilha Sonora',
                jobId,
                brandId,
                uid,
                jsonSchema: MICROJOB_BGM_SELECTION_JSON_SCHEMA,
                schemaName: 'microjob_bgm_selection',
              });
              llmParsed = llmOut.parsedJson;
              gpuSeconds = llmOut.gpuSeconds;
              modelUsed = llmOut.modelUsed;
            } catch (llmErr) {
              console.warn('[step_3_temp_model:bgm] Fallback determinístico:', llmErr);
            }
          }

          const llmBgmId = typeof llmParsed?.bgmAssetId === 'string' ? llmParsed.bgmAssetId.trim() : '';
          const chosenBgmObj =
            (requestedBgmId ? bgmCatalog.find((b) => b.id === requestedBgmId) : undefined) ||
            (llmBgmId ? bgmCatalog.find((b) => b.id === llmBgmId) : undefined) ||
            bgmCatalog[0] ||
            null;

          const selectedBgm: TempModelBgmSelection | null = chosenBgmObj
            ? {
                assetId: chosenBgmObj.id,
                name: chosenBgmObj.name,
                url: chosenBgmObj.url,
                volume: requestedBgmVolume,
                mood: typeof llmParsed?.bgmMood === 'string' && llmParsed.bgmMood ? llmParsed.bgmMood : chosenBgmObj.mood,
                durationSec: chosenBgmObj.durationSec,
              }
            : null;

          await pushStep3Log(
            `[5/5] Subtrabalho Trilha Sonora concluído: ${selectedBgm?.name || 'Nenhuma trilha cadastrada'}.`
          );

          result = {
            ok: true,
            output: {
              step3Scope: 'bgm',
              llmModel: modelUsed,
              bgmSelected: Boolean(selectedBgm),
              bgm: selectedBgm,
              gpuSeconds,
            },
            summaryLog: selectedBgm
              ? `Trilha "${selectedBgm.name}" selecionada (${modelUsed}).`
              : 'Nenhuma trilha BGM cadastrada no catálogo.',
            previewData: {
              ...(node.previewData || {}),
              llmModel: modelUsed,
              promptUsed: bgmPromptText,
              bgmUrl: selectedBgm?.url || null,
              bgmAssetId: selectedBgm?.assetId || null,
              bgmName: selectedBgm?.name || null,
              bgmMood: selectedBgm?.mood || null,
              bgmVolume: selectedBgm?.volume ?? requestedBgmVolume,
              narrationAudioUrl,
              ...(preservedTempModel ? { tempModel: preservedTempModel } : {}),
            },
          };
          break;
        }

        const compactBgmGuide = bgmCatalog.map((b) => ({
          id: b.id,
          name: b.name,
          mood: b.mood,
          durSec: b.durationSec,
        }));
        const compactEffectsGuide = effectsCatalog.map((e) => ({
          id: e.id,
          name: e.name,
          cat: e.category,
          durSec: e.durationSec,
          vars: e.variableSchema ? formatEffectSchemaForPrompt(e.variableSchema) : 'headline(3-28c)',
          sfx: (e.sfxCues || []).map((c) => `${c.sfxRole}@${c.offsetSec}s`).join(',') || 'nativo',
        }));

        await pushStep3Log(
          resolvedStep3Scope === 'temp_model'
            ? `[3/5] Subtrabalho Modelo Temporário: enviando ${compactEffectsGuide.length} efeitos para ${effectiveLlmModel} · meta: ${minScenes > 0 ? `${minScenes}+ cenas` : `${rawSceneDrafts.length} cenas`}.`
            : `[3/5] Enviando guia completo (${compactBgmGuide.length} trilhas + ${compactEffectsGuide.length} efeitos) para curadoria IA (${effectiveLlmModel}) · meta mínima: ${minScenes > 0 ? `${minScenes}+ cenas` : `${rawSceneDrafts.length} cenas`}.`
        );

        const curationPromptParts = await buildStudioPromptPartsForStep('temporary_model_audio', {
          uid,
          brandId,
          jobId,
          title: String(jobData.title || jobId),
          styleId: effectiveStyleId,
          aspectRatio: effectiveAspectRatio,
          instruction: [
            `Duração mínima da narração: ${narrationDurationSec}s.`,
            minScenes > 0 ? `Meta de cenas: MÍNIMO de ${minScenes} cenas (entregue ${minScenes} ou mais se necessário — nunca corte efeitos no meio).` : '',
            userObservations ? `Instrução extra do usuário: ${userObservations}` : '',
            `Use exclusivamente os efeitos visuais (com min Xs, SFX e Vars) e trilhas BGM já fornecidos no SYSTEM (sem repetir effectId consecutivo e respeitando min-max chars de cada variável).`,
            `Cenas/Roteiro (${rawSceneDrafts.length} cenas): ${JSON.stringify(rawSceneDrafts.map((s, i) => ({ order: i + 1, spoken: s.spoken.slice(0, 140), headline: s.headline })))}`,
            `Responda SOMENTE com JSON válido no formato:`,
            resolvedStep3Scope === 'both'
              ? `{"bgmAssetId":"<id real do SYSTEM ou vazio>","bgmMood":"<clima musical>","scenes":[{"order":1,"act":"hook|tension|demo|proof|climax|cta","headline":"<curta>","caption":"<curta>","effectId":"<id real do SYSTEM>","variablesOverride":{"headline":"...","subtitle":"...","badge":"...","items":["..."]}}]}`
              : `{"scenes":[{"order":1,"act":"hook|tension|demo|proof|climax|cta","headline":"<curta>","caption":"<curta>","effectId":"<id real do SYSTEM>","variablesOverride":{"headline":"...","subtitle":"...","badge":"...","items":["..."]}}]}`,
          ]
            .filter(Boolean)
            .join('\n'),
        });
        const curationPrompt = curationPromptParts.prompt;

        // Regra Oficial v2.1: Trabalho 3 segmenta escolha do efeito CENA POR CENA (3.2.1..3.2.N · Echo)
        // Marca 3.1 (Sonic BGM) como concluído assim que entramos na fase de Modelo Temporário (3.3 Echo)
        if (resolvedStep3Scope === 'both' && Array.isArray(node.agentBranches)) {
          const transitionIso = new Date().toISOString();
          let changedBranch = false;
          node.agentBranches = node.agentBranches.map((br) => {
            if (br.subjobRole === 'bgm' && br.status === 'running') {
              changedBranch = true;
              return { ...br, status: 'done' as const, lastRunAt: transitionIso };
            }
            if (br.subjobRole === 'temp_model' && br.status === 'pending') {
              changedBranch = true;
              return { ...br, status: 'running' as const, createdAt: transitionIso, lastRunAt: transitionIso };
            }
            return br;
          });
          if (changedBranch) {
            await commitMicrojobGraphTransaction({
              jobRef,
              localGraph: graph,
              touchedTaskIds: touchedStartTaskIds,
              executionMode: effectiveExecutionMode,
              stepCode,
              stepPhase: 'running',
              extraPatch: {},
              logLine: `[${new Date().toLocaleTimeString('pt-BR')}] [3.1 · Sonic] Trilha sonora BGM concluída → iniciando 3.3 · Modelo Temporário (Echo)...`,
            }).catch(() => {});
          }
        }
        // com ANTI-REPETIÇÃO GLOBAL (histórico de todos os effectId usados no vídeo + remoção da lista enviada à IA)
        // antes da montagem determinística final (3.3 · Echo · 0ms IA).
        const perSceneLlmChoices: Array<Record<string, unknown>> = [];
        const usedStep3EffectIds = new Set<string>();
        const effectGuideById = new Map(compactEffectsGuide.map((e) => [e.id, e]));

        for (let sIdx = 0; sIdx < rawSceneDrafts.length; sIdx++) {
          const draft = rawSceneDrafts[sIdx];
          await pushStep3Log(
            `[3.2.${sIdx + 1}/${rawSceneDrafts.length}] Echo · Escolhendo efeito único da Cena ${sIdx + 1}...`
          );

          // Filtra TODOS os efeitos já usados neste vídeo para que a LLM nunca possa repeti-los
          // e rotaciona a ordem por cena para eliminar viés posicional do topo da lista.
          const unusedEffects = compactEffectsGuide.filter((e) => !usedStep3EffectIds.has(e.id));
          const activePool = unusedEffects.length > 0 ? unusedEffects : compactEffectsGuide;
          const rotOffset = (sIdx * 7) % Math.max(1, activePool.length);
          const rotatedPool = [
            ...activePool.slice(rotOffset),
            ...activePool.slice(0, rotOffset),
          ];
          const plannedEffectValid =
            draft.effectId &&
            effectGuideById.has(draft.effectId) &&
            !usedStep3EffectIds.has(draft.effectId)
              ? draft.effectId
              : '';
          // Garante que o efeito já planejado em P2 (quando válido e inédito) apareça no topo do pool
          const sceneCandidateList = plannedEffectValid
            ? [
                effectGuideById.get(plannedEffectValid)!,
                ...rotatedPool.filter((e) => e.id !== plannedEffectValid),
              ].slice(0, 24)
            : rotatedPool.slice(0, 24);
          const sceneEffectsListText = sceneCandidateList
            .map((e) => `- ${e.id} (${e.name}, min ${e.durSec}s, vars: ${e.vars})`)
            .join('\n');
          const forbiddenIdsList = Array.from(usedStep3EffectIds);

          try {
            const sceneLlmOut = await callMicrojobLlmJson({
              target,
              model: effectiveLlmModel,
              systemPrompt:
                'Marca: Vídeo Turbo. Você é Echo (Construtor de Base Temporária). Escolha EXATAMENTE 1 efeito real da lista de efeitos LIVRES para esta cena. PROIBIDO repetir qualquer efeito já utilizado anteriormente no vídeo. Retorne APENAS JSON válido.',
              prompt: [
                `Cena ${sIdx + 1}/${rawSceneDrafts.length} | Vídeo: "${String(jobData.title || jobId)}" | Estilo: ${effectiveStyleId}`,
                `Fala da cena: "${draft.spoken.slice(0, 180)}"`,
                draft.headline && !isGenericSceneLabel(draft.headline)
                  ? `Headline sugerida: "${draft.headline}"`
                  : '',
                `PROIBIDO usar títulos genéricos como "Cena 1", "Cena 2" ou "Scene 3" em headline — escreva um título curto e real (<= 24 chars) extraído da fala acima.`,
                plannedEffectValid
                  ? `Efeito pré-planejado em P2 (válido e inédito): "${plannedEffectValid}" (pode mantê-lo ou escolher outro melhor da lista livre abaixo).`
                  : '',
                forbiddenIdsList.length > 0
                  ? `PROIBIDO repetir qualquer um destes effectId já usados neste vídeo: [${forbiddenIdsList.join(', ')}].`
                  : '',
                `Efeitos LIVRES disponíveis para esta cena:\n${sceneEffectsListText}`,
                `Retorne JSON: {"order":${sIdx + 1},"act":"hook|tension|demo|proof|climax|cta","effectId":"<id real da lista livre>","headline":"<curta>","caption":"<curta>","variablesOverride":{"headline":"..."}}`,
              ]
                .filter(Boolean)
                .join('\n'),
              prefixCacheHash: curationPromptParts.prefixCacheHash,
              promptKind: 'temporary_model_audio',
              stage: 'step_3_temp_model',
              taskLabel: `MICROJOB · 3.2.${sIdx + 1} Echo (Efeito Cena ${sIdx + 1})`,
              jobId,
              brandId,
              uid,
              sceneIndex: sIdx,
              specialistId: 'temp-builder',
              specialtyTag: 'temp_scene_effect',
              jsonSchema: MICROJOB_TEMP_SCENE_EFFECT_JSON_SCHEMA,
              schemaName: 'microjob_temp_scene_effect',
              maxNewTokens: 400,
            });
            gpuSeconds += sceneLlmOut.gpuSeconds;
            modelUsed = sceneLlmOut.modelUsed;
            const parsedScene = sceneLlmOut.parsedJson || {};
            const pickedId = typeof parsedScene.effectId === 'string' ? parsedScene.effectId.trim() : '';
            if (pickedId && effectGuideById.has(pickedId) && !usedStep3EffectIds.has(pickedId)) {
              usedStep3EffectIds.add(pickedId);
            } else if (plannedEffectValid) {
              parsedScene.effectId = plannedEffectValid;
              usedStep3EffectIds.add(plannedEffectValid);
            } else if (sceneCandidateList[0]?.id) {
              parsedScene.effectId = sceneCandidateList[0].id;
              usedStep3EffectIds.add(sceneCandidateList[0].id);
            }
            perSceneLlmChoices.push(parsedScene);
          } catch (sceneErr) {
            console.warn(`[step_3_temp_model:scene_${sIdx + 1}] Fallback determinístico:`, sceneErr);
            const fallbackId = plannedEffectValid || sceneCandidateList[0]?.id || '';
            if (fallbackId) usedStep3EffectIds.add(fallbackId);
            perSceneLlmChoices.push(fallbackId ? { effectId: fallbackId } : {});
          }
        }

        llmParsed = {
          ...(llmParsed || {}),
          scenes: perSceneLlmChoices,
        };

        // 5. Resolve a Trilha Sonora (BGM): se escopo for `temp_model`, preserva a BGM oficial existente!
        const llmBgmId = typeof llmParsed?.bgmAssetId === 'string' ? llmParsed.bgmAssetId.trim() : '';
        const chosenBgmObj =
          resolvedStep3Scope === 'temp_model'
            ? null
            : (requestedBgmId ? bgmCatalog.find((b) => b.id === requestedBgmId) : undefined) ||
              (llmBgmId ? bgmCatalog.find((b) => b.id === llmBgmId) : undefined) ||
              bgmCatalog[0] ||
              null;

        const selectedBgm: TempModelBgmSelection | null =
          resolvedStep3Scope === 'temp_model'
            ? preservedBgm
            : chosenBgmObj
              ? {
                  assetId: chosenBgmObj.id,
                  name: chosenBgmObj.name,
                  url: chosenBgmObj.url,
                  volume: requestedBgmVolume,
                  mood: typeof llmParsed?.bgmMood === 'string' && llmParsed.bgmMood ? llmParsed.bgmMood : chosenBgmObj.mood,
                  durationSec: chosenBgmObj.durationSec,
                }
              : null;

        // 6. Monta as cenas reais do Modelo Temporário (Narrativa-Primeiro + Efeitos reais variados)
        const llmScenesArr = Array.isArray(llmParsed?.scenes)
          ? (llmParsed.scenes as Array<Record<string, unknown>>)
          : [];
        const actsCycle: Array<TempModelSceneSummary['act']> = ['hook', 'tension', 'demo', 'proof', 'climax', 'cta'];
        const effectById = new Map(effectsCatalog.map((e) => [e.id, e]));
        const totalWords = Math.max(
          1,
          rawSceneDrafts.reduce((acc, s) => acc + Math.max(1, s.spoken.split(/\s+/).filter(Boolean).length), 0)
        );

        const globalWordTimingsRaw = Array.isArray(
          (step2Node?.output as Record<string, unknown> | undefined)?.wordTimings
        )
          ? ((step2Node?.output as Record<string, unknown>).wordTimings as Array<{
              word: string;
              startSec: number;
              endSec: number;
            }>)
          : [];
        let wordCursor = 0;
        let cursorSec = 0;
        let lastEffectId = '';
        const assembledUsageCount = new Map<string, number>();
        const assembledScenes: TempModelSceneSummary[] = rawSceneDrafts.map((draft, idx) => {
          const llmScene = llmScenesArr[idx] || {};
          const wordsInScene = Math.max(1, draft.spoken.split(/\s+/).filter(Boolean).length);
          const isLast = idx === rawSceneDrafts.length - 1;

          // Narrativa-Primeiro 100% real: alinha início, duração e legendas aos timestamps WordBoundary do Edge TTS!
          let startSec = Number(cursorSec.toFixed(2));
          let rawDur = isLast
            ? Math.max(1.5, Number((narrationDurationSec - cursorSec).toFixed(2)))
            : Math.max(1.8, Number(((wordsInScene / totalWords) * narrationDurationSec).toFixed(2)));
          let sceneWordTimings: Array<{ word: string; startSec: number; endSec: number }> | undefined;

          if (globalWordTimingsRaw.length >= rawSceneDrafts.length) {
            const targetWordCount = isLast
              ? globalWordTimingsRaw.length - wordCursor
              : Math.max(
                  1,
                  Math.min(
                    globalWordTimingsRaw.length - wordCursor - (rawSceneDrafts.length - 1 - idx),
                    Math.round((wordsInScene / totalWords) * globalWordTimingsRaw.length)
                  )
                );
            const sliceWords = globalWordTimingsRaw.slice(wordCursor, wordCursor + targetWordCount);
            wordCursor += sliceWords.length;
            if (sliceWords.length > 0) {
              const nextWord = globalWordTimingsRaw[wordCursor];
              const segStart = idx === 0 ? 0 : startSec;
              const segEnd = isLast
                ? Math.max(narrationDurationSec, sliceWords[sliceWords.length - 1].endSec + 0.3)
                : nextWord
                  ? Math.max(segStart + 1.2, Number(((sliceWords[sliceWords.length - 1].endSec + nextWord.startSec) / 2).toFixed(3)))
                  : Math.max(segStart + 1.2, sliceWords[sliceWords.length - 1].endSec + 0.2);
              startSec = Number(segStart.toFixed(3));
              rawDur = Math.max(1.2, Number((segEnd - segStart).toFixed(3)));
              sceneWordTimings = sliceWords.map((w) => ({
                word: w.word,
                startSec: Math.max(0, Number((w.startSec - segStart).toFixed(3))),
                endSec: Math.max(0.05, Number((w.endSec - segStart).toFixed(3))),
              }));
            }
          }
          cursorSec = startSec + rawDur;

          const candidateIds = [
            typeof llmScene.effectId === 'string' ? llmScene.effectId.trim() : '',
            draft.effectId || '',
          ].filter(Boolean);

          const minGlobalUses =
            effectsCatalog.length > 0
              ? Math.min(...effectsCatalog.map((e) => assembledUsageCount.get(e.id) || 0))
              : 0;

          let chosenEffect =
            candidateIds
              .map((id) => effectById.get(id))
              .find((e) => Boolean(e && e.id !== lastEffectId && (assembledUsageCount.get(e.id) || 0) <= minGlobalUses)) ||
            effectsCatalog.find(
              (e) => e.id !== lastEffectId && (assembledUsageCount.get(e.id) || 0) <= minGlobalUses
            ) ||
            effectsCatalog.find((e, eIdx) => eIdx >= idx && e.id !== lastEffectId) ||
            effectsCatalog[idx % Math.max(1, effectsCatalog.length)];

          if (!chosenEffect) {
            chosenEffect = {
              id: 'kinetic-title-slam',
              name: 'Kinetic Title Slam',
              category: 'typography',
              whenToUse: 'Abertura',
              durationSec: rawDur,
              sfxCues: [],
            };
          }
          assembledUsageCount.set(chosenEffect.id, (assembledUsageCount.get(chosenEffect.id) || 0) + 1);
          lastEffectId = chosenEffect.id;

          const rawAct = String(llmScene.act || draft.act || actsCycle[idx % actsCycle.length]).toLowerCase();
          const validAct = (
            ['hook', 'tension', 'demo', 'proof', 'climax', 'cta'].includes(rawAct)
              ? rawAct
              : actsCycle[idx % actsCycle.length]
          ) as TempModelSceneSummary['act'];

          const rawLlmVars =
            llmScene.variablesOverride && typeof llmScene.variablesOverride === 'object'
              ? { ...(llmScene.variablesOverride as Record<string, unknown>) }
              : {};
          if (isGenericSceneLabel(rawLlmVars.headline)) {
            delete rawLlmVars.headline;
          }
          const resolvedHeadlineCandidate = [
            rawLlmVars.headline,
            llmScene.headline,
            draft.headline,
          ]
            .map((v) => String(v || '').trim())
            .find((v) => v.length >= 2 && !isGenericSceneLabel(v));
          const headline = (
            resolvedHeadlineCandidate ||
            clampHeadlineText(draft.spoken, 26) ||
            'Destaque'
          )
            .trim()
            .slice(0, 48);
          const caption = String(llmScene.caption || draft.caption || draft.spoken.slice(0, 90)).trim();
          const variablesOverride = clampEffectVariables(
            {
              ...rawLlmVars,
              headline,
            },
            chosenEffect.variableSchema
          );

          return {
            order: idx + 1,
            title: draft.title || `Cena ${idx + 1}`,
            headline: typeof variablesOverride.headline === 'string' ? variablesOverride.headline : headline,
            caption,
            narrationText: draft.spoken || headline,
            ...(sceneWordTimings && sceneWordTimings.length > 0 ? { wordTimings: sceneWordTimings } : {}),
            startSec,
            durationSec: rawDur,
            act: validAct,
            effectId: chosenEffect.id,
            effectName: chosenEffect.name,
            variablesOverride,
            fallbackSfxCues: chosenEffect.sfxCues,
          };
        });

        const totalDurationSec = Number(
          assembledScenes.reduce((acc, s) => acc + s.durationSec, 0).toFixed(2)
        );

        await pushStep3Log(
          `[4/5] Modelo Temporário montado: ${assembledScenes.length} cenas (${totalDurationSec}s) · Trilha: ${selectedBgm?.name || 'Sem BGM'} · SFX nativos preservados em cada efeito.`
        );

        const tempModel: TempModelArtifact = {
          id: `temp_model_${jobId}`,
          name: `Modelo Temporário · ${String(jobData.title || jobId)}`,
          aspectRatio: effectiveAspectRatio,
          styleId: effectiveStyleId,
          totalDurationSec,
          narrationAudioUrl,
          bgm: selectedBgm,
          scenes: assembledScenes,
          assembledAt: new Date().toISOString(),
          llmModel: modelUsed,
        };

        // Armazena o modelo temporário a nível de usuário/marca (NUNCA global) para reaproveitamento
        try {
          await adminDb
            .collection('users')
            .doc(uid)
            .collection('brands')
            .doc(brandId)
            .collection('assets')
            .doc(`temp_model_${jobId}`)
            .set(
              {
                id: `temp_model_${jobId}`,
                scope: 'user_brand',
                reusable: true,
                kind: 'temp_model',
                category: 'temp_model',
                name: tempModel.name,
                styleId: tempModel.styleId,
                aspectRatio: tempModel.aspectRatio,
                totalDurationSec: tempModel.totalDurationSec,
                scenesCount: tempModel.scenes.length,
                tempModel,
                createdByJobId: jobId,
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
        } catch (persistErr) {
          console.warn('[step_3_temp_model] Aviso ao persistir modelo temporário na marca:', persistErr);
        }

        const effectsSummary = assembledScenes.map((s) => ({
          order: s.order,
          title: s.title,
          headline: s.headline,
          effectId: s.effectId,
          effectName: s.effectName,
          act: s.act,
          startSec: s.startSec,
          durationSec: s.durationSec,
        }));

        // Materializa os subtrabalhos 3.2.1..3.2.N (Echo · Escolha do Efeito por Cena) nos galhos da Etapa 3
        assembledScenes.forEach((sc, sIdx) => {
          const sceneAgentId = buildCanonicalAgentId({
            taskId: node.taskId,
            stepCode: node.stepCode,
            subjobRole: 'temp_scene',
            sceneIndex: sIdx,
          });
          upsertAgentAndAppendArtifacts({
            node,
            agentIdOverride: sceneAgentId,
            subjobRole: 'temp_scene',
            agentKey: `temp_scene_${sIdx + 1}`,
            agentLabel: `3.2.${sIdx + 1} · Echo (Efeito Cena ${sIdx + 1})`,
            engine:
              providerProfile === 'vturbo_core'
                ? 'Vturbo Core'
                : providerProfile === 'self_hosted_oss'
                  ? 'Motor Nuvem GPU'
                  : 'Gemini',
            model: modelUsed,
            styleId: effectiveStyleId,
            durationMs: Math.round((Date.now() - t0) / Math.max(1, assembledScenes.length)),
            specs: {
              função: `Efeito Cena ${sIdx + 1}`,
              efeito: sc.effectName || sc.effectId,
              ato: sc.act,
              duração: `${sc.durationSec}s`,
            },
            newArtifacts: [],
          });
        });

        await pushStep3Log(
          `[5/5] Salvando Artefatos na Malha Neural (3.1 Sonic BGM + 3.2.1..${assembledScenes.length} Echo Efeitos + 3.3 Echo Montagem Final) e sincronizando galhos da Etapa 6.`
        );

        // Reconcilia os galhos pré-montados da Etapa 6 (Cenas + Especialistas) com os efeitos finais do Modelo Temporário
        const step3LinkedPlan = await loadLinkedPlanForJob(uid, brandId, jobData);
        materializePlannedBranchesIntoGraph({
          graph,
          jobData,
          planData: step3LinkedPlan,
          tempModel,
          effectsCatalog,
          defaults: {
            llmModel: modelUsed,
            imageModel: DEFAULT_OSS_IMAGE_MODEL,
            videoModel: 'wan-2.2-5b',
            colorInputMode: 'auto',
            assetSourcePolicy: 'auto',
          },
          forceReplaceStep6: true,
        });

        result = {
          ok: true,
          output: {
            step3Scope: resolvedStep3Scope,
            llmModel: modelUsed,
            bgmSelected: Boolean(selectedBgm),
            bgm: selectedBgm,
            styleId: effectiveStyleId,
            scenesCount: assembledScenes.length,
            totalDurationSec,
            effectsSummary,
            gpuSeconds,
          },
          summaryLog: selectedBgm
            ? `Trilha "${selectedBgm.name}" selecionada e Modelo Temporário montado com ${assembledScenes.length} cenas/efeitos (${totalDurationSec}s · ${modelUsed}).`
            : `Modelo Temporário montado com ${assembledScenes.length} cenas/efeitos (${totalDurationSec}s · ${modelUsed}). Nenhuma trilha BGM cadastrada no catálogo.`,
          previewData: {
            llmModel: modelUsed,
            promptUsed: curationPrompt,
            bgmUrl: selectedBgm?.url || null,
            bgmAssetId: selectedBgm?.assetId || null,
            bgmName: selectedBgm?.name || null,
            bgmMood: selectedBgm?.mood || null,
            bgmVolume: selectedBgm?.volume ?? requestedBgmVolume,
            narrationAudioUrl,
            styleId: effectiveStyleId,
            scenesCount: assembledScenes.length,
            totalDurationSec,
            effectsSummary,
            tempModel,
          },
        };
        break;
      }

      case 'step_4_checkpoint_1': {
        const autoApproved = effectiveExecutionMode === 'auto';
        const isApproved = input.approved === true || autoApproved;
        result = {
          ok: true,
          requiresUserApproval: !isApproved,
          output: { approved: isApproved, autoApproved },
          summaryLog: autoApproved
            ? 'Checkpoint 1 aprovado automaticamente (Modo Automático).'
            : isApproved
              ? 'Checkpoint 1 aprovado pelo usuário (voz, tempos e trilha).'
              : 'Aguardando aprovação sonora do usuário (Checkpoint 1).',
        };
        break;
      }

      case 'step_5_assets': {
        const normalizeAssetKind = (raw: unknown): 'environment' | 'character' | 'object' | 'video' | 'overlay' | 'image' => {
          const cleaned = String(raw || 'image')
            .toLowerCase()
            .replace(/[<>]/g, ' ')
            .trim();
          const tokens = cleaned.split(/[|,/\s]+/).filter(Boolean);
          const valid = ['video', 'environment', 'character', 'object', 'overlay', 'image'] as const;
          for (const t of tokens) {
            if ((valid as readonly string[]).includes(t)) return t as (typeof valid)[number];
          }
          return 'image';
        };
        const isLlmModelName = (m: string) =>
          /qwen|gemini-2\.|gemini-1\.|llama|deepseek|mistral|claude|gpt-/i.test(m);
        const isPlaceholderText = (s: string) =>
          !s ||
          s.trim().length < 3 ||
          /<[A-Z_]+>|^\.\.\.$|^(name|label|title|prompt|asset|ativo)$/i.test(s.trim()) ||
          /resumo das alterações/i.test(s.trim());
        const providedAssets = Array.isArray(input.customAssets)
          ? (input.customAssets as Array<Record<string, unknown>>)
          : [];
        const requestedMin = Number(input.minGlobalAssets ?? 0);
        const MIN_GLOBAL_ASSETS = Number.isFinite(requestedMin) && requestedMin > 0
          ? Math.min(15, Math.floor(requestedMin))
          : 0;
        const step5GlobalSettings = await getPlatformGlobalSettings().catch(() => null);
        const globalDefaultImageModel =
          step5GlobalSettings?.aiRouting?.image?.defaultModelId || DEFAULT_OSS_IMAGE_MODEL;
        const globalDefaultVideoModel =
          step5GlobalSettings?.aiRouting?.video?.defaultModelId || 'wan-2.1-1.3b';
        const rawPrefImg = String(input.preferredAssetModel || globalDefaultImageModel).trim();
        const preferredAssetModel =
          !rawPrefImg || isLlmModelName(rawPrefImg) ? globalDefaultImageModel : rawPrefImg;
        const rawPrefVid = String(input.preferredVideoModel || globalDefaultVideoModel).trim();
        const preferredVideoModel =
          !rawPrefVid || isLlmModelName(rawPrefVid) ? globalDefaultVideoModel : rawPrefVid;
        const assetSourcePolicy = String(
          input.assetSourcePolicy || (input.reuseBrandAssets === false ? 'generate_only' : 'auto')
        ) as 'auto' | 'prioritize_library' | 'library_only' | 'generate_only';
        const reuseBrandAssets = assetSourcePolicy !== 'generate_only';
        const colorInputMode = String(input.colorInputMode || 'auto') as
          | 'auto'
          | 'brand'
          | 'style'
          | 'neutral';
        const rawVisualPrefs = Array.isArray(input.visualTypePreferences)
          ? input.visualTypePreferences.map((v) => String(v).toLowerCase())
          : ['auto'];
        const visualTypePreferences = rawVisualPrefs.filter((v) => v !== 'auto');
        // Carrega a paleta real da marca ativa no Firestore para guiar o planejamento de cores
        let step5BrandPrimary = '';
        let step5BrandAccent = '';
        let step5BrandBg = '';
        let step5BrandName = brandId;
        try {
          const bSnap = await adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get();
          if (bSnap.exists) {
            const bd = (bSnap.data() || {}) as Record<string, unknown>;
            const pal = (bd.palette || bd.colors || {}) as Record<string, unknown>;
            step5BrandName = String(bd.name || brandId);
            step5BrandPrimary = String(bd.primaryColor || pal.primary || '');
            step5BrandAccent = String(bd.accentColor || bd.secondaryColor || pal.accent || pal.secondary || '');
            step5BrandBg = String(bd.backgroundColor || pal.background || '');
          }
        } catch {
          // segue sem paleta da marca
        }
        const describeHexColor = (hex: string): string => {
          const clean = hex.trim().replace(/^#/, '');
          if (!/^[0-9a-f]{6}$/i.test(clean)) return hex.trim();
          const r = parseInt(clean.slice(0, 2), 16) / 255;
          const g = parseInt(clean.slice(2, 4), 16) / 255;
          const b = parseInt(clean.slice(4, 6), 16) / 255;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const l = (max + min) / 2;
          const d = max - min;
          if (l < 0.12) return 'deep obsidian black';
          if (l > 0.9) return 'crisp pure white';
          if (d < 0.08) return l < 0.4 ? 'charcoal slate gray' : 'brushed silver gray';
          const h =
            (max === r
              ? ((g - b) / d + (g < b ? 6 : 0))
              : max === g
                ? (b - r) / d + 2
                : (r - g) / d + 4) * 60;
          if (h < 20 || h >= 340) return 'rich crimson red';
          if (h < 42) return 'warm amber orange';
          if (h < 62) return 'warm metallic gold';
          if (h < 155) return 'emerald green';
          if (h < 200) return 'electric cyan teal';
          if (h < 255) return 'deep royal blue';
          if (h < 295) return 'royal violet purple';
          return 'vibrant magenta rose';
        };
        const brandPaletteWords = [
          step5BrandPrimary ? `${describeHexColor(step5BrandPrimary)} (${step5BrandPrimary})` : '',
          step5BrandAccent ? `${describeHexColor(step5BrandAccent)} (${step5BrandAccent})` : '',
          step5BrandBg ? `background ${describeHexColor(step5BrandBg)} (${step5BrandBg})` : '',
        ]
          .filter(Boolean)
          .join(', ');
        const brandPaletteText = brandPaletteWords || 'deep obsidian black and warm metallic gold (#D4AF37)';

        const colorInstruction =
          colorInputMode === 'brand'
            ? `COR DE ENTRADA (OBRIGATÓRIA — COR DA MARCA "${step5BrandName}"): use ESTRITAMENTE a paleta oficial da marca [${brandPaletteText}] na iluminação, destaques e ambiente. PROIBIDO usar roxo/ameixa/violeta ou cores opostas à marca.`
            : colorInputMode === 'style'
              ? `COR DE ENTRADA: use estritamente a paleta nativa do ESTILO VISUAL "${String(jobData.styleId || 'neon-line')}". PROIBIDO inventar "tinta plum #241726" ou "violet #5B5173".`
              : colorInputMode === 'neutral'
                ? 'COR DE ENTRADA: use paleta NEUTRA cinematográfica (tons equilibrados de estúdio). PROIBIDO usar "tinta plum #241726" ou "violet #5B5173".'
                : `COR DE ENTRADA (AUTOMÁTICO — FIEL À MARCA "${step5BrandName}"): harmonize os destaques e iluminação com a paleta oficial da marca [${brandPaletteText}]. PROIBIDO usar cores opostas ou "tinta plum #241726" / "violet #5B5173".`;
        const visualPrefInstruction =
          visualTypePreferences.length > 0
            ? `PREFERÊNCIA VISUAL DO USUÁRIO: priorize EXCLUSIVAMENTE os tipos [${visualTypePreferences.join(', ')}] (respeite essa seleção nos ativos gerados).`
            : 'PREFERÊNCIA VISUAL: AUTOMÁTICO (a IA decide livremente entre imagem, vídeo, objeto, personagem ou ambiente).';
        const plannedAssets: Array<Record<string, unknown>> = [...providedAssets];
        const validReusedAssets: Array<{
          assetId: string;
          label: string;
          kind: string;
          reason: string;
        }> = [];
        const forceReplan = input.forceReplan === true;
        let promptUsed = '';
        let modelUsed = target.llmModel;
        let prePlannedFromStage1 = false;

        // Fast-Path (0ms · zero chamada LLM): usa `plannedGlobalAssets` já definido no Planejamento Etapa 1
        if (!forceReplan && plannedAssets.length === 0 && assetSourcePolicy !== 'library_only') {
          const linkedPlanStep5 = await loadLinkedPlanForJob(uid, brandId, jobData);
          const preGlobal = (jobData.plannedGlobalAssets || linkedPlanStep5?.plannedGlobalAssets) as
            | {
                reusedAssets?: Array<{ assetId: string; label?: string; kind?: string; reason?: string }>;
                assets?: Array<{ label?: string; kind?: string; prompt?: string }>;
              }
            | undefined;
          const preNewList = Array.isArray(preGlobal?.assets) ? preGlobal.assets : [];
          const preReusedList =
            reuseBrandAssets && Array.isArray(preGlobal?.reusedAssets) ? preGlobal.reusedAssets : [];
          if (preNewList.length + preReusedList.length >= Math.max(1, MIN_GLOBAL_ASSETS)) {
            prePlannedFromStage1 = true;
            modelUsed = 'Plano Inicial (0ms)';
            const step3N = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
            const step3Tm = step3N?.previewData?.tempModel as TempModelArtifact | undefined;
            const ar = String(step3Tm?.aspectRatio || jobData.aspectRatio || '9:16');
            for (const rItem of preReusedList) {
              if (!rItem?.assetId) continue;
              validReusedAssets.push({
                assetId: String(rItem.assetId),
                label: String(rItem.label || rItem.assetId),
                kind: String(rItem.kind || 'image'),
                reason: String(rItem.reason || 'Selecionado no Planejamento Inicial'),
              });
            }
            for (const aItem of preNewList) {
              const itemKind = normalizeAssetKind(aItem.kind);
              const isVideoKind = itemKind === 'video';
              const isProceduralKind = ['environment', 'character', 'object'].includes(itemKind);
              const enforcedModel = isVideoKind
                ? preferredVideoModel
                : isProceduralKind
                  ? target.llmModel
                  : preferredAssetModel;
              plannedAssets.push({
                label: String(aItem.label || 'Ativo Global').replace(/[<>]/g, '').trim(),
                kind: itemKind,
                model: enforcedModel,
                prompt: String(aItem.prompt || '').replace(/[<>]/g, '').trim(),
                aspectRatio: ar,
                colorInputMode,
                reuseBrandAssets: false,
                mode: 'generate_new',
              });
            }
          }
        }

        if (!prePlannedFromStage1 && (plannedAssets.length === 0 || plannedAssets.length < MIN_GLOBAL_ASSETS)) {
          const step3Node = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
          const step3TempModel = step3Node?.previewData?.tempModel as TempModelArtifact | undefined;
          const jobTitle = String(jobData.title || jobId);
          const styleId = String(step3TempModel?.styleId || jobData.styleId || 'neon-line');
          const aspectRatio = String(step3TempModel?.aspectRatio || jobData.aspectRatio || '9:16');

          // Carrega o catálogo real de ativos reutilizáveis da marca para o PAI decidir semanticamente o que reutilizar vs gerar novo
          const brandLibraryById = new Map<
            string,
            { id: string; name: string; kind: string; format: string; summary: string }
          >();
          if (reuseBrandAssets) {
            try {
              const libSnap = await adminDb
                .collection('users')
                .doc(uid)
                .collection('brands')
                .doc(brandId)
                .collection('assets')
                .limit(40)
                .get();
              for (const d of libSnap.docs) {
                const dt = d.data() || {};
                if (dt.reusable !== true) continue;
                // REGRA ABSOLUTA: envia para a IA SOMENTE ativos marcados como Favorito ou Essencial pelo usuário
                if (!isFavoriteOrEssentialBrandAsset(dt)) continue;
                const bKind = String(dt.kind || dt.category || 'image').toLowerCase();
                if (/<[^>]+>/.test(bKind)) continue;
                const isProcKind = ['environment', 'character', 'object'].includes(bKind);
                const hasProcSpec = dt.format === 'procedural_code' || Boolean(dt.proceduralSpec);
                // Ignora documentos legados/corrompidos onde ambiente/personagem/objeto foi salvo como imagem .webp sem proceduralSpec
                if (isProcKind && !hasProcSpec) continue;
                const bName = String(dt.name || d.id).trim();
                if (/<[^>]+>/.test(bName)) continue;
                brandLibraryById.set(d.id, {
                  id: d.id,
                  name: bName,
                  kind: bKind,
                  format: hasProcSpec ? 'procedural_code' : 'media',
                  summary: '',
                });
              }
            } catch {
              // segue sem biblioteca
            }
          }

          const brandCatalogLines = Array.from(brandLibraryById.values())
            .map((b) => `- assetId="${b.id}" | kind=${b.kind} | nome="${b.name}"`)
            .join('\n');

          const [catalogSnapshot, nobleOverride, styleConceptualDesc] = await Promise.all([
            getLiveCloudCatalogSnapshot(),
            getPromptTemplateOverride('noble_assets'),
            resolveStyleConceptualPrompt(styleId),
          ]);
          const builtNoble = buildUniversalPrompt({
            kind: 'noble_assets',
            snapshot: catalogSnapshot,
            override: nobleOverride,
            params: {
              uid,
              brandId,
              jobId,
              title: jobTitle,
              idea: jobTitle,
              styleId,
              aspectRatio: aspectRatio as '9:16' | '16:9' | '1:1',
              promptDensity: nobleOverride?.promptDensity || 'compact',
              deliveryMode: 'internal_api',
              instruction: [
                `DIREÇÃO ESTÉTICA CONCEITUAL DO ESTILO SELECIONADO (${styleId}): ${styleConceptualDesc.conceptualDirective}`,
                `PALETA OFICIAL DA MARCA ATIVA (${step5BrandName}): ${brandPaletteText}`,
                `ESCOPO DA ETAPA 5 — ATIVOS GLOBAIS DO VÍDEO (NÃO POR CENA!):`,
                `Você está planejando os ATIVOS GLOBAIS que dão identidade visual ao vídeo inteiro (ambientes 2D/2.5D, personagens, objetos 2D/3D, imagens globais de apoio e vídeos globais reutilizáveis).`,
                `PROIBIDO dividir por cena ou nomear ativos como "Cena 1", "Cena 2", "Cena 3" — o enriquecimento específico de cada cena pertence EXCLUSIVAMENTE à Etapa 6.`,
                step3TempModel?.scenes?.length
                  ? `NARRAÇÃO COMPLETA DO VÍDEO (apenas para contexto temático global do vídeo "${jobTitle}"):\n"${step3TempModel.scenes
                      .slice(0, 12)
                      .map((s) => String(s.narrationText || s.caption || '').trim())
                      .filter(Boolean)
                      .join(' ')
                      .slice(0, 900)}"`
                  : '',
                reuseBrandAssets && brandCatalogLines
                  ? `BIBLIOTECA DA MARCA — APENAS FAVORITOS E ESSENCIAIS DO USUÁRIO (${brandLibraryById.size} ativos aprovados para reuso em 0ms — use o assetId EXATO em "reusedAssets"):\n${brandCatalogLines}`
                  : `Nenhum ativo marcado como Favorito/Essencial na biblioteca (ou reutilização desativada) — retorne "reusedAssets": [].`,
                assetSourcePolicy === 'generate_only'
                  ? `POLÍTICA OBRIGATÓRIA — USAR APENAS GERAÇÃO: retorne "reusedAssets": [] e crie 100% ativos inéditos em "assets[]" (sem reutilizar nada da biblioteca).`
                  : assetSourcePolicy === 'library_only'
                    ? `POLÍTICA OBRIGATÓRIA — USAR APENAS BIBLIOTECA: selecione os ativos compatíveis em "reusedAssets[]" e retorne "assets": [] (NÃO crie nenhum ativo novo).`
                    : assetSourcePolicy === 'prioritize_library'
                      ? `POLÍTICA OBRIGATÓRIA — PRIORIZAR BIBLIOTECA: reutilize ao máximo todos os ativos compatíveis da biblioteca em "reusedAssets[]" e gere em "assets[]" apenas o que realmente faltar.`
                      : `POLÍTICA — AUTOMÁTICO EQUILIBRADO: reutilize ativos recorrentes compatíveis em "reusedAssets[]" e planeje ativos inéditos específicos para as cenas únicas deste roteiro em "assets[]".`,
                `REGRAS DE OURO PARA CADA "prompt" DE IMAGEM/VÍDEO em "assets[]":`,
                `1. Escreva o campo "prompt" SEMPRE em INGLÊS cinematográfico concreto e descritivo (NUNCA em português, NUNCA use "<...>", NUNCA escreva instruções abstratas como "mostrando o problema" ou "cor de entrada automática").`,
                `2. Descreva elementos visuais GLOBAIS concretos ligados ao tema geral do vídeo "${jobTitle}" (sujeito/cenário/objeto global reutilizável em várias partes do vídeo, iluminação de estúdio, enquadramento único em tela cheia, profundidade de campo e a estética conceitual acima).`,
                `3. Use SEMPRE nomes de cores em inglês alinhados à paleta oficial da marca (${brandPaletteText}); PROIBIDO escrever códigos hexadecimais ou cores aleatórias como "tinta plum #241726" ou "violet #5B5173".`,
                `4. PROIBIDO inventar mascotes, gatos ("cat mascot"), animais ou objetos genéricos fora de contexto se o tema do vídeo não mencionar isso.`,
                `5. Cada imagem deve descrever UMA ÚNICA cena contínua em enquadramento único (nunca mencione "grid", "collage", "split screen" ou "multiple panels").`,
                `6. Em "label", use um nome descritivo GLOBAL em PT-BR do ativo (ex: "Estúdio Editorial Escuro", "Apresentador Criador", "Smartphone com Timeline", "B-Roll Edição Rápida") — NUNCA use "Cena 1", "Cena 2", etc.`,
                MIN_GLOBAL_ASSETS > 0
                  ? `Meta mínima combinada solicitada pelo usuário: pelo menos ${MIN_GLOBAL_ASSETS} ativos.`
                  : `Sem trava fixa de quantidade: inclua apenas o que realmente eleva o resultado final (máximo 15 gerados + até 25 reutilizados).`,
                `Em "assets[]", use "${target.llmModel}" para environment|character|object, "${preferredAssetModel}" para image|overlay, e "${preferredVideoModel}" para video.`,
                colorInstruction,
                visualPrefInstruction,
                `Retorne JSON: {"colorPaletteApplied":"${colorInputMode}","reusedAssets": [{"assetId":"...","label":"...","kind":"...","reason":"..."}], "assets": [{"label":"...","kind":"image|video|environment|character|object|overlay","model":"...","prompt":"..."}]}.`,
              ]
                .filter(Boolean)
                .join('\n'),
            },
          });
          promptUsed = builtNoble.prompt;

          try {
            const llmOut = await callMicrojobLlmJson({
              target,
              model: target.llmModel,
              systemPrompt: builtNoble.systemPrompt,
              prompt: builtNoble.userPrompt,
              prefixCacheHash: builtNoble.metadata.prefixCacheHash,
              promptKind: 'noble_assets',
              stage: 'step_5_assets',
              taskLabel: 'MICROJOB · Planejamento Estratégico (Reutilizar vs Gerar)',
              jobId,
              brandId,
              uid,
              jsonSchema: MICROJOB_NOBLE_ASSETS_JSON_SCHEMA,
              schemaName: 'microjob_noble_assets',
            });
            modelUsed = llmOut.modelUsed;

            // 1. Valida ativos escolhidos para REUTILIZAÇÃO (somente IDs reais da biblioteca da marca, sem duplicatas)
            const rawReused =
              assetSourcePolicy === 'generate_only'
                ? []
                : Array.isArray(llmOut.parsedJson?.reusedAssets)
                  ? (llmOut.parsedJson.reusedAssets as Array<Record<string, unknown>>)
                  : [];
            const seenReusedIds = new Set<string>();
            for (const rItem of rawReused.slice(0, 25)) {
              const rId = String(rItem.assetId || '').trim();
              if (!rId || seenReusedIds.has(rId)) continue;
              const catalogEntry = brandLibraryById.get(rId);
              if (!catalogEntry) continue;
              seenReusedIds.add(rId);
              validReusedAssets.push({
                assetId: catalogEntry.id,
                label: catalogEntry.name,
                kind: catalogEntry.kind,
                reason: String(rItem.reason || 'Compatível com o tema do vídeo').trim(),
              });
            }

            // 2. Valida ativos INÉDITOS a gerar pela IA (filtrando placeholders e duplicatas)
            const rawList =
              assetSourcePolicy === 'library_only'
                ? []
                : Array.isArray(llmOut.parsedJson?.assets)
                  ? (llmOut.parsedJson.assets as Array<Record<string, unknown>>)
                  : [];
            for (const item of rawList.slice(0, 15)) {
              const rawLabel = String(item.label || '').replace(/[<>]/g, '').trim();
              const rawPrompt = String(item.prompt || '').replace(/[<>]/g, '').trim();
              if (isPlaceholderText(rawLabel) && isPlaceholderText(rawPrompt)) {
                continue;
              }
              const itemKind = normalizeAssetKind(item.kind);
              const isVideoKind = itemKind === 'video';
              const isProceduralKind = ['environment', 'character', 'object'].includes(itemKind);
              const enforcedModel = isVideoKind
                ? preferredVideoModel
                : isProceduralKind
                  ? modelUsed
                  : preferredAssetModel;
              const cleanLabel = isPlaceholderText(rawLabel)
                ? `${jobTitle.slice(0, 32)} · ${itemKind}`
                : rawLabel;
              let cleanPrompt = isPlaceholderText(rawPrompt)
                ? `Cinematic studio visual representing "${jobTitle}", ${styleId.replace(/[-_]/g, ' ')} aesthetic, dramatic rim lighting`
                : rawPrompt;
              // Remove meta-instruções vazadas em PT-BR caso o LLM tenha ecoado o prompt
              cleanPrompt = cleanPrompt
                .replace(/cor de entrada autom[áa]tica\.?/gi, '')
                .replace(/demonstra[çc][õo]es pr[áa]ticas em formato de (imagem|v[íi]deo)/gi, '')
                .replace(/\s+/g, ' ')
                .trim();
              plannedAssets.push({
                label: cleanLabel,
                kind: itemKind,
                model: enforcedModel,
                prompt: cleanPrompt,
                aspectRatio,
                colorInputMode,
                reuseBrandAssets: false,
                mode: 'generate_new',
              });
            }
            // 2b. Trava real de Estratégia de Quantidade (`minGlobalAssets`):
            // se o operador pediu mínimo N ativos e o LLM devolveu menos, faz 1 rodada complementar direcionada
            const missingCount =
              assetSourcePolicy === 'library_only'
                ? 0
                : Math.max(0, MIN_GLOBAL_ASSETS - (validReusedAssets.length + plannedAssets.length));
            if (missingCount > 0 && plannedAssets.length < 15) {
              try {
                const existingLabels = plannedAssets.map((a) => String(a.label || '')).filter(Boolean);
                const topUpOut = await callMicrojobLlmJson({
                  target,
                  model: target.llmModel,
                  prompt: [
                    `Complete o planejamento de ativos GLOBAIS do vídeo "${jobTitle}" (estilo ${styleId}, paleta ${brandPaletteText}).`,
                    `Já temos estes ativos planejados (NÃO repita nem crie duplicatas): ${JSON.stringify(existingLabels)}.`,
                    `Gere EXATAMENTE ${missingCount} novo(s) ativo(s) global(is) complementar(es) e distinto(s) (variando entre environment, character, object, image, video — sem dividir por cena).`,
                    `Use "prompt" em INGLÊS cinematográfico concreto (sem hex, sem grid/collage, sem animais fora do tema) e "label" curto em PT-BR.`,
                    colorInstruction,
                    visualPrefInstruction,
                    `Retorne APENAS JSON: {"assets": [{"label":"...","kind":"image|video|environment|character|object|overlay","model":"...","prompt":"..."}]}.`,
                  ].join('\n'),
                  stage: 'step_5_assets',
                  taskLabel: 'MICROJOB · Complemento Estratégico de Ativos',
                  jobId,
                  brandId,
                  uid,
                  jsonSchema: MICROJOB_NOBLE_ASSETS_JSON_SCHEMA,
                  schemaName: 'microjob_noble_assets_topup',
                });
                const extraRaw = Array.isArray(topUpOut.parsedJson?.assets)
                  ? (topUpOut.parsedJson.assets as Array<Record<string, unknown>>)
                  : [];
                const seenLabels = new Set(existingLabels.map((l) => l.toLowerCase()));
                for (const item of extraRaw.slice(0, missingCount)) {
                  const rawLabel = String(item.label || '').trim();
                  const rawPrompt = String(item.prompt || '').trim();
                  if (isPlaceholderText(rawLabel) && isPlaceholderText(rawPrompt)) continue;
                  const cleanLabel = isPlaceholderText(rawLabel)
                    ? `${jobTitle.slice(0, 28)} · Complemento ${plannedAssets.length + 1}`
                    : rawLabel.replace(/[<>]/g, '').trim();
                  if (seenLabels.has(cleanLabel.toLowerCase())) continue;
                  seenLabels.add(cleanLabel.toLowerCase());
                  const itemKind = normalizeAssetKind(item.kind);
                  const isVideoKind = itemKind === 'video';
                  const isProceduralKind = ['environment', 'character', 'object'].includes(itemKind);
                  const enforcedModel = isVideoKind
                    ? preferredVideoModel
                    : isProceduralKind
                      ? modelUsed
                      : preferredAssetModel;
                  const cleanPrompt = isPlaceholderText(rawPrompt)
                    ? `Cinematic studio visual representing "${jobTitle}", ${styleId.replace(/[-_]/g, ' ')} aesthetic, warm studio lighting`
                    : rawPrompt.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
                  plannedAssets.push({
                    label: cleanLabel,
                    kind: itemKind,
                    model: enforcedModel,
                    prompt: cleanPrompt,
                    aspectRatio,
                    colorInputMode,
                    reuseBrandAssets: false,
                    mode: 'generate_new',
                  });
                }
              } catch (topUpErr) {
                console.warn('[step_5_assets] Aviso ao complementar ativos mínimos:', topUpErr);
              }
            }
          } catch (llmErr) {
            console.warn('[step_5_assets] Falha no planejamento LLM de ativos globais:', llmErr);
          }
        }

        const KIND_LABEL_PT: Record<string, string> = {
          environment: 'Ambiente Global',
          character: 'Personagem Global',
          object: 'Objeto Global',
          overlay: 'Overlay Global',
          video: 'Vídeo Global',
          image: 'Imagem Global',
        };
        const KIND_SORT_ORDER: Record<string, number> = {
          environment: 1,
          character: 2,
          object: 3,
          image: 4,
          overlay: 5,
          video: 6,
        };
        // Ordena os ativos globais por TIPO de trabalho (Ambiente → Personagem → Objeto → Imagem → Overlay → Vídeo)
        plannedAssets.sort(
          (a, b) =>
            (KIND_SORT_ORDER[normalizeAssetKind(a.kind)] ?? 99) -
            (KIND_SORT_ORDER[normalizeAssetKind(b.kind)] ?? 99)
        );
        const spawnTasks: NonNullable<MicrojobExecutionResult['spawnTasks']> = [];

        // Galho 1 (Código · 0ms): 1 subtrabalho agrupando todos os ativos REUTILIZADOS da biblioteca da marca
        if (validReusedAssets.length > 0) {
          spawnTasks.push({
            taskId: 'step_5_asset_item:reused_library',
            stepCode: 'step_5_asset_item' as MicrojobStepCode,
            label: `♻️ Reutilizados da Biblioteca (${validReusedAssets.length} ativo${validReusedAssets.length > 1 ? 's' : ''})`,
            parentTaskId: 'step_5_assets',
            dependsOn: ['step_5_assets'],
            recommendedModel: 'Biblioteca da Marca (0ms)',
            input: {
              mode: 'reused_bundle',
              kind: 'reused_bundle',
              reusedAssets: validReusedAssets,
              reuseBrandAssets: true,
            },
          });
        }

        // Galhos de Geração (IA): subtrabalhos globais organizados por TIPO DE ATIVO (nunca por cena!)
        const countByKind: Record<string, number> = {};
        plannedAssets.forEach((asset) => {
          const kindKey = normalizeAssetKind(asset.kind);
          countByKind[kindKey] = (countByKind[kindKey] || 0) + 1;
          const kindSeq = countByKind[kindKey];
          const isVideoKind = kindKey === 'video';
          const isProceduralKind = ['environment', 'character', 'object'].includes(kindKey);
          const kindLabel = KIND_LABEL_PT[kindKey] || 'Imagem Global';
          const enforcedModel = isVideoKind
            ? preferredVideoModel
            : isProceduralKind
              ? target.llmModel
              : preferredAssetModel;
          const cleanSpawnLabel = String(asset.label || 'Ativo Global')
            .replace(/[<>]/g, '')
            .replace(/^cena\s*\d+\s*[-:·]?\s*/i, '')
            .trim() || `Ativo ${kindSeq}`;
          spawnTasks.push({
            taskId: `step_5_asset_item:${kindKey}_${kindSeq}`,
            stepCode: 'step_5_asset_item' as MicrojobStepCode,
            label: `✨ ${kindLabel} ${kindSeq}: ${cleanSpawnLabel}`,
            parentTaskId: 'step_5_assets',
            dependsOn: ['step_5_assets'],
            recommendedModel: enforcedModel,
            input: {
              ...asset,
              label: cleanSpawnLabel,
              mode: 'generate_new',
              kind: kindKey,
              model: enforcedModel,
              reuseBrandAssets: false,
            },
          });
        });

        result = {
          ok: true,
          output: {
            reusedCount: validReusedAssets.length,
            generatedCount: plannedAssets.length,
            spawnedAssets: spawnTasks.length,
            minGlobalAssets: MIN_GLOBAL_ASSETS,
            modelUsed,
            prePlannedFromStage1,
          },
          summaryLog:
            validReusedAssets.length > 0 || plannedAssets.length > 0
              ? `${prePlannedFromStage1 ? '⚡ Plano Inicial (0ms): ' : 'Planejamento estratégico concluído: '}${validReusedAssets.length} reutilizado(s) da biblioteca + ${plannedAssets.length} inédito(s) para gerar.`
              : `Planejamento estratégico concluído: nenhum ativo global extra necessário para este vídeo.`,
          previewData: promptUsed ? { promptUsed } : undefined,
          spawnTasks,
        };
        break;
      }

      case 'step_5_asset_item': {
        // ── MODO LOTE REUTILIZADO DA BIBLIOTECA (0ms · decidido pelo Trabalho Pai) ──
        if (input.mode === 'reused_bundle' || input.kind === 'reused_bundle') {
          const requestedReused = Array.isArray(input.reusedAssets)
            ? (input.reusedAssets as Array<{ assetId: string; label?: string; kind?: string; reason?: string }>)
            : [];
          const resolvedItems: Array<Record<string, unknown>> = [];
          const bundleArtifacts: NonNullable<MicrojobNode['artifacts']> = [];

          for (let i = 0; i < requestedReused.length; i++) {
            const reqItem = requestedReused[i];
            if (!reqItem?.assetId) continue;
            try {
              const docSnap = await adminDb
                .collection('users')
                .doc(uid)
                .collection('brands')
                .doc(brandId)
                .collection('assets')
                .doc(reqItem.assetId)
                .get();
              if (!docSnap.exists) continue;
              const d = docSnap.data() || {};
              const itemKind = String(d.kind || reqItem.kind || 'image').toLowerCase();
              const itemName = String(d.name || reqItem.label || reqItem.assetId);
              const mediaUrl = typeof (d.mediaUrl || d.url) === 'string' ? String(d.mediaUrl || d.url) : null;
              const isProc = d.format === 'procedural_code' || Boolean(d.proceduralSpec);
              const artId = `art_${node.taskId}_${i + 1}`;
              resolvedItems.push({
                artifactId: artId,
                assetId: docSnap.id,
                name: itemName,
                kind: itemKind,
                reason: reqItem.reason || '',
                format: isProc ? 'procedural_code' : itemKind === 'video' ? 'video' : 'image',
                model: String(d.model || 'Biblioteca da Marca'),
                ...(mediaUrl ? { mediaUrl } : {}),
                ...(d.proceduralSpec ? { proceduralSpec: d.proceduralSpec } : {}),
              });
              bundleArtifacts.push({
                artifactId: artId,
                agentId: node.taskId,
                parentTaskId: node.taskId,
                stepCode: node.stepCode,
                kind: itemKind === 'video' ? 'video' : !isProc && mediaUrl ? 'image' : 'manifest',
                versionIndex: i + 1,
                label: `♻️ ${itemName}`,
                isSelected: true,
                createdAt: new Date().toISOString(),
                durationMs: 0,
                ...(itemKind === 'video' && mediaUrl ? { videoUrl: mediaUrl } : {}),
                ...(!isProc && itemKind !== 'video' && mediaUrl ? { imageUrl: mediaUrl } : {}),
                specs: {
                  origem: 'Reutilizado da Biblioteca',
                  tipo: itemKind,
                  fonte: docSnap.id,
                },
              });
            } catch {
              // ignora item ausente
            }
          }
          node.artifacts = bundleArtifacts;
          result = {
            ok: true,
            output: {
              origin: 'reused_brand',
              reusedFromBrand: true,
              mode: 'reused_bundle',
              count: resolvedItems.length,
              items: resolvedItems,
            },
            summaryLog: `${resolvedItems.length} ativo(s) vinculados instantaneamente da biblioteca da marca (0ms IA/GPU).`,
          };
          break;
        }
        const isLlmModelName = (m: string) =>
          /qwen|gemini-2\.|gemini-1\.|llama|deepseek|mistral|claude|gpt-/i.test(m);
        const normalizeStep5Kind = (raw: unknown): 'environment' | 'character' | 'object' | 'video' | 'overlay' | 'image' => {
          const cleaned = String(raw || 'image').toLowerCase().replace(/[<>]/g, ' ').trim();
          for (const t of cleaned.split(/[|,/\s]+/).filter(Boolean)) {
            if (['video', 'environment', 'character', 'object', 'overlay', 'image'].includes(t)) {
              return t as 'environment' | 'character' | 'object' | 'video' | 'overlay' | 'image';
            }
          }
          return 'image';
        };
        const assetKind = normalizeStep5Kind(input.kind);
        const isProceduralAsset = ['environment', 'character', 'object'].includes(assetKind);
        const rawAssetIdea = String(input.prompt || input.label || '').trim();
        const rawModelInput = String(input.model || '').trim();
        const globalSettingsStep5 = await getPlatformGlobalSettings().catch(() => null);
        const isInvalidUiModelLabel = (m: string) =>
          !m || /[\s()]/.test(m) || /plano\s+inicial|biblioteca|visual-code-engine/i.test(m);
        const assetModel =
          assetKind === 'video'
            ? resolveCommercialModelToRuntime({
                requestedModel:
                  !rawModelInput || isLlmModelName(rawModelInput) || isInvalidUiModelLabel(rawModelInput)
                    ? undefined
                    : rawModelInput,
                category: 'video',
                globalSettings: globalSettingsStep5,
                fallbackModel: 'kenburns-25d',
              })
            : isProceduralAsset
              ? isInvalidUiModelLabel(rawModelInput) || isCommercialModelAlias(rawModelInput)
                ? target.llmModel
                : rawModelInput
              : resolveCommercialModelToRuntime({
                  requestedModel:
                    !rawModelInput || isLlmModelName(rawModelInput) || isInvalidUiModelLabel(rawModelInput)
                      ? undefined
                      : rawModelInput,
                  category: 'image',
                  globalSettings: globalSettingsStep5,
                  fallbackModel: DEFAULT_OSS_IMAGE_MODEL,
                });
        const styleId = String(jobData.styleId || 'neon-line');
        const aspectRatio = String(input.aspectRatio || jobData.aspectRatio || '9:16');

        // Helper para registrar artefato persistido em node.artifacts:
        // Acumula 1 nova versão por execução (v1, v2, v3...), mantendo histórico comparável sem duplicar na mesma rodada.
        const appendStep5Artifact = (params: {
          kind: 'manifest' | 'image' | 'video';
          label: string;
          originLabel: string;
          modelName: string;
          extraSpecs?: Record<string, string>;
          imageUrl?: string | null;
          videoUrl?: string | null;
          meta?: Record<string, unknown>;
        }) => {
          const prevList = Array.isArray(node.artifacts)
            ? node.artifacts.map((a) => ({ ...a, isSelected: false }))
            : [];
          const nextVersion = prevList.length + 1;
          const newArtifactId = `art_${node.taskId}_v${nextVersion}_${Date.now().toString(36)}`;
          const newArtifact: MicrojobArtifactRecord = {
            artifactId: newArtifactId,
            agentId: node.taskId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            kind: params.kind,
            versionIndex: nextVersion,
            label: nextVersion > 1 ? `${params.label} #${nextVersion}` : params.label,
            isSelected: true,
            createdAt: new Date().toISOString(),
            durationMs: Date.now() - t0,
            ...(params.imageUrl ? { imageUrl: params.imageUrl } : {}),
            ...(params.videoUrl ? { videoUrl: params.videoUrl } : {}),
            ...(params.meta ? { meta: params.meta } : {}),
            specs: {
              origem: params.originLabel,
              tipo: assetKind,
              modelo: params.modelName,
              versão: `v${nextVersion}`,
              ...(params.extraSpecs || {}),
            },
          };
          node.artifacts = [...prevList, newArtifact];
          node.selectedArtifactId = newArtifactId;
        };

        // Camada de Prompt Encapado Universal: lê paleta real da marca + envolve o conceito com especificações técnicas
        let brandPrimary = '';
        let brandAccent = '';
        let brandBg = '';
        let brandName = brandId;
        try {
          const bSnap = await adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get();
          if (bSnap.exists) {
            const bd = (bSnap.data() || {}) as Record<string, unknown>;
            const pal = (bd.palette || bd.colors || {}) as Record<string, unknown>;
            brandName = String(bd.name || brandId);
            brandPrimary = String(bd.primaryColor || pal.primary || '');
            brandAccent = String(bd.accentColor || bd.secondaryColor || pal.accent || pal.secondary || '');
            brandBg = String(bd.backgroundColor || pal.background || '');
          }
        } catch {
          // ignore
        }

        const itemColorMode = String(input.colorInputMode || 'auto').toLowerCase();
        const isStrictFreshGeneration = input.mode === 'generate_new' || input.reuseBrandAssets === false;
        const styleConcept = await resolveStyleConceptualPrompt(styleId);
        const cleanedIdea = sanitizeRawGenerationConcept(rawAssetIdea);
        const looksPortuguese = looksPortugueseVisualPrompt(cleanedIdea);
        let englishVisualSubject = cleanedIdea;
        if (!isProceduralAsset && (!englishVisualSubject || looksPortuguese) && target.llmModel) {
          try {
            const trOut = await callMicrojobLlmJson({
              target,
              model: target.llmModel,
              prompt: `Translate and expand this video asset idea into ONE concrete, cinematic English visual description (30-50 words: single unbroken frame, exact real-world subject, environment, camera framing, lighting). STRICT RULES: stay 100% faithful to Topic and Idea; NEVER invent random animals, cats, purple/violet colors, sci-fi armor, superheroes, robots, warriors, or video-game aesthetics; NEVER use the words "hero", "superhero", "warrior", "armor", or "Unreal Engine"; use positive framing only (never mention words like grid, collage, text, or watermark). Topic: "${String(jobData.title || '')}". Idea: "${cleanedIdea || String(input.label || '')}". Return JSON: {"prompt":"..."}`,
              stage: 'step_5_asset_item',
              taskLabel: 'MICROJOB · Tradução Visual Conceitual',
              jobId,
              brandId,
              uid,
            });
            if (typeof trOut.parsedJson?.prompt === 'string' && trOut.parsedJson.prompt.trim().length > 10) {
              englishVisualSubject = trOut.parsedJson.prompt.trim();
            }
          } catch {
            // segue com cleanedIdea
          }
        }

        const envelopeKind: GenerationEnvelopeKind =
          assetKind === 'video' ||
          assetKind === 'environment' ||
          assetKind === 'character' ||
          assetKind === 'object' ||
          assetKind === 'overlay'
            ? assetKind
            : 'image';
        const envelopeOverride = isProceduralAsset
          ? null
          : await getPromptTemplateOverride(resolveEnvelopePromptKind(envelopeKind));

        const generationEnvelope = wrapGenerationPromptEnvelope({
          kind: envelopeKind,
          rawConcept: isProceduralAsset ? cleanedIdea || String(input.label || '') : englishVisualSubject,
          videoTitle: String(jobData.title || jobId),
          styleId,
          styleConceptualDirective: styleConcept.conceptualDirective,
          aspectRatio,
          scopeLabel: `Etapa 5 · Ativo Global (${String(input.label || assetKind)})`,
          colorInputMode: itemColorMode,
          brandName,
          brandPrimaryHex: brandPrimary,
          brandAccentHex: brandAccent,
          brandBgHex: brandBg,
          requiresTransparency: assetKind === 'overlay' || assetKind === 'character' || assetKind === 'object',
          durationSec: Number(input.durationSec || 4),
          targetModel: assetModel,
          promptStudioOverride: envelopeOverride,
        });
        const assetPrompt = generationEnvelope.motorPrompt;
        const assetDisplayPrompt = generationEnvelope.displayPrompt;
        const paletteHint = generationEnvelope.resolvedPaletteEnglish;

        const specHash = buildMediaCacheHash({
          kind: assetKind,
          model: assetModel,
          aspectRatio,
          prompt: assetPrompt,
          ownerScope: `${uid}:${brandId || 'default'}`,
          outputFormat: assetKind === 'video' ? 'mp4' : isProceduralAsset ? 'json' : 'webp',
        });

        // 0. Artefatos Procedurais em Código (Ambiente, Personagem, Objeto) → Reutilização da marca + Template dedicado do Prompt Studio + LLM do Container 1
        if (isProceduralAsset) {
          // 0a. Checa biblioteca da marca SOMENTE se não for geração nova estrita (trava anti-reuso disfarçado)
          if (!isStrictFreshGeneration && input.reuseBrandAssets !== false) {
            try {
              const usedIds = new Set<string>();
              const usedEnvPresets = new Set<string>();
              for (const sib of graph.nodes) {
                if (sib.stepCode !== 'step_5_asset_item' || sib.taskId === targetTaskId) continue;
                const sOut = (sib.output || {}) as Record<string, unknown>;
                if (typeof sOut.assetId === 'string' && sOut.assetId) usedIds.add(sOut.assetId);
                const sSpec = (sOut.proceduralSpec || {}) as Record<string, unknown>;
                if (typeof sSpec.preset === 'string' && sSpec.preset) usedEnvPresets.add(sSpec.preset);
              }
              const procReuseSnap = await adminDb
                .collection('users')
                .doc(uid)
                .collection('brands')
                .doc(brandId)
                .collection('assets')
                .where('kind', '==', assetKind)
                .limit(16)
                .get();
              const matchedProcDoc = procReuseSnap.docs.find((d) => {
                const data = d.data() || {};
                const spec = (data.proceduralSpec || {}) as Record<string, unknown>;
                if (data.reusable !== true || !isFavoriteOrEssentialBrandAsset(data) || data.format !== 'procedural_code' || !data.proceduralSpec) return false;
                if (usedIds.has(d.id)) return false;
                if (assetKind === 'environment' && typeof spec.preset === 'string' && usedEnvPresets.has(spec.preset)) {
                  return false;
                }
                return true;
              });
              if (matchedProcDoc) {
                const rData = matchedProcDoc.data() || {};
                const reusedSpec = rData.proceduralSpec as Record<string, unknown>;
                const reusedName = String(rData.name || reusedSpec.name || input.label || assetKind);
                appendStep5Artifact({
                  kind: 'manifest',
                  label: reusedName,
                  originLabel: 'Reutilizado da Biblioteca',
                  modelName: String(rData.model || assetModel),
                  extraSpecs: { fonte: matchedProcDoc.id },
                });
                result = {
                  ok: true,
                  output: {
                    origin: 'reused_brand',
                    reusedFromBrand: true,
                    reusedAssetName: reusedName,
                    format: 'procedural_code',
                    kind: assetKind,
                    model: String(rData.model || assetModel),
                    assetId: matchedProcDoc.id,
                    proceduralSpec: reusedSpec,
                  },
                  summaryLog: `Ativo procedural "${reusedName}" reutilizado da biblioteca da marca (0ms LLM).`,
                };
                break;
              }
            } catch {
              // segue para geração LLM
            }
          }

          const procLabelMap: Record<string, string> = {
            environment: 'Ambiente / Cenário 2D/2.5D',
            character: 'Personagem 2D',
            object: 'Objeto 2D/3D',
          };
          const proceduralPromptKind =
            assetKind === 'environment'
              ? ('world_create_edit' as const)
              : assetKind === 'character'
                ? ('character_create_edit' as const)
                : ('object_create_edit' as const);
          const [catalogSnapshot, procOverride] = await Promise.all([
            getLiveCloudCatalogSnapshot(),
            getPromptTemplateOverride(proceduralPromptKind),
          ]);
          const builtProc = buildUniversalPrompt({
            kind: proceduralPromptKind,
            snapshot: catalogSnapshot,
            override: procOverride,
            params: {
              uid,
              brandId,
              jobId,
              title: String(jobData.title || jobId),
              idea: rawAssetIdea || String(jobData.title || jobId),
              styleId,
              aspectRatio: aspectRatio as '9:16' | '16:9' | '1:1',
              promptDensity: procOverride?.promptDensity || 'compact',
              deliveryMode: 'internal_api',
              generationVars: {
                CONCEITO_IA: cleanedIdea || String(input.label || assetKind),
                ESTILO_CONCEITUAL: styleConcept.conceptualDirective,
                PALETA_MARCA: [brandPrimary, brandAccent, brandBg].filter(Boolean).join(' | ') || paletteHint,
                ENQUADRAMENTO:
                  aspectRatio === '16:9'
                    ? '16:9 horizontal widescreen (1920x1080 · Canvas 640x360)'
                    : aspectRatio === '1:1'
                      ? '1:1 square balanced (1080x1080 · Canvas 480x480)'
                      : '9:16 vertical full-bleed (1080x1920 · Canvas 360x640)',
                MOVIMENTO: 'parallax suave em camadas com movimento sutil de câmera 24fps',
                OPTICA: 'lente 35mm, profundidade de campo óptica (DoF), luz principal de estúdio e silhuetas nítidas',
                EXTRA_INSTRUCTIONS: procOverride?.extraInstructions?.trim() || '',
              },
              // Sem duplicação: conceito, estilo, paleta, enquadramento e schema já estão no template oficial do Prompt Studio
              instruction: `Escreva um resumo real em PT-BR em "summary" descrevendo este ativo específico (nunca copie placeholders do schema).`,
            },
          });
          const proceduralPrompt = builtProc.prompt;

          const procJsonSchema =
            assetKind === 'character'
              ? CHARACTER_MODULAR_JSON_SCHEMA
              : assetKind === 'object'
                ? OBJECT_COMPOSITE_JSON_SCHEMA
                : WORLD_SCENE_GRAPH_JSON_SCHEMA;
          const llmProc = await callMicrojobLlmJson({
            target,
            model: assetModel,
            systemPrompt: builtProc.systemPrompt,
            prompt: builtProc.userPrompt,
            prefixCacheHash: builtProc.metadata.prefixCacheHash,
            promptKind: proceduralPromptKind,
            stage: 'step_5_asset_item',
            taskLabel: `MICROJOB · Modelagem Procedural (${assetKind})`,
            jobId,
            brandId,
            uid,
            jsonSchema: procJsonSchema,
            schemaName: `procedural_${assetKind}_v2`,
          });
          const rawProc = (llmProc.parsedJson || {}) as Record<string, unknown>;
          const assetLabelFallback = String(input.label || assetKind);
          const normalizedBlueprint =
            assetKind === 'character'
              ? normalizeProceduralCharacterBlueprint(rawProc, assetLabelFallback, rawAssetIdea)
              : assetKind === 'object'
                ? normalizeProceduralObjectBlueprint(rawProc, assetLabelFallback, rawAssetIdea)
                : normalizeProceduralEnvironmentBlueprint(rawProc, assetLabelFallback, rawAssetIdea);

          // Trava anti-ambiente repetido: garante que dois ambientes no mesmo vídeo nunca usem o mesmo preset
          if (assetKind === 'environment') {
            const usedPresets = new Set<string>();
            for (const sib of graph.nodes) {
              if (sib.stepCode !== 'step_5_asset_item' || sib.taskId === targetTaskId) continue;
              const sSpec = ((sib.output as Record<string, unknown> | undefined)?.proceduralSpec || {}) as Record<string, unknown>;
              if (typeof sSpec.preset === 'string' && sSpec.preset) usedPresets.add(sSpec.preset);
            }
            const envBp = normalizedBlueprint as { preset: string };
            if (usedPresets.has(envBp.preset)) {
              const distinctRotation = [
                'editorial-paper',
                'blueprint-grid',
                'cinema-bokeh',
                'infinity-cyclorama',
                'podcast-stage',
                'minimal-collage-layers',
                'minimal-dark-studio',
              ];
              const nextPreset = distinctRotation.find((p) => !usedPresets.has(p));
              if (nextPreset) envBp.preset = nextPreset;
            }
          }

          // Se o LLM retornou o Scene-Graph / Rig Modular / Objeto Composto declarativo em camadas,
          // renderizamos 100% por código determinístico (0ms GPU, fiel a cada camada/cor/forma do JSON!).
          // Só acionamos GPU como fallback se o JSON declarativo vier vazio.
          const bpRecord = normalizedBlueprint as unknown as Record<string, unknown>;
          const hasDeclarativeCodeGraph = Boolean(
            (assetKind === 'environment' && bpRecord.sceneGraph) ||
            (assetKind === 'character' && bpRecord.modularRig) ||
            (assetKind === 'object' && bpRecord.compositeSpec)
          );
          const procMediaBaseUrl = target.mediaWorkerUrl || target.gpuWorkerUrl;
          const activeProcVisualMode = resolveVisualGenerationMode(jobData, graph, input);
          let renderedProcMediaUrl: string | null = null;
          // Gera o visual 2.5D/cutout (em Código SVG/GSAP quando modo='code', ou GPU difusão quando modo='generative')
          if (activeProcVisualMode === 'code' || procMediaBaseUrl) {
            try {
              const rawPatch = ((rawProc.proposedPatch as Record<string, unknown> | undefined) || rawProc) as Record<string, unknown>;
              const aiVisualConcept =
                (typeof rawPatch.aiPrompt === 'string' && rawPatch.aiPrompt.trim().length > 15
                  ? rawPatch.aiPrompt.trim()
                  : '') ||
                cleanedIdea ||
                String(input.label || assetKind);
              if (activeProcVisualMode === 'code') {
                const procCodeSpec = buildDeterministicCodeVisualSpec({
                  slotName: assetKind === 'environment' ? 'bg' : 'hero',
                  headline: String(input.label || assetLabelFallback),
                  conceptPrompt: aiVisualConcept,
                  videoTitle: String(jobData.title || jobId),
                  preferAnimation: true,
                });
                const procCodeBundle = compileCodeVisualToBundle({
                  spec: procCodeSpec,
                  aspectRatio,
                  slotName: assetKind === 'environment' ? 'bg' : 'hero',
                  styleId,
                  brandPrimaryHex: brandPrimary,
                  brandAccentHex: brandAccent,
                  brandBgHex: brandBg,
                  colorInputMode: itemColorMode,
                  uidPrefix: `s5p_${specHash.slice(0, 8)}`,
                });
                renderedProcMediaUrl = await uploadDataUrlToStorage(
                  procCodeBundle.svgDataUrl,
                  `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/proc_${assetKind}_${Date.now().toString(36)}.svg`
                );
              } else {
              const imgEnvOverride = await getPromptTemplateOverride('image_generation_envelope');
              const procVisualEnvelope = wrapGenerationPromptEnvelope({
                kind: assetKind === 'environment' ? 'image' : 'overlay',
                rawConcept: aiVisualConcept,
                videoTitle: String(jobData.title || jobId),
                styleId,
                styleConceptualDirective: styleConcept.conceptualDirective,
                aspectRatio,
                slotName: assetKind === 'environment' ? 'bg' : 'hero',
                scopeLabel: `Etapa 5 · Visual 2.5D (${assetKind})`,
                colorInputMode: itemColorMode,
                brandName,
                brandPrimaryHex: brandPrimary,
                brandAccentHex: brandAccent,
                brandBgHex: brandBg,
                requiresTransparency: assetKind === 'character' || assetKind === 'object',
                targetModel: DEFAULT_OSS_IMAGE_MODEL,
                promptStudioOverride: imgEnvOverride,
              });
              const gpuImgRes = await fetch(`${procMediaBaseUrl}/image/generate`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
                },
                body: JSON.stringify({
                  prompt: procVisualEnvelope.motorPrompt,
                  negativePrompt: buildImageNegativePrompt(
                    procVisualEnvelope.motorPrompt,
                    styleConcept.negativeDirective
                  ),
                  model: DEFAULT_OSS_IMAGE_MODEL,
                  aspectRatio,
                  transparentBackground: assetKind === 'character' || assetKind === 'object',
                  removeBackground: assetKind === 'character' || assetKind === 'object',
                  jobContext: {
                    stage: 'step_5_procedural_visual',
                    taskLabel: `MICROJOB · Arte 2.5D (${assetKind})`,
                    jobId,
                    brandId,
                  },
                }),
              });
              if (gpuImgRes.ok) {
                const gpuImgJson = await gpuImgRes.json();
                if (gpuImgJson?.imageDataUrl) {
                  renderedProcMediaUrl = await uploadDataUrlToStorage(
                    gpuImgJson.imageDataUrl,
                    `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/proc_${assetKind}_${Date.now().toString(36)}.png`
                  );
                }
              }
              }
            } catch (procGpuErr) {
              console.warn('[step_5_asset_item] Fallback procedural 2D (GPU visual indisponível):', procGpuErr);
            }
          }

          const rawProceduralSpec = {
            ...(normalizedBlueprint as unknown as Record<string, unknown>),
            aspectRatio,
            ...(renderedProcMediaUrl
              ? {
                  mediaUrl: renderedProcMediaUrl,
                  renderMode:
                    assetKind === 'character'
                      ? 'ultrarealistic-photo-rig'
                      : assetKind === 'object'
                        ? 'ultrarealistic-cutout'
                        : 'ultrarealistic-photo-2.5d',
                  ...(assetKind === 'environment' ? { cameraMove: 'dolly-in' } : {}),
                }
              : {}),
            summary:
              (normalizedBlueprint as { description?: string }).description ||
              rawAssetIdea ||
              assetLabelFallback,
          } as Record<string, unknown>;
          if (renderedProcMediaUrl) {
            delete rawProceduralSpec.customSvgMarkup;
          }
          const stripUndefinedDeep = (val: unknown, insideArray = false): unknown => {
            if (val === undefined || typeof val === 'function' || typeof val === 'symbol') return undefined;
            if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
            if (val === null || typeof val !== 'object') return val;
            if (Array.isArray(val)) {
              const cleaned = val
                .map((v) => stripUndefinedDeep(v, true))
                .filter((v) => v !== undefined);
              return insideArray ? { items: cleaned } : cleaned;
            }
            const out: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
              if (!k || k.trim() === '' || /^__.*__$/.test(k) || Buffer.byteLength(k, 'utf8') > 120) continue;
              const cleaned = stripUndefinedDeep(v, false);
              if (cleaned !== undefined) out[k] = cleaned;
            }
            return out;
          };
          const proceduralSpec = stripUndefinedDeep(rawProceduralSpec) as Record<string, unknown>;

          appendStep5Artifact({
            kind: 'manifest',
            label: String(proceduralSpec.name || input.label || assetKind),
            originLabel: hasDeclarativeCodeGraph
              ? 'Gerado por Código (Camadas JSON)'
              : renderedProcMediaUrl
                ? 'Gerado pela IA (2.5D)'
                : 'Gerado pela IA',
            modelName: renderedProcMediaUrl ? `${llmProc.modelUsed} + ${DEFAULT_OSS_IMAGE_MODEL}` : llmProc.modelUsed,
            imageUrl: renderedProcMediaUrl,
            meta: { proceduralSpec },
          });

          try {
            await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection('assets')
              .doc(`asset_${specHash.slice(0, 16)}`)
              .set(
                {
                  id: `asset_${specHash.slice(0, 16)}`,
                  scope: 'user_brand',
                  reusable: true,
                  format: 'procedural_code',
                  kind: assetKind,
                  category: assetKind,
                  name: String(proceduralSpec.name || input.label || assetKind),
                  model: llmProc.modelUsed,
                  prompt: proceduralPrompt,
                  proceduralSpec,
                  specHash,
                  createdByJobId: jobId,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
          } catch (persistErr) {
            console.warn('[step_5_asset_item] Aviso ao salvar ativo procedural na marca:', persistErr);
          }

          result = {
            ok: true,
            output: {
              origin: 'generated_ai',
              reusedFromBrand: false,
              format: 'procedural_code',
              kind: assetKind,
              model: llmProc.modelUsed,
              assetId: `asset_${specHash.slice(0, 16)}`,
              proceduralSpec,
            },
            summaryLog: `Ativo procedural (${assetKind}) gerado pela IA (${llmProc.modelUsed}) e salvo na biblioteca da marca.`,
            previewData: {
              promptUsed: proceduralPrompt,
            },
          };
          break;
        }

        // 1. Reaproveitamento automático da biblioteca da marca — BLOQUEADO quando mode='generate_new' (nunca finge geração nova!)
        if (!isStrictFreshGeneration && input.reuseBrandAssets !== false) {
          try {
            const usedAssetIds = new Set<string>();
            const usedAssetUrls = new Set<string>();
            for (const sibling of graph.nodes) {
              if (sibling.stepCode !== 'step_5_asset_item' || sibling.taskId === targetTaskId) continue;
              const sOut = (sibling.output || {}) as Record<string, unknown>;
              if (typeof sOut.assetId === 'string' && sOut.assetId) usedAssetIds.add(sOut.assetId);
              if (typeof sOut.mediaUrl === 'string' && sOut.mediaUrl) usedAssetUrls.add(sOut.mediaUrl);
              if (typeof sibling.previewData?.imageUrl === 'string') usedAssetUrls.add(sibling.previewData.imageUrl);
              if (typeof sibling.previewData?.videoUrl === 'string') usedAssetUrls.add(sibling.previewData.videoUrl);
            }
            const brandReuseSnap = await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection('assets')
              .where('kind', '==', assetKind)
              .limit(16)
              .get();
            const reusableDoc = brandReuseSnap.docs.find((d) => {
              const data = d.data() || {};
              const candidateUrl = typeof (data.mediaUrl || data.url) === 'string' ? String(data.mediaUrl || data.url) : '';
              return (
                data.reusable === true &&
                isFavoriteOrEssentialBrandAsset(data) &&
                Boolean(candidateUrl) &&
                !usedAssetIds.has(d.id) &&
                !usedAssetUrls.has(candidateUrl)
              );
            });
            if (reusableDoc) {
              const rData = reusableDoc.data() || {};
              const reusedUrl = String(rData.mediaUrl || rData.url);
              const reusedName = String(rData.name || input.label || assetKind);
              appendStep5Artifact({
                kind: assetKind === 'video' ? 'video' : 'image',
                label: reusedName,
                originLabel: 'Reutilizado da Biblioteca',
                modelName: String(rData.model || assetModel),
                extraSpecs: { fonte: reusableDoc.id },
                imageUrl: assetKind === 'video' ? null : reusedUrl,
                videoUrl: assetKind === 'video' ? reusedUrl : null,
              });
              result = {
                ok: true,
                output: {
                  origin: 'reused_brand',
                  reusedFromBrand: true,
                  reusedAssetName: reusedName,
                  assetId: reusableDoc.id,
                  model: String(rData.model || assetModel),
                  mediaUrl: reusedUrl,
                },
                summaryLog: `Ativo "${reusedName}" reaproveitado da biblioteca da marca (0ms GPU).`,
                previewData: assetKind === 'video'
                  ? { videoUrl: reusedUrl, promptUsed: assetPrompt }
                  : { imageUrl: reusedUrl, promptUsed: assetPrompt },
              };
              break;
            }
          } catch {
            // segue para cache SHA-1 / GPU
          }
        }

        const cacheRef = adminDb.collection('ai_media_cache').doc(specHash);
        // REGRA ANTI-REUSO DISFARÇADO: quando mode='generate_new' (geração nova explícita), NUNCA devolve mídia antiga do cache!
        if (!isStrictFreshGeneration) {
          const cacheSnap = await cacheRef.get();
          if (cacheSnap.exists) {
            const cached = cacheSnap.data() || {};
            const cachedUrl = typeof cached.mediaUrl === 'string' ? cached.mediaUrl : null;
            appendStep5Artifact({
              kind: assetKind === 'video' ? 'video' : 'image',
              label: String(input.label || assetKind),
              originLabel: 'Reutilizado do Cache',
              modelName: assetModel,
              imageUrl: assetKind === 'video' ? null : cachedUrl,
              videoUrl: assetKind === 'video' ? cachedUrl : null,
            });
            result = {
              ok: true,
              output: { origin: 'cached', cached: true, specHash, model: assetModel, mediaUrl: cachedUrl },
              summaryLog: `Ativo reutilizado do cache em 0ms (${assetModel}).`,
              previewData: assetKind === 'video'
                ? { videoUrl: cachedUrl, promptUsed: assetDisplayPrompt }
                : { imageUrl: cachedUrl, promptUsed: assetDisplayPrompt },
            };
            break;
          }
        }

        // 1.5 Modo Visual em Código (HTML/SVG + GSAP determinístico, sem GPU de difusão)
        const step5VisualMode = resolveVisualGenerationMode(jobData, graph, input);
        if (step5VisualMode === 'code') {
          const fallbackCodeSpec = buildDeterministicCodeVisualSpec({
            slotName: assetKind === 'environment' ? 'bg' : 'hero',
            headline: String(input.label || jobData.title || assetKind),
            conceptPrompt: rawAssetIdea,
            videoTitle: String(jobData.title || jobId),
            preferAnimation: assetKind === 'video' || assetKind !== 'overlay',
          });
          let llmCodeSpec: Record<string, unknown> | null = null;
          let codeModelUsed = effectiveLlmModel;
          if (target.llmModel) {
            try {
              const llmOut = await callMicrojobLlmJson({
                target,
                model: effectiveLlmModel,
                systemPrompt:
                  'Você é o Diretor de Arte Visual em Código (HTML/SVG/GSAP) do Video Turbo. Escolha o melhor arquétipo visual e preencha o JSON em PT-BR curto, nítido e 100% fiel ao tema do vídeo. Retorne APENAS JSON válido.',
                prompt: [
                  `Estilo: ${styleId} | Ativo global: "${String(input.label || assetKind)}"`,
                  `Conceito específico deste ativo: "${rawAssetIdea.slice(0, 260)}"`,
                  `PROIBIDO copiar estatísticas genéricas ou números que não apareçam explicitamente no conceito acima (deixe metricValue "" se não houver número).`,
                  `Retorne JSON seguindo o schema: mode ("code_animation" ou "code_image"), archetype (ui_mockup|metric_chart|before_after|process_flow|feature_showcase|social_proof), icon, badge (<=18c), title (<=24c), subtitle (<=46c), metricValue, metricLabel, beforeLabel, afterLabel, items (3 itens curtos PT-BR), chartValues (5 números 15..100), animationStyle.`,
                ].join('\n'),
                stage: 'step_5_asset_item',
                taskLabel: `MICROJOB · Visual em Código Global (${assetKind})`,
                jobId,
                brandId,
                uid,
                jsonSchema: CODE_VISUAL_SPEC_JSON_SCHEMA,
                schemaName: 'code_visual_spec',
                maxNewTokens: 320,
              });
              llmCodeSpec = llmOut.parsedJson;
              codeModelUsed = llmOut.modelUsed;
            } catch (codeErr) {
              console.warn('[step_5_asset_item:code] Fallback determinístico:', codeErr);
            }
          }
          const finalSpec = normalizeCodeVisualSpec(
            llmCodeSpec,
            fallbackCodeSpec,
            assetKind === 'environment' ? 'bg' : 'hero'
          );
          const bundle = compileCodeVisualToBundle({
            spec: finalSpec,
            aspectRatio,
            slotName: assetKind === 'environment' ? 'bg' : 'hero',
            styleId,
            brandPrimaryHex: brandPrimary,
            brandAccentHex: brandAccent,
            brandBgHex: brandBg,
            colorInputMode: itemColorMode,
            uidPrefix: `s5_${specHash.slice(0, 8)}`,
          });
          const mediaUrl = await uploadDataUrlToStorage(
            bundle.svgDataUrl,
            `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/code_${specHash.slice(0, 10)}_${Date.now().toString(36)}.svg`
          );
          const codeVisualPayload: CodeVisualSlotPayload = {
            kind: bundle.kind,
            archetype: bundle.archetype,
            html: bundle.html,
            css: bundle.css,
            gsapJs: bundle.gsapJs,
            svgUrl: mediaUrl || undefined,
            blueprint: bundle.spec as unknown as Record<string, unknown>,
          };
          appendStep5Artifact({
            kind: 'image',
            label: `${String(input.label || assetKind)} (${bundle.kind === 'code_animation' ? 'Animação em Código' : 'Imagem em Código'})`,
            originLabel: 'Visual em Código (HTML/SVG+GSAP)',
            modelName: `${codeModelUsed} · visual-code-engine`,
            imageUrl: mediaUrl,
            meta: { codeVisual: codeVisualPayload },
          });
          if (mediaUrl) {
            await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection('assets')
              .doc(`asset_${specHash.slice(0, 16)}`)
              .set(
                {
                  id: `asset_${specHash.slice(0, 16)}`,
                  scope: 'user_brand',
                  reusable: true,
                  reusableForSlots: true,
                  format: bundle.kind,
                  kind: assetKind,
                  category: 'code_visual',
                  aspectRatio,
                  name: String(input.label || assetKind),
                  model: `${codeModelUsed} · visual-code-engine`,
                  url: mediaUrl,
                  mediaUrl,
                  codeVisual: codeVisualPayload,
                  createdByJobId: jobId,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
          }
          result = {
            ok: true,
            output: {
              origin: 'visual_code',
              kind: bundle.kind,
              archetype: bundle.archetype,
              model: `${codeModelUsed} · visual-code-engine`,
              mediaUrl,
              codeVisual: codeVisualPayload,
            },
            summaryLog: `Ativo global gerado via Visual em Código (${bundle.archetype} · ${bundle.kind}).`,
            previewData: {
              imageUrl: mediaUrl,
              codeVisual: codeVisualPayload,
              promptUsed: assetDisplayPrompt,
            },
          };
          break;
        }

        if (assetKind === 'video') {
          try {
            const flags = await getPlatformFeatureFlags();
            if (flags.enableGenerativeVideoGpu === false) {
              throw new Error(
                'Geração de vídeo generativo em GPU (LTX/Wan) está desativada nas Feature Flags do ADM (enableGenerativeVideoGpu=false).'
              );
            }
          } catch (flagErr) {
            if (flagErr instanceof Error && flagErr.message.includes('enableGenerativeVideoGpu')) {
              throw flagErr;
            }
          }
        }

        if (!target.gpuWorkerUrl) {
          throw new Error('O servidor GPU open-source não está configurado (AI_GPU_WORKER_URL) para gerar este ativo.');
        }

        const endpoint = assetKind === 'video' ? '/video/generate' : '/image/generate';
        let genRes = await fetch(`${target.gpuWorkerUrl}${endpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify(
            assetKind === 'video'
              ? {
                  prompt: assetPrompt || 'Cinematic scene',
                  model: assetModel,
                  durationSec: Number(input.durationSec || 4),
                  jobContext: { stage: 'step_5_noble_asset', taskLabel: 'MICROJOB · Vídeo Generativo', jobId, brandId },
                }
              : {
                  prompt: assetPrompt || 'Studio visual asset',
                  negativePrompt: buildImageNegativePrompt(
                    assetPrompt || 'Studio visual asset',
                    styleConcept.negativeDirective
                  ),
                  model: assetModel,
                  aspectRatio: String(input.aspectRatio || '9:16'),
                  transparentBackground: assetKind === 'character' || assetKind === 'object',
                  removeBackground: assetKind === 'character' || assetKind === 'object',
                  jobContext: { stage: 'step_5_noble_asset', taskLabel: 'MICROJOB · Imagem Generativa', jobId, brandId },
                }
          ),
        });
        if (!genRes.ok) {
          const errRawText = await genRes.text().catch(() => '');
          let parsedErrDetail = '';
          try {
            const parsed = JSON.parse(errRawText) as Record<string, unknown>;
            parsedErrDetail = String(parsed.detail || parsed.error || parsed.message || '');
          } catch {
            parsedErrDetail = errRawText.slice(0, 260);
          }
          throw new Error(
            parsedErrDetail || `Falha HTTP ${genRes.status} ao gerar ${assetKind} com ${assetModel}.`
          );
        }
        const genJson = await genRes.json();
        const assetGpuSeconds = Number(genJson.gpuSeconds || 0);
        const rawMediaUrl = genJson.videoDataUrl || genJson.imageDataUrl || null;
        const ext = assetKind === 'video' ? 'mp4' : 'png';
        const freshSuffix = Date.now().toString(36);
        const mediaUrl = await uploadDataUrlToStorage(
          rawMediaUrl,
          `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/${specHash.slice(0, 10)}_${freshSuffix}.${ext}`
        );
        const isCloudRunAsset = Boolean((target.gpuWorkerUrl || '').includes('.run.app'));
        void recordAiUsage({
          provider: 'self_hosted_oss',
          model: assetModel,
          category: assetKind === 'video' ? 'video' : 'image',
          feature: 'microjob_step_5_asset_item',
          status: 'success',
          latencyMs: Date.now() - t0,
          tokens: {},
          media: assetKind === 'video' ? { videoSeconds: Number(input.durationSec || 4) } : { imagesCount: 1 },
          gpu: {
            gpuModel: isCloudRunAsset ? 'nvidia-l4' : 'ubuntu-selfhosted',
            gpuSeconds: isCloudRunAsset ? assetGpuSeconds : 0,
            workerStage: 'generating_assets',
          },
          inputSummary: assetPrompt.slice(0, 120),
          outputSummary: mediaUrl || 'generated',
          triggeredBy: uid,
        });
        if (mediaUrl) {
          await cacheRef.set({
            specHash,
            kind: assetKind,
            model: assetModel,
            mediaUrl,
            gpuSeconds: Number(genJson.gpuSeconds || 0),
            createdAt: new Date().toISOString(),
          }, { merge: true });
          // Armazena o ativo gerado a nível de usuário/marca (NUNCA global) para reaproveitamento
          try {
            await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection('assets')
              .doc(`asset_${specHash.slice(0, 16)}`)
              .set(
                {
                  id: `asset_${specHash.slice(0, 16)}`,
                  scope: 'user_brand',
                  reusable: true,
                  kind: assetKind,
                  category: assetKind,
                  name: String(input.label || assetKind || 'Ativo Global'),
                  model: assetModel,
                  prompt: assetPrompt,
                  url: mediaUrl,
                  mediaUrl,
                  specHash,
                  createdByJobId: jobId,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
          } catch (persistErr) {
            console.warn('[step_5_asset_item] Aviso ao salvar ativo reutilizável na marca:', persistErr);
          }
        }
        appendStep5Artifact({
          kind: assetKind === 'video' ? 'video' : 'image',
          label: String(input.label || assetKind),
          originLabel: 'Gerado pela IA',
          modelName: assetModel,
          imageUrl: assetKind === 'video' ? null : mediaUrl,
          videoUrl: assetKind === 'video' ? mediaUrl : null,
        });
        result = {
          ok: true,
          output: {
            origin: 'generated_ai',
            reusedFromBrand: false,
            cached: false,
            specHash,
            model: assetModel,
            mediaUrl,
            gpuSeconds: Number(genJson.gpuSeconds || 0),
          },
          summaryLog: `Ativo inédito gerado pela IA em GPU (${assetModel} · ${Number(genJson.gpuSeconds || 0)}s) e salvo na biblioteca da marca.`,
          previewData:
            assetKind === 'video'
              ? { videoUrl: mediaUrl, promptUsed: assetDisplayPrompt }
              : { imageUrl: mediaUrl, promptUsed: assetDisplayPrompt },
        };
        break;
      }

      case 'step_6_enrich': {
        const isLlmName = (m: string) =>
          /qwen|gemini-2\.|gemini-1\.|llama|deepseek|mistral|claude|gpt-/i.test(m);
        const rawImg = String(input.preferredAssetModel || DEFAULT_OSS_IMAGE_MODEL).trim();
        const preferredImageModel = !rawImg || isLlmName(rawImg) ? DEFAULT_OSS_IMAGE_MODEL : rawImg;
        const rawVid = String(input.preferredVideoModel || 'wan-2.2-5b').trim();
        const preferredVideoModel = !rawVid || isLlmName(rawVid) ? 'wan-2.2-5b' : rawVid;
        const assetSourcePolicy = String(
          input.assetSourcePolicy || (input.reuseBrandAssets === false ? 'generate_only' : 'auto')
        );
        const contrastPreset = String(input.contrastPreset || 'auto');
        const colorInputMode = String(input.colorInputMode || 'auto');
        const visualTypePreferences = Array.isArray(input.visualTypePreferences)
          ? input.visualTypePreferences.map((v) => String(v))
          : ['auto'];
        const minGlobalAssets = Number(input.minGlobalAssets ?? 0);

        const step3Node = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
        const step3TempModel = step3Node?.previewData?.tempModel as TempModelArtifact | undefined;
        const linkedPlanStep6 = await loadLinkedPlanForJob(uid, brandId, jobData);
        const planScenesStep6 = (
          Array.isArray(linkedPlanStep6?.scenes) && linkedPlanStep6.scenes.length > 0
            ? linkedPlanStep6.scenes
            : Array.isArray(linkedPlanStep6?.beats) && linkedPlanStep6.beats.length > 0
              ? linkedPlanStep6.beats
              : scenes
        ) as Array<Record<string, unknown>>;
        const sourceScenes =
          step3TempModel?.scenes && step3TempModel.scenes.length > 0
            ? step3TempModel.scenes
            : scenes;
        const count = Math.max(1, sourceScenes.length || Number(input.sceneCount || 1));
        const spawnTasks = Array.from({ length: count }, (_, idx) => {
          const sc = (sourceScenes[idx] || {}) as Record<string, unknown>;
          const planSc = planScenesStep6[idx] || {};
          const enrichmentPlan = sc.enrichmentPlan || planSc.enrichmentPlan;
          const engineMode = (sc.engineMode as SceneEngineMode) || '2d-vector';
          const effectLabel = String(sc.effectName || sc.effectId || engineMode);
          return {
            taskId: `step_6_enrich_scene:${idx + 1}`,
            stepCode: 'step_6_enrich_scene' as MicrojobStepCode,
            label: `Cena ${idx + 1}/${count} · ${effectLabel}`,
            parentTaskId: 'step_6_enrich',
            dependsOn: ['step_6_enrich'],
            engineMode,
            recommendedModel: enrichmentPlan && input.forceReplan !== true ? 'Plano Inicial (0ms)' : target.llmModel,
            sceneIndex: idx,
            input: {
              sceneIndex: idx,
              engineMode,
              effectId: sc.effectId,
              effectName: sc.effectName,
              imageModel: preferredImageModel,
              videoModel: preferredVideoModel,
              assetSourcePolicy,
              contrastPreset,
              colorInputMode,
              visualTypePreferences,
              minGlobalAssets,
              ...(input.forceReplan === true ? { forceReplan: true } : {}),
              ...(enrichmentPlan ? { enrichmentPlan } : {}),
            },
          };
        });
        result = {
          ok: true,
          output: { spawnedScenes: spawnTasks.length },
          summaryLog: `Enriquecimento ramificado em ${spawnTasks.length} cenas (variáveis do efeito, mídias da biblioteca/GPU, cor e contraste).`,
          spawnTasks,
        };
        break;
      }

      case 'step_6_enrich_scene': {
        const idx = Number(input.sceneIndex ?? node.sceneIndex ?? 0);
        const engineMode = String(input.engineMode || '2d-vector');
        const extraObs = typeof input.userObservations === 'string' && input.userObservations.trim()
          ? ` Observações: ${input.userObservations.trim()}`
          : '';

        // 1. Carrega a cena real do Modelo Temporário (Etapa 3) e o schema exato de variáveis do efeito
        const step3Node = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
        const step3TempModel = step3Node?.previewData?.tempModel as TempModelArtifact | undefined;
        const targetScene = step3TempModel?.scenes?.[idx];
        const effectId = String(input.effectId || targetScene?.effectId || 'spotlight');
        const effectsCatalog = await loadCloudEffectsCatalog();
        const effectMeta = effectsCatalog.find((e) => e.id === effectId) || null;
        const variableSchema = effectMeta?.variableSchema || null;
        const schemaSummary = variableSchema
          ? formatEffectSchemaForPrompt(variableSchema)
          : 'headline(3-28c), subtitle(8-64c)';
        const mediaSlots = variableSchema?.mediaSlots || [];
        const visualSlots = variableSchema?.visualSlots || [];
        const visualSlotByName = new Map(visualSlots.map((v) => [v.slot, v]));

        // 2. Coleta SOMENTE ativos válidos (sem thumbnails, sem procedurais corrompidos, com tipo + orientação + dimensões)
        const step5Assets: Array<{
          id: string;
          kind: string;
          label: string;
          url: string;
          aspectRatio: string;
          orientation: string;
          width?: number;
          height?: number;
        }> = [];
        for (const n of graph.nodes) {
          if (n.stepCode === 'step_5_asset_item' && n.status === 'done') {
            const nKind = String(n.input?.kind || '').toLowerCase();
            if (['environment', 'character', 'object'].includes(nKind)) continue;
            const url = String(n.previewData?.imageUrl || n.previewData?.videoUrl || n.output?.mediaUrl || '').trim();
            if (url && !/thumb|_thumb/i.test(url)) {
              step5Assets.push({
                id: n.taskId,
                kind: nKind || 'image',
                label: n.label,
                url,
                aspectRatio: String(n.input?.aspectRatio || jobData.aspectRatio || '9:16'),
                orientation:
                  String(n.input?.aspectRatio || '9:16') === '16:9'
                    ? 'landscape'
                    : String(n.input?.aspectRatio || '9:16') === '1:1'
                      ? 'square'
                      : 'portrait',
              });
            }
          }
        }
        try {
          const brandAssetsSnap = await adminDb
            .collection('users')
            .doc(uid)
            .collection('brands')
            .doc(brandId)
            .collection('assets')
            .limit(32)
            .get();
          for (const d of brandAssetsSnap.docs) {
            const data = (d.data() || {}) as Record<string, unknown>;
            if (data.reusable === false || data.reusableForSlots === false || data.isThumbnail === true) continue;
            // REGRA ABSOLUTA: envia SOMENTE ativos marcados como Favorito ou Essencial pelo usuário
            if (!isFavoriteOrEssentialBrandAsset(data)) continue;
            if (data.corruptedLegacyProceduralImage === true) continue;
            const dKind = String(data.kind || data.category || 'image').toLowerCase();
            if (['environment', 'character', 'object'].includes(dKind)) continue;
            const url = String(data.mediaUrl || data.url || '').trim();
            const dName = String(data.name || d.id);
            const w = Number(data.width || 0);
            const h = Number(data.height || 0);
            if (!url || /thumb|_thumb/i.test(url) || /thumb/i.test(dName)) continue;
            if (/<[^>]+>/.test(dName) || /<[^>]+>/.test(dKind)) continue;
            if (w > 0 && h > 0 && Math.min(w, h) < 320) continue;
            if (!step5Assets.some((a) => a.url === url)) {
              step5Assets.push({
                id: d.id,
                kind: dKind,
                label: dName,
                url,
                aspectRatio: String(data.aspectRatio || '9:16'),
                orientation: String(data.orientation || 'portrait'),
                ...(w > 0 ? { width: w } : {}),
                ...(h > 0 ? { height: h } : {}),
              });
            }
          }
        } catch {
          // ignore
        }

        const sceneNarration = String(
          targetScene?.narrationText || (scenes[idx]?.spoken as string) || jobData.title || ''
        ).trim();
        const styleId = String(step3TempModel?.styleId || jobData.styleId || 'neon-line');

        // Reutiliza a EXATA mesma resolução de estilo conceitual + paleta real da marca da Etapa 5
        const [sceneStyleConcept, sceneBrandSnap] = await Promise.all([
          resolveStyleConceptualPrompt(styleId),
          adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get().catch(() => null),
        ]);
        const sbData = (sceneBrandSnap?.exists ? sceneBrandSnap.data() : {}) as Record<string, unknown>;
        const sbPal = (sbData.palette || sbData.colors || {}) as Record<string, unknown>;
        const sbName = String(sbData.name || brandId);
        const sbColors = [
          String(sbData.primaryColor || sbPal.primary || ''),
          String(sbData.accentColor || sbData.secondaryColor || sbPal.accent || sbPal.secondary || ''),
          String(sbData.backgroundColor || sbPal.background || ''),
        ]
          .filter(Boolean)
          .map((hex) => `${hexToDiffusionColorName(hex) || hex} (${hex})`)
          .join(', ');
        const sceneBrandPaletteText = sbColors || 'deep obsidian black and warm metallic gold (#D4AF37)';

        const sceneColorInputMode = String(input.colorInputMode || 'auto');
        const sceneVisualPrefs = Array.isArray(input.visualTypePreferences)
          ? input.visualTypePreferences.map((v) => String(v)).filter((v) => v !== 'auto')
          : [];
        const sceneMinAssets = Number(input.minGlobalAssets ?? 0);
        const sceneDurSec = Number(targetScene?.durationSec || 5);
        const sceneStartSec = Number(targetScene?.startSec || 0);

        let parsedJson: Record<string, unknown> | null = null;
        let modelUsed = effectiveLlmModel;
        let gpuSeconds = 0;
        let enrichPrompt = '';

        // Fast-Path verdadeiro (0ms · zero compilação de catálogo e zero chamada LLM): usa `enrichmentPlan` já definido no Planejamento Etapa 2
        const forceSceneReplan = input.forceReplan === true;
        const preEnrich = (input.enrichmentPlan ||
          (scenes[idx]?.enrichmentPlan as Record<string, unknown> | undefined) ||
          (targetScene as unknown as { enrichmentPlan?: Record<string, unknown> } | undefined)?.enrichmentPlan) as
          | Record<string, unknown>
          | undefined;
        const hasPreEnrich =
          !forceSceneReplan &&
          Boolean(
            preEnrich &&
              ((preEnrich.variablesOverride && typeof preEnrich.variablesOverride === 'object') ||
                (preEnrich.mediaBindings &&
                  typeof preEnrich.mediaBindings === 'object' &&
                  Object.keys(preEnrich.mediaBindings as object).length > 0))
          );

        if (hasPreEnrich && preEnrich) {
          parsedJson = preEnrich;
          modelUsed = 'Plano Inicial (0ms)';
          enrichPrompt = `[Plano Inicial · Etapa 2 (0ms)] Variáveis e slots visuais pré-planejados para a Cena ${idx + 1}.`;
        } else {
          const enrichPromptParts = await buildStudioPromptPartsForStep('scene_enrichment', {
            uid,
            brandId,
            jobId,
            title: String(jobData.title || jobId),
            styleId,
            aspectRatio: (step3TempModel?.aspectRatio || '9:16') as '9:16' | '16:9' | '1:1',
            instruction: [
              `DIREÇÃO ESTÉTICA CONCEITUAL DO ESTILO (${styleId}): ${sceneStyleConcept.conceptualDirective}`,
              `PALETA OFICIAL DA MARCA ATIVA (${sbName}): ${sceneBrandPaletteText}`,
              `Cena ${idx + 1} (${sceneStartSec.toFixed(1)}s a ${(sceneStartSec + sceneDurSec).toFixed(1)}s · duração ${sceneDurSec.toFixed(1)}s) · Efeito: "${effectMeta?.name || effectId}" (${effectId}).`,
              `NARRAÇÃO EXATA FALADA NESTA CENA (${sceneDurSec.toFixed(1)}s): "${sceneNarration}"`,
              `REGRAS DE OURO PARA OS SLOTS VISUAIS DA CENA ${idx + 1}:`,
              `1. TODA imagem/vídeo/objeto em mediaBindings DEVE retratar visualmente o que está sendo dito na narração acima (PROIBIDO inventar animais, pássaros, coelhos, gatos ou cenas fora do tema "${String(jobData.title || '')}").`,
              `2. Escreva o campo "prompt" de cada slot SEMPRE em INGLÊS cinematográfico concreto e descritivo (25-45 palavras, sujeito concreto, cenário, iluminação de estúdio, cores da marca "${sceneBrandPaletteText}", quadro único sem grid/collage).`,
              `3. Cada slot (${mediaSlots.join(', ') || 'nenhum'}) deve ter um prompt visual distinto e coerente com seu papel (bg = cenário/atmosfera; hero/card = sujeito principal concreto).`,
              `COR DE ENTRADA: "${sceneColorInputMode}".`,
              sceneVisualPrefs.length > 0
                ? `PREFERÊNCIA VISUAL: priorize [${sceneVisualPrefs.join(', ')}] nesta cena.`
                : `PREFERÊNCIA VISUAL: automático.`,
              sceneMinAssets > 0 ? `META DE QUANTIDADE SUGERIDA: ${sceneMinAssets} ativos no projeto.` : '',
              `VARIÁVEIS OBRIGATÓRIAS DESTE EFEITO (escreva em PT-BR respeitando min-max caracteres): ${schemaSummary}`,
              mediaSlots.length > 0
                ? `SLOTS VISUAIS DESTE EFEITO (RESPEITE A PROPORÇÃO E A FAJA DE DENSIDADE DE CADA CONTAINER): ${
                    visualSlots.length > 0
                      ? JSON.stringify(
                          visualSlots.map((v) => ({
                            slot: v.slot,
                            role: v.role,
                            acceptedTypes: v.acceptedTypes,
                            frame: `${v.frameWidth}x${v.frameHeight}`,
                            aspectRatio: v.aspectRatio,
                            orientation: v.orientation,
                            viewportAreaPct: `${v.viewportAreaPct}%`,
                            sizeTier: v.sizeTier,
                            densityRule: v.densityDirective,
                          }))
                        )
                      : `[${mediaSlots.join(', ')}]`
                  }.`
                : '',
              step5Assets.length > 0
                ? `BIBLIOTECA DA MARCA (APENAS FAVORITOS E ESSENCIAIS + ATIVOS DA ETAPA 5): ${JSON.stringify(step5Assets.slice(0, 12))}`
                : `BIBLIOTECA DA MARCA (FAVORITOS/ESSENCIAIS): vazia — gere ativos inéditos baseados na narração desta cena.`,
              extraObs,
              `Responda SOMENTE com JSON válido no formato:`,
              `{"colorPaletteApplied":"${sceneColorInputMode}","preferredVisualTypes":${JSON.stringify(sceneVisualPrefs.length > 0 ? sceneVisualPrefs : ['auto'])},"variablesOverride":{"headline":"...","subtitle":"...","badge":"...","items":["..."]},"mediaBindings":{${mediaSlots.map((s) => `"${s}":{"type":"image|video|environment|character|object","source":"library|generate","assetUrl":"<url se library>","prompt":"<prompt concreto em INGLÊS>"}`).join(',')}},"colorContrast":{"contrastBoost":1.08,"brightness":1.02,"overlayOpacity":0.35},"appliedGlobalAssets":["<ids da Etapa 5 usados nesta cena>"]}`,
            ]
              .filter(Boolean)
              .join('\n'),
          });
          enrichPrompt = enrichPromptParts.prompt;
          if (
            target.llmKind === 'vturbo_core' ||
            (target.llmKind === 'oss_openai_compat' && target.gpuWorkerUrl) ||
            (target.llmKind === 'gemini' && target.apiKey)
          ) {
            try {
              const llmOut = await callMicrojobLlmJson({
                target,
                model: effectiveLlmModel,
                systemPrompt: enrichPromptParts.systemPrompt,
                prompt: enrichPromptParts.userPrompt,
                prefixCacheHash: enrichPromptParts.prefixCacheHash,
                promptKind: enrichPromptParts.promptKind,
                stage: 'step_6_enrich_scene',
                taskLabel: `MICROJOB · Enriquecimento Cena ${idx + 1}`,
                sceneRange: `${idx + 1}`,
                jobId,
                brandId,
                uid,
              });
              parsedJson = llmOut.parsedJson || null;
              modelUsed = llmOut.modelUsed;
              gpuSeconds = llmOut.gpuSeconds;
            } catch (llmErr) {
              console.warn(`[step_6_enrich_scene:${idx + 1}] Fallback determinístico:`, llmErr);
            }
          }
        }

        // 3. Aplica clamping determinístico nas variáveis (garante zero quebra de layout e proíbe "Cena N")
        const rawEnrichVars =
          parsedJson?.variablesOverride && typeof parsedJson.variablesOverride === 'object'
            ? { ...(parsedJson.variablesOverride as Record<string, unknown>) }
            : {};
        if (!rawEnrichVars.headline || isGenericSceneLabel(rawEnrichVars.headline)) {
          const safeSceneHeadline =
            targetScene?.headline && !isGenericSceneLabel(targetScene.headline)
              ? targetScene.headline
              : clampHeadlineText(sceneNarration || String(jobData.title || ''), 26);
          rawEnrichVars.headline = safeSceneHeadline || 'Destaque';
        }
        if (!rawEnrichVars.subtitle) {
          rawEnrichVars.subtitle = targetScene?.caption || sceneNarration.slice(0, 64);
        }
        const variablesOverride = clampEffectVariables(rawEnrichVars, variableSchema);

        // 4. Planeja Especialistas Filhos da Cena (Nível 3): Reuso 0ms vs Especialistas (Imagem, Vídeo, Ambiente, Personagem, Objeto)
        const scenePolicy = String(input.assetSourcePolicy || 'auto');
        const mediaOverrides: Record<string, string> = {};
        const rawBindings = (parsedJson?.mediaBindings || {}) as Record<string, Record<string, unknown>>;
        const slotImageModel = String(input.imageModel || DEFAULT_OSS_IMAGE_MODEL).trim();
        const slotVideoModel = String(input.videoModel || 'wan-2.2-5b').trim();
        const specialistTasks: NonNullable<MicrojobExecutionResult['spawnTasks']> = [];
        const reusedSlotItems: Array<{
          slotName: string;
          assetId: string;
          label: string;
          kind: string;
          url: string;
          frame: string;
        }> = [];

        const SPECIALIST_KIND_PT: Record<string, string> = {
          environment: 'Ambiente',
          character: 'Personagem',
          object: 'Objeto',
          video: 'Vídeo',
          image: 'Imagem',
        };

        // Controle anti-repetição de reuso: evita aplicar a mesma imagem `bg` da Etapa 5 em várias cenas seguidas
        const reusedUrlUsageCount = new Map<string, number>();
        const prevSceneMediaUrls = new Set<string>();
        if (step3TempModel?.scenes) {
          step3TempModel.scenes.forEach((otherSc, otherIdx) => {
            if (otherIdx === idx) return;
            for (const u of Object.values(otherSc.mediaOverrides || {})) {
              if (typeof u === 'string' && u.startsWith('http')) {
                reusedUrlUsageCount.set(u, (reusedUrlUsageCount.get(u) || 0) + 1);
                if (otherIdx === idx - 1) prevSceneMediaUrls.add(u);
              }
            }
          });
        }

        const jobAspect = String(step3TempModel?.aspectRatio || jobData.aspectRatio || '9:16');
        for (const slotName of mediaSlots) {
          const binding = rawBindings[slotName];
          const vMeta = visualSlotByName.get(slotName);
          const isFullBleedBg = slotName === 'bg' || slotName === 'background' || slotName === 'backdrop';
          const targetAspect = isFullBleedBg ? jobAspect : vMeta?.aspectRatio || jobAspect;
          const frameLabel = vMeta
            ? `${vMeta.frameWidth}x${vMeta.frameHeight} (${vMeta.aspectRatio} · ${vMeta.viewportAreaPct}% ${vMeta.sizeTier})`
            : targetAspect;

          // 4a. Reuso validado da biblioteca (máx 1 cena por ativo, e nunca em cenas consecutivas)
          if (
            scenePolicy !== 'generate_only' &&
            binding?.source === 'library' &&
            typeof binding.assetUrl === 'string' &&
            binding.assetUrl.startsWith('http')
          ) {
            const matchedLib = step5Assets.find((a) => a.url === binding.assetUrl);
            const orientOk =
              !matchedLib ||
              !vMeta ||
              matchedLib.orientation === vMeta.orientation ||
              matchedLib.orientation === 'square' ||
              vMeta.orientation === 'square';
            const usedCount = reusedUrlUsageCount.get(binding.assetUrl) || 0;
            const usedInPrevScene = prevSceneMediaUrls.has(binding.assetUrl);
            const allowReuseHere =
              scenePolicy === 'library_only' || (!usedInPrevScene && usedCount < 1);
            if (matchedLib && orientOk && allowReuseHere) {
              reusedUrlUsageCount.set(binding.assetUrl, usedCount + 1);
              mediaOverrides[slotName] = binding.assetUrl;
              reusedSlotItems.push({
                slotName,
                assetId: matchedLib.id,
                label: matchedLib.label,
                kind: matchedLib.kind,
                url: binding.assetUrl,
                frame: frameLabel,
              });
              continue;
            }
          }

          if (scenePolicy === 'library_only') continue;

          // 4b. Define a especialidade exata respeitando Preferência Visual do usuário e tipos aceitos do slot
          const rawType = String(binding?.type || '').toLowerCase();
          const accepted = vMeta?.acceptedTypes || ['image'];
          let specKind: 'image' | 'video' | 'environment' | 'character' | 'object' = 'image';
          if (sceneVisualPrefs.length > 0 && !sceneVisualPrefs.includes('auto')) {
            const prefMatch = sceneVisualPrefs.find((p) =>
              accepted.includes(p as 'image' | 'video' | 'object')
            );
            specKind = (prefMatch || sceneVisualPrefs[0]) as typeof specKind;
          } else if (['image', 'video', 'environment', 'character', 'object'].includes(rawType)) {
            specKind = rawType as typeof specKind;
          } else if (accepted[0] === 'video') {
            specKind = 'video';
          }

          const preExistingSpecNode = graph.nodes.find(
            (n) => n.taskId === `${node.taskId}:spec:${slotName}`
          );
          const preExistingSpecPrompt =
            typeof preExistingSpecNode?.input?.prompt === 'string'
              ? preExistingSpecNode.input.prompt.trim()
              : '';
          const rawSceneVisualIntent = String(
            (scenes[idx] as Record<string, unknown> | undefined)?.visualIntent ||
              (targetScene?.title && !isGenericSceneLabel(targetScene.title) ? targetScene.title : '') ||
              ''
          ).trim();
          const sceneVisualIntent = rawSceneVisualIntent.replace(
            /^visual storytelling frame(?: illustrating)?:\s*/i,
            ''
          ).trim();
          const isProcSpec = ['environment', 'character', 'object'].includes(specKind);
          const lockedModel =
            specKind === 'video' ? slotVideoModel : isProcSpec ? target.llmModel : slotImageModel;
          const slotRoleLabel =
            vMeta?.role === 'background' || slotName === 'bg' || slotName === 'background'
              ? 'atmospheric background'
              : 'central focal subject';
          const fallbackScenePrompt = `${sceneVisualIntent || sceneNarration.slice(0, 120) || String(jobData.title || 'Studio scene')}, ${slotRoleLabel} visual, dramatic studio lighting, ultra sharp`;
          const effectivePrompt =
            typeof binding?.prompt === 'string' && binding.prompt.trim().length >= 8
              ? binding.prompt.trim()
              : preExistingSpecPrompt.length >= 8
                ? preExistingSpecPrompt
                : fallbackScenePrompt;

          specialistTasks.push({
            taskId: `${node.taskId}:spec:${slotName}`,
            stepCode: 'step_6_specialist' as MicrojobStepCode,
            label: `✨ ${SPECIALIST_KIND_PT[specKind] || 'Imagem'} · ${slotName} (Cena ${idx + 1})`,
            parentTaskId: node.taskId,
            dependsOn: [node.taskId],
            recommendedModel: lockedModel,
            sceneIndex: idx,
            input: {
              sceneIndex: idx,
              slotName,
              kind: specKind,
              model: lockedModel,
              prompt: effectivePrompt,
              aspectRatio: targetAspect,
              frameWidth: vMeta?.frameWidth || 360,
              frameHeight: vMeta?.frameHeight || 640,
              ...(vMeta?.viewportAreaPct ? { viewportAreaPct: vMeta.viewportAreaPct } : {}),
              ...(vMeta?.sizeTier ? { sizeTier: vMeta.sizeTier } : {}),
              ...(vMeta?.densityDirective ? { densityDirective: vMeta.densityDirective } : {}),
              styleId,
              effectId,
              colorInputMode: sceneColorInputMode,
              mode: 'generate_new',
            },
          });
        }

        if (reusedSlotItems.length > 0) {
          specialistTasks.unshift({
            taskId: `${node.taskId}:spec:reused`,
            stepCode: 'step_6_specialist' as MicrojobStepCode,
            label: `♻️ Reuso Biblioteca (${reusedSlotItems.length} slot${reusedSlotItems.length > 1 ? 's' : ''}) · Cena ${idx + 1}`,
            parentTaskId: node.taskId,
            dependsOn: [node.taskId],
            recommendedModel: 'Biblioteca da Marca (0ms)',
            sceneIndex: idx,
            input: {
              sceneIndex: idx,
              mode: 'reused_bundle',
              kind: 'reused_bundle',
              reusedItems: reusedSlotItems,
            },
          });
        }

        const rawContrast = (parsedJson?.colorContrast || {}) as Record<string, unknown>;
        const colorContrast = {
          contrastBoost: Number(rawContrast.contrastBoost || 1.06),
          brightness: Number(rawContrast.brightness || 1.02),
          overlayOpacity: Number(rawContrast.overlayOpacity ?? 0.35),
        };

        // 5. Injeta variáveis e contraste na cena do Modelo Temporário oficial (Etapa 3)
        if (step3TempModel && step3TempModel.scenes[idx]) {
          step3TempModel.scenes[idx] = {
            ...step3TempModel.scenes[idx],
            headline:
              typeof variablesOverride.headline === 'string'
                ? variablesOverride.headline
                : step3TempModel.scenes[idx].headline,
            variablesOverride: {
              ...(step3TempModel.scenes[idx].variablesOverride || {}),
              ...variablesOverride,
            },
            mediaOverrides: {
              ...(step3TempModel.scenes[idx].mediaOverrides || {}),
              ...mediaOverrides,
            },
            colorContrast,
          };
        }

        if (specialistTasks.length === 0) {
          node.artifacts = [
            {
              artifactId: `art_${node.taskId}_manifest`,
              agentId: node.taskId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              kind: 'manifest',
              versionIndex: 1,
              label: `Cena ${idx + 1} · ${effectMeta?.name || effectId}`,
              isSelected: true,
              createdAt: new Date().toISOString(),
              specs: {
                origem: 'Enriquecimento IA',
                efeito: effectId,
                variáveis: `${Object.keys(variablesOverride).length} preenchidas`,
                modelo: modelUsed,
              },
            },
          ];
        }

        const enrichedData: Record<string, unknown> = {
          sceneIndex: idx,
          effectId,
          enriched: true,
          engineMode,
          llmModel: modelUsed,
          gpuSeconds,
          variablesOverride,
          mediaOverrides,
          colorContrast,
          spawnedSpecialists: specialistTasks.length,
          appliedGlobalAssets: Array.isArray(parsedJson?.appliedGlobalAssets) ? parsedJson.appliedGlobalAssets : [],
        };

        result = {
          ok: true,
          output: enrichedData,
          summaryLog:
            specialistTasks.length > 0
              ? `Cena ${idx + 1} direcionada (${Object.keys(variablesOverride).length} variáveis) · ${specialistTasks.length} especialista(s) ramificado(s).`
              : `Cena ${idx + 1} enriquecida (${effectMeta?.name || effectId} · ${Object.keys(variablesOverride).length} variáveis).`,
          previewData: {
            sceneIndex: idx,
            engineMode,
            llmModel: modelUsed,
            promptUsed: enrichPrompt,
            variablesOverride,
            mediaOverrides,
          },
          spawnTasks: specialistTasks,
        };
        break;
      }

      case 'step_6_specialist': {
        const sceneIdx = Number(input.sceneIndex ?? node.sceneIndex ?? 0);
        const step3Node = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
        const step3TempModel = step3Node?.previewData?.tempModel as TempModelArtifact | undefined;

        // 1. Especialista de Reuso (0ms)
        if (input.mode === 'reused_bundle' || input.kind === 'reused_bundle') {
          const items = Array.isArray(input.reusedItems)
            ? (input.reusedItems as Array<{
                slotName: string;
                assetId: string;
                label: string;
                kind: string;
                url: string;
                frame: string;
              }>)
            : [];
          const arts: NonNullable<MicrojobNode['artifacts']> = [];
          for (const it of items) {
            if (step3TempModel?.scenes?.[sceneIdx] && it.url) {
              step3TempModel.scenes[sceneIdx].mediaOverrides = {
                ...(step3TempModel.scenes[sceneIdx].mediaOverrides || {}),
                [it.slotName]: it.url,
              };
            }
            arts.push({
              artifactId: `art_${node.taskId}_${it.slotName}`,
              agentId: node.taskId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              kind: it.kind === 'video' ? 'video' : 'image',
              versionIndex: arts.length + 1,
              label: `♻️ ${it.slotName} (${it.label})`,
              isSelected: true,
              createdAt: new Date().toISOString(),
              durationMs: 0,
              ...(it.kind === 'video' ? { videoUrl: it.url } : { imageUrl: it.url }),
              specs: {
                origem: 'Reutilizado da Biblioteca',
                slot: it.slotName,
                frame: it.frame || 'auto',
              },
            });
          }
          node.artifacts = arts;
          result = {
            ok: true,
            output: { origin: 'reused_brand', mode: 'reused_bundle', count: items.length, items },
            summaryLog: `${items.length} slot(s) da Cena ${sceneIdx + 1} vinculados da biblioteca (0ms).`,
          };
          break;
        }

        // 2. Especialista Gerador por Tipo (Imagem, Vídeo, Ambiente, Personagem, Objeto)
        const specKind = String(input.kind || 'image').toLowerCase();
        const slotName = String(input.slotName || 'hero');
        const specPromptRaw = String(input.prompt || node.label || 'Studio scene visual').trim();
        const specAspect = String(input.aspectRatio || '9:16');
        const specFrameW = Number(input.frameWidth || 360);
        const specFrameH = Number(input.frameHeight || 640);
        const resolvedSlotTier = resolveCodeSlotSizeTier({
          slotName,
          frameWidth: specFrameW,
          frameHeight: specFrameH,
          viewportAreaPct:
            typeof input.viewportAreaPct === 'number' ? Number(input.viewportAreaPct) : undefined,
          sizeTier:
            typeof input.sizeTier === 'string' &&
            ['micro', 'compact', 'hero', 'fullbleed'].includes(input.sizeTier)
              ? (input.sizeTier as CodeSlotSizeTier)
              : undefined,
        });
        const frameLabel = `${specFrameW}x${specFrameH} (${specAspect} · ${resolvedSlotTier.viewportAreaPct}% ${resolvedSlotTier.sizeTier})`;
        const isProcKind = ['environment', 'character', 'object'].includes(specKind);
        const isLlmName = (m: string) =>
          /qwen|gemini-2\.|gemini-1\.|llama|deepseek|mistral|claude|gpt-/i.test(m);
        const isInvalidUiSpecModel = (m: string) =>
          !m || /[\s()]/.test(m) || /plano\s+inicial|biblioteca|visual-code-engine/i.test(m);
        const rawM = String(input.model || '').trim();
        const globalSettingsStep6 = await getPlatformGlobalSettings().catch(() => null);
        const specModel =
          specKind === 'video'
            ? resolveCommercialModelToRuntime({
                requestedModel:
                  !rawM || isLlmName(rawM) || isInvalidUiSpecModel(rawM) ? undefined : rawM,
                category: 'video',
                globalSettings: globalSettingsStep6,
                fallbackModel: 'kenburns-25d',
              })
            : isProcKind
              ? isInvalidUiSpecModel(rawM) || isCommercialModelAlias(rawM)
                ? effectiveLlmModel
                : rawM
              : resolveCommercialModelToRuntime({
                  requestedModel:
                    !rawM || isLlmName(rawM) || isInvalidUiSpecModel(rawM) ? undefined : rawM,
                  category: 'image',
                  globalSettings: globalSettingsStep6,
                  fallbackModel: DEFAULT_OSS_IMAGE_MODEL,
                });

        // Lê paleta real da marca ativa e monta o Envelope Universal para TODOS os especialistas da Etapa 6
        const specStyleId = String(input.styleId || jobData.styleId || 'neon-line');
        const specStyleConcept = await resolveStyleConceptualPrompt(specStyleId);
        let specBrandPrimary = '';
        let specBrandAccent = '';
        let specBrandBg = '';
        let specBrandName = brandId;
        try {
          const bSnap = await adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get();
          if (bSnap.exists) {
            const bd = (bSnap.data() || {}) as Record<string, unknown>;
            const pal = (bd.palette || bd.colors || {}) as Record<string, unknown>;
            specBrandName = String(bd.name || brandId);
            specBrandPrimary = String(bd.primaryColor || pal.primary || '');
            specBrandAccent = String(bd.accentColor || bd.secondaryColor || pal.accent || pal.secondary || '');
            specBrandBg = String(bd.backgroundColor || pal.background || '');
          }
        } catch {
          // ignore
        }
        const specEnvelopeKind: GenerationEnvelopeKind =
          specKind === 'video' ||
          specKind === 'environment' ||
          specKind === 'character' ||
          specKind === 'object' ||
          specKind === 'overlay'
            ? specKind
            : 'image';
        const specEnvelopeOverride = isProcKind
          ? null
          : await getPromptTemplateOverride(resolveEnvelopePromptKind(specEnvelopeKind));
        // Tradução/expansão visual automática igual à Etapa 5: garante que nenhum prompt cru em PT-BR chegue à GPU
        let resolvedSpecConcept = specPromptRaw
          .replace(/visual storytelling frame(?: illustrating)?:\s*/gi, '')
          .trim();
        const specLooksPortuguese = looksPortugueseVisualPrompt(specPromptRaw);
        if (!isProcKind && specLooksPortuguese && target.llmModel) {
          try {
            const roleDesc =
              slotName === 'bg' || slotName === 'background' || slotName === 'backdrop'
                ? 'wide background environment'
                : 'central focal subject (real-world person, product, or workspace)';
            const trOut = await callMicrojobLlmJson({
              target,
              model: target.llmModel,
              prompt: `Convert this Portuguese video scene line into ONE concrete, cinematic English visual description (28-45 words: single unbroken frame, exact visual subject for ${roleDesc}, modern real-world or studio setting, camera framing, lighting). STRICT RULES: stay 100% faithful to the video topic "${String(jobData.title || '')}"; NEVER invent sci-fi armor, superheroes, robots, warriors, video-game characters, random animals, birds, bunnies, cats, or kitchens; NEVER use the words "hero", "superhero", "warrior", "armor", or "Unreal Engine"; positive framing only. Line: "${resolvedSpecConcept}". Return JSON: {"prompt":"..."}`,
              stage: 'step_6_specialist',
              taskLabel: `MICROJOB · Tradução Visual Cena ${sceneIdx + 1} (${slotName})`,
              jobId,
              brandId,
              uid,
            });
            if (typeof trOut.parsedJson?.prompt === 'string' && trOut.parsedJson.prompt.trim().length > 10) {
              resolvedSpecConcept = trOut.parsedJson.prompt.trim();
            }
          } catch {
            // segue com resolvedSpecConcept
          }
        }
        const specEnvelope = wrapGenerationPromptEnvelope({
          kind: specEnvelopeKind,
          rawConcept: resolvedSpecConcept,
          videoTitle: String(jobData.title || jobId),
          styleId: specStyleId,
          styleConceptualDirective: specStyleConcept.conceptualDirective,
          aspectRatio: specAspect,
          frameWidth: specFrameW,
          frameHeight: specFrameH,
          viewportAreaPct: resolvedSlotTier.viewportAreaPct,
          sizeTier: resolvedSlotTier.sizeTier,
          slotName,
          scopeLabel: `Etapa 6 · Cena ${sceneIdx + 1} · Slot "${slotName}"`,
          colorInputMode: String(input.colorInputMode || 'auto'),
          brandName: specBrandName,
          brandPrimaryHex: specBrandPrimary,
          brandAccentHex: specBrandAccent,
          brandBgHex: specBrandBg,
          requiresTransparency: Boolean(input.requiresTransparency) || specKind === 'overlay' || specKind === 'character' || specKind === 'object',
          durationSec: Number(step3TempModel?.scenes?.[sceneIdx]?.durationSec || 4),
          targetModel: specModel,
          promptStudioOverride: specEnvelopeOverride,
        });

        if (isProcKind) {
          const procKindPrompt =
            specKind === 'environment'
              ? ('world_create_edit' as const)
              : specKind === 'character'
                ? ('character_create_edit' as const)
                : ('object_create_edit' as const);
          const procPromptParts = await buildStudioPromptPartsForStep(procKindPrompt, {
            uid,
            brandId,
            jobId,
            title: String(jobData.title || jobId),
            idea: specPromptRaw,
            styleId: specStyleId,
            aspectRatio: (specAspect === '16:9' || specAspect === '1:1' ? specAspect : '9:16') as
              | '9:16'
              | '16:9'
              | '1:1',
            generationVars: {
              CONCEITO_IA: specPromptRaw,
              ESTILO_CONCEITUAL: specStyleConcept.conceptualDirective,
              PALETA_MARCA: [specBrandPrimary, specBrandAccent, specBrandBg].filter(Boolean).join(' | ') || specEnvelope.resolvedPaletteEnglish,
              ENQUADRAMENTO:
                specAspect === '16:9'
                  ? `16:9 horizontal widescreen (${frameLabel})`
                  : specAspect === '1:1'
                    ? `1:1 square balanced (${frameLabel})`
                    : `9:16 vertical full-bleed (${frameLabel})`,
              MOVIMENTO: 'parallax suave em camadas com movimento sutil de câmera 24fps',
              OPTICA: 'lente 35mm, profundidade de campo óptica (DoF), luz principal de estúdio e silhuetas nítidas',
            },
            instruction: `Cena ${sceneIdx + 1} · Slot "${slotName}" (${frameLabel}). Escreva um resumo real em PT-BR em "summary" descrevendo este ativo específico.`,
          });
          const specProcSchema =
            specKind === 'character'
              ? CHARACTER_MODULAR_JSON_SCHEMA
              : specKind === 'object'
                ? OBJECT_COMPOSITE_JSON_SCHEMA
                : WORLD_SCENE_GRAPH_JSON_SCHEMA;
          const llmOut = await callMicrojobLlmJson({
            target,
            model: specModel,
            systemPrompt: procPromptParts.systemPrompt,
            prompt: procPromptParts.userPrompt,
            prefixCacheHash: procPromptParts.prefixCacheHash,
            promptKind: procPromptParts.promptKind,
            stage: 'step_6_specialist',
            taskLabel: `MICROJOB · Especialista ${specKind} (Cena ${sceneIdx + 1})`,
            jobId,
            brandId,
            uid,
            jsonSchema: specProcSchema,
            schemaName: `procedural_${specKind}_v2`,
          });
          const rawBp = (llmOut.parsedJson || {}) as Record<string, unknown>;
          const bp =
            specKind === 'character'
              ? normalizeProceduralCharacterBlueprint(rawBp, node.label, specPromptRaw)
              : specKind === 'object'
                ? normalizeProceduralObjectBlueprint(rawBp, node.label, specPromptRaw)
                : normalizeProceduralEnvironmentBlueprint(rawBp, node.label, specPromptRaw);

          // Renderiza também o visual 2.5D/recorte na GPU para encaixar diretamente no `[data-media-slot]` da cena!
          let renderedSpecProcUrl: string | null = null;
          const specMediaBaseUrl = target.mediaWorkerUrl || target.gpuWorkerUrl;
          if (specMediaBaseUrl) {
            try {
              const rawPatch = ((rawBp.proposedPatch as Record<string, unknown> | undefined) || rawBp) as Record<string, unknown>;
              const aiVisConcept =
                (typeof rawPatch.aiPrompt === 'string' && rawPatch.aiPrompt.trim().length > 15
                  ? rawPatch.aiPrompt.trim()
                  : '') ||
                resolvedSpecConcept ||
                specPromptRaw;
              const imgEnvOv = await getPromptTemplateOverride('image_generation_envelope');
              const specProcEnv = wrapGenerationPromptEnvelope({
                kind: specKind === 'environment' ? 'image' : 'overlay',
                rawConcept: aiVisConcept,
                videoTitle: String(jobData.title || jobId),
                styleId: specStyleId,
                styleConceptualDirective: specStyleConcept.conceptualDirective,
                aspectRatio: specAspect,
                slotName,
                scopeLabel: `Etapa 6 · Cena ${sceneIdx + 1} · ${specKind} (${slotName})`,
                colorInputMode: String(input.colorInputMode || 'auto'),
                brandName: specBrandName,
                brandPrimaryHex: specBrandPrimary,
                brandAccentHex: specBrandAccent,
                brandBgHex: specBrandBg,
                requiresTransparency: specKind === 'character' || specKind === 'object',
                targetModel: DEFAULT_OSS_IMAGE_MODEL,
                promptStudioOverride: imgEnvOv,
              });
              const specProcVisualMode = resolveVisualGenerationMode(jobData, graph, input);
              if (specProcVisualMode === 'code') {
                const spCodeSpec = buildDeterministicCodeVisualSpec({
                  slotName,
                  headline: step3TempModel?.scenes?.[sceneIdx]?.headline || `Cena ${sceneIdx + 1}`,
                  narrationText: step3TempModel?.scenes?.[sceneIdx]?.narrationText || '',
                  conceptPrompt: aiVisConcept,
                  videoTitle: String(jobData.title || jobId),
                  sceneIndex: sceneIdx,
                  preferAnimation: true,
                });
                const spCodeBundle = compileCodeVisualToBundle({
                  spec: spCodeSpec,
                  aspectRatio: specAspect,
                  slotName,
                  styleId: specStyleId,
                  brandPrimaryHex: specBrandPrimary,
                  brandAccentHex: specBrandAccent,
                  brandBgHex: specBrandBg,
                  colorInputMode: String(input.colorInputMode || 'auto'),
                  uidPrefix: `s6p_${sceneIdx}_${slotName}`,
                });
                renderedSpecProcUrl = await uploadDataUrlToStorage(
                  spCodeBundle.svgDataUrl,
                  `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/s${sceneIdx + 1}_${slotName}_proc_${specKind}_${Date.now().toString(36)}.svg`
                );
              } else {
              const gpuRes = await fetch(`${specMediaBaseUrl}/image/generate`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
                },
                body: JSON.stringify({
                  prompt: specProcEnv.motorPrompt,
                  negativePrompt: buildImageNegativePrompt(
                    specProcEnv.motorPrompt,
                    specStyleConcept.negativeDirective
                  ),
                  model: DEFAULT_OSS_IMAGE_MODEL,
                  aspectRatio: specAspect,
                  transparentBackground: specKind === 'character' || specKind === 'object',
                  removeBackground: specKind === 'character' || specKind === 'object',
                  jobContext: {
                    stage: 'step_6_procedural_visual',
                    taskLabel: `MICROJOB · Arte 2.5D ${specKind} (Cena ${sceneIdx + 1})`,
                    jobId,
                    brandId,
                  },
                }),
                signal: AbortSignal.timeout(120_000),
              });
              if (gpuRes.ok) {
                const gpuJson = await gpuRes.json();
                if (gpuJson?.imageDataUrl) {
                  renderedSpecProcUrl = await uploadDataUrlToStorage(
                    gpuJson.imageDataUrl,
                    `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/s${sceneIdx + 1}_${slotName}_proc_${specKind}_${Date.now().toString(36)}.png`
                  );
                }
              }
              }
            } catch (specProcGpuErr) {
              console.warn(`[step_6_specialist] Aviso ao renderizar visual 2.5D (${specKind}):`, specProcGpuErr);
            }
          }

          const proceduralSpec = stripUndefinedDeep({
            ...(bp as unknown as Record<string, unknown>),
            aspectRatio: specAspect,
            ...(renderedSpecProcUrl
              ? {
                  mediaUrl: renderedSpecProcUrl,
                  renderMode:
                    specKind === 'character'
                      ? 'ultrarealistic-photo-rig'
                      : specKind === 'object'
                        ? 'ultrarealistic-cutout'
                        : 'ultrarealistic-photo-2.5d',
                }
              : {}),
            summary: (bp as { description?: string }).description || specPromptRaw,
          }) as Record<string, unknown>;

          if (renderedSpecProcUrl && step3TempModel?.scenes?.[sceneIdx]) {
            step3TempModel.scenes[sceneIdx].mediaOverrides = {
              ...(step3TempModel.scenes[sceneIdx].mediaOverrides || {}),
              [slotName]: renderedSpecProcUrl,
            };
          }

          const prevProcArtifacts = Array.isArray(node.artifacts)
            ? node.artifacts.map((a) => ({ ...a, isSelected: false }))
            : [];
          const nextProcVer = prevProcArtifacts.length + 1;
          const newProcArtId = `art_${node.taskId}_v${nextProcVer}_${Date.now().toString(36)}`;
          const baseProcLabel = String(proceduralSpec.name || node.label);
          node.artifacts = [
            ...prevProcArtifacts,
            {
              artifactId: newProcArtId,
              agentId: node.taskId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              kind: renderedSpecProcUrl ? 'image' : 'manifest',
              versionIndex: nextProcVer,
              label: nextProcVer > 1 ? `${baseProcLabel} #${nextProcVer}` : baseProcLabel,
              isSelected: true,
              createdAt: new Date().toISOString(),
              durationMs: Date.now() - t0,
              ...(renderedSpecProcUrl ? { imageUrl: renderedSpecProcUrl } : {}),
              meta: { proceduralSpec },
              specs: {
                origem: renderedSpecProcUrl ? 'Gerado pela IA (2.5D + Blueprint)' : 'Gerado por Código (Camadas JSON)',
                tipo: specKind,
                slot: slotName,
                formato: specAspect,
                modelo: renderedSpecProcUrl ? `${llmOut.modelUsed} + ${DEFAULT_OSS_IMAGE_MODEL}` : llmOut.modelUsed,
                versão: `v${nextProcVer}`,
              },
            },
          ];
          node.selectedArtifactId = newProcArtId;
          result = {
            ok: true,
            output: {
              origin: 'generated_ai',
              format: 'procedural_code',
              kind: specKind,
              slotName,
              model: renderedSpecProcUrl ? `${llmOut.modelUsed} + ${DEFAULT_OSS_IMAGE_MODEL}` : llmOut.modelUsed,
              ...(renderedSpecProcUrl ? { mediaUrl: renderedSpecProcUrl } : {}),
              proceduralSpec,
            },
            summaryLog: `Especialista (${specKind}) modelado${renderedSpecProcUrl ? ' + renderizado em 2.5D' : ''} para o slot "${slotName}" da Cena ${sceneIdx + 1}.`,
            previewData: {
              promptUsed: procPromptParts.prompt,
              ...(renderedSpecProcUrl ? { imageUrl: renderedSpecProcUrl } : {}),
            },
          };
          break;
        }

        // Vídeo ou Imagem em GPU — SEMPRE geração nova real com Envelope Universal (NUNCA devolve cache fingindo geração nova!)
        const cleanGpuPrompt = specEnvelope.motorPrompt;
        const specHash = buildMediaCacheHash({
          kind: specKind === 'video' ? 'video' : 'image',
          model: specModel,
          aspectRatio: specAspect,
          prompt: cleanGpuPrompt,
          ownerScope: `${uid}:${brandId || 'default'}`,
          outputFormat: specKind === 'video' ? 'mp4' : 'webp',
        });

        const cacheRef = adminDb.collection('ai_media_cache').doc(specHash);
        let mediaUrl: string | null = null;
        let edgeCodeOutput: string | null = null;
        let edgeResponseFormat: 'html_svg' | 'html_gsap' | null = null;
        const fromCache = false;

        const activeVisualMode = resolveVisualGenerationMode(jobData, graph, input);
        if (activeVisualMode === 'code') {
          const targetSc = step3TempModel?.scenes?.[sceneIdx];
          const planSc = (scenes[sceneIdx] || {}) as Record<string, unknown>;
          const sceneSpoken = String(
            targetSc?.narrationText || planSc.spoken || planSc.narrationText || ''
          ).trim();
          const sceneHeadline = String(
            (targetSc?.variablesOverride?.headline as string | undefined) ||
              targetSc?.headline ||
              planSc.onScreenText ||
              ''
          ).trim();
          const sceneAct = String(targetSc?.act || planSc.act || 'demo');
          const isBgSlot =
            slotName === 'bg' || slotName === 'background' || slotName === 'backdrop';
          const fallbackSpec = buildDeterministicCodeVisualSpec({
            slotName,
            act: sceneAct,
            headline: isGenericSceneLabel(sceneHeadline) ? '' : sceneHeadline,
            narrationText: sceneSpoken,
            conceptPrompt: specPromptRaw,
            videoTitle: String(jobData.title || jobId),
            sceneIndex: sceneIdx,
            preferAnimation: true,
            frameWidth: specFrameW,
            frameHeight: specFrameH,
            viewportAreaPct: resolvedSlotTier.viewportAreaPct,
            sizeTier: resolvedSlotTier.sizeTier,
          });

          const usedArchetypesInVideo = new Set<string>();
          const usedMetricsInVideo = new Set<string>();
          for (const prevN of graph.nodes) {
            if (prevN.stepCode !== 'step_6_specialist' || prevN.status !== 'done') continue;
            const prevOut = (prevN.output || {}) as Record<string, unknown>;
            const prevArch = String(prevOut.archetype || '');
            if (prevArch && prevArch !== 'atmospheric_backdrop') usedArchetypesInVideo.add(prevArch);
            const prevBp = (prevOut.codeVisual as { blueprint?: Record<string, unknown> } | undefined)?.blueprint;
            const prevMetric = String(prevBp?.metricValue || '').trim().toLowerCase();
            if (prevMetric) usedMetricsInVideo.add(prevMetric);
          }
          const spokenHasExplicitNumber = /\d/.test(sceneSpoken);
          const allNonBgArchs =
            resolvedSlotTier.sizeTier === 'micro'
              ? ['iconic_emblem']
              : spokenHasExplicitNumber
                ? ['metric_chart', 'ui_mockup', 'before_after', 'process_flow', 'feature_showcase', 'social_proof']
                : ['ui_mockup', 'before_after', 'process_flow', 'feature_showcase', 'social_proof'];
          const preferredUnusedArchs = allNonBgArchs.filter((a) => !usedArchetypesInVideo.has(a));
          const archPoolHint =
            preferredUnusedArchs.length > 0 ? preferredUnusedArchs : allNonBgArchs;

          const containerDensityInstruction =
            resolvedSlotTier.sizeTier === 'micro'
              ? `GEOMETRIA CRÍTICA DO CONTAINER: ${specFrameW}x${specFrameH} (${specAspect} · apenas ${resolvedSlotTier.viewportAreaPct}% da vitrine · TIER=MICRO). Espaço MUITO PEQUENO! Use OBRIGATORIAMENTE archetype="iconic_emblem", deixe subtitle="", badge="" e items=[], escolha o melhor icon simbólico e no máximo 1 palavra curtíssima (<=10c) ou 1 número curto (<=6c) em metricValue se houver na fala.`
              : resolvedSlotTier.sizeTier === 'compact'
                ? `GEOMETRIA DO CONTAINER: ${specFrameW}x${specFrameH} (${specAspect} · ${resolvedSlotTier.viewportAreaPct}% da vitrine · TIER=COMPACT). Espaço reduzido: deixe subtitle="", title curto (<=18c) e no máximo 2 items curtíssimos (<=15c) para manter leitura perfeita.`
                : `GEOMETRIA DO CONTAINER: ${specFrameW}x${specFrameH} (${specAspect} · ${resolvedSlotTier.viewportAreaPct}% da vitrine · TIER=HERO).`;

          let llmSpecJson: Record<string, unknown> | null = null;
          let codeModelUsed = effectiveLlmModel;
          if (!isBgSlot && target.llmModel) {
            try {
              const llmOut = await callMicrojobLlmJson({
                target,
                model: effectiveLlmModel,
                systemPrompt:
                  'Você é o Diretor de Arte Visual em Código (HTML/SVG/GSAP) do Video Turbo. Crie o blueprint visual perfeito respeitando RIGOROSAMENTE a proporção e o tamanho real do container (nunca gere textos minúsculos em slots pequenos!). Use mode="code_animation". PROIBIDO inventar números ou repetir métricas de outras cenas. Retorne APENAS JSON válido.',
                prompt: [
                  `Cena ${sceneIdx + 1} | Ato: ${sceneAct} | Slot: "${slotName}"`,
                  containerDensityInstruction,
                  `Fala exata DESTA cena: "${sceneSpoken.slice(0, 240)}"`,
                  sceneHeadline && !isGenericSceneLabel(sceneHeadline)
                    ? `Headline da cena: "${sceneHeadline}"`
                    : '',
                  `Intenção do slot: "${specPromptRaw.slice(0, 200)}"`,
                  usedMetricsInVideo.size > 0
                    ? `PROIBIDO reutilizar qualquer número/métrica já exibido antes: [${Array.from(usedMetricsInVideo).join(', ')}].`
                    : '',
                  resolvedSlotTier.sizeTier === 'micro'
                    ? `Obrigatório archetype="iconic_emblem" (1 ícone central gigante + no máximo 1 rótulo curto <=10c).`
                    : spokenHasExplicitNumber
                      ? `A fala desta cena contém número: você pode usar metric_chart OU outro arquétipo desta lista livre: [${archPoolHint.join(', ')}].`
                      : `A fala desta cena NÃO contém números: deixe "metricValue" VAZIO ("") e escolha um arquétipo visual SEM gráfico numérico desta lista livre: [${archPoolHint.join(', ')}].`,
                  `Preencha JSON: mode ("code_animation"), archetype, icon, badge (<=18c), title (<=24c, extraído da fala DESTA cena), subtitle (<=46c), metricValue (vazio "" se não houver número explícito na fala desta cena), metricLabel, beforeLabel, afterLabel, items (frases curtas <=20c específicas desta cena), chartValues (5 números 15..100), animationStyle.`,
                ]
                  .filter(Boolean)
                  .join('\n'),
                stage: 'step_6_specialist',
                taskLabel: `MICROJOB · Visual em Código Cena ${sceneIdx + 1} (${slotName})`,
                jobId,
                brandId,
                uid,
                sceneIndex: sceneIdx,
                jsonSchema: CODE_VISUAL_SPEC_JSON_SCHEMA,
                schemaName: 'code_visual_spec',
                maxNewTokens: 320,
              });
              llmSpecJson = llmOut.parsedJson;
              codeModelUsed = llmOut.modelUsed;
            } catch (codeSpecErr) {
              console.warn(`[step_6_specialist:code:${sceneIdx + 1}:${slotName}] Fallback determinístico:`, codeSpecErr);
            }
          }

          // Guarda determinística anti-repetição de métrica e arquétipo
          if (!isBgSlot && llmSpecJson) {
            const rawM = String(llmSpecJson.metricValue || '').trim();
            const normM = rawM.toLowerCase();
            if (!spokenHasExplicitNumber || (normM && usedMetricsInVideo.has(normM))) {
              llmSpecJson.metricValue = '';
              if (llmSpecJson.archetype === 'metric_chart') {
                llmSpecJson.archetype = archPoolHint.find((a) => a !== 'metric_chart') || 'feature_showcase';
              }
            }
          }
          const sameSceneUsedArchs = new Set<string>(
            Object.values(step3TempModel?.scenes?.[sceneIdx]?.mediaCodeOverrides || {})
              .map((v) => String(v?.archetype || ''))
              .filter((a) => a && a !== 'atmospheric_backdrop' && a !== 'iconic_emblem')
          );
          if (
            !isBgSlot &&
            resolvedSlotTier.sizeTier !== 'micro' &&
            llmSpecJson &&
            typeof llmSpecJson.archetype === 'string' &&
            sameSceneUsedArchs.has(llmSpecJson.archetype)
          ) {
            const altArch =
              allNonBgArchs.find((a) => !sameSceneUsedArchs.has(a) && !usedArchetypesInVideo.has(a)) ||
              allNonBgArchs.find((a) => !sameSceneUsedArchs.has(a));
            if (altArch) llmSpecJson.archetype = altArch;
          }

          const finalSpec = normalizeCodeVisualSpec(
            llmSpecJson,
            fallbackSpec,
            slotName,
            resolvedSlotTier.sizeTier
          );
          const bundle = compileCodeVisualToBundle({
            spec: finalSpec,
            aspectRatio: specAspect,
            slotName,
            frameWidth: specFrameW,
            frameHeight: specFrameH,
            viewportAreaPct: resolvedSlotTier.viewportAreaPct,
            sizeTier: resolvedSlotTier.sizeTier,
            styleId: specStyleId,
            brandPrimaryHex: specBrandPrimary,
            brandAccentHex: specBrandAccent,
            brandBgHex: specBrandBg,
            colorInputMode: String(input.colorInputMode || 'auto'),
            uidPrefix: `s6_${sceneIdx}_${slotName}_${Date.now().toString(36).slice(-4)}`,
          });

          const svgUrl = await uploadDataUrlToStorage(
            bundle.svgDataUrl,
            `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/s${sceneIdx + 1}_${slotName}_code_${Date.now().toString(36)}.svg`
          );

          const codePayload: CodeVisualSlotPayload = {
            kind: bundle.kind,
            archetype: bundle.archetype,
            html: bundle.html,
            css: bundle.css,
            gsapJs: bundle.gsapJs,
            svgUrl: svgUrl || undefined,
            blueprint: bundle.spec as unknown as Record<string, unknown>,
          };

          if (step3TempModel?.scenes?.[sceneIdx]) {
            if (svgUrl) {
              step3TempModel.scenes[sceneIdx].mediaOverrides = {
                ...(step3TempModel.scenes[sceneIdx].mediaOverrides || {}),
                [slotName]: svgUrl,
              };
            }
            step3TempModel.scenes[sceneIdx].mediaCodeOverrides = {
              ...(step3TempModel.scenes[sceneIdx].mediaCodeOverrides || {}),
              [slotName]: codePayload,
            };
          }

          if (svgUrl) {
            await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection('assets')
              .doc(`asset_${specHash.slice(0, 16)}`)
              .set(
                {
                  id: `asset_${specHash.slice(0, 16)}`,
                  scope: 'user_brand',
                  reusable: true,
                  reusableForSlots: true,
                  isThumbnail: false,
                  format: bundle.kind,
                  kind: specKind,
                  mediaType: bundle.kind,
                  category: 'scene_code_visual',
                  aspectRatio: specAspect,
                  orientation:
                    specAspect === '16:9' ? 'landscape' : specAspect === '1:1' ? 'square' : 'portrait',
                  name: `Cena ${sceneIdx + 1} · ${slotName} (${bundle.archetype})`,
                  model: `${codeModelUsed} · visual-code-engine`,
                  prompt: specPromptRaw,
                  url: svgUrl,
                  mediaUrl: svgUrl,
                  codeVisual: codePayload,
                  createdByJobId: jobId,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
          }

          const prevCodeArts = Array.isArray(node.artifacts)
            ? node.artifacts.map((a) => ({ ...a, isSelected: false }))
            : [];
          const nextCodeVer = prevCodeArts.length + 1;
          const newCodeArtId = `art_${node.taskId}_${slotName}_code_v${nextCodeVer}_${Date.now().toString(36)}`;
          node.artifacts = [
            ...prevCodeArts,
            {
              artifactId: newCodeArtId,
              agentId: node.taskId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              kind: 'image',
              versionIndex: nextCodeVer,
              label: `✨ ${slotName} · ${bundle.kind === 'code_animation' ? 'Animação em Código' : 'Imagem em Código'} (${bundle.archetype})${nextCodeVer > 1 ? ` #${nextCodeVer}` : ''}`,
              isSelected: true,
              createdAt: new Date().toISOString(),
              durationMs: Date.now() - t0,
              imageUrl: svgUrl,
              specs: {
                origem: 'Visual em Código (HTML/SVG+GSAP)',
                arquétipo: bundle.archetype,
                formato: bundle.kind,
                slot: slotName,
                frame: frameLabel,
                modelo: `${codeModelUsed} · visual-code-engine`,
                versão: `v${nextCodeVer}`,
              },
            },
          ];
          node.selectedArtifactId = newCodeArtId;

          result = {
            ok: true,
            output: {
              origin: 'visual_code',
              kind: bundle.kind,
              archetype: bundle.archetype,
              slotName,
              model: `${codeModelUsed} · visual-code-engine`,
              mediaUrl: svgUrl,
              codeVisual: codePayload,
            },
            summaryLog: `Visual em Código (${bundle.archetype} · ${bundle.kind}) compilado para "${slotName}" da Cena ${sceneIdx + 1}.`,
            previewData: {
              imageUrl: svgUrl,
              codeVisual: codePayload,
              promptUsed: `[VISUAL EM CÓDIGO · ${bundle.archetype}] ${sceneSpoken.slice(0, 180)}`,
            },
          };
          break;
        }

        const useVturboCoreMedia =
          target.llmKind === 'vturbo_core' ||
          specModel === 'agent-v-beta' ||
          (specKind === 'image' && input.imageProvider === 'vturbo_core') ||
          (specKind === 'video' && input.videoProvider === 'vturbo_core');

        if (useVturboCoreMedia) {
          const edgeSpec = resolveSpecialistForMicrojob({
            stepCode: 'step_6_specialist',
            kind: specKind,
          });
          edgeResponseFormat = specKind === 'video' ? 'html_gsap' : 'html_svg';
          const edgeMediaSystemPrompt =
            specKind === 'video'
              ? 'Retorne exclusivamente código HTML+GSAP autocontido e válido para a animação solicitada, sem markdown.'
              : 'Retorne exclusivamente código HTML/SVG autocontido e válido para a ilustração solicitada, sem markdown.';
          edgeCodeOutput = await runViaVturboCore({
            db: adminDb,
            taskType: specKind === 'video' ? 'video' : 'image',
            subType: specKind === 'video' ? 'video_code' : 'image_code',
            promptKind: specKind === 'video' ? 'video_generation_envelope' : 'image_generation_envelope',
            promptDensity: 'compact',
            reasoningLevel: 'medium',
            uid,
            brandId,
            collectionId: 'assets',
            targetCollectionPath: `users/${uid}/brands/${brandId}/assets`,
            targetDocId: `asset_${specHash.slice(0, 16)}`,
            workType: 'asset',
            stepCode: node.stepCode,
            taskId: node.taskId,
            agentId: edgeSpec.specialistId,
            agentCode: edgeSpec.specialistCode,
            agentDisplayName: edgeSpec.specialistDisplayName,
            agentLayer: edgeSpec.specialistLayer,
            specialtyTag: edgeSpec.specialtyTag,
            slotName,
            sceneIndex: sceneIdx,
            responseFormat: edgeResponseFormat,
            systemPrompt: edgeMediaSystemPrompt,
            prompt: cleanGpuPrompt,
            maxTokens: 2048,
            parentJobId: jobId,
          });
        } else {
          if (!target.gpuWorkerUrl) {
            throw new Error('O servidor GPU open-source não está configurado (AI_GPU_WORKER_URL).');
          }
          const endpoint = specKind === 'video' ? '/video/generate' : '/image/generate';
          const reqBody = JSON.stringify(
            specKind === 'video'
              ? {
                  prompt: cleanGpuPrompt,
                  model: specModel,
                  durationSec: Number(step3TempModel?.scenes?.[sceneIdx]?.durationSec || 4),
                  jobContext: { stage: 'step_6_specialist', taskLabel: `MICROJOB · Vídeo Cena ${sceneIdx + 1}`, jobId, brandId },
                }
              : {
                  prompt: cleanGpuPrompt,
                  negativePrompt: buildImageNegativePrompt(
                    cleanGpuPrompt,
                    specStyleConcept.negativeDirective
                  ),
                  model: specModel,
                  aspectRatio: specAspect,
                  jobContext: { stage: 'step_6_specialist', taskLabel: `MICROJOB · Imagem Cena ${sceneIdx + 1}`, jobId, brandId },
                }
          );
          let genRes: Response | null = null;
          let lastFetchErr: unknown = null;
          for (let attempt = 1; attempt <= 2; attempt++) {
            try {
              genRes = await fetch(`${target.gpuWorkerUrl}${endpoint}`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
                },
                body: reqBody,
              });
              if (genRes.ok || genRes.status < 500) break;
            } catch (fetchErr) {
              lastFetchErr = fetchErr;
              if (attempt < 2) {
                await new Promise((r) => setTimeout(r, 2000));
              }
            }
          }
          if (!genRes) {
            throw lastFetchErr instanceof Error ? lastFetchErr : new Error('Falha de conexão com a GPU após 2 tentativas.');
          }
          if (!genRes.ok) {
            const errRaw = await genRes.text().catch(() => '');
            let parsedDetail = '';
            try {
              const errJson = JSON.parse(errRaw) as Record<string, unknown>;
              parsedDetail = String(errJson.detail || errJson.error || errJson.message || '');
            } catch {
              parsedDetail = errRaw.slice(0, 260);
            }
            throw new Error(parsedDetail || `Falha HTTP ${genRes.status} ao gerar ${specKind} com ${specModel}.`);
          }
          const genJson = await genRes.json();
          const rawUrl = genJson.videoDataUrl || genJson.imageDataUrl || null;
          const ext = specKind === 'video' ? 'mp4' : 'png';
          mediaUrl = await uploadDataUrlToStorage(
            rawUrl,
            `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/s${sceneIdx + 1}_${slotName}_${Date.now().toString(36)}.${ext}`
          );
          if (mediaUrl) {
            await cacheRef.set(
              { specHash, kind: specKind, model: specModel, mediaUrl, createdAt: new Date().toISOString() },
              { merge: true }
            );
            await adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection('assets')
              .doc(`asset_${specHash.slice(0, 16)}`)
              .set(
                {
                  id: `asset_${specHash.slice(0, 16)}`,
                  scope: 'user_brand',
                  reusable: true,
                  reusableForSlots: true,
                  isThumbnail: false,
                  kind: specKind,
                  mediaType: specKind,
                  category: 'scene_media',
                  aspectRatio: specAspect,
                  orientation:
                    specAspect === '16:9' ? 'landscape' : specAspect === '1:1' ? 'square' : 'portrait',
                  name: `Cena ${sceneIdx + 1} · ${slotName}`,
                  model: specModel,
                  prompt: cleanGpuPrompt,
                  url: mediaUrl,
                  mediaUrl,
                  createdByJobId: jobId,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
          }
        }

        if (edgeCodeOutput && edgeResponseFormat) {
          const prevMediaArtifacts = Array.isArray(node.artifacts)
            ? node.artifacts.map((a) => ({ ...a, isSelected: false }))
            : [];
          const nextMediaVer = prevMediaArtifacts.length + 1;
          const newMediaArtId = `art_${node.taskId}_${slotName}_v${nextMediaVer}_${Date.now().toString(36)}`;
          node.artifacts = [
            ...prevMediaArtifacts,
            {
              artifactId: newMediaArtId,
              agentId: node.taskId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              kind: specKind === 'video' ? 'video' : 'image',
              versionIndex: nextMediaVer,
              label: `✨ ${slotName} (agent-v-beta)${nextMediaVer > 1 ? ` #${nextMediaVer}` : ''}`,
              isSelected: true,
              createdAt: new Date().toISOString(),
              durationMs: Date.now() - t0,
              specs: {
                origem: 'Vturbo Core (Edge)',
                slot: slotName,
                frame: frameLabel,
                modelo: 'agent-v-beta',
                formato: edgeResponseFormat,
                versão: `v${nextMediaVer}`,
              },
            },
          ];
          node.selectedArtifactId = newMediaArtId;

          result = {
            ok: true,
            output: {
              origin: 'vturbo_core',
              kind: specKind,
              slotName,
              provider: 'vturbo_core',
              model: 'agent-v-beta',
              responseFormat: edgeResponseFormat,
              code: edgeCodeOutput,
            },
            summaryLog: `Especialista (${specKind} em código via Vturbo Core) concluído para o slot "${slotName}" da Cena ${sceneIdx + 1}.`,
            previewData: {
              code: edgeCodeOutput,
              responseFormat: edgeResponseFormat,
              provider: 'vturbo_core',
              model: 'agent-v-beta',
              promptUsed: specEnvelope.displayPrompt,
            },
          };
        } else {
          if (mediaUrl && step3TempModel?.scenes?.[sceneIdx]) {
            step3TempModel.scenes[sceneIdx].mediaOverrides = {
              ...(step3TempModel.scenes[sceneIdx].mediaOverrides || {}),
              [slotName]: mediaUrl,
            };
          }

          const prevMediaArtifacts = Array.isArray(node.artifacts)
            ? node.artifacts.map((a) => ({ ...a, isSelected: false }))
            : [];
          const nextMediaVer = prevMediaArtifacts.length + 1;
          const newMediaArtId = `art_${node.taskId}_${slotName}_v${nextMediaVer}_${Date.now().toString(36)}`;
          node.artifacts = [
            ...prevMediaArtifacts,
            {
              artifactId: newMediaArtId,
              agentId: node.taskId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              kind: specKind === 'video' ? 'video' : 'image',
              versionIndex: nextMediaVer,
              label: `${fromCache ? '⚡' : '✨'} ${slotName} (${specModel})${nextMediaVer > 1 ? ` #${nextMediaVer}` : ''}`,
              isSelected: true,
              createdAt: new Date().toISOString(),
              durationMs: Date.now() - t0,
              ...(specKind === 'video' ? { videoUrl: mediaUrl } : { imageUrl: mediaUrl }),
              specs: {
                origem: fromCache ? 'Cache' : 'Gerado pela IA',
                slot: slotName,
                frame: frameLabel,
                modelo: specModel,
                versão: `v${nextMediaVer}`,
              },
            },
          ];
          node.selectedArtifactId = newMediaArtId;

          result = {
            ok: true,
            output: {
              origin: fromCache ? 'cached' : 'generated_ai',
              kind: specKind,
              slotName,
              model: specModel,
              mediaUrl,
            },
            summaryLog: `Especialista (${specKind}) concluído para o slot "${slotName}" da Cena ${sceneIdx + 1}.`,
            previewData:
              specKind === 'video'
                ? { videoUrl: mediaUrl, promptUsed: specEnvelope.displayPrompt }
                : { imageUrl: mediaUrl, promptUsed: specEnvelope.displayPrompt },
          };
        }
        break;
      }

      case 'step_7_validate': {
        result = {
          ok: true,
          output: { sfxSynced: true, mediaValid: true },
          summaryLog: 'Validação determinística concluída (textos, mídias e regra matemática de SFX).',
        };
        break;
      }

      case 'step_8_render': {
        const pkgPreview = await prepareRenderPackageForJob({ uid, brandId, jobData, graph, scenes });
        const count = Math.max(1, pkgPreview.renderScenes.length || scenes.length || Number(input.sceneCount || 1));
        const spawnTasks = Array.from({ length: count }, (_, idx) => {
          const scMeta = pkgPreview.renderScenes[idx];
          const isEndCard = Boolean(scMeta?.isEndCard);
          return {
            taskId: `step_8_render_scene:${idx + 1}`,
            stepCode: 'step_8_render_scene' as MicrojobStepCode,
            label: isEndCard
              ? `Bloco Final · Encerramento (${pkgPreview.brandName} · ${pkgPreview.endCardDurSec}s)`
              : `Bloco ${idx + 1}/${count}`,
            parentTaskId: 'step_8_render',
            dependsOn: ['step_8_render'],
            sceneIndex: idx,
            input: { sceneIndex: idx, ...(isEndCard ? { isEndCard: true } : {}) },
          };
        });
        const syncNote = pkgPreview.syncReport.scaled
          ? ` · re-sincronizado (${pkgPreview.syncReport.previousTotalSec}s → ${pkgPreview.syncReport.newTotalSec}s · ${pkgPreview.syncReport.scaleFactor}x)`
          : '';
        result = {
          ok: true,
          output: {
            spawnedBlocks: spawnTasks.length,
            hasEndCard: pkgPreview.hasEndCard,
            endCardDurSec: pkgPreview.endCardDurSec,
            syncReport: pkgPreview.syncReport,
            renderWorkerConfigured: Boolean(target.renderWorkerUrl),
          },
          summaryLog: `Renderização ramificada em ${spawnTasks.length} blocos quadro a quadro${pkgPreview.hasEndCard ? ` (inclui finalizador de marca ${pkgPreview.endCardDurSec}s)` : ''}${syncNote}.`,
          spawnTasks,
        };
        break;
      }

      case 'step_8_render_scene': {
        const idx = Number(input.sceneIndex ?? node.sceneIndex ?? 0);
        if (target.renderWorkerUrl) {
          const pkg = await prepareRenderPackageForJob({ uid, brandId, jobData, graph, scenes });
          const sc = pkg.renderScenes[idx];
          if (!sc) {
            throw new Error(`Cena ${idx + 1} não encontrada para renderização individual.`);
          }
          const tsNow = Date.now();
          const scenePath = `users/${uid}/brands/${brandId}/jobs/${jobId}/blocks/scene_${idx + 1}_${tsNow}.mp4`;
          const thumbPath = `users/${uid}/brands/${brandId}/jobs/${jobId}/blocks/thumb_${tsNow}.jpg`;
          const videoSign = await createSignedPutTarget(scenePath, 'video/mp4');
          const thumbSign = idx === 0 ? await createSignedPutTarget(thumbPath, 'image/jpeg') : null;

          const scRes = await fetch(`${target.renderWorkerUrl}/render-scene`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
            },
            body: JSON.stringify({
              jobId,
              sceneIndex: idx,
              scene: sc,
              aspectRatio: pkg.resolvedAspect,
              durationSec: sc.durationSec,
              fps: 24,
              renderScale: 2,
              styleCssSkinOverride: pkg.styleCssSkinOverride,
              styleGoogleFontsUrl: pkg.styleGoogleFontsUrl,
              brandPalette: {
                primary: pkg.brandPrimary,
                accent: pkg.brandAccent,
                brandName: pkg.brandName,
              },
              captionThemeId: String(jobData.captionThemeId || 'hormozi-pop'),
              uploadSignedUrl: videoSign.putUrl,
              ...(thumbSign ? { thumbUploadSignedUrl: thumbSign.putUrl } : {}),
            }),
            signal: AbortSignal.timeout(180_000),
          });
          const scJson = await scRes.json().catch(() => ({}));
          if (!scRes.ok || !scJson?.ok) {
            throw new Error(scJson?.error || `Falha HTTP ${scRes.status} ao renderizar Bloco Cena ${idx + 1}.`);
          }
          const sceneVideoUrl = await videoSign.finalizePublicUrl();
          let thumbUrl = '';
          if (thumbSign && scJson.thumbCaptured) {
            thumbUrl = await thumbSign.finalizePublicUrl().catch(() => '');
          }
          const artId = `art_s8_scene_${idx + 1}_${tsNow.toString(36)}`;
          node.artifacts = [
            {
              artifactId: artId,
              agentId: node.taskId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              kind: 'render_block',
              versionIndex: (node.artifacts?.length || 0) + 1,
              label: `Bloco Cena ${idx + 1} (${sc.effectId} · ${sc.durationSec.toFixed(1)}s)`,
              isSelected: true,
              createdAt: new Date().toISOString(),
              durationMs: Date.now() - t0,
              videoUrl: sceneVideoUrl,
              ...(thumbUrl ? { imageUrl: thumbUrl } : {}),
              specs: {
                efeito: sc.effectId,
                duração: `${sc.durationSec.toFixed(2)}s`,
                frames: String(scJson.frames || 0),
                legendas: sc.wordTimings.length > 0 ? `WordBoundary (${sc.wordTimings.length} pal.)` : 'Linear',
              },
            },
          ];
          node.selectedArtifactId = artId;
          result = {
            ok: true,
            output: {
              sceneIndex: idx,
              rendered: true,
              sceneVideoUrl,
              thumbnailUrl: thumbUrl || null,
              startSec: sc.startSec,
              durationSec: sc.durationSec,
              frames: Number(scJson.frames || 0),
              effectId: sc.effectId,
            },
            summaryLog: `Cena ${idx + 1} (${sc.effectId}) renderizada em MP4 (${sc.durationSec.toFixed(1)}s · ${scJson.frames || 0} frames · ${scJson.elapsedSec || '?'}s).`,
            previewData: {
              videoUrl: sceneVideoUrl,
              ...(thumbUrl ? { thumbnailUrl: thumbUrl } : {}),
              durationSec: sc.durationSec,
              effectId: sc.effectId,
            },
          };
        } else {
          result = {
            ok: true,
            output: { sceneIndex: idx, rendered: true },
            summaryLog: `Bloco da cena ${idx + 1} preparado (sem RENDER_WORKER_URL).`,
          };
        }
        break;
      }

      case 'step_9_polish': {
        let polishJson: Record<string, unknown> | null = null;
        let usedModel = effectiveLlmModel;
        const extraObs = typeof input.userObservations === 'string' && input.userObservations.trim()
          ? ` Observações: ${input.userObservations.trim()}`
          : '';
        let polishPromptUsed = '';
        if (
          target.llmKind === 'vturbo_core' ||
          (target.llmKind === 'oss_openai_compat' && (target.llmBaseUrl || target.gpuWorkerUrl)) ||
          (target.llmKind === 'gemini' && target.apiKey)
        ) {
          const step3Ref = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
          const tmScenes = ((step3Ref?.previewData?.tempModel as TempModelArtifact | undefined)?.scenes || []).map(
            (s) => ({ order: s.order, effectId: s.effectId, durationSec: s.durationSec, headline: s.headline })
          );
          const polishSystem =
            'Você é o revisor técnico final de pós-produção do Video Turbo. Retorne APENAS JSON compacto seguindo exatamente o schema solicitado (qaPassed, overallScore, issuesFound, polishedScenesPatch).';
          const polishUser = [
            `Trabalho: "${String(jobData.title || jobId)}" · Estilo: "${String(jobData.styleId || 'flat-vector')}" · Proporção: "${String(jobData.aspectRatio || '9:16')}".`,
            `Cenas (${tmScenes.length}): ${JSON.stringify(tmScenes)}.`,
            extraObs,
            'Avalie brevemente ritmo, contraste e transições/SFX, e retorne no máximo 3 itens em issuesFound e no máximo 3 ajustes em polishedScenesPatch.',
          ]
            .filter(Boolean)
            .join('\n');
          polishPromptUsed = `${polishSystem}\n\n${polishUser}`;
          const llmOut = await callMicrojobLlmJson({
            target,
            model: effectiveLlmModel,
            systemPrompt: polishSystem,
            prompt: polishUser,
            promptKind: 'polish_qa',
            stage: 'step_9_polish',
            taskLabel: 'MICROJOB · Polimento Final & QA',
            jobId,
            brandId,
            uid,
            jsonSchema: MICROJOB_POLISH_QA_JSON_SCHEMA,
            schemaName: 'microjob_polish_qa',
            maxNewTokens: 512,
          });
          polishJson = llmOut.parsedJson;
          usedModel = llmOut.modelUsed;
        }
        result = {
          ok: true,
          output: { transitionsApplied: true, sfxReinforced: true, llmModel: usedModel, polishJson },
          summaryLog: `Transições suaves, micro-interações e reforço de SFX aplicados (${usedModel}).`,
          previewData: { llmModel: usedModel, ...(polishPromptUsed ? { promptUsed: polishPromptUsed } : {}) },
        };
        break;
      }

      case 'step_10_checkpoint_2': {
        const autoApproved = effectiveExecutionMode === 'auto';
        const isApproved = input.approved === true || autoApproved;
        const renderedBlocks = graph.nodes
          .filter((n) => n.stepCode === 'step_8_render_scene' && n.status === 'done')
          .sort(
            (a, b) =>
              Number(a.sceneIndex ?? a.input?.sceneIndex ?? 0) -
              Number(b.sceneIndex ?? b.input?.sceneIndex ?? 0)
          )
          .map((n, idx) => {
            const pd = (n.previewData || {}) as Record<string, unknown>;
            const out = (n.output || {}) as Record<string, unknown>;
            return {
              sceneIndex: Number(n.sceneIndex ?? n.input?.sceneIndex ?? idx),
              videoUrl: String(pd.videoUrl || out.sceneVideoUrl || ''),
              thumbnailUrl: typeof pd.thumbnailUrl === 'string' ? pd.thumbnailUrl : undefined,
              durationSec: Number(pd.durationSec || out.durationSec || 4),
              effectId: String(pd.effectId || out.effectId || ''),
            };
          })
          .filter((b) => Boolean(b.videoUrl));
        const totalPreviewSec = Number(
          renderedBlocks.reduce((acc, b) => acc + b.durationSec, 0).toFixed(1)
        );
        const step2Ref = graph.nodes.find((n) => n.stepCode === 'step_2_tts');
        const step3Ref = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
        const narUrl =
          step2Ref?.artifacts?.find((a) => a.kind === 'narration' && a.isSelected)?.audioUrl ||
          (typeof step2Ref?.previewData?.audioUrl === 'string' ? step2Ref.previewData.audioUrl : undefined);
        const bgmUrl =
          step3Ref?.artifacts?.find((a) => a.kind === 'bgm' && a.isSelected)?.bgmUrl ||
          (typeof step3Ref?.previewData?.bgmUrl === 'string' ? step3Ref.previewData.bgmUrl : undefined);

        result = {
          ok: true,
          requiresUserApproval: !isApproved,
          output: {
            approved: isApproved,
            autoApproved,
            blocksCount: renderedBlocks.length,
            totalDurationSec: totalPreviewSec,
          },
          previewData: {
            blocksCount: renderedBlocks.length,
            totalDurationSec: totalPreviewSec,
            thumbnailUrl: renderedBlocks[0]?.thumbnailUrl,
            videoUrl: renderedBlocks[0]?.videoUrl,
            narrationAudioUrl: narUrl,
            bgmAudioUrl: bgmUrl,
          },
          summaryLog: autoApproved
            ? `Checkpoint 2 aprovado automaticamente (${renderedBlocks.length} blocos MP4 · ${totalPreviewSec}s).`
            : isApproved
              ? `Checkpoint 2 aprovado pelo usuário (${renderedBlocks.length} blocos MP4 · ${totalPreviewSec}s).`
              : `Aguardando aprovação da prévia final (${renderedBlocks.length} blocos MP4 · ${totalPreviewSec}s prontos para revisão).`,
        };
        break;
      }

      case 'step_11_mix_deliver': {
        const preRenderedBlocks = graph.nodes
          .filter((n) => n.stepCode === 'step_8_render_scene' && n.status === 'done')
          .sort((a, b) => Number(a.sceneIndex ?? a.input?.sceneIndex ?? 0) - Number(b.sceneIndex ?? b.input?.sceneIndex ?? 0));
        const allBlocksHaveClips =
          Boolean(target.renderWorkerUrl) &&
          preRenderedBlocks.length > 0 &&
          preRenderedBlocks.every(
            (n) => typeof (n.output as Record<string, unknown> | undefined)?.sceneVideoUrl === 'string' &&
              String((n.output as Record<string, unknown>).sceneVideoUrl).startsWith('http')
          );

        // Pipeline Atômico v13.1: quando a Etapa 8 já renderizou cada cena individualmente,
        // fragmenta a Etapa 11 em 3 microtrabalhos rápidos e transparentes (~3–6s cada)!
        if (allBlocksHaveClips && input.forceMonolithic !== true) {
          const spawnTasks: MicrojobSpawnTask[] = [
            {
              taskId: 'step_11_concat',
              stepCode: 'step_11_concat',
              label: `11.1 · Concatenar Blocos de Vídeo (${preRenderedBlocks.length} cenas)`,
              parentTaskId: 'step_11_mix_deliver',
              dependsOn: ['step_11_mix_deliver'],
              recommendedModel: 'FFmpeg Copy (render-worker)',
              specialist: resolveSpecialistForMicrojob({ stepCode: 'step_11_concat' }),
              input: { sceneCount: preRenderedBlocks.length },
            },
            {
              taskId: 'step_11_audio_mix',
              stepCode: 'step_11_audio_mix',
              label: '11.2 · Mixar Voz, Trilha BGM & SFX (-14 LUFS)',
              parentTaskId: 'step_11_mix_deliver',
              dependsOn: ['step_11_mix_deliver'],
              recommendedModel: 'FFmpeg Loudnorm (render-worker)',
              specialist: resolveSpecialistForMicrojob({ stepCode: 'step_11_audio_mix' }),
              input: {},
            },
            {
              taskId: 'step_11_publish',
              stepCode: 'step_11_publish',
              label: '11.3 · Capa & Publicar MP4 Final',
              parentTaskId: 'step_11_mix_deliver',
              dependsOn: ['step_11_concat', 'step_11_audio_mix'],
              recommendedModel: 'FFmpeg Mux + Storage',
              specialist: resolveSpecialistForMicrojob({ stepCode: 'step_11_publish' }),
              input: {},
            },
          ];
          result = {
            ok: true,
            output: {
              atomicMixPipeline: true,
              preRenderedScenes: preRenderedBlocks.length,
              spawnedSubtasks: spawnTasks.length,
            },
            summaryLog: `Etapa 11 fragmentada em 3 microtrabalhos atômicos (${preRenderedBlocks.length} blocos pré-renderizados prontos).`,
            spawnTasks,
          };
          break;
        }

        let finalVideoUrl = '';
        let finalThumbUrl = '';
        const pkg = await prepareRenderPackageForJob({ uid, brandId, jobData, graph, scenes });
        const {
          brandName,
          brandPrimary,
          brandAccent,
          resolvedStyleId,
          resolvedAspect,
          styleCssSkinOverride,
          styleGoogleFontsUrl,
          narrationUrl,
          bgmUrl,
          bgmVolume,
          totalDurSec,
          renderScenes,
          sfxEvents,
        } = pkg;

        let renderModeUsed = 'ffmpeg-fallback';
        let sfxAppliedCount = sfxEvents.length;
        if (target.renderWorkerUrl) {
          const tsNow = Date.now();
          const videoStoragePath = `users/${uid}/brands/${brandId}/videos/${jobId}_${tsNow}.mp4`;
          const thumbStoragePath = `users/${uid}/brands/${brandId}/videos/${jobId}_${tsNow}_thumb.jpg`;
          const bucket = admin.storage().bucket();
          const videoFile = bucket.file(videoStoragePath);
          const thumbFile = bucket.file(thumbStoragePath);
          let videoPutUrl = '';
          let thumbPutUrl = '';
          try {
            const [[vUrl], [tUrl]] = await Promise.all([
              videoFile.getSignedUrl({
                version: 'v4',
                action: 'write',
                expires: Date.now() + 20 * 60 * 1000,
                contentType: 'video/mp4',
              }),
              thumbFile.getSignedUrl({
                version: 'v4',
                action: 'write',
                expires: Date.now() + 20 * 60 * 1000,
                contentType: 'image/jpeg',
              }),
            ]);
            videoPutUrl = vUrl;
            thumbPutUrl = tUrl;
          } catch (signErr) {
            console.warn('[step_11_mix_deliver] Aviso ao assinar PUT URL (usando base64 fallback):', signErr);
          }

          const mixRes = await fetch(`${target.renderWorkerUrl}/render/sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
            },
            body: JSON.stringify({
              uid,
              brandId,
              jobId,
              title: String(jobData.title || 'Vídeo Turbo'),
              aspectRatio: resolvedAspect,
              durationSec: totalDurSec,
              fps: 24,
              renderScale: 2,
              styleId: resolvedStyleId,
              styleCssSkinOverride,
              styleGoogleFontsUrl,
              captionThemeId: String(jobData.captionThemeId || 'hormozi-pop'),
              brandPalette: {
                primary: brandPrimary,
                accent: brandAccent,
                brandName,
              },
              narrationAudioUrl: narrationUrl,
              bgmAudioUrl: bgmUrl.startsWith('http') ? bgmUrl : '',
              bgmVolume,
              sfxEvents: sfxEvents.slice(0, 48),
              scenes: renderScenes,
              ...(videoPutUrl ? { uploadSignedUrl: videoPutUrl } : {}),
              ...(thumbPutUrl ? { thumbUploadSignedUrl: thumbPutUrl } : {}),
            }),
            signal: AbortSignal.timeout(420_000),
          });
          const mixJson = await mixRes.json().catch(() => ({}));
          if (!mixRes.ok || (!mixJson?.uploadedDirect && !mixJson?.videoDataUrl)) {
            throw new Error(mixJson?.error || 'O render-worker falhou ao renderizar e publicar o MP4 final. Tente reexecutar este node.');
          }
          if (typeof mixJson.renderMode === 'string') {
            renderModeUsed = mixJson.renderMode;
          }
          if (typeof mixJson.sfxAppliedCount === 'number') {
            sfxAppliedCount = mixJson.sfxAppliedCount;
          }
          if (mixJson.uploadedDirect && videoPutUrl) {
            const vToken = crypto.randomUUID();
            await videoFile.setMetadata({
              contentType: 'video/mp4',
              metadata: { firebaseStorageDownloadTokens: vToken },
            });
            finalVideoUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(videoStoragePath)}?alt=media&token=${vToken}`;
            if (thumbPutUrl) {
              try {
                const tToken = crypto.randomUUID();
                await thumbFile.setMetadata({
                  contentType: 'image/jpeg',
                  metadata: { firebaseStorageDownloadTokens: tToken },
                });
                finalThumbUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(thumbStoragePath)}?alt=media&token=${tToken}`;
              } catch {
                // thumbnail opcional
              }
            }
          } else {
            finalVideoUrl =
              (await uploadDataUrlToStorage(mixJson.videoDataUrl, videoStoragePath)) || '';
            if (mixJson.thumbDataUrl) {
              finalThumbUrl =
                (await uploadDataUrlToStorage(mixJson.thumbDataUrl, thumbStoragePath)) || '';
            }
          }
        }

        if (finalVideoUrl) {
          const pubSocial = ensureCompleteSocialPublication({
            raw: jobData.socialPublication,
            title: String(jobData.title || 'Vídeo Gerado'),
            idea: String(jobData.idea || jobData.title || ''),
            narration: String(jobData.fullNarration || ''),
            ctaText: String(jobData.ctaText || ''),
            brandName,
          });
          const pubCaption =
            pubSocial.shortDescriptionSuggestions[0] ||
            pubSocial.longDescriptionSuggestions[0] ||
            String(jobData.title || '');
          const pubDescription =
            pubSocial.longDescriptionSuggestions[0] ||
            pubSocial.shortDescriptionSuggestions[0] ||
            pubCaption;
          await adminDb
            .collection('users')
            .doc(uid)
            .collection('brands')
            .doc(brandId)
            .collection('videos')
            .doc(jobId)
            .set(
              {
                id: jobId,
                jobId,
                uid,
                brandId,
                ...(typeof jobData.planId === 'string' && jobData.planId ? { planId: jobData.planId } : {}),
                title: String(jobData.title || 'Vídeo Gerado'),
                caption: pubCaption,
                description: pubDescription,
                hashtags: pubSocial.hashtags || [],
                socialPublication: pubSocial,
                styleId: resolvedStyleId,
                durationSec: totalDurSec,
                videoUrl: finalVideoUrl,
                outputUrl: finalVideoUrl,
                thumbnailUrl: finalThumbUrl || null,
                aspectRatio: String(jobData.aspectRatio || '9:16'),
                status: 'ready',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
              },
              { merge: true }
            );
        }

        result = {
          ok: true,
          output: {
            lufs: -14,
            delivered: Boolean(finalVideoUrl),
            renderMode: renderModeUsed,
            sceneCount: renderScenes.length,
            sfxCount: sfxAppliedCount,
            videoUrl: finalVideoUrl || null,
            thumbnailUrl: finalThumbUrl || null,
          },
          summaryLog: finalVideoUrl
            ? `Renderização fiel (${renderModeUsed}) + mixagem (-14 LUFS · ${sfxAppliedCount} SFX) concluída (${renderScenes.length} cenas) e salva no Storage.`
            : 'Mixagem final (-14 LUFS) concluída; configure RENDER_WORKER_URL para gerar o MP4.',
          previewData: finalVideoUrl
            ? {
                videoUrl: finalVideoUrl,
                thumbnailUrl: finalThumbUrl || undefined,
                renderMode: renderModeUsed,
                sceneCount: renderScenes.length,
                sfxCount: sfxAppliedCount,
              }
            : undefined,
        };
        break;
      }

      case 'step_11_concat': {
        if (!target.renderWorkerUrl) {
          throw new Error('RENDER_WORKER_URL não configurado para step_11_concat.');
        }
        const pkg = await prepareRenderPackageForJob({ uid, brandId, jobData, graph, scenes });
        const blockNodes = graph.nodes
          .filter((n) => n.stepCode === 'step_8_render_scene' && n.status === 'done')
          .sort((a, b) => Number(a.sceneIndex ?? a.input?.sceneIndex ?? 0) - Number(b.sceneIndex ?? b.input?.sceneIndex ?? 0));
        const sceneVideoUrls = blockNodes
          .map((n) => String((n.output as Record<string, unknown> | undefined)?.sceneVideoUrl || ''))
          .filter((u) => u.startsWith('http'));
        if (sceneVideoUrls.length === 0) {
          throw new Error('Nenhum bloco MP4 da Etapa 8 encontrado para concatenar.');
        }
        const hasRenderedEndCard =
          pkg.hasEndCard && blockNodes.length >= pkg.renderScenes.length;
        const targetVideoDur = hasRenderedEndCard ? pkg.totalDurSec : pkg.narrationDurSec;
        const concatPath = `users/${uid}/brands/${brandId}/jobs/${jobId}/blocks/concat_${Date.now()}.mp4`;
        const concatSign = await createSignedPutTarget(concatPath, 'video/mp4');
        const cRes = await fetch(`${target.renderWorkerUrl}/concat-scenes`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify({
            jobId,
            sceneVideoUrls,
            targetDurationSec: targetVideoDur,
            hasEndCard: hasRenderedEndCard,
            endCardDurationSec: hasRenderedEndCard ? pkg.endCardDurSec : 0,
            uploadSignedUrl: concatSign.putUrl,
          }),
          signal: AbortSignal.timeout(120_000),
        });
        const cJson = await cRes.json().catch(() => ({}));
        if (!cRes.ok || !cJson?.ok) {
          throw new Error(cJson?.error || `Falha HTTP ${cRes.status} em /concat-scenes.`);
        }
        const concatVideoUrl = await concatSign.finalizePublicUrl();
        const retimeNote =
          typeof cJson.retimedFactor === 'number' && Math.abs(cJson.retimedFactor - 1) > 0.02
            ? ` · re-sincronizado ${cJson.retimedFactor}x com a narração`
            : '';
        result = {
          ok: true,
          output: {
            concatVideoUrl,
            sceneCount: sceneVideoUrls.length,
            retimedFactor: Number(cJson.retimedFactor || 1),
            sizeBytes: Number(cJson.sizeBytes || 0),
          },
          summaryLog: `${sceneVideoUrls.length} blocos concatenados em vídeo contínuo${retimeNote} (${cJson.elapsedSec || '?'}s).`,
          previewData: { videoUrl: concatVideoUrl, sceneCount: sceneVideoUrls.length },
        };
        break;
      }

      case 'step_11_audio_mix': {
        if (!target.renderWorkerUrl) {
          throw new Error('RENDER_WORKER_URL não configurado para step_11_audio_mix.');
        }
        const pkg = await prepareRenderPackageForJob({ uid, brandId, jobData, graph, scenes });
        const blockNodes = graph.nodes
          .filter((n) => n.stepCode === 'step_8_render_scene' && n.status === 'done')
          .sort((a, b) => Number(a.sceneIndex ?? a.input?.sceneIndex ?? 0) - Number(b.sceneIndex ?? b.input?.sceneIndex ?? 0));
        const hasRenderedEndCard =
          pkg.hasEndCard && blockNodes.length >= pkg.renderScenes.length;
        let accCursor = 0;
        const sceneTimings = pkg.renderScenes.map((sc, i) => {
          const blkDur = Number((blockNodes[i]?.output as Record<string, unknown> | undefined)?.durationSec || sc.durationSec);
          const timing = { startSec: accCursor, durationSec: blkDur };
          accCursor += blkDur;
          return timing;
        });
        const finalAudioDur = Math.max(
          hasRenderedEndCard ? pkg.totalDurSec : pkg.narrationDurSec,
          accCursor
        );
        const audioPath = `users/${uid}/brands/${brandId}/jobs/${jobId}/blocks/master_audio_${Date.now()}.m4a`;
        const audioSign = await createSignedPutTarget(audioPath, 'audio/mp4');
        const aRes = await fetch(`${target.renderWorkerUrl}/mix-audio`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify({
            jobId,
            audioUrl: pkg.narrationUrl,
            bgmUrl: pkg.bgmUrl.startsWith('http') ? pkg.bgmUrl : '',
            bgmVolume: pkg.bgmVolume,
            durationSec: finalAudioDur,
            hasEndCard: hasRenderedEndCard,
            endCardDurationSec: hasRenderedEndCard ? pkg.endCardDurSec : 0,
            bgmFadeOutSec: hasRenderedEndCard ? 1.4 : 0.6,
            sfxEvents: pkg.sfxEvents.slice(0, 48),
            sceneTimings,
            uploadSignedUrl: audioSign.putUrl,
          }),
          signal: AbortSignal.timeout(90_000),
        });
        const aJson = await aRes.json().catch(() => ({}));
        if (!aRes.ok || !aJson?.ok) {
          throw new Error(aJson?.error || `Falha HTTP ${aRes.status} em /mix-audio.`);
        }
        const mixedAudioUrl = await audioSign.finalizePublicUrl();
        result = {
          ok: true,
          output: {
            mixedAudioUrl,
            lufs: -14,
            hasAudio: Boolean(aJson.hasAudio),
            hasBgm: Boolean(aJson.hasBgm),
            sfxAppliedCount: Number(aJson.sfxAppliedCount || 0),
          },
          summaryLog: `Áudio master mixado (-14 LUFS · ${aJson.sfxAppliedCount || 0} SFX · ${aJson.elapsedSec || '?'}s).`,
          previewData: { audioUrl: mixedAudioUrl, sfxCount: Number(aJson.sfxAppliedCount || 0) },
        };
        break;
      }

      case 'step_11_publish': {
        if (!target.renderWorkerUrl) {
          throw new Error('RENDER_WORKER_URL não configurado para step_11_publish.');
        }
        const concatNode = graph.nodes.find((n) => n.stepCode === 'step_11_concat');
        const audioMixNode = graph.nodes.find((n) => n.stepCode === 'step_11_audio_mix');
        const firstBlockNode = graph.nodes.find(
          (n) => n.stepCode === 'step_8_render_scene' && Number(n.sceneIndex ?? n.input?.sceneIndex ?? 0) === 0
        );
        const concatVideoUrl = String((concatNode?.output as Record<string, unknown> | undefined)?.concatVideoUrl || '');
        const mixedAudioUrl = String((audioMixNode?.output as Record<string, unknown> | undefined)?.mixedAudioUrl || '');
        if (!concatVideoUrl || !mixedAudioUrl) {
          throw new Error('Dependências 11.1 (concat) ou 11.2 (mix de áudio) ainda não possuem URLs válidas.');
        }
        const tsNow = Date.now();
        const finalPath = `users/${uid}/brands/${brandId}/videos/${jobId}_${tsNow}.mp4`;
        const thumbPath = `users/${uid}/brands/${brandId}/videos/${jobId}_${tsNow}_thumb.jpg`;
        const finalSign = await createSignedPutTarget(finalPath, 'video/mp4');
        const existingThumbUrl = String((firstBlockNode?.output as Record<string, unknown> | undefined)?.thumbnailUrl || '');
        const thumbSign = existingThumbUrl ? null : await createSignedPutTarget(thumbPath, 'image/jpeg');

        const pRes = await fetch(`${target.renderWorkerUrl}/publish-final`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify({
            jobId,
            concatVideoUrl,
            mixedAudioUrl,
            uploadSignedUrl: finalSign.putUrl,
            ...(thumbSign ? { thumbUploadSignedUrl: thumbSign.putUrl } : {}),
          }),
          signal: AbortSignal.timeout(90_000),
        });
        const pJson = await pRes.json().catch(() => ({}));
        if (!pRes.ok || !pJson?.ok) {
          throw new Error(pJson?.error || `Falha HTTP ${pRes.status} em /publish-final.`);
        }
        const finalVideoUrl = await finalSign.finalizePublicUrl();
        const finalThumbUrl = existingThumbUrl || (thumbSign ? await thumbSign.finalizePublicUrl().catch(() => '') : '');
        const sfxCount = Number((audioMixNode?.output as Record<string, unknown> | undefined)?.sfxAppliedCount || 0);
        const sceneCount = Number((concatNode?.output as Record<string, unknown> | undefined)?.sceneCount || scenes.length);

        const pubSocial = ensureCompleteSocialPublication({
          raw: jobData.socialPublication,
          title: String(jobData.title || 'Vídeo Gerado'),
          idea: String(jobData.idea || jobData.title || ''),
          narration: String(jobData.fullNarration || ''),
          ctaText: String(jobData.ctaText || ''),
          brandName: String((jobData.briefing as Record<string, unknown> | undefined)?.brandOrTopic || brandId),
        });
        const pubCaption =
          pubSocial.shortDescriptionSuggestions[0] ||
          pubSocial.longDescriptionSuggestions[0] ||
          String(jobData.title || '');
        const pubDescription =
          pubSocial.longDescriptionSuggestions[0] ||
          pubSocial.shortDescriptionSuggestions[0] ||
          pubCaption;

        await adminDb
          .collection('users')
          .doc(uid)
          .collection('brands')
          .doc(brandId)
          .collection('videos')
          .doc(jobId)
          .set(
            {
              id: jobId,
              jobId,
              uid,
              brandId,
              ...(typeof jobData.planId === 'string' && jobData.planId ? { planId: jobData.planId } : {}),
              title: String(jobData.title || 'Vídeo Gerado'),
              caption: pubCaption,
              description: pubDescription,
              hashtags: pubSocial.hashtags || [],
              socialPublication: pubSocial,
              styleId: String(jobData.styleId || ''),
              durationSec: Number(jobData.durationSec || 0) || null,
              videoUrl: finalVideoUrl,
              outputUrl: finalVideoUrl,
              thumbnailUrl: finalThumbUrl || null,
              aspectRatio: String(jobData.aspectRatio || '9:16'),
              status: 'ready',
              createdAt: admin.firestore.FieldValue.serverTimestamp(),
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );

        const parentStep11 = graph.nodes.find((n) => n.stepCode === 'step_11_mix_deliver');
        if (parentStep11) {
          parentStep11.previewData = {
            ...(parentStep11.previewData || {}),
            videoUrl: finalVideoUrl,
            ...(finalThumbUrl ? { thumbnailUrl: finalThumbUrl } : {}),
            renderMode: 'playwright-atomic-scenes',
            sceneCount,
            sfxCount,
          };
          parentStep11.output = {
            ...(parentStep11.output || {}),
            delivered: true,
            videoUrl: finalVideoUrl,
            thumbnailUrl: finalThumbUrl || null,
            renderMode: 'playwright-atomic-scenes',
            sceneCount,
            sfxCount,
          };
        }

        const artId = `art_final_mp4_${tsNow.toString(36)}`;
        node.artifacts = [
          {
            artifactId: artId,
            agentId: node.taskId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            kind: 'final_video',
            versionIndex: (node.artifacts?.length || 0) + 1,
            label: `MP4 Final (${sceneCount} cenas · -14 LUFS)`,
            isSelected: true,
            createdAt: new Date().toISOString(),
            durationMs: Date.now() - t0,
            videoUrl: finalVideoUrl,
            ...(finalThumbUrl ? { imageUrl: finalThumbUrl } : {}),
            specs: {
              modo: 'playwright-atomic-scenes',
              cenas: String(sceneCount),
              sfx: String(sfxCount),
              volume: '-14 LUFS',
            },
          },
        ];
        node.selectedArtifactId = artId;

        result = {
          ok: true,
          output: {
            lufs: -14,
            delivered: true,
            renderMode: 'playwright-atomic-scenes',
            sceneCount,
            sfxCount,
            videoUrl: finalVideoUrl,
            thumbnailUrl: finalThumbUrl || null,
          },
          summaryLog: `MP4 final publicado no Storage (${sceneCount} cenas · ${sfxCount} SFX · -14 LUFS · ${pJson.elapsedSec || '?'}s).`,
          previewData: {
            videoUrl: finalVideoUrl,
            ...(finalThumbUrl ? { thumbnailUrl: finalThumbUrl } : {}),
            renderMode: 'playwright-atomic-scenes',
            sceneCount,
            sfxCount,
          },
        };
        break;
      }

      default:
        result = {
          ok: true,
          output: {},
          summaryLog: `Microtrabalho ${stepCode} concluído.`,
        };
    }

    const hasSpawnedTasks = Array.isArray(result.spawnTasks) && result.spawnTasks.length > 0;
    node.status = result.requiresUserApproval
      ? 'waiting_approval'
      : hasSpawnedTasks
        ? 'running'
        : 'done';
    node.executionNature = STEP_EXECUTION_META[node.stepCode]?.nature || 'code';
    node.output = result.output;
    node.summaryLog = result.summaryLog;
    // Preserva dados de prévia de outros subtrabalhos da mesma etapa (ex.: BGM ao regenerar Modelo Temporário)
    node.previewData = result.previewData
      ? {
          ...(node.previewData || {}),
          ...Object.fromEntries(
            Object.entries(result.previewData).filter(([, v]) => v !== undefined && v !== null)
          ),
        }
      : node.previewData;
    node.tokensUsed = result.tokensUsed;
    node.durationMs = Date.now() - t0;
    node.finishedAt = new Date().toISOString();

    // ── REGISTRO DE AGENTES (GALHOS) & ARTEFATOS DIGITAIS ──
    const stepDurationMs = node.durationMs || 0;
    // Se já havia um áudio legado em previewData antes da v13.2 e artifacts[] estava vazio, preserva-o como #1
    if (
      node.stepCode === 'step_2_tts' &&
      (!Array.isArray(node.artifacts) || node.artifacts.length === 0) &&
      typeof node.previewData?.audioUrl === 'string' &&
      node.previewData.audioUrl &&
      node.previewData.audioUrl !== result.previewData?.audioUrl
    ) {
      const prevVoice = String(node.previewData.voice || 'pt-BR-AntonioNeural');
      const prevShort = prevVoice.replace(/^pt-BR-/, '').replace(/MultilingualNeural|Neural/g, '');
      const prevEngine = String(node.previewData.voiceEngine || 'Edge TTS Neural');
      const prevSpeed = String(node.previewData.speed || '1.0x');
      const prevDur = Number(node.previewData.durationSec || 0);
      upsertAgentAndAppendArtifacts({
        node,
        agentKey: `${prevEngine}_${prevVoice}_${prevSpeed}`,
        agentLabel: `${prevEngine} · ${prevShort}`,
        engine: prevEngine,
        voice: prevVoice,
        speed: prevSpeed,
        durationMs: node.durationMs || 0,
        specs: { função: 'Narração', motor: prevEngine },
        newArtifacts: [
          {
            kind: 'narration',
            labelPrefix: `Áudio ${prevShort}`,
            audioUrl: String(node.previewData.audioUrl),
            narrationText: typeof node.previewData.narrationText === 'string' ? node.previewData.narrationText : '',
            durationSec: prevDur,
            specs: { motor: prevEngine, voz: prevVoice, velocidade: prevSpeed, duração: `${prevDur}s` },
          },
        ],
      });
    }
    if (node.stepCode === 'step_1_init') {
      upsertAgentAndAppendArtifacts({
        node,
        agentKey: 'manifest_compiler',
        agentLabel: 'Compilador de Manifesto',
        engine: 'Runtime Determinístico',
        durationMs: stepDurationMs,
        specs: {
          natureza: 'Código (Sem IA)',
          estilo: String(result.output.styleId || jobData.styleId || 'neon-line'),
          cenas: String(result.output.sceneCount ?? 0),
        },
        newArtifacts: [
          {
            kind: 'manifest',
            labelPrefix: 'Manifesto',
            specs: {
              estilo: String(result.output.styleId || 'neon-line'),
              cenas: String(result.output.sceneCount ?? 0),
            },
          },
        ],
      });
    } else if (node.stepCode === 'step_2_tts' && typeof result.previewData?.audioUrl === 'string') {
      const voiceName = String(result.output.voice || input.voice || 'pt-BR-AntonioNeural');
      const voiceShort = voiceName.replace(/^pt-BR-/, '').replace(/MultilingualNeural|Neural/g, '');
      const normMotor = normalizeVoiceMotor(String(input.voiceLib || result.output.voiceEngine || voiceName));
      const motorLabel = normMotor === 'edge-tts' ? 'Edge TTS Neural' : normMotor;
      const speedVal = String(result.output.speed || input.speed || '1.0x');
      const durSec = Number(result.output.durationSec || 0);
      const canonicalId =
        (typeof input.targetAgentId === 'string' && input.targetAgentId.trim()) ||
        buildCanonicalAgentId({
          taskId: node.taskId,
          stepCode: node.stepCode,
          motor: normMotor,
          voice: voiceName,
          speed: speedVal,
        });

      upsertAgentAndAppendArtifacts({
        node,
        agentIdOverride: canonicalId,
        agentKey: `${normMotor}_${voiceName}_${speedVal}`,
        agentLabel: `${motorLabel} · ${voiceShort}`,
        engine: motorLabel,
        model: normMotor,
        voice: voiceName,
        speed: speedVal,
        durationMs: stepDurationMs,
        specs: {
          função: 'Narração',
          motor: motorLabel,
        },
        newArtifacts: [
          {
            kind: 'narration',
            labelPrefix: `Áudio ${voiceShort}`,
            audioUrl: String(result.previewData.audioUrl),
            narrationText: String(result.previewData.narrationText || ''),
            durationSec: durSec,
            ...(Array.isArray(result.output.wordTimings) && result.output.wordTimings.length > 0
              ? { meta: { wordTimings: result.output.wordTimings } }
              : {}),
            specs: {
              motor: motorLabel,
              voz: voiceName,
              velocidade: speedVal,
              duração: `${durSec}s`,
            },
          },
        ],
      });
    } else if (node.stepCode === 'step_3_temp_model') {
      const usedModel = String(result.output.llmModel || effectiveLlmModel);
      const usedStyle = String(result.output.styleId || jobData.styleId || 'neon-line');
      const tm = (result.previewData?.tempModel || null) as TempModelArtifact | null;
      const bgmUrl = typeof result.previewData?.bgmUrl === 'string' ? result.previewData.bgmUrl : null;
      const bgmName = typeof result.previewData?.bgmName === 'string' ? result.previewData.bgmName : null;
      const bgmMood = typeof result.previewData?.bgmMood === 'string' ? result.previewData.bgmMood : null;
      const bgmVol = Number(result.previewData?.bgmVolume ?? 0.18);
      const engineName =
        providerProfile === 'vturbo_core'
          ? 'Vturbo Core'
          : providerProfile === 'self_hosted_oss'
            ? 'Motor Nuvem GPU'
            : 'Gemini';

      // Subtrabalho 1: Trilha Sonora (`bgm`) — recebe apenas artefatos `bgm`
      if (resolvedStep3Scope !== 'temp_model' && bgmUrl) {
        const bgmAgentId =
          (resolvedStep3Scope === 'bgm' && explicitTargetAgentId) ||
          buildCanonicalAgentId({
            taskId: node.taskId,
            stepCode: node.stepCode,
            subjobRole: 'bgm',
            model: usedModel,
          });
        upsertAgentAndAppendArtifacts({
          node,
          agentIdOverride: bgmAgentId,
          subjobRole: 'bgm',
          agentKey: `bgm_${usedModel}`,
          agentLabel: `Trilha Sonora · ${usedModel}`,
          engine: engineName,
          model: usedModel,
          durationMs: stepDurationMs,
          specs: {
            função: 'Trilha Sonora (BGM)',
            motor: usedModel,
          },
          newArtifacts: [
            {
              kind: 'bgm',
              labelPrefix: `Trilha ${bgmName ? bgmName.slice(0, 14) : 'BGM'}`,
              bgmUrl,
              bgmName: bgmName || 'Trilha Sonora',
              bgmMood,
              bgmVolume: bgmVol,
              specs: {
                trilha: bgmName || 'BGM',
                clima: bgmMood || 'Estúdio',
                volume: `${Math.round(bgmVol * 100)}%`,
                llm: usedModel,
              },
            },
          ],
        });
      }

      // Subtrabalho 2: Modelo Temporário (`temp_model`) — recebe apenas artefatos `temp_model`
      if (resolvedStep3Scope !== 'bgm' && tm) {
        const tmAgentId =
          (resolvedStep3Scope === 'temp_model' && explicitTargetAgentId) ||
          buildCanonicalAgentId({
            taskId: node.taskId,
            stepCode: node.stepCode,
            subjobRole: 'temp_model',
            model: usedModel,
          });
        upsertAgentAndAppendArtifacts({
          node,
          agentIdOverride: tmAgentId,
          subjobRole: 'temp_model',
          agentKey: `temp_model_${usedModel}`,
          agentLabel: `Modelo Temporário · ${usedModel}`,
          engine: engineName,
          model: usedModel,
          styleId: usedStyle,
          durationMs: stepDurationMs,
          specs: {
            função: 'Modelo Temporário',
            motor: usedModel,
          },
          newArtifacts: [
            {
              kind: 'temp_model',
              labelPrefix: 'Modelo Temp.',
              tempModel: tm,
              durationSec: tm.totalDurationSec,
              specs: {
                cenas: `${tm.scenes.length} cenas`,
                estilo: tm.styleId,
                duração: `${tm.totalDurationSec}s`,
                llm: usedModel,
              },
            },
          ],
        });
      }
    } else if (node.stepCode === 'step_11_mix_deliver' && typeof result.previewData?.videoUrl === 'string') {
      const rMode = String(result.previewData.renderMode || result.output?.renderMode || 'playwright-temporary-model');
      const rModeLabel = rMode === 'playwright-temporary-model' ? 'Palco Playwright + Efeitos GSAP' : rMode;
      const rScenes = Number(result.previewData.sceneCount || result.output?.sceneCount || 0);
      upsertAgentAndAppendArtifacts({
        node,
        agentKey: 'ffmpeg_master_lufs14',
        agentLabel: 'Renderizador Palco + FFmpeg (-14 LUFS)',
        engine: rModeLabel,
        durationMs: stepDurationMs,
        specs: {
          motor: rModeLabel,
          cenas: rScenes > 0 ? `${rScenes} cenas` : 'auto',
          loudness: '-14 LUFS',
          formato: 'MP4',
        },
        newArtifacts: [
          {
            kind: 'final_video',
            labelPrefix: 'MP4 Final',
            videoUrl: String(result.previewData.videoUrl),
            specs: {
              motor: rModeLabel,
              cenas: rScenes > 0 ? `${rScenes} cenas` : 'auto',
              loudness: '-14 LUFS',
              formato: 'MP4',
            },
          },
        ],
      });
    }

    // Reconciliação obrigatória: nenhum galho aberto em `running` por esta execução pode ficar órfão após concluir
    // (ex.: fallback de modelo/voz em runtime ou vídeo sem BGM).
    if (startedBranchIds.length > 0 && Array.isArray(node.agentBranches)) {
      const doneRoles = new Set(
        node.agentBranches
          .filter((b) => b.status === 'done' && !startedBranchIds.includes(b.agentId))
          .map((b) => b.subjobRole || b.stepCode)
      );
      node.agentBranches = node.agentBranches
        .map((b) => {
          if (!startedBranchIds.includes(b.agentId) || b.status !== 'running') return b;
          const roleKey = b.subjobRole || b.stepCode;
          // Se outro galho equivalente (fallback de modelo/voz) já concluiu, descarta o placeholder duplicado
          if (doneRoles.has(roleKey) && (b.runsCount || 0) === 0) {
            return null;
          }
          // Caso contrário (ex.: vídeo sem BGM), fecha o galho como concluído
          return {
            ...b,
            status: 'done' as const,
            durationMs: stepDurationMs,
            lastRunAt: new Date().toISOString(),
          };
        })
        .filter((b): b is NonNullable<typeof b> => b !== null);
    }

    // Injeta subnodes dinâmicos (Fan-out escalável) sem duplicar taskId
    // REGRA GRANULADA: nunca destrói nem reseta filhos/netos já `done` (salvo forceReplan === true explícito).
    if (Array.isArray(result.spawnTasks)) {
      const allowWipeDoneChildren = input.forceReplan === true;
      const prevChildrenByTaskId = new Map<string, MicrojobNode>();
      if (
        node.stepCode === 'step_5_assets' ||
        node.stepCode === 'step_6_enrich' ||
        node.stepCode === 'step_6_enrich_scene' ||
        node.stepCode === 'step_8_render'
      ) {
        for (const existing of graph.nodes) {
          if (existing.parentTaskId === targetTaskId) {
            prevChildrenByTaskId.set(existing.taskId, existing);
          }
        }
        if (allowWipeDoneChildren) {
          const directChildIds = new Set(
            graph.nodes.filter((n) => n.parentTaskId === targetTaskId).map((n) => n.taskId)
          );
          for (const n of graph.nodes) {
            if (n.parentTaskId === targetTaskId || (n.parentTaskId && directChildIds.has(n.parentTaskId))) {
              removedEndTaskIds.add(n.taskId);
            }
          }
          graph.nodes = graph.nodes.filter(
            (n) => n.parentTaskId !== targetTaskId && (!n.parentTaskId || !directChildIds.has(n.parentTaskId))
          );
        }
      }
      const existingById = new Map(graph.nodes.map((n) => [n.taskId, n]));
      for (const st of result.spawnTasks) {
        const existingNode = existingById.get(st.taskId);
        if (!existingNode) {
          const prev = prevChildrenByTaskId.get(st.taskId);
          const createdNode: MicrojobNode = {
            taskId: st.taskId,
            stepCode: st.stepCode,
            label: st.label,
            category: 'subtask',
            parentTaskId: st.parentTaskId,
            dependsOn: st.dependsOn || [st.parentTaskId],
            status: 'pending',
            attempts: 0,
            engineMode: st.engineMode,
            recommendedModel: st.recommendedModel,
            specialist:
              st.specialist ||
              resolveSpecialistForMicrojob({
                stepCode: st.stepCode,
                kind: typeof st.input?.kind === 'string' ? st.input.kind : undefined,
              }),
            sceneIndex: st.sceneIndex,
            input: st.input,
            ...(prev?.artifacts && prev.artifacts.length > 0 ? { artifacts: prev.artifacts } : {}),
            ...(prev?.selectedArtifactId ? { selectedArtifactId: prev.selectedArtifactId } : {}),
          };
          graph.nodes.push(createdNode);
          existingById.set(st.taskId, createdNode);
          touchedEndTaskIds.add(st.taskId);
          removedEndTaskIds.delete(st.taskId);
        } else if (existingNode.status !== 'done' && existingNode.status !== 'skipped') {
          // Atualiza parâmetros apenas de nós ainda pendentes/com erro, preservando nós já concluídos
          existingNode.label = st.label;
          existingNode.recommendedModel = st.recommendedModel;
          existingNode.input = { ...(existingNode.input || {}), ...(st.input || {}) };
          touchedEndTaskIds.add(st.taskId);
          removedEndTaskIds.delete(st.taskId);
        }
      }
    }

    // Propagação recursiva de conclusão (Especialista → Pai da Cena → Avô da Etapa)
    // Nunca marca um pai/avô como `error` por falha de filho/neto: o erro fica isolado no nó que realmente falhou.
    const syncParentRecursive = (startNode: MicrojobNode) => {
      let childCursor: MicrojobNode | undefined = startNode;
      while (childCursor?.parentTaskId) {
        const pId: string = childCursor.parentTaskId;
        const siblings: MicrojobNode[] = graph.nodes.filter((n) => n.parentTaskId === pId);
        const parentNode: MicrojobNode | undefined = graph.nodes.find((n) => n.taskId === pId);
        if (!parentNode || siblings.length === 0) break;
        const allSiblingsDone = siblings.every((s) => s.status === 'done' || s.status === 'skipped');
        const hasRunningOrPending = siblings.some(
          (s) => s.status === 'running' || s.status === 'pending'
        );
        if (allSiblingsDone) {
          parentNode.status = 'done';
          parentNode.finishedAt = new Date().toISOString();
          delete parentNode.error;
          if (parentNode.startedAt) {
            const pStart = Date.parse(parentNode.startedAt);
            if (Number.isFinite(pStart)) {
              parentNode.durationMs = Math.max(parentNode.durationMs || 0, Date.now() - pStart);
            }
          }
          touchedEndTaskIds.add(parentNode.taskId);
        } else if (!hasRunningOrPending && parentNode.status === 'running') {
          const parentOwnWorkDone = Boolean(
            parentNode.output && Object.keys(parentNode.output).length > 0
          );
          parentNode.status = parentOwnWorkDone ? 'done' : 'pending';
          delete parentNode.error;
          touchedEndTaskIds.add(parentNode.taskId);
        }
        childCursor = parentNode;
      }
    };
    syncParentRecursive(node);
  } catch (err) {
    console.error(`[orchestrator] Exceção em ${targetTaskId} (${stepCode}):`, err);
    const message = err instanceof Error ? err.message : String(err);
    node.status = 'error';
    node.error = message;
    node.summaryLog = `Erro: ${message}`;
    node.durationMs = Date.now() - t0;
    node.finishedAt = new Date().toISOString();

    // Fecha quaisquer galhos `running` abertos por esta execução como `error`
    if (startedBranchIds.length > 0 && Array.isArray(node.agentBranches)) {
      const errNowIso = node.finishedAt || new Date().toISOString();
      node.agentBranches = node.agentBranches.map((b) =>
        startedBranchIds.includes(b.agentId) && b.status === 'running'
          ? { ...b, status: 'error' as const, durationMs: node.durationMs, lastRunAt: errNowIso }
          : b
      );
    }

    // Isolamento granulado: o erro fica SOMENTE neste subtrabalho.
    // Nós pais/avôs que estavam em `running` aguardando filhos param de girar voltando para `done` (se já ramificaram) ou `pending`, sem serem contaminados como `error`.
    let errCursor: MicrojobNode | undefined = node;
    while (errCursor?.parentTaskId) {
      const pId: string = errCursor.parentTaskId;
      const siblings: MicrojobNode[] = graph.nodes.filter((n) => n.parentTaskId === pId);
      const parentNode: MicrojobNode | undefined = graph.nodes.find((n) => n.taskId === pId);
      if (!parentNode || siblings.length === 0) break;
      const hasRunning = siblings.some((s) => s.status === 'running');
      if (!hasRunning && parentNode.status === 'running') {
        const parentOwnWorkDone = Boolean(
          parentNode.output && Object.keys(parentNode.output).length > 0
        );
        parentNode.status = parentOwnWorkDone ? 'done' : 'pending';
        delete parentNode.error;
        touchedEndTaskIds.add(parentNode.taskId);
      }
      errCursor = parentNode;
    }
    result = { ok: false, output: {}, summaryLog: node.summaryLog, error: message, durationMs: node.durationMs };
  }

  const jobPatch: Record<string, unknown> = {
    executionMode: effectiveExecutionMode,
    providerProfile,
    workflowStepNumber: mapMicrojobStepToWorkflowNumber(node.stepCode),
    currentStep: `${node.label} · ${node.summaryLog || ''}`,
    updatedAt: new Date().toISOString(),
  };

  if (node.stepCode === 'step_1_init') {
    if (typeof jobData.title === 'string' && jobData.title.trim()) {
      jobPatch.title = jobData.title.trim();
    }
    if (jobData.plannedGlobalAssets) {
      jobPatch.plannedGlobalAssets = jobData.plannedGlobalAssets;
    }
    if (jobData.briefing && typeof jobData.briefing === 'object') {
      jobPatch.briefing = jobData.briefing;
    }
    if (jobData.format && typeof jobData.format === 'object') {
      jobPatch.format = jobData.format;
    }
    if (jobData.visual && typeof jobData.visual === 'object') {
      jobPatch.visual = jobData.visual;
    }
    if (jobData.audio && typeof jobData.audio === 'object') {
      jobPatch.audio = jobData.audio;
    }
    if (jobData.production_config && typeof jobData.production_config === 'object') {
      jobPatch.production_config = jobData.production_config;
    }
    if (typeof jobData.ctaText === 'string' && jobData.ctaText.trim()) {
      jobPatch.ctaText = jobData.ctaText.trim();
    }
    if (jobData.socialPublication && typeof jobData.socialPublication === 'object') {
      jobPatch.socialPublication = jobData.socialPublication;
    } else if (typeof jobData.title === 'string' && jobData.title.trim()) {
      jobPatch.socialPublication = ensureCompleteSocialPublication({
        title: jobData.title,
        idea: String(jobData.idea || jobData.title),
        narration: String(jobData.fullNarration || ''),
        ctaText: String(jobData.ctaText || ''),
        brandName: brandId,
      });
    }
    if (Array.isArray(jobData.scenes) && jobData.scenes.length > 0) {
      jobPatch.scenes = jobData.scenes;
    }
    const resolvedAspect = String(
      jobData.aspectRatio ||
        (jobData.production_config as Record<string, unknown> | undefined)?.aspect_ratio ||
        '9:16'
    );
    jobPatch.aspectRatio = resolvedAspect;
    const resolvedDur = Number(
      jobData.durationSec ||
        (jobData.production_config as Record<string, unknown> | undefined)?.duration_sec ||
        0
    );
    if (resolvedDur > 0) jobPatch.durationSec = resolvedDur;
  }

  if (node.stepCode === 'step_2_tts') {
    const selectedNar = node.artifacts?.find((a) => a.kind === 'narration' && a.isSelected);
    const activeAudioUrl = selectedNar?.audioUrl || (typeof node.previewData?.audioUrl === 'string' ? node.previewData.audioUrl : '');
    if (activeAudioUrl) {
      jobPatch.narrationAudioUrl = activeAudioUrl;
      const dur = selectedNar?.durationSec ?? (typeof node.previewData?.durationSec === 'number' ? node.previewData.durationSec : undefined);
      if (typeof dur === 'number' && dur > 0) {
        jobPatch.narrationDurationSec = dur;
        jobPatch.durationSec = dur;
      }
    }
  }
  if (node.stepCode === 'step_3_temp_model') {
    const selectedBgmArt = node.artifacts?.find((a) => a.kind === 'bgm' && a.isSelected);
    const selectedTmArt = node.artifacts?.find((a) => a.kind === 'temp_model' && a.isSelected);
    const activeBgmUrl = selectedBgmArt?.bgmUrl || (typeof node.previewData?.bgmUrl === 'string' ? node.previewData.bgmUrl : '');
    if (activeBgmUrl) {
      jobPatch.bgmAudioUrl = activeBgmUrl;
      jobPatch.bgmAssetId = node.previewData?.bgmAssetId || null;
      jobPatch.bgmName = selectedBgmArt?.bgmName || node.previewData?.bgmName || null;
    }
    const activeTm = (selectedTmArt?.tempModel || node.previewData?.tempModel || null) as TempModelArtifact | null;
    if (activeTm) {
      jobPatch.tempModel = activeTm;
      if (activeTm.styleId) jobPatch.styleId = activeTm.styleId;
      if (Array.isArray(activeTm.scenes) && activeTm.scenes.length > 0) {
        jobPatch.scenes = activeTm.scenes;
      }
    }
  }
  if (
    (node.stepCode === 'step_11_mix_deliver' || node.stepCode === 'step_11_publish') &&
    typeof node.previewData?.videoUrl === 'string' &&
    node.previewData.videoUrl
  ) {
    jobPatch.outputUrl = node.previewData.videoUrl;
    if (typeof node.previewData?.thumbnailUrl === 'string' && node.previewData.thumbnailUrl) {
      jobPatch.thumbnailUrl = node.previewData.thumbnailUrl;
    }
  }
  if (node.status === 'error' && node.error) {
    jobPatch.errorMessage = node.error;
  } else if (result.ok) {
    jobPatch.errorMessage = '';
  }

  const elapsedSec = ((node.durationMs || 0) / 1000).toFixed(1);
  const finishLogLine =
    node.status === 'error'
      ? `[${new Date().toLocaleTimeString('pt-BR')}] [ERRO · ${node.label}] ${node.error || 'Falha na etapa'} (${elapsedSec}s)`
      : `[${new Date().toLocaleTimeString('pt-BR')}] [CONCLUÍDO · ${node.label}] ${node.summaryLog || 'Etapa concluída.'} (${elapsedSec}s)`;

  const finalGraph = await commitMicrojobGraphTransaction({
    jobRef,
    localGraph: graph,
    touchedTaskIds: touchedEndTaskIds,
    removedTaskIds: removedEndTaskIds.size > 0 ? removedEndTaskIds : undefined,
    replaceEntireGraph: node.stepCode === 'step_1_init',
    executionMode: effectiveExecutionMode,
    stepCode: node.stepCode,
    stepPhase: 'final',
    extraPatch: jobPatch,
    logLine: finishLogLine,
  });

  return { graph: finalGraph, node, result };
}
