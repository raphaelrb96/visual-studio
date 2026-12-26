import { adminDb } from '@/app/lib/firebase-admin';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';
import { BUILTIN_ANIMATED_TEXT_PRESETS, type AnimatedTextPresetRecord } from '@/lib/animated-text';
import { BUILTIN_PROCEDURAL_WORLDS, type EnvironmentBlueprint } from '@/lib/procedural-world/environments';
import { BUILTIN_PROCEDURAL_OBJECTS, type ProceduralObjectBlueprint } from '@/lib/procedural-world/objects';
import { BUILTIN_PROCEDURAL_CHARACTERS, type CharacterBlueprint } from '@/lib/procedural-world/characters';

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
// ============================================================================

export function formatSnapshotEffects(snapshot: LiveCloudCatalogSnapshot): string {
  return snapshot.effects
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
      return `- \`${id}\` [${cat} · min ${dur}s · ${sfxCount} SFX]${varsSummary} — ${when}`;
    })
    .join('\n');
}

export function formatSnapshotModels(snapshot: LiveCloudCatalogSnapshot): string {
  return snapshot.models
    .map(
      (m) =>
        `- \`${m.id}\` [${m.totalDurationSec}s · ${m.scenes?.length || 0} cenas · estilo:${m.defaultStyleId}] — ${m.name}: ${(m.tagline || m.description || '').slice(0, 72)}`
    )
    .join('\n');
}

export function formatSnapshotStyles(snapshot: LiveCloudCatalogSnapshot): string {
  return snapshot.styles
    .map(
      (s) =>
        `- \`${s.id}\` [${s.family} · ${s.surfaceFx?.motionFeel || 'smooth-cinema'}] — ${s.name}`
    )
    .join('\n');
}

export function formatSnapshotWorlds(snapshot: LiveCloudCatalogSnapshot): string {
  return snapshot.worlds
    .map(
      (w) =>
        `- \`${w.id}\` [${w.preset} · chão:${w.groundPlane?.groundY ?? 78}%] — ${w.name}`
    )
    .join('\n');
}

export function formatSnapshotCharacters(snapshot: LiveCloudCatalogSnapshot): string {
  return snapshot.characters
    .map(
      (c) =>
        `- \`${c.id}\` [${c.archetype} · ${c.framing || 'full-body-rig'}] — ${c.name}`
    )
    .join('\n');
}

export function formatSnapshotObjects(snapshot: LiveCloudCatalogSnapshot): string {
  return snapshot.objects
    .map(
      (o) =>
        `- \`${o.id}\` [${o.kind} · ${o.motionPreset || 'float'}] — ${o.name || o.label}`
    )
    .join('\n');
}

export function formatSnapshotAnimatedTexts(snapshot: LiveCloudCatalogSnapshot): string {
  return snapshot.animatedTexts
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
  const list = snapshot.audioAssets.filter(isBgmAudioSummary).slice(0, limit);
  if (list.length === 0) return '(Nenhuma trilha sonora BGM cadastrada na nuvem)';
  return list
    .map((a) => `- \`${a.id}\` [BGM${a.role ? `/${a.role}` : ''}] — ${a.title}`)
    .join('\n');
}

export function formatSnapshotAudioSfxOnly(snapshot: LiveCloudCatalogSnapshot, limit = 60): string {
  const list = snapshot.audioAssets
    .filter((a) => !isBgmAudioSummary(a) && !/narra|voice|voz|tts|speech/i.test(`${a.category} ${a.role}`))
    .slice(0, limit);
  if (list.length === 0) return '(Nenhum efeito sonoro SFX cadastrado na nuvem)';
  return list
    .map((a) => `- \`${a.id}\` [SFX${a.role ? `/${a.role}` : ''}] — ${a.title}`)
    .join('\n');
}

export function formatSnapshotAudioSfx(snapshot: LiveCloudCatalogSnapshot, limit = 60): string {
  return snapshot.audioAssets
    .slice(0, limit)
    .map(
      (a) =>
        `- \`${a.id}\` [${a.category}${a.role ? `/${a.role}` : ''}] — ${a.title}`
    )
    .join('\n');
}
