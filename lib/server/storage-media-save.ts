import { adminStorage } from '@/app/lib/firebase-admin';

export async function saveGeneratedMediaToStorage(params: {
  ownerUid: string;
  brandId?: string;
  folder: 'images' | 'audio' | 'lipsync' | 'faceswap' | 'videos';
  extension: 'png' | 'mp3' | 'wav' | 'mp4';
  contentType: string;
  dataUrl: string;
}): Promise<{ publicUrl: string; storagePath: string }> {
  const { ownerUid, brandId = 'default', folder, extension, contentType, dataUrl } = params;
  const base64Data = dataUrl.replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');
  const fileId = `${folder.slice(0, 3)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}.${extension}`;
  const storagePath =
    ownerUid === 'platform'
      ? `global/generated/${folder}/${fileId}`
      : `users/${ownerUid}/brands/${brandId}/generated/${folder}/${fileId}`;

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
