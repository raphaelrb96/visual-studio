/**
 * Sincronizador Determinístico Narrativa-Primeiro (Narration-First Re-Sync)
 *
 * Sempre que a narração oficial mudar (troca de voz, outra API mais lenta/rápida,
 * alteração de velocidade) e a duração real da narração divergir da soma das cenas,
 * realinha automaticamente `startSec`, `durationSec` e `wordTimings` (legendas)
 * para manter 100% de sincronia visual + legenda + áudio sem cortes nem desvios.
 */

export interface NarrationWordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface SyncableSceneTiming {
  order?: number;
  startSec?: number;
  durationSec?: number;
  narrationText?: string;
  caption?: string;
  spoken?: string;
  isEndCard?: boolean;
  wordTimings?: NarrationWordTiming[];
  [key: string]: unknown;
}

export interface NarrationResyncResult<T extends SyncableSceneTiming> {
  scenes: T[];
  scaled: boolean;
  scaleFactor: number;
  previousTotalSec: number;
  newTotalSec: number;
  captionMode: 'word_boundary' | 'proportional_rescaled' | 'unchanged';
}

function countWords(text: string): number {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/**
 * Gera timestamps proporcionais por palavra (ponderados por comprimento da palavra)
 * dentro da janela [0, durationSec] quando o motor TTS não fornece WordBoundary nativo.
 */
function buildLinearWordTimings(text: string, durationSec: number): NarrationWordTiming[] {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0 || durationSec <= 0.1) return [];
  const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').length));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || words.length;
  const usableDur = Math.max(0.4, durationSec - 0.12);
  let cursor = 0.05;
  return words.map((word, idx) => {
    const share = (weights[idx] / totalWeight) * usableDur;
    const startSec = Number(cursor.toFixed(3));
    cursor += share;
    const endSec = Number(Math.min(durationSec, Math.max(startSec + 0.06, cursor)).toFixed(3));
    return { word, startSec, endSec };
  });
}

/**
 * Normaliza timestamps brutos vindos do Firestore/artefato.
 */
export function sanitizeWordTimings(raw: unknown): NarrationWordTiming[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const word = String(obj.word ?? obj.part ?? '').trim();
      const startSec = Number(obj.startSec ?? (typeof obj.start === 'number' ? obj.start / 1000 : NaN));
      const endSec = Number(obj.endSec ?? (typeof obj.end === 'number' ? obj.end / 1000 : NaN));
      if (!word || !Number.isFinite(startSec) || !Number.isFinite(endSec)) return null;
      return {
        word,
        startSec: Number(Math.max(0, startSec).toFixed(3)),
        endSec: Number(Math.max(startSec + 0.03, endSec).toFixed(3)),
      };
    })
    .filter((w): w is NarrationWordTiming => Boolean(w));
}

/**
 * Extrai timestamps oficiais de palavra associados ao artefato de narração selecionado.
 * Evita reaproveitar timestamps antigos de outra voz quando o artefato selecionado pertence
 * a uma API sem WordBoundary (ex.: XTTS-v2) e possui duração incompatível!
 */
export function resolveOfficialWordTimingsForNarration(args: {
  selectedArtifactMeta?: Record<string, unknown> | null;
  selectedDurationSec: number;
  nodeOutputWordTimings?: unknown;
  nodeOutputDurationSec?: number;
}): NarrationWordTiming[] {
  const fromArtifact = sanitizeWordTimings(args.selectedArtifactMeta?.wordTimings);
  if (fromArtifact.length >= 2) {
    return fromArtifact;
  }
  const fromNode = sanitizeWordTimings(args.nodeOutputWordTimings);
  if (fromNode.length >= 2) {
    const lastWordEnd = fromNode[fromNode.length - 1].endSec;
    // Só reaproveita timestamps do node.output se a duração bater (<= 1.2s de diferença)
    if (Math.abs(lastWordEnd - args.selectedDurationSec) <= 1.2) {
      return fromNode;
    }
  }
  return [];
}

/**
 * Realinha todas as cenas narrativas (excluindo End-Card fixo) para a duração oficial da narração.
 *
 * 1) Se houver `globalWordTimings` reais da narração oficial: fatia exatamente as palavras por cena,
 *    derivando `startSec`, `durationSec` e `wordTimings` relativos perfeitos!
 * 2) Caso contrário (ex.: voz trocada via XTTS/outra API sem WordBoundary), detecta automaticamente
 *    a diferença de duração (`|somaAtual - targetDurationSec| > 0.20s`) e aplica fator proporcional
 *    exato (`scaleFactor`) em cada cena e em suas legendas, aplicando a lentidão/aceleração exata!
 */
export function realignScenesToNarration<T extends SyncableSceneTiming>(args: {
  scenes: T[];
  targetDurationSec: number;
  globalWordTimings?: NarrationWordTiming[];
  /** Força re-fatiamento/reescala mesmo que a diferença total seja pequena (ex.: ao trocar de voz) */
  forceResync?: boolean;
}): NarrationResyncResult<T> {
  const { scenes, forceResync = false } = args;
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return {
      scenes: [],
      scaled: false,
      scaleFactor: 1,
      previousTotalSec: 0,
      newTotalSec: 0,
      captionMode: 'unchanged',
    };
  }

  // Separa eventuais cenas fixas de End-Card para nunca esticá-las com a narração
  const narrativeScenes = scenes.filter((s) => s.isEndCard !== true);
  const trailingEndCards = scenes.filter((s) => s.isEndCard === true);

  if (narrativeScenes.length === 0) {
    return {
      scenes,
      scaled: false,
      scaleFactor: 1,
      previousTotalSec: 0,
      newTotalSec: 0,
      captionMode: 'unchanged',
    };
  }

  const targetDur = Math.max(2, Number(args.targetDurationSec) || 0);
  const previousTotalSec = Number(
    narrativeScenes
      .reduce((acc, sc) => acc + Math.max(0.8, Number(sc.durationSec || 0) || 4), 0)
      .toFixed(2)
  );
  const globalWords = sanitizeWordTimings(args.globalWordTimings);
  const diffSec = Math.abs(previousTotalSec - targetDur);

  // Checa se alguma cena já está com legendas dessincronizadas em relação à própria duração
  const hasCaptionDrift = narrativeScenes.some((sc) => {
    const wt = sanitizeWordTimings(sc.wordTimings);
    if (wt.length === 0) return false;
    const scDur = Math.max(1, Number(sc.durationSec || 4));
    const lastEnd = wt[wt.length - 1].endSec;
    return lastEnd > scDur + 0.4 || (scDur >= 3 && lastEnd < scDur * 0.55);
  });

  if (!forceResync && diffSec <= 0.22 && !hasCaptionDrift) {
    return {
      scenes,
      scaled: false,
      scaleFactor: 1,
      previousTotalSec,
      newTotalSec: previousTotalSec,
      captionMode: 'unchanged',
    };
  }

  const scaleFactor = Number((targetDur / Math.max(0.5, previousTotalSec)).toFixed(4));

  // Caminho A: Temos WordBoundary real da narração oficial → re-fatia exatamente palavra por palavra!
  if (globalWords.length >= narrativeScenes.length) {
    const sceneWordCounts = narrativeScenes.map((sc) =>
      Math.max(1, countWords(String(sc.narrationText || sc.spoken || sc.caption || '')))
    );
    const totalSceneWords = sceneWordCounts.reduce((a, b) => a + b, 0) || narrativeScenes.length;

    let wordCursor = 0;
    let timeCursor = 0;
    const resyncedNarrative: T[] = narrativeScenes.map((sc, idx) => {
      const isLast = idx === narrativeScenes.length - 1;
      const desiredWords = isLast
        ? globalWords.length - wordCursor
        : Math.max(
            1,
            Math.round((sceneWordCounts[idx] / totalSceneWords) * globalWords.length)
          );
      const remainingMinForOthers = narrativeScenes.length - 1 - idx;
      const sliceCount = isLast
        ? Math.max(0, globalWords.length - wordCursor)
        : Math.max(1, Math.min(desiredWords, globalWords.length - wordCursor - remainingMinForOthers));
      const sliceWords = globalWords.slice(wordCursor, wordCursor + sliceCount);
      wordCursor += sliceCount;

      const scStart = Number(timeCursor.toFixed(2));
      const scEnd = isLast
        ? Number(Math.max(scStart + 1.2, targetDur).toFixed(2))
        : sliceWords.length > 0
          ? Number(Math.max(scStart + 1.2, sliceWords[sliceWords.length - 1].endSec + 0.08).toFixed(2))
          : Number((scStart + targetDur / narrativeScenes.length).toFixed(2));
      const scDur = Number(Math.max(1.2, scEnd - scStart).toFixed(2));
      timeCursor = scStart + scDur;

      const relativeWordTimings: NarrationWordTiming[] = sliceWords.map((w) => ({
        word: w.word,
        startSec: Number(Math.max(0, w.startSec - scStart).toFixed(3)),
        endSec: Number(Math.min(scDur, Math.max(0.05, w.endSec - scStart)).toFixed(3)),
      }));

      return {
        ...sc,
        startSec: scStart,
        durationSec: scDur,
        wordTimings:
          relativeWordTimings.length > 0
            ? relativeWordTimings
            : buildLinearWordTimings(String(sc.narrationText || sc.spoken || sc.caption || ''), scDur),
      };
    });

    const newTotalSec = Number(timeCursor.toFixed(2));
    const reattachedEndCards = trailingEndCards.map((ec) => {
      const ecDur = Number(ec.durationSec || 3.5);
      const startSec = Number(timeCursor.toFixed(2));
      timeCursor += ecDur;
      return { ...ec, startSec, durationSec: ecDur };
    });

    return {
      scenes: [...resyncedNarrative, ...reattachedEndCards],
      scaled: true,
      scaleFactor,
      previousTotalSec,
      newTotalSec,
      captionMode: 'word_boundary',
    };
  }

  // Caminho B: Sem WordBoundary real (ex.: XTTS-v2 ou outra API mais lenta/rápida)
  // Aplica o fator exato de lentidão/aceleração em cada cena + reescala todas as legendas proporcionalmente!
  let timeCursor = 0;
  const resyncedNarrative: T[] = narrativeScenes.map((sc, idx) => {
    const isLast = idx === narrativeScenes.length - 1;
    const oldDur = Math.max(1, Number(sc.durationSec || previousTotalSec / narrativeScenes.length));
    const rawNewDur = isLast
      ? Math.max(1.2, targetDur - timeCursor)
      : Math.max(1.2, oldDur * scaleFactor);
    const newDur = Number(rawNewDur.toFixed(2));
    const scStart = Number(timeCursor.toFixed(2));
    timeCursor = Number((timeCursor + newDur).toFixed(2));

    const existingWords = sanitizeWordTimings(sc.wordTimings);
    let newWordTimings: NarrationWordTiming[];
    if (existingWords.length > 0) {
      const localRatio = newDur / Math.max(0.5, oldDur);
      newWordTimings = existingWords.map((w) => ({
        word: w.word,
        startSec: Number(Math.max(0, Math.min(newDur - 0.04, w.startSec * localRatio)).toFixed(3)),
        endSec: Number(Math.max(0.05, Math.min(newDur, w.endSec * localRatio)).toFixed(3)),
      }));
    } else {
      newWordTimings = buildLinearWordTimings(
        String(sc.narrationText || sc.spoken || sc.caption || ''),
        newDur
      );
    }

    return {
      ...sc,
      startSec: scStart,
      durationSec: newDur,
      wordTimings: newWordTimings,
    };
  });

  const newTotalSec = Number(timeCursor.toFixed(2));
  const reattachedEndCards = trailingEndCards.map((ec) => {
    const ecDur = Number(ec.durationSec || 3.5);
    const startSec = Number(timeCursor.toFixed(2));
    timeCursor += ecDur;
    return { ...ec, startSec, durationSec: ecDur };
  });

  return {
    scenes: [...resyncedNarrative, ...reattachedEndCards],
    scaled: true,
    scaleFactor,
    previousTotalSec,
    newTotalSec,
    captionMode: 'proportional_rescaled',
  };
}
