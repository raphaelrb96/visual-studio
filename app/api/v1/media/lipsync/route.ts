import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requirePublicApiKey(request);
    const body = (await request.json()) as { videoUrl?: string; audioUrl?: string };
    if (!body.videoUrl?.trim() || !body.audioUrl?.trim()) {
      return NextResponse.json({ error: 'Campos obrigatórios: videoUrl e audioUrl.' }, { status: 400 });
    }

    const gpuUrl = (process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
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
        model: 'latentsync-1.6',
      }),
    });

    const json = await res.json().catch(() => ({}));
    return NextResponse.json({ ok: res.ok, ...json }, { status: res.status });
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao processar lip-sync.' }, { status: 500 });
  }
}
