import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { saveGeneratedMediaToStorage } from '@/lib/server/storage-media-save';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  let ownerUid = 'unknown';
  let model = 'fish-speech-1.5';
  try {
    const auth = await requirePublicApiKey(request);
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      text?: string;
      voiceProfile?: string;
      referenceAudioUrl?: string;
      brandId?: string;
    };
    if (!body.text?.trim()) {
      return NextResponse.json({ error: 'Campo obrigatório: text.' }, { status: 400 });
    }

    const gpuUrl = (process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de voz indisponível no momento.' }, { status: 503 });
    }

    model = body.voiceProfile === 'fast' ? 'kokoro-82m' : 'fish-speech-1.5';
    const res = await fetch(`${gpuUrl}/tts/fish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        text: body.text.trim(),
        voice: model,
        referenceAudioUrl: body.referenceAudioUrl || null,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      audioDataUrl?: string;
      gpuSeconds?: number;
      detail?: string;
    };
    const gpuSeconds = Number(json.gpuSeconds || 0);

    let audioUrl: string | null = null;
    let storagePath: string | null = null;
    if (res.ok && json.audioDataUrl) {
      const saved = await saveGeneratedMediaToStorage({
        ownerUid,
        brandId: body.brandId,
        folder: 'audio',
        extension: 'mp3',
        contentType: 'audio/mpeg',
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
      gpu: { gpuModel: 'nvidia-l4', gpuSeconds, workerStage: 'tts_audio' },
      inputSummary: body.text.trim().slice(0, 120),
      outputSummary: storagePath || (res.ok ? 'ok' : 'error'),
      ...(res.ok ? {} : { errorMessage: json.detail || `HTTP ${res.status}` }),
      triggeredBy: ownerUid,
    });

    return NextResponse.json(
      { ok: res.ok, audioUrl, storagePath, gpuSeconds },
      { status: res.status }
    );
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao sintetizar voz.' }, { status: 500 });
  }
}
