import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { resolveAiProviderTarget, type ResolvedProviderTarget } from '@/lib/server/ai-provider-router';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import { getPromptTemplateOverride } from '@/lib/server/prompt-templates-store';
import { buildUniversalPrompt, PROMPT_KIND_REGISTRY } from '@/lib/prompts/universal-prompt-engine';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import type { AiProviderProfile } from '@/types/ai';

export const dynamic = 'force-dynamic';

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

function safeParseJsonObject(rawText: string): Record<string, unknown> | null {
  const stripped = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  const candidate =
    firstBrace !== -1 && lastBrace > firstBrace
      ? stripped.slice(firstBrace, lastBrace + 1)
      : stripped;
  const cleaned = candidate.replace(/,\s*([}\]])/g, '$1');

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    let repaired = cleaned;
    const openBrackets = (repaired.match(/\[/g) || []).length - (repaired.match(/\]/g) || []).length;
    const openBraces = (repaired.match(/\{/g) || []).length - (repaired.match(/\}/g) || []).length;
    if (openBrackets > 0) repaired += ']'.repeat(openBrackets);
    if (openBraces > 0) repaired += '}'.repeat(openBraces);
    try {
      return JSON.parse(repaired.replace(/,\s*([}\]])/g, '$1')) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

async function callLlmJson(args: {
  prompt: string;
  target: ResolvedProviderTarget;
  modelOverride?: string;
  maxNewTokens: number;
  attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
  jobContext?: Record<string, unknown>;
}): Promise<{
  rawText: string;
  usage?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
  modelUsed: string;
}> {
  const { prompt, target, modelOverride, maxNewTokens, attachments = [], jobContext } = args;
  const modelUsed = String(modelOverride || target.llmModel || (target.llmKind === 'oss_openai_compat' ? 'qwen3-coder' : 'gemini-2.5-flash'));

  if (target.llmKind === 'oss_openai_compat') {
    if (!target.gpuWorkerUrl) {
      throw new Error('O servidor GPU open-source não está configurado (AI_GPU_WORKER_URL).');
    }
    const gpuRes = await fetch(`${target.gpuWorkerUrl}/llm/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
      },
      body: JSON.stringify({
        prompt,
        model: modelUsed,
        responseFormat: 'json',
        maxNewTokens,
        ...(jobContext ? { jobContext } : {}),
      }),
      signal: AbortSignal.timeout(180000),
    });
    if (!gpuRes.ok) {
      const errJson = await gpuRes.json().catch(() => ({}));
      throw new Error(errJson.detail || `O modelo open-source (${modelUsed}) falhou ao responder.`);
    }
    const gpuJson = await gpuRes.json();
    const rawText = gpuJson.parsedJson ? JSON.stringify(gpuJson.parsedJson) : String(gpuJson.text || '{}');
    return { rawText, modelUsed };
  }

  const genAI = new GoogleGenerativeAI(target.apiKey || '');
  const model = genAI.getGenerativeModel({
    model: modelUsed,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.9,
    },
  });

  const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [prompt];
  for (const att of attachments.slice(0, 6)) {
    if (!att?.url) continue;
    try {
      const res = await fetch(att.url);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength > 18 * 1024 * 1024) continue;
      const mime = att.mimeType || res.headers.get('content-type') || 'image/jpeg';
      parts.push({ inlineData: { data: buf.toString('base64'), mimeType: mime } });
    } catch {
      // ignora anexo inacessível sem abortar
    }
  }

  const result = await model.generateContent(parts);
  return {
    rawText: result.response.text().trim(),
    usage: result.response.usageMetadata,
    modelUsed,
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

    const executeGeneration = async (emit?: (msg: string) => void) => {
    const generationLogs: Array<{ atIso: string; elapsedSec: number; message: string }> = [];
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

    const logStep = (msg: string) => {
      generationLogs.push({
        atIso: new Date().toISOString(),
        elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
        message: msg,
      });
      emit?.(msg);
      if (livePlanDocRef) {
        void livePlanDocRef
          .set(
            {
              generationStatus: 'generating',
              generationLogs: [...generationLogs],
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          )
          .catch(() => {});
      }
    };
    logStep('Conectando ao motor de IA e carregando catálogo vivo da plataforma...');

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
    const minSceneCount = Math.max(1, Math.min(90, Math.round(targetDurationSec / targetSceneSec)));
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
Duração alvo: ${targetDurationSec}s (mínimo ${minSceneCount} cenas) · Proporção: ${normalizedAspect}.
OBRIGATÓRIO PARA NARRAÇÃO CONTÍNUA: O campo "fullNarration" será gravado como UM ÚNICO ÁUDIO CONTÍNUO SEM CORTES do início ao fim do vídeo. Escreva "fullNarration" em PT-BR fluido com ENTRE ${minNarrationWords} E ${maxNarrationWords} PALAVRAS (~2.5 palavras/segundo) para bater próximo de ${targetDurationSec}s reais. NUNCA escreva frases curtas ou picotadas.
Estilos disponíveis: ${snapshot.styles.slice(0, 18).map((s) => s.id).join(', ')}.
${body.styleId && body.styleId !== 'automatico' ? `Estilo preferido pelo usuário: ${body.styleId}.` : 'PROIBIDO escolher cinematic-3d por padrão — escolha um estilo criativo coerente.'}

NÃO gere "scenes" nesta etapa. Retorne APENAS JSON válido (sem markdown, sem comentários) seguindo exatamente esta estrutura:
${PROMPT_KIND_REGISTRY.planning.responseSchemaJson}`
          : `${stage1Built.prompt}\n\n${body.promptText ? `### CONTEXTO ADICIONAL DO USUÁRIO\n${body.promptText}` : ''}`;

      logStep(`Etapa 1/2 · Gerando Planejamento Geral (briefing, narrativa contínua de ~${minNarrationWords}-${maxNarrationWords} palavras e estilo) com ${body.llmModel || target.llmModel}...`);
      const stage1Call = await callLlmJson({
        prompt: stage1Prompt,
        target,
        modelOverride: body.llmModel,
        maxNewTokens: Math.max(1600, Math.round(maxNarrationWords * 5)),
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

      // Garante que a narração contínua tenha palavras suficientes para preencher a duração alvo do vídeo (até 2 passadas)
      let currentNarration = String(generalPlan.fullNarration || '').trim();
      let currentWordCount = currentNarration.split(/\s+/).filter(Boolean).length;
      const requiredMinWords = Math.round(minNarrationWords * 0.85);
      const targetParagraphs = Math.max(3, Math.round(targetDurationSec / 15));

      for (let pass = 1; pass <= 2 && targetDurationSec >= 15 && currentWordCount < requiredMinWords; pass++) {
        try {
          logStep(
            `Narração curta (${currentWordCount}/${minNarrationWords} palavras para ${targetDurationSec}s). Passada ${pass}/2: expandindo em ${targetParagraphs} parágrafos contínuos...`
          );
          const expandCall = await callLlmJson({
            prompt: [
              `Você é roteirista sênior de vídeos em PT-BR.`,
              `O vídeo precisa durar ${targetDurationSec} SEGUNDOS de narração contínua sem cortes.`,
              `O rascunho atual tem APENAS ${currentWordCount} palavras (~${Math.round(currentWordCount / 2.5)}s), o que é MUITO CURTO.`,
              `Reescreva e EXPANDA a narração abaixo para UM ÚNICO TEXTO CONTÍNUO DE LOCUÇÃO EM PT-BR com NO MÍNIMO ${minNarrationWords} PALAVRAS e NO MÁXIMO ${maxNarrationWords} PALAVRAS.`,
              `Estruture fluidamente em ${targetParagraphs} parágrafos falados (~38 palavras por parágrafo, unidos sem títulos e sem marcações de cena): gancho forte, problema real do público, virada/solução com detalhes práticos, exemplos concretos passo a passo, prova de resultado e chamada final.`,
              `Ideia do vídeo: "${idea}"`,
              `Rascunho atual: "${currentNarration}"`,
              `Responda SOMENTE JSON válido: {"fullNarration":"<texto completo contínuo com ${minNarrationWords} a ${maxNarrationWords} palavras>"}`,
            ].join('\n'),
            target,
            modelOverride: body.llmModel,
            maxNewTokens: Math.max(1200, Math.round(maxNarrationWords * 5)),
            jobContext: {
              stage: 'stage_1_narration_expand',
              taskLabel: `ETAPA 1 · Expansão de Narração Contínua (${pass}/2)`,
              planId: body.planId || undefined,
              brandId,
            },
          });
          const expandedParsed = safeParseJsonObject(expandCall.rawText);
          const expandedText = String(expandedParsed?.fullNarration || '').trim();
          const expandedCount = expandedText.split(/\s+/).filter(Boolean).length;
          if (expandedCount > currentWordCount) {
            currentNarration = expandedText;
            currentWordCount = expandedCount;
            generalPlan.fullNarration = expandedText;
          }
        } catch {
          break;
        }
      }
      logStep(`Etapa 1 concluída! Título: "${String(generalPlan.title || body.title || 'Planejamento')}" · Narração: ${currentWordCount} palavras (~${Math.round(currentWordCount / 2.5)}s).`);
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
    // ETAPA 2 (ESCALÁVEL · kind: 'planning_scenes_batch') — Lotes Exatos de Cenas
    // =========================================================================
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
        deliveryMode: 'internal_api',
      },
    });

    const compactSceneCatalog = [
      `Efeitos válidos: ${snapshot.effects.slice(0, 32).map((e) => e.id).join(', ')}`,
      `Ambientes válidos: ${snapshot.worlds.slice(0, 12).map((w) => w.id).join(', ')}`,
      `Personagens válidos: ${snapshot.characters.slice(0, 10).map((c) => c.id).join(', ')}`,
      `Objetos válidos: ${snapshot.objects.slice(0, 16).map((o) => o.id).join(', ')}`,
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
    const allScenes: Array<Record<string, unknown>> = [];
    const maxAttempts = Math.ceil(expectedSceneCount / BATCH_SIZE) + 3;
    let totalInputTokens = stage1InputTokens;
    let totalOutputTokens = stage1OutputTokens;

    for (let attempt = 0; attempt < maxAttempts && allScenes.length < expectedSceneCount; attempt++) {
      const startOrder = allScenes.length + 1;
      const batchCount = Math.min(BATCH_SIZE, expectedSceneCount - allScenes.length);
      const endOrder = startOrder + batchCount - 1;
      const lastEffect = allScenes.length > 0 ? String(allScenes[allScenes.length - 1]?.effectId || '') : 'nenhum';
      const batchSlicesBlock = Array.from({ length: batchCount }, (_, i) => {
        const orderNum = startOrder + i;
        return `  - Cena ${orderNum}: "${narrationSlices[orderNum - 1] || ''}"`;
      }).join('\n');

      const batchInstruction = `### LOTE ATUAL DE CENAS (OBRIGATÓRIO)
- Vídeo: "${lockedTitle}" | Estilo travado: "${lockedStyleId}" | Total planejado: ${expectedSceneCount} cenas (${expectedSceneCount * targetSceneSec}s totais · mínimo ${targetDurationSec}s · cadência fixa de ${targetSceneSec}s por cena${extraScenesAdded > 0 ? ` · +${extraScenesAdded} cena(s) extra(s) no final para comportar toda a narração sem cortes` : ''})
- Estratégia de Storyboard: "${String(strategyObj.storyboardStrategy || 'Ritmo dinâmico e progressivo')}"
- Último effectId usado na cena anterior: "${lastEffect}" (NÃO repita efeito consecutivo!)
- **REGRA DE EFEITOS (>= CENAS)**: toda cena DEVE ter pelo menos 1 effectId principal válido (podendo incluir efeitos extras em secondaryEffectIds[]), garantindo cobertura visual rica e zero repetição consecutiva.
- **FALAS TRAVADAS DESTE LOTE (USE EXATAMENTE ESTES TRECHOS EM "spoken" — NÃO INVENTE NEM REPITA)**:
${batchSlicesBlock}
- **GERE EXATAMENTE ${batchCount} CENAS INÉDITAS** numeradas de \`order: ${startOrder}\` até \`order: ${endOrder}\` (nem uma a mais, nem uma a menos).
- Retorne APENAS JSON válido no formato \`{ "scenes": [ ... ] }\`.`;

      const stage2Prompt =
        target.llmKind === 'oss_openai_compat'
          ? `Você é o Diretor de Cenas do Visual Studio (Etapa 2: Lote de Cenas).\n${compactSceneCatalog}\n\n${batchInstruction}\n\nFormato exato de cada item em "scenes":\n{ "order": ${startOrder}, "title": "Título curto", "act": "hook|demo|proof|cta", "sceneSpeed": "normal|fast|slow", "effectId": "id_valido", "worldId": "", "characterIds": [], "propIds": [], "sfxRoles": ["whoosh"], "spoken": "trecho falado", "onScreenText": "TEXTO CURTO", "visualIntent": "Descrição visual" }`
          : `${stage2BaseBuilt.prompt}\n\n${batchInstruction}`;

      try {
        const totalBatches = Math.max(1, Math.ceil(expectedSceneCount / BATCH_SIZE));
        const currentBatchIndex = Math.min(totalBatches, Math.floor((startOrder - 1) / BATCH_SIZE) + 1);
        logStep(`Etapa 2/2 · Gerando Plano de Cenas · Lote ${currentBatchIndex}/${totalBatches} (Cenas ${startOrder}–${endOrder})...`);
        const batchCall = await callLlmJson({
          prompt: stage2Prompt,
          target,
          modelOverride: body.llmModel,
          maxNewTokens: Math.min(2200, batchCount * 220),
          jobContext: {
            stage: 'stage_2_scenes_batch',
            taskLabel: 'ETAPA 2 · Plano de Cenas',
            batchIndex: currentBatchIndex,
            batchTotal: totalBatches,
            sceneRange: `${startOrder}-${endOrder}`,
            planId: body.planId || undefined,
            brandId,
          },
        });
        totalInputTokens += batchCall.usage?.promptTokenCount || 0;
        totalOutputTokens += batchCall.usage?.candidatesTokenCount || 0;

        const batchParsed = safeParseJsonObject(batchCall.rawText);
        const batchScenes =
          batchParsed && Array.isArray(batchParsed.scenes)
            ? (batchParsed.scenes as Array<Record<string, unknown>>)
            : [];

        if (batchScenes.length > 0) {
          allScenes.push(...batchScenes.slice(0, batchCount));
          logStep(`Lote ${currentBatchIndex}/${totalBatches} concluído (${allScenes.length}/${expectedSceneCount} cenas prontas).`);
        }
      } catch {
        // tenta o próximo ciclo até o limite de maxAttempts
      }
    }

    const exactScenes = allScenes.slice(0, expectedSceneCount);
    const normalizedScenes = exactScenes.map((scene, idx) => {
      const startSec = Number((idx * targetSceneSec).toFixed(2));
      const endSec = Number(((idx + 1) * targetSceneSec).toFixed(2));
      const lockedSlice = narrationSlices[idx] || String(scene.spoken || '').trim();
      return {
        ...scene,
        order: idx + 1,
        startSec,
        endSec,
        spoken: lockedSlice,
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
      idea: String(generalPlan.idea || idea).trim(),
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
      status: 'ready',
      sourceCollection: colName,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    logStep(`Salvando planejamento completo (${normalizedScenes.length} cenas) na nuvem...`);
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
        total: totalInputTokens + totalOutputTokens,
      },
      inputSummary: `Plano 2-etapas (${expectedSceneCount} cenas · ${targetDurationSec}s): ${lockedTitle}`,
      outputSummary: `${normalizedScenes.length}/${expectedSceneCount} cenas geradas · estilo ${lockedStyleId}`,
      triggeredBy: uid,
    });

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
        total: totalInputTokens + totalOutputTokens,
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
          try {
            const finalResult = await executeGeneration((text) => send({ type: 'progress', text }));
            send({ type: 'done', ...finalResult });
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Erro interno ao gerar planejamento.';
            send({ type: 'error', error: msg });
          } finally {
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
