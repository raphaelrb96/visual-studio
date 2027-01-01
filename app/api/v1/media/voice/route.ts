import { synthesizeEdgeTtsResilient } from '@/lib/server/edge-tts-resilient';
import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  createSignedMediaUploadTarget,
  finalizeDirectUploadedMedia,
  saveGeneratedMediaToStorage,
} from '@/lib/server/storage-media-save';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';
import { buildMediaCacheHash } from '@/lib/server/orchestration-utils';
import { getPlatformFeatureFlags } from '@/lib/admin/feature-flags-server';
import {
  debitCreditsForJob,
  estimateMediaCreditCost,
  InsufficientCreditsError,
  refundCreditsForJob,
} from '@/lib/billing/credits-engine';

export const dynamic = 'force-dynamic';

function pickEdgePtBrVoice(requestedVoice?: string): string {
  const raw = String(requestedVoice || '').trim();
  const LIVE_EDGE_PTBR_VOICES = new Set([
    'pt-BR-AntonioNeural',
    'pt-BR-FranciscaNeural',
    'pt-BR-ThalitaMultilingualNeural',
  ]);
  const match = raw.match(/(pt-BR-[A-Za-z]+Neural)/);
  if (match && LIVE_EDGE_PTBR_VOICES.has(match[1])) {
    return match[1];
  }
  if (/francisca|thalita|giovanna|brenda|yara|leila|leticia|manuela|elza|femin/i.test(raw)) {
    return 'pt-BR-FranciscaNeural';
  }
  return 'pt-BR-AntonioNeural';
}

function sanitizeEdgeTtsText(rawText: string): string {
  return (
    rawText
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>&]/g, (ch) => (ch === '&' ? ' e ' : ' '))
      .replace(/[\uD800-\uDFFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || 'Narração do vídeo.'
  );
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  let ownerUid = 'unknown';
  let model = 'edge-tts';
  let debitedJobId: string | null = null;
  try {
    const auth = await requirePublicApiKey(request, { requiredScope: 'media:voice' });
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      text?: string;
      voiceProfile?: string;
      voice?: string;
      referenceAudioUrl?: string;
      brandId?: string;
      bypassCache?: boolean;
    };
    if (!body.text?.trim()) {
      return NextResponse.json({ error: 'Campo obrigatório: text.' }, { status: 400 });
    }

    const cleanText = body.text.trim();
    const hasReferenceAudio = Boolean(body.referenceAudioUrl?.trim());
    const profile = String(body.voiceProfile || 'fast').trim().toLowerCase();
    const requiresGpuVoice =
      hasReferenceAudio ||
      profile === 'clone' ||
      profile === 'xtts' ||
      profile === 'xtts-v2' ||
      profile === 'gpu';
    const brandId = body.brandId?.trim() || 'default';
    const voiceKey = `${requiresGpuVoice ? 'xtts-v2' : 'edge-tts'}:${body.voice || 'default'}:${body.referenceAudioUrl || ''}`;
    const specHash = buildMediaCacheHash({
      kind: 'voice',
      model: voiceKey,
      prompt: cleanText,
      ownerScope: `${ownerUid}:${brandId}`,
      outputFormat: requiresGpuVoice ? 'wav' : 'mp3',
    });

    if (!body.bypassCache) {
      try {
        const cacheSnap = await adminDb.collection('ai_media_cache').doc(specHash).get();
        if (cacheSnap.exists && typeof cacheSnap.data()?.mediaUrl === 'string') {
          const cached = cacheSnap.data()!;
          await recordAiUsage({
            provider: 'self_hosted_oss',
            model: requiresGpuVoice ? 'xtts-v2' : 'edge-tts',
            category: 'other',
            feature: 'api_v1_media_voice',
            status: 'success',
            latencyMs: Date.now() - startedAt,
            tokens: {},
            ...(requiresGpuVoice
              ? {
                  gpu: {
                    gpuModel: 'nvidia-l4',
                    gpuSeconds: 0,
                    workerStage: 'tts_audio',
                    workerService: 'ai-media-worker',
                    cacheHit: true,
                  },
                }
              : {}),
            inputSummary: cleanText.slice(0, 120),
            outputSummary: `cache_hit:${specHash.slice(0, 12)}`,
            triggeredBy: ownerUid,
          });
          return NextResponse.json({
            ok: true,
            audioUrl: cached.mediaUrl,
            storagePath: cached.storagePath || null,
            engine: `${requiresGpuVoice ? 'xtts-v2' : 'edge-tts'} (cached)`,
            gpuSeconds: 0,
            cached: true,
          });
        }
      } catch {
        // fail-safe
      }
    }

    // Ramo CPU (Edge TTS resiliente no servidor Next.js — custo $0 GPU) para qualquer síntese padrão sem clonagem
    if (!requiresGpuVoice) {
      model = 'edge-tts';
      const edgeVoice = pickEdgePtBrVoice(body.voice);
      const safeEdgeText = sanitizeEdgeTtsText(cleanText);
      const synth = await synthesizeEdgeTtsResilient({
        text: safeEdgeText,
        voice: edgeVoice,
        lang: 'pt-BR',
        jobContext: { stage: 'api_v1_media_voice', brandId },
      });
      const usedVoice = synth.voiceUsed;
      const dataUrl = `data:audio/mpeg;base64,${synth.audioBuffer.toString('base64')}`;
      const saved = await saveGeneratedMediaToStorage({
        ownerUid,
        brandId: body.brandId,
        folder: 'audio',
        extension: 'mp3',
        contentType: 'audio/mpeg',
        dataUrl,
      });

      await adminDb
        .collection('ai_media_cache')
        .doc(specHash)
        .set(
          {
            specHash,
            kind: 'voice',
            model: 'edge-tts',
            ownerUid,
            brandId,
            mediaUrl: saved.publicUrl,
            storagePath: saved.storagePath,
            gpuSeconds: 0,
            createdAt: new Date().toISOString(),
          },
          { merge: true }
        )
        .catch(() => {});

      await recordAiUsage({
        provider: 'self_hosted_oss',
        model: 'edge-tts',
        category: 'other',
        feature: 'api_v1_media_voice',
        status: 'success',
        latencyMs: Date.now() - startedAt,
        tokens: {},
        inputSummary: cleanText.slice(0, 120),
        outputSummary: `${saved.storagePath} endpoint=${synth.endpointUsed}`,
        triggeredBy: ownerUid,
      });

      return NextResponse.json({
        ok: true,
        audioUrl: saved.publicUrl,
        storagePath: saved.storagePath,
        engine: `edge-tts (${usedVoice})`,
        endpointUsed: synth.endpointUsed,
        gpuSeconds: 0,
      });
    }

    // Ramo Servidor de Mídia (clonagem / TTS local)
    const globalSettings = await getPlatformGlobalSettings().catch(() => null);
    const gpuUrl = (
      globalSettings?.infraEndpoints?.mediaWorkerUrl || getMediaWorkerUrl()
    ).replace(/\/$/, '');
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de voz indisponível no momento.' }, { status: 503 });
    }

    model = 'xtts-v2';
    let allowDirectUpload = true;
    try {
      const flags = await getPlatformFeatureFlags();
      if (flags.enableDirectSignedMediaUpload === false) allowDirectUpload = false;
    } catch {
      // mantém default
    }

    if (auth.tier !== 'internal') {
      const creditCost = estimateMediaCreditCost({ kind: 'voice_clone' });
      if (creditCost > 0) {
        const jobToken = `v1_tts_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        await debitCreditsForJob({
          uid: ownerUid,
          jobId: jobToken,
          cost: creditCost,
          actor: { id: ownerUid, type: 'api', label: 'public_api_v1_voice' },
          reason: `API v1 Voz GPU (${model})`,
        });
        debitedJobId = jobToken;
      }
    }

    const directTarget =
      allowDirectUpload && typeof createSignedMediaUploadTarget === 'function'
        ? await createSignedMediaUploadTarget({
            ownerUid,
            brandId: body.brandId,
            folder: 'audio',
            extension: 'wav',
            contentType: 'audio/wav',
          })
        : null;

    const res = await fetch(`${gpuUrl}/tts/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        text: cleanText,
        voice: body.voice?.trim() || 'xtts-v2',
        referenceAudioUrl: body.referenceAudioUrl?.trim() || null,
        ...(directTarget
          ? { uploadSignedUrl: directTarget.signedUrl, uploadContentType: 'audio/wav' }
          : {}),
      }),
      signal: AbortSignal.timeout(210_000),
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      engine?: string;
      audioDataUrl?: string;
      uploadedDirect?: boolean;
      gpuSeconds?: number;
      detail?: string;
    };
    const gpuSeconds = Number(json.gpuSeconds || 0);
    const usedDirect = Boolean(res.ok && json.uploadedDirect && directTarget);

    let audioUrl: string | null = null;
    let storagePath: string | null = null;
    if (usedDirect && directTarget) {
      if (typeof finalizeDirectUploadedMedia === 'function') {
        await finalizeDirectUploadedMedia(directTarget.storagePath);
      }
      audioUrl = directTarget.publicUrl;
      storagePath = directTarget.storagePath;
    } else if (res.ok && json.audioDataUrl) {
      const isWav = json.audioDataUrl.startsWith('data:audio/wav');
      const saved = await saveGeneratedMediaToStorage({
        ownerUid,
        brandId: body.brandId,
        folder: 'audio',
        extension: isWav ? 'wav' : 'mp3',
        contentType: isWav ? 'audio/wav' : 'audio/mpeg',
        dataUrl: json.audioDataUrl,
      });
      audioUrl = saved.publicUrl;
      storagePath = saved.storagePath;
    }

    if (!res.ok && debitedJobId) {
      await refundCreditsForJob({
        uid: ownerUid,
        jobId: debitedJobId,
        reason: `Estorno API v1 Voz GPU: ${json.detail || `HTTP ${res.status}`}`,
      }).catch(() => {});
      debitedJobId = null;
    }

    if (res.ok && audioUrl) {
      await adminDb
        .collection('ai_media_cache')
        .doc(specHash)
        .set(
          {
            specHash,
            kind: 'voice',
            model,
            ownerUid,
            brandId,
            mediaUrl: audioUrl,
            storagePath,
            gpuSeconds,
            createdAt: new Date().toISOString(),
          },
          { merge: true }
        )
        .catch(() => {});
    }

    await recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'other',
      feature: 'api_v1_media_voice',
      status: res.ok ? 'success' : 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      gpu: {
        gpuModel: 'nvidia-l4',
        gpuSeconds,
        workerStage: 'tts_audio',
        workerService: 'ai-media-worker',
      },
      inputSummary: cleanText.slice(0, 120),
      outputSummary: storagePath || (res.ok ? 'ok' : 'error'),
      ...(res.ok ? {} : { errorMessage: json.detail || `HTTP ${res.status}` }),
      triggeredBy: ownerUid,
    });

    return NextResponse.json(
      { ok: res.ok, audioUrl, storagePath, engine: json.engine || model, gpuSeconds },
      { status: res.status }
    );
  } catch (err) {
    if (debitedJobId) {
      await refundCreditsForJob({
        uid: ownerUid,
        jobId: debitedJobId,
        reason: 'Estorno automático por exceção em API v1 Voz GPU',
      }).catch(() => {});
    }
    if (err instanceof InsufficientCreditsError) {
      return NextResponse.json(
        { error: err.message, code: 'INSUFFICIENT_CREDITS', available: err.available },
        { status: 402 }
      );
    }
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    void recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'other',
      feature: 'api_v1_media_voice',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      inputSummary: 'api_v1_media_voice',
      outputSummary: 'exception',
      errorMessage: err instanceof Error ? err.message : String(err),
      triggeredBy: ownerUid,
    });
    return NextResponse.json({ error: 'Erro ao sintetizar voz.' }, { status: 500 });
  }
}
