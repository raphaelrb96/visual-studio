'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';

export interface AdminUserSummary {
  uid: string;
  email: string;
  displayName: string;
  role: string;
  plan: string;
  creditsBalance: number;
  isActive: boolean;
  provider: string;
  createdAtIso: string;
  lastSignInIso: string;
}

export function UserDetailDrawer({
  user,
  onClose,
  onUpdated,
}: {
  user: AdminUserSummary | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [tab, setTab] = useState<'controls' | 'brands' | 'jobs' | 'ledger'>('controls');
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [creditsDelta, setCreditsDelta] = useState('100');
  const [creditReason, setCreditReason] = useState('Ajuste administrativo');
  const [plan, setPlan] = useState('free');
  const [role, setRole] = useState('user');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setPlan(user.plan);
    setRole(user.role);
    setLoading(true);
    fetch(`/api/admin/users/${encodeURIComponent(user.uid)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setDetail(json))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) return null;

  const patchUser = async (payload: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user.uid, ...payload }),
      });
      if (res.ok) onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const brands = (Array.isArray(detail?.brands) ? detail?.brands : []) as Array<Record<string, unknown>>;
  const jobs = (Array.isArray(detail?.jobs) ? detail?.jobs : []) as Array<Record<string, unknown>>;
  const ledger = (Array.isArray(detail?.ledger) ? detail?.ledger : []) as Array<Record<string, unknown>>;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex justify-end">
      <div className="w-full max-w-xl bg-[#0a0a0a] border-l border-zinc-800 flex flex-col overflow-hidden">
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-zinc-100 truncate">
              {user.displayName || user.email || user.uid}
            </h2>
            <p className="text-[11px] font-mono text-zinc-500 truncate">{user.uid}</p>
          </div>
          <button type="button" onClick={onClose}>
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-zinc-800 flex gap-2 text-xs">
          {(
            [
              { id: 'controls', label: 'Resumo & Controles' },
              { id: 'brands', label: `Marcas (${brands.length})` },
              { id: 'jobs', label: `Jobs (${jobs.length})` },
              { id: 'ledger', label: `Ledger (${ledger.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1.5 rounded-lg font-semibold ${
                tab === t.id
                  ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-zinc-400 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando raio-X 360°...
            </div>
          ) : tab === 'controls' ? (
            <>
              <div className="rounded-xl border border-zinc-800 bg-[#111111]/75 p-4 space-y-3">
                <p className="font-bold text-zinc-200">Ajustar Créditos (Ledger Atômica)</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={creditsDelta}
                    onChange={(e) => setCreditsDelta(e.target.value)}
                    placeholder="+100 ou -50"
                    className="px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  />
                  <input
                    value={creditReason}
                    onChange={(e) => setCreditReason(e.target.value)}
                    placeholder="Motivo obrigatório"
                    className="px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  />
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    patchUser({ creditsDelta: Number(creditsDelta), reason: creditReason })
                  }
                  className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 font-bold"
                >
                  Aplicar Créditos (Saldo atual: {user.creditsBalance})
                </button>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-[#111111]/75 p-4 space-y-3">
                <p className="font-bold text-zinc-200">Plano & Permissão (Custom Claims)</p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={plan}
                    onChange={(e) => setPlan(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  >
                    <option value="free">Free</option>
                    <option value="starter">Starter</option>
                    <option value="pro">Pro</option>
                    <option value="agency">Agency</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  >
                    <option value="user">user</option>
                    <option value="support">support</option>
                    <option value="curator">curator</option>
                    <option value="ops">ops</option>
                    <option value="financial_analyst">financial_analyst</option>
                    <option value="superadmin">superadmin</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => patchUser({ plan, role })}
                    className="px-3.5 py-2 rounded-lg bg-zinc-100 text-zinc-950 font-bold"
                  >
                    Salvar Plano & Role
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => patchUser({ isActive: !user.isActive })}
                    className={`px-3.5 py-2 rounded-lg font-bold border ${
                      user.isActive
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                        : 'bg-gold-500/15 border-gold-500/30 text-gold-300'
                    }`}
                  >
                    {user.isActive ? 'Suspender Conta' : 'Reativar Conta'}
                  </button>
                </div>
              </div>
            </>
          ) : tab === 'brands' ? (
            <div className="space-y-2">
              {brands.map((b) => (
                <div key={String(b.id)} className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                  <p className="font-semibold text-zinc-100">{String(b.name || b.id)}</p>
                  <p className="text-[11px] font-mono text-zinc-500">{String(b.id)}</p>
                </div>
              ))}
              {brands.length === 0 && <p className="text-zinc-500">Nenhuma marca criada.</p>}
            </div>
          ) : tab === 'jobs' ? (
            <div className="space-y-2">
              {jobs.map((j) => (
                <div
                  key={String(j.id)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 p-3 flex justify-between"
                >
                  <span className="text-zinc-200 truncate">{String(j.title || j.id)}</span>
                  <span className="text-gold-400 uppercase">{String(j.status || 'queued')}</span>
                </div>
              ))}
              {jobs.length === 0 && <p className="text-zinc-500">Nenhum job encontrado.</p>}
            </div>
          ) : (
            <div className="space-y-2">
              {ledger.map((l) => (
                <div
                  key={String(l.id)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 p-3 flex justify-between gap-2"
                >
                  <span className="text-zinc-300 truncate">{String(l.reason || l.action)}</span>
                  <span className="font-mono text-gold-400 shrink-0">
                    {l.amount !== undefined ? `${l.amount} ${l.currency || ''}` : String(l.action)}
                  </span>
                </div>
              ))}
              {ledger.length === 0 && <p className="text-zinc-500">Sem entradas no ledger.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
