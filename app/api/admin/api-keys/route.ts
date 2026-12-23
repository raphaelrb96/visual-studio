import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const snap = await adminDb.collection('api_keys').limit(100).get();
    const keys = snap.docs.map((d) => {
      const data = d.data() || {};
      return {
        id: d.id,
        ownerUid: String(data.ownerUid || ''),
        label: String(data.label || 'Chave API'),
        prefix: String(data.prefix || 'vt_live_••••'),
        tier: String(data.tier || 'pro'),
        isActive: data.isActive !== false,
        createdAtIso: String(data.createdAtIso || ''),
      };
    });
    return NextResponse.json({ ok: true, keys });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao listar API Keys' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id')?.trim();
    if (!id) return NextResponse.json({ error: 'id obrigatório' }, { status: 400 });
    await adminDb.collection('api_keys').doc(id).update({ isActive: false });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao revogar chave' }, { status: 500 });
  }
}
