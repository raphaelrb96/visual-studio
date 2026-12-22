import { NextResponse } from 'next/server';
import { adminStorage } from '@/app/lib/firebase-admin';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const auth = await requirePublicApiKey(request);
    const body = (await request.json()) as {
      prompt?: string;
      aspectRatio?: string;
      quality?: 'fast' | 'hd';
      brandId?: string;
    };
    if (!body.prompt?.trim()) {
      return NextResponse.json({ error: 'Campo obrigatório: prompt.' }, { status: 400 });
    }

    const gpuUrl = (process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de imagem indisponível no momento.' }, { status: 503 });
    }

    const model = body.quality === 'hd' ? 'flux-1-dev' : 'z-image-turbo';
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
      ok?: boolean;
      imageDataUrl?: string;
      gpuSeconds?: number;
      gpuModel?: string;
      detail?: string;
    };

    if (!res.ok || !json.imageDataUrl) {
      return NextResponse.json(
        { ok: false, error: json.detail || 'Falha ao gerar imagem na GPU.' },
        { status: res.status || 500 }
      );
    }

    // Decodifica PNG e salva automaticamente no Firebase Storage
    const base64Data = json.imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const fileId = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}.png`;
    const storagePath =
      auth.ownerUid === 'platform'
        ? `global/generated/images/${fileId}`
        : `users/${auth.ownerUid}/brands/${body.brandId || 'default'}/generated/images/${fileId}`;

    const bucket = adminStorage.bucket();
    const file = bucket.file(storagePath);
    await file.save(buffer, {
      metadata: {
        contentType: 'image/png',
        cacheControl: 'public, max-age=31536000',
      },
    });
    await file.makePublic().catch(() => {});

    const imageUrl = `https://storage.googleapis.com/${bucket.name}/${storagePath}`;
    const gpuSeconds = Number(json.gpuSeconds || 0);

    await recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'image',
      feature: 'api_v1_media_image',
      mode: 'standard',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: { input: 0, output: 0, thinking: 0, cached: 0, total: 0 },
      media: { imagesCount: 1 },
      inputSummary: body.prompt.trim().slice(0, 120),
      outputSummary: storagePath,
      triggeredBy: auth.ownerUid,
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      imageUrl,
      storagePath,
      gpuSeconds,
    });
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[POST /api/v1/media/image] error:', err);
    return NextResponse.json({ error: 'Erro ao gerar e salvar imagem.' }, { status: 500 });
  }
}
