import crypto from 'node:crypto';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { getPlatformFeatureFlags } from '@/lib/admin/feature-flags-server';
import type { ResolvedProviderTarget } from '@/lib/server/ai-provider-router';
import type { JsonSchemaObject } from '@/lib/prompts/schemas/planning-schemas';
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
  engineKind: 'vllm_openai' | 'legacy_gpu_worker' | 'gemini';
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
    timeoutMs = 270_000,
    attachments = [],
    jobContext,
    telemetry,
  } = params;

  const startedAt = Date.now();
  const modelUsed = String(
    modelOverride ||
      target.llmModel ||
      (target.llmKind === 'oss_openai_compat' ? 'qwen2.5-7b-instruct' : 'gemini-2.5-flash')
  );

  const emitTelemetry = async (
    status: 'success' | 'error',
    result?: UnifiedLlmJsonResult,
    errorMessage?: string
  ) => {
    if (!telemetry?.record) return;
    const isOss = target.llmKind === 'oss_openai_compat';
    const correlationTag = telemetry.jobId
      ? ` jobId=${telemetry.jobId}`
      : telemetry.planId
        ? ` planId=${telemetry.planId}`
        : '';
    await Promise.race([
      recordAiUsage({
        provider: isOss ? 'self_hosted_oss' : 'gemini',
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
            ? `engine=${result?.engineKind || 'unknown'} parsed=${Boolean(result?.parsedJson)}${correlationTag}`
            : `error${correlationTag}`,
        ...(errorMessage ? { errorMessage } : {}),
        ...(telemetry.triggeredBy ? { triggeredBy: telemetry.triggeredBy } : {}),
      }),
      new Promise<void>((resolve) => setTimeout(resolve, 2000)),
    ]).catch(() => {});
  };

  try {
    if (target.llmKind === 'oss_openai_compat') {
      const openAiBaseUrl = (
        target.llmBaseUrl || (target.gpuWorkerUrl ? `${target.gpuWorkerUrl}/v1` : '')
      ).replace(/\/$/, '');

      if (!openAiBaseUrl && !target.gpuWorkerUrl) {
        throw new Error(
          'O servidor LLM open-source não está configurado (OSS_LLM_BASE_URL / AI_GPU_WORKER_URL).'
        );
      }

      const secret = target.workerSharedSecret || '';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(secret ? { Authorization: `Bearer ${secret}`, 'x-worker-secret': secret } : {}),
      };

      const maxTokensClamped = Math.max(64, Math.min(4096, maxNewTokens));
      const responseFormat = jsonSchema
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
        if (target.hasDedicatedOssLlm && (!modelOverride || modelOverride === target.llmModel)) {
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
            schemaName: jsonSchema ? schemaName : 'json_object',
            modelRequested: selectedModel,
          };
          const reqHeaders: Record<string, string> = {
            ...headers,
            'x-vt-job-context': Buffer.from(JSON.stringify(vtContextPayload), 'utf8').toString('base64'),
          };
          const retryDelaysMs = [2000, 5000];
          let lastErr: unknown = null;
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
            const remainingMs = Math.max(5000, timeoutMs - (Date.now() - startedAt));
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
                signal: AbortSignal.timeout(remainingMs),
              });
              if (
                (response.status === 502 || response.status === 503 || response.status === 504) &&
                attempt < retryDelaysMs.length &&
                Date.now() - startedAt < timeoutMs - 10_000
              ) {
                await new Promise((r) => setTimeout(r, retryDelaysMs[attempt]));
                continue;
              }
              return response;
            } catch (err) {
              lastErr = err;
              if (
                attempt < retryDelaysMs.length &&
                Date.now() - startedAt < timeoutMs - 10_000
              ) {
                await new Promise((r) => setTimeout(r, retryDelaysMs[attempt]));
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
          !target.hasDedicatedOssLlm &&
          Boolean(target.gpuWorkerUrl) &&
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
      if (!target.gpuWorkerUrl) {
        throw new Error('AI_GPU_WORKER_URL não configurada para fallback legado.');
      }

      const legacyRes = await fetch(`${target.gpuWorkerUrl}/llm/generate`, {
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
    const genAI = new GoogleGenerativeAI(target.apiKey || '');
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
