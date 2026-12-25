import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { saveGeneratedMediaToStorage } from '@/lib/server/storage-media-save';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  let ownerUid = 'unknown';
  const model = 'facefusion-3';
  try {
    const auth = await requirePublicApiKey(request);
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      sourceFaceUrl?: string;
      targetVideoUrl?: string;
      enhanceFace?: boolean;
      brandId?: string;
    };
    if (!body.sourceFaceUrl?.trim() || !body.targetVideoUrl?.trim()) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: sourceFaceUrl e targetVideoUrl.' },
        { status: 400 }
      );
    }

    const gpuUrl = getMediaWorkerUrl();
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de face-swap indisponível no momento.' }, { status: 503 });
    }

    const res = await fetch(`${gpuUrl}/faceswap/video`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        sourceFaceUrl: body.sourceFaceUrl.trim(),
        targetVideoUrl: body.targetVideoUrl.trim(),
        model,
        enhanceFace: body.enhanceFace !== false,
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
        folder: 'faceswap',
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
      feature: 'api_v1_media_faceswap',
      status: res.ok ? 'success' : 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      gpu: { gpuModel: 'nvidia-l4', gpuSeconds, workerStage: 'generating_assets' },
      inputSummary: body.targetVideoUrl.trim().slice(0, 120),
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
    return NextResponse.json({ error: 'Erro ao processar troca de rosto.' }, { status: 500 });
  }
}
