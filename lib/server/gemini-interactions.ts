import { GoogleGenAI } from '@google/genai';

export const GEMMA_4_26B_MODEL_ID = 'gemma-4-26b-a4b-it';

/**
 * Modelo padrão Gemini API da plataforma.
 * Usa Gemma 4 26B (A4B MoE — 25.2B totais / 3.8B ativos) via Interactions API (Free Tier $0).
 */
export const DEFAULT_GEMINI_API_MODEL =
  process.env.GEMINI_DEFAULT_MODEL || process.env.GEMINI_MODEL || GEMMA_4_26B_MODEL_ID;

const SHUTDOWN_MODEL_REDIRECTS: Record<string, string> = {
  'gemini-2.0-flash': DEFAULT_GEMINI_API_MODEL,
  'gemini-2.0-flash-lite': 'gemini-3.5-flash-lite',
  'gemini-1.5-flash': DEFAULT_GEMINI_API_MODEL,
  'gemini-1.5-pro': 'gemini-helium',
  'gemini-3-pro-preview': 'gemini-4-neon',
  'gemini-4-argon': 'gemini-4-carbon',
};

export function normalizeGeminiModelId(model?: string | null): string {
  const trimmed = String(model || '').trim();
  if (!trimmed) return DEFAULT_GEMINI_API_MODEL;
  return SHUTDOWN_MODEL_REDIRECTS[trimmed] || trimmed;
}

export interface GeminiAttachmentInput {
  url?: string;
  mimeType?: string;
  dataBase64?: string;
}

export interface GeminiInteractionParams {
  apiKey: string;
  model?: string;
  prompt: string;
  systemPrompt?: string;
  jsonMode?: boolean;
  jsonSchema?: Record<string, unknown>;
  attachments?: GeminiAttachmentInput[];
  timeoutMs?: number;
  store?: boolean;
}

export interface GeminiInteractionUsage {
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  thinkingTokens: number;
  totalTokens: number;
}

export interface GeminiInteractionResult {
  rawText: string;
  modelUsed: string;
  interactionId?: string;
  usage: GeminiInteractionUsage;
  latencyMs: number;
}

/**
 * Remove campos não suportados pelo subconjunto JSON Schema da Interactions API.
 */
function sanitizeSchemaForInteractions(
  input: Record<string, unknown>
): Record<string, unknown> {
  const blockedKeys = new Set([
    '$schema',
    '$id',
    '$ref',
    'additionalProperties',
    'minLength',
    'maxLength',
    'minProperties',
    'maxProperties',
    'uniqueItems',
    'contains',
    'minContains',
    'maxContains',
  ]);

  const walk = (val: unknown): unknown => {
    if (Array.isArray(val)) {
      return val.map(walk).filter((item) => item !== undefined);
    }
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (blockedKeys.has(k) || v === undefined) continue;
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

function classifyMediaContentType(
  mimeType: string
): 'image' | 'audio' | 'video' | 'document' {
  const lower = mimeType.toLowerCase();
  if (lower.startsWith('image/')) return 'image';
  if (lower.startsWith('audio/')) return 'audio';
  if (lower.startsWith('video/')) return 'video';
  return 'document';
}

async function buildInteractionInput(
  prompt: string,
  attachments: GeminiAttachmentInput[] = []
): Promise<string | Array<Record<string, unknown>>> {
  if (!attachments || attachments.length === 0) {
    return prompt;
  }

  const contentItems: Array<Record<string, unknown>> = [{ type: 'text', text: prompt }];
  for (const att of attachments.slice(0, 6)) {
    if (att.dataBase64) {
      const mime = att.mimeType || 'image/jpeg';
      contentItems.push({
        type: classifyMediaContentType(mime),
        data: att.dataBase64,
        mime_type: mime,
      });
      continue;
    }
    if (!att.url) continue;
    try {
      const res = await fetch(att.url);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength > 18 * 1024 * 1024) continue;
      const mime = att.mimeType || res.headers.get('content-type') || 'image/jpeg';
      contentItems.push({
        type: classifyMediaContentType(mime),
        data: buf.toString('base64'),
        mime_type: mime,
      });
    } catch {
      // ignora anexo inacessível sem abortar a geração
    }
  }

  return contentItems.length > 1 ? contentItems : prompt;
}

function extractOutputText(interaction: unknown): string {
  const obj = interaction as {
    output_text?: string | null;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
  };
  if (typeof obj?.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  const chunks: string[] = [];
  for (const step of obj?.steps || []) {
    if (step?.type !== 'model_output') continue;
    for (const part of step.content || []) {
      if (part?.type === 'text' && typeof part.text === 'string') {
        chunks.push(part.text);
      }
    }
  }
  return chunks.join('').trim();
}

function extractUsage(interaction: unknown): GeminiInteractionUsage {
  const usage = (
    interaction as {
      usage?: {
        total_input_tokens?: number;
        total_output_tokens?: number;
        total_cached_tokens?: number;
        total_thought_tokens?: number;
        total_tokens?: number;
      };
    }
  )?.usage;

  const promptTokens = Number(usage?.total_input_tokens || 0);
  const completionTokens = Number(usage?.total_output_tokens || 0);
  const cachedTokens = Number(usage?.total_cached_tokens || 0);
  const thinkingTokens = Number(usage?.total_thought_tokens || 0);
  const totalTokens = Number(
    usage?.total_tokens || promptTokens + completionTokens + thinkingTokens
  );

  return {
    promptTokens,
    completionTokens,
    cachedTokens,
    thinkingTokens,
    totalTokens,
  };
}

function isBadRequestError(err: unknown): boolean {
  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  if (anyErr?.status === 400 || anyErr?.statusCode === 400) return true;
  const msg = String(anyErr?.message || err || '').toLowerCase();
  return msg.includes('400') || msg.includes('invalid_argument') || msg.includes('schema');
}

/**
 * Executa uma chamada padronizada via SDK oficial `@google/genai` (Interactions API).
 * Suporta `gemma-4-26b-a4b-it` (padrão), `gemma-4-31b-it`, `gemini-helium`,
 * `gemini-3.5-flash-lite`, `gemini-4-neon`, `gemini-4-carbon`, etc.
 */
export async function runGeminiInteraction(
  params: GeminiInteractionParams
): Promise<GeminiInteractionResult> {
  const startedAt = Date.now();
  const modelUsed = normalizeGeminiModelId(params.model);
  const timeoutMs = params.timeoutMs ?? 180_000;
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { timeout: timeoutMs },
  });

  const input = await buildInteractionInput(params.prompt, params.attachments);
  const systemInstruction = params.systemPrompt?.trim() || undefined;
  const sanitizedSchema =
    params.jsonMode && params.jsonSchema
      ? sanitizeSchemaForInteractions(params.jsonSchema)
      : undefined;

  const callCreate = async (
    responseFormat?: Record<string, unknown>
  ): Promise<unknown> => {
    const payload: Record<string, unknown> = {
      model: modelUsed,
      input,
      store: params.store ?? false,
      ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
      ...(responseFormat ? { response_format: responseFormat } : {}),
    };
    return ai.interactions.create(payload as never);
  };

  let interaction: unknown;
  if (params.jsonMode) {
    if (sanitizedSchema) {
      try {
        interaction = await callCreate({
          type: 'text',
          mime_type: 'application/json',
          schema: sanitizedSchema,
        });
      } catch (err) {
        if (!isBadRequestError(err)) throw err;
        try {
          interaction = await callCreate({
            type: 'text',
            mime_type: 'application/json',
          });
        } catch (err2) {
          if (!isBadRequestError(err2)) throw err2;
          interaction = await callCreate(undefined);
        }
      }
    } else {
      try {
        interaction = await callCreate({
          type: 'text',
          mime_type: 'application/json',
        });
      } catch (err) {
        if (!isBadRequestError(err)) throw err;
        interaction = await callCreate(undefined);
      }
    }
  } else {
    interaction = await callCreate(undefined);
  }

  return {
    rawText: extractOutputText(interaction),
    modelUsed,
    interactionId: (interaction as { id?: string })?.id,
    usage: extractUsage(interaction),
    latencyMs: Date.now() - startedAt,
  };
}
