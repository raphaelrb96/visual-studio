import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import { computeCashControlMetrics } from '@/lib/cash-control/engine';
import type { CashEntry } from '@/types/finance';

export const CASH_ENTRIES_COLLECTION = 'cashEntries';

function toNoonIso(dateStr?: string): string {
  const base = dateStr ? dateStr.slice(0, 10) : new Date().toISOString().slice(0, 10);
  return `${base}T12:00:00.000Z`;
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'financial_analyst']);
    const { searchParams } = new URL(request.url);
    const days = Number(searchParams.get('days') || '30');
    const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString();

    const snap = await adminDb
      .collection(CASH_ENTRIES_COLLECTION)
      .where('entryDateIso', '>=', sinceIso)
      .orderBy('entryDateIso', 'desc')
      .limit(1000)
      .get();

    const entries = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CashEntry, 'id'>),
    }));

    return NextResponse.json({
      entries,
      metrics: computeCashControlMetrics(entries),
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load cash entries' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'financial_analyst']);
    const body = (await request.json()) as Partial<CashEntry> & { entryDate?: string };

    if (!body.description || !body.amount || body.amount <= 0 || !body.direction || !body.category) {
      return NextResponse.json({ error: 'Invalid cash entry payload' }, { status: 400 });
    }

    const docRef = adminDb.collection(CASH_ENTRIES_COLLECTION).doc();
    const entryDateIso = toNoonIso(body.entryDate || body.entryDateIso);
    const status = body.status || 'paid';

    const payload: Omit<CashEntry, 'id'> = {
      direction: body.direction,
      description: body.description,
      amount: Number(body.amount),
      category: body.category,
      ...(body.costCenter ? { costCenter: body.costCenter } : {}),
      paymentMethod: body.paymentMethod || 'pix',
      status,
      entryDateIso,
      paidAtIso: status === 'paid' ? new Date().toISOString() : null,
      dueDateIso: body.dueDateIso || null,
      ...(body.counterparty ? { counterparty: body.counterparty } : {}),
      ...(body.relatedPlanOrJobId ? { relatedPlanOrJobId: body.relatedPlanOrJobId } : {}),
      ...(body.invoiceOrDocNumber ? { invoiceOrDocNumber: body.invoiceOrDocNumber } : {}),
      ...(body.notes ? { notes: body.notes } : {}),
      createdByUid: session.uid,
      createdByName: session.name || session.email || session.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'cash_entry',
        entityId: docRef.id,
        action: 'create',
        actor: { id: session.uid, type: 'admin', label: session.role },
        amount: payload.direction === 'inflow' ? payload.amount : -payload.amount,
        currency: 'BRL',
        after: {
          direction: payload.direction,
          category: payload.category,
          amount: payload.amount,
          status: payload.status,
        },
        idempotencyKey: `cash_entry:create:${docRef.id}`,
        reason: payload.description,
      },
      (tx) => {
        tx.set(docRef, payload);
      }
    );

    return NextResponse.json({ entry: { id: docRef.id, ...payload } }, { status: 201 });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to create cash entry' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'financial_analyst']);
    const body = (await request.json()) as { id: string; status: 'paid' | 'pending' };
    if (!body.id || !body.status) {
      return NextResponse.json({ error: 'Missing id or status' }, { status: 400 });
    }

    const docRef = adminDb.collection(CASH_ENTRIES_COLLECTION).doc(body.id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Cash entry not found' }, { status: 404 });
    }
    const prev = snap.data() as CashEntry;

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'cash_entry',
        entityId: body.id,
        action: 'status_change',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { status: prev.status },
        after: { status: body.status },
        idempotencyKey: `cash_entry:status:${body.id}:${body.status}:${Date.now()}`,
        reason: `Status changed to ${body.status}`,
      },
      (tx) => {
        tx.update(docRef, {
          status: body.status,
          paidAtIso: body.status === 'paid' ? new Date().toISOString() : null,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    );

    return NextResponse.json({ id: body.id, status: body.status });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update cash entry' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'financial_analyst']);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    const docRef = adminDb.collection(CASH_ENTRIES_COLLECTION).doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Cash entry not found' }, { status: 404 });
    }

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'cash_entry',
        entityId: id,
        action: 'delete',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: snap.data() as Record<string, unknown>,
        after: null,
        idempotencyKey: `cash_entry:delete:${id}`,
        reason: 'Admin deleted cash entry',
      },
      (tx) => {
        tx.delete(docRef);
      }
    );

    return NextResponse.json({ deleted: id });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to delete cash entry' }, { status: 500 });
  }
}
