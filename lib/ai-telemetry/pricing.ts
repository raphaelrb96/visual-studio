import type {
  AiExecutionMode,
  AiMediaUsage,
  AiModelPricing,
  AiTokenUsage,
} from '@/types/ai';

export const DEFAULT_USD_TO_BRL = 5.85;
export const DEFAULT_BRL_VARIANCE_MARGIN = 0.3;

export function calculateAiCostUsd(params: {
  pricing?: AiModelPricing['pricing'];
  supportsFlex50PercentOff?: boolean;
  mode: AiExecutionMode;
  tokens: AiTokenUsage;
  media?: AiMediaUsage;
}): number {
  const { pricing, supportsFlex50PercentOff, mode, tokens, media } = params;
  if (!pricing) return 0;

  let tokenCost =
    (tokens.input / 1_000_000) * (pricing.inputPer1MUsd || 0) +
    (tokens.output / 1_000_000) * (pricing.outputPer1MUsd || 0) +
    (tokens.thinking / 1_000_000) * (pricing.thinkingPer1MUsd || pricing.outputPer1MUsd || 0) +
    (tokens.cached / 1_000_000) * (pricing.cachedInputPer1MUsd || 0);

  if ((mode === 'flex' || mode === 'batch') && supportsFlex50PercentOff) {
    tokenCost *= 0.5;
  }

  let mediaCost = 0;
  if (media) {
    const isMultimodalTokenBilled = tokens.output > 0 && (pricing.outputPer1MUsd || 0) > 0;
    if (media.imagesCount && !isMultimodalTokenBilled && pricing.imagePerUnitUsd) {
      mediaCost += media.imagesCount * pricing.imagePerUnitUsd;
    }
    if (media.videoSeconds && pricing.videoPerSecondUsd) {
      mediaCost += media.videoSeconds * pricing.videoPerSecondUsd;
    }
    if (media.searchQueriesCount && pricing.searchPerQueryUsd) {
      mediaCost += media.searchQueriesCount * pricing.searchPerQueryUsd;
    }
  }

  return Number((tokenCost + mediaCost).toFixed(6));
}

export function getBrlCostRange(
  costUsd: number,
  exchangeRateBrl = DEFAULT_USD_TO_BRL,
  margin = DEFAULT_BRL_VARIANCE_MARGIN
): { min: number; base: number; max: number } {
  const base = Number((costUsd * exchangeRateBrl).toFixed(4));
  const min = Number((base * (1 - margin)).toFixed(4));
  const max = Number((base * (1 + margin)).toFixed(4));
  return { min, base, max };
}
