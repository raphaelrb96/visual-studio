'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import type { LedgerEntry } from '@/types/ledger';

export default function AdminLedgerPage() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [scope, setScope] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<LedgerEntry | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ limit: '200' });
    if (scope) params.set('scope', scope);
    if (entityFilter) params.set('entityType', entityFilter);
    fetch(`/api/admin/ledger?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => json && setEntries(json.entries || []));
  }, [scope, entityFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (actionFilter && e.action !== actionFilter) return false;
      if (q) {
        const hay = `${e.entityType} ${e.entityId} ${e.action} ${e.reason || ''} ${e.actor?.id || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, actionFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-gold-400" />
          Data Ledger (Auditoria Imutável Append-Only)
        </h1>
        <p className="text-xs text-zinc-400 mt-0.5">
          Trilha completa de mutações administrativas com diff visual before → after.
        </p>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por entidade, ID, ator ou motivo..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </div>
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        >
          <option value="">Todos os escopos</option>
          <option value="public">Público</option>
          <option value="user">Usuário</option>
        </select>
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        >
          <option value="">Todas entidades</option>
          <option value="video_models">video_models</option>
          <option value="effects">effects</option>
          <option value="styles">styles</option>
          <option value="media">media</option>
          <option value="prompt_template">prompt_template</option>
          <option value="api_keys">api_keys</option>
          <option value="cash_entry">cash_entry</option>
          <option value="wallet">wallet</option>
          <option value="job">job</option>
          <option value="feature_flag">feature_flag</option>
        </select>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        >
          <option value="">Todas ações</option>
          <option value="create">create</option>
          <option value="update">update</option>
          <option value="delete">delete</option>
          <option value="status_change">status_change</option>
          <option value="adjustment">adjustment</option>
        </select>
        <button
          type="button"
          onClick={() => {
            const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `data-ledger-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          className="px-3 py-2 rounded-lg bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/35 text-xs font-bold text-gold-300"
        >
          Exportar JSON
        </button>
      </div>

      <div className="space-y-2">
        {filtered.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setSelected(entry)}
            className="w-full text-left rounded-xl border border-zinc-800 bg-[#111111]/85 p-4 hover:border-gold-500/40 transition-colors"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase ${
                    entry.scope === 'public'
                      ? 'bg-sky-500/15 text-sky-400'
                      : 'bg-purple-500/15 text-purple-400'
                  }`}
                >
                  {entry.scope}
                </span>
                <span className="text-xs font-semibold text-zinc-100">
                  {entry.entityType} · {entry.action}
                </span>
                <span className="text-[11px] font-mono text-zinc-500">{entry.entityId}</span>
              </div>
              <span className="text-[11px] text-zinc-500">
                {entry.timestampIso.slice(0, 19).replace('T', ' ')}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1.5 truncate">
              {entry.reason || `Ator: ${entry.actor?.id}`}
            </p>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-[#111111]/60 p-8 text-center text-xs text-zinc-500">
            Nenhum registro encontrado para os filtros aplicados.
          </div>
        )}
      </div>

      {/* Side-by-side Diff Modal */}
      {selected && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-[#0a0a0a] border border-zinc-800 p-6 overflow-y-auto space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-100">
                Auditoria Diff — {selected.entityType}/{selected.entityId}
              </h2>
              <button type="button" onClick={() => setSelected(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            <div className="rounded-xl bg-zinc-900 p-3 border border-zinc-800 grid grid-cols-2 gap-2">
              <p className="text-zinc-300">
                <strong>ID:</strong> {selected.id}
              </p>
              <p className="text-zinc-300">
                <strong>Ator:</strong> {selected.actor?.id} ({selected.actor?.type})
              </p>
              <p className="text-zinc-300 col-span-2">
                <strong>Idempotency:</strong>{' '}
                <code className="text-gold-400">{selected.idempotencyKey}</code>
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <p className="text-rose-400 mb-1 font-semibold">BEFORE</p>
                <pre className="rounded-xl bg-zinc-900 p-3 border border-zinc-800 overflow-auto max-h-72 text-[11px] text-zinc-300">
                  {JSON.stringify(selected.before ?? null, null, 2)}
                </pre>
              </div>
              <div>
                <p className="text-gold-400 mb-1 font-semibold">AFTER</p>
                <pre className="rounded-xl bg-zinc-900 p-3 border border-zinc-800 overflow-auto max-h-72 text-[11px] text-zinc-300">
                  {JSON.stringify(selected.after ?? null, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
