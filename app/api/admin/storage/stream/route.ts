import { NextResponse } from 'next/server';
import { getAdminBucket } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const filePath = searchParams.get('path')?.trim();
    if (!filePath || filePath.includes('..')) {
      return NextResponse.json({ error: 'Invalid storage path' }, { status: 400 });
    }

    const file = getAdminBucket().file(filePath);
    const [exists] = await file.exists();
    if (!exists) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const [meta] = await file.getMetadata();
    const totalSize = Number(meta.size || 0);
    const contentType = String(meta.contentType || 'application/octet-stream');
    const rangeHeader = request.headers.get('range');

    if (rangeHeader && totalSize > 0) {
      const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
        const chunkSize = end - start + 1;
        const [buffer] = await file.download({ start, end });
        return new NextResponse(new Uint8Array(buffer), {
          status: 206,
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(chunkSize),
            'Content-Range': `bytes ${start}-${end}/${totalSize}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'private, max-age=300',
          },
        });
      }
    }

    const [buffer] = await file.download();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(buffer.length),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=300',
      },
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to stream storage file' }, { status: 500 });
  }
}
