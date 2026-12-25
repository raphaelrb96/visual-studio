import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { saveGeneratedMediaToStorage } from '@/lib/server/storage-media-save';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  let ownerUid = 'unknown';
  const model = 'latentsync-1.6';
  try {
    const auth = await requirePublicApiKey(request);
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      videoUrl?: string;
      audioUrl?: string;
      brandId?: string;
    };
    if (!body.videoUrl?.trim() || !body.audioUrl?.trim()) {
      return NextResponse.json({ error: 'Campos obrigatórios: videoUrl e audioUrl.' }, { status: 400 });
    }

    const gpuUrl = getMediaWorkerUrl();
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de lip-sync indisponível no momento.' }, { status: 503 });
    }

    const res = await fetch(`${gpuUrl}/lipsync/latentsync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        videoUrl: body.videoUrl.trim(),
        audioUrl: body.audioUrl.trim(),
        model,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      videoDataUrl?: string;
      gpuSeconds?: number;
      detail?: string;
    };
    const gpuSeconds = Number(json.gpuSeconds || 0);

    let outputUrl: string | null = null;
    let storagePath: string | null = null;
    if (res.ok && json.videoDataUrl) {
      const saved = await saveGeneratedMediaToStorage({
        ownerUid,
        brandId: body.brandId,
        folder: 'lipsync',
        extension: 'mp4',
        contentType: 'video/mp4',
        dataUrl: json.videoDataUrl,
      });
      outputUrl = saved.publicUrl;
      storagePath = saved.storagePath;
    }

    await recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'video',
      feature: 'api_v1_media_lipsync',
      status: res.ok ? 'success' : 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      gpu: { gpuModel: 'nvidia-l4', gpuSeconds, workerStage: 'lipsync' },
      inputSummary: body.videoUrl.trim().slice(0, 120),
      outputSummary: storagePath || (res.ok ? 'ok' : 'error'),
      ...(res.ok ? {} : { errorMessage: json.detail || `HTTP ${res.status}` }),
      triggeredBy: ownerUid,
    });

    return NextResponse.json(
      { ok: res.ok, outputUrl, storagePath, gpuSeconds },
      { status: res.status }
    );
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao processar lip-sync.' }, { status: 500 });
  }
}
