import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';

/**
 * GET /api/user/byok?uid=<uid>
 * Retorna apenas se o usuário possui chave Gemini BYOK cadastrada (nunca expõe a chave crua).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const uid = searchParams.get('uid')?.trim();
  if (!uid) {
    return NextResponse.json({ error: 'uid obrigatório' }, { status: 400 });
  }
  const snap = await adminDb
    .collection('users')
    .doc(uid)
    .collection('secrets')
    .doc('integrations')
    .get();
  const key = snap.exists ? String(snap.data()?.geminiApiKey || '') : '';
  return NextResponse.json({
    hasGeminiKey: Boolean(key),
    maskedKey: key ? `${key.slice(0, 4)}••••${key.slice(-4)}` : null,
  });
}

/**
 * PUT /api/user/byok
 * Salva ou remove a Gemini API Key própria do usuário (isolamento multi-tenant).
 */
export async function PUT(request: Request) {
  const body = (await request.json()) as { uid?: string; geminiApiKey?: string };
  if (!body.uid) {
    return NextResponse.json({ error: 'uid obrigatório' }, { status: 400 });
  }
  const ref = adminDb
    .collection('users')
    .doc(body.uid)
    .collection('secrets')
    .doc('integrations');

  const trimmed = (body.geminiApiKey || '').trim();
  await ref.set(
    {
      geminiApiKey: trimmed,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return NextResponse.json({
    ok: true,
    hasGeminiKey: Boolean(trimmed),
    maskedKey: trimmed ? `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}` : null,
  });
}
