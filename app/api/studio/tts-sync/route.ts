import { NextRequest, NextResponse } from 'next/server';
import { EdgeTTS } from 'node-edge-tts';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  buildFallbackSyncedWords,
  extractPtBrVisemes,
  type SyncedWordTiming,
} from '@/lib/tts-viseme-sync';

export const dynamic = 'force-dynamic';

// Polyfill defensivo para compatibilidade Webpack/bufferutil
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const bu = require('bufferutil');
  if (bu && typeof bu.mask !== 'function') {
    bu.mask = function (source: Uint8Array, mask: Uint8Array, output: Uint8Array, offset: number, length: number) {
      for (let i = 0; i < length; i++) output[offset + i] = source[i] ^ mask[i & 3];
    };
    bu.unmask = function (buffer: Uint8Array, mask: Uint8Array) {
      for (let i = 0; i < buffer.length; i++) buffer[i] ^= mask[i & 3];
    };
  }
} catch {
  // bufferutil ausente
}

const VOICE_ALIASES: Record<string, string> = {
  thalita: 'pt-BR-ThalitaNeural',
  'pt-br-thalitamultilingualneural': 'pt-BR-ThalitaNeural',
  antonio: 'pt-BR-AntonioNeural',
  francisca: 'pt-BR-FranciscaNeural',
  nicolau: 'pt-BR-NicolauNeural',
};

/**
 * POST /api/studio/tts-sync
 * Sintetiza áudio neural PT-BR via `node-edge-tts` com `saveSubtitles: true`
 * retornando MP3 (data URL) + `words[]` reais (em segundos) e visemas PT-BR.
 * Nota: Prévias de Modelos de Vídeo usam áudios estáticos pré-gerados (`MODEL_NARRATIONS_MANIFEST`),
 * reservando esta rota para textos customizados no Editor / Textos Animados.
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

    const rawVoice = String(body.voice || 'pt-BR-FranciscaNeural').trim();
    const voice = VOICE_ALIASES[rawVoice.toLowerCase()] || rawVoice;
    const rate = String(body.rate || '+4%').trim();

    const tempBase = path.join(os.tmpdir(), `tts_sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.mp3`);
    const tempSub = `${tempBase}.json`;

    try {
      const tts = new EdgeTTS({
        voice,
        lang: 'pt-BR',
        rate,
        saveSubtitles: true,
        timeout: 10000,
      });

      await tts.ttsPromise(text, tempBase);

      if (!fs.existsSync(tempBase) || fs.statSync(tempBase).size < 200) {
        throw new Error('Áudio neural não gerado.');
      }

      const audioBuffer = fs.readFileSync(tempBase);
      const audioDataUrl = `data:audio/mpeg;base64,${audioBuffer.toString('base64')}`;

      let words: SyncedWordTiming[] = [];
      if (fs.existsSync(tempSub)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(tempSub, 'utf8')) as Array<{
            part?: string;
            start?: number;
            end?: number;
          }>;
          words = parsed.reduce<SyncedWordTiming[]>((acc, item) => {
            const word = String(item.part || '').trim();
            if (!word) return acc;
            const startSec = Number(((Number(item.start) || 0) / 1000).toFixed(3));
            const endSec = Math.max(startSec + 0.06, Number(((Number(item.end) || 0) / 1000).toFixed(3)));
            const visemeTrack = extractPtBrVisemes(word);
            acc.push({
              word,
              startSec,
              endSec,
              viseme: visemeTrack[0] || 'aa',
              visemeTrack,
            });
            return acc;
          }, []);
        } catch {
          words = [];
        }
      }

      const fallback = buildFallbackSyncedWords(text);
      const finalWords = words.length > 0 ? words : fallback.words;
      const durationSec =
        finalWords.length > 0
          ? Number((finalWords[finalWords.length - 1].endSec + 0.18).toFixed(3))
          : fallback.durationSec;

      return NextResponse.json({
        ok: true,
        source: 'node-edge-tts-word-boundary',
        voice,
        durationSec,
        audioDataUrl,
        words: finalWords,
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
    } finally {
      try {
        if (fs.existsSync(tempBase)) fs.unlinkSync(tempBase);
      } catch {
        // ignore
      }
      try {
        if (fs.existsSync(tempSub)) fs.unlinkSync(tempSub);
      } catch {
        // ignore
      }
    }
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro interno no TTS Sync' },
      { status: 500 }
    );
  }
}
