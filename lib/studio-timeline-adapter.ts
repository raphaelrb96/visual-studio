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
      mediaUrl: c.mediaUrl,
      audioUrl: c.audioUrl,
      volume: c.volume,
    });

    const variables = { ...defaults.variables };
    if (c.headline !== undefined) variables.headline = c.headline;
    if (c.subtitle !== undefined) variables.subtitle = c.subtitle;
    if (c.captionText !== undefined) variables.text = c.captionText;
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
