import { NextRequest, NextResponse } from 'next/server';
import { getMediaWorkerUrl, getOssLlmBaseUrl } from '@/lib/server/ai-provider-router';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/ai-warmup?target=llm|media|all
 * Dispara um ping leve em /health para validar conectividade e aquecer os workers configurados.
 */
export async function GET(req: NextRequest) {
  const target = (req.nextUrl.searchParams.get('target') || 'llm').toLowerCase();
  const globalSettings = await getPlatformGlobalSettings().catch(() => null);
  const secret = process.env.WORKER_SHARED_SECRET || '';
  const headers: Record<string, string> = secret
    ? { 'x-worker-secret': secret, Authorization: `Bearer ${secret}` }
    : {};

  const pingHealth = async (url: string, checkModels = false) => {
    if (!url) return { configured: false, warm: false };
    const cleanBase = url.replace(/\/v1\/?$/, '').replace(/\/$/, '');
    const probeUrl = checkModels ? `${cleanBase}/v1/models` : `${cleanBase}/health`;
    const t0 = Date.now();
    try {
      const res = await fetch(probeUrl, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        return { configured: true, warm: true, status: res.status, latencyMs: Date.now() - t0 };
      }
      if (checkModels && (res.status === 401 || res.status === 403 || res.status === 404)) {
        const hRes = await fetch(`${cleanBase}/health`, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(5_000),
        });
        return {
          configured: true,
          warm: hRes.ok,
          status: hRes.status,
          latencyMs: Date.now() - t0,
        };
      }
      return {
        configured: true,
        warm: false,
        status: res.status,
        latencyMs: Date.now() - t0,
      };
    } catch (err) {
      return {
        configured: true,
        warm: false,
        error: err instanceof Error ? err.message : 'timeout',
        latencyMs: Date.now() - t0,
      };
    }
  };

  const results: Record<string, unknown> = {};
  const tasks: Promise<void>[] = [];

  if (target === 'llm' || target === 'all') {
    const llmBase = (
      globalSettings?.infraEndpoints?.ossLlmBaseUrl || getOssLlmBaseUrl()
    ).replace(/\/$/, '');
    tasks.push(
      pingHealth(llmBase, true).then((r) => {
        results.llm = r;
      })
    );
  }
  if (target === 'media' || target === 'all') {
    const mediaBase = (
      globalSettings?.infraEndpoints?.mediaWorkerUrl || getMediaWorkerUrl()
    ).replace(/\/$/, '');
    tasks.push(
      pingHealth(mediaBase).then((r) => {
        results.media = r;
      })
    );
  }

  await Promise.all(tasks);
  return NextResponse.json({ ok: true, target, results });
}
