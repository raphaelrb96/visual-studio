import { adminDb } from '@/app/lib/firebase-admin';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';
import { BUILTIN_ANIMATED_TEXT_PRESETS, type AnimatedTextPresetRecord } from '@/lib/animated-text';
import { BUILTIN_PROCEDURAL_WORLDS, type EnvironmentBlueprint } from '@/lib/procedural-world/environments';
import { BUILTIN_PROCEDURAL_OBJECTS, type ProceduralObjectBlueprint } from '@/lib/procedural-world/objects';
import { BUILTIN_PROCEDURAL_CHARACTERS, type CharacterBlueprint } from '@/lib/procedural-world/characters';
import { extractEffectVariableSchema } from '@/lib/studio-2d/effect-variable-schema';

const DEPRECATED_3D_CHAR_IDS = new Set([
  'char-xbot-cyber',
  'char-soldier-doc',
  'char-michelle-host',
  'char-vrm-anime-avatar',
  'char-3d-avatar-gltf',
]);

const DEPRECATED_3D_OBJECT_IDS = new Set([
  'obj-retro-tv-3d',
  'obj-vintage-radio-3d',
  'obj-cinema-lantern-3d',
  'obj-scifi-helmet-3d',
]);

const LEGACY_RETIRED_WORLD_IDS = new Set([
  'world-studio-editorial',
  'world-podcast-stage',
  'world-modern-office',
  'world-night-city-parallax',
  'world-low-poly-mountains',
  'world-cartoon-forest',
  'world-cyber-grid-lab',
  'world-deep-space-nebula',
  'world-noir-rain-alley',
  'world-documentary-desert',
  'world-ultrareal-photo-25d',
  'world-ultrareal-video-bg',
]);

export interface CloudAudioAssetSummary {
  id: string;
  title: string;
  category: string;
  role: string;
  storagePath: string;
  durationSec?: number;
  isActive: boolean;
}

export interface LiveCloudCatalogSnapshot {
  fetchedAtIso: string;
  models: VideoModelRecord[];
  effects: Array<Record<string, unknown>>;
  styles: VisualStyleRecord[];
  animatedTexts: AnimatedTextPresetRecord[];
  worlds: EnvironmentBlueprint[];
  objects: ProceduralObjectBlueprint[];
  characters: CharacterBlueprint[];
  audioAssets: CloudAudioAssetSummary[];
  globalSettings: Record<string, unknown>;
}

let snapshotCache: { data: LiveCloudCatalogSnapshot; expiresAt: number } | null = null;
const CACHE_TTL_MS = 30_000;

export function invalidateCloudCatalogCache(): void {
  snapshotCache = null;
}

/**
 * Função pura de merge Cloud-First (testável unitariamente):
 * - Firestore SEMPRE vence o fallback estático;
 * - Qualquer item marcado como `isActive === false` no Firestore é removido da lista ativa;
 * - Itens privados de marca (`scope === 'brand'`) são excluídos do catálogo global;
 * - Itens 3D legados aposentados são ignorados automaticamente.
 */
export function mergeCloudCollection<T extends { id: string }>(params: {
  collection:
    | 'video_models'
    | 'effects'
    | 'styles'
    | 'animated_texts'
    | 'procedural_worlds'
    | 'procedural_objects'
    | 'procedural_characters';
  builtins: T[];
  firestoreDocs: Array<Record<string, unknown> & { id: string }>;
  includeInactive?: boolean;
}): T[] {
  const { collection, builtins, firestoreDocs, includeInactive = false } = params;
  const builtinById = new Map<string, T>();
  const merged = new Map<string, T>();

  for (const b of builtins) {
    if (!b?.id) continue;
    builtinById.set(b.id, b);
    merged.set(b.id, b);
  }

  for (const doc of firestoreDocs) {
    const id = String(doc.id || '');
    if (!id) continue;

    // Respeita ocultação feita pelo ADM imediatamente
    if (!includeInactive && doc.isActive === false) {
      merged.delete(id);
      continue;
    }

    // Não mistura ativos privados de marca no catálogo global
    if (doc.scope === 'brand') {
      continue;
    }

    if (collection === 'procedural_characters') {
      if (!doc.archetype) continue;
      if (DEPRECATED_3D_CHAR_IDS.has(id) && doc.source === 'builtin') continue;
    } else if (collection === 'procedural_objects') {
      if (!doc.kind) continue;
      if (DEPRECATED_3D_OBJECT_IDS.has(id) && doc.source === 'builtin') continue;
    } else if (collection === 'procedural_worlds') {
      if (!doc.preset) continue;
      if (LEGACY_RETIRED_WORLD_IDS.has(id) && !doc.brandId && doc.source !== 'custom') continue;
    }

    const base = builtinById.get(id);
    merged.set(id, { ...(base || {}), ...doc, id } as T);
  }

  return Array.from(merged.values());
}

async function fetchCollectionDocs(col: string): Promise<Array<Record<string, unknown> & { id: string }>> {
  try {
    const snap = await adminDb.collection(col).limit(400).get();
    return snap.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }));
  } catch (err) {
    console.warn(`[cloud-catalog-snapshot] Fallback builtin for ${col}:`, err);
    return [];
  }
}

/**
 * Lê da nuvem (Firestore) o snapshot vivo e unificado de TODOS os ativos globais ativos.
 * Qualquer alteração feita no ADM (editar, ocultar, trocar SFX, remover objeto de cena)
 * invalida este cache imediatamente e passa a valer para 100% dos usuários e prompts.
 */
export async function getLiveCloudCatalogSnapshot(options?: {
  forceRefresh?: boolean;
}): Promise<LiveCloudCatalogSnapshot> {
  const now = Date.now();
  if (!options?.forceRefresh && snapshotCache && snapshotCache.expiresAt > now) {
    return snapshotCache.data;
  }

  const [
    modelsDocs,
    effectsDocs,
    stylesDocs,
    textsDocs,
    worldsDocs,
    objectsDocs,
    charsDocs,
    audioDocs,
    settingsSnap,
  ] = await Promise.all([
    fetchCollectionDocs('video_models'),
    fetchCollectionDocs('effects'),
    fetchCollectionDocs('styles'),
    fetchCollectionDocs('animated_texts'),
    fetchCollectionDocs('procedural_worlds'),
    fetchCollectionDocs('procedural_objects'),
    fetchCollectionDocs('procedural_characters'),
    fetchCollectionDocs('global_audio_assets'),
    adminDb
      .doc('platform_config/global_settings')
      .get()
      .catch(() => null),
  ]);

  const audioAssets: CloudAudioAssetSummary[] = audioDocs
    .filter((a) => a.isActive !== false)
    .map((a) => ({
      id: a.id,
      title: String(a.title || a.displayName || a.name || a.id),
      category: String(a.category || 'sfx'),
      role: String(a.role || a.sfxRole || ''),
      storagePath: String(a.storage_path || a.storagePath || ''),
      durationSec: typeof a.durationSec === 'number' ? a.durationSec : undefined,
      isActive: true,
    }));

  const snapshot: LiveCloudCatalogSnapshot = {
    fetchedAtIso: new Date().toISOString(),
    models: mergeCloudCollection({
      collection: 'video_models',
      builtins: BUILTIN_VIDEO_MODELS,
      firestoreDocs: modelsDocs,
    }),
    effects: mergeCloudCollection({
      collection: 'effects',
      builtins: BUILTIN_EFFECTS as unknown as Array<Record<string, unknown> & { id: string }>,
      firestoreDocs: effectsDocs,
    }),
    styles: mergeCloudCollection({
      collection: 'styles',
      builtins: BUILTIN_VISUAL_STYLES,
      firestoreDocs: stylesDocs,
    }),
    animatedTexts: mergeCloudCollection({
      collection: 'animated_texts',
      builtins: BUILTIN_ANIMATED_TEXT_PRESETS,
      firestoreDocs: textsDocs,
    }),
    worlds: mergeCloudCollection({
      collection: 'procedural_worlds',
      builtins: BUILTIN_PROCEDURAL_WORLDS,
      firestoreDocs: worldsDocs,
    }),
    objects: mergeCloudCollection({
      collection: 'procedural_objects',
      builtins: BUILTIN_PROCEDURAL_OBJECTS,
      firestoreDocs: objectsDocs,
    }),
    characters: mergeCloudCollection({
      collection: 'procedural_characters',
      builtins: BUILTIN_PROCEDURAL_CHARACTERS,
      firestoreDocs: charsDocs,
    }),
    audioAssets,
    globalSettings: settingsSnap?.exists ? settingsSnap.data() || {} : {},
  };

  snapshotCache = { data: snapshot, expiresAt: now + CACHE_TTL_MS };
  return snapshot;
}

// ============================================================================
// Formatadores Compactos 100% Dinâmicos (alimentam o Motor Universal de Prompts)
// Ordenação determinística por `id` ascendente garante byte-for-byte Prefix Cache.
// ============================================================================

function sortByIdAsc<T extends { id?: unknown }>(items: T[]): T[] {
  return items.slice().sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
}

export function formatSnapshotEffects(snapshot: LiveCloudCatalogSnapshot): string {
  return sortByIdAsc(snapshot.effects)
    .map((fx) => {
      const id = String(fx.id);
      const cat = String(fx.category || 'motion');
      const dur = Number(fx.minDurationSec || fx.durationSec || 4);
      const when = String(fx.whenToUse || fx.description || '').slice(0, 68);
      const audioObj = (fx.audio && typeof fx.audio === 'object' ? fx.audio : null) as Record<string, unknown> | null;
      const sfxCount =
        typeof fx.sfxCount === 'number'
          ? fx.sfxCount
          : Array.isArray(audioObj?.sfxCues)
            ? audioObj.sfxCues.length
            : 0;

      // Formata todas as variáveis mapeadas com tipo + min/max caracteres
      const mappedVars = Array.isArray(fx.mappedVariables)
        ? (fx.mappedVariables as Array<Record<string, unknown>>)
        : [];
      let varTokens: string[] = [];
      if (mappedVars.length > 0) {
        varTokens = mappedVars.map((v) => {
          const key = String(v.key || '');
          const type = String(v.type || 'text');
          const minC = Number(v.minChars || 0);
          const maxC = Number(v.maxChars || 0);
          return maxC > 0 ? `${key}[${type} ${minC}..${maxC}c]` : `${key}[${type}]`;
        });
      } else if (fx.variablesSchema && typeof fx.variablesSchema === 'object') {
        varTokens = Object.entries(fx.variablesSchema as Record<string, Record<string, unknown>>).map(
          ([key, meta]) => {
            const type = String(meta?.type || 'text');
            const minC = Number(meta?.minChars || 0);
            const maxC = Number(meta?.maxChars || 0);
            return maxC > 0 ? `${key}[${type} ${minC}..${maxC}c]` : `${key}[${type}]`;
          }
        );
      }

      const varsSummary =
        varTokens.length > 0 ? ` | Vars(${varTokens.length}): ${varTokens.join(', ')}` : '';
      const htmlTpl = typeof fx.htmlTemplate === 'string' ? fx.htmlTemplate : '';
      const cssTpl = typeof fx.cssTemplate === 'string' ? fx.cssTemplate : '';
      const vSlots = htmlTpl ? extractEffectVariableSchema(htmlTpl, cssTpl).visualSlots || [] : [];
      const slotsSummary =
        vSlots.length > 0
          ? ` | Slots: ${vSlots
              .map((s) => `${s.slot}(${s.frameWidth}x${s.frameHeight} ${s.aspectRatio} ${s.viewportAreaPct}% ${s.sizeTier})`)
              .join(', ')}`
          : '';
      return `- \`${id}\` [${cat} · min ${dur}s · ${sfxCount} SFX]${varsSummary}${slotsSummary} — ${when}`;
    })
    .join('\n');
}

export function formatSnapshotModels(snapshot: LiveCloudCatalogSnapshot): string {
  return sortByIdAsc(snapshot.models)
    .map(
      (m) =>
        `- \`${m.id}\` [${m.totalDurationSec}s · ${m.scenes?.length || 0} cenas · estilo:${m.defaultStyleId}] — ${m.name}: ${(m.tagline || m.description || '').slice(0, 72)}`
    )
    .join('\n');
}

export function formatSnapshotStyles(snapshot: LiveCloudCatalogSnapshot): string {
  return sortByIdAsc(snapshot.styles)
    .map(
      (s) =>
        `- \`${s.id}\` [${s.family} · ${s.surfaceFx?.motionFeel || 'smooth-cinema'}] — ${s.name}`
    )
    .join('\n');
}

export function formatSnapshotWorlds(snapshot: LiveCloudCatalogSnapshot): string {
  return sortByIdAsc(snapshot.worlds)
    .map(
      (w) =>
        `- \`${w.id}\` [${w.preset} · chão:${w.groundPlane?.groundY ?? 78}%] — ${w.name}`
    )
    .join('\n');
}

export function formatSnapshotCharacters(snapshot: LiveCloudCatalogSnapshot): string {
  return sortByIdAsc(snapshot.characters)
    .map(
      (c) =>
        `- \`${c.id}\` [${c.archetype} · ${c.framing || 'full-body-rig'}] — ${c.name}`
    )
    .join('\n');
}

export function formatSnapshotObjects(snapshot: LiveCloudCatalogSnapshot): string {
  return sortByIdAsc(snapshot.objects)
    .map(
      (o) =>
        `- \`${o.id}\` [${o.kind} · ${o.motionPreset || 'float'}] — ${o.name || o.label}`
    )
    .join('\n');
}

export function formatSnapshotAnimatedTexts(snapshot: LiveCloudCatalogSnapshot): string {
  return sortByIdAsc(snapshot.animatedTexts)
    .map(
      (t) =>
        `- \`${t.id}\` [${t.layer?.kind || 'caption'} · tema:${t.layer?.themeId || 'hormozi-pop'}] — ${t.name}`
    )
    .join('\n');
}

function isBgmAudioSummary(a: CloudAudioAssetSummary): boolean {
  const raw = `${a.category} ${a.role} ${a.title} ${a.id}`.toLowerCase();
  if (/narra|voice|voz|tts|speech|sfx|whoosh|click|pop|boom|hit|riser|swoosh|impact|ding|beep|stamp|swipe/.test(raw)) {
    return false;
  }
  return /bgm|music|trilha|soundtrack|beat|lofi|ambient|cinematic|electronic|corporate|upbeat|piano|synth|track|loop|instrumental/.test(raw);
}

export function formatSnapshotAudioBgm(snapshot: LiveCloudCatalogSnapshot, limit = 50): string {
  const list = sortByIdAsc(snapshot.audioAssets.filter(isBgmAudioSummary)).slice(0, limit);
  if (list.length === 0) return '(Nenhuma trilha sonora BGM cadastrada na nuvem)';
  return list
    .map((a) => `- \`${a.id}\` [BGM${a.role ? `/${a.role}` : ''}] — ${a.title}`)
    .join('\n');
}

export function formatSnapshotAudioSfxOnly(snapshot: LiveCloudCatalogSnapshot, limit = 60): string {
  const list = sortByIdAsc(
    snapshot.audioAssets.filter(
      (a) => !isBgmAudioSummary(a) && !/narra|voice|voz|tts|speech/i.test(`${a.category} ${a.role}`)
    )
  ).slice(0, limit);
  if (list.length === 0) return '(Nenhum efeito sonoro SFX cadastrado na nuvem)';
  return list
    .map((a) => `- \`${a.id}\` [SFX${a.role ? `/${a.role}` : ''}] — ${a.title}`)
    .join('\n');
}

export function formatSnapshotAudioSfx(snapshot: LiveCloudCatalogSnapshot, limit = 60): string {
  return sortByIdAsc(snapshot.audioAssets)
    .slice(0, limit)
    .map(
      (a) =>
        `- \`${a.id}\` [${a.category}${a.role ? `/${a.role}` : ''}] — ${a.title}`
    )
    .join('\n');
}

// ============================================================================
// Seleção Dinâmica de Catálogo (Top-K por Relevância + Filtro Favoritos/Essenciais)
// ============================================================================

export interface TopKCatalogOptions {
  query?: string;
  topK?: number;
  favoriteIds?: string[];
  essentialIds?: string[];
  preferredId?: string;
}

function tokenizeQuery(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
}

/**
 * Seleciona os Top-K itens (padrão 4) mais relevantes ao briefing.
 * Se o chamador informar `favoriteIds` ou `essentialIds` presentes no catálogo,
 * aplica o pré-filtro estrito antes de ranquear por afinidade semântica ao briefing.
 */
export function selectTopKByRelevance<T extends { id?: unknown }>(
  items: T[],
  getSearchText: (item: T) => string,
  options: TopKCatalogOptions = {}
): T[] {
  const k = Math.max(1, Math.min(12, options.topK ?? 4));
  if (items.length <= k) return items;

  const favSet = new Set((options.favoriteIds || []).filter(Boolean));
  const essSet = new Set((options.essentialIds || []).filter(Boolean));
  const preferredId = options.preferredId?.trim() || '';
  const hasCuratedFilter = favSet.size > 0 || essSet.size > 0;
  const queryTokens = tokenizeQuery(options.query || '');

  const curatedPool = hasCuratedFilter
    ? items.filter((it) => {
        const id = String(it.id || '');
        return essSet.has(id) || favSet.has(id) || (preferredId && id === preferredId);
      })
    : [];
  const pool = curatedPool.length > 0 ? curatedPool : items;

  const scored = pool.map((item, idx) => {
    const id = String(item.id || '');
    const haystack = getSearchText(item)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let score = 0;
    if (preferredId && id === preferredId) score += 100;
    if (essSet.has(id)) score += 40;
    if (favSet.has(id)) score += 25;
    for (const tok of queryTokens) {
      if (id.toLowerCase().includes(tok)) score += 8;
      else if (haystack.includes(tok)) score += 3;
    }
    return { item, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.slice(0, k).map((s) => s.item);
}

/**
 * Formata 100% dos itens ativos de qualquer catálogo em sintaxe compacta (SEM CORTES/SEM REDUÇÃO).
 * Regra inegociável: Temas & Estilos, Efeitos Visuais (com min Xs, SFX e todas as Vars) e demais
 * catálogos são sempre enviados integralmente para nunca limitar o resultado visual da IA.
 */
export function formatTopKSnapshotTopic(
  topicId: string,
  snapshot: LiveCloudCatalogSnapshot,
  _options: TopKCatalogOptions = {}
): { text: string; count: number } {
  switch (topicId) {
    case 'styles': {
      const all = sortByIdAsc(snapshot.styles);
      return {
        text:
          all
            .map((s) => `\`${s.id}\`(${s.family}/${s.surfaceFx?.material || 'std'})`)
            .join(', ') || '(nenhum estilo)',
        count: all.length,
      };
    }
    case 'video_models': {
      const all = sortByIdAsc(snapshot.models);
      return {
        text:
          all
            .map((m) => `\`${m.id}\`(${m.totalDurationSec}s,${m.scenes?.length || 0}c,${m.defaultStyleId})`)
            .join(', ') || '(nenhum modelo)',
        count: all.length,
      };
    }
    case 'effects': {
      const all = sortByIdAsc(snapshot.effects as Array<Record<string, unknown> & { id?: unknown }>);
      return {
        text:
          all
            .map((fx) => {
              const dur = Number(fx.minDurationSec || fx.durationSec || 4);
              const audioObj = (fx.audio && typeof fx.audio === 'object' ? fx.audio : null) as Record<string, unknown> | null;
              const sfxCount =
                typeof fx.sfxCount === 'number'
                  ? fx.sfxCount
                  : Array.isArray(audioObj?.sfxCues)
                    ? audioObj.sfxCues.length
                    : 0;
              const mappedVars = Array.isArray(fx.mappedVariables)
                ? (fx.mappedVariables as Array<Record<string, unknown>>)
                : [];
              const varsStr = mappedVars
                .map((v) => {
                  const key = String(v.key || '');
                  const minC = Number(v.minChars || 0);
                  const maxC = Number(v.maxChars || 0);
                  return maxC > 0 ? `${key}:${minC}-${maxC}` : key;
                })
                .join(',');
              const htmlTpl = typeof fx.htmlTemplate === 'string' ? fx.htmlTemplate : '';
              const cssTpl = typeof fx.cssTemplate === 'string' ? fx.cssTemplate : '';
              const vSlots = htmlTpl ? extractEffectVariableSchema(htmlTpl, cssTpl).visualSlots || [] : [];
              const slotsStr =
                vSlots.length > 0
                  ? `;slots:${vSlots
                      .map((s) => `${s.slot}[${s.aspectRatio},${s.viewportAreaPct}%,${s.sizeTier}]`)
                      .join('|')}`
                  : '';
              return `\`${String(fx.id)}\`(${String(fx.category || 'motion')},${dur}s,${sfxCount}sfx${varsStr ? `;${varsStr}` : ''}${slotsStr})`;
            })
            .join('\n') || '(nenhum efeito)',
        count: all.length,
      };
    }
    case 'worlds': {
      const all = sortByIdAsc(snapshot.worlds);
      return {
        text:
          all
            .map((w) => `\`${w.id}\`(${w.preset},chão:${w.groundPlane?.groundY ?? 78}%)`)
            .join(', ') || '(nenhum ambiente)',
        count: all.length,
      };
    }
    case 'characters': {
      const all = sortByIdAsc(snapshot.characters);
      return {
        text: all.map((c) => `\`${c.id}\`(${c.archetype})`).join(', ') || '(nenhum personagem)',
        count: all.length,
      };
    }
    case 'objects': {
      const all = sortByIdAsc(snapshot.objects);
      return {
        text: all.map((o) => `\`${o.id}\`(${o.kind})`).join(', ') || '(nenhum objeto)',
        count: all.length,
      };
    }
    case 'animated_texts': {
      const all = sortByIdAsc(snapshot.animatedTexts);
      return {
        text:
          all
            .map((t) => `\`${t.id}\`(${t.layer?.themeId || 'hormozi-pop'})`)
            .join(', ') || '(nenhum texto)',
        count: all.length,
      };
    }
    case 'sound_design_bgm': {
      const bgms = sortByIdAsc(snapshot.audioAssets.filter(isBgmAudioSummary));
      return {
        text: bgms.map((a) => `\`${a.id}\`(${a.title})`).join(', ') || '(sem BGM)',
        count: bgms.length,
      };
    }
    case 'sound_design_sfx': {
      const sfxList = sortByIdAsc(
        snapshot.audioAssets.filter(
          (a) => !isBgmAudioSummary(a) && !/narra|voice|voz|tts|speech/i.test(`${a.category} ${a.role}`)
        )
      );
      return {
        text: sfxList.map((a) => `\`${a.id}\`(${a.role || 'sfx'})`).join(', ') || '(SFX nativos)',
        count: sfxList.length,
      };
    }
    case 'sound_design': {
      const bgms = sortByIdAsc(snapshot.audioAssets.filter(isBgmAudioSummary));
      const all = bgms.length > 0 ? bgms : sortByIdAsc(snapshot.audioAssets);
      return {
        text: all.map((a) => `\`${a.id}\`(${a.title})`).join(', ') || 'SFX nativos',
        count: all.length,
      };
    }
    default:
      return { text: '', count: 0 };
  }
}
