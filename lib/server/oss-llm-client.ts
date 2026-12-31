import crypto from 'node:crypto';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { adminDb } from '@/app/lib/firebase-admin';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { getPlatformFeatureFlags } from '@/lib/admin/feature-flags-server';
import type {
  EdgeOutputFormat,
  EdgeReasoningLevel,
  EdgeTaskSubType,
  EdgeTaskType,
  EdgeWorkType,
} from '@/lib/ai/vturbo-core-types';
import {
  resolveAiProviderTarget,
  runViaVturboCore,
  type ResolvedProviderTarget,
} from '@/lib/server/ai-provider-router';
import {
  MICROJOB_BGM_SELECTION_JSON_SCHEMA,
  MICROJOB_NOBLE_ASSETS_JSON_SCHEMA,
  MICROJOB_POLISH_QA_JSON_SCHEMA,
  MICROJOB_SCENE_ENRICHMENT_JSON_SCHEMA,
  MICROJOB_TEMP_MODEL_JSON_SCHEMA,
  MICROJOB_TEMP_SCENE_EFFECT_JSON_SCHEMA,
  NARRATION_EXPAND_JSON_SCHEMA,
  PLANNING_M1_IDENTITY_JSON_SCHEMA,
  PLANNING_M2_NARRATION_JSON_SCHEMA,
  PLANNING_M3_STYLE_LOOK_JSON_SCHEMA,
  PLANNING_M4_FORMAT_PACING_JSON_SCHEMA,
  PLANNING_M5_MOTION_VISUAL_RULES_JSON_SCHEMA,
  PLANNING_M6_AUDIO_DESIGN_JSON_SCHEMA,
  PLANNING_M7_GLOBAL_ASSETS_JSON_SCHEMA,
  PLANNING_M8_SOCIAL_DELIVERY_QA_JSON_SCHEMA,
  STAGE1_GENERAL_PLAN_JSON_SCHEMA,
  STAGE2_SCENES_BATCH_JSON_SCHEMA,
  type JsonSchemaObject,
} from '@/lib/prompts/schemas/planning-schemas';
import {
  CHARACTER_MODULAR_JSON_SCHEMA,
  OBJECT_COMPOSITE_JSON_SCHEMA,
  WORLD_SCENE_GRAPH_JSON_SCHEMA,
} from '@/lib/prompts/schemas/procedural-schemas';
import { computePrefixCacheHash } from '@/lib/prompts/universal-prompt-engine';
import type { AiActivityCategory, AiGpuUsage } from '@/types/ai';

export interface UnifiedLlmJsonParams {
  target: ResolvedProviderTarget;
  prompt: string;
  systemPrompt?: string;
  modelOverride?: string;
  maxNewTokens?: number;
  temperature?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  jsonSchema?: JsonSchemaObject;
  schemaName?: string;
  timeoutMs?: number;
  attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
  jobContext?: Record<string, unknown>;
  /** Fingerprint determinístico do `systemPrompt` congelado (Prompt Studio -> vLLM Prefix Cache) */
  prefixCacheHash?: string;
  /** Identificador canônico do prompt no Prompt Studio (`planning`, `planning_scenes_batch`, etc.) */
  promptKind?: string;
  /** Nível de raciocínio para o motor Edge (`low` | `medium` | `high`) */
  reasoningLevel?: EdgeReasoningLevel;
  /** Callback de status em tempo real da fila `edge_llm_queue` (`pending` -> `processing` -> `completed`) */
  onEdgeStatusChange?: (
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'expired',
    data: Record<string, unknown>
  ) => void;
  edgeTaskType?: EdgeTaskType;
  edgeSubType?: EdgeTaskSubType;
  edgeResponseFormat?: EdgeOutputFormat;
  telemetry?: {
    feature: string;
    category?: AiActivityCategory;
    workerStage?: AiGpuUsage['workerStage'];
    triggeredBy?: string;
    inputSummary?: string;
    record?: boolean;
    concurrencyFactor?: number;
    jobId?: string;
    planId?: string;
  };
}

export interface UnifiedLlmJsonResult {
  rawText: string;
  parsedJson: Record<string, unknown> | null;
  modelUsed: string;
  engineKind: 'vllm_openai' | 'legacy_gpu_worker' | 'gemini' | 'vturbo_core';
  usage: {
    promptTokens: number;
    completionTokens: number;
    cachedTokens: number;
    thinkingTokens: number;
    totalTokens: number;
  };
  gpuSeconds: number;
  latencyMs: number;
}

const DEFAULT_SYSTEM_PROMPT =
  'Você é um assistente especialista do Visual Studio. Retorne APENAS JSON válido seguindo exatamente o schema solicitado, sem markdown e sem texto fora do JSON.';

const DEFAULT_JSON_SCHEMA_BY_PROMPT_KIND: Record<string, JsonSchemaObject> = {
  planning: STAGE1_GENERAL_PLAN_JSON_SCHEMA,
  planning_m1_identity: PLANNING_M1_IDENTITY_JSON_SCHEMA,
  planning_m2_narration: PLANNING_M2_NARRATION_JSON_SCHEMA,
  planning_m3_style_look: PLANNING_M3_STYLE_LOOK_JSON_SCHEMA,
  planning_m4_format_pacing: PLANNING_M4_FORMAT_PACING_JSON_SCHEMA,
  planning_m5_motion_visual_rules: PLANNING_M5_MOTION_VISUAL_RULES_JSON_SCHEMA,
  planning_m6_audio_design: PLANNING_M6_AUDIO_DESIGN_JSON_SCHEMA,
  planning_m7_global_assets: PLANNING_M7_GLOBAL_ASSETS_JSON_SCHEMA,
  planning_m8_social_delivery_qa: PLANNING_M8_SOCIAL_DELIVERY_QA_JSON_SCHEMA,
  planning_scenes_batch: STAGE2_SCENES_BATCH_JSON_SCHEMA,
  narration_expand: NARRATION_EXPAND_JSON_SCHEMA,
  bgm_selection: MICROJOB_BGM_SELECTION_JSON_SCHEMA,
  temporary_model_audio: MICROJOB_TEMP_MODEL_JSON_SCHEMA,
  microjob_temp_scene_effect: MICROJOB_TEMP_SCENE_EFFECT_JSON_SCHEMA,
  noble_assets: MICROJOB_NOBLE_ASSETS_JSON_SCHEMA,
  scene_enrichment: MICROJOB_SCENE_ENRICHMENT_JSON_SCHEMA,
  world_create_edit: WORLD_SCENE_GRAPH_JSON_SCHEMA,
  character_create_edit: CHARACTER_MODULAR_JSON_SCHEMA,
  object_create_edit: OBJECT_COMPOSITE_JSON_SCHEMA,
  polish_qa: MICROJOB_POLISH_QA_JSON_SCHEMA,
};

function inferEdgeRoutingHints(params: UnifiedLlmJsonParams): {
  taskType: EdgeTaskType;
  subType: EdgeTaskSubType;
  responseFormat: EdgeOutputFormat;
} {
  const category = params.telemetry?.category;
  const workerStage = params.telemetry?.workerStage;
  const feature = String(params.telemetry?.feature || '').toLowerCase();

  let taskType: EdgeTaskType = params.edgeTaskType || 'text';
  if (!params.edgeTaskType) {
    if (category === 'image') taskType = 'image';
    else if (category === 'video') taskType = 'video';
    else if (feature.includes('code') || feature.includes('gsap') || feature.includes('vfx')) {
      taskType = 'code';
    }
  }

  const resolvedKind = String(
    params.promptKind || params.jobContext?.promptKind || ''
  ).toLowerCase();
  const isPlanning =
    params.edgeSubType === 'plan_architect' ||
    workerStage === 'llm_planning' ||
    feature.includes('planning') ||
    resolvedKind === 'planning' ||
    resolvedKind === 'planning_scenes_batch' ||
    resolvedKind === 'plan_architect';

  let subType: EdgeTaskSubType = params.edgeSubType || 'orchestrator';
  if (!params.edgeSubType) {
    if (isPlanning) subType = 'plan_architect';
    else if (resolvedKind === 'world_create_edit') subType = 'world_code';
    else if (resolvedKind === 'character_create_edit') subType = 'character_code';
    else if (resolvedKind === 'object_create_edit') subType = 'object_code';
    else if (resolvedKind === 'bgm_selection' || resolvedKind === 'temporary_model_audio') subType = 'temp_builder';
    else if (resolvedKind === 'noble_assets') subType = 'noble_curator';
    else if (resolvedKind === 'polish_qa') subType = 'system_qa';
    else if (resolvedKind === 'narration_expand') subType = 'script_director';
    else if (resolvedKind === 'effect_create_edit') subType = 'vfx_gsap_code';
    else if (resolvedKind === 'scene_enrichment') subType = 'scene_enricher';
    else if (feature.includes('script') || feature.includes('narration')) subType = 'script_director';
    else if (feature.includes('temp') || feature.includes('bgm') || feature.includes('sfx')) subType = 'temp_builder';
    else if (feature.includes('noble')) subType = 'noble_curator';
    else if (feature.includes('world') || feature.includes('env')) subType = 'world_code';
    else if (feature.includes('character')) subType = 'character_code';
    else if (feature.includes('object') || feature.includes('prop')) subType = 'object_code';
    else if (feature.includes('gsap') || feature.includes('vfx') || feature.includes('granular')) subType = 'vfx_gsap_code';
    else if (workerStage === 'llm_enrichment') subType = 'scene_enricher';
    else if (taskType === 'image') subType = 'image_code';
    else if (taskType === 'video') subType = 'video_code';
  }

  if (isPlanning || subType === 'plan_architect') {
    taskType = 'plan';
    return { taskType, subType, responseFormat: 'json' };
  }

  const responseFormat: EdgeOutputFormat = params.edgeResponseFormat || 'json';
  return { taskType, subType, responseFormat };
}

/**
 * Seleciona deterministicamente (por hash do seedKey) se a requisição usa o adaptador
 * LoRA fine-tuned (canary rollout) ou o modelo base.
 */
export function selectOssModelWithLoraCanary(params: {
  baseModel: string;
  enableLoraRollout?: boolean;
  rolloutPct?: number;
  loraModelName?: string;
  seedKey?: string;
}): { model: string; isLoraCanary: boolean; bucket: number } {
  const hash = crypto
    .createHash('sha1')
    .update(String(params.seedKey || 'default'))
    .digest();
  const bucket = hash.readUInt16BE(0) % 100;
  const pct = Math.max(0, Math.min(100, Number(params.rolloutPct ?? 0)));
  const loraName = String(params.loraModelName || '').trim();

  if (!params.enableLoraRollout || !loraName || pct <= 0) {
    return { model: params.baseModel, isLoraCanary: false, bucket };
  }
  if (pct >= 100 || bucket < pct) {
    return { model: loraName, isLoraCanary: true, bucket };
  }
  return { model: params.baseModel, isLoraCanary: false, bucket };
}

/**
 * Faz parsing resiliente de objetos JSON retornados por LLMs (remove fences ```json,
 * trailing commas e tenta fechar colchetes/chaves em caso de truncamento).
 */
export function safeParseJsonObject(rawText: string): Record<string, unknown> | null {
  const stripped = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  const candidate =
    firstBrace !== -1 && lastBrace > firstBrace
      ? stripped.slice(firstBrace, lastBrace + 1)
      : firstBrace !== -1
        ? stripped.slice(firstBrace)
        : stripped;
  const cleaned = candidate.replace(/,\s*([}\]])/g, '$1');

  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    let repaired = cleaned;
    const stack: string[] = [];
    let inString = false;
    let escaped = false;
    for (let i = 0; i < repaired.length; i++) {
      const ch = repaired[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (inString) {
        if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        stack.push('}');
      } else if (ch === '[') {
        stack.push(']');
      } else if ((ch === '}' || ch === ']') && stack.length > 0 && stack[stack.length - 1] === ch) {
        stack.pop();
      }
    }
    if (inString) repaired += '"';
    repaired = repaired.replace(/,\s*$/, '');
    while (stack.length > 0) {
      repaired += stack.pop();
    }
    try {
      const parsed = JSON.parse(repaired.replace(/,\s*([}\]])/g, '$1'));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
}

export async function callUnifiedLlmJson(
  params: UnifiedLlmJsonParams
): Promise<UnifiedLlmJsonResult> {
  const {
    target,
    prompt,
    systemPrompt = DEFAULT_SYSTEM_PROMPT,
    modelOverride,
    maxNewTokens = 1024,
    temperature,
    frequencyPenalty,
    presencePenalty,
    jsonSchema,
    schemaName = 'visual_studio_response',
    timeoutMs = 420_000,
    attachments = [],
    jobContext,
    prefixCacheHash,
    promptKind,
    reasoningLevel,
    onEdgeStatusChange,
    telemetry,
  } = params;

  const startedAt = Date.now();
  let activeTarget = target;
  let modelUsed = String(
    modelOverride ||
      activeTarget.llmModel ||
      (activeTarget.llmKind === 'oss_openai_compat'
        ? 'qwen2.5-7b-instruct'
        : activeTarget.llmKind === 'vturbo_core'
          ? 'agent-v-beta'
          : 'gemini-2.5-flash')
  );

  const emitTelemetry = async (
    status: 'success' | 'error',
    result?: UnifiedLlmJsonResult,
    errorMessage?: string
  ) => {
    if (!telemetry?.record) return;
    const isEdge = result?.engineKind === 'vturbo_core';
    const isOss = !isEdge && activeTarget.llmKind === 'oss_openai_compat';
    const correlationTag = telemetry.jobId
      ? ` jobId=${telemetry.jobId}`
      : telemetry.planId
        ? ` planId=${telemetry.planId}`
        : '';
    const cacheHitPct =
      result && result.usage.promptTokens > 0
        ? Math.round((result.usage.cachedTokens / result.usage.promptTokens) * 100)
        : 0;
    const cacheTag = prefixCacheHash
      ? ` prefixHash=${prefixCacheHash} cacheHit=${cacheHitPct}%`
      : cacheHitPct > 0
        ? ` cacheHit=${cacheHitPct}%`
        : '';
    const kindTag = promptKind ? ` kind=${promptKind}` : '';
    await Promise.race([
      recordAiUsage({
        provider: isEdge ? 'vturbo_core' : isOss ? 'self_hosted_oss' : 'gemini',
        model: result?.modelUsed || modelUsed,
        category: telemetry.category || 'text',
        feature: telemetry.feature,
        mode: 'standard',
        status,
        latencyMs: result?.latencyMs ?? Date.now() - startedAt,
        tokens: result
          ? {
              input: result.usage.promptTokens,
              output: result.usage.completionTokens,
              thinking: result.usage.thinkingTokens,
              cached: result.usage.cachedTokens,
              total: result.usage.totalTokens,
            }
          : {},
        ...(isOss && result && result.gpuSeconds > 0
          ? {
              gpu: {
                gpuModel: 'nvidia-l4',
                gpuSeconds: result.gpuSeconds,
                ...(telemetry.concurrencyFactor && telemetry.concurrencyFactor > 1
                  ? { concurrencyFactor: telemetry.concurrencyFactor }
                  : {}),
                workerStage: telemetry.workerStage || 'llm_enrichment',
                workerService:
                  result.engineKind === 'vllm_openai' ? 'ai-llm-worker' : 'ai-gpu-worker',
                prefixCachedTokens: result.usage.cachedTokens,
              },
            }
          : {}),
        inputSummary: telemetry.inputSummary || prompt.slice(0, 180),
        outputSummary:
          status === 'success'
            ? `engine=${result?.engineKind || 'unknown'} parsed=${Boolean(result?.parsedJson)}${kindTag}${cacheTag}${correlationTag}`
            : `error${kindTag}${correlationTag}`,
        ...(errorMessage ? { errorMessage } : {}),
        ...(telemetry.triggeredBy ? { triggeredBy: telemetry.triggeredBy } : {}),
      }),
      new Promise<void>((resolve) => setTimeout(resolve, 2000)),
    ]).catch(() => {});
  };

  try {
    if (activeTarget.llmKind === 'vturbo_core' || modelUsed === 'agent-v-beta') {
      const edgeHints = inferEdgeRoutingHints(params);
      try {
        const ctx = jobContext || {};
        const resolvedPromptKind =
          (typeof promptKind === 'string' && promptKind.trim()) ||
          (typeof ctx.promptKind === 'string' && ctx.promptKind.trim()) ||
          undefined;
        const resolvedJsonSchema: JsonSchemaObject | undefined =
          edgeHints.responseFormat === 'json'
            ? jsonSchema ||
              (resolvedPromptKind ? DEFAULT_JSON_SCHEMA_BY_PROMPT_KIND[resolvedPromptKind] : undefined) ||
              { type: 'object' }
            : undefined;
        const resolvedPrefixCacheHash =
          (typeof prefixCacheHash === 'string' && prefixCacheHash.trim()) ||
          computePrefixCacheHash(systemPrompt);
        // Sem timeout curto nem em `pending` (fila do celular) nem em `processing` (até 2h de guarda de segurança)
        const edgeTimeoutMs = Math.max(7_200_000, timeoutMs);
        const rawText = await runViaVturboCore({
          db: adminDb,
          taskType: edgeHints.taskType,
          subType: edgeHints.subType,
          promptKind: resolvedPromptKind,
          promptDensity: 'compact',
          prefixCacheHash: resolvedPrefixCacheHash,
          reasoningLevel,
          jsonSchema: resolvedJsonSchema,
          uid: typeof ctx.uid === 'string' ? ctx.uid : telemetry?.triggeredBy,
          brandId: typeof ctx.brandId === 'string' ? ctx.brandId : undefined,
          collectionId: typeof ctx.collectionId === 'string' ? ctx.collectionId : undefined,
          targetCollectionPath:
            typeof ctx.targetCollectionPath === 'string' ? ctx.targetCollectionPath : undefined,
          targetDocId: typeof ctx.targetDocId === 'string' ? ctx.targetDocId : undefined,
          workType: typeof ctx.workType === 'string' ? (ctx.workType as EdgeWorkType) : undefined,
          stepCode: typeof ctx.stepCode === 'string' ? ctx.stepCode : undefined,
          taskId: typeof ctx.taskId === 'string' ? ctx.taskId : undefined,
          slotName: typeof ctx.slotName === 'string' ? ctx.slotName : undefined,
          sceneIndex: typeof ctx.sceneIndex === 'number' ? ctx.sceneIndex : undefined,
          stageCode: typeof ctx.stageCode === 'string' ? ctx.stageCode : undefined,
          microGroupIndex: typeof ctx.microGroupIndex === 'number' ? ctx.microGroupIndex : undefined,
          microGroupTotal: typeof ctx.microGroupTotal === 'number' ? ctx.microGroupTotal : undefined,
          waveIndex: typeof ctx.waveIndex === 'number' ? ctx.waveIndex : undefined,
          agentId: typeof ctx.agentId === 'string' ? ctx.agentId : undefined,
          agentCode: typeof ctx.agentCode === 'string' ? ctx.agentCode : undefined,
          agentDisplayName: typeof ctx.agentDisplayName === 'string' ? ctx.agentDisplayName : undefined,
          agentLayer:
            ctx.agentLayer === 'pipeline' ||
            ctx.agentLayer === 'asset_factory' ||
            ctx.agentLayer === 'admin_ops'
              ? ctx.agentLayer
              : undefined,
          specialtyTag: typeof ctx.specialtyTag === 'string' ? ctx.specialtyTag : undefined,
          requiredSkills: Array.isArray(ctx.requiredSkills)
            ? ctx.requiredSkills.map(String)
            : undefined,
          systemPrompt,
          prompt,
          responseFormat: edgeHints.responseFormat,
          maxTokens: Math.max(256, Math.min(4096, maxNewTokens)),
          parentJobId: telemetry?.jobId || (typeof ctx.jobId === 'string' ? ctx.jobId : undefined),
          timeoutMs: edgeTimeoutMs,
          onStatusChange: onEdgeStatusChange,
        });
        const parsedJson = safeParseJsonObject(rawText);
        const promptTokens = Math.ceil((systemPrompt.length + prompt.length) / 4);
        const completionTokens = Math.ceil(rawText.length / 4);
        const result: UnifiedLlmJsonResult = {
          rawText,
          parsedJson,
          modelUsed: 'agent-v-beta',
          engineKind: 'vturbo_core',
          usage: {
            promptTokens,
            completionTokens,
            cachedTokens: 0,
            thinkingTokens: 0,
            totalTokens: promptTokens + completionTokens,
          },
          gpuSeconds: 0,
          latencyMs: Date.now() - startedAt,
        };
        await emitTelemetry('success', result);
        return result;
      } catch (edgeErr) {
        const reason = edgeErr instanceof Error ? edgeErr.message : String(edgeErr);
        console.error('[vturbo-core] Falha no motor Agent V-Beta (sem fallback silencioso):', edgeErr);
        await emitTelemetry('error', undefined, `VTURBO_CORE_FAILED: ${reason}`);
        throw new Error(
          `Motor Agent V-Beta (vturbo_core) indisponível ou falhou: ${reason}. Fallback silencioso desativado — verifique o worker Edge da fila edge_llm_queue ou selecione outro motor.`
        );
      }
    }

    if (activeTarget.llmKind === 'oss_openai_compat') {
      const openAiBaseUrl = (
        activeTarget.llmBaseUrl || (activeTarget.gpuWorkerUrl ? `${activeTarget.gpuWorkerUrl}/v1` : '')
      ).replace(/\/$/, '');

      if (!openAiBaseUrl && !activeTarget.gpuWorkerUrl) {
        throw new Error(
          'O servidor LLM open-source não está configurado (OSS_LLM_BASE_URL / AI_GPU_WORKER_URL).'
        );
      }

      const secret = activeTarget.workerSharedSecret || '';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(secret ? { Authorization: `Bearer ${secret}`, 'x-worker-secret': secret } : {}),
      };

      const maxTokensClamped = Math.max(64, Math.min(4096, maxNewTokens));
      // Usa json_object no vLLM por padrão para evitar fallback lento de xgrammar -> outlines
      // (schemas abertos com { type: 'object' } disparam compilação pesada em Python).
      // Para forçar json_schema estrito no vLLM, defina VLLM_STRICT_JSON_SCHEMA=true.
      const useStrictJsonSchema =
        Boolean(jsonSchema) && process.env.VLLM_STRICT_JSON_SCHEMA === 'true';
      const responseFormat = useStrictJsonSchema
        ? {
            type: 'json_schema',
            json_schema: {
              name: schemaName,
              schema: jsonSchema,
            },
          }
        : { type: 'json_object' };

      if (openAiBaseUrl) {
        let activeOssModel = modelUsed;
        let isLoraCanary = false;
        if (activeTarget.hasDedicatedOssLlm && (!modelOverride || modelOverride === activeTarget.llmModel)) {
          try {
            const flags = await getPlatformFeatureFlags();
            const pick = selectOssModelWithLoraCanary({
              baseModel: modelUsed,
              enableLoraRollout: Boolean(flags.enableOssLoraRollout),
              rolloutPct: Number(flags.ossLoraRolloutPct ?? 0),
              loraModelName: String(flags.ossLoraModelName || 'vt-planner-v1'),
              seedKey:
                telemetry?.triggeredBy ||
                String(jobContext?.jobId || jobContext?.planId || 'default'),
            });
            activeOssModel = pick.model;
            isLoraCanary = pick.isLoraCanary;
          } catch {
            // mantém modelUsed base
          }
        }

        if (
          !activeOssModel ||
          /[\s()]/.test(activeOssModel) ||
          /plano\s+inicial|biblioteca/i.test(activeOssModel)
        ) {
          const safeFallbackModel =
            process.env.OSS_LLM_MODEL ||
            (activeTarget.llmModel && !/[\s()]/.test(activeTarget.llmModel)
              ? activeTarget.llmModel
              : 'qwen2.5-7b-instruct');
          console.warn(
            `[oss-llm-client] Modelo inválido recebido ("${activeOssModel}"). Usando fallback seguro "${safeFallbackModel}".`
          );
          activeOssModel = safeFallbackModel;
        }

        const sendOpenAiChat = async (
          selectedModel: string,
          formatOverride?: Record<string, unknown>
        ) => {
          const vtContextPayload = {
            ...(jobContext || {}),
            ...(telemetry?.feature ? { feature: telemetry.feature } : {}),
            ...(telemetry?.workerStage ? { workerStage: telemetry.workerStage } : {}),
            ...(telemetry?.jobId ? { jobId: telemetry.jobId } : {}),
            ...(telemetry?.planId ? { planId: telemetry.planId } : {}),
            ...(prefixCacheHash ? { prefixCacheHash } : {}),
            ...(promptKind ? { promptKind } : {}),
            schemaName: jsonSchema ? schemaName : 'json_object',
            modelRequested: selectedModel,
          };
          const reqHeaders: Record<string, string> = {
            ...headers,
            'x-vt-job-context': Buffer.from(JSON.stringify(vtContextPayload), 'utf8').toString('base64'),
          };
          const retryDelaysMs = [3000, 6000];
          const healthCheckUrl = `${openAiBaseUrl.replace(/\/v1\/?$/, '')}/health`;
          let lastErr: unknown = null;
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
            const perAttemptTimeoutMs =
              attempt === 0
                ? Math.min(310_000, timeoutMs)
                : Math.max(120_000, Math.min(240_000, timeoutMs));
            try {
              const response = await fetch(`${openAiBaseUrl}/chat/completions`, {
                method: 'POST',
                headers: reqHeaders,
                body: JSON.stringify({
                  model: selectedModel,
                  messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: prompt },
                  ],
                  temperature: temperature ?? 0.2,
                  frequency_penalty: frequencyPenalty ?? 0.35,
                  presence_penalty: presencePenalty ?? 0.15,
                  max_tokens: maxTokensClamped,
                  response_format: formatOverride || responseFormat,
                }),
                signal: AbortSignal.timeout(perAttemptTimeoutMs),
              });
              const canRetryStatus =
                attempt === 0 || Date.now() - startedAt < timeoutMs + 120_000;
              if (
                (response.status === 502 || response.status === 503 || response.status === 504) &&
                attempt < retryDelaysMs.length &&
                canRetryStatus
              ) {
                await new Promise((r) => setTimeout(r, retryDelaysMs[attempt]));
                await fetch(healthCheckUrl, {
                  method: 'GET',
                  signal: AbortSignal.timeout(15_000),
                }).catch(() => {});
                continue;
              }
              return response;
            } catch (err) {
              lastErr = err;
              const canRetryErr =
                attempt === 0 || Date.now() - startedAt < timeoutMs + 120_000;
              if (attempt < retryDelaysMs.length && canRetryErr) {
                await new Promise((r) => setTimeout(r, retryDelaysMs[attempt]));
                await fetch(healthCheckUrl, {
                  method: 'GET',
                  signal: AbortSignal.timeout(15_000),
                }).catch(() => {});
                continue;
              }
              throw err;
            }
          }
          throw lastErr || new Error('Falha ao conectar ao ai-llm-worker.');
        };

        let res = await sendOpenAiChat(activeOssModel);
        if (isLoraCanary && (res.status === 400 || res.status === 404)) {
          // Fallback automático para o modelo base caso o adaptador LoRA ainda não esteja carregado no vLLM
          activeOssModel = modelUsed;
          res = await sendOpenAiChat(modelUsed);
        }
        if (res.status === 400 && jsonSchema) {
          // Fallback de resiliência caso o backend xgrammar rejeite algum detalhe do JSON Schema
          res = await sendOpenAiChat(activeOssModel, { type: 'json_object' });
        }

        const shouldFallbackLegacy =
          !activeTarget.hasDedicatedOssLlm &&
          Boolean(activeTarget.gpuWorkerUrl) &&
          (res.status === 404 || res.status === 405 || res.status === 501);

        if (!shouldFallbackLegacy) {
          if (!res.ok) {
            const errJson = (await res.json().catch(() => ({}))) as Record<string, unknown>;
            const errDetail =
              (errJson.error as Record<string, unknown> | undefined)?.message ||
              errJson.detail ||
              `HTTP ${res.status}`;
            throw new Error(`O modelo open-source (${activeOssModel}) falhou: ${String(errDetail)}`);
          }

          const json = (await res.json()) as {
            model?: string;
            choices?: Array<{ message?: { content?: string } }>;
            usage?: {
              prompt_tokens?: number;
              completion_tokens?: number;
              total_tokens?: number;
              prompt_tokens_details?: { cached_tokens?: number };
            };
          };

          const rawText = String(json.choices?.[0]?.message?.content || '{}').trim();
          const parsedJson = safeParseJsonObject(rawText);
          const promptTokens = Number(json.usage?.prompt_tokens ?? Math.ceil(prompt.length / 4));
          const completionTokens = Number(
            json.usage?.completion_tokens ?? Math.ceil(rawText.length / 4)
          );
          const cachedTokens = Number(json.usage?.prompt_tokens_details?.cached_tokens ?? 0);
          const totalTokens = Number(json.usage?.total_tokens ?? promptTokens + completionTokens);
          const latencyMs = Date.now() - startedAt;
          const gpuSeconds = Number(Math.max(0.05, latencyMs / 1000).toFixed(3));

          const result: UnifiedLlmJsonResult = {
            rawText,
            parsedJson,
            modelUsed: json.model || activeOssModel,
            engineKind: 'vllm_openai',
            usage: {
              promptTokens,
              completionTokens,
              cachedTokens,
              thinkingTokens: 0,
              totalTokens,
            },
            gpuSeconds,
            latencyMs,
          };
          await emitTelemetry('success', result);
          return result;
        }
      }

      // Fallback transparente para o endpoint legado /llm/generate do ai-gpu-worker
      if (!activeTarget.gpuWorkerUrl) {
        throw new Error('AI_GPU_WORKER_URL não configurada para fallback legado.');
      }

      const legacyRes = await fetch(`${activeTarget.gpuWorkerUrl}/llm/generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt,
          model: modelUsed,
          responseFormat: 'json',
          maxNewTokens: maxTokensClamped,
          ...(jobContext ? { jobContext } : {}),
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!legacyRes.ok) {
        const errJson = (await legacyRes.json().catch(() => ({}))) as Record<string, unknown>;
        throw new Error(
          String(errJson.detail || `O modelo open-source (${modelUsed}) falhou ao responder.`)
        );
      }

      const legacyJson = (await legacyRes.json()) as {
        text?: string;
        parsedJson?: Record<string, unknown> | null;
        gpuSeconds?: number;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      const rawText = legacyJson.parsedJson
        ? JSON.stringify(legacyJson.parsedJson)
        : String(legacyJson.text || '{}');
      const parsedJson = legacyJson.parsedJson ?? safeParseJsonObject(rawText);
      const promptTokens = Number(
        legacyJson.usage?.prompt_tokens ?? Math.ceil(prompt.length / 4)
      );
      const completionTokens = Number(
        legacyJson.usage?.completion_tokens ?? Math.ceil(rawText.length / 4)
      );
      const totalTokens = Number(
        legacyJson.usage?.total_tokens ?? promptTokens + completionTokens
      );
      const latencyMs = Date.now() - startedAt;
      const gpuSeconds = Number(legacyJson.gpuSeconds || 0);

      const result: UnifiedLlmJsonResult = {
        rawText,
        parsedJson,
        modelUsed,
        engineKind: 'legacy_gpu_worker',
        usage: {
          promptTokens,
          completionTokens,
          cachedTokens: 0,
          thinkingTokens: 0,
          totalTokens,
        },
        gpuSeconds,
        latencyMs,
      };
      await emitTelemetry('success', result);
      return result;
    }

    // Ramo Gemini
    const genAI = new GoogleGenerativeAI(activeTarget.apiKey || '');
    const geminiModel = genAI.getGenerativeModel({
      model: modelUsed,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: temperature ?? 0.9,
      },
    });

    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [prompt];
    for (const att of attachments.slice(0, 6)) {
      if (!att?.url) continue;
      try {
        const res = await fetch(att.url);
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength > 18 * 1024 * 1024) continue;
        const mime = att.mimeType || res.headers.get('content-type') || 'image/jpeg';
        parts.push({ inlineData: { data: buf.toString('base64'), mimeType: mime } });
      } catch {
        // ignora anexo inacessível sem abortar
      }
    }

    const genResult = await geminiModel.generateContent(parts);
    const rawText = genResult.response.text().trim();
    const parsedJson = safeParseJsonObject(rawText);
    const usageMeta = genResult.response.usageMetadata as
      | {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
          cachedContentTokenCount?: number;
          thoughtsTokenCount?: number;
        }
      | undefined;

    const promptTokens = Number(usageMeta?.promptTokenCount || 0);
    const completionTokens = Number(usageMeta?.candidatesTokenCount || 0);
    const cachedTokens = Number(usageMeta?.cachedContentTokenCount || 0);
    const thinkingTokens = Number(usageMeta?.thoughtsTokenCount || 0);
    const totalTokens = Number(
      usageMeta?.totalTokenCount || promptTokens + completionTokens + thinkingTokens
    );

    const result: UnifiedLlmJsonResult = {
      rawText,
      parsedJson,
      modelUsed,
      engineKind: 'gemini',
      usage: {
        promptTokens,
        completionTokens,
        cachedTokens,
        thinkingTokens,
        totalTokens,
      },
      gpuSeconds: 0,
      latencyMs: Date.now() - startedAt,
    };
    await emitTelemetry('success', result);
    return result;
  } catch (err) {
    await emitTelemetry('error', undefined, err instanceof Error ? err.message : String(err));
    throw err;
  }
}
