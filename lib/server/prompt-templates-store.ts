import { adminDb } from '@/app/lib/firebase-admin';
import type {
  GlobalSkillOverride,
  PlatformCustomTopic,
  PromptTemplateOverride,
  UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';

export const PROMPT_TEMPLATES_COLLECTION = 'prompt_templates';
export const GLOBAL_TOPICS_DOC_ID = '_global_topics';
export const GLOBAL_SKILLS_DOC_ID = '_global_skills';

let cache: {
  map: Map<UniversalPromptKind, PromptTemplateOverride>;
  globalTopicOverrides: Record<string, string>;
  customTopics: PlatformCustomTopic[];
  globalSkillOverrides: Record<string, GlobalSkillOverride>;
  expiresAt: number;
} | null = null;
const TTL_MS = 30_000;

export function invalidatePromptTemplatesCache(): void {
  cache = null;
}

export async function getGlobalTopicOverrides(
  forceRefresh = false
): Promise<Record<string, string>> {
  await getAllPromptTemplateOverrides(forceRefresh);
  return cache?.globalTopicOverrides || {};
}

export async function getPlatformCustomTopics(
  forceRefresh = false
): Promise<PlatformCustomTopic[]> {
  await getAllPromptTemplateOverrides(forceRefresh);
  return cache?.customTopics || [];
}

export async function getGlobalSkillOverrides(
  forceRefresh = false
): Promise<Record<string, GlobalSkillOverride>> {
  await getAllPromptTemplateOverrides(forceRefresh);
  return cache?.globalSkillOverrides || {};
}

export async function getAllPromptTemplateOverrides(
  forceRefresh = false
): Promise<Map<UniversalPromptKind, PromptTemplateOverride>> {
  const now = Date.now();
  if (!forceRefresh && cache && cache.expiresAt > now) {
    return cache.map;
  }

  const map = new Map<UniversalPromptKind, PromptTemplateOverride>();
  let globalTopicOverrides: Record<string, string> = {};
  let customTopics: PlatformCustomTopic[] = [];
  let globalSkillOverrides: Record<string, GlobalSkillOverride> = {};

  try {
    const snap = await adminDb.collection(PROMPT_TEMPLATES_COLLECTION).get();
    for (const d of snap.docs) {
      if (d.id === GLOBAL_TOPICS_DOC_ID) {
        const gData = d.data() || {};
        if (gData.topicOverrides && typeof gData.topicOverrides === 'object') {
          globalTopicOverrides = gData.topicOverrides as Record<string, string>;
        }
        if (Array.isArray(gData.customTopics)) {
          customTopics = (gData.customTopics as PlatformCustomTopic[]).filter(
            (t) => Boolean(t && t.id && t.label)
          );
        }
        continue;
      }
      if (d.id === GLOBAL_SKILLS_DOC_ID) {
        const sData = d.data() || {};
        if (sData.skillOverrides && typeof sData.skillOverrides === 'object') {
          globalSkillOverrides = sData.skillOverrides as Record<string, GlobalSkillOverride>;
        }
        continue;
      }
      const data = d.data() as Partial<PromptTemplateOverride>;
      map.set(d.id as UniversalPromptKind, {
        kind: d.id as UniversalPromptKind,
        systemPreamble: data.systemPreamble,
        extraInstructions: data.extraInstructions,
        negativeRules: data.negativeRules,
        enabledTopics: Array.isArray(data.enabledTopics) ? data.enabledTopics : undefined,
        enabledSkills: Array.isArray(data.enabledSkills) ? data.enabledSkills : undefined,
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

  // Garante que o conteúdo dos tópicos customizados também esteja acessível via globalTopicOverrides
  const mergedGlobalTopics: Record<string, string> = { ...globalTopicOverrides };
  for (const ct of customTopics) {
    if (ct.id && ct.content && !mergedGlobalTopics[ct.id]) {
      mergedGlobalTopics[ct.id] = ct.content;
    }
  }

  cache = {
    map,
    globalTopicOverrides: mergedGlobalTopics,
    customTopics,
    globalSkillOverrides,
    expiresAt: now + TTL_MS,
  };
  return map;
}

export async function getPromptTemplateOverride(
  kind: UniversalPromptKind,
  forceRefresh = false
): Promise<PromptTemplateOverride | null> {
  const map = await getAllPromptTemplateOverrides(forceRefresh);
  const globalTopics = cache?.globalTopicOverrides || {};
  const specific = map.get(kind) || null;
  if (!specific && Object.keys(globalTopics).length === 0) return null;
  return {
    kind,
    ...(specific || {}),
    topicOverrides: {
      ...(specific?.topicOverrides || {}),
      ...globalTopics,
    },
  };
}
