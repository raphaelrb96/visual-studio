import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'support', 'financial_analyst']);
    const { searchParams } = new URL(request.url);
    const limitParam = Math.min(Number(searchParams.get('limit') || '100'), 300);

    const snap = await adminDb.collection('users').limit(limitParam).get();
    const users = snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: data.email || '',
        displayName: data.displayName || data.name || '',
        role: data.role || 'user',
        plan: data.plan || 'free',
        creditsBalance: Number(data.creditsBalance || 0),
        isActive: data.isActive !== false,
      };
    });

    return NextResponse.json({ users });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load users' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'support', 'financial_analyst']);
    const body = (await request.json()) as {
      uid: string;
      isActive?: boolean;
      creditsDelta?: number;
      reason?: string;
    };

    if (!body.uid) {
      return NextResponse.json({ error: 'Missing uid' }, { status: 400 });
    }

    const userRef = adminDb.collection('users').doc(body.uid);
    const userSnap = await userRef.get();
    const prev = userSnap.exists ? userSnap.data() || {} : {};
    const currentCredits = Number(prev.creditsBalance || 0);

    if (typeof body.creditsDelta === 'number' && body.creditsDelta !== 0) {
      const nextCredits = Math.max(0, currentCredits + body.creditsDelta);
      await appendLedgerEntry(
        {
          scope: 'user',
          ownerId: body.uid,
          entityType: 'wallet',
          entityId: body.uid,
          action: 'adjustment',
          actor: { id: session.uid, type: 'admin', label: session.role },
          amount: body.creditsDelta,
          currency: 'CREDITS',
          balanceBefore: currentCredits,
          balanceAfter: nextCredits,
          idempotencyKey: `admin_credit:${body.uid}:${Date.now()}`,
          reason: body.reason || 'Ajuste manual de créditos via Admin',
        },
        (tx) => {
          tx.set(
            userRef,
            {
              creditsBalance: nextCredits,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      );
    }

    if (typeof body.isActive === 'boolean') {
      await appendLedgerEntry(
        {
          scope: 'user',
          ownerId: body.uid,
          entityType: 'user_account',
          entityId: body.uid,
          action: 'status_change',
          actor: { id: session.uid, type: 'admin', label: session.role },
          before: { isActive: prev.isActive !== false },
          after: { isActive: body.isActive },
          idempotencyKey: `admin_status:${body.uid}:${body.isActive}:${Date.now()}`,
          reason: body.isActive ? 'Conta reativada pelo Admin' : 'Conta suspensa pelo Admin',
        },
        (tx) => {
          tx.set(
            userRef,
            {
              isActive: body.isActive,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      );
    }

    return NextResponse.json({ updated: body.uid });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
