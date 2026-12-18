/**
 * Visual Studio v9.0 — Engine 100% 2D Editorial de Personagens & Rigging Contínuo
 *
 * Arquitetura v9.0 (ZERO WebGL / ZERO Three.js / ZERO .GLB/.VRM):
 * - Ilustrações vetoriais 2D de alta sofisticação (curvas Bézier contínuas, sombras suaves, follow-through em cabelo/capa/gravata,
 *   rastreamento ocular + piscar natural, solver IK de 2 ossos e 6 visemas fonéticos PT-BR para Lip-Sync real com Edge TTS).
 * - Dois enquadramentos nativos:
 *   1) 'full-body-rig': Corpo inteiro articulado com membros Bézier contínuos para caminhar, pular, apontar e encenar.
 *   2) 'editorial-bust': Enquadramento Busto Editorial (estilo Kurzgesagt/Vox) com rosto grande, mãos expressivas e lip-sync nítido.
 * - Suporte complementar a 'ultrarealistic-photo-rig' (PNG cutout 2.5D) e 'ultrarealistic-video-avatar' (MP4 sincronizado).
 *
 * Sistema Dual-Color v9.0:
 * - CORES FIÉIS IMUTÁVEIS: tom de pele, cabelo, sobrancelhas, olhos, boca, pelagem do mascote e calças neutras NUNCA mudam com a marca.
 * - ATRIBUTOS VARIÁVEIS DA MARCA: blazer, camiseta, moletom, gravata, cachecol, capa, anel LED do headset, visor do robô e
 *   detalhes de uniforme herdam automaticamente a Marca Ativa Global (com fallback prata/cinza neutro quando sem marca).
 * - SLOT DE LOGOMARCA (`brandLogoUrl`): crachá / broche / emblema no peito com a logomarca oficial da marca ativa!
 */
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  buildContinuousLimbSvg,
  followThroughWave,
  hexToRgba,
  renderBrandLogoSlotSvg,
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  shadeHex,
  type BrandColorInput,
} from '@/lib/studio-2d';
import type { StudioAssetScope } from './objects';

export type LipSyncViseme = 'sil' | 'aa' | 'ih' | 'ou' | 'ee' | 'oh';

/** Mantemos aliases legados no union para compatibilidade retroativa com documentos Firestore antigos */
export type CharacterRenderMode =
  | '2d-vector-rig'
  | 'ultrarealistic-photo-rig'
  | 'ultrarealistic-video-avatar'
  | '3d-procedural-rig'
  | '3d-avatar-gltf'
  | '3d-vrm-avatar';

export type CharacterFraming = 'full-body-rig' | 'editorial-bust';
export type CharacterRealismTier = 'flat-2d' | 'cartoon' | 'stylized-3d' | 'ultrarealistic';
export type CharacterMotionBehavior = 'static' | 'animated';

export type CharacterArchetype =
  | 'narrator-pro'
  | 'executive-host'
  | 'robot-ai-assistant'
  | 'cartoon-creator'
  | 'detective-noir'
  | 'astronaut-explorer'
  | 'teacher-mentor'
  | 'cyber-hacker'
  | 'creative-designer'
  | 'fox-mascot'
  | 'minimal-mascot'
  // Aliases legados
  | 'humanoid-flat'
  | 'robot-cute'
  | 'narrator-silhouette'
  | 'mascot-3d';

export type CharacterActionKind =
  | 'idle-breathe'
  | 'walk-cycle'
  | 'run-cycle'
  | 'talk-gesture'
  | 'wave-hand'
  | 'point-to-target'
  | 'sit-typing'
  | 'jump-celebrate'
  | 'think-chin'
  | 'present-board';

export type CharacterExpression =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'focused'
  | 'surprised'
  | 'serious';

export type CharacterAccessory =
  | 'none'
  | 'glasses'
  | 'headphones'
  | 'hat'
  | 'cape'
  | 'microphone';

export interface CharacterBlueprint {
  id: string;
  name: string;
  category?: string;
  description?: string;
  tags?: string[];
  archetype: CharacterArchetype;
  renderMode?: CharacterRenderMode;
  framing?: CharacterFraming;
  realismTier?: CharacterRealismTier;
  motionBehavior?: CharacterMotionBehavior;
  defaultAction?: CharacterActionKind;
  /** Cor padrão do uniforme/roupa quando nenhuma marca global está ativa (fallback neutro prata/cinza) */
  primaryColor?: string;
  /** Cor padrão de destaque do acessório/gravata/visor quando sem marca global */
  accentColor?: string;
  /** COR FIEL IMUTÁVEL: tom de pele (ou chassi metálico do robô / pelagem da raposa) */
  skinColor?: string;
  /** COR FIEL IMUTÁVEL: cor natural do cabelo / pelos */
  hairColor?: string;
  accessory?: CharacterAccessory;
  expression?: CharacterExpression;
  /** Escopo do ativo na Biblioteca de Mídia: global da plataforma ou exclusivo da marca */
  scope?: StudioAssetScope;
  brandId?: string | null;
  /** URL de foto/cutout PNG para 'ultrarealistic-photo-rig' */
  mediaUrl?: string;
  /** URL de vídeo para 'ultrarealistic-video-avatar' */
  videoUrl?: string;
  /** Crédito/origem opcional */
  sourceCredit?: string;
  /** Prompt de IA para gerar variações sob demanda */
  aiPrompt?: string;
}

export interface RigPoseAngles {
  rootX: number;
  rootY: number;
  torsoTilt: number;
  headTilt: number;
  eyeBlink: number; // 0 = aberto, 1 = fechado
  mouthOpen: number; // 0..1 para lip-sync
  leftUpperArmDeg: number;
  leftForearmDeg: number;
  rightUpperArmDeg: number;
  rightForearmDeg: number;
  leftThighDeg: number;
  leftShinDeg: number;
  rightThighDeg: number;
  rightShinDeg: number;
  // Campos legados
  leftArmDeg: number;
  rightArmDeg: number;
  leftLegDeg: number;
  rightLegDeg: number;
}

export const BUILTIN_PROCEDURAL_CHARACTERS: CharacterBlueprint[] = [
  {
    id: 'char-narrator-pro',
    name: 'Apresentador Editorial (2D)',
    category: 'Apresentadores & Negócios',
    description:
      'Narrador universal com pele e cabelo fiéis, blazer e gravata na cor da marca ativa, crachá com logomarca e lip-sync PT-BR.',
    tags: ['narrador', 'apresentador', 'explicador', 'generico', '2d', 'editorial'],
    archetype: 'narrator-pro',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#E8BC9A',
    hairColor: '#261C18',
    accessory: 'microphone',
    expression: 'happy',
  },
  {
    id: 'char-executive-host',
    name: 'Apresentadora Executiva (2D)',
    category: 'Apresentadores & Negócios',
    description:
      'Host versátil de cabelo longo com movimento fluido, pele natural fiel, terninho e broche com logomarca na cor da marca.',
    tags: ['apresentadora', 'executiva', 'host', 'generico', '2d'],
    archetype: 'executive-host',
    renderMode: '2d-vector-rig',
    framing: 'editorial-bust',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#D9A585',
    hairColor: '#241914',
    accessory: 'none',
    expression: 'happy',
  },
  {
    id: 'char-cartoon-creator',
    name: 'Criador de Conteúdo & Reels (2D)',
    category: 'Criadores & Educação',
    description:
      'Personagem jovem e dinâmico com moletom, headphones com LED na cor da marca e gestos expressivos para Reels e Shorts.',
    tags: ['criador', 'cartoon', 'reels', 'shorts', 'generico', '2d'],
    archetype: 'cartoon-creator',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'wave-hand',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#F4F4F5',
    skinColor: '#E5B492',
    hairColor: '#2B1F17',
    accessory: 'headphones',
    expression: 'excited',
  },
  {
    id: 'char-robot-ai',
    name: 'Assistente Robô de IA (2D)',
    category: 'Tecnologia & Mascotes',
    description:
      'Robô editorial com chassi metálico fiel, visor de olhos expressivos, detalhes e emblema frontal na cor + logo da marca.',
    tags: ['robo', 'ia', 'assistente', 'tech', 'generico', '2d'],
    archetype: 'robot-ai-assistant',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#D4D6DC',
    hairColor: '#27272A',
    accessory: 'none',
    expression: 'excited',
  },
  {
    id: 'char-teacher-mentor',
    name: 'Mentor & Professor Didático (2D)',
    category: 'Criadores & Educação',
    description:
      'Personagem educativo com óculos, cabelo grisalho fiel, blazer na cor da marca e braço com IK para apontar gráficos e quadros.',
    tags: ['professor', 'mentor', 'aula', 'tutorial', 'generico', '2d'],
    archetype: 'teacher-mentor',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'point-to-target',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#E2B492',
    hairColor: '#6B6864',
    accessory: 'glasses',
    expression: 'focused',
  },
  {
    id: 'char-cyber-hacker',
    name: 'Especialista Tech / Dev (2D)',
    category: 'Tecnologia & Mascotes',
    description:
      'Engenheiro de software com jaqueta tech e headset iluminado na paleta da marca — ideal para demos de apps, IA e SaaS.',
    tags: ['dev', 'codigo', 'tech', 'saas', 'generico', '2d'],
    archetype: 'cyber-hacker',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'sit-typing',
    scope: 'global',
    primaryColor: '#3F3F46',
    accentColor: '#E4E4E7',
    skinColor: '#D4A180',
    hairColor: '#17171B',
    accessory: 'headphones',
    expression: 'focused',
  },
  {
    id: 'char-creative-designer',
    name: 'Diretora Criativa / Storytelling (2D)',
    category: 'Criadores & Educação',
    description:
      'Personagem contemporânea com óculos redondos, suéter editorial na cor da marca e postura expressiva para histórias e design.',
    tags: ['designer', 'criativa', 'storytelling', 'generico', '2d'],
    archetype: 'creative-designer',
    renderMode: '2d-vector-rig',
    framing: 'editorial-bust',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'present-board',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#C68B67',
    hairColor: '#1E1612',
    accessory: 'glasses',
    expression: 'happy',
  },
  {
    id: 'char-detective-noir',
    name: 'Investigador Documentário (2D)',
    category: 'Histórias & Documentários',
    description:
      'Personagem narrativo de chapéu fedora e sobretudo com lapela na cor da marca — perfeito para documentários, investigações e curtas.',
    tags: ['documentario', 'noir', 'detetive', 'historia', 'curta', '2d'],
    archetype: 'detective-noir',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'think-chin',
    scope: 'global',
    primaryColor: '#3F3F46',
    accentColor: '#D4D4D8',
    skinColor: '#DFB699',
    hairColor: '#1A1715',
    accessory: 'hat',
    expression: 'serious',
  },
  {
    id: 'char-astronaut-3d',
    name: 'Explorador Espacial (2D)',
    category: 'Histórias & Documentários',
    description:
      'Astronauta em traje branco-prata fiel com capacete reflexivo + faixas, visor e emblema oficial da marca no peito.',
    tags: ['astronauta', 'espaco', 'ciencia', 'aventura', '2d'],
    archetype: 'astronaut-explorer',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'walk-cycle',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#E8BC9A',
    hairColor: '#25252A',
    accessory: 'none',
    expression: 'focused',
  },
  {
    id: 'char-fox-mascot',
    name: 'Mascote Raposa Editorial (2D)',
    category: 'Tecnologia & Mascotes',
    description:
      'Mascote carismático com pelagem natural fiel (laranja e creme imutáveis) vestindo cachecol e medalha na cor + logo da marca.',
    tags: ['mascote', 'raposa', 'desenho', 'historia', 'infantil', '2d'],
    archetype: 'fox-mascot',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'jump-celebrate',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#F4F4F5',
    skinColor: '#DF732D',
    hairColor: '#9C4212',
    accessory: 'none',
    expression: 'happy',
  },
  {
    id: 'char-minimal-mascot-3d',
    name: 'Mascote Estúdio com Capa (2D)',
    category: 'Tecnologia & Mascotes',
    description:
      'Mascote geométrico universal com capa fluida animada e brasão oficial da marca — veste qualquer nicho em segundos.',
    tags: ['mascote', 'heroi', 'capa', 'marca', 'generico', '2d'],
    archetype: 'minimal-mascot',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'present-board',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#ECEEF2',
    hairColor: '#272B33',
    accessory: 'cape',
    expression: 'happy',
  },
  {
    id: 'char-ultrareal-presenter',
    name: 'Avatar Real / Foto 2.5D ou Vídeo',
    category: 'Ultra-Realista & Real',
    description:
      'Personagem humano real ou avatar IA em PNG recortado (respiração 2.5D) ou vídeo MP4 sincronizado com crachá da marca.',
    tags: ['ultrarealista', 'avatar', 'real', 'humano', 'video'],
    archetype: 'narrator-pro',
    renderMode: 'ultrarealistic-photo-rig',
    framing: 'editorial-bust',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#E2B394',
    hairColor: '#1E1A18',
    accessory: 'none',
    expression: 'neutral',
    aiPrompt:
      'Studio portrait of a charismatic creative presenter wearing tailored blazer, crisp studio lighting, transparent PNG cutout',
  },
];

const LEGACY_CHARACTER_ALIASES: Record<string, string> = {
  'char-xbot-cyber': 'char-robot-ai',
  'char-soldier-doc': 'char-detective-noir',
  'char-michelle-host': 'char-executive-host',
  'char-vrm-anime-avatar': 'char-creative-designer',
  'char-3d-avatar-gltf': 'char-robot-ai',
};

export function getProceduralCharacterById(id: string): CharacterBlueprint | undefined {
  const direct = BUILTIN_PROCEDURAL_CHARACTERS.find((c) => c.id === id);
  if (direct) return direct;
  const alias = LEGACY_CHARACTER_ALIASES[id];
  if (alias) {
    return BUILTIN_PROCEDURAL_CHARACTERS.find((c) => c.id === alias);
  }
  return undefined;
}

/**
 * Solver Analítico IK de 2 Ossos (Lei dos Cossenos) — direciona ombro e cotovelo para um ponto alvo exato.
 */
export function solveTwoBoneIK(
  shoulderX: number,
  shoulderY: number,
  targetX: number,
  targetY: number,
  lenUpper: number,
  lenLower: number,
  bendDirection: 1 | -1 = 1
): { upperDeg: number; forearmDeg: number } {
  const dx = targetX - shoulderX;
  const dy = targetY - shoulderY;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(0.01, lenUpper + lenLower - 0.05);
  const minReach = Math.abs(lenUpper - lenLower) + 0.05;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosShoulder =
    (lenUpper * lenUpper + dist * dist - lenLower * lenLower) / (2 * lenUpper * dist);
  const shoulderOffset = Math.acos(Math.max(-1, Math.min(1, cosShoulder)));

  const cosElbow =
    (lenUpper * lenUpper + lenLower * lenLower - dist * dist) / (2 * lenUpper * lenLower);
  const interiorElbow = Math.acos(Math.max(-1, Math.min(1, cosElbow)));

  const upperRad = baseAngle - bendDirection * shoulderOffset;
  const forearmRad = bendDirection * (Math.PI - interiorElbow);

  return {
    upperDeg: (upperRad * 180) / Math.PI - 90,
    forearmDeg: (forearmRad * 180) / Math.PI,
  };
}

/**
 * Calcula pose completa de 14 juntas em função do clock determinístico `t`.
 */
export function poseAt(
  action: CharacterActionKind,
  t: number,
  isSpeaking = false,
  targetPoint?: { x: number; y: number }
): RigPoseAngles {
  const blinkCycle = t % 3.4;
  const eyeBlink = blinkCycle > 3.24 ? Math.sin(((blinkCycle - 3.24) / 0.16) * Math.PI) : 0;
  const mouthOpen = isSpeaking
    ? Math.max(0.08, Math.abs(Math.sin(t * 14.5) * 0.65 + Math.sin(t * 23) * 0.35))
    : 0;

  let rootX = 0;
  let rootY = Math.sin(t * 2.4) * 2.5;
  let torsoTilt = Math.sin(t * 1.4) * 1.4;
  let headTilt = followThroughWave(t, 1.8, 3.2, 0.14);
  let leftUpperArmDeg = 14 + Math.sin(t * 2.0) * 4;
  let leftForearmDeg = -18 + Math.sin(t * 2.0 + 0.5) * 5;
  let rightUpperArmDeg = -14 - Math.sin(t * 2.0) * 4;
  let rightForearmDeg = 18 - Math.sin(t * 2.0 + 0.5) * 5;
  let leftThighDeg = 3;
  let leftShinDeg = -2;
  let rightThighDeg = -3;
  let rightShinDeg = 2;

  switch (action) {
    case 'walk-cycle': {
      const w = t * 5.2;
      rootY = -Math.abs(Math.sin(w)) * 6.5;
      torsoTilt = 4.5 + Math.sin(w * 2) * 1.4;
      headTilt = followThroughWave(t, 5.2, 2.5, 0.08);
      leftThighDeg = Math.sin(w) * 28;
      leftShinDeg = Math.max(0, -Math.cos(w) * 32);
      rightThighDeg = -Math.sin(w) * 28;
      rightShinDeg = Math.max(0, Math.cos(w) * 32);
      leftUpperArmDeg = -Math.sin(w) * 26;
      leftForearmDeg = -18 - Math.max(0, Math.sin(w)) * 16;
      rightUpperArmDeg = Math.sin(w) * 26;
      rightForearmDeg = -18 - Math.max(0, -Math.sin(w)) * 16;
      break;
    }
    case 'run-cycle': {
      const r = t * 8.4;
      rootY = -Math.abs(Math.sin(r)) * 11;
      torsoTilt = 11 + Math.sin(r * 2) * 2;
      headTilt = -5 + followThroughWave(t, 8.4, 3, 0.06);
      leftThighDeg = Math.sin(r) * 42;
      leftShinDeg = Math.max(8, -Math.cos(r) * 54);
      rightThighDeg = -Math.sin(r) * 42;
      rightShinDeg = Math.max(8, Math.cos(r) * 54);
      leftUpperArmDeg = -Math.sin(r) * 44;
      leftForearmDeg = -55;
      rightUpperArmDeg = Math.sin(r) * 44;
      rightForearmDeg = -55;
      break;
    }
    case 'talk-gesture': {
      rootY = Math.sin(t * 2.8) * 2.5;
      torsoTilt = Math.sin(t * 1.8) * 2.6;
      headTilt = Math.sin(t * 3.1) * 4.5;
      leftUpperArmDeg = 28 + Math.sin(t * 4.0) * 16;
      leftForearmDeg = -68 + Math.cos(t * 4.5) * 18;
      rightUpperArmDeg = -32 - Math.cos(t * 3.7) * 18;
      rightForearmDeg = 64 - Math.sin(t * 4.1) * 16;
      break;
    }
    case 'wave-hand': {
      rootY = Math.sin(t * 3.2) * 3;
      torsoTilt = -3 + Math.sin(t * 2.2) * 2;
      headTilt = 5 + Math.sin(t * 3.2) * 3.5;
      leftUpperArmDeg = 16 + Math.sin(t * 2) * 5;
      leftForearmDeg = -22;
      rightUpperArmDeg = -132 + Math.sin(t * 7.2) * 12;
      rightForearmDeg = -24 + Math.sin(t * 7.2 - 0.35) * 24;
      break;
    }
    case 'point-to-target': {
      const tx = targetPoint?.x ?? 56;
      const ty = targetPoint?.y ?? -24;
      const ik = solveTwoBoneIK(22, -40, tx, ty, 30, 28, -1);
      torsoTilt = 4;
      headTilt = 6;
      leftUpperArmDeg = 18;
      leftForearmDeg = -28;
      rightUpperArmDeg = ik.upperDeg;
      rightForearmDeg = ik.forearmDeg;
      break;
    }
    case 'present-board': {
      const sway = Math.sin(t * 2.3) * 10;
      const ik = solveTwoBoneIK(22, -40, 56, -24 + sway, 30, 28, -1);
      torsoTilt = 3 + Math.sin(t * 1.6) * 1.8;
      headTilt = 4 + Math.sin(t * 2.3) * 3;
      leftUpperArmDeg = 24 + Math.sin(t * 2.8) * 10;
      leftForearmDeg = -62;
      rightUpperArmDeg = ik.upperDeg;
      rightForearmDeg = ik.forearmDeg;
      break;
    }
    case 'sit-typing': {
      rootY = 14;
      torsoTilt = 5;
      headTilt = 6 + Math.sin(t * 3.8) * 2.5;
      leftUpperArmDeg = 34 + Math.sin(t * 11) * 4;
      leftForearmDeg = -84 + Math.cos(t * 13) * 6;
      rightUpperArmDeg = -34 - Math.cos(t * 10) * 4;
      rightForearmDeg = 84 - Math.sin(t * 12) * 6;
      leftThighDeg = -58;
      leftShinDeg = 64;
      rightThighDeg = -52;
      rightShinDeg = 60;
      break;
    }
    case 'jump-celebrate': {
      const jump = Math.abs(Math.sin(t * 4.0));
      rootY = -jump * 24;
      torsoTilt = Math.sin(t * 4.0) * 5;
      headTilt = -4 + Math.sin(t * 5) * 4;
      leftUpperArmDeg = 135 - jump * 18;
      leftForearmDeg = 20;
      rightUpperArmDeg = -135 + jump * 18;
      rightForearmDeg = -20;
      leftThighDeg = -16 * jump;
      leftShinDeg = 26 * jump;
      rightThighDeg = 16 * jump;
      rightShinDeg = 24 * jump;
      break;
    }
    case 'think-chin': {
      rootY = Math.sin(t * 1.8) * 1.8;
      torsoTilt = -2;
      headTilt = -6 + Math.sin(t * 1.4) * 2.5;
      leftUpperArmDeg = 24;
      leftForearmDeg = -72;
      rightUpperArmDeg = -54;
      rightForearmDeg = -108 + Math.sin(t * 2.2) * 4;
      break;
    }
    case 'idle-breathe':
    default:
      break;
  }

  return {
    rootX,
    rootY,
    torsoTilt,
    headTilt,
    eyeBlink,
    mouthOpen,
    leftUpperArmDeg,
    leftForearmDeg,
    rightUpperArmDeg,
    rightForearmDeg,
    leftThighDeg,
    leftShinDeg,
    rightThighDeg,
    rightShinDeg,
    leftArmDeg: leftUpperArmDeg,
    rightArmDeg: rightUpperArmDeg,
    leftLegDeg: leftThighDeg,
    rightLegDeg: rightThighDeg,
  };
}

/**
 * Determina o visema fonético ativo: prioriza visema real vindo do Edge TTS WordBoundary;
 * se `isSpeaking` estiver ativo sem visema explícito, cicla visemas naturais PT-BR por `t`.
 */
function resolveActiveViseme(
  viseme: LipSyncViseme | undefined,
  isSpeaking: boolean,
  t: number
): LipSyncViseme {
  if (viseme) return viseme;
  if (!isSpeaking) return 'sil';
  const seq: LipSyncViseme[] = ['aa', 'ee', 'oh', 'ih', 'aa', 'ou', 'ee', 'sil'];
  const idx = Math.floor(Math.abs(t) * 7.5) % seq.length;
  return seq[idx];
}

/**
 * Renderiza os 6 Visemas Fonéticos PT-BR ilustrados em vetor 2D nítido (lábios, dentes, língua e sombra oral).
 */
function renderIllustratedVisemeMouth(
  viseme: LipSyncViseme,
  expression: CharacterExpression,
  cx: number,
  cy: number,
  isRobot: boolean,
  accentHex: string
): string {
  if (isRobot) {
    // Robô IA exibe barra equalizadora holográfica sincronizada com o visema
    const hMap: Record<LipSyncViseme, [number, number, number, number]> = {
      sil: [2, 2.5, 2.5, 2],
      aa: [5, 11, 11, 5],
      ee: [8, 6, 6, 8],
      ih: [6, 8, 8, 6],
      oh: [4, 10, 10, 4],
      ou: [3, 7, 7, 3],
    };
    const bars = hMap[viseme];
    return `
      <g data-viseme="${viseme}">
        ${bars
          .map((h, i) => {
            const bx = cx - 10.5 + i * 6;
            return `<rect x="${bx.toFixed(1)}" y="${(cy - h / 2).toFixed(1)}" width="3.8" height="${h.toFixed(1)}" rx="1.9" fill="${accentHex}"/>`;
          })
          .join('')}
      </g>
    `;
  }

  const cavity = '#45151E';
  const tongue = '#E06C75';
  const lipColor = '#8C3E44';

  switch (viseme) {
    case 'aa':
      return `
        <g data-viseme="aa">
          <path d="M ${(cx - 9.5).toFixed(1)} ${(cy - 2).toFixed(1)} Q ${cx} ${(cy - 4).toFixed(1)} ${(cx + 9.5).toFixed(1)} ${(cy - 2).toFixed(1)} C ${(cx + 9).toFixed(1)} ${(cy + 9).toFixed(1)} ${(cx - 9).toFixed(1)} ${(cy + 9).toFixed(1)} ${(cx - 9.5).toFixed(1)} ${(cy - 2).toFixed(1)} Z" fill="${cavity}" stroke="${lipColor}" stroke-width="1.2"/>
          <path d="M ${(cx - 6.5).toFixed(1)} ${(cy - 1.5).toFixed(1)} L ${(cx + 6.5).toFixed(1)} ${(cy - 1.5).toFixed(1)} L ${(cx + 5).toFixed(1)} ${(cy + 1.2).toFixed(1)} L ${(cx - 5).toFixed(1)} ${(cy + 1.2).toFixed(1)} Z" fill="#FAFAFA"/>
          <ellipse cx="${cx}" cy="${(cy + 5.2).toFixed(1)}" rx="5.2" ry="2.4" fill="${tongue}"/>
        </g>
      `;
    case 'ee':
      return `
        <g data-viseme="ee">
          <path d="M ${(cx - 11).toFixed(1)} ${(cy - 1.5).toFixed(1)} Q ${cx} ${(cy - 2.6).toFixed(1)} ${(cx + 11).toFixed(1)} ${(cy - 1.5).toFixed(1)} Q ${cx} ${(cy + 6.2).toFixed(1)} ${(cx - 11).toFixed(1)} ${(cy - 1.5).toFixed(1)} Z" fill="${cavity}" stroke="${lipColor}" stroke-width="1.2"/>
          <path d="M ${(cx - 8).toFixed(1)} ${(cy - 1).toFixed(1)} L ${(cx + 8).toFixed(1)} ${(cy - 1).toFixed(1)} L ${(cx + 6.8).toFixed(1)} ${(cy + 1.6).toFixed(1)} L ${(cx - 6.8).toFixed(1)} ${(cy + 1.6).toFixed(1)} Z" fill="#FAFAFA"/>
        </g>
      `;
    case 'ih':
      return `
        <g data-viseme="ih">
          <rect x="${(cx - 8.5).toFixed(1)}" y="${(cy - 2.2).toFixed(1)}" width="17" height="5.2" rx="2.6" fill="${cavity}" stroke="${lipColor}" stroke-width="1.1"/>
          <rect x="${(cx - 6.5).toFixed(1)}" y="${(cy - 1.5).toFixed(1)}" width="13" height="2" rx="1" fill="#FAFAFA"/>
        </g>
      `;
    case 'oh':
      return `
        <g data-viseme="oh">
          <ellipse cx="${cx}" cy="${(cy + 1.8).toFixed(1)}" rx="6.2" ry="6.8" fill="${cavity}" stroke="${lipColor}" stroke-width="1.4"/>
          <ellipse cx="${cx}" cy="${(cy + 5.4).toFixed(1)}" rx="3.4" ry="1.8" fill="${tongue}"/>
        </g>
      `;
    case 'ou':
      return `
        <g data-viseme="ou">
          <ellipse cx="${cx}" cy="${(cy + 1.5).toFixed(1)}" rx="4.2" ry="4.6" fill="${cavity}" stroke="${lipColor}" stroke-width="1.5"/>
          <ellipse cx="${cx}" cy="${(cy + 3.2).toFixed(1)}" rx="2.2" ry="1.2" fill="${tongue}"/>
        </g>
      `;
    case 'sil':
    default: {
      if (expression === 'serious' || expression === 'focused') {
        return `<path data-viseme="sil" d="M ${(cx - 7.5).toFixed(1)} ${(cy + 1).toFixed(1)} Q ${cx} ${(cy + 0.5).toFixed(1)} ${(cx + 7.5).toFixed(1)} ${(cy + 1).toFixed(1)}" fill="none" stroke="${lipColor}" stroke-width="2.2" stroke-linecap="round"/>`;
      }
      if (expression === 'surprised') {
        return `<ellipse data-viseme="sil" cx="${cx}" cy="${(cy + 1.5).toFixed(1)}" rx="4.5" ry="5.2" fill="${cavity}" stroke="${lipColor}" stroke-width="1.3"/>`;
      }
      return `<path data-viseme="sil" d="M ${(cx - 8.5).toFixed(1)} ${(cy - 0.5).toFixed(1)} Q ${cx} ${(cy + 5.8).toFixed(1)} ${(cx + 8.5).toFixed(1)} ${(cy - 0.5).toFixed(1)}" fill="none" stroke="${lipColor}" stroke-width="2.3" stroke-linecap="round"/>`;
    }
  }
}

/**
 * Renderizador 2D Editorial de Alta Sofisticação para Personagens (Dual-Color + Logo + 6 Visemas + 27 Estilos).
 */
export function renderCharacter2DSvg(
  bp: CharacterBlueprint,
  rawT = 0,
  action: CharacterActionKind = bp.defaultAction ?? 'idle-breathe',
  isSpeaking = false,
  targetPoint?: { x: number; y: number },
  brandPalette?: BrandColorInput | null,
  brandLogoUrl?: string | null,
  activeStyle?: VisualStyleRecord | null,
  viseme?: LipSyncViseme
): string {
  const brand = resolveDualBrandTokens(
    brandPalette,
    bp.primaryColor || '#52525B',
    bp.accentColor || '#E4E4E7',
    brandLogoUrl
  );
  const style = resolveStudio2DStyleProfile(activeStyle);
  const t = style.quantizeTime(rawT);
  const uid = sanitizeSvgId(`chr-${bp.id}`);
  const pose = poseAt(action, t, isSpeaking, targetPoint);
  const activeViseme = resolveActiveViseme(viseme, isSpeaking, t);
  const expression = bp.expression ?? 'happy';
  const framing = bp.framing ?? 'full-body-rig';

  const isRobot = bp.archetype === 'robot-ai-assistant' || bp.archetype === 'robot-cute';
  const isFox = bp.archetype === 'fox-mascot';
  const isAstronaut = bp.archetype === 'astronaut-explorer';
  const isFemaleHair =
    bp.archetype === 'executive-host' || bp.archetype === 'creative-designer';
  const isMascot = bp.archetype === 'minimal-mascot' || bp.archetype === 'mascot-3d';

  // CANAL 1 — CORES FIÉIS IMUTÁVEIS (pele, cabelo, calças neutras, pelagem, metal do robô)
  const skinBase = bp.skinColor || (isRobot ? '#D4D6DC' : isFox ? '#DF732D' : '#E5B897');
  const skinLight = shadeHex(skinBase, 14);
  const skinShadow = shadeHex(skinBase, -16);
  const hairBase = bp.hairColor || '#261D18';
  const hairHighlight = shadeHex(hairBase, 18);
  const pantsColor = isAstronaut ? '#D4D6DC' : isRobot ? '#4B505C' : '#23262E';
  const shoeColor = '#14161D';
  const outlineCol = style.inkStrokeColor;
  const outlineW = Math.min(3.2, Math.max(0.7, style.inkStrokeWidth));
  const glowAttr = style.neonGlow ? `filter="url(#${uid}-glow)"` : '';
  const artFilter = style.getArtGroupFilterAttr(uid);
  const subjectShadow = style.getSubjectShadowAttr(uid);
  const safeFont = style.fontDisplay.replace(/"/g, "'");

  let scopedSvgStyle = `#${uid}-art text { font-family: ${safeFont}, system-ui, sans-serif; }`;
  if (style.archetype === 'comic-hq') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: #09090B; stroke-width: 2.8px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'crayon-boil') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: #9A3412; stroke-width: 2.3px; stroke-dasharray: 8 2 4 1.5; stroke-linecap: round; }`;
  } else if (style.archetype === 'felt-wool') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: #9D174D; stroke-width: 2.1px; stroke-dasharray: 4.5 3.2; stroke-linecap: round; }`;
  } else if (style.archetype === 'rubber-hose-1930') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: #1C1917; stroke-width: 3px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'neon-cyber') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: ${style.stylePrimary}; stroke-width: 1.7px; }`;
  } else if (style.archetype === 'lcd-gameboy') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: #0F380F; stroke-width: 2.4px; }`;
  } else if (style.archetype === 'pixel-retro') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: ${style.inkStrokeColor}; stroke-width: 1.7px; }`;
  }

  // Movimentos secundários (follow-through)
  const hairSway = followThroughWave(t, 2.4, 3.2, 0.14);
  const capeSway = followThroughWave(t, 3.0, 8.5, 0.16);
  const tieSway = followThroughWave(t, 2.8, 3.4, 0.12);

  // Rastreamento ocular suave
  const lookX = targetPoint
    ? Math.max(-2.6, Math.min(2.6, (targetPoint.x / 60) * 2.4))
    : Math.sin(t * 0.9) * 1.4;
  const lookY = targetPoint
    ? Math.max(-1.8, Math.min(1.8, (targetPoint.y / 60) * 1.6))
    : Math.cos(t * 0.7) * 0.6;

  // Pernas contínuas em Bézier (apenas para full-body-rig)
  const leftLeg = buildContinuousLimbSvg({
    sx: 108,
    sy: 194,
    upperLen: 36,
    lowerLen: 36,
    upperDeg: pose.leftThighDeg,
    lowerDeg: pose.leftShinDeg,
    strokeWidth: 16,
    upperColor: pantsColor,
    lowerColor: shadeHex(pantsColor, -6),
    cuffColor: shoeColor,
    outlineColor: outlineCol,
    outlineWidth: outlineW * 0.7,
  });
  const rightLeg = buildContinuousLimbSvg({
    sx: 132,
    sy: 194,
    upperLen: 36,
    lowerLen: 36,
    upperDeg: pose.rightThighDeg,
    lowerDeg: pose.rightShinDeg,
    strokeWidth: 16,
    upperColor: pantsColor,
    lowerColor: shadeHex(pantsColor, -6),
    cuffColor: shoeColor,
    outlineColor: outlineCol,
    outlineWidth: outlineW * 0.7,
  });

  // Braços contínuos em Bézier (cor da roupa = marca ativa; mãos = pele fiel!)
  const sleeveColor = isAstronaut ? '#E5E7EB' : isFox ? skinBase : brand.primary;
  const sleeveLower = isAstronaut ? '#D4D6DC' : isFox ? skinShadow : brand.primaryDark;
  const leftArm = buildContinuousLimbSvg({
    sx: 90,
    sy: 136,
    upperLen: 29,
    lowerLen: 26,
    upperDeg: pose.leftUpperArmDeg,
    lowerDeg: pose.leftForearmDeg,
    strokeWidth: 13.5,
    upperColor: sleeveColor,
    lowerColor: sleeveLower,
    cuffColor: isRobot ? brand.accent : skinBase,
    outlineColor: outlineCol,
    outlineWidth: outlineW * 0.65,
  });
  const rightArm = buildContinuousLimbSvg({
    sx: 150,
    sy: 136,
    upperLen: 29,
    lowerLen: 26,
    upperDeg: pose.rightUpperArmDeg,
    lowerDeg: pose.rightForearmDeg,
    strokeWidth: 13.5,
    upperColor: sleeveColor,
    lowerColor: sleeveLower,
    cuffColor: isRobot ? brand.accent : skinBase,
    outlineColor: outlineCol,
    outlineWidth: outlineW * 0.65,
  });

  // Capa traseira animada (se acessório === 'cape')
  const capeSvg =
    bp.accessory === 'cape'
      ? `<path d="M 88 128 C 72 164 ${(62 + capeSway).toFixed(1)} 214 ${(74 + capeSway * 1.2).toFixed(1)} 240 L ${(166 + capeSway * 0.8).toFixed(1)} 240 C ${(178 + capeSway * 0.6).toFixed(1)} 210 168 164 152 128 Z" fill="url(#${uid}-accent-grad)" stroke="${outlineCol}" stroke-width="${outlineW * 0.8}" opacity="0.92"/>`
      : '';

  // Cabelo traseiro longo (apresentadora / diretora criativa)
  const backHairSvg = isFemaleHair
    ? `<path d="M 86 78 C 76 106 ${(78 + hairSway).toFixed(1)} 132 ${(86 + hairSway).toFixed(1)} 148 L ${(154 + hairSway * 0.8).toFixed(1)} 148 C ${(162 + hairSway * 0.8).toFixed(1)} 132 164 106 154 78 Z" fill="${hairBase}" stroke="${outlineCol}" stroke-width="${outlineW * 0.7}"/>`
    : '';

  // Crachá / Emblema oficial da logomarca no peito
  const chestLogo = renderBrandLogoSlotSvg({
    uid,
    logoUrl: brand.logoUrl,
    x: isRobot || isAstronaut || isMascot ? 105 : 126,
    y: isRobot || isAstronaut || isMascot ? 148 : 144,
    width: isRobot || isAstronaut || isMascot ? 30 : 21,
    height: isRobot || isAstronaut || isMascot ? 18 : 14,
    rx: 4,
    bgColor: 'rgba(12,14,20,0.86)',
    borderColor: brand.accent,
    accentColor: brand.accent,
    onAccent: brand.onAccent,
    fallbackText: 'PRO',
  });

  // Torso customizado por arquétipo (Cores da Marca nas roupas + Detalhes fiéis)
  let torsoSvg = '';
  if (isRobot) {
    torsoSvg = `
      <rect x="88" y="124" width="64" height="72" rx="18" fill="url(#${uid}-metal)" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <rect x="96" y="132" width="48" height="44" rx="10" fill="#131620" stroke="${brand.primary}" stroke-width="2"/>
      <rect x="98" y="182" width="44" height="8" rx="4" fill="${brand.primary}"/>
      ${chestLogo}
    `;
  } else if (isAstronaut) {
    torsoSvg = `
      <!-- Mochila vital -->
      <rect x="78" y="124" width="84" height="62" rx="14" fill="#A1A1AA" stroke="${outlineCol}" stroke-width="${outlineW * 0.7}"/>
      <!-- Traje branco fiel -->
      <rect x="88" y="124" width="64" height="74" rx="18" fill="#F1F3F6" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <!-- Faixas e cinto na cor da marca -->
      <rect x="88" y="176" width="64" height="12" rx="4" fill="${brand.primary}"/>
      <rect x="112" y="174" width="16" height="16" rx="4" fill="${brand.accent}"/>
      <line x1="94" y1="134" x2="146" y2="134" stroke="${brand.primary}" stroke-width="4" stroke-linecap="round"/>
      ${chestLogo}
    `;
  } else if (isFox) {
    torsoSvg = `
      <!-- Corpo raposa pelagem fiel + cachecol na cor da marca -->
      <path d="M 92 128 C 90 156 90 182 96 196 L 144 196 C 150 182 150 156 148 128 Z" fill="${skinBase}" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <ellipse cx="120" cy="166" rx="18" ry="26" fill="#FBF5EC"/>
      <!-- Cachecol da marca com ponta animada -->
      <rect x="88" y="122" width="64" height="16" rx="8" fill="url(#${uid}-brand-grad)" stroke="${outlineCol}" stroke-width="${outlineW * 0.7}"/>
      <path d="M 132 134 L ${(146 + tieSway).toFixed(1)} 172 L ${(132 + tieSway).toFixed(1)} 176 L 122 136 Z" fill="${brand.accent}"/>
      ${chestLogo}
    `;
  } else {
    // Humanos editoriais & mascote (roupa na cor da marca + camisa interna limpa)
    torsoSvg = `
      <path d="M 88 130 Q 120 120 152 130 L 148 196 Q 120 202 92 196 Z" fill="url(#${uid}-brand-grad)" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <!-- Camisa / gola interna -->
      <polygon points="107,125 133,125 120,162" fill="#F8FAFC"/>
      ${
        bp.archetype === 'narrator-pro' || bp.archetype === 'detective-noir'
          ? `<!-- Gravata animada com follow-through na cor de destaque -->
             <polygon points="117,132 123,132 ${(125 + tieSway * 0.5).toFixed(1)},168 ${(120 + tieSway * 0.6).toFixed(1)},176 ${(115 + tieSway * 0.5).toFixed(1)},168" fill="${brand.accent}"/>`
          : `<!-- Lapela/zíper clean -->
             <line x1="120" y1="142" x2="120" y2="194" stroke="${hexToRgba(brand.onPrimary, 0.25)}" stroke-width="2"/>`
      }
      <!-- Lapelas do blazer -->
      <path d="M 106 125 L 118 158 L 100 148 Z" fill="${brand.primaryDark}" opacity="0.72"/>
      <path d="M 134 125 L 122 158 L 140 148 Z" fill="${brand.primaryDark}" opacity="0.72"/>
      ${chestLogo}
    `;
  }

  // Cabeça + Rosto Expressivo + 6 Visemas PT-BR
  const eyeScaleY = Math.max(0.1, 1 - pose.eyeBlink * 0.92);
  const browTilt =
    expression === 'serious' ? 5 : expression === 'surprised' || expression === 'excited' ? -4 : 0;

  let headInnerSvg = '';
  if (isRobot) {
    headInnerSvg = `
      <!-- Antena com pulso na cor da marca -->
      <line x1="120" y1="42" x2="120" y2="54" stroke="${brand.primary}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="120" cy="38" r="6" fill="${brand.accent}" ${glowAttr}/>
      <!-- Cabeça metálica fiel -->
      <rect x="86" y="54" width="68" height="58" rx="20" fill="url(#${uid}-metal)" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <!-- Orelhas robóticas na cor da marca -->
      <rect x="78" y="72" width="9" height="22" rx="4" fill="${brand.primary}"/>
      <rect x="153" y="72" width="9" height="22" rx="4" fill="${brand.primary}"/>
      <!-- Visor LED escuro -->
      <rect x="94" y="64" width="52" height="38" rx="12" fill="#0C101A" stroke="${brand.primary}" stroke-width="1.8"/>
      <!-- Olhos holográficos -->
      <g transform="translate(${(109 + lookX).toFixed(1)}, ${(79 + lookY).toFixed(1)}) scale(1, ${eyeScaleY.toFixed(2)})">
        <ellipse cx="0" cy="0" rx="5.2" ry="6" fill="${brand.accent}" ${glowAttr}/>
        <circle cx="-1.5" cy="-2" r="1.6" fill="#FFFFFF"/>
      </g>
      <g transform="translate(${(131 + lookX).toFixed(1)}, ${(79 + lookY).toFixed(1)}) scale(1, ${eyeScaleY.toFixed(2)})">
        <ellipse cx="0" cy="0" rx="5.2" ry="6" fill="${brand.accent}" ${glowAttr}/>
        <circle cx="-1.5" cy="-2" r="1.6" fill="#FFFFFF"/>
      </g>
      ${renderIllustratedVisemeMouth(activeViseme, expression, 120, 93, true, brand.accent)}
    `;
  } else if (isFox) {
    headInnerSvg = `
      <!-- Orelhas pontudas fiéis -->
      <polygon points="88,68 78,34 108,54" fill="${skinBase}" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <polygon points="89,61 84,42 102,54" fill="#FBF5EC"/>
      <polygon points="152,68 162,34 132,54" fill="${skinBase}" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <polygon points="151,61 156,42 138,54" fill="#FBF5EC"/>
      <!-- Cabeça raposa natural -->
      <ellipse cx="120" cy="84" rx="33" ry="30" fill="${skinBase}" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <!-- Bochechas creme fiéis -->
      <path d="M 88 86 Q 104 78 120 96 Q 136 78 152 86 Q 146 112 120 114 Q 94 112 88 86 Z" fill="#FBF5EC"/>
      <!-- Olhos expressivos -->
      <g transform="translate(${(107 + lookX).toFixed(1)}, ${(80 + lookY).toFixed(1)}) scale(1, ${eyeScaleY.toFixed(2)})">
        <circle cx="0" cy="0" r="4.8" fill="#18181B"/>
        <circle cx="-1.4" cy="-1.6" r="1.7" fill="#FFFFFF"/>
      </g>
      <g transform="translate(${(133 + lookX).toFixed(1)}, ${(80 + lookY).toFixed(1)}) scale(1, ${eyeScaleY.toFixed(2)})">
        <circle cx="0" cy="0" r="4.8" fill="#18181B"/>
        <circle cx="-1.4" cy="-1.6" r="1.7" fill="#FFFFFF"/>
      </g>
      <!-- Focinho -->
      <ellipse cx="120" cy="91" rx="4.5" ry="3.2" fill="#18181B"/>
      ${renderIllustratedVisemeMouth(activeViseme, expression, 120, 101, false, brand.accent)}
    `;
  } else {
    // Cabeça humana editorial (pele e cabelo 100% fiéis)
    headInnerSvg = `
      <!-- Orelhas fiéis -->
      <circle cx="88" cy="86" r="7" fill="${skinShadow}"/>
      <circle cx="152" cy="86" r="7" fill="${skinShadow}"/>
      <!-- Cabeça com sombreamento suave 3 camadas -->
      <rect x="90" y="50" width="60" height="68" rx="28" fill="url(#${uid}-skin)" stroke="${outlineCol}" stroke-width="${outlineW}"/>
      <!-- Rubor sutil nas bochechas -->
      <ellipse cx="101" cy="94" rx="5.5" ry="3" fill="#E87A7A" opacity="0.22"/>
      <ellipse cx="139" cy="94" rx="5.5" ry="3" fill="#E87A7A" opacity="0.22"/>
      <!-- Nariz editorial suave -->
      <path d="M 120 82 L 118 91 Q 120 93 122 91" fill="none" stroke="${skinShadow}" stroke-width="1.8" stroke-linecap="round"/>
      <!-- Sobrancelhas fiéis -->
      <path d="M 100 ${(73 + browTilt * 0.4).toFixed(1)} Q 108 ${(70 - browTilt * 0.3).toFixed(1)} 115 ${(73 + browTilt * 0.3).toFixed(1)}" fill="none" stroke="${hairBase}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M 125 ${(73 + browTilt * 0.3).toFixed(1)} Q 132 ${(70 - browTilt * 0.3).toFixed(1)} 140 ${(73 + browTilt * 0.4).toFixed(1)}" fill="none" stroke="${hairBase}" stroke-width="2.6" stroke-linecap="round"/>
      <!-- Olhos com brilho + pupil tracking -->
      <g transform="translate(108, 82) scale(1, ${eyeScaleY.toFixed(2)})">
        <ellipse cx="0" cy="0" rx="5.5" ry="5.8" fill="#FFFFFF"/>
        <circle cx="${lookX.toFixed(1)}" cy="${lookY.toFixed(1)}" r="3.4" fill="#18181B"/>
        <circle cx="${(lookX - 1.2).toFixed(1)}" cy="${(lookY - 1.4).toFixed(1)}" r="1.3" fill="#FFFFFF"/>
      </g>
      <g transform="translate(132, 82) scale(1, ${eyeScaleY.toFixed(1)})">
        <ellipse cx="0" cy="0" rx="5.5" ry="5.8" fill="#FFFFFF"/>
        <circle cx="${lookX.toFixed(1)}" cy="${lookY.toFixed(1)}" r="3.4" fill="#18181B"/>
        <circle cx="${(lookX - 1.2).toFixed(1)}" cy="${(lookY - 1.4).toFixed(1)}" r="1.3" fill="#FFFFFF"/>
      </g>
      <!-- Boca 6 Visemas PT-BR -->
      ${renderIllustratedVisemeMouth(activeViseme, expression, 120, 102, false, brand.accent)}
      <!-- Cabelo frontal fiel com brilho -->
      ${
        isAstronaut
          ? `<!-- Capacete espacial translúcido -->
             <circle cx="120" cy="84" r="39" fill="rgba(220,235,255,0.12)" stroke="${brand.accent}" stroke-width="3.2"/>
             <path d="M 94 64 Q 108 50 128 54" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="3.5" stroke-linecap="round"/>`
          : isMascot
            ? `<path d="M 92 66 Q 120 44 148 66" fill="none" stroke="${brand.accent}" stroke-width="5" stroke-linecap="round"/>`
            : `<path d="M 88 76 C 86 48 106 42 122 43 C 142 44 154 54 152 76 C 146 64 134 58 118 60 C 102 62 94 68 88 76 Z" fill="${hairBase}" stroke="${outlineCol}" stroke-width="${outlineW * 0.6}"/>
               <path d="M 102 52 Q 118 46 134 52" fill="none" stroke="${hairHighlight}" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>`
      }
      <!-- Acessórios (herdam cor de destaque da marca onde apropriado) -->
      ${
        bp.accessory === 'glasses'
          ? `<g stroke="#18181B" stroke-width="2.2" fill="rgba(255,255,255,0.14)">
               <rect x="97" y="75" width="20" height="14" rx="5"/>
               <rect x="123" y="75" width="20" height="14" rx="5"/>
               <line x1="117" y1="82" x2="123" y2="82"/>
             </g>`
          : ''
      }
      ${
        bp.accessory === 'headphones'
          ? `<g>
               <path d="M 84 82 C 84 44 156 44 156 82" fill="none" stroke="${brand.primary}" stroke-width="5.5" stroke-linecap="round"/>
               <rect x="78" y="74" width="11" height="24" rx="5.5" fill="#18181B" stroke="${brand.accent}" stroke-width="2"/>
               <rect x="151" y="74" width="11" height="24" rx="5.5" fill="#18181B" stroke="${brand.accent}" stroke-width="2"/>
             </g>`
          : ''
      }
      ${
        bp.accessory === 'hat'
          ? `<g>
               <ellipse cx="120" cy="54" rx="44" ry="8" fill="#1F222A" stroke="${outlineCol}" stroke-width="1.2"/>
               <path d="M 94 54 L 100 32 Q 120 28 140 32 L 146 54 Z" fill="#272A34" stroke="${outlineCol}" stroke-width="1.2"/>
               <rect x="96" y="47" width="48" height="6" rx="2" fill="${brand.primary}"/>
             </g>`
          : ''
      }
      ${
        bp.accessory === 'microphone'
          ? `<g>
               <path d="M 152 88 Q 146 106 130 105" fill="none" stroke="#27272A" stroke-width="2.2" stroke-linecap="round"/>
               <circle cx="128" cy="105" r="3.4" fill="${brand.accent}"/>
             </g>`
          : ''
      }
    `;
  }

  // Enquadramento Busto Editorial vs Corpo Inteiro
  const viewBox = framing === 'editorial-bust' ? '20 22 200 186' : '0 10 240 286';
  const showLegs = framing === 'full-body-rig';

  return `<svg viewBox="${viewBox}" width="100%" height="100%" shape-rendering="${style.shapeRendering}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <style>${scopedSvgStyle}</style>
      ${style.buildSvgDefs(uid, brand.accent, t)}
      <linearGradient id="${uid}-brand-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${brand.primaryLight}"/>
        <stop offset="${style.hardCelShading ? '52%' : '100%'}" stop-color="${brand.primary}"/>
        <stop offset="${style.hardCelShading ? '53%' : '100%'}" stop-color="${brand.primaryDark}"/>
      </linearGradient>
      <linearGradient id="${uid}-accent-grad" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="${brand.accent}"/>
        <stop offset="100%" stop-color="${brand.primary}"/>
      </linearGradient>
      <linearGradient id="${uid}-skin" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="${skinLight}"/>
        <stop offset="${style.hardCelShading ? '58%' : '100%'}" stop-color="${skinBase}"/>
        <stop offset="${style.hardCelShading ? '59%' : '100%'}" stop-color="${skinShadow}"/>
      </linearGradient>
      <linearGradient id="${uid}-metal" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#E4E6EC"/>
        <stop offset="55%" stop-color="#9CA1AE"/>
        <stop offset="100%" stop-color="#4B505C"/>
      </linearGradient>
    </defs>

    <!-- Sombra de contato no chão (full-body) -->
    ${showLegs ? `<ellipse cx="120" cy="276" rx="${(44 - Math.abs(pose.rootY) * 0.45).toFixed(1)}" ry="8.5" fill="rgba(0,0,0,0.42)"/>` : ''}

    <g id="${uid}-art" ${artFilter}>
      <g transform="translate(${pose.rootX.toFixed(1)}, ${pose.rootY.toFixed(1)})" ${subjectShadow}>
        ${capeSvg}
        ${showLegs ? `${leftLeg.markup}${rightLeg.markup}` : ''}

        <g transform="rotate(${pose.torsoTilt.toFixed(1)} 120 186)">
          ${backHairSvg}
          ${leftArm.markup}
          ${torsoSvg}
          <!-- Pescoço fiel -->
          <rect x="112" y="110" width="16" height="20" rx="6" fill="${skinShadow}"/>
          ${rightArm.markup}

          <!-- Cabeça articulada com follow-through -->
          <g transform="rotate(${pose.headTilt.toFixed(1)} 120 116)">
            ${headInnerSvg}
          </g>
        </g>
      </g>
    </g>

    ${style.buildOverlayMarkup(uid, 240, 296, t)}
  </svg>`;
}

export function formatCompactCharactersForPrompt(
  items: CharacterBlueprint[] = BUILTIN_PROCEDURAL_CHARACTERS
): string {
  return items
    .map(
      (c) =>
        `- ${c.id} (2D Dual-Color | ${c.framing || 'full-body-rig'} | ação padrão: ${c.defaultAction || 'idle-breathe'}): ${c.name} — ${c.description || ''}`
    )
    .join('\n');
}
