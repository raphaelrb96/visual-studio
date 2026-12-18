import type { AiActivityCategory, AiProvider, AiUsageLog } from '@/types/ai';

export interface AiAnalyticsGroup {
  calls: number;
  costUsd: number;
  costBrl: number;
  tokens: number;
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
}

export function computeAiAnalytics(logs: AiUsageLog[]): AiAnalyticsResult {
  let successCalls = 0;
  let errorCalls = 0;
  let totalCostUsd = 0;
  let totalCostBrl = 0;
  let totalTokens = 0;
  let totalLatency = 0;

  const byCategory: Partial<Record<AiActivityCategory, AiAnalyticsGroup>> = {};
  const byProvider: Partial<Record<AiProvider, AiAnalyticsGroup>> = {};
  const dayMap = new Map<string, { calls: number; costUsd: number; costBrl: number; tokens: number }>();
  const monthMap = new Map<string, { calls: number; costUsd: number; costBrl: number }>();

  for (const log of logs) {
    if (log.status === 'success') successCalls++;
    else errorCalls++;

    const usd = log.costUsd || 0;
    const brl = log.costBrl || 0;
    const tokens = log.tokens?.total || 0;

    totalCostUsd += usd;
    totalCostBrl += brl;
    totalTokens += tokens;
    totalLatency += log.latencyMs || 0;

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
  };
}
