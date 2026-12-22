import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requirePublicApiKey(request);
    const body = (await request.json()) as {
      sourceFaceUrl?: string;
      targetVideoUrl?: string;
      enhanceFace?: boolean;
    };
    if (!body.sourceFaceUrl?.trim() || !body.targetVideoUrl?.trim()) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: sourceFaceUrl e targetVideoUrl.' },
        { status: 400 }
      );
    }

    const gpuUrl = (process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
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
        model: 'facefusion-3',
        enhanceFace: body.enhanceFace !== false,
      }),
    });

    const json = await res.json().catch(() => ({}));
    return NextResponse.json({ ok: res.ok, ...json }, { status: res.status });
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao processar troca de rosto.' }, { status: 500 });
  }
}
