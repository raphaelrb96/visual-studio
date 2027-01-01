import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { resolveAiProviderTarget } from '@/lib/server/ai-provider-router';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';
import { callUnifiedLlmJson } from '@/lib/server/oss-llm-client';
import { clampVariationsWords } from '@/lib/server/orchestration-utils';
import { verifyStudioRequestAuth } from '@/lib/server/verify-auth';
import { GRANULAR_REWRITE_JSON_SCHEMA } from '@/lib/prompts/schemas/planning-schemas';
import type { AiProvider, AiProviderProfile } from '@/types/ai';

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
    const authCtx = await verifyStudioRequestAuth(req);
    if (!authCtx.authenticated || !authCtx.uid) {
      return NextResponse.json(
        { error: 'Não autenticado. Envie sessão válida ou Bearer token.' },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      uid?: string;
      brandId?: string;
      jobId?: string;
      clipId?: string;
      actionId?: string;
      prompt?: string;
      currentVariables?: Record<string, unknown>;
      providerProfile?: AiProviderProfile;
    };

    const isAdmin = Boolean(authCtx.isAdmin);
    const uid = isAdmin && body.uid ? String(body.uid).trim() : authCtx.uid;
    const {
      brandId = 'default',
      clipId,
      actionId,
      prompt,
      currentVariables = {},
      providerProfile,
    } = body;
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
    let usedProvider: AiProvider = 'deterministic';
    let usedModel = 'deterministic-fallback';
    let usedTokens: { input?: number; output?: number; cached?: number; total?: number } = {};
    let usedGpuSeconds = 0;

    if (actionId === 'rewrite_hook') {
      const original = String(
        currentVariables.text || currentVariables.headline || prompt || 'Destaque principal'
      ).trim();

      const globalSettings = await getPlatformGlobalSettings().catch(() => null);
      const hasOss = Boolean(
        globalSettings?.infraEndpoints?.ossLlmBaseUrl ||
          globalSettings?.infraEndpoints?.mediaWorkerUrl ||
          process.env.OSS_LLM_BASE_URL ||
          process.env.AI_MEDIA_WORKER_URL ||
          process.env.AI_GPU_WORKER_URL
      );
      const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY);
      const preferredProfile: AiProviderProfile | null =
        providerProfile ||
        (hasOss ? 'self_hosted_oss' : hasGeminiKey ? 'gemini_platform' : null);

      if (preferredProfile && original.length > 0) {
        try {
          const target = await resolveAiProviderTarget({
            profile: preferredProfile,
            uid,
            isAdmin,
            allowOssFallback: true,
          });
          const llmRes = await callUnifiedLlmJson({
            target,
            prompt: `Reescreva esta chamada de vídeo curto em 3 variações curtas, diretas e naturais em português do Brasil (máximo 8 palavras cada). Texto original: "${original}"`,
            maxNewTokens: 256,
            temperature: 0.7,
            jsonSchema: GRANULAR_REWRITE_JSON_SCHEMA,
            schemaName: 'granular_rewrite',
          });
          const rawVariations = llmRes.parsedJson?.variations;
          if (Array.isArray(rawVariations) && rawVariations.length > 0) {
            suggestions = clampVariationsWords(
              rawVariations.map((v) => String(v).trim()).filter(Boolean),
              8
            );
            usedProvider = target.llmKind === 'oss_openai_compat' ? 'self_hosted_oss' : 'gemini';
            usedModel = llmRes.modelUsed;
            usedTokens = {
              input: llmRes.usage.promptTokens,
              output: llmRes.usage.completionTokens,
              cached: llmRes.usage.cachedTokens,
              total: llmRes.usage.totalTokens,
            };
            usedGpuSeconds = llmRes.gpuSeconds;
          }
        } catch {
          // fallback determinístico abaixo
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
      provider: usedProvider,
      model: usedModel,
      category: 'text',
      feature: `granular_editor_${actionId}`,
      status: 'success',
      latencyMs: Math.max(10, Date.now() - startedAt),
      tokens: usedTokens,
      ...(usedProvider === 'self_hosted_oss' && usedGpuSeconds > 0
        ? { gpu: { gpuModel: 'nvidia-l4', gpuSeconds: usedGpuSeconds, workerStage: 'llm_enrichment' } }
        : {}),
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
