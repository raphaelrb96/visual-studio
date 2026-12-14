/**
 * Contratos Determinísticos do Pipeline de Vídeo (Visual Studio ↔ Motor de Renderização)
 * Baseado em: docs/engine-integration-guide.md
 */

export type AspectRatio = '9:16' | '16:9' | '1:1';

// ============================================================================
// Etapa 1: Ingestão & Normalização de Ativos (AssetPrepAgent)
// ============================================================================
export type AssetType =
  | 'logo_vetorial'
  | 'foto_produto'
  | 'pessoa_talking_head'
  | 'b_roll'
  | 'textura';

export interface AssetPrepPlan {
  asset_id: string;
  asset_url: string;
  asset_type: AssetType;
  needs_alpha_matte: boolean;
  segmentation_target?: string;
  recommended_model?: 'BiRefNet' | 'SAM2' | 'MatAnyone';
  needs_upscale: boolean;
  pre_grade?: {
    exposure: number;
    contrast: number;
  };
}

// ============================================================================
// Etapa 2: Resolução de Dados, Tokens & Variáveis (BrandCopyAgent)
// ============================================================================
export interface BrandVariables {
  hook_headline: string;
  metric_value?: string;
  metric_label?: string;
  cta_text?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface BrandTokens {
  surface: {
    primary: string;
    secondary?: string;
  };
  accent: {
    hero: string;
  };
  fx?: {
    invertBg?: string;
  };
  [key: string]: unknown;
}

// ============================================================================
// Etapa 3: Compilação do Grafo de Cena & Linha do Tempo (SceneGraphAgent)
// ============================================================================
export type ZLayerId = 'L0' | 'L1' | 'L2' | 'L3' | 'L4';

export interface ZLayerNode {
  layer: ZLayerId;
  type: 'solid' | 'kinetic_text' | 'cutout' | 'broll' | 'overlay' | 'ui';
  token?: string;
  var?: string;
  props?: Record<string, unknown>;
}

export interface SceneNode {
  id: string;
  start_frame: number;
  end_frame: number;
  transition_overlap_frames?: number;
  z_layers: ZLayerNode[];
}

export interface SceneGraphLogic {
  fps: number;
  scenes: SceneNode[];
}

// ============================================================================
// Etapa 4: Motor de Física, Interpolação & Áudio-Sync (MotionChoreographerAgent)
// ============================================================================
export type MotionPreset =
  | {
      type: 'spring';
      mass: number;
      stiffness: number;
      damping: number;
    }
  | {
      type: 'cubic-bezier';
      points: [number, number, number, number];
      duration_frames: number;
    };

export interface BeatTrigger {
  frame: number;
  target: ZLayerId | string;
  effect: 'scale_pulse' | 'camera_bump' | 'flash' | 'shake';
  intensity: number;
}

export interface MotionSpec {
  presets: Record<string, MotionPreset>;
  beat_triggers: BeatTrigger[];
}

// ============================================================================
// Etapa 5: Composição Visual, Camadas Z & Efeitos (LookDevAgent)
// ============================================================================
export interface LookDevFx {
  film_grain?: {
    enabled: boolean;
    opacity: number; // <= 0.15
    blend_mode: 'overlay' | 'soft-light' | 'screen' | 'multiply';
  };
  vignette?: {
    intensity: number;
    softness: number;
  };
  chromatic_aberration?: {
    offset_px: number;
  };
  blur_px?: number;
}

// ============================================================================
// Etapa 6: Captura de Frames & Mixagem de Áudio (AudioDirectorAgent)
// ============================================================================
export interface SfxEvent {
  timestamp_ms: number;
  sfx_id: string;
  gain_db: number;
}

export interface AudioDirectorPlan {
  tts_script: string;
  sfx_events: SfxEvent[];
  bgm_ducking_db: number;
}

// ============================================================================
// Etapa 7: Encoding, Empacotamento & Visual QA (VisualQAAgent)
// ============================================================================
export interface VisualQAIssue {
  frame: number;
  severity: 'low' | 'medium' | 'high';
  type: 'text_clipping' | 'z_overlap' | 'artifact' | 'low_contrast' | 'missing_font';
  description: string;
  suggested_fix: string;
}

export interface VisualQAReport {
  approved: boolean;
  issues: VisualQAIssue[];
}

// ============================================================================
// Contrato de Ponte Único (Visual Studio → Motor de Renderização)
// ============================================================================
export interface ProductionBundle {
  meta: {
    project_id: string;
    fps: number;
    aspect_ratio: AspectRatio;
    resolution: { width: number; height: number };
    style_id: string;
    preset_id?: string;
  };
  assets: AssetPrepPlan[];
  variables: BrandVariables;
  tokens?: BrandTokens;
  logic: SceneGraphLogic;
  motion: MotionSpec;
  fx: LookDevFx;
  audio: AudioDirectorPlan;
}

/**
 * Utilitário determinístico para converter segundos da UI em frames inteiros.
 */
export function secToFrame(sec: number, fps = 30): number {
  return Math.round(sec * fps);
}
