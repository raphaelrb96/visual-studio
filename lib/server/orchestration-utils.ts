import crypto from 'node:crypto';
import type { LiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';

/**
 * Executa tarefas assíncronas sobre `items` com concorrência máxima controlada,
 * preservando rigorosamente a ordem original dos índices em `results[index]`.
 */
export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<R>(items.length);
  let cursor = 0;

  const runners = Array.from({ length: limit }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });

  await Promise.all(runners);
  return results;
}

/**
 * Garante deterministicamente (0 tokens de IA) que nenhuma cena tenha `effectId` inválido
 * nem repita o mesmo `effectId` da cena imediatamente anterior.
 */
export function enforceNoConsecutiveEffectRepeats<T extends { effectId?: unknown }>(
  scenes: T[],
  validEffectIds: string[]
): T[] {
  if (scenes.length === 0) return [];
  if (validEffectIds.length === 0) return scenes.map((s) => ({ ...s }));

  const validSet = new Set(validEffectIds);
  let prevEffectId: string | null = null;
  let rotationCursor = 0;

  return scenes.map((scene) => {
    let effectId = typeof scene.effectId === 'string' ? scene.effectId.trim() : '';
    const isInvalid = !effectId || !validSet.has(effectId);
    const isRepeated = prevEffectId !== null && effectId === prevEffectId;

    if (isInvalid || isRepeated) {
      let picked = validEffectIds[rotationCursor % validEffectIds.length];
      if (validEffectIds.length > 1 && picked === prevEffectId) {
        rotationCursor++;
        picked = validEffectIds[rotationCursor % validEffectIds.length];
      }
      rotationCursor++;
      effectId = picked;
    }

    prevEffectId = effectId;
    return {
      ...scene,
      effectId,
    };
  });
}

/**
 * Normaliza prompts de mídia para aumentar cache hit entre variações triviais de casing/pontuação.
 */
export function normalizeMediaPrompt(prompt: string): string {
  return String(prompt || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'`.,!?;:]+|[\s"'`.,!?;:]+$/g, '');
}

/**
 * Gera chave determinística SHA-1 para cache de ativos de mídia gerados na GPU.
 * Isola por `ownerScope` (tenant) e `outputFormat` quando informados.
 */
export function buildMediaCacheHash(params: {
  kind: string;
  model: string;
  aspectRatio?: string;
  prompt: string;
  ownerScope?: string;
  outputFormat?: string;
}): string {
  const parts = [
    String(params.kind || 'image').trim().toLowerCase(),
    String(params.model || 'dreamshaper-xl-v2-turbo').trim().toLowerCase(),
    String(params.aspectRatio || 'default').trim().toLowerCase(),
    normalizeMediaPrompt(params.prompt),
  ];
  if (params.ownerScope) {
    parts.push(`owner:${String(params.ownerScope).trim().toLowerCase()}`);
  }
  if (params.outputFormat) {
    parts.push(`fmt:${String(params.outputFormat).trim().toLowerCase()}`);
  }

  return crypto.createHash('sha1').update(parts.join('|')).digest('hex');
}

const TRAILING_STOPWORDS_PT = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'ou', 'para', 'pra', 'com', 'sem',
  'em', 'no', 'na', 'nos', 'nas', 'que', 'um', 'uma', 'uns', 'umas',
  'o', 'a', 'os', 'as', 'ao', 'aos', 'à', 'às', 'por', 'pelo', 'pela',
  'seu', 'sua', 'seus', 'suas', 'se', 'te', 'como', 'mas',
]);

/**
 * Limita determinísticamente texto de tela (`headline` / `onScreenText`) para caber
 * no limite visual sem cortar palavras no meio nem terminar em preposição/artigo solto.
 */
export function clampHeadlineText(raw: string, maxChars = 28): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  let candidate = clean;
  if (candidate.length > maxChars) {
    const sliced = candidate.slice(0, maxChars);
    const lastSpace = sliced.lastIndexOf(' ');
    candidate =
      lastSpace >= Math.floor(maxChars * 0.45) ? sliced.slice(0, lastSpace).trim() : sliced.trim();
  }
  const words = candidate.split(/\s+/).filter(Boolean);
  while (words.length > 2) {
    const lastWord = words[words.length - 1]
      .toLowerCase()
      .replace(/[.,;:!?—-]+$/g, '');
    if (TRAILING_STOPWORDS_PT.has(lastWord)) {
      words.pop();
    } else {
      break;
    }
  }
  return words.join(' ').replace(/[,;:\s-]+$/g, '').trim();
}

/**
 * Garante que cada variação de gancho respeite o teto máximo de palavras.
 */
export function clampVariationsWords(variations: string[], maxWords = 8): string[] {
  return variations
    .map((v) => {
      const words = String(v || '').trim().split(/\s+/).filter(Boolean);
      return words.slice(0, maxWords).join(' ');
    })
    .filter(Boolean);
}

/**
 * Poda o catálogo vivo mantendo diversidade de categorias e ordenação determinística por `id`,
 * reduzindo 30%-50% dos tokens de entrada e maximizando hits de Prefix Caching no vLLM/Gemini.
 */
export function pruneSnapshotForPrompt(
  snapshot: LiveCloudCatalogSnapshot,
  opts?: {
    styleId?: string;
    preferredEffectIds?: string[];
    maxEffects?: number;
    maxWorlds?: number;
    maxCharacters?: number;
    maxObjects?: number;
    maxStyles?: number;
  }
): LiveCloudCatalogSnapshot {
  const maxEffects = Math.max(1, opts?.maxEffects ?? 28);
  const maxWorlds = Math.max(1, opts?.maxWorlds ?? 8);
  const maxCharacters = Math.max(1, opts?.maxCharacters ?? 8);
  const maxObjects = Math.max(1, opts?.maxObjects ?? 12);
  const maxStyles = Math.max(1, opts?.maxStyles ?? 20);

  const sortedEffects = [...snapshot.effects].sort((a, b) =>
    String(a.id || '').localeCompare(String(b.id || ''))
  );
  const effectById = new Map(sortedEffects.map((e) => [String(e.id || ''), e]));
  const pickedEffects: Array<Record<string, unknown>> = [];
  const pickedIds = new Set<string>();

  for (const prefId of opts?.preferredEffectIds || []) {
    const id = String(prefId || '').trim();
    const item = effectById.get(id);
    if (item && !pickedIds.has(id) && pickedEffects.length < maxEffects) {
      pickedEffects.push(item);
      pickedIds.add(id);
    }
  }

  // Garante diversidade de categorias antes de completar o limite
  const byCategory = new Map<string, Array<Record<string, unknown>>>();
  for (const fx of sortedEffects) {
    const id = String(fx.id || '');
    if (pickedIds.has(id)) continue;
    const cat = String(fx.category || 'motion');
    const bucket = byCategory.get(cat) || [];
    bucket.push(fx);
    byCategory.set(cat, bucket);
  }

  const categories = Array.from(byCategory.keys()).sort();
  let round = 0;
  while (pickedEffects.length < maxEffects) {
    let addedInRound = false;
    for (const cat of categories) {
      const bucket = byCategory.get(cat);
      if (bucket && round < bucket.length && pickedEffects.length < maxEffects) {
        const item = bucket[round];
        const id = String(item.id || '');
        if (!pickedIds.has(id)) {
          pickedEffects.push(item);
          pickedIds.add(id);
          addedInRound = true;
        }
      }
    }
    if (!addedInRound) break;
    round++;
  }

  pickedEffects.sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));

  const sortedStyles = [...snapshot.styles].sort((a, b) => a.id.localeCompare(b.id));
  const stylePicked: typeof snapshot.styles = [];
  const styleIds = new Set<string>();
  if (opts?.styleId) {
    const found = sortedStyles.find((s) => s.id === opts.styleId);
    if (found) {
      stylePicked.push(found);
      styleIds.add(found.id);
    }
  }
  for (const st of sortedStyles) {
    if (stylePicked.length >= maxStyles) break;
    if (!styleIds.has(st.id)) {
      stylePicked.push(st);
      styleIds.add(st.id);
    }
  }
  stylePicked.sort((a, b) => a.id.localeCompare(b.id));

  const worlds = [...snapshot.worlds]
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, maxWorlds);
  const characters = [...snapshot.characters]
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, maxCharacters);
  const objects = [...snapshot.objects]
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, maxObjects);

  return {
    ...snapshot,
    effects: pickedEffects,
    styles: stylePicked,
    worlds,
    characters,
    objects,
  };
}
