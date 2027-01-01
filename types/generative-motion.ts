/**
 * Visual Studio V2 — Generative Code-to-Video AST Schema
 * 100% AI-Generated Motion Graphics Engine (Tailwind CSS, SVG, Canvas 2D, Three.js + GSAP)
 * Suporta Virtual Canvas 1080p real, Timeline Ilimitada e 14 Estilos Artísticos Travados Pós-Criação.
 */

export type GeminiModelId =
  | 'gemma-4-26b-a4b-it'
  | 'gemma-4-31b-it'
  | 'gemini-helium'
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-neon'
  | 'gemini-4-carbon'
  | 'gemini-3.5-flash'
  | 'gemini-3.8-flash'
  | 'gemini-3.1-flash-lite'
  | 'gemini-2.5-flash'
  | 'gemini-4-argon';

export interface GeminiModelOption {
  id: GeminiModelId;
  label: string;
  badge: string;
  description: string;
}

export const GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: 'gemma-4-26b-a4b-it',
    label: 'Gemma 4 26B A4B MoE (Padrão • Free Tier $0)',
    badge: 'Gemma 4 26B',
    description: 'MoE 25,2B totais / 3,8B ativos via Gemini API Free Tier ($0) com suporte a JSON estruturado.',
  },
  {
    id: 'gemma-4-31b-it',
    label: 'Gemma 4 31B Dense (Free Tier $0)',
    badge: 'Gemma 4 31B',
    description: 'Modelo aberto denso de 30,7B parâmetros no Free Tier da Gemini API.',
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium (~530 t/s • Produção Rápida)',
    badge: 'Helium',
    description: 'Padrão rápido da linha Gemini 4 com janela de 1M tokens e cache implícito de 95%.',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (~350 t/s • Econômico)',
    badge: '3.5 Lite',
    description: 'Altíssima velocidade (~350 t/s) e menor custo por token ($0.30 / $2.50 por 1M).',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (~160 t/s • Fronteira)',
    badge: '4 Neon',
    description: 'Inteligência de fronteira rápida para direção criativa e código complexo (Paid Tier).',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon (Raciocínio Máximo)',
    badge: '4 Carbon',
    description: 'Raciocínio profundo de fronteira para tarefas complexas de engenharia (Paid Tier).',
  },
];

export type AspectRatio = '9:16' | '16:9' | '1:1';

export type VideoStyleId =
  | 'editorial-vox'
  | 'cyber-3d'
  | 'pixel-art'
  | 'comic-art'
  | 'lego-style'
  | 'claymation'
  | 'paper-cutout'
  | 'retro-anime'
  | 'low-poly-3d'
  | 'risograph'
  | 'miniature-diorama'
  | 'chalkboard'
  | 'blueprint'
  | 'relieve-rojo';

export type GenerativeLayerKind =
  | 'threejs-3d'
  | 'canvas-2d'
  | 'svg-vector'
  | 'tailwind-dom'
  | 'broll-backdrop'
  | 'kinetic-subtitle'
  | 'audio-voice'
  | 'audio-sfx';

export type ThreeScenePreset =
  | 'neural-network'
  | 'cyber-grid'
  | 'orbital-rings'
  | 'quantum-field'
  | 'DNA-helix'
  | 'data-vortex'
  | 'floating-monoliths'
  | 'voxel-blocks'
  | 'low-poly-terrain';

export type Canvas2DEffectMode =
  | 'matrix-rain'
  | 'aurora-waves'
  | 'cosmic-dust'
  | 'audio-spectrum'
  | 'radar-sweep'
  | 'energy-beams'
  | 'anime-speedlines'
  | 'chalk-dust'
  | 'blueprint-scan'
  | 'pixel-particles'
  | 'halftone-pulse';

export interface GsapKeyframeSpec {
  from: {
    x?: number;
    y?: number;
    scale?: number;
    rotation?: number;
    opacity?: number;
    skewX?: number;
    filterBlur?: number;
    strokeDashoffset?: number;
  };
  to: {
    x?: number;
    y?: number;
    scale?: number;
    rotation?: number;
    opacity?: number;
    skewX?: number;
    filterBlur?: number;
    strokeDashoffset?: number;
    duration?: number;
    ease?: string;
    stagger?: number;
  };
  exit?: {
    x?: number;
    y?: number;
    scale?: number;
    opacity?: number;
    duration?: number;
    ease?: string;
  };
}

export interface WordTimestamp {
  word: string;
  startSec: number;
  endSec: number;
  emphasis?: boolean;
}

export interface GenerativeTimelineClip {
  id: string;
  trackId: string;
  sceneId: string;
  name: string;
  kind: GenerativeLayerKind;
  startSec: number;
  durationSec: number;
  zIndex: number;
  opacity: number;

  // Posição relativa ao Virtual Canvas 1080p (porcentagem do centro)
  transform: {
    x: number;
    y: number;
    scale: number;
    rotation: number;
  };

  keyframes: GsapKeyframeSpec;

  codePayload: {
    tailwindHtml?: string;
    svgMarkup?: string;
    svgViewBox?: string;
    animateStroke?: boolean;

    threeConfig?: {
      mode: ThreeScenePreset;
      primaryColor: string;
      secondaryColor: string;
      wireframe: boolean;
      flatShading?: boolean;
      speed: number;
      cameraZoom: number;
      particleCount: number;
      rotationVelocity: [number, number, number];
    };

    canvasConfig?: {
      mode: Canvas2DEffectMode;
      primaryColor: string;
      accentColor: string;
      density: number;
      speed: number;
      lineWidth: number;
    };

    mediaConfig?: {
      videoUrl?: string;
      imageUrl?: string;
      cameraMotion: 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'tilt-drift';
      overlayOpacity: number;
      colorGrade: string;
    };

    subtitleConfig?: {
      narrationText: string;
      words: WordTimestamp[];
      activeColor: string;
      inactiveColor: string;
      fontSizePx: number;
      positionYPercent: number;
      styleMode: VideoStyleId;
    };

    audioConfig?: {
      audioUrl?: string;
      voiceId?: string;
      volume: number;
      sfxCue?: 'whoosh' | 'impact' | 'cyber-glitch' | 'data-beep' | 'sub-drop';
    };
  };
}

export interface GenerativeTrack {
  id: string;
  name: string;
  kind: GenerativeLayerKind;
  color: string;
  muted: boolean;
  locked: boolean;
  visible: boolean;
  order: number;
}

export interface GenerativeSceneSummary {
  id: string;
  index: number;
  role: 'hook' | 'body' | 'proof' | 'climax' | 'cta';
  title: string;
  narrationText: string;
  startSec: number;
  durationSec: number;
  aiReasoning: string;
  audioUrl?: string;
}

export interface GenerativeMotionProject {
  id: string;
  title: string;
  prompt: string;
  // Bloqueados após a criação do projeto no Estágio 1
  aspectRatio: AspectRatio;
  styleId: VideoStyleId;
  lockedConfig: true;

  fps: number;
  totalDurationSec: number;
  voiceId: 'antonio' | 'francisca' | 'nicolau' | 'thalita';
  ambientMusicId: string;
  ambientVolume: number;
  primaryBrandColor: string;
  secondaryBrandColor: string;
  scenes: GenerativeSceneSummary[];
  tracks: GenerativeTrack[];
  clips: GenerativeTimelineClip[];
  createdAt: string;
}

/**
 * Helper de dimensões reais do Virtual Canvas 1080p
 */
export function getVirtualCanvasSize(ratio: AspectRatio): { width: number; height: number } {
  if (ratio === '16:9') return { width: 1920, height: 1080 };
  if (ratio === '1:1') return { width: 1080, height: 1080 };
  return { width: 1080, height: 1920 };
}
