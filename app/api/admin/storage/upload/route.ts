import { NextResponse } from 'next/server';
import admin, { adminDb, getAdminBucket, getDefaultStorageBucketName } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import { invalidateCloudCatalogCache } from '@/lib/server/cloud-catalog-snapshot';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const folderPrefix = String(formData.get('folderPrefix') || 'global/uploads/').replace(/^\/+/, '');
    const title = String(formData.get('title') || '').trim();
    const category = String(formData.get('category') || 'sfx').trim();
    const subcategory = String(formData.get('subcategory') || '').trim();
    const role = String(formData.get('role') || '').trim();
    const tagsRaw = String(formData.get('tags') || '');
    const registerInGlobalCatalog = formData.get('registerInGlobalCatalog') !== 'false';

    if (!file) {
      return NextResponse.json({ error: 'Missing file in multipart form data' }, { status: 400 });
    }

    const safePrefix = folderPrefix && !folderPrefix.endsWith('/') ? `${folderPrefix}/` : folderPrefix;
    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${safePrefix}${safeFileName}`;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentType = file.type || 'application/octet-stream';

    const bucket = getAdminBucket();
    await bucket.file(storagePath).save(buffer, {
      metadata: { contentType },
      resumable: false,
    });

    const gsUrl = `gs://${getDefaultStorageBucketName()}/${storagePath}`;
    const docId = storagePath.replace(/[^a-zA-Z0-9_-]/g, '_');
    const targetCol = contentType.startsWith('audio/')
      ? 'global_audio_assets'
      : 'global_media_assets';

    if (registerInGlobalCatalog) {
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await appendLedgerEntry(
        {
          scope: 'public',
          ownerId: null,
          entityType: 'media',
          entityId: docId,
          action: 'create',
          actor: { id: session.uid, type: 'admin', label: session.role },
          after: { storagePath, title: title || safeFileName, category, role },
          idempotencyKey: `storage:upload:${storagePath}:${Date.now()}`,
          reason: `Upload de mídia global para ${storagePath}`,
        },
        (tx) => {
          tx.set(
            adminDb.collection(targetCol).doc(docId),
            {
              id: docId,
              title: title || safeFileName,
              displayName: title || safeFileName,
              name: title || safeFileName,
              category,
              subcategory,
              role,
              tags,
              storage_path: storagePath,
              storagePath,
              gs_url: gsUrl,
              contentType,
              sizeBytes: buffer.length,
              scope: 'global',
              isActive: true,
              updatedByAdminUid: session.uid,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      );
    }

    invalidateCloudCatalogCache();
    return NextResponse.json(
      {
        ok: true,
        storagePath,
        gsUrl,
        docId,
        collection: targetCol,
        streamUrl: `/api/admin/storage/stream?path=${encodeURIComponent(storagePath)}`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[POST /api/admin/storage/upload] error:', err);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
