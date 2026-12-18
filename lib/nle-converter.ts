import type { VideoModelRecord } from '@/lib/video-models';
import type { NleClip, NleProjectState, NleTrack } from '@/types/nle-editor';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';

/**
 * Converte um VideoModelRecord (v1 ou v2 com Mundos, Objetos, Personagens e Textos Animados)
 * em um NleProjectState multi-trilha completo para o Editor NLE.
 */
export function buildNleProjectFromModel(
  model: VideoModelRecord,
  styleId: string,
  effectsMap: Map<string, VideoEffectItem>,
  planId?: string
): NleProjectState {
  const hasWorlds = model.scenes.some((s) => Boolean(s.worldId));
  const hasChars = model.scenes.some((s) => (s.characterBindings?.length || 0) > 0);
  const hasProps = model.scenes.some((s) => (s.propBindings?.length || 0) > 0);
  const hasExtraTexts = model.scenes.some((s) => (s.animatedTextLayers?.length || 0) > 0);

  const tracks: NleTrack[] = [
    { id: 'tr-c1', code: 'C1', name: 'Legendas Karaoke', kind: 'caption', locked: false, visible: true, muted: false, solo: false },
  ];
  if (hasExtraTexts) {
    tracks.push({ id: 'tr-t1', code: 'T1', name: 'Textos Animados', kind: 'caption', locked: false, visible: true, muted: false, solo: false });
  }
  if (hasChars) {
    tracks.push({ id: 'tr-ch1', code: 'CH1', name: 'Personagens (Rig)', kind: 'character', locked: false, visible: true, muted: false, solo: false });
  }
  if (hasProps) {
    tracks.push({ id: 'tr-ob1', code: 'OB1', name: 'Objetos 2D/3D', kind: 'object', locked: false, visible: true, muted: false, solo: false });
  }
  tracks.push(
    { id: 'tr-v1', code: 'V1', name: 'Efeitos Visuais', kind: 'effect', locked: false, visible: true, muted: false, solo: false }
  );
  if (hasWorlds) {
    tracks.push({ id: 'tr-w1', code: 'W1', name: 'Mundos & Ambientes', kind: 'world', locked: false, visible: true, muted: false, solo: false });
  }
  tracks.push(
    { id: 'tr-a1', code: 'A1', name: 'Narração (Voz)', kind: 'audio', locked: false, visible: true, muted: false, solo: false },
    { id: 'tr-a2', code: 'A2', name: 'SFX Nativos', kind: 'audio', locked: false, visible: true, muted: false, solo: false },
    { id: 'tr-a3', code: 'A3', name: 'Trilha Sonora (BGM)', kind: 'audio', locked: false, visible: true, muted: false, solo: false }
  );

  const clips: NleClip[] = [];
  let maxEnd = model.totalDurationSec || 30;
  const defaultTheme = model.defaultCaptionThemeId || 'hormozi-pop';

  model.scenes.forEach((sc, idx) => {
    const start = Number(sc.startSec || 0);
    const dur = Number(sc.durationSec || 4);
    if (start + dur > maxEnd) maxEnd = start + dur;

    // Clipe de Mundo em W1 (se existir na cena)
    if (sc.worldId) {
      clips.push({
        id: `clip-w-${idx + 1}`,
        trackId: 'tr-w1',
        kind: 'world',
        label: `Mundo · ${sc.worldId}`,
        startSec: start,
        durationSec: dur,
        worldId: sc.worldId,
        cameraMove: sc.cameraMove || 'dolly-in',
      });
    }

    // Clipes de Personagens em CH1
    (sc.characterBindings || []).forEach((cb, cIdx) => {
      clips.push({
        id: `clip-ch-${idx + 1}-${cIdx + 1}`,
        trackId: 'tr-ch1',
        kind: 'character',
        label: `${cb.characterId} (${cb.action})`,
        startSec: Number((start + (cb.startSec || 0)).toFixed(2)),
        durationSec: cb.endSec ? Math.max(0.5, cb.endSec - (cb.startSec || 0)) : dur,
        characterId: cb.characterId,
        action: cb.action,
        expression: cb.expression || 'happy',
        isSpeaking: cb.isSpeaking ?? true,
        posX: cb.xPct ?? 50,
        posY: cb.yPct ?? 56,
        scale: cb.scale ?? 1,
      });
    });

    // Clipes de Objetos em OB1
    (sc.propBindings || []).forEach((pb, pIdx) => {
      clips.push({
        id: `clip-ob-${idx + 1}-${pIdx + 1}`,
        trackId: 'tr-ob1',
        kind: 'object',
        label: `Objeto · ${pb.propId}`,
        startSec: Number((start + (pb.startSec || 0)).toFixed(2)),
        durationSec: pb.endSec ? Math.max(0.5, pb.endSec - (pb.startSec || 0)) : dur,
        propId: pb.propId,
        motionPreset: pb.motionPreset || 'float',
        posX: pb.xPct ?? 72,
        posY: pb.yPct ?? 34,
        scale: pb.scale ?? 0.72,
      });
    });

    // Clipe de Efeito em V1 (se não for cena procedural pura com useEffectOverlay === false)
    if (!sc.worldId || sc.useEffectOverlay === true) {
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
    }

    // Camadas extras de Texto Animado (headline, code-block, checklist, topic) em T1
    (sc.animatedTextLayers || []).forEach((atl, tIdx) => {
      const layerText =
        atl.kind === 'checklist-block' && atl.items?.length
          ? atl.items.map((i) => i.label).join('\n')
          : atl.text;
      clips.push({
        id: `clip-atl-${idx + 1}-${tIdx + 1}`,
        trackId: 'tr-t1',
        kind: 'caption',
        label: `${atl.kind} · ${atl.badge || atl.text.slice(0, 22)}`,
        startSec: Number((start + (atl.timing.startSec || 0)).toFixed(2)),
        durationSec: Math.max(0.6, (atl.timing.endSec || dur) - (atl.timing.startSec || 0)),
        captionText: layerText,
        textKind: atl.kind,
        themeId: atl.themeId,
        enterFx: atl.animation.enterFx,
        emphasisFx: atl.animation.emphasisFx,
        exitFx: atl.animation.exitFx,
        syncMode: atl.sync.mode,
        badge: atl.badge || '',
        fontSize: atl.fontSizePx || 16,
        positionY: atl.position.yPct ?? (atl.position.anchor === 'top' ? 16 : atl.position.anchor === 'center' ? 46 : 80),
      });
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
      textKind: 'caption',
      themeId: defaultTheme,
      enterFx: 'pop-spring',
      emphasisFx: 'word-pop',
      exitFx: 'fade-out',
      syncMode: 'speech-word',
      fontSize: 15,
      positionY: 83,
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
    captionThemeId: defaultTheme,
    totalDurationSec: Number(maxEnd.toFixed(1)),
    tracks,
    clips,
  };
}
