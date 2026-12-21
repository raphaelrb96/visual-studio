'use client';

import React, { useEffect, useState } from 'react';
import { Check, Loader2, Save, Sliders } from 'lucide-react';

interface PlanTier {
  id: string;
  name: string;
  videosPerMonth: number;
  ttsMinutes: number;
  maxResolution: string;
  aiEnabled: boolean;
}

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<PlanTier[]>([]);
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    fetch('/api/admin/plans')
      .then((r) => r.json())
      .then((data) => {
        setPlans(data.plans || []);
        setFlags(data.flags || {});
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/plans', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plans, flags }),
      });
      if (res.ok) {
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
            <Sliders className="w-5 h-5 text-gold-400" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">Planos, Cotas & Feature Flags</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Controle de limites por assinatura e chaves globais de recursos em tempo real.
            </p>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Salvar Configurações
        </button>
      </div>

      {savedToast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-2">
          <Check className="w-4 h-4" />
          Planos e Feature Flags salvos no Firestore!
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((plan, idx) => (
          <div key={plan.id} className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white">{plan.name}</h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-900 text-gold-400 border border-zinc-800">
                {plan.id}
              </span>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-zinc-400">Vídeos / mês</span>
              <input
                type="number"
                value={plan.videosPerMonth}
                onChange={(e) => {
                  const next = [...plans];
                  next[idx] = { ...plan, videosPerMonth: Number(e.target.value) };
                  setPlans(next);
                }}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-zinc-400">Minutos TTS / mês</span>
              <input
                type="number"
                value={plan.ttsMinutes}
                onChange={(e) => {
                  const next = [...plans];
                  next[idx] = { ...plan, ttsMinutes: Number(e.target.value) };
                  setPlans(next);
                }}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
            </label>
          </div>
        ))}
      </div>

      {/* Feature Flags */}
      <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-3">
        <h2 className="text-sm font-bold text-white">Feature Flags Globais</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Object.entries(flags).map(([key, val]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFlags((prev) => ({ ...prev, [key]: !val }))}
              className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 hover:border-zinc-700 text-left"
            >
              <span className="text-xs font-mono text-zinc-200">{key}</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  val
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                }`}
              >
                {val ? 'ON' : 'OFF'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
