import { NextRequest, NextResponse } from 'next/server';
import { synthesizeEdgeTtsResilient } from '@/lib/server/edge-tts-resilient';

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
  // bufferutil ausente
}

/**
 * GET /api/tts?text=...&voice=...
 * Gera áudio MP3 de voz neural humana real em Português (Azure Speech / Edge TTS)
 * Zero som robótico do Google Tradutor!
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const text = searchParams.get('text') || '';
    const voiceParam = searchParams.get('voice') || 'antonio';

    if (!text.trim()) {
      return NextResponse.json({ error: 'Texto obrigatório' }, { status: 400 });
    }

    // Vozes neurais brasileiras ultra realistas
    const voiceMap: Record<string, string> = {
      antonio: 'pt-BR-AntonioNeural',
      francisca: 'pt-BR-FranciscaNeural',
      nicolau: 'pt-BR-NicolauNeural',
      thalita: 'pt-BR-ThalitaNeural',
    };

    const selectedVoice = voiceMap[voiceParam.toLowerCase()] || 'pt-BR-AntonioNeural';

    const synth = await synthesizeEdgeTtsResilient({
      text: text.trim().slice(0, 500),
      voice: selectedVoice,
      lang: 'pt-BR',
      jobContext: { stage: 'api_tts_get' },
    });

    return new NextResponse(new Uint8Array(synth.audioBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('Erro na rota TTS Neural:', error);
    return NextResponse.json(
      { error: 'Falha ao sintetizar voz neural humana' },
      { status: 500 }
    );
  }
}
