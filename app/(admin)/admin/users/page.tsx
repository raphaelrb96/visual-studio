'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, RefreshCw, Search, Users } from 'lucide-react';
import {
  UserDetailDrawer,
  type AdminUserSummary,
} from '@/components/admin/users/UserDetailDrawer';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    activeCount: 0,
    suspendedCount: 0,
    paidPlansCount: 0,
    totalCredits: 0,
  });
  const [q, setQ] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminUserSummary | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (planFilter) params.set('plan', planFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setUsers(json.users || []);
        if (json.summary) setSummary(json.summary);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            Usuários, Marcas & Planos (Visão 360°)
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Fusão em tempo real de Firebase Auth + Firestore com gestão de créditos, planos, roles e marcas.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
          <p className="text-[11px] text-zinc-400">Total Contas</p>
          <p className="text-xl font-bold text-zinc-100 mt-0.5">{summary.total}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
          <p className="text-[11px] text-zinc-400">Ativos</p>
          <p className="text-xl font-bold text-emerald-400 mt-0.5">{summary.activeCount}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
          <p className="text-[11px] text-zinc-400">Planos Pagos</p>
          <p className="text-xl font-bold text-sky-400 mt-0.5">{summary.paidPlansCount}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
          <p className="text-[11px] text-zinc-400">Suspensos</p>
          <p className="text-xl font-bold text-rose-400 mt-0.5">{summary.suspendedCount}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
          <p className="text-[11px] text-zinc-400">Créditos em Carteira</p>
          <p className="text-xl font-bold text-amber-400 mt-0.5">{summary.totalCredits}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Buscar por nome, e-mail ou UID (Enter)..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </div>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        >
          <option value="">Todos os planos</option>
          <option value="free">Free</option>
          <option value="starter">Starter</option>
          <option value="pro">Pro</option>
          <option value="agency">Agency</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        >
          <option value="">Todos status</option>
          <option value="active">Ativos</option>
          <option value="suspended">Suspensos</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" /> Carregando usuários...
        </div>
      ) : (
        <div className="space-y-2">
          {users.map((u) => (
            <button
              key={u.uid}
              type="button"
              onClick={() => setSelected(u)}
              className="w-full text-left rounded-xl border border-zinc-800 bg-zinc-900/70 hover:border-emerald-500/40 p-4 flex flex-wrap items-center justify-between gap-4 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-100 truncate">
                  {u.displayName || u.email || u.uid}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  {u.email} · <span className="font-mono text-[11px] text-zinc-500">{u.uid}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 uppercase text-[10px]">
                  {u.role}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 uppercase text-[10px]">
                  {u.plan}
                </span>
                <span className="text-amber-400 font-semibold">{u.creditsBalance} cr</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    u.isActive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  {u.isActive ? 'Ativo' : 'Suspenso'}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <UserDetailDrawer
        user={selected}
        onClose={() => setSelected(null)}
        onUpdated={() => {
          setSelected(null);
          load();
        }}
      />
    </div>
  );
}
