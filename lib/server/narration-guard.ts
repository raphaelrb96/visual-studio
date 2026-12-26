/**
 * Guardas puros e determinísticos para evitar narrações curtas, truncadas
 * ou em loop de repetição (ex.: Qwen 2.5 7B AWQ repetindo blocos até max_tokens).
 */

export interface RepetitionReport {
  isRepetitive: boolean;
  repeatedSentenceCount: number;
  totalSentenceCount: number;
  repeatedNgramRatio: number;
  maxNgramCount: number;
  deduplicatedText: string;
}

export function countNarrationWords(text: string): number {
  const clean = String(text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

export function isTruncatedFragment(text: string): boolean {
  const clean = String(text || '').trim();
  if (!clean) return false;
  return !/[.!?…"»')\]]\s*$/.test(clean);
}

function normalizeForComparison(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoSentences(text: string): string[] {
  const clean = String(text || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const rawParts = clean.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter(Boolean);
  return rawParts.length > 0 ? rawParts : [clean];
}

function tokenJaccard(a: string, b: string): number {
  const toksA = new Set(normalizeForComparison(a).split(' ').filter(Boolean));
  const toksB = new Set(normalizeForComparison(b).split(' ').filter(Boolean));
  if (toksA.size === 0 || toksB.size === 0) return 0;
  let intersection = 0;
  toksA.forEach((t) => {
    if (toksB.has(t)) intersection++;
  });
  const union = toksA.size + toksB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function isSentenceSimilarToAny(candidate: string, existing: string[], threshold = 0.72): boolean {
  const normCand = normalizeForComparison(candidate);
  if (!normCand) return true;
  const candWords = normCand.split(' ').filter(Boolean);
  for (const prev of existing) {
    const normPrev = normalizeForComparison(prev);
    if (!normPrev) continue;
    if (normCand === normPrev) return true;
    if (candWords.length >= 6 && tokenJaccard(normCand, normPrev) >= threshold) {
      return true;
    }
  }
  return false;
}

export function detectNarrationRepetition(text: string): RepetitionReport {
  const clean = String(text || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) {
    return {
      isRepetitive: false,
      repeatedSentenceCount: 0,
      totalSentenceCount: 0,
      repeatedNgramRatio: 0,
      maxNgramCount: 0,
      deduplicatedText: '',
    };
  }

  const sentences = splitIntoSentences(clean);
  const kept: string[] = [];
  let repeatedSentenceCount = 0;

  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i];
    const isLast = i === sentences.length - 1;
    // Descarta fragmento final truncado sem pontuação se já existem frases completas
    if (isLast && kept.length >= 1 && isTruncatedFragment(s)) {
      repeatedSentenceCount++;
      continue;
    }
    if (isSentenceSimilarToAny(s, kept, 0.72)) {
      repeatedSentenceCount++;
      continue;
    }
    kept.push(s);
  }

  const normTokens = normalizeForComparison(clean).split(' ').filter(Boolean);
  const ngramSize = 6;
  const ngramCounts = new Map<string, number>();
  let totalNgrams = 0;
  let duplicateNgrams = 0;
  let maxNgramCount = 0;

  if (normTokens.length >= ngramSize) {
    for (let i = 0; i <= normTokens.length - ngramSize; i++) {
      const gram = normTokens.slice(i, i + ngramSize).join(' ');
      const next = (ngramCounts.get(gram) || 0) + 1;
      ngramCounts.set(gram, next);
      totalNgrams++;
      if (next > 1) duplicateNgrams++;
      if (next > maxNgramCount) maxNgramCount = next;
    }
  }

  const repeatedNgramRatio = totalNgrams > 0 ? Number((duplicateNgrams / totalNgrams).toFixed(3)) : 0;
  const repeatedRatio = sentences.length > 0 ? repeatedSentenceCount / sentences.length : 0;
  const isRepetitive = repeatedRatio > 0.25 || repeatedNgramRatio > 0.25 || maxNgramCount >= 3;

  return {
    isRepetitive,
    repeatedSentenceCount,
    totalSentenceCount: sentences.length,
    repeatedNgramRatio,
    maxNgramCount,
    deduplicatedText: kept.join(' ').trim(),
  };
}

export function trimNarrationAtSentenceBoundary(text: string, maxWords: number): string {
  const clean = String(text || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const limit = Math.max(10, Math.floor(maxWords));
  if (!clean) return '';
  if (countNarrationWords(clean) <= limit) {
    return isTruncatedFragment(clean) ? `${clean}.` : clean;
  }

  const sentences = splitIntoSentences(clean);
  const selected: string[] = [];
  let runningWords = 0;

  for (const s of sentences) {
    const wc = countNarrationWords(s);
    if (runningWords + wc <= limit) {
      selected.push(s);
      runningWords += wc;
    } else {
      break;
    }
  }

  if (selected.length > 0) {
    const joined = selected.join(' ').trim();
    return isTruncatedFragment(joined) ? `${joined}.` : joined;
  }

  // Caso a primeira frase isolada já ultrapasse maxWords, corta na vírgula/palavra mais próxima
  const firstWords = clean.split(' ').slice(0, limit).join(' ').replace(/[,;:\-–—]+$/, '').trim();
  const lastComma = firstWords.lastIndexOf(',');
  const trimmed =
    lastComma > firstWords.length * 0.65
      ? firstWords.slice(0, lastComma).trim()
      : firstWords;
  return isTruncatedFragment(trimmed) ? `${trimmed}.` : trimmed;
}

export function mergeNarrationContinuation(existing: string, continuation: string): string {
  const baseRaw = String(existing || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const contRaw = String(continuation || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!baseRaw) return contRaw;
  if (!contRaw) return baseRaw;

  const base = isTruncatedFragment(baseRaw) ? `${baseRaw}.` : baseRaw;
  const baseSentences = splitIntoSentences(base);
  const tailSentences = baseSentences.slice(-2);
  const contSentences = splitIntoSentences(contRaw);

  let dropIdx = 0;
  while (dropIdx < contSentences.length && isSentenceSimilarToAny(contSentences[dropIdx], tailSentences, 0.72)) {
    dropIdx++;
  }

  const remaining = contSentences.slice(dropIdx).join(' ').trim();
  if (!remaining) return base;
  return `${base} ${remaining}`.replace(/\s+/g, ' ').trim();
}
