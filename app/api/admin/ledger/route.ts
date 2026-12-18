import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { DATA_LEDGER_COLLECTION } from '@/lib/ledger/appendLedgerEntry';
import type { LedgerEntry } from '@/types/ledger';

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'ops', 'financial_analyst', 'support']);
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope');
    const entityType = searchParams.get('entityType');
    const ownerId = searchParams.get('ownerId');
    const limitParam = Math.min(Number(searchParams.get('limit') || '100'), 300);

    let query: FirebaseFirestore.Query = adminDb
      .collection(DATA_LEDGER_COLLECTION)
      .orderBy('timestampIso', 'desc');

    if (scope) query = query.where('scope', '==', scope);
    if (entityType) query = query.where('entityType', '==', entityType);
    if (ownerId) query = query.where('ownerId', '==', ownerId);

    const snap = await query.limit(limitParam).get();
    const entries = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<LedgerEntry, 'id'>),
    }));

    return NextResponse.json({ entries });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load data ledger' }, { status: 500 });
  }
}
