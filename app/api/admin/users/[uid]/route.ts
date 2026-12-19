import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { DATA_LEDGER_COLLECTION } from '@/lib/ledger/appendLedgerEntry';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { uid: string } }
) {
  try {
    await requireSuperAdmin(request);
    const uid = decodeURIComponent(params.uid);

    const [authUser, fsDoc, brandsSnap, ledgerSnap] = await Promise.all([
      adminAuth.getUser(uid).catch(() => null),
      adminDb.collection('users').doc(uid).get(),
      adminDb.collection('users').doc(uid).collection('brands').limit(50).get(),
      adminDb
        .collection(DATA_LEDGER_COLLECTION)
        .where('scope', '==', 'user')
        .where('ownerId', '==', uid)
        .orderBy('timestampIso', 'desc')
        .limit(30)
        .get()
        .catch(() => null),
    ]);

    const brands = brandsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() || {}),
    }));

    const jobs: Array<Record<string, unknown>> = [];
    const videos: Array<Record<string, unknown>> = [];
    for (const bDoc of brandsSnap.docs.slice(0, 10)) {
      const [jSnap, vSnap] = await Promise.all([
        bDoc.ref.collection('jobs').limit(10).get(),
        bDoc.ref.collection('videos').limit(10).get(),
      ]);
      jSnap.docs.forEach((d) => jobs.push({ id: d.id, brandId: bDoc.id, ...d.data() }));
      vSnap.docs.forEach((d) => videos.push({ id: d.id, brandId: bDoc.id, ...d.data() }));
    }

    return NextResponse.json({
      uid,
      auth: authUser
        ? {
            email: authUser.email,
            displayName: authUser.displayName,
            emailVerified: authUser.emailVerified,
            disabled: authUser.disabled,
            creationTime: authUser.metadata.creationTime,
            lastSignInTime: authUser.metadata.lastSignInTime,
            providers: authUser.providerData.map((p) => p.providerId),
            customClaims: authUser.customClaims || {},
          }
        : null,
      firestore: fsDoc.exists ? fsDoc.data() : null,
      brands,
      jobs: jobs.slice(0, 20),
      videos: videos.slice(0, 20),
      ledger: (ledgerSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })),
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load user details' }, { status: 500 });
  }
}
