/**
 * Visual Studio v11.7 — Pipeline Cinematográfico de 8 Camadas para Ambientes (2D & 2.5D)
 *
 * Inspirado no fluxo real de direção de arte e renderização (Before → After):
 *   1. model           — Geometria, arquitetura e perspectiva de piso
 *   2. baseColour      — Cor base das superfícies (desligado = Clay Blockout cinza neutro)
 *   3. texture         — Textura procedural (asfalto molhado, concreto, papel, madeira, neve, metal, grid)
 *   4. shading         — Oclusão Ambiental (AO), sombreamento direcional e reflexo molhado no piso
 *   5. lighting        — Iluminação volumétrica (god-rays, key light, rim light, clima de cor)
 *   6. fog             — Neblina atmosférica de horizonte + névoa rasteira animada
 *   7. weather (rain)  — Chuva em 2 planos + respingos animados no chão, neve, poeira, bokeh, brasas
 *   8. postProcessing  — Bloom/Halation, LUT Color Grading, Vinheta óptica, Film Grain e Aberração Cromática
 */
import { hexToRgba } from '@/lib/studio-2d';
import type {
  EnvironmentBlueprint,
  EnvironmentLightingMood,
  MinimalEnvironmentPresetId,
  ParticleKind,
} from './environments';

export type EnvironmentPassId =
  | 'model'
  | 'baseColour'
  | 'texture'
  | 'shading'
  | 'lighting'
  | 'fog'
  | 'weather'
  | 'postProcessing';

export type EnvironmentGeometryDetail = 'minimal' | 'architectural' | 'scenic';

export type EnvironmentTextureKind =
  | 'none'
  | 'painted-toon'
  | 'wet-asphalt'
  | 'concrete'
  | 'editorial-paper'
  | 'wood-floor'
  | 'brushed-metal'
  | 'snow-frost'
  | 'blueprint-grid';

export type EnvironmentShadingMode =
  | 'flat'
  | 'soft-pbr'
  | 'wet-reflective'
  | 'cel-shaded'
  | 'dramatic-ao';

export type EnvironmentLightDirection =
  | 'top-center'
  | 'top-left'
  | 'top-right'
  | 'backlight'
  | 'side-dramatic';

export type EnvironmentWeatherKind =
  | 'none'
  | 'rain'
  | 'heavy-rain'
  | 'snow'
  | 'dust'
  | 'bokeh'
  | 'sparks'
  | 'stars'
  | 'fireflies';

export type EnvironmentColorLut =
  | 'none'
  | 'cinema-teal-orange'
  | 'warm-film'
  | 'noir-contrast'
  | 'cyber-neon'
  | 'bleach-bypass'
  | 'editorial-clean';

export interface EnvironmentPipelineModelPass {
  enabled: boolean;
  geometryDetail: EnvironmentGeometryDetail;
  floorPerspective: boolean;
  depthLayers: number;
  /** Contornos ink ameixa (#241726) nas arestas e vincos arquitetônicos (antes do blur DoF — cartoon-3d-short) */
  inkOutlines?: boolean;
}

export interface EnvironmentPipelineBaseColourPass {
  enabled: boolean;
  skyTop?: string;
  skyBottom?: string;
  floorColor?: string;
  accentColor?: string;
  useBrandAccent: boolean;
}

export interface EnvironmentPipelineTexturePass {
  enabled: boolean;
  kind: EnvironmentTextureKind;
  opacity: number;
  scale: number;
}

export interface EnvironmentPipelineShadingPass {
  enabled: boolean;
  mode: EnvironmentShadingMode;
  aoStrength: number;
  floorReflectivity: number;
  shadowContrast: number;
}

export interface EnvironmentPipelineLightingPass {
  enabled: boolean;
  mood: EnvironmentLightingMood | 'golden-hour' | 'noir';
  direction: EnvironmentLightDirection;
  intensity: number;
  keyColor?: string;
  rimColor?: string;
  volumetricBeams: boolean;
}

export interface EnvironmentPipelineFogPass {
  enabled: boolean;
  density: number;
  color?: string;
  heightPct: number;
  animatedDrift: boolean;
}

export interface EnvironmentPipelineWeatherPass {
  enabled: boolean;
  kind: EnvironmentWeatherKind;
  intensity: number;
  windAngle: number;
  floorSplashes: boolean;
}

export interface EnvironmentPipelinePostPass {
  enabled: boolean;
  lut: EnvironmentColorLut;
  bloom: number;
  vignette: number;
  filmGrain: number;
  chromaticAberration: number;
  contrast: number;
  saturation: number;
  exposure: number;
  /** Desfoque óptico Depth-of-Field aplicado apenas aos planos distantes (0 a 5px; mantém chão e avatar nítidos) */
  dofBlur?: number;
  /** Elevação quente do ponto preto (#231314) impedindo sombras pretas mortas (grade.md) */
  warmBlackLift?: boolean;
}

/**
 * Contrato de Iluminação de Cena (`cardshade.ts` da skill cartoon-3d-short):
 * Propagado do ambiente ativo para Personagens 2D e Objetos 2D para que recebam luz,
 * crescente lavanda na sombra e sombra de contato direcional (nunca parecendo "colados").
 */
export interface SceneLightContext {
  keyColor: string;
  shadowColor: string;
  tintColor: string;
  tintStrength: number;
  lightSide: 'left' | 'right' | 'center' | 'back';
  shadowOffsetX: number;
  intensity: number;
  mood: string;
}

export interface EnvironmentRenderPipeline {
  model?: Partial<EnvironmentPipelineModelPass>;
  baseColour?: Partial<EnvironmentPipelineBaseColourPass>;
  texture?: Partial<EnvironmentPipelineTexturePass>;
  shading?: Partial<EnvironmentPipelineShadingPass>;
  lighting?: Partial<EnvironmentPipelineLightingPass>;
  fog?: Partial<EnvironmentPipelineFogPass>;
  weather?: Partial<EnvironmentPipelineWeatherPass>;
  postProcessing?: Partial<EnvironmentPipelinePostPass>;
}

export interface ResolvedEnvironmentPipeline {
  model: EnvironmentPipelineModelPass;
  baseColour: EnvironmentPipelineBaseColourPass;
  texture: EnvironmentPipelineTexturePass;
  shading: EnvironmentPipelineShadingPass;
  lighting: EnvironmentPipelineLightingPass;
  fog: EnvironmentPipelineFogPass;
  weather: EnvironmentPipelineWeatherPass;
  postProcessing: EnvironmentPipelinePostPass;
}

export interface EnvironmentPassMeta {
  step: number;
  id: EnvironmentPassId;
  badge: string;
  titlePt: string;
  summary: string;
}

export const ENVIRONMENT_PASS_META: EnvironmentPassMeta[] = [
  { step: 1, id: 'model', badge: '1 model', titlePt: 'Modelo & Geometria', summary: 'Estrutura espacial, profundidade e plano de piso' },
  { step: 2, id: 'baseColour', badge: '2 base colour', titlePt: 'Cor Base', summary: 'Paleta de céu, parede, chão e acento (OFF = blockout cinza)' },
  { step: 3, id: 'texture', badge: '3 texture', titlePt: 'Textura', summary: 'Asfalto molhado, concreto, papel, madeira, neve ou metal' },
  { step: 4, id: 'shading', badge: '4 shading', titlePt: 'Sombreamento', summary: 'Oclusão ambiental (AO), volume e reflexos no piso' },
  { step: 5, id: 'lighting', badge: '5 lighting', titlePt: 'Iluminação', summary: 'Luz principal direcional, feixes volumétricos e rim light' },
  { step: 6, id: 'fog', badge: '6 fog', titlePt: 'Neblina (Fog)', summary: 'Profundidade atmosférica de horizonte e névoa rasteira' },
  { step: 7, id: 'weather', badge: '7 rain', titlePt: 'Chuva & Clima', summary: 'Chuva com respingos no chão, neve, poeira, bokeh ou brasas' },
  { step: 8, id: 'postProcessing', badge: '8 post-processing', titlePt: 'Pós-Processamento', summary: 'Bloom, Color Grading LUT, vinheta, film grain e contraste' },
];

export interface EnvironmentLookPreset {
  id: string;
  label: string;
  tagline: string;
  pipeline: ResolvedEnvironmentPipeline;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function mapLegacyParticleToWeather(kind?: ParticleKind): EnvironmentWeatherKind {
  if (!kind || kind === 'none') return 'none';
  return kind;
}

/**
 * Defaults elegantes por preset de palco minimalista (garante todos os 8 passes coerentes desde o 1º frame).
 */
export function getDefaultPipelineForPreset(
  preset: MinimalEnvironmentPresetId,
  bp?: Partial<EnvironmentBlueprint>
): ResolvedEnvironmentPipeline {
  const legacyWeather = mapLegacyParticleToWeather(bp?.particleKind);
  const legacyMood = bp?.sceneConfig?.lightingMood || 'auto';
  const legacyAtmos = clamp(bp?.sceneConfig?.atmosphereDensity ?? 0.5, 0, 1);

  switch (preset) {
    case 'editorial-paper':
      return {
        model: { enabled: true, geometryDetail: 'minimal', floorPerspective: false, depthLayers: 2 },
        baseColour: { enabled: true, useBrandAccent: true },
        texture: { enabled: true, kind: 'editorial-paper', opacity: 0.42, scale: 1.0 },
        shading: { enabled: true, mode: 'flat', aoStrength: 0.22, floorReflectivity: 0.05, shadowContrast: 0.3 },
        lighting: { enabled: true, mood: 'daylight', direction: 'top-left', intensity: 0.45, keyColor: '#FFFBEB', rimColor: '#FDE68A', volumetricBeams: false },
        fog: { enabled: false, density: 0.12, color: '#F6F3EC', heightPct: 24, animatedDrift: false },
        weather: { enabled: legacyWeather !== 'none', kind: legacyWeather, intensity: legacyAtmos, windAngle: 6, floorSplashes: false },
        postProcessing: { enabled: true, lut: 'editorial-clean', bloom: 0.12, vignette: 0.18, filmGrain: 0.18, chromaticAberration: 0, contrast: 1.02, saturation: 1.0, exposure: 1.0 },
      };

    case 'blueprint-grid':
      return {
        model: { enabled: true, geometryDetail: 'architectural', floorPerspective: false, depthLayers: 2 },
        baseColour: { enabled: true, useBrandAccent: true },
        texture: { enabled: true, kind: 'blueprint-grid', opacity: 0.32, scale: 1.0 },
        shading: { enabled: true, mode: 'soft-pbr', aoStrength: 0.35, floorReflectivity: 0.15, shadowContrast: 0.4 },
        lighting: { enabled: true, mood: 'auto', direction: 'top-center', intensity: 0.52, keyColor: '#93C5FD', rimColor: '#38BDF8', volumetricBeams: false },
        fog: { enabled: true, density: 0.22, color: '#081224', heightPct: 28, animatedDrift: false },
        weather: { enabled: legacyWeather !== 'none', kind: legacyWeather, intensity: legacyAtmos, windAngle: 8, floorSplashes: false },
        postProcessing: { enabled: true, lut: 'editorial-clean', bloom: 0.2, vignette: 0.32, filmGrain: 0.08, chromaticAberration: 0.08, contrast: 1.05, saturation: 1.04, exposure: 1.0 },
      };

    case 'infinity-cyclorama':
      return {
        model: { enabled: true, geometryDetail: 'architectural', floorPerspective: true, depthLayers: 3 },
        baseColour: { enabled: true, useBrandAccent: true },
        texture: { enabled: true, kind: 'concrete', opacity: 0.28, scale: 1.0 },
        shading: { enabled: true, mode: 'soft-pbr', aoStrength: 0.62, floorReflectivity: 0.44, shadowContrast: 0.52 },
        lighting: { enabled: true, mood: legacyMood, direction: 'top-center', intensity: 0.72, keyColor: '#F8FAFC', rimColor: '#A1A1AA', volumetricBeams: true },
        fog: { enabled: true, density: 0.26, color: '#11121A', heightPct: 30, animatedDrift: true },
        weather: { enabled: legacyWeather !== 'none', kind: legacyWeather === 'none' ? 'dust' : legacyWeather, intensity: Math.max(0.32, legacyAtmos), windAngle: 10, floorSplashes: true },
        postProcessing: { enabled: true, lut: 'editorial-clean', bloom: 0.24, vignette: 0.38, filmGrain: 0.12, chromaticAberration: 0, contrast: 1.06, saturation: 1.02, exposure: 1.02 },
      };

    case 'cinema-bokeh':
      return {
        model: { enabled: true, geometryDetail: 'minimal', floorPerspective: false, depthLayers: 3 },
        baseColour: { enabled: true, useBrandAccent: true },
        texture: { enabled: true, kind: 'brushed-metal', opacity: 0.18, scale: 1.1 },
        shading: { enabled: true, mode: 'dramatic-ao', aoStrength: 0.56, floorReflectivity: 0.32, shadowContrast: 0.58 },
        lighting: { enabled: true, mood: 'dramatic', direction: 'top-right', intensity: 0.78, keyColor: '#FDBA74', rimColor: '#38BDF8', volumetricBeams: true },
        fog: { enabled: true, density: 0.38, color: '#0C101B', heightPct: 40, animatedDrift: true },
        weather: { enabled: true, kind: legacyWeather === 'none' ? 'bokeh' : legacyWeather, intensity: Math.max(0.55, legacyAtmos), windAngle: 8, floorSplashes: false },
        postProcessing: { enabled: true, lut: 'cinema-teal-orange', bloom: 0.38, vignette: 0.48, filmGrain: 0.22, chromaticAberration: 0.12, contrast: 1.08, saturation: 1.08, exposure: 1.02 },
      };

    case 'minimal-collage-layers':
      return {
        model: { enabled: true, geometryDetail: 'scenic', floorPerspective: true, depthLayers: 3, inkOutlines: true },
        baseColour: { enabled: true, useBrandAccent: true },
        texture: { enabled: true, kind: 'painted-toon', opacity: 0.34, scale: 1.0 },
        shading: { enabled: true, mode: 'soft-pbr', aoStrength: 0.48, floorReflectivity: 0.24, shadowContrast: 0.45 },
        lighting: { enabled: true, mood: 'golden-hour', direction: 'top-right', intensity: 0.7, keyColor: '#FFD08A', rimColor: '#93C5FD', volumetricBeams: true },
        fog: { enabled: true, density: 0.34, color: '#242D45', heightPct: 36, animatedDrift: true },
        weather: { enabled: legacyWeather !== 'none', kind: legacyWeather, intensity: legacyAtmos, windAngle: 10, floorSplashes: true },
        postProcessing: { enabled: true, lut: 'warm-film', bloom: 0.26, vignette: 0.34, filmGrain: 0.1, chromaticAberration: 0, contrast: 1.06, saturation: 1.08, exposure: 1.02, dofBlur: 1.8, warmBlackLift: true },
      };

    case 'ai-scenic-25d':
      return {
        model: { enabled: true, geometryDetail: 'scenic', floorPerspective: true, depthLayers: 3 },
        baseColour: { enabled: true, useBrandAccent: false },
        texture: { enabled: true, kind: 'wet-asphalt', opacity: 0.22, scale: 1.0 },
        shading: { enabled: true, mode: 'wet-reflective', aoStrength: 0.58, floorReflectivity: 0.55, shadowContrast: 0.55 },
        lighting: { enabled: true, mood: 'golden-hour', direction: 'top-right', intensity: 0.72, keyColor: '#FDBA74', rimColor: '#60A5FA', volumetricBeams: true },
        fog: { enabled: true, density: 0.38, color: '#162032', heightPct: 38, animatedDrift: true },
        weather: { enabled: true, kind: legacyWeather === 'none' ? 'snow' : legacyWeather, intensity: Math.max(0.55, legacyAtmos), windAngle: 12, floorSplashes: true },
        postProcessing: { enabled: true, lut: 'cinema-teal-orange', bloom: 0.34, vignette: 0.42, filmGrain: 0.2, chromaticAberration: 0.08, contrast: 1.08, saturation: 1.06, exposure: 1.03 },
      };

    case 'minimal-dark-studio':
    default:
      return {
        model: { enabled: true, geometryDetail: 'architectural', floorPerspective: true, depthLayers: 2 },
        baseColour: { enabled: true, useBrandAccent: true },
        texture: { enabled: true, kind: 'concrete', opacity: 0.24, scale: 1.0 },
        shading: { enabled: true, mode: 'dramatic-ao', aoStrength: 0.54, floorReflectivity: 0.36, shadowContrast: 0.5 },
        lighting: { enabled: true, mood: legacyMood === 'auto' ? 'dramatic' : legacyMood, direction: 'top-center', intensity: 0.68, keyColor: '#F4F4F5', rimColor: '#A1A1AA', volumetricBeams: true },
        fog: { enabled: true, density: 0.24, color: '#090A10', heightPct: 28, animatedDrift: true },
        weather: { enabled: legacyWeather !== 'none', kind: legacyWeather, intensity: legacyAtmos, windAngle: 10, floorSplashes: true },
        postProcessing: { enabled: true, lut: 'editorial-clean', bloom: 0.26, vignette: 0.42, filmGrain: 0.14, chromaticAberration: 0, contrast: 1.06, saturation: 1.02, exposure: 1.0 },
      };
  }
}

export const ENVIRONMENT_LOOK_PRESETS: EnvironmentLookPreset[] = [
  {
    id: 'painted-toon-day',
    label: 'Cartoon Dia Pintado',
    tagline: 'Receita cartoon-3d-short: céu #3e7fd2→#b8d0ec, nuvens 3 tons, ink ameixa e DoF no fundo',
    pipeline: {
      model: { enabled: true, geometryDetail: 'scenic', floorPerspective: true, depthLayers: 3, inkOutlines: true },
      baseColour: { enabled: true, skyTop: '#3E7FD2', skyBottom: '#8AB8E8', floorColor: '#B49A78', accentColor: '#FFF3E0', useBrandAccent: false },
      texture: { enabled: true, kind: 'painted-toon', opacity: 0.46, scale: 1.0 },
      shading: { enabled: true, mode: 'cel-shaded', aoStrength: 0.42, floorReflectivity: 0.22, shadowContrast: 0.48 },
      lighting: { enabled: true, mood: 'daylight', direction: 'top-right', intensity: 0.78, keyColor: '#FFF3E0', rimColor: '#DCEBFF', volumetricBeams: true },
      fog: { enabled: true, density: 0.38, color: '#B8D0EC', heightPct: 36, animatedDrift: true },
      weather: { enabled: true, kind: 'dust', intensity: 0.32, windAngle: 6, floorSplashes: false },
      postProcessing: { enabled: true, lut: 'editorial-clean', bloom: 0.22, vignette: 0.22, filmGrain: 0, chromaticAberration: 0, contrast: 1.06, saturation: 1.14, exposure: 1.04, dofBlur: 2.2, warmBlackLift: true },
    },
  },
  {
    id: 'painted-toon-golden',
    label: 'Cartoon Pôr do Sol',
    tagline: 'Receita cartoon-3d-short: céu #6a4f8c→#ffd08a, sol contra-luz, sombra azul-violeta e DoF',
    pipeline: {
      model: { enabled: true, geometryDetail: 'scenic', floorPerspective: true, depthLayers: 3, inkOutlines: true },
      baseColour: { enabled: true, skyTop: '#6A4F8C', skyBottom: '#D8A29C', floorColor: '#8A6A60', accentColor: '#FFCF9E', useBrandAccent: false },
      texture: { enabled: true, kind: 'painted-toon', opacity: 0.44, scale: 1.0 },
      shading: { enabled: true, mode: 'soft-pbr', aoStrength: 0.56, floorReflectivity: 0.44, shadowContrast: 0.58 },
      lighting: { enabled: true, mood: 'golden-hour', direction: 'backlight', intensity: 0.9, keyColor: '#FFAB5E', rimColor: '#FFCF9E', volumetricBeams: true },
      fog: { enabled: true, density: 0.46, color: '#EFB489', heightPct: 44, animatedDrift: true },
      weather: { enabled: true, kind: 'dust', intensity: 0.54, windAngle: 10, floorSplashes: false },
      postProcessing: { enabled: true, lut: 'warm-film', bloom: 0.44, vignette: 0.32, filmGrain: 0, chromaticAberration: 0, contrast: 1.08, saturation: 1.12, exposure: 1.04, dofBlur: 2.8, warmBlackLift: true },
    },
  },
  {
    id: 'wet-noir-rain',
    label: 'Chuva Noir Molhada',
    tagline: 'Asfalto molhado, reflexos, neblina baixa, chuva com respingos e grade cinema',
    pipeline: {
      model: { enabled: true, geometryDetail: 'architectural', floorPerspective: true, depthLayers: 3 },
      baseColour: { enabled: true, skyTop: '#101218', skyBottom: '#0B0C11', floorColor: '#16171E', accentColor: '#F59E0B', useBrandAccent: false },
      texture: { enabled: true, kind: 'wet-asphalt', opacity: 0.62, scale: 1.0 },
      shading: { enabled: true, mode: 'wet-reflective', aoStrength: 0.78, floorReflectivity: 0.85, shadowContrast: 0.74 },
      lighting: { enabled: true, mood: 'golden-hour', direction: 'side-dramatic', intensity: 0.88, keyColor: '#FBBF24', rimColor: '#38BDF8', volumetricBeams: true },
      fog: { enabled: true, density: 0.56, color: '#141720', heightPct: 44, animatedDrift: true },
      weather: { enabled: true, kind: 'heavy-rain', intensity: 0.85, windAngle: 14, floorSplashes: true },
      postProcessing: { enabled: true, lut: 'cinema-teal-orange', bloom: 0.48, vignette: 0.56, filmGrain: 0.28, chromaticAberration: 0.16, contrast: 1.14, saturation: 1.12, exposure: 1.04 },
    },
  },
  {
    id: 'studio-clean',
    label: 'Estúdio Clean Pro',
    tagline: 'Ciclorama elegante, AO suave, key light limpa e reflexo controlado',
    pipeline: {
      model: { enabled: true, geometryDetail: 'architectural', floorPerspective: true, depthLayers: 3 },
      baseColour: { enabled: true, useBrandAccent: true },
      texture: { enabled: true, kind: 'concrete', opacity: 0.24, scale: 1.0 },
      shading: { enabled: true, mode: 'soft-pbr', aoStrength: 0.58, floorReflectivity: 0.42, shadowContrast: 0.46 },
      lighting: { enabled: true, mood: 'auto', direction: 'top-center', intensity: 0.72, keyColor: '#F8FAFC', rimColor: '#94A3B8', volumetricBeams: true },
      fog: { enabled: true, density: 0.22, color: '#11121A', heightPct: 28, animatedDrift: false },
      weather: { enabled: true, kind: 'dust', intensity: 0.35, windAngle: 4, floorSplashes: false },
      postProcessing: { enabled: true, lut: 'editorial-clean', bloom: 0.22, vignette: 0.34, filmGrain: 0.1, chromaticAberration: 0, contrast: 1.05, saturation: 1.02, exposure: 1.02 },
    },
  },
  {
    id: 'golden-hour-cinema',
    label: 'Golden Hour Cinema',
    tagline: 'Feixes dourados volumétricos, neblina quente, poeira iluminada e filme quente',
    pipeline: {
      model: { enabled: true, geometryDetail: 'scenic', floorPerspective: true, depthLayers: 3 },
      baseColour: { enabled: true, skyTop: '#24181A', skyBottom: '#161114', floorColor: '#1E1614', accentColor: '#F59E0B', useBrandAccent: false },
      texture: { enabled: true, kind: 'wood-floor', opacity: 0.46, scale: 1.1 },
      shading: { enabled: true, mode: 'soft-pbr', aoStrength: 0.62, floorReflectivity: 0.52, shadowContrast: 0.55 },
      lighting: { enabled: true, mood: 'golden-hour', direction: 'top-right', intensity: 0.9, keyColor: '#FDBA74', rimColor: '#F59E0B', volumetricBeams: true },
      fog: { enabled: true, density: 0.48, color: '#2B1B14', heightPct: 46, animatedDrift: true },
      weather: { enabled: true, kind: 'dust', intensity: 0.68, windAngle: 12, floorSplashes: false },
      postProcessing: { enabled: true, lut: 'warm-film', bloom: 0.52, vignette: 0.46, filmGrain: 0.24, chromaticAberration: 0.08, contrast: 1.1, saturation: 1.14, exposure: 1.05 },
    },
  },
  {
    id: 'cyber-neon-rain',
    label: 'Cyber Neon Chuva',
    tagline: 'Piso molhado espelhando magenta/ciano, chuva diagonal e aberração cromática',
    pipeline: {
      model: { enabled: true, geometryDetail: 'architectural', floorPerspective: true, depthLayers: 3 },
      baseColour: { enabled: true, skyTop: '#0E0720', skyBottom: '#070513', floorColor: '#110B22', accentColor: '#EC4899', useBrandAccent: false },
      texture: { enabled: true, kind: 'wet-asphalt', opacity: 0.54, scale: 0.95 },
      shading: { enabled: true, mode: 'wet-reflective', aoStrength: 0.72, floorReflectivity: 0.9, shadowContrast: 0.68 },
      lighting: { enabled: true, mood: 'neon-night', direction: 'backlight', intensity: 0.92, keyColor: '#EC4899', rimColor: '#22D3EE', volumetricBeams: true },
      fog: { enabled: true, density: 0.5, color: '#170B2E', heightPct: 42, animatedDrift: true },
      weather: { enabled: true, kind: 'rain', intensity: 0.78, windAngle: 18, floorSplashes: true },
      postProcessing: { enabled: true, lut: 'cyber-neon', bloom: 0.6, vignette: 0.5, filmGrain: 0.18, chromaticAberration: 0.34, contrast: 1.16, saturation: 1.22, exposure: 1.04 },
    },
  },
  {
    id: 'nordic-snow',
    label: 'Neve & Névoa Fria',
    tagline: 'Solo gelado cristalino, neblina ártica suave e flocos de neve em paralaxe',
    pipeline: {
      model: { enabled: true, geometryDetail: 'scenic', floorPerspective: true, depthLayers: 3 },
      baseColour: { enabled: true, skyTop: '#162233', skyBottom: '#1F3044', floorColor: '#CBD5E1', accentColor: '#38BDF8', useBrandAccent: false },
      texture: { enabled: true, kind: 'snow-frost', opacity: 0.58, scale: 1.0 },
      shading: { enabled: true, mode: 'soft-pbr', aoStrength: 0.52, floorReflectivity: 0.35, shadowContrast: 0.44 },
      lighting: { enabled: true, mood: 'daylight', direction: 'top-left', intensity: 0.76, keyColor: '#E0F2FE', rimColor: '#93C5FD', volumetricBeams: true },
      fog: { enabled: true, density: 0.52, color: '#94A3B8', heightPct: 48, animatedDrift: true },
      weather: { enabled: true, kind: 'snow', intensity: 0.82, windAngle: 16, floorSplashes: false },
      postProcessing: { enabled: true, lut: 'bleach-bypass', bloom: 0.32, vignette: 0.36, filmGrain: 0.16, chromaticAberration: 0.06, contrast: 1.08, saturation: 0.92, exposure: 1.04 },
    },
  },
  {
    id: 'clay-blockout',
    label: '1 · Blockout Puro',
    tagline: 'Apenas camada 1 (Model) ativa — cinza fosco para comparar Antes × Depois',
    pipeline: {
      model: { enabled: true, geometryDetail: 'architectural', floorPerspective: true, depthLayers: 3 },
      baseColour: { enabled: false, useBrandAccent: false },
      texture: { enabled: false, kind: 'none', opacity: 0, scale: 1.0 },
      shading: { enabled: false, mode: 'flat', aoStrength: 0, floorReflectivity: 0, shadowContrast: 0 },
      lighting: { enabled: false, mood: 'auto', direction: 'top-center', intensity: 0, volumetricBeams: false },
      fog: { enabled: false, density: 0, heightPct: 0, animatedDrift: false },
      weather: { enabled: false, kind: 'none', intensity: 0, windAngle: 0, floorSplashes: false },
      postProcessing: { enabled: false, lut: 'none', bloom: 0, vignette: 0, filmGrain: 0, chromaticAberration: 0, contrast: 1, saturation: 1, exposure: 1 },
    },
  },
];

export function resolveEnvironmentPipeline(
  bp: EnvironmentBlueprint,
  normalizedPreset: MinimalEnvironmentPresetId,
  previewStageLimit?: number | null
): ResolvedEnvironmentPipeline {
  const base = getDefaultPipelineForPreset(normalizedPreset, bp);
  const ov = bp.renderPipeline;

  const resolved: ResolvedEnvironmentPipeline = {
    model: { ...base.model, ...(ov?.model || {}) },
    baseColour: { ...base.baseColour, ...(ov?.baseColour || {}) },
    texture: { ...base.texture, ...(ov?.texture || {}) },
    shading: { ...base.shading, ...(ov?.shading || {}) },
    lighting: { ...base.lighting, ...(ov?.lighting || {}) },
    fog: {
      ...base.fog,
      ...(bp.fogColor ? { color: bp.fogColor } : {}),
      ...(bp.fogDensity !== undefined ? { density: clamp(bp.fogDensity, 0, 1) } : {}),
      ...(ov?.fog || {}),
    },
    weather: { ...base.weather, ...(ov?.weather || {}) },
    postProcessing: { ...base.postProcessing, ...(ov?.postProcessing || {}) },
  };

  // Quando o usuário arrasta o Preview Progressivo 1→8 no inspetor, ativa sequencialmente até o passo N
  if (typeof previewStageLimit === 'number' && previewStageLimit >= 1 && previewStageLimit <= 8) {
    resolved.model.enabled = previewStageLimit >= 1;
    resolved.baseColour.enabled = previewStageLimit >= 2;
    resolved.texture.enabled = previewStageLimit >= 3 && (resolved.texture.kind !== 'none' ? true : false);
    if (previewStageLimit >= 3 && resolved.texture.kind === 'none') {
      resolved.texture.kind = 'wet-asphalt';
      resolved.texture.opacity = 0.45;
      resolved.texture.enabled = true;
    }
    resolved.shading.enabled = previewStageLimit >= 4;
    resolved.lighting.enabled = previewStageLimit >= 5;
    resolved.fog.enabled = previewStageLimit >= 6;
    resolved.weather.enabled = previewStageLimit >= 7;
    if (previewStageLimit >= 7 && resolved.weather.kind === 'none') {
      resolved.weather.kind = 'rain';
      resolved.weather.intensity = 0.65;
      resolved.weather.floorSplashes = true;
    }
    resolved.postProcessing.enabled = previewStageLimit >= 8;
  }

  return resolved;
}

/**
 * Extrai a luz ativa do ambiente para iluminar Personagens 2D e Objetos 2D de forma fisicamente integrada
 * (receita `cardshade.ts` + `lights.ts` da skill cartoon-3d-short).
 */
export function extractSceneLightContext(
  bp: EnvironmentBlueprint | null | undefined,
  brandPrimary = '#E4E4E7',
  brandAccent = '#F4F4F5'
): SceneLightContext {
  if (!bp) {
    return {
      keyColor: '#FFF3E0',
      shadowColor: '#3B324C',
      tintColor: '#FFF8F0',
      tintStrength: 0.08,
      lightSide: 'right',
      shadowOffsetX: -7,
      intensity: 0.55,
      mood: 'auto',
    };
  }
  const preset = (bp.preset || 'minimal-dark-studio') as MinimalEnvironmentPresetId;
  const pipe = resolveEnvironmentPipeline(bp, preset);
  const { keyColor, rimColor } = getLightingColors(pipe.lighting, brandPrimary, brandAccent);
  const dir = pipe.lighting.direction;
  const lightSide: SceneLightContext['lightSide'] =
    dir === 'top-left'
      ? 'left'
      : dir === 'top-right' || dir === 'side-dramatic'
        ? 'right'
        : dir === 'backlight'
          ? 'back'
          : 'center';
  const shadowOffsetX = lightSide === 'left' ? 11 : lightSide === 'right' ? -11 : lightSide === 'back' ? 0 : 4;
  const mood = pipe.lighting.mood || 'auto';
  const shadowColor =
    mood === 'golden-hour'
      ? '#5B5173'
      : mood === 'neon-night'
        ? '#2E1A47'
        : mood === 'daylight'
          ? '#4D4B69'
          : '#2B2438';
  const tintStrength = !pipe.lighting.enabled
    ? 0
    : mood === 'golden-hour'
      ? 0.26
      : mood === 'neon-night'
        ? 0.24
        : mood === 'daylight'
          ? 0.1
          : 0.15;

  return {
    keyColor,
    shadowColor,
    tintColor: dir === 'backlight' ? rimColor : keyColor,
    tintStrength,
    lightSide,
    shadowOffsetX,
    intensity: pipe.lighting.enabled ? clamp(pipe.lighting.intensity ?? 0.65, 0, 1) : 0,
    mood,
  };
}

/**
 * Converte o Pass 8 (post-processing) em filtro CSS sincronizado para o palco 2D e 2.5D.
 */
export function buildPostProcessingCssFilter(post: EnvironmentPipelinePostPass): string {
  if (!post.enabled) return 'none';
  const parts: string[] = [];
  const exp = clamp(post.exposure ?? 1, 0.6, 1.5);
  const con = clamp(post.contrast ?? 1, 0.7, 1.6);
  const sat = clamp(post.saturation ?? 1, 0, 1.8);

  if (Math.abs(exp - 1) > 0.01) parts.push(`brightness(${exp.toFixed(2)})`);
  if (Math.abs(con - 1) > 0.01) parts.push(`contrast(${con.toFixed(2)})`);
  if (Math.abs(sat - 1) > 0.01) parts.push(`saturate(${sat.toFixed(2)})`);

  switch (post.lut) {
    case 'noir-contrast':
      parts.push('grayscale(0.88)', 'contrast(1.22)');
      break;
    case 'warm-film':
      parts.push('sepia(0.18)', 'saturate(1.12)');
      break;
    case 'bleach-bypass':
      parts.push('saturate(0.72)', 'contrast(1.18)');
      break;
    case 'cyber-neon':
      parts.push('saturate(1.25)', 'contrast(1.08)');
      break;
    case 'cinema-teal-orange':
      parts.push('contrast(1.08)', 'saturate(1.1)');
      break;
    case 'editorial-clean':
    case 'none':
    default:
      break;
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

function getLightingColors(
  lighting: EnvironmentPipelineLightingPass,
  brandPrimary: string,
  brandAccent: string
): { keyColor: string; rimColor: string } {
  if (lighting.keyColor && lighting.rimColor) {
    return { keyColor: lighting.keyColor, rimColor: lighting.rimColor };
  }
  switch (lighting.mood) {
    case 'golden-hour':
      return { keyColor: lighting.keyColor || '#FDBA74', rimColor: lighting.rimColor || '#38BDF8' };
    case 'neon-night':
      return { keyColor: lighting.keyColor || '#EC4899', rimColor: lighting.rimColor || '#22D3EE' };
    case 'warm-studio':
      return { keyColor: lighting.keyColor || '#FDE68A', rimColor: lighting.rimColor || '#94A3B8' };
    case 'noir':
      return { keyColor: lighting.keyColor || '#E2E8F0', rimColor: lighting.rimColor || '#64748B' };
    case 'daylight':
      return { keyColor: lighting.keyColor || '#FFFFFF', rimColor: lighting.rimColor || '#BAE6FD' };
    case 'dramatic':
      return { keyColor: lighting.keyColor || brandPrimary, rimColor: lighting.rimColor || brandAccent };
    case 'auto':
    default:
      return { keyColor: lighting.keyColor || '#F4F4F5', rimColor: lighting.rimColor || brandPrimary };
  }
}

function getLightOrigin(dir: EnvironmentLightDirection, w: number, h: number): { lx: number; ly: number } {
  switch (dir) {
    case 'top-left':
      return { lx: w * 0.14, ly: -h * 0.06 };
    case 'top-right':
      return { lx: w * 0.86, ly: -h * 0.06 };
    case 'backlight':
      return { lx: w * 0.5, ly: h * 0.42 };
    case 'side-dramatic':
      return { lx: w * 0.92, ly: h * 0.24 };
    case 'top-center':
    default:
      return { lx: w * 0.5, ly: -h * 0.05 };
  }
}

/**
 * Gera os <defs> procedurais dos Passes 3, 4, 5, 6 e 8 (texturas, gradientes AO, névoa, vinheta e grain).
 */
export function buildEnvironmentPipelineDefs(
  uid: string,
  w: number,
  h: number,
  horizonY: number,
  pipeline: ResolvedEnvironmentPipeline,
  brandPrimary: string,
  brandAccent: string,
  t: number
): string {
  const defs: string[] = [];
  const { keyColor, rimColor } = getLightingColors(pipeline.lighting, brandPrimary, brandAccent);
  const texScale = clamp(pipeline.texture.scale ?? 1, 0.5, 2.0);
  const patTile = Math.max(16, Math.round(40 * texScale));

  // PASS 3: Padrões procedurais de superfície
  if (pipeline.texture.enabled && pipeline.texture.kind !== 'none') {
    const kind = pipeline.texture.kind;
    if (kind === 'painted-toon') {
      // Textura pintada em campos limpos + juntas finas 3px em tinta ameixa quente (receita textures.md!)
      const plankH = Math.max(18, Math.round(28 * texScale));
      const plankW = Math.max(44, Math.round(76 * texScale));
      defs.push(`
        <pattern id="${uid}-tex-surf" width="${plankW}" height="${plankH * 2}" patternUnits="userSpaceOnUse">
          <rect width="${plankW}" height="${plankH}" fill="rgba(255,248,236,0.06)"/>
          <rect y="${plankH}" width="${plankW}" height="${plankH}" fill="rgba(91,81,115,0.07)"/>
          <line x1="0" y1="${plankH}" x2="${plankW}" y2="${plankH}" stroke="rgba(36,23,38,0.34)" stroke-width="1.35"/>
          <line x1="${(plankW * 0.5).toFixed(1)}" y1="0" x2="${(plankW * 0.5).toFixed(1)}" y2="${plankH}" stroke="rgba(36,23,38,0.28)" stroke-width="1.2"/>
          <line x1="${(plankW * 0.18).toFixed(1)}" y1="${plankH}" x2="${(plankW * 0.18).toFixed(1)}" y2="${plankH * 2}" stroke="rgba(36,23,38,0.28)" stroke-width="1.2"/>
          <path d="M 4 ${(plankH * 0.45).toFixed(1)} Q ${(plankW * 0.45).toFixed(1)} ${(plankH * 0.36).toFixed(1)} ${plankW - 4} ${(plankH * 0.48).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.1"/>
        </pattern>
      `);
    } else if (kind === 'wet-asphalt' || kind === 'concrete') {
      const darkDot = kind === 'wet-asphalt' ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.22)';
      const lightDot = kind === 'wet-asphalt' ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.11)';
      defs.push(`
        <pattern id="${uid}-tex-surf" width="${patTile}" height="${patTile}" patternUnits="userSpaceOnUse">
          <rect width="${patTile}" height="${patTile}" fill="none"/>
          <circle cx="${(patTile * 0.15).toFixed(1)}" cy="${(patTile * 0.22).toFixed(1)}" r="1.2" fill="${darkDot}"/>
          <circle cx="${(patTile * 0.48).toFixed(1)}" cy="${(patTile * 0.14).toFixed(1)}" r="0.9" fill="${lightDot}"/>
          <circle cx="${(patTile * 0.78).toFixed(1)}" cy="${(patTile * 0.36).toFixed(1)}" r="1.4" fill="${darkDot}"/>
          <circle cx="${(patTile * 0.28).toFixed(1)}" cy="${(patTile * 0.64).toFixed(1)}" r="1.1" fill="${lightDot}"/>
          <circle cx="${(patTile * 0.66).toFixed(1)}" cy="${(patTile * 0.78).toFixed(1)}" r="1.3" fill="${darkDot}"/>
          <circle cx="${(patTile * 0.90).toFixed(1)}" cy="${(patTile * 0.88).toFixed(1)}" r="0.8" fill="${lightDot}"/>
          ${
            kind === 'wet-asphalt'
              ? `<path d="M 0 ${(patTile * 0.5).toFixed(1)} Q ${(patTile * 0.4).toFixed(1)} ${(patTile * 0.44).toFixed(1)} ${patTile} ${(patTile * 0.54).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="0.9"/>`
              : `<line x1="0" y1="${patTile}" x2="${patTile}" y2="${patTile}" stroke="rgba(255,255,255,0.06)" stroke-width="0.8"/>`
          }
        </pattern>
      `);
    } else if (kind === 'editorial-paper') {
      defs.push(`
        <pattern id="${uid}-tex-surf" width="${patTile}" height="${patTile}" patternUnits="userSpaceOnUse">
          <line x1="0" y1="${(patTile * 0.3).toFixed(1)}" x2="${patTile}" y2="${(patTile * 0.33).toFixed(1)}" stroke="rgba(120,100,70,0.09)" stroke-width="0.7"/>
          <line x1="${(patTile * 0.25).toFixed(1)}" y1="0" x2="${(patTile * 0.28).toFixed(1)}" y2="${patTile}" stroke="rgba(120,100,70,0.07)" stroke-width="0.6"/>
          <circle cx="${(patTile * 0.62).toFixed(1)}" cy="${(patTile * 0.7).toFixed(1)}" r="0.9" fill="rgba(90,75,55,0.14)"/>
          <circle cx="${(patTile * 0.18).toFixed(1)}" cy="${(patTile * 0.82).toFixed(1)}" r="0.7" fill="rgba(255,255,255,0.18)"/>
        </pattern>
      `);
    } else if (kind === 'wood-floor') {
      defs.push(`
        <pattern id="${uid}-tex-surf" width="${patTile * 2}" height="${Math.max(14, Math.round(patTile * 0.55))}" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="${patTile * 2}" y2="0" stroke="rgba(0,0,0,0.28)" stroke-width="1"/>
          <path d="M 0 ${(patTile * 0.22).toFixed(1)} Q ${patTile} ${(patTile * 0.14).toFixed(1)} ${patTile * 2} ${(patTile * 0.24).toFixed(1)}" fill="none" stroke="rgba(255,220,175,0.12)" stroke-width="0.9"/>
          <path d="M 0 ${(patTile * 0.4).toFixed(1)} Q ${patTile} ${(patTile * 0.48).toFixed(1)} ${patTile * 2} ${(patTile * 0.38).toFixed(1)}" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="0.8"/>
        </pattern>
      `);
    } else if (kind === 'brushed-metal') {
      defs.push(`
        <pattern id="${uid}-tex-surf" width="${patTile * 2}" height="8" patternUnits="userSpaceOnUse">
          <line x1="0" y1="2" x2="${patTile * 2}" y2="2" stroke="rgba(255,255,255,0.09)" stroke-width="0.7"/>
          <line x1="0" y1="5.5" x2="${patTile * 2}" y2="5.5" stroke="rgba(0,0,0,0.16)" stroke-width="0.7"/>
        </pattern>
      `);
    } else if (kind === 'snow-frost') {
      defs.push(`
        <pattern id="${uid}-tex-surf" width="${patTile}" height="${patTile}" patternUnits="userSpaceOnUse">
          <circle cx="${(patTile * 0.2).toFixed(1)}" cy="${(patTile * 0.3).toFixed(1)}" r="1.4" fill="rgba(255,255,255,0.34)"/>
          <circle cx="${(patTile * 0.72).toFixed(1)}" cy="${(patTile * 0.18).toFixed(1)}" r="1.0" fill="rgba(186,230,253,0.30)"/>
          <circle cx="${(patTile * 0.52).toFixed(1)}" cy="${(patTile * 0.76).toFixed(1)}" r="1.6" fill="rgba(255,255,255,0.28)"/>
          <path d="M 0 ${(patTile * 0.6).toFixed(1)} Q ${(patTile * 0.5).toFixed(1)} ${(patTile * 0.5).toFixed(1)} ${patTile} ${(patTile * 0.62).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
        </pattern>
      `);
    } else if (kind === 'blueprint-grid') {
      const step = Math.max(12, Math.round(18 * texScale));
      defs.push(`
        <pattern id="${uid}-tex-surf" width="${step}" height="${step}" patternUnits="userSpaceOnUse">
          <path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="rgba(191,219,254,0.16)" stroke-width="0.7"/>
        </pattern>
      `);
    }
  }

  // PASS 4: Gradientes de AO & Reflexo no piso
  const aoAlpha = clamp(pipeline.shading.aoStrength ?? 0.55, 0, 1);
  defs.push(`
    <linearGradient id="${uid}-ao-seam" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(0,0,0,0)"/>
      <stop offset="52%" stop-color="rgba(0,0,0,${(aoAlpha * 0.68).toFixed(2)})"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </linearGradient>
    <linearGradient id="${uid}-wet-sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${hexToRgba(keyColor, 0.34)}"/>
      <stop offset="45%" stop-color="${hexToRgba(rimColor, 0.16)}"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </linearGradient>
  `);

  // PASS 5: Gradientes de feixes volumétricos & foco de luz
  defs.push(`
    <linearGradient id="${uid}-beam-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${hexToRgba(keyColor, 0.36)}"/>
      <stop offset="65%" stop-color="${hexToRgba(keyColor, 0.08)}"/>
      <stop offset="100%" stop-color="${hexToRgba(keyColor, 0)}"/>
    </linearGradient>
    <radialGradient id="${uid}-rim-halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${hexToRgba(rimColor, 0.34)}"/>
      <stop offset="60%" stop-color="${hexToRgba(rimColor, 0.09)}"/>
      <stop offset="100%" stop-color="${hexToRgba(rimColor, 0)}"/>
    </radialGradient>
  `);

  // PASS 6: Gradiente de Neblina (Fog)
  const fogHex = pipeline.fog.color || '#141926';
  const fogDens = clamp(pipeline.fog.density ?? 0.35, 0, 1);
  defs.push(`
    <linearGradient id="${uid}-fog-band" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${hexToRgba(fogHex, 0)}"/>
      <stop offset="58%" stop-color="${hexToRgba(fogHex, fogDens * 0.72)}"/>
      <stop offset="86%" stop-color="${hexToRgba(fogHex, fogDens * 0.54)}"/>
      <stop offset="100%" stop-color="${hexToRgba(fogHex, 0)}"/>
    </linearGradient>
  `);

  // PASS 8: Vinheta óptica, Bloom, Depth-of-Field óptico seletivo (fundo) e Film Grain animado
  const vig = clamp(pipeline.postProcessing.vignette ?? 0.35, 0, 1);
  const dofBlur = clamp(pipeline.postProcessing.dofBlur ?? 0, 0, 6);
  const grainShiftX = Math.round((t * 97) % 24);
  const grainShiftY = Math.round((t * 61) % 24);
  if (pipeline.postProcessing.enabled && dofBlur > 0.08) {
    defs.push(`
      <filter id="${uid}-dof-blur" x="-8%" y="-8%" width="116%" height="116%">
        <feGaussianBlur stdDeviation="${dofBlur.toFixed(2)}"/>
      </filter>
    `);
  }
  defs.push(`
    <radialGradient id="${uid}-post-vignette" cx="50%" cy="46%" r="72%">
      <stop offset="48%" stop-color="rgba(0,0,0,0)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,${(vig * 0.84).toFixed(2)})"/>
    </radialGradient>
    <radialGradient id="${uid}-post-bloom" cx="50%" cy="${((horizonY / h) * 65).toFixed(0)}%" r="54%">
      <stop offset="0%" stop-color="${hexToRgba(keyColor, clamp(pipeline.postProcessing.bloom ?? 0.25, 0, 1) * 0.34)}"/>
      <stop offset="55%" stop-color="${hexToRgba(rimColor, clamp(pipeline.postProcessing.bloom ?? 0.25, 0, 1) * 0.12)}"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </radialGradient>
    <pattern id="${uid}-post-grain" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="translate(${grainShiftX} ${grainShiftY})">
      <rect x="2" y="3" width="1.2" height="1.2" fill="#FFFFFF" opacity="0.24"/>
      <rect x="11" y="7" width="1.1" height="1.1" fill="#000000" opacity="0.28"/>
      <rect x="19" y="4" width="1.2" height="1.2" fill="#FFFFFF" opacity="0.20"/>
      <rect x="6" y="15" width="1.3" height="1.3" fill="#000000" opacity="0.26"/>
      <rect x="16" y="18" width="1.1" height="1.1" fill="#FFFFFF" opacity="0.22"/>
      <rect x="21" y="21" width="1.2" height="1.2" fill="#000000" opacity="0.24"/>
    </pattern>
  `);

  return defs.join('\n');
}

/**
 * PASS 1 (extensão arquitetônica opcional): Blocos de profundidade limpa nas bordas + lajes de piso em perspectiva.
 * Dá volume espacial real para texturas, AO, luz volumétrica e reflexos molhados brilharem!
 */
export function renderArchitecturalModelPass(
  w: number,
  h: number,
  horizonY: number,
  pipeline: ResolvedEnvironmentPipeline,
  isBlockoutClay: boolean,
  brandPrimary: string
): string {
  if (!pipeline.model.enabled || pipeline.model.geometryDetail === 'minimal') return '';
  const floorH = Math.max(40, h - horizonY);
  const isWide = w > h;
  const sideRatio = isWide ? 0.075 : 0.11;
  const wallFill = isBlockoutClay ? '#2D313B' : 'rgba(255,255,255,0.035)';
  const hasInk = Boolean(pipeline.model.inkOutlines);
  const edgeStroke = isBlockoutClay
    ? 'rgba(255,255,255,0.16)'
    : hasInk
      ? '#241726'
      : hexToRgba(brandPrimary, 0.18);
  const edgeW = hasInk ? '2.1' : '0.9';
  const slabStroke = isBlockoutClay
    ? 'rgba(255,255,255,0.14)'
    : hasInk
      ? 'rgba(36,23,38,0.42)'
      : 'rgba(255,255,255,0.07)';
  const vpX = w * 0.5;
  const rayOffsets = isWide ? [-2.4, -1.5, -0.7, 0, 0.7, 1.5, 2.4] : [-1.4, -0.55, 0.55, 1.4];

  const sidePilasters =
    pipeline.model.geometryDetail === 'architectural'
      ? `
        <polygon points="0,0 ${(w * sideRatio).toFixed(1)},${(h * 0.06).toFixed(1)} ${(w * sideRatio).toFixed(1)},${(horizonY - 4).toFixed(1)} 0,${(horizonY + 18).toFixed(1)}" fill="${wallFill}" stroke="${edgeStroke}" stroke-width="${edgeW}"/>
        <polygon points="${w},0 ${(w * (1 - sideRatio)).toFixed(1)},${(h * 0.06).toFixed(1)} ${(w * (1 - sideRatio)).toFixed(1)},${(horizonY - 4).toFixed(1)} ${w},${(horizonY + 18).toFixed(1)}" fill="${wallFill}" stroke="${edgeStroke}" stroke-width="${edgeW}"/>
        <rect x="${(w * sideRatio).toFixed(1)}" y="${(horizonY - 8).toFixed(1)}" width="${(w * (1 - sideRatio * 2)).toFixed(1)}" height="8" fill="${isBlockoutClay ? '#23262E' : 'rgba(36,23,38,0.28)'}" stroke="${edgeStroke}" stroke-width="${hasInk ? '1.8' : '0.7'}"/>
      `
      : hasInk
        ? `<line x1="0" y1="${horizonY.toFixed(1)}" x2="${w}" y2="${horizonY.toFixed(1)}" stroke="#241726" stroke-width="2.2" opacity="0.88"/>`
        : '';

  const floorSlabs = pipeline.model.floorPerspective
    ? [0.22, 0.52, 0.82]
        .map((f) => {
          const ly = horizonY + floorH * f;
          return `<line x1="0" y1="${ly.toFixed(1)}" x2="${w}" y2="${ly.toFixed(1)}" stroke="${slabStroke}" stroke-width="${(0.8 + f * 0.6).toFixed(1)}"/>`;
        })
        .join('') +
      rayOffsets
        .map((k) => {
          const xt = vpX + k * (w * (isWide ? 0.16 : 0.22));
          const xb = vpX + k * (w * (isWide ? 0.42 : 0.62));
          return `<line x1="${xt.toFixed(1)}" y1="${horizonY.toFixed(1)}" x2="${xb.toFixed(1)}" y2="${(h + 16).toFixed(1)}" stroke="${slabStroke}" stroke-width="0.9"/>`;
        })
        .join('')
    : '';

  return `<g data-env-pass="1-model" pointer-events="none">${sidePilasters}${floorSlabs}</g>`;
}

/**
 * PASS 3: Textura de Superfície (parede + piso)
 */
export function renderTexturePass(
  uid: string,
  w: number,
  h: number,
  horizonY: number,
  pipeline: ResolvedEnvironmentPipeline
): string {
  if (!pipeline.texture.enabled || pipeline.texture.kind === 'none') return '';
  const op = clamp(pipeline.texture.opacity ?? 0.35, 0, 1);
  if (op <= 0.01) return '';
  const floorOnly = pipeline.texture.kind === 'wood-floor' || pipeline.texture.kind === 'wet-asphalt';
  const yStart = floorOnly ? horizonY : 0;
  const hSpan = floorOnly ? h - horizonY + 24 : h;
  return `
    <g data-env-pass="3-texture" data-texture-kind="${pipeline.texture.kind}" pointer-events="none">
      ${!floorOnly ? `<rect x="0" y="0" width="${w}" height="${horizonY.toFixed(1)}" fill="url(#${uid}-tex-surf)" opacity="${(op * 0.68).toFixed(2)}"/>` : ''}
      <rect x="0" y="${yStart.toFixed(1)}" width="${w}" height="${hSpan.toFixed(1)}" fill="url(#${uid}-tex-surf)" opacity="${op.toFixed(2)}"/>
    </g>
  `;
}

/**
 * Nuvens pintadas em 3 tons (base lavanda #D6D1E8) + disco solar em contra-luz (receita textures.md + lights.ts).
 */
export function renderPaintedSkyDetailsPass(
  w: number,
  h: number,
  horizonY: number,
  pipeline: ResolvedEnvironmentPipeline,
  t: number
): string {
  if (!pipeline.baseColour.enabled) return '';
  const isPainted = pipeline.texture.kind === 'painted-toon';
  const isGolden = pipeline.lighting.mood === 'golden-hour';
  const isDay = pipeline.lighting.mood === 'daylight';
  if (!isPainted && !isGolden) return '';

  const parts: string[] = [];
  if (isGolden && pipeline.lighting.enabled) {
    const sunX = pipeline.lighting.direction === 'top-left' ? w * 0.25 : pipeline.lighting.direction === 'top-right' ? w * 0.75 : w * 0.5;
    const sunY = horizonY * 0.62;
    const r = Math.min(w, h) * 0.11;
    parts.push(
      `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${(r * 2.1).toFixed(1)}" fill="rgba(255,207,158,0.22)"/>`,
      `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${r.toFixed(1)}" fill="#FFCF9E" opacity="0.92"/>`
    );
  }

  if (isPainted && (isDay || isGolden)) {
    const drift = Math.sin(t * 0.16) * 18;
    const cTop = isGolden ? '#FFE6C7' : '#FFFFFF';
    const cMid = isGolden ? '#F3BFA3' : '#EEF4FF';
    const cUnder = isGolden ? '#9F7AA8' : '#C9C4E4';
    const ink = pipeline.model.inkOutlines ? 'stroke="#241726" stroke-width="1.4" stroke-opacity="0.48"' : '';
    const clouds = [
      { cx: w * 0.24 + drift, cy: horizonY * 0.26, s: 1.0 },
      { cx: w * 0.76 - drift * 0.8, cy: horizonY * 0.36, s: 0.85 },
    ];
    for (const c of clouds) {
      parts.push(`
        <g transform="translate(${c.cx.toFixed(1)}, ${c.cy.toFixed(1)}) scale(${c.s})" ${ink}>
          <ellipse cx="0" cy="6" rx="46" ry="12" fill="${cUnder}"/>
          <ellipse cx="-16" cy="-2" rx="26" ry="15" fill="${cMid}"/>
          <ellipse cx="14" cy="-3" rx="28" ry="16" fill="${cMid}"/>
          <ellipse cx="0" cy="-9" rx="24" ry="14" fill="${cTop}"/>
        </g>
      `);
    }
  }

  return parts.length > 0 ? `<g data-env-pass="painted-sky" pointer-events="none">${parts.join('')}</g>` : '';
}

/**
 * PASS 4: Sombreamento, Oclusão Ambiental (AO) e Reflexo Molhado / Especular no Piso
 */
export function renderShadingPass(
  uid: string,
  w: number,
  h: number,
  horizonY: number,
  pipeline: ResolvedEnvironmentPipeline,
  brandPrimary: string,
  brandAccent: string,
  t: number
): string {
  if (!pipeline.shading.enabled) return '';
  const mode = pipeline.shading.mode;
  const ao = clamp(pipeline.shading.aoStrength ?? 0.55, 0, 1);
  const refl = clamp(pipeline.shading.floorReflectivity ?? 0.35, 0, 1);
  const contrast = clamp(pipeline.shading.shadowContrast ?? 0.5, 0, 1);
  const floorH = Math.max(36, h - horizonY);
  const { keyColor, rimColor } = getLightingColors(pipeline.lighting, brandPrimary, brandAccent);
  // Sombra estilizada azul-violeta (#5b5173) em Golden Hour / Cartoon em vez de preto morto (lighting.md!)
  const shadowTint =
    pipeline.lighting.mood === 'golden-hour'
      ? `rgba(91,81,115,${(contrast * 0.44).toFixed(2)})`
      : pipeline.texture.kind === 'painted-toon'
        ? `rgba(68,62,98,${(contrast * 0.28).toFixed(2)})`
        : `rgba(22,16,28,${(contrast * 0.34).toFixed(2)})`;

  // Oclusão ambiental na dobra parede–chão
  const aoBand =
    ao > 0.02
      ? `<rect x="0" y="${(horizonY - 26).toFixed(1)}" width="${w}" height="48" fill="url(#${uid}-ao-seam)"/>`
      : '';

  // Sombra lateral direcional para volume (preservando saturação cromática!)
  const dir = pipeline.lighting.direction;
  const shadowSideX = dir === 'top-left' ? w * 0.52 : dir === 'top-right' || dir === 'side-dramatic' ? 0 : 0;
  const sideShadow =
    contrast > 0.05 && mode !== 'flat'
      ? mode === 'cel-shaded'
        ? `<rect x="${shadowSideX.toFixed(1)}" y="0" width="${(w * 0.48).toFixed(1)}" height="${horizonY.toFixed(1)}" fill="${shadowTint}"/>`
        : `<rect x="0" y="${(horizonY + floorH * 0.54).toFixed(1)}" width="${w}" height="${(floorH * 0.48).toFixed(1)}" fill="${shadowTint}"/>`
      : '';

  // Reflexo especular / poças molhadas no piso (igual à metade direita da referência!)
  let floorReflection = '';
  if (refl > 0.04) {
    if (mode === 'wet-reflective') {
      const shimmer = Math.sin(t * 2.2) * 3;
      floorReflection = `
        <rect x="0" y="${horizonY.toFixed(1)}" width="${w}" height="${floorH.toFixed(1)}" fill="url(#${uid}-wet-sheen)" opacity="${(refl * 0.72).toFixed(2)}"/>
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(horizonY + floorH * 0.34).toFixed(1)}" rx="${(w * 0.36).toFixed(1)}" ry="${(floorH * 0.16).toFixed(1)}" fill="${hexToRgba(keyColor, refl * 0.24)}"/>
        <ellipse cx="${(w * 0.28 + shimmer).toFixed(1)}" cy="${(horizonY + floorH * 0.58).toFixed(1)}" rx="${(w * 0.18).toFixed(1)}" ry="${(floorH * 0.07).toFixed(1)}" fill="${hexToRgba(rimColor, refl * 0.26)}"/>
        <ellipse cx="${(w * 0.72 - shimmer).toFixed(1)}" cy="${(horizonY + floorH * 0.48).toFixed(1)}" rx="${(w * 0.22).toFixed(1)}" ry="${(floorH * 0.08).toFixed(1)}" fill="${hexToRgba(keyColor, refl * 0.22)}"/>
        <line x1="${(w * 0.16).toFixed(1)}" y1="${(horizonY + floorH * 0.34).toFixed(1)}" x2="${(w * 0.84).toFixed(1)}" y2="${(horizonY + floorH * 0.34).toFixed(1)}" stroke="${hexToRgba(keyColor, refl * 0.32)}" stroke-width="1.2" stroke-dasharray="14 8"/>
      `;
    } else {
      floorReflection = `
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(horizonY + floorH * 0.28).toFixed(1)}" rx="${(w * 0.38).toFixed(1)}" ry="${(floorH * 0.2).toFixed(1)}" fill="${hexToRgba(keyColor, refl * 0.22)}"/>
      `;
    }
  }

  return `<g data-env-pass="4-shading" data-shading-mode="${mode}" pointer-events="none">${sideShadow}${floorReflection}${aoBand}</g>`;
}

/**
 * PASS 5: Iluminação Volumétrica (Key Light, God-Rays, Rim Backlight e Clima)
 */
export function renderLightingPass(
  uid: string,
  w: number,
  h: number,
  horizonY: number,
  pipeline: ResolvedEnvironmentPipeline,
  brandPrimary: string,
  brandAccent: string
): string {
  if (!pipeline.lighting.enabled) return '';
  const intensity = clamp(pipeline.lighting.intensity ?? 0.65, 0, 1);
  if (intensity <= 0.02) return '';

  const { keyColor } = getLightingColors(pipeline.lighting, brandPrimary, brandAccent);
  const { lx, ly } = getLightOrigin(pipeline.lighting.direction, w, h);
  const targetX = pipeline.lighting.direction === 'top-left' ? w * 0.62 : pipeline.lighting.direction === 'top-right' || pipeline.lighting.direction === 'side-dramatic' ? w * 0.42 : w * 0.5;
  const floorHitY = horizonY + (h - horizonY) * 0.28;

  const beams = pipeline.lighting.volumetricBeams
    ? `
      <polygon points="${(lx - 18).toFixed(1)},${ly.toFixed(1)} ${(lx + 18).toFixed(1)},${ly.toFixed(1)} ${(targetX + w * 0.42).toFixed(1)},${floorHitY.toFixed(1)} ${(targetX - w * 0.42).toFixed(1)},${floorHitY.toFixed(1)}" fill="url(#${uid}-beam-grad)" opacity="${(intensity * 0.72).toFixed(2)}"/>
      <polygon points="${(lx - 8).toFixed(1)},${ly.toFixed(1)} ${(lx + 8).toFixed(1)},${ly.toFixed(1)} ${(targetX + w * 0.18).toFixed(1)},${floorHitY.toFixed(1)} ${(targetX - w * 0.18).toFixed(1)},${floorHitY.toFixed(1)}" fill="url(#${uid}-beam-grad)" opacity="${(intensity * 0.54).toFixed(2)}"/>
    `
    : '';

  const rim = `<ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(horizonY * 0.72).toFixed(1)}" rx="${(w * 0.44).toFixed(1)}" ry="${(h * 0.24).toFixed(1)}" fill="url(#${uid}-rim-halo)" opacity="${(intensity * 0.75).toFixed(2)}"/>`;
  const floorPool = `<ellipse cx="${targetX.toFixed(1)}" cy="${floorHitY.toFixed(1)}" rx="${(w * 0.34).toFixed(1)}" ry="${Math.max(14, (h - horizonY) * 0.16).toFixed(1)}" fill="${hexToRgba(keyColor, intensity * 0.22)}"/>`;

  return `<g data-env-pass="5-lighting" data-lighting-mood="${pipeline.lighting.mood}" pointer-events="none">${rim}${beams}${floorPool}</g>`;
}

/**
 * PASS 6: Neblina Atmosférica de Horizonte + Névoa Rasteira Animada (Fog)
 */
export function renderFogPass(
  uid: string,
  w: number,
  h: number,
  horizonY: number,
  pipeline: ResolvedEnvironmentPipeline,
  t: number
): string {
  if (!pipeline.fog.enabled) return '';
  const density = clamp(pipeline.fog.density ?? 0.35, 0, 1);
  if (density <= 0.02) return '';

  const fogColor = pipeline.fog.color || '#141926';
  const bandH = Math.max(48, h * (clamp(pipeline.fog.heightPct ?? 35, 10, 75) / 100));
  const topY = Math.max(0, horizonY - bandH * 0.72);
  const driftA = pipeline.fog.animatedDrift ? Math.sin(t * 0.35) * 34 : 0;
  const driftB = pipeline.fog.animatedDrift ? Math.cos(t * 0.27) * 28 : 0;

  return `
    <g data-env-pass="6-fog" pointer-events="none">
      <rect x="0" y="${topY.toFixed(1)}" width="${w}" height="${(bandH * 1.15).toFixed(1)}" fill="url(#${uid}-fog-band)"/>
      <ellipse cx="${(w * 0.3 + driftA).toFixed(1)}" cy="${(horizonY + 6).toFixed(1)}" rx="${(w * 0.46).toFixed(1)}" ry="${(bandH * 0.22).toFixed(1)}" fill="${hexToRgba(fogColor, density * 0.36)}"/>
      <ellipse cx="${(w * 0.74 - driftB).toFixed(1)}" cy="${(horizonY + 14).toFixed(1)}" rx="${(w * 0.42).toFixed(1)}" ry="${(bandH * 0.18).toFixed(1)}" fill="${hexToRgba(fogColor, density * 0.32)}"/>
    </g>
  `;
}

/**
 * PASS 7: Chuva em 2 Planos + Respingos no Chão (Rain) / Neve / Poeira / Bokeh / Brasas / Estrelas
 */
export function renderWeatherPass(
  pipeline: ResolvedEnvironmentPipeline,
  t: number,
  w: number,
  h: number,
  horizonY: number,
  accentHex = '#E4E4E7',
  isPixel = false
): string {
  if (!pipeline.weather.enabled || pipeline.weather.kind === 'none') return '';
  const intensity = clamp(pipeline.weather.intensity ?? 0.65, 0, 1);
  if (intensity <= 0.02) return '';

  const kind = pipeline.weather.kind;
  const windRad = (clamp(pipeline.weather.windAngle ?? 12, -35, 35) * Math.PI) / 180;
  const windTan = Math.tan(windRad);
  const out: string[] = [];

  if (kind === 'rain' || kind === 'heavy-rain') {
    const mult = kind === 'heavy-rain' ? 1.55 : 1.0;
    const widthScale = Math.max(1, w / 360);
    const farCount = Math.max(12, Math.round(28 * intensity * mult * widthScale));
    const nearCount = Math.max(8, Math.round(18 * intensity * mult * widthScale));

    // Plano distante de chuva
    for (let i = 0; i < farCount; i++) {
      const sA = (i * 73.19) % 1;
      const sB = (i * 41.83) % 1;
      const sC = (i * 19.37) % 1;
      const speed = 260 + sC * 120;
      const x = ((sA * (w + 80) - t * speed * windTan * 0.35) % (w + 80) + (w + 80)) % (w + 80) - 40;
      const y = ((sB * h + t * speed) % (h + 40)) - 20;
      const len = 12 + sC * 12;
      const dx = -len * windTan;
      out.push(
        `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${(y + len).toFixed(1)}" stroke="#CBD5E1" stroke-opacity="${(0.16 + sC * 0.16).toFixed(2)}" stroke-width="0.9" stroke-linecap="round"/>`
      );
    }

    // Plano próximo de chuva (mais brilhante e rápido)
    for (let i = 0; i < nearCount; i++) {
      const sA = ((i + 7) * 91.47) % 1;
      const sB = ((i + 3) * 59.13) % 1;
      const sC = ((i + 5) * 29.71) % 1;
      const speed = 420 + sC * 180;
      const x = ((sA * (w + 80) - t * speed * windTan * 0.45) % (w + 80) + (w + 80)) % (w + 80) - 40;
      const y = ((sB * h + t * speed) % (h + 60)) - 30;
      const len = 22 + sC * 20;
      const dx = -len * windTan;
      out.push(
        `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${(y + len).toFixed(1)}" stroke="#F1F5F9" stroke-opacity="${(0.32 + sC * 0.28).toFixed(2)}" stroke-width="1.35" stroke-linecap="round"/>`
      );
    }

    // Respingos elípticos animados no plano do piso (puddle ripples!)
    if (pipeline.weather.floorSplashes) {
      const floorH = Math.max(30, h - horizonY);
      const splashCount = Math.max(6, Math.round(14 * intensity * mult));
      for (let i = 0; i < splashCount; i++) {
        const sA = ((i + 11) * 67.23) % 1;
        const sB = ((i + 17) * 37.91) % 1;
        const cycle = (t * (1.8 + (i % 4) * 0.35) + sA * 4) % 1;
        const cx = 16 + sA * (w - 32);
        const cy = horizonY + 8 + sB * (floorH - 16);
        const depthScale = 0.55 + sB * 0.75;
        const rx = (2.5 + cycle * 15) * depthScale;
        const ry = rx * 0.28;
        const alpha = (1 - cycle) * 0.58;
        out.push(
          `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="#E2E8F0" stroke-width="0.9" stroke-opacity="${alpha.toFixed(2)}"/>`
        );
        if (cycle < 0.25) {
          const popH = (0.25 - cycle) * 26 * depthScale;
          out.push(
            `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy - popH).toFixed(1)}" stroke="#FFFFFF" stroke-width="1" stroke-opacity="${(alpha * 1.1).toFixed(2)}"/>`
          );
        }
      }
    }
  } else if (kind === 'snow') {
    const count = Math.max(10, Math.round(32 * intensity));
    for (let i = 0; i < count; i++) {
      const sA = (i * 97.31) % 1;
      const sB = (i * 53.17) % 1;
      const sC = (i * 29.73) % 1;
      const speed = 26 + sC * 42;
      const x = ((sA * w + Math.sin(t * 1.2 + i) * 16 - t * speed * windTan * 0.4) % w + w) % w;
      const y = ((sB * h + t * speed) % (h + 24)) - 12;
      const r = 1.4 + sC * 3.0;
      out.push(
        isPixel
          ? `<rect x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.max(2, Math.round(r * 2))}" height="${Math.max(2, Math.round(r * 2))}" fill="#FFFFFF" opacity="${(0.45 + sC * 0.45).toFixed(2)}"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#FFFFFF" opacity="${(0.38 + sC * 0.52).toFixed(2)}"/>`
      );
    }
  } else if (kind === 'sparks') {
    const count = Math.max(8, Math.round(24 * intensity));
    for (let i = 0; i < count; i++) {
      const sA = (i * 83.41) % 1;
      const sB = (i * 47.29) % 1;
      const sC = (i * 17.89) % 1;
      const speed = 38 + sC * 58;
      const x = ((sA * w + Math.sin(t * 2.1 + i * 1.9) * 18) % w + w) % w;
      const y = h - ((sB * h + t * speed) % (h + 30)) + 15;
      const r = 1.1 + sC * 2.1;
      const col = i % 2 === 0 ? '#FBBF24' : '#F97316';
      out.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" opacity="${(0.45 + sC * 0.5).toFixed(2)}"/>`
      );
    }
  } else if (kind === 'bokeh') {
    const count = Math.max(5, Math.round(14 * intensity));
    for (let i = 0; i < count; i++) {
      const sA = (i * 97.31) % 1;
      const sB = (i * 53.17) % 1;
      const sC = (i * 29.73) % 1;
      const x = ((sA * w + Math.sin(t * 0.32 + i * 1.3) * 18) % w + w) % w;
      const y = ((sB * h + Math.cos(t * 0.25 + i) * 14) % h + h) % h;
      const r = 12 + sC * 24;
      const fill = i % 3 === 0 ? accentHex : '#FFFFFF';
      out.push(
        isPixel
          ? `<rect x="${Math.round(x - r * 0.4)}" y="${Math.round(y - r * 0.4)}" width="${Math.round(r * 0.8)}" height="${Math.round(r * 0.8)}" fill="${fill}" opacity="${(0.06 + sC * 0.08).toFixed(2)}"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${(0.045 + sC * 0.085).toFixed(2)}"/>`
      );
    }
  } else if (kind === 'stars') {
    const count = Math.max(12, Math.round(36 * intensity));
    for (let i = 0; i < count; i++) {
      const sA = (i * 97.31) % 1;
      const sB = (i * 53.17) % 1;
      const sC = (i * 29.73) % 1;
      const x = sA * w;
      const y = sB * Math.min(h * 0.72, horizonY);
      const twinkle = 0.25 + Math.abs(Math.sin(t * (1.2 + sC * 1.8) + i)) * 0.65;
      out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + sC * 1.5).toFixed(1)}" fill="#FFFFFF" opacity="${twinkle.toFixed(2)}"/>`);
    }
  } else {
    // dust & fireflies
    const count = Math.max(8, Math.round(24 * intensity));
    for (let i = 0; i < count; i++) {
      const sA = (i * 97.31) % 1;
      const sB = (i * 53.17) % 1;
      const sC = (i * 29.73) % 1;
      const speed = 10 + sC * 16;
      const x = ((sA * w + Math.sin(t * 0.55 + i * 1.7) * 16) % w + w) % w;
      const y = h - ((sB * h + t * speed) % (h + 20)) + 10;
      const r = kind === 'fireflies' ? 1.8 + sC * 2.2 : 1.1 + sC * 1.8;
      const fill = kind === 'fireflies' ? '#FDE047' : i % 3 === 0 ? accentHex : '#FFFFFF';
      out.push(
        isPixel
          ? `<rect x="${Math.round(x)}" y="${Math.round(y)}" width="3" height="3" fill="${fill}" opacity="${(0.24 + sC * 0.35).toFixed(2)}"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${(0.20 + sC * 0.38).toFixed(2)}"/>`
      );
    }
  }

  return `<g data-env-pass="7-weather" data-weather-kind="${kind}" pointer-events="none">${out.join('')}</g>`;
}

/**
 * PASS 8: Pós-Processamento Cinematográfico (Bloom, Color LUT split-tone, Vinheta, Film Grain e Aberração Cromática)
 */
export function renderPostProcessingPass(
  uid: string,
  w: number,
  h: number,
  pipeline: ResolvedEnvironmentPipeline
): string {
  if (!pipeline.postProcessing.enabled) return '';
  const post = pipeline.postProcessing;
  const parts: string[] = [];

  if ((post.bloom ?? 0) > 0.02) {
    parts.push(`<rect width="${w}" height="${h}" fill="url(#${uid}-post-bloom)"/>`);
  }

  if (post.lut === 'cinema-teal-orange') {
    parts.push(
      `<rect width="${w}" height="${(h * 0.55).toFixed(1)}" fill="rgba(14,116,144,0.10)"/>`,
      `<rect y="${(h * 0.48).toFixed(1)}" width="${w}" height="${(h * 0.52).toFixed(1)}" fill="rgba(234,88,12,0.08)"/>`
    );
  } else if (post.lut === 'warm-film') {
    parts.push(`<rect width="${w}" height="${h}" fill="rgba(245,158,11,0.08)"/>`);
  } else if (post.lut === 'cyber-neon') {
    parts.push(
      `<rect width="${(w * 0.5).toFixed(1)}" height="${h}" fill="rgba(236,72,153,0.08)"/>`,
      `<rect x="${(w * 0.5).toFixed(1)}" width="${(w * 0.5).toFixed(1)}" height="${h}" fill="rgba(34,211,238,0.08)"/>`
    );
  } else if (post.lut === 'noir-contrast') {
    parts.push(`<rect width="${w}" height="${h}" fill="rgba(15,23,42,0.12)"/>`);
  }

  if ((post.vignette ?? 0) > 0.02) {
    parts.push(`<rect width="${w}" height="${h}" fill="url(#${uid}-post-vignette)"/>`);
  }

  // Elevação quente do ponto preto (receita grade.md: evita pretos frios mortos!)
  if (post.warmBlackLift) {
    parts.push(`<rect width="${w}" height="${h}" fill="rgba(35,19,20,0.08)" style="mix-blend-mode:lighten"/>`);
  }

  if ((post.filmGrain ?? 0) > 0.02) {
    parts.push(
      `<rect width="${w}" height="${h}" fill="url(#${uid}-post-grain)" opacity="${clamp(post.filmGrain, 0, 1).toFixed(2)}"/>`
    );
  }

  if ((post.chromaticAberration ?? 0) > 0.02) {
    const ca = clamp(post.chromaticAberration, 0, 1);
    const sw = (1.5 + ca * 3.5).toFixed(1);
    parts.push(
      `<rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" fill="none" stroke="rgba(34,211,238,${(ca * 0.35).toFixed(2)})" stroke-width="${sw}"/>`,
      `<rect x="3.5" y="3.5" width="${w - 7}" height="${h - 7}" fill="none" stroke="rgba(236,72,153,${(ca * 0.32).toFixed(2)})" stroke-width="${sw}"/>`
    );
  }

  return `<g data-env-pass="8-post-processing" data-post-lut="${post.lut}" pointer-events="none">${parts.join('')}</g>`;
}
