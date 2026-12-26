import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EdgeTTS } from 'node-edge-tts';
import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  createSignedMediaUploadTarget,
  finalizeDirectUploadedMedia,
  saveGeneratedMediaToStorage,
} from '@/lib/server/storage-media-save';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';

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
  try {
    const auth = await requirePublicApiKey(request);
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      text?: string;
      voiceProfile?: string;
      voice?: string;
      referenceAudioUrl?: string;
      brandId?: string;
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

    // Ramo CPU (Edge TTS — custo $0 GPU) para qualquer síntese padrão sem clonagem
    if (!requiresGpuVoice) {
      model = 'edge-tts';
      const edgeVoice = pickEdgePtBrVoice(body.voice);
      const safeEdgeText = sanitizeEdgeTtsText(cleanText);
      const tmpMp3 = path.join(
        os.tmpdir(),
        `vt_v1_tts_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.mp3`
      );
      let usedVoice = edgeVoice;
      try {
        try {
          const tts = new EdgeTTS({ voice: edgeVoice, lang: 'pt-BR' });
          await tts.ttsPromise(safeEdgeText, tmpMp3);
        } catch (edgeErr) {
          usedVoice = 'pt-BR-AntonioNeural';
          const ultraClean =
            safeEdgeText.replace(/[^\p{L}\p{N}\s.,!?;:()\-]/gu, ' ').replace(/\s+/g, ' ').trim() ||
            'Narração do vídeo.';
          const retryTts = new EdgeTTS({ voice: usedVoice, lang: 'pt-BR' });
          try {
            await retryTts.ttsPromise(ultraClean, tmpMp3);
          } catch {
            throw edgeErr;
          }
        }

        const mp3Buf = fs.readFileSync(tmpMp3);
        const dataUrl = `data:audio/mpeg;base64,${mp3Buf.toString('base64')}`;
        const saved = await saveGeneratedMediaToStorage({
          ownerUid,
          brandId: body.brandId,
          folder: 'audio',
          extension: 'mp3',
          contentType: 'audio/mpeg',
          dataUrl,
        });

        await recordAiUsage({
          provider: 'self_hosted_oss',
          model: 'edge-tts',
          category: 'other',
          feature: 'api_v1_media_voice',
          status: 'success',
          latencyMs: Date.now() - startedAt,
          tokens: {},
          inputSummary: cleanText.slice(0, 120),
          outputSummary: saved.storagePath,
          triggeredBy: ownerUid,
        });

        return NextResponse.json({
          ok: true,
          audioUrl: saved.publicUrl,
          storagePath: saved.storagePath,
          engine: `edge-tts (${usedVoice})`,
          gpuSeconds: 0,
        });
      } finally {
        fs.unlink(tmpMp3, () => {});
      }
    }

    // Ramo GPU (XTTS-v2 — clonagem de voz ou perfil GPU explícito)
    const gpuUrl = getMediaWorkerUrl();
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de voz GPU indisponível no momento.' }, { status: 503 });
    }

    model = 'xtts-v2';
    const directTarget =
      typeof createSignedMediaUploadTarget === 'function'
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
