'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, Download, Loader2, RefreshCw } from 'lucide-react';
import { PlatformMetricsCharts } from '@/components/admin/metrics/PlatformMetricsCharts';

interface MetricsPayload {
  period: string;
  generatedAtIso: string;
  databaseCounts: Record<string, number>;
  users: { authTotal: number; firestoreTotal: number; active30d: number };
  ledger: {
    totalAllTime: number;
    periodEvents: number;
    byEntity: Record<string, number>;
    byAction: Record<string, number>;
  };
  ai: {
    totalCalls: number;
    successRate: number;
    totalCostUsd: number;
    totalCostBrl: number;
    totalTokens: number;
    avgLatencyMs: number;
  };
  finance: {
    totalCashInflows: number;
    totalOutflowsPaid: number;
    cashFlowBalance: number;
    netProfit: number;
  };
  storage: {
    filesCount: number;
    totalMb: number;
    byRoot: Record<string, { files: number; bytes: number }>;
  };
}

export default function AdminMetricsPage() {
  const [period, setPeriod] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [data, setData] = useState<MetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/metrics?period=${period}${forceRefresh ? '&refresh=1' : ''}`
      );
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const exportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-metrics-${period}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-400" />
            Métricas & Inteligência de Dados
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Visão consolidada do Firestore, Data Ledger, Usuários, IA, Controle de Caixa e Firebase Storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['7d', '30d', '90d', 'all'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                period === p
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              {p}
            </button>
          ))}
          <a
            href={`/api/admin/metrics?period=${period}&export=csv`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" /> CSV
          </a>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" /> JSON
          </button>
          <button
            type="button"
            onClick={() => load(true)}
            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center py-20 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" /> Consolidando métricas da plataforma...
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
              <p className="text-xs text-zinc-400">Usuários (Auth)</p>
              <p className="text-2xl font-bold text-zinc-100 mt-1">{data.users.authTotal}</p>
              <p className="text-[11px] text-emerald-400 mt-1">Ativos 30d: {data.users.active30d}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
              <p className="text-xs text-zinc-400">Data Ledger (Total)</p>
              <p className="text-2xl font-bold text-sky-400 mt-1">{data.ledger.totalAllTime}</p>
              <p className="text-[11px] text-zinc-500 mt-1">No período: {data.ledger.periodEvents}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
              <p className="text-xs text-zinc-400">Custo IA ({period})</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">
                R$ {data.ai.totalCostBrl.toFixed(2)}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                {data.ai.totalCalls} calls · {data.ai.avgLatencyMs}ms
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
              <p className="text-xs text-zinc-400">Saldo Fluxo de Caixa</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                R$ {data.finance.cashFlowBalance.toFixed(2)}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                DRE: R$ {data.finance.netProfit.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
              <p className="text-xs text-zinc-400">Firebase Storage</p>
              <p className="text-2xl font-bold text-zinc-100 mt-1">{data.storage.totalMb} MB</p>
              <p className="text-[11px] text-zinc-500 mt-1">{data.storage.filesCount} arquivos</p>
            </div>
          </div>

          <PlatformMetricsCharts
            databaseCounts={data.databaseCounts}
            ledgerByEntity={data.ledger.byEntity}
          />

          {/* Detailed DB & Storage Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="text-sm font-bold text-zinc-100 mb-3">Contagem Exata por Coleção</h2>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {Object.entries(data.databaseCounts).map(([col, cnt]) => (
                  <div
                    key={col}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-950/70 border border-zinc-800/80"
                  >
                    <span className="font-mono text-zinc-400 truncate">{col}</span>
                    <span className="font-bold text-zinc-100">{cnt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="text-sm font-bold text-zinc-100 mb-3">Breakdown do Storage por Pasta Raiz</h2>
              <div className="space-y-2 text-xs">
                {Object.entries(data.storage.byRoot).map(([root, stat]) => (
                  <div
                    key={root}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-950/70 border border-zinc-800/80"
                  >
                    <span className="font-mono text-emerald-400">{root}</span>
                    <span className="text-zinc-300">
                      {stat.files} arquivos · {(stat.bytes / (1024 * 1024)).toFixed(2)} MB
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
