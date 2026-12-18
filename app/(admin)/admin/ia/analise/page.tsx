'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, ArrowRight } from 'lucide-react';
import { AiModuleNav } from '@/components/admin/ia/AiModuleNav';
import { AiAnalyticsCharts } from '@/components/admin/ia/AiAnalyticsCharts';
import { getBrlCostRange } from '@/lib/ai-telemetry/pricing';
import type { AiAnalyticsResult } from '@/lib/ai-telemetry/queries';

export default function AiAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AiAnalyticsResult | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/ia/analytics?days=${days}`);
      if (res.ok) {
        const json = await res.json();
        setData(json.analytics);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [days]);

  const brlRange = data ? getBrlCostRange(data.totalCostUsd) : { min: 0, base: 0, max: 0 };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">IA & Custos — Análise & Métricas</h1>
          <p className="text-xs text-zinc-400">Observabilidade financeira e operacional das chamadas de IA.</p>
        </div>
        <div className="flex items-center gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                days === d
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              {d}d
            </button>
          ))}
          <button
            onClick={load}
            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800"
            title="Atualizar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <AiModuleNav />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
          <p className="text-xs text-zinc-400">Gasto Total Estimado</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">
            R$ {brlRange.base.toFixed(2)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            Faixa: R$ {brlRange.min.toFixed(2)} – R$ {brlRange.max.toFixed(2)} · US${' '}
            {(data?.totalCostUsd || 0).toFixed(4)}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
          <p className="text-xs text-zinc-400">Custo Médio / Execução</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">
            R$ {(data?.avgCostBrl || 0).toFixed(4)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            US$ {(data?.avgCostUsd || 0).toFixed(6)} por chamada
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
          <p className="text-xs text-zinc-400">Chamadas & Sucesso</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">{data?.totalCalls || 0}</p>
          <p className="text-[11px] text-emerald-400 mt-1">
            {(data?.successRate ?? 100).toFixed(1)}% sucesso ({data?.errorCalls || 0} erros)
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
          <p className="text-xs text-zinc-400">Tokens & Latência Média</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">
            {(data?.totalTokens || 0).toLocaleString('pt-BR')}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">{data?.avgLatencyMs || 0} ms média</p>
        </div>
      </div>

      <AiAnalyticsCharts data={data} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
          <h2 className="text-sm font-semibold text-zinc-200 mb-3">Custo por Atividade</h2>
          <div className="space-y-2">
            {Object.entries(data?.byCategory || {}).map(([cat, val]) => (
              <div
                key={cat}
                className="flex items-center justify-between text-xs py-2 border-b border-zinc-800/70 last:border-0"
              >
                <span className="font-medium text-zinc-300 uppercase">{cat}</span>
                <span className="text-zinc-400">
                  {val?.calls} chamadas · R$ {(val?.costBrl || 0).toFixed(2)}
                </span>
              </div>
            ))}
            {Object.keys(data?.byCategory || {}).length === 0 && (
              <p className="text-xs text-zinc-500">Sem registros no período selecionado.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-200 mb-3">Consolidado Mensal</h2>
            <div className="space-y-2">
              {(data?.byMonth || []).map((m) => (
                <div
                  key={m.month}
                  className="flex items-center justify-between text-xs py-2 border-b border-zinc-800/70 last:border-0"
                >
                  <span className="font-medium text-zinc-300">{m.month}</span>
                  <span className="text-zinc-400">
                    {m.calls} chamadas · R$ {m.costBrl.toFixed(2)} (US$ {m.costUsd.toFixed(4)})
                  </span>
                </div>
              ))}
              {(data?.byMonth || []).length === 0 && (
                <p className="text-xs text-zinc-500">Nenhum dado mensal consolidado ainda.</p>
              )}
            </div>
          </div>
          <Link
            href="/admin/ia/extrato"
            className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            Abrir Extrato Histórico Completo <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
