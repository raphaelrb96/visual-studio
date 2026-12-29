/**
 * Declarative Procedural Scene-Graph v2 — Vídeo Turbo v13.0
 *
 * Contratos tipados para geração 100% por código via JSON enriquecido:
 * 1. WorldSceneGraph      — Ambiente multi-camada com parallax, formas arquitetônicas/orgânicas, chão, luz e atmosfera
 * 2. CharacterModularSpec — Personagem modular em camadas (anatomia natural + vestuário da marca + rig animado)
 * 3. ObjectCompositeSpec  — Objeto composto por primitivas geométricas declarativas com materiais e animação
 *
 * Fonte única da verdade entre:
 * - Schemas JSON (`types/prompt-schemas.ts` + `lib/prompts/schemas/procedural-schemas.ts`)
 * - Normalizer (`lib/procedural-world/blueprint-normalizer.ts`)
 * - Runtimes 2D/2.5D (`ProceduralWorldRuntime`, `ProceduralCharacterRuntime`, `ProceduralObjectRuntime`)
 * - Render Worker Cloud (`/stage-render`)
 */

// ============================================================================
// 1. AMBIENTE MULTI-CAMADA (PARALLAX SCENE-GRAPH)
// ============================================================================

export type WorldShapeKind =
  | 'skyline'
  | 'arch'
  | 'column'
  | 'window-grid'
  | 'mountain-ridge'
  | 'hills'
  | 'trees'
  | 'studio-desk'
  | 'monitor-wall'
  | 'led-strip'
  | 'curtain'
  | 'bookshelf'
  | 'clouds'
  | 'panel'
  | 'beam'
  | 'ring'
  | 'orb'
  | 'spotlight';

export type WorldMaterialRole = 'surface' | 'accent' | 'emissive' | 'glass' | 'metal' | 'shadow';

export interface WorldLayerShape {
  kind: WorldShapeKind;
  /** Posição horizontal em % da largura (0–100) */
  x: number;
  /** Posição vertical em % da altura (0–100) */
  y: number;
  /** Largura em % (2–100) */
  w: number;
  /** Altura em % (2–100) */
  h: number;
  fill?: string;
  gradientTo?: string;
  stroke?: string;
  opacity?: number;
  glow?: number;
  rotation?: number;
  materialRole?: WorldMaterialRole;
}

export interface WorldParallaxLayer {
  name: string;
  /** Profundidade normalizada (0.1 = fundo distante, 1.0 = primeiro plano) */
  depth: number;
  /** Desfoque óptico DoF em px (0–8) */
  blurPx?: number;
  opacity?: number;
  shapes: WorldLayerShape[];
}

export interface WorldSceneGraph {
  sky: {
    topColor: string;
    midColor?: string;
    bottomColor: string;
    radialGlow?: {
      x: number;
      y: number;
      radius: number;
      color: string;
      intensity: number;
    };
  };
  parallaxLayers: WorldParallaxLayer[];
  groundPlane: {
    groundY: number;
    horizonY: number;
    floorColor: string;
    surfaceTexture?: 'none' | 'wet-asphalt' | 'wood-floor' | 'brushed-metal' | 'concrete' | 'editorial-paper' | 'blueprint-grid';
    reflectivity?: number;
    perspectiveGrid?: boolean;
  };
  lighting: {
    direction: 'top-center' | 'top-left' | 'top-right' | 'backlight' | 'side-dramatic';
    keyColor: string;
    rimColor: string;
    ambientIntensity: number;
    volumetricBeams?: boolean;
  };
  atmosphere: {
    fogDensity?: number;
    fogColor?: string;
    weather?: 'none' | 'dust' | 'bokeh' | 'rain' | 'sparks' | 'stars' | 'fireflies';
    vignetteStrength?: number;
    grainOpacity?: number;
  };
}

// ============================================================================
// 2. PERSONAGEM MODULAR EM CAMADAS
// ============================================================================

export type CharacterHairStyle =
  | 'short-fade'
  | 'wavy'
  | 'bun'
  | 'spiky'
  | 'bob'
  | 'hood'
  | 'robot-dome'
  | 'animal-ears';

export type CharacterEyeStyle = 'expressive' | 'minimal' | 'visor' | 'glasses' | 'cyber-ring';

export type CharacterTopKind = 'blazer' | 'hoodie' | 'tshirt' | 'turtleneck' | 'cape' | 'armor';

export type CharacterAccessoryKind = 'none' | 'headset' | 'glasses' | 'tie' | 'scarf' | 'badge' | 'crown';

export interface CharacterModularSpec {
  proportions: {
    style: 'editorial' | 'chibi' | 'tall-anime' | 'stylized';
    headScale: number;
    shoulderWidth: number;
    eyeScale: number;
    outlineWeight: number;
  };
  anatomy: {
    skinTone: string;
    faceShape: 'oval' | 'round' | 'angular';
    hairStyle: CharacterHairStyle;
    hairColor: string;
    eyeStyle: CharacterEyeStyle;
    eyeColor: string;
    expression: 'happy' | 'confident' | 'focused' | 'surprised' | 'neutral';
    beardOrDetail?: 'none' | 'stubble' | 'beard' | 'freckles' | 'blush';
  };
  outfit: {
    topKind: CharacterTopKind;
    topColor: string;
    accentColor: string;
    bottomColor?: string;
    accessory: CharacterAccessoryKind;
  };
  framing?: 'full-body-rig' | 'editorial-bust';
}

// ============================================================================
// 3. OBJETO COMPOSTO POR PRIMITIVAS DECLARATIVAS
// ============================================================================

export type ObjectPartShape =
  | 'rounded-rect'
  | 'circle'
  | 'ellipse'
  | 'capsule'
  | 'ring'
  | 'arc'
  | 'polygon'
  | 'star'
  | 'bar-chart'
  | 'line-wave'
  | 'screen-frame'
  | 'lens'
  | 'badge';

export type ObjectPartMaterial = 'metal' | 'glass' | 'matte' | 'emissive' | 'brand-accent';

export type ObjectPartAnimation = 'none' | 'pulse' | 'spin' | 'float' | 'blink';

export interface ObjectCompositePart {
  id?: string;
  shape: ObjectPartShape;
  /** Coordenadas no viewBox padrão 240x240 */
  x: number;
  y: number;
  w: number;
  h: number;
  z?: number;
  rotation?: number;
  rx?: number;
  fill: string;
  gradientTo?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  material?: ObjectPartMaterial;
  shadow?: boolean;
  animation?: ObjectPartAnimation;
}

export interface ObjectCompositeSpec {
  parts: ObjectCompositePart[];
  glowColor?: string;
  outlineColor?: string;
}
