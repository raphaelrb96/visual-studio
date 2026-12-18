/**
 * Visual Studio v8.0 — Etapa 17: Sincronia Real Palavra-a-Palavra & Visemas PT-BR (Lip-Sync)
 *
 * Converte eventos `WordBoundary` do Edge TTS em timestamps exatos (segundos) + visemas fonéticos
 * (`aa`, `ee`, `ih`, `oh`, `ou`, `sil`) compatíveis com:
 * - AnimatedTextRuntime (Karaoke exato no milissegundo da palavra falada)
 * - ProceduralCharacterRuntime (.VRM ExpressionManager, Morph Targets .GLB, Rig 2D/3D)
 */
import type { AnimatedTextWordTiming } from './animated-text';
import type { LipSyncViseme } from '@/components/studio/runtimes/ProceduralCharacterRuntime';

export interface SyncedWordTiming extends AnimatedTextWordTiming {
  viseme: LipSyncViseme;
  visemeTrack?: LipSyncViseme[];
}

/**
 * Extrai a sequência de visemas vocálicos de uma palavra em Português (PT-BR).
 */
export function extractPtBrVisemes(word: string): LipSyncViseme[] {
  const normalized = word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const seq: LipSyncViseme[] = [];
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === 'a') seq.push('aa');
    else if (ch === 'e') seq.push('ee');
    else if (ch === 'i' || ch === 'y') seq.push('ih');
    else if (ch === 'o') seq.push('oh');
    else if (ch === 'u' || ch === 'w') seq.push('ou');
  }
  return seq.length > 0 ? seq : ['aa'];
}

/**
 * Classifica o visema dominante no instante relativo `localProgress01` (0..1) dentro da palavra.
 */
export function classifyWordVisemeAt(word: string, localProgress01: number): LipSyncViseme {
  const seq = extractPtBrVisemes(word);
  const clamped = Math.max(0, Math.min(0.999, localProgress01));
  const idx = Math.floor(clamped * seq.length);
  return seq[idx] || 'aa';
}

/**
 * Resolve qual palavra está sendo falada e qual visema aplicar ao personagem no instante `t` (em segundos).
 */
export function resolveActiveSpeechAt(
  words: SyncedWordTiming[] | undefined,
  t: number
): {
  wordIndex: number;
  word: string | null;
  viseme: LipSyncViseme;
  isSpeaking: boolean;
} {
  if (!words || words.length === 0) {
    return { wordIndex: -1, word: null, viseme: 'sil', isSpeaking: false };
  }

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (t >= w.startSec && t <= w.endSec) {
      const span = Math.max(0.04, w.endSec - w.startSec);
      const localP = (t - w.startSec) / span;
      const track = w.visemeTrack && w.visemeTrack.length > 0 ? w.visemeTrack : extractPtBrVisemes(w.word);
      const vIdx = Math.min(track.length - 1, Math.floor(localP * track.length));
      return {
        wordIndex: i,
        word: w.word,
        viseme: track[vIdx] || w.viseme || 'aa',
        isSpeaking: true,
      };
    }
  }

  return { wordIndex: -1, word: null, viseme: 'sil', isSpeaking: false };
}

/**
 * Gera timestamps sintéticos enriquecidos com visemas quando Edge TTS não estiver disponível offline.
 */
export function buildFallbackSyncedWords(
  text: string,
  wordsPerSec = 2.65
): { durationSec: number; words: SyncedWordTiming[] } {
  const rawWords = text.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return { durationSec: 0, words: [] };

  let cursor = 0.06;
  const words: SyncedWordTiming[] = rawWords.map((word) => {
    const cleanLen = Math.max(2, word.replace(/[^\p{L}\p{N}]/gu, '').length);
    const dur = Math.max(0.16, Math.min(0.75, (cleanLen / 5.2) / wordsPerSec));
    const visemeTrack = extractPtBrVisemes(word);
    const entry: SyncedWordTiming = {
      word,
      startSec: Number(cursor.toFixed(3)),
      endSec: Number((cursor + dur).toFixed(3)),
      viseme: visemeTrack[0] || 'aa',
      visemeTrack,
    };
    const pause = /[.!?]$/.test(word) ? 0.22 : /[,;:]$/.test(word) ? 0.12 : 0.03;
    cursor += dur + pause;
    return entry;
  });

  return {
    durationSec: Number((cursor + 0.12).toFixed(3)),
    words,
  };
}
