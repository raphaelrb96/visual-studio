import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { hashApiKey } from '@/lib/server/public-api-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const uid = searchParams.get('uid')?.trim();
  if (!uid) return NextResponse.json({ error: 'uid obrigatório' }, { status: 400 });

  const snap = await adminDb
    .collection('api_keys')
    .where('ownerUid', '==', uid)
    .where('isActive', '==', true)
    .limit(20)
    .get();

  const keys = snap.docs.map((d) => {
    const data = d.data() || {};
    return {
      id: d.id,
      label: String(data.label || 'Chave API'),
      prefix: String(data.prefix || 'vt_live_••••'),
      createdAtIso: String(data.createdAtIso || ''),
    };
  });

  return NextResponse.json({ ok: true, keys });
}

export async function POST(request: Request) {
  const body = (await request.json()) as { uid?: string; label?: string };
  if (!body.uid) return NextResponse.json({ error: 'uid obrigatório' }, { status: 400 });

  const rawKey = `vt_live_${crypto.randomBytes(24).toString('hex')}`;
  const keyHash = hashApiKey(rawKey);
  const prefix = `${rawKey.slice(0, 12)}••••${rawKey.slice(-4)}`;
  const createdAtIso = new Date().toISOString();

  const ref = await adminDb.collection('api_keys').add({
    ownerUid: body.uid,
    label: (body.label || 'Chave Principal').trim(),
    keyHash,
    prefix,
    tier: 'pro',
    scopes: ['*'],
    isActive: true,
    createdAtIso,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return NextResponse.json({
    ok: true,
    id: ref.id,
    apiKey: rawKey, // exibida apenas uma vez na criação
    prefix,
    createdAtIso,
  });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id')?.trim();
  const uid = searchParams.get('uid')?.trim();
  if (!id || !uid) return NextResponse.json({ error: 'id e uid obrigatórios' }, { status: 400 });

  const ref = adminDb.collection('api_keys').doc(id);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.ownerUid !== uid) {
    return NextResponse.json({ error: 'Chave não encontrada' }, { status: 404 });
  }

  await ref.update({
    isActive: false,
    revokedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ ok: true });
}
