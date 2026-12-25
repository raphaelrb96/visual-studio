import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminAuth, adminDb } from '@/app/lib/firebase-admin';
import { DATA_LEDGER_COLLECTION } from '@/lib/ledger/appendLedgerEntry';
import { getUserCreditSnapshot } from '@/lib/billing/credits-engine';
import type { LedgerEntry } from '@/types/ledger';

export const dynamic = 'force-dynamic';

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

    const snapshot = await getUserCreditSnapshot(decoded.uid);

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

    return NextResponse.json({
      recurringCredits: snapshot.recurringCredits,
      oneOffCredits: snapshot.oneOffCredits,
      creditsBalance: snapshot.creditsBalance,
      plan: snapshot.planId,
      planId: snapshot.planId,
      recurringCycleEndsAt: snapshot.recurringCycleEndsAt,
      entries,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to load billing ledger' }, { status: 500 });
  }
}
