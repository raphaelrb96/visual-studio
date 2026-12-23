import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const snap = await adminDb.collection('ai_models').where('isActive', '==', true).get();
    const models = snap.docs.map((doc) => {
      const d = doc.data() || {};
      return {
        id: String(d.modelId || doc.id),
        label: String(d.displayName || d.label || doc.id),
        badge: d.badge ? String(d.badge) : undefined,
        provider: String(d.provider || 'self_hosted_oss'),
        category: String(d.category || 'text'),
      };
    });
    return NextResponse.json({ ok: true, models });
  } catch {
    return NextResponse.json({ ok: true, models: [] });
  }
}
