import { NextResponse } from 'next/server';
import admin, { adminDb, getAdminBucket, getDefaultStorageBucketName } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import { invalidateCloudCatalogCache } from '@/lib/server/cloud-catalog-snapshot';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      storagePath: string;
      newStoragePath?: string;
      collection?: 'global_audio_assets' | 'global_media_assets';
      docId?: string;
      title?: string;
      category?: string;
      subcategory?: string;
      role?: string;
      tags?: string[];
      description?: string;
      isActive?: boolean;
      contentType?: string;
    };

    if (!body.storagePath) {
      return NextResponse.json({ error: 'Missing storagePath' }, { status: 400 });
    }

    let finalPath = body.storagePath;
    if (body.newStoragePath && body.newStoragePath !== body.storagePath && !body.newStoragePath.includes('..')) {
      const bucket = getAdminBucket();
      await bucket.file(body.storagePath).copy(bucket.file(body.newStoragePath));
      await bucket.file(body.storagePath).delete();
      finalPath = body.newStoragePath;
    }

    const col =
      body.collection ||
      (body.contentType?.startsWith('audio/') ? 'global_audio_assets' : 'global_media_assets');
    const docId = body.docId || finalPath.replace(/[^a-zA-Z0-9_-]/g, '_');
    const docRef = adminDb.collection(col).doc(docId);
    const gsUrl = `gs://${getDefaultStorageBucketName()}/${finalPath}`;

    const patch: Record<string, unknown> = {
      id: docId,
      storage_path: finalPath,
      storagePath: finalPath,
      gs_url: gsUrl,
      scope: 'global',
      updatedByAdminUid: session.uid,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    if (body.title !== undefined) {
      patch.title = body.title;
      patch.displayName = body.title;
      patch.name = body.title;
    }
    if (body.category !== undefined) patch.category = body.category;
    if (body.subcategory !== undefined) patch.subcategory = body.subcategory;
    if (body.role !== undefined) patch.role = body.role;
    if (Array.isArray(body.tags)) patch.tags = body.tags;
    if (body.description !== undefined) patch.description = body.description;
    if (typeof body.isActive === 'boolean') patch.isActive = body.isActive;

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'media',
        entityId: docId,
        action: 'update',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { storagePath: body.storagePath },
        after: { storagePath: finalPath, title: body.title || null, category: body.category || null },
        idempotencyKey: `media:meta:${docId}:${Date.now()}`,
        reason: `Metadados atualizados em ${col}/${docId}`,
      },
      (tx) => {
        tx.set(docRef, patch, { merge: true });
      }
    );

    invalidateCloudCatalogCache();
    return NextResponse.json({ ok: true, docId, collection: col, storagePath: finalPath });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[PATCH /api/admin/media/metadata] error:', err);
    return NextResponse.json({ error: 'Failed to update media metadata' }, { status: 500 });
  }
}
