import type { NleProjectState, NleTrackKind } from '@/types/nle-editor';
import {
  getDefaultVariablesForKind,
  LAYER_KIND_META,
  StudioLayerKind,
  StudioTimelineClip,
  StudioTimelineProject,
  StudioTimelineTrack,
} from '@/types/studio-timeline';

export function mapNleKindToStudioKind(kind: NleTrackKind | string): StudioLayerKind {
  if (kind === 'caption' || kind === 'text') return 'text';
  if (kind === 'world') return 'world';
  if (kind === 'character') return 'character';
  if (kind === 'object') return 'object';
  if (kind === 'video' || kind === 'image' || kind === 'sticker' || kind === 'media') return 'media';
  if (kind === '3d') return '3d';
  if (kind === 'audio') return 'audio';
  return 'effect';
}

export function nleProjectToStudioTimeline(nle: NleProjectState): StudioTimelineProject {
  const tracks: StudioTimelineTrack[] = nle.tracks.map((t, index) => {
    const kind = mapNleKindToStudioKind(t.kind);
    return {
      id: t.id,
      code: t.code || `${LAYER_KIND_META[kind].prefix}${index + 1}`,
      name: t.name,
      kind,
      order: index,
      visible: t.visible,
      locked: t.locked,
      muted: t.muted,
      solo: t.solo,
    };
  });

  const clips: StudioTimelineClip[] = nle.clips.map((c) => {
    const kind = mapNleKindToStudioKind(c.kind);
    const defaults = getDefaultVariablesForKind(kind, {
      label: c.label,
      worldId: c.worldId,
      characterId: c.characterId,
      propId: c.propId,
      mediaUrl: c.mediaUrl,
      audioUrl: c.audioUrl,
      volume: c.volume,
    });

    const variables: Record<string, string | number | boolean> = { ...defaults.variables };
    if (c.headline !== undefined) variables.headline = c.headline;
    if (c.subtitle !== undefined) variables.subtitle = c.subtitle;
    if (c.captionText !== undefined) variables.text = c.captionText;
    if (c.textKind !== undefined) variables.textKind = c.textKind;
    if (c.themeId !== undefined) variables.themeId = c.themeId;
    if (c.enterFx !== undefined) variables.enterFx = c.enterFx;
    if (c.emphasisFx !== undefined) variables.emphasisFx = c.emphasisFx;
    if (c.exitFx !== undefined) variables.exitFx = c.exitFx;
    if (c.syncMode !== undefined) variables.syncMode = c.syncMode;
    if (c.badge !== undefined) variables.badge = c.badge;
    if (c.fontSize !== undefined) variables.fontSize = c.fontSize;
    if (c.positionY !== undefined) variables.positionY = c.positionY;

    if (c.worldId !== undefined) variables.worldId = c.worldId;
    if (c.cameraMove !== undefined) variables.cameraMove = c.cameraMove;
    if (c.characterId !== undefined) variables.characterId = c.characterId;
    if (c.action !== undefined) variables.action = c.action;
    if (c.expression !== undefined) variables.expression = c.expression;
    if (c.isSpeaking !== undefined) variables.isSpeaking = c.isSpeaking;
    if (c.propId !== undefined) variables.propId = c.propId;
    if (c.motionPreset !== undefined) variables.motionPreset = c.motionPreset;
    if (c.posX !== undefined) variables.posX = c.posX;
    if (c.posY !== undefined) variables.posY = c.posY;
    if (c.scale !== undefined) variables.scale = c.scale;

    if (c.mediaUrl !== undefined) variables.mediaUrl = c.mediaUrl;
    if (c.audioUrl !== undefined) variables.audioUrl = c.audioUrl;
    if (c.volume !== undefined) variables.volume = c.volume;

    return {
      id: c.id,
      trackId: c.trackId,
      kind,
      label: c.label,
      startSec: c.startSec,
      durationSec: c.durationSec,
      effectId: c.effectId,
      worldId: c.worldId,
      characterId: c.characterId,
      propId: c.propId,
      assetId: c.sfxAssetId,
      mediaUrl: c.mediaUrl,
      audioUrl: c.audioUrl,
      volume: c.volume,
      variables,
      variableSchema: defaults.schema,
    };
  });

  return {
    id: nle.id,
    title: nle.title,
    totalDurationSec: nle.totalDurationSec,
    tracks,
    clips,
  };
}
