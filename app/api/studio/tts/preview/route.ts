import crypto from 'node:crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { EdgeTTS } from 'node-edge-tts';
import { adminDb } from '@/app/lib/firebase-admin';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';

export const dynamic = 'force-dynamic';

const SAMPLE_6S_TEXT =
  'Olá, esta é uma prévia real de seis segundos da voz escolhida para narrar o seu próximo vídeo com qualidade de estúdio';

const MAX_PREVIEW_CACHE = 40;
const previewCache = new Map<string, { engine: string; audioDataUrl: string; cachedAt: number }>();

function getCachedPreview(key: string) {
  const hit = previewCache.get(key);
  if (!hit) return null;
  previewCache.delete(key);
  previewCache.set(key, hit);
  return hit;
}

function setCachedPreview(key: string, engine: string, audioDataUrl: string) {
  if (previewCache.size >= MAX_PREVIEW_CACHE) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey !== undefined) previewCache.delete(oldestKey);
  }
  previewCache.set(key, { engine, audioDataUrl, cachedAt: Date.now() });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      voiceLib?: string;
      voice?: string;
      referenceAudioUrl?: string;
    };

    const voiceLib = String(body.voiceLib || 'edge-tts').trim();
    const voice = String(body.voice || 'pt-BR-AntonioNeural').trim();
    const refUrl = String(body.referenceAudioUrl || '').trim();
    const cacheKey = `${voiceLib}|${voice}|${refUrl}`;
    const previewHash = crypto.createHash('sha1').update(cacheKey).digest('hex');

    const cached = getCachedPreview(cacheKey);
    if (cached) {
      return NextResponse.json({
        ok: true,
        engine: cached.engine,
        audioDataUrl: cached.audioDataUrl,
        cached: true,
      });
    }

    try {
      const fsSnap = await adminDb.collection('tts_preview_cache').doc(previewHash).get();
      if (fsSnap.exists) {
        const fsData = fsSnap.data() || {};
        if (typeof fsData.audioDataUrl === 'string' && fsData.audioDataUrl) {
          const fsEngine = String(fsData.engine || voiceLib);
          setCachedPreview(cacheKey, fsEngine, fsData.audioDataUrl);
          return NextResponse.json({
            ok: true,
            engine: fsEngine,
            audioDataUrl: fsData.audioDataUrl,
            cached: true,
            cacheLayer: 'firestore',
          });
        }
      }
    } catch {
      // fail-safe
    }

    const persistPreviewCache = async (engine: string, audioDataUrl: string) => {
      if (audioDataUrl.length >= 900_000) return;
      try {
        await adminDb.collection('tts_preview_cache').doc(previewHash).set(
          {
            previewHash,
            voiceLib,
            voice,
            engine,
            audioDataUrl,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch {
        // fail-safe
      }
    };

    const useEdgeTts =
      voiceLib === 'edge-tts' ||
      voice.startsWith('pt-BR-') ||
      (voiceLib !== 'xtts-v2' && !voice.startsWith('xtts-') && !refUrl);

    if (useEdgeTts) {
      const match = voice.match(/(pt-BR-[A-Za-z]+Neural)/);
      const edgeVoice = match ? match[1] : 'pt-BR-AntonioNeural';
      const tmpMp3 = path.join(os.tmpdir(), `vt_prev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp3`);
      try {
        const tts = new EdgeTTS({ voice: edgeVoice, lang: 'pt-BR' });
        await tts.ttsPromise(SAMPLE_6S_TEXT, tmpMp3);
        const buf = fs.readFileSync(tmpMp3);
        const engine = `edge-tts (${edgeVoice})`;
        const audioDataUrl = `data:audio/mpeg;base64,${buf.toString('base64')}`;
        setCachedPreview(cacheKey, engine, audioDataUrl);
        await persistPreviewCache(engine, audioDataUrl);
        return NextResponse.json({
          ok: true,
          engine,
          audioDataUrl,
        });
      } finally {
        fs.unlink(tmpMp3, () => {});
      }
    }

    const gpuUrl = getMediaWorkerUrl();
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
        referenceAudioUrl: refUrl || undefined,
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

    const engine = gpuJson.engine || 'xtts-v2';
    setCachedPreview(cacheKey, engine, gpuJson.audioDataUrl);
    await persistPreviewCache(engine, gpuJson.audioDataUrl);
    return NextResponse.json({
      ok: true,
      engine,
      audioDataUrl: gpuJson.audioDataUrl,
    });
  } catch (err) {
    console.error('[POST /api/studio/tts/preview] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao gerar prévia da voz.' }, { status: 500 });
  }
}
