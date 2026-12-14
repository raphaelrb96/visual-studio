import {
  collection,
  doc,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { JobManifestAsset, JobPriority } from '@/types/job-queue';

export type PlannedJobStatus = 'draft' | 'ready' | 'dispatched' | 'done';

export interface PlanStrategy {
  pillar?: string;
  persona?: string;
  funnel_stage?: string;
}

export interface PlanPreflight {
  required_cli?: string[];
  required_npm?: string[];
  bootstrap_command?: string;
}

export type MicroSceneSfxRole =
  | 'whoosh'
  | 'pop'
  | 'click'
  | 'camera'
  | 'money'
  | 'notification'
  | 'paper'
  | 'confirm'
  | 'swipe'
  | 'maximize';

export interface MicroScene1s {
  offsetSec: number;
  duration_sec: number;
  visual_intent: string;
  motion_fx: string;
  transition: string;
  sfxRole: MicroSceneSfxRole;
  sfxVolume?: number;
  on_screen_label?: string;
}

export interface PlanBeat {
  id?: string;
  act?: string;
  sfx?: string;
  spoken?: string;
  caption?: string;
  visual_archetype?: string;
  asset_ref?: string;
  duration_hint_sec?: number;
  micro_scenes_1s?: MicroScene1s[];
  visual_cuts_2s?: Array<{ t: string; shot: string }>;
}

export interface PlanProductionConfig {
  duration_sec?: number;
  aspect_ratio?: string;
  resolution?: string;
  fps?: number;
  pace?: string;
  target_cut_sec?: number;
  max_static_hold_sec?: number;
  min_scene_duration_sec?: number;
  target_scene_duration_sec?: number;
  palette_lock?: string[];
  safe_zone_profile?: string;
  subtitle_style?: string;
  transitions?: string[];
  narration?: { voice?: string; rate?: string; tone?: string; target_lufs?: number };
  audio?: {
    bgm_track_id?: string;
    sfx_profile?: string;
    sfx_volume_range?: [number, number];
    lufs?: number;
  };
  contextual_media_rules?: {
    strict_narrative_binding?: boolean;
    forbid_abstract_scifi_3d?: boolean;
    forbid_vintage_out_of_context?: boolean;
  };
  delivery?: { engine?: string; visual_qa?: boolean };
}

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
  scheduledFor?: string;
  outputFilename?: string;
  strategy?: PlanStrategy;
  production_config?: PlanProductionConfig;
  preflight?: PlanPreflight;
  manifestAssets?: JobManifestAsset[];
  vault_refs?: Record<string, unknown>;
  beats?: PlanBeat[];
  rawDoc?: Record<string, unknown>;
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
  let status: PlannedJobStatus = 'ready';
  if (
    statusRaw === 'done' ||
    statusRaw === 'completed' ||
    statusRaw === 'finished' ||
    statusRaw === 'rendered' ||
    statusRaw === 'executed' ||
    statusRaw === 'success' ||
    Boolean(raw.outputUrl || raw.videoUrl || raw.output_url)
  ) {
    status = 'done';
  } else if (
    statusRaw === 'dispatched' ||
    statusRaw === 'queued' ||
    statusRaw === 'running' ||
    statusRaw === 'processing' ||
    statusRaw === 'in_progress' ||
    Boolean(raw.renderJobId)
  ) {
    status = 'dispatched';
  } else if (statusRaw === 'draft') {
    status = 'draft';
  }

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
    scheduledFor: raw.scheduledFor ? String(raw.scheduledFor) : undefined,
    outputFilename: raw.outputFilename ? String(raw.outputFilename) : undefined,
    strategy: (raw.strategy as PlanStrategy) || undefined,
    production_config: (raw.production_config as PlanProductionConfig) || undefined,
    preflight: (raw.preflight as PlanPreflight) || undefined,
    manifestAssets: Array.isArray(raw.manifestAssets)
      ? (raw.manifestAssets as JobManifestAsset[])
      : undefined,
    vault_refs: (raw.vault_refs as Record<string, unknown>) || undefined,
    beats: Array.isArray(raw.beats) ? (raw.beats as PlanBeat[]) : undefined,
    rawDoc: raw,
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

export async function getPlannedJobById(
  uid: string,
  brandId: string,
  planId: string
): Promise<PlannedJobRecord | null> {
  for (const subcol of ['plans', 'scheduled_jobs'] as const) {
    const snap = await getDoc(doc(db, 'users', uid, 'brands', brandId, subcol, planId));
    if (snap.exists()) {
      return normalizePlanDoc(
        snap.id,
        uid,
        brandId,
        subcol,
        snap.data() as Record<string, unknown>
      );
    }
  }
  return null;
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
