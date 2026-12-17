import admin, { adminDb } from '@/app/lib/firebase-admin';
import type { ResolvedFavoriteAudio } from '@/lib/brands-db';

const DEFAULT_BUCKET =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  'videoturbobr.firebasestorage.app';

export const PUBLIC_STORAGE_BASE_URL = `https://storage.googleapis.com/${DEFAULT_BUCKET}`;

/**
 * Extrai o caminho limpo (storage object path) de qualquer formato:
 * gs://bucket/path, firebasestorage.googleapis.com/v0/b/.../o/<encoded>, storage.googleapis.com/bucket/path ou path direto.
 */
export function extractStorageObjectPath(raw?: string): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';

  if (s.startsWith('gs://')) {
    const without = s.slice('gs://'.length);
    const idx = without.indexOf('/');
    return idx > 0 ? without.slice(idx + 1).replace(/^\/+/, '') : '';
  }

  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      // Firebase Storage download URL: /v0/b/<bucket>/o/<encodedPath>
      const fbMatch = u.pathname.match(/^\/v0\/b\/[^/]+\/o\/(.+)$/);
      if (fbMatch && fbMatch[1]) {
        return decodeURIComponent(fbMatch[1]).replace(/^\/+/, '');
      }
      // GCS direct URL: /<bucket>/<path>
      if (u.hostname === 'storage.googleapis.com') {
        const parts = u.pathname.replace(/^\/+/, '').split('/');
        if (parts.length >= 2) {
          return decodeURIComponent(parts.slice(1).join('/'));
        }
      }
    } catch {
      // ignore invalid URL
    }
    return '';
  }

  return s.replace(/^\/+/, '');
}

export function buildPublicStorageUrl(objectPath: string): string {
  const clean = String(objectPath || '').replace(/^\/+/, '');
  if (!clean) return '';
  return `${PUBLIC_STORAGE_BASE_URL}/${clean.split('/').map(encodeURIComponent).join('/')}`;
}

export async function ensurePublicStoragePath(
  raw?: string
): Promise<{ path: string; publicUrl: string } | null> {
  const objectPath = extractStorageObjectPath(raw);
  if (!objectPath) return null;
  try {
    const bucket = admin.storage().bucket(DEFAULT_BUCKET);
    await bucket.file(objectPath).makePublic();
  } catch {
    // Pode já estar público via ACL/Uniform Bucket Access ou sem permissão de alterar ACL; segue com URL pública padrão.
  }
  return {
    path: objectPath,
    publicUrl: buildPublicStorageUrl(objectPath),
  };
}

export async function signStoragePath(
  storagePathOrGsUrl?: string
): Promise<string> {
  if (!storagePathOrGsUrl) return '';
  if (/^https?:\/\//i.test(storagePathOrGsUrl)) return storagePathOrGsUrl;

  let bucketName = DEFAULT_BUCKET;
  let objectPath = storagePathOrGsUrl.replace(/^\/+/, '');

  if (storagePathOrGsUrl.startsWith('gs://')) {
    const withoutScheme = storagePathOrGsUrl.slice('gs://'.length);
    const slashIdx = withoutScheme.indexOf('/');
    if (slashIdx > 0) {
      bucketName = withoutScheme.slice(0, slashIdx);
      objectPath = withoutScheme.slice(slashIdx + 1);
    }
  }

  if (!objectPath) return '';

  try {
    const bucket = admin.storage().bucket(bucketName);
    const [signedUrl] = await bucket.file(objectPath).getSignedUrl({
      action: 'read',
      expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    return signedUrl;
  } catch (err) {
    console.warn('[signStoragePath] Falha ao assinar URL:', objectPath, err);
    return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(
      objectPath
    )}?alt=media`;
  }
}

export function classifyAudioRole(
  filename: string,
  relativePath?: string,
  category?: string,
  type?: string
): { role: ResolvedFavoriteAudio['role']; recommendedVolume: number } {
  const hint = `${filename} ${relativePath || ''} ${category || ''} ${type || ''}`.toLowerCase();

  if (type === 'music' || hint.includes('/music/') || (filename.toLowerCase().endsWith('.mp3') && !hint.includes('/sfx/'))) {
    return { role: 'bgm', recommendedVolume: 0.16 };
  }
  if (hint.includes('camera') || hint.includes('shutter')) {
    return { role: 'camera', recommendedVolume: 0.38 };
  }
  if (hint.includes('money') || hint.includes('cash_register') || hint.includes('pix')) {
    return { role: 'money', recommendedVolume: 0.40 };
  }
  if (hint.includes('notification') || hint.includes('notif')) {
    return { role: 'notification', recommendedVolume: 0.38 };
  }
  if (hint.includes('paper')) {
    return { role: 'paper', recommendedVolume: 0.36 };
  }
  if (hint.includes('confirm') || hint.includes('ding')) {
    return { role: 'confirm', recommendedVolume: 0.38 };
  }
  if (hint.includes('swipe')) {
    return { role: 'swipe', recommendedVolume: 0.36 };
  }
  if (hint.includes('maximize')) {
    return { role: 'maximize', recommendedVolume: 0.36 };
  }
  if (hint.includes('whoosh')) {
    return { role: 'whoosh', recommendedVolume: 0.36 };
  }
  if (hint.includes('click') || hint.includes('tap')) {
    return { role: 'click', recommendedVolume: 0.38 };
  }
  return { role: 'pop', recommendedVolume: 0.38 };
}

export async function resolveBrandFavoriteAudios(
  uid: string,
  brandId: string,
  favoriteAudioIds: string[]
): Promise<ResolvedFavoriteAudio[]> {
  if (!Array.isArray(favoriteAudioIds) || favoriteAudioIds.length === 0) {
    return [];
  }

  const results = await Promise.all(
    favoriteAudioIds.map(async (rawId): Promise<ResolvedFavoriteAudio | null> => {
      const cleanId = rawId.replace(/^(audios_|sons_)/, '');
      let data: Record<string, unknown> | null = null;

      // 1. Tenta global_audio_assets/{cleanId}
      const globalSnap = await adminDb
        .collection('global_audio_assets')
        .doc(cleanId)
        .get();
      if (globalSnap.exists) {
        data = globalSnap.data() || {};
      }

      // 1b. Tenta assets/{audios|sons}/items/{rawId|cleanId}
      if (!data) {
        for (const cat of ['audios', 'sons'] as const) {
          const idToCheck = rawId.replace(/^(audios_|sons_)/, '');
          const s1 = await adminDb.collection('assets').doc(cat).collection('items').doc(idToCheck).get();
          if (s1.exists) {
            data = s1.data() || {};
            break;
          }
          const s2 = await adminDb.collection('assets').doc(cat).collection('items').doc(rawId).get();
          if (s2.exists) {
            data = s2.data() || {};
            break;
          }
        }
      }

      // 2. Fallback para users/{uid}/brands/{brandId}/assets/{rawId}
      if (!data) {
        const brandAssetSnap = await adminDb
          .collection('users')
          .doc(uid)
          .collection('brands')
          .doc(brandId)
          .collection('assets')
          .doc(rawId)
          .get();
        if (brandAssetSnap.exists) {
          data = brandAssetSnap.data() || {};
        }
      }

      if (!data) return null;

      const filename = String(data.filename || data.name || cleanId);
      const relativePath = String(data.relative_path || '');
      const category = String(data.category || data.subcategory || 'sfx');
      const type = data.type ? String(data.type) : undefined;
      const rawUrl = String(data.url || data.gs_url || data.storage_path || '');
      const signedUrl = await signStoragePath(rawUrl);

      const { role, recommendedVolume } = classifyAudioRole(
        filename,
        relativePath,
        category,
        type
      );

      return {
        rawId,
        cleanId,
        filename,
        category,
        role,
        storageUrl: signedUrl,
        localPath: `brands/${brandId}/vault/04_sfx_and_music/favorites/${filename}`,
        recommendedVolume,
      };
    })
  );

  return results.filter((r): r is ResolvedFavoriteAudio => Boolean(r && r.storageUrl));
}
