import type { AiActivityCategory, AiProvider, AiUsageLog } from '@/types/ai';

export interface AiAnalyticsGroup {
  calls: number;
  costUsd: number;
  costBrl: number;
  tokens: number;
}

export interface AiFinOpsMetrics {
  totalGpuSeconds: number;
  effectiveGpuSeconds: number;
  totalGpuCostUsd: number;
  totalGpuCostBrl: number;
  byWorkerService: Record<
    string,
    {
      calls: number;
      gpuSeconds: number;
      effectiveGpuSeconds: number;
      costUsd: number;
      costBrl: number;
    }
  >;
  byWorkerStage: Record<string, { calls: number; gpuSeconds: number; costUsd: number }>;
  mediaCacheHits: number;
  mediaCacheRequests: number;
  mediaCacheHitRatePct: number;
  totalPromptTokens: number;
  totalPrefixCachedTokens: number;
  prefixCacheHitRatePct: number;
  videoJobsCount: number;
  avgCostPerVideoUsd: number;
  avgCostPerVideoBrl: number;
}

export interface AiAnalyticsResult {
  totalCalls: number;
  successCalls: number;
  errorCalls: number;
  successRate: number;
  totalCostUsd: number;
  totalCostBrl: number;
  avgCostUsd: number;
  avgCostBrl: number;
  totalTokens: number;
  avgLatencyMs: number;
  byCategory: Partial<Record<AiActivityCategory, AiAnalyticsGroup>>;
  byProvider: Partial<Record<AiProvider, AiAnalyticsGroup>>;
  byDay: Array<{
    date: string;
    calls: number;
    costUsd: number;
    costBrl: number;
    tokens: number;
  }>;
  byMonth: Array<{
    month: string;
    calls: number;
    costUsd: number;
    costBrl: number;
    avgCostBrl: number;
  }>;
  finops: AiFinOpsMetrics;
}

export function computeAiAnalytics(logs: AiUsageLog[]): AiAnalyticsResult {
  let successCalls = 0;
  let errorCalls = 0;
  let totalCostUsd = 0;
  let totalCostBrl = 0;
  let totalTokens = 0;
  let totalLatency = 0;

  let totalGpuSeconds = 0;
  let effectiveGpuSeconds = 0;
  let totalGpuCostUsd = 0;
  let totalGpuCostBrl = 0;
  let mediaCacheHits = 0;
  let mediaCacheRequests = 0;
  let totalPromptTokens = 0;
  let totalPrefixCachedTokens = 0;
  let videoJobsCount = 0;
  let videoJobsCostUsd = 0;
  let videoJobsCostBrl = 0;
  const correlatedVideoJobs = new Map<string, { costUsd: number; costBrl: number }>();

  const byCategory: Partial<Record<AiActivityCategory, AiAnalyticsGroup>> = {};
  const byProvider: Partial<Record<AiProvider, AiAnalyticsGroup>> = {};
  const byWorkerService: AiFinOpsMetrics['byWorkerService'] = {};
  const byWorkerStage: AiFinOpsMetrics['byWorkerStage'] = {};
  const dayMap = new Map<string, { calls: number; costUsd: number; costBrl: number; tokens: number }>();
  const monthMap = new Map<string, { calls: number; costUsd: number; costBrl: number }>();

  for (const log of logs) {
    if (log.status === 'success') successCalls++;
    else errorCalls++;

    const usd = log.costUsd || 0;
    const brl = log.costBrl || 0;
    const tokens = log.tokens?.total || 0;
    const promptTok = log.tokens?.input || 0;
    const cachedTok = Math.max(log.tokens?.cached || 0, log.gpu?.prefixCachedTokens || 0);

    totalCostUsd += usd;
    totalCostBrl += brl;
    totalTokens += tokens;
    totalLatency += log.latencyMs || 0;
    totalPromptTokens += promptTok;
    totalPrefixCachedTokens += cachedTok;

    const summaryStr = String(log.outputSummary || '');
    const corrMatch = summaryStr.match(/\b(?:jobId|planId)=([A-Za-z0-9_-]+)/);
    const payloadJobId =
      typeof log.inputPayload?.jobId === 'string' && log.inputPayload.jobId.trim()
        ? log.inputPayload.jobId.trim()
        : null;
    const correlationId = corrMatch?.[1] || payloadJobId;
    if (correlationId && log.status === 'success') {
      const prevJob = correlatedVideoJobs.get(correlationId) || { costUsd: 0, costBrl: 0 };
      prevJob.costUsd += usd;
      prevJob.costBrl += brl;
      correlatedVideoJobs.set(correlationId, prevJob);
    } else if (log.category === 'video' && log.status === 'success') {
      videoJobsCount += 1;
      videoJobsCostUsd += usd;
      videoJobsCostBrl += brl;
    }

    if (log.gpu) {
      const rawSec = Number(log.gpu.gpuSeconds || 0);
      const effSec = rawSec / Math.max(1, Number(log.gpu.concurrencyFactor || 1));
      totalGpuSeconds += rawSec;
      effectiveGpuSeconds += effSec;
      totalGpuCostUsd += usd;
      totalGpuCostBrl += brl;

      const svc =
        log.gpu.workerService ||
        (log.gpu.workerStage === 'llm_planning' || log.gpu.workerStage === 'llm_enrichment'
          ? 'ai-llm-worker'
          : 'ai-media-worker');
      const svcGroup = byWorkerService[svc] || {
        calls: 0,
        gpuSeconds: 0,
        effectiveGpuSeconds: 0,
        costUsd: 0,
        costBrl: 0,
      };
      svcGroup.calls += 1;
      svcGroup.gpuSeconds = Number((svcGroup.gpuSeconds + rawSec).toFixed(3));
      svcGroup.effectiveGpuSeconds = Number((svcGroup.effectiveGpuSeconds + effSec).toFixed(3));
      svcGroup.costUsd = Number((svcGroup.costUsd + usd).toFixed(6));
      svcGroup.costBrl = Number((svcGroup.costBrl + brl).toFixed(4));
      byWorkerService[svc] = svcGroup;

      const stg = log.gpu.workerStage || 'other';
      const stgGroup = byWorkerStage[stg] || { calls: 0, gpuSeconds: 0, costUsd: 0 };
      stgGroup.calls += 1;
      stgGroup.gpuSeconds = Number((stgGroup.gpuSeconds + rawSec).toFixed(3));
      stgGroup.costUsd = Number((stgGroup.costUsd + usd).toFixed(6));
      byWorkerStage[stg] = stgGroup;

      const isCacheFlag = typeof log.gpu.cacheHit === 'boolean';
      const isSummaryHit = String(log.outputSummary || '').startsWith('cache_hit:');
      if (isCacheFlag || isSummaryHit) {
        mediaCacheRequests += 1;
        if (log.gpu.cacheHit === true || isSummaryHit) {
          mediaCacheHits += 1;
        }
      }
    }

    const cat = byCategory[log.category] || { calls: 0, costUsd: 0, costBrl: 0, tokens: 0 };
    cat.calls += 1;
    cat.costUsd += usd;
    cat.costBrl += brl;
    cat.tokens += tokens;
    byCategory[log.category] = cat;

    const prov = byProvider[log.provider] || { calls: 0, costUsd: 0, costBrl: 0, tokens: 0 };
    prov.calls += 1;
    prov.costUsd += usd;
    prov.costBrl += brl;
    prov.tokens += tokens;
    byProvider[log.provider] = prov;

    const day = (log.timestampIso || '').slice(0, 10);
    if (day) {
      const d = dayMap.get(day) || { calls: 0, costUsd: 0, costBrl: 0, tokens: 0 };
      d.calls += 1;
      d.costUsd += usd;
      d.costBrl += brl;
      d.tokens += tokens;
      dayMap.set(day, d);

      const month = day.slice(0, 7);
      const m = monthMap.get(month) || { calls: 0, costUsd: 0, costBrl: 0 };
      m.calls += 1;
      m.costUsd += usd;
      m.costBrl += brl;
      monthMap.set(month, m);
    }
  }

  const totalCalls = logs.length;
  const byDay = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, ...v }));

  const byMonth = Array.from(monthMap.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, v]) => ({
      month,
      ...v,
      avgCostBrl: v.calls > 0 ? v.costBrl / v.calls : 0,
    }));

  for (const jobCost of correlatedVideoJobs.values()) {
    videoJobsCount += 1;
    videoJobsCostUsd += jobCost.costUsd;
    videoJobsCostBrl += jobCost.costBrl;
  }

  return {
    totalCalls,
    successCalls,
    errorCalls,
    successRate: totalCalls > 0 ? (successCalls / totalCalls) * 100 : 100,
    totalCostUsd,
    totalCostBrl,
    avgCostUsd: totalCalls > 0 ? totalCostUsd / totalCalls : 0,
    avgCostBrl: totalCalls > 0 ? totalCostBrl / totalCalls : 0,
    totalTokens,
    avgLatencyMs: totalCalls > 0 ? Math.round(totalLatency / totalCalls) : 0,
    byCategory,
    byProvider,
    byDay,
    byMonth,
    finops: {
      totalGpuSeconds: Number(totalGpuSeconds.toFixed(3)),
      effectiveGpuSeconds: Number(effectiveGpuSeconds.toFixed(3)),
      totalGpuCostUsd: Number(totalGpuCostUsd.toFixed(6)),
      totalGpuCostBrl: Number(totalGpuCostBrl.toFixed(4)),
      byWorkerService,
      byWorkerStage,
      mediaCacheHits,
      mediaCacheRequests,
      mediaCacheHitRatePct:
        mediaCacheRequests > 0 ? Number(((mediaCacheHits / mediaCacheRequests) * 100).toFixed(2)) : 0,
      totalPromptTokens,
      totalPrefixCachedTokens,
      prefixCacheHitRatePct:
        totalPromptTokens > 0
          ? Number(((totalPrefixCachedTokens / totalPromptTokens) * 100).toFixed(2))
          : 0,
      videoJobsCount,
      avgCostPerVideoUsd:
        videoJobsCount > 0 ? Number((videoJobsCostUsd / videoJobsCount).toFixed(6)) : 0,
      avgCostPerVideoBrl:
        videoJobsCount > 0 ? Number((videoJobsCostBrl / videoJobsCount).toFixed(4)) : 0,
    },
  };
}
