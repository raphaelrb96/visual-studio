/**
 * Visual Studio v7.0 — Etapa 12: Engine Multi-Modal de Personagens & Rigging Profissional
 *
 * REGRA v7.0 DE HERANÇA DE MARCA:
 * - Personagens PRESERVAM SUAS CORES PRÓPRIAS (NÃO recebem tint da paleta global da marca).
 * - Recebem apenas o acabamento/shader do Tema & Estilo Visual (27 Estilos: PBR, Toon/Anime, Clay, Wireframe, Retrô).
 *
 * Modalidades suportadas no mesmo contrato:
 * - '3d-avatar-gltf': Personagens 3D reais rigados (.glb/.gltf CC0/MIT com AnimationMixer + Morph Targets)
 * - '3d-vrm-avatar': Avatares 3D .VRM com @pixiv/three-vrm (Spring Bones + ExpressionManager lip-sync/blink)
 * - '3d-procedural-rig': Rig 3D PBR articulado de 14 juntas em Three.js com sombras e texturas procedurais
 * - '2d-vector-rig': Ilustração vetorial editorial 2D cut-out de 14 juntas com gradientes, sombras e IK 2-ossos
 * - 'ultrarealistic-photo-rig': Retrato/cutout ultra-realista 2.5D com respiração e gesto de fala
 * - 'ultrarealistic-video-avatar': Avatar em vídeo real/IA sincronizado com a timeline
 */
import * as THREE from 'three';
import { createStudioPhysicalMaterial } from './pbr-engine';

export type CharacterRenderMode =
  | '2d-vector-rig'
  | '3d-procedural-rig'
  | '3d-avatar-gltf'
  | '3d-vrm-avatar'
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
  /** URL de avatar 3D (.glb/.gltf/.vrm) para '3d-avatar-gltf' ou '3d-vrm-avatar' */
  model3dUrl?: string;
  /** HDRI 360° da Poly Haven (CC0) para iluminação realista do personagem 3D */
  hdriUrl?: string;
  /** Crédito/licença do modelo 3D CC0/MIT */
  sourceCredit?: string;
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

const STUDIO_HDRI_DEFAULT = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/poly_haven_studio_1k.hdr';
const ART_STUDIO_HDRI = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/art_studio_1k.hdr';
const NEON_STUDIO_HDRI = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/neon_photostudio_1k.hdr';
const ALPS_HDRI = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/alps_field_1k.hdr';

export const VERIFIED_GLB_CHARACTER_PRESETS: Array<{
  label: string;
  url: string;
  credit: string;
  clips: string;
}> = [
  {
    label: 'RobotExpressive (CC0 · 14 Animações)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    credit: 'Quaternius / Three.js (CC0 1.0)',
    clips: 'Idle, Walking, Running, Dance, Wave, Jump, Yes, No, ThumbsUp, Sitting, Punch',
  },
  {
    label: 'Xbot Futurista (Mixamo · Rigged)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Xbot.glb',
    credit: 'Mixamo / Three.js Examples',
    clips: 'idle, walk, run, sneak_pose, agree, headShake',
  },
  {
    label: 'Soldier Tático (Mixamo · Rigged)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb',
    credit: 'Mixamo / Three.js Examples',
    clips: 'Idle, Walk, Run',
  },
  {
    label: 'Michelle Apresentadora (Mixamo · Rigged)',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb',
    credit: 'Mixamo / Three.js Examples',
    clips: 'Samba Dancing / Expressive Rig',
  },
  {
    label: 'Raposa Mascote (Khronos · Rigged)',
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb',
    credit: 'Khronos glTF Sample Assets (CC-BY)',
    clips: 'Survey, Walk, Run',
  },
  {
    label: 'Explorador CesiumMan (Khronos · Rigged)',
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',
    credit: 'Khronos / Cesium (CC-BY)',
    clips: 'Walk Cycle',
  },
];

export const BUILTIN_PROCEDURAL_CHARACTERS: CharacterBlueprint[] = [
  {
    id: 'char-robot-ai',
    name: 'Robô Expressivo 3D (Rigged .GLB)',
    category: '3D Real Rigado (GLB/CC0)',
    description:
      'Personagem 3D completo com esqueleto real, 14 animações nativas (Wave, Walk, Run, Dance, Jump, ThumbsUp, Sitting) e morph targets faciais.',
    tags: ['robo', 'ia', 'glb', '3d-real', 'cc0', 'rigged'],
    archetype: 'robot-ai-assistant',
    renderMode: '3d-avatar-gltf',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'wave-hand',
    primaryColor: '#E59A3C',
    accentColor: '#3A4556',
    skinColor: '#D6D9DF',
    hairColor: '#27272A',
    accessory: 'none',
    expression: 'excited',
    model3dUrl:
      'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    hdriUrl: STUDIO_HDRI_DEFAULT,
    sourceCredit: 'Quaternius / Three.js (CC0 1.0)',
  },
  {
    id: 'char-xbot-cyber',
    name: 'Apresentador Cyber Xbot 3D (.GLB)',
    category: '3D Real Rigado (GLB/CC0)',
    description:
      'Humanoide biomecânico articulado com esqueletização Mixamo completa (idle, walk, run, gestos de concordância) e acabamento PBR metálico.',
    tags: ['xbot', 'futurista', 'cyber', 'glb', '3d-real'],
    archetype: 'cyber-hacker',
    renderMode: '3d-avatar-gltf',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'walk-cycle',
    primaryColor: '#2B3A4A',
    accentColor: '#38BDF8',
    skinColor: '#CBD5E1',
    hairColor: '#0F172A',
    accessory: 'none',
    expression: 'focused',
    model3dUrl:
      'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Xbot.glb',
    hdriUrl: NEON_STUDIO_HDRI,
    sourceCredit: 'Mixamo / Three.js Examples',
  },
  {
    id: 'char-soldier-doc',
    name: 'Agente Tático Documentário 3D (.GLB)',
    category: '3D Real Rigado (GLB/CC0)',
    description:
      'Personagem humanoide realista com texturas PBR militares e ciclos de patrulha (Idle, Walk, Run) para documentários, ação e curtas.',
    tags: ['documentario', 'acao', 'realista', 'glb', '3d-real'],
    archetype: 'detective-noir',
    renderMode: '3d-avatar-gltf',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    defaultAction: 'walk-cycle',
    primaryColor: '#4A5546',
    accentColor: '#8B7D6B',
    skinColor: '#D6A88A',
    hairColor: '#29221E',
    accessory: 'none',
    expression: 'serious',
    model3dUrl:
      'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb',
    hdriUrl: ART_STUDIO_HDRI,
    sourceCredit: 'Mixamo / Three.js Examples',
  },
  {
    id: 'char-michelle-host',
    name: 'Apresentadora 3D Estilizada (.GLB)',
    category: '3D Real Rigado (GLB/CC0)',
    description:
      'Personagem humana estilizada 3D com malha suave, esqueleto completo e iluminação cinematográfica HDRI 360°.',
    tags: ['apresentadora', 'personagem', '3d-real', 'glb', 'historia'],
    archetype: 'narrator-pro',
    renderMode: '3d-avatar-gltf',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'jump-celebrate',
    primaryColor: '#7C4D62',
    accentColor: '#E5D3B3',
    skinColor: '#D9A78B',
    hairColor: '#2A1D19',
    accessory: 'none',
    expression: 'happy',
    model3dUrl:
      'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb',
    hdriUrl: STUDIO_HDRI_DEFAULT,
    sourceCredit: 'Mixamo / Three.js Examples',
  },
  {
    id: 'char-fox-mascot',
    name: 'Raposa Mascote Animada 3D (.GLB)',
    category: '3D Real Rigado (GLB/CC0)',
    description:
      'Mascote animal 3D low-poly estilizado com 3 animações orgânicas (Survey, Walk, Run) perfeito para fábulas, histórias infantis e desenhos.',
    tags: ['mascote', 'raposa', 'desenho', 'historia', 'glb', '3d-real'],
    archetype: 'minimal-mascot',
    renderMode: '3d-avatar-gltf',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'walk-cycle',
    primaryColor: '#D96B27',
    accentColor: '#F5EFE6',
    skinColor: '#E58A49',
    hairColor: '#9C4212',
    accessory: 'none',
    expression: 'happy',
    model3dUrl:
      'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb',
    hdriUrl: ALPS_HDRI,
    sourceCredit: 'Khronos glTF Sample Assets (CC-BY)',
  },
  {
    id: 'char-astronaut-3d',
    name: 'Explorador Espacial 3D (.GLB)',
    category: '3D Real Rigado (GLB/CC0)',
    description:
      'Explorador 3D rigado em traje técnico com caminhada cíclica pronta para ficção científica, documentários espaciais e cenas educativas.',
    tags: ['astronauta', 'espaco', '3d-real', 'glb', 'ficcao'],
    archetype: 'astronaut-explorer',
    renderMode: '3d-avatar-gltf',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'walk-cycle',
    primaryColor: '#E2E6EC',
    accentColor: '#B85A34',
    skinColor: '#252B36',
    hairColor: '#1E242E',
    accessory: 'none',
    expression: 'focused',
    model3dUrl:
      'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',
    hdriUrl: ART_STUDIO_HDRI,
    sourceCredit: 'Khronos / Cesium (CC-BY)',
  },
  {
    id: 'char-narrator-pro',
    name: 'Narrador Editorial (2D Vetorial)',
    category: 'Ilustração Editorial 2D',
    description:
      'Apresentador ilustrado em vetor editorial com blazer alfaiatado, microfone de estúdio, sombreamento suave e lip-sync sincronizado.',
    tags: ['narrador', 'apresentador', 'explicador', '2d', 'editorial'],
    archetype: 'narrator-pro',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    primaryColor: '#2E3A4D',
    accentColor: '#B84A39',
    skinColor: '#ECC09E',
    hairColor: '#261C18',
    accessory: 'microphone',
    expression: 'happy',
  },
  {
    id: 'char-cartoon-creator',
    name: 'Criador Cartoon 2D',
    category: 'Ilustração Editorial 2D',
    description:
      'Personagem expressivo estilo cartoon editorial com moletom terracota, headphones de estúdio e rig completo de 14 juntas.',
    tags: ['cartoon', 'desenho', 'historia', 'criador', '2d'],
    archetype: 'cartoon-creator',
    renderMode: '2d-vector-rig',
    realismTier: 'cartoon',
    motionBehavior: 'animated',
    defaultAction: 'walk-cycle',
    primaryColor: '#C2593F',
    accentColor: '#F2E7D8',
    skinColor: '#E8B896',
    hairColor: '#2A1E17',
    accessory: 'headphones',
    expression: 'happy',
  },
  {
    id: 'char-detective-noir',
    name: 'Detetive Noir (Documentário)',
    category: 'Ilustração Editorial 2D',
    description:
      'Investigador clássico de fedora e sobretudo caqui-grafite com sombras dramáticas para documentários, mistério e true crime.',
    tags: ['noir', 'documentario', 'true-crime', 'detetive', 'curta'],
    archetype: 'detective-noir',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'think-chin',
    primaryColor: '#3B3F46',
    accentColor: '#A98A63',
    skinColor: '#DFB699',
    hairColor: '#191716',
    accessory: 'hat',
    expression: 'serious',
  },
  {
    id: 'char-teacher-mentor',
    name: 'Mentor & Professor 2D',
    category: 'Ilustração Editorial 2D',
    description:
      'Personagem didático de blazer verde-musgo e óculos tartaruga com solver analítico IK de 2 ossos para apontar quadros e gráficos.',
    tags: ['professor', 'mentor', 'aula', 'tutorial', '2d'],
    archetype: 'teacher-mentor',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'point-to-target',
    primaryColor: '#3A5A50',
    accentColor: '#EDE6D6',
    skinColor: '#E2B492',
    hairColor: '#5B5652',
    accessory: 'glasses',
    expression: 'focused',
  },
  {
    id: 'char-cyber-hacker',
    name: 'Dev / Engenheiro Tech 2D',
    category: 'Ilustração Editorial 2D',
    description:
      'Personagem tech de capuz escuro e headset luminoso ideal para cenas de código, bastidores de IA e explicadores de produto.',
    tags: ['dev', 'codigo', 'hacker', 'tech', '2d'],
    archetype: 'cyber-hacker',
    renderMode: '2d-vector-rig',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    defaultAction: 'sit-typing',
    primaryColor: '#232834',
    accentColor: '#34D399',
    skinColor: '#D6A484',
    hairColor: '#111318',
    accessory: 'headphones',
    expression: 'focused',
  },
  {
    id: 'char-minimal-mascot-3d',
    name: 'Mascote Estúdio PBR 3D',
    category: '3D Procedural PBR',
    description:
      'Mascote 3D esculpido em cápsulas suaves com materiais PBR (tecido, metal escovado, visor clearcoat) e sombras de estúdio HDRI.',
    tags: ['mascote', '3d', 'pbr', 'procedural'],
    archetype: 'minimal-mascot',
    renderMode: '3d-procedural-rig',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'present-board',
    primaryColor: '#4B5B6E',
    accentColor: '#D97B48',
    skinColor: '#ECEEF2',
    hairColor: '#272B33',
    accessory: 'cape',
    expression: 'happy',
    hdriUrl: STUDIO_HDRI_DEFAULT,
  },
  {
    id: 'char-vrm-anime-avatar',
    name: 'Avatar Anime / VTuber (.VRM)',
    category: 'Avatares VRM & Ultra-Realistas',
    description:
      'Engine nativa @pixiv/three-vrm pronta para qualquer arquivo .vrm (VRoid Studio) com física de cabelo/roupa, piscar e lip-sync automático.',
    tags: ['vrm', 'anime', 'vtuber', 'avatar', '3d'],
    archetype: 'minimal-mascot',
    renderMode: '3d-vrm-avatar',
    realismTier: 'stylized-3d',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    primaryColor: '#3F4B62',
    accentColor: '#E07A5F',
    skinColor: '#F4D4BC',
    hairColor: '#25293A',
    accessory: 'headphones',
    expression: 'happy',
    model3dUrl: '',
    hdriUrl: STUDIO_HDRI_DEFAULT,
    sourceCredit: '@pixiv/three-vrm (MIT)',
  },
  {
    id: 'char-ultrareal-presenter',
    name: 'Apresentador Ultra-Realista (Foto/Vídeo IA)',
    category: 'Avatares VRM & Ultra-Realistas',
    description:
      'Personagem real ou avatar ultra-realista em PNG cutout ou vídeo MP4 com respiração 2.5D, micro-inclinação e sincronia de fala.',
    tags: ['ultrarealista', 'avatar', 'real', 'humano', 'documentario'],
    archetype: 'narrator-pro',
    renderMode: 'ultrarealistic-photo-rig',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    defaultAction: 'talk-gesture',
    primaryColor: '#2D343E',
    accentColor: '#D4B483',
    skinColor: '#E2B394',
    hairColor: '#1E1A18',
    accessory: 'none',
    expression: 'neutral',
    aiPrompt:
      'Ultra-realistic studio portrait of a charismatic creative director wearing matte charcoal blazer, soft 3-point cinema rim light, transparent PNG cutout',
  },
  {
    id: 'char-3d-avatar-gltf',
    name: 'Avatar 3D Customizado (.GLB / .GLTF)',
    category: 'Avatares VRM & Ultra-Realistas',
    description:
      'Slot universal para qualquer avatar .glb/.gltf (Ready Player Me, Mixamo, Blender, Sketchfab) com iluminação HDRI e detecção automática de animações.',
    tags: ['gltf', 'glb', 'avatar-3d', 'realista', 'custom'],
    archetype: 'robot-ai-assistant',
    renderMode: '3d-avatar-gltf',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    defaultAction: 'idle-breathe',
    primaryColor: '#3E4C5E',
    accentColor: '#E5E7EB',
    skinColor: '#D4D4D8',
    model3dUrl:
      'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    hdriUrl: STUDIO_HDRI_DEFAULT,
    sourceCredit: 'glTF 2.0 / PBR Ready',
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
 * Mapeia nossas 10 ações semânticas da timeline para o melhor AnimationClip real
 * dentro de um arquivo .glb/.gltf (RobotExpressive, Xbot, Soldier, Fox, Mixamo, etc.).
 */
export function matchGltfClipForAction(
  clips: THREE.AnimationClip[],
  action: CharacterActionKind
): THREE.AnimationClip | null {
  if (!clips || clips.length === 0) return null;

  const patternsByAction: Record<CharacterActionKind, RegExp[]> = {
    'idle-breathe': [/^idle$/i, /idle/i, /survey/i, /standing/i],
    'walk-cycle': [/walk/i, /march/i, /patrol/i, /run/i],
    'run-cycle': [/run/i, /sprint/i, /gallop/i, /walk/i],
    'wave-hand': [/wave/i, /hello/i, /greet/i, /thumbs/i, /dance/i],
    'jump-celebrate': [/jump/i, /dance/i, /cheer/i, /thumbs/i, /samba/i],
    'talk-gesture': [/yes/i, /agree/i, /talk/i, /thumbs/i, /wave/i, /standing/i, /idle/i],
    'sit-typing': [/sit/i, /typing/i, /crouch/i, /sneak/i, /idle/i],
    'think-chin': [/survey/i, /headshake/i, /^no$/i, /standing/i, /idle/i],
    'point-to-target': [/punch/i, /point/i, /thumbs/i, /wave/i, /standing/i],
    'present-board': [/thumbs/i, /wave/i, /yes/i, /agree/i, /standing/i],
  };

  const patterns = patternsByAction[action] || [/idle/i];
  for (const rx of patterns) {
    const found = clips.find((c) => rx.test(c.name));
    if (found) return found;
  }
  return clips[0];
}

/**
 * Solver analítico de Cinemática Inversa (IK) de 2 ossos usando a Lei dos Cossenos.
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

  const targetAngle = Math.atan2(ty, tx);
  const cosShoulder =
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist);
  const shoulderOffset = Math.acos(Math.max(-1, Math.min(1, cosShoulder)));

  const cosElbow =
    (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen);
  const elbowInner = Math.acos(Math.max(-1, Math.min(1, cosElbow)));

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
  const blinkCycle = t % 3.4;
  const eyeBlink = blinkCycle > 3.24 ? Math.sin(((blinkCycle - 3.24) / 0.16) * Math.PI) : 0;
  const mouthOpen = isSpeaking
    ? Math.max(0.08, Math.abs(Math.sin(t * 14.5) * 0.65 + Math.sin(t * 23.1) * 0.35))
    : 0.05;

  const pack = (
    p: Omit<RigPoseAngles, 'leftArmDeg' | 'rightArmDeg' | 'leftLegDeg' | 'rightLegDeg'>
  ): RigPoseAngles => ({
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
 * Helper leve para escurecer/clarear cores hexadecimais no sombreamento vetorial 2D.
 */
function shadeHex(hex: string, pct: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + Math.round(2.55 * pct)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + Math.round(2.55 * pct)));
  const b = Math.min(255, Math.max(0, (num & 255) + Math.round(2.55 * pct)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Renderiza personagem 2D Editorial Vetorial de 14 juntas no instante t
 * com gradientes de iluminação, contorno orgânico, cabelo esculpido, brilho nos olhos e alfaiataria.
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

  const uid = bp.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'char';
  const primary = bp.primaryColor ?? '#2E3A4D';
  const primaryDark = shadeHex(primary, -18);
  const primaryLight = shadeHex(primary, 14);
  const accent = bp.accentColor ?? '#E4E4E7';
  const skin = bp.skinColor ?? '#ECC09E';
  const skinShadow = shadeHex(skin, -15);
  const hair = bp.hairColor ?? '#241B17';
  const hairHighlight = shadeHex(hair, 18);
  const expr = bp.expression ?? 'neutral';

  const eyeH = Math.max(0.55, 3.6 * (1 - pose.eyeBlink));
  const mouthH = 2.0 + pose.mouthOpen * 7.8;
  const mouthSmile = expr === 'happy' || expr === 'excited' ? 2.4 : expr === 'serious' ? -1.4 : 0.4;

  // Cabeça específica por arquétipo com sombreamento editorial
  let headMarkup = '';
  if (arch === 'robot-ai-assistant') {
    headMarkup = `
      <line x1="0" y1="-26" x2="0" y2="-40" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="0" cy="-42" r="5" fill="${accent}"/>
      <circle cx="-1.5" cy="-43.5" r="1.8" fill="#FFFFFF" opacity="0.8"/>
      <rect x="-27" y="-26" width="54" height="45" rx="14" fill="url(#${uid}-skin)" stroke="${primaryDark}" stroke-width="2"/>
      <rect x="-22" y="-17" width="44" height="26" rx="8" fill="#0B0E14" stroke="#2D3748" stroke-width="1.2"/>
      <path d="M-18 -13 Q0 -16 18 -13" stroke="#FFFFFF" stroke-width="1.5" opacity="0.22" fill="none" stroke-linecap="round"/>
      <rect x="-14" y="${(-9.5 - eyeH / 2).toFixed(1)}" width="9" height="${(eyeH * 1.45).toFixed(1)}" rx="3" fill="${accent}"/>
      <rect x="5" y="${(-9.5 - eyeH / 2).toFixed(1)}" width="9" height="${(eyeH * 1.45).toFixed(1)}" rx="3" fill="${accent}"/>
      <rect x="-9" y="1" width="18" height="${(mouthH * 0.55).toFixed(1)}" rx="2.5" fill="${accent}" opacity="0.88"/>
    `;
  } else if (arch === 'astronaut-explorer') {
    headMarkup = `
      <circle cx="0" cy="-2" r="29" fill="url(#${uid}-body)" stroke="${accent}" stroke-width="2.5"/>
      <ellipse cx="0" cy="-1" rx="21" ry="16" fill="#0D131E" stroke="${accent}" stroke-width="1.5"/>
      <path d="M-14 -8 Q-4 -15 8 -10" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
      <circle cx="-11" cy="-2" r="2.2" fill="#FFFFFF" opacity="0.35"/>
    `;
  } else {
    const browShift = expr === 'serious' || expr === 'focused' ? 2.2 : expr === 'surprised' ? -3 : 0;
    const hairBack =
      arch === 'cyber-hacker'
        ? `<path d="M-30 12 C-34 -28 34 -28 30 12 L24 22 L-24 22 Z" fill="url(#${uid}-body)" stroke="${primaryDark}" stroke-width="1.5"/>`
        : '';
    const hairFront =
      arch === 'cyber-hacker'
        ? `<path d="M-24 -10 C-18 -26 18 -26 24 -10 C12 -18 -12 -18 -24 -10 Z" fill="${hair}"/>`
        : arch === 'detective-noir'
          ? `<path d="M-34 -18 Q0 -23 34 -18 L31 -13 Q0 -17 -31 -13 Z" fill="${hair}"/>
             <path d="M-21 -18 L-15 -38 Q0 -42 15 -38 L21 -18 Z" fill="${hair}" stroke="${accent}" stroke-width="1.1"/>
             <path d="M-19 -20 Q0 -23 19 -20" stroke="${accent}" stroke-width="3" fill="none"/>`
          : arch === 'cartoon-creator'
            ? `<path d="M-25 -4 C-28 -36 24 -38 26 -8 C20 -18 8 -14 2 -20 C-8 -12 -18 -16 -25 -4 Z" fill="${hair}"/>
               <path d="M-12 -24 Q0 -30 12 -23" stroke="${hairHighlight}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.6"/>`
            : `<path d="M-24 -6 C-25 -32 25 -32 24 -6 C16 -16 4 -19 -6 -16 C-15 -14 -20 -10 -24 -6 Z" fill="${hair}"/>
               <path d="M-10 -22 Q2 -26 13 -20" stroke="${hairHighlight}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.55"/>`;

    headMarkup = `
      ${hairBack}
      <!-- Orelhas -->
      <ellipse cx="-24" cy="1" rx="4.5" ry="6.2" fill="${skinShadow}"/>
      <ellipse cx="24" cy="1" rx="4.5" ry="6.2" fill="${skinShadow}"/>
      <!-- Cabeça oval esculpida -->
      <rect x="-23.5" y="-25" width="47" height="50" rx="22" fill="url(#${uid}-skin)" stroke="${skinShadow}" stroke-width="1.2"/>
      <!-- Bochechas suaves -->
      <ellipse cx="-13" cy="5.5" rx="4.5" ry="2.4" fill="#D97066" opacity="0.22"/>
      <ellipse cx="13" cy="5.5" rx="4.5" ry="2.4" fill="#D97066" opacity="0.22"/>
      <!-- Nariz editorial -->
      <path d="M0 -3 L1.8 3.5 Q0 4.8 -1.6 3.8" fill="none" stroke="${skinShadow}" stroke-width="1.6" stroke-linecap="round"/>
      ${hairFront}
      <!-- Sobrancelhas -->
      <path d="M-14 ${(-10 + browShift).toFixed(1)} Q-9 ${(-12 + browShift * 0.4).toFixed(1)} -4 ${(-10 + (expr === 'serious' ? 2 : 0)).toFixed(1)}" fill="none" stroke="${hair}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M4 ${(-10 + (expr === 'serious' ? 2 : 0)).toFixed(1)} Q9 ${(-12 + browShift * 0.4).toFixed(1)} 14 ${(-10 + browShift).toFixed(1)}" fill="none" stroke="${hair}" stroke-width="2.2" stroke-linecap="round"/>
      <!-- Olhos com catchlight -->
      <ellipse cx="-8.8" cy="-3.2" rx="3.4" ry="${eyeH.toFixed(1)}" fill="#141418"/>
      <ellipse cx="8.8" cy="-3.2" rx="3.4" ry="${eyeH.toFixed(1)}" fill="#141418"/>
      ${eyeH > 1.8 ? `<circle cx="-9.8" cy="-4.3" r="1.15" fill="#FFFFFF"/><circle cx="7.8" cy="-4.3" r="1.15" fill="#FFFFFF"/>` : ''}
      <!-- Boca com lip-sync -->
      <path d="M-7.5 10.5 Q0 ${(10.5 + mouthH + mouthSmile).toFixed(1)} 7.5 10.5 Q0 ${(10.5 + mouthSmile * 0.4).toFixed(1)} -7.5 10.5 Z" fill="#4A1D24"/>
      ${pose.mouthOpen > 0.3 ? `<path d="M-4.5 11.2 Q0 12.6 4.5 11.2" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" fill="none"/>` : ''}
    `;
  }

  // Acessórios na cabeça
  const headAcc =
    bp.accessory === 'glasses'
      ? `<rect x="-17" y="-8.5" width="14" height="10" rx="3.2" fill="rgba(255,255,255,0.12)" stroke="#1D1A18" stroke-width="2.1"/>
         <rect x="3" y="-8.5" width="14" height="10" rx="3.2" fill="rgba(255,255,255,0.12)" stroke="#1D1A18" stroke-width="2.1"/>
         <line x1="-3" y1="-4" x2="3" y2="-4" stroke="#1D1A18" stroke-width="2"/>`
      : bp.accessory === 'headphones'
        ? `<path d="M-26 0 C-30 -34 30 -34 26 0" fill="none" stroke="#1E232B" stroke-width="4.5"/>
           <rect x="-30" y="-7" width="8.5" height="18" rx="4.2" fill="#1E232B" stroke="${accent}" stroke-width="1.4"/>
           <rect x="21.5" y="-7" width="8.5" height="18" rx="4.2" fill="#1E232B" stroke="${accent}" stroke-width="1.4"/>
           <circle cx="-25.8" cy="2" r="2.2" fill="${accent}"/>
           <circle cx="25.8" cy="2" r="2.2" fill="${accent}"/>`
        : bp.accessory === 'hat' && arch !== 'detective-noir'
          ? `<rect x="-29" y="-22" width="58" height="5" rx="2.5" fill="${accent}"/><path d="M-19 -22 L-14 -37 L14 -37 L19 -22 Z" fill="${primaryDark}"/>`
          : '';

  // Detalhe editorial de alfaiataria/roupa no tronco
  const torsoDetail =
    arch === 'narrator-pro' || arch === 'teacher-mentor'
      ? `<polygon points="-10,-32 0,-2 10,-32" fill="#F4F2EE"/>
         <polygon points="-2.5,-28 2.5,-28 4,-6 0,2 -4,-6" fill="${accent}"/>
         <path d="M-10,-32 L-16,-14 L-3,-2" fill="${primaryLight}" opacity="0.5"/>
         <path d="M10,-32 L16,-14 L3,-2" fill="${primaryLight}" opacity="0.5"/>
         <circle cx="0" cy="14" r="2" fill="${primaryDark}"/>
         <circle cx="0" cy="25" r="2" fill="${primaryDark}"/>`
      : arch === 'detective-noir'
        ? `<polygon points="-11,-32 0,-6 11,-32" fill="${accent}" opacity="0.88"/>
           <rect x="-27" y="14" width="54" height="6" rx="2" fill="${primaryDark}"/>
           <rect x="-5" y="13" width="10" height="8" rx="1.5" fill="${accent}"/>`
        : arch === 'cartoon-creator' || arch === 'cyber-hacker'
          ? `<path d="M-12,-32 Q0,-22 12,-32" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.8"/>
             <line x1="-6" y1="-26" x2="-6" y2="-10" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
             <line x1="6" y1="-26" x2="6" y2="-10" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
             <path d="M-16,14 L16,14 L18,30 L-18,30 Z" fill="${primaryDark}" opacity="0.45"/>`
          : arch === 'robot-ai-assistant'
            ? `<rect x="-15" y="-14" width="30" height="22" rx="6" fill="#0B0E14" stroke="${accent}" stroke-width="1.5"/>
               <circle cx="-6" cy="-3" r="3" fill="${accent}"/>
               <circle cx="6" cy="-3" r="3" fill="${accent}"/>`
            : `<rect x="-14" y="-12" width="28" height="16" rx="5" fill="${accent}" opacity="0.72"/>`;

  const capeBehind =
    bp.accessory === 'cape'
      ? `<path d="M-24 -26 L-48 58 Q0 70 48 58 L24 -26 Z" fill="${primaryDark}" stroke="${accent}" stroke-width="1.5" opacity="0.92"/>`
      : '';

  const handMic =
    bp.accessory === 'microphone'
      ? `<g transform="translate(0,23)"><rect x="-2.2" y="-4" width="4.4" height="15" rx="2" fill="#27272A"/><circle cx="0" cy="-7.5" r="5.4" fill="#E4E4E7" stroke="#18181B" stroke-width="1.4"/><line x1="-4" y1="-7.5" x2="4" y2="-7.5" stroke="#52525B" stroke-width="1"/></g>`
      : '';

  return `<svg viewBox="0 0 200 280" width="200" height="280" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${uid}-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${primaryLight}"/>
        <stop offset="55%" stop-color="${primary}"/>
        <stop offset="100%" stop-color="${primaryDark}"/>
      </linearGradient>
      <radialGradient id="${uid}-skin" cx="38%" cy="32%" r="70%">
        <stop offset="0%" stop-color="${shadeHex(skin, 8)}"/>
        <stop offset="70%" stop-color="${skin}"/>
        <stop offset="100%" stop-color="${skinShadow}"/>
      </radialGradient>
      <radialGradient id="${uid}-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(0,0,0,0.52)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
    </defs>

    <ellipse cx="100" cy="254" rx="48" ry="10" fill="url(#${uid}-shadow)"/>

    <g transform="translate(${(100 + pose.rootX).toFixed(1)},${(142 + pose.rootY).toFixed(1)}) rotate(${pose.torsoTilt.toFixed(1)})">
      ${capeBehind}

      <!-- Perna Esquerda -->
      <g transform="translate(-13.5,35) rotate(${pose.leftThighDeg.toFixed(1)})">
        <rect x="-7.8" y="0" width="15.6" height="33" rx="7.5" fill="#22262F"/>
        <g transform="translate(0,28) rotate(${pose.leftShinDeg.toFixed(1)})">
          <rect x="-6.5" y="0" width="13" height="32" rx="6" fill="#181B22"/>
          <path d="M-7 29 Q4 26 14 32 Q14 37 -7 37 Z" fill="${accent}"/>
        </g>
      </g>

      <!-- Perna Direita -->
      <g transform="translate(13.5,35) rotate(${pose.rightThighDeg.toFixed(1)})">
        <rect x="-7.8" y="0" width="15.6" height="33" rx="7.5" fill="#2A2F3A"/>
        <g transform="translate(0,28) rotate(${pose.rightShinDeg.toFixed(1)})">
          <rect x="-6.5" y="0" width="13" height="32" rx="6" fill="#1C2029"/>
          <path d="M-7 29 Q4 26 14 32 Q14 37 -7 37 Z" fill="${accent}"/>
        </g>
      </g>

      <!-- Braço Esquerdo (atrás do tronco) -->
      <g transform="translate(-27,-22) rotate(${pose.leftUpperArmDeg.toFixed(1)})">
        <rect x="-6.5" y="0" width="13" height="28" rx="6.5" fill="${primaryDark}"/>
        <g transform="translate(0,24) rotate(${pose.leftForearmDeg.toFixed(1)})">
          <rect x="-5.4" y="0" width="10.8" height="24" rx="5.4" fill="${primary}"/>
          <circle cx="0" cy="25.5" r="5.6" fill="url(#${uid}-skin)"/>
        </g>
      </g>

      <!-- Tronco Editorial com Ombros Suaves -->
      <path d="M-28,-16 C-28,-30 -18,-34 0,-34 C18,-34 28,-30 28,-16 L25,36 C25,40 16,42 0,42 C-16,42 -25,40 -25,36 Z" fill="url(#${uid}-body)" stroke="${primaryDark}" stroke-width="1.3"/>
      ${torsoDetail}

      <!-- Pescoço com Sombra do Queixo -->
      <rect x="-6.5" y="-44" width="13" height="16" rx="5" fill="${skin}"/>
      <ellipse cx="0" cy="-38" rx="6.5" ry="3.2" fill="${skinShadow}" opacity="0.65"/>

      <!-- Cabeça -->
      <g transform="translate(0,-64) rotate(${pose.headTilt.toFixed(1)})">
        ${headMarkup}
        ${headAcc}
      </g>

      <!-- Braço Direito (à frente do tronco) -->
      <g transform="translate(27,-22) rotate(${pose.rightUpperArmDeg.toFixed(1)})">
        <rect x="-6.5" y="0" width="13" height="28" rx="6.5" fill="url(#${uid}-body)"/>
        <g transform="translate(0,24) rotate(${pose.rightForearmDeg.toFixed(1)})">
          <rect x="-5.4" y="0" width="10.8" height="24" rx="5.4" fill="${primaryLight}"/>
          <circle cx="0" cy="25.5" r="5.6" fill="url(#${uid}-skin)"/>
          ${handMic}
        </g>
      </g>
    </g>
  </svg>`;
}

/**
 * Constrói Rig 3D PBR hierárquico de 14 juntas em Three.js com cápsulas suaves,
 * materiais PBR (tecido, metal escovado, visor glossy), sombras e acessórios 3D.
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

  const isMetal = arch === 'robot-ai-assistant' || arch === 'astronaut-explorer';
  const matBody = createStudioPhysicalMaterial({
    color: bp.primaryColor ?? '#4B5B6E',
    preset: isMetal ? 'brushed-metal' : 'fabric-weave',
    metalness: isMetal ? 0.58 : 0.08,
    roughness: isMetal ? 0.34 : 0.72,
    clearcoat: isMetal ? 0.35 : 0.05,
  });
  const matLimb = createStudioPhysicalMaterial({
    color: bp.accentColor ?? '#D97B48',
    preset: isMetal ? 'anodized-carbon' : 'clay-matte',
    metalness: isMetal ? 0.45 : 0.12,
    roughness: isMetal ? 0.36 : 0.62,
    clearcoat: 0.2,
  });
  const matSkin = createStudioPhysicalMaterial({
    color: bp.skinColor ?? '#ECEEF2',
    preset: isMetal ? 'brushed-metal' : 'clay-matte',
    metalness: isMetal ? 0.32 : 0.04,
    roughness: isMetal ? 0.35 : 0.58,
    clearcoat: isMetal ? 0.3 : 0.1,
  });
  const matDark = createStudioPhysicalMaterial({
    color: '#1A1E26',
    preset: 'anodized-carbon',
    metalness: 0.35,
    roughness: 0.42,
    clearcoat: 0.45,
  });
  const matVisor = new THREE.MeshPhysicalMaterial({
    color: '#090D16',
    metalness: 0.85,
    roughness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const matEyeGlow = new THREE.MeshStandardMaterial({
    color: bp.accentColor ?? '#E4E4E7',
    emissive: new THREE.Color(bp.accentColor ?? '#E4E4E7'),
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.05;
  root.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 0.44, 10, 20),
    matBody
  );
  torsoMesh.scale.set(1.08, 1.0, 0.76);
  torsoGroup.add(torsoMesh);

  // Peitoral / badge no tronco
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.08), matLimb);
  chestPlate.position.set(0, 0.08, 0.2);
  torsoGroup.add(chestPlate);

  // Capa opcional 3D
  if (bp.accessory === 'cape') {
    const cape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.92, 4, 6),
      new THREE.MeshStandardMaterial({
        color: bp.accentColor ?? '#D97B48',
        roughness: 0.78,
        side: THREE.DoubleSide,
      })
    );
    cape.position.set(0, -0.1, -0.25);
    cape.rotation.x = 0.14;
    torsoGroup.add(cape);
  }

  // Pescoço e Cabeça
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 14), matDark);
  neck.position.y = 0.48;
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.74;
  torsoGroup.add(headGroup);

  const headMesh = new THREE.Mesh(
    arch === 'robot-ai-assistant'
      ? new THREE.CapsuleGeometry(0.24, 0.12, 10, 20)
      : new THREE.SphereGeometry(0.27, 24, 24),
    matSkin
  );
  headGroup.add(headMesh);

  // Visor curvo / olhos brilhantes
  const visor = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.2, 8, 16), matVisor);
  visor.rotation.z = Math.PI / 2;
  visor.position.set(0, 0.02, 0.21);
  headGroup.add(visor);

  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), matEyeGlow);
  leftEye.position.set(-0.085, 0.03, 0.28);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), matEyeGlow);
  rightEye.position.set(0.085, 0.03, 0.28);
  headGroup.add(leftEye, rightEye);

  // Orelhas / Headphones 3D
  if (bp.accessory === 'headphones' || arch === 'robot-ai-assistant') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 10, 24, Math.PI), matDark);
    headGroup.add(band);
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16), matLimb);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.28, 0, 0);
    const earR = earL.clone();
    earR.position.x = 0.28;
    headGroup.add(earL, earR);
  }

  if (arch === 'robot-ai-assistant') {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 10), matDark);
    ant.position.y = 0.34;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), matEyeGlow);
    tip.position.y = 0.45;
    headGroup.add(ant, tip);
  }

  // Helper para criar membro 2-ossos PBR com juntas esféricas e mão/sapato
  const makeLimb = (
    x: number,
    y: number,
    r: number,
    upperH: number,
    lowerH: number,
    matU: THREE.Material,
    matL: THREE.Material,
    isLeg = false
  ) => {
    const upper = new THREE.Group();
    upper.position.set(x, y, 0);
    const jointTop = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 14, 14), matDark);
    upper.add(jointTop);
    const uMesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, upperH - r * 1.2, 8, 14), matU);
    uMesh.position.y = -upperH / 2;
    upper.add(uMesh);

    const lower = new THREE.Group();
    lower.position.y = -upperH;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(r * 0.95, 12, 12), matDark);
    lower.add(elbow);
    const lMesh = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.88, lowerH - r, 8, 14), matL);
    lMesh.position.y = -lowerH / 2;
    lower.add(lMesh);

    const endTip = new THREE.Mesh(
      isLeg ? new THREE.CapsuleGeometry(r * 0.95, 0.12, 8, 12) : new THREE.SphereGeometry(r * 1.08, 14, 14),
      isLeg ? matLimb : matSkin
    );
    if (isLeg) {
      endTip.rotation.x = Math.PI / 2;
      endTip.position.set(0, -lowerH - 0.03, 0.06);
    } else {
      endTip.position.set(0, -lowerH - 0.03, 0);
    }
    lower.add(endTip);
    upper.add(lower);

    return { upper, lower };
  };

  const leftArm = makeLimb(-0.37, 0.28, 0.072, 0.34, 0.3, matBody, matLimb, false);
  const rightArm = makeLimb(0.37, 0.28, 0.072, 0.34, 0.3, matBody, matLimb, false);
  torsoGroup.add(leftArm.upper, rightArm.upper);

  const leftLeg = makeLimb(-0.15, -0.36, 0.082, 0.36, 0.34, matDark, matDark, true);
  const rightLeg = makeLimb(0.15, -0.36, 0.082, 0.36, 0.34, matDark, matDark, true);
  torsoGroup.add(leftLeg.upper, rightLeg.upper);

  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  const deg2rad = Math.PI / 180;
  const applyPose = (
    t: number,
    action: CharacterActionKind,
    isSpeaking = false,
    targetPoint?: { x: number; y: number }
  ) => {
    const isStatic = bp.motionBehavior === 'static';
    const p = poseAt(isStatic ? 0 : t, action, isStatic ? false : isSpeaking, targetPoint);
    root.position.y = -p.rootY * 0.012;
    torsoGroup.rotation.z = -p.torsoTilt * deg2rad;
    headGroup.rotation.z = -p.headTilt * deg2rad;
    headGroup.rotation.y = Math.sin((isStatic ? 0 : t) * 1.1) * 0.16;

    // Piscar olhos no rig 3D
    const eyeScaleY = Math.max(0.12, 1 - p.eyeBlink);
    leftEye.scale.y = eyeScaleY;
    rightEye.scale.y = eyeScaleY;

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
      `- \`${c.id}\` [${c.renderMode} · arch:${c.archetype} · action:${c.defaultAction || 'idle-breathe'}${c.sourceCredit ? ` · ${c.sourceCredit}` : ''}] — ${c.name}: ${c.description || ''}`
  ).join('\n');
}
