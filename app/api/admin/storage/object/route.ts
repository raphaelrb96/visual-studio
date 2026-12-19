import { NextResponse } from 'next/server';
import { adminDb, getAdminBucket } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export const dynamic = 'force-dynamic';

export async function DELETE(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const storagePath = searchParams.get('path')?.trim();
    const docCollection = searchParams.get('collection')?.trim();
    const docId = searchParams.get('docId')?.trim();

    if (!storagePath || storagePath.includes('..')) {
      return NextResponse.json({ error: 'Invalid storage path' }, { status: 400 });
    }

    const file = getAdminBucket().file(storagePath);
    const [exists] = await file.exists();
    if (exists) {
      await file.delete();
    }

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'media',
        entityId: docId || storagePath,
        action: 'delete',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { storagePath, docCollection: docCollection || null, docId: docId || null },
        after: null,
        idempotencyKey: `storage:delete:${storagePath}:${Date.now()}`,
        reason: `Exclusão de arquivo no Storage: ${storagePath}`,
      },
      (tx) => {
        if (
          docId &&
          (docCollection === 'global_audio_assets' || docCollection === 'global_media_assets')
        ) {
          tx.delete(adminDb.collection(docCollection).doc(docId));
        }
      }
    );

    return NextResponse.json({ ok: true, deleted: storagePath });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[DELETE /api/admin/storage/object] error:', err);
    return NextResponse.json({ error: 'Failed to delete storage object' }, { status: 500 });
  }
}
