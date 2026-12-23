export type StudioLayerKind =
  | 'effect'
  | 'text'
  | 'world'
  | 'character'
  | 'object'
  | 'media'
  | '3d'
  | 'audio';

export type EasingCurveId =
  | 'linear'
  | 'ease-out'
  | 'ease-in-out'
  | 'expo-out'
  | 'power2-out'
  | 'back-out'
  | 'spring';

export interface LayerTransform {
  /** Deslocamento horizontal em % do palco (-100..100, 0 = centro) */
  x: number;
  /** Deslocamento vertical em % do palco (-100..100, 0 = centro) */
  y: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  opacity: number;
  blendMode?: 'normal' | 'screen' | 'multiply' | 'overlay' | 'lighten';
  camera3d?: {
    orbitYawDeg: number;
    orbitPitchDeg: number;
    distance: number;
    fov: number;
  };
}

export type KeyframeProperty =
  | 'x'
  | 'y'
  | 'scaleX'
  | 'scaleY'
  | 'rotationDeg'
  | 'opacity'
  | 'volume'
  | 'cameraYaw'
  | 'cameraPitch'
  | 'cameraDistance'
  | 'dofBlur';

export interface KeyframePoint {
  id: string;
  /** Tempo relativo ao startSec do clipe (em segundos) */
  offsetSec: number;
  value: number;
  easing: EasingCurveId;
}

export interface ClipTransitionConfig {
  /** SceneTransitionId de lib/studio-2d/motion-transitions.ts */
  transitionId: string;
  durationSec: number;
  autoSfx?: boolean;
}

export interface AudioEnvelopeConfig {
  /** Ganho linear (0..2, permite até +6dB) */
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
  /** Balanço estéreo (-1 = L, 0 = C, +1 = R) */
  pan?: number;
  /** Reduz automaticamente o volume quando há narração ativa na pista A1 */
  autoDucking?: boolean;
  /** Profundidade do ducking em dB (ex.: -12) */
  duckingDepthDb?: number;
  /** Offset interno no arquivo de áudio original */
  trimInSec?: number;
  /** Magnetic Link: ID do clipe visual pai para mover SFX em conjunto */
  linkedClipId?: string;
  /** Amostras normalizadas (0..1) para renderização da waveform em Canvas */
  waveformPeaks?: number[];
}

export interface ClipGenerationMeta {
  status: 'ready' | 'queued' | 'generating' | 'error';
  stepName?: string;
  progressPct?: number;
  errorMessage?: string;
  providerProfile?: 'gemini_platform' | 'gemini_byok' | 'self_hosted_oss';
  /** Escudo Humano: se true, atualizações automáticas do Job Cloud nunca sobrescrevem este clipe */
  userLocked?: boolean;
  lastAiPrompt?: string;
}

export interface TimelineMarker {
  id: string;
  timeSec: number;
  label: string;
  color: string;
  kind: 'scene' | 'beat' | 'note' | 'checkpoint';
}

export interface TimelineWordTiming {
  word: string;
  startSec: number;
  endSec: number;
  sceneIndex?: number;
}

export interface ExportVariantRecord {
  id: string;
  label: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  fps: number;
  revisionNumber: number;
  status: 'queued' | 'rendering' | 'done' | 'error';
  progressPct?: number;
  videoUrl?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  createdAt: string;
  errorMessage?: string;
}

export const DEFAULT_LAYER_TRANSFORM: LayerTransform = {
  x: 0,
  y: 0,
  scaleX: 1,
  scaleY: 1,
  rotationDeg: 0,
  opacity: 1,
  blendMode: 'normal',
};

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
  // Referências de assets / efeitos / narrativa v6.1
  effectId?: string;
  assetId?: string;
  worldId?: string;
  characterId?: string;
  propId?: string;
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
  // ── Extensões Super Editor V2 (100% opcionais e retrocompatíveis) ──
  transform?: LayerTransform;
  keyframes?: Partial<Record<KeyframeProperty, KeyframePoint[]>>;
  inTransition?: ClipTransitionConfig;
  outTransition?: ClipTransitionConfig;
  audioEnvelope?: AudioEnvelopeConfig;
  groupId?: string;
  generation?: ClipGenerationMeta;
  environmentPipelineOverride?: Record<string, unknown>;
}

export interface StudioTimelineProject {
  id: string;
  title: string;
  totalDurationSec: number;
  tracks: StudioTimelineTrack[];
  clips: StudioTimelineClip[];
  // ── Extensões Super Editor V2 ──
  schemaVersion?: 2;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  fps?: number;
  styleId?: string;
  captionThemeId?: string;
  narrationWords?: TimelineWordTiming[];
  markers?: TimelineMarker[];
  brandPaletteLock?: {
    enabled: boolean;
    primary: string;
    accent: string;
    background?: string;
  };
  revisionNumber?: number;
  /** Múltiplas variantes MP4 geradas a partir deste mesmo projeto de trabalho */
  exportVariants?: ExportVariantRecord[];
}

export const LAYER_KIND_META: Record<
  StudioLayerKind,
  { label: string; prefix: string; defaultTrackName: string }
> = {
  effect: { label: 'Efeitos', prefix: 'FX', defaultTrackName: 'Camada de Efeitos' },
  text: { label: 'Textos Animados', prefix: 'T', defaultTrackName: 'Camada de Texto Animado' },
  world: { label: 'Ambientes 2D/2.5D', prefix: 'W', defaultTrackName: 'Camada de Ambiente' },
  character: { label: 'Personagens', prefix: 'CH', defaultTrackName: 'Camada de Personagens' },
  object: { label: 'Objetos 2D', prefix: 'OB', defaultTrackName: 'Camada de Objetos' },
  media: { label: 'Imagens / Vídeos', prefix: 'M', defaultTrackName: 'Camada de Mídia' },
  '3d': { label: 'Camada Extra', prefix: 'EX', defaultTrackName: 'Camada Extra' },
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
        text: String(seed?.variables?.text ?? seed?.label ?? 'Texto animado na tela'),
        textKind: String(seed?.variables?.textKind ?? 'caption'),
        themeId: String(seed?.variables?.themeId ?? 'hormozi-pop'),
        enterFx: String(seed?.variables?.enterFx ?? 'pop-spring'),
        emphasisFx: String(seed?.variables?.emphasisFx ?? 'word-pop'),
        exitFx: String(seed?.variables?.exitFx ?? 'fade-out'),
        syncMode: String(seed?.variables?.syncMode ?? 'speech-word'),
        badge: String(seed?.variables?.badge ?? ''),
        fontSize: Number(seed?.variables?.fontSize ?? 16),
        positionY: Number(seed?.variables?.positionY ?? 82),
        color: String(seed?.variables?.color ?? '#ffffff'),
        highlightColor: String(seed?.variables?.highlightColor ?? '#e4e4e7'),
        uppercase: Boolean(seed?.variables?.uppercase ?? false),
      },
      schema: [
        { key: 'text', label: 'Conteúdo do Texto / Código / Lista', type: 'textarea' },
        {
          key: 'textKind',
          label: 'Tipo do Bloco',
          type: 'select',
          options: [
            { label: 'Legenda (Karaoke)', value: 'caption' },
            { label: 'Headline', value: 'headline' },
            { label: 'Descrição', value: 'description' },
            { label: 'Texto Livre', value: 'text' },
            { label: 'Tópico', value: 'topic' },
            { label: 'Bloco de Código', value: 'code-block' },
            { label: 'Bloco de Checklist', value: 'checklist-block' },
          ],
        },
        {
          key: 'themeId',
          label: 'Tema Visual',
          type: 'select',
          options: [
            { label: 'Hormozi Pop', value: 'hormozi-pop' },
            { label: 'Vox Editorial', value: 'vox-editorial' },
            { label: 'Prata Outline', value: 'neon-outline' },
            { label: 'Glass Minimal', value: 'glass-minimal' },
            { label: 'Kinetic Stamp', value: 'kinetic-stamp' },
            { label: 'Mono Terminal', value: 'mono-terminal' },
            { label: 'Cinema Letterbox', value: 'cinema-subtitle' },
            { label: 'Comic Sticker', value: 'comic-burst' },
            { label: 'Documentário Serif', value: 'editorial-serif' },
            { label: 'Tarja Minimal', value: 'minimal-bar' },
            { label: 'Forensic Tag · Investigação', value: 'forensic-tag' },
            { label: 'Letterpress · Xilogravura', value: 'letterpress-margin' },
            { label: 'Swiss Grid · Modernista', value: 'swiss-grid-type' },
            { label: 'Whiteboard · Marcador', value: 'handwritten-board' },
          ],
        },
        {
          key: 'enterFx',
          label: 'Animação de Entrada',
          type: 'select',
          options: [
            { label: 'Pop Elástico', value: 'pop-spring' },
            { label: 'Subida Suave', value: 'slide-up' },
            { label: 'Deslize Esquerda', value: 'slide-left' },
            { label: 'Foco Cinematográfico', value: 'blur-in' },
            { label: 'Máquina de Escrever', value: 'typewriter' },
            { label: 'Carimbo de Impacto', value: 'stamp-hit' },
            { label: 'Cascata por Palavra', value: 'word-cascade' },
            { label: 'Mask Reveal (Linha Invisível)', value: 'mask-reveal' },
            { label: 'Split Text (Palavra + Blur)', value: 'split-blur' },
          ],
        },
        {
          key: 'emphasisFx',
          label: 'Ênfase Contínua',
          type: 'select',
          options: [
            { label: 'Pop na Palavra', value: 'word-pop' },
            { label: 'Karaoke Fill', value: 'karaoke-fill' },
            { label: 'Destaque de Linha', value: 'line-highlight' },
            { label: 'Pulso', value: 'pulse' },
            { label: 'Brilho Especular', value: 'glow-sweep' },
            { label: 'Nenhuma', value: 'none' },
          ],
        },
        {
          key: 'syncMode',
          label: 'Sincronia',
          type: 'select',
          options: [
            { label: 'Fala (Palavra)', value: 'speech-word' },
            { label: 'Fala (Frase)', value: 'speech-phrase' },
            { label: 'Efeito Sonoro (SFX)', value: 'sfx-cue' },
            { label: 'Tempo Fixo', value: 'fixed' },
          ],
        },
        { key: 'badge', label: 'Badge / Rótulo Superior', type: 'text' },
        { key: 'fontSize', label: 'Tamanho da Fonte (px)', type: 'range', min: 10, max: 42, step: 1 },
        { key: 'positionY', label: 'Posição Vertical (%)', type: 'range', min: 10, max: 92, step: 1 },
      ],
    };
  }

  if (kind === 'world') {
    return {
      variables: {
        worldId: String(seed?.variables?.worldId ?? seed?.worldId ?? 'world-studio-editorial'),
        cameraMove: String(seed?.variables?.cameraMove ?? 'dolly-in'),
        particleKind: String(seed?.variables?.particleKind ?? 'dust'),
        fogDensity: Number(seed?.variables?.fogDensity ?? 0.055),
      },
      schema: [
        { key: 'worldId', label: 'ID do Mundo / Cenário', type: 'text' },
        {
          key: 'cameraMove',
          label: 'Movimento de Câmera',
          type: 'select',
          options: [
            { label: 'Dolly-In', value: 'dolly-in' },
            { label: 'Órbita 360°', value: 'orbit' },
            { label: 'Tracking Lateral', value: 'tracking-shot' },
            { label: 'Crane Up', value: 'crane-up' },
            { label: 'Pan Paralaxe', value: 'pan-parallax' },
            { label: 'Estático', value: 'static' },
          ],
        },
        {
          key: 'particleKind',
          label: 'Partículas / Clima',
          type: 'select',
          options: [
            { label: 'Poeira', value: 'dust' },
            { label: 'Estrelas', value: 'stars' },
            { label: 'Chuva', value: 'rain' },
            { label: 'Neve', value: 'snow' },
            { label: 'Faíscas', value: 'sparks' },
            { label: 'Nenhuma', value: 'none' },
          ],
        },
        { key: 'fogDensity', label: 'Neblina 3D (FogExp2)', type: 'range', min: 0, max: 0.14, step: 0.005 },
      ],
    };
  }

  if (kind === 'character') {
    return {
      variables: {
        characterId: String(seed?.variables?.characterId ?? seed?.characterId ?? 'char-narrator-pro'),
        action: String(seed?.variables?.action ?? 'talk-gesture'),
        expression: String(seed?.variables?.expression ?? 'happy'),
        isSpeaking: Boolean(seed?.variables?.isSpeaking ?? true),
        posX: Number(seed?.variables?.posX ?? 50),
        posY: Number(seed?.variables?.posY ?? 56),
        scale: Number(seed?.variables?.scale ?? 1),
      },
      schema: [
        { key: 'characterId', label: 'ID do Personagem', type: 'text' },
        {
          key: 'action',
          label: 'Ação na Timeline',
          type: 'select',
          options: [
            { label: 'Falando (Lip-Sync)', value: 'talk-gesture' },
            { label: 'Andando (Walk)', value: 'walk-cycle' },
            { label: 'Correndo (Run)', value: 'run-cycle' },
            { label: 'Acenando', value: 'wave-hand' },
            { label: 'Apontando (IK)', value: 'point-to-target' },
            { label: 'Apresentando', value: 'present-board' },
            { label: 'Digitando', value: 'sit-typing' },
            { label: 'Pensando', value: 'think-chin' },
            { label: 'Comemorando', value: 'jump-celebrate' },
            { label: 'Respiração (Idle)', value: 'idle-breathe' },
          ],
        },
        {
          key: 'expression',
          label: 'Expressão',
          type: 'select',
          options: [
            { label: 'Feliz', value: 'happy' },
            { label: 'Neutro', value: 'neutral' },
            { label: 'Animado', value: 'excited' },
            { label: 'Focado', value: 'focused' },
            { label: 'Surpreso', value: 'surprised' },
            { label: 'Sério', value: 'serious' },
          ],
        },
        { key: 'isSpeaking', label: 'Lip-Sync Ativo', type: 'boolean' },
        { key: 'posX', label: 'Posição X Inicial (%)', type: 'range', min: 15, max: 85, step: 1 },
        { key: 'posY', label: 'Posição Y Inicial (%)', type: 'range', min: 25, max: 80, step: 1 },
        { key: 'scale', label: 'Escala Inicial', type: 'range', min: 0.4, max: 1.6, step: 0.05 },
        { key: 'endPosX', label: 'Keyframe X Final (%)', type: 'range', min: 15, max: 85, step: 1 },
        { key: 'endPosY', label: 'Keyframe Y Final (%)', type: 'range', min: 25, max: 80, step: 1 },
        { key: 'endScale', label: 'Keyframe Escala Final', type: 'range', min: 0.4, max: 1.6, step: 0.05 },
      ],
    };
  }

  if (kind === 'object') {
    return {
      variables: {
        propId: String(seed?.variables?.propId ?? seed?.propId ?? 'obj-cinema-camera'),
        motionPreset: String(seed?.variables?.motionPreset ?? 'float'),
        posX: Number(seed?.variables?.posX ?? 72),
        posY: Number(seed?.variables?.posY ?? 34),
        scale: Number(seed?.variables?.scale ?? 0.72),
      },
      schema: [
        { key: 'propId', label: 'ID do Objeto 2D/3D', type: 'text' },
        {
          key: 'motionPreset',
          label: 'Movimento',
          type: 'select',
          options: [
            { label: 'Flutuação', value: 'float' },
            { label: 'Rotação 3D', value: 'spin-3d' },
            { label: 'Pulso Orbital', value: 'orbit-pulse' },
            { label: 'Salto Elástico', value: 'bounce-pop' },
            { label: 'Pêndulo', value: 'pendulum' },
            { label: 'Estático', value: 'none' },
          ],
        },
        { key: 'posX', label: 'Posição X Inicial (%)', type: 'range', min: 12, max: 88, step: 1 },
        { key: 'posY', label: 'Posição Y Inicial (%)', type: 'range', min: 14, max: 82, step: 1 },
        { key: 'scale', label: 'Escala Inicial', type: 'range', min: 0.3, max: 1.5, step: 0.05 },
        { key: 'endPosX', label: 'Keyframe X Final (%)', type: 'range', min: 12, max: 88, step: 1 },
        { key: 'endPosY', label: 'Keyframe Y Final (%)', type: 'range', min: 14, max: 82, step: 1 },
        { key: 'endScale', label: 'Keyframe Escala Final', type: 'range', min: 0.3, max: 1.5, step: 0.05 },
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
