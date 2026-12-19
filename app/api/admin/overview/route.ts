import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { DATA_LEDGER_COLLECTION } from '@/lib/ledger/appendLedgerEntry';
import { getAiIntegrationsStatus } from '@/lib/admin/ai-integrations';

export const dynamic = 'force-dynamic';

async function safeCount(query: FirebaseFirestore.Query): Promise<number> {
  try {
    const agg = await query.count().get();
    return agg.data().count;
  } catch {
    return 0;
  }
}

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);

    const [
      goalsSnap,
      ledgerSnap,
      aiStatus,
      usersCount,
      modelsCount,
      effectsCount,
      cashSnap,
    ] = await Promise.all([
      adminDb.doc('platform_config/admin_goals').get(),
      adminDb
        .collection(DATA_LEDGER_COLLECTION)
        .orderBy('timestampIso', 'desc')
        .limit(8)
        .get(),
      getAiIntegrationsStatus().catch(() => null),
      safeCount(adminDb.collection('users')),
      safeCount(adminDb.collection('video_models')),
      safeCount(adminDb.collection('effects')),
      adminDb
        .collection('cashEntries')
        .where('direction', '==', 'inflow')
        .where('status', '==', 'paid')
        .limit(200)
        .get()
        .catch(() => null),
    ]);

    let recentJobs: Array<Record<string, unknown>> = [];
    let videosCount = 0;
    try {
      const [jobsSnap, vCount] = await Promise.all([
        adminDb.collectionGroup('jobs').limit(20).get(),
        safeCount(adminDb.collectionGroup('videos')),
      ]);
      videosCount = vCount;
      recentJobs = jobsSnap.docs.map((d) => ({
        id: d.id,
        docPath: d.ref.path,
        ...d.data(),
      }));
    } catch {
      recentJobs = [];
    }

    const monthlyRevenueBrl = (cashSnap?.docs || []).reduce(
      (acc, d) => acc + Number(d.data()?.amount || 0),
      0
    );

    const goalsDoc = goalsSnap.exists ? goalsSnap.data() || {} : {};
    const goals = Array.isArray(goalsDoc.goals)
      ? goalsDoc.goals
      : [
          {
            id: 'goal-videos',
            title: 'Vídeos Renderizados / Mês',
            metricKey: 'videos',
            current: videosCount,
            target: 100,
            unit: 'vídeos',
          },
          {
            id: 'goal-revenue',
            title: 'Receita Mensal Liquidada',
            metricKey: 'revenue_brl',
            current: monthlyRevenueBrl,
            target: 15000,
            unit: 'BRL',
          },
          {
            id: 'goal-users',
            title: 'Usuários Cadastrados',
            metricKey: 'users',
            current: usersCount,
            target: 250,
            unit: 'contas',
          },
        ];

    const checklist = Array.isArray(goalsDoc.checklist) ? goalsDoc.checklist : [];

    return NextResponse.json({
      jobSummary: {
        queued: recentJobs.filter((j) => j.status === 'queued' || j.status === 'pending').length,
        rendering: recentJobs.filter((j) => j.status === 'rendering' || j.status === 'processing').length,
        done: recentJobs.filter((j) => j.status === 'done' || j.status === 'completed').length,
        failed: recentJobs.filter((j) => j.status === 'failed' || j.status === 'error').length,
      },
      recentJobs: recentJobs.slice(0, 10),
      goals: goals.map((g: Record<string, unknown>) => ({
        ...g,
        current:
          g.metricKey === 'videos'
            ? videosCount
            : g.metricKey === 'revenue_brl'
              ? monthlyRevenueBrl
              : g.metricKey === 'users'
                ? usersCount
                : Number(g.current || 0),
      })),
      checklist,
      recentLedger: ledgerSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      health: {
        firestore: 'ok',
        gemini: aiStatus?.source && aiStatus.source !== 'none' ? 'ok' : 'warn',
        catalogSynced: modelsCount + effectsCount > 0 ? 'ok' : 'warn',
      },
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[GET /api/admin/overview] error:', err);
    return NextResponse.json({ error: 'Failed to load admin overview' }, { status: 500 });
  }
}
