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
  blocksState?: Array<{ index?: number; startSec?: number; endSec?: number; summary?: string; subStage?: string }>;
  manifestAssets?: Array<{ name?: string; storageUrl?: string }>;
  narrationAudioUrl?: string;
  bgmAudioUrl?: string;
  outputUrl?: string;
  fullNarration?: string;
  narrationWords?: Array<{ word: string; startSec: number; endSec: number }>;
  durationSecHint?: number;
}): StudioTimelineProject {
  const tracks = buildDefaultSuperTracks();
  const clips: StudioTimelineClip[] = [];
  let cursorSec = 0;

  // Se não houver scenes mas houver blocksState (jobs antigos do motor local), sintetiza cenas granulares dos blocos
  const effectiveScenes: Array<Record<string, unknown>> =
    params.scenes.length > 0
      ? params.scenes
      : (params.blocksState || []).map((blk, i) => ({
          headline: blk.summary || `Bloco ${i + 1}`,
          title: blk.summary || `Bloco ${i + 1}`,
          startSec: blk.startSec ?? i * 4,
          durationSec: Math.max(1, (blk.endSec ?? (i + 1) * 4) - (blk.startSec ?? i * 4)),
        }));

  effectiveScenes.forEach((raw, idx) => {
    const startSec = Number((typeof raw.startSec === 'number' ? raw.startSec : cursorSec).toFixed(3));
    const nextRaw = effectiveScenes[idx + 1];
    const nextStartSec =
      nextRaw && typeof nextRaw.startSec === 'number' ? Number(nextRaw.startSec) : null;
    const rawDur = Math.max(0.5, Number(raw.narrationDurationSec || raw.durationSec || 4));
    // Se a próxima cena já tem startSec definido, evita sobreposição artificial de fallback (efeito zigue-zague)
    const dur =
      nextStartSec !== null && nextStartSec > startSec + 0.1
        ? Number(Math.min(rawDur, nextStartSec - startSec).toFixed(3))
        : rawDur;
    const headline = String(raw.headline || raw.title || `Cena ${idx + 1}`);
    const spoken = String(raw.spoken || raw.narrationText || '');
    const effectId = typeof raw.effectId === 'string' ? raw.effectId : undefined;
    const worldId = typeof raw.worldId === 'string' ? raw.worldId : undefined;
    const characterId = typeof raw.characterId === 'string' ? raw.characterId : undefined;
    const sfxAssetId = typeof raw.sfxAssetId === 'string' ? raw.sfxAssetId : undefined;
    const sceneNarrationUrl =
      typeof raw.narrationAudioUrl === 'string'
        ? raw.narrationAudioUrl
        : typeof raw.audioUrl === 'string'
          ? raw.audioUrl
          : typeof raw.voiceUrl === 'string'
            ? raw.voiceUrl
            : undefined;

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

    cursorSec = Math.max(cursorSec + dur, startSec + dur);
  });

  const lastWordEnd =
    params.narrationWords && params.narrationWords.length > 0
      ? params.narrationWords[params.narrationWords.length - 1].endSec
      : 0;
  const totalDurationSec = Math.max(
    8,
    Number(Math.max(cursorSec, lastWordEnd, params.durationSecHint || 0).toFixed(2))
  );

  // Legendas granulares por blocos de 3 palavras sincronizados à fala (igual à preview de modelos!)
  if (params.narrationWords && params.narrationWords.length > 0) {
    const words = params.narrationWords;
    for (let w = 0; w < words.length; w += 3) {
      const chunk = words.slice(w, w + 3);
      const wStart = Math.max(0, chunk[0].startSec || 0);
      const wEnd = Math.max(wStart + 0.2, chunk[chunk.length - 1].endSec || wStart + 0.6);
      const textChunk = chunk.map((c) => c.word).join(' ');
      clips.push({
        id: `clip_word_cap_${w}`,
        trackId: 'tr-text',
        kind: 'text',
        label: textChunk,
        startSec: Number(wStart.toFixed(3)),
        durationSec: Number((wEnd - wStart).toFixed(3)),
        variables: { text: textChunk, textKind: 'caption', color: '#ffffff' },
        generation: { status: 'ready' },
      });
    }
  } else if (effectiveScenes.length === 0 && params.fullNarration) {
    clips.push({
      id: 'clip_full_narration_txt',
      trackId: 'tr-text',
      kind: 'text',
      label: params.fullNarration.slice(0, 40),
      startSec: 0,
      durationSec: totalDurationSec,
      variables: { text: params.fullNarration, textKind: 'caption', color: '#ffffff' },
      generation: { status: 'ready' },
    });
  }

  // Vídeo MP4 já renderizado pelo motor local (permite visualizar e ouvir imediatamente sem cards tampando!)
  if (params.outputUrl) {
    clips.push({
      id: 'clip_rendered_video_master',
      trackId: 'tr-media',
      kind: 'media',
      label: `Vídeo Renderizado · ${params.title}`,
      startSec: 0,
      durationSec: totalDurationSec,
      mediaUrl: params.outputUrl,
      variables: { mediaUrl: params.outputUrl, fitMode: 'contain' },
      generation: { status: 'ready' },
    });
    // Como o MP4 já traz efeitos e legendas gravados, oculta os overlays de referência por padrão
    // (o usuário pode ativar no ícone de olho da pista quando quiser adicionar novos textos/efeitos por cima)
    for (const tr of tracks) {
      if (tr.id === 'tr-effect' || tr.id === 'tr-text') {
        tr.visible = false;
      }
    }
  }

  // Ativos do manifestAssets (imagens, vídeos e áudios de jobs antigos)
  if (params.manifestAssets && params.manifestAssets.length > 0) {
    let mediaCursor = 0;
    let sfxCursor = 0.2;
    params.manifestAssets.forEach((asset, aIdx) => {
      const url = asset.storageUrl || '';
      if (!url) return;
      const name = asset.name || `Asset ${aIdx + 1}`;
      if (/\.(mp3|wav|ogg|m4a)(\?|$)/i.test(url) || /\.(mp3|wav|ogg|m4a)$/i.test(name)) {
        const isBgm = /bgm|music|trilha/i.test(name);
        clips.push({
          id: `clip_manifest_audio_${aIdx}`,
          trackId: isBgm ? 'tr-bgm' : 'tr-sfx',
          kind: 'audio',
          label: name,
          startSec: isBgm ? 0 : Number(sfxCursor.toFixed(3)),
          durationSec: isBgm ? totalDurationSec : 1.4,
          audioUrl: url,
          sfxRole: isBgm ? 'bgm' : 'sfx',
          volume: isBgm ? 0.55 : 0.85,
          variables: {},
          generation: { status: 'ready' },
        });
        if (!isBgm) sfxCursor += 2.2;
      } else if (!params.outputUrl && /\.(png|jpg|jpeg|webp|mp4|webm)(\?|$)/i.test(url)) {
        const segDur = Math.max(2.5, Number((totalDurationSec / Math.max(1, params.manifestAssets!.length)).toFixed(2)));
        clips.push({
          id: `clip_manifest_media_${aIdx}`,
          trackId: 'tr-media',
          kind: 'media',
          label: name,
          startSec: Number(mediaCursor.toFixed(3)),
          durationSec: segDur,
          mediaUrl: url,
          variables: { mediaUrl: url, fitMode: 'cover' },
          generation: { status: 'ready' },
        });
        mediaCursor += segDur;
      }
    });
  }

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
    narrationWords: params.narrationWords,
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

  // Preserva pistas extras criadas pelo usuário, mas respeita a visibilidade/estado vindo do incoming
  const incomingTrackById = new Map(incoming.tracks.map((t) => [t.id, t]));
  const mergedTracks: StudioTimelineTrack[] = incoming.tracks.map((t) => ({ ...t }));
  for (const curTrack of current.tracks) {
    if (!incomingTrackById.has(curTrack.id) && curTrack.id.startsWith('tr_auto_')) {
      mergedTracks.push({ ...curTrack });
    }
  }

  return enforceNonOverlappingTimeline({
    ...incoming,
    tracks: mergedTracks.map((t, idx) => ({ ...t, order: idx })),
    clips: mergedClips,
    exportVariants: current.exportVariants?.length
      ? current.exportVariants
      : incoming.exportVariants || [],
    brandPaletteLock: current.brandPaletteLock || incoming.brandPaletteLock,
  });
}
