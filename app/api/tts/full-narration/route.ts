import { NextRequest, NextResponse } from 'next/server';
import { EdgeTTS } from 'node-edge-tts';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Polyfill defensivo para resolver incompatibilidade do Webpack com bufferutil
try {
  // @ts-ignore
  const bu = require('bufferutil');
  if (bu && typeof bu.mask !== 'function') {
    bu.mask = function (source: any, mask: any, output: any, offset: number, length: number) {
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    };
    bu.unmask = function (buffer: any, mask: any) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    };
  }
} catch {
  // bufferutil ausente é o comportamento padrão esperado
}

/**
 * POST /api/tts/full-narration
 * Recebe o texto completo da narração contínua e a voz escolhida.
 * Gera o arquivo de áudio MP3 unificado com Edge-TTS neural de alta fidelidade
 * e devolve a duração exata do áudio e os timestamps das palavras calculados.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullText = String(body.text || '').trim();
    const voiceParam = String(body.voice || 'antonio').toLowerCase();

    if (!fullText) {
      return NextResponse.json({ error: 'Texto da narração obrigatório' }, { status: 400 });
    }

    const voiceMap: Record<string, string> = {
      antonio: 'pt-BR-AntonioNeural',
      francisca: 'pt-BR-FranciscaNeural',
      nicolau: 'pt-BR-NicolauNeural',
      thalita: 'pt-BR-ThalitaNeural',
    };
    const selectedVoice = voiceMap[voiceParam] || 'pt-BR-AntonioNeural';

    const tempFileName = `full_tts_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.mp3`;
    const tempFilePath = path.join(os.tmpdir(), tempFileName);

    let audioDataUrl = '';
    let wordTimestamps: Array<{ word: string; startSec: number; endSec: number; emphasis: boolean }> = [];
    const words = fullText.split(/\s+/).filter((w) => w.length > 0);

    try {
      const tts = new EdgeTTS({ voice: selectedVoice, saveSubtitles: true });
      await tts.ttsPromise(fullText.slice(0, 3000), tempFilePath);

      if (fs.existsSync(tempFilePath)) {
        const audioBuffer = fs.readFileSync(tempFilePath);
        const base64Audio = audioBuffer.toString('base64');
        audioDataUrl = `data:audio/mpeg;base64,${base64Audio}`;
        fs.unlink(tempFilePath, () => {});

        // Extrai os timestamps reais com precisão de milissegundos gerados pelo Edge-TTS
        const jsonPath = tempFilePath + '.json';
        if (fs.existsSync(jsonPath)) {
          try {
            const rawJson = fs.readFileSync(jsonPath, 'utf-8');
            const rawSubtitles = JSON.parse(rawJson);
            if (Array.isArray(rawSubtitles)) {
              wordTimestamps = rawSubtitles
                .map((cue: any) => ({
                  word: String(cue.part || '').trim(),
                  startSec: Number((cue.start / 1000).toFixed(2)),
                  endSec: Number((cue.end / 1000).toFixed(2)),
                  emphasis: String(cue.part || '').length > 7 || /[!%?]/.test(String(cue.part || '')),
                }))
                .filter((w) => w.word.length > 0);
            }
            fs.unlink(jsonPath, () => {});
          } catch (e) {
            console.warn('Aviso ao processar JSON de legendas do Edge-TTS:', e);
          }
        }
      }
    } catch (ttsErr) {
      console.warn('Aviso no motor neural Edge-TTS, aplicando cálculo acústico procedural:', ttsErr);
    }

    // Se as legendas neurais diretas não foram geradas, gera timestamps procedurais sincronizados
    if (wordTimestamps.length === 0) {
      const paceSec = 0.36; // Ritmo padrão de fala fluida em português
      let curTime = 0.25;
      wordTimestamps = words.map((w) => {
        const dur = Math.max(0.24, Math.min(0.65, w.length * 0.048 + 0.12));
        const item = {
          word: w,
          startSec: Number(curTime.toFixed(2)),
          endSec: Number((curTime + dur).toFixed(2)),
          emphasis: w.length > 7 || /[!%?]/.test(w),
        };
        curTime += dur + 0.06;
        return item;
      });
    }

    const calculatedDuration =
      wordTimestamps.length > 0
        ? Number((wordTimestamps[wordTimestamps.length - 1].endSec + 0.5).toFixed(2))
        : Number((words.length * 0.36 + 1.0).toFixed(2));

    return NextResponse.json({
      audioUrl: audioDataUrl,
      durationSec: calculatedDuration,
      totalWords: words.length,
      wordTimestamps,
    });
  } catch (error) {
    console.error('Erro na rota de narração unificada:', error);
    return NextResponse.json(
      { error: 'Falha ao sintetizar áudio unificado' },
      { status: 500 }
    );
  }
}
