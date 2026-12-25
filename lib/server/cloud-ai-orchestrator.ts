import { formatCompactEffectsForPrompt } from '@/lib/compact-effects-index';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import { getPromptTemplateOverride } from '@/lib/server/prompt-templates-store';
import { buildUniversalPrompt } from '@/lib/prompts/universal-prompt-engine';
import {
  formatCompactAnimatedTextsForPrompt,
  type AnimatedTextLayer,
  type CaptionThemeId,
} from '@/lib/animated-text';
import {
  formatCompactCharactersForPrompt,
  formatCompactObjectsForPrompt,
  formatCompactWorldsForPrompt,
  type CameraMoveKind,
  type CharacterActionKind,
} from '@/lib/procedural-world';
import {
  EFFECT_NATURAL_DURATION,
  type SceneCharacterBinding,
  type ScenePropBinding,
  type VideoNarrativeFormat,
} from '@/lib/video-models';
import {
  formatMotionCraftPromptBlock,
  normalizeSceneTransitionId,
  pickSmartSceneTransition,
  type SceneTransitionId,
} from '@/lib/studio-2d/motion-transitions';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  fetchAiIntegrationsConfig,
  resolveDefaultAiModel,
} from '@/lib/ai-telemetry/modelResolver';
import {
  resolveAiProviderTarget,
  type ResolvedProviderTarget,
} from '@/lib/server/ai-provider-router';
import { callUnifiedLlmJson } from '@/lib/server/oss-llm-client';
import {
  STAGE1_GENERAL_PLAN_JSON_SCHEMA,
  STAGE4_ENRICHMENT_JSON_SCHEMA,
  type JsonSchemaObject,
} from '@/lib/prompts/schemas/planning-schemas';
import type { AiProviderProfile } from '@/types/ai';

export interface CloudAiSceneResult {
  sceneIndex: number;
  act: 'hook' | 'tension' | 'demo' | 'proof' | 'climax' | 'cta';
  effectId: string;
  durationSec: number;
  spoken: string;
  transitionIn?: SceneTransitionId;
  transitionDurationSec?: number;
  transitionAccentWord?: string;
  variablesOverride: Record<string, string | string[]>;
  slotAssignments: Record<string, string>;
  extendedItems?: string[];
  worldId?: string;
  cameraMove?: CameraMoveKind;
  characterBindings?: SceneCharacterBinding[];
  propBindings?: ScenePropBinding[];
  animatedTextLayers?: AnimatedTextLayer[];
  proceduralAction?: CharacterActionKind;
}

export interface CloudAiBlueprintResult {
  ok: boolean;
  modelUsed: string;
  bgmRoute: string | null;
  captionThemeId?: CaptionThemeId;
  narrativeFormat?: VideoNarrativeFormat;
  fullNarration: string;
  scenes: CloudAiSceneResult[];
  tokensUsed?: number;
  inputTokens?: number;
  outputTokens?: number;
  error?: string;
}

const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

async function callGeminiJson(
  prompt: string,
  feature: string,
  explicitModel?: string
) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no ambiente (.env.local).');
  }

  let model = explicitModel || DEFAULT_GEMINI_MODEL;
  if (!explicitModel) {
    try {
      const cfg = await fetchAiIntegrationsConfig();
      model = resolveDefaultAiModel(cfg, 'gemini', 'video', DEFAULT_GEMINI_MODEL);
    } catch {
      model = DEFAULT_GEMINI_MODEL;
    }
  }

  const startedAt = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;
  let thinkingTokens = 0;
  let cachedTokens = 0;
  let totalTokens = 0;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 240)}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const usage = data?.usageMetadata || {};
    inputTokens = Number(usage.promptTokenCount || 0);
    outputTokens = Number(usage.candidatesTokenCount || 0);
    thinkingTokens = Number(usage.thoughtsTokenCount || 0);
    cachedTokens = Number(usage.cachedContentTokenCount || 0);
    totalTokens = Number(usage.totalTokenCount || inputTokens + outputTokens + thinkingTokens);

    const parsed = JSON.parse(text);

    await recordAiUsage({
      provider: 'gemini',
      model,
      category: 'video',
      feature,
      mode: 'standard',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: inputTokens,
        output: outputTokens,
        thinking: thinkingTokens,
        cached: cachedTokens,
        total: totalTokens,
      },
      inputSummary: prompt.slice(0, 240),
      outputSummary: text.slice(0, 240),
      inputPayload: { prompt },
      outputPayload: parsed,
    });

    return {
      parsed,
      inputTokens,
      outputTokens,
      totalTokens,
      modelUsed: model,
    };
  } catch (err) {
    await recordAiUsage({
      provider: 'gemini',
      model,
      category: 'video',
      feature,
      mode: 'standard',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: inputTokens,
        output: outputTokens,
        thinking: thinkingTokens,
        cached: cachedTokens,
        total: totalTokens,
      },
      inputSummary: prompt.slice(0, 240),
      outputSummary: 'Erro na execução Gemini',
      inputPayload: { prompt },
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

async function callCloudOrchestratorJson(params: {
  prompt: string;
  feature: string;
  explicitModel?: string;
  target?: ResolvedProviderTarget | null;
  jsonSchema?: JsonSchemaObject;
  schemaName?: string;
  workerStage?: 'llm_planning' | 'llm_enrichment';
  triggeredBy?: string;
}) {
  if (params.target && params.target.llmKind === 'oss_openai_compat') {
    const res = await callUnifiedLlmJson({
      target: params.target,
      prompt: params.prompt,
      modelOverride: params.explicitModel,
      maxNewTokens: 2048,
      jsonSchema: params.jsonSchema,
      schemaName: params.schemaName,
      telemetry: {
        record: true,
        feature: params.feature,
        category: 'video',
        workerStage: params.workerStage || 'llm_planning',
        triggeredBy: params.triggeredBy,
      },
    });
    return {
      parsed: res.parsedJson || {},
      inputTokens: res.usage.promptTokens,
      outputTokens: res.usage.completionTokens,
      totalTokens: res.usage.totalTokens,
      modelUsed: res.modelUsed,
    };
  }
  return callGeminiJson(params.prompt, params.feature, params.explicitModel);
}

/**
 * Orquestrador IA na Nuvem v5.0:
 * Executa Etapa 2 (Roteiro + BGM + Modelo Efêmero) e Etapa 4 (Enriquecimento + Extensão Dinâmica em micro-lotes de 3 cenas)
 * usando o MESMO contrato de `scenes_queue.json` do motor local.
 */
export async function runCloudAiPlanningAndEnrichment(params: {
  brandName: string;
  ttsPronunciation?: string;
  title: string;
  idea: string;
  styleId: string;
  durationSec: number;
  sceneDurationSec?: number;
  bgmRoutes?: string[];
  brandAssetRoutes?: string[];
  providerProfile?: AiProviderProfile;
  uid?: string;
  isAdmin?: boolean;
  llmModel?: string;
}): Promise<CloudAiBlueprintResult> {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  const hasOssConfigured = Boolean(
    process.env.OSS_LLM_BASE_URL || process.env.AI_MEDIA_WORKER_URL || process.env.AI_GPU_WORKER_URL
  );
  let ossTarget: ResolvedProviderTarget | null = null;
  if (params.providerProfile === 'self_hosted_oss' || (!hasGeminiKey && hasOssConfigured)) {
    ossTarget = await resolveAiProviderTarget({
      profile: 'self_hosted_oss',
      uid: params.uid || 'system',
      isAdmin: Boolean(params.isAdmin),
      allowOssFallback: true,
    });
  } else if (params.providerProfile === 'gemini_byok' && params.uid) {
    const resolved = await resolveAiProviderTarget({
      profile: 'gemini_byok',
      uid: params.uid,
      isAdmin: Boolean(params.isAdmin),
      allowOssFallback: true,
    });
    if (resolved.llmKind === 'oss_openai_compat') {
      ossTarget = resolved;
    }
  }
  // 100% Cloud-First: Snapshot vivo do Firestore + Overrides manuais do Prompt Studio ADM
  const [snapshot, planningOverride, enrichOverride] = await Promise.all([
    getLiveCloudCatalogSnapshot(),
    getPromptTemplateOverride('planning'),
    getPromptTemplateOverride('scene_enrichment'),
  ]);

  // Chamada 1: Etapa 2 — Prompt Universal de Planejamento (idêntico à Colagem Manual!)
  const { prompt: stage2Prompt } = buildUniversalPrompt({
    kind: 'planning',
    params: {
      brandName: params.brandName,
      ttsPronunciation: params.ttsPronunciation,
      title: params.title,
      idea: params.idea,
      styleId: params.styleId,
      durationSec: params.durationSec,
      sceneDurationSec: params.sceneDurationSec,
      bgmRoutes: params.bgmRoutes,
      brandAssetRoutes: params.brandAssetRoutes,
    },
    snapshot,
    override: planningOverride,
  });

  const s2 = await callCloudOrchestratorJson({
    prompt: stage2Prompt,
    feature: 'cloud_ai_stage2_blueprint',
    explicitModel: params.llmModel,
    target: ossTarget,
    jsonSchema: STAGE1_GENERAL_PLAN_JSON_SCHEMA,
    schemaName: 'planning_general',
    workerStage: 'llm_planning',
    triggeredBy: params.uid,
  });
  const rawScenes: Array<{
    sceneIndex?: number;
    act?: string;
    effectId?: string;
    worldId?: string;
    cameraMove?: CameraMoveKind;
    transitionIn?: string;
    transitionDurationSec?: number;
    transitionAccentWord?: string;
    spoken?: string;
  }> = Array.isArray(s2.parsed?.scenes) ? s2.parsed.scenes : [];

  let totalIn = s2.inputTokens;
  let totalOut = s2.outputTokens;
  let totalTok = s2.totalTokens;

  // Chamada 2+: Etapa 4 — Enriquecimento + Extensão Dinâmica em Micro-Lotes de 3 Cenas
  const enrichedScenes: CloudAiSceneResult[] = [];
  for (let start = 0; start < rawScenes.length; start += 3) {
    const batch = rawScenes.slice(start, start + 3);
    const stage4Prompt = `Você é o Diretor de Arte do Visual Studio v5.0 (Etapa 4 — Micro-Lote).
Enriqueça as variáveis e o plano de mídia das cenas abaixo com COERÊNCIA TOTAL à fala.
MÍDIAS PRIVADAS DA MARCA (rotas): ${JSON.stringify(params.brandAssetRoutes || [])}

CENAS DO LOTE:
${JSON.stringify(batch, null, 2)}

REGRAS:
1. headline <= 28 chars, subtitle <= 48 chars, kpiValue <= 12 chars.
2. Se a fala citar mais de 3 itens, preencha extendedItems[] para extensão dinâmica do efeito.
3. Em slotAssignments, use "brandRoute:<path>" ou "publicSearch:<query_em_ingles_fotografica>" para o slot "hero" (e "sticker" se aplicável).
4. Opcionalmente, adicione animatedTextLayers[] (kind: caption|headline|description|topic|code-block|checklist-block; enterFx: mask-reveal|split-blur|pop-spring|slide-up|blur-in|typewriter|stamp-hit|word-cascade; sync: speech-word|sfx-cue|fixed) e proceduralAction (idle-breathe|walk-cycle|wave-hand|point-to-target|talk-gesture|jump-celebrate) para palcos 2D/3D.
5. Se criar \`html_gsap\` em \`slotAssignments\`, use easing real (\`expo.out\`/\`power4.inOut\`), motion blur em trocas rápidas e micro-movimento contínuo (zero tela congelada).

Retorne APENAS JSON:
{
  "enriched": [
    {
      "sceneIndex": 1,
      "variablesOverride": { "headline": "...", "subtitle": "...", "items": ["..."] },
      "slotAssignments": { "hero": "publicSearch:..." },
      "extendedItems": [],
      "animatedTextLayers": [],
      "proceduralAction": "talk-gesture"
    }
  ]
}`;
    const s4 = await callCloudOrchestratorJson({
      prompt: stage4Prompt,
      feature: `cloud_ai_stage4_batch_${start + 1}`,
      explicitModel: params.llmModel,
      target: ossTarget,
      jsonSchema: STAGE4_ENRICHMENT_JSON_SCHEMA,
      schemaName: 'stage4_enrichment',
      workerStage: 'llm_enrichment',
      triggeredBy: params.uid,
    });
    totalIn += s4.inputTokens;
    totalOut += s4.outputTokens;
    totalTok += s4.totalTokens;
    const enrichedArr = Array.isArray(s4.parsed?.enriched) ? s4.parsed.enriched : [];

    batch.forEach((sc, idx) => {
      const e = enrichedArr[idx] || {};
      const effId = String(sc.effectId || 'cover-star');
      const globalIdx = start + idx;
      const prevScene = enrichedScenes[globalIdx - 1];
      const smartTr = pickSmartSceneTransition({
        sceneIndex: globalIdx,
        act: sc.act,
        prevAct: prevScene?.act,
        narrativeFormat: s2.parsed?.narrativeFormat,
        explicitTransition: normalizeSceneTransitionId(sc.transitionIn),
        prevTransition: prevScene?.transitionIn,
      });
      enrichedScenes.push({
        sceneIndex: globalIdx + 1,
        act: (sc.act as CloudAiSceneResult['act']) || 'demo',
        effectId: effId,
        durationSec: EFFECT_NATURAL_DURATION[effId] || 4.0,
        spoken: String(sc.spoken || ''),
        transitionIn: smartTr.id,
        transitionDurationSec:
          typeof sc.transitionDurationSec === 'number' && sc.transitionDurationSec >= 0.25 && sc.transitionDurationSec <= 0.85
            ? sc.transitionDurationSec
            : smartTr.durationSec,
        transitionAccentWord:
          typeof sc.transitionAccentWord === 'string' && sc.transitionAccentWord.trim()
            ? sc.transitionAccentWord.trim().slice(0, 14)
            : undefined,
        variablesOverride: (e.variablesOverride && typeof e.variablesOverride === 'object' ? e.variablesOverride : {}) as Record<string, string | string[]>,
        slotAssignments: (e.slotAssignments && typeof e.slotAssignments === 'object' ? e.slotAssignments : {}) as Record<string, string>,
        extendedItems: Array.isArray(e.extendedItems) ? e.extendedItems : undefined,
        worldId: sc.worldId || (typeof e.worldId === 'string' ? e.worldId : undefined),
        cameraMove: sc.cameraMove || (typeof e.cameraMove === 'string' ? (e.cameraMove as CameraMoveKind) : undefined),
        characterBindings: Array.isArray(e.characterBindings) ? (e.characterBindings as SceneCharacterBinding[]) : undefined,
        propBindings: Array.isArray(e.propBindings) ? (e.propBindings as ScenePropBinding[]) : undefined,
        animatedTextLayers: Array.isArray(e.animatedTextLayers) ? (e.animatedTextLayers as AnimatedTextLayer[]) : undefined,
        proceduralAction: typeof e.proceduralAction === 'string' ? (e.proceduralAction as CharacterActionKind) : undefined,
      });
    });
  }

  return {
    ok: true,
    modelUsed: s2.modelUsed,
    bgmRoute: s2.parsed?.bgmRoute || (params.bgmRoutes && params.bgmRoutes[0]) || null,
    captionThemeId: (s2.parsed?.captionThemeId as CaptionThemeId) || 'hormozi-pop',
    narrativeFormat: (s2.parsed?.narrativeFormat as VideoNarrativeFormat) || 'viral-short',
    fullNarration: String(s2.parsed?.fullNarration || enrichedScenes.map((s) => s.spoken).join(' ')),
    scenes: enrichedScenes,
    inputTokens: totalIn,
    outputTokens: totalOut,
    tokensUsed: totalTok,
  };
}
