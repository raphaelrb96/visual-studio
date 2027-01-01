import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import { bumpAiEngineCacheRevision } from '@/lib/server/ai-engine-cache';
import {
  buildEnvFallbackEndpoints,
  GLOBAL_SETTINGS_DOC,
  getPlatformGlobalSettings,
  invalidatePlatformSettingsCache,
  normalizeGlobalSettings,
} from '@/lib/server/platform-settings';
import {
  AI_FUNCTION_CATEGORIES,
  CURATED_OPEN_MODELS,
} from '@/lib/ai/curated-models-catalog';
import type { GlobalAdminSettings } from '@/types/platform-ai-config';

export type { GlobalAdminSettings };

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const settings = await getPlatformGlobalSettings(true);
    const envFallbacks = buildEnvFallbackEndpoints();

    return NextResponse.json({
      settings,
      envFallbacks,
      categories: AI_FUNCTION_CATEGORIES,
      catalog: CURATED_OPEN_MODELS,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load global settings' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as Record<string, unknown>;

    const ref = adminDb.doc(GLOBAL_SETTINGS_DOC);
    const prevSnap = await ref.get();
    const prev = prevSnap.exists ? (prevSnap.data() as Record<string, unknown>) : {};

    const nextSettings: GlobalAdminSettings = normalizeGlobalSettings({
      ...prev,
      ...body,
    });

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'global_settings',
        entityId: 'global_settings',
        action: 'update',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: prev,
        after: nextSettings as unknown as Record<string, unknown>,
        idempotencyKey: `global_settings:${Date.now()}`,
        reason: 'Central Global de Variáveis e Motores de IA atualizada pelo Admin',
      },
      (tx) => {
        tx.set(
          ref,
          {
            ...nextSettings,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    );

    invalidatePlatformSettingsCache();
    await bumpAiEngineCacheRevision({
      reason: 'global_settings_updated',
      seedText: `${nextSettings.aiRouting.text.defaultModelId}|${nextSettings.infraEndpoints.ossLlmBaseUrl}`,
    }).catch(() => {});

    return NextResponse.json({ ok: true, settings: nextSettings });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to save global settings' }, { status: 500 });
  }
}
