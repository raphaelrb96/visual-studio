import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

const FLAGS_DOC = 'settings/feature_flags';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const snap = await adminDb.doc(FLAGS_DOC).get();
    return NextResponse.json({ flags: snap.exists ? snap.data() : {} });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load feature flags' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'ops']);
    const body = (await request.json()) as { key: string; value: boolean };
    if (!body.key) {
      return NextResponse.json({ error: 'Missing flag key' }, { status: 400 });
    }

    const ref = adminDb.doc(FLAGS_DOC);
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
        reason: `Feature flag ${body.key} set to ${body.value}`,
      },
      (tx) => {
        tx.set(
          ref,
          {
            [body.key]: body.value,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    );

    return NextResponse.json({ key: body.key, value: body.value });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update feature flag' }, { status: 500 });
  }
}
