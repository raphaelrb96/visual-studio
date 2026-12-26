import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AI_USAGE_LOGS_COLLECTION } from '@/lib/ai-telemetry/logger';

export const GPU_BUDGET_DOC = 'platform_config/finops_budget';

export interface GpuBudgetConfig {
  monthlyBudgetUsd: number;
  dailyBudgetUsd: number;
  alertThresholds: [number, number, number];
  autoDegradeOn100Pct: boolean;
}

export const DEFAULT_GPU_BUDGET_CONFIG: GpuBudgetConfig = {
  monthlyBudgetUsd: 150,
  dailyBudgetUsd: 15,
  alertThresholds: [70, 90, 100],
  autoDegradeOn100Pct: true,
};

export interface GpuBudgetStatus {
  level: 'normal' | 'warn_70' | 'warn_90' | 'exceeded_100';
  dailySpendUsd: number;
  monthlySpendUsd: number;
  dailyLimitUsd: number;
  monthlyLimitUsd: number;
  dailyPct: number;
  monthlyPct: number;
  blockHeavyGpu: boolean;
  checkedAtIso: string;
}

let budgetCache: { data: GpuBudgetStatus; expiresAt: number } | null = null;
const BUDGET_CACHE_TTL_MS = 60_000;

export function invalidateGpuBudgetCache(): void {
  budgetCache = null;
}

export function classifyGpuBudgetStatus(params: {
  dailySpendUsd: number;
  monthlySpendUsd: number;
  config: GpuBudgetConfig;
}): GpuBudgetStatus {
  const { dailySpendUsd, monthlySpendUsd, config } = params;
  const dailyLimit = Math.max(0.01, Number(config.dailyBudgetUsd || 15));
  const monthlyLimit = Math.max(0.01, Number(config.monthlyBudgetUsd || 150));
  const dailyPct = Number(((dailySpendUsd / dailyLimit) * 100).toFixed(2));
  const monthlyPct = Number(((monthlySpendUsd / monthlyLimit) * 100).toFixed(2));
  const maxPct = Math.max(dailyPct, monthlyPct);

  const [t70, t90, t100] = config.alertThresholds || [70, 90, 100];
  let level: GpuBudgetStatus['level'] = 'normal';
  if (maxPct >= t100) level = 'exceeded_100';
  else if (maxPct >= t90) level = 'warn_90';
  else if (maxPct >= t70) level = 'warn_70';

  return {
    level,
    dailySpendUsd: Number(dailySpendUsd.toFixed(6)),
    monthlySpendUsd: Number(monthlySpendUsd.toFixed(6)),
    dailyLimitUsd: dailyLimit,
    monthlyLimitUsd: monthlyLimit,
    dailyPct,
    monthlyPct,
    blockHeavyGpu: level === 'exceeded_100' && Boolean(config.autoDegradeOn100Pct),
    checkedAtIso: new Date().toISOString(),
  };
}

export async function checkGpuBudgetAlert(opts?: {
  forceRefresh?: boolean;
}): Promise<GpuBudgetStatus> {
  const now = Date.now();
  if (!opts?.forceRefresh && budgetCache && budgetCache.expiresAt > now) {
    return budgetCache.data;
  }

  let config: GpuBudgetConfig = { ...DEFAULT_GPU_BUDGET_CONFIG };
  try {
    if (typeof adminDb?.doc === 'function') {
      const cfgSnap = await adminDb.doc(GPU_BUDGET_DOC).get();
      if (cfgSnap.exists) {
        const raw = cfgSnap.data() || {};
        config = {
          monthlyBudgetUsd: Number(raw.monthlyBudgetUsd ?? DEFAULT_GPU_BUDGET_CONFIG.monthlyBudgetUsd),
          dailyBudgetUsd: Number(raw.dailyBudgetUsd ?? DEFAULT_GPU_BUDGET_CONFIG.dailyBudgetUsd),
          alertThresholds: Array.isArray(raw.alertThresholds) && raw.alertThresholds.length === 3
            ? [Number(raw.alertThresholds[0]), Number(raw.alertThresholds[1]), Number(raw.alertThresholds[2])]
            : DEFAULT_GPU_BUDGET_CONFIG.alertThresholds,
          autoDegradeOn100Pct: raw.autoDegradeOn100Pct !== false,
        };
      }
    }
  } catch {
    // fail-open with default config
  }

  let dailySpendUsd = 0;
  let monthlySpendUsd = 0;

  try {
    const nowDate = new Date();
    const monthStartIso = `${nowDate.toISOString().slice(0, 7)}-01T00:00:00.000Z`;
    const dayPrefix = nowDate.toISOString().slice(0, 10);

    if (typeof adminDb?.collection === 'function') {
      const snap = await adminDb
        .collection(AI_USAGE_LOGS_COLLECTION)
        .where('timestampIso', '>=', monthStartIso)
        .limit(2000)
        .get();

      for (const doc of snap.docs || []) {
        const d = (doc.data() || {}) as {
          provider?: string;
          costUsd?: number;
          timestampIso?: string;
        };
        if (d.provider !== 'self_hosted_oss') continue;
        const usd = Number(d.costUsd || 0);
        monthlySpendUsd += usd;
        if (String(d.timestampIso || '').startsWith(dayPrefix)) {
          dailySpendUsd += usd;
        }
      }
    }
  } catch {
    // fail-open so transient Firestore errors never block production
  }

  const status = classifyGpuBudgetStatus({ dailySpendUsd, monthlySpendUsd, config });
  budgetCache = { data: status, expiresAt: now + BUDGET_CACHE_TTL_MS };

  // Record alert flag in Firestore best-effort when threshold crossed
  if (status.level !== 'normal' && typeof adminDb?.doc === 'function') {
    void adminDb
      .doc(GPU_BUDGET_DOC)
      .set(
        {
          lastAlertLevel: status.level,
          lastAlertAtIso: status.checkedAtIso,
          lastDailyPct: status.dailyPct,
          lastMonthlyPct: status.monthlyPct,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      )
      .catch(() => {});
  }

  return status;
}
