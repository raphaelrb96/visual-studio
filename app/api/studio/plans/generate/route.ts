import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { resolveAiProviderTarget, type ResolvedProviderTarget } from '@/lib/server/ai-provider-router';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import { getPromptTemplateOverride } from '@/lib/server/prompt-templates-store';
import { buildUniversalPrompt, PROMPT_KIND_REGISTRY } from '@/lib/prompts/universal-prompt-engine';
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
import type { AiProviderProfile } from '@/types/ai';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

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

    // Carrega catálogo vivo + overrides dos 2 prompts oficiais em paralelo
    const [snapshot, stage1Override, stage2Override] = await Promise.all([
      getLiveCloudCatalogSnapshot(),
      getPromptTemplateOverride('planning'),
      getPromptTemplateOverride('planning_scenes_batch'),
    ]);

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
          deliveryMode: 'internal_api',
          instruction: [
            body.objective ? `Objetivo principal: ${body.objective}.` : '',
            body.narrationTone ? `Tom da narrativa desejado: ${body.narrationTone}.` : '',
            body.bgmType ? `Tipo de trilha sonora desejado: ${body.bgmType}.` : '',
            `REGRA DE NARRAÇÃO CONTÍNUA SEM CORTES: "fullNarration" será gravada em 1 único bloco contínuo de áudio do início ao fim. Escreva EXATAMENTE entre ${minNarrationWords} e ${maxNarrationWords} palavras em PT-BR (~2.5 palavras/seg) para preencher integralmente os ${targetDurationSec}s do vídeo sem deixar silêncio sobrando.`,
            `NÃO gere array "scenes" nesta etapa. Preencha 100% dos campos globais: title, styleId (PROIBIDO cinematic-3d por padrão salvo pedido explícito), narrativeFormat, captionThemeId, typography, fullNarration (${minNarrationWords}-${maxNarrationWords} palavras contínuas PT-BR para ${targetDurationSec}s), briefing, format, narration, audio, strategy (com storyboardStrategy) e brandAssets.`,
          ]
            .filter(Boolean)
            .join('\n'),
        },
      });
      stage1BuiltPrompt = stage1Built.prompt;

      const stage1Prompt =
        target.llmKind === 'oss_openai_compat'
          ? `Você é o Diretor Criativo do Video Turbo (Etapa 1: Planejamento Geral · SEM CENAS).
Ideia do usuário: "${idea}".
${body.objective ? `Objetivo: ${body.objective}.` : ''}
${body.narrationTone ? `Tom da narração: ${body.narrationTone}.` : ''}
${body.bgmType ? `Trilha sonora preferida: ${body.bgmType}.` : ''}
Duração alvo: ${targetDurationSec}s (mínimo ${minSceneCount} cenas) · Proporção: ${normalizedAspect}.
OBRIGATÓRIO PARA NARRAÇÃO CONTÍNUA: O campo "fullNarration" será gravado como UM ÚNICO ÁUDIO CONTÍNUO SEM CORTES do início ao fim do vídeo. Escreva "fullNarration" em PT-BR fluido com ENTRE ${minNarrationWords} E ${maxNarrationWords} PALAVRAS (~2.5 palavras/segundo) para bater próximo de ${targetDurationSec}s reais.
PROGRESSÃO OBRIGATÓRIA SEM REPETIÇÃO: Gancho → Erro/Dor → Virada/Método → Exemplo Prático Real → Prova/Benefício → Chamada Final (CTA). PROIBIDO repetir frases, estruturas ou parágrafos — cada frase deve trazer informação nova.
Estilos disponíveis: ${snapshot.styles.slice(0, 18).map((s) => s.id).join(', ')}.
${body.styleId && body.styleId !== 'automatico' ? `Estilo preferido pelo usuário: ${body.styleId}.` : 'PROIBIDO escolher cinematic-3d por padrão — escolha um estilo criativo coerente.'}

NÃO gere "scenes" nesta etapa. Retorne APENAS JSON válido (sem markdown, sem comentários) seguindo exatamente esta estrutura:
${PROMPT_KIND_REGISTRY.planning.responseSchemaJson}`
          : `${stage1Built.prompt}\n\n${body.promptText ? `### CONTEXTO ADICIONAL DO USUÁRIO\n${body.promptText}` : ''}`;

      logStep(
        `Etapa 1/2 · Gerando Planejamento Geral (briefing, narrativa contínua de ~${minNarrationWords}-${maxNarrationWords} palavras e estilo) com ${body.llmModel || target.llmModel}...`,
        { stage: 'stage1' }
      );
      const stage1Call = await callLlmJson({
        prompt: stage1Prompt,
        target,
        modelOverride: body.llmModel,
        maxNewTokens: Math.max(1400, Math.min(3200, Math.round(maxNarrationWords * 4.5) + 600)),
        temperature: target.llmKind === 'gemini' ? 0.9 : 0.45,
        frequencyPenalty: 0.45,
        presencePenalty: 0.25,
        jsonSchema: STAGE1_GENERAL_PLAN_JSON_SCHEMA,
        schemaName: 'planning_general',
        attachments: body.attachments,
        jobContext: {
          stage: 'stage_1_general',
          taskLabel: 'ETAPA 1 · Planejamento Geral',
          planId: body.planId || undefined,
          brandId,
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
              planId: body.planId || undefined,
              brandId,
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

    // =========================================================================
    // ETAPA 2 (ESCALÁVEL · kind: 'planning_scenes_batch') — Lotes Paralelos + Prefix Caching
    // =========================================================================
    const prunedSnapshot = pruneSnapshotForPrompt(snapshot, {
      styleId: lockedStyleId,
      preferredEffectIds: body.selectedEffectIds,
    });

    const stage2BaseBuilt = buildUniversalPrompt({
      kind: 'planning_scenes_batch',
      snapshot: prunedSnapshot,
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
        deliveryMode: 'internal_api',
      },
    });

    const validEffectIds = prunedSnapshot.effects.map((e) => String(e.id || '')).filter(Boolean);
    const effectsWithMinDur = prunedSnapshot.effects
      .filter((e) => Boolean(e.id))
      .map((e) => {
        const dur = Number(e.durationSec || e.minDurationSec || 4);
        return `${String(e.id)} (min ${dur}s)`;
      });
    const compactSceneCatalog = [
      `Efeitos válidos (com tempo mínimo obrigatório): ${effectsWithMinDur.join(', ')}`,
      `Ambientes válidos: ${prunedSnapshot.worlds.map((w) => w.id).join(', ')}`,
      `Personagens válidos: ${prunedSnapshot.characters.map((c) => c.id).join(', ')}`,
      `Objetos válidos: ${prunedSnapshot.objects.map((o) => o.id).join(', ')}`,
    ].join('\n');

    // Regra de Duração Mínima + Cenas Extras no Final (cadência fixa targetSceneSec)
    const narrationWords = lockedNarration.trim().split(/\s+/).filter(Boolean).length;
    const wordsPerSceneBudget = Math.max(2.5, targetSceneSec * 2.5);
    const narrationNeededScenes =
      narrationWords > 0 ? Math.ceil(narrationWords / wordsPerSceneBudget) : minSceneCount;
    const expectedSceneCount = Math.min(120, Math.max(minSceneCount, narrationNeededScenes));
    const extraScenesAdded = Math.max(0, expectedSceneCount - minSceneCount);
    const narrationSlices = splitNarrationIntoSceneSlices(lockedNarration, expectedSceneCount);

    const BATCH_SIZE = 8;
    const totalBatches = Math.max(1, Math.ceil(expectedSceneCount / BATCH_SIZE));
    const batchConcurrency = Math.max(
      1,
      Math.min(6, Number(process.env.LLM_BATCH_CONCURRENCY || 3))
    );

    const stage2StaticSystemPrompt =
      target.llmKind === 'oss_openai_compat'
        ? [
            `Você é o Diretor de Cenas do Visual Studio (Etapa 2: Lote de Cenas).`,
            `Vídeo: "${lockedTitle}" | Estilo travado: "${lockedStyleId}" | Total planejado: ${expectedSceneCount} cenas (${expectedSceneCount * targetSceneSec}s totais · cadência fixa de ${targetSceneSec}s/cena${extraScenesAdded > 0 ? ` · +${extraScenesAdded} cena(s) extra(s) no final` : ''}).`,
            `Estratégia de Storyboard: "${String(strategyObj.storyboardStrategy || 'Ritmo dinâmico e progressivo')}".`,
            compactSceneCatalog,
            `REGRAS: 1) ANALISE PRIMEIRO todos os efeitos visuais e seu tempo mínimo (min Xs) antes de escolher o efeito e definir o tempo da cena (startSec/endSec) — NUNCA empurre um efeito de 6s–8s em uma cena de 2s–3s (catástrofe visual); escolha efeitos compatíveis com a duração da cena ou estenda endSec - startSec >= tempo mínimo do efeito. 2) Use apenas IDs válidos do catálogo, varie os efeitos sem repetição consecutiva, preserve EXATAMENTE os trechos de "spoken" fornecidos em cada cena e retorne APENAS JSON válido no formato {"scenes":[...]}.`,
            `Formato exato de cada item em "scenes": { "order": 1, "title": "Título curto", "act": "hook|tension|demo|proof|climax|cta", "sceneSpeed": "normal|fast|slow", "effectId": "id_valido", "worldId": "", "characterIds": [], "propIds": [], "sfxRoles": ["whoosh"], "cameraMove": "dolly-in|pan-right|ken-burns|static", "transitionIn": "cross-zoom|whip-pan|fade-black", "spoken": "trecho falado", "onScreenText": "TEXTO CURTO", "visualIntent": "Descrição visual" }`,
          ].join('\n\n')
        : stage2BaseBuilt.systemPrompt;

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

      const batchInstruction = `### LOTE ${spec.batchIndex}/${totalBatches} (CENAS ${spec.startOrder} A ${spec.endOrder})
- **FALAS TRAVADAS DESTE LOTE (USE EXATAMENTE ESTES TRECHOS EM "spoken" — NÃO INVENTE NEM REPITA)**:
${spec.batchSlicesBlock}
- **GERE EXATAMENTE ${spec.batchCount} CENAS INÉDITAS** numeradas de \`order: ${spec.startOrder}\` até \`order: ${spec.endOrder}\`.
- Retorne APENAS JSON válido no formato \`{ "scenes": [ ... ] }\`.`;

      const userPrompt =
        target.llmKind === 'oss_openai_compat'
          ? batchInstruction
          : `${stage2BaseBuilt.userPrompt}\n\n${batchInstruction}`;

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
            target,
            modelOverride: body.llmModel,
            maxNewTokens: Math.min(2200, spec.batchCount * 220),
            temperature: target.llmKind === 'gemini' ? 0.7 : 0.25,
            frequencyPenalty: 0.25,
            presencePenalty: 0.1,
            jsonSchema: STAGE2_SCENES_BATCH_JSON_SCHEMA,
            schemaName: 'planning_scenes_batch',
            jobContext: {
              stage: 'stage_2_scenes_batch',
              taskLabel: 'ETAPA 2 · Plano de Cenas',
              batchIndex: spec.batchIndex,
              batchTotal: totalBatches,
              sceneRange: `${spec.startOrder}-${spec.endOrder}`,
              planId: body.planId || undefined,
              brandId,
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
    const normalizedScenes = exactScenes.map((scene, idx) => {
      const startSec = Number((idx * targetSceneSec).toFixed(2));
      const endSec = Number(((idx + 1) * targetSceneSec).toFixed(2));
      const lockedSlice = narrationSlices[idx] || String(scene.spoken || '').trim();
      const rawOnScreen = String(scene.onScreenText || '').trim();
      return {
        ...scene,
        order: idx + 1,
        startSec,
        endSec,
        spoken: lockedSlice,
        ...(rawOnScreen ? { onScreenText: clampHeadlineText(rawOnScreen, 28) } : {}),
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
      ...generalPlan,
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
      visual: visualObj,
      production: productionObj,
      delivery: deliveryObj,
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
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    logStep(`Salvando planejamento completo (${normalizedScenes.length} cenas) na nuvem...`, { stage: 'saving' });
    await logWriteChain;
    let savedId = body.planId?.trim() || '';
    if (savedId) {
      await colRef.doc(savedId).set(payload, { merge: true });
    } else {
      const docRef = await colRef.add({
        ...payload,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      savedId = docRef.id;
    }

    const roundedGpuSeconds = Number(totalGpuSeconds.toFixed(3));
    await recordAiUsage({
      provider: target.llmKind === 'oss_openai_compat' ? 'self_hosted_oss' : 'gemini',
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
            if (livePlanDocRef) {
              await livePlanDocRef
                .set(
                  {
                    generationStatus: 'error',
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
