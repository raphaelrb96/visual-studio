'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  FolderOpen,
  Layers,
  Loader2,
  Plug,
  Plus,
  RefreshCw,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';

interface GoalItem {
  id: string;
  title: string;
  metricKey?: string;
  current: number;
  target: number;
  unit: string;
}

interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

interface OverviewPayload {
  jobSummary: { queued: number; rendering: number; done: number; failed: number };
  recentJobs: Array<Record<string, unknown>>;
  goals: GoalItem[];
  checklist: ChecklistItem[];
  recentLedger: Array<Record<string, unknown>>;
  health: { firestore: string; gemini: string; catalogSynced: string };
}

const QUICK_ACTIONS = [
  { href: '/admin/catalog/models', label: 'Modelos de Vídeo', icon: Layers },
  { href: '/admin/catalog/effects', label: 'Efeitos Visuais', icon: Layers },
  { href: '/admin/catalog/worlds', label: 'Ambientes 2D/2.5D', icon: Layers },
  { href: '/admin/media', label: 'Storage Explorer', icon: FolderOpen },
  { href: '/admin/metrics', label: 'Métricas Globais', icon: BarChart3 },
  { href: '/admin/integrations', label: 'Integrações & APIs', icon: Plug },
];

export default function AdminOperationalDashboardPage() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [cloudDiag, setCloudDiag] = useState<{
    healthScorePct: number;
    operationalCount: number;
    totalServices: number;
    totalCostBrl24h: number;
    totalGpuSeconds24h: number;
    errorRatePct: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [newTask, setNewTask] = useState('');
  const [savingGoals, setSavingGoals] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [overviewRes, diagRes] = await Promise.all([
        fetch('/api/admin/overview'),
        fetch('/api/admin/cloud-diagnostics', { cache: 'no-store' }).catch(() => null),
      ]);
      if (overviewRes.ok) setData(await overviewRes.json());
      if (diagRes?.ok) {
        const diagJson = await diagRes.json();
        if (diagJson?.summary) setCloudDiag(diagJson.summary);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const persistGoals = async (nextGoals: GoalItem[], nextChecklist: ChecklistItem[]) => {
    setSavingGoals(true);
    try {
      await fetch('/api/admin/goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goals: nextGoals, checklist: nextChecklist }),
      });
    } finally {
      setSavingGoals(false);
    }
  };

  const addChecklistTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !newTask.trim()) return;
    const nextChecklist = [
      ...data.checklist,
      { id: `task-${Date.now().toString(36)}`, text: newTask.trim(), done: false },
    ];
    setData({ ...data, checklist: nextChecklist });
    setNewTask('');
    await persistGoals(data.goals, nextChecklist);
  };

  const toggleTask = async (id: string) => {
    if (!data) return;
    const nextChecklist = data.checklist.map((t) =>
      t.id === id ? { ...t, done: !t.done } : t
    );
    setData({ ...data, checklist: nextChecklist });
    await persistGoals(data.goals, nextChecklist);
  };

  const removeTask = async (id: string) => {
    if (!data) return;
    const nextChecklist = data.checklist.filter((t) => t.id !== id);
    setData({ ...data, checklist: nextChecklist });
    await persistGoals(data.goals, nextChecklist);
  };

  const updateGoalTarget = async (id: string, target: number) => {
    if (!data) return;
    const nextGoals = data.goals.map((g) => (g.id === id ? { ...g, target } : g));
    setData({ ...data, goals: nextGoals });
    await persistGoals(nextGoals, data.checklist);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
            Central Operacional — Admin Manager Studio
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Radar de trabalhos ao vivo, metas editáveis (OKRs), ações rápidas e auditoria em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {data?.health && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]">
              <span
                className={`w-2 h-2 rounded-full ${
                  data.health.gemini === 'ok' ? 'bg-gold-400' : 'bg-amber-400'
                }`}
              />
              <span className="text-zinc-300">
                Gemini: {data.health.gemini === 'ok' ? 'Conectado' : 'Verificar'}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-gold-400 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Section 1: Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {QUICK_ACTIONS.map((qa) => {
          const Icon = qa.icon;
          return (
            <Link
              key={qa.href}
              href={qa.href}
              className="rounded-xl border border-zinc-800 bg-[#111111]/85 hover:border-gold-500/40 hover:bg-zinc-900 p-3 flex items-center gap-2.5 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-gold-500/10 text-gold-400 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-zinc-200 truncate">{qa.label}</span>
            </Link>
          );
        })}
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center py-20 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando dados operacionais...
        </div>
      ) : data ? (
        <>
          {/* Section 1.5: Diagnóstico Cloud & Custos 24h (Resumo Executivo no Dashboard Principal) */}
          {cloudDiag && (
            <div className="rounded-2xl border border-gold-500/30 bg-[#0d0d10] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1">
                <div>
                  <p className="text-[10px] font-mono uppercase text-zinc-500">Saúde Cloud</p>
                  <p className="text-lg font-black text-emerald-400">
                    {cloudDiag.healthScorePct}%{' '}
                    <span className="text-[11px] font-normal text-zinc-400">
                      ({cloudDiag.operationalCount}/{cloudDiag.totalServices})
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase text-zinc-500">Custo IA & GPU (24h)</p>
                  <p className="text-lg font-black text-gold-300">
                    R$ {cloudDiag.totalCostBrl24h.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase text-zinc-500">Uso GPU L4 (24h)</p>
                  <p className="text-lg font-black text-sky-400">{cloudDiag.totalGpuSeconds24h}s</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase text-zinc-500">Taxa de Erro (24h)</p>
                  <p className="text-lg font-black text-white">{cloudDiag.errorRatePct}%</p>
                </div>
              </div>
              <Link
                href="/admin/cloud"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black shrink-0 transition"
              >
                Abrir Diagnóstico Cloud →
              </Link>
            </div>
          )}

          {/* Section 2: Jobs Radar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
              <p className="text-xs text-zinc-400">Na Fila (Queued)</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{data.jobSummary.queued}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
              <p className="text-xs text-zinc-400">Renderizando</p>
              <p className="text-2xl font-bold text-sky-400 mt-1">{data.jobSummary.rendering}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
              <p className="text-xs text-zinc-400">Concluídos</p>
              <p className="text-2xl font-bold text-gold-400 mt-1">{data.jobSummary.done}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
              <p className="text-xs text-zinc-400">Com Falha</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{data.jobSummary.failed}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Section 3: Editable Goals & Checklist */}
            <div className="rounded-2xl border border-zinc-800 bg-[#111111]/85 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <Target className="w-4 h-4 text-gold-400" /> Metas & OKRs (Editáveis)
                </h2>
                {savingGoals && <span className="text-[11px] text-gold-400">Salvando...</span>}
              </div>

              <div className="space-y-3">
                {data.goals.map((g) => {
                  const pct = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
                  return (
                    <div key={g.id} className="rounded-xl border border-zinc-800 bg-[#0a0a0a]/80 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-zinc-200">{g.title}</span>
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                          <span className="text-gold-400 font-bold">{g.current}</span> /
                          <input
                            type="number"
                            defaultValue={g.target}
                            onBlur={(e) => updateGoalTarget(g.id, Number(e.target.value) || g.target)}
                            className="w-20 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-100 text-right"
                          />
                          <span>{g.unit}</span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-gold-500 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Operational Checklist */}
              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <p className="text-xs font-semibold text-zinc-300">Checklist Operacional do ADM</p>
                <form onSubmit={addChecklistTask} className="flex gap-2">
                  <input
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    placeholder="Adicionar tarefa operacional..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-xs text-zinc-100"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>
                <div className="space-y-1.5">
                  {data.checklist.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0a0a0a]/70 border border-zinc-800/70 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(t.id)}
                        className={`flex items-center gap-2 text-left flex-1 ${
                          t.done ? 'line-through text-zinc-500' : 'text-zinc-200'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            t.done ? 'text-gold-400' : 'text-zinc-600'
                          }`}
                        />
                        {t.text}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeTask(t.id)}
                        className="text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 4: Recent Jobs & Ledger */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-800 bg-[#111111]/85 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-gold-400" /> Trabalhos Recentes
                  </h2>
                  <Link href="/admin/jobs" className="text-xs text-gold-400 hover:underline">
                    Ver todos
                  </Link>
                </div>
                <div className="space-y-2">
                  {data.recentJobs.slice(0, 5).map((j) => (
                    <div
                      key={String(j.docPath || j.id)}
                      className="rounded-lg border border-zinc-800 bg-[#0a0a0a]/70 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-zinc-200 font-medium">
                        {String(j.title || j.topic || j.id)}
                      </span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-zinc-800 text-gold-300 shrink-0">
                        {String(j.status || 'queued')}
                      </span>
                    </div>
                  ))}
                  {data.recentJobs.length === 0 && (
                    <p className="text-xs text-zinc-500">Nenhum trabalho recente na fila.</p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-[#111111]/85 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-zinc-100">Atividade Recente (Data Ledger)</h2>
                  <Link href="/admin/ledger" className="text-xs text-gold-400 hover:underline">
                    Abrir Ledger
                  </Link>
                </div>
                <div className="space-y-2">
                  {data.recentLedger.slice(0, 6).map((ev) => (
                    <div
                      key={String(ev.id)}
                      className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-zinc-800/70 last:border-0"
                    >
                      <span className="truncate text-zinc-300">
                        <strong className="text-gold-400">{String(ev.entityType)}</strong> ·{' '}
                        {String(ev.reason || ev.action)}
                      </span>
                      <span className="text-[10px] text-zinc-500 shrink-0">
                        {String(ev.timestampIso || '').slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
