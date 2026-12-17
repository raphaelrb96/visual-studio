import type { VideoModelRecord } from '@/lib/video-models';
import type { NleClip, NleProjectState, NleTrack } from '@/types/nle-editor';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';

/**
 * Converte um VideoModelRecord (com durações naturais dinâmicas) em um NleProjectState
 * completo com trilhas C1 (Legendas), V2 (Overlays), V1 (Efeitos), A1 (Voz), A2 (SFX) e A3 (BGM).
 */
export function buildNleProjectFromModel(
  model: VideoModelRecord,
  styleId: string,
  effectsMap: Map<string, VideoEffectItem>,
  planId?: string
): NleProjectState {
  const tracks: NleTrack[] = [
    { id: 'tr-c1', code: 'C1', name: 'Legendas Karaoke', kind: 'caption', locked: false, visible: true, muted: false, solo: false },
    { id: 'tr-v2', code: 'V2', name: 'Overlays / Mídias', kind: 'video', locked: false, visible: true, muted: false, solo: false },
    { id: 'tr-v1', code: 'V1', name: 'Efeitos Visuais', kind: 'effect', locked: false, visible: true, muted: false, solo: false },
    { id: 'tr-a1', code: 'A1', name: 'Narração (Voz)', kind: 'audio', locked: false, visible: true, muted: false, solo: false },
    { id: 'tr-a2', code: 'A2', name: 'SFX Nativos', kind: 'audio', locked: false, visible: true, muted: false, solo: false },
    { id: 'tr-a3', code: 'A3', name: 'Trilha Sonora (BGM)', kind: 'audio', locked: false, visible: true, muted: false, solo: false },
  ];

  const clips: NleClip[] = [];
  let maxEnd = model.totalDurationSec || 30;

  model.scenes.forEach((sc, idx) => {
    const start = Number(sc.startSec || 0);
    const dur = Number(sc.durationSec || 4);
    if (start + dur > maxEnd) maxEnd = start + dur;

    // Clipe de Efeito em V1
    clips.push({
      id: `clip-fx-${idx + 1}`,
      trackId: 'tr-v1',
      kind: 'effect',
      label: `${sc.order}. ${sc.title}`,
      startSec: start,
      durationSec: dur,
      hasFx: true,
      effectId: sc.effectId,
      headline: sc.headline,
      subtitle: sc.caption || '',
    });

    // Clipe de Legenda em C1
    clips.push({
      id: `clip-cap-${idx + 1}`,
      trackId: 'tr-c1',
      kind: 'caption',
      label: sc.narrationText.slice(0, 34),
      startSec: start,
      durationSec: dur,
      captionText: sc.narrationText,
    });

    // Cues de SFX nativos do efeito em A2
    const fx = effectsMap.get(sc.effectId);
    const cues = fx?.audio?.sfxCues || [];
    cues.forEach((cue, cIdx) => {
      const cueStart = Number((start + Number(cue.offsetSec || 0)).toFixed(2));
      if (cueStart < start + dur) {
        clips.push({
          id: `clip-sfx-${idx + 1}-${cIdx + 1}`,
          trackId: 'tr-a2',
          kind: 'audio',
          label: cue.label || cue.sfxRole || 'SFX',
          startSec: cueStart,
          durationSec: Math.min(1.2, Math.max(0.45, Number(cue.maxDurationSec || 0.7))),
          sfxAssetId: cue.sfxAssetId,
          volume: cue.vol ?? 0.38,
          waveformSeed: (idx + 1) * 17 + cIdx * 7,
        });
      }
    });
  });

  // Trilha contínua de Narração em A1
  clips.push({
    id: 'clip-voice-main',
    trackId: 'tr-a1',
    kind: 'audio',
    label: 'voice · narração contínua PT-BR',
    startSec: 0,
    durationSec: maxEnd,
    volume: 1.0,
    waveformSeed: 42,
  });

  // Trilha contínua de BGM em A3
  clips.push({
    id: 'clip-bgm-main',
    trackId: 'tr-a3',
    kind: 'audio',
    label: `BGM · ${model.bgmCategory || 'studio'} (ducking 0.16)`,
    startSec: 0,
    durationSec: maxEnd,
    volume: 0.16,
    waveformSeed: 91,
  });

  return {
    id: `nle_${model.id}_${Date.now()}`,
    title: model.name,
    planId,
    modelId: model.id,
    styleId: styleId || model.defaultStyleId || 'neon-line',
    totalDurationSec: Number(maxEnd.toFixed(1)),
    tracks,
    clips,
  };
}
