import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { AI_USAGE_LOGS_COLLECTION } from '@/lib/ai-telemetry/logger';
import { computeAiAnalytics } from '@/lib/ai-telemetry/queries';
import type { AiUsageLog } from '@/types/ai';

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'ops', 'financial_analyst']);
    const { searchParams } = new URL(request.url);
    const days = Number(searchParams.get('days') || '30');
    const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString();

    const snap = await adminDb
      .collection(AI_USAGE_LOGS_COLLECTION)
      .where('timestampIso', '>=', sinceIso)
      .orderBy('timestampIso', 'desc')
      .limit(2000)
      .get();

    const logs = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AiUsageLog, 'id'>),
    }));

    return NextResponse.json({
      analytics: computeAiAnalytics(logs),
      count: logs.length,
      sinceIso,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load AI analytics' }, { status: 500 });
  }
}
