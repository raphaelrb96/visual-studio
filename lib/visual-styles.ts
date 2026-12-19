export type VisualStyleFamily =
  | '3D & Cinema'
  | 'Artesanal & Tátil'
  | 'Ilustração & Anime'
  | 'Games & Retrô';

export interface VisualStyleVariableDef {
  key: string;
  label: string;
  type: 'color' | 'number' | 'select' | 'text';
  defaultValue: string | number;
  options?: string[];
}

export interface VisualStyleRecord {
  id: string;
  schemaVersion: '4.0.0';
  name: string;
  family: VisualStyleFamily;
  tagline: string;
  description: string;
  whenToUse: string;
  tags: string[];
  tokens: {
    canvasBg: string;
    surfaceBg: string;
    surfaceText: string;
    surfaceAlt: string;
    primary: string;
    onPrimary: string;
    secondary: string;
    accent: string;
    textPrimary: string;
    textMuted: string;
    borderColor: string;
    borderWidthPx: number;
    borderStyle: 'solid' | 'dashed' | 'double' | 'none';
    radiusPx: number;
    shadowStyle: string;
    fontDisplay: string;
    fontBody: string;
    letterSpacing: string;
    textShadow: string;
  };
  surfaceFx: {
    material: string;
    textureOverlay: string;
    cssFilter: string;
    vignetteStrength: number;
    grainOpacity: number;
    motionFeel: 'smooth-cinema' | 'snappy-pop' | 'stop-motion-12fps' | 'stepped-8bit' | 'organic-boil';
  };
  aiDirectives: {
    imagePromptPrefix: string;
    imagePromptNegative: string;
    lightingDirective: string;
    colorGradingLut: string;
  };
  variablesSchema: VisualStyleVariableDef[];
  googleFontsUrl: string;
  cssSkinOverride: string;
  previewHtml: string;
  previewCss: string;
  /** Cues de SFX de assinatura do estilo editáveis na Super Timeline do ADM (v12.0) */
  audioCues?: Array<{
    sfxAssetId: string;
    sfxRole?: string;
    offsetSec: number;
    maxDurationSec?: number;
    vol?: number;
    label?: string;
  }>;
}

interface StyleSeed {
  id: string;
  name: string;
  family: VisualStyleFamily;
  tagline: string;
  description: string;
  whenToUse: string;
  tags: string[];
  canvasBg: string;
  surfaceBg: string;
  surfaceText: string;
  surfaceAlt: string;
  primary: string;
  onPrimary: string;
  secondary: string;
  accent: string;
  textPrimary: string;
  textMuted: string;
  borderColor: string;
  borderWidthPx: number;
  borderStyle?: 'solid' | 'dashed' | 'double' | 'none';
  radiusPx: number;
  shadowStyle: string;
  fontDisplay: string;
  fontBody?: string;
  letterSpacing?: string;
  textShadow?: string;
  material: string;
  textureOverlay: string;
  cssFilter: string;
  vignetteStrength: number;
  grainOpacity: number;
  motionFeel: VisualStyleRecord['surfaceFx']['motionFeel'];
  imagePromptPrefix: string;
  imagePromptNegative: string;
  lightingDirective: string;
  colorGradingLut: string;
  googleFontsUrl: string;
  overlayCss?: string;
  artSvg: string;
  badgeText: string;
  sampleMetric: string;
}

function buildStyleRecord(s: StyleSeed): VisualStyleRecord {
  const fontBody = s.fontBody || s.fontDisplay;
  const borderStyle = s.borderStyle || 'solid';
  const letterSpacing = s.letterSpacing || '-0.02em';
  const textShadow = s.textShadow || 'none';

  // Zero-Deformation v11.1 Deep Structural Skin Override:
  // Uses semantic CSS custom properties (--st-*) + strictly opt-in .fx-* classes + material/geometry/SVG rules.
  // NEVER smashes flex/grid wrappers, icon dimensions, or aspect-ratio media containers!
  const safeBorderW = Math.max(1, Math.min(3, s.borderWidthPx));
  const safeRadius = Math.max(0, Math.min(26, s.radiusPx));

  // Regras estruturais profundas por estilo (aplicadas também a Efeitos Visuais em #fx-root)
  let structuralExtraCss = '';
  if (s.id === 'neon-line') {
    structuralExtraCss = `
#fx-root .fx-card,#fx-root .fx-card-alt{background:rgba(10,4,24,0.86)!important;box-shadow:0 0 18px rgba(236,72,153,0.45),inset 0 0 14px rgba(34,211,238,0.22)!important;border-color:#F472B6!important;}
#fx-root .fx-title{text-shadow:0 0 10px #22D3EE,0 0 24px #EC4899!important;}
#fx-root svg path,#fx-root svg rect,#fx-root svg circle,#fx-root svg polygon{stroke:#22D3EE!important;filter:drop-shadow(0 0 4px #EC4899);}
`;
  } else if (s.id === 'hologram-scifi') {
    structuralExtraCss = `
#fx-root .fx-card,#fx-root .fx-card-alt{background:rgba(4,28,44,0.68)!important;backdrop-filter:blur(6px);border:1.5px solid #22F3FF!important;box-shadow:0 0 22px rgba(34,243,255,0.34),inset 0 0 18px rgba(34,243,255,0.16)!important;}
#fx-root .fx-title{text-shadow:0 0 14px rgba(34,243,255,0.85)!important;text-transform:uppercase;}
#fx-root svg path,#fx-root svg rect,#fx-root svg circle{stroke:#22F3FF!important;fill-opacity:0.24;}
`;
  } else if (s.id === 'blueprint-cad') {
    structuralExtraCss = `
#fx-root .fx-card,#fx-root .fx-card-alt{background:rgba(13,59,126,0.84)!important;border:1.5px dashed #E8F4FF!important;border-radius:4px!important;box-shadow:none!important;}
#fx-root .fx-title{letter-spacing:0.06em!important;text-transform:uppercase;}
#fx-root svg path,#fx-root svg rect,#fx-root svg circle,#fx-root svg polygon{fill:rgba(24,84,170,0.45)!important;stroke:#E8F4FF!important;stroke-width:1.6px!important;}
`;
  } else if (s.id === 'thermal-camera') {
    structuralExtraCss = `
#fx-root .fx-card{background:linear-gradient(145deg,#3A0A68,#160434)!important;border:1.5px solid #FF8C00!important;box-shadow:0 0 24px rgba(255,140,0,0.35)!important;}
#fx-root .fx-pill,#fx-root .fx-cta{background:linear-gradient(90deg,#FFF799,#FF7A00,#E11D74)!important;color:#140326!important;border-color:#FFF799!important;}
#fx-root .fx-title{color:#FFF799!important;text-shadow:0 0 16px rgba(255,122,0,0.75)!important;}
`;
  } else if (s.id === 'matrix-terminal') {
    structuralExtraCss = `
#fx-root .fx-card,#fx-root .fx-card-alt{background:rgba(2,14,6,0.9)!important;border:1.5px solid #00FF41!important;border-radius:3px!important;box-shadow:0 0 18px rgba(0,255,65,0.28)!important;}
#fx-root .fx-title{color:#00FF41!important;text-shadow:0 0 12px rgba(0,255,65,0.75)!important;}
#fx-root svg path,#fx-root svg rect,#fx-root svg circle{fill:rgba(0,255,65,0.16)!important;stroke:#00FF41!important;}
`;
  } else if (s.id === 'paper-cutout') {
    structuralExtraCss = `
#fx-root .fx-card{border:none!important;box-shadow:0 6px 0 rgba(120,86,52,0.24),0 14px 24px rgba(68,42,18,0.28),inset 0 2px 0 rgba(255,255,255,0.65)!important;}
#fx-root .fx-pill,#fx-root .fx-cta{border:none!important;box-shadow:0 4px 0 rgba(92,58,28,0.32),0 8px 14px rgba(0,0,0,0.2)!important;}
`;
  } else if (s.id === 'claymation') {
    structuralExtraCss = `
#fx-root .fx-card{border:none!important;border-radius:26px!important;box-shadow:inset 4px 5px 10px rgba(255,255,255,0.45),inset -5px -6px 12px rgba(92,48,14,0.26),0 14px 26px rgba(40,20,6,0.36)!important;}
#fx-root .fx-pill,#fx-root .fx-cta{border:none!important;box-shadow:inset 2px 3px 6px rgba(255,255,255,0.45),0 6px 14px rgba(0,0,0,0.28)!important;}
`;
  } else if (s.id === 'watercolor-art') {
    structuralExtraCss = `
#fx-root .fx-card{border:1.5px solid rgba(92,64,42,0.42)!important;box-shadow:0 10px 28px rgba(120,90,62,0.18)!important;}
`;
  } else if (s.id === 'pixel-art' || s.id === '8bit-console' || s.id === 'arcade-tutorial' || s.id === 'green-lcd-handheld') {
    structuralExtraCss = `
#fx-root .fx-card,#fx-root .fx-card-alt,#fx-root .fx-pill,#fx-root .fx-cta{border-radius:2px!important;image-rendering:pixelated;}
`;
  }

  const cssSkinOverride = `
:root{
  --st-bg:${s.canvasBg};
  --st-surface:${s.surfaceBg};
  --st-surface-text:${s.surfaceText};
  --st-surface-alt:${s.surfaceAlt};
  --st-primary:${s.primary};
  --st-on-primary:${s.onPrimary};
  --st-secondary:${s.secondary};
  --st-accent:${s.accent};
  --st-text:${s.textPrimary};
  --st-muted:${s.textMuted};
  --st-border:${s.borderColor};
  --st-border-w:${safeBorderW}px;
  --st-border-style:${borderStyle};
  --st-radius:${safeRadius}px;
  --st-shadow:${s.shadowStyle};
  --st-font-display:${s.fontDisplay},'Plus Jakarta Sans',system-ui,sans-serif;
  --st-font-body:${fontBody},'Plus Jakarta Sans',system-ui,sans-serif;
  --st-letter-spacing:${letterSpacing};
  --st-text-shadow:${textShadow};
}
#fx-root{
  font-family:var(--st-font-body);
  filter:${s.cssFilter};
}
#fx-root .fx-stage{
  background:var(--st-bg);
  color:var(--st-text);
}
#fx-root .fx-card{
  background:var(--st-surface);
  color:var(--st-surface-text);
  border:${safeBorderW}px ${borderStyle} var(--st-border);
  border-radius:var(--st-radius);
  box-shadow:var(--st-shadow);
}
#fx-root .fx-card-alt{
  background:var(--st-surface-alt);
  color:var(--st-surface-text);
  border:1px ${borderStyle} var(--st-border);
  border-radius:max(6px, calc(var(--st-radius) - 6px));
}
#fx-root .fx-media-box{
  border:${safeBorderW}px ${borderStyle} var(--st-border);
  border-radius:max(6px, calc(var(--st-radius) - 4px));
  box-shadow:var(--st-shadow);
}
#fx-root .fx-title{
  color:var(--st-text);
  font-family:var(--st-font-display);
  letter-spacing:var(--st-letter-spacing);
  text-shadow:var(--st-text-shadow);
}
#fx-root .fx-card .fx-title,
#fx-root .fx-card strong,
#fx-root .fx-card h1,
#fx-root .fx-card h2,
#fx-root .fx-card h3{
  color:var(--st-surface-text);
  font-family:var(--st-font-display);
  letter-spacing:var(--st-letter-spacing);
  text-shadow:none;
}
#fx-root .fx-muted{
  color:var(--st-muted);
}
#fx-root .fx-card .fx-muted,
#fx-root .fx-card small{
  color:var(--st-surface-text);
  opacity:0.74;
}
#fx-root .fx-pill,
#fx-root .fx-cta{
  background:var(--st-primary);
  color:var(--st-on-primary);
  border:${Math.min(2, safeBorderW)}px ${borderStyle} var(--st-border);
  border-radius:${safeRadius === 0 ? '2px' : '999px'};
  font-family:var(--st-font-display);
  text-shadow:none;
}
#fx-root .fx-pill *,
#fx-root .fx-cta *{
  color:var(--st-on-primary);
  text-shadow:none;
}
#fx-root .fx-accent-text{
  color:var(--st-accent);
}
#fx-root .fx-bar{
  background:linear-gradient(180deg,var(--st-accent),var(--st-primary));
}
#fx-root .fx-accent-stroke{
  stroke:var(--st-accent);
}
#fx-root::after{
  content:'';
  position:absolute;
  inset:0;
  pointer-events:none;
  z-index:99;
  ${s.overlayCss || `background:radial-gradient(circle,transparent 58%,rgba(0,0,0,${s.vignetteStrength}));`}
}
${structuralExtraCss}
`.trim();

  // Immersive Art-Direction Poster Preview showing real UI + illustration in this style
  const previewHtml = `
<div class="st-poster">
  <div class="st-overlay"></div>
  <div class="st-glow"></div>
  <div class="st-top">
    <span class="st-badge">${s.badgeText}</span>
    <span class="st-metric">${s.sampleMetric}</span>
  </div>
  <div class="st-hero-art">${s.artSvg}</div>
  <div class="st-ui-card">
    <div class="st-ui-head">
      <span class="st-fam">${s.family}</span>
      <div class="st-dots">
        <i style="background:${s.primary}"></i>
        <i style="background:${s.secondary}"></i>
        <i style="background:${s.accent}"></i>
      </div>
    </div>
    <strong class="st-name">${s.name}</strong>
    <div class="st-cta-row">
      <span class="st-btn">APLICAR CAPA</span>
      <span class="st-tag">${s.material}</span>
    </div>
  </div>
</div>`.trim();

  const previewCss = `
.st-poster{position:relative;width:100%;height:100%;background:${s.canvasBg};color:${s.textPrimary};font-family:${s.fontDisplay},system-ui,sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:14px;overflow:hidden;filter:${s.cssFilter};}
.st-overlay{position:absolute;inset:0;pointer-events:none;z-index:8;${s.overlayCss || `background:radial-gradient(circle,transparent 55%,rgba(0,0,0,${s.vignetteStrength}));`}}
.st-glow{position:absolute;width:170px;height:170px;border-radius:50%;background:${s.accent};opacity:0.22;filter:blur(34px);top:22%;left:50%;transform:translateX(-50%);pointer-events:none;z-index:1;}
.st-top{position:relative;z-index:4;display:flex;align-items:center;justify-content:space-between;gap:6px;}
.st-badge{padding:4px 9px;border-radius:${Math.min(999, s.radiusPx)}px;background:${s.primary};color:${s.onPrimary};border:${Math.max(1, Math.min(2, s.borderWidthPx))}px ${borderStyle} ${s.borderColor};font-size:8px;font-weight:900;letter-spacing:0.12em;box-shadow:${s.shadowStyle};}
.st-metric{padding:3px 8px;border-radius:${Math.min(999, s.radiusPx)}px;background:${s.surfaceBg};color:${s.surfaceText};border:1px ${borderStyle} ${s.borderColor};font-size:8px;font-weight:900;}
.st-hero-art{position:relative;z-index:3;width:100%;height:112px;display:flex;align-items:center;justify-content:center;}
.st-hero-art svg{width:112px;height:112px;overflow:visible;filter:drop-shadow(0 10px 18px rgba(0,0,0,0.28));}
.st-ui-card{position:relative;z-index:4;width:100%;padding:11px 12px;border-radius:${s.radiusPx}px;background:${s.surfaceBg};color:${s.surfaceText};border:${Math.max(1, s.borderWidthPx)}px ${borderStyle} ${s.borderColor};box-shadow:${s.shadowStyle};}
.st-ui-head{display:flex;align-items:center;justify-content:space-between;gap:6px;}
.st-fam{font-size:7.5px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;opacity:0.75;color:${s.surfaceText};}
.st-dots{display:flex;gap:4px;}
.st-dots i{width:8px;height:8px;border-radius:999px;display:block;border:1px solid rgba(0,0,0,0.2);}
.st-name{display:block;font-size:14px;font-weight:900;color:${s.surfaceText};margin:4px 0 8px;letter-spacing:${letterSpacing};line-height:1.15;}
.st-cta-row{display:flex;align-items:center;justify-content:space-between;gap:6px;}
.st-btn{padding:4px 9px;border-radius:${Math.min(12, s.radiusPx)}px;background:${s.primary};color:${s.onPrimary};font-size:8px;font-weight:900;letter-spacing:0.08em;}
.st-tag{font-size:7.5px;font-weight:700;opacity:0.72;color:${s.surfaceText};}
`.trim();

  return {
    id: s.id,
    schemaVersion: '4.0.0',
    name: s.name,
    family: s.family,
    tagline: s.tagline,
    description: s.description,
    whenToUse: s.whenToUse,
    tags: s.tags,
    tokens: {
      canvasBg: s.canvasBg,
      surfaceBg: s.surfaceBg,
      surfaceText: s.surfaceText,
      surfaceAlt: s.surfaceAlt,
      primary: s.primary,
      onPrimary: s.onPrimary,
      secondary: s.secondary,
      accent: s.accent,
      textPrimary: s.textPrimary,
      textMuted: s.textMuted,
      borderColor: s.borderColor,
      borderWidthPx: s.borderWidthPx,
      borderStyle,
      radiusPx: s.radiusPx,
      shadowStyle: s.shadowStyle,
      fontDisplay: s.fontDisplay,
      fontBody,
      letterSpacing,
      textShadow,
    },
    surfaceFx: {
      material: s.material,
      textureOverlay: s.textureOverlay,
      cssFilter: s.cssFilter,
      vignetteStrength: s.vignetteStrength,
      grainOpacity: s.grainOpacity,
      motionFeel: s.motionFeel,
    },
    aiDirectives: {
      imagePromptPrefix: s.imagePromptPrefix,
      imagePromptNegative: s.imagePromptNegative,
      lightingDirective: s.lightingDirective,
      colorGradingLut: s.colorGradingLut,
    },
    variablesSchema: [
      { key: 'primary', label: 'Cor Primária', type: 'color', defaultValue: s.primary },
      { key: 'accent', label: 'Cor de Destaque', type: 'color', defaultValue: s.accent },
      { key: 'radiusPx', label: 'Arredondamento (px)', type: 'number', defaultValue: s.radiusPx },
      { key: 'grainOpacity', label: 'Textura / Grão (0–1)', type: 'number', defaultValue: s.grainOpacity },
    ],
    googleFontsUrl: s.googleFontsUrl,
    cssSkinOverride,
    previewHtml,
    previewCss,
  };
}

const FONT_MODERN = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@700;800;900&display=swap';
const FONT_PLAYFUL = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&display=swap';
const FONT_COMIC = 'https://fonts.googleapis.com/css2?family=Bangers&family=Plus+Jakarta+Sans:wght@700;800&display=swap';
const FONT_PIXEL = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap';
const FONT_SERIF = 'https://fonts.googleapis.com/css2?family=Fraunces:wght@700;900&display=swap';
const FONT_MONO = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@700;800&display=swap';
const FONT_HAND = 'https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap';

const STYLE_SEEDS: StyleSeed[] = [
  // === FAMÍLIA A: 3D & CINEMA (7) ===
  {
    id: 'pixar-3d',
    name: 'Pixar 3D',
    family: '3D & Cinema',
    tagline: '3D cinematográfico amigável, luz quente e subsurface macio',
    description: 'Animação 3D de estúdio com formas orgânicas suaves, iluminação quente com rim light azulado e acabamento acolhedor.',
    whenToUse: 'Storytelling emocional, mascotes, explicadores amigáveis e produtos B2C.',
    tags: ['3d', 'pixar', 'warm', 'subsurface', 'studio'],
    canvasBg: 'radial-gradient(circle at 30% 20%, #2563EB, #1E1B4B 68%, #0B1120)',
    surfaceBg: 'linear-gradient(155deg, #1E293B, #0F172A)',
    surfaceText: '#F8FAFC',
    surfaceAlt: '#38BDF8',
    primary: '#F97316',
    onPrimary: '#FFFFFF',
    secondary: '#38BDF8',
    accent: '#FACC15',
    textPrimary: '#FFFFFF',
    textMuted: '#BAE6FD',
    borderColor: 'rgba(255,255,255,0.38)',
    borderWidthPx: 2,
    radiusPx: 24,
    shadowStyle: '0 20px 38px rgba(0,0,0,0.52), inset 0 2px 5px rgba(255,255,255,0.28)',
    fontDisplay: "'Fredoka'",
    textShadow: '0 4px 14px rgba(15,23,42,0.55)',
    material: 'subsurface-3d',
    textureOverlay: 'none',
    cssFilter: 'saturate(1.14) contrast(1.04)',
    vignetteStrength: 0.24,
    grainOpacity: 0.04,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'Pixar 3D animation style, soft subsurface scattering, warm key light with cool rim light, expressive rounded shapes, Octane render, 8k',
    imagePromptNegative: 'flat 2d, harsh noise, dark horror, low poly, watermark',
    lightingDirective: 'Soft warm key light + sky blue rim bounce',
    colorGradingLut: 'pixar-warm-vibrant',
    googleFontsUrl: FONT_PLAYFUL,
    badgeText: 'STUDIO 3D',
    sampleMetric: '8K SSS',
    artSvg: `<svg viewBox="0 0 120 120"><defs><radialGradient id="pxs" cx="35%" cy="28%" r="70%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="52%" stop-color="#FB923C"/><stop offset="100%" stop-color="#C2410C"/></radialGradient></defs><circle cx="60" cy="60" r="44" fill="url(#pxs)"/><ellipse cx="44" cy="39" rx="15" ry="8" fill="#fff" opacity="0.58" transform="rotate(-24 44 39)"/><circle cx="47" cy="58" r="6" fill="#1E1B4B"/><circle cx="73" cy="58" r="6" fill="#1E1B4B"/><circle cx="45" cy="56" r="2" fill="#fff"/><circle cx="71" cy="56" r="2" fill="#fff"/><path d="M46 74 Q60 85 74 74" fill="none" stroke="#1E1B4B" stroke-width="4.5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'cinematic-3d',
    name: 'Cinematic 3D',
    family: '3D & Cinema',
    tagline: 'Fotorrealismo dramático anamórfico teal & orange',
    description: 'Visual de cinema AAA com iluminação volumétrica, reflexos metálicos profundos e flare horizontal anamórfico.',
    whenToUse: 'Lançamentos de alto valor, tecnologia, filmes institucionais e trailers.',
    tags: ['cinematic', '3d', 'anamorphic', 'octane', 'dramatic'],
    canvasBg: 'radial-gradient(circle at 72% 22%, #0E3A53, #060912 72%)',
    surfaceBg: 'rgba(10,16,30,0.92)',
    surfaceText: '#F8FAFC',
    surfaceAlt: '#0EA5E9',
    primary: '#0EA5E9',
    onPrimary: '#FFFFFF',
    secondary: '#F97316',
    accent: '#38BDF8',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    borderColor: 'rgba(56,189,248,0.48)',
    borderWidthPx: 1,
    radiusPx: 16,
    shadowStyle: '0 24px 48px rgba(0,0,0,0.85), 0 0 26px rgba(14,165,233,0.25)',
    fontDisplay: "'Plus Jakarta Sans'",
    textShadow: '0 4px 20px rgba(0,0,0,0.85)',
    material: 'pbr-cinema',
    textureOverlay: 'film-grain',
    cssFilter: 'contrast(1.1) saturate(1.06)',
    vignetteStrength: 0.42,
    grainOpacity: 0.12,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'Cinematic 3D Unreal Engine 5 render, teal and orange dramatic volumetric lighting, shallow depth of field, anamorphic lens flare, ultra detailed',
    imagePromptNegative: 'cartoon, flat, cheap plastic, washed out, text',
    lightingDirective: 'Volumetric rim light + anamorphic cyan flare',
    colorGradingLut: 'cinema-teal-orange',
    googleFontsUrl: FONT_MODERN,
    badgeText: 'ANAMORPHIC',
    sampleMetric: '24 FPS',
    artSvg: `<svg viewBox="0 0 120 120"><defs><linearGradient id="c3d" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs><polygon points="60,12 104,42 88,102 32,102 16,42" fill="url(#c3d)" stroke="#7DD3FC" stroke-width="2"/><line x1="2" y1="54" x2="118" y2="54" stroke="#F97316" stroke-width="3.5" opacity="0.9"/><circle cx="60" cy="54" r="10" fill="#FFF7ED"/></svg>`,
  },
  {
    id: '3d-animation',
    name: '3D Animation',
    family: '3D & Cinema',
    tagline: 'Motion design 3D limpo estilo Blender / Cinema 4D',
    description: 'Formas geométricas 3D com materiais acrílicos e foscos vibrantes, luz de estúdio limpa e estética tech moderna.',
    whenToUse: 'SaaS, aplicativos, fintechs e explicadores modernos de produto.',
    tags: ['blender', 'c4d', 'motion-3d', 'modern', 'acrylic'],
    canvasBg: 'radial-gradient(circle at 30% 20%, #3730A3, #0B0F24 76%)',
    surfaceBg: '#161B38',
    surfaceText: '#F8FAFC',
    surfaceAlt: '#818CF8',
    primary: '#6366F1',
    onPrimary: '#FFFFFF',
    secondary: '#34D399',
    accent: '#C084FC',
    textPrimary: '#FFFFFF',
    textMuted: '#C7D2FE',
    borderColor: 'rgba(165,180,252,0.5)',
    borderWidthPx: 2,
    radiusPx: 22,
    shadowStyle: '0 20px 42px rgba(0,0,0,0.6), inset 0 1px 2px rgba(255,255,255,0.3)',
    fontDisplay: "'Plus Jakarta Sans'",
    material: 'matte-3d',
    textureOverlay: 'none',
    cssFilter: 'saturate(1.1)',
    vignetteStrength: 0.25,
    grainOpacity: 0.04,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'Modern 3D motion design Blender Cinema 4D render, matte clay and frosted glass geometric shapes, soft studio softbox lighting, clean composition',
    imagePromptNegative: 'gritty, dirty, vintage grain, blurry, watermark',
    lightingDirective: 'Dual studio softboxes + violet bounce',
    colorGradingLut: 'c4d-pastel-pop',
    googleFontsUrl: FONT_MODERN,
    badgeText: 'BLENDER 3D',
    sampleMetric: 'C4D PRO',
    artSvg: `<svg viewBox="0 0 120 120"><defs><linearGradient id="b3g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#C084FC"/><stop offset="100%" stop-color="#4F46E5"/></linearGradient></defs><rect x="24" y="24" width="72" height="72" rx="22" fill="url(#b3g)" transform="rotate(14 60 60)"/><circle cx="80" cy="38" r="18" fill="#34D399"/></svg>`,
  },
  {
    id: 'cel-shaded-3d',
    name: '3D Cel-Shaded',
    family: '3D & Cinema',
    tagline: '3D com contorno ink e sombreamento em degraus',
    description: 'Volume tridimensional estilizado com sombras chapadas em degraus e contornos pretos estilo Spider-Verse.',
    whenToUse: 'Conteúdo jovem, cultura pop, tecnologia criativa e hooks de altíssimo impacto.',
    tags: ['cel-shaded', 'spider-verse', '3d-toon', 'ink'],
    canvasBg: 'linear-gradient(155deg, #1E1B4B, #581C87 58%, #0F172A)',
    surfaceBg: '#111827',
    surfaceText: '#FFFFFF',
    surfaceAlt: '#F43F5E',
    primary: '#F43F5E',
    onPrimary: '#FFFFFF',
    secondary: '#38BDF8',
    accent: '#FACC15',
    textPrimary: '#FFFFFF',
    textMuted: '#FDE047',
    borderColor: '#000000',
    borderWidthPx: 3,
    radiusPx: 14,
    shadowStyle: '6px 6px 0 #000000',
    fontDisplay: "'Plus Jakarta Sans'",
    textShadow: '2px 2px 0 #000',
    material: 'cel-3d',
    textureOverlay: 'halftone-dots',
    cssFilter: 'contrast(1.12) saturate(1.16)',
    vignetteStrength: 0.22,
    grainOpacity: 0.08,
    motionFeel: 'stop-motion-12fps',
    imagePromptPrefix: '3D cel-shaded toon render Spider-Verse style, bold black ink outlines, stepped flat shadows, vibrant cyan and magenta highlights, dynamic angle',
    imagePromptNegative: 'photorealistic, soft blurry gradient, washed out',
    lightingDirective: 'Hard cel-stepped key light + cyan rim',
    colorGradingLut: 'cel-pop-high',
    googleFontsUrl: FONT_MODERN,
    overlayCss: 'background-image:radial-gradient(rgba(255,255,255,0.08) 1px,transparent 1px);background-size:8px 8px;',
    badgeText: 'CEL 3D',
    sampleMetric: 'TOON 12F',
    artSvg: `<svg viewBox="0 0 120 120"><polygon points="60,12 104,36 104,84 60,108 16,84 16,36" fill="#38BDF8" stroke="#000" stroke-width="4"/><polygon points="60,12 104,36 60,60 16,36" fill="#FACC15" stroke="#000" stroke-width="4"/><polygon points="60,60 104,36 104,84 60,108" fill="#F43F5E" stroke="#000" stroke-width="4"/></svg>`,
  },
  {
    id: 'nextgen-realistic',
    name: 'Realista Nova Geração',
    family: '3D & Cinema',
    tagline: 'PBR 4K, vidro ótico, titânio e ray-tracing',
    description: 'Acabamento industrial de luxo com metais escovados, vidro de alta refração e iluminação fotorrealista.',
    whenToUse: 'Produtos premium, hardware, automóveis, finanças de alto padrão e Apple-style.',
    tags: ['realistic', 'pbr', 'raytracing', 'luxury', 'metal'],
    canvasBg: 'radial-gradient(circle at 50% 25%, #27272A, #050608 78%)',
    surfaceBg: '#14171F',
    surfaceText: '#F8FAFC',
    surfaceAlt: '#3F3F46',
    primary: '#F8FAFC',
    onPrimary: '#09090B',
    secondary: '#60A5FA',
    accent: '#38BDF8',
    textPrimary: '#FFFFFF',
    textMuted: '#A1A1AA',
    borderColor: 'rgba(255,255,255,0.28)',
    borderWidthPx: 1,
    radiusPx: 20,
    shadowStyle: '0 26px 50px rgba(0,0,0,0.88), inset 0 1px 1px rgba(255,255,255,0.35)',
    fontDisplay: "'Plus Jakarta Sans'",
    material: 'raytraced-pbr',
    textureOverlay: 'none',
    cssFilter: 'contrast(1.06)',
    vignetteStrength: 0.4,
    grainOpacity: 0.03,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'Next-gen photorealistic PBR 4K render, ray-traced glass and brushed titanium reflections, studio macro photography, crisp specular highlights',
    imagePromptNegative: 'cartoon, anime, low poly, drawing, grainy',
    lightingDirective: 'Precision studio strip reflections',
    colorGradingLut: 'neutral-luxury-pbr',
    googleFontsUrl: FONT_MODERN,
    badgeText: 'RAY-TRACED',
    sampleMetric: '4K PBR',
    artSvg: `<svg viewBox="0 0 120 120"><defs><linearGradient id="ngm" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F9FAFB"/><stop offset="45%" stop-color="#6B7280"/><stop offset="100%" stop-color="#111827"/></linearGradient></defs><circle cx="60" cy="60" r="42" fill="url(#ngm)" stroke="#E5E7EB" stroke-width="2"/><ellipse cx="46" cy="42" rx="18" ry="8" fill="#fff" opacity="0.45" transform="rotate(-32 46 42)"/></svg>`,
  },
  {
    id: 'toy-bricks',
    name: 'Toy Bricks',
    family: '3D & Cinema',
    tagline: 'Blocos de montar ABS brilhantes com pinos 3D',
    description: 'Estética modular inspirada em blocos de montar coloridos de plástico ABS brilhante e encaixes geométricos.',
    whenToUse: 'Explicar sistemas modulares, construção passo a passo e montagem de blocos.',
    tags: ['lego', 'bricks', 'modular', 'plastic', 'colorful'],
    canvasBg: 'radial-gradient(circle, #1D4ED8, #172554 78%)',
    surfaceBg: '#FFFFFF',
    surfaceText: '#0F172A',
    surfaceAlt: '#FACC15',
    primary: '#EF4444',
    onPrimary: '#FFFFFF',
    secondary: '#FACC15',
    accent: '#22C55E',
    textPrimary: '#FFFFFF',
    textMuted: '#FEF08A',
    borderColor: '#0F172A',
    borderWidthPx: 3,
    radiusPx: 10,
    shadowStyle: '0 8px 0 #0F172A, 0 16px 28px rgba(0,0,0,0.45)',
    fontDisplay: "'Fredoka'",
    material: 'abs-plastic',
    textureOverlay: 'brick-studs',
    cssFilter: 'saturate(1.18) contrast(1.04)',
    vignetteStrength: 0.18,
    grainOpacity: 0.02,
    motionFeel: 'stop-motion-12fps',
    imagePromptPrefix: 'Glossy ABS plastic toy bricks style, colorful modular building blocks with circular top studs, miniature macro studio lighting, playful 3D',
    imagePromptNegative: 'dark horror, blurry, watercolor, realistic human skin',
    lightingDirective: 'Bright miniature studio glossy highlights',
    colorGradingLut: 'toy-primary-bright',
    googleFontsUrl: FONT_PLAYFUL,
    overlayCss: 'background-image:radial-gradient(rgba(255,255,255,0.12) 4px,transparent 4.5px);background-size:24px 24px;',
    badgeText: 'ABS BRICKS',
    sampleMetric: 'MODULAR',
    artSvg: `<svg viewBox="0 0 120 120"><rect x="18" y="42" width="84" height="54" rx="6" fill="#EF4444" stroke="#7F1D1D" stroke-width="3"/><rect x="28" y="28" width="22" height="14" rx="3" fill="#F87171" stroke="#7F1D1D" stroke-width="3"/><rect x="70" y="28" width="22" height="14" rx="3" fill="#F87171" stroke="#7F1D1D" stroke-width="3"/><rect x="30" y="56" width="60" height="14" rx="4" fill="#FACC15"/></svg>`,
  },
  {
    id: 'voxel-world',
    name: 'Mundo de Voxels',
    family: '3D & Cinema',
    tagline: 'Cubos 3D isométricos estilo MagicaVoxel',
    description: 'Universo construído em cubos tridimensionais iluminados por luz global suave e cores vibrantes.',
    whenToUse: 'Games, metaverso, arquitetura digital, IA criativa e explicações espaciais.',
    tags: ['voxel', 'magicavoxel', 'cubes', 'isometric', '3d'],
    canvasBg: 'linear-gradient(160deg, #0F766E, #0F172A 78%)',
    surfaceBg: '#0D2B2A',
    surfaceText: '#F0FDFA',
    surfaceAlt: '#2DD4BF',
    primary: '#2DD4BF',
    onPrimary: '#042F2E',
    secondary: '#F59E0B',
    accent: '#FDE047',
    textPrimary: '#F0FDFA',
    textMuted: '#99F6E4',
    borderColor: '#5EEAD4',
    borderWidthPx: 2,
    radiusPx: 6,
    shadowStyle: '7px 7px 0 rgba(2,6,23,0.78)',
    fontDisplay: "'JetBrains Mono'",
    material: 'voxel-blocks',
    textureOverlay: 'none',
    cssFilter: 'contrast(1.06) saturate(1.12)',
    vignetteStrength: 0.22,
    grainOpacity: 0.03,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'MagicaVoxel 3D voxel art diorama, tiny isometric cubic blocks, crisp global illumination shadows, vivid turquoise and warm amber palette',
    imagePromptNegative: 'smooth curves, blurry, photorealistic organic',
    lightingDirective: 'Isometric directional sunlight + soft GI',
    colorGradingLut: 'voxel-crisp',
    googleFontsUrl: FONT_MONO,
    badgeText: 'VOXEL 3D',
    sampleMetric: 'ISO CUBE',
    artSvg: `<svg viewBox="0 0 120 120"><polygon points="60,18 96,38 60,58 24,38" fill="#5EEAD4"/><polygon points="24,38 60,58 60,98 24,78" fill="#0D9488"/><polygon points="96,38 60,58 60,98 96,78" fill="#115E59"/><polygon points="60,28 78,38 60,48 42,38" fill="#FDE047"/></svg>`,
  },

  // === FAMÍLIA B: ARTESANAL & TÁTIL (6) ===
  {
    id: 'crayon-drawing',
    name: 'Crayon Drawing',
    family: 'Artesanal & Tátil',
    tagline: 'Giz de cera colorido sobre papel creme artesanal',
    description: 'Traços expressivos de giz de cera sobre folha texturizada, transmitindo espontaneidade e criatividade humana.',
    whenToUse: 'Conteúdo educativo, ideias criativas, bastidores e storytelling humano.',
    tags: ['crayon', 'drawing', 'paper', 'handmade', 'kids'],
    canvasBg: 'radial-gradient(circle, #FFFBEB, #FDE68A 86%)',
    surfaceBg: '#FFFFFF',
    surfaceText: '#1C1917',
    surfaceAlt: '#FEF3C7',
    primary: '#EA580C',
    onPrimary: '#FFFFFF',
    secondary: '#2563EB',
    accent: '#16A34A',
    textPrimary: '#1C1917',
    textMuted: '#78350F',
    borderColor: '#EA580C',
    borderWidthPx: 3,
    borderStyle: 'dashed',
    radiusPx: 18,
    shadowStyle: '5px 6px 0 rgba(234,88,12,0.32)',
    fontDisplay: "'Patrick Hand'",
    material: 'wax-crayon',
    textureOverlay: 'paper-grain',
    cssFilter: 'contrast(1.03) saturate(1.12)',
    vignetteStrength: 0.08,
    grainOpacity: 0.16,
    motionFeel: 'organic-boil',
    imagePromptPrefix: 'Hand-drawn wax crayon illustration on textured warm cream sketchbook paper, rough waxy strokes, charming naive colorful art',
    imagePromptNegative: '3d render, glossy metal, cyberpunk, neon, photographic',
    lightingDirective: 'Flat warm daylight on textured paper',
    colorGradingLut: 'warm-paper-crayon',
    googleFontsUrl: FONT_HAND,
    badgeText: 'WAX CRAYON',
    sampleMetric: 'HAND ART',
    artSvg: `<svg viewBox="0 0 120 120"><path d="M20 88 Q60 16 100 88" fill="none" stroke="#EA580C" stroke-width="11" stroke-linecap="round"/><path d="M34 88 Q60 36 86 88" fill="none" stroke="#2563EB" stroke-width="9" stroke-linecap="round"/><circle cx="88" cy="28" r="14" fill="#FACC15" stroke="#CA8A04" stroke-width="3" stroke-dasharray="4 3"/></svg>`,
  },
  {
    id: 'sand-animation',
    name: 'Sand Animation',
    family: 'Artesanal & Tátil',
    tagline: 'Mesa de luz dourada com silhuetas de areia',
    description: 'Estética poética de arte na areia sobre mesa iluminada em âmbar quente com grãos e sombras orgânicas.',
    whenToUse: 'Narrativas emocionantes, histórias de origem, superação e reflexões profundas.',
    tags: ['sand', 'backlit', 'amber', 'poetic', 'organic'],
    canvasBg: 'radial-gradient(circle at 50% 42%, #D97706, #78350F 66%, #1F0E03)',
    surfaceBg: '#271204',
    surfaceText: '#FFFBEB',
    surfaceAlt: '#B45309',
    primary: '#F59E0B',
    onPrimary: '#1F0E03',
    secondary: '#FDE68A',
    accent: '#FCD34D',
    textPrimary: '#FFFBEB',
    textMuted: '#FDE68A',
    borderColor: '#F59E0B',
    borderWidthPx: 2,
    radiusPx: 20,
    shadowStyle: '0 18px 38px rgba(24,10,2,0.82)',
    fontDisplay: "'Fraunces'",
    textShadow: '0 2px 12px rgba(31,14,3,0.85)',
    material: 'backlit-sand',
    textureOverlay: 'sand-grain',
    cssFilter: 'sepia(0.22) contrast(1.08)',
    vignetteStrength: 0.42,
    grainOpacity: 0.22,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'Backlit sand art animation on golden glowing light table, delicate dark sand silhouettes, warm amber luminance, organic granular texture',
    imagePromptNegative: 'neon blue, cold plastic, pixel art, harsh digital',
    lightingDirective: 'Warm golden light-table underglow',
    colorGradingLut: 'amber-sand-glow',
    googleFontsUrl: FONT_SERIF,
    badgeText: 'SAND ART',
    sampleMetric: 'AMBER',
    artSvg: `<svg viewBox="0 0 120 120"><circle cx="60" cy="46" r="24" fill="#FEF3C7" opacity="0.9"/><path d="M8 92 Q42 62 72 82 T112 76 L112 108 L8 108 Z" fill="#451A03"/><path d="M8 100 Q55 76 112 96 L112 108 L8 108 Z" fill="#1F0E03"/></svg>`,
  },
  {
    id: 'needle-felt',
    name: 'Needle Felt',
    family: 'Artesanal & Tátil',
    tagline: 'Lã feltrada macia com costura artesanal pastel',
    description: 'Textura fofa de bonecos e cenários feitos de lã feltrada com bordas costuradas e paleta suave aconchegante.',
    whenToUse: 'Marcas afetivas, bem-estar, educação, artesanato e conteúdo encantador.',
    tags: ['felt', 'wool', 'craft', 'cozy', 'stop-motion'],
    canvasBg: 'radial-gradient(circle, #FDF2F8, #FBCFE8 76%, #F472B6)',
    surfaceBg: '#FFFFFF',
    surfaceText: '#4C1D95',
    surfaceAlt: '#FCE7F3',
    primary: '#DB2777',
    onPrimary: '#FFFFFF',
    secondary: '#8B5CF6',
    accent: '#F59E0B',
    textPrimary: '#4C1D95',
    textMuted: '#9D174D',
    borderColor: '#DB2777',
    borderWidthPx: 2,
    borderStyle: 'dashed',
    radiusPx: 28,
    shadowStyle: '0 14px 26px rgba(157,23,77,0.2)',
    fontDisplay: "'Fredoka'",
    material: 'wool-felt',
    textureOverlay: 'felt-fibers',
    cssFilter: 'contrast(1.0) saturate(1.06)',
    vignetteStrength: 0.1,
    grainOpacity: 0.2,
    motionFeel: 'stop-motion-12fps',
    imagePromptPrefix: 'Handcrafted needle felted wool miniature diorama, fuzzy soft wool fibers, cozy pastel studio lighting, tactile stop-motion craft aesthetic',
    imagePromptNegative: 'chrome metal, sharp cyber, glossy plastic, dark horror',
    lightingDirective: 'Soft diffused tabletop miniature light',
    colorGradingLut: 'pastel-wool-soft',
    googleFontsUrl: FONT_PLAYFUL,
    badgeText: 'WOOL FELT',
    sampleMetric: 'CRAFT',
    artSvg: `<svg viewBox="0 0 120 120"><path d="M30 80 A18 18 0 0 1 42 46 A24 24 0 0 1 84 52 A16 16 0 0 1 90 80 Z" fill="#FFFFFF" stroke="#DB2777" stroke-width="3.5" stroke-dasharray="5 4"/><circle cx="52" cy="64" r="4" fill="#4C1D95"/><circle cx="70" cy="64" r="4" fill="#4C1D95"/><path d="M56 72 Q61 77 66 72" fill="none" stroke="#DB2777" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'tin-toy',
    name: 'Tin Toy',
    family: 'Artesanal & Tátil',
    tagline: 'Brinquedo metálico litografado vintage anos 50',
    description: 'Chapas de metal pintadas com rebites, brilho cromado e paleta retrô vermelho, turquesa e creme dos anos 1950.',
    whenToUse: 'Curiosidades, nostalgia criativa, produtos retrô e narrativas inventivas.',
    tags: ['tin-toy', 'retro-50s', 'metal', 'vintage', 'chrome'],
    canvasBg: 'radial-gradient(circle, #0D9488, #115E59 76%)',
    surfaceBg: '#FEF3C7',
    surfaceText: '#1C1917',
    surfaceAlt: '#DC2626',
    primary: '#DC2626',
    onPrimary: '#FFFFFF',
    secondary: '#0D9488',
    accent: '#F59E0B',
    textPrimary: '#FFFBEB',
    textMuted: '#FDE68A',
    borderColor: '#451A03',
    borderWidthPx: 3,
    radiusPx: 14,
    shadowStyle: '0 8px 0 #451A03',
    fontDisplay: "'Fraunces'",
    material: 'painted-tin',
    textureOverlay: 'film-grain',
    cssFilter: 'sepia(0.1) contrast(1.06)',
    vignetteStrength: 0.26,
    grainOpacity: 0.12,
    motionFeel: 'stop-motion-12fps',
    imagePromptPrefix: '1950s vintage lithographed tin toy robot aesthetic, painted sheet metal with slight patina, chrome wind-up key, retro red and turquoise palette',
    imagePromptNegative: 'modern minimalist flat, cyberpunk neon, soft wool',
    lightingDirective: 'Warm tungsten specular metal reflections',
    colorGradingLut: 'retro-tin-50s',
    googleFontsUrl: FONT_SERIF,
    badgeText: 'RETRO 1950s',
    sampleMetric: 'METAL',
    artSvg: `<svg viewBox="0 0 120 120"><rect x="26" y="30" width="68" height="62" rx="12" fill="#DC2626" stroke="#451A03" stroke-width="3.5"/><rect x="38" y="44" width="44" height="18" rx="6" fill="#FEF3C7" stroke="#451A03" stroke-width="2"/><circle cx="48" cy="53" r="4.5" fill="#0D9488"/><circle cx="72" cy="53" r="4.5" fill="#0D9488"/><line x1="60" y1="12" x2="60" y2="30" stroke="#F59E0B" stroke-width="4.5"/><circle cx="60" cy="12" r="6" fill="#F59E0B"/></svg>`,
  },
  {
    id: 'claymation',
    name: 'Claymation',
    family: 'Artesanal & Tátil',
    tagline: 'Massinha de modelar stop-motion com textura tátil',
    description: 'Elementos moldados em massinha colorida fosca com bordas macias e iluminação de estúdio de miniatura.',
    whenToUse: 'Vídeos divertidos, explicadores memoráveis e diferenciação visual instantânea.',
    tags: ['claymation', 'clay', 'stop-motion', 'tactile'],
    canvasBg: 'radial-gradient(circle, #0284C7, #0C4A6E 78%)',
    surfaceBg: '#FEF9C3',
    surfaceText: '#1E293B',
    surfaceAlt: '#FB7185',
    primary: '#E11D48',
    onPrimary: '#FFFFFF',
    secondary: '#22C55E',
    accent: '#F97316',
    textPrimary: '#FFFFFF',
    textMuted: '#BAE6FD',
    borderColor: '#CA8A04',
    borderWidthPx: 3,
    radiusPx: 28,
    shadowStyle: '0 14px 24px rgba(12,74,110,0.5), inset 0 -4px 8px rgba(0,0,0,0.12)',
    fontDisplay: "'Fredoka'",
    material: 'polymer-clay',
    textureOverlay: 'paper-grain',
    cssFilter: 'saturate(1.16) contrast(1.04)',
    vignetteStrength: 0.16,
    grainOpacity: 0.1,
    motionFeel: 'stop-motion-12fps',
    imagePromptPrefix: 'Hand-sculpted polymer claymation stop-motion scene, subtle fingerprint texture on matte colorful clay, miniature studio lighting, charming Aardman style',
    imagePromptNegative: 'sharp vector, glossy chrome, cyberpunk, 2d flat',
    lightingDirective: 'Warm stop-motion miniature top light',
    colorGradingLut: 'clay-vibrant-matte',
    googleFontsUrl: FONT_PLAYFUL,
    badgeText: 'CLAY 12FPS',
    sampleMetric: 'TÁCTIL',
    artSvg: `<svg viewBox="0 0 120 120"><rect x="20" y="30" width="80" height="62" rx="28" fill="#FB7185"/><ellipse cx="44" cy="44" rx="16" ry="7" fill="#FFF" opacity="0.48"/><circle cx="46" cy="60" r="6" fill="#1E293B"/><circle cx="74" cy="60" r="6" fill="#1E293B"/><circle cx="44" cy="58" r="2" fill="#fff"/><circle cx="72" cy="58" r="2" fill="#fff"/></svg>`,
  },
  {
    id: 'storybook',
    name: 'Storybook',
    family: 'Artesanal & Tátil',
    tagline: 'Livro ilustrado clássico em guache e papel pergaminho',
    description: 'Estética literária acolhedora com papel creme, molduras douradas delicadas e tipografia serifada clássica.',
    whenToUse: 'Contação de histórias, fábulas de marca, educação e livros/cursos.',
    tags: ['storybook', 'gouache', 'book', 'serif', 'warm'],
    canvasBg: 'radial-gradient(circle, #FDF6E3, #E6D5B8 82%)',
    surfaceBg: '#FFFDF7',
    surfaceText: '#292524',
    surfaceAlt: '#F3E8D2',
    primary: '#B45309',
    onPrimary: '#FFFFFF',
    secondary: '#15803D',
    accent: '#D97706',
    textPrimary: '#292524',
    textMuted: '#78350F',
    borderColor: '#B45309',
    borderWidthPx: 2,
    borderStyle: 'double',
    radiusPx: 14,
    shadowStyle: '0 14px 28px rgba(41,37,36,0.18)',
    fontDisplay: "'Fraunces'",
    material: 'gouache-book',
    textureOverlay: 'paper-grain',
    cssFilter: 'sepia(0.08) contrast(1.03)',
    vignetteStrength: 0.14,
    grainOpacity: 0.14,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'Classic children storybook gouache and watercolor illustration on warm parchment paper, whimsical painterly details, golden hour glow',
    imagePromptNegative: 'cyberpunk, neon, dark metal, harsh 3d',
    lightingDirective: 'Soft golden storybook ambience',
    colorGradingLut: 'storybook-parchment',
    googleFontsUrl: FONT_SERIF,
    badgeText: 'STORYBOOK',
    sampleMetric: 'GUACHE',
    artSvg: `<svg viewBox="0 0 120 120"><path d="M18 32 Q60 22 60 36 L60 94 Q40 84 18 92 Z" fill="#FFFDF7" stroke="#B45309" stroke-width="3"/><path d="M102 32 Q60 22 60 36 L60 94 Q80 84 102 92 Z" fill="#FEF3C7" stroke="#B45309" stroke-width="3"/><circle cx="80" cy="54" r="10" fill="#D97706" opacity="0.65"/></svg>`,
  },

  // === FAMÍLIA C: ILUSTRAÇÃO, NEON & ANIME (8) ===
  {
    id: 'neon-line',
    name: 'Neon Line',
    family: 'Ilustração & Anime',
    tagline: 'Linhas vetoriais neon elétricas sobre preto absoluto',
    description: 'Contornos luminosos em ciano e magenta sobre fundo preto puro com efeito bloom e alto impacto noturno.',
    whenToUse: 'Vídeos de IA, tecnologia, automação, hooks futuristas e retenção noturna.',
    tags: ['neon', 'line-art', 'glow', 'cyber', 'electric'],
    canvasBg: 'radial-gradient(circle at 50% 42%, #180B33, #030308 78%)',
    surfaceBg: '#090C1C',
    surfaceText: '#ECFEFF',
    surfaceAlt: '#22D3EE',
    primary: '#22D3EE',
    onPrimary: '#030712',
    secondary: '#F472B6',
    accent: '#A855F7',
    textPrimary: '#ECFEFF',
    textMuted: '#67E8F9',
    borderColor: '#22D3EE',
    borderWidthPx: 2,
    radiusPx: 18,
    shadowStyle: '0 0 24px rgba(34,211,238,0.42), inset 0 0 12px rgba(244,114,182,0.2)',
    fontDisplay: "'Plus Jakarta Sans'",
    textShadow: '0 0 16px rgba(34,211,238,0.75)',
    material: 'neon-wire',
    textureOverlay: 'none',
    cssFilter: 'contrast(1.1) saturate(1.22)',
    vignetteStrength: 0.34,
    grainOpacity: 0.04,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'Glowing neon line art on pure black background, electric cyan and hot magenta luminous outlines, synthwave wireframe bloom, crisp vector glow',
    imagePromptNegative: 'pastel paper, daylight beige, muddy brown, blurry',
    lightingDirective: 'Self-emissive cyan & magenta neon bloom',
    colorGradingLut: 'neon-electric',
    googleFontsUrl: FONT_MODERN,
    badgeText: 'NEON BLOOM',
    sampleMetric: 'CYBER',
    artSvg: `<svg viewBox="0 0 120 120"><polygon points="60,14 104,92 16,92" fill="none" stroke="#22D3EE" stroke-width="4"/><circle cx="60" cy="64" r="24" fill="none" stroke="#F472B6" stroke-width="4"/></svg>`,
  },
  {
    id: 'fairy-tale-anime',
    name: 'Fairy Tale Anime',
    family: 'Ilustração & Anime',
    tagline: 'Anime pictórico mágico estilo Ghibli em aquarela',
    description: 'Céus celestes luminosos, brilhos suaves e atmosfera encantada inspirada em filmes de anime clássico.',
    whenToUse: 'Histórias inspiradoras, viagens, sonhos, lifestyle e criatividade.',
    tags: ['anime', 'ghibli', 'fairy-tale', 'watercolor', 'magic'],
    canvasBg: 'linear-gradient(170deg, #0284C7, #6366F1 58%, #FDE68A)',
    surfaceBg: '#FFFFFF',
    surfaceText: '#1E1B4B',
    surfaceAlt: '#E0E7FF',
    primary: '#4F46E5',
    onPrimary: '#FFFFFF',
    secondary: '#0EA5E9',
    accent: '#F59E0B',
    textPrimary: '#FFFFFF',
    textMuted: '#FEF3C7',
    borderColor: '#4F46E5',
    borderWidthPx: 2,
    radiusPx: 22,
    shadowStyle: '0 16px 34px rgba(30,27,75,0.28)',
    fontDisplay: "'Fraunces'",
    textShadow: '0 2px 10px rgba(30,27,75,0.45)',
    material: 'watercolor-anime',
    textureOverlay: 'paper-grain',
    cssFilter: 'saturate(1.12)',
    vignetteStrength: 0.14,
    grainOpacity: 0.08,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'Studio Ghibli fairy tale anime painting, lush painterly watercolor clouds, warm sunlight rays, magical floating sparkles, cinematic anime background',
    imagePromptNegative: 'harsh horror, dark gritty, pixelated, plastic 3d',
    lightingDirective: 'Ethereal golden sky bounce + soft sparkles',
    colorGradingLut: 'ghibli-sky-warm',
    googleFontsUrl: FONT_SERIF,
    badgeText: 'ANIME MAGIC',
    sampleMetric: 'GHIBLI',
    artSvg: `<svg viewBox="0 0 120 120"><circle cx="60" cy="58" r="36" fill="#FEF3C7" opacity="0.92"/><path d="M18 84 Q44 64 72 78 T106 74 L106 96 L18 96 Z" fill="#FFFFFF"/><path d="M60 16 L64 29 L77 33 L64 37 L60 50 L56 37 L43 33 L56 29 Z" fill="#F59E0B"/></svg>`,
  },
  {
    id: 'anime-hd',
    name: '2D Alta Definição (Anime HD)',
    family: 'Ilustração & Anime',
    tagline: 'Anime moderno 2D HD com speedlines e alto contraste',
    description: 'Linhas afiadas em alta definição, sombreamento cel-shaded preciso e linhas cinéticas de ação.',
    whenToUse: 'Conteúdo energético, superação, produtividade agressiva e ritmo acelerado.',
    tags: ['anime', '2d-hd', 'speedlines', 'action', 'sharp'],
    canvasBg: 'linear-gradient(145deg, #0F172A, #1E3A8A 60%, #020617)',
    surfaceBg: '#0B1224',
    surfaceText: '#FFFFFF',
    surfaceAlt: '#EF4444',
    primary: '#EF4444',
    onPrimary: '#FFFFFF',
    secondary: '#38BDF8',
    accent: '#FACC15',
    textPrimary: '#FFFFFF',
    textMuted: '#93C5FD',
    borderColor: '#38BDF8',
    borderWidthPx: 2,
    radiusPx: 10,
    shadowStyle: '6px 6px 0 #EF4444',
    fontDisplay: "'Plus Jakarta Sans'",
    textShadow: '0 2px 12px rgba(56,189,248,0.55)',
    material: 'hd-anime',
    textureOverlay: 'none',
    cssFilter: 'contrast(1.12) saturate(1.16)',
    vignetteStrength: 0.28,
    grainOpacity: 0.04,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'Modern high-definition 2D anime key visual, sharp clean lineart, dramatic cel-shading, dynamic action speedlines, vibrant glowing accents',
    imagePromptNegative: 'blurry, western 3d, muddy watercolor, low res',
    lightingDirective: 'Sharp anime rim highlight + dramatic contrast',
    colorGradingLut: 'anime-hd-punch',
    googleFontsUrl: FONT_MODERN,
    badgeText: '2D ANIME HD',
    sampleMetric: 'SHONEN',
    artSvg: `<svg viewBox="0 0 120 120"><line x1="10" y1="20" x2="110" y2="100" stroke="#38BDF8" stroke-width="3" opacity="0.6"/><line x1="110" y1="20" x2="10" y2="100" stroke="#EF4444" stroke-width="3" opacity="0.6"/><polygon points="62,14 34,66 58,66 50,106 88,52 62,52" fill="#FACC15" stroke="#020617" stroke-width="3"/></svg>`,
  },
  {
    id: 'rubber-hose',
    name: 'Rubber Hose',
    family: 'Ilustração & Anime',
    tagline: 'Animação clássica anos 30 preto, creme e sépia',
    description: 'Traços pretos grossos, estética de desenho antigo em película vintage, starbursts e grão analógico.',
    whenToUse: 'Vídeos criativos com humor ácido, storytelling retrô e contraste visual único.',
    tags: ['rubber-hose', '1930s', 'vintage-cartoon', 'sepia', 'ink'],
    canvasBg: 'radial-gradient(circle, #F5EFE0, #D6C7A9 82%)',
    surfaceBg: '#FAF6EB',
    surfaceText: '#1C1917',
    surfaceAlt: '#1C1917',
    primary: '#1C1917',
    onPrimary: '#FAF6EB',
    secondary: '#991B1B',
    accent: '#D97706',
    textPrimary: '#1C1917',
    textMuted: '#57534E',
    borderColor: '#1C1917',
    borderWidthPx: 4,
    radiusPx: 18,
    shadowStyle: '7px 7px 0 #1C1917',
    fontDisplay: "'Fraunces'",
    material: 'ink-vintage',
    textureOverlay: 'film-grain',
    cssFilter: 'sepia(0.24) contrast(1.1)',
    vignetteStrength: 0.34,
    grainOpacity: 0.22,
    motionFeel: 'organic-boil',
    imagePromptPrefix: '1930s vintage rubber hose cartoon animation style, pie-cut eyes, thick black ink outlines, aged sepia cream paper grain, Cuphead Fleischer style',
    imagePromptNegative: 'modern 3d, neon cyberpunk, photographic, sleek gradients',
    lightingDirective: 'Flat vintage celluloid projection',
    colorGradingLut: 'vintage-1930s-sepia',
    googleFontsUrl: FONT_SERIF,
    badgeText: '1930s INK',
    sampleMetric: 'VINTAGE',
    artSvg: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="38" fill="#1C1917"/><ellipse cx="48" cy="54" rx="8" ry="13" fill="#FAF6EB"/><ellipse cx="72" cy="54" rx="8" ry="13" fill="#FAF6EB"/><path d="M51 50 L56 54 L51 58 Z" fill="#1C1917"/><path d="M75 50 L80 54 L75 58 Z" fill="#1C1917"/><path d="M40 74 Q60 88 80 74" fill="none" stroke="#FAF6EB" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'cartoon',
    name: 'Cartoon 2D',
    family: 'Ilustração & Anime',
    tagline: 'Contornos pretos marcantes, cores pop e sombras duras',
    description: 'Visual vibrante de desenho animado moderno com cores saturadas, formas expressivas e leitura super rápida.',
    whenToUse: 'Vídeos virais, entretenimento, dicas rápidas e conteúdo de alta energia.',
    tags: ['cartoon', '2d', 'pop', 'bold', 'fun'],
    canvasBg: 'radial-gradient(circle, #38BDF8, #1D4ED8 82%)',
    surfaceBg: '#FFFFFF',
    surfaceText: '#0F172A',
    surfaceAlt: '#FACC15',
    primary: '#FACC15',
    onPrimary: '#0F172A',
    secondary: '#FB7185',
    accent: '#22C55E',
    textPrimary: '#FFFFFF',
    textMuted: '#FEF08A',
    borderColor: '#0F172A',
    borderWidthPx: 3,
    radiusPx: 20,
    shadowStyle: '6px 7px 0 #0F172A',
    fontDisplay: "'Fredoka'",
    textShadow: '2px 2px 0 #0F172A',
    material: 'cel-flat',
    textureOverlay: 'none',
    cssFilter: 'saturate(1.18) contrast(1.06)',
    vignetteStrength: 0.1,
    grainOpacity: 0.02,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'Vibrant modern 2D cartoon illustration, bold clean black outlines, bright saturated flat colors, expressive playful character design',
    imagePromptNegative: 'photorealistic, dark moody, blurry, grainy',
    lightingDirective: 'Bright flat cartoon pop lighting',
    colorGradingLut: 'cartoon-vivid',
    googleFontsUrl: FONT_PLAYFUL,
    badgeText: 'CARTOON POP',
    sampleMetric: 'TOON 2D',
    artSvg: `<svg viewBox="0 0 120 120"><polygon points="60,12 73,42 106,44 80,66 88,98 60,80 32,98 40,66 14,44 47,42" fill="#FACC15" stroke="#0F172A" stroke-width="4" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'flat-vector',
    name: 'Flat Vector',
    family: 'Ilustração & Anime',
    tagline: 'Editorial geométrico limpo estilo Kurzgesagt / SaaS',
    description: 'Composição vetorial minimalista com geometria precisa, gradientes suaves e hierarquia tipográfica impecável.',
    whenToUse: 'Explicadores científicos, negócios, infográficos e produtos digitais.',
    tags: ['flat', 'vector', 'kurzgesagt', 'editorial', 'clean'],
    canvasBg: 'linear-gradient(160deg, #0F172A, #1E293B 78%)',
    surfaceBg: '#1E293B',
    surfaceText: '#F8FAFC',
    surfaceAlt: '#38BDF8',
    primary: '#38BDF8',
    onPrimary: '#020617',
    secondary: '#FB7185',
    accent: '#34D399',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    borderColor: 'rgba(148,163,184,0.38)',
    borderWidthPx: 1,
    radiusPx: 18,
    shadowStyle: '0 16px 32px rgba(2,6,23,0.45)',
    fontDisplay: "'Plus Jakarta Sans'",
    material: 'vector-clean',
    textureOverlay: 'none',
    cssFilter: 'saturate(1.08)',
    vignetteStrength: 0.14,
    grainOpacity: 0.0,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'Clean flat vector editorial illustration Kurzgesagt style, crisp geometric shapes, vibrant color blocks, no outlines, modern infographic art',
    imagePromptNegative: 'messy sketch, photorealistic, grunge grain, 3d realistic',
    lightingDirective: 'Clean graphic gradient shading',
    colorGradingLut: 'vector-editorial',
    googleFontsUrl: FONT_MODERN,
    badgeText: 'FLAT VECTOR',
    sampleMetric: 'SVG PRO',
    artSvg: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="34" fill="#38BDF8"/><ellipse cx="60" cy="60" rx="52" ry="14" fill="none" stroke="#FB7185" stroke-width="5" transform="rotate(-18 60 60)"/><circle cx="92" cy="34" r="9" fill="#34D399"/></svg>`,
  },
  {
    id: 'comic-book',
    name: 'Comic Book',
    family: 'Ilustração & Anime',
    tagline: 'HQ com retícula halftone, quadros fortes e alto contraste',
    description: 'Estética de história em quadrinhos com pontos halftone, cards brancos de tinta preta e botões vermelhos com 100% de leitura.',
    whenToUse: 'Hooks chamativos, storytelling de superação, comparativos e vendas.',
    tags: ['comic', 'hq', 'halftone', 'pop-art', 'bold'],
    canvasBg: 'radial-gradient(circle, #FDE047, #EAB308 82%)',
    surfaceBg: '#FFFFFF',
    surfaceText: '#09090B',
    surfaceAlt: '#EF4444',
    primary: '#EF4444',
    onPrimary: '#FFFFFF',
    secondary: '#2563EB',
    accent: '#2563EB',
    textPrimary: '#09090B',
    textMuted: '#27272A',
    borderColor: '#09090B',
    borderWidthPx: 4,
    radiusPx: 6,
    shadowStyle: '7px 7px 0 #09090B',
    fontDisplay: "'Bangers'",
    fontBody: "'Plus Jakarta Sans'",
    letterSpacing: '0.06em',
    textShadow: 'none',
    material: 'halftone-comic',
    textureOverlay: 'halftone-dots',
    cssFilter: 'contrast(1.1) saturate(1.18)',
    vignetteStrength: 0.1,
    grainOpacity: 0.08,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'Classic superhero comic book art style, bold ink linework, Ben-Day halftone dots texture, vibrant red yellow cyan palette, dynamic comic panel',
    imagePromptNegative: 'photorealistic, soft pastel, minimalist monochrome',
    lightingDirective: 'High-contrast ink shadows + halftone midtones',
    colorGradingLut: 'comic-pop-print',
    googleFontsUrl: FONT_COMIC,
    overlayCss: 'background-image:radial-gradient(rgba(9,9,11,0.12) 1.5px,transparent 1.5px);background-size:9px 9px;',
    badgeText: 'POW! COMIC',
    sampleMetric: 'HQ POP',
    artSvg: `<svg viewBox="0 0 120 120"><polygon points="60,8 72,34 102,22 86,52 112,70 82,78 90,108 60,88 30,108 38,78 8,70 34,52 18,22 48,34" fill="#EF4444" stroke="#09090B" stroke-width="4"/><text x="60" y="68" text-anchor="middle" fill="#FDE047" font-size="22" font-weight="900" stroke="#09090B" stroke-width="1.5">BOOM!</text></svg>`,
  },
  {
    id: 'hand-painted-indie',
    name: 'Indie Pintado à Mão',
    family: 'Ilustração & Anime',
    tagline: 'Pinceladas digitais expressivas e luz atmosférica',
    description: 'Arte autoral inspirada em jogos indie pintados à mão com pinceladas ricas, contraste poético e personalidade.',
    whenToUse: 'Storytelling autoral, cultura criativa, games indie e marcas com forte identidade.',
    tags: ['indie', 'hand-painted', 'painterly', 'artistic'],
    canvasBg: 'radial-gradient(circle at 40% 28%, #312E81, #1E1B4B 62%, #09090B)',
    surfaceBg: '#1E1B4B',
    surfaceText: '#FEF3C7',
    surfaceAlt: '#F59E0B',
    primary: '#F59E0B',
    onPrimary: '#1E1B4B',
    secondary: '#818CF8',
    accent: '#FDE68A',
    textPrimary: '#FEF3C7',
    textMuted: '#C7D2FE',
    borderColor: '#F59E0B',
    borderWidthPx: 2,
    radiusPx: 16,
    shadowStyle: '0 20px 40px rgba(0,0,0,0.65)',
    fontDisplay: "'Fraunces'",
    material: 'hand-painted',
    textureOverlay: 'canvas-weave',
    cssFilter: 'contrast(1.06) saturate(1.1)',
    vignetteStrength: 0.34,
    grainOpacity: 0.14,
    motionFeel: 'organic-boil',
    imagePromptPrefix: 'Hand-painted indie game art style, expressive digital gouache brushstrokes, moody atmospheric indigo and warm lantern gold lighting',
    imagePromptNegative: 'sterile corporate vector, plastic 3d, pixelated',
    lightingDirective: 'Atmospheric lantern glow over deep indigo',
    colorGradingLut: 'indie-painterly',
    googleFontsUrl: FONT_SERIF,
    badgeText: 'INDIE ART',
    sampleMetric: 'GOUACHE',
    artSvg: `<svg viewBox="0 0 120 120"><circle cx="60" cy="56" r="36" fill="#F59E0B" opacity="0.24"/><path d="M60 18 C78 38 78 72 60 96 C42 72 42 38 60 18 Z" fill="#FDE68A" stroke="#F59E0B" stroke-width="3"/><circle cx="60" cy="56" r="8" fill="#FFFFFF"/></svg>`,
  },

  // === FAMÍLIA D: GAMES & RETRÔ (6) ===
  {
    id: 'pixel-art',
    name: 'Pixel Art',
    family: 'Games & Retrô',
    tagline: 'Pixels 16-bit nítidos, bordas escada e vibração retrô',
    description: 'Estética clássica de pixel art 16-bit com contornos em degrau, tipografia bitmap e paleta gamer vibrante.',
    whenToUse: 'Tecnologia, games, tutoriais gamificados e desafios em etapas.',
    tags: ['pixel-art', '16bit', 'retro', 'game', 'bitmap'],
    canvasBg: 'linear-gradient(180deg, #1E1B4B, #312E81 65%, #0F172A)',
    surfaceBg: '#0F172A',
    surfaceText: '#FFFFFF',
    surfaceAlt: '#22C55E',
    primary: '#22C55E',
    onPrimary: '#052E16',
    secondary: '#38BDF8',
    accent: '#FACC15',
    textPrimary: '#FFFFFF',
    textMuted: '#86EFAC',
    borderColor: '#FFFFFF',
    borderWidthPx: 3,
    radiusPx: 0,
    shadowStyle: '6px 6px 0 #000000',
    fontDisplay: "'Press Start 2P'",
    letterSpacing: '0.02em',
    material: 'pixel-crisp',
    textureOverlay: 'pixel-grid',
    cssFilter: 'contrast(1.08) saturate(1.16)',
    vignetteStrength: 0.2,
    grainOpacity: 0.04,
    motionFeel: 'stepped-8bit',
    imagePromptPrefix: 'Crisp 16-bit pixel art scene, sharp pixel grid edges, vibrant retro video game palette, charming SNES indie sprite art',
    imagePromptNegative: 'blurry anti-aliased, photorealistic, smooth 3d render',
    lightingDirective: 'Crisp stepped pixel highlights',
    colorGradingLut: 'snes-16bit',
    googleFontsUrl: FONT_PIXEL,
    badgeText: '16-BIT',
    sampleMetric: 'SNES',
    artSvg: `<svg viewBox="0 0 120 120" shape-rendering="crispEdges"><rect x="36" y="24" width="48" height="12" fill="#FACC15"/><rect x="24" y="36" width="72" height="48" fill="#22C55E"/><rect x="36" y="48" width="12" height="12" fill="#0F172A"/><rect x="72" y="48" width="12" height="12" fill="#0F172A"/><rect x="36" y="84" width="48" height="12" fill="#38BDF8"/></svg>`,
  },
  {
    id: 'arcade-tutorial',
    name: 'Tutorial de Arcade',
    family: 'Games & Retrô',
    tagline: 'Tela CRT com scanlines, HUD fliperama e INSERT COIN',
    description: 'Interface de fliperama clássico com linhas de varredura CRT, barras de pontuação e energia arcade.',
    whenToUse: 'Tutoriais passo a passo ("Fase 1, Fase 2"), dicas rápidas e rankings.',
    tags: ['arcade', 'crt', 'scanlines', 'tutorial', 'hud'],
    canvasBg: 'radial-gradient(circle, #18082E, #05020A 80%)',
    surfaceBg: '#0E061F',
    surfaceText: '#FFFFFF',
    surfaceAlt: '#EC4899',
    primary: '#EC4899',
    onPrimary: '#FFFFFF',
    secondary: '#22D3EE',
    accent: '#FACC15',
    textPrimary: '#FFFFFF',
    textMuted: '#F9A8D4',
    borderColor: '#EC4899',
    borderWidthPx: 2,
    radiusPx: 4,
    shadowStyle: '0 0 22px rgba(236,72,153,0.45), 4px 4px 0 #22D3EE',
    fontDisplay: "'Press Start 2P'",
    textShadow: '0 0 10px rgba(34,211,238,0.7)',
    material: 'crt-arcade',
    textureOverlay: 'crt-scanlines',
    cssFilter: 'contrast(1.14) saturate(1.2)',
    vignetteStrength: 0.4,
    grainOpacity: 0.08,
    motionFeel: 'stepped-8bit',
    imagePromptPrefix: '1980s retro arcade cabinet tutorial screen, glowing CRT scanlines, magenta and cyan neon HUD score bars, pixel joystick icon',
    imagePromptNegative: 'minimalist white paper, watercolor, soft organic',
    lightingDirective: 'CRT phosphor glow + horizontal scanlines',
    colorGradingLut: 'arcade-crt',
    googleFontsUrl: FONT_PIXEL,
    overlayCss: 'background:repeating-linear-gradient(0deg,rgba(0,0,0,0.22) 0 2px,transparent 2px 4px);',
    badgeText: 'STAGE 01',
    sampleMetric: 'CRT 60Hz',
    artSvg: `<svg viewBox="0 0 120 120"><rect x="16" y="24" width="88" height="72" rx="8" fill="#0B0418" stroke="#22D3EE" stroke-width="3"/><circle cx="44" cy="60" r="14" fill="#EC4899"/><circle cx="78" cy="54" r="6" fill="#FACC15"/><circle cx="90" cy="66" r="6" fill="#22C55E"/></svg>`,
  },
  {
    id: '8bit-console',
    name: 'Console de 8 Bits',
    family: 'Games & Retrô',
    tagline: 'Caixa de diálogo NES clássica com paleta 8-bit',
    description: 'Estética autêntica de console 8-bit (NES/Famicom) com janelas azuis de borda branca dupla e ícones retrô.',
    whenToUse: 'Explicações diretas em formato RPG/missão, listas de conquistas e curiosidades.',
    tags: ['8bit', 'nes', 'console', 'rpg', 'retro'],
    canvasBg: '#090D2E',
    surfaceBg: '#1D4ED8',
    surfaceText: '#FFFFFF',
    surfaceAlt: '#000000',
    primary: '#FDE047',
    onPrimary: '#090D2E',
    secondary: '#F87171',
    accent: '#60A5FA',
    textPrimary: '#FFFFFF',
    textMuted: '#BFDBFE',
    borderColor: '#FFFFFF',
    borderWidthPx: 4,
    borderStyle: 'double',
    radiusPx: 0,
    shadowStyle: '0 0 0 4px #000000',
    fontDisplay: "'Press Start 2P'",
    material: 'nes-8bit',
    textureOverlay: 'crt-scanlines',
    cssFilter: 'contrast(1.1)',
    vignetteStrength: 0.24,
    grainOpacity: 0.04,
    motionFeel: 'stepped-8bit',
    imagePromptPrefix: 'Classic 8-bit NES console game screen, limited retro color palette, crisp pixel sprites, classic blue RPG dialog box with white double border',
    imagePromptNegative: '3d photorealistic, smooth gradients, modern glassmorphism',
    lightingDirective: 'Flat crisp 8-bit console palette',
    colorGradingLut: 'nes-classic',
    googleFontsUrl: FONT_PIXEL,
    badgeText: '8-BIT NES',
    sampleMetric: 'RPG',
    artSvg: `<svg viewBox="0 0 120 120" shape-rendering="crispEdges"><rect x="16" y="34" width="88" height="52" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="4"/><rect x="30" y="54" width="24" height="8" fill="#FFFFFF"/><rect x="38" y="46" width="8" height="24" fill="#FFFFFF"/><rect x="74" y="56" width="10" height="10" fill="#F87171"/><rect x="88" y="48" width="10" height="10" fill="#FDE047"/></svg>`,
  },
  {
    id: 'isometric-strategy',
    name: 'Estratégia Isométrica',
    family: 'Games & Retrô',
    tagline: 'Visão tática isométrica 30°, grade de comando e recursos',
    description: 'Interface de jogo de estratégia isométrica com mapa tático inclinado, indicadores de recursos e clareza analítica.',
    whenToUse: 'Planejamento estratégico, funis de vendas, negócios, logística e fluxos.',
    tags: ['isometric', 'strategy', 'tactical', 'map', 'rts'],
    canvasBg: 'radial-gradient(circle, #1E293B, #090E1A 78%)',
    surfaceBg: '#0F172A',
    surfaceText: '#F8FAFC',
    surfaceAlt: '#0284C7',
    primary: '#0284C7',
    onPrimary: '#FFFFFF',
    secondary: '#10B981',
    accent: '#F59E0B',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    borderColor: '#38BDF8',
    borderWidthPx: 2,
    radiusPx: 8,
    shadowStyle: '0 18px 34px rgba(0,0,0,0.65)',
    fontDisplay: "'JetBrains Mono'",
    material: 'isometric-tactical',
    textureOverlay: 'none',
    cssFilter: 'contrast(1.08)',
    vignetteStrength: 0.28,
    grainOpacity: 0.04,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'Isometric strategy game view 30 degree angle, detailed tactical diorama tiles, glowing command waypoints, clean RTS interface accents',
    imagePromptNegative: 'first person blurry, messy doodle, watercolor',
    lightingDirective: 'Tactical top-left isometric sun + HUD glow',
    colorGradingLut: 'tactical-iso',
    googleFontsUrl: FONT_MONO,
    badgeText: 'ISO STRATEGY',
    sampleMetric: 'RTS 30°',
    artSvg: `<svg viewBox="0 0 120 120"><polygon points="60,22 104,48 60,74 16,48" fill="#0F172A" stroke="#38BDF8" stroke-width="2.5"/><polygon points="60,34 84,48 60,62 36,48" fill="#10B981" opacity="0.8"/><polygon points="60,74 104,48 104,64 60,90" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/><polygon points="60,74 16,48 16,64 60,90" fill="#0B1324" stroke="#38BDF8" stroke-width="2"/></svg>`,
  },
  {
    id: 'retro-low-poly',
    name: 'Polígonos Baixos Anos 90',
    family: 'Games & Retrô',
    tagline: 'Malhas facetadas estilo PS1 / N64 com névoa retrô',
    description: 'Geometria 3D de baixa contagem poligonal com facetas planas visíveis e atmosfera nostálgica dos anos 90.',
    whenToUse: 'Conteúdo criativo, tecnologia nostálgica, estética vaporwave/retrô 3D.',
    tags: ['low-poly', '90s', 'ps1', 'faceted', 'vaporwave'],
    canvasBg: 'linear-gradient(170deg, #4C1D95, #9D174D 58%, #0F172A)',
    surfaceBg: '#111827',
    surfaceText: '#FFFFFF',
    surfaceAlt: '#C084FC',
    primary: '#C084FC',
    onPrimary: '#0F172A',
    secondary: '#38BDF8',
    accent: '#F472B6',
    textPrimary: '#FFFFFF',
    textMuted: '#E9D5FF',
    borderColor: '#C084FC',
    borderWidthPx: 2,
    radiusPx: 4,
    shadowStyle: '6px 6px 0 rgba(15,23,42,0.85)',
    fontDisplay: "'JetBrains Mono'",
    material: 'faceted-lowpoly',
    textureOverlay: 'crt-scanlines',
    cssFilter: 'contrast(1.08) saturate(1.16)',
    vignetteStrength: 0.28,
    grainOpacity: 0.1,
    motionFeel: 'stepped-8bit',
    imagePromptPrefix: '1990s retro low-poly 3D PS1 N64 style, flat shaded triangular facets, nostalgic purple and cyan horizon mist, crisp geometric vertices',
    imagePromptNegative: 'high poly photorealistic, smooth organic skin, watercolor',
    lightingDirective: 'Flat vertex-shaded retro directional light',
    colorGradingLut: 'retro-90s-poly',
    googleFontsUrl: FONT_MONO,
    badgeText: '90s POLY',
    sampleMetric: 'PS1 3D',
    artSvg: `<svg viewBox="0 0 120 120"><polygon points="60,14 98,64 60,54" fill="#38BDF8"/><polygon points="60,14 22,64 60,54" fill="#C084FC"/><polygon points="22,64 60,54 60,104" fill="#7E22CE"/><polygon points="98,64 60,54 60,104" fill="#EC4899"/></svg>`,
  },
  {
    id: 'green-lcd-handheld',
    name: 'Portátil Tela LCD Verde',
    family: 'Games & Retrô',
    tagline: 'Monocromático verde oliva estilo Game Boy 1989',
    description: 'Autêntica matriz de 4 tons de verde oliva com pixels visíveis e moldura de console portátil clássico.',
    whenToUse: 'Efeitos nostálgicos ultra-marcantes, desafios retrô e quebra de padrão no feed.',
    tags: ['gameboy', 'lcd', 'green', 'handheld', 'monochrome'],
    canvasBg: '#9BBC0F',
    surfaceBg: '#8BAC0F',
    surfaceText: '#0F380F',
    surfaceAlt: '#306230',
    primary: '#0F380F',
    onPrimary: '#9BBC0F',
    secondary: '#306230',
    accent: '#0F380F',
    textPrimary: '#0F380F',
    textMuted: '#306230',
    borderColor: '#0F380F',
    borderWidthPx: 3,
    radiusPx: 2,
    shadowStyle: '4px 4px 0 #306230',
    fontDisplay: "'Press Start 2P'",
    material: 'lcd-green',
    textureOverlay: 'lcd-matrix',
    cssFilter: 'contrast(1.06)',
    vignetteStrength: 0.14,
    grainOpacity: 0.12,
    motionFeel: 'stepped-8bit',
    imagePromptPrefix: '1989 classic handheld green monochrome LCD screen style, authentic 4-shade olive green Game Boy pixel matrix, subtle dot grid shadow',
    imagePromptNegative: 'full color rgb, neon pink, 3d realistic, glossy',
    lightingDirective: 'Reflective olive-green LCD surface',
    colorGradingLut: 'gameboy-olive-4',
    googleFontsUrl: FONT_PIXEL,
    overlayCss: 'background-image:linear-gradient(rgba(15,56,15,0.12) 1px,transparent 1px),linear-gradient(90deg,rgba(15,56,15,0.12) 1px,transparent 1px);background-size:4px 4px;',
    badgeText: 'LCD 1989',
    sampleMetric: '4-SHADE',
    artSvg: `<svg viewBox="0 0 120 120" shape-rendering="crispEdges"><rect x="18" y="18" width="84" height="84" fill="#8BAC0F" stroke="#0F380F" stroke-width="4"/><rect x="34" y="34" width="52" height="28" fill="#306230"/><rect x="44" y="42" width="10" height="10" fill="#9BBC0F"/><rect x="66" y="42" width="10" height="10" fill="#9BBC0F"/><rect x="34" y="74" width="22" height="8" fill="#0F380F"/><rect x="74" y="74" width="12" height="12" fill="#0F380F"/></svg>`,
  },

  // === 6 ESTILOS ESTRUTURAIS v11.1 (INSPIRADOS NO VÍDEO DE REFERÊNCIA) ===
  {
    id: 'hologram-scifi',
    name: 'Holograma Sci-Fi',
    family: '3D & Cinema',
    tagline: 'Projeção holográfica ciano translúcida com malha wireframe e HUD',
    description: 'Transforma personagens, ambientes e objetos em projeções holográficas ciano translúcidas com malha vetorial, scanlines, cone emissor na base e telemetria HUD.',
    whenToUse: 'Vídeos de IA, tecnologia futurista, demonstrações de software e apresentações high-tech.',
    tags: ['hologram', 'scifi', 'cyan', 'wireframe', 'hud', 'futuristic'],
    canvasBg: 'radial-gradient(circle at 50% 72%, #06384E 0%, #031521 56%, #01080F 100%)',
    surfaceBg: 'rgba(4, 28, 44, 0.72)',
    surfaceText: '#CFFAFE',
    surfaceAlt: 'rgba(8, 52, 76, 0.75)',
    primary: '#22F3FF',
    onPrimary: '#021520',
    secondary: '#0EA5E9',
    accent: '#67E8F9',
    textPrimary: '#ECFEFF',
    textMuted: '#67E8F9',
    borderColor: '#22F3FF',
    borderWidthPx: 1.5,
    radiusPx: 10,
    shadowStyle: '0 0 26px rgba(34,243,255,0.38)',
    fontDisplay: "'JetBrains Mono'",
    letterSpacing: '0.06em',
    textShadow: '0 0 16px rgba(34,243,255,0.75)',
    material: 'hologram-cyan',
    textureOverlay: 'holo-scanlines',
    cssFilter: 'contrast(1.1) saturate(1.2)',
    vignetteStrength: 0.34,
    grainOpacity: 0.05,
    motionFeel: 'snappy-pop',
    imagePromptPrefix: 'glowing cyan sci-fi holographic projection, translucent wireframe mesh body, horizontal scanlines, bottom hologram light emitter cone, futuristic HUD brackets on dark void',
    imagePromptNegative: 'opaque solid paint, pastel daylight, watercolor, wood',
    lightingDirective: 'Volumetric cyan hologram self-illumination from bottom projector',
    colorGradingLut: 'hologram-cyan-hud',
    googleFontsUrl: FONT_MONO,
    overlayCss: 'background-image:repeating-linear-gradient(0deg,rgba(34,243,255,0.09) 0 1px,transparent 1px 4px);',
    badgeText: 'HOLOGRAMA',
    sampleMetric: 'HUD 3D',
    artSvg: `<svg viewBox="0 0 120 120"><ellipse cx="60" cy="96" rx="34" ry="8" fill="none" stroke="#22F3FF" stroke-width="2"/><polygon points="28,94 60,24 92,94" fill="rgba(34,243,255,0.12)" stroke="#22F3FF" stroke-width="1.5" stroke-dasharray="4 3"/><circle cx="60" cy="54" r="18" fill="rgba(34,243,255,0.18)" stroke="#67E8F9" stroke-width="2"/></svg>`,
  },
  {
    id: 'paper-cutout',
    name: 'Papel Recortado',
    family: 'Artesanal & Tátil',
    tagline: 'Camadas físicas de papel cartão artesanal com sombras projetadas reais',
    description: 'Cada parte do personagem, cenário e objeto vira uma camada recortada de papel cartão fosco com fibra sutil e sombra física projetada sobre o plano de trás — zero contorno preto.',
    whenToUse: 'Explicadores criativos, histórias artesanais, marcas humanas e vídeos educativos com charme tátil.',
    tags: ['paper', 'cutout', 'craft', 'papercraft', 'shadow', 'layered'],
    canvasBg: 'linear-gradient(180deg, #EFE5D3 0%, #DFD0B8 100%)',
    surfaceBg: '#FAF4E8',
    surfaceText: '#2C221B',
    surfaceAlt: '#EFE4D0',
    primary: '#D97736',
    onPrimary: '#FFFDF8',
    secondary: '#4B8B7C',
    accent: '#E05D44',
    textPrimary: '#2C221B',
    textMuted: '#786655',
    borderColor: '#C8B69E',
    borderWidthPx: 1,
    radiusPx: 12,
    shadowStyle: '0 6px 0 rgba(120,86,52,0.22), 0 14px 24px rgba(68,42,18,0.24)',
    fontDisplay: "'Fredoka'",
    fontBody: "'Plus Jakarta Sans'",
    material: 'paper-cutout',
    textureOverlay: 'craft-paper',
    cssFilter: 'contrast(1.03) saturate(1.06)',
    vignetteStrength: 0.14,
    grainOpacity: 0.18,
    motionFeel: 'stop-motion-12fps',
    imagePromptPrefix: 'layered paper cutout diorama craft art, tactile matte cardstock paper pieces stacked in depth with realistic physical cast drop shadows between every layer, warm studio light, no black ink outlines',
    imagePromptNegative: 'neon glow, black vector outline, metallic chrome, wireframe',
    lightingDirective: 'Warm angled craft-table spotlight creating crisp multi-layer paper shadows',
    colorGradingLut: 'warm-papercraft',
    googleFontsUrl: FONT_PLAYFUL,
    overlayCss: 'background:radial-gradient(circle,transparent 62%,rgba(92,64,36,0.16));',
    badgeText: 'PAPEL 3D',
    sampleMetric: 'CRAFT',
    artSvg: `<svg viewBox="0 0 120 120"><rect x="20" y="22" width="80" height="76" rx="12" fill="#E8D8BE"/><circle cx="60" cy="56" r="26" fill="#D97736"/><circle cx="72" cy="72" r="16" fill="#4B8B7C"/></svg>`,
  },
  {
    id: 'blueprint-cad',
    name: 'Plano Azul (Blueprint)',
    family: 'Ilustração & Anime',
    tagline: 'Planta arquitetônica cianótipo com traço técnico branco, grade e cotas',
    description: 'Transforma toda a cena em desenho técnico de engenharia em papel azul cianótipo, grade milimetrada, linhas brancas puras, eixos tracejados e setas de dimensão.',
    whenToUse: 'Arquitetura de sistemas, engenharia, tutoriais técnicos, SaaS B2B e bastidores de projetos.',
    tags: ['blueprint', 'cad', 'engineering', 'technical', 'architecture', 'grid'],
    canvasBg: 'linear-gradient(160deg, #0D448E 0%, #092E63 100%)',
    surfaceBg: 'rgba(13, 59, 126, 0.86)',
    surfaceText: '#F0F8FF',
    surfaceAlt: 'rgba(19, 78, 158, 0.72)',
    primary: '#E8F4FF',
    onPrimary: '#082A5C',
    secondary: '#60A5FA',
    accent: '#93C5FD',
    textPrimary: '#F0F8FF',
    textMuted: '#BFDBFE',
    borderColor: '#E8F4FF',
    borderWidthPx: 1.5,
    borderStyle: 'dashed',
    radiusPx: 4,
    shadowStyle: 'none',
    fontDisplay: "'JetBrains Mono'",
    letterSpacing: '0.06em',
    material: 'blueprint-cad',
    textureOverlay: 'blueprint-grid',
    cssFilter: 'contrast(1.06)',
    vignetteStrength: 0.22,
    grainOpacity: 0.08,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'authentic architectural cyanotype blueprint technical CAD drawing on deep Prussian blue paper with fine white millimeter grid, pure crisp white drafting lines, dashed hidden geometry, dimension arrows and FIG labels',
    imagePromptNegative: 'full color photo, warm skin tones, watercolor, 3d glossy',
    lightingDirective: 'Flat uniform architectural blueprint drafting illumination',
    colorGradingLut: 'cyanotype-blueprint',
    googleFontsUrl: FONT_MONO,
    overlayCss: 'background-image:linear-gradient(rgba(232,244,255,0.14) 1px,transparent 1px),linear-gradient(90deg,rgba(232,244,255,0.14) 1px,transparent 1px);background-size:18px 18px;',
    badgeText: 'FIG. 01',
    sampleMetric: 'CAD 1:10',
    artSvg: `<svg viewBox="0 0 120 120"><rect x="16" y="16" width="88" height="88" fill="none" stroke="#E8F4FF" stroke-width="1.5" stroke-dasharray="5 3"/><circle cx="60" cy="60" r="24" fill="rgba(96,165,250,0.2)" stroke="#E8F4FF" stroke-width="2"/><line x1="20" y1="60" x2="100" y2="60" stroke="#93C5FD" stroke-width="1" stroke-dasharray="3 3"/></svg>`,
  },
  {
    id: 'thermal-camera',
    name: 'Câmera Térmica IR',
    family: '3D & Cinema',
    tagline: 'Visão infravermelha FLIR: calor amarelo-laranja sobre sala violeta fria',
    description: 'Reinterpreta cada camada por temperatura real: personagens e focos de energia irradiam calor amarelo-laranja-branco sobre ambientes em violeta e índigo frio com escala FLIR.',
    whenToUse: 'Hooks de impacto viral, análises de atenção/energia, mistério, ciência e tech.',
    tags: ['thermal', 'infrared', 'flir', 'heatmap', 'vision', 'viral'],
    canvasBg: 'linear-gradient(180deg, #160434 0%, #31085B 58%, #100226 100%)',
    surfaceBg: 'rgba(34, 6, 72, 0.88)',
    surfaceText: '#FFF799',
    surfaceAlt: 'rgba(68, 12, 118, 0.82)',
    primary: '#FF8C00',
    onPrimary: '#160434',
    secondary: '#D91E73',
    accent: '#FFF799',
    textPrimary: '#FFFBEB',
    textMuted: '#F9A8D4',
    borderColor: '#FF8C00',
    borderWidthPx: 1.5,
    radiusPx: 8,
    shadowStyle: '0 0 24px rgba(255,140,0,0.34)',
    fontDisplay: "'JetBrains Mono'",
    letterSpacing: '0.05em',
    textShadow: '0 0 14px rgba(255,140,0,0.7)',
    material: 'thermal-flir',
    textureOverlay: 'thermal-hud',
    cssFilter: 'contrast(1.14) saturate(1.3)',
    vignetteStrength: 0.32,
    grainOpacity: 0.08,
    motionFeel: 'smooth-cinema',
    imagePromptPrefix: 'FLIR thermal infrared camera heatmap vision, living subjects glowing incandescent white yellow orange red heat signature, cold room furniture in deep indigo violet purple, right-side thermal temperature scale bar and REC HUD',
    imagePromptNegative: 'natural skin tone, daylight green grass, white paper',
    lightingDirective: 'Infrared thermal emissivity heatmap gradient',
    colorGradingLut: 'flir-ironbow-ir',
    googleFontsUrl: FONT_MONO,
    overlayCss: 'background:radial-gradient(circle,transparent 56%,rgba(16,2,38,0.52));',
    badgeText: 'FLIR IR',
    sampleMetric: '38.4°C',
    artSvg: `<svg viewBox="0 0 120 120"><defs><radialGradient id="thg"><stop offset="0%" stop-color="#FFF799"/><stop offset="55%" stop-color="#FF7A00"/><stop offset="100%" stop-color="#6B0F7A"/></radialGradient></defs><rect width="120" height="120" rx="16" fill="#1C063D"/><circle cx="60" cy="60" r="34" fill="url(#thg)"/></svg>`,
  },
  {
    id: 'matrix-terminal',
    name: 'Matrix / Terminal ASCII',
    family: 'Games & Retrô',
    tagline: 'Código verde fósforo CRT, chuva digital e preenchimento em matriz ASCII',
    description: 'Reconstrói toda a cena em monitor CRT preto absoluto com chuva de código verde, preenchimento de pontos/matriz fósforo #00FF41 e contornos luminosos de terminal.',
    whenToUse: 'Programação, IA, cibersegurança, hacks de produtividade e narrativas cyberpunk hacker.',
    tags: ['matrix', 'ascii', 'terminal', 'hacker', 'crt', 'green', 'code'],
    canvasBg: 'radial-gradient(circle at 50% 45%, #05220C 0%, #020A04 74%, #000000 100%)',
    surfaceBg: 'rgba(2, 16, 6, 0.92)',
    surfaceText: '#00FF41',
    surfaceAlt: 'rgba(4, 34, 12, 0.85)',
    primary: '#00FF41',
    onPrimary: '#011205',
    secondary: '#15803D',
    accent: '#86EFAC',
    textPrimary: '#DCFCE7',
    textMuted: '#4ADE80',
    borderColor: '#00FF41',
    borderWidthPx: 1.5,
    radiusPx: 4,
    shadowStyle: '0 0 22px rgba(0,255,65,0.34)',
    fontDisplay: "'JetBrains Mono'",
    letterSpacing: '0.04em',
    textShadow: '0 0 12px rgba(0,255,65,0.75)',
    material: 'matrix-ascii',
    textureOverlay: 'crt-matrix',
    cssFilter: 'contrast(1.14)',
    vignetteStrength: 0.42,
    grainOpacity: 0.08,
    motionFeel: 'stepped-8bit',
    imagePromptPrefix: 'green phosphor CRT Matrix ASCII terminal art on pitch black screen, characters and objects constructed from glowing #00FF41 dot-matrix ASCII characters and neon green outlines with vertical falling digital code rain',
    imagePromptNegative: 'pastel pink, daylight sky, realistic clay, warm sepia',
    lightingDirective: 'Monochrome phosphor #00FF41 CRT self-glow on pure black',
    colorGradingLut: 'matrix-phosphor-green',
    googleFontsUrl: FONT_MONO,
    overlayCss: 'background-image:repeating-linear-gradient(0deg,rgba(0,255,65,0.08) 0 1px,transparent 1px 3px);',
    badgeText: 'MATRIX',
    sampleMetric: '01_SYS',
    artSvg: `<svg viewBox="0 0 120 120"><rect width="120" height="120" rx="14" fill="#020A04"/><rect x="24" y="24" width="72" height="72" fill="rgba(0,255,65,0.12)" stroke="#00FF41" stroke-width="2"/><text x="60" y="66" text-anchor="middle" fill="#00FF41" font-family="monospace" font-size="22" font-weight="900">01</text></svg>`,
  },
  {
    id: 'watercolor-art',
    name: 'Aquarela Artesanal',
    family: 'Artesanal & Tátil',
    tagline: 'Manchas translúcidas úmidas em papel algodão + traço fino de caneta',
    description: 'Pinta personagens, objetos e cenários com aguadas translúcidas de pigmento com borda orgânica úmida sobre papel creme de algodão e contorno delicado à caneta tinteiro.',
    whenToUse: 'Histórias poéticas, documentários sensíveis, educação infantil, livros e marcas autorais.',
    tags: ['watercolor', 'acuarela', 'aquarela', 'paper', 'ink', 'artisanal'],
    canvasBg: 'linear-gradient(180deg, #FAF5EA 0%, #EFE6D5 100%)',
    surfaceBg: 'rgba(253, 249, 240, 0.92)',
    surfaceText: '#3A2E26',
    surfaceAlt: '#F2E8D5',
    primary: '#D97B48',
    onPrimary: '#FFFDF8',
    secondary: '#5B9AA0',
    accent: '#C95A49',
    textPrimary: '#3A2E26',
    textMuted: '#7C6D60',
    borderColor: '#A8947C',
    borderWidthPx: 1.5,
    radiusPx: 14,
    shadowStyle: '0 10px 26px rgba(108,82,56,0.16)',
    fontDisplay: "'Fraunces'",
    fontBody: "'Patrick Hand'",
    material: 'watercolor-wash',
    textureOverlay: 'cotton-paper',
    cssFilter: 'contrast(1.02) saturate(1.08)',
    vignetteStrength: 0.12,
    grainOpacity: 0.2,
    motionFeel: 'organic-boil',
    imagePromptPrefix: 'hand-painted artisanal watercolor illustration on textured cold-press cream cotton paper, translucent wet-edge bleeding pigment washes with delicate loose sepia fountain-pen ink outlines',
    imagePromptNegative: 'cyberpunk neon, digital vector flat, harsh black comic borders',
    lightingDirective: 'Soft diffused natural daylight over warm cold-press watercolor paper',
    colorGradingLut: 'warm-watercolor-cotton',
    googleFontsUrl: FONT_SERIF,
    overlayCss: 'background:radial-gradient(circle,transparent 62%,rgba(128,98,68,0.14));',
    badgeText: 'AQUARELA',
    sampleMetric: 'INK+WASH',
    artSvg: `<svg viewBox="0 0 120 120"><rect width="120" height="120" rx="16" fill="#FAF5EA"/><circle cx="52" cy="58" r="28" fill="#5B9AA0" opacity="0.48"/><circle cx="72" cy="64" r="24" fill="#D97B48" opacity="0.58"/><circle cx="62" cy="58" r="26" fill="none" stroke="#5C4432" stroke-width="1.4"/></svg>`,
  },
];

export const BUILTIN_VISUAL_STYLES: VisualStyleRecord[] = STYLE_SEEDS.map(buildStyleRecord);

export function getVisualStyleById(id?: string | null): VisualStyleRecord | undefined {
  if (!id) return undefined;
  return BUILTIN_VISUAL_STYLES.find((s) => s.id === id);
}
