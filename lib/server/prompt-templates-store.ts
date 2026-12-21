import { adminDb } from '@/app/lib/firebase-admin';
import type {
  PromptTemplateOverride,
  UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';

export const PROMPT_TEMPLATES_COLLECTION = 'prompt_templates';

let cache: { map: Map<UniversalPromptKind, PromptTemplateOverride>; expiresAt: number } | null = null;
const TTL_MS = 30_000;

export function invalidatePromptTemplatesCache(): void {
  cache = null;
}

export async function getAllPromptTemplateOverrides(
  forceRefresh = false
): Promise<Map<UniversalPromptKind, PromptTemplateOverride>> {
  const now = Date.now();
  if (!forceRefresh && cache && cache.expiresAt > now) {
    return cache.map;
  }

  const map = new Map<UniversalPromptKind, PromptTemplateOverride>();
  try {
    const snap = await adminDb.collection(PROMPT_TEMPLATES_COLLECTION).get();
    for (const d of snap.docs) {
      const data = d.data() as Partial<PromptTemplateOverride>;
      map.set(d.id as UniversalPromptKind, {
        kind: d.id as UniversalPromptKind,
        systemPreamble: data.systemPreamble,
        extraInstructions: data.extraInstructions,
        negativeRules: data.negativeRules,
        enabledTopics: Array.isArray(data.enabledTopics) ? data.enabledTopics : undefined,
        topicOverrides:
          data.topicOverrides && typeof data.topicOverrides === 'object'
            ? (data.topicOverrides as Record<string, string>)
            : undefined,
        updatedAtIso: data.updatedAtIso,
        updatedByAdminUid: data.updatedByAdminUid,
      });
    }
  } catch (err) {
    console.warn('[prompt-templates-store] Failed to load overrides:', err);
  }

  cache = { map, expiresAt: now + TTL_MS };
  return map;
}

export async function getPromptTemplateOverride(
  kind: UniversalPromptKind,
  forceRefresh = false
): Promise<PromptTemplateOverride | null> {
  const map = await getAllPromptTemplateOverrides(forceRefresh);
  return map.get(kind) || null;
}
