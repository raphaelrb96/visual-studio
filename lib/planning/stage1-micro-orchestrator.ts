import type {
  EdgeOutputFormat,
  EdgeReasoningLevel,
  EdgeTaskSubType,
  EdgeWorkType,
} from '@/lib/ai/vturbo-core-types';
import { resolveSpecialistById } from '@/lib/agents/specialists-registry';
import { ensureCompleteSocialPublication } from '@/lib/planning/plan-contract-normalizer';
import {
  NARRATION_CONTINUATION_JSON_SCHEMA,
  PLANNING_M1_IDENTITY_JSON_SCHEMA,
  PLANNING_M2_NARRATION_JSON_SCHEMA,
  PLANNING_M3_STYLE_LOOK_JSON_SCHEMA,
  PLANNING_M4_FORMAT_PACING_JSON_SCHEMA,
  PLANNING_M5_MOTION_VISUAL_RULES_JSON_SCHEMA,
  PLANNING_M6_AUDIO_DESIGN_JSON_SCHEMA,
  PLANNING_M7_GLOBAL_ASSETS_JSON_SCHEMA,
  PLANNING_M8_SOCIAL_DELIVERY_QA_JSON_SCHEMA,
  type JsonSchemaObject,
} from '@/lib/prompts/schemas/planning-schemas';
import { computePrefixCacheHash } from '@/lib/prompts/universal-prompt-engine';
import type { ResolvedProviderTarget } from '@/lib/server/ai-provider-router';
import { callUnifiedLlmJson } from '@/lib/server/oss-llm-client';
import {
  countNarrationWords,
  mergeNarrationContinuation,
  trimNarrationAtSentenceBoundary,
} from '@/lib/server/narration-guard';
import type { UniversalPromptKind } from '@/types/prompt-schemas';
import {
  computeEstimatedSkippedGroups,
  type UserLockedPlanSpecs,
} from '@/lib/studio/plan-generation-client';

export interface Stage1MicroGroupSpec {
  index: number;
  wave: 1 | 2 | 3 | 4;
  promptKind: UniversalPromptKind;
  agentId: string;
  agentCode: string;
  agentDisplayName: string;
  subType: EdgeTaskSubType;
  specialtyTag: string;
  label: string;
}

export const STAGE1_MICRO_GROUPS: readonly Stage1MicroGroupSpec[] = [
  {
    index: 1,
    wave: 1,
    promptKind: 'planning_m1_identity',
    agentId: 'brand-strategist',
    agentCode: 'Nyx',
    agentDisplayName: resolveSpecialistById('brand-strategist').displayName,
    subType: 'brand_strategist',
    specialtyTag: 'plan_m1_identity',
    label: 'P1.1 · Identidade, Marca & Estratégia',
  },
  {
    index: 2,
    wave: 2,
    promptKind: 'planning_m2_narration',
    agentId: 'script-director',
    agentCode: 'Lyra',
    agentDisplayName: resolveSpecialistById('script-director').displayName,
    subType: 'script_director',
    specialtyTag: 'plan_m2_narration',
    label: 'P1.2 · Roteiro, Copy & Narração (Lotes 15s)',
  },
  {
    index: 3,
    wave: 2,
    promptKind: 'planning_m3_style_look',
    agentId: 'style-foundry',
    agentCode: 'Prism',
    agentDisplayName: resolveSpecialistById('style-foundry').displayName,
    subType: 'style_foundry',
    specialtyTag: 'plan_m3_style_look',
    label: 'P1.3 · Estilo, Paleta & Tipografia',
  },
  {
    index: 4,
    wave: 2,
    promptKind: 'planning_m4_format_pacing',
    agentId: 'plan-architect',
    agentCode: 'Atlas',
    agentDisplayName: resolveSpecialistById('plan-architect').displayName,
    subType: 'plan_architect',
    specialtyTag: 'plan_m4_format_pacing',
    label: 'P1.4 · Formato, Plataforma & Cadência',
  },
  {
    index: 5,
    wave: 3,
    promptKind: 'planning_m5_motion_visual_rules',
    agentId: 'scene-enricher',
    agentCode: 'Kael',
    agentDisplayName: resolveSpecialistById('scene-enricher').displayName,
    subType: 'scene_enricher',
    specialtyTag: 'plan_m5_motion_visual_rules',
    label: 'P1.5 · Motion, Transições & Regras Visuais',
  },
  {
    index: 6,
    wave: 3,
    promptKind: 'planning_m6_audio_design',
    agentId: 'sound-designer',
    agentCode: 'Sonic',
    agentDisplayName: resolveSpecialistById('sound-designer').displayName,
    subType: 'sound_designer',
    specialtyTag: 'plan_m6_audio_design',
    label: 'P1.6 · Arquitetura Sonora & BGM',
  },
  {
    index: 7,
    wave: 4,
    promptKind: 'planning_m7_global_assets',
    agentId: 'noble-curator',
    agentCode: 'Nova',
    agentDisplayName: resolveSpecialistById('noble-curator').displayName,
    subType: 'noble_curator',
    specialtyTag: 'plan_m7_global_assets',
    label: 'P1.7 · Ativos Globais Etapa 5',
  },
  {
    index: 8,
    wave: 4,
    promptKind: 'planning_m8_social_delivery_qa',
    agentId: 'system-qa',
    agentCode: 'Aegis',
    agentDisplayName: resolveSpecialistById('system-qa').displayName,
    subType: 'system_qa',
    specialtyTag: 'plan_m8_social_delivery_qa',
    label: 'P1.8 · Publicação Social, Produção & Entrega',
  },
] as const;

/**
 * Regra Oficial v2.1 — Escala da Etapa P1.2 (Narração · Lyra) em lotes a cada 15 segundos:
 * 15s -> 1 lote, 30s -> 2 lotes, 45s -> 3 lotes, 60s -> 4 lotes, Ns -> ceil(N / 15).
 */
export function computeNarrationBatchCount(targetDurationSec: number): number {
  const safeDur = Math.max(15, Math.round(Number(targetDurationSec) || 15));
  return Math.max(1, Math.ceil(safeDur / 15));
}

/**
 * Remove recursivamente chaves vazias (`""`) e valores `undefined` de objetos planos
 * preservando FieldValue/Date/objetos não-planos para gravação segura no Firestore.
 */
export function sanitizeFirestorePayload<T>(value: T): T {
  const walk = (v: unknown): unknown => {
    if (v === null || v === undefined) return v;
    if (Array.isArray(v)) {
      return v.map((item) => walk(item));
    }
    if (typeof v === 'object') {
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) {
        return v;
      }
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        if (k.trim() === '' || val === undefined) continue;
        out[k] = walk(val);
      }
      return out;
    }
    return v;
  };
  return walk(value) as T;
}

export interface Stage1MicroPlanMergeInput {
  m1: Record<string, unknown>;
  m2: Record<string, unknown>;
  m3: Record<string, unknown>;
  m4: Record<string, unknown>;
  m5: Record<string, unknown>;
  m6: Record<string, unknown>;
  m7: Record<string, unknown>;
  m8: Record<string, unknown>;
  brandDefaults: {
    titleFallback: string;
    ideaFallback: string;
    styleIdFallback: string;
    primaryColor: string;
    secondaryColor: string;
    sceneBg: string;
    logoPath?: string;
    aspectRatio: '9:16' | '16:9' | '1:1';
    durationSec: number;
    sceneDurationSec: number;
    fps: number;
    defaultVoice?: string;
  };
}

/**
 * Merge Determinístico (Vex · 0ms IA):
 * Costura as saídas dos 8 micro-trabalhos (M1..M8) no objeto `PlanningGeneralOutput`
 * 100% compatível com Etapa 2, DAG v13 e salvamento no Firestore.
 */
export function mergeStage1MicroPlans(input: Stage1MicroPlanMergeInput): Record<string, unknown> {
  const { m1, m2, m3, m4, m5, m6, m7, m8, brandDefaults } = input;
  const b1 = (m1.briefing && typeof m1.briefing === 'object' ? m1.briefing : {}) as Record<string, unknown>;
  const b2 = (m2.briefing && typeof m2.briefing === 'object' ? m2.briefing : {}) as Record<string, unknown>;
  const f4 = (m4.format && typeof m4.format === 'object' ? m4.format : {}) as Record<string, unknown>;
  const f5 = (m5.format && typeof m5.format === 'object' ? m5.format : {}) as Record<string, unknown>;
  const v3 = (m3.visual && typeof m3.visual === 'object' ? m3.visual : {}) as Record<string, unknown>;
  const v5 = (m5.visual && typeof m5.visual === 'object' ? m5.visual : {}) as Record<string, unknown>;
  const v7 = (m7.visual && typeof m7.visual === 'object' ? m7.visual : {}) as Record<string, unknown>;

  const merged = {
    title: String(m1.title || brandDefaults.titleFallback).trim(),
    idea: String(m1.idea || brandDefaults.ideaFallback).trim(),
    styleId: String(m3.styleId || brandDefaults.styleIdFallback).trim(),
    modelId: typeof m3.modelId === 'string' && m3.modelId.trim() ? m3.modelId.trim() : null,
    narrativeFormat: String(m1.narrativeFormat || 'viral-short').trim(),
    captionThemeId: String(m3.captionThemeId || 'hormozi-pop').trim(),
    typography: String(m3.typography || 'Seguir o estilo').trim(),
    fullNarration: String(m2.fullNarration || brandDefaults.ideaFallback).trim(),
    briefing: {
      brandOrTopic: String(b1.brandOrTopic || brandDefaults.titleFallback),
      mainMessage: String(b2.mainMessage || brandDefaults.ideaFallback),
      audience: String(b1.audience || 'Público digital'),
      region: String(b1.region || 'Brasil'),
      objective: String(b1.objective || 'Retenção e conversão'),
      ctaText: String(b2.ctaText || 'Saiba mais agora'),
      ...(typeof b1.pronunciation === 'string' && b1.pronunciation.trim()
        ? { pronunciation: b1.pronunciation.trim() }
        : {}),
    },
    format: {
      aspectRatio:
        f4.aspectRatio === '16:9' || f4.aspectRatio === '1:1' || f4.aspectRatio === '9:16'
          ? f4.aspectRatio
          : brandDefaults.aspectRatio,
      platform: String(f4.platform || 'reels'),
      fps: Number(f4.fps || brandDefaults.fps || 30),
      durationSec: Number(f4.durationSec || brandDefaults.durationSec),
      sceneDurationSec: Number(f4.sceneDurationSec || brandDefaults.sceneDurationSec),
      hookStyle: String(f4.hookStyle || 'Gancho visual direto'),
      cutPacing: String(f4.cutPacing || 'medio'),
      motionIntensity: String(f5.motionIntensity || 'Média'),
      transitions: Array.isArray(f5.transitions) ? f5.transitions.map(String) : ['cross-zoom'],
      syncSubtitles: f5.syncSubtitles !== false,
      endCard: f5.endCard !== false,
    },
    visual: {
      primaryColor: String(v3.primaryColor || brandDefaults.primaryColor),
      secondaryColor: String(v3.secondaryColor || brandDefaults.secondaryColor),
      sceneBg: String(v3.sceneBg || brandDefaults.sceneBg),
      imageType: String(v5.imageType || 'Editorial cinematográfico'),
      logoPath: brandDefaults.logoPath || '',
      heroCharacterId: typeof v7.heroCharacterId === 'string' ? v7.heroCharacterId : null,
      heroAction: String(v5.heroAction || 'talk-gesture'),
      heroEnvironmentId: typeof v7.heroEnvironmentId === 'string' ? v7.heroEnvironmentId : null,
      searchArchiveOrg: true,
      allowPolymorphicCreativeSlots: v5.allowPolymorphicCreativeSlots !== false,
      allowDynamicEffectExtension: true,
    },
    narration: {
      voice: String(
        ((m2.narration as Record<string, unknown> | undefined)?.voice) ||
          brandDefaults.defaultVoice ||
          'pt-BR-AntonioNeural'
      ),
      rate: String(((m2.narration as Record<string, unknown> | undefined)?.rate) || '1.0x'),
      tone: String(((m2.narration as Record<string, unknown> | undefined)?.tone) || 'Natural e envolvente'),
    },
    audio:
      m6.audio && typeof m6.audio === 'object'
        ? m6.audio
        : {
            includeBgm: true,
            bgmType: 'Moderno',
            bgmStyle: 'Editorial',
            bgmRoute: null,
            sfxLevel: 'Equilibrado',
            bgmDucking: '-12 dB durante a fala',
          },
    strategy:
      m1.strategy && typeof m1.strategy === 'object'
        ? m1.strategy
        : {
            pillar: 'Autoridade',
            persona: 'Público digital',
            funnel_stage: 'topo',
            storyboardStrategy: 'Ritmo dinâmico e progressivo',
          },
    socialPublication: ensureCompleteSocialPublication({
      raw: m8.socialPublication,
      title: String(m1.title || brandDefaults.titleFallback).trim(),
      idea: String(m1.idea || brandDefaults.ideaFallback).trim(),
      narration: String(m2.fullNarration || brandDefaults.ideaFallback).trim(),
      ctaText: String(b2.ctaText || 'Saiba mais agora'),
      brandName: String(b1.brandOrTopic || brandDefaults.titleFallback),
    }),
    production:
      m8.production && typeof m8.production === 'object'
        ? m8.production
        : {
            renderEngine: 'HyperFrames (Apache 2.0)',
            visualQa: true,
            extraNotes: '',
          },
    delivery:
      m8.delivery && typeof m8.delivery === 'object'
        ? m8.delivery
        : {
            priority: 'high',
            outputFilename: '',
            scheduledFor: '',
          },
    brandAssets: Array.isArray(m7.brandAssets) ? m7.brandAssets.map(String) : [],
    plannedGlobalAssets:
      m7.plannedGlobalAssets && typeof m7.plannedGlobalAssets === 'object'
        ? m7.plannedGlobalAssets
        : {
            colorPaletteApplied: 'auto',
            reusedAssets: [],
            assets: [],
          },
  };

  return sanitizeFirestorePayload(merged);
}

export interface RunStage1MicroOrchestratorParams {
  target: ResolvedProviderTarget;
  modelOverride?: string;
  reasoningLevel?: EdgeReasoningLevel;
  uid: string;
  brandId: string;
  brandDisplayName: string;
  brandPaletteText: string;
  brandDefaults: Stage1MicroPlanMergeInput['brandDefaults'];
  planId?: string;
  collectionId: 'plans' | 'scheduled_jobs';
  idea: string;
  titleHint: string;
  objective?: string;
  narrationTone?: string;
  bgmType?: string;
  requestedStyleId?: string;
  userLockedSpecs?: UserLockedPlanSpecs;
  topStyleIds: string[];
  topStyleLines: string;
  bgmFavoriteIds: string[];
  bgmFavoriteLines: string;
  favoriteBrandCatalogLines: string;
  promptText?: string;
  onLog?: (message: string, meta?: Record<string, unknown>) => void;
  onMicroUpdate?: (evt: {
    microIndex: number;
    microTotal: number;
    waveIndex: number;
    agentId: string;
    agentCode: string;
    agentDisplayName: string;
    label: string;
    status: 'running' | 'done' | 'fallback' | 'skipped_user_locked';
  }) => void;
}

export interface Stage1MicroOrchestratorResult {
  generalPlan: Record<string, unknown>;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  gpuSeconds: number;
  narrationBatchesCount: number;
  completedGroups: number;
  skippedGroups: string[];
}

/**
 * Executa a Etapa 1 de Planejamento em 4 Ondas (8 Micro-Grupos M1..M8),
 * com escala de lotes a cada 15s em P1.2 (Lyra), enum dinâmico em P1.3 (Prism) e P1.6 (Sonic),
 * e Merge Determinístico em 0ms (Vex).
 */
export async function runStage1MicroOrchestrator(
  params: RunStage1MicroOrchestratorParams
): Promise<Stage1MicroOrchestratorResult> {
  const {
    target,
    modelOverride,
    reasoningLevel = 'high',
    uid,
    brandId,
    brandDisplayName,
    brandPaletteText,
    brandDefaults,
    planId,
    collectionId,
    idea,
    titleHint,
    objective,
    narrationTone,
    bgmType,
    requestedStyleId,
    userLockedSpecs,
    topStyleIds,
    topStyleLines,
    bgmFavoriteIds,
    bgmFavoriteLines,
    favoriteBrandCatalogLines,
    promptText,
    onLog,
    onMicroUpdate,
  } = params;

  const isSequentialEdge = target.llmKind === 'vturbo_core';
  const targetCollectionPath = `users/${uid}/brands/${brandId}/${collectionId}`;
  let totalIn = 0;
  let totalOut = 0;
  let totalCached = 0;
  let totalGpu = 0;
  let lastModelUsed = modelOverride || target.llmModel;
  let completedGroups = 0;
  const skippedGroups: string[] = [];
  const skipPlan = computeEstimatedSkippedGroups(userLockedSpecs);

  const emitSkippedUserLocked = (spec: Stage1MicroGroupSpec, reason: string) => {
    skippedGroups.push(spec.label);
    onLog?.(`[${spec.agentCode}] ⚡ 0ms · Pré-definido pelo usuário em ${spec.label} (${reason}).`, {
      stage: `stage1_m${spec.index}`,
      agentId: spec.agentId,
      agentCode: spec.agentCode,
      skippedUserLocked: true,
    });
    onMicroUpdate?.({
      microIndex: spec.index,
      microTotal: 8,
      waveIndex: spec.wave,
      agentId: spec.agentId,
      agentCode: spec.agentCode,
      agentDisplayName: spec.agentDisplayName,
      label: `${spec.label} · ⚡ 0ms (${reason})`,
      status: 'skipped_user_locked',
    });
  };

  const callSpecialistMicroGroup = async (args: {
    spec: Stage1MicroGroupSpec;
    systemPrompt: string;
    userPrompt: string;
    jsonSchema: JsonSchemaObject;
    maxTokens?: number;
    subLabel?: string;
  }): Promise<Record<string, unknown>> => {
    const { spec, systemPrompt, userPrompt, jsonSchema, maxTokens = 1024, subLabel } = args;
    const prefixCacheHash = computePrefixCacheHash(systemPrompt);
    const label = subLabel || spec.label;

    onLog?.(`[${spec.agentCode}] Iniciando ${label}...`, {
      stage: `stage1_m${spec.index}`,
      agentId: spec.agentId,
      agentCode: spec.agentCode,
      microGroupIndex: spec.index,
      microGroupTotal: 8,
      waveIndex: spec.wave,
    });
    onMicroUpdate?.({
      microIndex: spec.index,
      microTotal: 8,
      waveIndex: spec.wave,
      agentId: spec.agentId,
      agentCode: spec.agentCode,
      agentDisplayName: spec.agentDisplayName,
      label,
      status: 'running',
    });

    try {
      const res = await callUnifiedLlmJson({
        target,
        systemPrompt,
        prompt: userPrompt,
        modelOverride,
        maxNewTokens: maxTokens,
        temperature: target.llmKind === 'gemini' ? 0.7 : 0.35,
        jsonSchema,
        schemaName: spec.promptKind,
        prefixCacheHash,
        promptKind: spec.promptKind,
        reasoningLevel,
        edgeTaskType: 'plan',
        edgeSubType: spec.subType,
        edgeResponseFormat: 'json' as EdgeOutputFormat,
        jobContext: {
          stage: `stage1_m${spec.index}`,
          stageCode: 'stage1_planning',
          taskLabel: label,
          promptKind: spec.promptKind,
          uid,
          brandId,
          collectionId,
          targetCollectionPath,
          targetDocId: planId,
          workType: 'plan' as EdgeWorkType,
          planId,
          microGroupIndex: spec.index,
          microGroupTotal: 8,
          waveIndex: spec.wave,
          agentId: spec.agentId,
          agentCode: spec.agentCode,
          agentDisplayName: spec.agentDisplayName,
          agentLayer: resolveSpecialistById(spec.agentId).layer,
          specialtyTag: spec.specialtyTag,
          requiredSkills: resolveSpecialistById(spec.agentId).defaultSkills,
        },
      });
      totalIn += res.usage.promptTokens;
      totalOut += res.usage.completionTokens;
      totalCached += res.usage.cachedTokens;
      totalGpu += res.gpuSeconds;
      lastModelUsed = res.modelUsed;
      onLog?.(`[${spec.agentCode}] Concluído ${label}.`, {
        stage: `stage1_m${spec.index}`,
        agentId: spec.agentId,
        agentCode: spec.agentCode,
      });
      onMicroUpdate?.({
        microIndex: spec.index,
        microTotal: 8,
        waveIndex: spec.wave,
        agentId: spec.agentId,
        agentCode: spec.agentCode,
        agentDisplayName: spec.agentDisplayName,
        label,
        status: 'done',
      });
      return res.parsedJson || {};
    } catch (err) {
      console.warn(`[stage1-micro:${spec.agentCode}] Fallback seguro em ${label}:`, err);
      onLog?.(`[${spec.agentCode}] Fallback determinístico aplicado em ${label}.`, {
        stage: `stage1_m${spec.index}`,
      });
      onMicroUpdate?.({
        microIndex: spec.index,
        microTotal: 8,
        waveIndex: spec.wave,
        agentId: spec.agentId,
        agentCode: spec.agentCode,
        agentDisplayName: spec.agentDisplayName,
        label,
        status: 'fallback',
      });
      return {};
    }
  };

  // ── ONDA 1: M1 (Nyx · Identidade, Marca & Estratégia) ──
  const m1Spec = STAGE1_MICRO_GROUPS[0];
  const lockedBriefingHints = [
    userLockedSpecs?.audience ? `Público-alvo travado: ${userLockedSpecs.audience}` : '',
    userLockedSpecs?.region ? `Região travada: ${userLockedSpecs.region}` : '',
    (userLockedSpecs?.objective || objective) ? `Objetivo: ${userLockedSpecs?.objective || objective}` : '',
    userLockedSpecs?.ctaText ? `CTA travado: ${userLockedSpecs.ctaText}` : '',
    userLockedSpecs?.strategy?.pillar ? `Pilar travado: ${userLockedSpecs.strategy.pillar}` : '',
    userLockedSpecs?.strategy?.persona ? `Persona travada: ${userLockedSpecs.strategy.persona}` : '',
    userLockedSpecs?.strategy?.funnel_stage ? `Funil travado: ${userLockedSpecs.strategy.funnel_stage}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  const m1 = await callSpecialistMicroGroup({
    spec: m1Spec,
    systemPrompt:
      'Marca: Vídeo Turbo. Você é Nyx (Estrategista de Marca). Respeite rigorosamente todos os campos travados pelo usuário. Retorne APENAS JSON válido em PT-BR natural sem clichês de IA.',
    userPrompt: [
      `Marca: ${brandDisplayName} | Ideia: "${idea}" | Título sugerido: "${titleHint}"`,
      lockedBriefingHints,
      promptText ? `Contexto extra: ${promptText.slice(0, 400)}` : '',
      'Preencha title, idea, narrativeFormat, briefing (brandOrTopic, audience, region, objective, pronunciation) e strategy (pillar, persona, funnel_stage, storyboardStrategy).',
    ]
      .filter(Boolean)
      .join('\n'),
    jsonSchema: PLANNING_M1_IDENTITY_JSON_SCHEMA,
    maxTokens: 700,
  });
  completedGroups += 1;

  const lockedTitle = String(m1.title || titleHint || idea.slice(0, 56)).trim();
  const lockedIdea = String(m1.idea || idea).trim();

  // ── ONDA 2: M2 (Lyra em Lotes de 15s), M3 (Prism com enum Top-6 RAG), M4 (Atlas) ──
  const runM2NarrationBatches = async (): Promise<Record<string, unknown>> => {
    const m2Spec = STAGE1_MICRO_GROUPS[1];
    if (skipPlan.m2Narration && userLockedSpecs?.fullNarration) {
      const manualNarration = userLockedSpecs.fullNarration.trim();
      emitSkippedUserLocked(m2Spec, `${countNarrationWords(manualNarration)} palavras travadas no Rascunho`);
      return {
        fullNarration: manualNarration,
        briefing: {
          mainMessage: manualNarration.slice(0, 200),
          ctaText: userLockedSpecs.ctaText || 'Saiba mais agora',
        },
        narration: {
          voice:
            (userLockedSpecs.ttsVoice && userLockedSpecs.ttsVoice !== 'automatico'
              ? userLockedSpecs.ttsVoice
              : brandDefaults.defaultVoice) || 'pt-BR-AntonioNeural',
          rate:
            (userLockedSpecs.ttsSpeed && userLockedSpecs.ttsSpeed !== 'automatico'
              ? userLockedSpecs.ttsSpeed
              : '1.0x'),
          tone:
            (userLockedSpecs.ttsTone && userLockedSpecs.ttsTone !== 'automatico'
              ? userLockedSpecs.ttsTone
              : narrationTone) || 'Natural e envolvente',
        },
        _narrationBatchesCount: 0,
      };
    }
    const batchCount = computeNarrationBatchCount(brandDefaults.durationSec);
    const wordsPerBatch = Math.round((brandDefaults.durationSec * 2.5) / batchCount);
    const actsByIndex = (i: number, total: number) => {
      if (total === 1) return 'Gancho + Problema + Solução + Prova + CTA';
      if (i === 0) return 'Bloco 1 (0–15s): Gancho forte + Erro/Dor real';
      if (i === total - 1) return `Bloco ${i + 1} (final): Prova prática + Chamada final (CTA)`;
      return `Bloco ${i + 1} (meio): Virada, método e exemplo prático inédito`;
    };

    const firstOut = await callSpecialistMicroGroup({
      spec: m2Spec,
      subLabel: `P1.2.1/${batchCount} · Narração Bloco 1 (0–15s)`,
      systemPrompt:
        'Marca: Vídeo Turbo. Você é a Diretora de Roteiro & Locução. Escreva em PT-BR humano e direto (~2.5 palavras/s). PROIBIDO mencionar nomes internos de agentes (como Lyra, Vex, Echo) no texto falado. Retorne APENAS JSON válido.',
      userPrompt: [
        `Título: "${lockedTitle}" | Ideia: "${lockedIdea}" | Marca: ${brandDisplayName}`,
        narrationTone ? `Tom desejado: ${narrationTone}` : '',
        `Este vídeo tem ${brandDefaults.durationSec}s divididos em ${batchCount} lote(s) de 15s.`,
        `Escreva agora APENAS o ${actsByIndex(0, batchCount)} com cerca de ${wordsPerBatch} palavras em PT-BR contínuo.`,
        `Preencha fullNarration, narration (voice, rate, tone) e briefing (mainMessage, ctaText).`,
      ]
        .filter(Boolean)
        .join('\n'),
      jsonSchema: PLANNING_M2_NARRATION_JSON_SCHEMA,
      maxTokens: 700,
    });

    let combinedNarration = String(firstOut.fullNarration || '').trim();

    for (let b = 1; b < batchCount; b++) {
      const prevTail = combinedNarration.slice(-280);
      const contSpec: Stage1MicroGroupSpec = {
        ...m2Spec,
        promptKind: 'narration_expand',
        specialtyTag: `plan_m2_narration_batch_${b + 1}`,
      };
      const contOut = await callSpecialistMicroGroup({
        spec: contSpec,
        subLabel: `P1.2.${b + 1}/${batchCount} · Continuação Narração (${b * 15}–${Math.min(brandDefaults.durationSec, (b + 1) * 15)}s)`,
        systemPrompt:
          'Marca: Vídeo Turbo. Escreva APENAS a continuação inédita em PT-BR natural sem repetir frases anteriores e sem mencionar nomes internos de agentes (como Lyra). Retorne APENAS JSON válido.',
        userPrompt: [
          `Título: "${lockedTitle}" | Ideia: "${lockedIdea}"`,
          `Foco obrigatório deste lote: ${actsByIndex(b, batchCount)} (~${wordsPerBatch} palavras inéditas).`,
          `Final já falado (continue diretamente daqui sem repetir): "${prevTail}"`,
          'Retorne {"continuation":"..."}',
        ].join('\n'),
        jsonSchema: NARRATION_CONTINUATION_JSON_SCHEMA,
        maxTokens: 512,
      });
      const piece = String(contOut.continuation || contOut.fullNarration || '').trim();
      if (piece) {
        combinedNarration = mergeNarrationContinuation(combinedNarration, piece);
      }
    }

    const maxWordsAllowed = Math.max(25, Math.round(brandDefaults.durationSec * 2.75));
    if (countNarrationWords(combinedNarration) > maxWordsAllowed) {
      combinedNarration = trimNarrationAtSentenceBoundary(combinedNarration, maxWordsAllowed);
    }

    return {
      ...firstOut,
      fullNarration: combinedNarration || lockedIdea,
      _narrationBatchesCount: batchCount,
    };
  };

  const runM3StyleLook = async (): Promise<Record<string, unknown>> => {
    const m3Spec = STAGE1_MICRO_GROUPS[2];
    if (skipPlan.m3StyleLook && userLockedSpecs) {
      const resolvedStyle =
        (userLockedSpecs.styleId && userLockedSpecs.styleId !== 'automatico'
          ? userLockedSpecs.styleId
          : requestedStyleId) || brandDefaults.styleIdFallback;
      const reason = userLockedSpecs.modelId
        ? `Modelo "${userLockedSpecs.modelId}" + Estilo "${resolvedStyle}"`
        : `Estilo "${resolvedStyle}"`;
      emitSkippedUserLocked(m3Spec, reason);
      return {
        styleId: resolvedStyle,
        modelId:
          userLockedSpecs.modelId && userLockedSpecs.modelId !== 'automatico'
            ? userLockedSpecs.modelId
            : null,
        captionThemeId: userLockedSpecs.captionThemeId || 'hormozi-pop',
        typography: userLockedSpecs.typography || 'Seguir o modelo',
        visual: {
          primaryColor: userLockedSpecs.primaryColor || brandDefaults.primaryColor,
          secondaryColor: userLockedSpecs.secondaryColor || brandDefaults.secondaryColor,
          sceneBg: userLockedSpecs.sceneBg || brandDefaults.sceneBg,
        },
      };
    }
    const dynamicStyleSchema: JsonSchemaObject = JSON.parse(
      JSON.stringify(PLANNING_M3_STYLE_LOOK_JSON_SCHEMA)
    );
    if (topStyleIds.length > 0) {
      const props = dynamicStyleSchema.properties as Record<string, Record<string, unknown>>;
      props.styleId = { type: 'string', enum: topStyleIds };
    }
    return callSpecialistMicroGroup({
      spec: m3Spec,
      systemPrompt:
        'Marca: Vídeo Turbo. Você é Prism (Diretor de Estilos & Tipografia). Escolha APENAS um styleId real da lista fornecida. Retorne APENAS JSON válido.',
      userPrompt: [
        `Título: "${lockedTitle}" | Ideia: "${lockedIdea}" | Paleta da marca: ${brandPaletteText}`,
        requestedStyleId ? `Preferência do usuário: ${requestedStyleId}` : '',
        `Estilos ativos disponíveis (Top-6):\n${topStyleLines}`,
        'Preencha styleId, modelId, captionThemeId, typography e visual (primaryColor, secondaryColor, sceneBg).',
      ]
        .filter(Boolean)
        .join('\n'),
      jsonSchema: dynamicStyleSchema,
      maxTokens: 512,
    });
  };

  const runM4FormatPacing = async (): Promise<Record<string, unknown>> => {
    const m4Spec = STAGE1_MICRO_GROUPS[3];
    if (skipPlan.m4FormatPacing && userLockedSpecs) {
      const dur = userLockedSpecs.durationSec || brandDefaults.durationSec;
      const ar = userLockedSpecs.aspectRatio || brandDefaults.aspectRatio;
      emitSkippedUserLocked(m4Spec, `${ar} · ${dur}s · ${userLockedSpecs.sceneDurationSec || brandDefaults.sceneDurationSec}s/cena`);
      return {
        format: {
          aspectRatio: ar,
          platform: userLockedSpecs.platform || 'Reels, TikTok e Shorts',
          fps: userLockedSpecs.fps || brandDefaults.fps || 30,
          durationSec: dur,
          sceneDurationSec: userLockedSpecs.sceneDurationSec || brandDefaults.sceneDurationSec,
          hookStyle: userLockedSpecs.hookStyle || 'Pergunta direta ao espectador',
          cutPacing: userLockedSpecs.cutPacing || 'Dinâmico',
        },
      };
    }
    return callSpecialistMicroGroup({
      spec: m4Spec,
      systemPrompt:
        'Marca: Vídeo Turbo. Você é Atlas (Arquiteto de Planos & Cadência). Retorne APENAS JSON válido.',
      userPrompt: [
        `Título: "${lockedTitle}" | Duração alvo: ${brandDefaults.durationSec}s | Cadência por cena: ${brandDefaults.sceneDurationSec}s | Proporção: ${brandDefaults.aspectRatio} | FPS: ${brandDefaults.fps}`,
        'Preencha format (aspectRatio, platform, fps, durationSec, sceneDurationSec, hookStyle, cutPacing).',
      ].join('\n'),
      jsonSchema: PLANNING_M4_FORMAT_PACING_JSON_SCHEMA,
      maxTokens: 400,
    });
  };

  let m2: Record<string, unknown>;
  let m3: Record<string, unknown>;
  let m4: Record<string, unknown>;
  if (isSequentialEdge) {
    m2 = await runM2NarrationBatches();
    completedGroups += 1;
    m3 = await runM3StyleLook();
    completedGroups += 1;
    m4 = await runM4FormatPacing();
    completedGroups += 1;
  } else {
    [m2, m3, m4] = await Promise.all([
      runM2NarrationBatches(),
      runM3StyleLook(),
      runM4FormatPacing(),
    ]);
    completedGroups += 3;
  }

  const narrationBatchesCount = Number(m2._narrationBatchesCount || computeNarrationBatchCount(brandDefaults.durationSec));
  const lockedStyleId = String(m3.styleId || brandDefaults.styleIdFallback).trim();
  const lockedNarration = String(m2.fullNarration || lockedIdea).trim();

  // ── ONDA 3: M5 (Kael · Motion & Visual) + M6 (Sonic · BGM & Ducking) ──
  const runM5Motion = async (): Promise<Record<string, unknown>> => {
    const m5Spec = STAGE1_MICRO_GROUPS[4];
    if (skipPlan.m5MotionRules && userLockedSpecs) {
      emitSkippedUserLocked(m5Spec, `Motion ${userLockedSpecs.motionIntensity} · ${(userLockedSpecs.transitions || []).length} transições`);
      return {
        format: {
          motionIntensity: userLockedSpecs.motionIntensity || 'Média',
          transitions: userLockedSpecs.transitions || ['Corte seco', 'Whip pan'],
          syncSubtitles: userLockedSpecs.syncSubtitles !== false,
          endCard: userLockedSpecs.endCard !== false,
        },
        visual: {
          imageType: userLockedSpecs.imageType || 'Foto realista de estúdio',
          heroAction: 'talk-gesture',
          allowPolymorphicCreativeSlots: userLockedSpecs.allowPolymorphicCreativeSlots !== false,
        },
      };
    }
    return callSpecialistMicroGroup({
      spec: m5Spec,
      systemPrompt:
        'Marca: Vídeo Turbo. Você é Kael (Diretor de Cena & Motion). Retorne APENAS JSON válido.',
      userPrompt: [
        `Título: "${lockedTitle}" | Estilo: ${lockedStyleId} | Narração: "${lockedNarration.slice(0, 260)}"`,
        'Preencha format (motionIntensity: Sutil|Média|Alta, transitions, syncSubtitles, endCard) e visual (imageType, heroAction, allowPolymorphicCreativeSlots).',
      ].join('\n'),
      jsonSchema: PLANNING_M5_MOTION_VISUAL_RULES_JSON_SCHEMA,
      maxTokens: 512,
    });
  };

  const runM6Audio = async (): Promise<Record<string, unknown>> => {
    const m6Spec = STAGE1_MICRO_GROUPS[5];
    if (skipPlan.m6AudioDesign && userLockedSpecs) {
      const noBgm = userLockedSpecs.includeBgm === false;
      emitSkippedUserLocked(m6Spec, noBgm ? 'Sem trilha BGM' : `Trilha "${userLockedSpecs.bgmTrackId}"`);
      return {
        audio: {
          includeBgm: !noBgm,
          bgmType: noBgm ? 'Sem Trilha (Apenas Voz + SFX)' : userLockedSpecs.bgmType || bgmType || 'Moderno',
          bgmStyle: noBgm ? 'none' : userLockedSpecs.bgmStyle || 'Editorial',
          bgmRoute: noBgm ? null : userLockedSpecs.bgmTrackId || null,
          sfxLevel: userLockedSpecs.sfxLevel || 'Equilibrado',
          bgmDucking: userLockedSpecs.bgmDucking || '-12 dB durante a fala',
        },
      };
    }
    const dynamicAudioSchema: JsonSchemaObject = JSON.parse(
      JSON.stringify(PLANNING_M6_AUDIO_DESIGN_JSON_SCHEMA)
    );
    if (bgmFavoriteIds.length > 0) {
      const audioProps = (
        (dynamicAudioSchema.properties as Record<string, Record<string, unknown>>).audio
          .properties as Record<string, Record<string, unknown>>
      );
      audioProps.bgmRoute = { type: ['string', 'null'], enum: [...bgmFavoriteIds, null] };
    }
    return callSpecialistMicroGroup({
      spec: m6Spec,
      systemPrompt:
        'Marca: Vídeo Turbo. Você é Sonic (Diretor de Design Sonoro). Selecione APENAS trilha BGM real (ZERO SFX em bgmRoute). Retorne APENAS JSON válido.',
      userPrompt: [
        `Título: "${lockedTitle}" | Clima/Tipo BGM: ${bgmType || 'Automático'} | Narração: "${lockedNarration.slice(0, 220)}"`,
        bgmFavoriteLines
          ? `Trilhas BGM Favoritas/Essenciais:\n${bgmFavoriteLines}`
          : 'Sem trilhas favoritas: retorne bgmRoute: null.',
        'Preencha audio (includeBgm, bgmType, bgmStyle, bgmRoute, sfxLevel, bgmDucking).',
      ].join('\n'),
      jsonSchema: dynamicAudioSchema,
      maxTokens: 450,
    });
  };

  let m5: Record<string, unknown>;
  let m6: Record<string, unknown>;
  if (isSequentialEdge) {
    m5 = await runM5Motion();
    completedGroups += 1;
    m6 = await runM6Audio();
    completedGroups += 1;
  } else {
    [m5, m6] = await Promise.all([runM5Motion(), runM6Audio()]);
    completedGroups += 2;
  }

  // ── ONDA 4: M7 (Nova · Ativos Globais Etapa 5) + M8 (Aegis · Social, Produção & Entrega) ──
  const runM7Assets = async (): Promise<Record<string, unknown>> => {
    const m7Spec = STAGE1_MICRO_GROUPS[6];
    if (skipPlan.m7GlobalAssets && userLockedSpecs?.plannedGlobalAssets) {
      const pga = userLockedSpecs.plannedGlobalAssets;
      emitSkippedUserLocked(
        m7Spec,
        `${pga.assets?.length || 0} novo(s) + ${pga.reusedAssets?.length || 0} biblioteca`
      );
      return {
        plannedGlobalAssets: pga,
        brandAssets: (userLockedSpecs.manifestAssets || []).map((a) => a.name).filter(Boolean),
        visual: {
          heroCharacterId: null,
          heroEnvironmentId: null,
        },
      };
    }
    const pinnedManifestLines = (userLockedSpecs?.manifestAssets || [])
      .slice(0, 10)
      .map((a) => `- ${a.name} (${a.storageUrl ? 'anexo da marca' : 'referência'})`)
      .join('\n');
    return callSpecialistMicroGroup({
      spec: m7Spec,
      systemPrompt:
        'Marca: Vídeo Turbo. Você é Nova (Curadora de Ativos Nobres). Planeje ativos globais por TIPO (environment, character, object, image, overlay, video) com prompts em inglês cinematográfico sem #HEX e sem texto na imagem. Nunca insira logomarca automaticamente. Retorne APENAS JSON válido.',
      userPrompt: [
        `Título: "${lockedTitle}" | Estilo: ${lockedStyleId} | Paleta: ${brandPaletteText}`,
        `Narração: "${lockedNarration.slice(0, 320)}"`,
        pinnedManifestLines ? `Mídias já anexadas manualmente pelo usuário no Rascunho (evite duplicar):\n${pinnedManifestLines}` : '',
        favoriteBrandCatalogLines
          ? `Biblioteca (APENAS Favoritos/Essenciais):\n${favoriteBrandCatalogLines}`
          : 'Biblioteca Favoritos/Essenciais vazia: retorne reusedAssets: [].',
        'Preencha plannedGlobalAssets (colorPaletteApplied, reusedAssets, assets), brandAssets e visual (heroCharacterId, heroEnvironmentId).',
      ]
        .filter(Boolean)
        .join('\n'),
      jsonSchema: PLANNING_M7_GLOBAL_ASSETS_JSON_SCHEMA,
      maxTokens: 1024,
    });
  };

  const runM8SocialDelivery = async (): Promise<Record<string, unknown>> => {
    const m8Spec = STAGE1_MICRO_GROUPS[7];
    return callSpecialistMicroGroup({
      spec: m8Spec,
      systemPrompt:
        'Marca: Vídeo Turbo. Você é Aegis (Operações, Social & QA). Gere 3 títulos, 3 descrições curtas, 3 longas e hashtags em PT-BR humano. Retorne APENAS JSON válido.',
      userPrompt: [
        `Título: "${lockedTitle}" | Ideia: "${lockedIdea}" | Narração: "${lockedNarration.slice(0, 260)}"`,
        'Preencha socialPublication (titleSuggestions[3], shortDescriptionSuggestions[3], longDescriptionSuggestions[3], hashtags), production (renderEngine, visualQa, extraNotes) e delivery (priority, outputFilename, scheduledFor).',
      ].join('\n'),
      jsonSchema: PLANNING_M8_SOCIAL_DELIVERY_QA_JSON_SCHEMA,
      maxTokens: 900,
    });
  };

  let m7: Record<string, unknown>;
  let m8: Record<string, unknown>;
  if (isSequentialEdge) {
    m7 = await runM7Assets();
    completedGroups += 1;
    m8 = await runM8SocialDelivery();
    completedGroups += 1;
  } else {
    [m7, m8] = await Promise.all([runM7Assets(), runM8SocialDelivery()]);
    completedGroups += 2;
  }

  // ── MERGE DETERMINÍSTICO (Vex · 0ms IA) ──
  onLog?.('[Vex] Executando Merge Determinístico (M1..M8 → PlanningGeneralOutput)...', {
    stage: 'stage1_merge',
    agentId: 'vturbo-core',
    agentCode: 'Vex',
  });
  const generalPlan = mergeStage1MicroPlans({
    m1,
    m2,
    m3,
    m4,
    m5,
    m6,
    m7,
    m8,
    brandDefaults,
  });

  // Precedência final determinística para qualquer campo explicitamente travado pelo usuário no Rascunho
  if (userLockedSpecs) {
    if (userLockedSpecs.styleId && userLockedSpecs.styleId !== 'automatico') {
      generalPlan.styleId = userLockedSpecs.styleId;
    }
    if (userLockedSpecs.modelId && userLockedSpecs.modelId !== 'automatico') {
      generalPlan.modelId = userLockedSpecs.modelId;
    }
    if (userLockedSpecs.captionThemeId) {
      generalPlan.captionThemeId = userLockedSpecs.captionThemeId;
    }
    if (userLockedSpecs.narrativeFormat) {
      generalPlan.narrativeFormat = userLockedSpecs.narrativeFormat;
    }
    if (userLockedSpecs.typography && userLockedSpecs.typography !== 'Seguir o modelo') {
      generalPlan.typography = userLockedSpecs.typography;
    }
    const brief = (generalPlan.briefing || {}) as Record<string, unknown>;
    if (userLockedSpecs.audience) brief.audience = userLockedSpecs.audience;
    if (userLockedSpecs.region) brief.region = userLockedSpecs.region;
    if (userLockedSpecs.objective && userLockedSpecs.objective !== 'automatico') {
      brief.objective = userLockedSpecs.objective;
    }
    if (userLockedSpecs.ctaText) brief.ctaText = userLockedSpecs.ctaText;
    generalPlan.briefing = brief;

    const narr = (generalPlan.narration || {}) as Record<string, unknown>;
    if (userLockedSpecs.ttsVoice && userLockedSpecs.ttsVoice !== 'automatico') {
      narr.voice = userLockedSpecs.ttsVoice;
    }
    if (userLockedSpecs.ttsSpeed && userLockedSpecs.ttsSpeed !== 'automatico') {
      narr.rate = userLockedSpecs.ttsSpeed;
    }
    if (userLockedSpecs.ttsTone && userLockedSpecs.ttsTone !== 'automatico') {
      narr.tone = userLockedSpecs.ttsTone;
    }
    generalPlan.narration = narr;

    const strat = (generalPlan.strategy || {}) as Record<string, unknown>;
    if (userLockedSpecs.strategy?.pillar) strat.pillar = userLockedSpecs.strategy.pillar;
    if (userLockedSpecs.strategy?.persona) strat.persona = userLockedSpecs.strategy.persona;
    if (userLockedSpecs.strategy?.funnel_stage) strat.funnel_stage = userLockedSpecs.strategy.funnel_stage;
    generalPlan.strategy = strat;
  }

  return {
    generalPlan,
    modelUsed: lastModelUsed,
    inputTokens: totalIn,
    outputTokens: totalOut,
    cachedTokens: totalCached,
    gpuSeconds: totalGpu,
    narrationBatchesCount,
    completedGroups,
    skippedGroups,
  };
}
