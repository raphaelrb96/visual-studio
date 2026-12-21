import {
  collection,
  doc,
  addDoc,
  updateDoc,
  setDoc,
  getDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import {
  ACTIVE_JOB_STATUSES,
  JobLogEntry,
  JobPriority,
  JobManifestAsset,
  RenderJobRecord,
  RenderJobStatus,
  UiPreferences,
} from '@/types/job-queue';

const LOCAL_PREFS_KEY = 'vt_ui_preferences';

export interface RenderedVideoRecord {
  id: string;
  jobId?: string;
  uid: string;
  brandId: string;
  styleId: string;
  title: string;
  outputUrl: string;
  storagePath?: string;
  aspectRatio?: string;
  durationSec?: number;
  createdAt?: unknown;
}

export function generateJobToken(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `vt_${timePart}_${randomPart}`;
}

export async function createRenderJob(input: {
  uid: string;
  projectId?: string;
  planId?: string;
  scheduledFor?: string;
  executionMode?: 'turbo' | 'manual';
  brandId: string;
  styleId: string;
  title: string;
  priority?: JobPriority;
  manifestAssets?: JobManifestAsset[];
  promptText?: string;
}): Promise<{ id: string; jobToken: string }> {
  const jobToken = generateJobToken();
  const docRef = await addDoc(
    collection(db, 'users', input.uid, 'brands', input.brandId, 'jobs'),
    {
      uid: input.uid,
      projectId: input.projectId || null,
      planId: input.planId || null,
      scheduledFor: input.scheduledFor || null,
      executionMode: input.executionMode || 'turbo',
      brandId: input.brandId,
      styleId: input.styleId,
      title: input.title,
      status: 'queued' as RenderJobStatus,
      priority: input.priority || 'normal',
      progress: 0,
      currentStep: 'Aguardando início na máquina local',
      jobToken,
      manifestAssets: input.manifestAssets || [],
      promptText: input.promptText || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );

  return { id: docRef.id, jobToken };
}

export async function updateJobPromptText(
  uid: string,
  brandId: string,
  jobId: string,
  promptText: string
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'brands', brandId, 'jobs', jobId), {
    promptText,
    updatedAt: serverTimestamp(),
  });
}

export async function cancelRenderJob(
  uid: string,
  brandId: string,
  jobId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'brands', brandId, 'jobs', jobId), {
      status: 'cancelled' as RenderJobStatus,
      currentStep: 'Cancelado pelo usuário',
      finishedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (!msg.includes('No document to update') && !msg.includes('not-found')) {
      throw err;
    }
  }
}

export async function retryRenderJob(
  uid: string,
  brandId: string,
  jobId: string
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'brands', brandId, 'jobs', jobId), {
    status: 'queued' as RenderJobStatus,
    progress: 0,
    currentStep: 'Reenfileirado para nova tentativa',
    errorMessage: null,
    finishedAt: null,
    updatedAt: serverTimestamp(),
  });
}

export async function respondToJobApprovalGate(
  uid: string,
  brandId: string,
  jobId: string,
  decision: 'approved' | 'changes_requested',
  feedback?: string
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'brands', brandId, 'jobs', jobId), {
    status: (decision === 'approved' ? 'compiling' : 'awaiting_approval') as RenderJobStatus,
    'approvalGate.decision': decision,
    'approvalGate.feedback': feedback || '',
    'approvalGate.updatedAt': serverTimestamp(),
    currentStep:
      decision === 'approved'
        ? 'Etapa aprovada pelo usuário — prosseguindo'
        : 'Ajustes solicitados pelo usuário',
    updatedAt: serverTimestamp(),
  });
}

export function subscribeUserJobs(
  uid: string,
  brandIds: string[],
  callback: (jobs: RenderJobRecord[]) => void
): () => void {
  const uniqueBrands = Array.from(new Set(brandIds.filter(Boolean)));
  if (uniqueBrands.length === 0) {
    callback([]);
    return () => {};
  }

  const byBrand = new Map<string, RenderJobRecord[]>();
  const emit = () => {
    const all: RenderJobRecord[] = [];
    byBrand.forEach((list) => all.push(...list));
    callback(all);
  };

  const unsubs = uniqueBrands.map((brandId) => {
    const colRef = collection(db, 'users', uid, 'brands', brandId, 'jobs');
    return onSnapshot(
      colRef,
      (snapshot: { docs: Array<{ id: string; data: () => unknown }> }) => {
        const list: RenderJobRecord[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<RenderJobRecord, 'id'>),
          id: d.id,
          brandId,
          uid,
        }));
        byBrand.set(brandId, list);
        emit();
      },
      (error: unknown) => {
        console.error(`[subscribeUserJobs:${brandId}] error:`, error);
        byBrand.set(brandId, []);
        emit();
      }
    );
  });

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function subscribeActiveJob(
  uid: string,
  callback: (job: RenderJobRecord | null) => void
): () => void {
  let unsubJobs: (() => void) | null = null;

  const unsubBrands = onSnapshot(
    collection(db, 'users', uid, 'brands'),
    (snapshot: { docs: Array<{ id: string }> }) => {
      if (unsubJobs) {
        unsubJobs();
        unsubJobs = null;
      }
      const brandIds = snapshot.docs.map((d) => d.id);
      if (brandIds.length === 0) {
        callback(null);
        return;
      }
      unsubJobs = subscribeUserJobs(uid, brandIds, (jobs) => {
        const active = jobs.find((j) => ACTIVE_JOB_STATUSES.includes(j.status)) || null;
        callback(active);
      });
    },
    (error: unknown) => {
      console.error('[subscribeActiveJob] error:', error);
      callback(null);
    }
  );

  return () => {
    unsubBrands();
    if (unsubJobs) unsubJobs();
  };
}

export function subscribeJobLogs(
  uid: string,
  brandId: string,
  jobId: string,
  callback: (logs: JobLogEntry[]) => void,
  maxItems = 200
): () => void {
  const q = query(
    collection(db, 'users', uid, 'brands', brandId, 'jobs', jobId, 'logs'),
    orderBy('timestamp', 'asc'),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snapshot: { docs: Array<{ id: string; data: () => unknown }> }) => {
      const logs: JobLogEntry[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<JobLogEntry, 'id'>),
      }));
      callback(logs);
    },
    (error: unknown) => {
      console.error('[subscribeJobLogs] Firestore listener error:', error);
      callback([]);
    }
  );
}

export function subscribeRenderedVideos(
  uid: string,
  brandIds: string[],
  callback: (videos: RenderedVideoRecord[]) => void
): () => void {
  const uniqueBrands = Array.from(new Set(brandIds.filter(Boolean)));
  if (uniqueBrands.length === 0) {
    callback([]);
    return () => {};
  }

  const byBrand = new Map<string, RenderedVideoRecord[]>();
  const emit = () => {
    const all: RenderedVideoRecord[] = [];
    byBrand.forEach((list) => all.push(...list));
    callback(all);
  };

  const unsubs = uniqueBrands.map((brandId) => {
    const colRef = collection(db, 'users', uid, 'brands', brandId, 'videos');
    return onSnapshot(
      colRef,
      (snapshot: { docs: Array<{ id: string; data: () => unknown }> }) => {
        const list: RenderedVideoRecord[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<RenderedVideoRecord, 'id'>),
          id: d.id,
          brandId,
          uid,
        }));
        byBrand.set(brandId, list);
        emit();
      },
      (error: unknown) => {
        console.error(`[subscribeRenderedVideos:${brandId}] error:`, error);
        byBrand.set(brandId, []);
        emit();
      }
    );
  });

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function getLocalUiPreferences(): UiPreferences {
  if (typeof window === 'undefined') {
    return { sidebarCollapsed: false };
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return { sidebarCollapsed: false };
    return JSON.parse(raw) as UiPreferences;
  } catch {
    return { sidebarCollapsed: false };
  }
}

export async function saveUiPreferences(
  uid: string | undefined,
  prefs: Partial<UiPreferences>
): Promise<void> {
  const current = getLocalUiPreferences();
  const merged: UiPreferences = { ...current, ...prefs };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota errors
    }
  }

  if (uid) {
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          uiPreferences: merged,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      console.error('[saveUiPreferences] Firestore sync error:', err);
    }
  }
}

export async function loadUiPreferences(uid: string): Promise<UiPreferences> {
  const local = getLocalUiPreferences();
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data() as { uiPreferences?: UiPreferences };
      if (data?.uiPreferences) {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(data.uiPreferences));
        }
        return data.uiPreferences;
      }
    }
  } catch (err) {
    console.error('[loadUiPreferences] Firestore read error:', err);
  }
  return local;
}
