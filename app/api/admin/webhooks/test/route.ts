import { NextResponse } from 'next/server';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireSuperAdmin(request);
    const body = (await request.json()) as { url?: string; event?: string };
    if (!body.url?.trim() || !/^https?:\/\//i.test(body.url.trim())) {
      return NextResponse.json({ error: 'URL inválida' }, { status: 400 });
    }

    const t0 = Date.now();
    const payload = {
      event: body.event || 'video.completed',
      timestampIso: new Date().toISOString(),
      source: 'videoturbo-admin-simulator',
      data: { jobId: 'job_test_001', status: 'done' },
    };

    const res = await fetch(body.url.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-videoturbo-event': payload.event },
      body: JSON.stringify(payload),
    });

    return NextResponse.json({
      ok: res.ok,
      httpStatus: res.status,
      latencyMs: Date.now() - t0,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Falha ao disparar webhook' },
      { status: 500 }
    );
  }
}
