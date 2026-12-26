import admin, { adminDb } from '@/app/lib/firebase-admin';
import { appendLedgerEntry, DATA_LEDGER_COLLECTION } from '@/lib/ledger/appendLedgerEntry';
import { getPlanById, type PlanId } from '@/src/config/plans';
import type { LedgerActor } from '@/types/ledger';

export const MEDIA_CREDIT_COSTS = {
  voice_edge: 0,
  image_sdxl: 0.2,
  image_flux: 0.8,
  voice_clone: 0.5,
  full_video: 1,
  lipsync: 2,
  faceswap: 2,
  video_ai_per_sec: 0.75,
  video_ai_min: 3,
} as const;

export function estimateMediaCreditCost(params: {
  kind: 'image' | 'voice_edge' | 'voice_clone' | 'video_ai' | 'lipsync' | 'faceswap' | 'full_video';
  model?: string;
  durationSec?: number;
}): number {
  switch (params.kind) {
    case 'voice_edge':
      return MEDIA_CREDIT_COSTS.voice_edge;
    case 'image':
      return String(params.model || '').toLowerCase().includes('flux')
        ? MEDIA_CREDIT_COSTS.image_flux
        : MEDIA_CREDIT_COSTS.image_sdxl;
    case 'voice_clone':
      return MEDIA_CREDIT_COSTS.voice_clone;
    case 'full_video':
      return MEDIA_CREDIT_COSTS.full_video;
    case 'lipsync':
      return MEDIA_CREDIT_COSTS.lipsync;
    case 'faceswap':
      return MEDIA_CREDIT_COSTS.faceswap;
    case 'video_ai':
      return Math.max(
        MEDIA_CREDIT_COSTS.video_ai_min,
        Math.ceil((params.durationSec || 4) * MEDIA_CREDIT_COSTS.video_ai_per_sec)
      );
  }
}

export class InsufficientCreditsError extends Error {
  public readonly status = 402;
  public readonly available: number;
  public readonly required: number;

  constructor(available: number, required: number) {
    super(
      `Saldo de créditos insuficiente. Disponível: ${available}, necessário: ${required}.`
    );
    this.name = 'InsufficientCreditsError';
    this.available = available;
    this.required = required;
  }
}

export interface UserCreditSnapshot {
  recurringCredits: number;
  oneOffCredits: number;
  creditsBalance: number;
  planId: string;
  recurringCycleEndsAt: string | null;
}

function resolveBucketsFromUserDoc(data: Record<string, unknown> | undefined): {
  recurringCredits: number;
  oneOffCredits: number;
  total: number;
} {
  if (!data) return { recurringCredits: 0, oneOffCredits: 0, total: 0 };
  const hasSegregated =
    typeof data.recurringCredits === 'number' || typeof data.oneOffCredits === 'number';

  if (hasSegregated) {
    const recurringCredits = Math.max(0, Number(data.recurringCredits || 0));
    const oneOffCredits = Math.max(0, Number(data.oneOffCredits || 0));
    return {
      recurringCredits,
      oneOffCredits,
      total: recurringCredits + oneOffCredits,
    };
  }

  // Retrocompatibilidade para contas legadas que só possuíam `creditsBalance`
  const legacy = Math.max(0, Number(data.creditsBalance || 0));
  return { recurringCredits: 0, oneOffCredits: legacy, total: legacy };
}

export async function getUserCreditSnapshot(uid: string): Promise<UserCreditSnapshot> {
  const snap = await adminDb.collection('users').doc(uid).get();
  const data = snap.exists ? (snap.data() as Record<string, unknown>) : undefined;
  const buckets = resolveBucketsFromUserDoc(data);

  return {
    recurringCredits: buckets.recurringCredits,
    oneOffCredits: buckets.oneOffCredits,
    creditsBalance: buckets.total,
    planId: String(data?.planId || data?.plan || 'free'),
    recurringCycleEndsAt: data?.recurringCycleEndsAt
      ? String(data.recurringCycleEndsAt)
      : null,
  };
}

/**
 * Reserva e debita créditos atomicamente antes do envio do job ao worker.
 * Ordem obrigatória: 1º `recurringCredits` -> 2º `oneOffCredits`.
 */
export async function debitCreditsForJob(params: {
  uid: string;
  jobId: string;
  cost?: number;
  actor?: LedgerActor;
  reason?: string;
}): Promise<{
  deduplicated: boolean;
  recurringDebited: number;
  oneOffDebited: number;
  balanceAfter: number;
}> {
  const rawCost = Number(params.cost ?? 1);
  if (!Number.isFinite(rawCost) || rawCost <= 0) {
    const snap = await getUserCreditSnapshot(params.uid);
    return {
      deduplicated: false,
      recurringDebited: 0,
      oneOffDebited: 0,
      balanceAfter: snap.creditsBalance,
    };
  }
  const cost = Number(Math.max(0.01, rawCost).toFixed(2));
  const userRef = adminDb.collection('users').doc(params.uid);
  const idempotencyKey = `job_debit:${params.jobId}`;

  let recurringDebited = 0;
  let oneOffDebited = 0;
  let balanceBefore = 0;
  let balanceAfter = 0;

  const res = await appendLedgerEntry(
    {
      scope: 'user',
      ownerId: params.uid,
      entityType: 'wallet',
      entityId: params.jobId,
      action: 'debit',
      actor: params.actor || { id: params.uid, type: 'user' },
      amount: -cost,
      currency: 'CREDITS',
      idempotencyKey,
      reason: params.reason || `Reserva de crédito para job ${params.jobId}`,
      metadata: { jobId: params.jobId, requestedCost: cost },
    },
    async (tx) => {
      const userSnap = await tx.get(userRef);
      const data = userSnap.exists
        ? (userSnap.data() as Record<string, unknown>)
        : undefined;
      const buckets = resolveBucketsFromUserDoc(data);
      balanceBefore = buckets.total;

      if (buckets.total < cost) {
        throw new InsufficientCreditsError(buckets.total, cost);
      }

      // Ordem obrigatória: consumir recurringCredits primeiro
      recurringDebited = Number(Math.min(buckets.recurringCredits, cost).toFixed(2));
      oneOffDebited = Number((cost - recurringDebited).toFixed(2));

      const nextRecurring = Number(Math.max(0, buckets.recurringCredits - recurringDebited).toFixed(2));
      const nextOneOff = Number(Math.max(0, buckets.oneOffCredits - oneOffDebited).toFixed(2));
      balanceAfter = Number((nextRecurring + nextOneOff).toFixed(2));

      tx.set(
        userRef,
        {
          recurringCredits: nextRecurring,
          oneOffCredits: nextOneOff,
          creditsBalance: balanceAfter,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  );

  // Atualiza metadados de breakdown na entrada recém-criada (best-effort)
  if (!res.deduplicated && res.entry.id) {
    await adminDb
      .collection(DATA_LEDGER_COLLECTION)
      .doc(res.entry.id)
      .set(
        {
          balanceBefore,
          balanceAfter,
          metadata: {
            jobId: params.jobId,
            recurringDebited,
            oneOffDebited,
          },
        },
        { merge: true }
      )
      .catch(() => {});
  }

  return {
    deduplicated: res.deduplicated,
    recurringDebited,
    oneOffDebited,
    balanceAfter,
  };
}

/**
 * Estorno automático e idempotente quando o worker falha definitivamente após esgotar retries.
 */
export async function refundCreditsForJob(params: {
  uid: string;
  jobId: string;
  reason?: string;
  actor?: LedgerActor;
}): Promise<{ refunded: boolean; deduplicated: boolean; amount: number }> {
  const debitSnap = await adminDb
    .collection(DATA_LEDGER_COLLECTION)
    .where('idempotencyKey', '==', `job_debit:${params.jobId}`)
    .limit(1)
    .get();

  if (debitSnap.empty) {
    return { refunded: false, deduplicated: false, amount: 0 };
  }

  const debitData = debitSnap.docs[0].data() as {
    amount?: number;
    metadata?: { recurringDebited?: number; oneOffDebited?: number };
  };

  const recurringToRestore = Number(Math.max(0, Number(debitData.metadata?.recurringDebited || 0)).toFixed(2));
  const oneOffToRestore = Number(Math.max(0, Number(debitData.metadata?.oneOffDebited || 0)).toFixed(2));
  const totalToRestore =
    Number((recurringToRestore + oneOffToRestore).toFixed(2)) ||
    Number(Math.abs(Number(debitData.amount || 1)).toFixed(2));

  const userRef = adminDb.collection('users').doc(params.uid);
  let balanceBefore = 0;
  let balanceAfter = 0;

  const res = await appendLedgerEntry(
    {
      scope: 'user',
      ownerId: params.uid,
      entityType: 'wallet',
      entityId: params.jobId,
      action: 'reversal',
      actor: params.actor || { id: 'system', type: 'system', label: 'worker_refund' },
      amount: totalToRestore,
      currency: 'CREDITS',
      idempotencyKey: `job_refund:${params.jobId}`,
      reason: params.reason || `Estorno automático por falha definitiva no job ${params.jobId}`,
      metadata: {
        jobId: params.jobId,
        recurringRestored: recurringToRestore,
        oneOffRestored: oneOffToRestore,
      },
    },
    async (tx) => {
      const userSnap = await tx.get(userRef);
      const data = userSnap.exists
        ? (userSnap.data() as Record<string, unknown>)
        : undefined;
      const buckets = resolveBucketsFromUserDoc(data);
      balanceBefore = buckets.total;

      const nextRecurring = Number((buckets.recurringCredits + recurringToRestore).toFixed(2));
      const nextOneOff = Number((buckets.oneOffCredits + oneOffToRestore).toFixed(2));
      balanceAfter = Number((nextRecurring + nextOneOff).toFixed(2));

      tx.set(
        userRef,
        {
          recurringCredits: nextRecurring,
          oneOffCredits: nextOneOff,
          creditsBalance: balanceAfter,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  );

  if (!res.deduplicated && res.entry.id) {
    await adminDb
      .collection(DATA_LEDGER_COLLECTION)
      .doc(res.entry.id)
      .set({ balanceBefore, balanceAfter }, { merge: true })
      .catch(() => {});
  }

  return { refunded: true, deduplicated: res.deduplicated, amount: totalToRestore };
}

/**
 * Concede créditos de renovação de ciclo mensal (expira saldo recorrente anterior, sem acúmulo).
 */
export async function grantRecurringCycleCredits(params: {
  uid: string;
  planId: PlanId;
  cycleId: string;
  cycleEndsAt: string;
  actor?: LedgerActor;
}): Promise<{ deduplicated: boolean; recurringCredits: number; oneOffCredits: number }> {
  const plan = getPlanById(params.planId);
  if (!plan || plan.billing !== 'monthly') {
    throw new Error(`Plano mensal inválido: ${params.planId}`);
  }

  const grantAmount = plan.videosIncluded ?? 0;
  const userRef = adminDb.collection('users').doc(params.uid);
  let nextOneOff = 0;

  const res = await appendLedgerEntry(
    {
      scope: 'user',
      ownerId: params.uid,
      entityType: 'wallet',
      entityId: params.planId,
      action: 'credit',
      actor: params.actor || { id: 'billing_webhook', type: 'system', label: 'subscription_cycle' },
      amount: grantAmount,
      currency: 'CREDITS',
      idempotencyKey: `cycle_grant:${params.uid}:${params.planId}:${params.cycleId}`,
      reason: `Renovação ciclo mensal — Plano ${plan.name} (${plan.id})`,
      metadata: {
        planId: plan.id,
        priceCents: plan.priceCents,
        cycleId: params.cycleId,
        cycleEndsAt: params.cycleEndsAt,
      },
    },
    async (tx) => {
      const userSnap = await tx.get(userRef);
      const data = userSnap.exists
        ? (userSnap.data() as Record<string, unknown>)
        : undefined;
      const buckets = resolveBucketsFromUserDoc(data);
      nextOneOff = buckets.oneOffCredits;

      tx.set(
        userRef,
        {
          plan: plan.id,
          planId: plan.id,
          planCategory: plan.category,
          recurringCredits: grantAmount, // Sem acúmulo entre ciclos
          oneOffCredits: nextOneOff,
          creditsBalance: grantAmount + nextOneOff,
          recurringCycleEndsAt: params.cycleEndsAt,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  );

  return {
    deduplicated: res.deduplicated,
    recurringCredits: grantAmount,
    oneOffCredits: nextOneOff,
  };
}

/**
 * Concede créditos de pacote avulso (Flash, Turbo, Combo) — nunca expiram.
 */
export async function grantOneOffPackCredits(params: {
  uid: string;
  planId: PlanId;
  paymentId: string;
  actor?: LedgerActor;
}): Promise<{ deduplicated: boolean; recurringCredits: number; oneOffCredits: number }> {
  const plan = getPlanById(params.planId);
  if (!plan || plan.billing !== 'one_time' || !plan.videosIncluded) {
    throw new Error(`Pacote avulso inválido: ${params.planId}`);
  }

  const userRef = adminDb.collection('users').doc(params.uid);
  let nextRecurring = 0;
  let nextOneOff = 0;

  const res = await appendLedgerEntry(
    {
      scope: 'user',
      ownerId: params.uid,
      entityType: 'wallet',
      entityId: params.planId,
      action: 'credit',
      actor: params.actor || { id: 'billing_webhook', type: 'system', label: 'one_off_pack' },
      amount: plan.videosIncluded,
      currency: 'CREDITS',
      idempotencyKey: `pack_grant:${params.paymentId}`,
      reason: `Compra pacote avulso ${plan.name} (${plan.videosIncluded} créditos permanentes)`,
      metadata: {
        planId: plan.id,
        priceCents: plan.priceCents,
        paymentId: params.paymentId,
      },
    },
    async (tx) => {
      const userSnap = await tx.get(userRef);
      const data = userSnap.exists
        ? (userSnap.data() as Record<string, unknown>)
        : undefined;
      const buckets = resolveBucketsFromUserDoc(data);
      nextRecurring = buckets.recurringCredits;
      nextOneOff = buckets.oneOffCredits + (plan.videosIncluded || 0);

      tx.set(
        userRef,
        {
          recurringCredits: nextRecurring,
          oneOffCredits: nextOneOff,
          creditsBalance: nextRecurring + nextOneOff,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  );

  return {
    deduplicated: res.deduplicated,
    recurringCredits: nextRecurring,
    oneOffCredits: nextOneOff,
  };
}
