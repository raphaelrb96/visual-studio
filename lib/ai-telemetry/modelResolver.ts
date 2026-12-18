import { adminDb } from '@/app/lib/firebase-admin';
import type {
  AiIntegrationsConfig,
  AiModelPricing,
  AiProvider,
  AiWorkTopic,
} from '@/types/ai';
import { AI_PRICING_CATALOG_COLLECTION } from './logger';

export async function fetchAiIntegrationsConfig(): Promise<AiIntegrationsConfig> {
  const snap = await adminDb.collection('settings').doc('integrations').get();
  if (!snap.exists) return {};
  return snap.data() as AiIntegrationsConfig;
}

export function resolveDefaultAiModel(
  config: AiIntegrationsConfig,
  provider: AiProvider,
  workArea: AiWorkTopic,
  fallbackModel: string
): string {
  return config.defaultModels?.[provider]?.[workArea] || fallbackModel;
}

export async function fetchCatalogModelsForWorkType(
  provider: AiProvider,
  workType: AiWorkTopic
): Promise<AiModelPricing[]> {
  const snap = await adminDb
    .collection(AI_PRICING_CATALOG_COLLECTION)
    .where('provider', '==', provider)
    .where('isActive', '==', true)
    .get();

  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<AiModelPricing, 'id'>) }))
    .filter(
      (m) =>
        m.workTopic === workType ||
        (Array.isArray(m.generatableTypes) && m.generatableTypes.includes(workType))
    );
}
