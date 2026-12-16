import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { resolveBrandFavoriteAudios, signStoragePath } from '@/lib/server/favorite-audio-resolver';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get('uid');
    const brandId = searchParams.get('brandId');
    const categoryFilter = searchParams.get('category')?.toLowerCase().trim() || '';
    const fileFilter = searchParams.get('file')?.toLowerCase().trim() || '';

    if (!uid || !brandId) {
      return NextResponse.json({ error: 'uid e brandId são obrigatórios' }, { status: 400 });
    }

    const [brandSnap, assetsSnap] = await Promise.all([
      adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get(),
      adminDb.collection('users').doc(uid).collection('brands').doc(brandId).collection('assets').get(),
    ]);

    const brandDoc = brandSnap.exists ? brandSnap.data() || {} : {};
    const favoriteAudioIds = Array.isArray(brandDoc.favoriteAudioIds)
      ? (brandDoc.favoriteAudioIds as string[])
      : [];
    const favoriteAudios = await resolveBrandFavoriteAudios(uid, brandId, favoriteAudioIds);

    const brandRoutes: Record<string, Array<{ name: string; localPath: string; storageUrl: string }>> = {};
    for (const d of assetsSnap.docs) {
      const data = d.data() || {};
      const rel = String(data.relative_path || `brands/${brandId}/assets/${data.filename || d.id}`);
      const cat = String(data.category || 'general');
      const signed = await signStoragePath(String(data.url || data.gs_url || data.storage_path || ''));
      if (!signed) continue;
      if (!brandRoutes[cat]) brandRoutes[cat] = [];
      brandRoutes[cat].push({
        name: String(data.filename || d.id),
        localPath: rel,
        storageUrl: signed,
      });
    }

    const audioRoutes: Record<string, Array<{ name: string; role: string; localPath: string; storageUrl: string }>> = {};
    for (const a of favoriteAudios) {
      const key = a.role === 'bgm' ? `music.${a.category || 'general'}` : `sfx.${a.role}`;
      if (!audioRoutes[key]) audioRoutes[key] = [];
      audioRoutes[key].push({
        name: a.filename,
        role: a.role,
        localPath: a.localPath,
        storageUrl: a.storageUrl,
      });
    }

    const filterItems = <T extends { name: string }>(arr: T[]) =>
      fileFilter ? arr.filter((i) => i.name.toLowerCase().includes(fileFilter)) : arr;

    const filteredBrandRoutes: typeof brandRoutes = {};
    for (const [k, list] of Object.entries(brandRoutes)) {
      if (categoryFilter && !k.toLowerCase().includes(categoryFilter)) continue;
      const matched = filterItems(list);
      if (matched.length > 0) filteredBrandRoutes[k] = matched;
    }

    const filteredAudioRoutes: typeof audioRoutes = {};
    for (const [k, list] of Object.entries(audioRoutes)) {
      if (categoryFilter && !k.toLowerCase().includes(categoryFilter)) continue;
      const matched = filterItems(list);
      if (matched.length > 0) filteredAudioRoutes[k] = matched;
    }

    return NextResponse.json({
      ok: true,
      brandId,
      brandRoutes: filteredBrandRoutes,
      audioRoutes: filteredAudioRoutes,
    });
  } catch (err) {
    console.error('[GET /api/studio/media-routes] error:', err);
    return NextResponse.json({ error: 'Erro ao montar mapa de rotas de mídia' }, { status: 500 });
  }
}
