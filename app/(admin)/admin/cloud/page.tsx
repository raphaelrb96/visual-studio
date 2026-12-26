'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Cpu,
  DollarSign,
  HardDrive,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface ServiceProbe {
  id: string;
  name: string;
  category: 'worker' | 'database' | 'storage' | 'ai';
  status: 'operational' | 'degraded' | 'offline' | 'standby';
  latencyMs: number;
  detail: string;
  endpoint?: string;
}

interface DiagnosticsPayload {
  checkedAt: string;
  summary: {
    healthScorePct: number;
    operationalCount: number;
    totalServices: number;
    requests24h: number;
    errors24h: number;
    errorRatePct: number;
    totalCostBrl24h: number;
    totalGpuSeconds24h: number;
    scaleToZeroProtected: boolean;
  };
  services: ServiceProbe[];
  topCostFeatures: Array<{ feature: string; calls: number; costBrl: number; gpuSeconds: number }>;
}

export default function AdminCloudDiagnosticsPage() {
  const [data, setData] = useState<DiagnosticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (passive = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/cloud-diagnostics${passive ? '?passive=1' : ''}`, { cache: 'no-store' });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(true);
  }, []);

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel rounded-2xl px-5 py-4 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5 text-gold-400" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">
              Central de Diagnóstico Cloud (Video Turbo)
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Monitoramento unificado de Workers CPU/GPU L4, Firestore, Storage, Custos IA e Guardrails.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void load(false)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-gold-500 hover:bg-gold-400 text-black transition disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar Diagnóstico
        </button>
      </div>

      {/* KPIs Executivos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80">
          <div className="text-[11px] font-mono uppercase text-zinc-500">Saúde Cloud</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">
            {summary ? `${summary.healthScorePct}%` : '—'}
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            {summary ? `${summary.operationalCount}/${summary.totalServices} serviços saudáveis` : 'Verificando...'}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80">
          <div className="text-[11px] font-mono uppercase text-zinc-500">Custo IA & GPU (24h)</div>
          <div className="text-2xl font-black text-gold-300 mt-1">
            R$ {summary ? summary.totalCostBrl24h.toFixed(2) : '0.00'}
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            {summary ? `${summary.totalGpuSeconds24h}s de GPU L4 · ${summary.requests24h} reqs` : '—'}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80">
          <div className="text-[11px] font-mono uppercase text-zinc-500">Taxa de Erro (24h)</div>
          <div className="text-2xl font-black text-white mt-1">
            {summary ? `${summary.errorRatePct}%` : '—'}
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            {summary ? `${summary.errors24h} falhas em ${summary.requests24h} chamadas` : '—'}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80">
          <div className="text-[11px] font-mono uppercase text-zinc-500">Proteção Scale-to-Zero</div>
          <div className="text-xl font-black text-emerald-400 mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-5 h-5" />
            Ativa (R$ 0 ocioso)
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">GPU L4 desliga automaticamente sem fila</div>
        </div>
      </div>

      {/* Sub-módulos Especializados */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/admin/cloud/workers"
          className="glass-panel rounded-2xl p-5 border border-zinc-800/80 hover:border-gold-500/45 transition group"
        >
          <div className="flex items-center justify-between">
            <Server className="w-5 h-5 text-gold-400" />
            <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-gold-400 transition" />
          </div>
          <h2 className="text-sm font-black text-white mt-3">Workers CPU & GPU L4</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Status detalhado de render-worker, ai-llm-worker e ai-media-worker (NVIDIA L4).
          </p>
        </Link>

        <Link
          href="/admin/cloud/costs"
          className="glass-panel rounded-2xl p-5 border border-zinc-800/80 hover:border-gold-500/45 transition group"
        >
          <div className="flex items-center justify-between">
            <DollarSign className="w-5 h-5 text-gold-400" />
            <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-gold-400 transition" />
          </div>
          <h2 className="text-sm font-black text-white mt-3">Custos & Guardrails</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Consumo por operação, segundos de GPU L4 e recomendações de economia.
          </p>
        </Link>

        <Link
          href="/admin/cache"
          className="glass-panel rounded-2xl p-5 border border-zinc-800/80 hover:border-gold-500/45 transition group"
        >
          <div className="flex items-center justify-between">
            <HardDrive className="w-5 h-5 text-gold-400" />
            <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-gold-400 transition" />
          </div>
          <h2 className="text-sm font-black text-white mt-3">Cache de Modelos GCS</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Inspecione os pesos pré-carregados em gs://videoturbobr-ai-models.
          </p>
        </Link>
      </div>

      {/* Lista de Serviços Monitorados */}
      <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-gold-400" />
            Sondas de Infraestrutura ao Vivo
          </h2>
          {data?.checkedAt && (
            <span className="text-[10px] font-mono text-zinc-500">
              {new Date(data.checkedAt).toLocaleString('pt-BR')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(data?.services || []).map((svc) => (
            <div
              key={svc.id}
              className="p-4 rounded-xl bg-[#050505] border border-zinc-800/90 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  {svc.status === 'operational' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  {svc.status === 'standby' && <Cpu className="w-4 h-4 text-sky-400 shrink-0" />}
                  {svc.status === 'degraded' && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                  {svc.status === 'offline' && <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
                  <span className="text-xs font-bold text-white truncate">{svc.name}</span>
                </div>
                <p className="text-[11px] text-zinc-400">{svc.detail}</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300 shrink-0">
                {svc.latencyMs > 0 ? `${svc.latencyMs}ms` : svc.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
