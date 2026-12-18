'use client';

import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw, RotateCcw, XCircle, Loader2 } from 'lucide-react';

interface AdminJobRow {
  id: string;
  title: string;
  userId: string;
  status: string;
  errorMessage: string;
  createdAtIso: string;
}

export default function AdminJobsPage() {
  const [jobs, setJobs] = useState<AdminJobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await fetch(`/api/admin/jobs${qs}`);
      if (res.ok) {
        const json = await res.json();
        setJobs(Array.isArray(json.jobs) ? json.jobs : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleAction = async (id: string, action: 'retry' | 'cancel') => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      if (res.ok) await loadJobs();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            Jobs & Workers
          </h1>
          <p className="text-xs text-zinc-400">
            Auditoria global de jobs, reprocessamento e cancelamento na fila.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
          >
            <option value="">Todos os status</option>
            <option value="queued">queued</option>
            <option value="rendering">rendering</option>
            <option value="done">done</option>
            <option value="failed">failed</option>
            <option value="cancelled">cancelled</option>
          </select>

          <button
            type="button"
            onClick={loadJobs}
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
          Carregando jobs...
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-xs text-zinc-500">
          Nenhum job encontrado para este filtro.
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Título / ID</th>
                  <th className="px-4 py-3">Usuário</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Erro</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-zinc-900/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-white truncate max-w-xs">{job.title}</p>
                      <p className="text-[10px] font-mono text-zinc-500">{job.id}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                      {job.userId || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-zinc-200">
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-rose-300 max-w-xs truncate">
                      {job.errorMessage || '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === job.id}
                          onClick={() => handleAction(job.id, 'retry')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Retry
                        </button>
                        <button
                          type="button"
                          disabled={busyId === job.id}
                          onClick={() => handleAction(job.id, 'cancel')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 text-[11px] font-bold"
                        >
                          <XCircle className="w-3 h-3" />
                          Cancelar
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
