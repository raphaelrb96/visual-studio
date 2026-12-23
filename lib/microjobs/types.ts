import type { AiProviderProfile } from '@/types/ai';
import type { RenderJobStatus } from '@/types/job-queue';

export type MicrojobStepCode =
  | 'step_1_init'
  | 'step_2_tts'
  | 'step_3_temp_model'
  | 'step_4_checkpoint_1'
  | 'step_5_assets'
  | 'step_5_asset_item'
  | 'step_6_enrich'
  | 'step_6_enrich_scene'
  | 'step_7_validate'
  | 'step_7_validate_scene'
  | 'step_8_render'
  | 'step_8_render_scene'
  | 'step_9_polish'
  | 'step_10_checkpoint_2'
  | 'step_11_mix_deliver';

export type MicrojobNodeStatus =
  | 'pending'
  | 'running'
  | 'done'
  | 'error'
  | 'waiting_approval'
  | 'skipped';

export type SceneEngineMode = '2d-vector' | '3d-cinema' | 'ai-video-realistic';

export interface MicrojobNode {
  taskId: string;
  stepCode: MicrojobStepCode;
  label: string;
  category: 'core' | 'subcore' | 'subtask';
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
  tokensUsed?: { input: number; output: number };
  durationMs?: number;
  error?: string;
  startedAt?: string;
  finishedAt?: string;
}

export interface MicrojobGraphState {
  version: 'v13-dag';
  state: 'idle' | 'running' | 'paused_checkpoint' | 'error' | 'done';
  currentTaskId: string | null;
  totalNodes: number;
  completedNodes: number;
  updatedAt: string;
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
  'step_7_validate',
  'step_7_validate_scene',
  'step_8_render',
  'step_8_render_scene',
  'step_9_polish',
  'step_10_checkpoint_2',
  'step_11_mix_deliver',
]);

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
    case 'step_6_enrich_scene': return 6;
    case 'step_7_validate':
    case 'step_7_validate_scene': return 7;
    case 'step_8_render':
    case 'step_8_render_scene': return 8;
    case 'step_9_polish': return 9;
    case 'step_10_checkpoint_2': return 10;
    case 'step_11_mix_deliver': return 11;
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
  { taskId: 'step_1_init', stepCode: 'step_1_init', label: '1. Inicialização & Manifesto', dependsOn: [] },
  { taskId: 'step_2_tts', stepCode: 'step_2_tts', label: '2. Narração & Tempos Reais', dependsOn: ['step_1_init'], recommendedModel: 'fish-speech-1.5' },
  { taskId: 'step_3_temp_model', stepCode: 'step_3_temp_model', label: '3. Trilha + Modelo Temporário', dependsOn: ['step_2_tts'], recommendedModel: 'qwen3-14b' },
  { taskId: 'step_4_checkpoint_1', stepCode: 'step_4_checkpoint_1', label: '4. Checkpoint 1 · Aprovação Sonora', dependsOn: ['step_3_temp_model'] },
  { taskId: 'step_5_assets', stepCode: 'step_5_assets', label: '5. Geração de Ativos Novos', dependsOn: ['step_4_checkpoint_1'], recommendedModel: 'flux-1-schnell' },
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
    updatedAt: now,
    nodes,
  };
}
