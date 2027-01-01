import { NextResponse } from 'next/server';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { assertSafePublicUrl } from '@/lib/server/url-safety';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/settings/test-endpoint
 * Testa ao vivo /health (e opcionalmente /metrics ou /v1/models) de um endpoint configurado
 * em /admin/settings (ex.: Túnel Cloudflare do Dell Ubuntu ou Cloud Run worker).
 * Protegido por requireSuperAdmin + anti-SSRF (assertSafePublicUrl).
 */
export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    await requireSuperAdmin(request);
    const body = (await request.json()) as {
      url?: string;
      kind?: 'llm' | 'media' | 'render' | 'audio';
    };
    const rawUrl = String(body.url || '').trim().replace(/\/$/, '');
    if (!rawUrl) {
      return NextResponse.json({ ok: false, error: 'Informe uma URL para testar.' }, { status: 400 });
    }

    // Remove /v1 do final para testar /health na raiz do serviço
    const rootUrl = rawUrl.replace(/\/v1$/i, '');
    await assertSafePublicUrl(rootUrl, { fieldName: 'endpointUrl' });

    const secret = process.env.WORKER_SHARED_SECRET || '';
    const authHeaders: Record<string, string> = secret
      ? { Authorization: `Bearer ${secret}`, 'x-worker-secret': secret }
      : {};

    const healthUrl = `${rootUrl}/health`;
    const res = await fetch(healthUrl, {
      method: 'GET',
      headers: authHeaders,
      signal: AbortSignal.timeout(12_000),
    });

    const latencyMs = Date.now() - startedAt;
    const text = await res.text().catch(() => '');
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    let modelsFound: string[] = [];
    if (body.kind === 'llm' && res.ok) {
      try {
        const modelsRes = await fetch(`${rootUrl}/v1/models`, {
          method: 'GET',
          headers: authHeaders,
          signal: AbortSignal.timeout(8_000),
        });
        if (modelsRes.ok) {
          const mj = (await modelsRes.json()) as { data?: Array<{ id?: string }> };
          if (Array.isArray(mj.data)) {
            modelsFound = mj.data.map((m) => String(m.id || '')).filter(Boolean);
          }
        }
      } catch {
        // /v1/models opcional
      }
    }

    return NextResponse.json({
      ok: res.ok,
      status: res.status,
      latencyMs,
      testedUrl: healthUrl,
      service: parsed?.service || parsed?.status || (res.ok ? 'online' : 'unreachable'),
      installedModels:
        modelsFound.length > 0
          ? modelsFound
          : Array.isArray(parsed?.installedModels)
            ? parsed.installedModels
            : [],
      ram: parsed?.ram || null,
      cpuTempC: parsed?.cpuTempC ?? null,
      detail: res.ok ? 'Endpoint respondeu 200 OK.' : `HTTP ${res.status}: ${text.slice(0, 160)}`,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : 'Falha ao conectar no endpoint.',
      },
      { status: 400 }
    );
  }
}
