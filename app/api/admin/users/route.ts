import { NextResponse } from 'next/server';
import admin, { adminAuth, adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const planFilter = searchParams.get('plan') || '';
    const roleFilter = searchParams.get('role') || '';
    const statusFilter = searchParams.get('status') || '';

    const [authList, fsSnap] = await Promise.all([
      adminAuth.listUsers(1000).catch(() => ({ users: [] })),
      adminDb.collection('users').limit(1000).get(),
    ]);

    const fsByUid = new Map<string, Record<string, unknown>>();
    for (const d of fsSnap.docs) {
      fsByUid.set(d.id, d.data() || {});
    }

    const mergedMap = new Map<
      string,
      {
        uid: string;
        email: string;
        displayName: string;
        role: string;
        plan: string;
        creditsBalance: number;
        isActive: boolean;
        provider: string;
        createdAtIso: string;
        lastSignInIso: string;
      }
    >();

    for (const u of authList.users) {
      const fs = fsByUid.get(u.uid) || {};
      const claimRole = typeof u.customClaims?.role === 'string' ? u.customClaims.role : '';
      mergedMap.set(u.uid, {
        uid: u.uid,
        email: u.email || String(fs.email || ''),
        displayName: u.displayName || String(fs.displayName || fs.name || ''),
        role: claimRole || String(fs.role || 'user'),
        plan: String(fs.plan || 'free'),
        creditsBalance: Number(fs.creditsBalance || 0),
        isActive: !u.disabled && fs.isActive !== false,
        provider: u.providerData?.[0]?.providerId || 'password',
        createdAtIso: u.metadata?.creationTime
          ? new Date(u.metadata.creationTime).toISOString()
          : '',
        lastSignInIso: u.metadata?.lastSignInTime
          ? new Date(u.metadata.lastSignInTime).toISOString()
          : '',
      });
    }

    for (const [uid, fs] of fsByUid.entries()) {
      if (mergedMap.has(uid)) continue;
      mergedMap.set(uid, {
        uid,
        email: String(fs.email || ''),
        displayName: String(fs.displayName || fs.name || ''),
        role: String(fs.role || 'user'),
        plan: String(fs.plan || 'free'),
        creditsBalance: Number(fs.creditsBalance || 0),
        isActive: fs.isActive !== false,
        provider: 'firestore',
        createdAtIso: '',
        lastSignInIso: '',
      });
    }

    let users = Array.from(mergedMap.values());
    if (planFilter) users = users.filter((u) => u.plan === planFilter);
    if (roleFilter) users = users.filter((u) => u.role === roleFilter);
    if (statusFilter === 'active') users = users.filter((u) => u.isActive);
    if (statusFilter === 'suspended') users = users.filter((u) => !u.isActive);
    if (q) {
      users = users.filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
      );
    }

    users.sort((a, b) => (b.lastSignInIso || b.createdAtIso).localeCompare(a.lastSignInIso || a.createdAtIso));

    return NextResponse.json({
      users,
      summary: {
        total: mergedMap.size,
        activeCount: Array.from(mergedMap.values()).filter((u) => u.isActive).length,
        suspendedCount: Array.from(mergedMap.values()).filter((u) => !u.isActive).length,
        paidPlansCount: Array.from(mergedMap.values()).filter((u) => u.plan !== 'free').length,
        totalCredits: Array.from(mergedMap.values()).reduce((a, u) => a + u.creditsBalance, 0),
      },
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load users' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      uid: string;
      isActive?: boolean;
      creditsDelta?: number;
      plan?: string;
      role?: string;
      reason?: string;
    };

    if (!body.uid) {
      return NextResponse.json({ error: 'Missing uid' }, { status: 400 });
    }

    if (body.uid === session.uid && body.role && body.role !== 'superadmin') {
      return NextResponse.json(
        { error: 'Não é permitido rebaixar sua própria conta superadmin.' },
        { status: 400 }
      );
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
      try {
        await adminAuth.updateUser(body.uid, { disabled: !body.isActive });
      } catch {
        // user may exist only in Firestore
      }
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

    if (body.plan) {
      await appendLedgerEntry(
        {
          scope: 'user',
          ownerId: body.uid,
          entityType: 'user_account',
          entityId: body.uid,
          action: 'update',
          actor: { id: session.uid, type: 'admin', label: session.role },
          before: { plan: prev.plan || 'free' },
          after: { plan: body.plan },
          idempotencyKey: `admin_plan:${body.uid}:${body.plan}:${Date.now()}`,
          reason: `Plano alterado para ${body.plan}`,
        },
        (tx) => {
          tx.set(
            userRef,
            {
              plan: body.plan,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      );
    }

    if (body.role) {
      try {
        await adminAuth.setCustomUserClaims(body.uid, { role: body.role });
      } catch {
        // user may exist only in Firestore
      }
      await appendLedgerEntry(
        {
          scope: 'user',
          ownerId: body.uid,
          entityType: 'user_account',
          entityId: body.uid,
          action: 'update',
          actor: { id: session.uid, type: 'admin', label: session.role },
          before: { role: prev.role || 'user' },
          after: { role: body.role },
          idempotencyKey: `admin_role:${body.uid}:${body.role}:${Date.now()}`,
          reason: `Role alterada para ${body.role}`,
        },
        (tx) => {
          tx.set(
            userRef,
            {
              role: body.role,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      );
    }

    return NextResponse.json({ ok: true, updated: body.uid });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
