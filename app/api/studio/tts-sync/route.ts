import { NextRequest, NextResponse } from 'next/server';
import { Communicate } from 'edge-tts-universal';
import {
  buildFallbackSyncedWords,
  extractPtBrVisemes,
  type SyncedWordTiming,
} from '@/lib/tts-viseme-sync';

export const dynamic = 'force-dynamic';

const VOICE_ALIASES: Record<string, string> = {
  thalita: 'pt-BR-ThalitaMultilingualNeural',
  antonio: 'pt-BR-AntonioNeural',
  francisca: 'pt-BR-FranciscaNeural',
  nicolau: 'pt-BR-NicolauNeural',
};

/**
 * POST /api/studio/tts-sync
 * Sintetiza áudio neural PT-BR via Edge TTS capturando eventos reais `WordBoundary`
 * e retorna áudio MP3 (data URL base64) + `words[]` com timestamps em segundos e visemas PT-BR.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      text?: string;
      voice?: string;
      rate?: string;
    };

    const text = String(body.text || '').trim().slice(0, 1400);
    if (!text) {
      return NextResponse.json(
        { ok: false, error: 'Informe o texto para síntese neural sincronizada.' },
        { status: 400 }
      );
    }

    const rawVoice = String(body.voice || 'pt-BR-ThalitaMultilingualNeural').trim();
    const voice = VOICE_ALIASES[rawVoice.toLowerCase()] || rawVoice;
    const rate = String(body.rate || '+0%').trim();

    try {
      const communicate = new Communicate(text, { voice, rate });
      const audioChunks: Buffer[] = [];
      const words: SyncedWordTiming[] = [];

      for await (const chunk of communicate.stream()) {
        if (chunk.type === 'audio' && chunk.data) {
          audioChunks.push(Buffer.from(chunk.data));
        } else if (chunk.type === 'WordBoundary' && chunk.text) {
          const startSec = Number(((chunk.offset || 0) / 10_000_000).toFixed(3));
          const durSec = Math.max(0.05, Number(((chunk.duration || 0) / 10_000_000).toFixed(3)));
          const visemeTrack = extractPtBrVisemes(chunk.text);
          words.push({
            word: chunk.text,
            startSec,
            endSec: Number((startSec + durSec).toFixed(3)),
            viseme: visemeTrack[0] || 'aa',
            visemeTrack,
          });
        }
      }

      if (audioChunks.length === 0) {
        throw new Error('Nenhum chunk de áudio recebido do Edge TTS.');
      }

      const audioBuffer = Buffer.concat(audioChunks);
      const audioDataUrl = `data:audio/mpeg;base64,${audioBuffer.toString('base64')}`;
      const durationSec =
        words.length > 0
          ? Number((words[words.length - 1].endSec + 0.15).toFixed(3))
          : buildFallbackSyncedWords(text).durationSec;

      return NextResponse.json({
        ok: true,
        source: 'edge-tts-word-boundary',
        voice,
        durationSec,
        audioDataUrl,
        words: words.length > 0 ? words : buildFallbackSyncedWords(text).words,
      });
    } catch (ttsErr) {
      console.warn('[POST /api/studio/tts-sync] Fallback sintético:', ttsErr);
      const fb = buildFallbackSyncedWords(text);
      return NextResponse.json({
        ok: true,
        source: 'synthetic-fallback',
        voice,
        durationSec: fb.durationSec,
        audioDataUrl: null,
        words: fb.words,
      });
    }
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro interno no TTS Sync' },
      { status: 500 }
    );
  }
}
