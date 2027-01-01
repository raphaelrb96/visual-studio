import type { EdgeTaskSubType } from '@/lib/ai/vturbo-core-types';
import type { AiProviderProfile } from '@/types/ai';
import type { RenderJobStatus } from '@/types/job-queue';
import type { UniversalPromptKind } from '@/types/prompt-schemas';

export type AgentLayer = 'pipeline' | 'asset_factory' | 'admin_ops';

export interface SpecialistIdentityRef {
  specialistId: string;
  specialistCode: string;
  specialistDisplayName: string;
  specialistLayer: AgentLayer;
  specialtyTag: string;
  subType: EdgeTaskSubType;
  promptKind?: UniversalPromptKind;
  accentColor?: string;
  avatarFile?: string;
}

export type MicrojobStepCode =
  | 'step_1_init'
  | 'step_2_tts'
  | 'step_3_temp_model'
  | 'step_4_checkpoint_1'
  | 'step_5_assets'
  | 'step_5_asset_item'
  | 'step_6_enrich'
  | 'step_6_enrich_scene'
  | 'step_6_specialist'
  | 'step_7_validate'
  | 'step_7_validate_scene'
  | 'step_8_render'
  | 'step_8_render_scene'
  | 'step_9_polish'
  | 'step_10_checkpoint_2'
  | 'step_11_mix_deliver'
  | 'step_11_concat'
  | 'step_11_audio_mix'
  | 'step_11_publish';

export type MicrojobNodeStatus =
  | 'pending'
  | 'running'
  | 'done'
  | 'error'
  | 'waiting_approval'
  | 'skipped';

export type SceneEngineMode = '2d-vector' | '3d-cinema' | 'ai-video-realistic';

export type MicrojobExecutionNature = 'ai' | 'code' | 'human';

export type Step3SubjobScope = 'bgm' | 'temp_model' | 'temp_scene' | 'temp_assemble' | 'both';

export type MicrojobArtifactKind =
  | 'manifest'
  | 'narration'
  | 'bgm'
  | 'temp_model'
  | 'image'
  | 'video'
  | 'scene_code'
  | 'validation'
  | 'render_block'
  | 'polish'
  | 'final_video';

export interface MicrojobAgentBranch {
  agentId: string;
  parentTaskId: string;
  stepCode: MicrojobStepCode;
  subjobRole?: 'bgm' | 'temp_model' | 'temp_scene' | 'temp_assemble';
  label: string;
  executionNature: MicrojobExecutionNature;
  engine: string;
  model?: string;
  voice?: string;
  speed?: string;
  styleId?: string;
  status: MicrojobNodeStatus;
  durationMs?: number;
  runsCount: number;
  createdAt: string;
  lastRunAt: string;
  specs: Record<string, string>;
  specialist?: SpecialistIdentityRef;
}

export interface MicrojobArtifactRecord {
  artifactId: string;
  parentTaskId: string;
  agentId: string;
  stepCode: MicrojobStepCode;
  kind: MicrojobArtifactKind;
  label: string;
  versionIndex: number;
  isSelected: boolean;
  createdAt: string;
  durationMs?: number;
  audioUrl?: string | null;
  bgmUrl?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  narrationText?: string | null;
  durationSec?: number;
  bgmName?: string | null;
  bgmMood?: string | null;
  bgmVolume?: number;
  tempModel?: TempModelArtifact | null;
  specs: Record<string, string>;
  meta?: Record<string, unknown>;
}

export const STEP_EXECUTION_META: Record<
  MicrojobStepCode,
  { nature: MicrojobExecutionNature; badgeLabel: string; shortPurpose: string }
> = {
  step_1_init: {
    nature: 'code',
    badgeLabel: 'Código',
    shortPurpose: 'Estrutura o workflow, valida cache IA e compila manifesto (0ms)',
  },
  step_2_tts: {
    nature: 'ai',
    badgeLabel: 'IA Voz',
    shortPurpose: 'Síntese neural de narração e durações reais',
  },
  step_3_temp_model: {
    nature: 'ai',
    badgeLabel: 'IA + Catálogo',
    shortPurpose: '3.1 BGM (Sonic) + 3.2.N Efeito por Cena (Echo) + 3.3 Montagem Final',
  },
  step_4_checkpoint_1: {
    nature: 'human',
    badgeLabel: 'Humano',
    shortPurpose: 'Revisão e aprovação de voz, trilha e modelo temp.',
  },
  step_5_assets: {
    nature: 'ai',
    badgeLabel: 'IA Mídia',
    shortPurpose: 'Orquestra geração de imagens e vídeos inéditos',
  },
  step_5_asset_item: {
    nature: 'ai',
    badgeLabel: 'IA Mídia',
    shortPurpose: 'Gera ativo visual em GPU ou cache SHA-1',
  },
  step_6_enrich: {
    nature: 'code',
    badgeLabel: 'Código',
    shortPurpose: 'Divide as cenas do vídeo para enriquecimento especializado',
  },
  step_6_enrich_scene: {
    nature: 'ai',
    badgeLabel: 'IA Direção',
    shortPurpose: 'Preenche variáveis da cena e ramifica especialistas por slot',
  },
  step_6_specialist: {
    nature: 'ai',
    badgeLabel: 'Especialista',
    shortPurpose: 'Gera ou vincula ativo exato (imagem, vídeo ou 2D/2.5D) da cena',
  },
  step_7_validate: {
    nature: 'code',
    badgeLabel: 'Código',
    shortPurpose: 'Validação determinística de mídias e matemática SFX',
  },
  step_7_validate_scene: {
    nature: 'code',
    badgeLabel: 'Código',
    shortPurpose: 'Audita sincronia e integridade da cena',
  },
  step_8_render: {
    nature: 'code',
    badgeLabel: 'Código',
    shortPurpose: 'Divide renderização quadro a quadro em blocos',
  },
  step_8_render_scene: {
    nature: 'code',
    badgeLabel: 'Código',
    shortPurpose: 'Renderiza frames do bloco no worker CPU',
  },
  step_9_polish: {
    nature: 'ai',
    badgeLabel: 'IA Polish',
    shortPurpose: 'Aplica transições cinematográficas e reforço SFX',
  },
  step_10_checkpoint_2: {
    nature: 'human',
    badgeLabel: 'Humano',
    shortPurpose: 'Aprovação final da prévia audiovisual completa',
  },
  step_11_mix_deliver: {
    nature: 'code',
    badgeLabel: 'Código',
    shortPurpose: 'Divide mixagem final e publicação em 3 microtrabalhos atômicos',
  },
  step_11_concat: {
    nature: 'code',
    badgeLabel: 'FFmpeg Vídeo',
    shortPurpose: 'Concatena blocos de cena MP4 em vídeo contínuo',
  },
  step_11_audio_mix: {
    nature: 'code',
    badgeLabel: 'FFmpeg Áudio',
    shortPurpose: 'Mixa voz + trilha BGM + SFX com nivelamento de volume (-14 LUFS)',
  },
  step_11_publish: {
    nature: 'code',
    badgeLabel: 'Publicação',
    shortPurpose: 'Une vídeo + áudio master, gera capa e publica MP4 final',
  },
};

export interface TempModelSceneSummary {
  order: number;
  title: string;
  headline: string;
  caption?: string;
  narrationText: string;
  /** Timestamps reais por palavra (Edge TTS WordBoundary) relativos ao início da cena */
  wordTimings?: Array<{ word: string; startSec: number; endSec: number }>;
  startSec: number;
  durationSec: number;
  act: 'hook' | 'tension' | 'demo' | 'proof' | 'climax' | 'cta';
  effectId: string;
  effectName: string;
  worldId?: string;
  /** Variáveis granuladas preenchidas pela IA respeitando min/max caracteres do efeito */
  variablesOverride?: Record<string, string | string[]>;
  /** Mídias preenchidas na Etapa 6 por [data-media-slot] (ex.: { hero: "https://...", bg: "https://..." }) */
  mediaOverrides?: Record<string, string>;
  /** Ativos visuais em código (Imagem em Código SVG/HTML ou Animação em Código HTML+GSAP) por [data-media-slot] */
  mediaCodeOverrides?: Record<
    string,
    {
      kind: 'code_image' | 'code_animation';
      archetype: string;
      html: string;
      css: string;
      gsapJs?: string;
      svgUrl?: string;
      blueprint?: Record<string, unknown>;
    }
  >;
  /** Ajustes de cor e contraste da cena definidos na Etapa 6 */
  colorContrast?: {
    contrastBoost?: number;
    brightness?: number;
    overlayOpacity?: number;
  };
  fallbackSfxCues?: Array<{
    offsetSec: number;
    sfxRole: string;
    sfxAssetId?: string;
    label?: string;
    vol?: number;
  }>;
}

export interface TempModelBgmSelection {
  assetId: string;
  name: string;
  url: string;
  volume: number;
  mood?: string;
  durationSec?: number;
}

export interface TempModelArtifact {
  id: string;
  name: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  styleId: string;
  totalDurationSec: number;
  narrationAudioUrl?: string | null;
  bgm?: TempModelBgmSelection | null;
  scenes: TempModelSceneSummary[];
  assembledAt: string;
  llmModel?: string;
}

export interface MicrojobNode {
  taskId: string;
  stepCode: MicrojobStepCode;
  label: string;
  category: 'core' | 'subcore' | 'subtask';
  executionNature?: MicrojobExecutionNature;
  parentTaskId?: string;
  dependsOn: string[];
  status: MicrojobNodeStatus;
  attempts: number;
  engineMode?: SceneEngineMode;
  recommendedModel?: string;
  sceneIndex?: number;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  summaryLog?: string;
  previewData?: Record<string, unknown>;
  agentBranches?: MicrojobAgentBranch[];
  artifacts?: MicrojobArtifactRecord[];
  selectedArtifactId?: string;
  selectedArtifactsByKind?: Record<string, string>;
  tokensUsed?: { input: number; output: number };
  durationMs?: number;
  error?: string;
  startedAt?: string;
  finishedAt?: string;
  specialist?: SpecialistIdentityRef;
}

export interface MicrojobGraphState {
  version: 'v13-dag';
  state: 'idle' | 'running' | 'paused_checkpoint' | 'error' | 'done';
  executionMode?: 'auto' | 'manual';
  executionPrefs?: {
    providerProfile?: string;
    llmModel?: string;
    voiceLib?: string;
    voice?: string;
    voiceSpeed?: string;
    bgmAssetId?: string;
    styleId?: string;
    minScenes?: string;
    visualGenerationMode?: 'code' | 'generative';
    imageProvider?: string;
    imageModel?: string;
    videoProvider?: string;
    videoModel?: string;
    assetSourcePolicy?: 'auto' | 'prioritize_library' | 'library_only' | 'generate_only';
    colorInputMode?: 'auto' | 'brand' | 'style' | 'neutral';
    minGlobalAssets?: number;
    visualTypePreferences?: Array<'image' | 'video' | 'object'>;
  };
  currentTaskId: string | null;
  totalNodes: number;
  completedNodes: number;
  createdAt?: string;
  updatedAt: string;
  selectedArtifacts?: Record<string, string>;
  nodes: MicrojobNode[];
}

export interface MicrojobSpawnTask {
  taskId: string;
  stepCode: MicrojobStepCode;
  label: string;
  parentTaskId: string;
  dependsOn?: string[];
  engineMode?: SceneEngineMode;
  recommendedModel?: string;
  sceneIndex?: number;
  input: Record<string, unknown>;
  specialist?: SpecialistIdentityRef;
}

export interface MicrojobExecutionResult {
  ok: boolean;
  output: Record<string, unknown>;
  summaryLog: string;
  previewData?: Record<string, unknown>;
  spawnTasks?: MicrojobSpawnTask[];
  requiresUserApproval?: boolean;
  tokensUsed?: { input: number; output: number };
  durationMs?: number;
  error?: string;
}

export const VALID_MICROJOB_STEP_CODES: ReadonlySet<MicrojobStepCode> = new Set<MicrojobStepCode>([
  'step_1_init',
  'step_2_tts',
  'step_3_temp_model',
  'step_4_checkpoint_1',
  'step_5_assets',
  'step_5_asset_item',
  'step_6_enrich',
  'step_6_enrich_scene',
  'step_6_specialist',
  'step_7_validate',
  'step_7_validate_scene',
  'step_8_render',
  'step_8_render_scene',
  'step_9_polish',
  'step_10_checkpoint_2',
  'step_11_mix_deliver',
  'step_11_concat',
  'step_11_audio_mix',
  'step_11_publish',
]);

export function normalizeVoiceMotor(raw?: string): string {
  const s = String(raw || '').toLowerCase().trim();
  if (!s || s.includes('edge')) return 'edge-tts';
  if (s.includes('xtts')) return 'xtts-v2';
  if (s.includes('fish')) return 'fish-speech-1.5';
  if (s.includes('kokoro')) return 'kokoro-82m';
  if (s.includes('gemini')) return 'gemini-tts';
  return s.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function buildCanonicalAgentId(params: {
  taskId: string;
  stepCode: MicrojobStepCode;
  subjobRole?: 'bgm' | 'temp_model' | 'temp_scene' | 'temp_assemble';
  sceneIndex?: number;
  motor?: string;
  voice?: string;
  speed?: string;
  provider?: string;
  model?: string;
  styleId?: string;
  customKey?: string;
}): string {
  const slug = (v: string) =>
    v
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64);

  if (params.customKey) {
    return `agent:${params.taskId}:${slug(params.customKey)}`;
  }
  if (params.stepCode === 'step_2_tts') {
    // 1 Agente único por MOTOR (ex.: xtts-v2, edge-tts, fish-speech-1.5, kokoro-82m)
    const motor = normalizeVoiceMotor(params.motor);
    return `agent:${params.taskId}:${slug(motor)}`;
  }
  if (params.stepCode === 'step_3_temp_model') {
    // Subtrabalhos dedicados: 3.1 Trilha Sonora (`bgm`), 3.2.N Efeito por Cena (`temp_scene`) e 3.3 Montagem Final (`temp_model` / `temp_assemble`)
    const role = params.subjobRole || 'temp_model';
    if (role === 'temp_scene' && typeof params.sceneIndex === 'number') {
      return `agent:${params.taskId}:temp_scene:${params.sceneIndex + 1}`;
    }
    const mod = String(params.model || 'qwen3-14b').trim();
    return `agent:${params.taskId}:${role}:${slug(mod)}`;
  }
  return `agent:${params.taskId}:${slug(`${params.motor || params.model || 'default'}`)}`;
}

export function isValidMicrojobStepCode(code: string): code is MicrojobStepCode {
  return VALID_MICROJOB_STEP_CODES.has(code as MicrojobStepCode);
}

export function mapMicrojobStepToJobStatus(
  stepCode: MicrojobStepCode,
  graphState: MicrojobGraphState['state']
): RenderJobStatus {
  if (graphState === 'done') return 'done';
  if (graphState === 'error') return 'failed';
  switch (stepCode) {
    case 'step_1_init':
      return 'queued';
    case 'step_2_tts':
      return 'tts_audio';
    case 'step_3_temp_model':
      return 'temporary_model';
    case 'step_4_checkpoint_1':
      return 'checkpoint_1';
    case 'step_5_assets':
    case 'step_5_asset_item':
      return 'generating_assets';
    case 'step_6_enrich':
    case 'step_6_enrich_scene':
    case 'step_6_specialist':
      return 'enriching';
    case 'step_7_validate':
    case 'step_7_validate_scene':
      return 'validating';
    case 'step_8_render':
    case 'step_8_render_scene':
      return 'rendering';
    case 'step_9_polish':
      return 'polishing';
    case 'step_10_checkpoint_2':
      return 'checkpoint_2';
    case 'step_11_mix_deliver':
    case 'step_11_concat':
    case 'step_11_audio_mix':
    case 'step_11_publish':
      return 'mixing';
  }
}

export function mapMicrojobStepToWorkflowNumber(stepCode: MicrojobStepCode): number {
  switch (stepCode) {
    case 'step_1_init': return 1;
    case 'step_2_tts': return 2;
    case 'step_3_temp_model': return 3;
    case 'step_4_checkpoint_1': return 4;
    case 'step_5_assets':
    case 'step_5_asset_item': return 5;
    case 'step_6_enrich':
    case 'step_6_enrich_scene':
    case 'step_6_specialist': return 6;
    case 'step_7_validate':
    case 'step_7_validate_scene': return 7;
    case 'step_8_render':
    case 'step_8_render_scene': return 8;
    case 'step_9_polish': return 9;
    case 'step_10_checkpoint_2': return 10;
    case 'step_11_mix_deliver':
    case 'step_11_concat':
    case 'step_11_audio_mix':
    case 'step_11_publish': return 11;
  }
}

export interface MicrojobApiRequest {
  uid?: string;
  brandId: string;
  jobId: string;
  taskId?: string;
  input?: Record<string, unknown>;
  providerProfile?: AiProviderProfile;
}

export interface MicrojobApiResponse {
  ok: boolean;
  node?: MicrojobNode;
  result?: MicrojobExecutionResult;
  graph?: MicrojobGraphState;
  error?: string;
}

export const OFFICIAL_11_SUBCORES: Array<{
  taskId: string;
  stepCode: MicrojobStepCode;
  label: string;
  dependsOn: string[];
  recommendedModel?: string;
}> = [
  { taskId: 'step_1_init', stepCode: 'step_1_init', label: '1. Estruturar Workflow & Manifesto', dependsOn: [] },
  { taskId: 'step_2_tts', stepCode: 'step_2_tts', label: '2. Narração & Tempos Reais', dependsOn: ['step_1_init'], recommendedModel: 'fish-speech-1.5' },
  { taskId: 'step_3_temp_model', stepCode: 'step_3_temp_model', label: '3. BGM + Efeitos por Cena + Modelo Temp.', dependsOn: ['step_2_tts'], recommendedModel: 'qwen3-14b' },
  { taskId: 'step_4_checkpoint_1', stepCode: 'step_4_checkpoint_1', label: '4. Checkpoint 1 · Aprovação Sonora', dependsOn: ['step_3_temp_model'] },
  { taskId: 'step_5_assets', stepCode: 'step_5_assets', label: '5. Geração de Ativos Novos', dependsOn: ['step_4_checkpoint_1'], recommendedModel: 'dreamshaper-xl-v2-turbo' },
  { taskId: 'step_6_enrich', stepCode: 'step_6_enrich', label: '6. Enriquecimento por Cena', dependsOn: ['step_5_assets'], recommendedModel: 'qwen3-coder' },
  { taskId: 'step_7_validate', stepCode: 'step_7_validate', label: '7. Validação & Sincronia SFX', dependsOn: ['step_6_enrich'] },
  { taskId: 'step_8_render', stepCode: 'step_8_render', label: '8. Renderização dos Blocos', dependsOn: ['step_7_validate'] },
  { taskId: 'step_9_polish', stepCode: 'step_9_polish', label: '9. Polish & Transições IA', dependsOn: ['step_8_render'], recommendedModel: 'qwen3-coder' },
  { taskId: 'step_10_checkpoint_2', stepCode: 'step_10_checkpoint_2', label: '10. Checkpoint 2 · Prévia Final', dependsOn: ['step_9_polish'] },
  { taskId: 'step_11_mix_deliver', stepCode: 'step_11_mix_deliver', label: '11. Mixagem Final & Entrega', dependsOn: ['step_10_checkpoint_2'] },
];

export function createInitialMicrojobGraph(): MicrojobGraphState {
  const now = new Date().toISOString();
  const nodes: MicrojobNode[] = OFFICIAL_11_SUBCORES.map((s) => ({
    taskId: s.taskId,
    stepCode: s.stepCode,
    label: s.label,
    category: 'subcore',
    executionNature: STEP_EXECUTION_META[s.stepCode]?.nature || 'code',
    parentTaskId: 'core_orchestrator',
    dependsOn: s.dependsOn,
    status: 'pending',
    attempts: 0,
    recommendedModel: s.recommendedModel,
  }));

  return {
    version: 'v13-dag',
    state: 'idle',
    currentTaskId: null,
    totalNodes: nodes.length,
    completedNodes: 0,
    createdAt: now,
    updatedAt: now,
    nodes,
  };
}
