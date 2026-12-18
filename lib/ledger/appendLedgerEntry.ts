import admin, { adminDb } from '@/app/lib/firebase-admin';
import type { LedgerEntry } from '@/types/ledger';

export const DATA_LEDGER_COLLECTION = 'data_ledger';

export interface AppendLedgerInput<TMetadata = Record<string, unknown>>
  extends Omit<LedgerEntry<TMetadata>, 'id' | 'timestampIso' | 'createdAt' | 'diffKeys'> {
  timestampIso?: string;
}

export interface AppendLedgerResult<TMetadata = Record<string, unknown>> {
  entry: LedgerEntry<TMetadata> & { id: string };
  deduplicated: boolean;
}

function computeDiffKeys(
  before?: Record<string, unknown> | null,
  after?: Record<string, unknown> | null
): string[] | undefined {
  if (!before && !after) return undefined;
  const keys = new Set<string>([
    ...Object.keys(before || {}),
    ...Object.keys(after || {}),
  ]);
  const changed: string[] = [];
  for (const k of keys) {
    if (JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k])) {
      changed.push(k);
    }
  }
  return changed.length > 0 ? changed : undefined;
}

/**
 * Appends an immutable entry to `data_ledger` with idempotency protection.
 * Optionally executes a projection update inside the same Firestore transaction.
 */
export async function appendLedgerEntry<TMetadata = Record<string, unknown>>(
  input: AppendLedgerInput<TMetadata>,
  onTransaction?: (tx: FirebaseFirestore.Transaction) => Promise<void> | void
): Promise<AppendLedgerResult<TMetadata>> {
  if (input.scope === 'user' && !input.ownerId) {
    throw new Error('LedgerEntry with scope="user" requires a non-empty ownerId');
  }
  if (input.scope === 'public' && input.ownerId !== null) {
    throw new Error('LedgerEntry with scope="public" must have ownerId=null');
  }
  if (!input.idempotencyKey) {
    throw new Error('LedgerEntry requires an idempotencyKey');
  }

  const colRef = adminDb.collection(DATA_LEDGER_COLLECTION);

  return adminDb.runTransaction(async (tx) => {
    const existingSnap = await tx.get(
      colRef.where('idempotencyKey', '==', input.idempotencyKey).limit(1)
    );

    if (!existingSnap.empty) {
      const doc = existingSnap.docs[0];
      return {
        entry: { id: doc.id, ...(doc.data() as LedgerEntry<TMetadata>) },
        deduplicated: true,
      };
    }

    if (onTransaction) {
      await onTransaction(tx);
    }

    const docRef = colRef.doc();
    const diffKeys = computeDiffKeys(input.before, input.after);
    const timestampIso = input.timestampIso || new Date().toISOString();

    const payload: LedgerEntry<TMetadata> = {
      ...input,
      ...(diffKeys ? { diffKeys } : {}),
      timestampIso,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    tx.set(docRef, payload);

    return {
      entry: { id: docRef.id, ...payload },
      deduplicated: false,
    };
  });
}
