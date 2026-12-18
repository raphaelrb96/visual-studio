/**
 * Visual Studio v7.0 — Engine Multi-Modal de Mundos & Ambientes (HDRI 360° Poly Haven CC0 + PBR + 2D Paralaxe)
 *
 * Regra Global v7.0: Mundos & Ambientes NÃO herdam a paleta da marca ativa — preservam
 * suas cores, iluminação e atmosferas naturais próprias; o Estilo Visual (27 estilos)
 * adapta apenas shader/material/acabamento (PBR, Toon, Clay, Neon, Retro).
 */
import * as THREE from 'three';
import { createStudioPhysicalMaterial, type ProceduralPbrPreset } from './pbr-engine';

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
  // Aliases legados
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
  /** HDRI 360° real da Poly Haven CC0 para iluminação IBL e céu 360° */
  hdriUrl?: string;
  hdriBackgroundBlur?: number;
  pbrGroundPreset?: ProceduralPbrPreset;
  sourceCredit?: string;
  /** URL de foto ultra-realista para 'ultrarealistic-photo-2.5d' */
  mediaUrl?: string;
  /** URL de vídeo B-roll para 'ultrarealistic-video-bg' */
  videoUrl?: string;
  aiPrompt?: string;
}

const PH_HDRI = (id: string) =>
  `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/${id}_1k.hdr`;

export const BUILTIN_PROCEDURAL_WORLDS: EnvironmentBlueprint[] = [
  {
    id: 'world-studio-editorial',
    name: 'Estúdio Fotográfico 3D (HDRI Real CC0)',
    category: 'Estúdio & Apresentação',
    description: 'Estúdio 3D com iluminação global HDRI real da Poly Haven, piso PBR concreto polido e poeira cinematográfica.',
    tags: ['estudio', 'hdri', 'polyhaven', '3d', 'apresentador'],
    preset: 'studio-editorial',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#121216',
    skyTopColor: '#27272A',
    skyBottomColor: '#09090B',
    horizonColor: '#3F3F46',
    accentColor: '#E4E4E7',
    fogColor: '#121216',
    fogDensity: 0.032,
    cameraMove: 'dolly-in',
    particleKind: 'dust',
    hdriUrl: PH_HDRI('poly_haven_studio'),
    hdriBackgroundBlur: 0.14,
    pbrGroundPreset: 'concrete',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-night-city-parallax',
    name: 'Metrópole Noturna 3D (Shanghai Bund HDRI)',
    category: 'Urbano & Histórias',
    description: 'Céu noturno real 360° da Poly Haven, asfalto molhado PBR com reflexos e torres urbanas iluminadas.',
    tags: ['cidade', 'noite', 'hdri', 'urbano', 'historia'],
    preset: 'night-city-parallax',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#070a12',
    skyTopColor: '#0c1322',
    skyBottomColor: '#1e293b',
    horizonColor: '#18181B',
    accentColor: '#fde68a',
    fogColor: '#0b101d',
    fogDensity: 0.03,
    cameraMove: 'tracking-shot',
    particleKind: 'dust',
    hdriUrl: PH_HDRI('shanghai_bund'),
    hdriBackgroundBlur: 0.06,
    pbrGroundPreset: 'asphalt-wet',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-cartoon-forest',
    name: 'Floresta Natural 3D (Ahornsteig HDRI)',
    category: 'Desenho & Ficção',
    description: 'Bosque iluminado por HDRI florestal real com árvores esculpidas em camadas, terreno orgânico e partículas.',
    tags: ['floresta', 'natureza', 'desenho', 'hdri', 'aventura'],
    preset: 'cartoon-forest',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    bgColor: '#102016',
    skyTopColor: '#2d4a36',
    skyBottomColor: '#13261a',
    horizonColor: '#1f3b28',
    accentColor: '#bbf7d0',
    fogColor: '#1a2e22',
    fogDensity: 0.036,
    cameraMove: 'tracking-shot',
    particleKind: 'dust',
    hdriUrl: PH_HDRI('ahornsteig'),
    hdriBackgroundBlur: 0.05,
    pbrGroundPreset: 'rock-mountain',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-low-poly-mountains',
    name: 'Cordilheira Alpina 3D (Alps Field HDRI + Neve)',
    category: 'Documentário & Cinema',
    description: 'Montanhas esculpidas por heightmap com cumes nevados por altitude, HDRI alpino real e neve caindo.',
    tags: ['montanhas', 'alpes', 'heightmap', '3d', 'documentario'],
    preset: 'low-poly-mountains',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#182230',
    skyTopColor: '#4b6584',
    skyBottomColor: '#1e272e',
    horizonColor: '#3d4c5c',
    accentColor: '#f1f5f9',
    fogColor: '#2c3a47',
    fogDensity: 0.028,
    cameraMove: 'crane-up',
    particleKind: 'snow',
    hdriUrl: PH_HDRI('alps_field'),
    hdriBackgroundBlur: 0.04,
    pbrGroundPreset: 'rock-mountain',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-documentary-desert',
    name: 'Deserto & Dunas 3D (Goegap HDRI)',
    category: 'Documentário & Cinema',
    description: 'Dunas esculpidas com textura PBR de areia ondulada, sol real 360° de savana/deserto e poeira no vento.',
    tags: ['deserto', 'dunas', 'documentario', 'hdri', 'cinema'],
    preset: 'documentary-desert',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#2d1e14',
    skyTopColor: '#b47b4e',
    skyBottomColor: '#4a3222',
    horizonColor: '#7c5538',
    accentColor: '#fde68a',
    fogColor: '#5c412c',
    fogDensity: 0.026,
    cameraMove: 'tracking-shot',
    particleKind: 'dust',
    hdriUrl: PH_HDRI('goegap'),
    hdriBackgroundBlur: 0.04,
    pbrGroundPreset: 'sand-dunes',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-cyber-grid-lab',
    name: 'Estúdio Neon & Cyber Lab 3D (HDRI)',
    category: 'Tecnologia & IA',
    description: 'Ambiente tecnológico iluminado pelo HDRI Neon Photostudio com piso de circuitos PBR e anéis orbitais.',
    tags: ['tech', 'ia', 'neon', 'cyber', 'hdri'],
    preset: 'cyber-grid-lab',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    bgColor: '#090910',
    skyTopColor: '#111124',
    skyBottomColor: '#07070c',
    horizonColor: '#1e1b4b',
    accentColor: '#c4b5fd',
    fogColor: '#0b0a18',
    fogDensity: 0.04,
    cameraMove: 'orbit',
    particleKind: 'sparks',
    hdriUrl: PH_HDRI('neon_photostudio'),
    hdriBackgroundBlur: 0.12,
    pbrGroundPreset: 'cyber-circuit',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-deep-space-nebula',
    name: 'Espaço Profundo & Exoplaneta 3D',
    category: 'Ficção & Ciência',
    description: 'Campo estelar 3D com exoplaneta texturizado, atmosfera orbital e câmera cinematográfica 360°.',
    tags: ['espaco', 'sci-fi', 'ciencia', '3d'],
    preset: 'deep-space-nebula',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'fictional',
    motionBehavior: 'animated',
    bgColor: '#03040a',
    skyTopColor: '#03040a',
    skyBottomColor: '#111827',
    horizonColor: '#1e293b',
    accentColor: '#e2e8f0',
    fogColor: '#03040a',
    fogDensity: 0.02,
    cameraMove: 'orbit',
    particleKind: 'stars',
  },
  {
    id: 'world-noir-rain-alley',
    name: 'Rua Noir Noturna com Chuva 3D (HDRI)',
    category: 'Documentário & Cinema',
    description: 'Asfalto molhado PBR refletindo luzes urbanas noturnas reais com chuva caindo para documentários e true crime.',
    tags: ['noir', 'chuva', 'documentario', 'true-crime', 'hdri'],
    preset: 'noir-rain-alley',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#08090c',
    skyTopColor: '#0d1117',
    skyBottomColor: '#161b22',
    horizonColor: '#1f2937',
    accentColor: '#cbd5e1',
    fogColor: '#0a0d12',
    fogDensity: 0.042,
    cameraMove: 'dolly-in',
    particleKind: 'rain',
    hdriUrl: PH_HDRI('blaubeuren_church_square'),
    hdriBackgroundBlur: 0.08,
    pbrGroundPreset: 'asphalt-wet',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-modern-office',
    name: 'Ateliê / Escritório Arquitetônico 3D (Art Studio HDRI)',
    category: 'Estúdio & Apresentação',
    description: 'Interior real 360° de estúdio criativo com piso de madeira PBR para tutoriais, entrevistas e negócios.',
    tags: ['escritorio', 'negocios', 'atelier', 'hdri'],
    preset: 'modern-office',
    mode: '3d',
    renderMode: '3d-procedural',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    bgColor: '#1c1917',
    skyTopColor: '#44403c',
    skyBottomColor: '#1c1917',
    horizonColor: '#292524',
    accentColor: '#f5f5f4',
    fogColor: '#1c1917',
    fogDensity: 0.022,
    cameraMove: 'pan-parallax',
    particleKind: 'none',
    hdriUrl: PH_HDRI('art_studio'),
    hdriBackgroundBlur: 0.1,
    pbrGroundPreset: 'wood-studio',
    sourceCredit: 'Poly Haven HDRI (CC0)',
  },
  {
    id: 'world-podcast-stage',
    name: 'Palco Podcast & Estúdio 2D Paralaxe',
    category: 'Estúdio & Apresentação',
    description: 'Cenário 2D com holofotes volumétricos, ondas acústicas e palco escuro — leve para desenhos e explicadores.',
    tags: ['podcast', 'entrevista', 'palco', '2d', 'paralaxe'],
    preset: 'podcast-stage',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    bgColor: '#0c0a09',
    skyTopColor: '#1c1917',
    skyBottomColor: '#09090b',
    horizonColor: '#292524',
    accentColor: '#f5f5f4',
    fogColor: '#09090b',
    fogDensity: 0.04,
    cameraMove: 'pan-parallax',
    particleKind: 'dust',
  },
  {
    id: 'world-ultrareal-photo-25d',
    name: 'Cenário Ultra-Realista (Foto 2.5D + Partículas)',
    category: 'Ultra-Realista & Real',
    description: 'Fotografia cinematográfica real ou gerada por IA com câmera Ken Burns 2.5D, vinheta e partículas vivas.',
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
    cameraMove: 'dolly-in',
    particleKind: 'dust',
    mediaUrl: 'https://cdn.polyhaven.com/asset_img/primary/modern_evening_street.png?height=760',
    sourceCredit: 'Poly Haven (CC0)',
    aiPrompt: 'Ultra-realistic cinematic evening street photography, shallow depth of field, moody natural street lighting, 8K anamorphic film frame',
  },
  {
    id: 'world-ultrareal-video-broll',
    name: 'Ambiente Real em Vídeo (B-Roll)',
    category: 'Ultra-Realista & Real',
    description: 'Camada de vídeo real/IA sincronizada com a timeline + color grading cinematográfico.',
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
    mediaUrl: 'https://cdn.polyhaven.com/asset_img/primary/shanghai_bund.png?height=760',
    sourceCredit: 'Poly Haven (CC0)',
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
    for (let i = 0; i < 40; i++) {
      const x = (i * 97.3) % w;
      const y = (i * 53.7) % (h * 0.68);
      const r = 0.8 + (i % 3) * 0.65;
      const op = 0.25 + ((Math.sin(t * 2.4 + i * 1.3) + 1) / 2) * 0.72;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${accent}" opacity="${op.toFixed(2)}"/>`);
    }
  } else if (kind === 'rain') {
    for (let i = 0; i < 46; i++) {
      const x = ((i * 29.7 + t * 44) % (w + 40)) - 20;
      const y = (((i * 61.3) + t * (440 + (i % 4) * 55)) % (h + 60)) - 30;
      items.push(`<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 6).toFixed(1)}" y2="${(y + 24).toFixed(1)}" stroke="${accent}" stroke-width="1.2" opacity="0.42"/>`);
    }
  } else if (kind === 'snow') {
    for (let i = 0; i < 32; i++) {
      const x = (((i * 47.1 + Math.sin(t * 1.4 + i) * 18) % w) + w) % w;
      const y = (i * 41.9 + t * (48 + (i % 3) * 18)) % h;
      const r = 1.4 + (i % 3) * 0.9;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#FAFAFA" opacity="0.6"/>`);
    }
  } else if (kind === 'sparks') {
    for (let i = 0; i < 26; i++) {
      const x = (((i * 53.1 + Math.sin(t * 2.2 + i) * 16) % w) + w) % w;
      const y = h - ((i * 47.3 + t * (65 + (i % 4) * 20)) % h);
      const op = 0.35 + ((Math.sin(t * 5 + i) + 1) / 2) * 0.6;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9" fill="${accent}" opacity="${op.toFixed(2)}"/>`);
    }
  } else {
    for (let i = 0; i < 24; i++) {
      const x = (i * 67.3 + t * (10 + (i % 3) * 5)) % w;
      const y = (((i * 43.1 + Math.sin(t * 1.2 + i) * 14) % h) + h) % h;
      const r = 1.3 + (i % 3) * 0.85;
      items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${accent}" opacity="0.32"/>`);
    }
  }

  return `<g class="pw-particles">${items.join('')}</g>`;
}

/**
 * Cenário 2D em camadas paralaxe com cores naturais próprias de cada mundo + iluminação atmosférica.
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

  const skyTop = env.skyTopColor ?? env.bgColor ?? '#0f172a';
  const skyBot = env.skyBottomColor ?? '#1e293b';
  const accent = env.accentColor ?? '#e2e8f0';
  const pan = Math.sin(time * 0.45) * 28;
  const horizonY = Math.round(h * 0.64);

  let layers = '';
  switch (preset) {
    case 'night-city-parallax': {
      const far: string[] = [];
      const near: string[] = [];
      for (let i = -1; i < 10; i++) {
        const bx = i * 74;
        const bh = 95 + ((i * 37) % 115);
        far.push(`<rect x="${bx}" y="${horizonY - bh}" width="58" height="${bh + h * 0.4}" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>`);
      }
      for (let i = -1; i < 8; i++) {
        const bx = i * 96 + 18;
        const bh = 70 + ((i * 53) % 100);
        near.push(`<rect x="${bx}" y="${horizonY + 25 - bh}" width="72" height="${bh + h * 0.4}" fill="#070a12" stroke="#334155" stroke-width="1.2"/>`);
        for (let wy = 12; wy < bh - 12; wy += 16) {
          near.push(`<rect x="${bx + 12}" y="${horizonY + 25 - bh + wy}" width="10" height="6" fill="${accent}" opacity="${(i + wy) % 3 === 0 ? 0.8 : 0.14}"/>`);
          near.push(`<rect x="${bx + 32}" y="${horizonY + 25 - bh + wy}" width="10" height="6" fill="${accent}" opacity="${(i + wy) % 2 === 0 ? 0.65 : 0.1}"/>`);
          near.push(`<rect x="${bx + 52}" y="${horizonY + 25 - bh + wy}" width="10" height="6" fill="${accent}" opacity="${(i + wy) % 4 === 0 ? 0.85 : 0.12}"/>`);
        }
      }
      layers = `
        <circle cx="${w * 0.76}" cy="${h * 0.2}" r="36" fill="${accent}" opacity="0.16"/>
        <circle cx="${w * 0.76}" cy="${h * 0.2}" r="18" fill="${accent}" opacity="0.9"/>
        <g transform="translate(${(pan * 0.35).toFixed(1)},0)">${far.join('')}</g>
        <g transform="translate(${(pan * 0.85).toFixed(1)},0)">${near.join('')}</g>
        <rect x="0" y="${horizonY + 55}" width="${w}" height="${h - horizonY}" fill="#05070d"/>
      `;
      break;
    }

    case 'cartoon-forest': {
      const trees: string[] = [];
      for (let i = -1; i < 9; i++) {
        const tx = i * 86 + 20;
        const ty = horizonY + 18;
        trees.push(`
          <rect x="${tx - 5}" y="${ty - 20}" width="10" height="44" fill="#3b2618"/>
          <polygon points="${tx},${ty - 94} ${tx - 32},${ty - 16} ${tx + 32},${ty - 16}" fill="#1e462f" stroke="#2d6a4f" stroke-width="1.2"/>
          <polygon points="${tx},${ty - 118} ${tx - 24},${ty - 50} ${tx + 24},${ty - 50}" fill="#2d6a4f"/>
        `);
      }
      layers = `
        <path d="M-60 ${horizonY + 20} Q${w * 0.25} ${horizonY - 90} ${w * 0.55} ${horizonY - 10} T${w + 60} ${horizonY + 10} L${w + 60} ${h} L-60 ${h} Z" fill="#183826" transform="translate(${(pan * 0.45).toFixed(1)},0)"/>
        <g transform="translate(${(pan * 0.9).toFixed(1)},0)">${trees.join('')}</g>
        <rect x="0" y="${horizonY + 34}" width="${w}" height="${h - horizonY}" fill="#0f2418"/>
      `;
      break;
    }

    case 'podcast-stage':
    default: {
      const wave = Math.sin(time * 3) * 16;
      layers = `
        <polygon points="${w * 0.2},0 ${w * 0.04},${h} ${w * 0.44},${h}" fill="${accent}" opacity="0.07"/>
        <polygon points="${w * 0.5},0 ${w * 0.26},${h} ${w * 0.74},${h}" fill="${accent}" opacity="0.12"/>
        <polygon points="${w * 0.8},0 ${w * 0.56},${h} ${w * 0.96},${h}" fill="${accent}" opacity="0.07"/>
        <path d="M0 ${h * 0.46} Q${w * 0.25} ${(h * 0.46 - wave).toFixed(1)} ${w * 0.5} ${h * 0.46} T${w} ${h * 0.46}" fill="none" stroke="${accent}" stroke-width="1.8" opacity="0.32"/>
        <ellipse cx="${w * 0.5}" cy="${horizonY + 62}" rx="${w * 0.44}" ry="30" fill="#18181b" stroke="#3f3f46" stroke-width="1.5"/>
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
 * Monta cena 3D PBR de estúdio em Three.js com terreno texturizado, cumes nevados por altitude,
 * prédios com janelas iluminadas, árvores orgânicas, sombras macias, partículas 3D e câmera virtual.
 */
export function buildEnvironment3DScene(
  env: EnvironmentBlueprint,
  aspect: WorldAspectRatio = '9:16'
): {
  scene: THREE.Scene;
  worldGroup: THREE.Group;
  camera: THREE.PerspectiveCamera;
  updateCameraAt: (t: number, durationSec: number) => void;
  updateAt: (t: number, durationSec: number) => void;
} {
  const preset = resolveCanonicalPreset(env.preset);
  const scene = new THREE.Scene();
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const bg = new THREE.Color(env.bgColor ?? '#09090B');
  scene.background = bg;
  scene.fog = new THREE.FogExp2(env.fogColor ?? bg.getHex(), env.fogDensity ?? 0.032);

  // Iluminação cinematográfica 3 pontos com sombra real
  const hemi = new THREE.HemisphereLight(0xf4f4f5, 0x18181b, 0.7);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
  keyLight.position.set(6, 10, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 35;
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -12;
  const rimLight = new THREE.DirectionalLight(new THREE.Color(env.accentColor ?? '#E4E4E7'), 0.9);
  rimLight.position.set(-5, 6, -8);
  scene.add(hemi, keyLight, rimLight);

  // Terreno PBR com heightmap + vertex colors para montanhas/dunas
  const geo = new THREE.PlaneGeometry(38, 38, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors: number[] = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = 0;
    const c = new THREE.Color('#3f3f46');

    if (preset === 'low-poly-mountains') {
      const dist = Math.hypot(x, z + 1);
      const ridge =
        Math.abs(Math.sin(x * 0.28) * Math.cos(z * 0.26)) * 3.4 +
        Math.sin(x * 0.7 + z * 0.5) * 0.45;
      y = dist > 3.2 ? ridge * Math.min(1, (dist - 3.2) / 4.5) : 0;
      if (y > 2.0) c.set('#f1f5f9'); // Neve nos picos
      else if (y > 0.9) c.set('#475569'); // Rocha alpina
      else c.set('#2d4a36'); // Vale
    } else if (preset === 'documentary-desert') {
      y = Math.sin(x * 0.24 + z * 0.14) * 0.95 + Math.cos(x * 0.52) * 0.22;
      c.set(y > 0.35 ? '#c89b6e' : '#9c6e44');
    } else if (preset === 'cartoon-forest') {
      y = Math.sin(x * 0.25) * Math.cos(z * 0.25) * 0.45;
      c.set('#22462e');
    } else {
      c.set('#3f3f46');
    }

    pos.setY(i, y);
    colors.push(c.r, c.g, c.b);
  }
  geo.computeVertexNormals();

  const useVertexColors =
    preset === 'low-poly-mountains' ||
    preset === 'documentary-desert' ||
    preset === 'cartoon-forest';
  if (useVertexColors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }

  const groundMat = createStudioPhysicalMaterial({
    color: useVertexColors
      ? '#ffffff'
      : preset === 'modern-office'
        ? '#6b4f3a'
        : preset === 'night-city-parallax' || preset === 'noir-rain-alley'
          ? '#1e2430'
          : '#2b2b30',
    preset: env.pbrGroundPreset ?? 'concrete',
    metalness: preset === 'night-city-parallax' || preset === 'noir-rain-alley' ? 0.38 : 0.12,
    roughness: preset === 'night-city-parallax' || preset === 'noir-rain-alley' ? 0.24 : 0.78,
    clearcoat: preset === 'noir-rain-alley' || preset === 'night-city-parallax' ? 0.65 : 0.08,
    repeat: 8,
    flatShading: preset === 'low-poly-mountains',
  });
  if (useVertexColors) {
    groundMat.vertexColors = true;
  }

  const ground = new THREE.Mesh(geo, groundMat);
  ground.position.y = -1.35;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  const animatedGroups: Array<(t: number) => void> = [];

  // Cenografia 3D rica por preset
  if (preset === 'night-city-parallax' || preset === 'noir-rain-alley') {
    const winCanvas =
      typeof document !== 'undefined'
        ? (() => {
            const c = document.createElement('canvas');
            c.width = 128;
            c.height = 256;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, 128, 256);
            for (let y = 10; y < 246; y += 18) {
              for (let x = 10; x < 118; x += 22) {
                const lit = (x * 7 + y * 13) % 5 !== 0;
                ctx.fillStyle = lit ? '#fde68a' : '#1e293b';
                ctx.fillRect(x, y, 12, 9);
              }
            }
            const tex = new THREE.CanvasTexture(c);
            tex.colorSpace = THREE.SRGBColorSpace;
            return tex;
          })()
        : null;

    const bMat = new THREE.MeshPhysicalMaterial({
      color: '#cbd5e1',
      map: winCanvas,
      emissiveMap: winCanvas,
      emissive: new THREE.Color('#fef08a'),
      emissiveIntensity: 0.42,
      roughness: 0.35,
      metalness: 0.45,
    });

    for (let i = 0; i < 16; i++) {
      const h = 2.4 + ((i * 1.47) % 4.8);
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, h, 1.15), bMat);
      const side = i % 2 === 0 ? -1 : 1;
      b.position.set(side * (2.6 + (i % 3) * 1.45), -1.35 + h / 2, -2.5 - i * 0.85);
      b.castShadow = true;
      b.receiveShadow = true;
      worldGroup.add(b);
    }
  } else if (preset === 'cartoon-forest') {
    const trunkMat = createStudioPhysicalMaterial({ color: '#5c3a21', preset: 'wood-studio', roughness: 0.9 });
    const leafMat1 = createStudioPhysicalMaterial({ color: '#1b5e3a', preset: 'clay-matte', roughness: 0.8 });
    const leafMat2 = createStudioPhysicalMaterial({ color: '#2d7a4d', preset: 'clay-matte', roughness: 0.78 });
    for (let i = 0; i < 16; i++) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.1, 10), trunkMat);
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.35, 10), leafMat1);
      c1.position.y = 0.95;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 10), leafMat2);
      c2.position.y = 1.65;
      c2.castShadow = true;
      tree.add(trunk, c1, c2);
      const ang = (i / 16) * Math.PI * 2;
      const rad = 3.8 + (i % 3) * 1.8;
      tree.position.set(Math.cos(ang) * rad, -0.85, Math.sin(ang) * rad - 2.2);
      worldGroup.add(tree);
    }
  } else if (preset === 'deep-space-nebula') {
    ground.visible = false;
    const pMat = createStudioPhysicalMaterial({
      color: '#475569',
      preset: 'rock-mountain',
      roughness: 0.72,
      metalness: 0.25,
    });
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1.35, 42, 42), pMat);
    planet.position.set(0, 0.4, -2.8);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.55, 64),
      new THREE.MeshPhysicalMaterial({
        color: '#cbd5e1',
        roughness: 0.35,
        metalness: 0.4,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    ring.rotation.x = Math.PI / 2.3;
    ring.rotation.y = 0.25;
    ring.position.copy(planet.position);
    worldGroup.add(planet, ring);
    animatedGroups.push((t) => {
      planet.rotation.y = t * 0.25;
      ring.rotation.z = t * 0.12;
    });
  } else if (preset === 'cyber-grid-lab' || preset === 'studio-editorial') {
    const ringMat = createStudioPhysicalMaterial({
      color: env.accentColor ?? '#E4E4E7',
      preset: 'brushed-metal',
      metalness: 0.8,
      roughness: 0.18,
      clearcoat: 0.8,
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.06, 18, 64), ringMat);
    arch.position.set(0, 0.85, -3.2);
    arch.castShadow = true;
    worldGroup.add(arch);
    animatedGroups.push((t) => {
      arch.rotation.z = t * 0.28;
    });
  }

  // Partículas 3D
  const pKind = env.particleKind ?? 'dust';
  if (pKind !== 'none') {
    const count = pKind === 'stars' ? 320 : 150;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = ((i * 19.3) % 18) - 9;
      positions[i * 3 + 1] = ((i * 13.7) % 11) - 1.5;
      positions[i * 3 + 2] = ((i * 23.1) % 18) - 11;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: env.accentColor ?? '#FAFAFA',
      size: pKind === 'stars' ? 0.085 : 0.065,
      transparent: true,
      opacity: 0.75,
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);
    animatedGroups.push((t) => {
      if (pKind === 'rain' || pKind === 'snow') {
        points.position.y = -((t * (pKind === 'rain' ? 3.6 : 0.75)) % 4.5);
      } else {
        points.rotation.y = t * 0.06;
      }
    });
  }

  const { w, h } = getWorldViewBox(aspect);
  const camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 120);
  camera.position.set(0, 1.45, 5.6);

  const updateCameraAt = (t: number, durationSec: number) => {
    const isStatic = env.motionBehavior === 'static' || env.cameraMove === 'static';
    if (isStatic) {
      camera.position.set(0, 1.45, 5.6);
      camera.lookAt(0, 0.4, -1.2);
      return;
    }
    const p = (t % Math.max(1, durationSec)) / Math.max(1, durationSec);
    const wave = Math.sin(p * Math.PI * 2) * 0.5 + 0.5;
    switch (env.cameraMove ?? 'dolly-in') {
      case 'orbit': {
        const ang = p * Math.PI * 2;
        camera.position.set(Math.sin(ang) * 5.4, 1.6, Math.cos(ang) * 5.4);
        break;
      }
      case 'crane-up':
        camera.position.set(0, 0.9 + wave * 2.1, 5.6);
        break;
      case 'tracking-shot':
      case 'pan-parallax':
        camera.position.set(-2.0 + wave * 4.0, 1.45, 5.4);
        break;
      case 'dolly-out':
        camera.position.set(0, 1.45, 3.8 + wave * 1.9);
        break;
      case 'dolly-in':
      default:
        camera.position.set(0, 1.45, 5.8 - wave * 1.7);
        break;
    }
    camera.lookAt(0, 0.4, -1.2);
  };

  const updateAt = (t: number, durationSec: number) => {
    updateCameraAt(t, durationSec);
    if (env.motionBehavior !== 'static') {
      for (const fn of animatedGroups) fn(t);
    }
  };

  return { scene, worldGroup, camera, updateCameraAt, updateAt };
}

export function formatCompactWorldsForPrompt(): string {
  return BUILTIN_PROCEDURAL_WORLDS.map(
    (w) =>
      `- \`${w.id}\` [${w.renderMode || w.mode} · cam:${w.cameraMove || 'dolly-in'} · part:${w.particleKind || 'none'}${w.hdriUrl ? ' · HDRI-360-CC0' : ''}] — ${w.name || w.preset}: ${w.description || ''}`
  ).join('\n');
}
