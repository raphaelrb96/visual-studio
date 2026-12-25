import { NextResponse } from 'next/server';
import {
  grantOneOffPackCredits,
  grantRecurringCycleCredits,
} from '@/lib/billing/credits-engine';
import { getPlanById } from '@/src/config/plans';
import { decryptVaultSecret, readVaultRaw } from '@/lib/admin/integrations-vault';

export const dynamic = 'force-dynamic';

/**
 * POST /api/billing/webhook
 * Recebe confirmação do gateway de pagamento (Stripe / Asaas / Mercado Pago / Zoni Pay)
 * e credita atomicamente `recurringCredits` (mensal) ou `oneOffCredits` (pacote avulso).
 */
export async function POST(request: Request) {
  try {
    const vault = await readVaultRaw();
    const gw = vault.payment_gateway;
    const expectedSecret =
      (gw?.secondarySecretEncrypted ? decryptVaultSecret(gw.secondarySecretEncrypted) : '') ||
      process.env.PAYMENT_WEBHOOK_SECRET ||
      '';

    if (expectedSecret) {
      const provided =
        request.headers.get('x-webhook-secret') ||
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
        '';
      if (provided !== expectedSecret) {
        return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
      }
    }

    const body = (await request.json()) as {
      event?: 'payment.confirmed' | 'subscription.renewed';
      uid?: string;
      planId?: string;
      paymentId?: string;
      cycleId?: string;
      cycleEndsAt?: string;
    };

    const uid = String(body.uid || '').trim();
    const plan = body.planId ? getPlanById(String(body.planId)) : undefined;

    if (!uid || !plan) {
      return NextResponse.json(
        { error: 'Campos obrigatórios inválidos: uid e planId.' },
        { status: 400 }
      );
    }

    if (plan.billing === 'monthly') {
      const cycleEndsAt =
        body.cycleEndsAt ||
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const cycleId = body.cycleId || body.paymentId || cycleEndsAt.slice(0, 10);

      const result = await grantRecurringCycleCredits({
        uid,
        planId: plan.id,
        cycleId,
        cycleEndsAt,
      });

      return NextResponse.json({ ok: true, mode: 'recurring', ...result });
    }

    const paymentId = String(body.paymentId || '').trim();
    if (!paymentId) {
      return NextResponse.json(
        { error: 'paymentId é obrigatório para pacotes avulsos.' },
        { status: 400 }
      );
    }

    const result = await grantOneOffPackCredits({
      uid,
      planId: plan.id,
      paymentId,
    });

    return NextResponse.json({ ok: true, mode: 'one_off', ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao processar webhook de pagamento.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
