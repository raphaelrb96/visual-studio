/**
 * Visual Studio v6.1 — Etapa 4: Engine Multi-Modal de Personagens & Rigging Hierárquico
 *
 * Suporta todas as modalidades no mesmo contrato:
 * - '2d-vector-rig': Cut-out SVG hierárquico de 14 juntas (quadril -> tronco -> cabeça/braços/antebraços/pernas/canelas)
 * - '3d-procedural-rig': Rig 3D articulado em Three.js com iluminação de 3 pontos
 * - '3d-avatar-gltf': Avatar 3D externo (.glb/.gltf, ex.: Ready Player Me / Mixamo)
 * - 'ultrarealistic-photo-rig': Personagem/retrato real ou IA ultra-realista (cutout 2.5D com respiração e gesto de fala)
 * - 'ultrarealistic-video-avatar': Avatar em vídeo real/IA sincronizado com a timeline
 *
 * Inclui FK + solver analítico IK de 2 ossos (solveTwoBoneIK), piscar automático e lip-sync.
 */
import * as THREE from 'three';

export type CharacterRenderMode =
  | '2d-vector-rig'
  | '3d-procedural-rig'
  | '3d-avatar-gltf'
  | 'ultrarealistic-photo-rig'
  | 'ultrarealistic-video-avatar';

export type CharacterRealismTier = 'flat-2d' | 'cartoon' | 'stylized-3d' | 'ultrarealistic';
export type CharacterMotionBehavior = 'static' | 'animated';

export type CharacterArchetype =
  | 'narrator-pro'
  | 'robot-ai-assistant'
  | 'cartoon-creator'
  | 'detective-noir'
  | 'astronaut-explorer'
  | 'teacher-mentor'
  | 'cyber-hacker'
  | 'minimal-mascot'
  // Aliases legados mantidos para compatibilidade retroativa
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
  realismTier?: CharacterRealismTier;
  motionBehavior?: CharacterMotionBehavior;
  defaultAction?: CharacterActionKind;
  primaryColor?: string;
  accentColor?: string;
  skinColor?: string;
  hairColor?: string;
  accessory?: CharacterAccessory;
  expression?: CharacterExpression;
  /** URL de foto/cutout PNG para 'ultrarealistic-photo-rig' */
  mediaUrl?: string;
  /** URL de vídeo para 'ultrarealistic-video-avatar' */
  videoUrl?: string;
  /** URL de avatar 3D (.glb/.gltf) para '3d-avatar-gltf' */
  model3dUrl?: string;
  /** Prompt de IA para gerar avatar ultra-realista sob demanda */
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
    name: 'Narrador Editorial',
    category: 'Apresentação & Negócios',
    description: 'Apresentador moderno de blazer com gestos naturais de explicação e lip-sync.',
    tags: ['narrador', 'apresentador', 'explicador', '2d'],
    archetype: 'narrator-pro',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    primaryColor: '#3F3F46',
    accentColor: '#E4E4E7',
    skinColor: '#D4D4D8',
    hairColor: '#18181B',
    accessory: 'microphone',
    expression: 'happy',
  },
  {
    id: 'char-robot-ai',
    name: 'Robô Assistente IA',
    category: 'Tecnologia & Ficção',
    description: 'Robô expressivo com visor LED animado, antena e articulações mecânicas em 2D/3D.',
    tags: ['robo', 'ia', 'futurista', '3d', 'desenho'],
    archetype: 'robot-ai-assistant',
    renderMode: '3d-procedural-rig',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'wave-hand',
    primaryColor: '#52525B',
    accentColor: '#FAFAFA',
    skinColor: '#E4E4E7',
    hairColor: '#27272A',
    accessory: 'none',
    expression: 'excited',
  },
  {
    id: 'char-cartoon-creator',
    name: 'Criador Cartoon 2D',
    category: 'Desenho & Histórias',
    description: 'Personagem animado expressivo de desenho para histórias, tutoriais e redes sociais.',
    tags: ['cartoon', 'desenho', 'historia', 'criador'],
    archetype: 'cartoon-creator',
    renderMode: '2d-vector-rig',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'walk-cycle',
    primaryColor: '#52525B',
    accentColor: '#F4F4F5',
    skinColor: '#E4E4E7',
    hairColor: '#18181B',
    accessory: 'headphones',
    expression: 'happy',
  },
  {
    id: 'char-detective-noir',
    name: 'Detetive Noir',
    category: 'Documentário & Cinema',
    description: 'Investigador clássico de chapéu fedora e sobretudo para documentários e true crime.',
    tags: ['noir', 'documentario', 'true-crime', 'detetive', 'curta'],
    archetype: 'detective-noir',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'think-chin',
    primaryColor: '#27272A',
    accentColor: '#D4D4D8',
    skinColor: '#D4D4D8',
    hairColor: '#09090B',
    accessory: 'hat',
    expression: 'serious',
  },
  {
    id: 'char-astronaut-3d',
    name: 'Astronauta Explorador 3D',
    category: 'Tecnologia & Ficção',
    description: 'Explorador espacial 3D com capacete reflexivo e mochila para ficção científica e educação.',
    tags: ['astronauta', 'espaco', '3d', 'ficcao'],
    archetype: 'astronaut-explorer',
    renderMode: '3d-procedural-rig',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'jump-celebrate',
    primaryColor: '#E4E4E7',
    accentColor: '#71717A',
    skinColor: '#18181B',
    hairColor: '#27272A',
    accessory: 'none',
    expression: 'focused',
  },
  {
    id: 'char-teacher-mentor',
    name: 'Mentor & Professor',
    category: 'Apresentação & Negócios',
    description: 'Personagem didático com óculos preparado para apontar tópicos com IK de 2 ossos.',
    tags: ['professor', 'mentor', 'aula', 'tutorial'],
    archetype: 'teacher-mentor',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'point-to-target',
    primaryColor: '#3F3F46',
    accentColor: '#FAFAFA',
    skinColor: '#D4D4D8',
    hairColor: '#52525B',
    accessory: 'glasses',
    expression: 'focused',
  },
  {
    id: 'char-cyber-hacker',
    name: 'Dev / Cyber Hacker',
    category: 'Tecnologia & Ficção',
    description: 'Personagem tech de capuz e fone ideal para cenas de código, IA e bastidores.',
    tags: ['dev', 'codigo', 'hacker', 'tech'],
    archetype: 'cyber-hacker',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'sit-typing',
    primaryColor: '#18181B',
    accentColor: '#D4D4D8',
    skinColor: '#D4D4D8',
    hairColor: '#09090B',
    accessory: 'headphones',
    expression: 'focused',
  },
  {
    id: 'char-minimal-mascot-3d',
    name: 'Mascote Minimalista 3D',
    category: 'Desenho & Histórias',
    description: 'Mascote geométrico versátil em 3D que assume qualquer paleta de marca sem distorção.',
    tags: ['mascote', '3d', 'marca', 'minimal'],
    archetype: 'minimal-mascot',
    renderMode: '3d-procedural-rig',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'present-board',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    skinColor: '#E4E4E7',
    hairColor: '#27272A',
    accessory: 'cape',
    expression: 'happy',
  },
  {
    id: 'char-ultrareal-presenter',
    name: 'Apresentador Ultra-Realista (Foto/Vídeo IA)',
    category: 'Ultra-Realista & Real',
    description: 'Personagem real ou avatar ultra-realista em PNG/vídeo com respiração 2.5D e sincronia de fala.',
    tags: ['ultrarealista', 'avatar', 'real', 'humano', 'documentario'],
    archetype: 'narrator-pro',
    renderMode: 'ultrarealistic-photo-rig',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    primaryColor: '#27272A',
    accentColor: '#E4E4E7',
    skinColor: '#D4D4D8',
    accessory: 'none',
    expression: 'neutral',
    aiPrompt: 'Ultra-realistic studio portrait of a charismatic creative director wearing matte dark jacket, crisp silver rim light, isolated transparent PNG cutout',
  },
  {
    id: 'char-3d-avatar-gltf',
    name: 'Avatar 3D Externo (.GLB / .GLTF)',
    category: 'Ultra-Realista & Real',
    description: 'Slot pronto para avatares 3D completos (.glb/.gltf de Ready Player Me, Blender ou Mixamo).',
    tags: ['gltf', 'glb', 'avatar-3d', 'realista'],
    archetype: 'minimal-mascot',
    renderMode: '3d-avatar-gltf',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    defaultAction: 'idle-breathe',
    primaryColor: '#52525B',
    accentColor: '#FAFAFA',
    skinColor: '#D4D4D8',
    model3dUrl: '',
  },
];

export function getProceduralCharacterById(id: string): CharacterBlueprint | undefined {
  return BUILTIN_PROCEDURAL_CHARACTERS.find((c) => c.id === id);
}

function canonicalArchetype(a: CharacterArchetype): CharacterArchetype {
  if (a === 'humanoid-flat') return 'narrator-pro';
  if (a === 'robot-cute') return 'robot-ai-assistant';
  if (a === 'narrator-silhouette') return 'detective-noir';
  if (a === 'mascot-3d') return 'minimal-mascot';
  return a;
}

/**
 * Solver analítico de Cinemática Inversa (IK) de 2 ossos usando a Lei dos Cossenos.
 * Retorna os ângulos (em graus) do ombro e do cotovelo para atingir (tx, ty) relativo ao ombro.
 */
export function solveTwoBoneIK(
  tx: number,
  ty: number,
  upperLen = 26,
  lowerLen = 24
): { upperDeg: number; lowerDeg: number } {
  const distRaw = Math.hypot(tx, ty);
  const maxReach = Math.max(4, upperLen + lowerLen - 0.5);
  const minReach = Math.abs(upperLen - lowerLen) + 1;
  const dist = Math.min(maxReach, Math.max(minReach, distRaw));

  const targetAngle = Math.atan2(ty, tx); // 0 = direita, +90 = baixo
  const cosShoulder =
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist);
  const shoulderOffset = Math.acos(Math.max(-1, Math.min(1, cosShoulder)));

  const cosElbow =
    (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen);
  const elbowInner = Math.acos(Math.max(-1, Math.min(1, cosElbow)));

  // Em SVG, 0° aponta para baixo (+Y), então deslocamos -90° em relação ao eixo +X
  const upperRad = targetAngle - shoulderOffset - Math.PI / 2;
  const lowerRad = Math.PI - elbowInner;

  return {
    upperDeg: (upperRad * 180) / Math.PI,
    lowerDeg: (lowerRad * 180) / Math.PI,
  };
}

/**
 * Calcula pose completa de 14 juntas no instante t (em segundos).
 */
export function poseAt(
  t: number,
  action: CharacterActionKind,
  isSpeaking = false,
  targetPoint?: { x: number; y: number }
): RigPoseAngles {
  const breathe = Math.sin(t * 2.4) * 2.2;
  // Piscar determinístico rápido (~140ms a cada 3.4s)
  const blinkCycle = t % 3.4;
  const eyeBlink = blinkCycle > 3.24 ? Math.sin(((blinkCycle - 3.24) / 0.16) * Math.PI) : 0;
  // Lip-sync com variação natural de sílabas
  const mouthOpen = isSpeaking
    ? Math.max(0.08, Math.abs(Math.sin(t * 14.5) * 0.65 + Math.sin(t * 23.1) * 0.35))
    : 0.05;

  const pack = (p: Omit<RigPoseAngles, 'leftArmDeg' | 'rightArmDeg' | 'leftLegDeg' | 'rightLegDeg'>): RigPoseAngles => ({
    ...p,
    leftArmDeg: p.leftUpperArmDeg,
    rightArmDeg: p.rightUpperArmDeg,
    leftLegDeg: p.leftThighDeg,
    rightLegDeg: p.rightThighDeg,
  });

  switch (action) {
    case 'walk-cycle': {
      const s = Math.sin(t * 6.4);
      const c = Math.cos(t * 6.4);
      return pack({
        rootX: 0,
        rootY: Math.abs(s) * -5,
        torsoTilt: 5,
        headTilt: -2 + s * 2,
        eyeBlink,
        mouthOpen,
        leftUpperArmDeg: -s * 26,
        leftForearmDeg: -14 - Math.max(0, -s) * 24,
        rightUpperArmDeg: s * 26,
        rightForearmDeg: -14 - Math.max(0, s) * 24,
        leftThighDeg: s * 30,
        leftShinDeg: Math.max(0, -c) * 34,
        rightThighDeg: -s * 30,
        rightShinDeg: Math.max(0, c) * 34,
      });
    }

    case 'run-cycle': {
      const s = Math.sin(t * 10.5);
      const c = Math.cos(t * 10.5);
      return pack({
        rootX: 0,
        rootY: Math.abs(s) * -10 - 2,
        torsoTilt: 14,
        headTilt: -8,
        eyeBlink,
        mouthOpen,
        leftUpperArmDeg: -s * 48,
        leftForearmDeg: -58,
        rightUpperArmDeg: s * 48,
        rightForearmDeg: -58,
        leftThighDeg: s * 44,
        leftShinDeg: Math.max(0, -c) * 62,
        rightThighDeg: -s * 44,
        rightShinDeg: Math.max(0, c) * 62,
      });
    }

    case 'wave-hand':
      return pack({
        rootX: 0,
        rootY: breathe * 0.5,
        torsoTilt: -4,
        headTilt: 5,
        eyeBlink,
        mouthOpen,
        leftUpperArmDeg: 10,
        leftForearmDeg: 14,
        rightUpperArmDeg: -125,
        rightForearmDeg: -22 + Math.sin(t * 10) * 26,
        leftThighDeg: -3,
        leftShinDeg: 2,
        rightThighDeg: 3,
        rightShinDeg: -2,
      });

    case 'point-to-target': {
      const ik = solveTwoBoneIK(
        targetPoint?.x ?? 46,
        targetPoint?.y ?? (-14 + Math.sin(t * 2.5) * 6)
      );
      return pack({
        rootX: 0,
        rootY: breathe * 0.35,
        torsoTilt: 5,
        headTilt: 3,
        eyeBlink,
        mouthOpen,
        leftUpperArmDeg: 14,
        leftForearmDeg: -22,
        rightUpperArmDeg: ik.upperDeg,
        rightForearmDeg: -ik.lowerDeg * 0.45,
        leftThighDeg: -5,
        leftShinDeg: 4,
        rightThighDeg: 5,
        rightShinDeg: 0,
      });
    }

    case 'present-board':
      return pack({
        rootX: 0,
        rootY: breathe * 0.4,
        torsoTilt: 3,
        headTilt: Math.sin(t * 2.4) * 4,
        eyeBlink,
        mouthOpen: Math.max(mouthOpen, 0.35),
        leftUpperArmDeg: 18,
        leftForearmDeg: -34,
        rightUpperArmDeg: -72 + Math.sin(t * 3.5) * 10,
        rightForearmDeg: -26 + Math.cos(t * 3.5) * 12,
        leftThighDeg: -4,
        leftShinDeg: 2,
        rightThighDeg: 4,
        rightShinDeg: 0,
      });

    case 'sit-typing':
      return pack({
        rootX: 0,
        rootY: 16,
        torsoTilt: 8,
        headTilt: 8 + Math.sin(t * 3) * 2,
        eyeBlink,
        mouthOpen,
        leftUpperArmDeg: -28,
        leftForearmDeg: -52 + Math.sin(t * 18) * 10,
        rightUpperArmDeg: -28,
        rightForearmDeg: -52 + Math.cos(t * 18) * 10,
        leftThighDeg: -72,
        leftShinDeg: 74,
        rightThighDeg: -68,
        rightShinDeg: 70,
      });

    case 'think-chin':
      return pack({
        rootX: 0,
        rootY: breathe * 0.4,
        torsoTilt: -2,
        headTilt: -8 + Math.sin(t * 1.4) * 3,
        eyeBlink,
        mouthOpen: 0.05,
        leftUpperArmDeg: 12,
        leftForearmDeg: -28,
        rightUpperArmDeg: -54,
        rightForearmDeg: -96,
        leftThighDeg: -4,
        leftShinDeg: 2,
        rightThighDeg: 4,
        rightShinDeg: 0,
      });

    case 'talk-gesture':
      return pack({
        rootX: 0,
        rootY: breathe * 0.45,
        torsoTilt: Math.sin(t * 2.8) * 2.5,
        headTilt: Math.sin(t * 4.0) * 5,
        eyeBlink,
        mouthOpen: Math.max(0.15, Math.abs(Math.sin(t * 14.5) * 0.7 + Math.sin(t * 21) * 0.3)),
        leftUpperArmDeg: 18 + Math.sin(t * 4.5) * 12,
        leftForearmDeg: -48 + Math.cos(t * 5.2) * 18,
        rightUpperArmDeg: -24 + Math.cos(t * 4.8) * 14,
        rightForearmDeg: -54 + Math.sin(t * 5.6) * 22,
        leftThighDeg: -3,
        leftShinDeg: 2,
        rightThighDeg: 3,
        rightShinDeg: 0,
      });

    case 'jump-celebrate': {
      const jump = Math.max(0, Math.sin(t * 5.2)) * -30;
      return pack({
        rootX: 0,
        rootY: jump,
        torsoTilt: 0,
        headTilt: -6,
        eyeBlink,
        mouthOpen: 0.9,
        leftUpperArmDeg: -145,
        leftForearmDeg: -12,
        rightUpperArmDeg: -145,
        rightForearmDeg: 12,
        leftThighDeg: jump < -6 ? -22 : -4,
        leftShinDeg: jump < -6 ? 34 : 0,
        rightThighDeg: jump < -6 ? 22 : 4,
        rightShinDeg: jump < -6 ? 34 : 0,
      });
    }

    case 'idle-breathe':
    default:
      return pack({
        rootX: 0,
        rootY: breathe * 0.5,
        torsoTilt: 0,
        headTilt: breathe * 0.7,
        eyeBlink,
        mouthOpen,
        leftUpperArmDeg: 8 + breathe * 0.8,
        leftForearmDeg: -8,
        rightUpperArmDeg: -8 - breathe * 0.8,
        rightForearmDeg: 8,
        leftThighDeg: -2,
        leftShinDeg: 2,
        rightThighDeg: 2,
        rightShinDeg: 0,
      });
  }
}

/**
 * Renderiza personagem 2D cut-out SVG hierárquico de 14 juntas no instante t.
 * Cada arquétipo tem geometria, cabeça/cabelo/visor e vestimenta próprios.
 */
export function renderCharacter2DSvg(
  bp: CharacterBlueprint,
  t: number,
  action: CharacterActionKind,
  isSpeaking = false,
  targetPoint?: { x: number; y: number }
): string {
  const isStatic = bp.motionBehavior === 'static';
  const pose = poseAt(isStatic ? 0 : t, action, isStatic ? false : isSpeaking, targetPoint);
  const arch = canonicalArchetype(bp.archetype);

  const primary = bp.primaryColor ?? '#52525B';
  const accent = bp.accentColor ?? '#E4E4E7';
  const skin = bp.skinColor ?? '#D4D4D8';
  const hair = bp.hairColor ?? '#18181B';
  const expr = bp.expression ?? 'neutral';

  const eyeH = Math.max(0.6, 3.4 * (1 - pose.eyeBlink));
  const mouthH = 2.2 + pose.mouthOpen * 8.5;
  const mouthSmile = expr === 'happy' || expr === 'excited' ? 2 : expr === 'serious' ? -1.5 : 0;

  // Cabeça específica por arquétipo
  let headMarkup = '';
  if (arch === 'robot-ai-assistant') {
    headMarkup = `
      <line x1="0" y1="-26" x2="0" y2="-38" stroke="${accent}" stroke-width="3"/>
      <circle cx="0" cy="-41" r="4.5" fill="${accent}"/>
      <rect x="-26" y="-26" width="52" height="44" rx="12" fill="${skin}" stroke="${primary}" stroke-width="2.5"/>
      <rect x="-20" y="-16" width="40" height="24" rx="6" fill="#09090B"/>
      <rect x="-13" y="${(-9 - eyeH / 2).toFixed(1)}" width="8" height="${(eyeH * 1.4).toFixed(1)}" rx="2" fill="${accent}"/>
      <rect x="5" y="${(-9 - eyeH / 2).toFixed(1)}" width="8" height="${(eyeH * 1.4).toFixed(1)}" rx="2" fill="${accent}"/>
      <rect x="-8" y="1" width="16" height="${(mouthH * 0.6).toFixed(1)}" rx="2" fill="${accent}" opacity="0.85"/>
    `;
  } else if (arch === 'astronaut-explorer') {
    headMarkup = `
      <circle cx="0" cy="-2" r="28" fill="${primary}" stroke="${accent}" stroke-width="3"/>
      <ellipse cx="0" cy="-1" rx="20" ry="15" fill="#09090B" stroke="${accent}" stroke-width="1.5"/>
      <path d="M-12 -8 Q-4 -13 6 -10" fill="none" stroke="#FAFAFA" stroke-width="2.5" stroke-linecap="round" opacity="0.5"/>
    `;
  } else {
    const browShift = expr === 'serious' || expr === 'focused' ? 2 : expr === 'surprised' ? -3 : 0;
    const hairTop =
      arch === 'cyber-hacker'
        ? `<path d="M-27 6 C-30 -26 30 -26 27 6 L22 18 L-22 18 Z" fill="${primary}" stroke="${accent}" stroke-width="1.5"/>`
        : arch === 'detective-noir'
          ? `<rect x="-32" y="-24" width="64" height="6" rx="3" fill="${hair}"/><path d="M-20 -24 L-14 -40 L14 -40 L20 -24 Z" fill="${hair}" stroke="${accent}" stroke-width="1.2"/>`
          : arch === 'cartoon-creator'
            ? `<path d="M-24 -6 C-26 -34 26 -34 24 -6 C14 -16 -14 -16 -24 -6 Z" fill="${hair}"/>`
            : `<path d="M-23 -8 C-23 -30 23 -30 23 -8 C15 -14 -15 -14 -23 -8 Z" fill="${hair}"/>`;

    headMarkup = `
      ${arch === 'cyber-hacker' ? hairTop : ''}
      <circle cx="0" cy="0" r="24" fill="${skin}" stroke="#27272A" stroke-width="1.5"/>
      ${arch !== 'cyber-hacker' ? hairTop : ''}
      <line x1="-13" y1="${(-10 + browShift).toFixed(1)}" x2="-4" y2="${(-10 + (expr === 'serious' ? 2 : 0)).toFixed(1)}" stroke="#09090B" stroke-width="2" stroke-linecap="round"/>
      <line x1="4" y1="${(-10 + (expr === 'serious' ? 2 : 0)).toFixed(1)}" x2="13" y2="${(-10 + browShift).toFixed(1)}" stroke="#09090B" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="-8.5" cy="-3.5" rx="3.2" ry="${eyeH.toFixed(1)}" fill="#09090B"/>
      <ellipse cx="8.5" cy="-3.5" rx="3.2" ry="${eyeH.toFixed(1)}" fill="#09090B"/>
      <path d="M-7 8 Q0 ${(8 + mouthH + mouthSmile).toFixed(1)} 7 8 Q0 ${(8 + mouthSmile * 0.4).toFixed(1)} -7 8 Z" fill="#09090B"/>
    `;
  }

  // Acessórios na cabeça
  const headAcc =
    bp.accessory === 'glasses'
      ? `<rect x="-16" y="-8" width="13" height="9" rx="2.5" fill="none" stroke="#09090B" stroke-width="2.2"/><rect x="3" y="-8" width="13" height="9" rx="2.5" fill="none" stroke="#09090B" stroke-width="2.2"/><line x1="-3" y1="-4" x2="3" y2="-4" stroke="#09090B" stroke-width="2"/>`
      : bp.accessory === 'headphones'
        ? `<path d="M-25 0 C-28 -30 28 -30 25 0" fill="none" stroke="${accent}" stroke-width="4"/><rect x="-29" y="-6" width="8" height="16" rx="4" fill="${accent}"/><rect x="21" y="-6" width="8" height="16" rx="4" fill="${accent}"/>`
        : bp.accessory === 'hat' && arch !== 'detective-noir'
          ? `<rect x="-28" y="-23" width="56" height="5" rx="2.5" fill="${accent}"/><path d="M-18 -23 L-14 -37 L14 -37 L18 -23 Z" fill="${primary}"/>`
          : '';

  // Detalhe de roupa no tronco
  const torsoDetail =
    arch === 'narrator-pro' || arch === 'teacher-mentor'
      ? `<polygon points="0,-28 -10,-6 0,2 10,-6" fill="${accent}"/><line x1="0" y1="2" x2="0" y2="34" stroke="${accent}" stroke-width="2" opacity="0.5"/>`
      : arch === 'robot-ai-assistant'
        ? `<rect x="-14" y="-14" width="28" height="20" rx="5" fill="#09090B" stroke="${accent}" stroke-width="1.5"/><circle cx="-6" cy="-4" r="2.5" fill="${accent}"/><circle cx="6" cy="-4" r="2.5" fill="${accent}"/>`
        : arch === 'astronaut-explorer'
          ? `<rect x="-14" y="-14" width="28" height="16" rx="4" fill="${accent}" opacity="0.65"/>`
          : '';

  const capeBehind =
    bp.accessory === 'cape'
      ? `<path d="M-24 -26 L-44 56 Q0 68 44 56 L24 -26 Z" fill="#27272A" stroke="${accent}" stroke-width="1.5" opacity="0.88"/>`
      : '';

  const handMic =
    bp.accessory === 'microphone'
      ? `<g transform="translate(0,22)"><rect x="-2" y="-4" width="4" height="14" rx="2" fill="#27272A"/><circle cx="0" cy="-7" r="5" fill="${accent}" stroke="#09090B" stroke-width="1.5"/></g>`
      : '';

  return `<svg viewBox="0 0 200 280" width="200" height="280" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="100" cy="252" rx="42" ry="8" fill="rgba(0,0,0,0.48)"/>
    <g transform="translate(${(100 + pose.rootX).toFixed(1)},${(140 + pose.rootY).toFixed(1)}) rotate(${pose.torsoTilt.toFixed(1)})">
      ${capeBehind}
      <!-- Perna Esquerda: Hip -> Thigh -> Knee -> Shin -> Foot -->
      <g transform="translate(-14,36) rotate(${pose.leftThighDeg.toFixed(1)})">
        <rect x="-7.5" y="0" width="15" height="32" rx="7" fill="#27272A"/>
        <g transform="translate(0,28) rotate(${pose.leftShinDeg.toFixed(1)})">
          <rect x="-6.5" y="0" width="13" height="32" rx="6" fill="#18181B"/>
          <ellipse cx="4" cy="33" rx="11" ry="5" fill="${accent}"/>
        </g>
      </g>
      <!-- Perna Direita: Hip -> Thigh -> Knee -> Shin -> Foot -->
      <g transform="translate(14,36) rotate(${pose.rightThighDeg.toFixed(1)})">
        <rect x="-7.5" y="0" width="15" height="32" rx="7" fill="#27272A"/>
        <g transform="translate(0,28) rotate(${pose.rightShinDeg.toFixed(1)})">
          <rect x="-6.5" y="0" width="13" height="32" rx="6" fill="#18181B"/>
          <ellipse cx="4" cy="33" rx="11" ry="5" fill="${accent}"/>
        </g>
      </g>

      <!-- Braço Esquerdo: Shoulder -> UpperArm -> Elbow -> Forearm -> Hand -->
      <g transform="translate(-27,-22) rotate(${pose.leftUpperArmDeg.toFixed(1)})">
        <rect x="-6" y="0" width="12" height="27" rx="6" fill="${primary}" stroke="${accent}" stroke-width="1"/>
        <g transform="translate(0,24) rotate(${pose.leftForearmDeg.toFixed(1)})">
          <rect x="-5.2" y="0" width="10.4" height="24" rx="5" fill="${accent}"/>
          <circle cx="0" cy="25" r="5.5" fill="${skin}"/>
        </g>
      </g>

      <!-- Tronco -->
      <rect x="-26" y="-32" width="52" height="72" rx="16" fill="${primary}" stroke="${accent}" stroke-width="1.5"/>
      ${torsoDetail}

      <!-- Cabeça: Neck -> Head -->
      <rect x="-6" y="-42" width="12" height="14" rx="4" fill="${skin}"/>
      <g transform="translate(0,-62) rotate(${pose.headTilt.toFixed(1)})">
        ${headMarkup}
        ${headAcc}
      </g>

      <!-- Braço Direito (em frente ao tronco): Shoulder -> UpperArm -> Elbow -> Forearm -> Hand -->
      <g transform="translate(27,-22) rotate(${pose.rightUpperArmDeg.toFixed(1)})">
        <rect x="-6" y="0" width="12" height="27" rx="6" fill="${primary}" stroke="${accent}" stroke-width="1"/>
        <g transform="translate(0,24) rotate(${pose.rightForearmDeg.toFixed(1)})">
          <rect x="-5.2" y="0" width="10.4" height="24" rx="5" fill="${accent}"/>
          <circle cx="0" cy="25" r="5.5" fill="${skin}"/>
          ${handMic}
        </g>
      </g>
    </g>
  </svg>`;
}

/**
 * Constrói Rig 3D hierárquico de 14 juntas em Three.js compatível com poseAt().
 */
export function buildCharacter3DRig(bp: CharacterBlueprint): {
  root: THREE.Group;
  applyPose: (
    t: number,
    action: CharacterActionKind,
    isSpeaking?: boolean,
    targetPoint?: { x: number; y: number }
  ) => void;
} {
  const arch = canonicalArchetype(bp.archetype);
  const root = new THREE.Group();
  root.name = bp.id;

  const matBody = new THREE.MeshStandardMaterial({
    color: bp.primaryColor ?? '#52525B',
    roughness: 0.45,
    metalness: arch === 'robot-ai-assistant' ? 0.55 : 0.15,
  });
  const matLimb = new THREE.MeshStandardMaterial({
    color: bp.accentColor ?? '#E4E4E7',
    roughness: 0.35,
    metalness: 0.25,
  });
  const matSkin = new THREE.MeshStandardMaterial({
    color: bp.skinColor ?? '#D4D4D8',
    roughness: 0.45,
  });
  const matDark = new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.6 });

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.95;
  root.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(
    arch === 'minimal-mascot'
      ? new THREE.CapsuleGeometry(0.32, 0.42, 8, 16)
      : new THREE.BoxGeometry(0.58, 0.78, 0.32),
    matBody
  );
  torsoGroup.add(torsoMesh);

  // Cabeça
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.64;
  torsoGroup.add(headGroup);

  const headMesh = new THREE.Mesh(
    arch === 'robot-ai-assistant'
      ? new THREE.BoxGeometry(0.52, 0.46, 0.46)
      : new THREE.SphereGeometry(0.28, 18, 18),
    matSkin
  );
  headGroup.add(headMesh);

  // Visor / olhos 3D
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), matDark);
  visor.position.set(0, 0.03, 0.23);
  headGroup.add(visor);

  if (arch === 'robot-ai-assistant') {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), matLimb);
    ant.position.y = 0.32;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), matLimb);
    tip.position.y = 0.44;
    headGroup.add(ant, tip);
  }

  // Helper para criar membro 2-ossos (upper -> lower)
  const makeLimb = (
    x: number,
    y: number,
    r: number,
    upperH: number,
    lowerH: number,
    matU: THREE.Material,
    matL: THREE.Material
  ) => {
    const upper = new THREE.Group();
    upper.position.set(x, y, 0);
    const uMesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, upperH, 10), matU);
    uMesh.position.y = -upperH / 2;
    upper.add(uMesh);

    const lower = new THREE.Group();
    lower.position.y = -upperH;
    const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r * 0.8, lowerH, 10), matL);
    lMesh.position.y = -lowerH / 2;
    lower.add(lMesh);
    upper.add(lower);

    return { upper, lower };
  };

  const leftArm = makeLimb(-0.38, 0.3, 0.075, 0.34, 0.3, matBody, matLimb);
  const rightArm = makeLimb(0.38, 0.3, 0.075, 0.34, 0.3, matBody, matLimb);
  torsoGroup.add(leftArm.upper, rightArm.upper);

  const leftLeg = makeLimb(-0.16, -0.38, 0.085, 0.38, 0.36, matDark, matDark);
  const rightLeg = makeLimb(0.16, -0.38, 0.085, 0.38, 0.36, matDark, matDark);
  torsoGroup.add(leftLeg.upper, rightLeg.upper);

  const deg2rad = Math.PI / 180;
  const applyPose = (
    t: number,
    action: CharacterActionKind,
    isSpeaking = false,
    targetPoint?: { x: number; y: number }
  ) => {
    const isStatic = bp.motionBehavior === 'static';
    const p = poseAt(isStatic ? 0 : t, action, isStatic ? false : isSpeaking, targetPoint);
    root.position.y = -p.rootY * 0.012 - 0.15;
    torsoGroup.rotation.z = -p.torsoTilt * deg2rad;
    headGroup.rotation.z = -p.headTilt * deg2rad;
    headGroup.rotation.y = Math.sin((isStatic ? 0 : t) * 1.1) * 0.14;

    leftArm.upper.rotation.z = -p.leftUpperArmDeg * deg2rad;
    leftArm.lower.rotation.z = -p.leftForearmDeg * deg2rad;
    rightArm.upper.rotation.z = -p.rightUpperArmDeg * deg2rad;
    rightArm.lower.rotation.z = -p.rightForearmDeg * deg2rad;

    leftLeg.upper.rotation.x = p.leftThighDeg * deg2rad;
    leftLeg.lower.rotation.x = p.leftShinDeg * deg2rad;
    rightLeg.upper.rotation.x = p.rightThighDeg * deg2rad;
    rightLeg.lower.rotation.x = p.rightShinDeg * deg2rad;
  };

  return { root, applyPose };
}

export function formatCompactCharactersForPrompt(): string {
  return BUILTIN_PROCEDURAL_CHARACTERS.map(
    (c) =>
      `- \`${c.id}\` [${c.renderMode} · arch:${c.archetype} · action:${c.defaultAction || 'idle-breathe'}] — ${c.name}: ${c.description || ''}`
  ).join('\n');
}
