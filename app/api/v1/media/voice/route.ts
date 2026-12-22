import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requirePublicApiKey(request);
    const body = (await request.json()) as {
      text?: string;
      voiceProfile?: string;
      referenceAudioUrl?: string;
    };
    if (!body.text?.trim()) {
      return NextResponse.json({ error: 'Campo obrigatório: text.' }, { status: 400 });
    }

    const gpuUrl = (process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de voz indisponível no momento.' }, { status: 503 });
    }

    const res = await fetch(`${gpuUrl}/tts/fish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        text: body.text.trim(),
        voice: body.voiceProfile === 'fast' ? 'kokoro-82m' : 'fish-speech-1.5',
        referenceAudioUrl: body.referenceAudioUrl || null,
      }),
    });

    const json = await res.json().catch(() => ({}));
    return NextResponse.json({ ok: res.ok, ...json }, { status: res.status });
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao sintetizar voz.' }, { status: 500 });
  }
}
