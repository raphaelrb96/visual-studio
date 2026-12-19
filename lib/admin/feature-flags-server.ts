import { adminDb } from '@/app/lib/firebase-admin';

export interface PlatformFeatureFlags {
  enableCloudAiPlan: boolean;
  enableAutoEffectExtract: boolean;
  enableAiAssetGeneration: boolean;
  enablePolymorphicSlots: boolean;
  enablePublicSignups: boolean;
  enableRenderQueueDispatch: boolean;
  maintenanceMode: boolean;
  [key: string]: boolean | unknown;
}

export const DEFAULT_PLATFORM_FEATURE_FLAGS: PlatformFeatureFlags = {
  enableCloudAiPlan: true,
  enableAutoEffectExtract: true,
  enableAiAssetGeneration: true,
  enablePolymorphicSlots: true,
  enablePublicSignups: true,
  enableRenderQueueDispatch: true,
  maintenanceMode: false,
};

export const OFFICIAL_FLAGS_DOC = 'platform_config/feature_flags';
export const LEGACY_FLAGS_DOC = 'settings/feature_flags';

let flagsCache: { data: PlatformFeatureFlags; expiresAt: number } | null = null;
const CACHE_TTL_MS = 30_000;

export function invalidateFeatureFlagsCache(): void {
  flagsCache = null;
}

export async function getPlatformFeatureFlags(forceRefresh = false): Promise<PlatformFeatureFlags> {
  const now = Date.now();
  if (!forceRefresh && flagsCache && flagsCache.expiresAt > now) {
    return flagsCache.data;
  }

  try {
    const [officialSnap, legacySnap] = await Promise.all([
      adminDb.doc(OFFICIAL_FLAGS_DOC).get(),
      adminDb.doc(LEGACY_FLAGS_DOC).get(),
    ]);

    const legacyData = legacySnap.exists ? (legacySnap.data() || {}) : {};
    const officialData = officialSnap.exists ? (officialSnap.data() || {}) : {};

    // Remove obsolete keys
    const merged: Record<string, unknown> = {
      ...DEFAULT_PLATFORM_FEATURE_FLAGS,
      ...legacyData,
      ...officialData,
    };
    delete merged.SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS;

    const result = merged as PlatformFeatureFlags;
    flagsCache = { data: result, expiresAt: now + CACHE_TTL_MS };
    return result;
  } catch {
    return { ...DEFAULT_PLATFORM_FEATURE_FLAGS };
  }
}
