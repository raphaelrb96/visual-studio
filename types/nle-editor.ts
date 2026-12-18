export type NleTrackKind =
  | 'caption'
  | 'effect'
  | 'world'
  | 'character'
  | 'object'
  | 'video'
  | 'audio';

export interface NleClip {
  id: string;
  trackId: string;
  kind:
    | 'caption'
    | 'effect'
    | 'world'
    | 'character'
    | 'object'
    | 'image'
    | 'video'
    | 'sticker'
    | 'audio';
  label: string;
  startSec: number;
  durationSec: number;
  hasFx?: boolean;
  // Para clipes de efeito
  effectId?: string;
  headline?: string;
  subtitle?: string;
  mediaUrl?: string;
  // Para clipes de texto / legenda
  captionText?: string;
  textKind?: string;
  themeId?: string;
  enterFx?: string;
  emphasisFx?: string;
  exitFx?: string;
  syncMode?: string;
  badge?: string;
  fontSize?: number;
  positionY?: number;
  // Para clipes narrativos v6.1 (Mundo / Personagem / Objeto)
  worldId?: string;
  cameraMove?: string;
  characterId?: string;
  action?: string;
  expression?: string;
  isSpeaking?: boolean;
  propId?: string;
  motionPreset?: string;
  posX?: number;
  posY?: number;
  scale?: number;
  // Para clipes de áudio
  audioUrl?: string;
  sfxAssetId?: string;
  volume?: number;
  waveformSeed?: number;
}

export interface NleTrack {
  id: string;
  code: string; // Ex.: C1, T1, CH1, OB1, V1, W1, A1, A2, A3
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
  captionThemeId?: string;
  totalDurationSec: number;
  tracks: NleTrack[];
  clips: NleClip[];
}
