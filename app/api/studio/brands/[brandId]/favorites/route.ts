import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import {
  resolveBrandFavoriteAudios,
  signStoragePath,
} from '@/lib/server/favorite-audio-resolver';

export async function GET(
  req: NextRequest,
  { params }: { params: { brandId: string } }
) {
  try {
    const { brandId } = params;
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get('uid');

    if (!uid || !brandId) {
      return NextResponse.json(
        { error: 'uid e brandId são obrigatórios' },
        { status: 400 }
      );
    }

    const brandSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .get();

    if (!brandSnap.exists) {
      return NextResponse.json({ favoriteAudios: [], manifestAssets: [] });
    }

    const brandData = brandSnap.data() || {};
    const favoriteAudioIds = Array.isArray(brandData.favoriteAudioIds)
      ? (brandData.favoriteAudioIds as string[])
      : [];

    const favoriteAudios = await resolveBrandFavoriteAudios(
      uid,
      brandId,
      favoriteAudioIds
    );

    const favAudioManifest = favoriteAudios.map((a) => ({
      name: a.filename,
      storageUrl: a.storageUrl,
      localPath: a.localPath,
      required: true,
    }));

    // Todas as mídias privadas da marca (users/{uid}/brands/{brandId}/assets)
    const brandAssetsSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('assets')
      .get();

    const privateAssetsManifest = (
      await Promise.all(
        brandAssetsSnap.docs.map(async (d) => {
          const data = d.data() || {};
          const filename = String(data.filename || d.id);
          const rawUrl = String(data.url || data.gs_url || data.storage_path || '');
          const signedUrl = await signStoragePath(rawUrl);
          if (!signedUrl) return null;
          return {
            name: filename,
            storageUrl: signedUrl,
            localPath: String(
              data.relative_path || `brands/${brandId}/assets/${filename}`
            ),
            required: true,
          };
        })
      )
    ).filter((x): x is NonNullable<typeof x> => Boolean(x));

    const seen = new Set<string>();
    const manifestAssets = [...privateAssetsManifest, ...favAudioManifest].filter((a) => {
      if (seen.has(a.localPath)) return false;
      seen.add(a.localPath);
      return true;
    });

    return NextResponse.json({
      favoriteAudios,
      manifestAssets,
    });
  } catch (err) {
    console.error('[GET /api/studio/brands/[brandId]/favorites] error:', err);
    return NextResponse.json(
      { error: 'Erro ao resolver áudios favoritos da marca' },
      { status: 500 }
    );
  }
}
