import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { adminStorage } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin, requireSuperAdmin } from '@/lib/admin/rbac';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'ops']);
    const globalSettings = await getPlatformGlobalSettings().catch(() => null);
    const llmUrl = (globalSettings?.infraEndpoints?.ossLlmBaseUrl || process.env.OSS_LLM_BASE_URL || '').replace(/\/$/, '');
    const isSelfHosted = Boolean(llmUrl && !llmUrl.includes('.run.app'));

    // Modo 100% Servidor Próprio (Dell Ubuntu NVMe): lê modelos reais instalados via /metrics
    if (isSelfHosted) {
      const rootUrl = llmUrl.replace(/\/v1$/i, '');
      const secret = process.env.WORKER_SHARED_SECRET || '';
      try {
        const res = await fetch(`${rootUrl}/metrics`, {
          headers: secret ? { Authorization: `Bearer ${secret}`, 'x-worker-secret': secret } : {},
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            hostname?: string;
            ollama?: { installedModels?: Array<{ name?: string; sizeGb?: number }> };
          };
          const installed = Array.isArray(data.ollama?.installedModels)
            ? data.ollama!.installedModels!
            : [];
          return NextResponse.json({
            ok: true,
            bucket: `NVMe Local (${data.hostname || 'vcloudturbo'})`,
            models: installed.map((m) => ({
              modelFolder: String(m.name || 'modelo'),
              filesCount: 1,
              totalBytes: Math.round(Number(m.sizeGb || 0) * 1024 ** 3),
            })),
          });
        }
      } catch {
        // fallback gracioso se o servidor local estiver offline
      }
      return NextResponse.json({
        ok: true,
        bucket: 'NVMe Local (vcloudturbo)',
        models: [],
      });
    }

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
      ok: true,
      bucket: 'Desativado (Modo 100% Local)',
      models: [],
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
