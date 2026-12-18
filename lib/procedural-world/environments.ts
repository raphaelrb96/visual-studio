/**
 * Visual Studio v11.0 — Engine 100% 2D de Alta Sofisticação para Ambientes & Cenários Parallax
 *
 * ZERO WebGL / ZERO Three.js — 100% SVG Vetorial Multi-Camada + Foto 2.5D + Vídeo B-Roll.
 *
 * SISTEMA HÍBRIDO DE CORES v11.0 (SEM injeção automática de logomarca em componentes globais):
 * - CANAL FIEL (imutável): céu, nuvens, sol/lua, montanhas, vegetação, madeira, tijolos, asfalto.
 * - CANAL ADAPTÁVEL À MARCA: painéis LED, telões, outdoors, letreiros neon, telas de monitor, luz de palco.
 */
import {
  hexToRgba,
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  shadeHex,
  type BrandColorInput,
} from '@/lib/studio-2d';
import type { VisualStyleRecord } from '@/lib/visual-styles';

export type EnvironmentPresetId =
  | 'studio-editorial'
  | 'night-city-parallax'
  | 'cartoon-forest'
  | 'deep-space-nebula'
  | 'documentary-desert'
  | 'cyber-grid-lab'
  | 'modern-office'
  | 'podcast-stage'
  | 'noir-rain-alley'
  | 'low-poly-mountains';

export type WorldRenderMode =
  | '2d-parallax'
  | 'fictional-stylized'
  | 'ultrarealistic-photo-2.5d'
  | 'ultrarealistic-video-bg'
  // Alias legado mantido apenas para leitura retroativa de docs antigos (renderiza em 2D sofisticado)
  | '3d-procedural';

export type WorldRealismTier =
  | 'flat-2d'
  | 'cartoon'
  | 'editorial-2d'
  | 'fictional'
  | 'ultrarealistic'
  | 'stylized-3d';

export type WorldMotionBehavior = 'static' | 'animated';
export type WorldAspectRatio = '9:16' | '16:9' | '1:1';

export type CameraMoveKind =
  | 'static'
  | 'dolly-in'
  | 'dolly-out'
  | 'orbit'
  | 'tracking-shot'
  | 'crane-up'
  | 'pan-parallax'
  | 'pan-right'
  | 'pan-left'
  | 'ken-burns';

export type ParticleKind =
  | 'none'
  | 'stars'
  | 'dust'
  | 'rain'
  | 'snow'
  | 'sparks'
  | 'bokeh'
  | 'fireflies';

export interface EnvironmentBlueprint {
  id: string;
  name: string;
  category?: string;
  description?: string;
  tags?: string[];
  preset: EnvironmentPresetId;
  mode: '2d' | '3d';
  renderMode?: WorldRenderMode;
  realismTier?: WorldRealismTier;
  motionBehavior?: WorldMotionBehavior;
  /** Escopo de organização: global da plataforma ou exclusivo da marca */
  scope?: 'global' | 'brand';
  brandId?: string | null;
  bgColor?: string;
  skyTopColor?: string;
  skyBottomColor?: string;
  horizonColor?: string;
  accentColor?: string;
  fogColor?: string;
  fogDensity?: number;
  cameraMove?: CameraMoveKind;
  particleKind?: ParticleKind;
  /** URL de foto para 'ultrarealistic-photo-2.5d' */
  mediaUrl?: string;
  /** URL de vídeo B-roll para 'ultrarealistic-video-bg' */
  videoUrl?: string;
  /** Prompt de IA para personalizar ou gerar novo cenário */
  aiPrompt?: string;
}

export const BUILTIN_PROCEDURAL_WORLDS: EnvironmentBlueprint[] = [
  {
    id: 'world-studio-editorial',
    name: 'Estúdio Editorial Profissional',
    category: 'Estúdio & Apresentação',
    description:
      'Parede acústica em madeira e grafite (cores fiéis) com telão central, barras LED e luz de recorte adaptadas à cor e logomarca da marca.',
    tags: ['estudio', 'generico', 'editorial', 'marca', '2d'],
    preset: 'studio-editorial',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#181A22',
    skyBottomColor: '#0E1016',
    horizonColor: '#262A36',
    accentColor: '#71717A',
    cameraMove: 'dolly-in',
    particleKind: 'dust',
  },
  {
    id: 'world-podcast-stage',
    name: 'Palco Podcast & Entrevista',
    category: 'Estúdio & Apresentação',
    description:
      'Cenário acolhedor de tijolos aparentes e bancada de madeira (fiéis) com letreiro luminoso, fitas LED e placa traseira na cor e logo da marca.',
    tags: ['podcast', 'entrevista', 'generico', 'marca', '2d'],
    preset: 'podcast-stage',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#221C1A',
    skyBottomColor: '#141110',
    horizonColor: '#3A2B24',
    accentColor: '#71717A',
    cameraMove: 'dolly-in',
    particleKind: 'dust',
  },
  {
    id: 'world-modern-office',
    name: 'Escritório Criativo & Tech',
    category: 'Negócios & Trabalho',
    description:
      'Ambiente corporativo universal com janela natural, plantas verdes e mesa de madeira (fiéis) + monitores, quadro Kanban e detalhes na cor/logo da marca.',
    tags: ['escritorio', 'negocios', 'saas', 'generico', '2d'],
    preset: 'modern-office',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#DCE8F5',
    skyBottomColor: '#F2E9DE',
    horizonColor: '#C5B8A8',
    accentColor: '#71717A',
    cameraMove: 'pan-parallax',
    particleKind: 'dust',
  },
  {
    id: 'world-night-city-parallax',
    name: 'Metrópole Noturna Parallax',
    category: 'Urbano & Tecnologia',
    description:
      'Skyline urbano em 5 planos de profundidade com lua e edifícios fiéis + outdoor central com logo, vitrines e letreiros na cor da marca.',
    tags: ['cidade', 'noite', 'urbano', 'parallax', 'generico'],
    preset: 'night-city-parallax',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#0D1326',
    skyBottomColor: '#1F2944',
    horizonColor: '#2E3A59',
    accentColor: '#71717A',
    cameraMove: 'pan-parallax',
    particleKind: 'stars',
  },
  {
    id: 'world-low-poly-mountains',
    name: 'Horizonte Montanhoso Editorial',
    category: 'Natureza & Narrativa',
    description:
      'Paisagem ilustrada estilo Kurzgesagt com céu ao amanhecer, picos nevados, pinheiros e lago reflexivo (fiéis) + balão e acentos sutis da marca.',
    tags: ['montanhas', 'natureza', 'kurzgesagt', 'historia', '2d'],
    preset: 'low-poly-mountains',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#233B5D',
    skyBottomColor: '#E8A87C',
    horizonColor: '#F2C6A0',
    accentColor: '#71717A',
    cameraMove: 'crane-up',
    particleKind: 'dust',
  },
  {
    id: 'world-cartoon-forest',
    name: 'Floresta Ilustrada Viva',
    category: 'Natureza & Narrativa',
    description:
      'Bosque em camadas com folhagem verde, troncos e raios de sol (fiéis) + placas informativas, flores de destaque e luzes mágicas na cor da marca.',
    tags: ['floresta', 'desenho', 'natureza', 'historia', '2d'],
    preset: 'cartoon-forest',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#5DA9E9',
    skyBottomColor: '#D6F0E6',
    horizonColor: '#7FB685',
    accentColor: '#71717A',
    cameraMove: 'tracking-shot',
    particleKind: 'dust',
  },
  {
    id: 'world-cyber-grid-lab',
    name: 'Laboratório Tech & Dados 2D',
    category: 'Urbano & Tecnologia',
    description:
      'Sala futurista com estrutura escura fiel + grade em perspectiva, painéis holográficos, gráficos e logomarca brilhando na cor da marca.',
    tags: ['tech', 'dados', 'ia', 'codigo', 'generico', '2d'],
    preset: 'cyber-grid-lab',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#0A0D14',
    skyBottomColor: '#131824',
    horizonColor: '#1C2436',
    accentColor: '#71717A',
    cameraMove: 'dolly-in',
    particleKind: 'sparks',
  },
  {
    id: 'world-deep-space-nebula',
    name: 'Cosmos & Estação Orbital 2D',
    category: 'Ficção & Ciência',
    description:
      'Espaço sideral ilustrado com estrelas e planetas (fiéis) + anéis orbitais, radar holográfico e feixes luminosos na cor da marca.',
    tags: ['espaco', 'ciencia', 'cosmos', 'ficcao', '2d'],
    preset: 'deep-space-nebula',
    mode: '2d',
    renderMode: 'fictional-stylized',
    realismTier: 'fictional',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#070913',
    skyBottomColor: '#17132B',
    horizonColor: '#251F42',
    accentColor: '#71717A',
    cameraMove: 'orbit',
    particleKind: 'stars',
  },
  {
    id: 'world-noir-rain-alley',
    name: 'Rua Chuvosa Cinematográfica',
    category: 'Cinema & Documentário',
    description:
      'Cenário dramático com tijolos, poste quente e asfalto molhado (fiéis) + letreiro luminoso com logo e reflexo na poça na cor da marca.',
    tags: ['noir', 'documentario', 'chuva', 'cinema', '2d'],
    preset: 'noir-rain-alley',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#0C1018',
    skyBottomColor: '#1B2230',
    horizonColor: '#2A3346',
    accentColor: '#71717A',
    cameraMove: 'dolly-in',
    particleKind: 'rain',
  },
  {
    id: 'world-documentary-desert',
    name: 'Deserto Documentário ao Pôr do Sol',
    category: 'Cinema & Documentário',
    description:
      'Dunas douradas em 4 planos e sol baixo (cores naturais fiéis) + sinalização/HUD cartográfico minimalista adaptado à cor da marca.',
    tags: ['deserto', 'documentario', 'historia', '2d'],
    preset: 'documentary-desert',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#C96B3B',
    skyBottomColor: '#F4C98B',
    horizonColor: '#D99B58',
    accentColor: '#71717A',
    cameraMove: 'tracking-shot',
    particleKind: 'dust',
  },
  {
    id: 'world-ultrareal-photo-25d',
    name: 'Cenário Foto Real 2.5D',
    category: 'Foto & Vídeo Real',
    description:
      'Foto real ou imagem gerada por IA com movimento suave Ken Burns, partículas atmosféricas e selo/moldura opcional da marca.',
    tags: ['foto', 'real', '2.5d', 'ken-burns'],
    preset: 'studio-editorial',
    mode: '2d',
    renderMode: 'ultrarealistic-photo-2.5d',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    scope: 'global',
    cameraMove: 'dolly-in',
    particleKind: 'dust',
    aiPrompt: 'Editorial studio architectural backdrop, warm key light, shallow depth of field',
  },
  {
    id: 'world-ultrareal-video-bg',
    name: 'Cenário Vídeo Real / B-Roll',
    category: 'Foto & Vídeo Real',
    description:
      'Fundo de vídeo MP4 sincronizado à timeline com camada atmosférica e assinatura sutil da marca.',
    tags: ['video', 'b-roll', 'real', 'documentario'],
    preset: 'noir-rain-alley',
    mode: '2d',
    renderMode: 'ultrarealistic-video-bg',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    scope: 'global',
    cameraMove: 'static',
    particleKind: 'none',
  },
];

export function getProceduralWorldById(id: string): EnvironmentBlueprint | undefined {
  return BUILTIN_PROCEDURAL_WORLDS.find((w) => w.id === id);
}

export function getWorldViewBox(aspectRatio: WorldAspectRatio = '9:16'): { w: number; h: number } {
  if (aspectRatio === '16:9') return { w: 640, h: 360 };
  if (aspectRatio === '1:1') return { w: 480, h: 480 };
  return { w: 360, h: 640 };
}

/**
 * Camada atmosférica determinística (poeira cinematográfica, estrelas, chuva com brilho, neve, faíscas).
 */
export function renderParticlesSvgLayer(
  kind: ParticleKind | undefined,
  t: number,
  w: number,
  h: number,
  accentHex = '#E4E4E7'
): string {
  if (!kind || kind === 'none') return '';
  const items: string[] = [];

  if (kind === 'stars') {
    for (let i = 0; i < 42; i++) {
      const px = ((i * 83 + 17) % 100) * 0.01 * w;
      const py = ((i * 53 + 11) % 68) * 0.01 * h;
      const r = 0.8 + (i % 3) * 0.65;
      const tw = 0.25 + Math.abs(Math.sin(t * (1.2 + (i % 4) * 0.45) + i)) * 0.75;
      items.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="#FFFFFF" opacity="${tw.toFixed(2)}"/>`);
    }
  } else if (kind === 'rain') {
    for (let i = 0; i < 36; i++) {
      const x = ((i * 29 + t * 48) % (w + 60)) - 30;
      const y = ((i * 71 + t * 340) % (h + 50)) - 25;
      const len = 18 + (i % 3) * 9;
      items.push(
        `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 4.5).toFixed(1)}" y2="${(y + len).toFixed(1)}" stroke="${i % 5 === 0 ? accentHex : '#CBD5E1'}" stroke-width="1.15" opacity="${i % 5 === 0 ? '0.45' : '0.28'}" stroke-linecap="round"/>`
      );
    }
  } else if (kind === 'snow') {
    for (let i = 0; i < 30; i++) {
      const x = ((i * 47 + Math.sin(t * 1.3 + i) * 18) % w + w) % w;
      const y = ((i * 61 + t * (36 + (i % 4) * 12)) % (h + 20)) - 10;
      const r = 1.4 + (i % 3) * 1.0;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#FAFAFA" opacity="0.62"/>`);
    }
  } else if (kind === 'sparks') {
    for (let i = 0; i < 24; i++) {
      const x = ((i * 67 + Math.sin(t * 2.1 + i) * 20) % w + w) % w;
      const y = h - (((i * 43 + t * (55 + (i % 5) * 14)) % (h + 20)) - 10);
      const r = 1.3 + (i % 3) * 0.85;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${i % 2 === 0 ? accentHex : '#FAFAFA'}" opacity="0.72"/>`);
    }
  } else if (kind === 'bokeh') {
    for (let i = 0; i < 18; i++) {
      const x = ((i * 73 + Math.sin(t * 0.4 + i) * 20) % w + w) % w;
      const y = ((i * 97 + Math.cos(t * 0.35 + i) * 16) % h + h) % h;
      const r = 7 + (i % 4) * 5;
      const op = 0.08 + Math.abs(Math.sin(t * 0.7 + i)) * 0.16;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${i % 3 === 0 ? accentHex : '#FFFFFF'}" opacity="${op.toFixed(2)}"/>`);
    }
  } else if (kind === 'fireflies') {
    for (let i = 0; i < 20; i++) {
      const x = ((i * 61 + Math.sin(t * 1.1 + i * 1.7) * 28) % w + w) % w;
      const y = ((i * 79 + Math.cos(t * 0.9 + i * 1.3) * 22) % h + h) % h;
      const r = 1.6 + (i % 3) * 0.9;
      const op = 0.25 + Math.abs(Math.sin(t * 2.4 + i)) * 0.65;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 2.8).toFixed(1)}" fill="${accentHex}" opacity="${(op * 0.28).toFixed(2)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#FEF08A" opacity="${op.toFixed(2)}"/>`);
    }
  } else {
    // dust bokeh cinematográfico
    for (let i = 0; i < 22; i++) {
      const x = ((i * 59 + Math.sin(t * 0.55 + i) * 16) % w + w) % w;
      const y = ((i * 83 + Math.cos(t * 0.45 + i) * 14) % h + h) % h;
      const r = 1.6 + (i % 4) * 1.1;
      const op = 0.14 + Math.abs(Math.sin(t * 0.9 + i)) * 0.24;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${i % 4 === 0 ? accentHex : '#FFFFFF'}" opacity="${op.toFixed(2)}"/>`);
    }
  }
  return items.join('');
}

/**
 * Renderiza Cenário 2D Multi-Camada Parallax de Alta Sofisticação no instante t.
 * Combina CORES FIÉIS (natureza, arquitetura, madeira, céu) + ATRIBUTOS DA MARCA + SHADER 2D DOS 27 ESTILOS (sem logo automática).
 */
export function renderEnvironment2DSvg(
  bp: EnvironmentBlueprint,
  t: number,
  aspectRatio: WorldAspectRatio = '9:16',
  brandPalette?: BrandColorInput | null,
  _brandLogoUrl?: string | null,
  activeStyle?: VisualStyleRecord | null
): string {
  const { w, h } = getWorldViewBox(aspectRatio);
  const uid = sanitizeSvgId(`w_${bp.id}`);
  const isStatic = bp.motionBehavior === 'static' || bp.cameraMove === 'static';
  // Regra v11.0: ambientes globais NUNCA injetam logomarca automaticamente
  const brand = resolveDualBrandTokens(brandPalette, bp.accentColor, bp.accentColor, null);
  const style2d = resolveStudio2DStyleProfile(activeStyle);
  const tt = isStatic ? 0 : style2d.quantizeTime(t);
  const dashAttr = style2d.inkStrokeDasharray ? ` stroke-dasharray="${style2d.inkStrokeDasharray}"` : '';
  const strokeAttr = style2d.isStyled
    ? `stroke="${style2d.inkStrokeColor}" stroke-width="${style2d.inkStrokeWidth.toFixed(1)}"${dashAttr}`
    : '';
  const artFilter = style2d.getArtGroupFilterAttr(uid);

  // Movimentação cinematográfica de câmera 2D com paralaxe diferencial por camada (z = 0.15 .. 1.0)
  const camMove = bp.cameraMove ?? 'dolly-in';
  const panBase =
    camMove === 'pan-parallax' || camMove === 'tracking-shot' || camMove === 'pan-right'
      ? Math.sin(tt * 0.48) * 18
      : camMove === 'pan-left'
        ? -Math.sin(tt * 0.48) * 18
        : camMove === 'orbit'
          ? Math.sin(tt * 0.55) * 14
          : Math.sin(tt * 0.32) * 5;
  const craneBase = camMove === 'crane-up' ? Math.sin(tt * 0.42) * 12 : Math.sin(tt * 0.35) * 2.5;
  const zoomScale =
    camMove === 'dolly-in' || camMove === 'ken-burns'
      ? 1.02 + (Math.sin(tt * 0.45) * 0.5 + 0.5) * 0.055
      : camMove === 'dolly-out'
        ? 1.075 - (Math.sin(tt * 0.45) * 0.5 + 0.5) * 0.055
        : 1.03;

  const layerTransform = (depth: number) =>
    `translate(${(panBase * depth).toFixed(1)}, ${(craneBase * depth).toFixed(1)})`;

  const skyTop = bp.skyTopColor ?? '#181A22';
  const skyBot = bp.skyBottomColor ?? '#0E1016';
  const horizon = bp.horizonColor ?? '#262A36';
  const glowFilter = style2d.neonGlow ? `filter="url(#${uid}-glow)"` : '';
  const screenRx = Math.min(18, Math.max(0, Math.round(style2d.cardRadiusPx * 0.65)));
  const screenBorderW = style2d.isStyled ? Math.max(1.4, style2d.cardBorderWidth) : 1.4;
  const screenBorderCol = style2d.isStyled ? style2d.cardBorderColor : brand.accent;
  const screenBorderDash =
    style2d.cardBorderStyle === 'dashed' ? ' stroke-dasharray="6 4"' : '';

  let bodyLayers = '';

  switch (bp.preset) {
    case 'studio-editorial': {
      // Estúdio Editorial: parede acústica grafite + ripas madeira (FIÉIS) + barras LED, telão com LOGO e rim light (MARCA)
      const slatCount = Math.floor(w / 18);
      const slats = Array.from({ length: slatCount }, (_, i) => {
        const x = i * 18;
        const isWood = i < slatCount * 0.24 || i > slatCount * 0.76;
        return `<rect x="${x}" y="0" width="11" height="${(h * 0.74).toFixed(0)}" fill="${isWood ? '#3D2B1F' : '#1E212B'}" opacity="${isWood ? '0.9' : '0.7'}"/>
                <rect x="${x + 11}" y="0" width="7" height="${(h * 0.74).toFixed(0)}" fill="#0D0F14" opacity="0.85"/>`;
      }).join('');
      const screenW = w * 0.54;
      const screenH = h * 0.24;
      const screenX = (w - screenW) / 2;
      const screenY = h * 0.14;
      const pulse = (0.68 + Math.sin(tt * 2.2) * 0.18).toFixed(2);
      bodyLayers = `
        <g transform="${layerTransform(0.2)}">
          ${slats}
          <!-- Luz radial de recorte da Marca no fundo -->
          <ellipse cx="${w * 0.5}" cy="${h * 0.34}" rx="${w * 0.48}" ry="${h * 0.26}" fill="${hexToRgba(brand.primary, 0.28)}"/>
        </g>
        <g transform="${layerTransform(0.45)}">
          <!-- Barras LED verticais na cor da Marca -->
          <rect x="${w * 0.12}" y="${h * 0.12}" width="6" height="${h * 0.46}" rx="3" fill="${brand.primary}" opacity="${pulse}" ${glowFilter}/>
          <rect x="${w * 0.88 - 6}" y="${h * 0.12}" width="6" height="${h * 0.46}" rx="3" fill="${brand.accent}" opacity="${pulse}" ${glowFilter}/>
          <!-- Telão central editorial com gráfico luminoso na cor da Marca -->
          <rect x="${screenX - 5}" y="${screenY - 5}" width="${screenW + 10}" height="${screenH + 10}" rx="12" fill="#12141B" stroke="${brand.primary}" stroke-width="2"/>
          <rect x="${screenX}" y="${screenY}" width="${screenW}" height="${screenH}" rx="8" fill="url(#${uid}-brandscreen)"/>
          <rect x="${(screenX + screenW * 0.1).toFixed(1)}" y="${(screenY + screenH * 0.18).toFixed(1)}" width="${(screenW * 0.24).toFixed(1)}" height="6" rx="3" fill="${brand.accent}" opacity="0.9"/>
          <circle cx="${(screenX + screenW * 0.86).toFixed(1)}" cy="${(screenY + screenH * 0.21).toFixed(1)}" r="4" fill="${brand.accent}" opacity="${pulse}"/>
          ${Array.from({ length: 11 }, (_, bi) => {
            const barH = 10 + Math.abs(Math.sin(tt * 3.2 + bi * 0.65)) * (screenH * 0.34);
            const bx = screenX + screenW * 0.12 + bi * ((screenW * 0.76) / 11);
            const by = screenY + screenH * 0.66 - barH / 2;
            return `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="6" height="${barH.toFixed(1)}" rx="3" fill="${bi % 2 === 0 ? brand.primary : brand.accent}" opacity="0.88"/>`;
          }).join('')}
          <rect x="${(screenX + screenW * 0.1).toFixed(1)}" y="${(screenY + screenH * 0.84).toFixed(1)}" width="${(screenW * 0.8).toFixed(1)}" height="3" rx="1.5" fill="rgba(255,255,255,0.16)"/>
          <rect x="${(screenX + screenW * 0.1).toFixed(1)}" y="${(screenY + screenH * 0.84).toFixed(1)}" width="${(screenW * (0.28 + Math.abs(Math.sin(tt * 0.8)) * 0.48)).toFixed(1)}" height="3" rx="1.5" fill="${brand.accent}"/>
        </g>
        <g transform="${layerTransform(0.75)}">
          <!-- Chão reflexivo escuro (FIEL) + faixa luminosa da marca -->
          <rect x="-30" y="${h * 0.73}" width="${w + 60}" height="${h * 0.32}" fill="url(#${uid}-floor)"/>
          <line x1="0" y1="${h * 0.73}" x2="${w}" y2="${h * 0.73}" stroke="${brand.primary}" stroke-width="2.5" opacity="0.75"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.79}" rx="${w * 0.42}" ry="16" fill="${hexToRgba(brand.primary, 0.22)}"/>
        </g>
      `;
      break;
    }

    case 'podcast-stage': {
      // Tijolos quentes & madeira (FIÉIS) + letreiro neon, placa com LOGO da marca e ondas sonoras (MARCA)
      const bricks: string[] = [];
      for (let row = 0; row < 14; row++) {
        const y = row * 28;
        const offset = (row % 2) * 26;
        for (let col = -1; col < Math.ceil(w / 52) + 1; col++) {
          const bx = col * 52 + offset;
          bricks.push(
            `<rect x="${bx}" y="${y}" width="48" height="24" rx="2" fill="${row % 3 === 0 ? '#4A2E25' : '#3E261F'}" opacity="0.65"/>`
          );
        }
      }
      const waveBars = Array.from({ length: 17 }, (_, i) => {
        const bh = 8 + Math.abs(Math.sin(tt * 4.5 + i * 0.55)) * 28;
        const x = w * 0.16 + i * ((w * 0.68) / 17);
        return `<rect x="${x.toFixed(1)}" y="${(h * 0.44 - bh / 2).toFixed(1)}" width="6" height="${bh.toFixed(1)}" rx="3" fill="${i % 2 === 0 ? brand.primary : brand.accent}" opacity="0.88"/>`;
      }).join('');
      bodyLayers = `
        <g transform="${layerTransform(0.2)}">
          ${bricks.join('')}
          <ellipse cx="${w * 0.5}" cy="${h * 0.32}" rx="${w * 0.46}" ry="${h * 0.25}" fill="${hexToRgba(brand.primary, 0.24)}"/>
        </g>
        <g transform="${layerTransform(0.5)}">
          <!-- Placa luminosa ON AIR editorial (sem logo automática) -->
          <rect x="${w * 0.2}" y="${h * 0.12}" width="${w * 0.6}" height="${h * 0.15}" rx="12" fill="#161414" stroke="${brand.primary}" stroke-width="2.2" ${glowFilter}/>
          <rect x="${w * 0.23}" y="${h * 0.142}" width="${w * 0.54}" height="${h * 0.106}" rx="8" fill="rgba(18,16,16,0.82)" stroke="${hexToRgba(brand.accent, 0.45)}" stroke-width="1.2"/>
          <circle cx="${w * 0.31}" cy="${h * 0.195}" r="5.5" fill="#EF4444" opacity="${(0.45 + Math.abs(Math.sin(tt * 3.8)) * 0.55).toFixed(2)}"/>
          <text x="${w * 0.54}" y="${h * 0.205}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="${Math.max(13, Math.round(w * 0.046))}" letter-spacing="3" fill="${brand.accent}">ON AIR</text>
          <!-- Ondas sonoras animadas na cor da marca -->
          ${waveBars}
          <!-- Luzes pendentes quentes (FIÉIS) -->
          <line x1="${w * 0.18}" y1="0" x2="${w * 0.18}" y2="${h * 0.14}" stroke="#18181B" stroke-width="2"/>
          <path d="M${w * 0.18 - 16} ${h * 0.14} L${w * 0.18 + 16} ${h * 0.14} L${w * 0.18 + 10} ${h * 0.11} L${w * 0.18 - 10} ${h * 0.11} Z" fill="#27272A"/>
          <circle cx="${w * 0.18}" cy="${h * 0.15}" r="7" fill="#FDE68A" opacity="0.85"/>
          <line x1="${w * 0.82}" y1="0" x2="${w * 0.82}" y2="${h * 0.14}" stroke="#18181B" stroke-width="2"/>
          <path d="M${w * 0.82 - 16} ${h * 0.14} L${w * 0.82 + 16} ${h * 0.14} L${w * 0.82 + 10} ${h * 0.11} L${w * 0.82 - 10} ${h * 0.11} Z" fill="#27272A"/>
          <circle cx="${w * 0.82}" cy="${h * 0.15}" r="7" fill="#FDE68A" opacity="0.85"/>
        </g>
        <g transform="${layerTransform(0.85)}">
          <!-- Bancada de madeira nogueira (FIEL) com fita LED da marca -->
          <rect x="-24" y="${h * 0.74}" width="${w + 48}" height="14" rx="4" fill="#6B442A" ${strokeAttr}/>
          <rect x="-24" y="${h * 0.74 + 14}" width="${w + 48}" height="4" fill="${brand.primary}" opacity="0.9"/>
          <rect x="-24" y="${h * 0.74 + 18}" width="${w + 48}" height="${h * 0.28}" fill="#3D2618"/>
        </g>
      `;
      break;
    }

    case 'modern-office': {
      // Escritório: céu natural na janela, paredes claras, madeira e planta verde (FIÉIS) + monitor com LOGO, quadro Kanban e detalhes (MARCA)
      bodyLayers = `
        <g transform="${layerTransform(0.15)}">
          <!-- Parede arquitetônica clara (FIEL) -->
          <rect x="-30" y="-20" width="${w + 60}" height="${h * 0.78}" fill="#EDEAE4"/>
          <!-- Janela com céu natural e nuvens suaves (FIEL) -->
          <rect x="${w * 0.08}" y="${h * 0.1}" width="${w * 0.42}" height="${h * 0.34}" rx="8" fill="#8EC5EE" stroke="#CBD5E1" stroke-width="4"/>
          <ellipse cx="${w * 0.22 + Math.sin(tt * 0.3) * 10}" cy="${h * 0.2}" rx="28" ry="10" fill="#FFFFFF" opacity="0.88"/>
          <ellipse cx="${w * 0.38 - Math.sin(tt * 0.25) * 8}" cy="${h * 0.28}" rx="22" ry="8" fill="#FFFFFF" opacity="0.78"/>
          <line x1="${w * 0.29}" y1="${h * 0.1}" x2="${w * 0.29}" y2="${h * 0.44}" stroke="#E2E8F0" stroke-width="3"/>
        </g>
        <g transform="${layerTransform(0.45)}">
          <!-- Quadro Kanban / Estratégia com cards na cor da Marca -->
          <rect x="${w * 0.56}" y="${h * 0.11}" width="${w * 0.36}" height="${h * 0.26}" rx="10" fill="#FFFFFF" stroke="#D4D4D8" stroke-width="2"/>
          <rect x="${w * 0.59}" y="${h * 0.14}" width="${w * 0.3}" height="10" rx="4" fill="${brand.primary}"/>
          <rect x="${w * 0.59}" y="${h * 0.19}" width="${w * 0.13}" height="24" rx="5" fill="${hexToRgba(brand.primary, 0.2)}" stroke="${brand.primary}" stroke-width="1"/>
          <rect x="${w * 0.75}" y="${h * 0.19}" width="${w * 0.14}" height="34" rx="5" fill="${hexToRgba(brand.accent, 0.25)}" stroke="${brand.accent}" stroke-width="1"/>
          <rect x="${w * 0.59}" y="${h * 0.27}" width="${w * 0.13}" height="22" rx="5" fill="#F4F4F5"/>
          <!-- Planta natural verde no vaso terracota (FIEL) -->
          <path d="M${w * 0.12} ${h * 0.72} L${w * 0.22} ${h * 0.72} L${w * 0.2} ${h * 0.62} L${w * 0.14} ${h * 0.62} Z" fill="#C46D4E"/>
          <ellipse cx="${w * 0.17}" cy="${h * 0.57}" rx="16" ry="24" fill="#3B8256" transform="rotate(-14 ${w * 0.17} ${h * 0.57})"/>
          <ellipse cx="${w * 0.2}" cy="${h * 0.59}" rx="13" ry="20" fill="#2E6B46" transform="rotate(18 ${w * 0.2} ${h * 0.59})"/>
        </g>
        <g transform="${layerTransform(0.75)}">
          <!-- Monitor widescreen com painel editorial + Mesa de Carvalho (FIEL) -->
          <rect x="${w * 0.34}" y="${h * 0.44}" width="${w * 0.44}" height="${h * 0.22}" rx="9" fill="#18181B" stroke="#3F3F46" stroke-width="2.5"/>
          <rect x="${w * 0.365}" y="${h * 0.46}" width="${w * 0.39}" height="${h * 0.18}" rx="6" fill="#0F1117" stroke="${brand.primary}" stroke-width="1.4"/>
          <rect x="${w * 0.385}" y="${h * 0.48}" width="${w * 0.14}" height="5" rx="2.5" fill="${brand.accent}"/>
          <rect x="${w * 0.385}" y="${h * 0.505}" width="${w * 0.16}" height="${h * 0.055}" rx="4" fill="${hexToRgba(brand.primary, 0.28)}" stroke="${brand.primary}" stroke-width="1"/>
          <rect x="${w * 0.565}" y="${h * 0.505}" width="${w * 0.17}" height="${h * 0.055}" rx="4" fill="rgba(255,255,255,0.06)"/>
          <polyline points="${(w * 0.39).toFixed(1)},${(h * 0.615).toFixed(1)} ${(w * 0.47).toFixed(1)},${(h * 0.59).toFixed(1)} ${(w * 0.55).toFixed(1)},${(h * 0.602).toFixed(1)} ${(w * 0.64).toFixed(1)},${(h * 0.576).toFixed(1)} ${(w * 0.725).toFixed(1)},${(h * 0.584).toFixed(1)}" fill="none" stroke="${brand.accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="${w * 0.53}" y="${h * 0.66}" width="${w * 0.06}" height="${h * 0.06}" fill="#52525B"/>
          <rect x="-24" y="${h * 0.72}" width="${w + 48}" height="18" rx="4" fill="#C79A6B"/>
          <rect x="-24" y="${h * 0.72 + 18}" width="${w + 48}" height="${h * 0.28}" fill="#9B724A"/>
        </g>
      `;
      break;
    }

    case 'night-city-parallax': {
      // Skyline em 3 planos (FIÉIS) + Lua + Outdoor central com LOGO + letreiros neon (MARCA)
      const farBld = Array.from({ length: 9 }, (_, i) => {
        const bw = w * 0.14;
        const bh = h * (0.26 + ((i * 19) % 24) * 0.01);
        const bx = i * (w * 0.12) - 20;
        return `<rect x="${bx.toFixed(1)}" y="${(h * 0.72 - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="#161E33" rx="2"/>`;
      }).join('');
      const midBld = Array.from({ length: 7 }, (_, i) => {
        const bw = w * 0.18;
        const bh = h * (0.3 + ((i * 23) % 22) * 0.01);
        const bx = i * (w * 0.16) - 24;
        const wins = Array.from({ length: 6 }, (_, wi) => {
          const wy = h * 0.74 - bh + 18 + wi * 20;
          const isBrandWin = (i + wi) % 4 === 0;
          return `<rect x="${(bx + 10).toFixed(1)}" y="${wy.toFixed(1)}" width="${(bw - 20).toFixed(1)}" height="6" rx="1.5" fill="${isBrandWin ? brand.accent : '#FDE68A'}" opacity="${isBrandWin ? '0.85' : '0.32'}"/>`;
        }).join('');
        return `<rect x="${bx.toFixed(1)}" y="${(h * 0.74 - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="#0E1424" stroke="#1E293B" stroke-width="1" rx="3"/>${wins}`;
      }).join('');
      bodyLayers = `
        <g transform="${layerTransform(0.15)}">
          <circle cx="${w * 0.78}" cy="${h * 0.18}" r="${Math.min(w, h) * 0.09}" fill="#F8FAFC" opacity="0.9"/>
          <circle cx="${w * 0.78}" cy="${h * 0.18}" r="${Math.min(w, h) * 0.15}" fill="${hexToRgba(brand.primary, 0.2)}"/>
        </g>
        <g transform="${layerTransform(0.32)}">${farBld}</g>
        <g transform="${layerTransform(0.6)}">
          ${midBld}
          <!-- Outdoor luminoso urbano na cor da Marca (sem logo automática) -->
          <rect x="${w * 0.22}" y="${h * 0.24}" width="${w * 0.56}" height="${h * 0.15}" rx="10" fill="#0B0F1A" stroke="${brand.primary}" stroke-width="2.5" ${glowFilter}/>
          <rect x="${w * 0.25}" y="${h * 0.258}" width="${w * 0.5}" height="${h * 0.114}" rx="7" fill="rgba(11,15,26,0.9)" stroke="${hexToRgba(brand.accent, 0.45)}" stroke-width="1"/>
          <rect x="${w * 0.28}" y="${h * 0.28}" width="${w * 0.22}" height="6" rx="3" fill="${brand.accent}"/>
          <rect x="${w * 0.28}" y="${h * 0.305}" width="${w * 0.38}" height="5" rx="2.5" fill="${brand.primary}" opacity="0.85"/>
          <rect x="${w * 0.28}" y="${h * 0.33}" width="${(w * (0.2 + Math.abs(Math.sin(tt * 1.6)) * 0.22)).toFixed(1)}" height="5" rx="2.5" fill="${brand.accent}" opacity="0.72"/>
          <circle cx="${w * 0.69}" cy="${h * 0.315}" r="11" fill="none" stroke="${brand.accent}" stroke-width="2" opacity="0.8"/>
        </g>
        <g transform="${layerTransform(0.9)}">
          <rect x="-30" y="${h * 0.74}" width="${w + 60}" height="${h * 0.3}" fill="#090C14"/>
          <line x1="0" y1="${h * 0.74}" x2="${w}" y2="${h * 0.74}" stroke="${brand.primary}" stroke-width="2" opacity="0.65"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.84}" rx="${w * 0.34}" ry="10" fill="${hexToRgba(brand.primary, 0.25)}"/>
        </g>
      `;
      break;
    }

    case 'low-poly-mountains': {
      // Estilo Kurzgesagt: céu amanhecer, sol, picos nevados, lago e pinheiros (FIÉIS) + balão/faixa da Marca
      const balloonY = h * 0.24 + Math.sin(tt * 1.3) * 8;
      const balloonX = w * 0.74 + Math.cos(tt * 0.6) * 8;
      bodyLayers = `
        <g transform="${layerTransform(0.15)}">
          <circle cx="${w * 0.32}" cy="${h * 0.28}" r="${Math.min(w, h) * 0.13}" fill="#FDE68A" opacity="0.92"/>
          <circle cx="${w * 0.32}" cy="${h * 0.28}" r="${Math.min(w, h) * 0.22}" fill="rgba(253,230,138,0.22)"/>
        </g>
        <g transform="${layerTransform(0.32)}">
          <polygon points="-30,${h * 0.72} ${w * 0.22},${h * 0.36} ${w * 0.55},${h * 0.72}" fill="#4A5D7A"/>
          <polygon points="${w * 0.22},${h * 0.36} ${w * 0.15},${h * 0.45} ${w * 0.29},${h * 0.45}" fill="#F8FAFC"/>
          <polygon points="${w * 0.35},${h * 0.72} ${w * 0.72},${h * 0.31} ${w + 40},${h * 0.72}" fill="#3A4B66"/>
          <polygon points="${w * 0.72},${h * 0.31} ${w * 0.64},${h * 0.42} ${w * 0.8},${h * 0.42}" fill="#F1F5F9"/>
          <!-- Balão editorial na cor da Marca -->
          <g transform="translate(${balloonX.toFixed(1)}, ${balloonY.toFixed(1)})">
            <ellipse cx="0" cy="0" rx="18" ry="22" fill="${brand.primary}" ${strokeAttr}/>
            <path d="M-7 -20 Q0 0 -7 20 M7 -20 Q0 0 7 20" fill="none" stroke="${brand.accent}" stroke-width="3.5"/>
            <rect x="-6" y="26" width="12" height="8" rx="2" fill="#78513A"/>
            <line x1="-5" y1="20" x2="-4" y2="26" stroke="#CBD5E1" stroke-width="1"/>
            <line x1="5" y1="20" x2="4" y2="26" stroke="#CBD5E1" stroke-width="1"/>
          </g>
        </g>
        <g transform="${layerTransform(0.62)}">
          <path d="M-30 ${h * 0.68} Q${w * 0.28} ${h * 0.54} ${w * 0.6} ${h * 0.66} T${w + 40} ${h * 0.62} L${w + 40} ${h} L-30 ${h} Z" fill="#2A4A43"/>
          <!-- Lago reflexivo natural (FIEL) -->
          <rect x="-30" y="${h * 0.72}" width="${w + 60}" height="${h * 0.32}" fill="#1E3A52"/>
          <ellipse cx="${w * 0.32}" cy="${h * 0.8}" rx="${w * 0.2}" ry="6" fill="rgba(253,230,138,0.45)"/>
        </g>
        <g transform="${layerTransform(0.9)}">
          <polygon points="${w * 0.08},${h * 0.92} ${w * 0.14},${h * 0.64} ${w * 0.2},${h * 0.92}" fill="#17332D"/>
          <polygon points="${w * 0.82},${h * 0.95} ${w * 0.89},${h * 0.61} ${w * 0.96},${h * 0.95}" fill="#142B26"/>
        </g>
      `;
      break;
    }

    case 'cartoon-forest': {
      // Floresta natural (verde/madeira FIÉIS) + placa com cor/logo da Marca + luzes
      const trees = [0.1, 0.28, 0.72, 0.9].map((pos, i) => {
        const tx = w * pos;
        const th = h * (0.28 + (i % 2) * 0.08);
        return `
          <rect x="${(tx - 8).toFixed(1)}" y="${(h * 0.74 - th * 0.55).toFixed(1)}" width="16" height="${(th * 0.62).toFixed(1)}" rx="5" fill="#6D4C3D"/>
          <circle cx="${tx.toFixed(1)}" cy="${(h * 0.74 - th * 0.68).toFixed(1)}" r="${(30 + (i % 2) * 8).toFixed(1)}" fill="${i % 2 === 0 ? '#3E8E5A' : '#2E7448'}" ${strokeAttr}/>
          <circle cx="${(tx - 10).toFixed(1)}" cy="${(h * 0.74 - th * 0.74).toFixed(1)}" r="16" fill="#52AD6E" opacity="0.7"/>
        `;
      }).join('');
      bodyLayers = `
        <g transform="${layerTransform(0.2)}">
          <ellipse cx="${w * 0.24 + Math.sin(tt * 0.25) * 12}" cy="${h * 0.16}" rx="42" ry="15" fill="#FFFFFF" opacity="0.88"/>
          <ellipse cx="${w * 0.74 - Math.sin(tt * 0.2) * 10}" cy="${h * 0.22}" rx="36" ry="13" fill="#FFFFFF" opacity="0.8"/>
          <path d="M-30 ${h * 0.66} Q${w * 0.35} ${h * 0.52} ${w * 0.7} ${h * 0.64} T${w + 40} ${h * 0.6} L${w + 40} ${h} L-30 ${h} Z" fill="#68A872"/>
        </g>
        <g transform="${layerTransform(0.55)}">
          ${trees}
          <!-- Placa de trilha em madeira natural com acento da Marca -->
          <rect x="${w * 0.48}" y="${h * 0.62}" width="8" height="44" fill="#6D4C3D"/>
          <path d="M${(w * 0.36).toFixed(1)} ${(h * 0.56).toFixed(1)} L${(w * 0.61).toFixed(1)} ${(h * 0.56).toFixed(1)} L${(w * 0.65).toFixed(1)} ${(h * 0.56 + 15).toFixed(1)} L${(w * 0.61).toFixed(1)} ${(h * 0.56 + 30).toFixed(1)} L${(w * 0.36).toFixed(1)} ${(h * 0.56 + 30).toFixed(1)} Z" fill="${brand.primary}" stroke="${brand.accent}" stroke-width="2" stroke-linejoin="round"/>
          <line x1="${(w * 0.4).toFixed(1)}" y1="${(h * 0.56 + 11).toFixed(1)}" x2="${(w * 0.57).toFixed(1)}" y2="${(h * 0.56 + 11).toFixed(1)}" stroke="${brand.onPrimary}" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>
          <line x1="${(w * 0.4).toFixed(1)}" y1="${(h * 0.56 + 19).toFixed(1)}" x2="${(w * 0.53).toFixed(1)}" y2="${(h * 0.56 + 19).toFixed(1)}" stroke="${brand.accent}" stroke-width="2.4" stroke-linecap="round"/>
        </g>
        <g transform="${layerTransform(0.85)}">
          <path d="M-30 ${h * 0.74} Q${w * 0.5} ${h * 0.69} ${w + 30} ${h * 0.74} L${w + 30} ${h + 20} L-30 ${h + 20} Z" fill="#3D7C4D"/>
          <!-- Flores sutis na cor da marca -->
          <circle cx="${w * 0.22}" cy="${h * 0.82}" r="4.5" fill="${brand.accent}"/>
          <circle cx="${w * 0.78}" cy="${h * 0.84}" r="5" fill="${brand.primary}"/>
        </g>
      `;
      break;
    }

    case 'cyber-grid-lab': {
      // Grade perspectiva animada + painéis holográficos na cor/logo da Marca
      const vLines = Array.from({ length: 13 }, (_, i) => {
        const ratio = (i - 6) / 6;
        return `<line x1="${(w * 0.5 + ratio * w * 0.14).toFixed(1)}" y1="${(h * 0.62).toFixed(1)}" x2="${(w * 0.5 + ratio * w * 1.15).toFixed(1)}" y2="${h}" stroke="${brand.primary}" stroke-width="1.2" opacity="0.48"/>`;
      }).join('');
      const hLines = Array.from({ length: 9 }, (_, i) => {
        const p = ((i / 9 + (tt * 0.28) % (1 / 9)));
        const y = h * 0.62 + Math.pow(p, 1.7) * (h * 0.38);
        return `<line x1="0" y1="${y.toFixed(1)}" x2="${w}" y2="${y.toFixed(1)}" stroke="${brand.accent}" stroke-width="1.1" opacity="${(0.18 + p * 0.6).toFixed(2)}"/>`;
      }).join('');
      bodyLayers = `
        <g transform="${layerTransform(0.25)}">
          <ellipse cx="${w * 0.5}" cy="${h * 0.42}" rx="${w * 0.44}" ry="${h * 0.22}" fill="${hexToRgba(brand.primary, 0.22)}"/>
          <!-- Painel holográfico central com telemetria AI na cor da Marca -->
          <rect x="${w * 0.18}" y="${h * 0.14}" width="${w * 0.64}" height="${h * 0.22}" rx="12" fill="rgba(12,18,30,0.8)" stroke="${brand.primary}" stroke-width="1.8" ${glowFilter}/>
          <rect x="${w * 0.24}" y="${h * 0.17}" width="${w * 0.52}" height="${h * 0.12}" rx="8" fill="rgba(10,14,24,0.88)" stroke="${hexToRgba(brand.accent, 0.45)}" stroke-width="1.2"/>
          <polyline points="${(w * 0.27).toFixed(1)},${(h * 0.25).toFixed(1)} ${(w * 0.37).toFixed(1)},${(h * 0.21).toFixed(1)} ${(w * 0.48).toFixed(1)},${(h * 0.24).toFixed(1)} ${(w * 0.6).toFixed(1)},${(h * 0.195).toFixed(1)} ${(w * 0.72).toFixed(1)},${(h * 0.22).toFixed(1)}" fill="none" stroke="${brand.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="${(w * 0.37).toFixed(1)}" cy="${(h * 0.21).toFixed(1)}" r="3.5" fill="${brand.primary}"/>
          <circle cx="${(w * 0.6).toFixed(1)}" cy="${(h * 0.195).toFixed(1)}" r="4" fill="${brand.accent}"/>
          <rect x="${w * 0.24}" y="${h * 0.315}" width="${(w * 0.52 * (0.4 + Math.abs(Math.sin(tt * 1.4)) * 0.6)).toFixed(1)}" height="5" rx="2.5" fill="${brand.accent}"/>
        </g>
        <g transform="${layerTransform(0.7)}">
          <rect x="0" y="${h * 0.62}" width="${w}" height="${h * 0.38}" fill="#090D16"/>
          ${vLines}
          ${hLines}
          <line x1="0" y1="${h * 0.62}" x2="${w}" y2="${h * 0.62}" stroke="${brand.accent}" stroke-width="2" ${glowFilter}/>
        </g>
      `;
      break;
    }

    case 'deep-space-nebula': {
      bodyLayers = `
        <g transform="${layerTransform(0.2)}">
          <ellipse cx="${w * 0.3}" cy="${h * 0.28}" rx="${w * 0.42}" ry="${h * 0.22}" fill="${hexToRgba(brand.primary, 0.22)}"/>
          <ellipse cx="${w * 0.72}" cy="${h * 0.52}" rx="${w * 0.36}" ry="${h * 0.2}" fill="rgba(99,102,241,0.16)"/>
        </g>
        <g transform="${layerTransform(0.55)}">
          <!-- Planeta natural (FIEL) + anel orbital na cor da Marca -->
          <circle cx="${w * 0.7}" cy="${h * 0.3}" r="${Math.min(w, h) * 0.14}" fill="#C7926A"/>
          <path d="M${w * 0.56} ${h * 0.3} A${Math.min(w, h) * 0.14} ${Math.min(w, h) * 0.14} 0 0 0 ${w * 0.84} ${h * 0.3}" fill="#8F5D40" opacity="0.5"/>
          <ellipse cx="${w * 0.7}" cy="${h * 0.3}" rx="${Math.min(w, h) * 0.24}" ry="${Math.min(w, h) * 0.05}" fill="none" stroke="${brand.accent}" stroke-width="4" transform="rotate(-16 ${w * 0.7} ${h * 0.3})" ${glowFilter}/>
          <ellipse cx="${w * 0.7}" cy="${h * 0.3}" rx="${Math.min(w, h) * 0.28}" ry="${Math.min(w, h) * 0.065}" fill="none" stroke="${brand.primary}" stroke-width="2" opacity="0.7" transform="rotate(-16 ${w * 0.7} ${h * 0.3})"/>
        </g>
        <g transform="${layerTransform(0.85)}">
          <!-- Plataforma orbital inferior -->
          <path d="M-20 ${h * 0.84} Q${w * 0.5} ${h * 0.76} ${w + 20} ${h * 0.84} L${w + 20} ${h + 20} L-20 ${h + 20} Z" fill="#131624" stroke="${brand.primary}" stroke-width="1.5"/>
        </g>
      `;
      break;
    }

    case 'noir-rain-alley': {
      bodyLayers = `
        <g transform="${layerTransform(0.25)}">
          <!-- Prédios laterais em perspectiva (FIÉIS) -->
          <polygon points="0,0 ${w * 0.28},${h * 0.14} ${w * 0.28},${h * 0.72} 0,${h * 0.84}" fill="#191F2C"/>
          <polygon points="${w},0 ${w * 0.72},${h * 0.14} ${w * 0.72},${h * 0.72} ${w},${h * 0.84}" fill="#141924"/>
          <!-- Poste quente (FIEL) -->
          <rect x="${w * 0.78}" y="${h * 0.18}" width="5" height="${h * 0.56}" fill="#272D3D"/>
          <circle cx="${w * 0.75}" cy="${h * 0.2}" r="8" fill="#FDE68A"/>
          <polygon points="${w * 0.75},${h * 0.2} ${w * 0.58},${h * 0.74} ${w * 0.92},${h * 0.74}" fill="rgba(253,230,138,0.1)"/>
        </g>
        <g transform="${layerTransform(0.55)}">
          <!-- Letreiro luminoso noir na cor da Marca (sem logo automática) -->
          <rect x="${w * 0.24}" y="${h * 0.24}" width="${w * 0.52}" height="${h * 0.13}" rx="8" fill="#0B0E14" stroke="${brand.primary}" stroke-width="2.4" ${glowFilter}/>
          <rect x="${w * 0.27}" y="${h * 0.258}" width="${w * 0.46}" height="${h * 0.094}" rx="5" fill="rgba(11,14,20,0.9)" stroke="${hexToRgba(brand.accent, 0.5)}" stroke-width="1.2"/>
          <line x1="${w * 0.31}" y1="${h * 0.29}" x2="${w * 0.69}" y2="${h * 0.29}" stroke="${brand.accent}" stroke-width="3" stroke-linecap="round" opacity="${(0.65 + Math.abs(Math.sin(tt * 4.2)) * 0.35).toFixed(2)}"/>
          <line x1="${w * 0.35}" y1="${h * 0.322}" x2="${w * 0.65}" y2="${h * 0.322}" stroke="${brand.primary}" stroke-width="2.2" stroke-linecap="round" opacity="0.82"/>
        </g>
        <g transform="${layerTransform(0.85)}">
          <!-- Asfalto molhado (FIEL) com reflexo da Marca -->
          <rect x="-20" y="${h * 0.72}" width="${w + 40}" height="${h * 0.3}" fill="#0D1018"/>
          <ellipse cx="${w * 0.5}" cy="${h * 0.83}" rx="${w * 0.28}" ry="9" fill="${hexToRgba(brand.primary, 0.32)}"/>
          <ellipse cx="${w * 0.75}" cy="${h * 0.8}" rx="28" ry="5" fill="rgba(253,230,138,0.22)"/>
        </g>
      `;
      break;
    }

    case 'documentary-desert':
    default: {
      bodyLayers = `
        <g transform="${layerTransform(0.15)}">
          <circle cx="${w * 0.5}" cy="${h * 0.32}" r="${Math.min(w, h) * 0.15}" fill="#FFF1C2" opacity="0.92"/>
          <circle cx="${w * 0.5}" cy="${h * 0.32}" r="${Math.min(w, h) * 0.24}" fill="rgba(255,241,194,0.2)"/>
        </g>
        <g transform="${layerTransform(0.35)}">
          <path d="M-30 ${h * 0.62} Q${w * 0.28} ${h * 0.48} ${w * 0.62} ${h * 0.6} T${w + 40} ${h * 0.56} L${w + 40} ${h} L-30 ${h} Z" fill="#C68148"/>
        </g>
        <g transform="${layerTransform(0.65)}">
          <path d="M-30 ${h * 0.72} Q${w * 0.4} ${h * 0.6} ${w * 0.78} ${h * 0.7} T${w + 40} ${h * 0.68} L${w + 40} ${h} L-30 ${h} Z" fill="#A66130"/>
        </g>
        <g transform="${layerTransform(0.9)}">
          <path d="M-30 ${h * 0.82} Q${w * 0.32} ${h * 0.74} ${w + 40} ${h * 0.82} L${w + 40} ${h + 20} L-30 ${h + 20} Z" fill="#7D431E"/>
          <!-- Faixa HUD documental sutil na cor da Marca -->
          <rect x="${w * 0.08}" y="${h * 0.08}" width="36" height="4" rx="2" fill="${brand.primary}"/>
          <rect x="${w * 0.08}" y="${h * 0.08 + 8}" width="20" height="3" rx="1.5" fill="${brand.accent}" opacity="0.8"/>
        </g>
      `;
      break;
    }
  }

  const particles = renderParticlesSvgLayer(bp.particleKind, tt, w, h, brand.accent);
  const atmosphereWash =
    style2d.skyAtmosphereTint && style2d.skyAtmosphereOpacity > 0
      ? `<rect width="${w}" height="${h}" fill="${style2d.skyAtmosphereTint}" opacity="${style2d.skyAtmosphereOpacity.toFixed(2)}" pointer-events="none"/>`
      : '';

  // Regras CSS SVG ultra-granuladas por arquétipo: aplicam traço, costura, neon ou ink em todas as formas do cenário!
  let scopedSvgStyle = '';
  if (style2d.archetype === 'comic-hq') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon, #${uid}-art ellipse { stroke: #09090B; stroke-width: 2.6px; stroke-linejoin: round; }`;
  } else if (style2d.archetype === 'cel-anime' || style2d.archetype === 'toy-plastic') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon { stroke: ${style2d.inkStrokeColor}; stroke-width: ${style2d.inkStrokeWidth.toFixed(1)}px; stroke-linejoin: round; }`;
  } else if (style2d.archetype === 'crayon-boil') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon, #${uid}-art ellipse { stroke: #9A3412; stroke-width: 2.3px; stroke-dasharray: 8 2 4 1.6; stroke-linecap: round; }`;
  } else if (style2d.archetype === 'felt-wool') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon, #${uid}-art ellipse { stroke: #9D174D; stroke-width: 2px; stroke-dasharray: 4.5 3.2; stroke-linecap: round; }`;
  } else if (style2d.archetype === 'rubber-hose-1930') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon, #${uid}-art ellipse { stroke: #1C1917; stroke-width: 2.8px; stroke-linejoin: round; }`;
  } else if (style2d.archetype === 'neon-cyber') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon { stroke: ${style2d.stylePrimary}; stroke-width: 1.7px; }`;
  } else if (style2d.archetype === 'pixel-retro') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon { stroke: ${style2d.inkStrokeColor}; stroke-width: 1.6px; }`;
  } else if (style2d.archetype === 'lcd-gameboy') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon, #${uid}-art ellipse { stroke: #0F380F; stroke-width: 2.2px; }`;
  } else if (style2d.archetype === 'clay-sculpt' || style2d.archetype === 'storybook-gouache' || style2d.archetype === 'tin-vintage') {
    scopedSvgStyle = `#${uid}-art path, #${uid}-art polygon { stroke: ${style2d.inkStrokeColor}; stroke-width: 1.5px; stroke-linejoin: round; }`;
  }

  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="${style2d.shapeRendering}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      ${scopedSvgStyle ? `<style>${scopedSvgStyle}</style>` : ''}
      <linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="68%" stop-color="${skyBot}"/>
        <stop offset="100%" stop-color="${horizon}"/>
      </linearGradient>
      <linearGradient id="${uid}-brandscreen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${shadeHex(brand.primary, -38)}"/>
        <stop offset="100%" stop-color="#0A0C12"/>
      </linearGradient>
      <linearGradient id="${uid}-floor" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#151822"/>
        <stop offset="100%" stop-color="#07090D"/>
      </linearGradient>
      ${style2d.buildSvgDefs(uid, brand.accent, tt)}
    </defs>

    <g id="${uid}-art" ${artFilter}>
      <g transform="translate(${(w / 2).toFixed(1)}, ${(h / 2).toFixed(1)}) scale(${zoomScale.toFixed(4)}) translate(${(-w / 2).toFixed(1)}, ${(-h / 2).toFixed(1)})">
        <rect width="${w}" height="${h}" fill="url(#${uid}-sky)"/>
        ${atmosphereWash}
        ${bodyLayers}
        ${particles}
      </g>
    </g>

    ${style2d.buildOverlayMarkup(uid, w, h, tt)}
  </svg>`;
}

export function formatCompactWorldsForPrompt(): string {
  return BUILTIN_PROCEDURAL_WORLDS.map(
    (w) =>
      `- \`${w.id}\` [${w.renderMode || '2d-parallax'} · cam:${w.cameraMove || 'dolly-in'} · dual-color: fiel+marca] — ${w.name}: ${w.description || ''}`
  ).join('\n');
}
