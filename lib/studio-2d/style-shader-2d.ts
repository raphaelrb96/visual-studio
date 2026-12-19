/**
 * Visual Studio v11.1 — Motor Estrutural Semântico dos 33 Temas & Estilos (SVG 2D + CSS + Motion)
 *
 * Inspirado na arquitetura quadro-a-quadro de referência (Holograma, Neon Cyberpunk, Papel Recortado,
 * Isométrico, Plano Azul/Blueprint, Câmera Térmica, Anime/Comic, Matrix ASCII, Aquarela e Plastilina):
 *
 * Em vez de aplicar apenas uma "corzinha" por cima, cada estilo comanda 4 camadas estruturais:
 * 1. Substituição Semântica de Materiais (`resolveStyleMaterial`): troca fills, opacidades, brilhos e sombras.
 * 2. Gramática Real de Contorno & Volume (`outlineGrammar` + `partShadowFilter`): zero contorno em Clay/Paper,
 *    tubo neon duplo em Neon, traço branco CAD em Blueprint, sombra física individual por peça em Papel Recortado,
 *    mancha úmida + caneta solta em Aquarela, costura tracejada em Feltro.
 * 3. Troca Real de Geometria/Anatomia (`geometryMode`): Pixel-Grid real, Minifigure Toy Bricks,
 *    Rubber Hose 1930 (olhos pie-cut + luvas brancas), Neon Hollow Wireframe, Hologram Mesh, Blueprint CAD.
 * 4. Palco & Atmosfera Dedicados (`buildStageBackdropMarkup` + `buildOverlayMarkup`) + Quantização FPS.
 */
import type { VisualStyleRecord } from '@/lib/visual-styles';
import { hexToRgba, shadeHex, type DualChannelBrandTokens } from './dual-palette';

export type Studio2DShaderMode =
  | 'editorial-gradient'
  | 'cel-ink'
  | 'tactile-paper'
  | 'neon-glow'
  | 'retro-pixel';

export type Studio2DStyleArchetype =
  | 'editorial-default'
  | 'pixar-soft'
  | 'cinema-pbr'
  | 'toy-plastic'
  | 'tactical-facet'
  | 'cel-anime'
  | 'comic-hq'
  | 'crayon-boil'
  | 'felt-wool'
  | 'clay-sculpt'
  | 'paper-cutout'
  | 'watercolor-wash'
  | 'storybook-gouache'
  | 'sand-amber'
  | 'tin-vintage'
  | 'rubber-hose-1930'
  | 'neon-cyber'
  | 'hologram-scifi'
  | 'blueprint-cad'
  | 'thermal-ir'
  | 'matrix-ascii'
  | 'pixel-retro'
  | 'lcd-gameboy'
  | 'woodcut-relief'
  | 'risograph-ink'
  | 'sumi-ink-wash'
  | 'ukiyoe-woodblock'
  | 'swiss-editorial'
  | 'art-deco-gold'
  | 'stained-glass'
  | 'one-bit-dither';

export type Studio2DGeometryMode =
  | 'editorial'
  | 'neon-wireframe'
  | 'hologram-mesh'
  | 'blueprint-cad'
  | 'thermal-ir'
  | 'matrix-ascii'
  | 'paper-cutout'
  | 'clay-sculpt'
  | 'watercolor-wash'
  | 'pixel-grid'
  | 'lcd-gameboy'
  | 'toy-brick'
  | 'rubber-hose'
  | 'comic-cel'
  | 'felt-plush'
  | 'crayon-sketch'
  | 'sand-silhouette'
  | 'isometric-facet'
  | 'tin-vintage';

export type StudioMotionFeel =
  | 'smooth-cinema'
  | 'snappy-pop'
  | 'stop-motion-12fps'
  | 'stepped-8bit'
  | 'organic-boil';

export type SemanticMaterialRole =
  | 'skin'
  | 'hair'
  | 'outfit-primary'
  | 'outfit-accent'
  | 'metal'
  | 'wood'
  | 'paper'
  | 'glass'
  | 'sky'
  | 'ground'
  | 'structure'
  | 'foliage'
  | 'screen-bg'
  | 'emissive';

export interface ResolvedStyleMaterial {
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  strokeDasharray: string;
  /** Atributo SVG pronto para aplicar na forma (ex.: fill="..." stroke="..." ...) */
  attrs: string;
  /** Filtro por peça (ex.: sombra física de papel recortado ou brilho neon) */
  partFilterAttr: string;
  /** Cor de destaque especular / rim para o modo volumétrico */
  highlight: string;
  /** Cor de sombra própria */
  shadow: string;
  /** Indica se a peça usa contorno luminoso/vazado em vez de preenchimento opaco tradicional */
  isWireframe: boolean;
}

export interface Studio2DStyleProfile {
  styleId: string;
  styleName: string;
  isStyled: boolean;
  mode: Studio2DShaderMode;
  archetype: Studio2DStyleArchetype;
  geometryMode: Studio2DGeometryMode;
  motionFeel: StudioMotionFeel;

  // Traço, contorno & geometria vetorial
  inkStrokeWidth: number;
  inkStrokeColor: string;
  inkStrokeDasharray: string;
  shapeRendering: 'auto' | 'crispEdges';
  hardCelShading: boolean;
  softSpecularGloss: boolean;
  neonGlow: boolean;
  handDrawnBoil: boolean;
  perPieceDropShadow: boolean;
  zeroInkOutline: boolean;

  // Palco, cards internos, bordas, sombras & tipografia do estilo
  stageBackground: string;
  cardSurfaceBg: string;
  cardSurfaceText: string;
  cardSurfaceAlt: string;
  cardBorderColor: string;
  cardBorderWidth: number;
  cardBorderStyle: 'solid' | 'dashed' | 'double' | 'none';
  cardRadiusPx: number;
  cardShadowStyle: string;
  fontDisplay: string;
  fontBody: string;
  letterSpacing: string;
  textShadow: string;
  stylePrimary: string;
  styleSecondary: string;
  styleAccent: string;
  styleOnPrimary: string;
  textPrimary: string;
  textMuted: string;
  googleFontsUrl: string;

  // Atmosfera & filtros
  cssFilter: string;
  grainOpacity: number;
  halftoneOpacity: number;
  scanlineOpacity: number;
  vignetteStrength: number;
  skyAtmosphereTint: string | null;
  skyAtmosphereOpacity: number;

  quantizeTime: (t: number) => number;
  getArtGroupFilterAttr: (uid: string) => string;
  getSubjectShadowAttr: (uid: string) => string;
  getPartShadowAttr: (uid: string) => string;
  buildSvgDefs: (uid: string, accentHex: string, t?: number) => string;
  buildStageBackdropMarkup: (uid: string, w: number, h: number, t?: number) => string;
  buildOverlayMarkup: (uid: string, w: number, h: number, t?: number) => string;
  resolveMaterial: (
    role: SemanticMaterialRole,
    baseHex: string,
    uid: string,
    brand?: DualChannelBrandTokens | null,
    outlineScale?: number
  ) => ResolvedStyleMaterial;
}

export function quantizeStyleTime(t: number, motionFeel: StudioMotionFeel): number {
  if (!Number.isFinite(t)) return 0;
  switch (motionFeel) {
    case 'stepped-8bit':
      return Math.floor(t * 8) / 8;
    case 'stop-motion-12fps':
      return Math.floor(t * 12) / 12;
    case 'organic-boil':
      return Math.floor(t * 15) / 15;
    case 'snappy-pop':
    case 'smooth-cinema':
    default:
      return t;
  }
}

function classifyArchetype(style?: VisualStyleRecord | null): {
  archetype: Studio2DStyleArchetype;
  geometryMode: Studio2DGeometryMode;
  mode: Studio2DShaderMode;
} {
  if (!style) {
    return {
      archetype: 'editorial-default',
      geometryMode: 'editorial',
      mode: 'editorial-gradient',
    };
  }
  const id = (style.id || '').toLowerCase();
  const mat = (style.surfaceFx?.material || '').toLowerCase();

  if (id === 'woodcut-print' || mat.includes('woodcut')) {
    return { archetype: 'woodcut-relief', geometryMode: 'comic-cel', mode: 'cel-ink' };
  }
  if (id === 'risograph-zine' || mat.includes('risograph')) {
    return { archetype: 'risograph-ink', geometryMode: 'paper-cutout', mode: 'tactile-paper' };
  }
  if (id === 'chinese-ink-wash' || mat.includes('ink-wash')) {
    return { archetype: 'sumi-ink-wash', geometryMode: 'watercolor-wash', mode: 'tactile-paper' };
  }
  if (id === 'ukiyoe-woodblock' || mat.includes('washi')) {
    return { archetype: 'ukiyoe-woodblock', geometryMode: 'comic-cel', mode: 'cel-ink' };
  }
  if (id === 'swiss-editorial' || mat.includes('swiss')) {
    return { archetype: 'swiss-editorial', geometryMode: 'comic-cel', mode: 'cel-ink' };
  }
  if (id === 'art-deco-gold' || mat.includes('gilded')) {
    return { archetype: 'art-deco-gold', geometryMode: 'editorial', mode: 'cel-ink' };
  }
  if (id === 'stained-glass-glow' || mat.includes('stained-glass')) {
    return { archetype: 'stained-glass', geometryMode: 'comic-cel', mode: 'neon-glow' };
  }
  if (id === 'one-bit-dither' || mat.includes('one-bit')) {
    return { archetype: 'one-bit-dither', geometryMode: 'pixel-grid', mode: 'retro-pixel' };
  }
  if (id === 'hologram-scifi' || mat.includes('hologram')) {
    return { archetype: 'hologram-scifi', geometryMode: 'hologram-mesh', mode: 'neon-glow' };
  }
  if (id === 'blueprint-cad' || mat.includes('blueprint')) {
    return { archetype: 'blueprint-cad', geometryMode: 'blueprint-cad', mode: 'cel-ink' };
  }
  if (id === 'thermal-camera' || mat.includes('thermal')) {
    return { archetype: 'thermal-ir', geometryMode: 'thermal-ir', mode: 'neon-glow' };
  }
  if (id === 'matrix-terminal' || mat.includes('matrix')) {
    return { archetype: 'matrix-ascii', geometryMode: 'matrix-ascii', mode: 'retro-pixel' };
  }
  if (id === 'paper-cutout' || mat.includes('paper-cutout')) {
    return { archetype: 'paper-cutout', geometryMode: 'paper-cutout', mode: 'tactile-paper' };
  }
  if (id === 'watercolor-art' || id === 'fairy-tale-anime' || id === 'hand-painted-indie' || mat.includes('watercolor')) {
    return { archetype: 'watercolor-wash', geometryMode: 'watercolor-wash', mode: 'tactile-paper' };
  }
  if (id === 'green-lcd-handheld' || mat.includes('lcd-green')) {
    return { archetype: 'lcd-gameboy', geometryMode: 'lcd-gameboy', mode: 'retro-pixel' };
  }
  if (id === 'pixel-art' || id === 'arcade-tutorial' || id === '8bit-console') {
    return { archetype: 'pixel-retro', geometryMode: 'pixel-grid', mode: 'retro-pixel' };
  }
  if (id === 'neon-line' || mat.includes('neon-wire')) {
    return { archetype: 'neon-cyber', geometryMode: 'neon-wireframe', mode: 'neon-glow' };
  }
  if (id === 'comic-book' || mat.includes('halftone-comic')) {
    return { archetype: 'comic-hq', geometryMode: 'comic-cel', mode: 'cel-ink' };
  }
  if (id === 'rubber-hose' || mat.includes('ink-vintage')) {
    return { archetype: 'rubber-hose-1930', geometryMode: 'rubber-hose', mode: 'cel-ink' };
  }
  if (id === 'crayon-drawing' || mat.includes('wax-crayon')) {
    return { archetype: 'crayon-boil', geometryMode: 'crayon-sketch', mode: 'tactile-paper' };
  }
  if (id === 'needle-felt' || mat.includes('wool-felt')) {
    return { archetype: 'felt-wool', geometryMode: 'felt-plush', mode: 'tactile-paper' };
  }
  if (id === 'sand-animation' || mat.includes('backlit-sand')) {
    return { archetype: 'sand-amber', geometryMode: 'sand-silhouette', mode: 'tactile-paper' };
  }
  if (id === 'claymation' || mat.includes('polymer-clay')) {
    return { archetype: 'clay-sculpt', geometryMode: 'clay-sculpt', mode: 'tactile-paper' };
  }
  if (id === 'tin-toy' || mat.includes('painted-tin')) {
    return { archetype: 'tin-vintage', geometryMode: 'tin-vintage', mode: 'tactile-paper' };
  }
  if (id === 'storybook') {
    return { archetype: 'storybook-gouache', geometryMode: 'paper-cutout', mode: 'tactile-paper' };
  }
  if (id === 'toy-bricks' || mat.includes('abs-plastic')) {
    return { archetype: 'toy-plastic', geometryMode: 'toy-brick', mode: 'cel-ink' };
  }
  if (id === 'voxel-world' || id === 'isometric-strategy' || id === 'retro-low-poly') {
    return { archetype: 'tactical-facet', geometryMode: 'isometric-facet', mode: 'retro-pixel' };
  }
  if (id === 'cel-shaded-3d' || id === 'anime-hd' || id === 'cartoon' || id === 'flat-vector') {
    return { archetype: 'cel-anime', geometryMode: 'comic-cel', mode: 'cel-ink' };
  }
  if (id === 'cinematic-3d' || id === 'nextgen-realistic') {
    return { archetype: 'cinema-pbr', geometryMode: 'editorial', mode: 'editorial-gradient' };
  }
  if (id === 'pixar-3d' || id === '3d-animation') {
    return { archetype: 'pixar-soft', geometryMode: 'clay-sculpt', mode: 'editorial-gradient' };
  }
  return {
    archetype: 'editorial-default',
    geometryMode: 'editorial',
    mode: 'editorial-gradient',
  };
}

function buildAttrs(m: {
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  strokeDasharray: string;
  partFilterAttr: string;
}): string {
  const parts = [`fill="${m.fill}"`];
  if (m.fillOpacity < 0.999) parts.push(`fill-opacity="${m.fillOpacity.toFixed(2)}"`);
  if (m.stroke && m.stroke !== 'none' && m.strokeWidth > 0) {
    parts.push(`stroke="${m.stroke}"`);
    parts.push(`stroke-width="${m.strokeWidth.toFixed(2)}"`);
    if (m.strokeDasharray) parts.push(`stroke-dasharray="${m.strokeDasharray}"`);
    parts.push(`stroke-linejoin="round"`);
    parts.push(`stroke-linecap="round"`);
  } else {
    parts.push(`stroke="none"`);
  }
  if (m.partFilterAttr) parts.push(m.partFilterAttr);
  return parts.join(' ');
}

export function resolveStudio2DStyleProfile(
  style?: VisualStyleRecord | null
): Studio2DStyleProfile {
  const isStyled = Boolean(style && style.id);
  const { archetype, geometryMode, mode } = classifyArchetype(style);
  const motionFeel: StudioMotionFeel = style?.surfaceFx?.motionFeel || 'smooth-cinema';

  const tokens = style?.tokens;
  const fx = style?.surfaceFx;

  const stylePrimary = tokens?.primary || '#71717A';
  const styleSecondary = tokens?.secondary || '#3F3F46';
  const styleAccent = tokens?.accent || '#E4E4E7';
  const styleOnPrimary = tokens?.onPrimary || '#FAFAFA';
  const textPrimary = tokens?.textPrimary || '#FAFAFA';
  const textMuted = tokens?.textMuted || '#A1A1AA';

  const cardSurfaceBg = tokens?.surfaceBg || '#141620';
  const cardSurfaceText = tokens?.surfaceText || '#FAFAFA';
  const cardSurfaceAlt = tokens?.surfaceAlt || '#1E202B';
  const cardBorderColor = tokens?.borderColor || 'rgba(212,212,216,0.34)';
  const cardBorderWidth = Math.max(1, Math.min(4, tokens?.borderWidthPx ?? 1.5));
  const cardBorderStyle = tokens?.borderStyle || 'solid';
  const cardRadiusPx = Math.max(0, Math.min(28, tokens?.radiusPx ?? 16));
  const cardShadowStyle = tokens?.shadowStyle || '0 14px 30px rgba(0,0,0,0.45)';
  const fontDisplay = tokens?.fontDisplay || "'Plus Jakarta Sans', system-ui, sans-serif";
  const fontBody = tokens?.fontBody || fontDisplay;
  const letterSpacing = tokens?.letterSpacing || '-0.02em';
  const textShadow = tokens?.textShadow || 'none';
  const stageBackground =
    tokens?.canvasBg || 'radial-gradient(circle at 50% 40%, #27272A 0%, #09090B 82%)';

  let inkStrokeWidth = 1.1;
  let inkStrokeColor = 'rgba(15, 17, 23, 0.36)';
  let inkStrokeDasharray = '';
  let shapeRendering: 'auto' | 'crispEdges' = 'auto';
  let hardCelShading = false;
  let softSpecularGloss = false;
  let neonGlow = false;
  let handDrawnBoil = false;
  let perPieceDropShadow = false;
  let zeroInkOutline = false;
  let halftoneOpacity = 0;
  let scanlineOpacity = 0;
  let grainOpacity = fx?.grainOpacity ?? 0.03;
  let vignetteStrength = fx?.vignetteStrength ?? 0.16;
  let skyAtmosphereTint: string | null = null;
  let skyAtmosphereOpacity = 0;
  const cssFilter = fx?.cssFilter && fx.cssFilter !== 'none' ? fx.cssFilter : 'none';

  switch (archetype) {
    case 'hologram-scifi':
      inkStrokeWidth = 2.0;
      inkStrokeColor = '#22F3FF';
      neonGlow = true;
      scanlineOpacity = 0.24;
      vignetteStrength = 0.36;
      skyAtmosphereTint = '#021524';
      skyAtmosphereOpacity = 0.52;
      break;

    case 'neon-cyber':
      inkStrokeWidth = 2.6;
      inkStrokeColor = '#FF2A9D';
      neonGlow = true;
      scanlineOpacity = 0.14;
      vignetteStrength = 0.42;
      skyAtmosphereTint = '#090317';
      skyAtmosphereOpacity = 0.58;
      break;

    case 'blueprint-cad':
      inkStrokeWidth = 1.8;
      inkStrokeColor = '#E8F4FF';
      vignetteStrength = 0.22;
      grainOpacity = 0.07;
      skyAtmosphereTint = '#0A3573';
      skyAtmosphereOpacity = 0.65;
      break;

    case 'thermal-ir':
      inkStrokeWidth = 0;
      inkStrokeColor = 'none';
      zeroInkOutline = true;
      neonGlow = true;
      vignetteStrength = 0.34;
      grainOpacity = 0.08;
      skyAtmosphereTint = '#170436';
      skyAtmosphereOpacity = 0.55;
      break;

    case 'matrix-ascii':
      inkStrokeWidth = 1.9;
      inkStrokeColor = '#00FF41';
      neonGlow = true;
      shapeRendering = 'crispEdges';
      scanlineOpacity = 0.26;
      vignetteStrength = 0.46;
      skyAtmosphereTint = '#010A03';
      skyAtmosphereOpacity = 0.65;
      break;

    case 'paper-cutout':
      inkStrokeWidth = 0.8;
      inkStrokeColor = 'rgba(255,253,245,0.48)';
      zeroInkOutline = true;
      perPieceDropShadow = true;
      grainOpacity = 0.2;
      skyAtmosphereTint = '#EDE1CC';
      skyAtmosphereOpacity = 0.26;
      break;

    case 'watercolor-wash':
      inkStrokeWidth = 1.45;
      inkStrokeColor = '#5C402D';
      handDrawnBoil = true;
      grainOpacity = 0.22;
      skyAtmosphereTint = '#F8F1E3';
      skyAtmosphereOpacity = 0.3;
      break;

    case 'clay-sculpt':
      inkStrokeWidth = 0;
      inkStrokeColor = 'none';
      zeroInkOutline = true;
      softSpecularGloss = true;
      grainOpacity = 0.12;
      skyAtmosphereTint = '#FFF3D6';
      skyAtmosphereOpacity = 0.16;
      break;

    case 'pixar-soft':
      inkStrokeWidth = 0;
      inkStrokeColor = 'none';
      zeroInkOutline = true;
      softSpecularGloss = true;
      skyAtmosphereTint = stylePrimary;
      skyAtmosphereOpacity = 0.12;
      break;

    case 'cinema-pbr':
      inkStrokeWidth = 0.85;
      inkStrokeColor = 'rgba(56,189,248,0.28)';
      softSpecularGloss = true;
      grainOpacity = Math.max(grainOpacity, 0.1);
      vignetteStrength = Math.max(vignetteStrength, 0.44);
      skyAtmosphereTint = '#061322';
      skyAtmosphereOpacity = 0.28;
      break;

    case 'toy-plastic':
      inkStrokeWidth = 2.2;
      inkStrokeColor = '#0F172A';
      softSpecularGloss = true;
      hardCelShading = true;
      skyAtmosphereTint = '#1D4ED8';
      skyAtmosphereOpacity = 0.16;
      break;

    case 'tactical-facet':
      inkStrokeWidth = 1.4;
      inkStrokeColor = style?.id === 'isometric-strategy' ? 'rgba(255,255,255,0.42)' : style?.tokens.borderColor || '#38BDF8';
      shapeRendering = style?.id === 'isometric-strategy' ? 'auto' : 'crispEdges';
      hardCelShading = true;
      scanlineOpacity = style?.id === 'retro-low-poly' ? 0.14 : 0.04;
      skyAtmosphereTint = style?.id === 'retro-low-poly' ? '#581C87' : '#0F172A';
      skyAtmosphereOpacity = 0.22;
      break;

    case 'cel-anime':
      inkStrokeWidth = style?.id === 'flat-vector' ? 0.8 : 2.8;
      inkStrokeColor = style?.id === 'flat-vector' ? 'rgba(15,23,42,0.28)' : '#09090B';
      hardCelShading = true;
      skyAtmosphereTint = style?.id === 'cartoon' ? '#38BDF8' : stylePrimary;
      skyAtmosphereOpacity = style?.id === 'flat-vector' ? 0.08 : 0.16;
      break;

    case 'comic-hq':
      inkStrokeWidth = 3.4;
      inkStrokeColor = '#09090B';
      hardCelShading = true;
      halftoneOpacity = 0.24;
      skyAtmosphereTint = '#FDE047';
      skyAtmosphereOpacity = 0.22;
      break;

    case 'crayon-boil':
      inkStrokeWidth = 3.1;
      inkStrokeColor = '#7C2D12';
      inkStrokeDasharray = '9 2 4 1.6';
      handDrawnBoil = true;
      grainOpacity = 0.2;
      skyAtmosphereTint = '#FFFBEB';
      skyAtmosphereOpacity = 0.34;
      break;

    case 'felt-wool':
      inkStrokeWidth = 2.2;
      inkStrokeColor = '#FCE7F3';
      inkStrokeDasharray = '4.5 3.5';
      perPieceDropShadow = true;
      grainOpacity = 0.24;
      skyAtmosphereTint = '#FDF2F8';
      skyAtmosphereOpacity = 0.24;
      break;

    case 'tin-vintage':
      inkStrokeWidth = 2.2;
      inkStrokeColor = '#451A03';
      softSpecularGloss = true;
      grainOpacity = 0.14;
      skyAtmosphereTint = '#FEF3C7';
      skyAtmosphereOpacity = 0.18;
      break;

    case 'storybook-gouache':
      inkStrokeWidth = 1.6;
      inkStrokeColor = '#5C3A21';
      perPieceDropShadow = true;
      grainOpacity = Math.max(grainOpacity, 0.16);
      skyAtmosphereTint = '#FDF6E3';
      skyAtmosphereOpacity = 0.24;
      break;

    case 'sand-amber':
      inkStrokeWidth = 1.2;
      inkStrokeColor = '#2E1403';
      grainOpacity = 0.28;
      vignetteStrength = 0.44;
      skyAtmosphereTint = '#F59E0B';
      skyAtmosphereOpacity = 0.42;
      break;

    case 'rubber-hose-1930':
      inkStrokeWidth = 3.4;
      inkStrokeColor = '#181410';
      hardCelShading = true;
      handDrawnBoil = true;
      grainOpacity = 0.24;
      vignetteStrength = 0.38;
      skyAtmosphereTint = '#E8DAB8';
      skyAtmosphereOpacity = 0.36;
      break;

    case 'pixel-retro':
      inkStrokeWidth = 2.0;
      inkStrokeColor = style?.id === 'arcade-tutorial' ? '#EC4899' : '#09090B';
      shapeRendering = 'crispEdges';
      hardCelShading = true;
      scanlineOpacity = 0.2;
      vignetteStrength = Math.max(vignetteStrength, 0.26);
      skyAtmosphereTint = style?.id === '8bit-console' ? '#1D4ED8' : '#18082E';
      skyAtmosphereOpacity = 0.24;
      break;

    case 'lcd-gameboy':
      inkStrokeWidth = 2.2;
      inkStrokeColor = '#0F380F';
      shapeRendering = 'crispEdges';
      hardCelShading = true;
      scanlineOpacity = 0.24;
      grainOpacity = 0.1;
      vignetteStrength = 0.16;
      skyAtmosphereTint = '#9BBC0F';
      skyAtmosphereOpacity = 0.36;
      break;

    case 'editorial-default':
    default:
      break;
  }

  const resolveMaterial = (
    role: SemanticMaterialRole,
    baseHex: string,
    uid: string,
    brand?: DualChannelBrandTokens | null,
    outlineScale = 1
  ): ResolvedStyleMaterial => {
    const sw = (w: number) => Math.max(0, w * outlineScale);
    const primaryCol = brand?.primary || stylePrimary;
    const accentCol = brand?.accent || styleAccent;
    const partShadow = perPieceDropShadow ? `filter="url(#${uid}-papershadow)"` : '';

    // 1. NEON CYBERPUNK (Panel #2 do vídeo): vidro preto vazado + tubo neon duplo magenta/ciano!
    if (archetype === 'neon-cyber') {
      const neonStroke =
        role === 'skin' || role === 'hair'
          ? '#FF2A9D'
          : role === 'outfit-accent' || role === 'emissive' || role === 'glass'
            ? '#00F0FF'
            : role === 'outfit-primary'
              ? '#D946EF'
              : role === 'wood' || role === 'ground' || role === 'structure'
                ? '#38BDF8'
                : '#F472B6';
      const fill =
        role === 'emissive'
          ? '#00F0FF'
          : role === 'sky'
            ? '#05020E'
            : role === 'ground' || role === 'structure'
              ? '#090418'
              : '#0D051F';
      const m = {
        fill,
        fillOpacity: role === 'emissive' ? 0.95 : role === 'glass' ? 0.28 : 0.88,
        stroke: neonStroke,
        strokeWidth: sw(role === 'structure' || role === 'ground' ? 1.8 : 2.7),
        strokeDasharray: '',
        partFilterAttr: `filter="url(#${uid}-neontube)"`,
        highlight: '#FFFFFF',
        shadow: '#05010D',
        isWireframe: true,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 2. HOLOGRAMA SCI-FI (Panel #1 do vídeo): malha ciano translúcida + contorno luminoso ciano!
    if (archetype === 'hologram-scifi') {
      const isHot = role === 'emissive' || role === 'outfit-accent';
      const fill =
        role === 'sky'
          ? '#020B14'
          : isHot
            ? '#67E8F9'
            : role === 'skin' || role === 'outfit-primary' || role === 'metal'
              ? `url(#${uid}-holomesh)`
              : 'rgba(6, 56, 78, 0.32)';
      const m = {
        fill,
        fillOpacity: isHot ? 0.92 : role === 'sky' ? 1 : 0.85,
        stroke: isHot ? '#ECFEFF' : '#22F3FF',
        strokeWidth: sw(role === 'structure' ? 1.4 : 2.1),
        strokeDasharray: role === 'structure' ? '6 3' : '',
        partFilterAttr: `filter="url(#${uid}-neontube)"`,
        highlight: '#ECFEFF',
        shadow: '#042538',
        isWireframe: true,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 3. PLANO AZUL / BLUEPRINT CAD (Panel #5 do vídeo): preenchimento cianótipo + linha técnica branca pura!
    if (archetype === 'blueprint-cad') {
      const fill =
        role === 'sky'
          ? '#0A3573'
          : role === 'skin' || role === 'outfit-primary'
            ? '#134B99'
            : role === 'hair' || role === 'structure' || role === 'ground'
              ? '#0C3B7E'
              : role === 'emissive' || role === 'outfit-accent'
                ? '#1E60B8'
                : 'rgba(18, 72, 148, 0.55)';
      const m = {
        fill,
        fillOpacity: role === 'sky' ? 1 : 0.84,
        stroke: '#E8F4FF',
        strokeWidth: sw(role === 'structure' ? 1.3 : 1.9),
        strokeDasharray: role === 'glass' ? '4 3' : '',
        partFilterAttr: '',
        highlight: '#FFFFFF',
        shadow: '#072654',
        isWireframe: true,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 4. CÂMERA TÉRMICA IR (Panel #6 do vídeo): corpo vivo em calor amarelo-laranja-branco; fundo em violeta frio!
    if (archetype === 'thermal-ir') {
      const fill =
        role === 'skin'
          ? `url(#${uid}-thermal-hot)`
          : role === 'hair' || role === 'outfit-accent' || role === 'emissive'
            ? `url(#${uid}-thermal-warm)`
            : role === 'outfit-primary'
              ? `url(#${uid}-thermal-mid)`
              : role === 'sky'
                ? '#12032B'
                : '#2C0754';
      const m = {
        fill,
        fillOpacity: 1,
        stroke: role === 'skin' || role === 'emissive' ? '#FFF799' : '#6B1391',
        strokeWidth: sw(role === 'skin' ? 1.2 : 0.8),
        strokeDasharray: '',
        partFilterAttr: role === 'skin' || role === 'emissive' ? `filter="url(#${uid}-thermalglow)"` : '',
        highlight: '#FFFFFF',
        shadow: '#160434',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 5. MATRIX / TERMINAL ASCII (Panel #8 do vídeo): grade de pontos verde fósforo #00FF41 sobre preto!
    if (archetype === 'matrix-ascii') {
      const fill =
        role === 'sky'
          ? '#010803'
          : role === 'emissive'
            ? '#86EFAC'
            : role === 'skin' || role === 'outfit-primary' || role === 'metal'
              ? `url(#${uid}-matrixfill)`
              : '#031C0A';
      const m = {
        fill,
        fillOpacity: role === 'sky' ? 1 : 0.94,
        stroke: role === 'emissive' ? '#DCFCE7' : '#00FF41',
        strokeWidth: sw(role === 'structure' ? 1.4 : 2.0),
        strokeDasharray: '',
        partFilterAttr: `filter="url(#${uid}-neontube)"`,
        highlight: '#BBF7D0',
        shadow: '#011205',
        isWireframe: true,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 6. PAPEL RECORTADO (Panel #3 do vídeo): ZERO contorno preto, sombra projetada física em CADA PEÇA!
    if (archetype === 'paper-cutout' || archetype === 'storybook-gouache') {
      const m = {
        fill: baseHex,
        fillOpacity: 1,
        stroke: archetype === 'paper-cutout' ? 'rgba(255,253,245,0.55)' : '#5C3A21',
        strokeWidth: sw(archetype === 'paper-cutout' ? 0.9 : 1.5),
        strokeDasharray: '',
        partFilterAttr: `filter="url(#${uid}-papershadow)"`,
        highlight: shadeHex(baseHex, 18),
        shadow: shadeHex(baseHex, -20),
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 7. PLASTILINA / CLAYMATION & PIXAR 3D (Panel #10 do vídeo): ZERO contorno preto + volume 3D macio!
    if (archetype === 'clay-sculpt' || archetype === 'pixar-soft') {
      const m = {
        fill: baseHex,
        fillOpacity: 1,
        stroke: 'none',
        strokeWidth: 0,
        strokeDasharray: '',
        partFilterAttr: `filter="url(#${uid}-clay3d)"`,
        highlight: shadeHex(baseHex, 30),
        shadow: shadeHex(baseHex, -26),
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8. AQUARELA (Panel #9 do vídeo): aguada translúcida + contorno fino sépia de caneta tinteiro!
    if (archetype === 'watercolor-wash') {
      const m = {
        fill: baseHex,
        fillOpacity: role === 'sky' ? 0.55 : 0.78,
        stroke: '#5C402D',
        strokeWidth: sw(1.45),
        strokeDasharray: '',
        partFilterAttr: `filter="url(#${uid}-wash)"`,
        highlight: shadeHex(baseHex, 24),
        shadow: shadeHex(baseHex, -18),
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.1 XILOGRAVURA (Woodcut Print): tinta preta densa + pele papel creme + corte branco + 1 cor cobre queimada
    if (archetype === 'woodcut-relief') {
      const isAccent = role === 'outfit-accent' || role === 'emissive';
      const isLight = role === 'skin' || role === 'paper';
      const fill = isAccent ? '#C84B24' : isLight ? '#F5EFE3' : '#161311';
      const stroke = isLight ? '#161311' : '#F5EFE3';
      const m = {
        fill,
        fillOpacity: 1,
        stroke,
        strokeWidth: sw(2.3),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#F5EFE3',
        shadow: '#0D0B0A',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.2 RISOGRAFIA & ZINE: 2 tintas chapadas vibrantes (coral + azul cobalto) com transparência multiply
    if (archetype === 'risograph-ink') {
      const isCoral = role === 'outfit-accent' || role === 'emissive' || role === 'hair';
      const isPaper = role === 'skin' || role === 'paper';
      const fill = isCoral ? '#FF4B6E' : isPaper ? '#FFF6E8' : '#1D4ED8';
      const m = {
        fill,
        fillOpacity: isPaper ? 0.96 : 0.86,
        stroke: '#1E3A8A',
        strokeWidth: sw(2.0),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#FFE4E6',
        shadow: '#172554',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.3 NANQUIM & PAPEL DE ARROZ (Sumi-e): tons de tinta preta diluída + único selo carmim
    if (archetype === 'sumi-ink-wash') {
      const isSeal = role === 'outfit-accent' || role === 'emissive';
      const isPaper = role === 'skin' || role === 'paper';
      const fill = isSeal ? '#B91C1C' : isPaper ? '#F5F1E8' : role === 'hair' || role === 'structure' ? '#18181B' : '#3F3F46';
      const m = {
        fill,
        fillOpacity: isPaper ? 0.95 : 0.82,
        stroke: '#18181B',
        strokeWidth: sw(1.8),
        strokeDasharray: '',
        partFilterAttr: `filter="url(#${uid}-wash)"`,
        highlight: '#F5F1E8',
        shadow: '#09090B',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.4 UKIYO-E: pigmentos minerais (azul da Prússia, vermelhão, ocre, papel washi) + contorno de pincel índigo
    if (archetype === 'ukiyoe-woodblock') {
      const fill =
        role === 'skin' || role === 'paper'
          ? '#F2E7D3'
          : role === 'outfit-accent' || role === 'emissive'
            ? '#C84B31'
            : role === 'metal' || role === 'wood'
              ? '#D97706'
              : '#1E4E79';
      const m = {
        fill,
        fillOpacity: 0.96,
        stroke: '#1E293B',
        strokeWidth: sw(2.2),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#FEF3C7',
        shadow: '#0F172A',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.5 DESIGN SUÍÇO MODERNISTA: preto absoluto, branco nítido e vermelho sinalização
    if (archetype === 'swiss-editorial') {
      const fill =
        role === 'outfit-accent' || role === 'emissive'
          ? '#E11D48'
          : role === 'skin' || role === 'paper' || role === 'glass'
            ? '#FFFFFF'
            : role === 'outfit-primary'
              ? '#2563EB'
              : '#0A0A0A';
      const m = {
        fill,
        fillOpacity: 1,
        stroke: '#0A0A0A',
        strokeWidth: sw(2.4),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#FFFFFF',
        shadow: '#000000',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.6 ART DÉCO ÔNIX & OURO: superfícies escuras ônix com filetes dourados luminosos
    if (archetype === 'art-deco-gold') {
      const isGold = role === 'outfit-accent' || role === 'emissive' || role === 'metal';
      const fill = isGold ? '#D4AF37' : role === 'skin' ? '#E8D5B7' : '#12100C';
      const m = {
        fill,
        fillOpacity: 1,
        stroke: '#D4AF37',
        strokeWidth: sw(2.2),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#F5E1A4',
        shadow: '#090806',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.7 VITRAL RETROILUMINADO: facetas translúcidas em cores de joia separadas por chumbo preto grosso
    if (archetype === 'stained-glass') {
      const fill =
        role === 'skin' || role === 'paper'
          ? '#FDE68A'
          : role === 'outfit-primary'
            ? '#2563EB'
            : role === 'outfit-accent' || role === 'emissive'
              ? '#F59E0B'
              : role === 'hair'
                ? '#EC4899'
                : '#10B981';
      const m = {
        fill,
        fillOpacity: 0.9,
        stroke: '#09090B',
        strokeWidth: sw(3.4),
        strokeDasharray: '',
        partFilterAttr: `filter="url(#${uid}-neontube)"`,
        highlight: '#FFFBEB',
        shadow: '#09090B',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 8.8 1-BIT DITHER: contraste absoluto preto e branco off-white com contorno nítido
    if (archetype === 'one-bit-dither') {
      const isLight = role === 'skin' || role === 'paper' || role === 'emissive' || role === 'outfit-accent';
      const fill = isLight ? '#F4F4F0' : '#09090B';
      const m = {
        fill,
        fillOpacity: 1,
        stroke: isLight ? '#09090B' : '#F4F4F0',
        strokeWidth: sw(2.2),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#FFFFFF',
        shadow: '#000000',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 9. NEEDLE FELT: feltro de lã com costura pespontada + sombra fofa por peça
    if (archetype === 'felt-wool') {
      const m = {
        fill: baseHex,
        fillOpacity: 1,
        stroke: role === 'paper' || role === 'skin' ? '#9D174D' : '#FCE7F3',
        strokeWidth: sw(1.9),
        strokeDasharray: '4.5 3.2',
        partFilterAttr: `filter="url(#${uid}-papershadow)"`,
        highlight: shadeHex(baseHex, 16),
        shadow: shadeHex(baseHex, -18),
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 10. CRAYON DRAWING: cera rabiscada + traço manual espesso irregular
    if (archetype === 'crayon-boil') {
      const m = {
        fill: baseHex,
        fillOpacity: 0.88,
        stroke: '#7C2D12',
        strokeWidth: sw(2.8),
        strokeDasharray: '10 2 5 1.8',
        partFilterAttr: '',
        highlight: shadeHex(baseHex, 20),
        shadow: shadeHex(baseHex, -16),
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 11. SAND ANIMATION: silhuetas de areia escura/âmbar sobre mesa de luz
    if (archetype === 'sand-amber') {
      const sandFill =
        role === 'sky'
          ? '#FDE68A'
          : role === 'emissive' || role === 'paper'
            ? '#FEF3C7'
            : role === 'skin' || role === 'outfit-accent'
              ? '#B45309'
              : role === 'outfit-primary'
                ? '#78350F'
                : '#3B1A06';
      const m = {
        fill: sandFill,
        fillOpacity: 0.94,
        stroke: '#240E02',
        strokeWidth: sw(1.1),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#FDE68A',
        shadow: '#1C0A01',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 12. RUBBER HOSE 1930: sépia/creme/tinta preta autêntica dos anos 30
    if (archetype === 'rubber-hose-1930') {
      const fill1930 =
        role === 'skin' || role === 'paper'
          ? '#F5EBD6'
          : role === 'hair' || role === 'outfit-primary' || role === 'ground'
            ? '#1E1B18'
            : role === 'outfit-accent' || role === 'emissive'
              ? '#D9C5A0'
              : '#3A332B';
      const m = {
        fill: fill1930,
        fillOpacity: 1,
        stroke: '#14110E',
        strokeWidth: sw(3.2),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#FFFBF0',
        shadow: '#14110E',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 13. GREEN LCD GAME BOY: estritamente os 4 tons oficiais de verde oliva
    if (archetype === 'lcd-gameboy') {
      const lcdFill =
        role === 'sky' || role === 'paper'
          ? '#9BBC0F'
          : role === 'skin' || role === 'outfit-accent' || role === 'emissive'
            ? '#8BAC0F'
            : role === 'outfit-primary' || role === 'wood' || role === 'structure'
              ? '#306230'
              : '#0F380F';
      const m = {
        fill: lcdFill,
        fillOpacity: 1,
        stroke: '#0F380F',
        strokeWidth: sw(2.0),
        strokeDasharray: '',
        partFilterAttr: '',
        highlight: '#9BBC0F',
        shadow: '#0F380F',
        isWireframe: false,
      };
      return { ...m, attrs: buildAttrs(m) };
    }

    // 14. COMIC HQ / ANIME HD / CARTOON / TOY BRICKS / PIXEL RETRO / EDITORIAL
    const m = {
      fill:
        role === 'outfit-primary'
          ? primaryCol
          : role === 'outfit-accent'
            ? accentCol
            : baseHex,
      fillOpacity: 1,
      stroke: inkStrokeColor,
      strokeWidth: sw(inkStrokeWidth),
      strokeDasharray: inkStrokeDasharray,
      partFilterAttr: partShadow,
      highlight: shadeHex(baseHex, 22),
      shadow: shadeHex(baseHex, -22),
      isWireframe: false,
    };
    return { ...m, attrs: buildAttrs(m) };
  };

  return {
    styleId: style?.id || 'default',
    styleName: style?.name || 'Estúdio Neutro',
    isStyled,
    mode,
    archetype,
    geometryMode,
    motionFeel,
    inkStrokeWidth,
    inkStrokeColor,
    inkStrokeDasharray,
    shapeRendering,
    hardCelShading,
    softSpecularGloss,
    neonGlow,
    handDrawnBoil,
    perPieceDropShadow,
    zeroInkOutline,
    stageBackground,
    cardSurfaceBg,
    cardSurfaceText,
    cardSurfaceAlt,
    cardBorderColor,
    cardBorderWidth,
    cardBorderStyle,
    cardRadiusPx,
    cardShadowStyle,
    fontDisplay,
    fontBody,
    letterSpacing,
    textShadow,
    stylePrimary,
    styleSecondary,
    styleAccent,
    styleOnPrimary,
    textPrimary,
    textMuted,
    googleFontsUrl: style?.googleFontsUrl || '',
    cssFilter,
    grainOpacity,
    halftoneOpacity,
    scanlineOpacity,
    vignetteStrength,
    skyAtmosphereTint,
    skyAtmosphereOpacity,

    quantizeTime: (t: number) => quantizeStyleTime(t, motionFeel),

    getArtGroupFilterAttr: (uid: string) => {
      if (archetype === 'lcd-gameboy') return `filter="url(#${uid}-lcd)"`;
      if (archetype === 'rubber-hose-1930') return `filter="url(#${uid}-sepia-boil)"`;
      if (archetype === 'sand-amber') return `filter="url(#${uid}-sand)"`;
      if (archetype === 'crayon-boil') return `filter="url(#${uid}-boil)"`;
      if (archetype === 'watercolor-wash') return `filter="url(#${uid}-wash)"`;
      if (neonGlow) return `filter="url(#${uid}-glow)"`;
      return '';
    },

    getSubjectShadowAttr: (uid: string) => {
      if (archetype === 'comic-hq' || archetype === 'cel-anime' || archetype === 'toy-plastic') {
        return `filter="url(#${uid}-hardshadow)"`;
      }
      if (archetype === 'paper-cutout' || archetype === 'felt-wool' || archetype === 'storybook-gouache') {
        return `filter="url(#${uid}-papershadow)"`;
      }
      if (archetype === 'clay-sculpt' || archetype === 'pixar-soft') {
        return `filter="url(#${uid}-clay3d)"`;
      }
      if (neonGlow) return `filter="url(#${uid}-glow)"`;
      return `filter="url(#${uid}-softshadow)"`;
    },

    getPartShadowAttr: (uid: string) => {
      if (perPieceDropShadow) return `filter="url(#${uid}-papershadow)"`;
      if (archetype === 'clay-sculpt') return `filter="url(#${uid}-clay3d)"`;
      return '';
    },

    resolveMaterial,

    buildSvgDefs: (uid: string, accentHex: string, t = 0) => {
      const parts: string[] = [];
      const boilSeed = (Math.floor(Math.abs(t) * 10) % 4) + 1;

      parts.push(`
        <filter id="${uid}-softshadow" x="-22%" y="-22%" width="144%" height="144%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000000" flood-opacity="0.34"/>
        </filter>
        <filter id="${uid}-hardshadow" x="-20%" y="-20%" width="145%" height="145%">
          <feDropShadow dx="5" dy="5" stdDeviation="0" flood-color="#09090B" flood-opacity="0.88"/>
        </filter>
        <filter id="${uid}-papershadow" x="-24%" y="-24%" width="152%" height="156%">
          <feDropShadow dx="2.5" dy="5.5" stdDeviation="3.4" flood-color="#3E2712" flood-opacity="0.34"/>
        </filter>
        <filter id="${uid}-clay3d" x="-20%" y="-20%" width="144%" height="144%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" flood-color="#2D1606" flood-opacity="0.32"/>
        </filter>
      `);

      if (neonGlow || archetype === 'neon-cyber' || archetype === 'hologram-scifi' || archetype === 'matrix-ascii') {
        parts.push(`
          <filter id="${uid}-glow" x="-32%" y="-32%" width="164%" height="164%">
            <feGaussianBlur stdDeviation="3.8" result="b1"/>
            <feGaussianBlur stdDeviation="8.5" result="b2"/>
            <feMerge>
              <feMergeNode in="b2"/>
              <feMergeNode in="b1"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
          <filter id="${uid}-neontube" x="-28%" y="-28%" width="156%" height="156%">
            <feGaussianBlur stdDeviation="2.6" result="nb"/>
            <feMerge>
              <feMergeNode in="nb"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        `);
      }

      if (archetype === 'hologram-scifi') {
        parts.push(`
          <pattern id="${uid}-holomesh" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="rgba(6, 72, 98, 0.36)"/>
            <path d="M 8 0 L 0 0 0 8" fill="none" stroke="#22F3FF" stroke-width="0.65" opacity="0.45"/>
            <line x1="0" y1="4" x2="8" y2="4" stroke="#67E8F9" stroke-width="0.5" opacity="0.38"/>
          </pattern>
        `);
      }

      if (archetype === 'blueprint-cad') {
        parts.push(`
          <pattern id="${uid}-bpgrid" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#E8F4FF" stroke-width="0.5" opacity="0.22"/>
            <path d="M 8 0 L 8 16 M 0 8 L 16 8" fill="none" stroke="#93C5FD" stroke-width="0.35" opacity="0.14"/>
          </pattern>
        `);
      }

      if (archetype === 'thermal-ir') {
        parts.push(`
          <radialGradient id="${uid}-thermal-hot" cx="48%" cy="44%" r="62%">
            <stop offset="0%" stop-color="#FFFDF0"/>
            <stop offset="32%" stop-color="#FFF066"/>
            <stop offset="68%" stop-color="#FF7A00"/>
            <stop offset="100%" stop-color="#D91E73"/>
          </radialGradient>
          <linearGradient id="${uid}-thermal-warm" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FF9E00"/>
            <stop offset="60%" stop-color="#E11D74"/>
            <stop offset="100%" stop-color="#6B0F7A"/>
          </linearGradient>
          <linearGradient id="${uid}-thermal-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FF6B00"/>
            <stop offset="55%" stop-color="#C81D77"/>
            <stop offset="100%" stop-color="#4B0C7A"/>
          </linearGradient>
          <linearGradient id="${uid}-thermal-bar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFDF0"/>
            <stop offset="25%" stop-color="#FFE600"/>
            <stop offset="55%" stop-color="#FF6A00"/>
            <stop offset="80%" stop-color="#C81D77"/>
            <stop offset="100%" stop-color="#1E0542"/>
          </linearGradient>
          <filter id="${uid}-thermalglow" x="-26%" y="-26%" width="152%" height="152%">
            <feGaussianBlur stdDeviation="4" result="tg"/>
            <feMerge>
              <feMergeNode in="tg"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        `);
      }

      if (archetype === 'matrix-ascii') {
        parts.push(`
          <pattern id="${uid}-matrixfill" width="7" height="7" patternUnits="userSpaceOnUse">
            <rect width="7" height="7" fill="#021407"/>
            <rect x="1" y="1" width="2.2" height="2.2" fill="#00FF41" opacity="0.72"/>
            <rect x="4" y="4" width="2" height="2" fill="#4ADE80" opacity="0.48"/>
            <rect x="4" y="1" width="1.5" height="1.5" fill="#15803D" opacity="0.65"/>
          </pattern>
        `);
      }

      if (archetype === 'watercolor-wash') {
        parts.push(`
          <filter id="${uid}-wash" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.036" numOctaves="3" seed="${boilSeed}" result="wn"/>
            <feDisplacementMap in="SourceGraphic" in2="wn" scale="3.4" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        `);
      }

      if (handDrawnBoil && archetype !== 'rubber-hose-1930' && archetype !== 'watercolor-wash') {
        const scale = archetype === 'crayon-boil' ? 3.8 : 2.1;
        parts.push(`
          <filter id="${uid}-boil" x="-8%" y="-8%" width="116%" height="116%">
            <feTurbulence type="fractalNoise" baseFrequency="0.038" numOctaves="2" seed="${boilSeed}" result="noise"/>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        `);
      }

      if (archetype === 'rubber-hose-1930') {
        parts.push(`
          <filter id="${uid}-sepia-boil" x="-8%" y="-8%" width="116%" height="116%">
            <feColorMatrix type="matrix" values="
              0.39 0.72 0.16 0 0.02
              0.33 0.62 0.14 0 0.01
              0.24 0.45 0.11 0 -0.02
              0    0    0    1 0" result="sep"/>
            <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="2" seed="${boilSeed}" result="noise"/>
            <feDisplacementMap in="sep" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        `);
      }

      if (archetype === 'sand-amber') {
        parts.push(`
          <filter id="${uid}-sand" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="2" result="sn"/>
            <feDisplacementMap in="SourceGraphic" in2="sn" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        `);
      }

      if (archetype === 'lcd-gameboy') {
        parts.push(`
          <filter id="${uid}-lcd" x="-4%" y="-4%" width="108%" height="108%">
            <feColorMatrix type="matrix" values="
              0.20 0.38 0.08 0 0.06
              0.26 0.48 0.10 0 0.16
              0.04 0.08 0.02 0 0.03
              0    0    0    1 0"/>
          </filter>
        `);
      }

      if (halftoneOpacity > 0) {
        parts.push(`
          <pattern id="${uid}-halftone" width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="2.5" cy="2.5" r="1.6" fill="#09090B" opacity="0.48"/>
            <circle cx="6.5" cy="6.5" r="1.1" fill="${accentHex}" opacity="0.38"/>
          </pattern>
        `);
      }

      if (scanlineOpacity > 0) {
        parts.push(`
          <pattern id="${uid}-scanlines" width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="1.5" fill="#000000" opacity="0.5"/>
            ${archetype === 'lcd-gameboy' ? `<rect width="1" height="4" fill="#0F380F" opacity="0.32"/>` : ''}
          </pattern>
        `);
      }

      if (archetype === 'tactical-facet') {
        parts.push(`
          <pattern id="${uid}-isogrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${styleAccent}" stroke-width="0.7" opacity="0.24"/>
          </pattern>
        `);
      }

      if (archetype === 'toy-plastic') {
        parts.push(`
          <pattern id="${uid}-studs" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="11" cy="11" r="5" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
          </pattern>
        `);
      }

      if (grainOpacity > 0.05) {
        parts.push(`
          <filter id="${uid}-grain">
            <feTurbulence type="fractalNoise" baseFrequency="${archetype === 'sand-amber' ? '0.92' : '0.78'}" numOctaves="2" stitchTiles="stitch"/>
            <feColorMatrix type="saturate" values="0"/>
          </filter>
        `);
      }

      parts.push(`
        <radialGradient id="${uid}-vignette" cx="50%" cy="46%" r="66%">
          <stop offset="52%" stop-color="rgba(0,0,0,0)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,${Math.min(0.68, vignetteStrength * 1.25).toFixed(2)})"/>
        </radialGradient>
      `);

      return parts.join('\n');
    },

    /**
     * Constrói o palco nativo de fundo de cada estilo (usado em Personagens/Objetos standalone e Showcases animados!)
     */
    buildStageBackdropMarkup: (uid: string, w: number, h: number, t = 0) => {
      if (!isStyled) return '';

      if (archetype === 'hologram-scifi') {
        const pulse = (0.35 + 0.25 * Math.sin(t * 3)).toFixed(2);
        return `
          <rect width="${w}" height="${h}" fill="#020C14"/>
          <polygon points="${w * 0.14},${h * 0.92} ${w * 0.5},${h * 0.12} ${w * 0.86},${h * 0.92}" fill="rgba(34,243,255,0.08)"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.9}" rx="${w * 0.36}" ry="${h * 0.04}" fill="rgba(34,243,255,0.22)" stroke="#22F3FF" stroke-width="1.6"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.9}" rx="${w * 0.22}" ry="${h * 0.022}" fill="none" stroke="#67E8F9" stroke-width="1.2" opacity="${pulse}"/>
          <path d="M 14 26 L 14 14 L 28 14 M ${w - 28} 14 L ${w - 14} 14 L ${w - 14} 26 M 14 ${h - 26} L 14 ${h - 14} L 28 ${h - 14} M ${w - 28} ${h - 14} L ${w - 14} ${h - 14} L ${w - 14} ${h - 26}" fill="none" stroke="#22F3FF" stroke-width="1.4" opacity="0.72"/>
          <text x="20" y="28" font-family="monospace" font-size="8" font-weight="700" fill="#22F3FF" opacity="0.82">HOLO-SIM // LIVE</text>
        `;
      }

      if (archetype === 'neon-cyber') {
        return `
          <rect width="${w}" height="${h}" fill="#060212"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.45}" rx="${w * 0.48}" ry="${h * 0.34}" fill="rgba(236,72,153,0.14)"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.88}" rx="${w * 0.44}" ry="${h * 0.07}" fill="rgba(0,240,255,0.18)"/>
          <line x1="0" y1="${h * 0.84}" x2="${w}" y2="${h * 0.84}" stroke="#00F0FF" stroke-width="1.4" opacity="0.65"/>
          <rect x="${w * 0.08}" y="${h * 0.08}" width="${w * 0.34}" height="18" rx="4" fill="rgba(16,4,32,0.85)" stroke="#FF2A9D" stroke-width="1.4"/>
          <text x="${w * 0.25}" y="${h * 0.08 + 12}" text-anchor="middle" font-family="monospace" font-size="8" font-weight="900" fill="#FF2A9D">NEON 24/7</text>
        `;
      }

      if (archetype === 'blueprint-cad') {
        return `
          <rect width="${w}" height="${h}" fill="#0B3B82"/>
          <rect width="${w}" height="${h}" fill="url(#${uid}-bpgrid)"/>
          <rect x="8" y="8" width="${w - 16}" height="${h - 16}" fill="none" stroke="#E8F4FF" stroke-width="1.2" opacity="0.65"/>
          <line x1="${w * 0.5}" y1="14" x2="${w * 0.5}" y2="${h - 14}" stroke="#93C5FD" stroke-width="0.9" stroke-dasharray="5 4" opacity="0.45"/>
          <line x1="16" y1="${h * 0.14}" x2="16" y2="${h * 0.84}" stroke="#E8F4FF" stroke-width="1" opacity="0.72"/>
          <line x1="12" y1="${h * 0.14}" x2="20" y2="${h * 0.14}" stroke="#E8F4FF" stroke-width="1"/>
          <line x1="12" y1="${h * 0.84}" x2="20" y2="${h * 0.84}" stroke="#E8F4FF" stroke-width="1"/>
          <text x="16" y="24" font-family="monospace" font-size="8.5" font-weight="800" fill="#E8F4FF">FIG. 01 · ALZADO</text>
          <text x="${w - 16}" y="${h - 14}" text-anchor="end" font-family="monospace" font-size="7.5" fill="#BFDBFE">ESC 1:10</text>
        `;
      }

      if (archetype === 'thermal-ir') {
        return `
          <rect width="${w}" height="${h}" fill="#170436"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.52}" rx="${w * 0.42}" ry="${h * 0.36}" fill="rgba(168,28,125,0.22)"/>
          <rect x="${w - 18}" y="${h * 0.18}" width="8" height="${h * 0.54}" rx="3" fill="url(#${uid}-thermal-bar)" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>
          <text x="14" y="22" font-family="monospace" font-size="8.5" font-weight="800" fill="#FFF799">● REC · FLIR IR</text>
          <text x="${w - 22}" y="${h * 0.18 + 8}" text-anchor="end" font-family="monospace" font-size="7.5" font-weight="700" fill="#FFF799">38.4°C</text>
          <text x="${w - 22}" y="${h * 0.72}" text-anchor="end" font-family="monospace" font-size="7.5" fill="#C084FC">21.0°C</text>
        `;
      }

      if (archetype === 'matrix-ascii') {
        const cols = Array.from({ length: 10 }, (_, i) => {
          const x = 14 + i * ((w - 28) / 9);
          const yOff = ((t * (28 + (i % 4) * 14) + i * 37) % (h + 60)) - 40;
          return `
            <text x="${x.toFixed(1)}" y="${yOff.toFixed(1)}" font-family="monospace" font-size="8" fill="#00FF41" opacity="0.28">01</text>
            <text x="${x.toFixed(1)}" y="${(yOff + 14).toFixed(1)}" font-family="monospace" font-size="8" fill="#00FF41" opacity="0.45">10</text>
            <text x="${x.toFixed(1)}" y="${(yOff + 28).toFixed(1)}" font-family="monospace" font-size="8" fill="#86EFAC" opacity="0.65">01</text>
          `;
        }).join('');
        return `
          <rect width="${w}" height="${h}" fill="#010903"/>
          ${cols}
          <text x="12" y="20" font-family="monospace" font-size="7.5" font-weight="700" fill="#00FF41" opacity="0.8">root@studio:~$ ./render --ascii</text>
        `;
      }

      if (archetype === 'paper-cutout' || archetype === 'storybook-gouache') {
        return `
          <rect width="${w}" height="${h}" fill="#EDE2CE"/>
          <path d="M -10 ${h * 0.76} Q ${w * 0.3} ${h * 0.68} ${w * 0.65} ${h * 0.75} T ${w + 10} ${h * 0.72} L ${w + 10} ${h + 10} L -10 ${h + 10} Z" fill="#D9C7A8" filter="url(#${uid}-papershadow)"/>
          <path d="M -10 ${h * 0.85} Q ${w * 0.5} ${h * 0.8} ${w + 10} ${h * 0.86} L ${w + 10} ${h + 10} L -10 ${h + 10} Z" fill="#C7B290" filter="url(#${uid}-papershadow)"/>
          <!-- Bandeirolas de papel craft no topo -->
          <polygon points="${w * 0.14},0 ${w * 0.24},0 ${w * 0.19},18" fill="#E05D44" filter="url(#${uid}-papershadow)"/>
          <polygon points="${w * 0.28},0 ${w * 0.38},0 ${w * 0.33},16" fill="#4B8B7C" filter="url(#${uid}-papershadow)"/>
          <polygon points="${w * 0.42},0 ${w * 0.52},0 ${w * 0.47},18" fill="#E8B04B" filter="url(#${uid}-papershadow)"/>
          <polygon points="${w * 0.56},0 ${w * 0.66},0 ${w * 0.61},16" fill="#D97736" filter="url(#${uid}-papershadow)"/>
          <polygon points="${w * 0.7},0 ${w * 0.8},0 ${w * 0.75},18" fill="#4B8B7C" filter="url(#${uid}-papershadow)"/>
        `;
      }

      if (archetype === 'watercolor-wash') {
        return `
          <rect width="${w}" height="${h}" fill="#FAF4E8"/>
          <ellipse cx="${w * 0.32}" cy="${h * 0.28}" rx="${w * 0.44}" ry="${h * 0.24}" fill="#7FB5C0" opacity="0.22" filter="url(#${uid}-wash)"/>
          <ellipse cx="${w * 0.74}" cy="${h * 0.72}" rx="${w * 0.42}" ry="${h * 0.22}" fill="#E69A6B" opacity="0.2" filter="url(#${uid}-wash)"/>
        `;
      }

      if (archetype === 'comic-hq' || (archetype === 'cel-anime' && style?.id !== 'flat-vector')) {
        const bg = archetype === 'comic-hq' ? '#E6392E' : '#F6E8D5';
        const rayCol = archetype === 'comic-hq' ? '#FBBF24' : '#FFFFFF';
        const rays = Array.from({ length: 16 }, (_, i) => {
          const a1 = (i / 16) * Math.PI * 2;
          const a2 = ((i + 0.42) / 16) * Math.PI * 2;
          const r = Math.max(w, h) * 1.1;
          const cx = w * 0.5;
          const cy = h * 0.46;
          return `<polygon points="${cx},${cy} ${(cx + Math.cos(a1) * r).toFixed(1)},${(cy + Math.sin(a1) * r).toFixed(1)} ${(cx + Math.cos(a2) * r).toFixed(1)},${(cy + Math.sin(a2) * r).toFixed(1)}" fill="${rayCol}" opacity="${archetype === 'comic-hq' ? '0.32' : '0.45'}"/>`;
        }).join('');
        return `<rect width="${w}" height="${h}" fill="${bg}"/>${rays}`;
      }

      if (archetype === 'clay-sculpt' || archetype === 'pixar-soft') {
        return `
          <rect width="${w}" height="${h}" fill="${archetype === 'clay-sculpt' ? '#382B22' : '#1E243B'}"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.36}" rx="${w * 0.55}" ry="${h * 0.38}" fill="${archetype === 'clay-sculpt' ? 'rgba(253,224,171,0.22)' : 'rgba(96,165,250,0.22)'}"/>
          <rect x="0" y="${h * 0.78}" width="${w}" height="${h * 0.24}" fill="${archetype === 'clay-sculpt' ? '#5C4332' : '#14192B'}"/>
        `;
      }

      if (archetype === 'sand-amber') {
        return `
          <rect width="${w}" height="${h}" fill="#F59E0B"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.45}" rx="${w * 0.56}" ry="${h * 0.42}" fill="#FEF3C7" opacity="0.68"/>
        `;
      }

      if (archetype === 'crayon-boil') {
        return `
          <rect width="${w}" height="${h}" fill="#FFFDF5"/>
          <line x1="0" y1="${h * 0.8}" x2="${w}" y2="${h * 0.8}" stroke="#D97706" stroke-width="2" stroke-dasharray="10 4" opacity="0.45"/>
        `;
      }

      if (archetype === 'felt-wool') {
        return `
          <rect width="${w}" height="${h}" fill="#FCE7F3"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.84}" rx="${w * 0.44}" ry="${h * 0.08}" fill="#FBCFE8"/>
        `;
      }

      if (archetype === 'rubber-hose-1930') {
        return `
          <rect width="${w}" height="${h}" fill="#EAE0C8"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.45}" rx="${w * 0.48}" ry="${h * 0.4}" fill="#F7F0DE" opacity="0.65"/>
        `;
      }

      if (archetype === 'lcd-gameboy') {
        return `<rect width="${w}" height="${h}" fill="#9BBC0F"/>`;
      }

      if (archetype === 'pixel-retro') {
        return `
          <rect width="${w}" height="${h}" fill="${style?.id === '8bit-console' ? '#1E3A8A' : '#120826'}"/>
          <rect x="0" y="${h * 0.82}" width="${w}" height="${h * 0.18}" fill="${style?.id === '8bit-console' ? '#15803D' : '#2E1065'}"/>
        `;
      }

      return '';
    },

    buildOverlayMarkup: (uid: string, w: number, h: number, t = 0) => {
      const overlays: string[] = [];

      if (archetype === 'tactical-facet') {
        overlays.push(`<rect width="${w}" height="${h}" fill="url(#${uid}-isogrid)" opacity="0.58" pointer-events="none"/>`);
      }
      if (archetype === 'toy-plastic') {
        overlays.push(`<rect width="${w}" height="${h}" fill="url(#${uid}-studs)" opacity="0.46" pointer-events="none"/>`);
      }
      if (halftoneOpacity > 0) {
        overlays.push(
          `<rect width="${w}" height="${h}" fill="url(#${uid}-halftone)" opacity="${halftoneOpacity.toFixed(2)}" pointer-events="none"/>`
        );
      }
      if (scanlineOpacity > 0) {
        overlays.push(
          `<rect width="${w}" height="${h}" fill="url(#${uid}-scanlines)" opacity="${scanlineOpacity.toFixed(2)}" pointer-events="none"/>`
        );
      }
      if (grainOpacity > 0.05) {
        overlays.push(
          `<rect width="${w}" height="${h}" filter="url(#${uid}-grain)" opacity="${Math.min(0.22, grainOpacity).toFixed(2)}" pointer-events="none"/>`
        );
      }

      if (archetype === 'cinema-pbr') {
        const fy = (h * 0.24).toFixed(1);
        overlays.push(
          `<line x1="0" y1="${fy}" x2="${w}" y2="${fy}" stroke="${styleAccent}" stroke-width="2.2" opacity="0.22" pointer-events="none"/>`
        );
      }
      if (archetype === 'rubber-hose-1930') {
        const sx = ((Math.floor(t * 10) * 67) % Math.max(40, w - 20)) + 10;
        overlays.push(
          `<line x1="${sx}" y1="0" x2="${sx}" y2="${h}" stroke="#1C1917" stroke-width="1" opacity="0.22" pointer-events="none"/>`
        );
      }
      if (archetype === 'comic-hq') {
        overlays.push(
          `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="none" stroke="#09090B" stroke-width="5" pointer-events="none"/>`
        );
      }
      if (archetype === 'storybook-gouache') {
        overlays.push(
          `<rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="8" fill="none" stroke="${cardBorderColor}" stroke-width="2" opacity="0.65" pointer-events="none"/>
           <rect x="11" y="11" width="${w - 22}" height="${h - 22}" rx="5" fill="none" stroke="${cardBorderColor}" stroke-width="1" opacity="0.45" pointer-events="none"/>`
        );
      }
      if (archetype === 'felt-wool') {
        overlays.push(
          `<rect x="7" y="7" width="${w - 14}" height="${h - 14}" rx="16" fill="none" stroke="#9D174D" stroke-width="2.2" stroke-dasharray="6 4" opacity="0.65" pointer-events="none"/>`
        );
      }
      if (archetype === 'pixel-retro' && style?.id === '8bit-console') {
        overlays.push(
          `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="none" stroke="#FFFFFF" stroke-width="3" pointer-events="none"/>
           <rect x="9" y="9" width="${w - 18}" height="${h - 18}" fill="none" stroke="#FFFFFF" stroke-width="1.5" pointer-events="none"/>`
        );
      }
      if (vignetteStrength > 0.14) {
        overlays.push(
          `<rect width="${w}" height="${h}" fill="url(#${uid}-vignette)" pointer-events="none"/>`
        );
      }

      return overlays.join('\n');
    },
  };
}
