import type { AiProviderProfile } from '@/types/ai';

export interface UnifiedPlanGenerateInput {
  uid: string;
  brandId: string;
  planId?: string;
  sourceCollection?: 'plans' | 'scheduled_jobs';
  title: string;
  idea: string;
  promptText?: string;
  objective?: string;
  durationSec?: number;
  sceneDurationSec?: number;
  minScenes?: number;
  aspectRatio?: string;
  fps?: number;
  styleId?: string;
  modelId?: string;
  selectedEffectIds?: string[];
  narrationTone?: string;
  bgmType?: string;
  includeBgm?: boolean;
  providerProfile?: AiProviderProfile;
  llmModel?: string;
  isAdmin?: boolean;
  onlyScenes?: boolean;
  fullNarration?: string;
  storyboardStrategy?: string;
  streamProgress?: boolean;
  attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
  testConfig?: { count: number; pillars: string[] };
}

/**
 * Detecta duração explícita mencionada no texto do usuário (ex.: "90 segundos", "2 minutos", "120s", "5 min").
 * Retorna fallbackSec se não encontrar uma duração válida (10s a 600s).
 */
export function detectDurationFromText(text: string, fallbackSec: number): number {
  const clean = String(text || '');
  const minMatch = clean.match(/\b(\d+(?:[.,]\d+)?)\s*(?:minuto|minutos|min|m)\b/i);
  if (minMatch) {
    const mins = parseFloat(minMatch[1].replace(',', '.'));
    if (mins >= 0.25 && mins <= 10) return Math.round(mins * 60);
  }
  const secMatch = clean.match(/\b(\d{2,3})\s*(?:segundo|segundos|seg|s)\b/i);
  if (secMatch) {
    const secs = parseInt(secMatch[1], 10);
    if (secs >= 10 && secs <= 600) return secs;
  }
  return fallbackSec;
}

/**
 * Helper único de frontend para montar o payload de /api/studio/plans/generate.
 * Garante 100% de consistência de duração, contagem de palavras e sceneDurationSec
 * entre o modal NewPlanAiDrawer, o editor /create e o PlanningWorkspaceView.
 */
export function buildUnifiedPlanGeneratePayload(input: UnifiedPlanGenerateInput) {
  const durationSec = Math.max(10, Number(input.durationSec) || 30);
  const sceneDurationSec = Math.max(2, Number(input.sceneDurationSec) || 5);
  const minWords = Math.max(15, Math.round(durationSec * 2.3));
  const maxWords = Math.max(25, Math.round(durationSec * 2.7));

  const durationRule = `Duração alvo obrigatória: ${durationSec}s (${minWords} a ${maxWords} palavras contínuas em fullNarration · cadência ${sceneDurationSec}s/cena).`;
  const promptText = input.promptText
    ? `${input.promptText}\n\n${durationRule}`
    : durationRule;

  return {
    uid: input.uid,
    brandId: input.brandId,
    planId: input.planId || undefined,
    sourceCollection: input.sourceCollection,
    promptText,
    title: input.title,
    idea: input.idea,
    objective: input.objective && input.objective !== 'automatico' ? input.objective : undefined,
    durationSec,
    sceneDurationSec,
    minScenes: input.minScenes,
    aspectRatio: input.aspectRatio || '9:16',
    fps: input.fps || 30,
    styleId: input.styleId && input.styleId !== 'automatico' ? input.styleId : undefined,
    modelId: input.modelId && input.modelId !== 'automatico' ? input.modelId : undefined,
    selectedEffectIds: input.selectedEffectIds,
    narrationTone:
      input.narrationTone && input.narrationTone !== 'automatico' ? input.narrationTone : undefined,
    bgmType: input.bgmType && input.bgmType !== 'automatico' ? input.bgmType : undefined,
    includeBgm: input.includeBgm ?? true,
    providerProfile: input.providerProfile || 'self_hosted_oss',
    llmModel: input.llmModel,
    isAdmin: Boolean(input.isAdmin),
    onlyScenes: Boolean(input.onlyScenes),
    fullNarration: input.fullNarration,
    storyboardStrategy: input.storyboardStrategy,
    streamProgress: Boolean(input.streamProgress),
    attachments: input.attachments,
    testConfig: input.testConfig,
  };
}
