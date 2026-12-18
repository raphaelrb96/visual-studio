import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

const ALLOWED_COLLECTIONS = [
  'effects',
  'styles',
  'video_models',
  'animated_texts',
  'procedural_objects',
  'procedural_characters',
  'procedural_worlds',
  'global_audio_assets',
] as const;
type CatalogCollection = (typeof ALLOWED_COLLECTIONS)[number];

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const col = (searchParams.get('collection') || 'effects') as CatalogCollection;
    if (!ALLOWED_COLLECTIONS.includes(col)) {
      return NextResponse.json({ error: 'Invalid collection' }, { status: 400 });
    }

    const snap = await adminDb.collection(col).limit(200).get();
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name || data.title || data.displayName || d.id,
        isActive: data.isActive !== false,
        category: data.category || '',
      };
    });

    return NextResponse.json({ collection: col, items });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load catalog' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      collection: CatalogCollection;
      id: string;
      isActive: boolean;
    };

    if (!ALLOWED_COLLECTIONS.includes(body.collection) || !body.id) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const docRef = adminDb.collection(body.collection).doc(body.id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }
    const prev = snap.data() || {};

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: body.collection,
        entityId: body.id,
        action: 'status_change',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { isActive: prev.isActive !== false },
        after: { isActive: body.isActive },
        idempotencyKey: `catalog:${body.collection}:${body.id}:${body.isActive}:${Date.now()}`,
        reason: body.isActive ? 'Ativo publicado no catálogo' : 'Ativo despublicado do catálogo',
      },
      (tx) => {
        tx.update(docRef, {
          isActive: body.isActive,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    );

    return NextResponse.json({ id: body.id, isActive: body.isActive });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update catalog asset' }, { status: 500 });
  }
}
