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
import type {
  PlannedGlobalAssetsBlock,
  PlanningBriefingSchema,
  PlanningDeliverySchema,
  PlanningProductionSchema,
  PlanningVisualSchema,
  SceneEnrichmentPlanBlock,
  SocialPublicationCopySchema,
} from '@/types/prompt-schemas';
import type { AnimatedTextLayer, CaptionThemeId } from '@/lib/animated-text';
import type {
  CameraMoveKind,
  CharacterBlueprint,
  EnvironmentBlueprint,
  ProceduralObjectBlueprint,
} from '@/lib/procedural-world';
import type {
  SceneCharacterBinding,
  ScenePropBinding,
  VideoNarrativeFormat,
} from '@/lib/video-models';
import type { AiProviderProfile } from '@/types/ai';
import type { ScaleVariableAxes, UserLockedPlanSpecs } from '@/lib/studio/plan-generation-client';

export type PlannedJobStatus = 'draft' | 'ready' | 'dispatched' | 'done';

export interface ScaleBlueprintRecord {
  id: string;
  uid: string;
  brandId: string;
  name: string;
  description?: string;
  combinationMode: 'zip_cycle' | 'cartesian';
  targetCount: number;
  macroTheme: string;
  defaultTopics: string[];
  baseDraftSnapshot: UserLockedPlanSpecs;
  variableAxes: ScaleVariableAxes;
  executionOptions: {
    providerProfile: AiProviderProfile;
    llmModel: string;
    autoDispatchVideos: boolean;
    videoExecutionMode: 'auto' | 'manual';
  };
  runsCount: number;
  lastRunBatchId?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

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
  effect_id?: string;
  sfxRole: MicroSceneSfxRole;
  sfxVolume?: number;
  on_screen_label?: string;
}

export type EffectStrategy = 'catalog' | 'extend_catalog' | 'custom_new';

export interface CustomEffectOption {
  id: string;
  title: string;
  recommended?: boolean;
  approach: 'extend_catalog' | 'custom_new';
  visualConcept: string;
  motionAndCamera: string;
  sfxPlan: string;
  narrativeReason: string;
}

export interface CustomEffectSpec {
  title: string;
  summary: string;
  layoutText: string;
  motionText: string;
  sfxText: string;
}

export interface PlanBeat {
  id?: string;
  order?: number;
  title?: string;
  act?: string;
  startSec?: number;
  endSec?: number;
  headline?: string;
  onScreenText?: string;
  visualIntent?: string;
  sfx?: string;
  spoken?: string;
  caption?: string;
  visual_archetype?: string;
  effect_id?: string;
  effectId?: string;
  effectStrategy?: EffectStrategy;
  customEffectSpec?: CustomEffectSpec;
  customEffectOptions?: CustomEffectOption[];
  selectedCustomOptionId?: string;
  asset_ref?: string;
  media_path?: string;
  sticker_path?: string;
  theme_polarity?: 'dark' | 'light';
  checklist_items?: string[];
  items?: string[];
  metric_value?: string;
  metric_caption?: string;
  compare_before?: string;
  compare_after?: string;
  custom_html?: string;
  custom_css?: string;
  duration_hint_sec?: number;
  micro_scenes_1s?: MicroScene1s[];
  visual_cuts_2s?: Array<{ t: string; shot: string }>;
  /** Campos narrativos v6.1+ */
  worldId?: string;
  cameraMove?: CameraMoveKind;
  characterIds?: string[];
  propIds?: string[];
  sfxRoles?: string[];
  characterBindings?: SceneCharacterBinding[];
  propBindings?: ScenePropBinding[];
  animatedTextLayers?: AnimatedTextLayer[];
  enrichmentPlan?: SceneEnrichmentPlanBlock;
}

export interface PlanProductionConfig {
  duration_sec?: number;
  aspect_ratio?: string;
  resolution?: string;
  fps?: number;
  scene_duration_sec?: number;
  pace?: string;
  target_cut_sec?: number;
  max_static_hold_sec?: number;
  min_scene_duration_sec?: number;
  target_scene_duration_sec?: number;
  palette_lock?: string[];
  safe_zone_profile?: string;
  subtitle_style?: string;
  captionThemeId?: CaptionThemeId;
  narrativeFormat?: VideoNarrativeFormat;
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
  modelId?: string;
  visualGenerationMode?: 'code' | 'generative';
  captionThemeId?: CaptionThemeId;
  narrativeFormat?: VideoNarrativeFormat;
  typography?: string;
  userLockedFields?: string[];
  scaleBlueprintId?: string;
  batchId?: string;
  generationStatus?: string;
  generationLogs?: Array<{ seq?: number; atIso?: string; elapsedSec?: number; stage?: string; message?: string }>;
  cast?: CharacterBlueprint[];
  worlds?: EnvironmentBlueprint[];
  props?: ProceduralObjectBlueprint[];
  selectedEffectIds?: string[];
  title: string;
  idea: string;
  fullNarration?: string;
  generatedPrompt: string;
  priority: JobPriority;
  order: number;
  status: PlannedJobStatus;
  renderJobId?: string;
  sourceCollection?: 'plans' | 'scheduled_jobs';
  scheduledFor?: string;
  outputFilename?: string;
  strategy?: PlanStrategy;
  briefing?: Partial<PlanningBriefingSchema>;
  visual?: Partial<PlanningVisualSchema>;
  production?: Partial<PlanningProductionSchema>;
  delivery?: Partial<PlanningDeliverySchema>;
  socialPublication?: SocialPublicationCopySchema;
  durationSec?: number;
  sceneDurationSec?: number;
  aspectRatio?: string;
  fps?: number;
  production_config?: PlanProductionConfig;
  preflight?: PlanPreflight;
  manifestAssets?: JobManifestAsset[];
  attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
  customOptions?: Record<string, unknown>;
  vault_refs?: Record<string, unknown>;
  plannedGlobalAssets?: PlannedGlobalAssetsBlock;
  scenes?: PlanBeat[];
  beats?: PlanBeat[];
  rawDoc?: Record<string, unknown>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

function normalizeStrategy(rawStrategy: unknown): PlanStrategy | undefined {
  if (!rawStrategy || typeof rawStrategy !== 'object') return undefined;
  const s = rawStrategy as Record<string, unknown>;
  const personaMap: Record<string, string> = {
    revendedor_iniciante: 'Revendedor Iniciante',
    revendedor_profissional: 'Revendedor Profissional',
    lojista: 'Lojista',
  };
  const funnelMap: Record<string, string> = {
    topo_descoberta: 'Topo',
    topo: 'Topo',
    meio_consideracao: 'Meio',
    meio: 'Meio',
    fundo_conversao: 'Fundo',
    fundo: 'Fundo',
  };
  const rawPersona = String(s.persona || '');
  const rawFunnel = String(s.funnel_stage || '');
  return {
    pillar: s.pillar ? String(s.pillar) : undefined,
    persona: personaMap[rawPersona.toLowerCase()] || rawPersona || undefined,
    funnel_stage: funnelMap[rawFunnel.toLowerCase()] || rawFunnel || undefined,
  };
}

function normalizeProductionConfig(raw: Record<string, unknown>): PlanProductionConfig | undefined {
  const pc = (raw.production_config as Record<string, unknown> | undefined) || {};
  const vid = (raw.video as Record<string, unknown> | undefined) || {};
  const vis = (raw.visual as Record<string, unknown> | undefined) || {};
  const vox = (raw.voice as Record<string, unknown> | undefined) || {};
  const aud = (raw.audio as Record<string, unknown> | undefined) || {};

  const hasAny =
    Object.keys(pc).length > 0 ||
    Object.keys(vid).length > 0 ||
    Object.keys(vis).length > 0 ||
    Object.keys(vox).length > 0 ||
    Object.keys(aud).length > 0;
  if (!hasAny) return undefined;

  const parseDur = (val: unknown): number | undefined => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const m = val.match(/\d+/);
      if (m) return Number(m[0]);
    }
    return undefined;
  };

  const parseAspect = (val: unknown): string | undefined => {
    const s = String(val || '');
    if (s.includes('16:9')) return '16:9';
    if (s.includes('4:5')) return '4:5';
    if (s.includes('1:1')) return '1:1';
    if (s.includes('9:16')) return '9:16';
    return s || undefined;
  };

  const rawPcNarration = (pc.narration as Record<string, unknown> | undefined) || {};
  const rawPcAudio = (pc.audio as Record<string, unknown> | undefined) || {};

  const rawSceneDur = parseDur(pc.scene_duration_sec ?? raw.scene_duration_sec ?? raw.sceneDurationSec);
  const sceneDurClamped =
    typeof rawSceneDur === 'number' && !Number.isNaN(rawSceneDur)
      ? Math.min(10, Math.max(1, rawSceneDur))
      : 5;

  return {
    ...(pc as PlanProductionConfig),
    duration_sec: parseDur(pc.duration_sec ?? vid.duration),
    aspect_ratio: parseAspect(pc.aspect_ratio ?? vid.format),
    fps: parseDur(pc.fps ?? vid.fps),
    scene_duration_sec: sceneDurClamped,
    pace: (pc.pace as string) || (vid.pace as string) || 'dynamic_1s_microcuts',
    narration: {
      ...rawPcNarration,
      voice: (rawPcNarration.voice as string) || (vox.voice as string) || undefined,
      rate: (rawPcNarration.rate as string) || (vox.speed as string) || '+0%',
      tone: (rawPcNarration.tone as string) || (vox.tone as string) || undefined,
    },
    audio: {
      ...rawPcAudio,
      bgm_track_id: (rawPcAudio.bgm_track_id as string) || (aud.bgm_track_id as string) || undefined,
      sfx_profile: (rawPcAudio.sfx_profile as string) || (aud.sfx as string) || undefined,
    },
  };
}

function normalizePlanDoc(
  id: string,
  uid: string,
  brandId: string,
  sourceCollection: 'plans' | 'scheduled_jobs',
  raw: Record<string, unknown>
): PlannedJobRecord {
  const meta = (raw.meta as Record<string, unknown> | undefined) || {};
  const brief = (raw.brief as Record<string, unknown> | undefined) || {};
  const vis = (raw.visual as Record<string, unknown> | undefined) || {};

  const statusRaw = String(raw.status || meta.status || 'ready').toLowerCase();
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

  const resolvedScenes = Array.isArray(raw.scenes)
    ? (raw.scenes as PlanBeat[])
    : Array.isArray(raw.beats)
      ? (raw.beats as PlanBeat[])
      : undefined;

  const resolvedVisualMode =
    raw.visualGenerationMode === 'generative' ||
    (raw.production_config as Record<string, unknown> | undefined)?.visual_generation_mode === 'generative'
      ? 'generative'
      : raw.visualGenerationMode === 'code' ||
          (raw.production_config as Record<string, unknown> | undefined)?.visual_generation_mode === 'code'
        ? 'code'
        : undefined;

  return {
    id,
    uid,
    brandId: String(raw.brandId || raw.brand_id || meta.brand_id || brandId),
    styleId: String(raw.styleId || raw.style_id || vis.style_id || 'automatico'),
    modelId: (raw.modelId || raw.model_id) ? String(raw.modelId || raw.model_id) : undefined,
    visualGenerationMode: resolvedVisualMode,
    captionThemeId: typeof raw.captionThemeId === 'string' ? (raw.captionThemeId as CaptionThemeId) : undefined,
    narrativeFormat: typeof raw.narrativeFormat === 'string' ? (raw.narrativeFormat as VideoNarrativeFormat) : undefined,
    typography: typeof raw.typography === 'string' ? raw.typography : undefined,
    userLockedFields: Array.isArray(raw.userLockedFields)
      ? raw.userLockedFields.map(String)
      : undefined,
    scaleBlueprintId: typeof raw.scaleBlueprintId === 'string' ? raw.scaleBlueprintId : undefined,
    batchId: typeof raw.batchId === 'string' ? raw.batchId : undefined,
    generationStatus: typeof raw.generationStatus === 'string' ? raw.generationStatus : undefined,
    generationLogs: Array.isArray(raw.generationLogs)
      ? (raw.generationLogs as PlannedJobRecord['generationLogs'])
      : undefined,
    selectedEffectIds: Array.isArray(raw.selectedEffectIds || raw.effect_ids)
      ? ((raw.selectedEffectIds || raw.effect_ids) as unknown[]).map((x) => String(x)).filter(Boolean)
      : undefined,
    title: String(raw.title || raw.name || raw.topic || brief.topic || `Plano ${id.slice(0, 6)}`),
    idea: String(
      (typeof raw.idea === 'string' ? raw.idea : '') ||
        brief.copy ||
        (typeof raw.briefing === 'string' ? raw.briefing : '') ||
        raw.description ||
        raw.hook ||
        raw.script ||
        (typeof raw.prompt === 'string' ? raw.prompt : '') ||
        ''
    ),
    fullNarration: typeof raw.fullNarration === 'string' ? raw.fullNarration : undefined,
    generatedPrompt: String(
      raw.generatedPrompt || raw.promptText || (typeof raw.prompt === 'string' ? raw.prompt : '') || ''
    ),
    priority: (raw.priority as JobPriority) || 'normal',
    order: typeof raw.order === 'number' ? raw.order : 0,
    status,
    renderJobId: raw.renderJobId ? String(raw.renderJobId) : undefined,
    sourceCollection,
    scheduledFor: (raw.scheduledFor || meta.scheduled_for) ? String(raw.scheduledFor || meta.scheduled_for) : undefined,
    outputFilename: (raw.outputFilename || meta.output_filename) ? String(raw.outputFilename || meta.output_filename) : undefined,
    strategy: normalizeStrategy(raw.strategy),
    briefing:
      raw.briefing && typeof raw.briefing === 'object'
        ? (raw.briefing as Partial<PlanningBriefingSchema>)
        : undefined,
    visual:
      raw.visual && typeof raw.visual === 'object'
        ? (raw.visual as Partial<PlanningVisualSchema>)
        : undefined,
    production:
      raw.production && typeof raw.production === 'object'
        ? (raw.production as Partial<PlanningProductionSchema>)
        : undefined,
    delivery:
      raw.delivery && typeof raw.delivery === 'object'
        ? (raw.delivery as Partial<PlanningDeliverySchema>)
        : undefined,
    socialPublication:
      raw.socialPublication && typeof raw.socialPublication === 'object'
        ? (raw.socialPublication as SocialPublicationCopySchema)
        : undefined,
    durationSec: typeof raw.durationSec === 'number' ? raw.durationSec : undefined,
    sceneDurationSec: typeof raw.sceneDurationSec === 'number' ? raw.sceneDurationSec : undefined,
    aspectRatio: typeof raw.aspectRatio === 'string' ? raw.aspectRatio : undefined,
    fps: typeof raw.fps === 'number' ? raw.fps : undefined,
    production_config: normalizeProductionConfig(raw),
    preflight: (raw.preflight as PlanPreflight) || undefined,
    manifestAssets: Array.isArray(raw.manifestAssets)
      ? (raw.manifestAssets as JobManifestAsset[])
      : undefined,
    attachments: Array.isArray(raw.attachments)
      ? (raw.attachments as Array<{ url: string; mimeType?: string; filename?: string }>)
      : undefined,
    customOptions:
      raw.customOptions && typeof raw.customOptions === 'object'
        ? (raw.customOptions as Record<string, unknown>)
        : undefined,
    vault_refs: (raw.vault_refs as Record<string, unknown>) || undefined,
    plannedGlobalAssets:
      raw.plannedGlobalAssets && typeof raw.plannedGlobalAssets === 'object'
        ? (raw.plannedGlobalAssets as PlannedGlobalAssetsBlock)
        : undefined,
    scenes: resolvedScenes,
    beats: resolvedScenes,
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

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)).filter((item) => item !== undefined) as unknown as T;
  }
  if (val && typeof val === 'object' && Object.getPrototypeOf(val) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

export async function createPlannedJob(
  uid: string,
  input: Omit<PlannedJobRecord, 'id' | 'uid' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const cleanInput = stripUndefinedDeep(input) as Record<string, unknown>;
  const docRef = await addDoc(
    collection(db, 'users', uid, 'brands', input.brandId, 'plans'),
    {
      ...cleanInput,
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
  const cleanPartial = stripUndefinedDeep(partial) as Record<string, unknown>;
  await updateDoc(doc(db, 'users', uid, 'brands', brandId, sourceCollection, id), {
    ...cleanPartial,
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
