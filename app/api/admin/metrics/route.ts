import { NextResponse } from 'next/server';
import { adminAuth, adminDb, getAdminBucket } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { AI_USAGE_LOGS_COLLECTION } from '@/lib/ai-telemetry/logger';
import { computeAiAnalytics } from '@/lib/ai-telemetry/queries';
import { computeCashControlMetrics } from '@/lib/cash-control/engine';
import { DATA_LEDGER_COLLECTION } from '@/lib/ledger/appendLedgerEntry';
import type { AiUsageLog } from '@/types/ai';
import type { CashEntry } from '@/types/finance';
import type { LedgerEntry } from '@/types/ledger';

export const dynamic = 'force-dynamic';

let metricsCache: { key: string; data: Record<string, unknown>; expiresAt: number } | null = null;

async function safeCount(query: FirebaseFirestore.Query): Promise<number> {
  try {
    const snap = await query.count().get();
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || '30d';
    const refresh = searchParams.get('refresh') === '1';
    const exportFmt = searchParams.get('export');

    const cacheKey = period;
    const now = Date.now();
    if (!refresh && !exportFmt && metricsCache && metricsCache.key === cacheKey && metricsCache.expiresAt > now) {
      return NextResponse.json(metricsCache.data);
    }

    const days = period === '7d' ? 7 : period === '90d' ? 90 : period === 'all' ? 3650 : 30;
    const sinceIso = new Date(now - days * 86_400_000).toISOString();

    const collectionsToCount = [
      'users',
      'effects',
      'styles',
      'video_models',
      'animated_texts',
      'procedural_worlds',
      'procedural_objects',
      'procedural_characters',
      'global_audio_assets',
      AI_USAGE_LOGS_COLLECTION,
      'cashEntries',
      DATA_LEDGER_COLLECTION,
    ];

    const [
      colCounts,
      brandsCount,
      plansCount,
      jobsCount,
      videosCount,
      aiSnap,
      cashSnap,
      ledgerSnap,
      authUsersRes,
    ] = await Promise.all([
      Promise.all(collectionsToCount.map((c) => safeCount(adminDb.collection(c)))),
      safeCount(adminDb.collectionGroup('brands')),
      safeCount(adminDb.collectionGroup('plans')),
      safeCount(adminDb.collectionGroup('jobs')),
      safeCount(adminDb.collectionGroup('videos')),
      adminDb
        .collection(AI_USAGE_LOGS_COLLECTION)
        .where('timestampIso', '>=', sinceIso)
        .orderBy('timestampIso', 'desc')
        .limit(1500)
        .get()
        .catch(() => null),
      adminDb
        .collection('cashEntries')
        .where('entryDateIso', '>=', sinceIso)
        .orderBy('entryDateIso', 'desc')
        .limit(1000)
        .get()
        .catch(() => null),
      adminDb
        .collection(DATA_LEDGER_COLLECTION)
        .where('timestampIso', '>=', sinceIso)
        .orderBy('timestampIso', 'desc')
        .limit(1000)
        .get()
        .catch(() => null),
      adminAuth.listUsers(1000).catch(() => ({ users: [] })),
    ]);

    const databaseCounts: Record<string, number> = {
      brands: brandsCount,
      plans: plansCount,
      jobs: jobsCount,
      videos: videosCount,
    };
    collectionsToCount.forEach((c, idx) => {
      databaseCounts[c] = colCounts[idx] || 0;
    });

    // AI analytics
    const aiLogs = (aiSnap?.docs || []).map((d) => ({ id: d.id, ...(d.data() as Omit<AiUsageLog, 'id'>) }));
    const aiAnalytics = computeAiAnalytics(aiLogs);

    // Cash control metrics
    const cashEntries = (cashSnap?.docs || []).map((d) => ({ id: d.id, ...(d.data() as Omit<CashEntry, 'id'>) }));
    const financeMetrics = computeCashControlMetrics(cashEntries);

    // Ledger breakdown
    const ledgerEntries = (ledgerSnap?.docs || []).map((d) => ({
      id: d.id,
      ...(d.data() as Omit<LedgerEntry, 'id'>),
    }));
    const ledgerByEntity: Record<string, number> = {};
    const ledgerByAction: Record<string, number> = {};
    for (const l of ledgerEntries) {
      ledgerByEntity[l.entityType] = (ledgerByEntity[l.entityType] || 0) + 1;
      ledgerByAction[l.action] = (ledgerByAction[l.action] || 0) + 1;
    }

    // Storage stats (sampled top 500)
    let storageFilesCount = 0;
    let storageTotalBytes = 0;
    const storageByRoot: Record<string, { files: number; bytes: number }> = {};
    try {
      const [files] = await getAdminBucket().getFiles({ maxResults: 500 });
      for (const f of files) {
        if (f.name.endsWith('/.keep')) continue;
        storageFilesCount++;
        const sz = Number(f.metadata?.size || 0);
        storageTotalBytes += sz;
        const root = f.name.includes('/') ? `${f.name.split('/')[0]}/` : '/';
        const bucketStat = storageByRoot[root] || { files: 0, bytes: 0 };
        bucketStat.files++;
        bucketStat.bytes += sz;
        storageByRoot[root] = bucketStat;
      }
    } catch {
      // Storage unavailable
    }

    const payload = {
      period,
      generatedAtIso: new Date().toISOString(),
      databaseCounts,
      users: {
        authTotal: authUsersRes.users.length,
        firestoreTotal: databaseCounts.users || 0,
        active30d: authUsersRes.users.filter((u) => {
          const last = u.metadata?.lastSignInTime ? Date.parse(u.metadata.lastSignInTime) : 0;
          return last >= now - 30 * 86_400_000;
        }).length,
      },
      ledger: {
        totalAllTime: databaseCounts[DATA_LEDGER_COLLECTION] || 0,
        periodEvents: ledgerEntries.length,
        byEntity: ledgerByEntity,
        byAction: ledgerByAction,
      },
      ai: aiAnalytics,
      finance: financeMetrics,
      storage: {
        filesCount: storageFilesCount,
        totalBytes: storageTotalBytes,
        totalMb: Number((storageTotalBytes / (1024 * 1024)).toFixed(2)),
        byRoot: storageByRoot,
      },
    };

    if (exportFmt === 'csv') {
      const rows = [
        ['metric', 'value'],
        ...Object.entries(databaseCounts).map(([k, v]) => [`db.${k}`, String(v)]),
        ['users.authTotal', String(payload.users.authTotal)],
        ['ai.totalCalls', String(aiAnalytics.totalCalls)],
        ['ai.totalCostBrl', aiAnalytics.totalCostBrl.toFixed(4)],
        ['finance.totalCashInflows', financeMetrics.totalCashInflows.toFixed(2)],
        ['finance.cashFlowBalance', financeMetrics.cashFlowBalance.toFixed(2)],
        ['storage.totalMb', String(payload.storage.totalMb)],
      ];
      const csv = rows.map((r) => r.join(',')).join('\n');
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="admin-metrics-${period}.csv"`,
        },
      });
    }

    metricsCache = { key: cacheKey, data: payload, expiresAt: now + 60_000 };
    return NextResponse.json(payload);
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[GET /api/admin/metrics] error:', err);
    return NextResponse.json({ error: 'Failed to compute platform metrics' }, { status: 500 });
  }
}
