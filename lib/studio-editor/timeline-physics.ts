import {
  LAYER_KIND_META,
  type StudioLayerKind,
  type StudioTimelineClip,
  type StudioTimelineProject,
  type StudioTimelineTrack,
} from '@/types/studio-timeline';

/**
 * TimelinePhysicsEngine (v14.0 — Tópico 10)
 *
 * Lei da Física da Timeline: "Dois corpos não ocupam o mesmo espaço".
 * - Aritmética inteira em milissegundos (ms) para eliminar erros de ponto flutuante.
 * - Tolerância de sobreposição = 0ms (borda-a-borda `aEnd === bStart` é permitido).
 * - Auto-criação de camadas (Auto-Lane Spawning) por família semântica sempre que
 *   dois elementos (SFX, Narração, BGM, Efeitos, Textos, Mídia, Personagens, Objetos, Ambientes)
 *   coincidirem no tempo.
 */

export type TrackFamily =
  | 'audio:narration'
  | 'audio:sfx'
  | 'audio:bgm'
  | 'text'
  | 'effect'
  | 'media'
  | 'character'
  | 'object'
  | 'world'
  | '3d';

export interface TimelineCollision {
  trackId: string;
  clipAId: string;
  clipBId: string;
  overlapStartMs: number;
  overlapEndMs: number;
}

export interface PhysicsMoveOptions {
  ripple?: boolean;
  magneticLink?: boolean;
}

export interface PhysicsTrimOptions {
  allowAutoLane?: boolean;
  ripple?: boolean;
  minDurationSec?: number;
}

export interface PhysicsTrimResult {
  project: StudioTimelineProject;
  clamped: boolean;
  collidedWithClipId?: string;
}

export const MIN_CLIP_DURATION_MS = 50; // 50ms mínimo técnico

export function secToMs(sec: number): number {
  if (!Number.isFinite(sec)) return 0;
  return Math.max(0, Math.round(sec * 1000));
}

export function msToSec(ms: number): number {
  if (!Number.isFinite(ms)) return 0;
  return Number((Math.max(0, Math.round(ms)) / 1000).toFixed(3));
}

/**
 * Verifica se dois intervalos semi-abertos [aStart, aEnd) e [bStart, bEnd) em milissegundos se sobrepõem.
 * Estrito: 0ms de sobreposição tolerada. Encostar borda-a-borda (aEnd === bStart) retorna false (livre).
 */
export function intervalsOverlapMs(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  return aStartMs < bEndMs && bStartMs < aEndMs;
}

export function getClipIntervalMs(clip: Pick<StudioTimelineClip, 'startSec' | 'durationSec'>): {
  startMs: number;
  endMs: number;
  durationMs: number;
} {
  const startMs = secToMs(clip.startSec);
  const durationMs = Math.max(MIN_CLIP_DURATION_MS, secToMs(clip.durationSec));
  return { startMs, endMs: startMs + durationMs, durationMs };
}

export function inferAudioSubFamily(
  role?: string,
  label?: string,
  trackName?: string
): 'audio:narration' | 'audio:bgm' | 'audio:sfx' {
  const raw = `${role || ''} ${label || ''} ${trackName || ''}`.toLowerCase();
  if (/narra|voice|voz|tts|speech/.test(raw)) return 'audio:narration';
  if (/bgm|music|trilha|soundtrack|beat/.test(raw)) return 'audio:bgm';
  return 'audio:sfx';
}

export function inferClipTrackFamily(
  clip: Pick<StudioTimelineClip, 'kind' | 'sfxRole' | 'label'>
): TrackFamily {
  if (clip.kind === 'audio') {
    return inferAudioSubFamily(clip.sfxRole, clip.label);
  }
  return clip.kind;
}

export function inferTrackFamily(track: Pick<StudioTimelineTrack, 'kind' | 'name' | 'id'>): TrackFamily {
  if (track.kind === 'audio') {
    return inferAudioSubFamily(track.id, track.name);
  }
  return track.kind;
}

export function isTrackFreeInInterval(
  clips: StudioTimelineClip[],
  trackId: string,
  startMs: number,
  endMs: number,
  ignoreClipIds?: Set<string>
): boolean {
  for (const c of clips) {
    if (c.trackId !== trackId) continue;
    if (ignoreClipIds?.has(c.id)) continue;
    const iv = getClipIntervalMs(c);
    if (intervalsOverlapMs(startMs, endMs, iv.startMs, iv.endMs)) {
      return false;
    }
  }
  return true;
}

function buildAutoTrackForFamily(
  existingTracks: StudioTimelineTrack[],
  family: TrackFamily
): { tracks: StudioTimelineTrack[]; created: StudioTimelineTrack } {
  const kind: StudioLayerKind = family.startsWith('audio:')
    ? 'audio'
    : (family as StudioLayerKind);
  const familyTracks = existingTracks.filter((t) => inferTrackFamily(t) === family);
  const nextIndex = familyTracks.length + 1;

  let code: string;
  let name: string;
  if (family === 'audio:narration') {
    code = nextIndex === 1 ? 'A1' : `A1.${nextIndex}`;
    name = nextIndex === 1 ? 'Narração TTS' : `Narração (Camada ${nextIndex})`;
  } else if (family === 'audio:sfx') {
    code = nextIndex === 1 ? 'A2' : `A2.${nextIndex}`;
    name = nextIndex === 1 ? 'Efeitos Sonoros (SFX)' : `SFX (Camada ${nextIndex})`;
  } else if (family === 'audio:bgm') {
    code = nextIndex === 1 ? 'A3' : `A3.${nextIndex}`;
    name = nextIndex === 1 ? 'Trilha Sonora (BGM)' : `BGM (Camada ${nextIndex})`;
  } else {
    const meta = LAYER_KIND_META[kind];
    code = `${meta.prefix}${nextIndex}`;
    name = nextIndex === 1 ? meta.defaultTrackName : `${meta.defaultTrackName} (Camada ${nextIndex})`;
  }

  const created: StudioTimelineTrack = {
    id: `tr_auto_${family.replace(':', '_')}_${nextIndex}_${Math.random().toString(36).slice(2, 6)}`,
    code,
    name,
    kind,
    order: existingTracks.length,
    visible: true,
    locked: false,
    muted: false,
  };

  // Insere a nova camada imediatamente após a última camada da mesma família
  const sorted = [...existingTracks].sort((a, b) => a.order - b.order);
  let insertAt = sorted.length;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (inferTrackFamily(sorted[i]) === family) {
      insertAt = i + 1;
      break;
    }
  }

  sorted.splice(insertAt, 0, created);
  const reindexed = sorted.map((t, idx) => ({ ...t, order: idx }));
  return { tracks: reindexed, created };
}

/**
 * Encontra uma pista compatível (mesma família) 100% livre no intervalo [startMs, endMs).
 * Se todas estiverem ocupadas, cria automaticamente uma nova camada imediatamente abaixo.
 */
export function findFreeTrackOrSpawn(
  tracks: StudioTimelineTrack[],
  clips: StudioTimelineClip[],
  clip: Pick<StudioTimelineClip, 'kind' | 'sfxRole' | 'label' | 'startSec' | 'durationSec'>,
  preferredTrackId?: string,
  ignoreClipIds?: Set<string>
): { tracks: StudioTimelineTrack[]; trackId: string; spawnedNewTrack: boolean } {
  const family = inferClipTrackFamily(clip);
  const { startMs, endMs } = getClipIntervalMs(clip);

  // 1. Tenta a pista preferida se existir, não estiver travada e for da mesma família (ou mesmo kind)
  if (preferredTrackId) {
    const pref = tracks.find((t) => t.id === preferredTrackId);
    if (
      pref &&
      !pref.locked &&
      (inferTrackFamily(pref) === family || pref.kind === clip.kind) &&
      isTrackFreeInInterval(clips, pref.id, startMs, endMs, ignoreClipIds)
    ) {
      return { tracks, trackId: pref.id, spawnedNewTrack: false };
    }
  }

  // 2. Procura qualquer pista existente da mesma família livre no intervalo
  const sortedFamilyTracks = [...tracks]
    .filter((t) => !t.locked && inferTrackFamily(t) === family)
    .sort((a, b) => a.order - b.order);

  for (const tr of sortedFamilyTracks) {
    if (isTrackFreeInInterval(clips, tr.id, startMs, endMs, ignoreClipIds)) {
      return { tracks, trackId: tr.id, spawnedNewTrack: false };
    }
  }

  // 3. Nenhuma livre -> cria nova camada automaticamente (Axioma da Impenetrabilidade)
  const { tracks: nextTracks, created } = buildAutoTrackForFamily(tracks, family);
  return { tracks: nextTracks, trackId: created.id, spawnedNewTrack: true };
}

function recalcTotalDuration(clips: StudioTimelineClip[], currentTotal: number): number {
  let maxEndSec = currentTotal;
  for (const c of clips) {
    const endSec = msToSec(getClipIntervalMs(c).endMs);
    if (endSec + 1 > maxEndSec) {
      maxEndSec = Number((endSec + 1).toFixed(2));
    }
  }
  return Math.max(4, maxEndSec);
}

/**
 * Insere um novo clipe garantindo 0ms de sobreposição (criando nova camada se necessário).
 */
export function placeClipWithoutOverlap(
  project: StudioTimelineProject,
  clipInput: Omit<StudioTimelineClip, 'trackId'> & { trackId?: string },
  preferredTrackId?: string
): StudioTimelineProject {
  const iv = getClipIntervalMs(clipInput);
  const normalizedClip: StudioTimelineClip = {
    ...clipInput,
    trackId: clipInput.trackId || preferredTrackId || '',
    startSec: msToSec(iv.startMs),
    durationSec: msToSec(iv.durationMs),
  };

  const { tracks, trackId } = findFreeTrackOrSpawn(
    project.tracks,
    project.clips,
    normalizedClip,
    preferredTrackId || clipInput.trackId
  );

  const placed: StudioTimelineClip = { ...normalizedClip, trackId };
  const nextClips = [...project.clips, placed];

  return {
    ...project,
    tracks,
    clips: nextClips,
    totalDurationSec: recalcTotalDuration(nextClips, project.totalDurationSec),
  };
}

/**
 * Move um clipe (horizontal e/ou verticalmente entre pistas) respeitando a Lei da Física:
 * - Se colidir na pista destino, move automaticamente para uma camada livre compatível (ou cria uma).
 * - Se `magneticLink` estiver ativo, move também os SFX vinculados pelo mesmo delta em ms.
 * - Se `ripple` estiver ativo, desloca clipes subsequentes na pista destino.
 */
export function moveClipWithPhysics(
  project: StudioTimelineProject,
  clipId: string,
  targetStartSec: number,
  targetTrackId?: string,
  options: PhysicsMoveOptions = {}
): StudioTimelineProject {
  const target = project.clips.find((c) => c.id === clipId);
  if (!target) return project;

  const origIv = getClipIntervalMs(target);
  const nextStartMs = secToMs(targetStartSec);
  const deltaMs = nextStartMs - origIv.startMs;

  const linkedClips = options.magneticLink
    ? project.clips.filter((c) => c.id !== clipId && c.audioEnvelope?.linkedClipId === clipId)
    : [];

  const movingIds = new Set<string>([clipId, ...linkedClips.map((c) => c.id)]);
  let tracks = [...project.tracks];
  let clips = project.clips.map((c) => ({ ...c }));

  // Ripple: se ativo e moveu para frente na mesma pista, empurra clipes que começam após origIv.startMs
  const desiredTrackId = targetTrackId || target.trackId;
  if (options.ripple && deltaMs > 0) {
    clips = clips.map((c) => {
      if (movingIds.has(c.id) || c.trackId !== desiredTrackId) return c;
      const cIv = getClipIntervalMs(c);
      if (cIv.startMs >= origIv.endMs) {
        return {
          ...c,
          startSec: msToSec(cIv.startMs + deltaMs),
        };
      }
      return c;
    });
  }

  // Realoca o clipe principal sem colisão
  const movedMainCandidate: StudioTimelineClip = {
    ...target,
    startSec: msToSec(nextStartMs),
    durationSec: msToSec(origIv.durationMs),
    generation: { ...(target.generation || { status: 'ready' }), userLocked: true },
  };

  const mainAlloc = findFreeTrackOrSpawn(
    tracks,
    clips,
    movedMainCandidate,
    desiredTrackId,
    movingIds
  );
  tracks = mainAlloc.tracks;
  clips = clips.map((c) =>
    c.id === clipId ? { ...movedMainCandidate, trackId: mainAlloc.trackId } : c
  );

  // Realoca clipes vinculados magneticamente (SFX) sem colisão
  for (const linked of linkedClips) {
    const lIv = getClipIntervalMs(linked);
    const lNextStartMs = Math.max(0, lIv.startMs + deltaMs);
    const movedLinked: StudioTimelineClip = {
      ...linked,
      startSec: msToSec(lNextStartMs),
      durationSec: msToSec(lIv.durationMs),
      generation: { ...(linked.generation || { status: 'ready' }), userLocked: true },
    };
    const ignoreOnlySelf = new Set<string>([linked.id]);
    const alloc = findFreeTrackOrSpawn(tracks, clips, movedLinked, linked.trackId, ignoreOnlySelf);
    tracks = alloc.tracks;
    clips = clips.map((c) => (c.id === linked.id ? { ...movedLinked, trackId: alloc.trackId } : c));
  }

  return {
    ...project,
    tracks,
    clips,
    totalDurationSec: recalcTotalDuration(clips, project.totalDurationSec),
  };
}

/**
 * Redimensiona a borda esquerda ou direita de um clipe com física rígida:
 * - Por padrão (`allowAutoLane: false`), esbarra fisicamente na borda do clipe vizinho na mesma pista.
 * - Se `allowAutoLane: true`, permite expandir e realoca para uma camada livre automaticamente.
 */
export function trimClipWithPhysics(
  project: StudioTimelineProject,
  clipId: string,
  edge: 'left' | 'right',
  newEdgeSec: number,
  options: PhysicsTrimOptions = {}
): PhysicsTrimResult {
  const target = project.clips.find((c) => c.id === clipId);
  if (!target) return { project, clamped: false };

  const minDurMs = Math.max(MIN_CLIP_DURATION_MS, secToMs(options.minDurationSec ?? 0.1));
  const origIv = getClipIntervalMs(target);
  const desiredEdgeMs = secToMs(newEdgeSec);

  let nextStartMs = origIv.startMs;
  let nextEndMs = origIv.endMs;

  if (edge === 'left') {
    nextStartMs = Math.max(0, Math.min(origIv.endMs - minDurMs, desiredEdgeMs));
  } else {
    nextEndMs = Math.max(origIv.startMs + minDurMs, desiredEdgeMs);
  }

  let clamped = false;
  let collidedWithClipId: string | undefined;

  if (!options.allowAutoLane) {
    // Verifica vizinhos na mesma pista e aplica bloqueio físico exato na borda
    const siblings = project.clips.filter((c) => c.trackId === target.trackId && c.id !== clipId);
    for (const sib of siblings) {
      const sIv = getClipIntervalMs(sib);
      if (edge === 'right' && sIv.startMs >= origIv.startMs && nextEndMs > sIv.startMs) {
        nextEndMs = Math.max(origIv.startMs + minDurMs, sIv.startMs);
        clamped = true;
        collidedWithClipId = sib.id;
      } else if (edge === 'left' && sIv.endMs <= origIv.endMs && nextStartMs < sIv.endMs) {
        nextStartMs = Math.min(origIv.endMs - minDurMs, sIv.endMs);
        clamped = true;
        collidedWithClipId = sib.id;
      }
    }
  }

  const updatedClip: StudioTimelineClip = {
    ...target,
    startSec: msToSec(nextStartMs),
    durationSec: msToSec(Math.max(minDurMs, nextEndMs - nextStartMs)),
    generation: { ...(target.generation || { status: 'ready' }), userLocked: true },
  };

  let tracks = project.tracks;
  let trackId = target.trackId;

  if (options.allowAutoLane) {
    const alloc = findFreeTrackOrSpawn(
      project.tracks,
      project.clips,
      updatedClip,
      target.trackId,
      new Set([clipId])
    );
    tracks = alloc.tracks;
    trackId = alloc.trackId;
  }

  const nextClips = project.clips.map((c) =>
    c.id === clipId ? { ...updatedClip, trackId } : c
  );

  return {
    project: {
      ...project,
      tracks,
      clips: nextClips,
      totalDurationSec: recalcTotalDuration(nextClips, project.totalDurationSec),
    },
    clamped,
    collidedWithClipId,
  };
}

/**
 * Audita um projeto inteiro e retorna todas as colisões em milissegundos (deve ser sempre []).
 */
export function auditTimelineCollisions(project: StudioTimelineProject): TimelineCollision[] {
  const collisions: TimelineCollision[] = [];
  const byTrack = new Map<string, StudioTimelineClip[]>();

  for (const clip of project.clips) {
    const list = byTrack.get(clip.trackId) || [];
    list.push(clip);
    byTrack.set(clip.trackId, list);
  }

  for (const [trackId, trackClips] of byTrack.entries()) {
    const sorted = [...trackClips].sort(
      (a, b) => getClipIntervalMs(a).startMs - getClipIntervalMs(b).startMs
    );
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      const aIv = getClipIntervalMs(a);
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j];
        const bIv = getClipIntervalMs(b);
        if (bIv.startMs >= aIv.endMs) break;
        if (intervalsOverlapMs(aIv.startMs, aIv.endMs, bIv.startMs, bIv.endMs)) {
          collisions.push({
            trackId,
            clipAId: a.id,
            clipBId: b.id,
            overlapStartMs: Math.max(aIv.startMs, bIv.startMs),
            overlapEndMs: Math.min(aIv.endMs, bIv.endMs),
          });
        }
      }
    }
  }

  return collisions;
}

/**
 * Normalizador universal: garante que NENHUM clipe se sobreponha em NENHUMA pista do projeto,
 * alocando automaticamente novas camadas quando houver sobreposição em milissegundos.
 */
export function enforceNonOverlappingTimeline(
  project: StudioTimelineProject
): StudioTimelineProject {
  if (auditTimelineCollisions(project).length === 0) {
    return project;
  }

  let tracks = [...project.tracks].sort((a, b) => a.order - b.order);
  const placedClips: StudioTimelineClip[] = [];

  // Processa em ordem cronológica (startMs crescente) para empacotamento ótimo
  const sortedClips = [...project.clips].sort((a, b) => {
    const diff = getClipIntervalMs(a).startMs - getClipIntervalMs(b).startMs;
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  for (const clip of sortedClips) {
    const iv = getClipIntervalMs(clip);
    const normalized: StudioTimelineClip = {
      ...clip,
      startSec: msToSec(iv.startMs),
      durationSec: msToSec(iv.durationMs),
    };

    // Se houver apenas micro-sobreposição de arredondamento (<= 5ms) com o clipe anterior na mesma pista,
    // encosta borda-a-borda exata em vez de criar efeito "escadinha" entre duas camadas!
    if (clip.trackId) {
      const prevOnSameTrack = [...placedClips]
        .reverse()
        .find((p) => p.trackId === clip.trackId);
      if (prevOnSameTrack) {
        const pIv = getClipIntervalMs(prevOnSameTrack);
        const overlapMs = pIv.endMs - iv.startMs;
        if (overlapMs > 0 && overlapMs <= 5 && iv.startMs - pIv.startMs >= MIN_CLIP_DURATION_MS) {
          prevOnSameTrack.durationSec = msToSec(iv.startMs - pIv.startMs);
        }
      }
    }

    const alloc = findFreeTrackOrSpawn(tracks, placedClips, normalized, clip.trackId);
    tracks = alloc.tracks;
    placedClips.push({ ...normalized, trackId: alloc.trackId });
  }

  return {
    ...project,
    tracks,
    clips: placedClips,
    totalDurationSec: recalcTotalDuration(placedClips, project.totalDurationSec),
  };
}

/**
 * Re-empacota clipes na menor quantidade possível de camadas por família (mantendo 0ms de colisão)
 * e remove camadas auto-geradas (`tr_auto_*`) que ficaram vazias.
 */
export function compactEmptyAutoTracks(project: StudioTimelineProject): StudioTimelineProject {
  const baseTracks = [...project.tracks]
    .filter((t) => !t.id.startsWith('tr_auto_'))
    .sort((a, b) => a.order - b.order)
    .map((t, idx) => ({ ...t, order: idx }));

  let tracks = baseTracks;
  const placedClips: StudioTimelineClip[] = [];

  const sortedClips = [...project.clips].sort(
    (a, b) => getClipIntervalMs(a).startMs - getClipIntervalMs(b).startMs
  );

  for (const clip of sortedClips) {
    const iv = getClipIntervalMs(clip);
    const normalized: StudioTimelineClip = {
      ...clip,
      startSec: msToSec(iv.startMs),
      durationSec: msToSec(iv.durationMs),
    };
    const alloc = findFreeTrackOrSpawn(tracks, placedClips, normalized, undefined);
    tracks = alloc.tracks;
    placedClips.push({ ...normalized, trackId: alloc.trackId });
  }

  return {
    ...project,
    tracks,
    clips: placedClips,
    totalDurationSec: recalcTotalDuration(placedClips, project.totalDurationSec),
  };
}
