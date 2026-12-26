import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { adminStorage } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin, requireSuperAdmin } from '@/lib/admin/rbac';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'ops']);
    const bucket = adminStorage.bucket('videoturbobr-ai-models');
    const [files] = await bucket.getFiles({ maxResults: 300 });
    const byModel: Record<string, { modelFolder: string; filesCount: number; totalBytes: number }> = {};

    for (const f of files) {
      const folder = f.name.split('/')[0] || 'root';
      if (!byModel[folder]) {
        byModel[folder] = { modelFolder: folder, filesCount: 0, totalBytes: 0 };
      }
      byModel[folder].filesCount += 1;
      byModel[folder].totalBytes += Number(f.metadata?.size || 0);
    }

    return NextResponse.json({
      ok: true,
      bucket: 'videoturbobr-ai-models',
      models: Object.values(byModel),
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({
      ok: false,
      bucket: 'videoturbobr-ai-models',
      models: [],
      error: err instanceof Error ? err.message : 'Falha ao listar cache de modelos',
    });
  }
}

export async function POST(req: Request) {
  try {
    await requireSuperAdmin(req);
    const body = await req.json().catch(() => ({}));
    const target = typeof body?.target === 'string' ? body.target : 'all';

    if (target === 'catalog' || target === 'all') {
      revalidatePath('/effects');
      revalidatePath('/worlds');
      revalidatePath('/characters');
      revalidatePath('/objects');
      revalidatePath('/styles');
      revalidatePath('/templates');
      revalidatePath('/animated-texts');
    }
    if (target === 'prompts' || target === 'all') {
      revalidatePath('/create');
      revalidatePath('/admin/prompts');
    }

    return NextResponse.json({
      ok: true,
      target,
      revalidatedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro ao revalidar cache' },
      { status: 500 }
    );
  }
}
