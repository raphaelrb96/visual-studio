'use client';

import React, { useEffect, useState } from 'react';
import { Activity, CheckCircle2, AlertTriangle, XCircle, RefreshCw, HeartPulse } from 'lucide-react';

interface HealthCheck {
  id: string;
  name: string;
  status: 'operational' | 'degraded' | 'offline';
  latencyMs: number;
  detail: string;
}

export default function AdminHealthPage() {
  const [checks, setChecks] = useState<HealthCheck[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const runChecks = async (passive = false) => {
    setLoading(true);
    try {
      const url = passive ? '/api/admin/health?passive=1' : '/api/admin/health';
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setChecks(json.checks || []);
        setCheckedAt(json.checkedAt || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runChecks(true);
  }, []);

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
            <HeartPulse className="w-5 h-5 text-gold-400" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">Saúde do Sistema & Smoke Tests</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Diagnóstico ao vivo de Firestore, Firebase Storage, Gemini API e Runtime.
            </p>
          </div>
        </div>

        <button
          onClick={() => runChecks(false)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Executar Diagnóstico
        </button>
      </div>

      {checkedAt && (
        <p className="text-[11px] font-mono text-zinc-500">
          Última verificação: {new Date(checkedAt).toLocaleString('pt-BR')}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {checks.map((c) => (
          <div key={c.id} className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {c.status === 'operational' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                {c.status === 'degraded' && <AlertTriangle className="w-4 h-4 text-amber-400" />}
                {c.status === 'offline' && <XCircle className="w-4 h-4 text-rose-400" />}
                <h2 className="text-sm font-bold text-white">{c.name}</h2>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800">
                {c.latencyMs} ms
              </span>
            </div>
            <p className="text-xs text-zinc-400">{c.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
