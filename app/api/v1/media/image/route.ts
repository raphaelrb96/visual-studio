import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { saveGeneratedMediaToStorage } from '@/lib/server/storage-media-save';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  let ownerUid = 'unknown';
  let model = process.env.V1_FAST_IMAGE_MODEL || 'sdxl-turbo';
  try {
    const auth = await requirePublicApiKey(request);
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      prompt?: string;
      aspectRatio?: string;
      quality?: 'fast' | 'hd';
      brandId?: string;
    };
    if (!body.prompt?.trim()) {
      return NextResponse.json({ error: 'Campo obrigatório: prompt.' }, { status: 400 });
    }

    const gpuUrl = getMediaWorkerUrl();
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de imagem indisponível no momento.' }, { status: 503 });
    }

    const fastImageModel = process.env.V1_FAST_IMAGE_MODEL || 'sdxl-turbo';
    const hdImageModel = process.env.V1_HD_IMAGE_MODEL || 'sdxl-turbo';
    model = body.quality === 'hd' ? hdImageModel : fastImageModel;
    const res = await fetch(`${gpuUrl}/image/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        prompt: body.prompt.trim(),
        model,
        aspectRatio: body.aspectRatio || '9:16',
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      imageDataUrl?: string;
      gpuSeconds?: number;
      detail?: string;
    };

    const gpuSeconds = Number(json.gpuSeconds || 0);
    if (!res.ok || !json.imageDataUrl) {
      await recordAiUsage({
        provider: 'self_hosted_oss',
        model,
        category: 'image',
        feature: 'api_v1_media_image',
        status: 'error',
        latencyMs: Date.now() - startedAt,
        tokens: {},
        gpu: { gpuModel: 'nvidia-l4', gpuSeconds, workerStage: 'generating_assets' },
        inputSummary: body.prompt.trim().slice(0, 120),
        outputSummary: 'error',
        errorMessage: json.detail || `HTTP ${res.status}`,
        triggeredBy: ownerUid,
      });
      return NextResponse.json(
        { ok: false, error: json.detail || 'Falha ao gerar imagem na GPU.' },
        { status: res.status || 500 }
      );
    }

    const saved = await saveGeneratedMediaToStorage({
      ownerUid,
      brandId: body.brandId,
      folder: 'images',
      extension: 'png',
      contentType: 'image/png',
      dataUrl: json.imageDataUrl,
    });

    await recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'image',
      feature: 'api_v1_media_image',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      media: { imagesCount: 1 },
      gpu: { gpuModel: 'nvidia-l4', gpuSeconds, workerStage: 'generating_assets' },
      inputSummary: body.prompt.trim().slice(0, 120),
      outputSummary: saved.storagePath,
      triggeredBy: ownerUid,
    });

    return NextResponse.json({
      ok: true,
      imageUrl: saved.publicUrl,
      storagePath: saved.storagePath,
      gpuSeconds,
    });
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    await recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'image',
      feature: 'api_v1_media_image',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      inputSummary: 'api_v1_media_image',
      outputSummary: 'exception',
      errorMessage: err instanceof Error ? err.message : String(err),
      triggeredBy: ownerUid,
    });
    return NextResponse.json({ error: 'Erro ao gerar e salvar imagem.' }, { status: 500 });
  }
}
