'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, RefreshCw, Loader2 } from 'lucide-react';
import type { LedgerEntry } from '@/types/ledger';

export default function AdminLedgerPage() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [scopeFilter, setScopeFilter] = useState('');

  const loadEntries = async () => {
    setLoading(true);
    try {
      const qs = scopeFilter ? `?scope=${encodeURIComponent(scopeFilter)}` : '';
      const res = await fetch(`/api/admin/ledger${qs}`);
      if (res.ok) {
        const json = await res.json();
        setEntries(Array.isArray(json.entries) ? json.entries : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-400" />
            Data Ledger
          </h1>
          <p className="text-xs text-zinc-400">
            Registro imutável de auditoria para alterações de créditos, catálogo e feature flags.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
          >
            <option value="">Todos os escopos</option>
            <option value="public">public</option>
            <option value="user">user</option>
          </select>

          <button
            type="button"
            onClick={loadEntries}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
            Atualizar
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          Carregando ledger...
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-xs text-zinc-500">
          Nenhum registro encontrado no Data Ledger.
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Entidade</th>
                  <th className="px-4 py-3">Ação</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3">Ator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-zinc-900/70">
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                      {entry.timestampIso ? entry.timestampIso.slice(0, 19).replace('T', ' ') : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-white">{entry.entityType}</span>
                      <p className="text-[10px] font-mono text-zinc-500">{entry.entityId}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-bold text-emerald-300">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-300 max-w-sm truncate">
                      {entry.reason || '—'}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-zinc-400">
                      {entry.actor?.label || entry.actor?.id || '—'}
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
