import { adminStorage } from '@/app/lib/firebase-admin';

export type MediaExtension = 'png' | 'webp' | 'jpeg' | 'mp3' | 'wav' | 'mp4';
export type MediaFolder = 'images' | 'audio' | 'lipsync' | 'faceswap' | 'videos';

function buildMediaStoragePath(params: {
  ownerUid: string;
  brandId?: string;
  folder: MediaFolder;
  extension: MediaExtension;
}): string {
  const { ownerUid, brandId = 'default', folder, extension } = params;
  const fileId = `${folder.slice(0, 3)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}.${extension}`;
  return ownerUid === 'platform'
    ? `global/generated/${folder}/${fileId}`
    : `users/${ownerUid}/brands/${brandId}/generated/${folder}/${fileId}`;
}

/**
 * Gera uma Signed URL (v4 PUT) para o worker GPU gravar mídia direto no GCS/Firebase Storage,
 * eliminando tráfego de Base64 pelo servidor Next.js. Retorna null em fallback seguro.
 */
export async function createSignedMediaUploadTarget(params: {
  ownerUid: string;
  brandId?: string;
  folder: MediaFolder;
  extension: MediaExtension;
  contentType: string;
  expiresInMinutes?: number;
}): Promise<{ signedUrl: string; publicUrl: string; storagePath: string } | null> {
  try {
    const storagePath = buildMediaStoragePath(params);
    const bucket = adminStorage.bucket();
    const file = bucket.file(storagePath);
    if (typeof file.getSignedUrl !== 'function') {
      return null;
    }
    const [signedUrl] = await file.getSignedUrl({
      version: 'v4',
      action: 'write',
      expires: Date.now() + (params.expiresInMinutes ?? 15) * 60_000,
      contentType: params.contentType,
    });
    if (!signedUrl) return null;
    return {
      signedUrl,
      publicUrl: `https://storage.googleapis.com/${bucket.name}/${storagePath}`,
      storagePath,
    };
  } catch {
    return null;
  }
}

export async function finalizeDirectUploadedMedia(storagePath: string): Promise<void> {
  try {
    const bucket = adminStorage.bucket();
    await bucket.file(storagePath).makePublic().catch(() => {});
  } catch {
    // fail-safe
  }
}

export async function saveGeneratedMediaToStorage(params: {
  ownerUid: string;
  brandId?: string;
  folder: MediaFolder;
  extension: MediaExtension;
  contentType: string;
  dataUrl: string;
}): Promise<{ publicUrl: string; storagePath: string }> {
  const { contentType, dataUrl } = params;
  const base64Data = dataUrl.replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');
  const storagePath = buildMediaStoragePath(params);

  const bucket = adminStorage.bucket();
  const file = bucket.file(storagePath);
  await file.save(buffer, {
    metadata: {
      contentType,
      cacheControl: 'public, max-age=31536000',
    },
  });
  await file.makePublic().catch(() => {});

  return {
    publicUrl: `https://storage.googleapis.com/${bucket.name}/${storagePath}`,
    storagePath,
  };
}
