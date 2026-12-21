import { NextResponse } from 'next/server';
import { adminDb, getAdminBucket, getDefaultStorageBucketName } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const prefix = searchParams.get('prefix') || '';
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const typeFilter = (searchParams.get('type') || '').trim().toLowerCase();

    const bucket = getAdminBucket();
    const bucketName = getDefaultStorageBucketName();
    const flat = searchParams.get('flat') === '1';
    const [files, , apiResponse] = await bucket.getFiles({
      prefix,
      ...(flat ? {} : { delimiter: '/' }),
      autoPaginate: false,
      maxResults: 500,
    });

    const rawPrefixes =
      (apiResponse && typeof apiResponse === 'object' && 'prefixes' in apiResponse
        ? (apiResponse as { prefixes?: string[] }).prefixes
        : []) || [];

    // Load Firestore index for cross-referencing
    const [audioSnap, mediaSnap] = await Promise.all([
      adminDb.collection('global_audio_assets').limit(500).get(),
      adminDb.collection('global_media_assets').limit(500).get(),
    ]);

    const docByPath = new Map<string, { collection: string; id: string; data: Record<string, unknown> }>();
    for (const d of audioSnap.docs) {
      const data = d.data() || {};
      const sp = String(data.storage_path || data.storagePath || '');
      if (sp) docByPath.set(sp, { collection: 'global_audio_assets', id: d.id, data });
    }
    for (const d of mediaSnap.docs) {
      const data = d.data() || {};
      const sp = String(data.storage_path || data.storagePath || '');
      if (sp) docByPath.set(sp, { collection: 'global_media_assets', id: d.id, data });
    }

    const mappedFiles = files
      .filter((f) => f.name !== prefix && !f.name.endsWith('/.keep'))
      .map((f) => {
        const meta = f.metadata || {};
        const contentType = String(meta.contentType || 'application/octet-stream');
        const sizeBytes = Number(meta.size || 0);
        const name = f.name.split('/').pop() || f.name;
        const linked = docByPath.get(f.name) || null;
        return {
          storagePath: f.name,
          name,
          folder: prefix,
          sizeBytes,
          contentType,
          updatedIso: String(meta.updated || ''),
          md5Hash: String(meta.md5Hash || ''),
          gsUrl: `gs://${bucketName}/${f.name}`,
          streamUrl: `/api/admin/storage/stream?path=${encodeURIComponent(f.name)}`,
          firestoreDoc: linked
            ? {
                collection: linked.collection,
                id: linked.id,
                title: String(linked.data.title || linked.data.displayName || linked.data.name || name),
                category: String(linked.data.category || ''),
                subcategory: String(linked.data.subcategory || ''),
                role: String(linked.data.role || linked.data.sfxRole || ''),
                tags: Array.isArray(linked.data.tags) ? linked.data.tags : [],
                durationSec: Number(linked.data.durationSec || 0),
                isActive: linked.data.isActive !== false,
              }
            : null,
        };
      })
      .filter((item) => {
        if (typeFilter) {
          if (typeFilter === 'audio' && !item.contentType.startsWith('audio/')) return false;
          if (typeFilter === 'video' && !item.contentType.startsWith('video/')) return false;
          if (typeFilter === 'image' && !item.contentType.startsWith('image/')) return false;
        }
        if (q) {
          const hay = `${item.name} ${item.storagePath} ${item.firestoreDoc?.title || ''} ${item.firestoreDoc?.role || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    return NextResponse.json({
      bucket: bucketName,
      prefix,
      folders: rawPrefixes.map((p) => ({
        prefix: p,
        name: p.replace(prefix, '').replace(/\/$/, ''),
      })),
      files: mappedFiles,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[GET /api/admin/storage/browse] error:', err);
    return NextResponse.json({ error: 'Failed to browse storage bucket' }, { status: 500 });
  }
}
