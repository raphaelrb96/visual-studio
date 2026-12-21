import { NextResponse } from 'next/server';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import { getPromptTemplateOverride } from '@/lib/server/prompt-templates-store';
import {
  buildUniversalPrompt,
  PROMPT_KIND_REGISTRY,
  type UniversalPromptKind,
  type UniversalPromptParams,
} from '@/lib/prompts/universal-prompt-engine';

export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/prompts/build
 * Endpoint universal de geração de prompt (100% Cloud-First).
 * Retorna EXATAMENTE o mesmo prompt enriquecido (com catálogo vivo do Firestore + overrides do ADM + Schema JSON)
 * para qualquer frente: API Gemini automática ou Colagem Manual.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      kind: UniversalPromptKind;
      params?: UniversalPromptParams;
      forceRefresh?: boolean;
    };

    if (!body.kind || !PROMPT_KIND_REGISTRY[body.kind]) {
      return NextResponse.json({ error: 'Invalid prompt kind' }, { status: 400 });
    }

    const [snapshot, override] = await Promise.all([
      getLiveCloudCatalogSnapshot({ forceRefresh: Boolean(body.forceRefresh) }),
      getPromptTemplateOverride(body.kind, Boolean(body.forceRefresh)),
    ]);

    const inferredOrigin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return undefined;
      }
    })();

    const built = buildUniversalPrompt({
      kind: body.kind,
      params: {
        appUrl: inferredOrigin,
        ...(body.params || {}),
      },
      snapshot,
      override,
    });

    return NextResponse.json({
      ok: true,
      kind: body.kind,
      hasAdminOverride: Boolean(override),
      ...built,
    });
  } catch (err) {
    console.error('[POST /api/studio/prompts/build] error:', err);
    return NextResponse.json(
      { error: 'Failed to build universal prompt', detail: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
