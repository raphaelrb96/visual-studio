import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';

const DEFAULT_BUCKET =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  'videoturbobr.firebasestorage.app';

const bufferCache = new Map<string, { data: Buffer; contentType: string }>();

function parseStorageTarget(gsOrPath: string): { bucketName: string; objectPath: string } {
  let bucketName = DEFAULT_BUCKET;
  let objectPath = gsOrPath.replace(/^\/+/, '');
  if (gsOrPath.startsWith('gs://')) {
    const rest = gsOrPath.slice('gs://'.length);
    const idx = rest.indexOf('/');
    if (idx > 0) {
      bucketName = rest.slice(0, idx);
      objectPath = rest.slice(idx + 1);
    }
  }
  return { bucketName, objectPath };
}

export async function GET(
  _req: NextRequest,
  context: { params: { assetId: string } }
) {
  try {
    const assetId = decodeURIComponent(context.params.assetId || '').trim();
    if (!assetId || assetId.includes('/') || assetId.includes('..')) {
      return NextResponse.json({ error: 'Invalid assetId' }, { status: 400 });
    }

    const cached = bufferCache.get(assetId);
    if (cached) {
      return new NextResponse(new Uint8Array(cached.data), {
        status: 200,
        headers: {
          'Content-Type': cached.contentType,
          'Cache-Control': 'public, max-age=86400, immutable',
        },
      });
    }

    const doc = await adminDb.collection('global_audio_assets').doc(assetId).get();
    if (!doc.exists) {
      return NextResponse.json({ error: 'SFX asset not found' }, { status: 404 });
    }

    const data = doc.data() || {};
    const rawTarget = String(data.gs_url || data.storage_path || '');
    if (!rawTarget) {
      return NextResponse.json({ error: 'Missing storage path' }, { status: 404 });
    }

    const { bucketName, objectPath } = parseStorageTarget(rawTarget);
    const [buf] = await admin.storage().bucket(bucketName).file(objectPath).download();
    const ext = objectPath.toLowerCase();
    const contentType = ext.endsWith('.mp3')
      ? 'audio/mpeg'
      : ext.endsWith('.wav')
        ? 'audio/wav'
        : 'audio/ogg';

    if (bufferCache.size < 160) {
      bufferCache.set(assetId, { data: buf, contentType });
    }

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  } catch (err) {
    console.error('[GET /api/studio/effects/audio/[assetId]] error:', err);
    return NextResponse.json({ error: 'Failed to stream audio asset' }, { status: 500 });
  }
}
