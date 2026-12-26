'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Cpu, RefreshCw, Server, AlertTriangle } from 'lucide-react';

interface ServiceProbe {
  id: string;
  name: string;
  category: string;
  status: string;
  latencyMs: number;
  detail: string;
  endpoint?: string;
}

export default function AdminCloudWorkersPage() {
  const [workers, setWorkers] = useState<ServiceProbe[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async (passive = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/cloud-diagnostics${passive ? '?passive=1' : ''}`, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setWorkers((json.services || []).filter((s: ServiceProbe) => s.category === 'worker'));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(true);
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
              <Server className="w-4 h-4 text-gold-400" />
              Workers Cloud Run (CPU vs GPU L4)
            </h1>
            <p className="text-xs text-zinc-400">
              Separação de carga: render-worker (CPU), ai-llm-worker (vLLM L4) e ai-media-worker (Imagem/Voz L4 · Scale-to-Zero).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Testar Workers
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {workers.map((w) => (
          <div key={w.id} className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {w.status === 'operational' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : w.status === 'standby' ? (
                  <Cpu className="w-4 h-4 text-sky-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                )}
                <h2 className="text-sm font-black text-white">{w.name}</h2>
              </div>
              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-gold-300 uppercase">
                {w.status}
              </span>
            </div>
            <p className="text-xs text-zinc-300">{w.detail}</p>
            {w.endpoint && (
              <div className="p-2.5 rounded-xl bg-[#050505] border border-zinc-800 font-mono text-[11px] text-zinc-400 break-all">
                {w.endpoint}
              </div>
            )}
            <div className="text-[11px] font-mono text-zinc-500">
              Latência da sonda: {w.latencyMs} ms
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
