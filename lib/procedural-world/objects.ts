/**
 * Visual Studio v6.1 — Etapa 2: Engine Multi-Modal de Objetos & Primitivas
 *
 * Suporta todas as modalidades no mesmo contrato:
 * - '2d-vector': SVG procedural com curvas Bézier e sub-elementos animados em função de t
 * - '3d-procedural': Malhas compostas Three.js PBR com peças móveis em updateAt(t)
 * - '3d-model-gltf': Modelos 3D complexos externos (.glb / .gltf)
 * - 'ultrarealistic-cutout': Objetos reais/IA ultra-realistas (PNG alpha cutout + sombra 2.5D)
 *
 * Também distingue complexidade ('simple' | 'complex'), realismo e comportamento ('static' | 'animated').
 */
import * as THREE from 'three';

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
  primaryColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  scale?: number;
  wireframe?: boolean;
  flatShading?: boolean;
  /** URL de PNG recortado / foto para renderMode === 'ultrarealistic-cutout' */
  mediaUrl?: string;
  /** URL de arquivo .glb/.gltf para renderMode === '3d-model-gltf' */
  model3dUrl?: string;
  /** Prompt de IA sugerido para gerar versão ultra-realista sob demanda */
  aiPrompt?: string;
}

export interface ProceduralObject3DInstance {
  group: THREE.Group;
  updateAt: (t: number) => void;
}

export const BUILTIN_PROCEDURAL_OBJECTS: ProceduralObjectBlueprint[] = [
  {
    id: 'obj-cinema-camera',
    name: 'Câmera Cinema 4K',
    label: 'Câmera Cinema',
    category: 'Produção & Mídia',
    description: 'Câmera cinematográfica com rolos girando em sincronia e indicador REC ativo.',
    tags: ['cinema', 'camera', 'documentario', 'curta'],
    kind: 'prop-cinema-camera',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
    aiPrompt: 'Ultra-realistic cinema camera 4K matte black and brushed silver metal, studio lighting, isolated transparent PNG cutout',
  },
  {
    id: 'obj-rocket-orbital',
    name: 'Foguete Orbital',
    label: 'Foguete',
    category: 'Espaço & Tecnologia',
    description: 'Foguete multi-estágio com propulsor pulsante, aletas e janela circular.',
    tags: ['foguete', 'crescimento', 'espaco', 'startup'],
    kind: 'prop-rocket',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#27272A',
    scale: 1,
    aiPrompt: 'Sleek futuristic silver and matte graphite orbital rocket, soft studio rim light, isolated PNG cutout',
  },
  {
    id: 'obj-laptop-studio',
    name: 'Laptop Studio AI',
    label: 'Laptop IA',
    category: 'Tecnologia & UI',
    description: 'Notebook editorial com barras de progresso e linhas de interface se mexendo na tela.',
    tags: ['laptop', 'ia', 'codigo', 'workspace'],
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
    aiPrompt: 'Minimalist brushed aluminum laptop displaying dark video timeline interface, isolated PNG cutout',
  },
  {
    id: 'obj-microphone-pro',
    name: 'Microfone Condensador',
    label: 'Microfone',
    category: 'Produção & Mídia',
    description: 'Microfone de estúdio/podcast com ondas sonoras concêntricas sincronizadas.',
    tags: ['audio', 'podcast', 'voz', 'narracao'],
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
    aiPrompt: 'Broadcast studio condenser microphone dark titanium and silver mesh, studio rim light, isolated PNG cutout',
  },
  {
    id: 'obj-planet-rings',
    name: 'Planeta com Anéis 3D',
    label: 'Planeta',
    category: 'Espaço & Tecnologia',
    description: 'Planeta estilizado com anéis inclinados e satélite em órbita contínua.',
    tags: ['planeta', 'universo', '3d', 'ciencia'],
    kind: 'prop-planet-rings',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#27272A',
    scale: 1,
    aiPrompt: 'Photorealistic ringed exoplanet in silver-gray atmospheric light, isolated PNG cutout',
  },
  {
    id: 'obj-gear-system',
    name: 'Engrenagens Sincronizadas',
    label: 'Engrenagens',
    category: 'Negócios & Sistemas',
    description: 'Duas engrenagens mecânicas engatadas girando em sentidos opostos sem perder sincronia.',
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
    name: 'Painel de Crescimento',
    label: 'Gráfico',
    category: 'Negócios & Sistemas',
    description: 'Cartão analítico com barras verticais crescendo progressivamente e linha de tendência.',
    tags: ['grafico', 'metricas', 'negocios', 'dados'],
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
    id: 'obj-smartphone-916',
    name: 'Smartphone Vertical 9:16',
    label: 'Smartphone',
    category: 'Tecnologia & UI',
    description: 'Dispositivo móvel 9:16 com feed/player animado na tela.',
    tags: ['celular', 'reels', 'shorts', 'social'],
    kind: 'prop-smartphone',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'pendulum',
    primaryColor: '#3F3F46',
    accentColor: '#E4E4E7',
    surfaceColor: '#09090B',
    scale: 1,
  },
  {
    id: 'obj-book-story',
    name: 'Livro de Histórias',
    label: 'Livro',
    category: 'Narrativa & Educação',
    description: 'Livro aberto minimalista ideal para contação de histórias, cursos e documentários.',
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
    name: 'Nave Futurista 3D',
    label: 'Nave',
    category: 'Espaço & Tecnologia',
    description: 'Nave espacial com fuselagem aerodinâmica, cockpit e asas inclinadas.',
    tags: ['nave', 'ficcao', '3d', 'aventura'],
    kind: 'prop-spaceship',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-studio-desk',
    name: 'Mesa de Estúdio Dual-Monitor',
    label: 'Mesa Estúdio',
    category: 'Produção & Mídia',
    description: 'Estação de trabalho estática/cenográfica para encaixar personagens e narradores.',
    tags: ['mesa', 'estudio', 'cenario', 'estatico'],
    kind: 'prop-studio-desk',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'static',
    motionPreset: 'none',
    primaryColor: '#3F3F46',
    accentColor: '#D4D4D8',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-trophy-silver',
    name: 'Troféu Prata (Estático)',
    label: 'Troféu',
    category: 'Negócios & Sistemas',
    description: 'Troféu metálico simples ideal para metas, prêmios e provas sociais.',
    tags: ['trofeu', 'premio', 'estatico', 'simples'],
    kind: 'prop-trophy',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'simple',
    motionBehavior: 'static',
    motionPreset: 'none',
    primaryColor: '#A1A1AA',
    accentColor: '#FAFAFA',
    surfaceColor: '#27272A',
    scale: 1,
  },
  {
    id: 'obj-geometric-totem',
    name: 'Totem Poligonal 3D',
    label: 'Totem 3D',
    category: 'Abstrato & Design',
    description: 'Icosaedro facetado envolto por dois anéis orbitais com suporte a wireframe.',
    tags: ['3d', 'poligono', 'wireframe', 'abstrato'],
    kind: 'prop-geometric-totem',
    renderMode: '3d-procedural',
    realismTier: 'stylized-3d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-megaphone-alert',
    name: 'Megafone de Impacto',
    label: 'Megafone',
    category: 'Narrativa & Educação',
    description: 'Megafone vetorial com ondas sonoras pulsando para chamadas de atenção e CTAs.',
    tags: ['cta', 'alerta', 'marketing', 'som'],
    kind: 'prop-megaphone',
    renderMode: '2d-vector',
    realismTier: 'cartoon',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'bounce-pop',
    primaryColor: '#52525B',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-ultrareal-camera-cutout',
    name: 'Lente Cinema Ultra-Realista (Cutout)',
    label: 'Lente Realista',
    category: 'Ultra-Realista & Real',
    description: 'Slot pronto para objeto real/IA recortado em PNG com sombra de estúdio e movimento 2.5D.',
    tags: ['ultrarealista', 'real', 'cutout', 'png', 'cinema'],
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
    aiPrompt: 'Hyper-realistic anamorphic cinema camera lens, brushed anodized titanium and glass reflections, studio rim light, clean transparent background PNG cutout',
  },
  {
    id: 'obj-gltf-custom-slot',
    name: 'Modelo 3D Complexo (.GLB / .GLTF)',
    label: 'Modelo GLTF',
    category: 'Ultra-Realista & Real',
    description: 'Container 3D preparado para carregar qualquer malha complexa .glb/.gltf com iluminação de 3 pontos.',
    tags: ['gltf', 'glb', '3d-complexo', 'importavel'],
    kind: 'prop-spaceship',
    renderMode: '3d-model-gltf',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'spin-3d',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
    model3dUrl: '',
  },
];

export function getProceduralObjectById(id: string): ProceduralObjectBlueprint | undefined {
  return BUILTIN_PROCEDURAL_OBJECTS.find((o) => o.id === id);
}

/**
 * Gera SVG procedural 2D (viewBox 0 0 160 160) animado deterministicamente no instante t.
 */
export function renderObject2DSvg(bp: ProceduralObjectBlueprint, t = 0): string {
  const isStatic = bp.motionBehavior === 'static';
  const time = isStatic ? 0 : t;
  const primary = bp.primaryColor ?? '#52525B';
  const accent = bp.accentColor ?? '#E4E4E7';
  const surface = bp.surfaceColor ?? '#18181B';

  switch (bp.kind) {
    case 'prop-cinema-camera': {
      const reelRot = (time * 95) % 360;
      const recOp = isStatic ? 0.85 : (Math.sin(time * 6) > 0 ? 1 : 0.25);
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="80" cy="136" rx="44" ry="8" fill="rgba(0,0,0,0.45)"/>
        <g transform="translate(56,48) rotate(${reelRot.toFixed(1)})">
          <circle cx="0" cy="0" r="18" fill="${surface}" stroke="${accent}" stroke-width="3"/>
          <circle cx="0" cy="0" r="5" fill="${accent}"/>
          <line x1="-13" y1="0" x2="13" y2="0" stroke="${primary}" stroke-width="2.5"/>
          <line x1="0" y1="-13" x2="0" y2="13" stroke="${primary}" stroke-width="2.5"/>
        </g>
        <g transform="translate(96,48) rotate(${(-reelRot * 1.15).toFixed(1)})">
          <circle cx="0" cy="0" r="18" fill="${surface}" stroke="${accent}" stroke-width="3"/>
          <circle cx="0" cy="0" r="5" fill="${accent}"/>
          <line x1="-13" y1="0" x2="13" y2="0" stroke="${primary}" stroke-width="2.5"/>
          <line x1="0" y1="-13" x2="0" y2="13" stroke="${primary}" stroke-width="2.5"/>
        </g>
        <rect x="34" y="66" width="84" height="52" rx="10" fill="${surface}" stroke="${accent}" stroke-width="3"/>
        <path d="M118 76 L142 66 L142 118 L118 108 Z" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
        <rect x="44" y="78" width="44" height="24" rx="4" fill="${primary}" opacity="0.5"/>
        <circle cx="104" cy="80" r="4.5" fill="${accent}" opacity="${recOp.toFixed(2)}"/>
      </svg>`;
    }

    case 'prop-rocket': {
      const flameScale = 0.8 + Math.sin(time * 18) * 0.25;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <g transform="translate(80,114) scale(1,${flameScale.toFixed(2)})">
          <path d="M-14 0 Q0 34 14 0 Z" fill="${accent}" opacity="0.85"/>
          <path d="M-7 0 Q0 20 7 0 Z" fill="#FAFAFA"/>
        </g>
        <path d="M56 88 L36 114 L58 108 Z" fill="${primary}" stroke="${accent}" stroke-width="2"/>
        <path d="M104 88 L124 114 L102 108 Z" fill="${primary}" stroke="${accent}" stroke-width="2"/>
        <path d="M80 18 C106 44 108 82 100 112 L60 112 C52 82 54 44 80 18 Z" fill="${accent}" stroke="${surface}" stroke-width="2.5"/>
        <path d="M64 46 Q80 40 96 46" fill="none" stroke="${primary}" stroke-width="3"/>
        <circle cx="80" cy="68" r="13" fill="${surface}" stroke="${primary}" stroke-width="4"/>
        <circle cx="76" cy="64" r="3.5" fill="${accent}" opacity="0.7"/>
      </svg>`;
    }

    case 'prop-laptop': {
      const bar1 = 22 + Math.sin(time * 3.2) * 14;
      const bar2 = 34 + Math.cos(time * 2.6) * 16;
      const bar3 = 28 + Math.sin(time * 4.0 + 1) * 12;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="80" cy="132" rx="56" ry="8" fill="rgba(0,0,0,0.42)"/>
        <rect x="28" y="34" width="104" height="68" rx="8" fill="${surface}" stroke="${accent}" stroke-width="3"/>
        <rect x="36" y="42" width="88" height="52" rx="4" fill="#09090B"/>
        <rect x="44" y="52" width="${bar1.toFixed(1)}" height="6" rx="3" fill="${accent}"/>
        <rect x="44" y="64" width="${bar2.toFixed(1)}" height="6" rx="3" fill="${primary}"/>
        <rect x="44" y="76" width="${bar3.toFixed(1)}" height="6" rx="3" fill="${accent}" opacity="0.75"/>
        <path d="M14 106 L146 106 L136 122 L24 122 Z" fill="${accent}" stroke="${primary}" stroke-width="2"/>
        <rect x="66" y="111" width="28" height="4" rx="2" fill="${surface}"/>
      </svg>`;
    }

    case 'prop-microphone': {
      const w1 = 0.25 + ((time * 0.9) % 1) * 0.75;
      const w2 = 0.25 + (((time * 0.9) + 0.5) % 1) * 0.75;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <circle cx="80" cy="56" r="${(26 + w1 * 28).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="2" opacity="${(1 - w1).toFixed(2)}"/>
        <circle cx="80" cy="56" r="${(26 + w2 * 28).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="2" opacity="${(1 - w2).toFixed(2)}"/>
        <rect x="60" y="24" width="40" height="62" rx="20" fill="${accent}" stroke="${surface}" stroke-width="2.5"/>
        <line x1="66" y1="42" x2="94" y2="42" stroke="${primary}" stroke-width="2.5"/>
        <line x1="66" y1="54" x2="94" y2="54" stroke="${primary}" stroke-width="2.5"/>
        <line x1="66" y1="66" x2="94" y2="66" stroke="${primary}" stroke-width="2.5"/>
        <path d="M46 66 C46 98 114 98 114 66" fill="none" stroke="${accent}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="80" y1="92" x2="80" y2="128" stroke="${primary}" stroke-width="5"/>
        <line x1="56" y1="128" x2="104" y2="128" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
      </svg>`;
    }

    case 'prop-planet-rings': {
      const moonAngle = time * 1.6;
      const mx = 80 + Math.cos(moonAngle) * 56;
      const my = 80 + Math.sin(moonAngle) * 20;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="80" cy="80" rx="64" ry="20" transform="rotate(-18 80 80)" fill="none" stroke="${primary}" stroke-width="6" opacity="0.65"/>
        <circle cx="80" cy="80" r="34" fill="${surface}" stroke="${accent}" stroke-width="3"/>
        <path d="M52 72 Q80 62 108 72" fill="none" stroke="${primary}" stroke-width="4" opacity="0.7"/>
        <path d="M50 88 Q80 98 110 88" fill="none" stroke="${accent}" stroke-width="3" opacity="0.45"/>
        <path d="M22 92 A64 20 -18 0 0 138 68" fill="none" stroke="${accent}" stroke-width="4"/>
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="7" fill="${accent}"/>
      </svg>`;
    }

    case 'prop-gear-system': {
      const rot1 = (time * 50) % 360;
      const rot2 = (-time * 75 + 18) % 360;
      const teeth = (cx: number, cy: number, r: number, count: number, rot: number, fill: string) => {
        const rects: string[] = [];
        for (let i = 0; i < count; i++) {
          const deg = (i * 360) / count;
          rects.push(`<rect x="-5" y="${-(r + 7)}" width="10" height="12" rx="2" fill="${fill}" transform="rotate(${deg})"/>`);
        }
        return `<g transform="translate(${cx},${cy}) rotate(${rot.toFixed(1)})">${rects.join('')}<circle cx="0" cy="0" r="${r}" fill="${fill}" stroke="${surface}" stroke-width="3"/><circle cx="0" cy="0" r="${(r * 0.36).toFixed(1)}" fill="${surface}"/></g>`;
      };
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        ${teeth(62, 74, 28, 8, rot1, accent)}
        ${teeth(108, 102, 20, 6, rot2, primary)}
      </svg>`;
    }

    case 'prop-chart-card': {
      const p = isStatic ? 1 : 0.35 + ((Math.sin(time * 2.2) + 1) / 2) * 0.65;
      const h1 = 22 * p;
      const h2 = 40 * p;
      const h3 = 62 * p;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <rect x="20" y="26" width="120" height="108" rx="14" fill="${surface}" stroke="${accent}" stroke-width="3"/>
        <line x1="36" y1="112" x2="124" y2="112" stroke="${primary}" stroke-width="2"/>
        <rect x="40" y="${(112 - h1).toFixed(1)}" width="18" height="${h1.toFixed(1)}" rx="4" fill="${primary}"/>
        <rect x="71" y="${(112 - h2).toFixed(1)}" width="18" height="${h2.toFixed(1)}" rx="4" fill="${accent}" opacity="0.8"/>
        <rect x="102" y="${(112 - h3).toFixed(1)}" width="18" height="${h3.toFixed(1)}" rx="4" fill="${accent}"/>
        <path d="M48 84 L80 68 L111 44" fill="none" stroke="#FAFAFA" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }

    case 'prop-smartphone': {
      const barY = 56 + Math.sin(time * 2.8) * 14;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <rect x="46" y="18" width="68" height="124" rx="14" fill="${surface}" stroke="${accent}" stroke-width="3"/>
        <rect x="53" y="28" width="54" height="100" rx="8" fill="#09090B"/>
        <rect x="68" y="22" width="24" height="3" rx="1.5" fill="${primary}"/>
        <rect x="60" y="${barY.toFixed(1)}" width="40" height="24" rx="5" fill="${primary}" stroke="${accent}" stroke-width="1.5"/>
        <polygon points="77,${(barY + 7).toFixed(1)} 77,${(barY + 17).toFixed(1)} 87,${(barY + 12).toFixed(1)}" fill="${accent}"/>
      </svg>`;
    }

    case 'prop-book': {
      const pageLift = isStatic ? 0 : Math.sin(time * 3) * 5;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <path d="M22 44 Q52 34 80 48 Q108 34 138 44 L138 118 Q108 108 80 122 Q52 108 22 118 Z" fill="${surface}" stroke="${accent}" stroke-width="3"/>
        <path d="M80 48 Q104 ${(32 - pageLift).toFixed(1)} 130 44 L130 110 Q104 102 80 116 Z" fill="${accent}" opacity="0.22"/>
        <line x1="80" y1="48" x2="80" y2="122" stroke="${accent}" stroke-width="3"/>
        <line x1="36" y1="68" x2="68" y2="68" stroke="${primary}" stroke-width="3" stroke-linecap="round"/>
        <line x1="36" y1="82" x2="64" y2="82" stroke="${primary}" stroke-width="3" stroke-linecap="round"/>
        <line x1="92" y1="68" x2="124" y2="68" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }

    case 'prop-spaceship': {
      const glow = 0.5 + Math.sin(time * 12) * 0.45;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="80" cy="110" rx="22" ry="6" fill="${accent}" opacity="${glow.toFixed(2)}"/>
        <path d="M24 94 L80 68 L136 94 L106 106 L54 106 Z" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
        <path d="M50 86 Q80 34 110 86 Z" fill="${accent}" stroke="${surface}" stroke-width="2.5"/>
        <ellipse cx="80" cy="70" rx="16" ry="9" fill="${surface}"/>
      </svg>`;
    }

    case 'prop-studio-desk':
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <rect x="24" y="42" width="50" height="34" rx="4" fill="${surface}" stroke="${accent}" stroke-width="2.5"/>
        <rect x="86" y="42" width="50" height="34" rx="4" fill="${surface}" stroke="${accent}" stroke-width="2.5"/>
        <line x1="49" y1="76" x2="49" y2="92" stroke="${primary}" stroke-width="4"/>
        <line x1="111" y1="76" x2="111" y2="92" stroke="${primary}" stroke-width="4"/>
        <rect x="16" y="92" width="128" height="10" rx="3" fill="${accent}"/>
        <rect x="26" y="102" width="8" height="34" fill="${primary}"/>
        <rect x="126" y="102" width="8" height="34" fill="${primary}"/>
      </svg>`;

    case 'prop-trophy':
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <path d="M52 34 H108 V66 C108 86 96 98 80 98 C64 98 52 86 52 66 Z" fill="${accent}" stroke="${primary}" stroke-width="3"/>
        <path d="M52 44 C32 44 32 72 52 72" fill="none" stroke="${accent}" stroke-width="4"/>
        <path d="M108 44 C128 44 128 72 108 72" fill="none" stroke="${accent}" stroke-width="4"/>
        <rect x="73" y="98" width="14" height="22" fill="${primary}"/>
        <rect x="54" y="120" width="52" height="12" rx="4" fill="${surface}" stroke="${accent}" stroke-width="2.5"/>
      </svg>`;

    case 'prop-megaphone': {
      const p = isStatic ? 0.8 : 0.4 + ((time * 1.4) % 1) * 0.6;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <path d="M34 74 L98 44 L98 112 L34 86 Z" fill="${accent}" stroke="${surface}" stroke-width="3"/>
        <rect x="44" y="88" width="14" height="30" rx="4" transform="rotate(14 44 88)" fill="${primary}"/>
        <path d="M110 62 Q126 78 110 94" fill="none" stroke="${accent}" stroke-width="3.5" stroke-linecap="round" opacity="${p.toFixed(2)}"/>
        <path d="M122 50 Q144 78 122 106" fill="none" stroke="${primary}" stroke-width="3" stroke-linecap="round" opacity="${(1 - p * 0.5).toFixed(2)}"/>
      </svg>`;
    }

    case 'prop-geometric-totem':
    default: {
      const rot = (time * 35) % 360;
      return `<svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <g transform="translate(80,80) rotate(${rot.toFixed(1)})">
          <polygon points="0,-54 48,-18 30,44 -30,44 -48,-18" fill="${primary}" stroke="${accent}" stroke-width="3"/>
          <polygon points="0,-32 28,-10 18,26 -18,26 -28,-10" fill="${surface}" stroke="${accent}" stroke-width="2"/>
          <circle cx="0" cy="0" r="10" fill="${accent}"/>
        </g>
      </svg>`;
    }
  }
}

/**
 * Constrói um objeto 3D multi-peça em Three.js com função determinística updateAt(t).
 */
export function buildObject3DInstance(bp: ProceduralObjectBlueprint): ProceduralObject3DInstance {
  const group = new THREE.Group();
  group.name = bp.id;

  const isStatic = bp.motionBehavior === 'static';
  const wf = Boolean(bp.wireframe);
  const flat = bp.flatShading ?? true;

  const matPrimary = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bp.primaryColor ?? '#52525B'),
    roughness: 0.42,
    metalness: 0.35,
    wireframe: wf,
    flatShading: flat,
  });
  const matAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bp.accentColor ?? '#E4E4E7'),
    roughness: 0.28,
    metalness: 0.55,
    wireframe: wf,
    flatShading: flat,
  });
  const matDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bp.surfaceColor ?? '#18181B'),
    roughness: 0.55,
    metalness: 0.25,
    wireframe: wf,
    flatShading: flat,
  });

  const dynamicParts: Array<(t: number) => void> = [];

  switch (bp.kind) {
    case 'prop-cinema-camera': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.72), matDark);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.55, 18), matPrimary);
      lens.rotation.z = -Math.PI / 2;
      lens.position.set(0.82, 0, 0);
      const reel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 18), matAccent);
      reel1.rotation.x = Math.PI / 2;
      reel1.position.set(-0.28, 0.56, 0);
      const reel2 = reel1.clone();
      reel2.position.set(0.28, 0.56, 0);
      group.add(body, lens, reel1, reel2);
      dynamicParts.push((t) => {
        reel1.rotation.y = t * 2.6;
        reel2.rotation.y = -t * 2.9;
      });
      break;
    }

    case 'prop-rocket': {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.25, 18), matAccent);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 18), matPrimary);
      nose.position.y = 0.9;
      const win = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 10, 20), matDark);
      win.position.set(0, 0.18, 0.31);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 12), matAccent);
      flame.rotation.x = Math.PI;
      flame.position.y = -0.85;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.32), matPrimary);
        fin.position.set(Math.sin(a) * 0.38, -0.45, Math.cos(a) * 0.38);
        fin.rotation.y = a;
        group.add(fin);
      }
      group.add(body, nose, win, flame);
      dynamicParts.push((t) => {
        flame.scale.y = 0.75 + Math.sin(t * 16) * 0.3;
      });
      break;
    }

    case 'prop-planet-rings': {
      const planet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 2), matPrimary);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.06, 12, 48), matAccent);
      ring.rotation.x = Math.PI / 2.3;
      ring.rotation.y = 0.35;
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), matAccent);
      group.add(planet, ring, moon);
      dynamicParts.push((t) => {
        planet.rotation.y = t * 0.6;
        moon.position.set(Math.cos(t * 1.4) * 1.35, Math.sin(t * 1.4) * 0.35, Math.sin(t * 1.4) * 1.35);
      });
      break;
    }

    case 'prop-spaceship': {
      const hull = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 6), matAccent);
      hull.rotation.x = Math.PI / 2;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.52), matPrimary);
      wing.position.set(0, -0.05, 0.2);
      const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), matDark);
      cockpit.position.set(0, 0.18, -0.1);
      group.add(hull, wing, cockpit);
      break;
    }

    case 'prop-smartphone': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.42, 0.09), matDark);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.26, 0.02), matAccent);
      screen.position.z = 0.05;
      group.add(frame, screen);
      break;
    }

    case 'prop-trophy': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.24, 0.72, 16), matAccent);
      cup.position.y = 0.35;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.36, 12), matPrimary);
      stem.position.y = -0.18;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.5), matDark);
      base.position.y = -0.46;
      group.add(cup, stem, base);
      break;
    }

    case 'prop-laptop': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.07, 0.85), matAccent);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.82, 0.06), matDark);
      screen.position.set(0, 0.42, -0.4);
      screen.rotation.x = -0.2;
      group.add(base, screen);
      break;
    }

    case 'prop-gear-system': {
      const g1 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.12, 8, 12), matAccent);
      g1.position.set(-0.36, 0.15, 0);
      const g2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.1, 8, 10), matPrimary);
      g2.position.set(0.45, -0.22, 0);
      group.add(g1, g2);
      dynamicParts.push((t) => {
        g1.rotation.z = t * 1.4;
        g2.rotation.z = -t * 2.0;
      });
      break;
    }

    case 'prop-geometric-totem':
    default: {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), matPrimary);
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.045, 12, 36), matAccent);
      r1.rotation.x = Math.PI / 3;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.03, 12, 36), matDark);
      r2.rotation.y = Math.PI / 4;
      group.add(core, r1, r2);
      dynamicParts.push((t) => {
        core.rotation.y = t * 0.9;
        r1.rotation.z = t * 0.7;
        r2.rotation.x = -t * 0.6;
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
        group.rotation.y = t * 0.95;
        group.position.y = Math.sin(t * 2.2) * 0.1;
        break;
      case 'pendulum':
        group.rotation.y = Math.sin(t * 1.8) * 0.45;
        group.rotation.z = Math.sin(t * 1.8) * 0.08;
        break;
      case 'bounce-pop':
        group.position.y = Math.abs(Math.sin(t * 3.2)) * 0.24;
        group.rotation.y = t * 0.45;
        break;
      case 'orbit-pulse': {
        const pulse = s * (1 + Math.sin(t * 3.5) * 0.06);
        group.scale.set(pulse, pulse, pulse);
        group.rotation.y = t * 0.55;
        break;
      }
      case 'float':
        group.position.y = Math.sin(t * 2.2) * 0.14;
        group.rotation.y = Math.sin(t * 0.9) * 0.45;
        break;
      case 'none':
      default:
        break;
    }
  };

  return { group, updateAt };
}

/** Compatibilidade direta com chamadas antigas */
export function buildObject3DMesh(bp: ProceduralObjectBlueprint): THREE.Group {
  return buildObject3DInstance(bp).group;
}

export function formatCompactObjectsForPrompt(): string {
  return BUILTIN_PROCEDURAL_OBJECTS.map(
    (o) =>
      `- \`${o.id}\` [${o.renderMode} · ${o.complexity} · ${o.motionBehavior}] — ${o.name || o.label}: ${o.description || ''}`
  ).join('\n');
}
