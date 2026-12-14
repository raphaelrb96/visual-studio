import {
  collection,
  doc,
  addDoc,
  updateDoc,
  setDoc,
  getDoc,
  query,
  where,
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

const RENDER_JOBS_COLLECTION = 'render_jobs';
const UI_PREFS_COLLECTION = 'ui_preferences';
const LOCAL_PREFS_KEY = 'vt_ui_preferences';

export function generateJobToken(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `vt_${timePart}_${randomPart}`;
}

export async function createRenderJob(input: {
  uid: string;
  projectId?: string;
  brandId: string;
  styleId: string;
  title: string;
  priority?: JobPriority;
  manifestAssets?: JobManifestAsset[];
  promptText?: string;
}): Promise<{ id: string; jobToken: string }> {
  const jobToken = generateJobToken();
  const docRef = await addDoc(collection(db, RENDER_JOBS_COLLECTION), {
    uid: input.uid,
    projectId: input.projectId || null,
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
  });

  return { id: docRef.id, jobToken };
}

export async function updateJobPromptText(jobId: string, promptText: string): Promise<void> {
  await updateDoc(doc(db, RENDER_JOBS_COLLECTION, jobId), {
    promptText,
    updatedAt: serverTimestamp(),
  });
}

export async function cancelRenderJob(jobId: string): Promise<void> {
  await updateDoc(doc(db, RENDER_JOBS_COLLECTION, jobId), {
    status: 'cancelled' as RenderJobStatus,
    currentStep: 'Cancelado pelo usuário',
    finishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function retryRenderJob(jobId: string): Promise<void> {
  await updateDoc(doc(db, RENDER_JOBS_COLLECTION, jobId), {
    status: 'queued' as RenderJobStatus,
    progress: 0,
    currentStep: 'Reenfileirado para nova tentativa',
    errorMessage: null,
    finishedAt: null,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeUserJobs(
  uid: string,
  callback: (jobs: RenderJobRecord[]) => void,
  maxItems = 30
): () => void {
  const q = query(
    collection(db, RENDER_JOBS_COLLECTION),
    where('uid', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snapshot: { docs: Array<{ id: string; data: () => unknown }> }) => {
      const jobs: RenderJobRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<RenderJobRecord, 'id'>),
      }));
      callback(jobs);
    },
    (error: unknown) => {
      console.error('[subscribeUserJobs] Firestore listener error:', error);
    }
  );
}

export function subscribeActiveJob(
  uid: string,
  callback: (job: RenderJobRecord | null) => void
): () => void {
  return subscribeUserJobs(
    uid,
    (jobs) => {
      const active = jobs.find((j) => ACTIVE_JOB_STATUSES.includes(j.status)) || null;
      callback(active);
    },
    10
  );
}

export function subscribeJobLogs(
  jobId: string,
  callback: (logs: JobLogEntry[]) => void,
  maxItems = 200
): () => void {
  const q = query(
    collection(db, RENDER_JOBS_COLLECTION, jobId, 'logs'),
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
    }
  );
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
        doc(db, UI_PREFS_COLLECTION, uid),
        {
          ...merged,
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
    const snap = await getDoc(doc(db, UI_PREFS_COLLECTION, uid));
    if (snap.exists()) {
      const remote = snap.data() as UiPreferences;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(remote));
      }
      return remote;
    }
  } catch (err) {
    console.error('[loadUiPreferences] Firestore read error:', err);
  }
  return local;
}
