export type StudioLayerKind = 'effect' | 'text' | 'media' | '3d' | 'audio';

export type StudioVariableInputType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'range'
  | 'color'
  | 'select'
  | 'boolean'
  | 'url';

export interface StudioVariableField {
  key: string;
  label: string;
  type: StudioVariableInputType;
  defaultValue?: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ label: string; value: string }>;
  description?: string;
}

export interface StudioTimelineTrack {
  id: string;
  code: string; // Ex.: FX1, T1, M1, 3D1, A1
  name: string;
  kind: StudioLayerKind;
  order: number;
  visible: boolean;
  locked: boolean;
  muted: boolean;
  solo?: boolean;
}

export interface StudioTimelineClip {
  id: string;
  trackId: string;
  kind: StudioLayerKind;
  label: string;
  startSec: number;
  durationSec: number;
  detail?: string;
  sceneIndex?: number;
  // Referências de assets / efeitos
  effectId?: string;
  assetId?: string;
  mediaUrl?: string;
  audioUrl?: string;
  model3dUrl?: string;
  // Áudio / SFX
  sfxRole?: string;
  volume?: number;
  maxDurationSec?: number;
  // Variáveis editáveis do elemento (abertas no modal ao clicar)
  variables: Record<string, string | number | boolean>;
  variableSchema?: StudioVariableField[];
}

export interface StudioTimelineProject {
  id: string;
  title: string;
  totalDurationSec: number;
  tracks: StudioTimelineTrack[];
  clips: StudioTimelineClip[];
}

export const LAYER_KIND_META: Record<
  StudioLayerKind,
  { label: string; prefix: string; defaultTrackName: string }
> = {
  effect: { label: 'Efeitos', prefix: 'FX', defaultTrackName: 'Camada de Efeitos' },
  text: { label: 'Textos', prefix: 'T', defaultTrackName: 'Camada de Texto' },
  media: { label: 'Imagens / Vídeos', prefix: 'M', defaultTrackName: 'Camada de Mídia' },
  '3d': { label: 'Elementos 3D', prefix: '3D', defaultTrackName: 'Camada 3D' },
  audio: { label: 'Áudio / SFX', prefix: 'A', defaultTrackName: 'Camada de Áudio' },
};

export function getDefaultVariablesForKind(
  kind: StudioLayerKind,
  seed?: Partial<StudioTimelineClip>
): {
  variables: Record<string, string | number | boolean>;
  schema: StudioVariableField[];
} {
  if (kind === 'effect') {
    return {
      variables: {
        headline: String(seed?.variables?.headline ?? seed?.label ?? 'Título do Efeito'),
        subtitle: String(seed?.variables?.subtitle ?? ''),
        intensity: Number(seed?.variables?.intensity ?? 1),
        opacity: Number(seed?.variables?.opacity ?? 100),
        scale: Number(seed?.variables?.scale ?? 1),
        accentColor: String(seed?.variables?.accentColor ?? '#d4af37'),
      },
      schema: [
        { key: 'headline', label: 'Headline / Chamada Principal', type: 'text' },
        { key: 'subtitle', label: 'Subtítulo / Apoio', type: 'textarea' },
        { key: 'intensity', label: 'Intensidade da Animação', type: 'range', min: 0.2, max: 2, step: 0.1 },
        { key: 'scale', label: 'Escala no Palco (x)', type: 'range', min: 0.5, max: 2, step: 0.05 },
        { key: 'opacity', label: 'Opacidade (%)', type: 'range', min: 0, max: 100, step: 5 },
        { key: 'accentColor', label: 'Cor de Destaque', type: 'color' },
      ],
    };
  }

  if (kind === 'text') {
    return {
      variables: {
        text: String(seed?.variables?.text ?? seed?.label ?? 'Texto na tela'),
        fontSize: Number(seed?.variables?.fontSize ?? 32),
        positionY: Number(seed?.variables?.positionY ?? 78),
        color: String(seed?.variables?.color ?? '#ffffff'),
        highlightColor: String(seed?.variables?.highlightColor ?? '#d4af37'),
        uppercase: Boolean(seed?.variables?.uppercase ?? false),
      },
      schema: [
        { key: 'text', label: 'Conteúdo do Texto / Legenda', type: 'textarea' },
        { key: 'fontSize', label: 'Tamanho da Fonte (px)', type: 'range', min: 14, max: 72, step: 2 },
        { key: 'positionY', label: 'Posição Vertical (%)', type: 'range', min: 10, max: 95, step: 1 },
        { key: 'color', label: 'Cor do Texto', type: 'color' },
        { key: 'highlightColor', label: 'Cor de Palavra Ativa', type: 'color' },
        { key: 'uppercase', label: 'Caixa Alta (UPPERCASE)', type: 'boolean' },
      ],
    };
  }

  if (kind === 'media') {
    return {
      variables: {
        mediaUrl: String(seed?.variables?.mediaUrl ?? seed?.mediaUrl ?? ''),
        fitMode: String(seed?.variables?.fitMode ?? 'cover'),
        scale: Number(seed?.variables?.scale ?? 1),
        posX: Number(seed?.variables?.posX ?? 50),
        posY: Number(seed?.variables?.posY ?? 50),
        opacity: Number(seed?.variables?.opacity ?? 100),
      },
      schema: [
        { key: 'mediaUrl', label: 'URL da Imagem / Vídeo', type: 'url' },
        {
          key: 'fitMode',
          label: 'Ajuste no Palco',
          type: 'select',
          options: [
            { label: 'Cover (Preencher)', value: 'cover' },
            { label: 'Contain (Conter)', value: 'contain' },
          ],
        },
        { key: 'scale', label: 'Zoom / Escala', type: 'range', min: 0.3, max: 2.5, step: 0.05 },
        { key: 'posX', label: 'Posição X (%)', type: 'range', min: 0, max: 100, step: 1 },
        { key: 'posY', label: 'Posição Y (%)', type: 'range', min: 0, max: 100, step: 1 },
        { key: 'opacity', label: 'Opacidade (%)', type: 'range', min: 0, max: 100, step: 5 },
      ],
    };
  }

  if (kind === '3d') {
    return {
      variables: {
        model3dUrl: String(seed?.variables?.model3dUrl ?? seed?.model3dUrl ?? ''),
        scale: Number(seed?.variables?.scale ?? 1),
        rotationY: Number(seed?.variables?.rotationY ?? 0),
        cameraDistance: Number(seed?.variables?.cameraDistance ?? 3.5),
        autoRotate: Boolean(seed?.variables?.autoRotate ?? true),
      },
      schema: [
        { key: 'model3dUrl', label: 'URL do Modelo 3D (.glb/.gltf)', type: 'url' },
        { key: 'scale', label: 'Escala 3D', type: 'range', min: 0.2, max: 3, step: 0.1 },
        { key: 'rotationY', label: 'Rotação Inicial (°)', type: 'range', min: 0, max: 360, step: 5 },
        { key: 'cameraDistance', label: 'Distância da Câmera', type: 'range', min: 1, max: 10, step: 0.2 },
        { key: 'autoRotate', label: 'Rotação Automática', type: 'boolean' },
      ],
    };
  }

  // audio
  return {
    variables: {
      audioUrl: String(seed?.variables?.audioUrl ?? seed?.audioUrl ?? ''),
      sfxRole: String(seed?.variables?.sfxRole ?? seed?.sfxRole ?? 'pop'),
      volume: Number(seed?.variables?.volume ?? seed?.volume ?? 0.6),
      fadeInSec: Number(seed?.variables?.fadeInSec ?? 0),
      fadeOutSec: Number(seed?.variables?.fadeOutSec ?? 0.1),
    },
    schema: [
      { key: 'audioUrl', label: 'URL / Asset de Áudio', type: 'url' },
      { key: 'sfxRole', label: 'Função / Role Sonora', type: 'text' },
      { key: 'volume', label: 'Volume (0.0 a 1.0)', type: 'range', min: 0, max: 1, step: 0.05 },
      { key: 'fadeInSec', label: 'Fade In (s)', type: 'number', min: 0, max: 5, step: 0.05 },
      { key: 'fadeOutSec', label: 'Fade Out (s)', type: 'number', min: 0, max: 5, step: 0.05 },
    ],
  };
}
