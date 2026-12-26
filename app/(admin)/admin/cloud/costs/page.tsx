'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, DollarSign, RefreshCw, ShieldAlert } from 'lucide-react';

interface CostRow {
  feature: string;
  calls: number;
  costBrl: number;
  gpuSeconds: number;
}

export default function AdminCloudCostsPage() {
  const [totalBrl, setTotalBrl] = useState(0);
  const [totalGpuSec, setTotalGpuSec] = useState(0);
  const [rows, setRows] = useState<CostRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/cloud-diagnostics?passive=1', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setTotalBrl(json.summary?.totalCostBrl24h || 0);
        setTotalGpuSec(json.summary?.totalGpuSeconds24h || 0);
        setRows(json.topCostFeatures || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 border border-zinc-800/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/cloud"
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-base font-black text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-gold-400" />
              Custos Cloud, GPU L4 & Guardrails (24h)
            </h1>
            <p className="text-xs text-zinc-400">
              Acompanhamento de consumo de tokens LLM e segundos de GPU NVIDIA L4.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80">
          <div className="text-[11px] font-mono uppercase text-zinc-500">Custo Estimado (Últimas 24h)</div>
          <div className="text-3xl font-black text-gold-300 mt-1">R$ {totalBrl.toFixed(2)}</div>
          <div className="text-xs text-zinc-400 mt-1">Tempo acumulado de GPU L4: {totalGpuSec.toFixed(1)}s</div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-amber-500/30 bg-amber-500/[0.04] space-y-1.5">
          <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            Guardrail de Economia Ativo
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            Mantenha pesos open-source pré-carregados em <code className="text-gold-300">gs://videoturbobr-ai-models</code> para evitar downloads em runtime na GPU L4.
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-3">
        <h2 className="text-sm font-black text-white">Top Operações por Custo (24h)</h2>
        {rows.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4">Nenhum registro de custo nas últimas 24 horas.</p>
        ) : (
          <div className="divide-y divide-zinc-800/80">
            {rows.map((r) => (
              <div key={r.feature} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-zinc-100">{r.feature}</div>
                  <div className="text-[10px] font-mono text-zinc-500">
                    {r.calls} chamadas · {r.gpuSeconds.toFixed(1)}s GPU
                  </div>
                </div>
                <span className="font-mono font-bold text-gold-300">R$ {r.costBrl.toFixed(4)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
