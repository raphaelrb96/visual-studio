import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import {
  PUBLIC_STORAGE_BASE_URL,
  buildPublicStorageUrl,
  extractStorageObjectPath,
  resolveBrandFavoriteAudios,
} from '@/lib/server/favorite-audio-resolver';

/**
 * GET /api/studio/media-routes?uid=...&brandId=...
 * v5.0 — Retorna o Mapa Limpo de Rotas Públicas (apenas storage paths + publicBaseUrl),
 * SEM URLs assinadas gigantes e SEM rotas de SFX (os SFX já são nativos nos 45 efeitos).
 */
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

    const [brandSnap, assetsSnap, globalMusicSnap] = await Promise.all([
      adminDb.collection('users').doc(uid).collection('brands').doc(brandId).get(),
      adminDb.collection('users').doc(uid).collection('brands').doc(brandId).collection('assets').get(),
      adminDb.collection('global_audio_assets').where('type', '==', 'music').limit(40).get().catch(() => null),
    ]);

    const brandDoc = brandSnap.exists ? brandSnap.data() || {} : {};
    const favoriteAudioIds = Array.isArray(brandDoc.favoriteAudioIds)
      ? (brandDoc.favoriteAudioIds as string[])
      : [];
    const favoriteAudios = await resolveBrandFavoriteAudios(uid, brandId, favoriteAudioIds);

    // 1. Rotas limpas da Marca (sem URL assinada!)
    const brandMap: Record<string, string[]> = {};
    const brandRoutesCompat: Record<string, Array<{ name: string; path: string; localPath: string; publicUrl: string }>> = {};

    for (const d of assetsSnap.docs) {
      const data = d.data() || {};
      const cat = String(data.category || 'general').toLowerCase();
      const rawRef = String(data.storage_path || data.gs_url || data.url || '');
      const objectPath = extractStorageObjectPath(rawRef);
      if (!objectPath) continue;
      if (categoryFilter && !cat.includes(categoryFilter)) continue;
      const name = String(data.filename || objectPath.split('/').pop() || d.id);
      if (fileFilter && !name.toLowerCase().includes(fileFilter) && !objectPath.toLowerCase().includes(fileFilter)) {
        continue;
      }

      if (!brandMap[cat]) brandMap[cat] = [];
      if (!brandMap[cat].includes(objectPath)) brandMap[cat].push(objectPath);

      if (!brandRoutesCompat[cat]) brandRoutesCompat[cat] = [];
      brandRoutesCompat[cat].push({
        name,
        path: objectPath,
        localPath: String(data.relative_path || `brands/${brandId}/assets/${name}`),
        publicUrl: buildPublicStorageUrl(objectPath),
      });
    }

    // 2. Rotas limpas de Trilhas Musicais (BGM) — favoritas da marca + catálogo global (ZERO SFX!)
    const bgmMap: Record<string, string[]> = {};
    const pushBgm = (catRaw: string, rawPathOrUrl: string) => {
      const objectPath = extractStorageObjectPath(rawPathOrUrl);
      if (!objectPath) return;
      const cat = String(catRaw || 'general').toLowerCase();
      if (categoryFilter && !`bgm.${cat}`.includes(categoryFilter)) return;
      if (fileFilter && !objectPath.toLowerCase().includes(fileFilter)) return;
      if (!bgmMap[cat]) bgmMap[cat] = [];
      if (!bgmMap[cat].includes(objectPath)) bgmMap[cat].push(objectPath);
    };

    for (const a of favoriteAudios) {
      if (a.role === 'bgm') {
        pushBgm(a.category || 'favorite', a.storageUrl || a.localPath);
      }
    }

    if (globalMusicSnap && !globalMusicSnap.empty) {
      for (const doc of globalMusicSnap.docs) {
        const d = doc.data() || {};
        pushBgm(String(d.category || 'general'), String(d.storagePath || d.storage_path || d.gs_url || d.url || ''));
      }
    }

    return NextResponse.json({
      ok: true,
      schemaVersion: '5.0.0',
      brandId,
      storage: {
        publicBaseUrl: PUBLIC_STORAGE_BASE_URL,
        urlPattern: '{publicBaseUrl}/{path}',
      },
      mediaRoutes: {
        brand: brandMap,
        bgm: bgmMap,
      },
      // Compatibilidade para leitores antigos
      brandRoutes: brandRoutesCompat,
    });
  } catch (err) {
    console.error('[GET /api/studio/media-routes] error:', err);
    return NextResponse.json({ error: 'Erro ao montar mapa de rotas públicas de mídia' }, { status: 500 });
  }
}
