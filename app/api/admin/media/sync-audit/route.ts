import { NextResponse } from 'next/server';
import admin, { adminDb, getAdminBucket, getDefaultStorageBucketName } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json().catch(() => ({}))) as {
      action?: 'scan' | 'index_orphans' | 'clean_broken';
    };
    const action = body.action || 'scan';

    const bucket = getAdminBucket();
    const [files] = await bucket.getFiles({ prefix: 'global/', maxResults: 500 });
    const storagePaths = new Set(
      files.filter((f) => !f.name.endsWith('/.keep')).map((f) => f.name)
    );

    const audioSnap = await adminDb.collection('global_audio_assets').limit(500).get();
    const indexedPaths = new Set<string>();
    const brokenDocs: Array<{ id: string; storagePath: string }> = [];

    for (const d of audioSnap.docs) {
      const data = d.data() || {};
      const sp = String(data.storage_path || data.storagePath || '');
      if (sp) {
        indexedPaths.add(sp);
        if (sp.startsWith('global/') && !storagePaths.has(sp)) {
          brokenDocs.push({ id: d.id, storagePath: sp });
        }
      }
    }

    const orphanPaths = Array.from(storagePaths).filter((p) => !indexedPaths.has(p));

    if (action === 'index_orphans' && orphanPaths.length > 0) {
      const batch = adminDb.batch();
      for (const sp of orphanPaths.slice(0, 100)) {
        const docId = sp.replace(/[^a-zA-Z0-9_-]/g, '_');
        const name = sp.split('/').pop() || docId;
        const isAudio = /\.(mp3|ogg|wav|m4a)$/i.test(sp);
        const col = isAudio ? 'global_audio_assets' : 'global_media_assets';
        batch.set(
          adminDb.collection(col).doc(docId),
          {
            id: docId,
            title: name,
            displayName: name,
            name,
            storage_path: sp,
            storagePath: sp,
            gs_url: `gs://${getDefaultStorageBucketName()}/${sp}`,
            scope: 'global',
            isActive: true,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
      await batch.commit();
    }

    if (action === 'clean_broken' && brokenDocs.length > 0) {
      const batch = adminDb.batch();
      for (const b of brokenDocs.slice(0, 100)) {
        batch.delete(adminDb.collection('global_audio_assets').doc(b.id));
      }
      await batch.commit();
    }

    return NextResponse.json({
      ok: true,
      action,
      totalStorageFiles: storagePaths.size,
      totalIndexedDocs: indexedPaths.size,
      orphanCount: orphanPaths.length,
      brokenCount: brokenDocs.length,
      orphans: orphanPaths.slice(0, 50),
      broken: brokenDocs.slice(0, 50),
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to run storage sync audit' }, { status: 500 });
  }
}
