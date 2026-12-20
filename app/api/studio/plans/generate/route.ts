import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { resolveGeminiApiKey } from '@/lib/admin/ai-integrations';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const apiKey = await resolveGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY não configurada no servidor.' },
        { status: 400 }
      );
    }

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
      attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    const promptText = String(body.promptText || '').trim();

    if (!uid || !brandId || !promptText) {
      return NextResponse.json(
        { error: 'uid, brandId e promptText são obrigatórios.' },
        { status: 400 }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    });

    const systemInstruction = `${promptText}

---
INSTRUÇÃO DE SAÍDA DIRETA (API CLOUD-FIRST):
Retorne APENAS um objeto JSON válido com a chave "plans" contendo 1 objeto de planejamento completo seguindo exatamente o esquema JSON acima:
- fullNarration (texto contínuo PT-BR, sem cortes)
- styleId (APENAS 1 estilo para o vídeo inteiro)
- scenes[] (lista de cenas com startSec, endSec, effectId, characterIds, worldId, propIds, sfxRoles, spoken, effectStrategy e customEffectOptions/customOptions quando aplicável).`;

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
    const rawText = result.response.text().trim();
    const usage = result.response.usageMetadata;
    const parsed = JSON.parse(rawText) as {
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
