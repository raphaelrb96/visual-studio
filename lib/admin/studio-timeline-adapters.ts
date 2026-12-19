import type {
  StudioTimelineClip,
  StudioTimelineProject,
  StudioTimelineTrack,
} from '@/types/studio-timeline';

export type EditableCatalogCollection =
  | 'effects'
  | 'video_models'
  | 'procedural_worlds'
  | 'procedural_objects'
  | 'procedural_characters'
  | 'styles'
  | 'animated_texts';

export interface NormalizedSfxCue {
  sfxAssetId: string;
  sfxRole?: string;
  offsetSec: number;
  maxDurationSec?: number;
  vol?: number;
  label?: string;
}

function roundSec(n: number): number {
  return Math.max(0, Math.round(n * 1000) / 1000);
}

function resolveAudioStreamUrl(assetId?: string): string | undefined {
  if (!assetId) return undefined;
  if (assetId.startsWith('http://') || assetId.startsWith('https://') || assetId.startsWith('/api/')) {
    return assetId;
  }
  return `/api/studio/effects/audio/${encodeURIComponent(assetId)}`;
}

function buildSfxClipsFromArray(
  cues: NormalizedSfxCue[],
  trackId: string,
  baseStartSec = 0,
  sceneIndex?: number
): StudioTimelineClip[] {
  return cues.map((cue, idx) => {
    const startSec = roundSec(baseStartSec + Number(cue.offsetSec || 0));
    const durationSec = Math.max(0.15, Number(cue.maxDurationSec || 1.2));
    return {
      id: `sfx-${sceneIndex ?? 0}-${idx}-${cue.sfxAssetId.slice(0, 12)}`,
      trackId,
      kind: 'audio',
      label: cue.label || cue.sfxRole || cue.sfxAssetId.split('_').slice(-2).join(' ') || `SFX ${idx + 1}`,
      startSec,
      durationSec,
      sceneIndex,
      assetId: cue.sfxAssetId,
      audioUrl: resolveAudioStreamUrl(cue.sfxAssetId),
      sfxRole: cue.sfxRole || 'sfx',
      volume: typeof cue.vol === 'number' ? cue.vol : 0.9,
      maxDurationSec: durationSec,
      variables: {
        sfxAssetId: cue.sfxAssetId,
        sfxRole: cue.sfxRole || 'sfx',
        volume: typeof cue.vol === 'number' ? cue.vol : 0.9,
        maxDurationSec: durationSec,
      },
    };
  });
}

function extractSfxCueFromClip(clip: StudioTimelineClip, sceneStartSec = 0): NormalizedSfxCue {
  const sfxAssetId = String(clip.assetId || clip.variables?.sfxAssetId || 'sfx-pop');
  const sfxRole = String(clip.sfxRole || clip.variables?.sfxRole || 'sfx');
  const vol =
    typeof clip.volume === 'number'
      ? clip.volume
      : typeof clip.variables?.volume === 'number'
        ? Number(clip.variables.volume)
        : 0.9;
  const maxDurationSec = roundSec(
    Math.max(0.1, Number(clip.maxDurationSec || clip.durationSec || 1.2))
  );

  return {
    sfxAssetId,
    sfxRole,
    offsetSec: roundSec(Math.max(0, clip.startSec - sceneStartSec)),
    maxDurationSec,
    vol: Math.min(1.5, Math.max(0, vol)),
    label: clip.label,
  };
}

/**
 * Converte qualquer um dos 7 ativos do catálogo em um `StudioTimelineProject` totalmente editável.
 */
export function toEditableTimeline(
  collection: EditableCatalogCollection,
  asset: Record<string, unknown>
): StudioTimelineProject {
  const id = String(asset.id || 'asset');
  const title = String(asset.name || asset.title || id);

  if (collection === 'video_models') {
    const scenes = (Array.isArray(asset.scenes) ? asset.scenes : []) as Array<Record<string, unknown>>;
    const tracks: StudioTimelineTrack[] = [
      { id: 't-world', code: 'V1', name: 'Ambientes 2D/2.5D', kind: 'world', order: 0, visible: true, locked: false, muted: false },
      { id: 't-effect', code: 'V2', name: 'Efeitos Visuais', kind: 'effect', order: 1, visible: true, locked: false, muted: false },
      { id: 't-object', code: 'V3', name: 'Objetos 2D', kind: 'object', order: 2, visible: true, locked: false, muted: false },
      { id: 't-char', code: 'V4', name: 'Personagens 2D', kind: 'character', order: 3, visible: true, locked: false, muted: false },
      { id: 't-text', code: 'T1', name: 'Textos & Legendas', kind: 'text', order: 4, visible: true, locked: false, muted: false },
      { id: 't-narr', code: 'A1', name: 'Narração PT-BR (Cloud)', kind: 'audio', order: 5, visible: true, locked: false, muted: false },
      { id: 't-sfx', code: 'A2', name: 'SFX Transição & Impacto', kind: 'audio', order: 6, visible: true, locked: false, muted: false },
    ];

    const clips: StudioTimelineClip[] = [];
    let cursor = 0;

    scenes.forEach((sc, idx) => {
      const startSec = typeof sc.startSec === 'number' ? sc.startSec : cursor;
      const durationSec = Math.max(1, Number(sc.durationSec || sc.narrationDurationSec || 4));
      cursor = Math.max(cursor, startSec + durationSec);

      if (sc.worldId) {
        clips.push({
          id: `scene-world-${idx}`,
          trackId: 't-world',
          kind: 'world',
          label: String(sc.worldId),
          startSec,
          durationSec,
          sceneIndex: idx,
          worldId: String(sc.worldId),
          variables: { worldId: String(sc.worldId), cameraMove: String(sc.cameraMove || 'static') },
        });
      }

      if (sc.effectId) {
        clips.push({
          id: `scene-fx-${idx}`,
          trackId: 't-effect',
          kind: 'effect',
          label: String(sc.title || sc.effectId),
          startSec,
          durationSec,
          sceneIndex: idx,
          effectId: String(sc.effectId),
          variables: { effectId: String(sc.effectId), headline: String(sc.headline || '') },
        });
      }

      const props = (Array.isArray(sc.propBindings) ? sc.propBindings : []) as Array<Record<string, unknown>>;
      props.forEach((p, pIdx) => {
        clips.push({
          id: `scene-prop-${idx}-${pIdx}`,
          trackId: 't-object',
          kind: 'object',
          label: String(p.propId || `Objeto ${pIdx + 1}`),
          startSec: roundSec(startSec + Number(p.startSec || 0)),
          durationSec: Math.max(0.5, Number(p.endSec || durationSec) - Number(p.startSec || 0)),
          sceneIndex: idx,
          propId: String(p.propId || ''),
          variables: { propId: String(p.propId || ''), xPct: Number(p.xPct ?? 50), yPct: Number(p.yPct ?? 50) },
        });
      });

      const chars = (Array.isArray(sc.characterBindings) ? sc.characterBindings : []) as Array<Record<string, unknown>>;
      chars.forEach((c, cIdx) => {
        clips.push({
          id: `scene-char-${idx}-${cIdx}`,
          trackId: 't-char',
          kind: 'character',
          label: String(c.characterId || `Personagem ${cIdx + 1}`),
          startSec: roundSec(startSec + Number(c.startSec || 0)),
          durationSec: Math.max(0.5, Number(c.endSec || durationSec) - Number(c.startSec || 0)),
          sceneIndex: idx,
          characterId: String(c.characterId || ''),
          variables: { characterId: String(c.characterId || ''), action: String(c.action || 'idle') },
        });
      });

      clips.push({
        id: `scene-text-${idx}`,
        trackId: 't-text',
        kind: 'text',
        label: String(sc.headline || sc.title || `Cena ${idx + 1}`),
        startSec,
        durationSec,
        sceneIndex: idx,
        variables: { text: String(sc.headline || '') },
      });

      if (sc.narrationText || sc.narrationAudioUrl) {
        clips.push({
          id: `scene-narr-${idx}`,
          trackId: 't-narr',
          kind: 'audio',
          label: `Narração Cena ${idx + 1}`,
          startSec,
          durationSec: Number(sc.narrationDurationSec || durationSec),
          sceneIndex: idx,
          assetId: sc.narrationAssetId ? String(sc.narrationAssetId) : undefined,
          audioUrl: sc.narrationAudioUrl ? String(sc.narrationAudioUrl) : undefined,
          sfxRole: 'narration',
          volume: 1,
          variables: {
            narrationText: String(sc.narrationText || ''),
            narrationVoice: String(sc.narrationVoice || 'pt-BR-AntonioNeural'),
          },
        });
      }

      const rawCues = (
        Array.isArray(sc.customSfxCues)
          ? sc.customSfxCues
          : Array.isArray(sc.fallbackSfxCues)
            ? sc.fallbackSfxCues
            : []
      ) as NormalizedSfxCue[];
      clips.push(...buildSfxClipsFromArray(rawCues, 't-sfx', startSec, idx));
    });

    return {
      id,
      title,
      totalDurationSec: Math.max(4, roundSec(cursor)),
      tracks,
      clips,
    };
  }

  // Single-asset collections: effects, procedural_worlds, procedural_objects, procedural_characters, styles, animated_texts
  const durationSec = Math.max(
    3,
    Number(asset.durationSec || asset.defaultDurationSec || 5)
  );
  const mainKind: StudioTimelineTrack['kind'] =
    collection === 'effects'
      ? 'effect'
      : collection === 'procedural_worlds'
        ? 'world'
        : collection === 'procedural_characters'
          ? 'character'
          : collection === 'procedural_objects'
            ? 'object'
            : collection === 'animated_texts'
              ? 'text'
              : 'effect';

  const tracks: StudioTimelineTrack[] = [
    {
      id: 't-main',
      code: 'V1',
      name:
        collection === 'effects'
          ? 'Efeito Principal (HTML/CSS/GSAP)'
          : collection === 'procedural_worlds'
            ? 'Ambiente 2D/2.5D (8 Camadas)'
            : collection === 'procedural_characters'
              ? 'Personagem 2D (Rig & Visemas)'
              : collection === 'procedural_objects'
                ? 'Objeto 2D (Animação)'
                : collection === 'styles'
                  ? 'Showcase de Estilo (33 Design Systems)'
                  : 'Bloco de Texto Animado',
      kind: mainKind,
      order: 0,
      visible: true,
      locked: false,
      muted: false,
    },
    {
      id: 't-sfx',
      code: 'A1',
      name: 'Trilha de Efeitos Sonoros (SFX)',
      kind: 'audio',
      order: 1,
      visible: true,
      locked: false,
      muted: false,
    },
  ];

  const clips: StudioTimelineClip[] = [
    {
      id: `main-${id}`,
      trackId: 't-main',
      kind: mainKind,
      label: title,
      startSec: 0,
      durationSec,
      variables: { name: title },
    },
  ];

  let cues: NormalizedSfxCue[] = [];
  if (collection === 'effects') {
    const audioObj = (asset.audio && typeof asset.audio === 'object' ? asset.audio : {}) as Record<string, unknown>;
    cues = (Array.isArray(audioObj.sfxCues) ? audioObj.sfxCues : []) as NormalizedSfxCue[];
  } else {
    cues = (Array.isArray(asset.audioCues) ? asset.audioCues : []) as NormalizedSfxCue[];
    if (cues.length === 0 && collection === 'animated_texts' && asset.suggestedSfxAssetId) {
      cues = [
        {
          sfxAssetId: String(asset.suggestedSfxAssetId),
          sfxRole: 'ui-pop',
          offsetSec: 0.1,
          maxDurationSec: 0.8,
          vol: 0.85,
          label: 'SFX Sugerido',
        },
      ];
    }
  }

  clips.push(...buildSfxClipsFromArray(cues, 't-sfx', 0));

  return {
    id,
    title,
    totalDurationSec: durationSec,
    tracks,
    clips,
  };
}

/**
 * Aplica as alterações feitas na Super Timeline (mover SFX, redimensionar, trocar áudio,
 * adicionar ou remover SFX) de volta no JSON real do ativo, pronto para salvar na nuvem.
 */
export function applyTimelinePatchToAsset<T extends Record<string, unknown>>(
  collection: EditableCatalogCollection,
  asset: T,
  updatedProject: StudioTimelineProject
): T {
  const next = { ...asset } as Record<string, unknown>;

  if (collection === 'video_models') {
    const scenes = (Array.isArray(asset.scenes) ? asset.scenes : []).map((s) => ({
      ...(s as Record<string, unknown>),
    }));

    const sfxClips = updatedProject.clips.filter(
      (c) => c.kind === 'audio' && c.sfxRole !== 'narration' && c.trackId !== 't-narr'
    );

    scenes.forEach((sc, idx) => {
      const sceneStart = Number(sc.startSec || 0);
      const sceneEnd = sceneStart + Number(sc.durationSec || 4);
      const matching = sfxClips
        .filter((c) => {
          if (typeof c.sceneIndex === 'number') return c.sceneIndex === idx;
          return c.startSec >= sceneStart && c.startSec < sceneEnd;
        })
        .sort((a, b) => a.startSec - b.startSec);

      sc.customSfxCues = matching.map((c) => extractSfxCueFromClip(c, sceneStart));
      sc.fallbackSfxCues = sc.customSfxCues;
    });

    next.scenes = scenes;
    return next as T;
  }

  const sfxClips = updatedProject.clips
    .filter((c) => c.kind === 'audio')
    .sort((a, b) => a.startSec - b.startSec);
  const mappedCues = sfxClips.map((c) => extractSfxCueFromClip(c, 0));

  if (collection === 'effects') {
    const prevAudio = (asset.audio && typeof asset.audio === 'object' ? asset.audio : {}) as Record<string, unknown>;
    next.audio = {
      ...prevAudio,
      sfxCues: mappedCues,
    };
    const mainClip = updatedProject.clips.find((c) => c.trackId === 't-main');
    if (mainClip && mainClip.durationSec > 0) {
      next.durationSec = roundSec(mainClip.durationSec);
    }
    return next as T;
  }

  next.audioCues = mappedCues;
  if (collection === 'animated_texts' && mappedCues[0]) {
    next.suggestedSfxAssetId = mappedCues[0].sfxAssetId;
  }
  return next as T;
}

export function addSfxCueToTimeline(
  project: StudioTimelineProject,
  params: {
    startSec: number;
    sfxAssetId: string;
    label?: string;
    sfxRole?: string;
    durationSec?: number;
    volume?: number;
    sceneIndex?: number;
  }
): { project: StudioTimelineProject; newClipId: string } {
  const sfxTrack =
    project.tracks.find((t) => t.id === 't-sfx') ||
    project.tracks.find((t) => t.kind === 'audio' && t.id !== 't-narr') ||
    project.tracks[project.tracks.length - 1];

  const newClipId = `sfx-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const durationSec = Math.max(0.15, Number(params.durationSec || 1.0));
  const newClip: StudioTimelineClip = {
    id: newClipId,
    trackId: sfxTrack?.id || 't-sfx',
    kind: 'audio',
    label: params.label || params.sfxRole || 'Novo SFX',
    startSec: roundSec(params.startSec),
    durationSec,
    sceneIndex: params.sceneIndex,
    assetId: params.sfxAssetId,
    audioUrl: resolveAudioStreamUrl(params.sfxAssetId),
    sfxRole: params.sfxRole || 'transition',
    volume: typeof params.volume === 'number' ? params.volume : 0.9,
    maxDurationSec: durationSec,
    variables: {
      sfxAssetId: params.sfxAssetId,
      sfxRole: params.sfxRole || 'transition',
      volume: typeof params.volume === 'number' ? params.volume : 0.9,
      maxDurationSec: durationSec,
    },
  };

  return {
    newClipId,
    project: {
      ...project,
      totalDurationSec: Math.max(project.totalDurationSec, roundSec(newClip.startSec + newClip.durationSec)),
      clips: [...project.clips, newClip],
    },
  };
}
