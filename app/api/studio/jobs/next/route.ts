import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';

const PRIORITY_WEIGHT: Record<string, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get('uid');
    const brandIdFilter = searchParams.get('brandId');
    const jobIdFilter = searchParams.get('jobId');
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
    const token =
      searchParams.get('token') ||
      req.headers.get('x-job-token') ||
      bearer ||
      '';

    if (!uid) {
      return NextResponse.json({ error: 'uid é obrigatório' }, { status: 400 });
    }
    if (!token) {
      return NextResponse.json(
        { error: 'Token de autenticação (jobToken) obrigatório' },
        { status: 401 }
      );
    }

    const brandsSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .get();

    const brandIds = brandIdFilter
      ? [brandIdFilter]
      : brandsSnap.docs.map((d) => d.id);

    let tokenAuthorized = false;
    const queuedJobs: Array<{
      id: string;
      brandId: string;
      planId: string | null;
      title: string;
      priority: string;
      jobToken: string;
      scheduledFor: string | null;
      promptText: string;
      manifestAssets: unknown[];
      createdAtMs: number;
    }> = [];

    for (const bId of brandIds) {
      const jobsSnap = await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(bId)
        .collection('jobs')
        .get();

      for (const doc of jobsSnap.docs) {
        const data = doc.data() || {};
        if (
          data.jobToken &&
          data.jobToken === token &&
          (!jobIdFilter || doc.id === jobIdFilter || data.status !== 'cancelled')
        ) {
          tokenAuthorized = true;
        }

        if (data.status !== 'queued') continue;

        const scheduledMs =
          typeof data.scheduledFor === 'string' && data.scheduledFor
            ? Date.parse(data.scheduledFor.replace(' ', 'T'))
            : NaN;
        const createdAtMs =
          !Number.isNaN(scheduledMs)
            ? scheduledMs
            : data.createdAt && typeof data.createdAt.toMillis === 'function'
              ? data.createdAt.toMillis()
              : 0;

        queuedJobs.push({
          id: doc.id,
          brandId: bId,
          planId: data.planId ? String(data.planId) : null,
          title: String(data.title || doc.id),
          priority: String(data.priority || 'normal'),
          jobToken: String(data.jobToken || ''),
          scheduledFor: data.scheduledFor ? String(data.scheduledFor) : null,
          promptText: String(data.promptText || ''),
          manifestAssets: Array.isArray(data.manifestAssets) ? data.manifestAssets : [],
          createdAtMs,
        });
      }
    }

    if (!tokenAuthorized) {
      return NextResponse.json(
        { error: 'Token inválido ou não autorizado para este usuário/marca' },
        { status: 401 }
      );
    }

    if (queuedJobs.length > 0) {
      queuedJobs.sort((a, b) => {
        const pw = (PRIORITY_WEIGHT[a.priority] ?? 1) - (PRIORITY_WEIGHT[b.priority] ?? 1);
        if (pw !== 0) return pw;
        return a.createdAtMs - b.createdAtMs;
      });

      const next = queuedJobs[0];
      return NextResponse.json({
        hasNext: true,
        source: 'jobs',
        remainingInQueue: queuedJobs.length,
        job: next,
      });
    }

    return NextResponse.json({
      hasNext: false,
      remainingInQueue: 0,
      job: null,
    });
  } catch (err) {
    console.error('[GET /api/studio/jobs/next] error:', err);
    return NextResponse.json(
      { error: 'Erro ao consultar próximo trabalho da fila' },
      { status: 500 }
    );
  }
}
