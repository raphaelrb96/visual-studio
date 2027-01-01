import { NextResponse } from 'next/server';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { resolveGeminiApiKey } from '@/lib/admin/ai-integrations';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import { getPromptTemplateOverride } from '@/lib/server/prompt-templates-store';
import {
  buildUniversalPrompt,
  type UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';
import {
  DEFAULT_GEMINI_API_MODEL,
  runGeminiInteraction,
} from '@/lib/server/gemini-interactions';
import { safeParseJsonObject } from '@/lib/server/oss-llm-client';

export const dynamic = 'force-dynamic';

const DEFAULT_MODEL = DEFAULT_GEMINI_API_MODEL;

const COLLECTION_TO_PROMPT_KIND: Record<string, UniversalPromptKind> = {
  effects: 'effect_create_edit',
  video_models: 'model_create_edit',
  procedural_worlds: 'world_create_edit',
  procedural_characters: 'character_create_edit',
  procedural_objects: 'object_create_edit',
  styles: 'style_create_edit',
  animated_texts: 'animated_text_create_edit',
};

export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      collection: string;
      currentItem: Record<string, unknown>;
      instruction: string;
    };

    if (!body.collection || !body.currentItem || !body.instruction?.trim()) {
      return NextResponse.json(
        { error: 'Missing collection, currentItem or instruction' },
        { status: 400 }
      );
    }

    const apiKey = await resolveGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY não configurada no Cofre de Integrações ou .env.local.' },
        { status: 400 }
      );
    }

    const startedAt = Date.now();
    const promptKind = COLLECTION_TO_PROMPT_KIND[body.collection] || 'effect_create_edit';
    const [snapshot, override] = await Promise.all([
      getLiveCloudCatalogSnapshot(),
      getPromptTemplateOverride(promptKind),
    ]);
    const { prompt } = buildUniversalPrompt({
      kind: promptKind,
      params: {
        currentItem: body.currentItem,
        instruction: body.instruction,
      },
      snapshot,
      override,
    });

    let result;
    try {
      result = await runGeminiInteraction({
        apiKey,
        model: DEFAULT_MODEL,
        prompt,
        jsonMode: true,
        timeoutMs: 120_000,
      });
    } catch (apiErr) {
      const errText = apiErr instanceof Error ? apiErr.message : String(apiErr);
      await recordAiUsage({
        provider: 'gemini',
        model: DEFAULT_MODEL,
        category: 'text',
        feature: 'admin_catalog_ai_edit',
        mode: 'standard',
        status: 'error',
        latencyMs: Date.now() - startedAt,
        tokens: {},
        inputSummary: `[${body.collection}] ${body.instruction}`,
        outputSummary: 'error',
        errorMessage: errText.slice(0, 500),
        triggeredBy: session.uid,
      });
      return NextResponse.json(
        { error: `Gemini API error: ${errText.slice(0, 200)}` },
        { status: 502 }
      );
    }

    const latencyMs = result.latencyMs;
    const parsed = (safeParseJsonObject(result.rawText) || {}) as {
      summary?: string;
      changedFields?: string[];
      proposedPatch?: Record<string, unknown>;
    };

    await recordAiUsage({
      provider: 'gemini',
      model: result.modelUsed,
      category: 'text',
      feature: 'admin_catalog_ai_edit',
      mode: 'standard',
      status: 'success',
      latencyMs,
      tokens: {
        input: result.usage.promptTokens,
        output: result.usage.completionTokens,
        thinking: result.usage.thinkingTokens,
        cached: result.usage.cachedTokens,
        total: result.usage.totalTokens,
      },
      inputSummary: `[${body.collection}] ${body.instruction}`,
      outputSummary: parsed.summary || 'Patch gerado com sucesso',
      triggeredBy: session.uid,
    });

    return NextResponse.json({
      ok: true,
      summary: parsed.summary || 'Alterações propostas pela IA.',
      changedFields: Array.isArray(parsed.changedFields)
        ? parsed.changedFields
        : Object.keys(parsed.proposedPatch || {}),
      proposedPatch: parsed.proposedPatch && typeof parsed.proposedPatch === 'object'
        ? parsed.proposedPatch
        : {},
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[POST /api/admin/catalog/ai-edit] error:', err);
    return NextResponse.json({ error: 'Failed to generate AI edit patch' }, { status: 500 });
  }
}
