import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { resolveAiProviderTarget, ProviderRouterError } from '@/lib/server/ai-provider-router';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import type { AiProviderProfile } from '@/types/ai';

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
      styleId?: string;
      modelId?: string;
      selectedEffectIds?: string[];
      durationSec?: number;
      sceneDurationSec?: number;
      aspectRatio?: string;
      fps?: number;
      includeBgm?: boolean;
      providerProfile?: AiProviderProfile;
      llmModel?: string;
      isAdmin?: boolean;
      attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    const promptText = String(body.promptText || '').trim();
    const providerProfile: AiProviderProfile = body.providerProfile || 'self_hosted_oss';

    if (!uid || !brandId || !promptText) {
      return NextResponse.json(
        { error: 'uid, brandId e promptText são obrigatórios.' },
        { status: 400 }
      );
    }

    const target = await resolveAiProviderTarget({
      profile: providerProfile,
      uid,
      isAdmin: Boolean(body.isAdmin),
      allowOssFallback: false,
    });

    const targetDurationSec = Math.max(5, Number(body.durationSec || 30));
    const targetSceneSec = Math.max(1, Number(body.sceneDurationSec || 5));
    const expectedSceneCount = Math.max(1, Math.min(90, Math.round(targetDurationSec / targetSceneSec)));

    const systemInstruction = `${promptText}

---
INSTRUÇÃO DE SAÍDA DIRETA (API CLOUD-FIRST · ANTI-ENGESSAMENTO · TIMING EXATO):
Retorne APENAS um objeto JSON válido com a chave "plans" contendo 1 objeto de planejamento completo seguindo exatamente o esquema JSON acima:
- **TIMING OBRIGATÓRIO**: O vídeo DEVE ter duração total de **${targetDurationSec}s**, com cada cena durando aproximadamente **${targetSceneSec}s** (gere exatamente **${expectedSceneCount} cenas**, onde \`endSec - startSec\` de cada cena é \`${targetSceneSec}\` e o \`endSec\` da última cena fecha em \`${targetDurationSec}\`).
- **PROIBIDO REPETIR \`cinematic-3d\` POR PADRÃO**: NÃO escolha \`cinematic-3d\` a menos que o usuário tenha pedido explicitamente 3D realista. Varie criativamente o \`styleId\` conforme o assunto da ideia (ex.: \`flat-vector\`, \`cartoon\`, \`anime-hd\`, \`cel-shaded-3d\`, \`neon-line\`, \`editorial-magazine\`, \`dark-luxury\`, \`minimal-swiss\`, \`kinetic-brutalist\`, \`retro-arcade\`).
- Varie os \`effectId\` entre cenas (nunca repita efeito consecutivo) e escreva uma narração original, humana e específica para a ideia enviada.
- fullNarration (texto contínuo PT-BR, sem cortes)
- styleId (APENAS 1 estilo para o vídeo inteiro)
- selectedEffectIds (lista de IDs de efeitos visuais usados)
- briefing: { brandOrTopic, audience, region, objective, ctaText }
- strategy: { pillar, persona, funnel_stage }
- production_config: { duration_sec: ${targetDurationSec}, scene_duration_sec: ${targetSceneSec}, aspect_ratio, fps, pace, narration: { voice, rate, tone }, audio: { bgm_track_id, sfx_profile } }
- scenes[] (lista completa de cenas com order, title, startSec, endSec, effectId, characterIds, worldId, propIds, sfxRoles, spoken, onScreenText, visualIntent, effectStrategy e customEffectOptions/customOptions quando aplicável).`;

    let rawText = '';
    let usage: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number } | undefined;

    if (target.llmKind === 'oss_openai_compat') {
      if (!target.gpuWorkerUrl) {
        return NextResponse.json(
          { error: 'O servidor GPU open-source não está configurado (AI_GPU_WORKER_URL).' },
          { status: 503 }
        );
      }
      const selectedModel = String(body.llmModel || target.llmModel || 'qwen3-coder');
      const gpuRes = await fetch(`${target.gpuWorkerUrl}/llm/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
        },
        body: JSON.stringify({
          prompt: systemInstruction,
          model: selectedModel,
          responseFormat: 'json',
          maxNewTokens: 900,
        }),
        signal: AbortSignal.timeout(180000),
      });
      if (!gpuRes.ok) {
        const errJson = await gpuRes.json().catch(() => ({}));
        return NextResponse.json(
          { error: errJson.detail || `O modelo open-source (${selectedModel}) falhou ao gerar o plano.` },
          { status: gpuRes.status }
        );
      }
      const gpuJson = await gpuRes.json();
      rawText = gpuJson.parsedJson ? JSON.stringify(gpuJson.parsedJson) : String(gpuJson.text || '{}');
    } else {
      const genAI = new GoogleGenerativeAI(target.apiKey || '');
      const model = genAI.getGenerativeModel({
        model: String(body.llmModel || target.llmModel || 'gemini-2.5-flash'),
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.95,
        },
      });

      const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [systemInstruction];
      const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 6) : [];
      for (const att of attachments) {
        if (!att?.url) continue;
        try {
          const res = await fetch(att.url);
          if (!res.ok) continue;
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.byteLength > 18 * 1024 * 1024) continue;
          const mime = att.mimeType || res.headers.get('content-type') || 'image/jpeg';
          parts.push({ inlineData: { data: buf.toString('base64'), mimeType: mime } });
        } catch {
          // ignora anexo inacessível sem abortar o planejamento
        }
      }

      const result = await model.generateContent(parts);
      rawText = result.response.text().trim();
      usage = result.response.usageMetadata;
    }
    const cleanedJsonText = (() => {
      const stripped = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const firstBrace = stripped.indexOf('{');
      const lastBrace = stripped.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        return stripped.slice(firstBrace, lastBrace + 1);
      }
      return stripped;
    })();
    const parsed = JSON.parse(cleanedJsonText) as {
      plans?: Array<Record<string, unknown>>;
      plan?: Record<string, unknown>;
    };

    const generatedPlan =
      (Array.isArray(parsed.plans) && parsed.plans[0]) ||
      parsed.plan ||
      (parsed as unknown as Record<string, unknown>);

    if (!generatedPlan || typeof generatedPlan !== 'object') {
      return NextResponse.json(
        { error: 'A IA não retornou um planejamento válido.' },
        { status: 502 }
      );
    }

    const colName = body.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans';
    const colRef = adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection(colName);

    const resolvedScenes = Array.isArray(generatedPlan.scenes)
      ? generatedPlan.scenes
      : Array.isArray(generatedPlan.beats)
        ? generatedPlan.beats
        : [];

    const payload = {
      ...generatedPlan,
      schema_version: '5.3.0',
      uid,
      userId: uid,
      brandId,
      styleId: String(generatedPlan.styleId || body.styleId || 'neon-line'),
      modelId: generatedPlan.modelId || body.modelId || null,
      selectedEffectIds: Array.isArray(generatedPlan.selectedEffectIds)
        ? generatedPlan.selectedEffectIds
        : body.selectedEffectIds || [],
      title: String(generatedPlan.title || body.title || 'Planejamento IA').trim(),
      idea: String(generatedPlan.idea || body.idea || '').trim(),
      fullNarration: String(generatedPlan.fullNarration || '').trim(),
      scenes: resolvedScenes,
      beats: resolvedScenes,
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      customOptions:
        generatedPlan.customOptions && typeof generatedPlan.customOptions === 'object'
          ? generatedPlan.customOptions
          : null,
      generatedPrompt: promptText,
      status: 'ready',
      sourceCollection: colName,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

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
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      category: 'video',
      feature: 'plans/generate',
      mode: 'standard',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: usage?.promptTokenCount || 0,
        output: usage?.candidatesTokenCount || 0,
        total: usage?.totalTokenCount || 0,
      },
      inputSummary: `brand=${brandId} title=${String(payload.title || '')}`,
      outputSummary: `planId=${savedId}`,
      triggeredBy: uid,
    });

    return NextResponse.json({
      ok: true,
      planId: savedId,
      plan: { id: savedId, ...payload },
    });
  } catch (error) {
    console.error('[POST /api/studio/plans/generate] Erro:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro ao gerar planejamento com a API Gemini.',
      },
      { status: 500 }
    );
  }
}
