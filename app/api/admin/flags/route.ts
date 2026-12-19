import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import {
  getPlatformFeatureFlags,
  invalidateFeatureFlagsCache,
  OFFICIAL_FLAGS_DOC,
} from '@/lib/admin/feature-flags-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const flags = await getPlatformFeatureFlags(true);
    return NextResponse.json({ flags, docPath: OFFICIAL_FLAGS_DOC });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load feature flags' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as { key: string; value: boolean };
    if (!body.key || typeof body.value !== 'boolean') {
      return NextResponse.json({ error: 'Missing flag key or boolean value' }, { status: 400 });
    }

    const ref = adminDb.doc(OFFICIAL_FLAGS_DOC);
    const snap = await ref.get();
    const prev = snap.exists ? snap.data() || {} : {};

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'feature_flag',
        entityId: body.key,
        action: 'update',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { [body.key]: prev[body.key] ?? false },
        after: { [body.key]: body.value },
        idempotencyKey: `flag:${body.key}:${body.value}:${Date.now()}`,
        reason: `Feature flag ${body.key} definida como ${body.value}`,
      },
      (tx) => {
        tx.set(
          ref,
          {
            [body.key]: body.value,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    );

    invalidateFeatureFlagsCache();
    return NextResponse.json({ key: body.key, value: body.value });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update feature flag' }, { status: 500 });
  }
}
