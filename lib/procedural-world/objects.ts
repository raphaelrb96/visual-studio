/**
 * Visual Studio v7.0 — Engine Multi-Modal de Objetos & Primitivas (PBR + Poly Haven CC0 GLTF + 2D Editorial)
 *
 * Suporta todas as modalidades no mesmo contrato:
 * - '2d-vector': SVG editorial com gradientes volumétricos, reflexos especulares e animação em t
 * - '3d-procedural': Malhas compostas Three.js PBR (MeshPhysicalMaterial + Lathe/Extrude + mapas procedurais + sombras)
 * - '3d-model-gltf': Modelos 3D reais CC0 em .gltf/.glb (Poly Haven CC0 / Khronos PBR / custom)
 * - 'ultrarealistic-cutout': Objetos reais/IA em PNG recortado com sombra 2.5D
 *
 * Herança Global v7.0: Objetos gráficos/procedurais HERDAM automaticamente a paleta da Marca Ativa.
 */
import * as THREE from 'three';
import {
  createStudioPhysicalMaterial,
  type ProceduralPbrPreset,
} from './pbr-engine';

export type ObjectRenderMode =
  | '2d-vector'
  | '3d-procedural'
  | '3d-model-gltf'
  | 'ultrarealistic-cutout';

export type ObjectRealismTier = 'flat-2d' | 'cartoon' | 'stylized-3d' | 'ultrarealistic';
export type ObjectComplexity = 'simple' | 'complex';
export type ObjectMotionBehavior = 'static' | 'animated';

export type ObjectMotionPreset =
  | 'none'
  | 'float'
  | 'spin-3d'
  | 'orbit-pulse'
  | 'bounce-pop'
  | 'draw-stroke'
  | 'pendulum';

export type ProceduralObjectKind =
  | 'prop-laptop'
  | 'prop-rocket'
  | 'prop-microphone'
  | 'prop-book'
  | 'prop-cinema-camera'
  | 'prop-planet-rings'
  | 'prop-smartphone'
  | 'prop-chart-card'
  | 'prop-trophy'
  | 'prop-gear-system'
  | 'prop-spaceship'
  | 'prop-studio-desk'
  | 'prop-geometric-totem'
  | 'prop-megaphone';

export interface ProceduralObjectBlueprint {
  id: string;
  name?: string;
  label: string;
  category?: string;
  description?: string;
  tags?: string[];
  kind: ProceduralObjectKind;
  renderMode?: ObjectRenderMode;
  realismTier?: ObjectRealismTier;
  complexity?: ObjectComplexity;
  motionBehavior?: ObjectMotionBehavior;
  motionPreset?: ObjectMotionPreset;
  pbrPreset?: ProceduralPbrPreset;
  primaryColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  scale?: number;
  wireframe?: boolean;
  flatShading?: boolean;
  /** HDRI 360° de estúdio opcional (Poly Haven CC0) */
  hdriUrl?: string;
  /** URL de PNG recortado / foto para renderMode === 'ultrarealistic-cutout' */
  mediaUrl?: string;
  /** URL de arquivo .glb/.gltf (Poly Haven CC0 ou custom) para renderMode === '3d-model-gltf' */
  model3dUrl?: string;
  /** Crédito/origem opcional (ex.: Poly Haven CC0) */
  sourceCredit?: string;
  /** Prompt de IA sugerido para gerar versão ultra-realista sob demanda */
  aiPrompt?: string;
}

export interface ProceduralObject3DInstance {
  group: THREE.Group;
  updateAt: (t: number) => void;
}

const POLY_STUDIO_HDRI =
  'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/poly_haven_studio_1k.hdr';

export const BUILTIN_PROCEDURAL_OBJECTS: ProceduralObjectBlueprint[] = [
  {
    id: 'obj-cinema-camera',
    name: 'Câmera Fotográfica Real 3D (Poly Haven CC0)',
    label: 'Câmera 3D Real',
    category: 'Modelos 3D Reais (CC0)',
    description: 'Modelo 3D fotorealista CC0 da Poly Haven com texturas PBR (Albedo, Normal e Roughness) e iluminação HDRI.',
    tags: ['polyhaven', 'cc0', 'camera', '3d-real', 'documentario'],
    kind: 'prop-cinema-camera',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1.05,
    hdriUrl: POLY_STUDIO_HDRI,
    model3dUrl: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/Camera_01/Camera_01_1k.gltf',
    sourceCredit: 'Poly Haven (CC0)',
  },
  {
    id: 'obj-megaphone-alert',
    name: 'Megafone Real 3D (Poly Haven CC0)',
    label: 'Megafone 3D',
    category: 'Modelos 3D Reais (CC0)',
    description: 'Megafone 3D modelado com texturas PBR reais CC0, ideal para chamadas de impacto, marketing e CTAs.',
    tags: ['polyhaven', 'cc0', 'megaphone', 'cta', 'marketing'],
    kind: 'prop-megaphone',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'pendulum',
    primaryColor: '#52525B',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1.05,
    hdriUrl: POLY_STUDIO_HDRI,
    model3dUrl: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/Megaphone_01/Megaphone_01_1k.gltf',
    sourceCredit: 'Poly Haven (CC0)',
  },
  {
    id: 'obj-retro-tv-3d',
    name: 'TV Retrô de Estúdio 3D (Poly Haven CC0)',
    label: 'TV Estúdio 3D',
    category: 'Modelos 3D Reais (CC0)',
    description: 'Televisor clássico texturizado em PBR CC0 para documentários, histórias retrô e transições de mídia.',
    tags: ['polyhaven', 'cc0', 'tv', 'retro', 'midia'],
    kind: 'prop-laptop',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1.05,
    hdriUrl: POLY_STUDIO_HDRI,
    model3dUrl: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/Television_01/Television_01_1k.gltf',
    sourceCredit: 'Poly Haven (CC0)',
  },
  {
    id: 'obj-vintage-radio-3d',
    name: 'Rádio Transceptor 3D (Poly Haven CC0)',
    label: 'Rádio 3D',
    category: 'Modelos 3D Reais (CC0)',
    description: 'Equipamento de comunicação tático/retrô com mapas PBR detalhados para documentários e ficção.',
    tags: ['polyhaven', 'cc0', 'radio', 'audio', 'ficcao'],
    kind: 'prop-microphone',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1.05,
    hdriUrl: POLY_STUDIO_HDRI,
    model3dUrl: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/vintage_radio_transceiver/vintage_radio_transceiver_1k.gltf',
    sourceCredit: 'Poly Haven (CC0)',
  },
  {
    id: 'obj-cinema-lantern-3d',
    name: 'Lanterna Cinematográfica 3D (Poly Haven CC0)',
    label: 'Lanterna 3D',
    category: 'Modelos 3D Reais (CC0)',
    description: 'Lanterna metálica com vidro e mapas PBR reais para curtas de mistério, aventura e noir.',
    tags: ['polyhaven', 'cc0', 'lanterna', 'noir', 'aventura'],
    kind: 'prop-geometric-totem',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1.05,
    hdriUrl: POLY_STUDIO_HDRI,
    model3dUrl: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/Lantern_01/Lantern_01_1k.gltf',
    sourceCredit: 'Poly Haven (CC0)',
  },
  {
    id: 'obj-scifi-helmet-3d',
    name: 'Capacete Sci-Fi PBR (Khronos GLB)',
    label: 'Capacete Sci-Fi',
    category: 'Modelos 3D Reais (CC0)',
    description: 'Malha PBR de alta definição com arranhões metálicos, emissivo e reflexos HDRI para ficção científica e IA.',
    tags: ['khronos', 'pbr', 'scifi', 'futurista', 'ia'],
    kind: 'prop-spaceship',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1.05,
    hdriUrl: POLY_STUDIO_HDRI,
    model3dUrl: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb',
    sourceCredit: 'Khronos glTF Sample Assets',
  },
  {
    id: 'obj-studio-desk',
    name: 'Mesa de Estúdio / Escritório 3D (Poly Haven CC0)',
    label: 'Mesa 3D Real',
    category: 'Modelos 3D Reais (CC0)',
    description: 'Mobiliário estático texturizado em madeira e metal PBR pronto para cenografia 3D.',
    tags: ['polyhaven', 'cc0', 'mesa', 'estatico', 'cenario'],
    kind: 'prop-studio-desk',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'static',
    motionPreset: 'none',
    primaryColor: '#52525B',
    accentColor: '#D4D4D8',
    surfaceColor: '#18181B',
    scale: 1.05,
    hdriUrl: POLY_STUDIO_HDRI,
    model3dUrl: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/SchoolDesk_01/SchoolDesk_01_1k.gltf',
    sourceCredit: 'Poly Haven (CC0)',
  },
  {
    id: 'obj-rocket-orbital',
    name: 'Foguete Orbital PBR (Lathe + Metal Escovado)',
    label: 'Foguete PBR',
    category: 'Espaço & Tecnologia',
    description: 'Foguete torneado (LatheGeometry) em metal escovado PBR, escotilha de vidro clearcoat e propulsor pulsante.',
    tags: ['foguete', 'pbr', 'crescimento', 'espaco', 'marca'],
    kind: 'prop-rocket',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    pbrPreset: 'brushed-metal',
    primaryColor: '#52525B',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
    hdriUrl: POLY_STUDIO_HDRI,
  },
  {
    id: 'obj-planet-rings',
    name: 'Planeta com Anéis & Satélite PBR',
    label: 'Planeta PBR',
    category: 'Espaço & Tecnologia',
    description: 'Planeta com textura rochosa PBR, anéis translúcidos inclinados e lua em órbita contínua.',
    tags: ['planeta', 'universo', '3d', 'ciencia', 'pbr'],
    kind: 'prop-planet-rings',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    pbrPreset: 'rock-mountain',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#27272A',
    scale: 1,
    hdriUrl: POLY_STUDIO_HDRI,
  },
  {
    id: 'obj-trophy-silver',
    name: 'Troféu Metálico Torneado (Lathe PBR)',
    label: 'Troféu PBR',
    category: 'Negócios & Sistemas',
    description: 'Troféu esculpido com perfil curvo contínuo em metal escovado e base polida com reflexo HDRI.',
    tags: ['trofeu', 'premio', 'pbr', 'negocios', 'marca'],
    kind: 'prop-trophy',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'pendulum',
    pbrPreset: 'brushed-metal',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
    hdriUrl: POLY_STUDIO_HDRI,
  },
  {
    id: 'obj-geometric-totem',
    name: 'Totem Cristal & Anéis Cromados PBR',
    label: 'Totem PBR',
    category: 'Abstrato & Design',
    description: 'Núcleo metálico anodizado com duplo giroscópio cromado — assume instantaneamente a cor da marca ativa.',
    tags: ['3d', 'totem', 'marca', 'pbr', 'abstrato'],
    kind: 'prop-geometric-totem',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    pbrPreset: 'anodized-carbon',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
    hdriUrl: POLY_STUDIO_HDRI,
  },
  {
    id: 'obj-smartphone-916',
    name: 'Smartphone Alumínio 9:16 PBR',
    label: 'Smartphone PBR',
    category: 'Tecnologia & UI',
    description: 'Corpo em alumínio escovado, tela de vidro clearcoat com ilhas de interface e módulo de câmera traseiro.',
    tags: ['celular', 'reels', 'shorts', 'social', 'marca'],
    kind: 'prop-smartphone',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'pendulum',
    pbrPreset: 'brushed-metal',
    primaryColor: '#3F3F46',
    accentColor: '#E4E4E7',
    surfaceColor: '#09090B',
    scale: 1,
    hdriUrl: POLY_STUDIO_HDRI,
  },
  {
    id: 'obj-laptop-studio',
    name: 'Laptop Studio AI (2D Editorial)',
    label: 'Laptop IA',
    category: 'Tecnologia & UI',
    description: 'Notebook vetorial com gradientes metálicos e barras de timeline animadas na cor da marca.',
    tags: ['laptop', 'ia', 'codigo', 'workspace', '2d'],
    kind: 'prop-laptop',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-microphone-pro',
    name: 'Microfone Condensador (2D Editorial)',
    label: 'Microfone',
    category: 'Produção & Mídia',
    description: 'Microfone de estúdio/podcast com ondas sonoras pulsantes na paleta da marca.',
    tags: ['audio', 'podcast', 'voz', 'narracao', '2d'],
    kind: 'prop-microphone',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'orbit-pulse',
    primaryColor: '#71717A',
    accentColor: '#F4F4F5',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-gear-system',
    name: 'Engrenagens Sincronizadas (2D/3D)',
    label: 'Engrenagens',
    category: 'Negócios & Sistemas',
    description: 'Duas engrenagens metálicas engatadas girando em sentidos opostos em perfeita sincronia.',
    tags: ['automacao', 'motor', 'engrenagem', 'sistema'],
    kind: 'prop-gear-system',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'none',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-chart-card',
    name: 'Painel de Crescimento (2D Editorial)',
    label: 'Gráfico',
    category: 'Negócios & Sistemas',
    description: 'Cartão analítico de vidro escuro com barras crescendo progressivamente na cor da marca.',
    tags: ['grafico', 'metricas', 'negocios', 'dados', 'marca'],
    kind: 'prop-chart-card',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'bounce-pop',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-book-story',
    name: 'Livro de Histórias (2D Editorial)',
    label: 'Livro',
    category: 'Narrativa & Educação',
    description: 'Livro aberto com brilho de páginas virando ideal para storytelling, cursos e documentários.',
    tags: ['historia', 'livro', 'educacao', 'documentario'],
    kind: 'prop-book',
    renderMode: '2d-vector',
    realismTier: 'cartoon',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#52525B',
    accentColor: '#F4F4F5',
    surfaceColor: '#27272A',
    scale: 1,
  },
  {
    id: 'obj-spaceship-3d',
    name: 'Nave Futurista PBR (3D Procedural)',
    label: 'Nave PBR',
    category: 'Espaço & Tecnologia',
    description: 'Fuselagem aerodinâmica anodizada com cockpit clearcoat e anel propulsor luminoso.',
    tags: ['nave', 'ficcao', '3d', 'aventura', 'pbr'],
    kind: 'prop-spaceship',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    pbrPreset: 'anodized-carbon',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
    hdriUrl: POLY_STUDIO_HDRI,
  },
  {
    id: 'obj-ultrareal-camera-cutout',
    name: 'Slot Objeto Ultra-Realista (PNG Cutout)',
    label: 'Cutout Real',
    category: 'Ultra-Realista & Real',
    description: 'Slot preparado para qualquer produto real da sua marca ou cutout PNG gerado por IA com sombra 2.5D.',
    tags: ['ultrarealista', 'real', 'cutout', 'png', 'produto'],
    kind: 'prop-cinema-camera',
    renderMode: 'ultrarealistic-cutout',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#09090B',
    scale: 1,
    aiPrompt: 'Hyper-realistic product studio shot, brushed anodized aluminum and glass reflections, soft studio rim light, isolated transparent PNG cutout',
  },
];

export function getProceduralObjectById(id: string): ProceduralObjectBlueprint | undefined {
  return BUILTIN_PROCEDURAL_OBJECTS.find((o) => o.id === id);
}

/**
 * Gera SVG editorial 2D (viewBox 0 0 160 160) com gradientes volumétricos e animação em t.
 */
export function renderObject2DSvg(bp: ProceduralObjectBlueprint, t = 0): string {
  const isStatic = bp.motionBehavior === 'static';
  const time = isStatic ? 0 : t;
  const primary = bp.primaryColor ?? '#52525B';
  const accent = bp.accentColor ?? '#E4E4E7';
  const surface = bp.surfaceColor ?? '#18181B';
  const gid = bp.id.replace(/[^a-z0-9]/gi, '').slice(0, 10) || 'obj';

  const sharedDefs = `
    <defs>
      <linearGradient id="${gid}P" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${accent}"/>
        <stop offset="55%" stop-color="${primary}"/>
        <stop offset="100%" stop-color="${surface}"/>
      </linearGradient>
      <linearGradient id="${gid}S" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3F3F46"/>
        <stop offset="100%" stop-color="${surface}"/>
      </linearGradient>
      <radialGradient id="${gid}G" cx="35%" cy="25%" r="65%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>`;

  switch (bp.kind) {
    case 'prop-cinema-camera': {
      const reelRot = (time * 95) % 360;
      const recOp = isStatic ? 0.9 : Math.sin(time * 6) > 0 ? 1 : 0.25;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">${sharedDefs}
        <ellipse cx="80" cy="136" rx="46" ry="8" fill="rgba(0,0,0,0.5)"/>
        <g transform="translate(56,48) rotate(${reelRot.toFixed(1)})">
          <circle cx="0" cy="0" r="19" fill="url(#${gid}S)" stroke="${accent}" stroke-width="2.5"/>
          <circle cx="0" cy="0" r="5" fill="${accent}"/>
          <line x1="-13" y1="0" x2="13" y2="0" stroke="${primary}" stroke-width="2.5"/>
          <line x1="0" y1="-13" x2="0" y2="13" stroke="${primary}" stroke-width="2.5"/>
        </g>
        <g transform="translate(98,48) rotate(${(-reelRot * 1.15).toFixed(1)})">
          <circle cx="0" cy="0" r="19" fill="url(#${gid}S)" stroke="${accent}" stroke-width="2.5"/>
          <circle cx="0" cy="0" r="5" fill="${accent}"/>
          <line x1="-13" y1="0" x2="13" y2="0" stroke="${primary}" stroke-width="2.5"/>
          <line x1="0" y1="-13" x2="0" y2="13" stroke="${primary}" stroke-width="2.5"/>
        </g>
        <rect x="32" y="65" width="88" height="54" rx="12" fill="url(#${gid}S)" stroke="${accent}" stroke-width="2.2"/>
        <rect x="32" y="65" width="88" height="54" rx="12" fill="url(#${gid}G)"/>
        <path d="M120 75 L144 64 L144 120 L120 109 Z" fill="url(#${gid}P)" stroke="${accent}" stroke-width="2"/>
        <rect x="44" y="78" width="46" height="24" rx="5" fill="#09090B" stroke="${primary}" stroke-width="1.5"/>
        <circle cx="105" cy="80" r="4.5" fill="${primary}" opacity="${recOp.toFixed(2)}"/>
      </svg>`;
    }

    case 'prop-laptop': {
      const bar1 = 24 + Math.sin(time * 3.2) * 14;
      const bar2 = 38 + Math.cos(time * 2.6) * 16;
      const bar3 = 30 + Math.sin(time * 4.0 + 1) * 14;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">${sharedDefs}
        <ellipse cx="80" cy="134" rx="58" ry="8" fill="rgba(0,0,0,0.48)"/>
        <rect x="26" y="32" width="108" height="72" rx="10" fill="url(#${gid}S)" stroke="${accent}" stroke-width="2.5"/>
        <rect x="34" y="40" width="92" height="56" rx="5" fill="#09090B"/>
        <rect x="42" y="49" width="${bar1.toFixed(1)}" height="7" rx="3.5" fill="${primary}"/>
        <rect x="42" y="62" width="${bar2.toFixed(1)}" height="7" rx="3.5" fill="${accent}"/>
        <rect x="42" y="75" width="${bar3.toFixed(1)}" height="7" rx="3.5" fill="${primary}" opacity="0.78"/>
        <rect x="34" y="40" width="92" height="24" rx="5" fill="url(#${gid}G)" opacity="0.45"/>
        <path d="M12 106 L148 106 L138 124 L22 124 Z" fill="url(#${gid}P)" stroke="${accent}" stroke-width="1.5"/>
        <rect x="64" y="112" width="32" height="4" rx="2" fill="${surface}"/>
      </svg>`;
    }

    case 'prop-microphone': {
      const w1 = 0.2 + ((time * 0.9) % 1) * 0.8;
      const w2 = 0.2 + (((time * 0.9) + 0.5) % 1) * 0.8;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">${sharedDefs}
        <ellipse cx="80" cy="138" rx="36" ry="7" fill="rgba(0,0,0,0.45)"/>
        <circle cx="80" cy="56" r="${(26 + w1 * 32).toFixed(1)}" fill="none" stroke="${primary}" stroke-width="2.2" opacity="${(1 - w1).toFixed(2)}"/>
        <circle cx="80" cy="56" r="${(26 + w2 * 32).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="2" opacity="${(1 - w2).toFixed(2)}"/>
        <rect x="58" y="22" width="44" height="66" rx="22" fill="url(#${gid}P)" stroke="${accent}" stroke-width="2"/>
        <rect x="58" y="22" width="44" height="66" rx="22" fill="url(#${gid}G)"/>
        <line x1="65" y1="40" x2="95" y2="40" stroke="${surface}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="65" y1="52" x2="95" y2="52" stroke="${surface}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="65" y1="64" x2="95" y2="64" stroke="${surface}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M44 68 C44 102 116 102 116 68" fill="none" stroke="${accent}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="80" y1="95" x2="80" y2="129" stroke="${primary}" stroke-width="5"/>
        <rect x="52" y="126" width="56" height="8" rx="4" fill="url(#${gid}P)"/>
      </svg>`;
    }

    case 'prop-gear-system': {
      const rot1 = (time * 50) % 360;
      const rot2 = (-time * 75 + 18) % 360;
      const teeth = (cx: number, cy: number, r: number, count: number, rot: number, fill: string) => {
        const rects: string[] = [];
        for (let i = 0; i < count; i++) {
          const deg = (i * 360) / count;
          rects.push(`<rect x="-5.5" y="${-(r + 7.5)}" width="11" height="13" rx="2.5" fill="${fill}" transform="rotate(${deg})"/>`);
        }
        return `<g transform="translate(${cx},${cy}) rotate(${rot.toFixed(1)})">${rects.join('')}<circle cx="0" cy="0" r="${r}" fill="${fill}" stroke="${accent}" stroke-width="2.2"/><circle cx="0" cy="0" r="${(r * 0.38).toFixed(1)}" fill="${surface}" stroke="${accent}" stroke-width="1.5"/></g>`;
      };
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">${sharedDefs}
        ${teeth(60, 72, 29, 8, rot1, `url(#${gid}P)`)}
        ${teeth(109, 102, 21, 6, rot2, `url(#${gid}S)`)}
      </svg>`;
    }

    case 'prop-chart-card': {
      const p = isStatic ? 1 : 0.35 + ((Math.sin(time * 2.2) + 1) / 2) * 0.65;
      const h1 = 24 * p;
      const h2 = 44 * p;
      const h3 = 66 * p;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">${sharedDefs}
        <ellipse cx="80" cy="142" rx="54" ry="7" fill="rgba(0,0,0,0.45)"/>
        <rect x="18" y="24" width="124" height="110" rx="16" fill="url(#${gid}S)" stroke="${accent}" stroke-width="2.2"/>
        <rect x="18" y="24" width="124" height="50" rx="16" fill="url(#${gid}G)" opacity="0.35"/>
        <line x1="34" y1="114" x2="126" y2="114" stroke="${primary}" stroke-width="1.8" opacity="0.6"/>
        <rect x="38" y="${(114 - h1).toFixed(1)}" width="20" height="${h1.toFixed(1)}" rx="5" fill="${primary}" opacity="0.72"/>
        <rect x="70" y="${(114 - h2).toFixed(1)}" width="20" height="${h2.toFixed(1)}" rx="5" fill="${primary}"/>
        <rect x="102" y="${(114 - h3).toFixed(1)}" width="20" height="${h3.toFixed(1)}" rx="5" fill="url(#${gid}P)"/>
        <path d="M46 84 L80 64 L112 38" fill="none" stroke="${accent}" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="112" cy="38" r="5" fill="${accent}"/>
      </svg>`;
    }

    case 'prop-book': {
      const pageLift = isStatic ? 0 : Math.sin(time * 3) * 5;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">${sharedDefs}
        <ellipse cx="80" cy="134" rx="54" ry="8" fill="rgba(0,0,0,0.45)"/>
        <path d="M20 44 Q50 32 80 48 Q110 32 140 44 L140 120 Q110 108 80 124 Q50 108 20 120 Z" fill="url(#${gid}S)" stroke="${accent}" stroke-width="2.5"/>
        <path d="M80 48 Q106 ${(30 - pageLift).toFixed(1)} 132 44 L132 112 Q106 102 80 118 Z" fill="${primary}" opacity="0.34"/>
        <line x1="80" y1="48" x2="80" y2="124" stroke="${accent}" stroke-width="3"/>
        <line x1="34" y1="68" x2="68" y2="68" stroke="${primary}" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="34" y1="82" x2="64" y2="82" stroke="${accent}" stroke-width="2.5" opacity="0.65" stroke-linecap="round"/>
        <line x1="92" y1="68" x2="126" y2="68" stroke="${accent}" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`;
    }

    default: {
      const rot = (time * 35) % 360;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">${sharedDefs}
        <g transform="translate(80,80) rotate(${rot.toFixed(1)})">
          <polygon points="0,-54 48,-18 30,44 -30,44 -48,-18" fill="url(#${gid}P)" stroke="${accent}" stroke-width="2.5"/>
          <polygon points="0,-32 28,-10 18,26 -18,26 -28,-10" fill="url(#${gid}S)" stroke="${accent}" stroke-width="1.8"/>
          <circle cx="0" cy="0" r="10" fill="${accent}"/>
        </g>
      </svg>`;
    }
  }
}

/**
 * Constrói objetos 3D PBR de alto detalhe em Three.js (LatheGeometry, MeshPhysicalMaterial,
 * texturas PBR procedurais, vidro clearcoat e sombras reais).
 */
export function buildObject3DInstance(bp: ProceduralObjectBlueprint): ProceduralObject3DInstance {
  const group = new THREE.Group();
  group.name = bp.id;

  const isStatic = bp.motionBehavior === 'static';
  const wf = Boolean(bp.wireframe);
  const pbrPreset: ProceduralPbrPreset = bp.pbrPreset ?? 'brushed-metal';

  const matPrimary = createStudioPhysicalMaterial({
    color: bp.primaryColor ?? '#52525B',
    preset: pbrPreset,
    metalness: 0.45,
    roughness: 0.36,
    clearcoat: 0.25,
    wireframe: wf,
    flatShading: false,
  });

  const matAccent = createStudioPhysicalMaterial({
    color: bp.accentColor ?? '#E4E4E7',
    preset: 'brushed-metal',
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.45,
    wireframe: wf,
    flatShading: false,
  });

  const matDark = createStudioPhysicalMaterial({
    color: bp.surfaceColor ?? '#18181B',
    preset: 'anodized-carbon',
    metalness: 0.32,
    roughness: 0.48,
    clearcoat: 0.18,
    wireframe: wf,
    flatShading: false,
  });

  const matGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d4d4d8'),
    metalness: 0.1,
    roughness: 0.08,
    transmission: 0.55,
    transparent: true,
    opacity: 0.85,
    clearcoat: 1.0,
    wireframe: wf,
  });

  const dynamicParts: Array<(t: number) => void> = [];

  switch (bp.kind) {
    case 'prop-rocket': {
      // Fuselagem torneada aerodinâmica (LatheGeometry suave!)
      const profile = [
        new THREE.Vector2(0.0, -0.72),
        new THREE.Vector2(0.24, -0.68),
        new THREE.Vector2(0.34, -0.35),
        new THREE.Vector2(0.36, 0.25),
        new THREE.Vector2(0.26, 0.75),
        new THREE.Vector2(0.11, 1.08),
        new THREE.Vector2(0.0, 1.24),
      ];
      const hull = new THREE.Mesh(new THREE.LatheGeometry(profile, 36), matAccent);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.032, 14, 36), matPrimary);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.28;
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.26, 24), matDark);
      nozzle.position.y = -0.8;
      const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 14, 28), matPrimary);
      portRing.position.set(0, 0.16, 0.34);
      const portGlass = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 20), matGlass);
      portGlass.scale.set(1, 1, 0.45);
      portGlass.position.set(0, 0.16, 0.33);
      const flameMat = new THREE.MeshStandardMaterial({
        color: bp.accentColor ?? '#FAFAFA',
        emissive: new THREE.Color(bp.primaryColor ?? '#E4E4E7'),
        emissiveIntensity: 1.6,
        transparent: true,
        opacity: 0.88,
      });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.55, 20), flameMat);
      flame.rotation.x = Math.PI;
      flame.position.y = -1.16;

      // 3 aletas esculpidas com ExtrudeGeometry
      const finShape = new THREE.Shape();
      finShape.moveTo(0, 0);
      finShape.quadraticCurveTo(0.36, -0.05, 0.42, -0.45);
      finShape.lineTo(0.12, -0.52);
      finShape.lineTo(0, -0.22);
      finShape.closePath();
      const finGeo = new THREE.ExtrudeGeometry(finShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 3,
      });
      finGeo.translate(0, 0, -0.02);

      for (let i = 0; i < 3; i++) {
        const finWrap = new THREE.Group();
        const fin = new THREE.Mesh(finGeo, matPrimary);
        fin.position.set(0.28, -0.22, 0);
        finWrap.add(fin);
        finWrap.rotation.y = (i / 3) * Math.PI * 2;
        group.add(finWrap);
      }

      group.add(hull, band, nozzle, portRing, portGlass, flame);
      dynamicParts.push((t) => {
        flame.scale.set(1, 0.78 + Math.sin(t * 18) * 0.28, 1);
      });
      break;
    }

    case 'prop-planet-rings': {
      const planet = new THREE.Mesh(new THREE.SphereGeometry(0.72, 42, 42), matPrimary);
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.38, 64),
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(bp.accentColor ?? '#E4E4E7'),
          roughness: 0.35,
          metalness: 0.4,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        })
      );
      innerRing.rotation.x = Math.PI / 2.35;
      innerRing.rotation.y = 0.28;

      const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.025, 12, 64), matAccent);
      outerHalo.rotation.x = Math.PI / 2.35;
      outerHalo.rotation.y = 0.28;

      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 24), matAccent);
      group.add(planet, innerRing, outerHalo, moon);
      dynamicParts.push((t) => {
        planet.rotation.y = t * 0.45;
        moon.position.set(Math.cos(t * 1.35) * 1.48, Math.sin(t * 1.35) * 0.38, Math.sin(t * 1.35) * 1.48);
      });
      break;
    }

    case 'prop-trophy': {
      // Perfil Lathe contínuo de taça profissional
      const cupPts = [
        new THREE.Vector2(0.0, -0.78),
        new THREE.Vector2(0.46, -0.78),
        new THREE.Vector2(0.44, -0.62),
        new THREE.Vector2(0.28, -0.56),
        new THREE.Vector2(0.11, -0.42),
        new THREE.Vector2(0.09, -0.14),
        new THREE.Vector2(0.22, 0.02),
        new THREE.Vector2(0.46, 0.36),
        new THREE.Vector2(0.52, 0.78),
        new THREE.Vector2(0.45, 0.78),
        new THREE.Vector2(0.38, 0.34),
        new THREE.Vector2(0.0, 0.06),
      ];
      const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 40), matAccent);
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.54, 0.22, 36), matDark);
      baseRing.position.y = -0.88;
      const handleL = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 14, 28, Math.PI), matPrimary);
      handleL.position.set(-0.44, 0.44, 0);
      handleL.rotation.z = Math.PI / 2;
      const handleR = handleL.clone();
      handleR.position.set(0.44, 0.44, 0);
      handleR.rotation.z = -Math.PI / 2;
      group.add(cup, baseRing, handleL, handleR);
      break;
    }

    case 'prop-smartphone': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.56, 0.085), matAccent);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.46, 0.02), matDark);
      screen.position.z = 0.042;
      const glassCover = new THREE.Mesh(new THREE.BoxGeometry(0.77, 1.47, 0.01), matGlass);
      glassCover.position.z = 0.052;
      const uiCard = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.32, 0.015),
        new THREE.MeshStandardMaterial({
          color: bp.primaryColor ?? '#52525B',
          emissive: new THREE.Color(bp.primaryColor ?? '#52525B'),
          emissiveIntensity: 0.45,
          roughness: 0.3,
        })
      );
      uiCard.position.set(0, 0.22, 0.056);
      const camBump = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.04), matDark);
      camBump.position.set(-0.2, 0.54, -0.055);
      const lens1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 18), matAccent);
      lens1.rotation.x = Math.PI / 2;
      lens1.position.set(-0.25, 0.59, -0.075);
      const lens2 = lens1.clone();
      lens2.position.set(-0.15, 0.49, -0.075);
      group.add(frame, screen, glassCover, uiCard, camBump, lens1, lens2);
      break;
    }

    case 'prop-spaceship': {
      const hullPts = [
        new THREE.Vector2(0.0, -0.95),
        new THREE.Vector2(0.32, -0.78),
        new THREE.Vector2(0.46, -0.2),
        new THREE.Vector2(0.38, 0.45),
        new THREE.Vector2(0.16, 0.92),
        new THREE.Vector2(0.0, 1.15),
      ];
      const hull = new THREE.Mesh(new THREE.LatheGeometry(hullPts, 28), matAccent);
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1.15, 1, 0.55);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.58), matPrimary);
      wing.position.set(0, -0.04, -0.15);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 24), matGlass);
      canopy.scale.set(0.95, 0.62, 1.65);
      canopy.position.set(0, 0.22, 0.12);
      const thruster = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 14, 28), matDark);
      thruster.position.set(0, 0, -0.92);
      group.add(hull, wing, canopy, thruster);
      break;
    }

    case 'prop-geometric-totem':
    default: {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), matPrimary);
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.048, 18, 56), matAccent);
      r1.rotation.x = Math.PI / 3;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.034, 18, 56), matDark);
      r2.rotation.y = Math.PI / 4;
      const innerGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), matGlass);
      group.add(core, r1, r2, innerGlow);
      dynamicParts.push((t) => {
        core.rotation.y = t * 0.75;
        core.rotation.x = t * 0.3;
        r1.rotation.z = t * 0.65;
        r2.rotation.x = -t * 0.55;
      });
      break;
    }
  }

  const s = bp.scale ?? 1;
  group.scale.set(s, s, s);

  const updateAt = (t: number) => {
    if (isStatic) return;
    for (const fn of dynamicParts) fn(t);

    switch (bp.motionPreset ?? 'float') {
      case 'spin-3d':
        group.rotation.y = t * 0.85;
        group.position.y = Math.sin(t * 2.0) * 0.09;
        break;
      case 'pendulum':
        group.rotation.y = Math.sin(t * 1.7) * 0.48;
        group.rotation.z = Math.sin(t * 1.7) * 0.07;
        break;
      case 'bounce-pop':
        group.position.y = Math.abs(Math.sin(t * 3.0)) * 0.22;
        group.rotation.y = t * 0.45;
        break;
      case 'orbit-pulse': {
        const pulse = s * (1 + Math.sin(t * 3.2) * 0.055);
        group.scale.set(pulse, pulse, pulse);
        group.rotation.y = t * 0.55;
        break;
      }
      case 'float':
        group.position.y = Math.sin(t * 2.1) * 0.12;
        group.rotation.y = Math.sin(t * 0.85) * 0.42;
        break;
      case 'none':
      default:
        break;
    }
  };

  return { group, updateAt };
}

export function buildObject3DMesh(bp: ProceduralObjectBlueprint): THREE.Group {
  return buildObject3DInstance(bp).group;
}

export function formatCompactObjectsForPrompt(): string {
  return BUILTIN_PROCEDURAL_OBJECTS.map(
    (o) =>
      `- \`${o.id}\` [${o.renderMode} · ${o.complexity} · ${o.motionBehavior}${o.sourceCredit ? ` · ${o.sourceCredit}` : ''}] — ${o.name || o.label}: ${o.description || ''}`
  ).join('\n');
}
