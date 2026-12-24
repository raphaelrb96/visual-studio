import type {
  StudioTimelineClip,
  StudioTimelineProject,
  StudioTimelineTrack,
} from '@/types/studio-timeline';
import { enforceNonOverlappingTimeline } from './timeline-physics';

export function buildDefaultSuperTracks(): StudioTimelineTrack[] {
  return [
    { id: 'tr-text', code: 'V6', name: 'Textos & Legendas', kind: 'text', order: 0, visible: true, locked: false, muted: false },
    { id: 'tr-effect', code: 'V5', name: 'Efeitos Visuais', kind: 'effect', order: 1, visible: true, locked: false, muted: false },
    { id: 'tr-media', code: 'V4', name: 'Mídia & Vídeo IA', kind: 'media', order: 2, visible: true, locked: false, muted: false },
    { id: 'tr-char', code: 'V3', name: 'Personagens & 3D', kind: 'character', order: 3, visible: true, locked: false, muted: false },
    { id: 'tr-world', code: 'V2', name: 'Ambientes 2D/2.5D', kind: 'world', order: 4, visible: true, locked: false, muted: false },
    { id: 'tr-voice', code: 'A1', name: 'Narração TTS', kind: 'audio', order: 5, visible: true, locked: false, muted: false },
    { id: 'tr-sfx', code: 'A2', name: 'Efeitos Sonoros (SFX)', kind: 'audio', order: 6, visible: true, locked: false, muted: false },
    { id: 'tr-bgm', code: 'A3', name: 'Trilha Sonora (BGM)', kind: 'audio', order: 7, visible: true, locked: false, muted: false },
  ];
}

/**
 * Converte cenas brutas de um Job ou Planejamento do Firestore em um StudioTimelineProject V2 completo.
 */
export function buildTimelineFromJobData(params: {
  id: string;
  title: string;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  scenes: Array<Record<string, unknown>>;
  narrationAudioUrl?: string;
  bgmAudioUrl?: string;
}): StudioTimelineProject {
  const tracks = buildDefaultSuperTracks();
  const clips: StudioTimelineClip[] = [];
  let cursorSec = 0;

  params.scenes.forEach((raw, idx) => {
    const dur = Math.max(1.2, Number(raw.narrationDurationSec || raw.durationSec || 4));
    const startSec = Number(cursorSec.toFixed(3));
    const headline = String(raw.headline || raw.title || `Cena ${idx + 1}`);
    const spoken = String(raw.spoken || raw.narrationText || '');
    const effectId = typeof raw.effectId === 'string' ? raw.effectId : undefined;
    const worldId = typeof raw.worldId === 'string' ? raw.worldId : undefined;
    const characterId = typeof raw.characterId === 'string' ? raw.characterId : undefined;
    const sfxAssetId = typeof raw.sfxAssetId === 'string' ? raw.sfxAssetId : undefined;
    const sceneNarrationUrl =
      typeof raw.narrationAudioUrl === 'string' ? raw.narrationAudioUrl : undefined;

    // V5: Efeito Visual da Cena
    clips.push({
      id: `clip_fx_${idx}`,
      trackId: 'tr-effect',
      kind: 'effect',
      label: headline,
      startSec,
      durationSec: dur,
      sceneIndex: idx,
      effectId,
      variables: {
        headline,
        subtitle: spoken.slice(0, 90),
        accentColor: typeof raw.accentColor === 'string' ? raw.accentColor : '#D4AF37',
      },
      generation: { status: 'ready' },
    });

    // V6: Texto / Legenda
    if (spoken) {
      clips.push({
        id: `clip_txt_${idx}`,
        trackId: 'tr-text',
        kind: 'text',
        label: spoken.slice(0, 36),
        startSec,
        durationSec: dur,
        sceneIndex: idx,
        variables: { text: spoken, textKind: 'caption', color: '#ffffff' },
        generation: { status: 'ready' },
      });
    }

    // V2: Ambiente 2D/2.5D
    if (worldId) {
      clips.push({
        id: `clip_world_${idx}`,
        trackId: 'tr-world',
        kind: 'world',
        label: worldId,
        startSec,
        durationSec: dur,
        sceneIndex: idx,
        worldId,
        variables: {},
        generation: { status: 'ready' },
      });
    }

    // V3: Personagem (opcional)
    if (characterId) {
      clips.push({
        id: `clip_char_${idx}`,
        trackId: 'tr-char',
        kind: 'character',
        label: characterId,
        startSec,
        durationSec: dur,
        sceneIndex: idx,
        characterId,
        variables: {},
        generation: { status: 'ready' },
      });
    }

    // A1: Narração da cena
    if (sceneNarrationUrl) {
      clips.push({
        id: `clip_voice_${idx}`,
        trackId: 'tr-voice',
        kind: 'audio',
        label: `Voz · Cena ${idx + 1}`,
        startSec,
        durationSec: dur,
        sceneIndex: idx,
        audioUrl: sceneNarrationUrl,
        sfxRole: 'narration',
        volume: 1,
        audioEnvelope: { volume: 1, fadeInSec: 0.05, fadeOutSec: 0.08 },
        variables: {},
        generation: { status: 'ready' },
      });
    }

    // A2: SFX da cena
    if (sfxAssetId) {
      clips.push({
        id: `clip_sfx_${idx}`,
        trackId: 'tr-sfx',
        kind: 'audio',
        label: `SFX · ${sfxAssetId}`,
        startSec: Number((startSec + 0.12).toFixed(3)),
        durationSec: Math.min(2.2, dur),
        sceneIndex: idx,
        assetId: sfxAssetId,
        sfxRole: 'sfx',
        volume: 0.85,
        audioEnvelope: { volume: 0.85, fadeInSec: 0, fadeOutSec: 0.15, linkedClipId: `clip_fx_${idx}` },
        variables: {},
        generation: { status: 'ready' },
      });
    }

    cursorSec += dur;
  });

  const totalDurationSec = Math.max(8, Number(cursorSec.toFixed(2)));

  // A1: Narração contínua global (se existir)
  if (params.narrationAudioUrl) {
    clips.push({
      id: 'clip_voice_master',
      trackId: 'tr-voice',
      kind: 'audio',
      label: 'Narração Completa TTS',
      startSec: 0,
      durationSec: totalDurationSec,
      audioUrl: params.narrationAudioUrl,
      sfxRole: 'narration',
      volume: 1,
      audioEnvelope: { volume: 1, fadeInSec: 0.05, fadeOutSec: 0.1 },
      variables: {},
      generation: { status: 'ready' },
    });
  }

  // A3: Trilha Sonora (BGM) com Auto-Ducking
  if (params.bgmAudioUrl) {
    clips.push({
      id: 'clip_bgm_master',
      trackId: 'tr-bgm',
      kind: 'audio',
      label: 'Trilha Sonora (Auto-Ducking)',
      startSec: 0,
      durationSec: totalDurationSec,
      audioUrl: params.bgmAudioUrl,
      sfxRole: 'bgm',
      volume: 0.75,
      audioEnvelope: {
        volume: 0.75,
        fadeInSec: 0.8,
        fadeOutSec: 1.4,
        autoDucking: true,
        duckingDepthDb: -12,
      },
      variables: {},
      generation: { status: 'ready' },
    });
  }

  return enforceNonOverlappingTimeline({
    id: params.id,
    title: params.title,
    totalDurationSec,
    tracks,
    clips,
    schemaVersion: 2,
    aspectRatio: params.aspectRatio || '9:16',
    fps: 30,
    revisionNumber: 1,
    exportVariants: [],
  });
}

/**
 * Escudo Humano: faz merge de atualizações do Job Cloud preservando qualquer clipe com `userLocked: true`.
 */
export function mergeCloudJobIntoTimeline(
  current: StudioTimelineProject,
  incoming: StudioTimelineProject
): StudioTimelineProject {
  const lockedById = new Map<string, StudioTimelineClip>();
  for (const c of current.clips) {
    if (c.generation?.userLocked) {
      lockedById.set(c.id, c);
    }
  }

  const mergedClips = incoming.clips.map((inc) => lockedById.get(inc.id) || inc);
  const incomingIds = new Set(incoming.clips.map((c) => c.id));
  for (const [id, lockedClip] of lockedById.entries()) {
    if (!incomingIds.has(id)) {
      mergedClips.push(lockedClip);
    }
  }

  return enforceNonOverlappingTimeline({
    ...incoming,
    tracks: current.tracks.length >= incoming.tracks.length ? current.tracks : incoming.tracks,
    clips: mergedClips,
    exportVariants: current.exportVariants?.length
      ? current.exportVariants
      : incoming.exportVariants || [],
    brandPaletteLock: current.brandPaletteLock || incoming.brandPaletteLock,
  });
}
