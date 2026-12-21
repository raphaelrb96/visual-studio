'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AiModuleNav } from '@/components/admin/ia/AiModuleNav';
import type { AiUsageLog } from '@/types/ai';

export default function AiLogsPage() {
  const [logs, setLogs] = useState<AiUsageLog[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<AiUsageLog | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ limit: '100' });
    if (statusFilter) params.set('status', statusFilter);
    fetch(`/api/admin/ia/logs?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => json && setLogs(json.logs || []));
  }, [statusFilter]);

  const filtered = logs.filter((l) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      l.model.toLowerCase().includes(q) ||
      l.feature.toLowerCase().includes(q) ||
      l.inputSummary.toLowerCase().includes(q) ||
      l.outputSummary.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-bold text-zinc-100">IA & Custos — Registros de Uso</h1>
        <p className="text-xs text-zinc-400">Auditoria granular item a item com payload e tokens.</p>
      </div>

      <AiModuleNav />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por modelo, feature ou resumo..."
          className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        >
          <option value="">Todos os status</option>
          <option value="success">Sucesso</option>
          <option value="error">Erro</option>
        </select>
      </div>

      <div className="space-y-2">
        {filtered.map((log) => (
          <button
            key={log.id}
            onClick={() => setSelected(log)}
            className="w-full text-left rounded-xl border border-zinc-800 bg-[#111111]/85 p-4 hover:border-gold-500/40 transition-colors"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase ${
                    log.status === 'success'
                      ? 'bg-gold-500/15 text-gold-400'
                      : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  {log.status}
                </span>
                <span className="text-xs font-semibold text-zinc-100">{log.model}</span>
                <span className="text-xs text-zinc-500">· {log.feature}</span>
              </div>
              <span className="text-xs text-zinc-400">
                {log.tokens?.total || 0} tokens · {log.latencyMs}ms · R$ {(log.costBrl || 0).toFixed(4)}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-2 truncate">{log.inputSummary}</p>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-[#111111]/60 p-8 text-center text-xs text-zinc-500">
            Nenhum registro encontrado.
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/60 flex justify-end">
          <div className="w-full max-w-lg bg-[#0a0a0a] border-l border-zinc-800 p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-zinc-100">Detalhes da Execução</h2>
              <button onClick={() => setSelected(null)} className="text-zinc-400 hover:text-zinc-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-4 text-xs">
              <div className="rounded-lg bg-zinc-900 p-3 border border-zinc-800">
                <p className="text-zinc-400 mb-1 font-medium">Breakdown de Tokens</p>
                <p className="text-zinc-200">
                  Input: {selected.tokens?.input} · Output: {selected.tokens?.output} · Thinking:{' '}
                  {selected.tokens?.thinking} · Cached: {selected.tokens?.cached} · Total:{' '}
                  {selected.tokens?.total}
                </p>
              </div>
              {selected.errorMessage && (
                <div className="rounded-lg bg-rose-950/40 p-3 border border-rose-500/30 text-rose-300">
                  {selected.errorMessage}
                </div>
              )}
              <div>
                <p className="text-zinc-400 mb-1 font-medium">Input Payload</p>
                <pre className="rounded-lg bg-zinc-900 p-3 border border-zinc-800 overflow-x-auto text-[11px] text-zinc-300">
                  {JSON.stringify(selected.inputPayload || selected.inputSummary, null, 2)}
                </pre>
              </div>
              <div>
                <p className="text-zinc-400 mb-1 font-medium">Output Payload</p>
                <pre className="rounded-lg bg-zinc-900 p-3 border border-zinc-800 overflow-x-auto text-[11px] text-zinc-300">
                  {JSON.stringify(selected.outputPayload || selected.outputSummary, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
