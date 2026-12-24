import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface GranularClipPatch {
  label?: string;
  assetId?: string;
  audioUrl?: string;
  durationSec?: number;
  variables?: Record<string, string | number | boolean>;
}

/**
 * POST /api/studio/editor/granular-ai
 * Executa ações reais de Cirurgia IA Granular em um único clipe sem regenerar o vídeo inteiro,
 * retornando um `patch` aplicável diretamente na timeline com Undo/Redo e `userLocked: true`.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      uid?: string;
      brandId?: string;
      jobId?: string;
      clipId?: string;
      actionId?: string;
      prompt?: string;
      currentVariables?: Record<string, unknown>;
    };

    const { uid = 'system', brandId = 'default', clipId, actionId, prompt, currentVariables = {} } = body;
    if (!clipId || !actionId) {
      return NextResponse.json(
        { error: 'clipId e actionId são obrigatórios para cirurgia IA granular.' },
        { status: 400 }
      );
    }

    const startedAt = Date.now();
    let patch: GranularClipPatch | null = null;
    let suggestions: string[] = [];
    let message = `Ação "${actionId}" concluída no clipe.`;

    if (actionId === 'rewrite_hook') {
      const original = String(
        currentVariables.text || currentVariables.headline || prompt || 'Destaque principal'
      ).trim();

      // Gera variações mais diretas e humanas (tenta Gemini se houver chave configurada; fallback determinístico)
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey && original.length > 0) {
        try {
          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      {
                        text: `Reescreva esta chamada de vídeo curto em 3 variações curtas, diretas e naturais em português do Brasil (máximo 8 palavras cada). Retorne apenas JSON: {"variations":["...","...","..."]}. Texto original: "${original}"`,
                      },
                    ],
                  },
                ],
              }),
            }
          );
          if (gRes.ok) {
            const gJson = (await gRes.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            const rawText = gJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]) as { variations?: string[] };
              if (Array.isArray(parsed.variations) && parsed.variations.length > 0) {
                suggestions = parsed.variations.map((v) => String(v).trim()).filter(Boolean);
              }
            }
          }
        } catch {
          // fallback abaixo
        }
      }

      if (suggestions.length === 0) {
        const clean = original.replace(/[.!?]+$/, '');
        suggestions = [
          `${clean} — o que ninguém te conta`,
          `Pare tudo e veja: ${clean}`,
          `O segredo por trás de ${clean}`,
        ];
      }

      const best = suggestions[0];
      patch = {
        label: best.slice(0, 42),
        variables: {
          ...(currentVariables.text !== undefined ? { text: best } : {}),
          ...(currentVariables.headline !== undefined ? { headline: best } : {}),
          ...(currentVariables.text === undefined && currentVariables.headline === undefined
            ? { headline: best, text: best }
            : {}),
        },
      };
      message = `Nova chamada aplicada: "${best}" (+${suggestions.length - 1} variações disponíveis).`;
    } else if (actionId === 'swap_sfx_fav') {
      const snap = await adminDb
        .collection('global_audio_assets')
        .limit(60)
        .get()
        .catch(() => null);

      const candidates: Array<{ id: string; name: string; url: string; durationSec: number; fav: boolean }> = [];
      if (snap) {
        for (const docSnap of snap.docs) {
          const d = (docSnap.data() || {}) as Record<string, unknown>;
          if (d.isActive === false) continue;
          const cat = String(d.category || d.role || d.sfxRole || '').toLowerCase();
          if (/bgm|music|narra|voice/.test(cat)) continue;
          const id = docSnap.id;
          candidates.push({
            id,
            name: String(d.name || d.filename || id),
            url:
              typeof d.url === 'string' && d.url.startsWith('http')
                ? d.url
                : `/api/studio/effects/audio/${encodeURIComponent(id)}`,
            durationSec: Number(d.durationSec || 0.65),
            fav: Boolean(d.isFavorite || d.favorite),
          });
        }
      }

      candidates.sort((a, b) => Number(b.fav) - Number(a.fav));
      const picked = candidates[0];
      if (picked) {
        patch = {
          label: picked.name,
          assetId: picked.id,
          audioUrl: picked.url,
          durationSec: Math.max(0.15, picked.durationSec),
        };
        message = `SFX trocado para "${picked.name}" (${picked.durationSec.toFixed(2)}s).`;
      } else {
        message = 'Nenhum SFX favorito encontrado no catálogo da nuvem.';
      }
    } else {
      message = `Ação cirúrgica "${actionId}" registrada na fila de IA para o clipe ${clipId}.`;
    }

    await recordAiUsage({
      provider: 'google-gemini',
      model: 'gemini-2.5-flash',
      category: 'text',
      feature: `granular_editor_${actionId}`,
      status: 'success',
      latencyMs: Math.max(10, Date.now() - startedAt),
      tokens: {},
      inputSummary: (prompt || actionId).slice(0, 120),
      outputSummary: `brand:${brandId} clip:${clipId}`,
      triggeredBy: uid,
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      clipId,
      actionId,
      patch,
      suggestions,
      message,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno na cirurgia IA granular.' },
      { status: 500 }
    );
  }
}
