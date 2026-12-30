import admin, { adminDb } from '@/app/lib/firebase-admin';
import type {
  AiActivityCategory,
  AiExecutionMode,
  AiGpuUsage,
  AiMediaUsage,
  AiModelPricing,
  AiProvider,
  AiTokenUsage,
  AiUsageLog,
} from '@/types/ai';
import type { CompiledPromptMetadata } from '@/types/prompt-schemas';
import { calculateAiCostUsd, DEFAULT_USD_TO_BRL } from './pricing';

export const AI_USAGE_LOGS_COLLECTION = 'aiUsageLogs';
export const AI_PRICING_CATALOG_COLLECTION = 'aiPricingCatalog';

let catalogCache: { data: Map<string, AiModelPricing>; expiresAt: number } | null = null;
const CACHE_TTL_MS = 60_000;

async function getPricingCatalogMap(): Promise<Map<string, AiModelPricing>> {
  const now = Date.now();
  if (catalogCache && catalogCache.expiresAt > now) {
    return catalogCache.data;
  }

  const snap = await adminDb.collection(AI_PRICING_CATALOG_COLLECTION).get();
  const map = new Map<string, AiModelPricing>();
  for (const doc of snap.docs) {
    const item = { id: doc.id, ...(doc.data() as Omit<AiModelPricing, 'id'>) };
    map.set(item.id, item);
    map.set(`${item.provider}:${item.model}`, item);
  }

  catalogCache = { data: map, expiresAt: now + CACHE_TTL_MS };
  return map;
}

export function invalidateAiPricingCache(): void {
  catalogCache = null;
}

export function sanitizePayload(value: unknown, maxLen = 15_000): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:') && value.length > 300) {
      return `[base64_omitted len=${value.length}]`;
    }
    if (value.length > maxLen) {
      return `${value.slice(0, maxLen)}... [truncated len=${value.length}]`;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, maxLen));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizePayload(v, maxLen);
    }
    return out;
  }
  return value;
}

export interface RecordAiUsageInput {
  provider: AiProvider;
  model: string;
  category: AiActivityCategory;
  feature: string;
  mode?: AiExecutionMode;
  status: 'success' | 'error';
  latencyMs: number;
  tokens: Partial<AiTokenUsage>;
  media?: AiMediaUsage;
  gpu?: AiGpuUsage;
  exchangeRateBrl?: number;
  inputSummary: string;
  outputSummary: string;
  inputPayload?: Record<string, unknown>;
  outputPayload?: Record<string, unknown>;
  errorMessage?: string;
  triggeredBy?: string;
  promptMetadata?: CompiledPromptMetadata;
}

/**
 * Fail-safe telemetry logger for all AI calls (success or error).
 * Never throws so it cannot break the main application flow.
 */
export async function recordAiUsage(input: RecordAiUsageInput): Promise<void> {
  try {
    const catalog = await getPricingCatalogMap();
    const modelPricing = catalog.get(`${input.provider}:${input.model}`);

    const tokens: AiTokenUsage = {
      input: input.tokens.input || 0,
      output: input.tokens.output || 0,
      thinking: input.tokens.thinking || 0,
      cached: input.tokens.cached || 0,
      total:
        input.tokens.total ||
        (input.tokens.input || 0) +
          (input.tokens.output || 0) +
          (input.tokens.thinking || 0),
    };

    const mode = input.mode || 'standard';
    const exchangeRateBrl = input.exchangeRateBrl || DEFAULT_USD_TO_BRL;
    const isEdgeVturbo = input.provider === 'vturbo_core';
    const costUsd = isEdgeVturbo
      ? 0
      : calculateAiCostUsd({
          pricing: modelPricing?.pricing,
          supportsFlex50PercentOff: modelPricing?.supportsFlex50PercentOff,
          mode,
          tokens,
          media: input.media,
          gpu: input.gpu,
        });
    const costBrl = isEdgeVturbo ? 0 : Number((costUsd * exchangeRateBrl).toFixed(4));

    const logDoc: AiUsageLog = {
      timestampIso: new Date().toISOString(),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      provider: input.provider,
      model: input.model,
      category: input.category,
      feature: input.feature,
      mode,
      status: input.status,
      latencyMs: Math.round(input.latencyMs),
      tokens,
      ...(input.media ? { media: input.media } : {}),
      ...(input.gpu ? { gpu: input.gpu } : {}),
      costUsd,
      exchangeRateBrl,
      costBrl,
      inputSummary: String(sanitizePayload(input.inputSummary, 500)),
      outputSummary: String(sanitizePayload(input.outputSummary, 500)),
      ...(input.inputPayload
        ? { inputPayload: sanitizePayload(input.inputPayload) as Record<string, unknown> }
        : {}),
      ...(input.outputPayload
        ? { outputPayload: sanitizePayload(input.outputPayload) as Record<string, unknown> }
        : {}),
      ...(input.errorMessage ? { errorMessage: input.errorMessage.slice(0, 2000) } : {}),
      ...(input.triggeredBy ? { triggeredBy: input.triggeredBy } : {}),
      ...(input.promptMetadata ? { promptMetadata: input.promptMetadata } : {}),
    };

    await adminDb.collection(AI_USAGE_LOGS_COLLECTION).add(logDoc);
  } catch (err) {
    console.error('[ai-telemetry] Failed to record AI usage:', err);
  }
}
