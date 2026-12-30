import { NextRequest, NextResponse } from 'next/server';
import { getMediaWorkerUrl, getOssLlmBaseUrl } from '@/lib/server/ai-provider-router';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/ai-warmup?target=llm|media|all
 * Dispara um ping leve em /health para acordar os workers GPU em scale-to-zero
 * enquanto o usuário ainda digita a ideia no modal.
 */
export async function GET(req: NextRequest) {
  const target = (req.nextUrl.searchParams.get('target') || 'llm').toLowerCase();
  const secret = process.env.WORKER_SHARED_SECRET || '';
  const headers: Record<string, string> = secret ? { 'x-worker-secret': secret } : {};

  const pingHealth = async (url: string) => {
    if (!url) return { configured: false, warm: false };
    const cleanHealthUrl = url.replace(/\/v1\/?$/, '').replace(/\/$/, '') + '/health';
    const t0 = Date.now();
    try {
      const res = await fetch(cleanHealthUrl, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(12_000),
      });
      return {
        configured: true,
        warm: res.ok,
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
    const llmBase = getOssLlmBaseUrl();
    tasks.push(
      pingHealth(llmBase).then((r) => {
        results.llm = r;
      })
    );
  }
  if (target === 'media' || target === 'all') {
    const mediaBase = getMediaWorkerUrl();
    tasks.push(
      pingHealth(mediaBase).then((r) => {
        results.media = r;
      })
    );
  }

  await Promise.all(tasks);
  return NextResponse.json({ ok: true, target, results });
}
