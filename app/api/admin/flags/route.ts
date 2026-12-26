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
    const body = (await request.json()) as { key: string; value: boolean | number | string };
    const key = typeof body.key === 'string' ? body.key.trim() : '';
    if (!key) {
      return NextResponse.json({ error: 'Missing flag key' }, { status: 400 });
    }

    let validatedValue: boolean | number | string;
    if (key === 'ossLoraRolloutPct') {
      if (typeof body.value !== 'number' || !Number.isFinite(body.value) || body.value < 0 || body.value > 100) {
        return NextResponse.json({ error: 'ossLoraRolloutPct deve ser um número entre 0 e 100.' }, { status: 400 });
      }
      validatedValue = Math.round(body.value);
    } else if (key === 'ossLoraModelName') {
      if (typeof body.value !== 'string' || !/^[a-zA-Z0-9._-]{2,64}$/.test(body.value.trim())) {
        return NextResponse.json({ error: 'ossLoraModelName inválido (use 2-64 chars: letras, números, ., _, -).' }, { status: 400 });
      }
      validatedValue = body.value.trim();
    } else {
      if (typeof body.value !== 'boolean') {
        return NextResponse.json({ error: 'Missing flag key or boolean value' }, { status: 400 });
      }
      validatedValue = body.value;
    }

    const ref = adminDb.doc(OFFICIAL_FLAGS_DOC);
    const snap = await ref.get();
    const prev = snap.exists ? snap.data() || {} : {};

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'feature_flag',
        entityId: key,
        action: 'update',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { [key]: prev[key] ?? false },
        after: { [key]: validatedValue },
        idempotencyKey: `flag:${key}:${String(validatedValue)}:${Date.now()}`,
        reason: `Feature flag ${key} definida como ${String(validatedValue)}`,
      },
      (tx) => {
        tx.set(
          ref,
          {
            [key]: validatedValue,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    );

    invalidateFeatureFlagsCache();
    return NextResponse.json({ key, value: validatedValue });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update feature flag' }, { status: 500 });
  }
}
