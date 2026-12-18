import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import admin, { adminDb } from '@/app/lib/firebase-admin';

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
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
INSTRUÇÃO DE SAÍDA DIRETA (API):
Retorne APENAS um objeto JSON válido com a chave "plans" contendo 1 objeto de planejamento completo seguindo exatamente o esquema JSON acima (com title, idea, styleId, modelId, selectedEffectIds, production_config, vault_refs, manifestAssets e beats[] com startSec, endSec, effectStrategy e customEffectOptions quando aplicável).`;

    const result = await model.generateContent(systemInstruction);
    const rawText = result.response.text().trim();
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

    const payload = {
      ...generatedPlan,
      schema_version: '5.0.0',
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
