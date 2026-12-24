import type {
  StudioTimelineClip,
  StudioTimelineProject,
  TimelineWordTiming,
} from '@/types/studio-timeline';
import {
  enforceNonOverlappingTimeline,
  msToSec,
  secToMs,
} from './timeline-physics';

export interface GranularSfxCueInput {
  offsetSec?: number;
  durationSec?: number;
  maxDurationSec?: number;
  sfxRole?: string;
  sfxAssetId?: string;
  audioUrl?: string;
  label?: string;
  vol?: number;
}

export interface GranularSceneInput {
  order?: number;
  title?: string;
  headline?: string;
  caption?: string;
  spoken?: string;
  narrationText?: string;
  narrationDurationSec?: number;
  durationSec?: number;
  startSec?: number;
  effectId?: string;
  worldId?: string;
  characterId?: string;
  propId?: string;
  mediaUrl?: string;
  accentColor?: string;
  narrationAudioUrl?: string;
  narrationWords?: TimelineWordTiming[];
  sfxAssetId?: string;
  sfxCues?: GranularSfxCueInput[];
}

/**
 * Decompõe uma cena em clipes granulados (Efeito, Legendas por blocos de fala,
 * Ambiente, Personagem, Objeto, Mídia, Narração e cada SFX individual com duração real em ms)
 * e aplica automaticamente `enforceNonOverlappingTimeline` para garantir 0ms de colisão.
 */
export function decomposeScenesIntoGranularTimeline(
  baseProject: StudioTimelineProject,
  scenes: GranularSceneInput[]
): StudioTimelineProject {
  const clips: StudioTimelineClip[] = [...baseProject.clips];
  const allWords: TimelineWordTiming[] = [...(baseProject.narrationWords || [])];
  let cursorMs = 0;

  scenes.forEach((raw, idx) => {
    const durMs = Math.max(600, secToMs(Number(raw.narrationDurationSec || raw.durationSec || 4)));
    const startMs = typeof raw.startSec === 'number' ? secToMs(raw.startSec) : cursorMs;
    const startSec = msToSec(startMs);
    const durSec = msToSec(durMs);

    const headline = String(raw.headline || raw.title || `Cena ${idx + 1}`);
    const spoken = String(raw.spoken || raw.narrationText || '').trim();

    // 1. Efeito Visual da Cena
    clips.push({
      id: `clip_fx_${idx}`,
      trackId: 'tr-effect',
      kind: 'effect',
      label: headline,
      startSec,
      durationSec: durSec,
      sceneIndex: idx,
      effectId: raw.effectId,
      variables: {
        headline,
        subtitle: (raw.caption || spoken).slice(0, 90),
        accentColor: raw.accentColor || '#D4AF37',
      },
      generation: { status: 'ready' },
    });

    // 2. Legendas Granulares (por blocos de 3 palavras se houver narrationWords, senão bloco da cena)
    if (raw.narrationWords && raw.narrationWords.length > 0) {
      const words = raw.narrationWords;
      for (const w of words) {
        allWords.push({
          word: w.word,
          startSec: msToSec(startMs + secToMs(w.startSec)),
          endSec: msToSec(startMs + secToMs(w.endSec)),
          sceneIndex: idx,
        });
      }
      for (let w = 0; w < words.length; w += 3) {
        const chunk = words.slice(w, w + 3);
        const wStartMs = startMs + secToMs(chunk[0].startSec);
        const wEndMs = Math.min(
          startMs + durMs,
          startMs + secToMs(chunk[chunk.length - 1].endSec || chunk[0].startSec + 0.5)
        );
        const wDurMs = Math.max(150, wEndMs - wStartMs);
        const textChunk = chunk.map((c) => c.word).join(' ');
        clips.push({
          id: `clip_txt_${idx}_w${w}`,
          trackId: 'tr-text',
          kind: 'text',
          label: textChunk,
          startSec: msToSec(wStartMs),
          durationSec: msToSec(wDurMs),
          sceneIndex: idx,
          variables: { text: textChunk, textKind: 'caption', color: '#ffffff' },
          generation: { status: 'ready' },
        });
      }
    } else if (spoken) {
      clips.push({
        id: `clip_txt_${idx}`,
        trackId: 'tr-text',
        kind: 'text',
        label: spoken.slice(0, 38),
        startSec,
        durationSec: durSec,
        sceneIndex: idx,
        variables: { text: spoken, textKind: 'caption', color: '#ffffff' },
        generation: { status: 'ready' },
      });
    }

    // 3. Mídia da Cena (se houver)
    if (raw.mediaUrl) {
      clips.push({
        id: `clip_media_${idx}`,
        trackId: 'tr-media',
        kind: 'media',
        label: `Mídia · Cena ${idx + 1}`,
        startSec,
        durationSec: durSec,
        sceneIndex: idx,
        mediaUrl: raw.mediaUrl,
        variables: { mediaUrl: raw.mediaUrl, fitMode: 'cover' },
        generation: { status: 'ready' },
      });
    }

    // 4. Ambiente 2D/2.5D
    if (raw.worldId) {
      clips.push({
        id: `clip_world_${idx}`,
        trackId: 'tr-world',
        kind: 'world',
        label: raw.worldId,
        startSec,
        durationSec: durSec,
        sceneIndex: idx,
        worldId: raw.worldId,
        variables: { worldId: raw.worldId },
        generation: { status: 'ready' },
      });
    }

    // 5. Personagem
    if (raw.characterId) {
      clips.push({
        id: `clip_char_${idx}`,
        trackId: 'tr-char',
        kind: 'character',
        label: raw.characterId,
        startSec,
        durationSec: durSec,
        sceneIndex: idx,
        characterId: raw.characterId,
        variables: { characterId: raw.characterId },
        generation: { status: 'ready' },
      });
    }

    // 6. Narração da Cena
    if (raw.narrationAudioUrl) {
      clips.push({
        id: `clip_voice_${idx}`,
        trackId: 'tr-voice',
        kind: 'audio',
        label: `Voz · Cena ${idx + 1}`,
        startSec,
        durationSec: durSec,
        sceneIndex: idx,
        audioUrl: raw.narrationAudioUrl,
        sfxRole: 'narration',
        volume: 1,
        audioEnvelope: { volume: 1, fadeInSec: 0.04, fadeOutSec: 0.06 },
        variables: {},
        generation: { status: 'ready' },
      });
    }

    // 7. SFX Granulares (cada cue posicionado no milissegundo exato — se sobrepuserem, o motor cria nova camada!)
    const cues: GranularSfxCueInput[] =
      raw.sfxCues && raw.sfxCues.length > 0
        ? raw.sfxCues
        : raw.sfxAssetId
          ? [{ offsetSec: 0.12, durationSec: Math.min(1.6, durSec), sfxAssetId: raw.sfxAssetId, sfxRole: 'sfx' }]
          : [];

    cues.forEach((cue, qIdx) => {
      const cueStartMs = startMs + secToMs(cue.offsetSec ?? 0);
      const cueDurMs = Math.max(120, secToMs(cue.durationSec ?? cue.maxDurationSec ?? 0.65));
      clips.push({
        id: `clip_sfx_${idx}_${qIdx}`,
        trackId: 'tr-sfx',
        kind: 'audio',
        label: cue.label || `SFX · ${cue.sfxRole || cue.sfxAssetId || qIdx + 1}`,
        startSec: msToSec(cueStartMs),
        durationSec: msToSec(cueDurMs),
        sceneIndex: idx,
        assetId: cue.sfxAssetId,
        audioUrl: cue.audioUrl,
        sfxRole: cue.sfxRole || 'sfx',
        volume: cue.vol ?? 0.75,
        audioEnvelope: {
          volume: cue.vol ?? 0.75,
          fadeInSec: 0.01,
          fadeOutSec: 0.08,
          linkedClipId: `clip_fx_${idx}`,
        },
        variables: { sfxRole: cue.sfxRole || 'sfx' },
        generation: { status: 'ready' },
      });
    });

    cursorMs = Math.max(cursorMs, startMs + durMs);
  });

  const assembled: StudioTimelineProject = {
    ...baseProject,
    totalDurationSec: Math.max(baseProject.totalDurationSec, msToSec(cursorMs) + 1),
    clips,
    narrationWords: allWords.length > 0 ? allWords : baseProject.narrationWords,
  };

  // Garante 100% Zero-Sobreposição em milissegundos em todas as camadas
  return enforceNonOverlappingTimeline(assembled);
}
