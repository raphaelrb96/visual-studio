import type {
  AiExecutionMode,
  AiGpuUsage,
  AiMediaUsage,
  AiModelPricing,
  AiTokenUsage,
} from '@/types/ai';

export const DEFAULT_USD_TO_BRL = 5.85;
export const DEFAULT_BRL_VARIANCE_MARGIN = 0.3;

// Cloud Run GPU NVIDIA L4 (~$0.80/hora -> ~$0.000222/segundo) · Servidor próprio Dell Ubuntu = $0
export const GPU_USD_PER_SECOND: Record<string, number> = {
  'nvidia-l4': 0.000222,
  'nvidia-a100': 0.000833,
  'ubuntu-selfhosted': 0,
  'nvidia-mx150-local': 0,
  'self-hosted-cpu': 0,
};

export function calculateAiCostUsd(params: {
  pricing?: AiModelPricing['pricing'];
  supportsFlex50PercentOff?: boolean;
  mode: AiExecutionMode;
  tokens: AiTokenUsage;
  media?: AiMediaUsage;
  gpu?: AiGpuUsage;
}): number {
  const { pricing, supportsFlex50PercentOff, mode, tokens, media, gpu } = params;

  let gpuCost = 0;
  if (gpu && gpu.gpuSeconds > 0) {
    const rate = GPU_USD_PER_SECOND[gpu.gpuModel] ?? GPU_USD_PER_SECOND['nvidia-l4'];
    const effectiveSeconds = gpu.gpuSeconds / Math.max(1, Number(gpu.concurrencyFactor || 1));
    gpuCost = effectiveSeconds * rate;
  }

  if (!pricing) return Number(gpuCost.toFixed(6));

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

  return Number((tokenCost + mediaCost + gpuCost).toFixed(6));
}

export function estimateBaselineFp16CostUsd(params: {
  gpuSeconds?: number;
  concurrencyFactor?: number;
}): number {
  const sec = Number(params.gpuSeconds || 0);
  if (sec <= 0) return 0;
  // Baseline FP16 sem batching/vLLM era ~3.5x mais lento
  return Number((sec * 3.5 * GPU_USD_PER_SECOND['nvidia-l4']).toFixed(6));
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
