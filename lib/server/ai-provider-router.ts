import type { Firestore } from 'firebase-admin/firestore';
import { adminDb } from '@/app/lib/firebase-admin';
import { resolveVaultSecret } from '@/lib/admin/integrations-vault';
import { computePrefixCacheHash } from '@/lib/prompts/universal-prompt-engine';
import { DEFAULT_GEMINI_API_MODEL } from '@/lib/server/gemini-interactions';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';
import { getCuratedModelById } from '@/lib/ai/curated-models-catalog';
import type { PromptDensity, UniversalPromptKind } from '@/types/prompt-schemas';
import type {
  EdgeOutputFormat,
  EdgeReasoningLevel,
  EdgeTaskSubType,
  EdgeTaskType,
  EdgeWorkType,
} from '@/lib/ai/vturbo-core-types';
import type { AiProviderProfile } from '@/types/ai';

export interface ResolvedProviderTarget {
  profile: AiProviderProfile;
  llmKind: 'gemini' | 'oss_openai_compat' | 'vturbo_core';
  apiKey?: string;
  llmBaseUrl?: string;
  llmModel: string;
  hasDedicatedOssLlm?: boolean;
  mediaWorkerUrl?: string;
  gpuWorkerUrl?: string;
  renderWorkerUrl?: string;
  workerSharedSecret?: string;
}

export function getMediaWorkerUrl(): string {
  return (process.env.AI_MEDIA_WORKER_URL || process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
}

export function getOssLlmBaseUrl(): string {
  const direct = (process.env.OSS_LLM_BASE_URL || '').replace(/\/$/, '');
  if (direct) return direct;
  const media = getMediaWorkerUrl();
  return media ? `${media}/v1` : '';
}

export class ProviderRouterError extends Error {
  status: number;
  code: string;
  constructor(message: string, code = 'PROVIDER_UNAVAILABLE', status = 400) {
    super(message);
    this.name = 'ProviderRouterError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Resolve o provedor de IA respeitando isolamento estrito Multi-Tenant:
 * - gemini_platform: apenas para ADM/Plataforma (usa env ou cofre platform_config/integrations_vault).
 * - gemini_byok: exige a chave Gemini própria do usuário em users/{uid}/secrets/integrations.
 * - self_hosted_oss: direciona LLM para Qwen3-Coder/DeepSeek-V4 e mídias para ai-gpu-worker (NVIDIA L4).
 */
export async function resolveAiProviderTarget(params: {
  profile: AiProviderProfile;
  uid: string;
  isAdmin?: boolean;
  allowOssFallback?: boolean;
}): Promise<ResolvedProviderTarget> {
  const { profile, uid, isAdmin = false, allowOssFallback = false } = params;
  const globalSettings = await getPlatformGlobalSettings().catch(() => null);
  const envMediaUrl = getMediaWorkerUrl();
  const envOssLlmUrl = getOssLlmBaseUrl();
  const envRenderUrl = (process.env.RENDER_WORKER_URL || '').replace(/\/$/, '');

  const mediaWorkerUrl = (
    globalSettings?.infraEndpoints?.mediaWorkerUrl || envMediaUrl
  ).replace(/\/$/, '');
  const gpuWorkerUrl = mediaWorkerUrl;
  const ossLlmBaseUrl = (
    globalSettings?.infraEndpoints?.ossLlmBaseUrl || envOssLlmUrl
  ).replace(/\/$/, '');
  const renderWorkerUrl = (
    globalSettings?.infraEndpoints?.renderWorkerUrl || envRenderUrl
  ).replace(/\/$/, '');
  const workerSharedSecret = process.env.WORKER_SHARED_SECRET || '';

  const configuredOssTextId =
    globalSettings?.aiRouting?.text?.defaultModelId ||
    process.env.OSS_LLM_MODEL ||
    'qwen2.5-7b-instruct';
  const configuredOssSpec = getCuratedModelById(configuredOssTextId);
  const resolvedOssLlmModel = configuredOssSpec?.runtimeModelName || configuredOssTextId;
  const resolvedGeminiModel =
    globalSettings?.defaultGeminiModel || DEFAULT_GEMINI_API_MODEL;
  const hasDedicatedOssLlm = Boolean(
    globalSettings?.infraEndpoints?.ossLlmBaseUrl || process.env.OSS_LLM_BASE_URL
  );

  if (profile === 'gemini_platform') {
    if (!isAdmin) {
      throw new ProviderRouterError(
        'Perfil gemini_platform é restrito a administradores. Configure sua própria chave em /settings ou use o motor open-source.',
        'ADMIN_ONLY_PROFILE',
        403
      );
    }
    let platformKey = '';
    try {
      const resolved = await resolveVaultSecret('gemini', 'GEMINI_API_KEY');
      platformKey = resolved.secret || '';
    } catch {
      platformKey = '';
    }
    if (!platformKey) {
      platformKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_API_KEY || '';
    }
    if (!platformKey) {
      throw new ProviderRouterError(
        'GEMINI_API_KEY da plataforma não configurada no servidor.',
        'MISSING_PLATFORM_KEY',
        500
      );
    }
    return {
      profile: 'gemini_platform',
      llmKind: 'gemini',
      apiKey: platformKey,
      llmModel: resolvedGeminiModel,
      mediaWorkerUrl,
      gpuWorkerUrl,
      renderWorkerUrl,
      workerSharedSecret,
    };
  }

  if (profile === 'gemini_byok') {
    const secretSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('secrets')
      .doc('integrations')
      .get();
    const userKey = secretSnap.exists ? String(secretSnap.data()?.geminiApiKey || '').trim() : '';

    if (!userKey) {
      if (allowOssFallback && (ossLlmBaseUrl || mediaWorkerUrl)) {
        return {
          profile: 'self_hosted_oss',
          llmKind: 'oss_openai_compat',
          llmBaseUrl: ossLlmBaseUrl,
          llmModel: resolvedOssLlmModel,
          hasDedicatedOssLlm,
          mediaWorkerUrl,
          gpuWorkerUrl,
          renderWorkerUrl,
          workerSharedSecret,
        };
      }
      throw new ProviderRouterError(
        'Chave Gemini (BYOK) não configurada. Cadastre sua API Key em /settings para executar na nuvem.',
        'MISSING_USER_BYOK_KEY',
        402
      );
    }

    return {
      profile: 'gemini_byok',
      llmKind: 'gemini',
      apiKey: userKey,
      llmModel: resolvedGeminiModel,
      mediaWorkerUrl,
      gpuWorkerUrl,
      renderWorkerUrl,
      workerSharedSecret,
    };
  }

  if (profile === 'vturbo_core') {
    return {
      profile: 'vturbo_core',
      llmKind: 'vturbo_core',
      llmModel: 'agent-v-beta',
      llmBaseUrl: ossLlmBaseUrl,
      hasDedicatedOssLlm,
      mediaWorkerUrl,
      gpuWorkerUrl,
      renderWorkerUrl,
      workerSharedSecret,
    };
  }

  // self_hosted_oss
  return {
    profile: 'self_hosted_oss',
    llmKind: 'oss_openai_compat',
    llmBaseUrl: ossLlmBaseUrl,
    llmModel: resolvedOssLlmModel,
    hasDedicatedOssLlm,
    mediaWorkerUrl,
    gpuWorkerUrl,
    renderWorkerUrl,
    workerSharedSecret,
  };
}

const VALID_UNIVERSAL_PROMPT_KINDS = new Set<string>([
  'planning',
  'planning_m1_identity',
  'planning_m2_narration',
  'planning_m3_style_look',
  'planning_m4_format_pacing',
  'planning_m5_motion_visual_rules',
  'planning_m6_audio_design',
  'planning_m7_global_assets',
  'planning_m8_social_delivery_qa',
  'planning_scenes_batch',
  'worker_job',
  'scene_enrichment',
  'effect_create_edit',
  'model_create_edit',
  'world_create_edit',
  'character_create_edit',
  'object_create_edit',
  'style_create_edit',
  'animated_text_create_edit',
  'reference_extract_8in1',
  'temporary_model_audio',
  'noble_assets',
  'polish_qa',
  'queue_dispatch',
  'brand_enrich',
  'narration_expand',
  'bgm_selection',
  'image_generation_envelope',
  'video_generation_envelope',
  'procedural_generation_envelope',
]);

function inferValidPromptKindForEdge(params: {
  promptKind?: string;
  subType: EdgeTaskSubType;
  taskType: EdgeTaskType;
  stepCode?: string;
}): UniversalPromptKind {
  const raw = String(params.promptKind || '').trim();
  if (raw && VALID_UNIVERSAL_PROMPT_KINDS.has(raw)) {
    return raw as UniversalPromptKind;
  }
  const step = String(params.stepCode || '').toLowerCase();
  if (step.includes('stage_1') || step.includes('general')) return 'planning';
  if (step.includes('stage_2') || step.includes('scenes_batch')) return 'planning_scenes_batch';
  if (step.includes('bgm')) return 'bgm_selection';
  if (step.includes('temp_model')) return 'temporary_model_audio';
  if (step.includes('step_5_assets')) return 'noble_assets';
  if (step.includes('enrich')) return 'scene_enrichment';
  if (step.includes('polish')) return 'polish_qa';
  if (step.includes('narration')) return 'narration_expand';

  switch (params.subType) {
    case 'plan_architect':
      return 'planning';
    case 'script_director':
      return 'narration_expand';
    case 'temp_builder':
      return 'temporary_model_audio';
    case 'noble_curator':
      return 'noble_assets';
    case 'world_code':
      return 'world_create_edit';
    case 'character_code':
      return 'character_create_edit';
    case 'object_code':
      return 'object_create_edit';
    case 'image_code':
      return 'image_generation_envelope';
    case 'video_code':
      return 'video_generation_envelope';
    case 'vfx_gsap_code':
      return 'effect_create_edit';
    case 'system_qa':
      return 'polish_qa';
    case 'scene_enricher':
      return 'scene_enrichment';
    default:
      return params.taskType === 'plan' ? 'planning' : 'worker_job';
  }
}

/**
 * Remove recursivamente chaves `$ref` / `undefined` para garantir JSON Schema Draft-07
 * limpo e 100% aceito tanto pelo Firestore quanto pelo grammar do llama-server.
 */
function sanitizeDraft07SchemaForEdge(
  input: Record<string, unknown>
): Record<string, unknown> {
  const walk = (val: unknown): unknown => {
    if (Array.isArray(val)) {
      return val.map(walk).filter((item) => item !== undefined);
    }
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (k === '$ref' || v === undefined) continue;
        const cleaned = walk(v);
        if (cleaned !== undefined) out[k] = cleaned;
      }
      return out;
    }
    return val;
  };
  const cleaned = walk(input);
  return cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned)
    ? (cleaned as Record<string, unknown>)
    : { type: 'object' };
}

function inferReasoningLevelForEdge(params: {
  explicit?: EdgeReasoningLevel;
  promptKind: UniversalPromptKind;
  subType: EdgeTaskSubType;
}): EdgeReasoningLevel {
  if (
    params.explicit === 'low' ||
    params.explicit === 'medium' ||
    params.explicit === 'high'
  ) {
    return params.explicit;
  }
  if (params.promptKind === 'bgm_selection' || params.promptKind === 'queue_dispatch') {
    return 'low';
  }
  if (
    params.promptKind === 'narration_expand' ||
    params.promptKind === 'polish_qa' ||
    params.promptKind === 'image_generation_envelope' ||
    params.promptKind === 'video_generation_envelope'
  ) {
    return 'medium';
  }
  // Planejamentos, enriquecimentos de cena, ativos nobres e criação procedural usam raciocínio profundo ('high')
  return 'high';
}

/**
 * Despacha uma tarefa para a fila Firestore `edge_llm_queue` consumida pelo dispositivo Edge
 * (Motor `vturbo_core` / Modelo `agent-v-beta`) e aguarda a conclusão real em tempo real.
 * Operação mobile sem cortes e fila sequencial: NÃO dispara timeout curto nem em `pending`
 * (enquanto aguarda trabalho anterior terminar no celular) nem em `processing` (que pode levar
 * 20–40+ min em raciocínio profundo). Aguarda o estado terminal real (`completed` | `failed` | `expired`).
 */
export async function runViaVturboCore(params: {
  db?: Firestore;
  taskType: EdgeTaskType;
  subType: EdgeTaskSubType;
  promptKind?: string;
  promptDensity?: PromptDensity;
  prefixCacheHash?: string;
  reasoningLevel?: EdgeReasoningLevel;
  jsonSchema?: Record<string, unknown>;
  uid?: string;
  brandId?: string;
  collectionId?: string;
  targetCollectionPath?: string;
  targetDocId?: string;
  workType?: EdgeWorkType;
  stepCode?: string;
  taskId?: string;
  slotName?: string;
  sceneIndex?: number;
  stageCode?: string;
  microGroupIndex?: number;
  microGroupTotal?: number;
  waveIndex?: number;
  agentId?: string;
  agentCode?: string;
  agentDisplayName?: string;
  agentLayer?: 'pipeline' | 'asset_factory' | 'admin_ops';
  specialtyTag?: string;
  requiredSkills?: string[];
  metadata?: Record<string, unknown>;
  systemPrompt: string;
  prompt: string;
  responseFormat?: EdgeOutputFormat;
  maxTokens?: number;
  parentJobId?: string;
  timeoutMs?: number;
  onStatusChange?: (
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'expired',
    data: Record<string, unknown>
  ) => void;
}): Promise<string> {
  const db = params.db ?? adminDb;
  const jobId = `edge_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  // Operação mobile sem cortes e fila sequencial: guarda de segurança de 2 horas (7_200_000 ms)
  // tanto para espera na fila (`pending`) quanto para geração profunda (`processing`).
  const DEFAULT_EDGE_SAFETY_TIMEOUT_MS = 7_200_000;
  const requestedTimeout =
    typeof params.timeoutMs === 'number' ? params.timeoutMs : DEFAULT_EDGE_SAFETY_TIMEOUT_MS;
  const safetyTimeoutMs = Math.max(DEFAULT_EDGE_SAFETY_TIMEOUT_MS, requestedTimeout);
  const now = Date.now();
  const ref = db.collection('edge_llm_queue').doc(jobId);

  const effectivePromptKind = inferValidPromptKindForEdge({
    promptKind: params.promptKind,
    subType: params.subType,
    taskType: params.taskType,
    stepCode: params.stepCode,
  });
  const effectivePromptDensity: PromptDensity = params.promptDensity || 'compact';
  const effectivePrefixCacheHash =
    (params.prefixCacheHash && params.prefixCacheHash.trim()) ||
    computePrefixCacheHash(params.systemPrompt || '');
  const effectiveReasoningLevel = inferReasoningLevelForEdge({
    explicit: params.reasoningLevel,
    promptKind: effectivePromptKind,
    subType: params.subType,
  });

  const isPlanning =
    params.subType === 'plan_architect' ||
    effectivePromptKind === 'planning' ||
    effectivePromptKind === 'planning_scenes_batch' ||
    effectivePromptKind.startsWith('planning_m');
  const effectiveTaskType: EdgeTaskType = isPlanning ? 'plan' : params.taskType;
  const effectiveResponseFormat: EdgeOutputFormat = isPlanning
    ? 'json'
    : (params.responseFormat ?? 'text');
  const effectiveWorkType: EdgeWorkType =
    params.workType ||
    (effectiveTaskType === 'plan'
      ? 'plan'
      : effectiveTaskType === 'image' || effectiveTaskType === 'video'
        ? 'asset'
        : 'job');
  const effectiveJsonSchema =
    effectiveResponseFormat === 'json' && params.jsonSchema
      ? sanitizeDraft07SchemaForEdge(params.jsonSchema)
      : undefined;
  const defaultMaxTokens =
    effectiveReasoningLevel === 'high' ? 4096 : effectiveReasoningLevel === 'medium' ? 2048 : 1024;

  const initialDoc = {
    jobId,
    ...(params.uid ? { uid: params.uid } : {}),
    brandId: params.brandId || 'video-turbo',
    ...(params.collectionId ? { collectionId: params.collectionId } : {}),
    ...(params.targetCollectionPath ? { targetCollectionPath: params.targetCollectionPath } : {}),
    ...(params.targetDocId ? { targetDocId: params.targetDocId } : {}),
    workType: effectiveWorkType,
    ...(params.stepCode ? { stepCode: params.stepCode } : {}),
    ...(params.taskId ? { taskId: params.taskId } : {}),
    ...(params.slotName ? { slotName: params.slotName } : {}),
    ...(typeof params.sceneIndex === 'number' ? { sceneIndex: params.sceneIndex } : {}),
    ...(params.stageCode ? { stageCode: params.stageCode } : {}),
    ...(typeof params.microGroupIndex === 'number' ? { microGroupIndex: params.microGroupIndex } : {}),
    ...(typeof params.microGroupTotal === 'number' ? { microGroupTotal: params.microGroupTotal } : {}),
    ...(typeof params.waveIndex === 'number' ? { waveIndex: params.waveIndex } : {}),
    ...(params.agentId ? { agentId: params.agentId } : {}),
    ...(params.agentCode ? { agentCode: params.agentCode } : {}),
    ...(params.agentDisplayName ? { agentDisplayName: params.agentDisplayName } : {}),
    ...(params.agentLayer ? { agentLayer: params.agentLayer } : {}),
    ...(params.specialtyTag ? { specialtyTag: params.specialtyTag } : {}),
    ...(Array.isArray(params.requiredSkills) && params.requiredSkills.length > 0
      ? { requiredSkills: params.requiredSkills }
      : {}),
    ...(params.metadata ? { metadata: params.metadata } : {}),
    status: 'pending' as const,
    taskType: effectiveTaskType,
    subType: params.subType,
    promptKind: effectivePromptKind,
    promptDensity: effectivePromptDensity,
    prefixCacheHash: effectivePrefixCacheHash,
    reasoningLevel: effectiveReasoningLevel,
    provider: 'vturbo_core' as const,
    model: 'agent-v-beta' as const,
    responseFormat: effectiveResponseFormat,
    ...(effectiveJsonSchema ? { jsonSchema: effectiveJsonSchema } : {}),
    systemPrompt: params.systemPrompt,
    prompt: params.prompt,
    maxTokens: params.maxTokens ?? defaultMaxTokens,
    ...(params.parentJobId ? { parentJobId: params.parentJobId } : {}),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + safetyTimeoutMs).toISOString(),
  };

  await ref.set(initialDoc);
  try {
    params.onStatusChange?.('pending', initialDoc);
  } catch {
    // ignore callback errors
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    let lastStatus = 'pending';
    let unsub: (() => void) | null = null;

    const cleanup = () => {
      if (safetyTimer) clearTimeout(safetyTimer);
      if (unsub) {
        try {
          unsub();
        } catch {
          // ignore
        }
      }
    };

    const safetyTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('VTURBO_CORE_TIMEOUT'));
    }, safetyTimeoutMs);

    unsub = ref.onSnapshot(
      (snap) => {
        if (settled) return;
        const data = snap.data() as Record<string, unknown> | undefined;
        if (!data) return;
        const status = String(data.status || '') as
          | 'pending'
          | 'processing'
          | 'completed'
          | 'failed'
          | 'cancelled'
          | 'expired';
        if (status && status !== lastStatus) {
          lastStatus = status;
          try {
            params.onStatusChange?.(status, data);
          } catch {
            // ignore
          }
        }
        if (status === 'completed' && typeof data.outputText === 'string') {
          settled = true;
          cleanup();
          resolve(data.outputText);
        } else if (status === 'failed' || status === 'expired' || status === 'cancelled') {
          settled = true;
          cleanup();
          reject(new Error(String(data.error || `VTURBO_CORE_${status.toUpperCase()}`)));
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
    );
  });
}
