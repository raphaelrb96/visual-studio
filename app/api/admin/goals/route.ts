import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export const dynamic = 'force-dynamic';

const GOALS_DOC = 'platform_config/admin_goals';

export async function PUT(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      goals?: Array<Record<string, unknown>>;
      checklist?: Array<Record<string, unknown>>;
    };

    const ref = adminDb.doc(GOALS_DOC);
    const payload: Record<string, unknown> = {
      updatedByAdminUid: session.uid,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    if (Array.isArray(body.goals)) payload.goals = body.goals;
    if (Array.isArray(body.checklist)) payload.checklist = body.checklist;

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'admin_goals',
        entityId: 'admin_goals',
        action: 'update',
        actor: { id: session.uid, type: 'admin', label: session.role },
        after: {
          goalsCount: Array.isArray(body.goals) ? body.goals.length : undefined,
          checklistCount: Array.isArray(body.checklist) ? body.checklist.length : undefined,
        },
        idempotencyKey: `admin_goals:${Date.now()}`,
        reason: 'Metas e checklist operacional atualizados no Dashboard ADM',
      },
      (tx) => {
        tx.set(ref, payload, { merge: true });
      }
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to save goals' }, { status: 500 });
  }
}
