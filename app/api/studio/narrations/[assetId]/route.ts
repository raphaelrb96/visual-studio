import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';

const DEFAULT_BUCKET =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  'videoturbobr.firebasestorage.app';

const narrationBufferCache = new Map<string, { data: Buffer; contentType: string }>();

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

function buildRangeResponse(req: NextRequest, buf: Buffer, contentType: string): NextResponse {
  const total = buf.length;
  const rangeHeader = req.headers.get('range');

  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const [rawStart, rawEnd] = rangeHeader.replace(/^bytes=/, '').split('-');
    const start = rawStart ? Math.max(0, parseInt(rawStart, 10)) : 0;
    const end = rawEnd ? Math.min(total - 1, parseInt(rawEnd, 10)) : total - 1;
    if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
      const slice = buf.subarray(start, end + 1);
      return new NextResponse(new Uint8Array(slice), {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(slice.length),
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }
  }

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(total),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

/**
 * GET /api/studio/narrations/[assetId]
 * Faz streaming same-origin (com Range 206 para seek instantâneo na Super Timeline e cache imutável por hash)
 * das narrações PT-BR armazenadas no Firebase Storage via `global_audio_assets/{assetId}`.
 */
export async function GET(
  req: NextRequest,
  context: { params: { assetId: string } }
) {
  try {
    const assetId = decodeURIComponent(context.params.assetId || '').trim();
    if (!assetId || assetId.includes('/') || assetId.includes('..')) {
      return NextResponse.json({ error: 'Invalid narration assetId' }, { status: 400 });
    }

    const cached = narrationBufferCache.get(assetId);
    if (cached) {
      return buildRangeResponse(req, cached.data, cached.contentType);
    }

    const doc = await adminDb.collection('global_audio_assets').doc(assetId).get();
    if (!doc.exists) {
      return NextResponse.json({ error: 'Narration audio asset not found in cloud' }, { status: 404 });
    }

    const data = doc.data() || {};
    const rawTarget = String(data.gs_url || data.storage_path || '');
    if (!rawTarget) {
      return NextResponse.json({ error: 'Missing cloud storage path' }, { status: 404 });
    }

    const { bucketName, objectPath } = parseStorageTarget(rawTarget);
    const [buf] = await admin.storage().bucket(bucketName).file(objectPath).download();
    const contentType = objectPath.toLowerCase().endsWith('.ogg')
      ? 'audio/ogg'
      : objectPath.toLowerCase().endsWith('.wav')
        ? 'audio/wav'
        : 'audio/mpeg';

    if (narrationBufferCache.size > 200) {
      const oldestKey = narrationBufferCache.keys().next().value;
      if (oldestKey) narrationBufferCache.delete(oldestKey);
    }
    narrationBufferCache.set(assetId, { data: buf, contentType });

    return buildRangeResponse(req, buf, contentType);
  } catch (err) {
    console.error('[GET /api/studio/narrations/[assetId]] error:', err);
    return NextResponse.json({ error: 'Failed to stream narration audio from cloud' }, { status: 500 });
  }
}
