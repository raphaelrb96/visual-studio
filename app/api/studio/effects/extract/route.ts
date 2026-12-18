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
