/**
 * Visual Studio v10.0 — Motor Ultra-Granulado de Imersão dos 27 Temas & Estilos (SVG 2D + CSS + Motion)
 *
 * Traduz TODOS os atributos de qualquer VisualStyleRecord (27 estilos v4.0) em diretivas concretas
 * para Ambientes 2D, Objetos 2D, Personagens 2D, Textos Animados e Cenas Compostas:
 * - 15 arquétipos artísticos distintos (Pixar Soft, Cinema PBR, Toy Bricks, Tactical Facet, Cel Anime,
 *   Comic HQ, Crayon Boil, Needle Felt, Claymation, Storybook Gouache, Sand Amber, Tin Vintage,
 *   Rubber Hose 1930, Neon Cyber, Pixel/Arcade/8-Bit, Green LCD Handheld).
 * - Quantização temporal real (smooth 60fps, stop-motion 12fps, stepped 8fps, organic-boil 10fps).
 * - Filtros SVG de estúdio: feDisplacementMap (traço manual vivo), feColorMatrix (LCD verde 4 tons,
 *   Sépia 1930, Areia âmbar), feGaussianBlur (bloom neon), sombras sólidas HQ, halftone Ben-Day,
 *   scanlines CRT, grade LCD, pespontos de feltro, moldura dupla de livro e flare anamórfico.
 * - Espelhamento completo dos tokens de card/UI (surfaceBg, border, radiusPx, shadowStyle, fontDisplay).
 */
import type { VisualStyleRecord } from '@/lib/visual-styles';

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
  | 'storybook-gouache'
  | 'sand-amber'
  | 'tin-vintage'
  | 'rubber-hose-1930'
  | 'neon-cyber'
  | 'pixel-retro'
  | 'lcd-gameboy';

export type StudioMotionFeel =
  | 'smooth-cinema'
  | 'snappy-pop'
  | 'stop-motion-12fps'
  | 'stepped-8bit'
  | 'organic-boil';

export interface Studio2DStyleProfile {
  styleId: string;
  styleName: string;
  isStyled: boolean;
  /** Família macro compatível com v9 */
  mode: Studio2DShaderMode;
  /** Arquétipo artístico granulado v10 (16 variantes cobrindo os 27 estilos) */
  archetype: Studio2DStyleArchetype;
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

  /** Quantiza o relógio `t` segundo o motionFeel do estilo (12fps Clay, 8fps Pixel/8bit, etc.) */
  quantizeTime: (t: number) => number;
  /** Retorna atributo `filter="url(...)"` para o grupo principal da arte (boil, LCD, sépia, areia, glow) */
  getArtGroupFilterAttr: (uid: string) => string;
  /** Retorna atributo `filter="url(...)"` para sombra de objeto/personagem (dura HQ vs suave estúdio vs neon) */
  getSubjectShadowAttr: (uid: string) => string;
  /** Gera <defs> SVG completos para todos os efeitos do estilo no instante t */
  buildSvgDefs: (uid: string, accentHex: string, t?: number) => string;
  /** Gera overlay atmosférico completo (halftone, scanlines, LCD grid, vinheta, moldura HQ/livro, flare, riscos) */
  buildOverlayMarkup: (uid: string, w: number, h: number, t?: number) => string;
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
  mode: Studio2DShaderMode;
} {
  if (!style) return { archetype: 'editorial-default', mode: 'editorial-gradient' };
  const id = (style.id || '').toLowerCase();
  const mat = (style.surfaceFx?.material || '').toLowerCase();

  if (id === 'green-lcd-handheld' || mat.includes('lcd-green')) {
    return { archetype: 'lcd-gameboy', mode: 'retro-pixel' };
  }
  if (id === 'pixel-art' || id === 'arcade-tutorial' || id === '8bit-console') {
    return { archetype: 'pixel-retro', mode: 'retro-pixel' };
  }
  if (id === 'neon-line' || mat.includes('neon-wire')) {
    return { archetype: 'neon-cyber', mode: 'neon-glow' };
  }
  if (id === 'comic-book' || mat.includes('halftone-comic')) {
    return { archetype: 'comic-hq', mode: 'cel-ink' };
  }
  if (id === 'rubber-hose' || mat.includes('ink-vintage')) {
    return { archetype: 'rubber-hose-1930', mode: 'cel-ink' };
  }
  if (id === 'crayon-drawing' || mat.includes('wax-crayon')) {
    return { archetype: 'crayon-boil', mode: 'tactile-paper' };
  }
  if (id === 'needle-felt' || mat.includes('wool-felt')) {
    return { archetype: 'felt-wool', mode: 'tactile-paper' };
  }
  if (id === 'sand-animation' || mat.includes('backlit-sand')) {
    return { archetype: 'sand-amber', mode: 'tactile-paper' };
  }
  if (id === 'claymation' || mat.includes('polymer-clay')) {
    return { archetype: 'clay-sculpt', mode: 'tactile-paper' };
  }
  if (id === 'tin-toy' || mat.includes('painted-tin')) {
    return { archetype: 'tin-vintage', mode: 'tactile-paper' };
  }
  if (id === 'storybook' || id === 'fairy-tale-anime' || id === 'hand-painted-indie') {
    return { archetype: 'storybook-gouache', mode: 'tactile-paper' };
  }
  if (id === 'toy-bricks' || mat.includes('abs-plastic')) {
    return { archetype: 'toy-plastic', mode: 'cel-ink' };
  }
  if (id === 'voxel-world' || id === 'isometric-strategy' || id === 'retro-low-poly') {
    return { archetype: 'tactical-facet', mode: 'retro-pixel' };
  }
  if (id === 'cel-shaded-3d' || id === 'anime-hd' || id === 'cartoon') {
    return { archetype: 'cel-anime', mode: 'cel-ink' };
  }
  if (id === 'cinematic-3d' || id === 'nextgen-realistic') {
    return { archetype: 'cinema-pbr', mode: 'editorial-gradient' };
  }
  if (id === 'pixar-3d' || id === '3d-animation') {
    return { archetype: 'pixar-soft', mode: 'editorial-gradient' };
  }
  if (id === 'flat-vector') {
    return { archetype: 'cel-anime', mode: 'cel-ink' };
  }
  return { archetype: 'editorial-default', mode: 'editorial-gradient' };
}

export function resolveStudio2DStyleProfile(
  style?: VisualStyleRecord | null
): Studio2DStyleProfile {
  const isStyled = Boolean(style && style.id);
  const { archetype, mode } = classifyArchetype(style);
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
  let halftoneOpacity = 0;
  let scanlineOpacity = 0;
  let grainOpacity = fx?.grainOpacity ?? 0.03;
  let vignetteStrength = fx?.vignetteStrength ?? 0.16;
  let skyAtmosphereTint: string | null = null;
  let skyAtmosphereOpacity = 0;
  let cssFilter = fx?.cssFilter && fx.cssFilter !== 'none' ? fx.cssFilter : 'none';

  switch (archetype) {
    case 'pixar-soft':
      inkStrokeWidth = 0.7;
      inkStrokeColor = 'rgba(255,255,255,0.22)';
      softSpecularGloss = true;
      skyAtmosphereTint = stylePrimary;
      skyAtmosphereOpacity = 0.12;
      break;

    case 'cinema-pbr':
      inkStrokeWidth = 0.9;
      inkStrokeColor = 'rgba(56,189,248,0.25)';
      softSpecularGloss = true;
      grainOpacity = Math.max(grainOpacity, 0.09);
      vignetteStrength = Math.max(vignetteStrength, 0.42);
      skyAtmosphereTint = '#061322';
      skyAtmosphereOpacity = 0.28;
      break;

    case 'toy-plastic':
      inkStrokeWidth = 2.6;
      inkStrokeColor = '#0F172A';
      softSpecularGloss = true;
      hardCelShading = true;
      skyAtmosphereTint = '#1D4ED8';
      skyAtmosphereOpacity = 0.16;
      break;

    case 'tactical-facet':
      inkStrokeWidth = 1.9;
      inkStrokeColor = style?.tokens.borderColor || '#38BDF8';
      shapeRendering = 'crispEdges';
      hardCelShading = true;
      scanlineOpacity = style?.id === 'retro-low-poly' ? 0.14 : 0.06;
      skyAtmosphereTint = style?.id === 'retro-low-poly' ? '#581C87' : '#0F172A';
      skyAtmosphereOpacity = 0.24;
      break;

    case 'cel-anime':
      inkStrokeWidth = style?.id === 'flat-vector' ? 1.0 : 2.5;
      inkStrokeColor = style?.id === 'flat-vector' ? 'rgba(15,23,42,0.35)' : '#0B0D14';
      hardCelShading = true;
      skyAtmosphereTint = style?.id === 'cartoon' ? '#38BDF8' : stylePrimary;
      skyAtmosphereOpacity = style?.id === 'flat-vector' ? 0.08 : 0.16;
      break;

    case 'comic-hq':
      inkStrokeWidth = 3.2;
      inkStrokeColor = '#09090B';
      hardCelShading = true;
      halftoneOpacity = 0.22;
      skyAtmosphereTint = '#FDE047';
      skyAtmosphereOpacity = 0.22;
      break;

    case 'crayon-boil':
      inkStrokeWidth = 2.9;
      inkStrokeColor = '#9A3412';
      inkStrokeDasharray = '9 2.2 4 1.8';
      handDrawnBoil = true;
      grainOpacity = 0.18;
      skyAtmosphereTint = '#FFFBEB';
      skyAtmosphereOpacity = 0.32;
      break;

    case 'felt-wool':
      inkStrokeWidth = 2.4;
      inkStrokeColor = '#9D174D';
      inkStrokeDasharray = '4.5 3.2';
      grainOpacity = 0.2;
      skyAtmosphereTint = '#FDF2F8';
      skyAtmosphereOpacity = 0.28;
      break;

    case 'clay-sculpt':
      inkStrokeWidth = 2.2;
      inkStrokeColor = 'rgba(66, 32, 6, 0.45)';
      softSpecularGloss = true;
      grainOpacity = 0.11;
      skyAtmosphereTint = '#FEF9C3';
      skyAtmosphereOpacity = 0.14;
      break;

    case 'tin-vintage':
      inkStrokeWidth = 2.5;
      inkStrokeColor = '#451A03';
      softSpecularGloss = true;
      grainOpacity = 0.14;
      skyAtmosphereTint = '#FEF3C7';
      skyAtmosphereOpacity = 0.18;
      break;

    case 'storybook-gouache':
      inkStrokeWidth = 1.9;
      inkStrokeColor = '#5C3A21';
      handDrawnBoil = style?.id === 'hand-painted-indie';
      grainOpacity = Math.max(grainOpacity, 0.14);
      skyAtmosphereTint = style?.id === 'hand-painted-indie' ? '#312E81' : '#FDF6E3';
      skyAtmosphereOpacity = 0.22;
      break;

    case 'sand-amber':
      inkStrokeWidth = 1.4;
      inkStrokeColor = '#451A03';
      grainOpacity = 0.24;
      vignetteStrength = 0.44;
      skyAtmosphereTint = '#D97706';
      skyAtmosphereOpacity = 0.34;
      break;

    case 'rubber-hose-1930':
      inkStrokeWidth = 3.3;
      inkStrokeColor = '#1C1917';
      hardCelShading = true;
      handDrawnBoil = true;
      grainOpacity = 0.22;
      vignetteStrength = 0.36;
      skyAtmosphereTint = '#E7D8B9';
      skyAtmosphereOpacity = 0.28;
      break;

    case 'neon-cyber':
      inkStrokeWidth = 2.1;
      inkStrokeColor = stylePrimary;
      neonGlow = true;
      scanlineOpacity = 0.12;
      vignetteStrength = 0.36;
      skyAtmosphereTint = '#14082E';
      skyAtmosphereOpacity = 0.38;
      break;

    case 'pixel-retro':
      inkStrokeWidth = 2.4;
      inkStrokeColor = style?.id === 'arcade-tutorial' ? '#EC4899' : '#FFFFFF';
      shapeRendering = 'crispEdges';
      hardCelShading = true;
      scanlineOpacity = 0.22;
      vignetteStrength = Math.max(vignetteStrength, 0.28);
      skyAtmosphereTint = style?.id === '8bit-console' ? '#1D4ED8' : '#18082E';
      skyAtmosphereOpacity = 0.24;
      break;

    case 'lcd-gameboy':
      inkStrokeWidth = 2.6;
      inkStrokeColor = '#0F380F';
      shapeRendering = 'crispEdges';
      hardCelShading = true;
      scanlineOpacity = 0.24;
      grainOpacity = 0.1;
      vignetteStrength = 0.16;
      skyAtmosphereTint = '#9BBC0F';
      skyAtmosphereOpacity = 0.3;
      break;

    case 'editorial-default':
    default:
      break;
  }

  return {
    styleId: style?.id || 'default',
    styleName: style?.name || 'Estúdio Neutro',
    isStyled,
    mode,
    archetype,
    motionFeel,
    inkStrokeWidth,
    inkStrokeColor,
    inkStrokeDasharray,
    shapeRendering,
    hardCelShading,
    softSpecularGloss,
    neonGlow,
    handDrawnBoil,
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
      if (handDrawnBoil) return `filter="url(#${uid}-boil)"`;
      if (neonGlow) return `filter="url(#${uid}-glow)"`;
      return '';
    },

    getSubjectShadowAttr: (uid: string) => {
      if (archetype === 'comic-hq' || archetype === 'cel-anime' || archetype === 'toy-plastic') {
        return `filter="url(#${uid}-hardshadow)"`;
      }
      if (neonGlow) return `filter="url(#${uid}-glow)"`;
      return `filter="url(#${uid}-softshadow)"`;
    },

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
      `);

      if (neonGlow) {
        parts.push(`
          <filter id="${uid}-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4.5" result="b1"/>
            <feGaussianBlur stdDeviation="9" result="b2"/>
            <feMerge>
              <feMergeNode in="b2"/>
              <feMergeNode in="b1"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        `);
      }

      if (handDrawnBoil && archetype !== 'rubber-hose-1930') {
        const scale = archetype === 'crayon-boil' ? 3.2 : 2.1;
        parts.push(`
          <filter id="${uid}-boil" x="-8%" y="-8%" width="116%" height="116%">
            <feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="2" seed="${boilSeed}" result="noise"/>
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
            <feDisplacementMap in="sep" in2="noise" scale="2.4" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        `);
      }

      if (archetype === 'sand-amber') {
        parts.push(`
          <filter id="${uid}-sand" x="-5%" y="-5%" width="110%" height="110%">
            <feColorMatrix type="matrix" values="
              0.68 0.52 0.14 0 0.04
              0.40 0.36 0.08 0 -0.02
              0.10 0.09 0.04 0 -0.04
              0    0    0    1 0"/>
          </filter>
        `);
      }

      if (archetype === 'lcd-gameboy') {
        // Mapeia luminância para o clássico verde Game Boy (#0F380F → #9BBC0F)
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
          <pattern id="${uid}-halftone" width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="2.5" cy="2.5" r="1.7" fill="#09090B" opacity="0.55"/>
            <circle cx="7" cy="7" r="1.2" fill="${accentHex}" opacity="0.45"/>
          </pattern>
        `);
      }

      if (scanlineOpacity > 0) {
        parts.push(`
          <pattern id="${uid}-scanlines" width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="1.5" fill="#000000" opacity="0.52"/>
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

    buildOverlayMarkup: (uid: string, w: number, h: number, t = 0) => {
      const overlays: string[] = [];

      if (archetype === 'tactical-facet') {
        overlays.push(`<rect width="${w}" height="${h}" fill="url(#${uid}-isogrid)" opacity="0.65" pointer-events="none"/>`);
      }
      if (archetype === 'toy-plastic') {
        overlays.push(`<rect width="${w}" height="${h}" fill="url(#${uid}-studs)" opacity="0.5" pointer-events="none"/>`);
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

      // Efeitos atmosféricos exclusivos por arquétipo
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
        // Moldura preta HQ autêntica
        overlays.push(
          `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="none" stroke="#09090B" stroke-width="5" pointer-events="none"/>`
        );
      }
      if (archetype === 'storybook-gouache') {
        // Moldura dupla editorial de livro ilustrado
        overlays.push(
          `<rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="8" fill="none" stroke="${cardBorderColor}" stroke-width="2" opacity="0.65" pointer-events="none"/>
           <rect x="11" y="11" width="${w - 22}" height="${h - 22}" rx="5" fill="none" stroke="${cardBorderColor}" stroke-width="1" opacity="0.45" pointer-events="none"/>`
        );
      }
      if (archetype === 'felt-wool') {
        // Costura pontilhada nas bordas do quadro
        overlays.push(
          `<rect x="7" y="7" width="${w - 14}" height="${h - 14}" rx="16" fill="none" stroke="${cardBorderColor}" stroke-width="2.2" stroke-dasharray="6 4" opacity="0.7" pointer-events="none"/>`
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
