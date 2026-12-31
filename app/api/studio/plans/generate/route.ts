import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { resolveAiProviderTarget, type ResolvedProviderTarget } from '@/lib/server/ai-provider-router';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import { getPromptTemplateOverride } from '@/lib/server/prompt-templates-store';
import { buildUniversalPrompt, PROMPT_KIND_REGISTRY } from '@/lib/prompts/universal-prompt-engine';
import { hexToDiffusionColorName } from '@/lib/prompts/generation-envelope';
import { extractEffectVariableSchema } from '@/lib/studio-2d/effect-variable-schema';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { getVisualStyleById } from '@/lib/visual-styles';
import {
  NARRATION_CONTINUATION_JSON_SCHEMA,
  STAGE1_GENERAL_PLAN_JSON_SCHEMA,
  STAGE2_SCENES_BATCH_JSON_SCHEMA,
  type JsonSchemaObject,
} from '@/lib/prompts/schemas/planning-schemas';
import { callUnifiedLlmJson, safeParseJsonObject } from '@/lib/server/oss-llm-client';
import {
  countNarrationWords,
  detectNarrationRepetition,
  isTruncatedFragment,
  mergeNarrationContinuation,
  trimNarrationAtSentenceBoundary,
} from '@/lib/server/narration-guard';
import {
  clampHeadlineText,
  enforceNoConsecutiveEffectRepeats,
  pruneSnapshotForPrompt,
  runWithConcurrency,
} from '@/lib/server/orchestration-utils';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { recordTrainingSample } from '@/lib/ai-telemetry/training-dataset';
import {
  computeNarrationBatchCount,
  runStage1MicroOrchestrator,
} from '@/lib/planning/stage1-micro-orchestrator';
import { getAiEngineCacheState } from '@/lib/server/ai-engine-cache';
import type { EdgeReasoningLevel } from '@/lib/ai/vturbo-core-types';
import type { AiProviderProfile } from '@/types/ai';

export const dynamic = 'force-dynamic';
export const maxDuration = 3600;

function splitNarrationIntoSceneSlices(fullNarration: string, sceneCount: number): string[] {
  const clean = String(fullNarration || '').replace(/\s+/g, ' ').trim();
  if (!clean || sceneCount <= 0) return Array.from({ length: Math.max(0, sceneCount) }, () => '');
  const words = clean.split(' ');
  const slices: string[] = [];
  for (let i = 0; i < sceneCount; i++) {
    const start = Math.floor((i * words.length) / sceneCount);
    const end = Math.floor(((i + 1) * words.length) / sceneCount);
    slices.push(words.slice(start, Math.max(start, end)).join(' ').trim());
  }
  return slices;
}

function isFavoriteOrEssentialBrandAsset(data: Record<string, unknown>): boolean {
  if (!data || typeof data !== 'object') return false;
  if (data.isFavorite === true || data.favorite === true) return true;
  if (data.isEssential === true || data.essential === true) return true;
  const pri = String(data.priority || data.tier || data.importance || '').toLowerCase();
  if (pri === 'essential' || pri === 'essencial' || pri === 'favorite' || pri === 'favorito') {
    return true;
  }
  const tags = Array.isArray(data.tags) ? data.tags.map((t) => String(t).toLowerCase()) : [];
  return tags.some((t) => t === 'favorito' || t === 'favorite' || t === 'essencial' || t === 'essential');
}

function isPlaceholderLabelOrPrompt(s: string): boolean {
  const t = String(s || '').trim();
  return (
    !t ||
    t.length < 3 ||
    /<[A-Z_]+>|^\.\.\.$|^(name|label|title|prompt|asset|ativo|string|str)$/i.test(t) ||
    /resumo das alterações/i.test(t) ||
    /\b(word english|english (background|hero) prompt|mandatory elements|tied to spoken|exact focal subject|brand color names|zero hex\/text|nome pt-br|título curto da cena|direção visual concreta)\b/i.test(t)
  );
}

async function callLlmJson(args: {
  prompt: string;
  systemPrompt?: string;
  target: ResolvedProviderTarget;
  modelOverride?: string;
  maxNewTokens: number;
  temperature?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  jsonSchema?: JsonSchemaObject;
  schemaName?: string;
  attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
  jobContext?: Record<string, unknown>;
  prefixCacheHash?: string;
  promptKind?: string;
  reasoningLevel?: EdgeReasoningLevel;
  onEdgeStatusChange?: (
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'expired',
    data: Record<string, unknown>
  ) => void;
}): Promise<{
  rawText: string;
  usage?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    cachedTokenCount?: number;
    totalTokenCount?: number;
  };
  modelUsed: string;
  gpuSeconds: number;
}> {
  const res = await callUnifiedLlmJson({
    target: args.target,
    prompt: args.prompt,
    systemPrompt: args.systemPrompt,
    modelOverride: args.modelOverride,
    maxNewTokens: args.maxNewTokens,
    jsonSchema: args.jsonSchema,
    schemaName: args.schemaName,
    attachments: args.attachments,
    jobContext: args.jobContext,
    prefixCacheHash: args.prefixCacheHash,
    promptKind: args.promptKind,
    reasoningLevel: args.reasoningLevel,
    onEdgeStatusChange: args.onEdgeStatusChange,
    edgeTaskType: 'plan',
    edgeSubType: 'plan_architect',
    edgeResponseFormat: 'json',
    temperature: args.temperature ?? (args.target.llmKind === 'gemini' ? 0.9 : 0.35),
    frequencyPenalty: args.frequencyPenalty,
    presencePenalty: args.presencePenalty,
  });

  return {
    rawText: res.rawText,
    usage: {
      promptTokenCount: res.usage.promptTokens,
      candidatesTokenCount: res.usage.completionTokens,
      cachedTokenCount: res.usage.cachedTokens,
      totalTokenCount: res.usage.totalTokens,
    },
    modelUsed: res.modelUsed,
    gpuSeconds: res.gpuSeconds,
  };
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = (await req.json()) as {
      uid?: string;
      brandId?: string;
      planId?: string;
      sourceCollection?: 'plans' | 'scheduled_jobs';
      promptText?: string;
      title?: string;
      idea?: string;
      objective?: string;
      styleId?: string;
      modelId?: string;
      selectedEffectIds?: string[];
      durationSec?: number;
      sceneDurationSec?: number;
      minScenes?: number;
      aspectRatio?: string;
      fps?: number;
      includeBgm?: boolean;
      narrationTone?: string;
      bgmType?: string;
      streamProgress?: boolean;
      testConfig?: { count?: number; pillars?: string[] };
      providerProfile?: AiProviderProfile;
      llmModel?: string;
      reasoningLevel?: EdgeReasoningLevel;
      isAdmin?: boolean;
      onlyScenes?: boolean;
      fullNarration?: string;
      storyboardStrategy?: string;
      attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    const idea = String(body.idea || body.title || '').trim();
    const providerProfile: AiProviderProfile = body.providerProfile || 'self_hosted_oss';

    if (!uid || !brandId || (!idea && !body.promptText)) {
      return NextResponse.json(
        { error: 'uid, brandId e ideia/promptText são obrigatórios.' },
        { status: 400 }
      );
    }

    type GenerationLogStage =
      | 'init'
      | 'stage1'
      | 'narration_expand'
      | 'stage2_init'
      | 'stage2_batch'
      | 'saving'
      | 'done'
      | 'error';

    interface GenerationLogEntry {
      seq: number;
      atIso: string;
      elapsedSec: number;
      stage: GenerationLogStage;
      message: string;
      batchIndex?: number;
      batchTotal?: number;
      sceneRange?: string;
    }

    const logColName = body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans';
    const livePlanDocRef =
      body.planId && body.uid && body.brandId
        ? adminDb
            .collection('users')
            .doc(String(body.uid))
            .collection('brands')
            .doc(String(body.brandId))
            .collection(logColName)
            .doc(String(body.planId))
        : null;

    let currentStageLabel = 'Conectando ao motor de IA...';
    let completedBatchCount = 0;
    let totalBatchCount = 0;

    const executeGeneration = async (emit?: (evt: Record<string, unknown>) => void) => {
    const generationLogs: GenerationLogEntry[] = [];
    let logSeq = 0;
    let logWriteChain: Promise<void> = Promise.resolve();

    const enqueueLogsFlush = () => {
      if (!livePlanDocRef) return;
      const snapshotLogs = [...generationLogs];
      logWriteChain = logWriteChain
        .then(() =>
          livePlanDocRef.set(
            {
              generationStatus: 'generating',
              generationLogs: snapshotLogs,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          )
        )
        .then(() => undefined)
        .catch(() => undefined);
    };

    const logStep = (
      msg: string,
      meta?: {
        stage?: GenerationLogStage;
        batchIndex?: number;
        batchTotal?: number;
        sceneRange?: string;
      }
    ) => {
      logSeq += 1;
      const elapsedSec = Number(((Date.now() - startedAt) / 1000).toFixed(1));
      const stage: GenerationLogStage = meta?.stage || 'init';
      currentStageLabel = msg;
      const entry: GenerationLogEntry = {
        seq: logSeq,
        atIso: new Date().toISOString(),
        elapsedSec,
        stage,
        message: msg,
        ...(meta?.batchIndex !== undefined ? { batchIndex: meta.batchIndex } : {}),
        ...(meta?.batchTotal !== undefined ? { batchTotal: meta.batchTotal } : {}),
        ...(meta?.sceneRange ? { sceneRange: meta.sceneRange } : {}),
      };
      generationLogs.push(entry);
      emit?.({
        type: 'progress',
        seq: entry.seq,
        elapsedSec: entry.elapsedSec,
        stage: entry.stage,
        text: entry.message,
        ...(entry.batchIndex !== undefined ? { batchIndex: entry.batchIndex } : {}),
        ...(entry.batchTotal !== undefined ? { batchTotal: entry.batchTotal } : {}),
        ...(entry.sceneRange ? { sceneRange: entry.sceneRange } : {}),
      });
      enqueueLogsFlush();
    };
    logStep('Conectando ao motor de IA e carregando catálogo vivo da plataforma...', { stage: 'init' });

    const target = await resolveAiProviderTarget({
      profile: providerProfile,
      uid,
      isAdmin: Boolean(body.isAdmin),
      allowOssFallback: false,
    });

    const targetDurationSec = Math.max(5, Number(body.durationSec || 30));
    const minNarrationWords = Math.max(12, Math.round(targetDurationSec * 2.3));
    const maxNarrationWords = Math.max(20, Math.round(targetDurationSec * 2.7));
    const targetSceneSec = Math.max(1, Number(body.sceneDurationSec || 5));
    const requestedMinScenes = Math.max(0, Math.min(90, Number(body.minScenes) || 0));
    const minSceneCount = Math.max(
      1,
      Math.min(90, Math.max(Math.round(targetDurationSec / targetSceneSec), requestedMinScenes))
    );
    const normalizedAspect: '9:16' | '16:9' | '1:1' =
      body.aspectRatio?.includes('16:9')
        ? '16:9'
        : body.aspectRatio?.includes('1:1')
          ? '1:1'
          : '9:16';

    // Carrega catálogo vivo + overrides + paleta da marca + ativos Favoritos/Essenciais em paralelo
    const [snapshot, stage1Override, stage2Override, brandDocSnap, brandAssetsSnap] = await Promise.all([
      getLiveCloudCatalogSnapshot(),
      getPromptTemplateOverride('planning'),
      getPromptTemplateOverride('planning_scenes_batch'),
      uid && brandId
        ? adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get().catch(() => null)
        : Promise.resolve(null),
      uid && brandId
        ? adminDb
            .collection('users')
            .doc(uid)
            .collection('brands')
            .doc(brandId)
            .collection('assets')
            .limit(40)
            .get()
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    const brandData = (brandDocSnap?.exists ? brandDocSnap.data() : {}) as Record<string, unknown>;
    const brandPal = (brandData.palette || brandData.colors || {}) as Record<string, unknown>;
    const brandDisplayName = String(brandData.name || brandId || 'Marca Ativa');
    const brandColorHexes = [
      String(brandData.primaryColor || brandPal.primary || ''),
      String(brandData.accentColor || brandData.secondaryColor || brandPal.accent || brandPal.secondary || ''),
      String(brandData.backgroundColor || brandPal.background || ''),
    ].filter(Boolean);
    const brandPaletteText =
      brandColorHexes.length > 0
        ? brandColorHexes.map((hex) => `${hexToDiffusionColorName(hex) || hex} (${hex})`).join(', ')
        : 'deep obsidian black (#040406) and warm metallic gold (#D4AF37)';

    const favoriteBrandCatalog = new Map<
      string,
      { id: string; name: string; kind: string; url: string; aspectRatio: string; orientation: string }
    >();
    if (brandAssetsSnap) {
      for (const docSnap of brandAssetsSnap.docs) {
        const dt = (docSnap.data() || {}) as Record<string, unknown>;
        if (dt.reusable === false || dt.isThumbnail === true) continue;
        if (!isFavoriteOrEssentialBrandAsset(dt)) continue;
        if (dt.corruptedLegacyProceduralImage === true) continue;
        const bKind = String(dt.kind || dt.category || 'image').toLowerCase();
        const bName = String(dt.name || docSnap.id).trim();
        const bUrl = String(dt.mediaUrl || dt.url || '').trim();
        if (/<[^>]+>/.test(bKind) || /<[^>]+>/.test(bName) || /thumb/i.test(bName)) continue;
        favoriteBrandCatalog.set(docSnap.id, {
          id: docSnap.id,
          name: bName,
          kind: bKind,
          url: bUrl,
          aspectRatio: String(dt.aspectRatio || '9:16'),
          orientation: String(dt.orientation || 'portrait'),
        });
      }
    }
    const favoriteBrandCatalogLines = Array.from(favoriteBrandCatalog.values())
      .map((b) => `- assetId="${b.id}" | kind=${b.kind} | nome="${b.name}"${b.url ? ` | url=${b.url}` : ''}`)
      .join('\n');

    const resolveStyleConceptText = async (stId: string): Promise<string> => {
      const sanitizeStyleForStage = (raw: string) =>
        raw
          .replace(/\b(?:swiss\s+international\s+typographic\s+modernist\s+(?:poster\s+)?design|typographic\s+modernist\s+poster\s+design|strict\s+mathematical\s+grid|poster\s+design|off-white\s+paper|estilo\s+internacional\s+su[ií][çc]o\s*\/?\s*bauhaus[^.]*\.?)\b/gi, 'modernist high-contrast architectural studio aesthetic')
          .replace(/\s*,\s*,+/g, ', ')
          .replace(/\s+/g, ' ')
          .trim();
      if (!stId || stId === 'automatico') return 'clean studio editorial aesthetic, expressive lighting';
      try {
        const stSnap = await adminDb.collection('styles').doc(stId).get();
        if (stSnap.exists) {
          const sd = (stSnap.data() || {}) as Record<string, unknown>;
          const aiDir = (sd.aiDirectives || {}) as Record<string, unknown>;
          const txt = sanitizeStyleForStage(
            [
              String(aiDir.imagePromptPrefix || '').trim(),
              String(aiDir.lightingDirective || '').trim(),
            ]
              .filter(Boolean)
              .join(', ')
          );
          if (txt) return txt;
        }
      } catch {
        // fallback builtin
      }
      const bStyle = getVisualStyleById(stId);
      return (
        sanitizeStyleForStage([bStyle?.aiDirectives?.imagePromptPrefix].filter(Boolean).join(', ')) ||
        'clean studio editorial aesthetic, expressive lighting'
      );
    };
    const requestedStyleConcept = await resolveStyleConceptText(String(body.styleId || ''));

    // =========================================================================
    // ETAPA 1 (FIXA · kind: 'planning') — Pula quando onlyScenes === true
    // =========================================================================
    let stage1BuiltPrompt = body.promptText || '';
    let stage1CallModel = String(body.llmModel || target.llmModel || 'qwen3-coder');
    let stage1InputTokens = 0;
    let stage1OutputTokens = 0;
    let stage1CachedTokens = 0;
    let totalGpuSeconds = 0;
    let generalPlan: Record<string, unknown> = {};

    if (body.onlyScenes) {
      generalPlan = {
        title: body.title || idea.slice(0, 60) || 'Planejamento IA',
        styleId: body.styleId && body.styleId !== 'automatico' ? body.styleId : 'flat-vector',
        fullNarration: body.fullNarration || idea,
        strategy: {
          storyboardStrategy: body.storyboardStrategy || 'Ritmo dinâmico e progressivo',
        },
      };
    } else {
      // Fonte Única da Verdade: compila 100% pelo Prompt Studio (`planning`),
      // com 100% dos Estilos Ativos congelados em `systemPrompt` para Prefix Cache na GPU.
      const stage1Density =
        stage1Override?.promptDensity ||
        (target.llmKind === 'oss_openai_compat' || target.llmKind === 'vturbo_core'
          ? 'compact'
          : 'standard');
      const stage1Built = buildUniversalPrompt({
        kind: 'planning',
        snapshot,
        override: stage1Override,
        params: {
          uid,
          brandId,
          title: body.title || idea.slice(0, 60),
          idea,
          styleId: body.styleId && body.styleId !== 'automatico' ? body.styleId : undefined,
          durationSec: targetDurationSec,
          sceneDurationSec: targetSceneSec,
          aspectRatio: normalizedAspect,
          promptDensity: stage1Density,
          deliveryMode: 'internal_api',
          instruction: [
            body.objective ? `Objetivo principal: ${body.objective}.` : '',
            body.narrationTone ? `Tom da narrativa desejado: ${body.narrationTone}.` : '',
            body.bgmType ? `Tipo de trilha sonora desejado: ${body.bgmType}.` : '',
            `REGRA DE NARRAÇÃO CONTÍNUA SEM CORTES: "fullNarration" será gravada em 1 único bloco contínuo de áudio do início ao fim. Escreva EXATAMENTE entre ${minNarrationWords} e ${maxNarrationWords} palavras em PT-BR (~2.5 palavras/seg) para preencher integralmente os ${targetDurationSec}s do vídeo sem deixar silêncio sobrando.`,
            `FIDELIDADE ABSOLUTA À IDEIA DO USUÁRIO: mencione explicitamente o produto, marca, benefício e solução descritos na ideia (NUNCA invente histórias genéricas desconexas ou substitua o tema principal do usuário).`,
            `PROGRESSÃO OBRIGATÓRIA SEM REPETIÇÃO: Gancho → Erro/Dor → Virada/Método → Exemplo Prático Real → Prova/Benefício → Chamada Final (CTA). PROIBIDO repetir frases, estruturas ou parágrafos.`,
            `PALETA OFICIAL DA MARCA (${brandDisplayName}): ${brandPaletteText}.`,
            `DIREÇÃO ESTÉTICA DO ESTILO: ${requestedStyleConcept}.`,
            favoriteBrandCatalogLines
              ? `BIBLIOTECA DA MARCA — APENAS FAVORITOS E ESSENCIAIS DO USUÁRIO (${favoriteBrandCatalog.size} itens — use somente estes IDs em plannedGlobalAssets.reusedAssets):\n${favoriteBrandCatalogLines}`
              : `BIBLIOTECA DA MARCA (Favoritos/Essenciais): vazia — retorne "plannedGlobalAssets.reusedAssets": [].`,
            `COMBO ETAPA 5 EM "plannedGlobalAssets" (OBRIGATÓRIO — DIREÇÃO DE ARTE CINEMATOGRÁFICA DE ESTÚDIO): planeje os ATIVOS GLOBAIS separados por TIPO (environment, character, object, image, overlay, video) — NUNCA divida por cena. Cada ativo DEVE ter "label" curto em PT-BR e "prompt" em INGLÊS ALTAMENTE DETALHADO (55–85 palavras), 100% original e específico para a ideia do usuário, contendo TODOS os 6 pilares: [1. O QUE DEVE CONTER NA CENA: sujeito concreto, postura, expressão, objetos e detalhes obrigatórios ligados ao tema] + [2. CÂMERA & ÓPTICA: enquadramento (wide/medium/close-up), ângulo, lente (24mm/35mm/50mm/85mm), profundidade de campo — e se "video", movimento suave 24fps (dolly-in/tracking/orbit) e ação contínua] + [3. ILUMINAÇÃO COMPLETA: key light, rim light, fill, temperatura de cor, sombras e atmosfera] + [4. ESTILO & MATERIAIS: detalhes concretos da estética "${requestedStyleConcept}", texturas e superfícies táteis] + [5. COMPOSIÇÃO POR TIPO: "environment" exige horizonte, groundPlane limpo e 3–5 camadas parallax; "character" exige proporções, vestuário, expressão e silhueta isolada para rig; "object" exige forma icônica, 5–12 peças/materiais, animação sutil e fundo limpo; "image"/"video" exige quadro único cinematográfico limpo] + [6. PALETA & REGRAS: use "${brandPaletteText.replace(/\s*\(#[0-9a-f]{6}\)/gi, '')}", ZERO códigos hex, ZERO texto na imagem, ZERO grid/collage].`,
            `NÃO gere array "scenes" nesta etapa. Preencha 100% dos campos globais: title, styleId (PROIBIDO cinematic-3d por padrão salvo pedido explícito), narrativeFormat, captionThemeId, typography, fullNarration (${minNarrationWords}-${maxNarrationWords} palavras contínuas PT-BR para ${targetDurationSec}s), briefing, format, narration, audio, strategy (com storyboardStrategy), brandAssets e plannedGlobalAssets.`,
          ]
            .filter(Boolean)
            .join('\n'),
        },
      });
      stage1BuiltPrompt = stage1Built.prompt;

      const stage1SystemPrompt = stage1Built.systemPrompt;
      const stage1UserPrompt = [
        stage1Built.userPrompt,
        body.promptText ? `### CONTEXTO ADICIONAL DO USUÁRIO\n${body.promptText}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      if (target.llmKind === 'oss_openai_compat' && target.llmBaseUrl) {
        const healthUrl = target.llmBaseUrl.replace(/\/v1\/?$/, '').replace(/\/$/, '') + '/health';
        let workerReady = false;
        for (let w = 0; w < 24 && !workerReady; w++) {
          try {
            const hRes = await fetch(healthUrl, {
              method: 'GET',
              signal: AbortSignal.timeout(12_000),
            });
            if (hRes.ok) {
              workerReady = true;
              break;
            }
          } catch {
            // cold start ainda em andamento
          }
          if (w === 0) {
            logStep('Aquecendo motor de IA na nuvem (cold start)...', { stage: 'init' });
          } else {
            logStep(`Aguardando motor de IA responder (${w * 15}s)...`, { stage: 'init' });
          }
          await new Promise((r) => setTimeout(r, 15_000));
        }
        if (workerReady) {
          logStep('Motor de IA aquecido e pronto! Iniciando Etapa 1...', { stage: 'stage1' });
        }
      }

      const cacheState = await getAiEngineCacheState();
      logStep(
        `P0 · Cache do motor de IA verificado (rev #${cacheState.cacheRevision} · ${cacheState.specialistAgentsCount} especialistas · ${cacheState.promptTemplatesCount} templates).`,
        { stage: 'init' }
      );

      const useMicroGroupsStage1 =
        target.llmKind === 'vturbo_core' ||
        (body as Record<string, unknown>).useMicroGroups === true;

      if (useMicroGroupsStage1) {
        const narrationBatches = computeNarrationBatchCount(targetDurationSec);
        logStep(
          `Etapa 1/2 · Iniciando Esteira dos 8 Especialistas (M1..M8 · P1.2 Narração em ${narrationBatches} lote(s) de 15s) com ${body.llmModel || target.llmModel}...`,
          { stage: 'stage1' }
        );
        const topStyles = snapshot.styles.slice(0, 6);
        const topStyleIds = topStyles.map((s) => String(s.id || '')).filter(Boolean);
        const topStyleLines = topStyles
          .map((s) => `- ${s.id}: ${s.name || s.id}`)
          .join('\n');
        const bgmOnlyAssets = snapshot.audioAssets
          .filter((a) => /bgm|music|trilha/i.test(`${a.category} ${a.role}`))
          .slice(0, 12);
        const bgmFavoriteIds = bgmOnlyAssets.map((a) => a.id).filter(Boolean);
        const bgmFavoriteLines = bgmOnlyAssets
          .map((a) => `- ${a.id}: ${a.title} (${a.role || a.category})`)
          .join('\n');

        const microRes = await runStage1MicroOrchestrator({
          target,
          modelOverride: body.llmModel,
          reasoningLevel: body.reasoningLevel || 'high',
          uid,
          brandId,
          brandDisplayName,
          brandPaletteText,
          brandDefaults: {
            titleFallback: body.title || idea.slice(0, 60),
            ideaFallback: idea,
            styleIdFallback:
              (body.styleId && body.styleId !== 'automatico' ? body.styleId : topStyleIds[0]) ||
              'flat-vector',
            primaryColor: '#D4AF37',
            secondaryColor: '#D4D4D8',
            sceneBg: '#040406',
            aspectRatio: normalizedAspect,
            durationSec: targetDurationSec,
            sceneDurationSec: targetSceneSec,
            fps: Number(body.fps || 30),
          },
          planId: body.planId?.trim() || undefined,
          collectionId: body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans',
          idea,
          titleHint: body.title || idea.slice(0, 60),
          objective: body.objective,
          narrationTone: body.narrationTone,
          bgmType: body.bgmType,
          requestedStyleId:
            body.styleId && body.styleId !== 'automatico' ? body.styleId : undefined,
          topStyleIds,
          topStyleLines,
          bgmFavoriteIds,
          bgmFavoriteLines,
          favoriteBrandCatalogLines,
          promptText: body.promptText,
          onLog: (msg, meta) => logStep(msg, meta),
          onMicroUpdate: (u) => {
            emit?.({
              type: 'stage1_micro_update',
              elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
              ...u,
            });
          },
        });

        generalPlan = microRes.generalPlan;
        stage1CallModel = microRes.modelUsed;
        stage1InputTokens = microRes.inputTokens;
        stage1OutputTokens = microRes.outputTokens;
        stage1CachedTokens = microRes.cachedTokens;
        totalGpuSeconds += microRes.gpuSeconds;
      } else {
        logStep(
          `Etapa 1/2 · Gerando Planejamento Geral + Ativos Globais (100% estilos · cache #${stage1Built.metadata.prefixCacheHash || 'n/a'} · ~${minNarrationWords}-${maxNarrationWords} palavras) com ${body.llmModel || target.llmModel}...`,
          { stage: 'stage1' }
        );
        const stage1Call = await callLlmJson({
          systemPrompt: stage1SystemPrompt,
          prompt: stage1UserPrompt,
          prefixCacheHash: stage1Built.metadata.prefixCacheHash,
          promptKind: 'planning',
          reasoningLevel: body.reasoningLevel || 'high',
          onEdgeStatusChange: (status) => {
            if (status === 'pending') {
              logStep(
                'Na fila do Agent V-Beta (aguardando trabalho anterior finalizar no motor local)...',
                { stage: 'stage1' }
              );
            } else if (status === 'processing') {
              logStep(
                'Agent V-Beta assumiu a Etapa 1 e está processando localmente (sem limite de tempo)...',
                { stage: 'stage1' }
              );
            }
          },
          target,
          modelOverride: body.llmModel,
          maxNewTokens: Math.max(2400, Math.min(4096, Math.round(maxNarrationWords * 4.5) + 1700)),
          temperature: target.llmKind === 'gemini' ? 0.9 : 0.45,
          frequencyPenalty: 0.45,
          presencePenalty: 0.25,
          jsonSchema: STAGE1_GENERAL_PLAN_JSON_SCHEMA,
          schemaName: 'planning_general',
          attachments: body.attachments,
          jobContext: {
            stage: 'stage_1_general',
            taskLabel: 'ETAPA 1 · Planejamento Geral',
            promptKind: 'planning',
            uid,
            brandId,
            collectionId: body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans',
            targetCollectionPath: `users/${uid}/brands/${brandId}/${body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans'}`,
            targetDocId: body.planId?.trim() || undefined,
            workType: 'plan',
            planId: body.planId || undefined,
          },
        });
        stage1CallModel = stage1Call.modelUsed;
        stage1InputTokens = stage1Call.usage?.promptTokenCount || 0;
        stage1OutputTokens = stage1Call.usage?.candidatesTokenCount || 0;
        stage1CachedTokens = stage1Call.usage?.cachedTokenCount || 0;
        totalGpuSeconds += stage1Call.gpuSeconds || 0;

        const stage1Parsed = safeParseJsonObject(stage1Call.rawText);
        generalPlan =
          (stage1Parsed && Array.isArray(stage1Parsed.plans) && (stage1Parsed.plans[0] as Record<string, unknown>)) ||
          (stage1Parsed && stage1Parsed.plan && typeof stage1Parsed.plan === 'object'
            ? (stage1Parsed.plan as Record<string, unknown>)
            : stage1Parsed) ||
          {};
      }

      if (!generalPlan || Object.keys(generalPlan).length === 0) {
        throw new Error('A Etapa 1 (Planejamento Geral) não retornou JSON válido. Tente novamente.');
      }

      // Guarda anti-repetição + teto de duração + continuação incremental (nunca reescreve tudo nem silencia erros)
      let currentNarration = String(generalPlan.fullNarration || '').trim();
      const requiredMinWords = Math.round(minNarrationWords * 0.88);
      const hardMaxWords = Math.round(maxNarrationWords * 1.22);

      // Passo A: Detecta e limpa loops de repetição (ex.: Qwen 7B repetindo o mesmo bloco)
      const initialRep = detectNarrationRepetition(currentNarration);
      if (initialRep.isRepetitive && countNarrationWords(initialRep.deduplicatedText) >= 15) {
        const beforeWords = countNarrationWords(currentNarration);
        currentNarration = initialRep.deduplicatedText;
        const afterWords = countNarrationWords(currentNarration);
        logStep(
          `Guarda anti-repetição: removidas frases repetidas na Etapa 1 (${beforeWords} → ${afterWords} palavras únicas).`,
          { stage: 'narration_expand' }
        );
      }

      // Passo B: Apara excesso no limite de frase (nunca corta palavra ao meio)
      if (countNarrationWords(currentNarration) > hardMaxWords) {
        const beforeWords = countNarrationWords(currentNarration);
        currentNarration = trimNarrationAtSentenceBoundary(currentNarration, maxNarrationWords);
        logStep(
          `Guarda de duração: narração ajustada ao limite de ${targetDurationSec}s (${beforeWords} → ${countNarrationWords(currentNarration)} palavras).`,
          { stage: 'narration_expand' }
        );
      }

      let currentWordCount = countNarrationWords(currentNarration);

      // Passo C: Continuação incremental (até 3 passadas) apenas adicionando parágrafos inéditos
      for (let pass = 1; pass <= 3 && targetDurationSec >= 15 && currentWordCount < requiredMinWords; pass++) {
        try {
          const missingWords = Math.max(
            25,
            Math.round((minNarrationWords + maxNarrationWords) / 2 - currentWordCount)
          );
          const isFinalPass = pass === 3 || missingWords <= 90;
          logStep(
            `Narração curta (${currentWordCount}/${minNarrationWords} palavras para ${targetDurationSec}s). Continuação ${pass}/3: acrescentando ~${missingWords} palavras inéditas...`,
            { stage: 'narration_expand' }
          );
          const expandCall = await callLlmJson({
            prompt: [
              `Você é roteirista sênior de vídeos em PT-BR.`,
              `O vídeo precisa de ${targetDurationSec}s de narração contínua (${minNarrationWords}–${maxNarrationWords} palavras no total).`,
              `Já existem ${currentWordCount} palavras. Escreva APENAS a CONTINUAÇÃO INÉDITA com cerca de ${missingWords} palavras novas.`,
              `PROIBIDO reescrever ou repetir qualquer frase já dita. Avance diretamente para ${isFinalPass ? 'exemplos práticos novos, prova de resultado e chamada final (CTA)' : 'novos detalhes práticos, erro comum do público e como a solução funciona na prática'}.`,
              `Ideia central do vídeo: "${idea}"`,
              `Final do texto já escrito (continue daqui): "${currentNarration.slice(-450)}"`,
              `Responda SOMENTE JSON válido: {"continuation":"<apenas o texto inédito de continuação>"}`,
            ].join('\n'),
            target,
            modelOverride: body.llmModel,
            maxNewTokens: Math.max(400, Math.min(1800, Math.round(missingWords * 3.5))),
            temperature: target.llmKind === 'gemini' ? 0.85 : 0.55,
            frequencyPenalty: 0.55,
            presencePenalty: 0.35,
            jsonSchema: NARRATION_CONTINUATION_JSON_SCHEMA,
            schemaName: 'narration_continuation',
            jobContext: {
              stage: 'stage_1_narration_expand',
              taskLabel: `ETAPA 1 · Continuação de Narração (${pass}/3)`,
              promptKind: 'planning',
              uid,
              brandId,
              collectionId: body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans',
              targetCollectionPath: `users/${uid}/brands/${brandId}/${body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans'}`,
              targetDocId: body.planId?.trim() || undefined,
              workType: 'plan',
              planId: body.planId || undefined,
            },
          });
          totalGpuSeconds += expandCall.gpuSeconds || 0;
          stage1InputTokens += expandCall.usage?.promptTokenCount || 0;
          stage1OutputTokens += expandCall.usage?.candidatesTokenCount || 0;
          stage1CachedTokens += expandCall.usage?.cachedTokenCount || 0;
          const expandedParsed = safeParseJsonObject(expandCall.rawText);
          const contText = String(expandedParsed?.continuation || expandedParsed?.fullNarration || '').trim();
          if (!contText) {
            logStep(
              `Aviso: continuação automática ${pass}/3 retornou vazia; seguindo com ${currentWordCount} palavras.`,
              { stage: 'narration_expand' }
            );
            break;
          }
          let merged = mergeNarrationContinuation(currentNarration, contText);
          const postRep = detectNarrationRepetition(merged);
          if (postRep.isRepetitive && countNarrationWords(postRep.deduplicatedText) > currentWordCount) {
            merged = postRep.deduplicatedText;
          }
          if (countNarrationWords(merged) > hardMaxWords) {
            merged = trimNarrationAtSentenceBoundary(merged, maxNarrationWords);
          }
          const nextCount = countNarrationWords(merged);
          if (nextCount > currentWordCount) {
            currentNarration = merged;
            currentWordCount = nextCount;
          } else {
            break;
          }
        } catch (expandErr) {
          const msg = expandErr instanceof Error ? expandErr.message : String(expandErr);
          logStep(
            `Aviso: continuação automática ${pass}/3 interrompida (${msg.slice(0, 120)}); seguindo com ${currentWordCount} palavras.`,
            { stage: 'narration_expand' }
          );
          break;
        }
      }

      // Passo D: Garante finalização limpa sem fragmento truncado
      if (isTruncatedFragment(currentNarration)) {
        const cleanCut = trimNarrationAtSentenceBoundary(currentNarration, Math.max(20, currentWordCount - 1));
        if (countNarrationWords(cleanCut) >= currentWordCount * 0.7) {
          currentNarration = cleanCut;
        } else {
          currentNarration = `${currentNarration}.`;
        }
        currentWordCount = countNarrationWords(currentNarration);
      }

      generalPlan.fullNarration = currentNarration;
      logStep(
        `Etapa 1 concluída! Título: "${String(generalPlan.title || body.title || 'Planejamento')}" · Narração: ${currentWordCount} palavras (~${Math.round(currentWordCount / 2.5)}s).`,
        { stage: 'stage1' }
      );
    }

    const lockedTitle = String(generalPlan.title || body.title || idea.slice(0, 60) || 'Planejamento IA').trim();
    const lockedStyleId = String(
      generalPlan.styleId || (body.styleId && body.styleId !== 'automatico' ? body.styleId : 'flat-vector')
    ).trim();
    const lockedNarration = String(generalPlan.fullNarration || idea).trim();
    const strategyObj = (generalPlan.strategy && typeof generalPlan.strategy === 'object'
      ? (generalPlan.strategy as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const briefingObj = (generalPlan.briefing && typeof generalPlan.briefing === 'object'
      ? (generalPlan.briefing as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const narrationObj = (generalPlan.narration && typeof generalPlan.narration === 'object'
      ? (generalPlan.narration as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const audioObj = (generalPlan.audio && typeof generalPlan.audio === 'object'
      ? (generalPlan.audio as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const formatObj = (generalPlan.format && typeof generalPlan.format === 'object'
      ? (generalPlan.format as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const visualObj = (generalPlan.visual && typeof generalPlan.visual === 'object'
      ? (generalPlan.visual as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const productionObj = (generalPlan.production && typeof generalPlan.production === 'object'
      ? (generalPlan.production as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const deliveryObj = (generalPlan.delivery && typeof generalPlan.delivery === 'object'
      ? (generalPlan.delivery as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const socialPublicationObj = (generalPlan.socialPublication && typeof generalPlan.socialPublication === 'object'
      ? (generalPlan.socialPublication as Record<string, unknown>)
      : {}) as Record<string, unknown>;

    // Higieniza `plannedGlobalAssets` da Etapa 1 (validando Favoritos/Essenciais e removendo placeholders)
    const rawGlobalPlan = (generalPlan.plannedGlobalAssets && typeof generalPlan.plannedGlobalAssets === 'object'
      ? (generalPlan.plannedGlobalAssets as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const validReusedGlobal: Array<{ assetId: string; label: string; kind: string; reason: string }> = [];
    const seenGlobalReused = new Set<string>();
    if (Array.isArray(rawGlobalPlan.reusedAssets)) {
      for (const item of rawGlobalPlan.reusedAssets as Array<Record<string, unknown>>) {
        const aId = String(item?.assetId || '').trim();
        const cat = favoriteBrandCatalog.get(aId);
        if (!aId || !cat || seenGlobalReused.has(aId)) continue;
        seenGlobalReused.add(aId);
        validReusedGlobal.push({
          assetId: cat.id,
          label: cat.name,
          kind: cat.kind,
          reason: String(item?.reason || 'Compatível com o tema do vídeo').trim(),
        });
      }
    }
    // Garantidor de qualidade de estúdio: remove #HEX e completa direção de câmera/luz/estilo/composição caso a LLM devolva prompt curto
    const cleanPaletteWords = brandPaletteText.replace(/\s*\(#[0-9a-f]{6}\)/gi, '').trim() || 'deep obsidian tones with warm metallic gold accents';
    const ensureStudioGradeAssetPrompt = (args: {
      rawPrompt: string;
      kind: string;
      slotName?: string;
      styleConcept: string;
      fallbackSubject: string;
    }): string => {
      let p = String(args.rawPrompt || '')
        .replace(/\[\s*\d+\.\s*[^:\]]{3,48}:\s*/gi, '')
        .replace(/\]/g, '')
        .replace(/[<>]/g, '')
        .replace(/\(\s*#[0-9a-f]{6}\s*\)/gi, '')
        .replace(/#([0-9a-f]{6})\b/gi, (_, hex) => hexToDiffusionColorName(hex) || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!p || isPlaceholderLabelOrPrompt(p) || p.length < 12) {
        p = args.fallbackSubject;
      }
      const wordCount = p.split(/\s+/).filter(Boolean).length;
      const hasCamera = /\b(24mm|35mm|50mm|85mm|lens|close-up|medium shot|wide shot|low-angle|eye-level|depth of field|dolly|pan|tracking|framing)\b/i.test(p);
      const hasLight = /\b(lighting|key light|rim light|backlight|shadow|illumination|studio light|glow|atmosphere)\b/i.test(p);
      const hasStyle = /\b(texture|material|aesthetic|style|finish|render|editorial|cinematic|parallax|silhouette|surface)\b/i.test(p);
      if (wordCount >= 34 && hasCamera && hasLight && hasStyle) {
        return p;
      }
      const k = String(args.kind || 'image').toLowerCase();
      const s = String(args.slotName || '').toLowerCase();
      const extras: string[] = [];
      if (!hasCamera) {
        if (k === 'video') {
          extras.push('captured on a 35mm cinema lens with smooth stabilized dolly-in camera motion at 24fps and shallow depth of field');
        } else if (k === 'environment' || s === 'bg' || s === 'background') {
          extras.push('captured in a wide 24mm architectural shot with soft atmospheric depth of field and generous clean negative space in the center and upper third');
        } else if (k === 'object' || k === 'character' || k === 'overlay') {
          extras.push('framed centered on a 50mm studio lens with crisp silhouette separation against a clean uniform backdrop');
        } else {
          extras.push('captured in a cinematic 35mm medium-close shot with crisp subject focus filling half the vertical frame');
        }
      }
      if (!hasLight) {
        extras.push(`sculpted studio key light with ${cleanPaletteWords} rim lighting, soft fill shadows and rich atmospheric depth`);
      }
      if (!hasStyle) {
        if (k === 'environment') {
          extras.push(`${args.styleConcept}, structured 3 to 5 parallax depth layers with a clean ground plane and clear horizon`);
        } else if (k === 'character') {
          extras.push(`${args.styleConcept}, expressive posture, tailored wardrobe in ${cleanPaletteWords} and clean modular silhouette for rigging`);
        } else if (k === 'object') {
          extras.push(`${args.styleConcept}, tactile geometric multi-part construction with refined surface materials ready for subtle floating motion`);
        } else {
          extras.push(`${args.styleConcept}, tactile realistic materials, high production value, single borderless frame with zero embedded text`);
        }
      }
      return `${p.replace(/[.,;\s]+$/, '')}. ${extras.join('. ')}.`.replace(/\.{2,}/g, '.').trim();
    };

    const validNewGlobal: Array<{
      label: string;
      kind: 'environment' | 'character' | 'object' | 'image' | 'video' | 'overlay';
      prompt: string;
    }> = [];
    if (Array.isArray(rawGlobalPlan.assets)) {
      for (const item of (rawGlobalPlan.assets as Array<Record<string, unknown>>).slice(0, 15)) {
        const rawLabel = String(item?.label || '').replace(/[<>]/g, '').trim();
        const rawPrompt = String(item?.prompt || '').replace(/[<>]/g, '').trim();
        if (isPlaceholderLabelOrPrompt(rawLabel) && isPlaceholderLabelOrPrompt(rawPrompt)) continue;
        const rk = String(item?.kind || 'image').toLowerCase();
        const cleanKind = (
          ['environment', 'character', 'object', 'image', 'video', 'overlay'].includes(rk)
            ? rk
            : 'image'
        ) as 'environment' | 'character' | 'object' | 'image' | 'video' | 'overlay';
        const finalLabel = isPlaceholderLabelOrPrompt(rawLabel)
          ? `${lockedTitle.slice(0, 28)} · ${cleanKind}`
          : rawLabel;
        validNewGlobal.push({
          label: finalLabel,
          kind: cleanKind,
          prompt: ensureStudioGradeAssetPrompt({
            rawPrompt,
            kind: cleanKind,
            styleConcept: requestedStyleConcept,
            fallbackSubject: `High-impact ${cleanKind} visual representing "${lockedTitle}" (${finalLabel})`,
          }),
        });
      }
    }
    if (validNewGlobal.length === 0 && validReusedGlobal.length === 0) {
      const styleLabel = lockedStyleId.replace(/[-_]/g, ' ');
      const shortTitle = lockedTitle.slice(0, 36);
      const cleanPaletteNoHex = brandPaletteText.replace(/\s*\(#[0-9a-f]{6}\)/gi, '').trim();
      validNewGlobal.push(
        {
          label: `Cenário Principal · ${shortTitle}`,
          kind: 'environment',
          prompt: `Wide modern studio environment backdrop designed for a video about ${shortTitle}, ${styleLabel} visual direction, ${cleanPaletteNoHex}, clean ground plane, architectural depth and generous negative space`,
        },
        {
          label: `Objeto Destaque · ${shortTitle}`,
          kind: 'object',
          prompt: `Isolated hero sculptural 3D prop symbolizing ${shortTitle}, ${styleLabel} visual direction, ${cleanPaletteNoHex}, crisp tactile materials on a uniform clean backdrop`,
        },
        {
          label: `Visual Hero Global · ${shortTitle}`,
          kind: 'image',
          prompt: `Editorial cinematic key visual capturing the core promise of ${shortTitle}, ${styleLabel} visual direction, ${cleanPaletteNoHex}, expressive key and rim studio lighting, borderless single frame`,
        }
      );
    }

    const plannedGlobalAssets = {
      colorPaletteApplied: (
        ['auto', 'brand', 'style', 'neutral'].includes(String(rawGlobalPlan.colorPaletteApplied || ''))
          ? String(rawGlobalPlan.colorPaletteApplied)
          : 'auto'
      ) as 'auto' | 'brand' | 'style' | 'neutral',
      reusedAssets: validReusedGlobal,
      assets: validNewGlobal,
    };

    // =========================================================================
    // ETAPA 2 (ESCALÁVEL · kind: 'planning_scenes_batch') — 100% Efeitos + Prefix Caching Congelado
    // =========================================================================
    // REGRA INEGOCIÁVEL: Snapshot INTEGRAL (zero corte de efeitos/mundos/personagens/objetos)
    // e `systemPrompt` 100% congelado vindo do Prompt Studio para reutilização de KV Cache entre lotes e vídeos!
    const stage2Density =
      stage2Override?.promptDensity ||
      (target.llmKind === 'oss_openai_compat' || target.llmKind === 'vturbo_core'
        ? 'compact'
        : 'standard');
    const stage2BaseBuilt = buildUniversalPrompt({
      kind: 'planning_scenes_batch',
      snapshot,
      override: stage2Override,
      params: {
        uid,
        brandId,
        title: lockedTitle,
        idea,
        styleId: lockedStyleId,
        durationSec: targetDurationSec,
        sceneDurationSec: targetSceneSec,
        aspectRatio: normalizedAspect,
        promptDensity: stage2Density,
        deliveryMode: 'internal_api',
      },
    });

    const lockedStyleConcept = await resolveStyleConceptText(lockedStyleId);
    const validEffectIds = snapshot.effects.map((e) => String(e.id || '')).filter(Boolean);

    // Regra de Duração Mínima + Cenas Extras no Final (cadência fixa targetSceneSec)
    const narrationWords = lockedNarration.trim().split(/\s+/).filter(Boolean).length;
    const wordsPerSceneBudget = Math.max(2.5, targetSceneSec * 2.5);
    const narrationNeededScenes =
      narrationWords > 0 ? Math.ceil(narrationWords / wordsPerSceneBudget) : minSceneCount;
    const expectedSceneCount = Math.min(120, Math.max(minSceneCount, narrationNeededScenes));
    const extraScenesAdded = Math.max(0, expectedSceneCount - minSceneCount);
    const narrationSlices = splitNarrationIntoSceneSlices(lockedNarration, expectedSceneCount);

    // Regra Oficial v2.1: Etapa P2 executa exatamente 1 cena por lote (`batchSize = 1`)
    // para máxima precisão, mensuração por cena e velocidade em 2 GB RAM.
    const BATCH_SIZE = 1;
    const totalBatches = Math.max(1, Math.ceil(expectedSceneCount / BATCH_SIZE));
    const batchConcurrency =
      target.llmKind === 'vturbo_core'
        ? 1
        : Math.max(1, Math.min(8, Number(process.env.LLM_BATCH_CONCURRENCY || 6)));
    let lastChosenStage2EffectId = '';

    // SYSTEM 100% congelado (idêntico entre todos os lotes e entre vídeos diferentes!)
    const stage2StaticSystemPrompt = stage2BaseBuilt.systemPrompt;

    // Contexto dinâmico do vídeo (vai sempre no USER para nunca invalidar o Prefix Cache do SYSTEM)
    const stage2VideoContextBlock = [
      `### CONTEXTO DESTE VÍDEO (DINÂMICO)`,
      `Vídeo: "${lockedTitle}" | Estilo travado: "${lockedStyleId}" (${lockedStyleConcept}) | Paleta da Marca: ${brandPaletteText} | Total planejado: ${expectedSceneCount} cenas (${expectedSceneCount * targetSceneSec}s totais · cadência fixa de ${targetSceneSec}s/cena${extraScenesAdded > 0 ? ` · +${extraScenesAdded} cena(s) extra(s) no final` : ''}).`,
      `Estratégia de Storyboard: "${String(strategyObj.storyboardStrategy || 'Ritmo dinâmico e progressivo')}".`,
      favoriteBrandCatalogLines
        ? `Biblioteca da Marca (APENAS Favoritos/Essenciais):\n${favoriteBrandCatalogLines}`
        : `Biblioteca da Marca (Favoritos/Essenciais): vazia (use "source":"generate" nos slots).`,
      `REGRAS DE ENRIQUECIMENTO & PROMPTS CINEMATOGRÁFICOS: 1) Escolha effectId válido do catálogo respeitando min Xs sem repetir consecutivo. 2) Preserve EXATAMENTE o "spoken" fornecido. 3) Preencha "enrichmentPlan.variablesOverride.headline" em PT-BR curto (<= 24 chars, sem cortar preposição) e "enrichmentPlan.mediaBindings.bg.prompt" + "enrichmentPlan.mediaBindings.hero.prompt" como uma frase contínua e fluente em INGLÊS (45 a 70 palavras — SEM colchetes, SEM listas numeradas e SEM rótulos em português). PROIBIDO pedir texto, palavras, letras, cartazes ou pôsteres dentro das imagens (a tipografia já é renderizada pelo efeito por cima da foto). Descreva sempre pessoas, ambientes reais, objetos e ações concretas ligadas diretamente ao que está sendo falado na cena, junto com câmera/lente, iluminação completa (key light, rim light e sombras), texturas do estilo "${lockedStyleConcept}", composição por slot (bg = ambiente amplo com espaço negativo; hero = sujeito focal centralizado) e cores "${cleanPaletteWords}" sem códigos hex.`,
    ].join('\n');

    const batchSpecs = Array.from({ length: totalBatches }, (_, batchIdx) => {
      const startOrder = batchIdx * BATCH_SIZE + 1;
      const batchCount = Math.min(BATCH_SIZE, expectedSceneCount - batchIdx * BATCH_SIZE);
      const endOrder = startOrder + batchCount - 1;
      const batchSlicesBlock = Array.from({ length: batchCount }, (_, i) => {
        const orderNum = startOrder + i;
        return `  - Cena ${orderNum}: "${narrationSlices[orderNum - 1] || ''}"`;
      }).join('\n');
      return {
        batchIndex: batchIdx + 1,
        startOrder,
        endOrder,
        batchCount,
        batchSlicesBlock,
      };
    });

    totalBatchCount = totalBatches;
    completedBatchCount = 0;
    const completedBatchMeta = new Map<number, { startOrder: number; endOrder: number }>();
    let nextBatchToLog = 1;

    logStep(
      `Etapa 2/2 · Gerando Plano de Cenas (${expectedSceneCount} cenas) em ${totalBatches} lote(s) paralelo(s) (concorrência ${batchConcurrency})...`,
      { stage: 'stage2_init', batchTotal: totalBatches }
    );

    const runBatchSpec = async (spec: (typeof batchSpecs)[number]) => {
      emit?.({
        type: 'batch_update',
        elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
        batchIndex: spec.batchIndex,
        batchTotal: totalBatches,
        sceneRange: `${spec.startOrder}-${spec.endOrder}`,
        status: 'running',
        completedBatches: completedBatchCount,
        totalBatches,
      });

      const batchInstruction = `### LOTE P2.${spec.batchIndex}/${totalBatches} (CENA ${spec.startOrder} · 1 CENA POR LOTE · Atlas)
- **FALA TRAVADA DESTA CENA (USE EXATAMENTE ESTE TRECHO EM "spoken" — NÃO INVENTE NEM REPITA)**:
${spec.batchSlicesBlock}
${lastChosenStage2EffectId ? `- **ANTI-REPETIÇÃO**: PROIBIDO repetir o effectId da cena anterior ("${lastChosenStage2EffectId}").` : ''}
- **GERE EXATAMENTE ${spec.batchCount} CENA INÉDITA** numerada \`order: ${spec.startOrder}\`.
- Retorne APENAS JSON válido no formato \`{ "scenes": [ ... ] }\`.`;

      const userPrompt = [
        stage2BaseBuilt.userPrompt,
        stage2VideoContextBlock,
        batchInstruction,
      ]
        .filter(Boolean)
        .join('\n\n');

      let batchScenes: Array<Record<string, unknown>> = [];
      let inTok = 0;
      let outTok = 0;
      let cacheTok = 0;
      let gpuSec = 0;

      for (let retry = 0; retry < 2; retry++) {
        try {
          const batchCall = await callLlmJson({
            prompt: userPrompt,
            systemPrompt: stage2StaticSystemPrompt,
            prefixCacheHash: stage2BaseBuilt.metadata.prefixCacheHash,
            promptKind: 'planning_scenes_batch',
            reasoningLevel: body.reasoningLevel || 'high',
            onEdgeStatusChange: (status) => {
              if (status === 'pending') {
                logStep(
                  `Lote ${spec.batchIndex}/${totalBatches} na fila do Agent V-Beta (aguardando motor local)...`,
                  { stage: 'stage2_batch', batchIndex: spec.batchIndex, batchTotal: totalBatches }
                );
              } else if (status === 'processing') {
                logStep(
                  `Agent V-Beta processando Lote ${spec.batchIndex}/${totalBatches} localmente (sem limite de tempo)...`,
                  { stage: 'stage2_batch', batchIndex: spec.batchIndex, batchTotal: totalBatches }
                );
              }
            },
            target,
            modelOverride: body.llmModel,
            maxNewTokens: Math.min(4096, Math.max(2400, spec.batchCount * 1150)),
            temperature: target.llmKind === 'gemini' ? 0.7 : 0.25,
            frequencyPenalty: 0.25,
            presencePenalty: 0.1,
            jsonSchema: STAGE2_SCENES_BATCH_JSON_SCHEMA,
            schemaName: 'planning_scenes_batch',
            jobContext: {
              stage: 'stage_2_scenes_batch',
              stageCode: 'stage2_scenes',
              taskLabel: `ETAPA P2.${spec.batchIndex} · Atlas (Cena ${spec.startOrder})`,
              promptKind: 'planning_scenes_batch',
              uid,
              brandId,
              collectionId: body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans',
              targetCollectionPath: `users/${uid}/brands/${brandId}/${body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans'}`,
              targetDocId: body.planId?.trim() || undefined,
              workType: 'plan',
              agentId: 'plan-architect',
              agentCode: 'Atlas',
              agentDisplayName: 'Atlas · Planos, Formato, Cadência & Lotes de Cenas',
              agentLayer: 'pipeline',
              specialtyTag: 'scenes_batch',
              microGroupIndex: spec.batchIndex,
              microGroupTotal: totalBatches,
              sceneIndex: spec.startOrder - 1,
              batchIndex: spec.batchIndex,
              batchTotal: totalBatches,
              sceneRange: `${spec.startOrder}-${spec.endOrder}`,
              planId: body.planId || undefined,
            },
          });
          inTok += batchCall.usage?.promptTokenCount || 0;
          outTok += batchCall.usage?.candidatesTokenCount || 0;
          cacheTok += batchCall.usage?.cachedTokenCount || 0;
          gpuSec += batchCall.gpuSeconds || 0;

          const batchParsed = safeParseJsonObject(batchCall.rawText);
          const parsedScenes =
            batchParsed && Array.isArray(batchParsed.scenes)
              ? (batchParsed.scenes as Array<Record<string, unknown>>)
              : [];
          if (parsedScenes.length >= spec.batchCount) {
            batchScenes = parsedScenes.slice(0, spec.batchCount);
            const firstEff = String(batchScenes[0]?.effectId || '').trim();
            if (firstEff) lastChosenStage2EffectId = firstEff;
            break;
          }
          if (parsedScenes.length > batchScenes.length) {
            batchScenes = parsedScenes;
          }
        } catch {
          // tenta retry único antes do fallback determinístico
        }
      }

      // Garante exatamente spec.batchCount cenas mesmo em falha parcial
      while (batchScenes.length < spec.batchCount) {
        const idxInBatch = batchScenes.length;
        const orderNum = spec.startOrder + idxInBatch;
        const sliceText = narrationSlices[orderNum - 1] || '';
        const fallbackEffect =
          validEffectIds[(orderNum - 1) % Math.max(1, validEffectIds.length)] || 'cover-star';
        batchScenes.push({
          order: orderNum,
          title: `Cena ${orderNum}`,
          act: orderNum === 1 ? 'hook' : orderNum === expectedSceneCount ? 'cta' : 'demo',
          sceneSpeed: 'normal',
          effectId: fallbackEffect,
          worldId: '',
          characterIds: [],
          propIds: [],
          sfxRoles: ['whoosh'],
          spoken: sliceText,
          onScreenText: sliceText.split(/\s+/).slice(0, 4).join(' ').toUpperCase(),
          visualIntent: sliceText || lockedTitle,
        });
      }

      completedBatchCount += 1;
      emit?.({
        type: 'batch_update',
        elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
        batchIndex: spec.batchIndex,
        batchTotal: totalBatches,
        sceneRange: `${spec.startOrder}-${spec.endOrder}`,
        status: 'done',
        completedBatches: completedBatchCount,
        totalBatches,
      });

      // Libera logStep estritamente na ordem crescente 1, 2, ..., totalBatches
      completedBatchMeta.set(spec.batchIndex, { startOrder: spec.startOrder, endOrder: spec.endOrder });
      while (completedBatchMeta.has(nextBatchToLog)) {
        const meta = completedBatchMeta.get(nextBatchToLog)!;
        completedBatchMeta.delete(nextBatchToLog);
        logStep(
          `Lote ${nextBatchToLog}/${totalBatches} concluído (Cenas ${meta.startOrder}–${meta.endOrder}).`,
          {
            stage: 'stage2_batch',
            batchIndex: nextBatchToLog,
            batchTotal: totalBatches,
            sceneRange: `${meta.startOrder}-${meta.endOrder}`,
          }
        );
        nextBatchToLog += 1;
      }
      return { batchScenes, inTok, outTok, cacheTok, gpuSec };
    };

    const batchResults = await runWithConcurrency(batchSpecs, batchConcurrency, runBatchSpec);
    let totalInputTokens = stage1InputTokens;
    let totalOutputTokens = stage1OutputTokens;
    let totalCachedTokens = stage1CachedTokens;
    const mergedRawScenes: Array<Record<string, unknown>> = [];

    for (const br of batchResults) {
      totalInputTokens += br.inTok;
      totalOutputTokens += br.outTok;
      totalCachedTokens += br.cacheTok;
      totalGpuSeconds += br.gpuSec;
      mergedRawScenes.push(...br.batchScenes);
    }

    const exactScenes = enforceNoConsecutiveEffectRepeats(
      mergedRawScenes.slice(0, expectedSceneCount),
      validEffectIds
    );
    const isBadVisualIntent = (v: unknown) => {
      const s = String(v || '').trim();
      return !s || s.length < 12 || /^(str|string|text|null|undefined|cena\s*\d+|placeholder|todo)$/i.test(s);
    };
    const effectSchemaById = new Map<string, string[]>();
    for (const fx of snapshot.effects) {
      const fxId = String(fx.id || '').trim();
      if (!fxId) continue;
      const tpl = String(fx.htmlTemplate || '');
      const vs = extractEffectVariableSchema(tpl);
      if (vs.mediaSlots.length > 0) effectSchemaById.set(fxId, vs.mediaSlots);
    }
    for (const bfx of BUILTIN_EFFECTS) {
      if (!effectSchemaById.has(bfx.id)) {
        const vs = extractEffectVariableSchema(bfx.htmlTemplate);
        if (vs.mediaSlots.length > 0) effectSchemaById.set(bfx.id, vs.mediaSlots);
      }
    }

    const normalizedScenes = exactScenes.map((scene, idx) => {
      const startSec = Number((idx * targetSceneSec).toFixed(2));
      const endSec = Number(((idx + 1) * targetSceneSec).toFixed(2));
      const lockedSlice = narrationSlices[idx] || String(scene.spoken || '').trim();
      const rawOnScreen = String(scene.onScreenText || '').trim();
      const rawVisualIntent = String(scene.visualIntent || '').trim();
      const cleanVisualIntent = isBadVisualIntent(rawVisualIntent)
        ? `Visual storytelling frame illustrating: ${lockedSlice || lockedTitle}`
        : rawVisualIntent;
      const rawEnrich =
        scene.enrichmentPlan && typeof scene.enrichmentPlan === 'object'
          ? (scene.enrichmentPlan as Record<string, unknown>)
          : undefined;
      const rawVarsOverride =
        rawEnrich?.variablesOverride && typeof rawEnrich.variablesOverride === 'object'
          ? { ...(rawEnrich.variablesOverride as Record<string, unknown>) }
          : scene.variablesOverride && typeof scene.variablesOverride === 'object'
            ? { ...(scene.variablesOverride as Record<string, unknown>) }
            : undefined;
      if (rawVarsOverride && typeof rawVarsOverride.headline === 'string') {
        rawVarsOverride.headline = clampHeadlineText(rawVarsOverride.headline, 26);
      }
      const cleanVarsOverride: Record<string, unknown> = {};
      if (rawVarsOverride) {
        for (const [vk, vv] of Object.entries(rawVarsOverride)) {
          if (!vk || vk.length > 48 || /^__.*__$/.test(vk) || vv === undefined) continue;
          cleanVarsOverride[vk] = vv;
        }
      }
      if (!cleanVarsOverride.headline || String(cleanVarsOverride.headline).trim().length < 3) {
        cleanVarsOverride.headline = clampHeadlineText(rawOnScreen || lockedSlice || lockedTitle, 26);
      }
      const rawMediaBindings =
        rawEnrich?.mediaBindings && typeof rawEnrich.mediaBindings === 'object'
          ? (rawEnrich.mediaBindings as Record<string, Record<string, unknown>>)
          : undefined;
      const cleanMediaBindings: Record<string, { type: string; source: string; assetUrl?: string; prompt?: string }> = {};
      if (rawMediaBindings) {
        for (const [slotKey, slotVal] of Object.entries(rawMediaBindings)) {
          if (!slotKey || slotKey.length > 40 || /^__.*__$/.test(slotKey)) continue;
          if (!slotVal || typeof slotVal !== 'object') continue;
          const sType = String(slotVal.type || 'image').toLowerCase();
          const sSource = String(slotVal.source || 'generate').toLowerCase();
          const sUrl = typeof slotVal.assetUrl === 'string' ? slotVal.assetUrl.trim() : '';
          const sPrompt = typeof slotVal.prompt === 'string' ? slotVal.prompt.replace(/[<>]/g, '').trim() : '';
          const resolvedType = ['image', 'video', 'environment', 'character', 'object'].includes(sType) ? sType : 'image';
          cleanMediaBindings[slotKey] = {
            type: resolvedType,
            source: sSource === 'library' && sUrl.startsWith('http') ? 'library' : 'generate',
            ...(sSource === 'library' && sUrl.startsWith('http') ? { assetUrl: sUrl } : {}),
            ...(sPrompt && !isBadVisualIntent(sPrompt) && !isPlaceholderLabelOrPrompt(sPrompt)
              ? {
                  prompt: ensureStudioGradeAssetPrompt({
                    rawPrompt: sPrompt,
                    kind: resolvedType,
                    slotName: slotKey,
                    styleConcept: lockedStyleConcept,
                    fallbackSubject: `Detailed cinematic ${slotKey} visual depicting: ${cleanVisualIntent}`,
                  }),
                }
              : {}),
          };
        }
      }
      // Garante cobertura mínima de todos os mediaSlots do efeito com prompts completos de estúdio
      const sceneFxId = String(scene.effectId || '').trim();
      const expectedSlots = effectSchemaById.get(sceneFxId) || [];
      for (const slotKey of expectedSlots) {
        if (!cleanMediaBindings[slotKey] || !cleanMediaBindings[slotKey].prompt) {
          const existingType = cleanMediaBindings[slotKey]?.type || 'image';
          cleanMediaBindings[slotKey] = {
            ...(cleanMediaBindings[slotKey] || { type: existingType, source: 'generate' }),
            prompt: ensureStudioGradeAssetPrompt({
              rawPrompt: '',
              kind: existingType,
              slotName: slotKey,
              styleConcept: lockedStyleConcept,
              fallbackSubject:
                slotKey === 'bg' || slotKey === 'background'
                  ? `Atmospheric studio background environment illustrating the moment "${cleanVisualIntent}"`
                  : `Expressive central hero scene portraying "${cleanVisualIntent}"`,
            }),
          };
        }
      }
      const enrichmentPlan =
        rawEnrich || Object.keys(cleanVarsOverride).length > 0 || Object.keys(cleanMediaBindings).length > 0
          ? {
              ...(Object.keys(cleanVarsOverride).length > 0 ? { variablesOverride: cleanVarsOverride } : {}),
              ...(Object.keys(cleanMediaBindings).length > 0 ? { mediaBindings: cleanMediaBindings } : {}),
              ...(rawEnrich?.colorContrast && typeof rawEnrich.colorContrast === 'object'
                ? { colorContrast: rawEnrich.colorContrast }
                : {}),
              ...(Array.isArray(rawEnrich?.appliedGlobalAssets)
                ? { appliedGlobalAssets: rawEnrich.appliedGlobalAssets.map(String).slice(0, 12) }
                : {}),
            }
          : undefined;
      return {
        order: idx + 1,
        title: String(scene.title || `Cena ${idx + 1}`).slice(0, 120),
        act: String(scene.act || (idx === 0 ? 'hook' : idx === exactScenes.length - 1 ? 'cta' : 'demo')),
        startSec,
        endSec,
        sceneSpeed: String(scene.sceneSpeed || 'normal'),
        effectId: String(scene.effectId || 'cover-star'),
        worldId: typeof scene.worldId === 'string' && scene.worldId.trim() ? scene.worldId.trim() : null,
        characterIds: Array.isArray(scene.characterIds) ? scene.characterIds.map(String).filter(Boolean).slice(0, 6) : [],
        propIds: Array.isArray(scene.propIds) ? scene.propIds.map(String).filter(Boolean).slice(0, 8) : [],
        sfxRoles: Array.isArray(scene.sfxRoles) ? scene.sfxRoles.map(String).filter(Boolean).slice(0, 6) : ['whoosh'],
        cameraMove: String(scene.cameraMove || 'dolly-in'),
        transitionIn: String(scene.transitionIn || 'cross-zoom'),
        transitionDurationSec: Number(scene.transitionDurationSec || 0.45),
        spoken: lockedSlice,
        visualIntent: cleanVisualIntent,
        ...(rawOnScreen ? { onScreenText: clampHeadlineText(rawOnScreen, 28) } : {}),
        ...(enrichmentPlan ? { enrichmentPlan } : {}),
      };
    });
    const actualDurationSec =
      normalizedScenes.length > 0
        ? Number((normalizedScenes.length * targetSceneSec).toFixed(2))
        : targetDurationSec;

    const derivedEffects = Array.from(
      new Set(
        normalizedScenes
          .map((s) => String((s as Record<string, unknown>).effectId || '').trim())
          .filter(Boolean)
      )
    );

    const production_config = {
      duration_sec: actualDurationSec,
      min_duration_sec: targetDurationSec,
      scene_duration_sec: targetSceneSec,
      aspect_ratio: normalizedAspect,
      fps: Number(body.fps || formatObj.fps || 30),
      platform: String(formatObj.platform || 'Reels, TikTok e Shorts'),
      pace: String(formatObj.cutPacing || 'Dinâmico (Reels)'),
      hookStyle: String(formatObj.hookStyle || 'Pergunta Direta'),
      motionIntensity: String(formatObj.motionIntensity || 'Moderado'),
      syncSubtitles: formatObj.syncSubtitles !== false,
      endCard: formatObj.endCard !== false,
      visual: {
        primaryColor: String(visualObj.primaryColor || ''),
        secondaryColor: String(visualObj.secondaryColor || ''),
        sceneBg: String(visualObj.sceneBg || 'Seguir o modelo (alternar claro e escuro)'),
        imageType: String(visualObj.imageType || 'Foto realista de estúdio'),
        logoPath: String(visualObj.logoPath || ''),
        officialCharacterId: visualObj.officialCharacterId ? String(visualObj.officialCharacterId) : null,
        searchArchiveOrg: visualObj.searchArchiveOrg !== false,
        allowPolymorphicCreativeSlots: visualObj.allowPolymorphicCreativeSlots !== false,
        allowDynamicEffectExtension: visualObj.allowDynamicEffectExtension !== false,
      },
      narration: {
        voice: String(narrationObj.voice || 'pt-BR-AntonioNeural'),
        rate: String(narrationObj.rate || '1.0x'),
        tone: String(body.narrationTone || narrationObj.tone || 'Energético'),
      },
      audio: {
        includeBgm: body.includeBgm !== false && audioObj.includeBgm !== false,
        bgm_type: String(body.bgmType || audioObj.bgmType || 'automatico'),
        bgmStyle: String(audioObj.bgmStyle || 'Leve, moderna e comercial'),
        bgm_track_id: String(audioObj.bgmRoute || ''),
        sfx_profile: String(audioObj.sfxLevel || 'Equilibrado'),
        bgmDucking: String(audioObj.bgmDucking || '-12 dB durante a fala'),
      },
      delivery: {
        engine: String(productionObj.renderEngine || 'HyperFrames (Apache 2.0)'),
        visual_qa: productionObj.visualQa !== false,
        extraNotes: String(productionObj.extraNotes || ''),
      },
    };

    const colName = body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans';
    const colRef = adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection(colName);

    const payload = {
      schema_version: '5.4.0',
      uid,
      userId: uid,
      brandId,
      title: lockedTitle,
      idea: String(idea || generalPlan.idea || '').trim(),
      styleId: lockedStyleId,
      modelId: generalPlan.modelId || body.modelId || null,
      captionThemeId: String(generalPlan.captionThemeId || 'hormozi-pop'),
      narrativeFormat: String(generalPlan.narrativeFormat || 'viral-short'),
      typography: String(generalPlan.typography || 'Seguir o modelo'),
      fullNarration: lockedNarration,
      briefing: briefingObj,
      format: formatObj,
      visual: visualObj,
      narration: narrationObj,
      audio: audioObj,
      production: productionObj,
      delivery: deliveryObj,
      brandAssets: Array.isArray(generalPlan.brandAssets) ? generalPlan.brandAssets.map(String).slice(0, 20) : [],
      socialPublication: {
        titleSuggestions: Array.isArray(socialPublicationObj.titleSuggestions)
          ? socialPublicationObj.titleSuggestions.map(String).slice(0, 3)
          : [],
        shortDescriptionSuggestions: Array.isArray(socialPublicationObj.shortDescriptionSuggestions)
          ? socialPublicationObj.shortDescriptionSuggestions.map(String).slice(0, 3)
          : [],
        longDescriptionSuggestions: Array.isArray(socialPublicationObj.longDescriptionSuggestions)
          ? socialPublicationObj.longDescriptionSuggestions.map(String).slice(0, 3)
          : [],
        hashtags: Array.isArray(socialPublicationObj.hashtags)
          ? socialPublicationObj.hashtags.map(String)
          : [],
      },
      priority: String(deliveryObj.priority || 'high'),
      outputFilename: String(deliveryObj.outputFilename || ''),
      scheduledFor: String(deliveryObj.scheduledFor || ''),
      strategy: strategyObj,
      production_config,
      selectedEffectIds: derivedEffects.length > 0 ? derivedEffects : body.selectedEffectIds || [],
      plannedGlobalAssets,
      scenes: normalizedScenes,
      beats: normalizedScenes,
      expectedSceneCount,
      minSceneCount,
      extraScenesAdded,
      minDurationSec: targetDurationSec,
      actualDurationSec,
      actualSceneCount: normalizedScenes.length,
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      generatedPrompt: stage1BuiltPrompt,
      generationLogs,
      generationStatus: 'ready',
      status: 'ready',
      sourceCollection: colName,
    };

    const sanitizeFirestorePayload = (
      value: unknown,
      insideArray = false,
      path = 'root',
      depth = 0
    ): unknown => {
      if (depth > 14) {
        console.warn(`[plans/generate] Profundidade excessiva truncada em "${path}"`);
        return undefined;
      }
      if (value === null || value === undefined) return value;
      if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
      if (typeof value === 'boolean' || typeof value === 'string') return value;
      if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') return undefined;
      if (Array.isArray(value)) {
        const cleaned = value
          .map((item, idx) => sanitizeFirestorePayload(item, true, `${path}[${idx}]`, depth + 1))
          .filter((item) => item !== undefined);
        if (insideArray) {
          console.warn(`[plans/generate] Array aninhado sanitizado em "${path}"`);
          return { items: cleaned };
        }
        return cleaned;
      }
      if (typeof value === 'object') {
        const proto = Object.getPrototypeOf(value);
        if (proto !== Object.prototype && proto !== null) {
          if (value instanceof Date) return value.toISOString();
          console.warn(`[plans/generate] Objeto não-plano sanitizado em "${path}" (${proto?.constructor?.name || 'unknown'})`);
          return String(value);
        }
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
          if (
            k.trim() === '' ||
            /^__.*__$/.test(k) ||
            Buffer.byteLength(k, 'utf8') > 120 ||
            v === undefined
          ) {
            if (Buffer.byteLength(k, 'utf8') > 120) {
              console.warn(`[plans/generate] Chave longa (>120B) descartada em "${path}" (len=${k.length})`);
            }
            continue;
          }
          const sanitized = sanitizeFirestorePayload(v, false, `${path}.${k}`, depth + 1);
          if (sanitized !== undefined) {
            out[k] = sanitized;
          }
        }
        return out;
      }
      return undefined;
    };

    const inspectArrayPaths = (value: unknown, path = 'root', out: Array<Record<string, unknown>> = [], depth = 0) => {
      if (depth > 8 || value === null || value === undefined || typeof value !== 'object') return out;
      if (Array.isArray(value)) {
        const nestedArrayCount = value.filter((item) => Array.isArray(item)).length;
        const sampleTypes = Array.from(
          new Set(
            value.slice(0, 5).map((item) => {
              if (item === null) return 'null';
              if (Array.isArray(item)) return 'array';
              if (typeof item === 'object') {
                const cn = Object.getPrototypeOf(item)?.constructor?.name || 'Object';
                return cn;
              }
              return typeof item;
            })
          )
        );
        out.push({
          path,
          length: value.length,
          nestedArrayCount,
          sampleTypes,
        });
        value.forEach((item, idx) => {
          if (item && typeof item === 'object') {
            inspectArrayPaths(item, `${path}[${idx}]`, out, depth + 1);
          }
        });
        return out;
      }
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v && typeof v === 'object') {
          inspectArrayPaths(v, `${path}.${k}`, out, depth + 1);
        }
      }
      return out;
    };

    const jsonRoundTrippedPayload = JSON.parse(
      JSON.stringify(sanitizeFirestorePayload(payload))
    ) as Record<string, unknown>;
    const sanitizedPayload: Record<string, unknown> = {
      ...jsonRoundTrippedPayload,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    logStep(`Salvando planejamento completo (${normalizedScenes.length} cenas) na nuvem...`, { stage: 'saving' });
    await logWriteChain;
    let savedId = body.planId?.trim() || '';
    try {
      if (savedId) {
        await colRef.doc(savedId).set(sanitizedPayload, { merge: true });
      } else {
        const docRef = await colRef.add({
          ...sanitizedPayload,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        savedId = docRef.id;
      }
    } catch (saveErr) {
      const saveCode = (saveErr as { code?: unknown } | null)?.code;
      const topKeys = Object.keys(jsonRoundTrippedPayload);
      const byteSize = Buffer.byteLength(JSON.stringify(jsonRoundTrippedPayload), 'utf8');
      const arraySummary = inspectArrayPaths(jsonRoundTrippedPayload).filter(
        (entry) =>
          Number(entry.nestedArrayCount || 0) > 0 ||
          String(entry.path).includes('enrichmentPlan') ||
          String(entry.path).split('.').length <= 3
      );
      console.error('[plans/generate][firestore-save] Falha ao salvar plano:', {
        savedId: savedId || null,
        code: saveCode ?? null,
        message: saveErr instanceof Error ? saveErr.message : String(saveErr),
        byteSize,
        topKeys,
        arraySummary: arraySummary.slice(0, 40),
        hasLiteralArrayKey: Object.prototype.hasOwnProperty.call(jsonRoundTrippedPayload, 'array'),
      });
      throw saveErr;
    }

    const roundedGpuSeconds = Number(totalGpuSeconds.toFixed(3));
    await recordAiUsage({
      provider:
        target.llmKind === 'vturbo_core'
          ? 'vturbo_core'
          : target.llmKind === 'oss_openai_compat'
            ? 'self_hosted_oss'
            : 'gemini',
      model: stage1CallModel,
      category: 'video',
      feature: 'plans/generate (2-stage)',
      mode: 'standard',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: totalInputTokens,
        output: totalOutputTokens,
        cached: totalCachedTokens,
        total: totalInputTokens + totalOutputTokens,
      },
      ...(target.llmKind === 'oss_openai_compat' && roundedGpuSeconds > 0
        ? {
            gpu: {
              gpuModel: 'nvidia-l4',
              gpuSeconds: roundedGpuSeconds,
              concurrencyFactor: batchConcurrency,
              workerStage: 'llm_planning',
              workerService: 'ai-llm-worker',
            },
          }
        : {}),
      inputSummary: `Plano 2-etapas (${expectedSceneCount} cenas · ${targetDurationSec}s): ${lockedTitle}`,
      outputSummary: `${normalizedScenes.length}/${expectedSceneCount} cenas geradas · estilo ${lockedStyleId}${savedId ? ` planId=${savedId}` : ''}`,
      triggeredBy: uid,
    });

    if (target.llmKind === 'gemini' && normalizedScenes.length > 0 && lockedNarration) {
      void recordTrainingSample({
        taskKind: 'planning_general',
        systemPrompt: stage1BuiltPrompt.slice(0, 8000),
        userPrompt: `Ideia: ${idea} | Duração: ${targetDurationSec}s | Formato: ${normalizedAspect}`,
        outputJson: {
          title: lockedTitle,
          idea: String(generalPlan.idea || idea).trim(),
          styleId: lockedStyleId,
          fullNarration: lockedNarration,
        },
        sourceModel: stage1CallModel,
        qualitySignal: 'gemini_distillation',
        qualityScore: 0.85,
        schemaVersion: '5.4.0',
        metadata: { sceneCount: normalizedScenes.length, durationSec: actualDurationSec },
      }).catch(() => {});

      void recordTrainingSample({
        taskKind: 'planning_scenes_batch',
        systemPrompt: stage2StaticSystemPrompt.slice(0, 8000),
        userPrompt: `Título: ${lockedTitle} | Estilo: ${lockedStyleId} | Cenas: ${normalizedScenes.length}`,
        outputJson: {
          scenes: normalizedScenes.slice(0, 8),
        },
        sourceModel: stage1CallModel,
        qualitySignal: 'gemini_distillation',
        qualityScore: 0.85,
        schemaVersion: '13.0',
        metadata: { sceneCount: normalizedScenes.length, durationSec: actualDurationSec },
      }).catch(() => {});
    }

    return {
      ok: true,
      planId: savedId,
      sourceCollection: colName,
      plan: payload,
      stages: {
        stage1Kind: 'planning',
        stage2Kind: 'planning_scenes_batch',
        expectedSceneCount,
        actualSceneCount: normalizedScenes.length,
      },
      usage: {
        input: totalInputTokens,
        output: totalOutputTokens,
        cached: totalCachedTokens,
        total: totalInputTokens + totalOutputTokens,
        gpuSeconds: roundedGpuSeconds,
        durationMs: Date.now() - startedAt,
      },
    };
    };

    if (body.streamProgress) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const send = (obj: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
          };
          const heartbeatTimer = setInterval(() => {
            try {
              send({
                type: 'heartbeat',
                ts: Date.now(),
                elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
                currentStage: currentStageLabel,
                completedBatches: completedBatchCount,
                totalBatches: totalBatchCount,
              });
            } catch {
              // ignore if stream already closed
            }
          }, 15_000);
          try {
            const finalResult = await executeGeneration((evt) => send(evt));
            send({ type: 'done', ...finalResult });
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Erro interno ao gerar planejamento.';
            const errCode = (err as { code?: unknown } | null)?.code;
            const errStack = err instanceof Error ? err.stack?.split('\n').slice(0, 6).join('\n') : undefined;
            console.error('[POST /api/studio/plans/generate][stream] Exceção:', {
              planId: livePlanDocRef?.id || body.planId || null,
              brandId,
              code: errCode ?? null,
              message: msg,
              stack: errStack,
            });
            if (livePlanDocRef) {
              await livePlanDocRef
                .set(
                  {
                    generationStatus: 'error',
                    lastError: {
                      message: msg,
                      code: errCode ? String(errCode) : null,
                      atIso: new Date().toISOString(),
                      elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
                    },
                    generationLogs: admin.firestore.FieldValue.arrayUnion({
                      atIso: new Date().toISOString(),
                      elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
                      stage: 'error',
                      message: `[ERRO] ${msg}${errCode ? ` (code=${String(errCode)})` : ''}`,
                    }),
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                  },
                  { merge: true }
                )
                .catch(() => {});
            }
            send({ type: 'error', error: msg });
          } finally {
            clearInterval(heartbeatTimer);
            controller.close();
          }
        },
      });
      return new NextResponse(stream, {
        headers: {
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
        },
      });
    }

    const resultPayload = await executeGeneration();
    return NextResponse.json(resultPayload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno ao gerar planejamento.';
    console.error('[POST /api/studio/plans/generate] Erro:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
