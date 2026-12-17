export type NleTrackKind = 'caption' | 'effect' | 'video' | 'audio';

export interface NleClip {
  id: string;
  trackId: string;
  kind: 'caption' | 'effect' | 'image' | 'video' | 'sticker' | 'audio';
  label: string;
  startSec: number;
  durationSec: number;
  hasFx?: boolean;
  // Para clipes de efeito
  effectId?: string;
  headline?: string;
  subtitle?: string;
  mediaUrl?: string;
  // Para clipes de legenda
  captionText?: string;
  // Para clipes de áudio
  audioUrl?: string;
  sfxAssetId?: string;
  volume?: number;
  waveformSeed?: number;
}

export interface NleTrack {
  id: string;
  code: string; // Ex.: C1, V3, V2, V1, A1, A2, A3
  name: string;
  kind: NleTrackKind;
  locked: boolean;
  visible: boolean;
  muted: boolean;
  solo: boolean;
}

export interface NleProjectState {
  id: string;
  title: string;
  planId?: string;
  modelId?: string;
  styleId: string;
  totalDurationSec: number;
  tracks: NleTrack[];
  clips: NleClip[];
}
