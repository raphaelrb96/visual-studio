import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'ops', 'support']);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const limitParam = Math.min(Number(searchParams.get('limit') || '100'), 300);

    let query: FirebaseFirestore.Query = adminDb.collection('videos');
    if (status) query = query.where('status', '==', status);

    const snap = await query.limit(limitParam).get();
    const jobs = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title || data.topic || d.id,
        userId: data.userId || data.uid || '',
        status: data.status || 'unknown',
        errorMessage: data.errorMessage || data.error || '',
        createdAtIso: data.createdAtIso || '',
      };
    });

    return NextResponse.json({ jobs });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load jobs' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'ops']);
    const body = (await request.json()) as { id: string; action: 'retry' | 'cancel' };
    if (!body.id || !body.action) {
      return NextResponse.json({ error: 'Missing id or action' }, { status: 400 });
    }

    const docRef = adminDb.collection('videos').doc(body.id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }
    const prev = snap.data() || {};
    const nextStatus = body.action === 'retry' ? 'queued' : 'cancelled';

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'job',
        entityId: body.id,
        action: 'status_change',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { status: prev.status },
        after: { status: nextStatus },
        idempotencyKey: `admin_job:${body.id}:${body.action}:${Date.now()}`,
        reason: `Admin triggered ${body.action} on job`,
      },
      (tx) => {
        tx.update(docRef, {
          status: nextStatus,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    );

    return NextResponse.json({ id: body.id, status: nextStatus });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update job' }, { status: 500 });
  }
}
