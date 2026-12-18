import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { AI_USAGE_LOGS_COLLECTION } from '@/lib/ai-telemetry/logger';
import type { AiUsageLog } from '@/types/ai';

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'ops', 'financial_analyst']);
    const { searchParams } = new URL(request.url);
    const limitParam = Math.min(Number(searchParams.get('limit') || '100'), 500);
    const category = searchParams.get('category');
    const provider = searchParams.get('provider');
    const status = searchParams.get('status');

    let query: FirebaseFirestore.Query = adminDb
      .collection(AI_USAGE_LOGS_COLLECTION)
      .orderBy('timestampIso', 'desc');

    if (category) query = query.where('category', '==', category);
    if (provider) query = query.where('provider', '==', provider);
    if (status) query = query.where('status', '==', status);

    const snap = await query.limit(limitParam).get();
    const logs = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AiUsageLog, 'id'>),
    }));

    return NextResponse.json({ logs });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load AI logs' }, { status: 500 });
  }
}
