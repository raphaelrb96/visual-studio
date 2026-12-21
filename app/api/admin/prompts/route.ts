import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import {
  getAllPromptTemplateOverrides,
  getGlobalTopicOverrides,
  GLOBAL_TOPICS_DOC_ID,
  invalidatePromptTemplatesCache,
  PROMPT_TEMPLATES_COLLECTION,
} from '@/lib/server/prompt-templates-store';
import {
  ALL_PROMPT_TOPICS,
  getDefaultTopicTemplates,
  PROMPT_KIND_REGISTRY,
  STUDIO_SKILLS_CATALOG,
  type PromptTemplateOverride,
  type UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const overridesMap = await getAllPromptTemplateOverrides(true);
    const globalTopicOverrides = await getGlobalTopicOverrides(false);
    const items = Object.values(PROMPT_KIND_REGISTRY).map((meta) => {
      const specific = overridesMap.get(meta.kind) || null;
      return {
        ...meta,
        defaultTopicContents: getDefaultTopicTemplates(meta.kind),
        override: specific
          ? {
              ...specific,
              topicOverrides: {
                ...(specific.topicOverrides || {}),
                ...globalTopicOverrides,
              },
            }
          : Object.keys(globalTopicOverrides).length > 0
            ? {
                kind: meta.kind,
                enabledTopics: meta.defaultTopics,
                topicOverrides: globalTopicOverrides,
              }
            : null,
      };
    });

    return NextResponse.json({
      ok: true,
      topics: ALL_PROMPT_TOPICS,
      skills: STUDIO_SKILLS_CATALOG,
      globalTopicOverrides,
      prompts: items,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load prompt templates' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as PromptTemplateOverride & {
      globalTopicId?: string;
      globalTopicContent?: string | null;
    };

    // Edição global de um tópico reutilizável (aplica a TODOS os prompts)
    if (body.globalTopicId) {
      const globalRef = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(GLOBAL_TOPICS_DOC_ID);
      const prevSnap = await globalRef.get();
      const prevData = prevSnap.exists ? prevSnap.data() || {} : {};
      const nextMap: Record<string, string> = {
        ...((prevData.topicOverrides as Record<string, string>) || {}),
      };
      if (!body.globalTopicContent || !body.globalTopicContent.trim()) {
        delete nextMap[body.globalTopicId];
      } else {
        nextMap[body.globalTopicId] = body.globalTopicContent.trim();
      }
      await globalRef.set({
        topicOverrides: nextMap,
        updatedByAdminUid: session.uid,
        updatedAtIso: new Date().toISOString(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      invalidatePromptTemplatesCache();
      return NextResponse.json({ ok: true, globalTopicOverrides: nextMap });
    }

    if (!body.kind || !PROMPT_KIND_REGISTRY[body.kind]) {
      return NextResponse.json({ error: 'Invalid prompt kind' }, { status: 400 });
    }

    const ref = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(body.kind);
    const prevSnap = await ref.get();
    const prev = prevSnap.exists ? prevSnap.data() || {} : null;

    const payload: Record<string, unknown> = {
      kind: body.kind,
      systemPreamble: typeof body.systemPreamble === 'string' ? body.systemPreamble : '',
      extraInstructions: typeof body.extraInstructions === 'string' ? body.extraInstructions : '',
      negativeRules: typeof body.negativeRules === 'string' ? body.negativeRules : '',
      enabledTopics: Array.isArray(body.enabledTopics)
        ? body.enabledTopics
        : PROMPT_KIND_REGISTRY[body.kind].defaultTopics,
      enabledSkills: Array.isArray(body.enabledSkills)
        ? body.enabledSkills
        : PROMPT_KIND_REGISTRY[body.kind].defaultSkills || [],
      topicOverrides:
        body.topicOverrides && typeof body.topicOverrides === 'object'
          ? body.topicOverrides
          : {},
      updatedByAdminUid: session.uid,
      updatedAtIso: new Date().toISOString(),
    };

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'prompt_template',
        entityId: body.kind,
        action: prev ? 'update' : 'create',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: prev,
        after: payload,
        idempotencyKey: `prompt_template:${body.kind}:${Date.now()}`,
        reason: `Prompt global "${body.kind}" aprimorado manualmente no ADM`,
      },
      (tx) => {
        tx.set(ref, {
          ...payload,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    );

    invalidatePromptTemplatesCache();
    return NextResponse.json({ ok: true, override: payload });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to save prompt template' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get('kind') as UniversalPromptKind;

    if (!kind || !PROMPT_KIND_REGISTRY[kind]) {
      return NextResponse.json({ error: 'Invalid prompt kind' }, { status: 400 });
    }

    const ref = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(kind);
    const prevSnap = await ref.get();

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'prompt_template',
        entityId: kind,
        action: 'delete',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: prevSnap.exists ? (prevSnap.data() as Record<string, unknown>) : null,
        after: null,
        idempotencyKey: `prompt_template:reset:${kind}:${Date.now()}`,
        reason: `Prompt global "${kind}" restaurado para o padrão de fábrica`,
      },
      (tx) => {
        if (prevSnap.exists) tx.delete(ref);
      }
    );

    invalidatePromptTemplatesCache();
    return NextResponse.json({ ok: true, reset: kind });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to reset prompt template' }, { status: 500 });
  }
}
