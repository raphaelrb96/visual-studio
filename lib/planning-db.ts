import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { JobPriority } from '@/types/job-queue';

export type PlannedJobStatus = 'draft' | 'ready' | 'dispatched' | 'done';

export interface PlannedJobRecord {
  id: string;
  uid: string;
  userId?: string;
  brandId: string;
  styleId: string;
  title: string;
  idea: string;
  generatedPrompt: string;
  priority: JobPriority;
  order: number;
  status: PlannedJobStatus;
  renderJobId?: string;
  sourceCollection?: 'plans' | 'scheduled_jobs';
  createdAt?: unknown;
  updatedAt?: unknown;
}

function normalizePlanDoc(
  id: string,
  uid: string,
  brandId: string,
  sourceCollection: 'plans' | 'scheduled_jobs',
  raw: Record<string, unknown>
): PlannedJobRecord {
  const statusRaw = String(raw.status || 'ready').toLowerCase();
  const status: PlannedJobStatus =
    statusRaw === 'draft' ||
    statusRaw === 'ready' ||
    statusRaw === 'dispatched' ||
    statusRaw === 'done'
      ? statusRaw
      : 'ready';

  return {
    id,
    uid,
    brandId: String(raw.brandId || raw.brand_id || brandId),
    styleId: String(raw.styleId || raw.style_id || 'kinetic-typography'),
    title: String(raw.title || raw.name || raw.topic || `Plano ${id.slice(0, 6)}`),
    idea: String(
      raw.idea ||
        raw.briefing ||
        raw.description ||
        raw.hook ||
        raw.script ||
        raw.prompt ||
        ''
    ),
    generatedPrompt: String(
      raw.generatedPrompt || raw.promptText || raw.prompt || ''
    ),
    priority: (raw.priority as JobPriority) || 'normal',
    order: typeof raw.order === 'number' ? raw.order : 0,
    status,
    renderJobId: raw.renderJobId ? String(raw.renderJobId) : undefined,
    sourceCollection,
    createdAt: raw.createdAt || raw.created_at,
    updatedAt: raw.updatedAt || raw.updated_at,
  };
}

export function subscribeScheduledJobsForBrands(
  uid: string,
  brandKeys: string[],
  callback: (items: PlannedJobRecord[]) => void
): () => void {
  const uniqueBrands = Array.from(new Set(brandKeys.filter(Boolean)));
  if (uniqueBrands.length === 0) {
    callback([]);
    return () => {};
  }

  const byKey = new Map<string, PlannedJobRecord[]>();

  const emit = () => {
    const all: PlannedJobRecord[] = [];
    byKey.forEach((list) => all.push(...list));
    all.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    callback(all);
  };

  const unsubs: Array<() => void> = [];

  for (const brandKey of uniqueBrands) {
    for (const subcol of ['plans', 'scheduled_jobs'] as const) {
      const colRef = collection(db, 'users', uid, 'brands', brandKey, subcol);
      const mapKey = `${brandKey}:${subcol}`;
      unsubs.push(
        onSnapshot(
          colRef,
          (snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
            const list = snapshot.docs.map((d) =>
              normalizePlanDoc(d.id, uid, brandKey, subcol, d.data())
            );
            byKey.set(mapKey, list);
            emit();
          },
          (error: unknown) => {
            console.error(`[subscribePlans:${mapKey}] error:`, error);
            byKey.set(mapKey, []);
            emit();
          }
        )
      );
    }
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function createPlannedJob(
  uid: string,
  input: Omit<PlannedJobRecord, 'id' | 'uid' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const docRef = await addDoc(
    collection(db, 'users', uid, 'brands', input.brandId, 'plans'),
    {
      ...input,
      uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );
  return docRef.id;
}

export async function updatePlannedJob(
  uid: string,
  brandId: string,
  id: string,
  partial: Partial<Omit<PlannedJobRecord, 'id' | 'uid'>>,
  sourceCollection: 'plans' | 'scheduled_jobs' = 'plans'
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'brands', brandId, sourceCollection, id), {
    ...partial,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePlannedJob(
  uid: string,
  brandId: string,
  id: string,
  sourceCollection: 'plans' | 'scheduled_jobs' = 'plans'
): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'brands', brandId, sourceCollection, id));
}
