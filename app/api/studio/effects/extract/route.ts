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
      referenceUrl?: string;
      notes?: string;
      promptText?: string;
    };

    const referenceUrl = String(body.referenceUrl || '').trim();
    const promptText = String(body.promptText || '').trim();

    if (!referenceUrl && !promptText) {
      return NextResponse.json(
        { error: 'Informe a URL do vídeo de referência.' },
        { status: 400 }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.6,
      },
    });

    const prompt = `${promptText || `Analise o vídeo de referência ${referenceUrl} (${body.notes || ''}).`}

---
INSTRUÇÃO DE SAÍDA DIRETA (API):
Retorne APENAS um JSON válido com a estrutura:
{
  "style": { "id": "slug-limpo", "schemaVersion": "4.0.0", "name": "Nome do Estilo", "family": "3D & Cinema", "tagline": "...", "description": "...", "whenToUse": "...", "tags": [], "tokens": {}, "surfaceFx": {}, "aiDirectives": {} },
  "effects": [ { "id": "slug-efeito", "schemaVersion": "3.1.0", "name": "Nome do Efeito", "category": "Na tela", "description": "...", "whenToUse": "...", "durationSec": 5, "energyLevel": "medium", "supportsMedia": true, "htmlTemplate": "<div class=\\"fx-stage\\">...</div>", "cssTemplate": "", "gsapTimeline": "" } ]
}`;

    const result = await model.generateContent(prompt);
    const usage = result.response.usageMetadata;
    const parsed = JSON.parse(result.response.text().trim()) as {
      style?: Record<string, unknown>;
      effects?: Array<Record<string, unknown>>;
    };

    const batch = adminDb.batch();
    let savedEffects = 0;

    if (parsed.style && typeof parsed.style.id === 'string') {
      const styleRef = adminDb.collection('styles').doc(parsed.style.id);
      batch.set(
        styleRef,
        {
          ...parsed.style,
          schemaVersion: '4.0.0',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    if (Array.isArray(parsed.effects)) {
      for (const ef of parsed.effects) {
        if (typeof ef.id === 'string' && ef.id.trim()) {
          const efRef = adminDb.collection('effects').doc(ef.id.trim());
          batch.set(
            efRef,
            {
              ...ef,
              schemaVersion: '3.1.0',
              source: 'extracted',
              sourceVideoUrl: referenceUrl || null,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
          savedEffects += 1;
        }
      }
    }

    await batch.commit();

    await recordAiUsage({
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      category: 'video',
      feature: 'effects/extract',
      mode: 'standard',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: usage?.promptTokenCount || 0,
        output: usage?.candidatesTokenCount || 0,
        total: usage?.totalTokenCount || 0,
      },
      inputSummary: `ref=${referenceUrl || 'prompt'}`,
      outputSummary: `style=${String(parsed.style?.id || '')} effects=${savedEffects}`,
    });

    return NextResponse.json({
      ok: true,
      styleId: parsed.style?.id || null,
      savedEffects,
    });
  } catch (error) {
    console.error('[POST /api/studio/effects/extract] Erro:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro ao extrair efeitos com a API Gemini.',
      },
      { status: 500 }
    );
  }
}
