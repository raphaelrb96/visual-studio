import { NextResponse } from 'next/server';
import { getAdminBucket } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireSuperAdmin(request);
    const body = (await request.json()) as { prefix?: string; folderName?: string };
    const cleanName = (body.folderName || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '-');
    if (!cleanName) {
      return NextResponse.json({ error: 'Invalid folderName' }, { status: 400 });
    }
    const basePrefix = (body.prefix || '').replace(/^\/+/, '');
    const safePrefix = basePrefix && !basePrefix.endsWith('/') ? `${basePrefix}/` : basePrefix;
    const keepPath = `${safePrefix}${cleanName}/.keep`;

    await getAdminBucket().file(keepPath).save(Buffer.from(''), {
      metadata: { contentType: 'text/plain' },
      resumable: false,
    });

    return NextResponse.json({ ok: true, folderPrefix: `${safePrefix}${cleanName}/` }, { status: 201 });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to create folder' }, { status: 500 });
  }
}
