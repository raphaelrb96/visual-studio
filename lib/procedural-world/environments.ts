/**
 * Visual Studio v6.1 — Etapa 3: Engine Multi-Modal de Mundos & Ambientes
 *
 * Suporta todas as modalidades no mesmo contrato:
 * - '2d-parallax': Cenários 2D em 4 camadas com paralaxe, grid/chão e partículas animadas em t
 * - '3d-procedural': Mundos 3D Three.js com heightmap, arquitetura procedural, iluminação 3 pontos, FogExp2 e partículas 3D
 * - 'ultrarealistic-photo-2.5d': Ambiente real/IA ultra-realista com câmera Ken Burns 2.5D + atmosfera/partículas
 * - 'ultrarealistic-video-bg': Vídeo B-roll real/IA em loop ou sincronizado com a timeline
 * - 'fictional-stylized': Cenários fictícios estilizados (cartoon, anime, sci-fi, noir)
 */
import * as THREE from 'three';

export type WorldRenderMode =
  | '2d-parallax'
  | '3d-procedural'
  | 'ultrarealistic-photo-2.5d'
  | 'ultrarealistic-video-bg'
  | 'fictional-stylized';

export type WorldRealismTier =
  | 'flat-2d'
  | 'cartoon'
  | 'stylized-3d'
  | 'fictional'
  | 'ultrarealistic';

export type WorldMotionBehavior = 'static' | 'animated';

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
  | 'low-poly-mountains'
  // Aliases legados mantidos para compatibilidade retroativa
  | 'studio-clean'
  | 'cyber-grid'
  | 'mountain-horizon'
  | 'documentary-noir'
  | 'sunset-cartoon';

export type CameraMoveKind =
  | 'static'
  | 'dolly-in'
  | 'dolly-out'
  | 'orbit'
  | 'tracking-shot'
  | 'crane-up'
  | 'pan-parallax';

export type ParticleKind = 'none' | 'stars' | 'dust' | 'rain' | 'snow' | 'sparks';
export type WorldAspectRatio = '9:16' | '16:9' | '1:1';

export interface EnvironmentBlueprint {
  id: string;
  name?: string;
  category?: string;
  description?: string;
  tags?: string[];
  preset: EnvironmentPresetId;
  /** Retrocompatível com seletor rápido 2d/3d */
  mode: '2d' | '3d';
  renderMode?: WorldRenderMode;
  realismTier?: WorldRealismTier;
  motionBehavior?: WorldMotionBehavior;
  bgColor?: string;
  skyTopColor?: string;
  skyBottomColor?: string;
  horizonColor?: string;
  accentColor?: string;
  fogColor?: string;
  fogDensity?: number;
  cameraMove?: CameraMoveKind;
  particleKind?: ParticleKind;
  /** URL de foto ultra-realista para 'ultrarealistic-photo-2.5d' */
  mediaUrl?: string;
  /** URL de vídeo B-roll para 'ultrarealistic-video-bg' */
  videoUrl?: string;
  /** Prompt de IA sugerido para gerar versão ultra-realista */
  aiPrompt?: string;
}

export const BUILTIN_PROCEDURAL_WORLDS: EnvironmentBlueprint[] = [
  {
    id: 'world-studio-editorial',
    name: 'Estúdio Editorial Clean',
    category: 'Estúdio & Apresentação',
    description: 'Ciclorama escuro prata/grafite com softboxes, piso reflexivo e partículas sutis de poeira.',
    tags: ['estudio', 'editorial', 'clean', 'apresentador'],
    preset: 'studio-editorial',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#18181B',
    skyBottomColor: '#09090B',
    horizonColor: '#27272A',
    accentColor: '#E4E4E7',
    fogColor: '#09090B',
    fogDensity: 0.055,
    cameraMove: 'dolly-in',
    particleKind: 'dust',
  },
  {
    id: 'world-night-city-parallax',
    name: 'Cidade Noturna Paralaxe',
    category: 'Urbano & Histórias',
    description: 'Skyline em 3 planos de profundidade com janelas iluminadas, céu estrelado e paralaxe suave.',
    tags: ['cidade', 'noite', 'paralaxe', 'historia'],
    preset: 'night-city-parallax',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#09090B',
    skyBottomColor: '#27272A',
    horizonColor: '#18181B',
    accentColor: '#E4E4E7',
    fogColor: '#18181B',
    fogDensity: 0.045,
    cameraMove: 'pan-parallax',
    particleKind: 'stars',
  },
  {
    id: 'world-cartoon-forest',
    name: 'Floresta Estilizada (Desenho)',
    category: 'Desenho & Ficção',
    description: 'Camadas paralaxe de colinas, árvores geométricas e nuvens ideal para desenhos animados 2D/3D.',
    tags: ['desenho', 'cartoon', 'floresta', 'aventura'],
    preset: 'cartoon-forest',
    mode: '2d',
    renderMode: 'fictional-stylized',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    bgColor: '#18181B',
    skyTopColor: '#3F3F46',
    skyBottomColor: '#18181B',
    horizonColor: '#27272A',
    accentColor: '#F4F4F5',
    fogColor: '#27272A',
    fogDensity: 0.04,
    cameraMove: 'tracking-shot',
    particleKind: 'dust',
  },
  {
    id: 'world-deep-space-nebula',
    name: 'Espaço Profundo & Estrelas 3D',
    category: 'Ficção & Ciência',
    description: 'Campo estelar tridimensional com anéis orbitais distantes e câmera em movimento orbital.',
    tags: ['espaco', 'sci-fi', 'ciencia', '3d'],
    preset: 'deep-space-nebula',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'fictional',
    motionBehavior: 'animated',
    bgColor: '#050507',
    skyTopColor: '#050507',
    skyBottomColor: '#18181B',
    horizonColor: '#27272A',
    accentColor: '#FAFAFA',
    fogColor: '#050507',
    fogDensity: 0.035,
    cameraMove: 'orbit',
    particleKind: 'stars',
  },
  {
    id: 'world-low-poly-mountains',
    name: 'Cordilheira Low-Poly 3D',
    category: 'Documentário & Cinema',
    description: 'Terreno montanhoso gerado por heightmap matemático com iluminação de 3 pontos e FogExp2.',
    tags: ['montanhas', 'heightmap', '3d', 'documentario'],
    preset: 'low-poly-mountains',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#27272A',
    skyBottomColor: '#09090B',
    horizonColor: '#3F3F46',
    accentColor: '#D4D4D8',
    fogColor: '#18181B',
    fogDensity: 0.065,
    cameraMove: 'crane-up',
    particleKind: 'snow',
  },
  {
    id: 'world-cyber-grid-lab',
    name: 'Laboratório Cyber Grid',
    category: 'Tecnologia & IA',
    description: 'Grade infinita em perspectiva com monólitos flutuantes e neblina técnica.',
    tags: ['tech', 'ia', 'grid', 'cyber'],
    preset: 'cyber-grid-lab',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#09090B',
    skyBottomColor: '#18181B',
    horizonColor: '#3F3F46',
    accentColor: '#E4E4E7',
    fogColor: '#09090B',
    fogDensity: 0.055,
    cameraMove: 'dolly-in',
    particleKind: 'sparks',
  },
  {
    id: 'world-noir-rain-alley',
    name: 'Beco Noir com Chuva',
    category: 'Documentário & Cinema',
    description: 'Cenário dramático de alto contraste com chuva procedural caindo e contraluz cinematográfica.',
    tags: ['noir', 'chuva', 'documentario', 'true-crime', 'curta'],
    preset: 'noir-rain-alley',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'fictional',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#09090B',
    skyBottomColor: '#18181B',
    horizonColor: '#27272A',
    accentColor: '#D4D4D8',
    fogColor: '#09090B',
    fogDensity: 0.075,
    cameraMove: 'dolly-in',
    particleKind: 'rain',
  },
  {
    id: 'world-documentary-desert',
    name: 'Deserto & Dunas Documentário',
    category: 'Documentário & Cinema',
    description: 'Horizonte amplo de dunas em camadas com névoa suave e poeira carregada pelo vento.',
    tags: ['deserto', 'documentario', 'viagem', 'cinema'],
    preset: 'documentary-desert',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    bgColor: '#18181B',
    skyTopColor: '#52525B',
    skyBottomColor: '#18181B',
    horizonColor: '#3F3F46',
    accentColor: '#E4E4E7',
    fogColor: '#27272A',
    fogDensity: 0.05,
    cameraMove: 'tracking-shot',
    particleKind: 'dust',
  },
  {
    id: 'world-modern-office',
    name: 'Escritório & Agência Moderna',
    category: 'Estúdio & Apresentação',
    description: 'Interior arquitetônico com janelas amplas e profundidade limpa para narradores e tutoriais.',
    tags: ['escritorio', 'negocios', 'agencia', 'corporativo'],
    preset: 'modern-office',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    bgColor: '#18181B',
    skyTopColor: '#27272A',
    skyBottomColor: '#18181B',
    horizonColor: '#3F3F46',
    accentColor: '#E4E4E7',
    fogColor: '#18181B',
    fogDensity: 0.03,
    cameraMove: 'pan-parallax',
    particleKind: 'none',
  },
  {
    id: 'world-podcast-stage',
    name: 'Palco Podcast & Entrevista',
    category: 'Estúdio & Apresentação',
    description: 'Cenário de estúdio com 3 holofotes volumétricos e painéis acústicos ao fundo.',
    tags: ['podcast', 'entrevista', 'palco', 'audio'],
    preset: 'podcast-stage',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#18181B',
    skyBottomColor: '#09090B',
    horizonColor: '#27272A',
    accentColor: '#FAFAFA',
    fogColor: '#09090B',
    fogDensity: 0.05,
    cameraMove: 'static',
    particleKind: 'dust',
  },
  {
    id: 'world-ultrareal-photo-25d',
    name: 'Cenário Ultra-Realista (Foto 2.5D)',
    category: 'Ultra-Realista & Real',
    description: 'Fotografia cinematográfica real ou gerada por IA com câmera Ken Burns 2.5D, neblina e partículas vivas.',
    tags: ['ultrarealista', 'foto', 'real', 'cinema', '2.5d'],
    preset: 'studio-editorial',
    mode: '2d',
    renderMode: 'ultrarealistic-photo-2.5d',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#27272A',
    skyBottomColor: '#09090B',
    horizonColor: '#3F3F46',
    accentColor: '#E4E4E7',
    fogColor: '#09090B',
    fogDensity: 0.05,
    cameraMove: 'dolly-in',
    particleKind: 'dust',
    aiPrompt: 'Ultra-realistic cinematic modern film production studio interior, moody silver rim lighting, anamorphic depth of field, 8K photography',
  },
  {
    id: 'world-ultrareal-video-broll',
    name: 'Ambiente Real em Vídeo (B-Roll)',
    category: 'Ultra-Realista & Real',
    description: 'Camada de vídeo real/IA sincronizada com a timeline + color grading escuro e vinheta cinematográfica.',
    tags: ['ultrarealista', 'video', 'broll', 'real', 'documentario'],
    preset: 'noir-rain-alley',
    mode: '2d',
    renderMode: 'ultrarealistic-video-bg',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#09090B',
    skyTopColor: '#18181B',
    skyBottomColor: '#09090B',
    horizonColor: '#27272A',
    accentColor: '#FAFAFA',
    cameraMove: 'dolly-in',
    particleKind: 'none',
    aiPrompt: 'Slow motion aerial night city skyline cinematic B-roll monochrome silver grading 4K',
  },
];

export function getProceduralWorldById(id: string): EnvironmentBlueprint | undefined {
  return BUILTIN_PROCEDURAL_WORLDS.find((w) => w.id === id);
}

function resolveCanonicalPreset(preset: EnvironmentPresetId): EnvironmentPresetId {
  switch (preset) {
    case 'studio-clean':
      return 'studio-editorial';
    case 'cyber-grid':
      return 'cyber-grid-lab';
    case 'mountain-horizon':
      return 'low-poly-mountains';
    case 'documentary-noir':
      return 'noir-rain-alley';
    case 'sunset-cartoon':
      return 'cartoon-forest';
    default:
      return preset;
  }
}

export function getWorldViewBox(aspect: WorldAspectRatio = '9:16'): { w: number; h: number } {
  if (aspect === '16:9') return { w: 640, h: 360 };
  if (aspect === '1:1') return { w: 480, h: 480 };
  return { w: 360, h: 640 };
}

/**
 * Renderiza partículas determinísticas SVG em função de t (para 2D e overlay sobre fotos 2.5D).
 */
export function renderParticlesSvgLayer(
  kind: ParticleKind | undefined,
  t: number,
  w: number,
  h: number,
  accent = '#E4E4E7'
): string {
  if (!kind || kind === 'none') return '';
  const items: string[] = [];

  if (kind === 'stars') {
    for (let i = 0; i < 36; i++) {
      const x = ((i * 97.3) % w);
      const y = ((i * 53.7) % (h * 0.65));
      const r = 0.9 + (i % 3) * 0.6;
      const op = 0.25 + ((Math.sin(t * 2.4 + i * 1.3) + 1) / 2) * 0.7;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${accent}" opacity="${op.toFixed(2)}"/>`);
    }
  } else if (kind === 'rain') {
    for (let i = 0; i < 42; i++) {
      const x = ((i * 29.7 + t * 40) % (w + 40)) - 20;
      const y = (((i * 61.3) + t * (420 + (i % 4) * 55)) % (h + 60)) - 30;
      items.push(`<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 6).toFixed(1)}" y2="${(y + 22).toFixed(1)}" stroke="${accent}" stroke-width="1.2" opacity="0.38"/>`);
    }
  } else if (kind === 'snow') {
    for (let i = 0; i < 30; i++) {
      const x = ((i * 47.1 + Math.sin(t * 1.4 + i) * 18) % w + w) % w;
      const y = ((i * 41.9 + t * (48 + (i % 3) * 18)) % h);
      const r = 1.4 + (i % 3) * 0.9;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#FAFAFA" opacity="0.55"/>`);
    }
  } else if (kind === 'sparks') {
    for (let i = 0; i < 24; i++) {
      const x = ((i * 53.1 + Math.sin(t * 2.2 + i) * 16) % w + w) % w;
      const y = h - ((i * 47.3 + t * (65 + (i % 4) * 20)) % h);
      const op = 0.35 + ((Math.sin(t * 5 + i) + 1) / 2) * 0.6;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" fill="${accent}" opacity="${op.toFixed(2)}"/>`);
    }
  } else {
    // dust cinematográfico
    for (let i = 0; i < 22; i++) {
      const x = ((i * 67.3 + t * (10 + (i % 3) * 5)) % w);
      const y = ((i * 43.1 + Math.sin(t * 1.2 + i) * 14) % h + h) % h;
      const r = 1.2 + (i % 3) * 0.8;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${accent}" opacity="0.28"/>`);
    }
  }

  return `<g class="pw-particles">${items.join('')}</g>`;
}

/**
 * Gera cenário 2D multicamada em SVG com paralaxe real em função do tempo t (segundos).
 */
export function renderEnvironment2DSvg(
  env: EnvironmentBlueprint,
  t = 0,
  aspect: WorldAspectRatio = '9:16'
): string {
  const { w, h } = getWorldViewBox(aspect);
  const isStatic = env.motionBehavior === 'static' || env.cameraMove === 'static';
  const time = isStatic ? 0 : t;
  const preset = resolveCanonicalPreset(env.preset);

  const skyTop = env.skyTopColor ?? env.bgColor ?? '#09090B';
  const skyBot = env.skyBottomColor ?? '#27272A';
  const horizon = env.horizonColor ?? '#18181B';
  const accent = env.accentColor ?? '#E4E4E7';
  const pan = Math.sin(time * 0.45) * 28;
  const horizonY = Math.round(h * 0.64);

  let layers = '';

  switch (preset) {
    case 'night-city-parallax': {
      const farBuildings: string[] = [];
      const nearBuildings: string[] = [];
      for (let i = -1; i < 10; i++) {
        const bx = i * 74;
        const bh = 90 + ((i * 37) % 110);
        farBuildings.push(`<rect x="${bx}" y="${horizonY - bh}" width="58" height="${bh + h * 0.4}" fill="#18181B" stroke="#27272A" stroke-width="1"/>`);
      }
      for (let i = -1; i < 8; i++) {
        const bx = i * 96 + 18;
        const bh = 65 + ((i * 53) % 95);
        nearBuildings.push(`<rect x="${bx}" y="${horizonY + 25 - bh}" width="72" height="${bh + h * 0.4}" fill="#09090B" stroke="#3F3F46" stroke-width="1.2"/>`);
        for (let wy = 12; wy < bh - 12; wy += 16) {
          nearBuildings.push(`<rect x="${bx + 12}" y="${horizonY + 25 - bh + wy}" width="10" height="6" fill="${accent}" opacity="${((i + wy) % 3 === 0 ? 0.65 : 0.16)}"/>`);
          nearBuildings.push(`<rect x="${bx + 32}" y="${horizonY + 25 - bh + wy}" width="10" height="6" fill="${accent}" opacity="${((i + wy) % 2 === 0 ? 0.5 : 0.12)}"/>`);
          nearBuildings.push(`<rect x="${bx + 52}" y="${horizonY + 25 - bh + wy}" width="10" height="6" fill="${accent}" opacity="${((i + wy) % 4 === 0 ? 0.7 : 0.14)}"/>`);
        }
      }
      layers = `
        <circle cx="${w * 0.76}" cy="${h * 0.2}" r="28" fill="${accent}" opacity="0.18"/>
        <circle cx="${w * 0.76}" cy="${h * 0.2}" r="18" fill="${accent}" opacity="0.82"/>
        <g transform="translate(${(pan * 0.35).toFixed(1)},0)">${farBuildings.join('')}</g>
        <g transform="translate(${(pan * 0.85).toFixed(1)},0)">${nearBuildings.join('')}</g>
        <rect x="0" y="${horizonY + 55}" width="${w}" height="${h - horizonY}" fill="#09090B"/>
      `;
      break;
    }

    case 'cartoon-forest': {
      const trees: string[] = [];
      for (let i = -1; i < 9; i++) {
        const tx = i * 86 + 20;
        const ty = horizonY + 18;
        trees.push(`
          <rect x="${tx - 5}" y="${ty - 20}" width="10" height="44" fill="#27272A"/>
          <polygon points="${tx},${ty - 92} ${tx - 32},${ty - 16} ${tx + 32},${ty - 16}" fill="#3F3F46" stroke="${accent}" stroke-width="1.5" opacity="0.9"/>
          <polygon points="${tx},${ty - 114} ${tx - 24},${ty - 50} ${tx + 24},${ty - 50}" fill="#52525B"/>
        `);
      }
      layers = `
        <g transform="translate(${(pan * 0.25).toFixed(1)},0)" opacity="0.3">
          <ellipse cx="${w * 0.24}" cy="${h * 0.2}" rx="46" ry="16" fill="${accent}"/>
          <ellipse cx="${w * 0.74}" cy="${h * 0.28}" rx="56" ry="18" fill="${accent}"/>
        </g>
        <path d="M-60 ${horizonY + 20} Q${w * 0.25} ${horizonY - 90} ${w * 0.55} ${horizonY - 10} T${w + 60} ${horizonY + 10} L${w + 60} ${h} L-60 ${h} Z" fill="#27272A" transform="translate(${(pan * 0.45).toFixed(1)},0)"/>
        <g transform="translate(${(pan * 0.9).toFixed(1)},0)">${trees.join('')}</g>
        <rect x="0" y="${horizonY + 34}" width="${w}" height="${h - horizonY}" fill="#18181B"/>
      `;
      break;
    }

    case 'deep-space-nebula': {
      const rot = (time * 6) % 360;
      layers = `
        <radialGradient id="neb" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stop-color="#52525B" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#050507" stop-opacity="0"/>
        </radialGradient>
        <rect width="${w}" height="${h}" fill="url(#neb)"/>
        <g transform="translate(${w * 0.5},${h * 0.44}) rotate(${rot.toFixed(1)})">
          <ellipse cx="0" cy="0" rx="${w * 0.42}" ry="${w * 0.14}" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.28"/>
          <ellipse cx="0" cy="0" rx="${w * 0.3}" ry="${w * 0.09}" fill="none" stroke="${accent}" stroke-width="1" opacity="0.18"/>
        </g>
        <circle cx="${w * 0.5}" cy="${h * 0.44}" r="${Math.min(w, h) * 0.13}" fill="#18181B" stroke="${accent}" stroke-width="1.8" opacity="0.9"/>
      `;
      break;
    }

    case 'documentary-desert': {
      layers = `
        <circle cx="${w * 0.5}" cy="${horizonY - 40}" r="42" fill="${accent}" opacity="0.22"/>
        <path d="M-60 ${horizonY + 10} Q${w * 0.25} ${horizonY - 58} ${w * 0.52} ${horizonY - 6} T${w + 60} ${horizonY - 20} L${w + 60} ${h} L-60 ${h} Z" fill="#3F3F46" transform="translate(${(pan * 0.35).toFixed(1)},0)"/>
        <path d="M-60 ${horizonY + 46} Q${w * 0.35} ${horizonY - 12} ${w * 0.72} ${horizonY + 34} T${w + 60} ${horizonY + 24} L${w + 60} ${h} L-60 ${h} Z" fill="#27272A" transform="translate(${(pan * 0.75).toFixed(1)},0)"/>
        <path d="M-60 ${horizonY + 95} Q${w * 0.4} ${horizonY + 48} ${w + 60} ${horizonY + 88} L${w + 60} ${h} L-60 ${h} Z" fill="#18181B" transform="translate(${(pan * 1.1).toFixed(1)},0)"/>
      `;
      break;
    }

    case 'cyber-grid-lab': {
      const scroll = (time * 32) % 36;
      const hLines: string[] = [];
      for (let i = 0; i < 8; i++) {
        const y = horizonY + i * i * 3.8 + scroll * 0.5;
        if (y < h) hLines.push(`<line x1="0" y1="${y.toFixed(1)}" x2="${w}" y2="${y.toFixed(1)}"/>`);
      }
      const vLines: string[] = [];
      for (let i = -6; i <= 6; i++) {
        vLines.push(`<line x1="${w * 0.5 + i * 24}" y1="${horizonY}" x2="${w * 0.5 + i * 115}" y2="${h}"/>`);
      }
      layers = `
        <line x1="0" y1="${horizonY}" x2="${w}" y2="${horizonY}" stroke="${accent}" stroke-width="1.5" opacity="0.5"/>
        <g stroke="${accent}" stroke-width="1" opacity="0.32">${hLines.join('')}${vLines.join('')}</g>
      `;
      break;
    }

    case 'noir-rain-alley': {
      layers = `
        <polygon points="${w * 0.5},${h * 0.14} ${w * 0.22},${h} ${w * 0.78},${h}" fill="${accent}" opacity="0.09"/>
        <rect x="0" y="0" width="${w * 0.22}" height="${h}" fill="#09090B" transform="translate(${(pan * 0.4).toFixed(1)},0)"/>
        <rect x="${w * 0.78}" y="0" width="${w * 0.22}" height="${h}" fill="#09090B" transform="translate(${(pan * 0.4).toFixed(1)},0)"/>
        <rect x="0" y="${horizonY + 45}" width="${w}" height="${h - horizonY}" fill="#18181B" opacity="0.72"/>
        <ellipse cx="${w * 0.5}" cy="${horizonY + 85}" rx="${w * 0.26}" ry="14" fill="${accent}" opacity="0.14"/>
      `;
      break;
    }

    case 'modern-office': {
      layers = `
        <g transform="translate(${(pan * 0.35).toFixed(1)},0)">
          <rect x="${w * 0.08}" y="${h * 0.14}" width="${w * 0.84}" height="${h * 0.44}" rx="8" fill="#18181B" stroke="#52525B" stroke-width="2"/>
          <line x1="${w * 0.36}" y1="${h * 0.14}" x2="${w * 0.36}" y2="${h * 0.58}" stroke="#52525B" stroke-width="2"/>
          <line x1="${w * 0.64}" y1="${h * 0.14}" x2="${w * 0.64}" y2="${h * 0.58}" stroke="#52525B" stroke-width="2"/>
        </g>
        <rect x="0" y="${horizonY + 20}" width="${w}" height="${h - horizonY}" fill="#09090B"/>
        <line x1="0" y1="${horizonY + 20}" x2="${w}" y2="${horizonY + 20}" stroke="#3F3F46" stroke-width="2"/>
      `;
      break;
    }

    case 'podcast-stage': {
      const wave = Math.sin(time * 3) * 14;
      layers = `
        <polygon points="${w * 0.2},0 ${w * 0.05},${h} ${w * 0.42},${h}" fill="${accent}" opacity="0.06"/>
        <polygon points="${w * 0.5},0 ${w * 0.28},${h} ${w * 0.72},${h}" fill="${accent}" opacity="0.10"/>
        <polygon points="${w * 0.8},0 ${w * 0.58},${h} ${w * 0.95},${h}" fill="${accent}" opacity="0.06"/>
        <path d="M0 ${h * 0.46} Q${w * 0.25} ${(h * 0.46 - wave).toFixed(1)} ${w * 0.5} ${h * 0.46} T${w} ${h * 0.46}" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.25"/>
        <ellipse cx="${w * 0.5}" cy="${horizonY + 60}" rx="${w * 0.42}" ry="28" fill="#18181B" stroke="#3F3F46" stroke-width="1.5"/>
      `;
      break;
    }

    case 'low-poly-mountains': {
      layers = `
        <polygon points="-40,${horizonY + 40} ${w * 0.22},${horizonY - 120} ${w * 0.5},${horizonY + 40}" fill="#27272A" stroke="#3F3F46" transform="translate(${(pan * 0.35).toFixed(1)},0)"/>
        <polygon points="${w * 0.28},${horizonY + 40} ${w * 0.62},${horizonY - 148} ${w + 40},${horizonY + 40}" fill="#3F3F46" stroke="#52525B" transform="translate(${(pan * 0.55).toFixed(1)},0)"/>
        <polygon points="${w * 0.02},${horizonY + 70} ${w * 0.42},${horizonY - 58} ${w * 0.82},${horizonY + 70}" fill="#18181B" stroke="#3F3F46" transform="translate(${(pan * 0.85).toFixed(1)},0)"/>
        <rect x="0" y="${horizonY + 46}" width="${w}" height="${h - horizonY}" fill="#09090B"/>
      `;
      break;
    }

    case 'studio-editorial':
    default: {
      layers = `
        <radialGradient id="spot" cx="50%" cy="32%" r="55%">
          <stop offset="0%" stop-color="#52525B" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#09090B" stop-opacity="0"/>
        </radialGradient>
        <rect width="${w}" height="${h}" fill="url(#spot)"/>
        <ellipse cx="${w * 0.5}" cy="${horizonY + 70}" rx="${w * 0.48}" ry="34" fill="#18181B" stroke="#3F3F46" stroke-width="1.2"/>
        <rect x="0" y="${horizonY + 70}" width="${w}" height="${h - horizonY}" fill="${horizon}" opacity="0.65"/>
      `;
      break;
    }
  }

  const particles = renderParticlesSvgLayer(env.particleKind, time, w, h, accent);

  return `<svg class="pw-env-2d" viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="pwSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="100%" stop-color="${skyBot}"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#pwSky)"/>
    ${layers}
    ${particles}
  </svg>`;
}

/**
 * Monta cena 3D completa em Three.js com iluminação de 3 pontos, FogExp2,
 * terreno heightmap, arquitetura procedural por preset, partículas 3D e câmera virtual.
 */
export function buildEnvironment3DScene(
  env: EnvironmentBlueprint,
  aspect: WorldAspectRatio = '9:16'
): {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  updateCameraAt: (t: number, durationSec: number) => void;
  updateAt: (t: number, durationSec: number) => void;
} {
  const preset = resolveCanonicalPreset(env.preset);
  const scene = new THREE.Scene();
  const bg = new THREE.Color(env.bgColor ?? '#09090B');
  scene.background = bg;
  scene.fog = new THREE.FogExp2(env.fogColor ?? bg.getHex(), env.fogDensity ?? 0.055);

  // Iluminação de 3 pontos neutra de estúdio
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
  keyLight.position.set(5, 8, 5);
  const fillLight = new THREE.DirectionalLight(0xd4d4d8, 0.65);
  fillLight.position.set(-5, 3, 4);
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.85);
  rimLight.position.set(0, 5, -7);
  scene.add(new THREE.AmbientLight(0xffffff, 0.4), keyLight, fillLight, rimLight);

  // Terreno procedural heightmap
  const geo = new THREE.PlaneGeometry(32, 32, 32, 32);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = 0;
    if (preset === 'low-poly-mountains') {
      const dist = Math.hypot(x, z);
      y = dist > 2.2 ? Math.abs(Math.sin(x * 0.42) * Math.cos(z * 0.38)) * 2.6 : 0;
    } else if (preset === 'documentary-desert') {
      y = Math.sin(x * 0.35 + z * 0.15) * 0.55;
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.85,
      flatShading: true,
      wireframe: preset === 'cyber-grid-lab',
    })
  );
  ground.position.y = -1.35;
  scene.add(ground);

  const animatedGroups: Array<(t: number) => void> = [];

  // Cenografia 3D específica por preset
  const matProp = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.5, flatShading: true });
  const matAccent = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.3, metalness: 0.45, flatShading: true });

  if (preset === 'night-city-parallax' || preset === 'noir-rain-alley') {
    for (let i = 0; i < 18; i++) {
      const h = 1.6 + ((i * 1.37) % 3.8);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.9), i % 3 === 0 ? matAccent : matProp);
      const side = i % 2 === 0 ? -1 : 1;
      b.position.set(side * (2.2 + (i % 4) * 1.15), -1.35 + h / 2, -2.5 - i * 0.7);
      scene.add(b);
    }
  } else if (preset === 'cartoon-forest') {
    for (let i = 0; i < 14; i++) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 8), matProp);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.5, 7), matAccent);
      crown.position.y = 1.0;
      tree.add(trunk, crown);
      const ang = (i / 14) * Math.PI * 2;
      const rad = 3.2 + (i % 3) * 1.4;
      tree.position.set(Math.cos(ang) * rad, -0.95, Math.sin(ang) * rad - 2);
      scene.add(tree);
    }
  } else if (preset === 'deep-space-nebula') {
    ground.visible = false;
    const planet = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2), matProp);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.06, 12, 48), matAccent);
    ring.rotation.x = Math.PI / 2.4;
    planet.position.set(0, 0.4, -2.2);
    ring.position.copy(planet.position);
    scene.add(planet, ring);
    animatedGroups.push((t) => {
      planet.rotation.y = t * 0.35;
      ring.rotation.z = t * 0.2;
    });
  } else if (preset === 'cyber-grid-lab' || preset === 'studio-editorial') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.04, 12, 48), matAccent);
    ring.position.set(0, 0.7, -2.5);
    scene.add(ring);
    animatedGroups.push((t) => {
      ring.rotation.z = t * 0.4;
    });
  }

  // Sistema de partículas 3D (THREE.Points)
  const pKind = env.particleKind ?? 'dust';
  if (pKind !== 'none') {
    const count = pKind === 'stars' ? 220 : 120;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = ((i * 19.3) % 16) - 8;
      positions[i * 3 + 1] = ((i * 13.7) % 10) - 2;
      positions[i * 3 + 2] = ((i * 23.1) % 16) - 10;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xe4e4e7,
      size: pKind === 'stars' ? 0.08 : 0.06,
      transparent: true,
      opacity: 0.7,
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);
    animatedGroups.push((t) => {
      if (pKind === 'rain' || pKind === 'snow') {
        points.position.y = -((t * (pKind === 'rain' ? 3.2 : 0.8)) % 4);
      } else {
        points.rotation.y = t * 0.08;
      }
    });
  }

  const { w, h } = getWorldViewBox(aspect);
  const camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 100);
  camera.position.set(0, 1.4, 5.4);

  const updateCameraAt = (t: number, durationSec: number) => {
    const isStatic = env.motionBehavior === 'static' || env.cameraMove === 'static';
    if (isStatic) {
      camera.position.set(0, 1.4, 5.4);
      camera.lookAt(0, 0.35, -1);
      return;
    }
    const p = (t % Math.max(1, durationSec)) / Math.max(1, durationSec);
    const wave = Math.sin(p * Math.PI * 2) * 0.5 + 0.5;
    switch (env.cameraMove ?? 'dolly-in') {
      case 'orbit': {
        const ang = p * Math.PI * 2;
        camera.position.set(Math.sin(ang) * 5.2, 1.5, Math.cos(ang) * 5.2);
        break;
      }
      case 'crane-up':
        camera.position.set(0, 0.9 + wave * 1.9, 5.4);
        break;
      case 'tracking-shot':
      case 'pan-parallax':
        camera.position.set(-1.8 + wave * 3.6, 1.4, 5.2);
        break;
      case 'dolly-out':
        camera.position.set(0, 1.4, 3.8 + wave * 1.8);
        break;
      case 'dolly-in':
      default:
        camera.position.set(0, 1.4, 5.6 - wave * 1.6);
        break;
    }
    camera.lookAt(0, 0.35, -1);
  };

  const updateAt = (t: number, durationSec: number) => {
    updateCameraAt(t, durationSec);
    if (env.motionBehavior !== 'static') {
      for (const fn of animatedGroups) fn(t);
    }
  };

  return { scene, camera, updateCameraAt, updateAt };
}

export function formatCompactWorldsForPrompt(): string {
  return BUILTIN_PROCEDURAL_WORLDS.map(
    (w) =>
      `- \`${w.id}\` [${w.renderMode || w.mode} · cam:${w.cameraMove || 'dolly-in'} · part:${w.particleKind || 'none'}] — ${w.name || w.preset}: ${w.description || ''}`
  ).join('\n');
}
