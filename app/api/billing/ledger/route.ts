import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminAuth, adminDb } from '@/app/lib/firebase-admin';
import { DATA_LEDGER_COLLECTION } from '@/lib/ledger/appendLedgerEntry';
import type { LedgerEntry } from '@/types/ledger';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth-token')?.value || '';
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let decoded;
    try {
      decoded = await adminAuth.verifySessionCookie(token, true);
    } catch {
      decoded = await adminAuth.verifyIdToken(token);
    }
    const userSnap = await adminDb.collection('users').doc(decoded.uid).get();
    const creditsBalance = userSnap.exists ? Number(userSnap.data()?.creditsBalance || 0) : 0;
    const plan = userSnap.exists ? String(userSnap.data()?.plan || 'free') : 'free';

    const ledgerSnap = await adminDb
      .collection(DATA_LEDGER_COLLECTION)
      .where('scope', '==', 'user')
      .where('ownerId', '==', decoded.uid)
      .orderBy('timestampIso', 'desc')
      .limit(50)
      .get();

    const entries = ledgerSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<LedgerEntry, 'id'>),
    }));

    return NextResponse.json({ creditsBalance, plan, entries });
  } catch {
    return NextResponse.json({ error: 'Failed to load billing ledger' }, { status: 500 });
  }
}
