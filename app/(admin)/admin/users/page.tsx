'use client';

import React, { useEffect, useState } from 'react';
import { Users, RefreshCw, Loader2, PlusCircle, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface AdminUserRow {
  uid: string;
  email: string;
  displayName: string;
  role: string;
  plan: string;
  creditsBalance: number;
  isActive: boolean;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users');
      if (res.ok) {
        const json = await res.json();
        setUsers(Array.isArray(json.users) ? json.users : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const toggleActive = async (u: AdminUserRow) => {
    setBusyUid(u.uid);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: u.uid,
          isActive: !u.isActive,
          reason: !u.isActive ? 'Reativação via Admin' : 'Suspensão via Admin',
        }),
      });
      if (res.ok) await loadUsers();
    } finally {
      setBusyUid(null);
    }
  };

  const addCredits = async (u: AdminUserRow, delta: number) => {
    setBusyUid(u.uid);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: u.uid,
          creditsDelta: delta,
          reason: `Ajuste manual de ${delta} créditos via Admin`,
        }),
      });
      if (res.ok) await loadUsers();
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            Usuários & Planos
          </h1>
          <p className="text-xs text-zinc-400">
            Controle de contas, roles RBAC, créditos e bloqueio/liberação de acesso.
          </p>
        </div>

        <button
          type="button"
          onClick={loadUsers}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
        >
          <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
          Atualizar ({users.length})
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          Carregando usuários...
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Usuário</th>
                  <th className="px-4 py-3">Role / Plano</th>
                  <th className="px-4 py-3">Créditos</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-zinc-900/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-white">{u.displayName || u.email || u.uid}</p>
                      <p className="text-[10px] font-mono text-zinc-500">{u.email} • {u.uid}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-bold text-emerald-300 mr-1.5">
                        {u.role}
                      </span>
                      <span className="text-[11px] text-zinc-400">{u.plan}</span>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-white">
                      {u.creditsBalance}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          u.isActive
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                            : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                        }`}
                      >
                        {u.isActive ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                        {u.isActive ? 'Ativo' : 'Suspenso'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => addCredits(u, 100)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold"
                        >
                          <PlusCircle className="w-3 h-3" />
                          +100 cr
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => toggleActive(u)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-[11px] font-bold"
                        >
                          {u.isActive ? 'Suspender' : 'Ativar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
