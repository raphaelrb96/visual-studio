import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import admin, { adminAuth, adminDb } from '@/app/lib/firebase-admin';
import { getPlanById } from '@/src/config/plans';
import { readVaultRaw } from '@/lib/admin/integrations-vault';

export const dynamic = 'force-dynamic';

/**
 * POST /api/billing/checkout
 * Cria uma sessão de checkout estritamente validada contra `src/config/plans.ts` (centavos inteiros).
 * Nunca confia em valores enviados pelo cliente.
 */
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth-token')?.value || '';
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let decoded;
    try {
      decoded = await adminAuth.verifySessionCookie(token, true);
    } catch {
      decoded = await adminAuth.verifyIdToken(token);
    }

    const body = (await request.json()) as { planId?: string };
    const plan = body.planId ? getPlanById(String(body.planId)) : undefined;

    if (!plan) {
      return NextResponse.json(
        { error: 'Plano inválido ou não encontrado no catálogo oficial.' },
        { status: 400 }
      );
    }

    const vault = await readVaultRaw();
    const gatewayEntry = vault.payment_gateway;
    const gatewayConfigured = Boolean(
      gatewayEntry?.enabled !== false &&
        (gatewayEntry?.secretKeyEncrypted || process.env.STRIPE_SECRET_KEY)
    );

    const sessionRef = await adminDb.collection('checkout_sessions').add({
      uid: decoded.uid,
      email: decoded.email || null,
      planId: plan.id,
      planName: plan.name,
      category: plan.category,
      billing: plan.billing,
      amountCents: plan.priceCents,
      videosIncluded: plan.videosIncluded,
      currency: 'BRL',
      status: 'pending',
      gatewayConfigured,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return NextResponse.json(
      {
        ok: true,
        sessionId: sessionRef.id,
        planId: plan.id,
        amountCents: plan.priceCents,
        currency: 'BRL',
        gatewayConfigured,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao iniciar checkout.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
