import fs from 'fs';
import os from 'os';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { EdgeTTS } from 'node-edge-tts';

export const dynamic = 'force-dynamic';

const SAMPLE_6S_TEXT =
  'Olá, esta é uma prévia real de seis segundos da voz escolhida para narrar o seu próximo vídeo com qualidade de estúdio';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      voiceLib?: string;
      voice?: string;
      referenceAudioUrl?: string;
    };

    const voiceLib = String(body.voiceLib || 'edge-tts').trim();
    const voice = String(body.voice || 'pt-BR-AntonioNeural').trim();

    if (voiceLib === 'edge-tts' || voice.startsWith('pt-BR-')) {
      const match = voice.match(/(pt-BR-[A-Za-z]+Neural)/);
      const edgeVoice = match ? match[1] : 'pt-BR-AntonioNeural';
      const tmpMp3 = path.join(os.tmpdir(), `vt_prev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp3`);
      const tts = new EdgeTTS({ voice: edgeVoice, lang: 'pt-BR' });
      await tts.ttsPromise(SAMPLE_6S_TEXT, tmpMp3);
      const buf = fs.readFileSync(tmpMp3);
      fs.unlink(tmpMp3, () => {});
      return NextResponse.json({
        ok: true,
        engine: `edge-tts (${edgeVoice})`,
        audioDataUrl: `data:audio/mpeg;base64,${buf.toString('base64')}`,
      });
    }

    const gpuUrl = process.env.AI_GPU_WORKER_URL?.trim();
    const secret = process.env.WORKER_SHARED_SECRET?.trim();
    if (!gpuUrl) {
      return NextResponse.json(
        { ok: false, error: 'Servidor GPU não configurado para prévia XTTS-v2.' },
        { status: 503 }
      );
    }

    const gpuRes = await fetch(`${gpuUrl}/tts/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(secret ? { 'x-worker-secret': secret } : {}),
      },
      body: JSON.stringify({
        text: SAMPLE_6S_TEXT,
        voice: voiceLib === 'xtts-v2' ? voice : voiceLib,
        referenceAudioUrl: body.referenceAudioUrl || undefined,
        jobContext: { stage: 'tts_preview_6s', taskLabel: 'PRÉVIA DE VOZ (6s)' },
      }),
      signal: AbortSignal.timeout(120000),
    });

    const gpuJson = await gpuRes.json().catch(() => ({}));
    if (!gpuRes.ok || !gpuJson?.audioDataUrl) {
      return NextResponse.json(
        { ok: false, error: gpuJson?.detail || 'Falha ao gerar prévia da voz na GPU.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      engine: gpuJson.engine || 'xtts-v2',
      audioDataUrl: gpuJson.audioDataUrl,
    });
  } catch (err) {
    console.error('[POST /api/studio/tts/preview] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao gerar prévia da voz.' }, { status: 500 });
  }
}
