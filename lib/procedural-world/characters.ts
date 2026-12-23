/**
 * Visual Studio v11.0 — Engine 100% 2D Editorial de Personagens & Rigging Contínuo
 *
 * Arquitetura v13.0 (Polimórfica 2D/2.5D + Cinema 3D + IA Realista · ZERO logomarca automática):
 * - Ilustrações vetoriais 2D de alta sofisticação (curvas Bézier contínuas, sombras suaves, follow-through em cabelo/capa/gravata,
 *   rastreamento ocular + piscar natural, solver IK de 2 ossos e 6 visemas fonéticos PT-BR para Lip-Sync real com Edge TTS).
 * - Dois enquadramentos nativos:
 *   1) 'full-body-rig': Corpo inteiro articulado com membros Bézier contínuos para caminhar, pular, apontar e encenar.
 *   2) 'editorial-bust': Enquadramento Busto Editorial (estilo Kurzgesagt/Vox) com rosto grande, mãos expressivas e lip-sync nítido.
 * - Suporte complementar a 'ultrarealistic-photo-rig' (PNG cutout 2.5D) e 'ultrarealistic-video-avatar' (MP4 sincronizado).
 *
 * Sistema Dual-Color v11.0:
 * - CORES FIÉIS IMUTÁVEIS: tom de pele, cabelo, sobrancelhas, olhos, boca, pelagem do mascote e calças neutras NUNCA mudam com a marca.
 * - ATRIBUTOS VARIÁVEIS DA MARCA: blazer, camiseta, moletom, gravata, cachecol, capa, anel LED do headset, visor do robô e
 *   detalhes de uniforme herdam automaticamente a Marca Ativa Global (com fallback prata/cinza neutro quando sem marca).
 */
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  buildContinuousLimbSvg,
  followThroughWave,
  hexToRgba,
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  shadeHex,
  type BrandColorInput,
} from '@/lib/studio-2d';
import type { StudioAssetScope } from './objects';
import type { SceneLightContext } from './environment-pipeline';
import {
  isStudioBespokeArchetype,
  renderStudioBespokeCharacterSvg,
} from './studio-characters-2d';

export type LipSyncViseme = 'sil' | 'aa' | 'ih' | 'ou' | 'ee' | 'oh';

/** Mantemos aliases legados no union para compatibilidade retroativa com documentos Firestore antigos */
export type CharacterRenderMode =
  | '2d-vector-rig'
  | 'studio-svg-2d'
  | 'cutout-puppet-25d'
  | 'rive-state-machine'
  | 'ultrarealistic-photo-rig'
  | 'ultrarealistic-video-avatar'
  | '3d-procedural-rig'
  | '3d-avatar-gltf'
  | '3d-vrm-avatar';

export interface CharacterPuppetParts {
  headUrl?: string;
  torsoUrl?: string;
  leftArmUrl?: string;
  rightArmUrl?: string;
  leftLegUrl?: string;
  rightLegUrl?: string;
  eyesClosedUrl?: string;
  accessoryUrl?: string;
  mouthVisemes?: Partial<Record<LipSyncViseme, string>>;
}

export interface CharacterRiveConfig {
  srcUrl?: string;
  artboardName?: string;
  stateMachineName?: string;
  actionInputName?: string;
  speakingInputName?: string;
  visemeInputName?: string;
}

export type CharacterFraming = 'full-body-rig' | 'editorial-bust';
export type CharacterRealismTier = 'flat-2d' | 'cartoon' | 'stylized-3d' | 'ultrarealistic';
export type CharacterMotionBehavior = 'static' | 'animated';

export type CharacterArchetype =
  | 'cat-mascot'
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
  | 'stick-explainer'
  | 'blob-agent'
  | 'shadow-artisan'
  | 'micro-clapper-play'
  | 'vt-director-chibi'
  | 'vt-robot-camera'
  | 'vt-fox-creator'
  | 'vt-clapper-play'
  // Aliases legados
  | 'humanoid-flat'
  | 'robot-cute'
  | 'narrator-silhouette'
  | 'mascot-3d';

export type CharacterProportionPreset = 'editorial' | 'chibi' | 'tall-anime' | 'plush';

export interface CharacterMicroTraits {
  /** Escala da cabeça (0.80 a 1.35) */
  headScale?: number;
  /** Largura dos ombros/tronco (0.80 a 1.30) */
  shoulderWidth?: number;
  /** Escala dos olhos (0.75 a 1.45) */
  eyeScale?: number;
  /** Multiplicador da espessura de traço/contorno (0.50 a 2.00) */
  outlineWeight?: number;
  /** Predefinição anatômica de proporção */
  proportionPreset?: CharacterProportionPreset;
}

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
  /** Personagens 2D são camadas com fundo 100% transparente sobrepostas sem background em cenas/vídeos (padrão: true) */
  transparentBackground?: boolean;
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
  /** Micro-atributos numéricos e anatômicos editáveis v11.1 */
  traits?: CharacterMicroTraits;
  /** Escopo do ativo na Biblioteca de Mídia: global da plataforma ou exclusivo da marca */
  scope?: StudioAssetScope;
  brandId?: string | null;
  /** Marca este personagem como Oficial Obrigatório da marca (prioridade máxima em todos os vídeos da marca) */
  isOfficialBrandCharacter?: boolean;
  /** Peças transparentes por camada para o motor 'cutout-puppet-25d' (Live2D / Spine) */
  puppetParts?: CharacterPuppetParts;
  /** Configuração de arquivo .riv e State Machine para o motor 'rive-state-machine' */
  riveConfig?: CharacterRiveConfig;
  /** URL de foto/cutout PNG para 'ultrarealistic-photo-rig' */
  mediaUrl?: string;
  /** URL de vídeo para 'ultrarealistic-video-avatar' */
  videoUrl?: string;
  /** Crédito/origem opcional */
  sourceCredit?: string;
  /** Prompt de IA para gerar variações sob demanda */
  aiPrompt?: string;
  /** Cues de SFX / áudio de passos/gestos editáveis na Super Timeline do ADM (v12.0) */
  audioCues?: Array<{
    sfxAssetId: string;
    sfxRole?: string;
    offsetSec: number;
    maxDurationSec?: number;
    vol?: number;
    label?: string;
  }>;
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
    id: 'char-cat-mascot',
    name: 'Gato Curioso (Mascote 2D)',
    category: 'Mascotes & Fictícios',
    description:
      'Gato mascote carismático com orelhas pontudas, listras, bigodes, rabo animado com follow-through e coleira na cor da marca — se transforma radicalmente nos 33 estilos.',
    tags: ['gato', 'cat', 'mascote', '2d', 'animacao', 'estilos'],
    archetype: 'cat-mascot',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    skinColor: '#E88A3E',
    hairColor: '#B85A1E',
    accessory: 'none',
    expression: 'excited',
    traits: { headScale: 1.06, shoulderWidth: 1, eyeScale: 1.15, outlineWeight: 1, proportionPreset: 'editorial' },
  },
  {
    id: 'char-narrator-pro',
    name: 'Apresentador Editorial',
    category: 'Apresentadores & Negócios',
    description:
      'Narrador universal com pele e cabelo fiéis, blazer e gravata na cor da marca ativa e lip-sync PT-BR com 6 visemas.',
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
    name: 'Apresentadora Executiva',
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
    name: 'Criador de Conteúdo & Reels',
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
    name: 'Assistente Robô de IA',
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
    name: 'Mentor & Professor Didático',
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
    name: 'Especialista Tech / Dev',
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
    name: 'Diretora Criativa / Storytelling',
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
    name: 'Investigador Documentário',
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
    name: 'Explorador Espacial',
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
    name: 'Mascote Raposa Editorial',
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
    name: 'Mascote Estúdio com Capa',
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
  {
    id: 'char-stick-explainer',
    name: 'Explicador Stick-Figure',
    category: 'Explicador & Aula',
    description:
      'Personagem de linha limpa e expressiva com braços contínuos Bézier, ideal para quadros brancos, aulas rápidas e explicadores virais.',
    tags: ['stick', 'whiteboard', 'explicador', 'aula', 'minimal', '2d'],
    archetype: 'stick-explainer',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'present-board',
    scope: 'global',
    primaryColor: '#2563EB',
    accentColor: '#1E293B',
    skinColor: '#FAF8F5',
    hairColor: '#1E293B',
    accessory: 'none',
    expression: 'happy',
    traits: { headScale: 1.08, shoulderWidth: 0.84, eyeScale: 1.15, outlineWeight: 1.2, proportionPreset: 'editorial' },
  },
  {
    id: 'char-blob-agent',
    name: 'Agente Blob Simulação',
    category: 'Dados & Mascotes',
    description:
      'Mascote minimalista de simulação com squash-and-stretch elástico e expressão nítida — perfeito para explicadores de dados, mercado e sistemas.',
    tags: ['blob', 'simulacao', 'dados', 'mascote', 'economia', '2d'],
    archetype: 'blob-agent',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'jump-celebrate',
    scope: 'global',
    primaryColor: '#10B981',
    accentColor: '#F4F4F5',
    skinColor: '#E2E8F0',
    hairColor: '#0F172A',
    accessory: 'none',
    expression: 'excited',
    traits: { headScale: 1.24, shoulderWidth: 1.1, eyeScale: 1.25, outlineWeight: 1.1, proportionPreset: 'chibi' },
  },
  {
    id: 'char-shadow-artisan',
    name: 'Artesão Teatro de Sombras',
    category: 'Histórias & Documentários',
    description:
      'Silhueta articulada estilizada com contorno retroiluminado e detalhes na cor da marca para fábulas, histórias de origem e curtas dramáticos.',
    tags: ['sombra', 'fabula', 'historia', 'teatro', 'silhueta', '2d'],
    archetype: 'shadow-artisan',
    renderMode: '2d-vector-rig',
    framing: 'full-body-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    scope: 'global',
    primaryColor: '#F59E0B',
    accentColor: '#FEF3C7',
    skinColor: '#1C1917',
    hairColor: '#0C0A09',
    accessory: 'cape',
    expression: 'focused',
    traits: { headScale: 0.96, shoulderWidth: 0.95, eyeScale: 0.95, outlineWeight: 1.35, proportionPreset: 'tall-anime' },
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
  // Piscada em 4 estágios (open -> half -> shut -> half, ~1.75s, receita cartoon-3d-short)
  const blinkCycle = t % 1.75;
  let eyeBlink = 0;
  if (blinkCycle > 1.59) {
    const bpStage = (blinkCycle - 1.59) / 0.16;
    eyeBlink = bpStage < 0.25 ? 0.48 : bpStage < 0.65 ? 1.0 : 0.45;
  }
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
      const w = t * 5.4;
      rootY = -Math.abs(Math.sin(w)) * 8.5;
      torsoTilt = 3.8 + Math.sin(w * 2) * 1.8;
      headTilt = followThroughWave(t, 5.4, 2.8, 0.08);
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
 * Renderiza os olhos de forma ESTRUTURAL por estilo (Pie-Cut 1930, Botão de Feltro, Anel Neon,
 * Pixel Quadrado, Holograma, Blueprint CAD, FLIR Térmico, Matrix ASCII, Anime Expressivo, Clay 3D).
 */
function renderStyleEyePair(opts: {
  cxL: number;
  cxR: number;
  cy: number;
  lookX: number;
  lookY: number;
  eyeScaleY: number;
  eyeScale: number;
  geometryMode: string;
  accentHex: string;
  isAnimal?: boolean;
}): string {
  const { cxL, cxR, cy, lookX, lookY, eyeScaleY, eyeScale, geometryMode, accentHex, isAnimal } = opts;
  const s = Math.max(0.7, Math.min(1.5, eyeScale));

  const drawOne = (cx: number) => {
    const tf = `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${s.toFixed(2)}, ${(s * eyeScaleY).toFixed(2)})`;

    if (geometryMode === 'rubber-hose') {
      // Olhos clássicos 1930 "Pie-Cut" (oval preto com fatia triangular recortada!)
      return `<g transform="${tf}">
        <ellipse cx="0" cy="0" rx="5.4" ry="7.6" fill="#14110E"/>
        <polygon points="0,0 7,-4 7,3" fill="#F5EBD6"/>
      </g>`;
    }

    if (geometryMode === 'felt-plush') {
      // Olhos de botão costurados com linha em X!
      return `<g transform="${tf}">
        <circle cx="0" cy="0" r="5.6" fill="#1F1722" stroke="#FCE7F3" stroke-width="1"/>
        <line x1="-2.2" y1="-2.2" x2="2.2" y2="2.2" stroke="#F9A8D4" stroke-width="1.3" stroke-linecap="round"/>
        <line x1="2.2" y1="-2.2" x2="-2.2" y2="2.2" stroke="#F9A8D4" stroke-width="1.3" stroke-linecap="round"/>
      </g>`;
    }

    if (geometryMode === 'neon-wireframe') {
      // Olhos em anel neon brilhante (igual ao gato neon do vídeo de referência!)
      return `<g transform="${tf}">
        <circle cx="0" cy="0" r="6.2" fill="#090314" stroke="#00F0FF" stroke-width="2.2"/>
        <circle cx="${(lookX * 0.7).toFixed(1)}" cy="${(lookY * 0.7).toFixed(1)}" r="2.6" fill="#FFE600"/>
        <circle cx="${(lookX * 0.7 - 1.2).toFixed(1)}" cy="${(lookY * 0.7 - 1.4).toFixed(1)}" r="1.1" fill="#FFFFFF"/>
      </g>`;
    }

    if (geometryMode === 'hologram-mesh') {
      return `<g transform="${tf}">
        <circle cx="0" cy="0" r="5.8" fill="rgba(34,243,255,0.22)" stroke="#67E8F9" stroke-width="1.8"/>
        <circle cx="${(lookX * 0.7).toFixed(1)}" cy="${(lookY * 0.7).toFixed(1)}" r="2.4" fill="#ECFEFF"/>
      </g>`;
    }

    if (geometryMode === 'blueprint-cad') {
      return `<g transform="${tf}">
        <circle cx="0" cy="0" r="5.6" fill="#0A3573" stroke="#E8F4FF" stroke-width="1.5"/>
        <line x1="-3.5" y1="0" x2="3.5" y2="0" stroke="#93C5FD" stroke-width="0.9"/>
        <line x1="0" y1="-3.5" x2="0" y2="3.5" stroke="#93C5FD" stroke-width="0.9"/>
        <circle cx="${(lookX * 0.6).toFixed(1)}" cy="${(lookY * 0.6).toFixed(1)}" r="1.8" fill="#E8F4FF"/>
      </g>`;
    }

    if (geometryMode === 'thermal-ir') {
      return `<g transform="${tf}">
        <ellipse cx="0" cy="0" rx="5.2" ry="5.6" fill="#FFFFFF" opacity="0.95"/>
        <circle cx="${(lookX * 0.6).toFixed(1)}" cy="${(lookY * 0.6).toFixed(1)}" r="2.4" fill="#FF7A00"/>
      </g>`;
    }

    if (geometryMode === 'matrix-ascii') {
      return `<g transform="${tf}">
        <rect x="-5" y="-5" width="10" height="10" fill="#010A03" stroke="#00FF41" stroke-width="1.6"/>
        <rect x="${(lookX * 0.6 - 2.2).toFixed(1)}" y="${(lookY * 0.6 - 2.2).toFixed(1)}" width="4.4" height="4.4" fill="#86EFAC"/>
      </g>`;
    }

    if (geometryMode === 'sand-silhouette') {
      return `<g transform="${tf}">
        <ellipse cx="0" cy="0" rx="4.8" ry="5.2" fill="#FEF3C7"/>
        <circle cx="${(lookX * 0.5).toFixed(1)}" cy="${(lookY * 0.5).toFixed(1)}" r="2.2" fill="#3B1A06"/>
      </g>`;
    }

    if (geometryMode === 'comic-cel') {
      // Olhos grandes expressivos estilo Anime / Comic com brilho duplo
      return `<g transform="${tf}">
        <ellipse cx="0" cy="0" rx="6.6" ry="7.2" fill="#FFFFFF" stroke="#09090B" stroke-width="2.1"/>
        <path d="M -6.8 -3.5 Q 0 -8.2 6.8 -3.5" fill="none" stroke="#09090B" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="${lookX.toFixed(1)}" cy="${lookY.toFixed(1)}" r="3.6" fill="${isAnimal ? '#14532D' : '#18181B'}"/>
        <circle cx="${(lookX - 1.6).toFixed(1)}" cy="${(lookY - 2).toFixed(1)}" r="1.8" fill="#FFFFFF"/>
        <circle cx="${(lookX + 1.5).toFixed(1)}" cy="${(lookY + 1.5).toFixed(1)}" r="0.9" fill="#FFFFFF"/>
      </g>`;
    }

    if (geometryMode === 'clay-sculpt') {
      // Olhos brilhantes de bolinha de massinha/esmalte 3D sem traço preto!
      return `<g transform="${tf}">
        <circle cx="0" cy="0" r="6.2" fill="#FFFDF8"/>
        <circle cx="${lookX.toFixed(1)}" cy="${lookY.toFixed(1)}" r="4.1" fill="${isAnimal ? '#2D5A27' : '#1E1B18'}"/>
        <circle cx="${(lookX - 1.5).toFixed(1)}" cy="${(lookY - 1.8).toFixed(1)}" r="1.9" fill="#FFFFFF"/>
        <circle cx="${(lookX + 1.4).toFixed(1)}" cy="${(lookY + 1.3).toFixed(1)}" r="0.9" fill="rgba(255,255,255,0.7)"/>
      </g>`;
    }

    if (geometryMode === 'paper-cutout') {
      return `<g transform="${tf}">
        <circle cx="0" cy="0" r="6" fill="#FFFDF7" stroke="rgba(92,64,36,0.22)" stroke-width="0.8"/>
        <circle cx="${lookX.toFixed(1)}" cy="${lookY.toFixed(1)}" r="3.7" fill="${isAnimal ? '#3D7A47' : '#261C18'}"/>
        <circle cx="${(lookX - 1.3).toFixed(1)}" cy="${(lookY - 1.5).toFixed(1)}" r="1.5" fill="#FFFFFF"/>
      </g>`;
    }

    // Editorial / padrão / aquarela / crayon
    return `<g transform="${tf}">
      <ellipse cx="0" cy="0" rx="${isAnimal ? '5.6' : '5.5'}" ry="${isAnimal ? '6.1' : '5.8'}" fill="#FFFFFF" stroke="${geometryMode === 'watercolor-wash' ? '#5C402D' : 'none'}" stroke-width="1"/>
      <circle cx="${lookX.toFixed(1)}" cy="${lookY.toFixed(1)}" r="${isAnimal ? '3.5' : '3.4'}" fill="${isAnimal ? '#2B5B35' : '#18181B'}"/>
      <circle cx="${(lookX - 1.2).toFixed(1)}" cy="${(lookY - 1.4).toFixed(1)}" r="1.35" fill="#FFFFFF"/>
    </g>`;
  };

  // Suprime aviso lint se accentHex não usado diretamente em todos os branches
  void accentHex;
  return `${drawOne(cxL)}${drawOne(cxR)}`;
}

/**
 * Renderiza boca estilizada preservando 100% dos 6 visemas PT-BR distintos em qualquer estilo.
 */
function renderStyledVisemeMouth(
  viseme: LipSyncViseme,
  expression: CharacterExpression,
  cx: number,
  cy: number,
  isRobot: boolean,
  accentHex: string,
  geometryMode: string
): string {
  if (
    geometryMode === 'neon-wireframe' ||
    geometryMode === 'hologram-mesh' ||
    geometryMode === 'blueprint-cad' ||
    geometryMode === 'matrix-ascii'
  ) {
    const stroke =
      geometryMode === 'neon-wireframe'
        ? '#00F0FF'
        : geometryMode === 'hologram-mesh'
          ? '#67E8F9'
          : geometryMode === 'blueprint-cad'
            ? '#E8F4FF'
            : '#00FF41';
    const fill =
      geometryMode === 'neon-wireframe'
        ? 'rgba(0,240,255,0.22)'
        : geometryMode === 'hologram-mesh'
          ? 'rgba(34,243,255,0.26)'
          : geometryMode === 'blueprint-cad'
            ? 'rgba(232,244,255,0.18)'
            : 'rgba(0,255,65,0.24)';
    switch (viseme) {
      case 'aa':
        return `<ellipse data-viseme="aa" cx="${cx}" cy="${cy + 2}" rx="8.5" ry="6.2" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      case 'ee':
        return `<rect data-viseme="ee" x="${cx - 10}" y="${cy - 1}" width="20" height="5.5" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      case 'ih':
        return `<rect data-viseme="ih" x="${cx - 7.5}" y="${cy - 1}" width="15" height="3.8" rx="1.8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
      case 'oh':
        return `<circle data-viseme="oh" cx="${cx}" cy="${cy + 2}" r="5.6" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      case 'ou':
        return `<circle data-viseme="ou" cx="${cx}" cy="${cy + 1.5}" r="3.6" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`;
      case 'sil':
      default:
        return `<path data-viseme="sil" d="M ${cx - 8} ${cy} Q ${cx} ${cy + 5} ${cx + 8} ${cy}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
    }
  }
  return renderIllustratedVisemeMouth(viseme, expression, cx, cy, isRobot, accentHex);
}

/**
 * CONSTRUTOR ESTRUTURAL A — Pixel Art / 8-Bit / Arcade / Green LCD Game Boy
 * Constrói o personagem REALMENTE em blocos retangulares em grade pixelada (`crispEdges`)!
 */
function renderPixelGridCharacterSvg(opts: {
  uid: string;
  bp: CharacterBlueprint;
  pose: RigPoseAngles;
  activeViseme: LipSyncViseme;
  framing: CharacterFraming;
  brand: ReturnType<typeof resolveDualBrandTokens>;
  style: ReturnType<typeof resolveStudio2DStyleProfile>;
  t: number;
  skinBase: string;
  hairBase: string;
  isCat: boolean;
  isFox: boolean;
  isRobot: boolean;
  includeStageBackdrop: boolean;
  sceneLight?: SceneLightContext | null;
}): string {
  const { uid, bp, pose, activeViseme, framing, brand, style, t, skinBase, hairBase, isCat, isFox, isRobot, includeStageBackdrop, sceneLight } = opts;
  const isLcd = style.geometryMode === 'lcd-gameboy';
  const cOutline = isLcd ? '#0F380F' : '#241726';
  const cSkin = isLcd ? '#8BAC0F' : skinBase;
  const cSkinDark = isLcd ? '#306230' : shadeHex(skinBase, -18);
  const cHair = isLcd ? '#0F380F' : hairBase;
  const cOutfit = isLcd ? '#306230' : brand.primary;
  const cAccent = isLcd ? '#9BBC0F' : brand.accent;
  const cWhite = isLcd ? '#9BBC0F' : '#FAFAFA';
  const cPants = isLcd ? '#0F380F' : '#1E222B';

  const px = (x: number, y: number, w: number, h: number, fill: string) =>
    `<rect x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.round(w)}" height="${Math.round(h)}" fill="${fill}"/>`;

  const stepBounce = Math.round(pose.rootY / 3) * 3;
  const armLY = Math.round(138 + Math.sin(pose.leftUpperArmDeg * 0.04) * 14);
  const armRY = Math.round(138 + Math.sin(pose.rightUpperArmDeg * 0.04) * 14);
  const legLOff = Math.round(Math.sin(pose.leftThighDeg * 0.04) * 10);
  const legROff = Math.round(Math.sin(pose.rightThighDeg * 0.04) * 10);
  const tailWag = Math.round(Math.sin(t * 4) * 8);
  const eyeH = pose.eyeBlink > 0.5 ? 2 : 8;

  // Boca pixelada distinta para os 6 visemas PT-BR
  let pxMouth = '';
  switch (activeViseme) {
    case 'aa':
      pxMouth = `<g data-viseme="aa">${px(110, 98, 20, 12, cOutline)}${px(114, 100, 12, 4, cWhite)}</g>`;
      break;
    case 'ee':
      pxMouth = `<g data-viseme="ee">${px(108, 100, 24, 6, cOutline)}${px(110, 102, 20, 2, cWhite)}</g>`;
      break;
    case 'ih':
      pxMouth = `<g data-viseme="ih">${px(112, 100, 16, 6, cOutline)}${px(114, 102, 12, 2, cWhite)}</g>`;
      break;
    case 'oh':
      pxMouth = `<g data-viseme="oh">${px(114, 98, 12, 12, cOutline)}${px(117, 101, 6, 6, cAccent)}</g>`;
      break;
    case 'ou':
      pxMouth = `<g data-viseme="ou">${px(116, 100, 8, 8, cOutline)}</g>`;
      break;
    case 'sil':
    default:
      pxMouth = `<g data-viseme="sil">${px(112, 102, 16, 4, cOutline)}</g>`;
      break;
  }

  const animalEars =
    isCat || isFox
      ? `${px(86, 40, 16, 20, cOutline)}${px(90, 44, 10, 14, cSkin)}${px(92, 48, 6, 8, cWhite)}
         ${px(138, 40, 16, 20, cOutline)}${px(140, 44, 10, 14, cSkin)}${px(142, 48, 6, 8, cWhite)}`
      : isRobot
        ? `${px(116, 34, 8, 18, cOutline)}${px(114, 28, 12, 10, cAccent)}`
        : `${px(84, 44, 72, 18, cHair)}${px(90, 38, 60, 10, cHair)}${px(84, 58, 10, 16, cHair)}${px(146, 58, 10, 16, cHair)}`;

  const catTail =
    isCat || isFox
      ? `${px(150, 178, 16, 10, cOutline)}${px(152, 180, 12, 6, cSkin)}
         ${px(162, 162 + tailWag, 12, 22, cOutline)}${px(164, 164 + tailWag, 8, 18, cSkin)}
         ${px(168, 148 + tailWag, 12, 18, cOutline)}${px(170, 150 + tailWag, 8, 14, cWhite)}`
      : '';

  const showLegs = framing === 'full-body-rig';
  const viewBox = framing === 'editorial-bust' ? '20 22 200 186' : '0 10 240 286';

  return `<svg viewBox="${viewBox}" width="100%" height="100%" shape-rendering="crispEdges" data-geometry-mode="${style.geometryMode}" data-scene-light-mood="${sceneLight?.mood || 'auto'}" data-transparent-overlay="${includeStageBackdrop ? 'false' : 'true'}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      ${style.buildSvgDefs(uid, brand.accent, t)}
    </defs>
    ${includeStageBackdrop ? style.buildStageBackdropMarkup(uid, 240, 296, t) : ''}
    ${showLegs ? px(76 + Math.round((sceneLight?.shadowOffsetX ?? 0) * 0.4), 272, 88, 10, isLcd ? '#306230' : hexToRgba(sceneLight?.shadowColor || '#3B324C', 0.45)) : ''}
    <g id="${uid}-art" transform="translate(0, ${stepBounce})" ${style.getArtGroupFilterAttr(uid)}>
      ${catTail}
      <!-- Pernas em blocos pixelados -->
      ${
        showLegs
          ? `${px(96, 198 + legLOff, 20, 62, cOutline)}${px(100, 200 + legLOff, 12, 48, cPants)}${px(94, 250 + legLOff, 22, 12, cOutline)}
             ${px(124, 198 + legROff, 20, 62, cOutline)}${px(128, 200 + legROff, 12, 48, cPants)}${px(124, 250 + legROff, 22, 12, cOutline)}`
          : ''
      }
      <!-- Braços em blocos pixelados -->
      ${px(68, armLY, 22, 52, cOutline)}${px(72, armLY + 4, 14, 34, isCat || isFox ? cSkin : cOutfit)}${px(72, armLY + 38, 14, 10, cSkin)}
      ${px(150, armRY, 22, 52, cOutline)}${px(154, armRY + 4, 14, 34, isCat || isFox ? cSkin : cOutfit)}${px(154, armRY + 38, 14, 10, cSkin)}
      <!-- Torso em bloco pixelado -->
      ${px(86, 124, 68, 76, cOutline)}
      ${px(90, 128, 60, 68, isCat || isFox ? cSkin : cOutfit)}
      ${px(90, 128, 10, 68, isCat || isFox ? cSkinDark : shadeHex(cOutfit, -18))}
      ${isCat || isFox ? `${px(104, 146, 32, 44, cWhite)}${px(90, 126, 60, 12, cOutfit)}${px(114, 134, 12, 12, cAccent)}` : `${px(108, 128, 24, 22, cWhite)}${px(116, 134, 8, 38, cAccent)}`}
      <!-- Pescoço -->
      ${px(110, 114, 20, 12, cSkinDark)}
      <!-- Cabeça pixelada -->
      ${animalEars}
      ${px(86, 52, 68, 66, cOutline)}
      ${px(90, 56, 60, 58, cSkin)}
      ${px(90, 56, 8, 58, cSkinDark)}
      ${isCat ? `${px(110, 58, 4, 12, cHair)}${px(118, 56, 4, 14, cHair)}${px(126, 58, 4, 12, cHair)}` : ''}
      <!-- Olhos pixelados -->
      ${px(100, 76, 12, eyeH, cWhite)}${px(104, 78, 6, Math.max(2, eyeH - 2), cOutline)}
      ${px(128, 76, 12, eyeH, cWhite)}${px(132, 78, 6, Math.max(2, eyeH - 2), cOutline)}
      ${isCat || isFox ? px(116, 90, 8, 6, cOutline) : ''}
      ${pxMouth}
      ${bp.accessory === 'glasses' ? `${px(94, 72, 24, 16, 'none')}<rect x="96" y="72" width="20" height="16" fill="none" stroke="${cOutline}" stroke-width="4"/><rect x="124" y="72" width="20" height="16" fill="none" stroke="${cOutline}" stroke-width="4"/>${px(116, 78, 8, 4, cOutline)}` : ''}
    </g>
    ${includeStageBackdrop ? style.buildOverlayMarkup(uid, 240, 296, t) : ''}
  </svg>`;
}

/**
 * CONSTRUTOR ESTRUTURAL B — Toy Bricks (Minifigure ABS com pino no topo, torso trapezoidal e mãos em garra C!)
 */
function renderToyBrickCharacterSvg(opts: {
  uid: string;
  bp: CharacterBlueprint;
  pose: RigPoseAngles;
  activeViseme: LipSyncViseme;
  framing: CharacterFraming;
  brand: ReturnType<typeof resolveDualBrandTokens>;
  style: ReturnType<typeof resolveStudio2DStyleProfile>;
  t: number;
  skinBase: string;
  hairBase: string;
  isCat: boolean;
  isFox: boolean;
  includeStageBackdrop: boolean;
  sceneLight?: SceneLightContext | null;
}): string {
  const { uid, pose, activeViseme, framing, brand, style, t, skinBase, hairBase, isCat, isFox, includeStageBackdrop, sceneLight } = opts;
  const headFill = isCat || isFox ? skinBase : '#FACC15';
  const showLegs = framing === 'full-body-rig';
  const viewBox = framing === 'editorial-bust' ? '20 22 200 186' : '0 10 240 286';
  const lArmRot = (pose.leftUpperArmDeg * 0.5).toFixed(1);
  const rArmRot = (pose.rightUpperArmDeg * 0.5).toFixed(1);

  return `<svg viewBox="${viewBox}" width="100%" height="100%" data-geometry-mode="toy-brick" data-scene-light-mood="${sceneLight?.mood || 'auto'}" data-transparent-overlay="${includeStageBackdrop ? 'false' : 'true'}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      ${style.buildSvgDefs(uid, brand.accent, t)}
      <linearGradient id="${uid}-abs-head" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${shadeHex(headFill, 20)}"/>
        <stop offset="50%" stop-color="${headFill}"/>
        <stop offset="100%" stop-color="${shadeHex(headFill, -22)}"/>
      </linearGradient>
      <linearGradient id="${uid}-abs-body" x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0%" stop-color="${brand.primaryLight}"/>
        <stop offset="55%" stop-color="${brand.primary}"/>
        <stop offset="100%" stop-color="${brand.primaryDark}"/>
      </linearGradient>
    </defs>
    ${includeStageBackdrop ? style.buildStageBackdropMarkup(uid, 240, 296, t) : ''}
    ${showLegs ? `<ellipse cx="${(120 + (sceneLight?.shadowOffsetX ?? 0) * 0.45).toFixed(1)}" cy="276" rx="44" ry="8" fill="${hexToRgba(sceneLight?.shadowColor || '#3B324C', 0.42)}"/>` : ''}
    <g id="${uid}-art" transform="translate(${pose.rootX.toFixed(1)}, ${pose.rootY.toFixed(1)})" ${style.getSubjectShadowAttr(uid)}>
      ${
        showLegs
          ? `<!-- Pernas retangulares de bloco ABS -->
             <rect x="92" y="198" width="56" height="14" rx="3" fill="#1E293B" stroke="#0F172A" stroke-width="2.4"/>
             <rect x="94" y="210" width="23" height="58" rx="3" fill="#1E293B" stroke="#0F172A" stroke-width="2.4"/>
             <rect x="123" y="210" width="23" height="58" rx="3" fill="#1E293B" stroke="#0F172A" stroke-width="2.4"/>
             <rect x="98" y="216" width="5" height="40" rx="2" fill="rgba(255,255,255,0.22)"/>
             <rect x="127" y="216" width="5" height="40" rx="2" fill="rgba(255,255,255,0.22)"/>`
          : ''
      }
      <!-- Braço esquerdo + Mão garra C -->
      <g transform="rotate(${lArmRot} 86 138)">
        <path d="M 88 134 L 70 144 L 64 182 L 78 184 L 84 152 Z" fill="url(#${uid}-abs-body)" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 62 184 C 58 198 78 202 80 186" fill="none" stroke="${headFill}" stroke-width="6.5" stroke-linecap="round"/>
      </g>
      <!-- Braço direito + Mão garra C -->
      <g transform="rotate(${rArmRot} 154 138)">
        <path d="M 152 134 L 170 144 L 176 182 L 162 184 L 156 152 Z" fill="url(#${uid}-abs-body)" stroke="#0F172A" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 160 186 C 162 202 182 198 178 184" fill="none" stroke="${headFill}" stroke-width="6.5" stroke-linecap="round"/>
      </g>
      <!-- Torso trapezoidal ABS -->
      <polygon points="90,126 150,126 156,198 84,198" fill="url(#${uid}-abs-body)" stroke="#0F172A" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="96,134 104,134 100,190 92,190" fill="rgba(255,255,255,0.22)"/>
      <polygon points="116,130 124,130 127,172 120,180 113,172" fill="${brand.accent}" stroke="#0F172A" stroke-width="1.6"/>
      <!-- Pescoço cilíndrico -->
      <rect x="110" y="112" width="20" height="16" fill="${shadeHex(headFill, -18)}" stroke="#0F172A" stroke-width="2"/>
      <!-- Cabeça cilíndrica com PINO SUPERIOR ABS -->
      <g transform="rotate(${pose.headTilt.toFixed(1)} 120 112)">
        <rect x="106" y="42" width="28" height="12" rx="3" fill="url(#${uid}-abs-head)" stroke="#0F172A" stroke-width="2.4"/>
        ${isCat || isFox ? `<polygon points="94,58 88,36 108,52" fill="${headFill}" stroke="#0F172A" stroke-width="2.2"/><polygon points="146,58 152,36 132,52" fill="${headFill}" stroke="#0F172A" stroke-width="2.2"/>` : `<path d="M 90 66 Q 120 42 150 66 L 150 56 Q 120 38 90 56 Z" fill="${hairBase}" stroke="#0F172A" stroke-width="2"/>`}
        <rect x="92" y="54" width="56" height="58" rx="14" fill="url(#${uid}-abs-head)" stroke="#0F172A" stroke-width="2.6"/>
        <!-- Reflexo plástico ABS brilhante -->
        <rect x="98" y="60" width="8" height="44" rx="4" fill="rgba(255,255,255,0.34)"/>
        <!-- Olhos clássicos minifigure -->
        <circle cx="109" cy="80" r="4.4" fill="#0F172A"/>
        <circle cx="107.6" cy="78.6" r="1.4" fill="#FFFFFF"/>
        <circle cx="131" cy="80" r="4.4" fill="#0F172A"/>
        <circle cx="129.6" cy="78.6" r="1.4" fill="#FFFFFF"/>
        ${renderIllustratedVisemeMouth(activeViseme, 'happy', 120, 96, false, brand.accent)}
      </g>
    </g>
    ${includeStageBackdrop ? style.buildOverlayMarkup(uid, 240, 296, t) : ''}
  </svg>`;
}

/**
 * Renderizador 2D Estrutural v11.1 para Personagens:
 * - Substituição Semântica de Materiais em 100% das peças
 * - Troca Real de Geometria/Anatomia (Pixel-Grid, Toy Bricks, Neon Hollow, Holograma, Blueprint CAD,
 *   Câmera Térmica FLIR, Matrix ASCII, Papel Recortado com sombra por peça, Plastilina 3D sem contorno,
 *   Aquarela úmida, Rubber Hose 1930, Comic/Anime Cel, Feltro Costurado, Crayon e Areia)
 * - Micro-atributos numéricos editáveis (`traits`) + 6 Visemas PT-BR + ZERO logomarca automática.
 */
export function renderCharacter2DSvg(
  bp: CharacterBlueprint,
  rawT = 0,
  action: CharacterActionKind = bp.defaultAction ?? 'idle-breathe',
  isSpeaking = false,
  targetPoint?: { x: number; y: number },
  brandPalette?: BrandColorInput | null,
  _brandLogoUrl?: string | null,
  activeStyle?: VisualStyleRecord | null,
  viseme?: LipSyncViseme,
  includeStageBackdrop = false,
  sceneLight?: SceneLightContext | null
): string {
  // Regra v11.0: personagens globais NUNCA injetam logomarca automaticamente
  const brand = resolveDualBrandTokens(
    brandPalette,
    bp.primaryColor || '#52525B',
    bp.accentColor || '#E4E4E7',
    null
  );
  const style = resolveStudio2DStyleProfile(activeStyle);
  const t = style.quantizeTime(rawT);
  const uid = sanitizeSvgId(`chr-${bp.id}-${style.archetype}`);
  const pose = poseAt(action, t, isSpeaking, targetPoint);
  const activeViseme = resolveActiveViseme(viseme, isSpeaking, t);
  const expression = bp.expression ?? 'happy';
  const framing = bp.framing ?? 'full-body-rig';

  // Motor Vetorial 2D Nível Estúdio (Duolingo / Kurzgesagt) para arquétipos exclusivos de marca
  if (isStudioBespokeArchetype(bp.archetype)) {
    return renderStudioBespokeCharacterSvg({
      bp,
      pose,
      viseme: activeViseme,
      expression,
      framing,
      brand,
      style,
      t,
      isSpeaking,
      includeStageBackdrop,
      sceneLight,
    });
  }

  const isCat = bp.archetype === 'cat-mascot';
  const isRobot = bp.archetype === 'robot-ai-assistant' || bp.archetype === 'robot-cute';
  const isFox = bp.archetype === 'fox-mascot';
  const isClapper = bp.archetype === 'micro-clapper-play';
  const isAstronaut = bp.archetype === 'astronaut-explorer';
  const isFemaleHair =
    bp.archetype === 'executive-host' || bp.archetype === 'creative-designer';
  const isMascot = bp.archetype === 'minimal-mascot' || bp.archetype === 'mascot-3d';

  const skinBase = bp.skinColor || (isRobot ? '#D4D6DC' : isCat ? '#E88A3E' : isFox ? '#DF732D' : '#E5B897');
  const hairBase = bp.hairColor || (isCat ? '#B85A1E' : '#261D18');

  // CONSTRUTORES DE GEOMETRIA ALTERNATIVA TOTAL (Pixel-Grid / Game Boy LCD / Toy Bricks Minifigure)
  if (style.geometryMode === 'pixel-grid' || style.geometryMode === 'lcd-gameboy') {
    return renderPixelGridCharacterSvg({
      uid,
      bp,
      pose,
      activeViseme,
      framing,
      brand,
      style,
      t,
      skinBase,
      hairBase,
      isCat,
      isFox,
      isRobot,
      includeStageBackdrop,
      sceneLight,
    });
  }

  if (style.geometryMode === 'toy-brick') {
    return renderToyBrickCharacterSvg({
      uid,
      bp,
      pose,
      activeViseme,
      framing,
      brand,
      style,
      t,
      skinBase,
      hairBase,
      isCat,
      isFox,
      includeStageBackdrop,
      sceneLight,
    });
  }

  // Micro-atributos numéricos e proporções anatômicas editáveis (v11.1)
  const preset = bp.traits?.proportionPreset || 'editorial';
  const presetHead = preset === 'chibi' ? 1.18 : preset === 'plush' ? 1.12 : preset === 'tall-anime' ? 0.92 : 1;
  const presetShoulder = preset === 'plush' ? 1.14 : preset === 'chibi' ? 0.92 : 1;
  const headScale = Math.max(0.8, Math.min(1.35, (bp.traits?.headScale ?? 1) * presetHead * (style.geometryMode === 'clay-sculpt' ? 1.06 : 1)));
  const shoulderScale = Math.max(0.8, Math.min(1.3, (bp.traits?.shoulderWidth ?? 1) * presetShoulder * (style.geometryMode === 'clay-sculpt' ? 1.08 : 1)));
  const eyeScale = Math.max(0.75, Math.min(1.45, (bp.traits?.eyeScale ?? 1) * (style.geometryMode === 'comic-cel' ? 1.12 : 1)));
  const outlineScale = Math.max(0.5, Math.min(2.0, bp.traits?.outlineWeight ?? 1));

  // Resolução Semântica de Materiais (NUNCA hardcode visual ignorando o estilo!)
  const matSkin = style.resolveMaterial('skin', skinBase, uid, brand, outlineScale);
  const matHair = style.resolveMaterial('hair', hairBase, uid, brand, outlineScale);
  const matOutfit = style.resolveMaterial('outfit-primary', brand.primary, uid, brand, outlineScale);
  const matAccent = style.resolveMaterial('outfit-accent', brand.accent, uid, brand, outlineScale);
  const matPaper = style.resolveMaterial('paper', '#FBF5EC', uid, brand, outlineScale);
  const matMetal = style.resolveMaterial('metal', '#C8CDD6', uid, brand, outlineScale);
  const matPants = style.resolveMaterial('structure', isAstronaut ? '#D4D6DC' : isRobot ? '#4B505C' : '#23262E', uid, brand, outlineScale);
  const matShoe = style.resolveMaterial('ground', '#14161D', uid, brand, outlineScale);

  const skinLight = shadeHex(skinBase, 16);
  const skinShadow = shadeHex(skinBase, -18);
  const hairHighlight = shadeHex(hairBase, 20);
  const useSemanticSkinFill = matSkin.isWireframe || style.geometryMode === 'thermal-ir' || style.geometryMode === 'sand-silhouette' || style.geometryMode === 'rubber-hose';
  const skinFillExpr = useSemanticSkinFill ? matSkin.fill : `url(#${uid}-skin)`;
  const outfitFillExpr =
    matOutfit.isWireframe || style.geometryMode === 'thermal-ir' || style.geometryMode === 'sand-silhouette' || style.geometryMode === 'rubber-hose'
      ? matOutfit.fill
      : `url(#${uid}-brand-grad)`;
  const metalFillExpr =
    matMetal.isWireframe || style.geometryMode === 'thermal-ir' || style.geometryMode === 'sand-silhouette' || style.geometryMode === 'rubber-hose'
      ? matMetal.fill
      : `url(#${uid}-metal)`;

  const outlineCol = matOutfit.stroke;
  const outlineW = matOutfit.strokeWidth;
  const partShadow = style.getPartShadowAttr(uid);
  const glowAttr = style.neonGlow ? `filter="url(#${uid}-glow)"` : '';
  const artFilter = style.getArtGroupFilterAttr(uid);
  const subjectShadow = style.perPieceDropShadow ? '' : style.getSubjectShadowAttr(uid);
  const safeFont = style.fontDisplay.replace(/"/g, "'");
  const isWireStyle = matSkin.isWireframe;
  const isClay = style.geometryMode === 'clay-sculpt';
  const isRubber = style.geometryMode === 'rubber-hose';
  const isComic = style.geometryMode === 'comic-cel';
  const isWatercolor = style.geometryMode === 'watercolor-wash';
  const isTin = style.geometryMode === 'tin-vintage';

  // Integração de Luz da Cena v11.10 (receitas cartoon-3d-short: contorno plum #241726 ponderado,
  // meia-lua de sombra estilizada e rim light coerente com o ambiente)
  const lightMood = sceneLight?.mood || 'auto';
  const lightSide = sceneLight?.lightSide || 'left';
  const sceneShadowHex = sceneLight?.shadowColor || '#3B324C';
  const sceneKeyHex = sceneLight?.keyColor || '#FFF6E8';
  const sceneTintHex = sceneLight?.tintColor || sceneKeyHex;
  const sceneTintStrength = sceneLight
    ? Math.max(0, Math.min(0.32, sceneLight.tintStrength * (sceneLight.intensity || 0.72)))
    : 0;
  const sceneShadowOffsetX = sceneLight?.shadowOffsetX ?? -4;
  const usePlumWeightInk =
    !style.zeroInkOutline &&
    !isWireStyle &&
    !isClay &&
    style.geometryMode !== 'thermal-ir' &&
    style.geometryMode !== 'sand-silhouette';
  const applyPaintedCrescent =
    !isWireStyle &&
    style.geometryMode !== 'thermal-ir' &&
    style.geometryMode !== 'sand-silhouette';
  const gradCxSkin = lightSide === 'right' ? '62%' : lightSide === 'center' ? '50%' : '38%';
  const gradCxBrand = lightSide === 'right' ? '65%' : lightSide === 'center' ? '50%' : '35%';
  const shadeX1 = lightSide === 'right' ? '1' : '0';
  const shadeX2 = lightSide === 'right' ? '0' : '1';
  const plumInkDx = lightSide === 'left' ? '1.5' : lightSide === 'right' ? '-1.5' : '0.7';
  const rimLightDx = lightSide === 'left' ? '-1.4' : lightSide === 'right' ? '1.4' : '0';

  // Movimentos secundários (follow-through)
  const hairSway = followThroughWave(t, 2.4, 3.2, 0.14);
  const capeSway = followThroughWave(t, 3.0, 8.5, 0.16);
  const tieSway = followThroughWave(t, 2.8, 3.4, 0.12);
  const tailSway = followThroughWave(t, 2.6, 14, 0.18);

  const lookX = targetPoint
    ? Math.max(-2.6, Math.min(2.6, (targetPoint.x / 60) * 2.4))
    : Math.sin(t * 0.9) * 1.4;
  const lookY = targetPoint
    ? Math.max(-1.8, Math.min(1.8, (targetPoint.y / 60) * 1.6))
    : Math.cos(t * 0.7) * 0.6;

  // Pernas contínuas em Bézier com materiais semânticos + luvas/sapatos por estilo
  const legStrokeW = isClay ? 18 : isRubber ? 13 : 16;
  const legColor = isCat || isFox ? matSkin.fill : matPants.fill;
  const leftLeg = buildContinuousLimbSvg({
    sx: 108,
    sy: 194,
    upperLen: 36,
    lowerLen: 36,
    upperDeg: pose.leftThighDeg,
    lowerDeg: pose.leftShinDeg,
    strokeWidth: legStrokeW,
    upperColor: legColor,
    lowerColor: isWireStyle ? legColor : shadeHex(isCat || isFox ? skinBase : '#23262E', -8),
    cuffColor: isCat || isFox ? matPaper.fill : isRubber ? '#181410' : matShoe.fill,
    outlineColor: outlineCol,
    outlineWidth: style.zeroInkOutline ? 0 : outlineW * 0.75,
  });
  const rightLeg = buildContinuousLimbSvg({
    sx: 132,
    sy: 194,
    upperLen: 36,
    lowerLen: 36,
    upperDeg: pose.rightThighDeg,
    lowerDeg: pose.rightShinDeg,
    strokeWidth: legStrokeW,
    upperColor: legColor,
    lowerColor: isWireStyle ? legColor : shadeHex(isCat || isFox ? skinBase : '#23262E', -8),
    cuffColor: isCat || isFox ? matPaper.fill : isRubber ? '#181410' : matShoe.fill,
    outlineColor: outlineCol,
    outlineWidth: style.zeroInkOutline ? 0 : outlineW * 0.75,
  });

  // Braços contínuos em Bézier (em Rubber Hose 1930 ganham luvas brancas clássicas!)
  const armBaseCol = isAstronaut ? matPaper.fill : isCat || isFox ? matSkin.fill : matOutfit.fill;
  const armHandCol = isRubber ? '#FFFBF0' : isRobot ? matAccent.fill : isCat || isFox ? matPaper.fill : matSkin.fill;
  const armStrokeW = isClay ? 15.5 : isRubber ? 11.5 : 13.5;
  const leftArm = buildContinuousLimbSvg({
    sx: 90,
    sy: 136,
    upperLen: 29,
    lowerLen: 26,
    upperDeg: pose.leftUpperArmDeg,
    lowerDeg: pose.leftForearmDeg,
    strokeWidth: armStrokeW,
    upperColor: armBaseCol,
    lowerColor: armBaseCol,
    cuffColor: armHandCol,
    outlineColor: outlineCol,
    outlineWidth: style.zeroInkOutline ? 0 : outlineW * 0.7,
  });
  const rightArm = buildContinuousLimbSvg({
    sx: 150,
    sy: 136,
    upperLen: 29,
    lowerLen: 26,
    upperDeg: pose.rightUpperArmDeg,
    lowerDeg: pose.rightForearmDeg,
    strokeWidth: armStrokeW,
    upperColor: armBaseCol,
    lowerColor: armBaseCol,
    cuffColor: armHandCol,
    outlineColor: outlineCol,
    outlineWidth: style.zeroInkOutline ? 0 : outlineW * 0.7,
  });

  // Rabo animado para Gato e Raposa (com follow-through real!)
  const tailSvg =
    isCat || isFox
      ? `<g ${partShadow}>
           <path d="M 142 184 C 166 184 ${(178 + tailSway * 0.5).toFixed(1)} 154 ${(174 + tailSway).toFixed(1)} 124 C ${(172 + tailSway).toFixed(1)} 112 ${(182 + tailSway).toFixed(1)} 104 ${(188 + tailSway).toFixed(1)} 112" fill="none" stroke="${matSkin.stroke !== 'none' ? matSkin.stroke : matSkin.shadow}" stroke-width="${(isClay ? 15 : 14).toFixed(1)}" stroke-linecap="round"/>
           <path d="M 142 184 C 166 184 ${(178 + tailSway * 0.5).toFixed(1)} 154 ${(174 + tailSway).toFixed(1)} 124 C ${(172 + tailSway).toFixed(1)} 112 ${(182 + tailSway).toFixed(1)} 104 ${(188 + tailSway).toFixed(1)} 112" fill="none" stroke="${matSkin.isWireframe ? matSkin.fill : skinBase}" stroke-width="10.5" stroke-linecap="round"/>
           ${isWireStyle ? `<path d="M 142 184 C 166 184 ${(178 + tailSway * 0.5).toFixed(1)} 154 ${(174 + tailSway).toFixed(1)} 124" fill="none" stroke="${matSkin.stroke}" stroke-width="2" stroke-linecap="round"/>` : ''}
         </g>`
      : '';

  // Chave de corda giratória nas costas no estilo Tin Toy!
  const tinWindKey = isTin
    ? `<g transform="translate(154, 154) rotate(${((t * 90) % 360).toFixed(1)})">
         <rect x="0" y="-3" width="16" height="6" rx="2" fill="#D97706" stroke="#451A03" stroke-width="1.5"/>
         <circle cx="20" cy="-7" r="6" fill="none" stroke="#D97706" stroke-width="3"/>
         <circle cx="20" cy="7" r="6" fill="none" stroke="#D97706" stroke-width="3"/>
       </g>`
    : '';

  // Capa traseira animada
  const capeSvg =
    bp.accessory === 'cape'
      ? `<path ${partShadow} d="M 88 128 C 72 164 ${(62 + capeSway).toFixed(1)} 214 ${(74 + capeSway * 1.2).toFixed(1)} 240 L ${(166 + capeSway * 0.8).toFixed(1)} 240 C ${(178 + capeSway * 0.6).toFixed(1)} 210 168 164 152 128 Z" ${matAccent.attrs} opacity="0.92"/>`
      : '';

  // Cabelo traseiro longo
  const backHairSvg = isFemaleHair
    ? `<path ${partShadow} d="M 86 78 C 76 106 ${(78 + hairSway).toFixed(1)} 132 ${(86 + hairSway).toFixed(1)} 148 L ${(154 + hairSway * 0.8).toFixed(1)} 148 C ${(162 + hairSway * 0.8).toFixed(1)} 132 164 106 154 78 Z" ${matHair.attrs}/>`
    : '';

  // Detalhes volumétricos extras para Claymation / Comic Cel / Tin Toy + Meia-lua pintada de forma (v11.10)
  const paintedTorsoCrescent = applyPaintedCrescent
    ? `<path d="${
        lightSide === 'right'
          ? 'M 90 130 L 108 130 L 106 196 L 92 196 Z'
          : 'M 134 130 L 150 130 L 148 196 L 130 196 Z'
      }" fill="${hexToRgba(sceneShadowHex, lightMood === 'golden-hour' ? 0.3 : 0.2)}"/>`
    : '';
  const torsoExtraFx = `${paintedTorsoCrescent}${
    isClay
      ? `<ellipse cx="104" cy="144" rx="10" ry="18" fill="rgba(255,255,255,0.22)" transform="rotate(-12 104 144)"/>`
      : isComic
        ? `<path d="M 134 128 L 152 132 L 148 196 L 128 198 Z" fill="rgba(36,23,38,0.26)"/>`
        : isTin
          ? `<circle cx="96" cy="136" r="2.2" fill="#FEF3C7" stroke="#451A03" stroke-width="0.9"/><circle cx="144" cy="136" r="2.2" fill="#FEF3C7" stroke="#451A03" stroke-width="0.9"/><circle cx="96" cy="188" r="2.2" fill="#FEF3C7" stroke="#451A03" stroke-width="0.9"/><circle cx="144" cy="188" r="2.2" fill="#FEF3C7" stroke="#451A03" stroke-width="0.9"/>`
          : ''
  }`;

  // Torso estrutural semântico (ZERO logomarca automática)
  let torsoSvg = '';
  if (isRobot) {
    const corePulse = (0.55 + Math.abs(Math.sin(t * 3.4)) * 0.45).toFixed(2);
    torsoSvg = `
      <g ${partShadow}>
        <rect x="88" y="124" width="64" height="72" rx="18" fill="${metalFillExpr}" fill-opacity="${matMetal.fillOpacity}" stroke="${matMetal.stroke}" stroke-width="${matMetal.strokeWidth}" stroke-dasharray="${matMetal.strokeDasharray}"/>
        <rect x="96" y="132" width="48" height="44" rx="10" fill="${isWireStyle ? matSkin.fill : '#131620'}" stroke="${matOutfit.stroke !== 'none' ? matOutfit.stroke : brand.primary}" stroke-width="2"/>
        <circle cx="120" cy="154" r="9" fill="none" stroke="${matAccent.stroke !== 'none' ? matAccent.stroke : brand.accent}" stroke-width="2.2" opacity="${corePulse}" ${glowAttr}/>
        <circle cx="120" cy="154" r="4" fill="${matAccent.fill}" opacity="${corePulse}"/>
        <rect x="104" y="167" width="32" height="3.5" rx="1.75" fill="${matOutfit.fill}" opacity="0.85"/>
        <rect x="98" y="182" width="44" height="8" rx="4" ${matOutfit.attrs}/>
        ${torsoExtraFx}
      </g>
    `;
  } else if (isAstronaut) {
    torsoSvg = `
      <g ${partShadow}>
        <rect x="78" y="124" width="84" height="62" rx="14" ${matPants.attrs}/>
        <rect x="88" y="124" width="64" height="74" rx="18" ${matPaper.attrs}/>
        <rect x="104" y="144" width="32" height="20" rx="5" fill="${isWireStyle ? matSkin.fill : '#18181B'}" stroke="${matOutfit.stroke !== 'none' ? matOutfit.stroke : brand.primary}" stroke-width="1.5"/>
        <circle cx="112" cy="154" r="3" fill="${matAccent.fill}"/>
        <rect x="119" y="150" width="12" height="3" rx="1.5" fill="${matOutfit.fill}"/>
        <rect x="88" y="176" width="64" height="12" rx="4" ${matOutfit.attrs}/>
        <rect x="112" y="174" width="16" height="16" rx="4" ${matAccent.attrs}/>
        ${torsoExtraFx}
      </g>
    `;
  } else if (isCat || isFox) {
    torsoSvg = `
      <g ${partShadow}>
        <path d="M 90 128 C 86 156 88 184 96 198 L 144 198 C 152 184 154 156 150 128 Z" fill="${skinFillExpr}" fill-opacity="${matSkin.fillOpacity}" stroke="${matSkin.stroke}" stroke-width="${matSkin.strokeWidth}" stroke-dasharray="${matSkin.strokeDasharray}"/>
        ${!isWireStyle && style.geometryMode !== 'thermal-ir' ? `<ellipse cx="120" cy="166" rx="19" ry="26" fill="${matPaper.fill}" opacity="${isWatercolor ? '0.78' : '0.95'}"/>` : ''}
        ${isCat && !isWireStyle ? `<path d="M 92 152 Q 100 155 104 152 M 148 152 Q 140 155 136 152 M 91 168 Q 99 171 103 168 M 149 168 Q 141 171 137 168" fill="none" stroke="${matHair.fill}" stroke-width="3.2" stroke-linecap="round" opacity="0.78"/>` : ''}
        <!-- Coleira / Cachecol na cor da marca -->
        <rect x="88" y="122" width="64" height="14" rx="7" fill="${outfitFillExpr}" stroke="${matOutfit.stroke}" stroke-width="${matOutfit.strokeWidth}" ${partShadow}/>
        ${
          isCat
            ? `<circle cx="120" cy="138" r="6" ${matAccent.attrs} ${glowAttr}/>`
            : `<path d="M 132 134 L ${(146 + tieSway).toFixed(1)} 172 L ${(132 + tieSway).toFixed(1)} 176 L 122 136 Z" ${matAccent.attrs}/>`
        }
        ${torsoExtraFx}
      </g>
    `;
  } else {
    torsoSvg = `
      <g ${partShadow}>
        <path d="M 88 130 Q 120 120 152 130 L 148 196 Q 120 202 92 196 Z" fill="${outfitFillExpr}" fill-opacity="${matOutfit.fillOpacity}" stroke="${matOutfit.stroke}" stroke-width="${matOutfit.strokeWidth}" stroke-dasharray="${matOutfit.strokeDasharray}"/>
        <polygon points="107,125 133,125 120,162" ${matPaper.attrs}/>
        ${
          bp.archetype === 'narrator-pro' || bp.archetype === 'detective-noir'
            ? `<polygon points="117,132 123,132 ${(125 + tieSway * 0.5).toFixed(1)},168 ${(120 + tieSway * 0.6).toFixed(1)},176 ${(115 + tieSway * 0.5).toFixed(1)},168" ${matAccent.attrs}/>`
            : `<line x1="120" y1="142" x2="120" y2="194" stroke="${matAccent.stroke !== 'none' ? matAccent.stroke : hexToRgba(brand.onPrimary, 0.3)}" stroke-width="2"/>`
        }
        ${!isWireStyle ? `<path d="M 106 125 L 118 158 L 100 148 Z" fill="${matOutfit.shadow}" opacity="0.65"/><path d="M 134 125 L 122 158 L 140 148 Z" fill="${matOutfit.shadow}" opacity="0.65"/>` : ''}
        <rect x="131" y="156" width="11" height="3.2" rx="1.6" fill="${matAccent.fill}" opacity="0.9"/>
        ${torsoExtraFx}
      </g>
    `;
  }

  // Cabeça + Rosto Estrutural + 6 Visemas PT-BR
  const eyeScaleY = Math.max(0.1, 1 - pose.eyeBlink * 0.92);
  const browTilt =
    expression === 'serious' ? 5 : expression === 'surprised' || expression === 'excited' ? -4 : 0;

  let headInnerSvg = '';
  if (isClapper) {
    const clapAngle = isSpeaking ? (-12 - Math.abs(Math.sin(t * 7.5)) * 10).toFixed(1) : (-8 + Math.sin(t * 2.2) * 3).toFixed(1);
    headInnerSvg = `
      <g ${partShadow}>
        <!-- Haste articulada da claquete no topo -->
        <g transform="translate(86, 52) rotate(${clapAngle})">
          <rect x="0" y="-12" width="68" height="12" rx="3" fill="#18181B" stroke="#241726" stroke-width="2.2"/>
          <polygon points="8,-12 18,-12 12,0 2,0" fill="${brand.primary}"/>
          <polygon points="28,-12 38,-12 32,0 22,0" fill="${brand.primary}"/>
          <polygon points="48,-12 58,-12 52,0 42,0" fill="${brand.primary}"/>
        </g>
        <!-- Corpo principal da claquete com brilho de estúdio -->
        <rect x="84" y="52" width="72" height="60" rx="12" fill="#18181B" stroke="#241726" stroke-width="2.4"/>
        <rect x="86" y="54" width="68" height="10" rx="3" fill="#27272A"/>
        <polygon points="94,54 104,54 98,64 88,64" fill="${brand.accent}"/>
        <polygon points="116,54 126,54 120,64 110,64" fill="${brand.accent}"/>
        <polygon points="138,54 148,54 142,64 132,64" fill="${brand.accent}"/>
        <!-- Olhos expressivos + núcleo Play dourado -->
        ${renderStyleEyePair({ cxL: 106, cxR: 134, cy: 82, lookX, lookY, eyeScaleY, eyeScale, geometryMode: style.geometryMode, accentHex: brand.accent })}
        <polygon points="117,84 126,89 117,94" fill="${brand.primary}" opacity="0.92"/>
        ${renderStyledVisemeMouth(activeViseme, expression, 120, 102, true, brand.accent, style.geometryMode)}
      </g>
    `;
  } else if (isRobot) {
    headInnerSvg = `
      <g ${partShadow}>
        <line x1="120" y1="42" x2="120" y2="54" stroke="${matOutfit.stroke !== 'none' ? matOutfit.stroke : brand.primary}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="120" cy="38" r="6" ${matAccent.attrs} ${glowAttr}/>
        <rect x="86" y="54" width="68" height="58" rx="20" fill="${metalFillExpr}" fill-opacity="${matMetal.fillOpacity}" stroke="${matMetal.stroke}" stroke-width="${matMetal.strokeWidth}" stroke-dasharray="${matMetal.strokeDasharray}"/>
        <rect x="78" y="72" width="9" height="22" rx="4" ${matOutfit.attrs}/>
        <rect x="153" y="72" width="9" height="22" rx="4" ${matOutfit.attrs}/>
        <rect x="94" y="64" width="52" height="38" rx="12" fill="${isWireStyle ? matSkin.fill : '#0C101A'}" stroke="${matOutfit.stroke !== 'none' ? matOutfit.stroke : brand.primary}" stroke-width="1.8"/>
        ${renderStyleEyePair({ cxL: 109, cxR: 131, cy: 79, lookX, lookY, eyeScaleY, eyeScale, geometryMode: style.geometryMode, accentHex: brand.accent })}
        ${renderStyledVisemeMouth(activeViseme, expression, 120, 93, true, brand.accent, style.geometryMode)}
      </g>
    `;
  } else if (isCat || isFox) {
    const whiskerCol = isWireStyle ? matAccent.stroke : isClay ? '#FFF8EB' : '#1E1B18';
    const whiskerSway = (Math.sin(t * 3.8) * 1.6).toFixed(1);
    const noseFill = isWireStyle ? matAccent.stroke : isCat ? '#E06C75' : '#18181B';
    headInnerSvg = `
      <!-- Orelhas pontudas com camada separada -->
      <g ${partShadow}>
        <polygon points="88,68 78,30 110,54" fill="${skinFillExpr}" fill-opacity="${matSkin.fillOpacity}" stroke="${matSkin.stroke}" stroke-width="${matSkin.strokeWidth}" stroke-dasharray="${matSkin.strokeDasharray}"/>
        ${!isWireStyle ? `<polygon points="90,61 84,40 104,54" fill="${isCat ? '#F8C5B8' : matPaper.fill}"/>` : ''}
        <polygon points="152,68 162,30 130,54" fill="${skinFillExpr}" fill-opacity="${matSkin.fillOpacity}" stroke="${matSkin.stroke}" stroke-width="${matSkin.strokeWidth}" stroke-dasharray="${matSkin.strokeDasharray}"/>
        ${!isWireStyle ? `<polygon points="150,61 156,40 136,54" fill="${isCat ? '#F8C5B8' : matPaper.fill}"/>` : ''}
      </g>
      <!-- Cabeça felina/raposa com volume e material semântico -->
      <g ${partShadow}>
        <ellipse cx="120" cy="84" rx="${isClay ? '36' : '34'}" ry="${isClay ? '32' : '30'}" fill="${skinFillExpr}" fill-opacity="${matSkin.fillOpacity}" stroke="${matSkin.stroke}" stroke-width="${matSkin.strokeWidth}" stroke-dasharray="${matSkin.strokeDasharray}"/>
        ${applyPaintedCrescent ? `<ellipse cx="120" cy="84" rx="${isClay ? '36' : '34'}" ry="${isClay ? '32' : '30'}" fill="url(#${uid}-scene-shade)" pointer-events="none"/>` : ''}
        ${isClay ? `<ellipse cx="106" cy="68" rx="11" ry="6" fill="rgba(255,255,255,0.28)" transform="rotate(-18 106 68)"/>` : ''}
        ${isComic ? `<path d="M 134 57 A 34 30 0 0 1 134 111 A 26 30 0 0 0 134 57 Z" fill="rgba(0,0,0,0.2)"/>` : ''}
        ${!isWireStyle && style.geometryMode !== 'thermal-ir' ? `<path d="M 90 88 Q 105 80 120 94 Q 135 80 150 88 Q 144 112 120 113 Q 96 112 90 88 Z" fill="${matPaper.fill}" opacity="${isWatercolor ? '0.76' : '0.96'}"/>` : ''}
        <!-- Listras de gato na testa -->
        ${
          isCat
            ? `<g stroke="${isWireStyle ? matSkin.stroke : matHair.fill}" stroke-width="3" stroke-linecap="round" opacity="0.88">
                 <line x1="112" y1="56" x2="114" y2="65"/>
                 <line x1="120" y1="54" x2="120" y2="66"/>
                 <line x1="128" y1="56" x2="126" y2="65"/>
               </g>`
            : ''
        }
        <!-- Olhos estilizados estruturalmente -->
        ${renderStyleEyePair({ cxL: 106, cxR: 134, cy: 80, lookX, lookY, eyeScaleY, eyeScale, geometryMode: style.geometryMode, accentHex: brand.accent, isAnimal: true })}
        <!-- Bigodes animados (gato) -->
        ${
          isCat
            ? `<g stroke="${whiskerCol}" stroke-width="${isWireStyle ? '1.8' : '1.5'}" stroke-linecap="round" opacity="0.9">
                 <line x1="94" y1="90" x2="72" y2="${(86 + Number(whiskerSway)).toFixed(1)}"/>
                 <line x1="94" y1="94" x2="70" y2="95"/>
                 <line x1="95" y1="98" x2="74" y2="${(103 - Number(whiskerSway)).toFixed(1)}"/>
                 <line x1="146" y1="90" x2="168" y2="${(86 + Number(whiskerSway)).toFixed(1)}"/>
                 <line x1="146" y1="94" x2="170" y2="95"/>
                 <line x1="145" y1="98" x2="166" y2="${(103 - Number(whiskerSway)).toFixed(1)}"/>
               </g>`
            : ''
        }
        <!-- Focinho -->
        <polygon points="116,89 124,89 120,94" fill="${noseFill}"/>
        ${renderStyledVisemeMouth(activeViseme, expression, 120, 102, false, brand.accent, style.geometryMode)}
      </g>
    `;
  } else {
    headInnerSvg = `
      <!-- Orelhas -->
      <circle cx="88" cy="86" r="7" fill="${matSkin.shadow}" stroke="${matSkin.stroke}" stroke-width="${style.zeroInkOutline ? 0 : matSkin.strokeWidth * 0.7}"/>
      <circle cx="152" cy="86" r="7" fill="${matSkin.shadow}" stroke="${matSkin.stroke}" stroke-width="${style.zeroInkOutline ? 0 : matSkin.strokeWidth * 0.7}"/>
      <!-- Cabeça humana com material semântico e volume do estilo -->
      <g ${partShadow}>
        <rect x="90" y="50" width="60" height="68" rx="${isClay ? '30' : '28'}" fill="${skinFillExpr}" fill-opacity="${matSkin.fillOpacity}" stroke="${matSkin.stroke}" stroke-width="${matSkin.strokeWidth}" stroke-dasharray="${matSkin.strokeDasharray}"/>
        ${applyPaintedCrescent ? `<rect x="90" y="50" width="60" height="68" rx="${isClay ? '30' : '28'}" fill="url(#${uid}-scene-shade)" pointer-events="none"/>` : ''}
        ${isClay ? `<ellipse cx="106" cy="66" rx="10" ry="6" fill="rgba(255,255,255,0.28)" transform="rotate(-16 106 66)"/>` : ''}
        ${isComic ? `<path d="M 136 53 C 146 62 150 76 150 92 C 150 108 140 118 128 118 C 138 106 140 72 136 53 Z" fill="rgba(0,0,0,0.18)"/>` : ''}
        ${!isWireStyle && style.geometryMode !== 'thermal-ir' ? `<ellipse cx="101" cy="94" rx="5.5" ry="3" fill="#E87A7A" opacity="0.22"/><ellipse cx="139" cy="94" rx="5.5" ry="3" fill="#E87A7A" opacity="0.22"/>` : ''}
        <path d="M 120 82 L 118 91 Q 120 93 122 91" fill="none" stroke="${isWireStyle ? matSkin.stroke : skinShadow}" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M 100 ${(73 + browTilt * 0.4).toFixed(1)} Q 108 ${(70 - browTilt * 0.3).toFixed(1)} 115 ${(73 + browTilt * 0.3).toFixed(1)}" fill="none" stroke="${isWireStyle ? matHair.stroke : matHair.fill}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 125 ${(73 + browTilt * 0.3).toFixed(1)} Q 132 ${(70 - browTilt * 0.3).toFixed(1)} 140 ${(73 + browTilt * 0.4).toFixed(1)}" fill="none" stroke="${isWireStyle ? matHair.stroke : matHair.fill}" stroke-width="2.6" stroke-linecap="round"/>
        ${renderStyleEyePair({ cxL: 108, cxR: 132, cy: 82, lookX, lookY, eyeScaleY, eyeScale, geometryMode: style.geometryMode, accentHex: brand.accent })}
        ${renderStyledVisemeMouth(activeViseme, expression, 120, 102, false, brand.accent, style.geometryMode)}
      </g>
      <!-- Cabelo frontal / Capacete em camada separada -->
      <g ${partShadow}>
        ${
          isAstronaut
            ? `<circle cx="120" cy="84" r="39" fill="rgba(220,235,255,0.12)" stroke="${matAccent.stroke !== 'none' ? matAccent.stroke : brand.accent}" stroke-width="3.2"/>
               <path d="M 94 64 Q 108 50 128 54" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="3.5" stroke-linecap="round"/>`
            : isMascot
              ? `<path d="M 92 66 Q 120 44 148 66" fill="none" stroke="${matAccent.fill}" stroke-width="5" stroke-linecap="round"/>`
              : `<path d="M 88 76 C 86 48 106 42 122 43 C 142 44 154 54 152 76 C 146 64 134 58 118 60 C 102 62 94 68 88 76 Z" ${matHair.attrs}/>
                 ${!isWireStyle ? `<path d="M 102 52 Q 118 46 134 52" fill="none" stroke="${hairHighlight}" stroke-width="2.4" stroke-linecap="round" opacity="0.5"/>` : ''}`
        }
      </g>
      <!-- Acessórios -->
      ${
        bp.accessory === 'glasses'
          ? `<g stroke="${isWireStyle ? matAccent.stroke : '#18181B'}" stroke-width="2.2" fill="rgba(255,255,255,0.12)">
               <rect x="97" y="75" width="20" height="14" rx="5"/>
               <rect x="123" y="75" width="20" height="14" rx="5"/>
               <line x1="117" y1="82" x2="123" y2="82"/>
             </g>`
          : ''
      }
      ${
        bp.accessory === 'headphones'
          ? `<g ${partShadow}>
               <path d="M 84 82 C 84 44 156 44 156 82" fill="none" stroke="${matOutfit.fill}" stroke-width="5.5" stroke-linecap="round"/>
               <rect x="78" y="74" width="11" height="24" rx="5.5" fill="${isWireStyle ? matSkin.fill : '#18181B'}" stroke="${matAccent.stroke !== 'none' ? matAccent.stroke : brand.accent}" stroke-width="2"/>
               <rect x="151" y="74" width="11" height="24" rx="5.5" fill="${isWireStyle ? matSkin.fill : '#18181B'}" stroke="${matAccent.stroke !== 'none' ? matAccent.stroke : brand.accent}" stroke-width="2"/>
             </g>`
          : ''
      }
      ${
        bp.accessory === 'hat'
          ? `<g ${partShadow}>
               <ellipse cx="120" cy="54" rx="44" ry="8" ${matPants.attrs}/>
               <path d="M 94 54 L 100 32 Q 120 28 140 32 L 146 54 Z" ${matPants.attrs}/>
               <rect x="96" y="47" width="48" height="6" rx="2" ${matOutfit.attrs}/>
             </g>`
          : ''
      }
      ${
        bp.accessory === 'microphone'
          ? `<g>
               <path d="M 152 88 Q 146 106 130 105" fill="none" stroke="${isWireStyle ? matAccent.stroke : '#27272A'}" stroke-width="2.2" stroke-linecap="round"/>
               <circle cx="128" cy="105" r="3.4" fill="${matAccent.fill}"/>
             </g>`
          : ''
      }
    `;
  }

  // Adornos estruturais dedicados sobre o personagem (Blueprint cotas / Holograma retícula / Neon reflexo chão)
  let styleCharacterHud = '';
  if (style.geometryMode === 'blueprint-cad') {
    styleCharacterHud = `
      <line x1="120" y1="32" x2="120" y2="274" stroke="#93C5FD" stroke-width="0.9" stroke-dasharray="4 4" opacity="0.6"/>
      <line x1="186" y1="50" x2="186" y2="266" stroke="#E8F4FF" stroke-width="1" opacity="0.75"/>
      <line x1="181" y1="50" x2="191" y2="50" stroke="#E8F4FF" stroke-width="1"/>
      <line x1="181" y1="266" x2="191" y2="266" stroke="#E8F4FF" stroke-width="1"/>
      <text x="190" y="160" font-family="monospace" font-size="8" fill="#E8F4FF" opacity="0.88">1.78m</text>
    `;
  } else if (style.geometryMode === 'hologram-mesh') {
    styleCharacterHud = `
      <ellipse cx="120" cy="272" rx="54" ry="9" fill="rgba(34,243,255,0.22)" stroke="#22F3FF" stroke-width="1.6"/>
      <circle cx="176" cy="74" r="10" fill="none" stroke="#67E8F9" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.8"/>
      <line x1="166" y1="74" x2="152" y2="80" stroke="#22F3FF" stroke-width="1" opacity="0.75"/>
    `;
  }

  const viewBox = framing === 'editorial-bust' ? '20 22 200 186' : '0 10 240 286';
  const showLegs = framing === 'full-body-rig';

  return `<svg viewBox="${viewBox}" width="100%" height="100%" shape-rendering="${style.shapeRendering}" data-geometry-mode="${style.geometryMode}" data-scene-light-mood="${lightMood}" data-transparent-overlay="${includeStageBackdrop ? 'false' : 'true'}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <style>#${uid}-art text { font-family: ${safeFont}, system-ui, sans-serif; }</style>
      ${style.buildSvgDefs(uid, brand.accent, t)}
      <filter id="${uid}-plum-ink-weight" x="-14%" y="-14%" width="128%" height="128%">
        <feDropShadow dx="${plumInkDx}" dy="2.1" stdDeviation="0.35" flood-color="#241726" flood-opacity="0.72"/>
        ${sceneTintStrength > 0.01 ? `<feDropShadow dx="${rimLightDx}" dy="-1.3" stdDeviation="1.4" flood-color="${sceneTintHex}" flood-opacity="${Math.min(0.68, sceneTintStrength * 1.9).toFixed(2)}"/>` : ''}
      </filter>
      <linearGradient id="${uid}-scene-shade" x1="${shadeX1}" y1="0.1" x2="${shadeX2}" y2="0.9">
        <stop offset="0%" stop-color="${hexToRgba(sceneKeyHex, sceneTintStrength > 0.01 ? Math.min(0.28, sceneTintStrength + 0.08) : 0.14)}"/>
        <stop offset="48%" stop-color="rgba(255,255,255,0)"/>
        <stop offset="100%" stop-color="${hexToRgba(sceneShadowHex, lightMood === 'golden-hour' ? 0.34 : 0.22)}"/>
      </linearGradient>
      <radialGradient id="${uid}-brand-grad" cx="${gradCxBrand}" cy="28%" r="72%">
        <stop offset="0%" stop-color="${brand.primaryLight}"/>
        <stop offset="${style.hardCelShading ? '54%' : '62%'}" stop-color="${brand.primary}"/>
        <stop offset="${style.hardCelShading ? '55%' : '100%'}" stop-color="${brand.primaryDark}"/>
      </radialGradient>
      <linearGradient id="${uid}-accent-grad" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="${brand.accent}"/>
        <stop offset="100%" stop-color="${brand.primary}"/>
      </linearGradient>
      <radialGradient id="${uid}-skin" cx="${gradCxSkin}" cy="30%" r="70%">
        <stop offset="0%" stop-color="${skinLight}"/>
        <stop offset="${style.hardCelShading ? '58%' : '66%'}" stop-color="${skinBase}"/>
        <stop offset="${style.hardCelShading ? '59%' : '100%'}" stop-color="${skinShadow}"/>
      </radialGradient>
      <linearGradient id="${uid}-metal" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#E4E6EC"/>
        <stop offset="55%" stop-color="#9CA1AE"/>
        <stop offset="100%" stop-color="#4B505C"/>
      </linearGradient>
    </defs>

    ${includeStageBackdrop ? style.buildStageBackdropMarkup(uid, 240, 296, t) : ''}

    <g id="${uid}-art" ${artFilter}>
      <g transform="translate(${pose.rootX.toFixed(1)}, ${pose.rootY.toFixed(1)})" ${subjectShadow}>
        <g ${usePlumWeightInk ? `filter="url(#${uid}-plum-ink-weight)"` : ''}>
        ${capeSvg}
        ${tailSvg}
        ${tinWindKey}
        ${showLegs ? `<g ${partShadow}>${leftLeg.markup}${rightLeg.markup}</g>` : ''}

        <g transform="rotate(${pose.torsoTilt.toFixed(1)} 120 186)">
          ${backHairSvg}
          <g transform="translate(120, 160) scale(${shoulderScale.toFixed(3)}, 1) translate(-120, -160)">
            <g ${partShadow}>${leftArm.markup}</g>
            ${torsoSvg}
            <rect x="112" y="110" width="16" height="20" rx="6" fill="${matSkin.shadow}" stroke="${matSkin.stroke}" stroke-width="${style.zeroInkOutline ? 0 : matSkin.strokeWidth * 0.6}"/>
            <g ${partShadow}>${rightArm.markup}</g>
          </g>

          <!-- Cabeça articulada com escala editável e follow-through -->
          <g transform="rotate(${pose.headTilt.toFixed(1)} 120 116) translate(120, 96) scale(${headScale.toFixed(3)}) translate(-120, -96)">
            ${headInnerSvg}
          </g>
        </g>
        </g>
      </g>
      ${includeStageBackdrop ? styleCharacterHud : ''}
    </g>

    ${includeStageBackdrop ? style.buildOverlayMarkup(uid, 240, 296, t) : ''}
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
