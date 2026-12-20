'use client';

import React, { useEffect, useState } from 'react';
import { Activity, FileText, Loader2, Play, RefreshCw, X } from 'lucide-react';
import type { AdminJobItem, AdminJobTab } from '@/app/api/admin/jobs/route';

export default function AdminJobsPage() {
  const [tab, setTab] = useState<AdminJobTab>('jobs');
  const [statusFilter, setStatusFilter] = useState('');
  const [jobs, setJobs] = useState<AdminJobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsDrawerJob, setLogsDrawerJob] = useState<AdminJobItem | null>(null);
  const [logs, setLogs] = useState<Array<{ id: string; level: string; message: string; timestampIso: string }>>([]);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab });
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/admin/jobs?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setJobs(json.jobs || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, statusFilter]);

  const handleAction = async (docPath: string, action: 'retry' | 'cancel' | 'priority_high') => {
    const res = await fetch('/api/admin/jobs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ docPath, action }),
    });
    if (res.ok) load();
  };

  const openLogs = async (job: AdminJobItem) => {
    setLogsDrawerJob(job);
    setLogs([]);
    const res = await fetch(`/api/admin/jobs?logsFor=${encodeURIComponent(job.docPath)}`);
    if (res.ok) {
      const json = await res.json();
      setLogs(json.logs || []);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Activity className="w-5 h-5 text-gold-400" />
            Trabalhos, Planejamentos & Workers
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Leitura multi-tenant real via collectionGroup (<code className="text-gold-400">jobs / plans / videos</code>).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          >
            <option value="">Todos os status</option>
            <option value="queued">Na fila (queued)</option>
            <option value="rendering">Renderizando</option>
            <option value="done">Concluído (done)</option>
            <option value="failed">Falhou (failed)</option>
            <option value="ready">Pronto (plans)</option>
          </select>
          <button
            type="button"
            onClick={load}
            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-zinc-800 pb-3">
        {(
          [
            { id: 'jobs', label: 'Trabalhos (Jobs)' },
            { id: 'plans', label: 'Planejamentos (Plans)' },
            { id: 'videos', label: 'Vídeos Gerados' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
              tab === t.id
                ? 'bg-gold-500/15 border-gold-500/30 text-gold-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando {tab}...
        </div>
      ) : (
        <div className="space-y-2.5">
          {jobs.map((job) => (
            <div
              key={job.docPath}
              className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {job.videoUrl && (
                    <a
                      href={job.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-14 h-20 rounded-lg bg-black border border-zinc-800 overflow-hidden shrink-0 block"
                      title="Prévia MP4 (passe o cursor para reproduzir)"
                    >
                      <video
                        src={job.videoUrl}
                        muted
                        playsInline
                        preload="metadata"
                        onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                        onMouseLeave={(e) => {
                          e.currentTarget.pause();
                          e.currentTarget.currentTime = 0;
                        }}
                        className="w-full h-full object-cover"
                      />
                    </a>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-100 truncate">{job.title}</p>
                    <p className="text-[11px] text-zinc-400 font-mono truncate">
                      {job.docPath} · {job.modelId || '—'} · {job.styleId || '—'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-zinc-800 text-gold-300">
                    {job.status} ({job.progress}%)
                  </span>
                  {tab === 'jobs' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openLogs(job)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 text-xs"
                      >
                        <FileText className="w-3.5 h-3.5" /> Logs
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(job.docPath, 'retry')}
                        className="px-2.5 py-1 rounded-lg bg-gold-500/15 border border-gold-500/30 text-gold-300 text-xs font-semibold"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(job.docPath, 'priority_high')}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold"
                      >
                        Prioridade Alta
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(job.docPath, 'cancel')}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                    </>
                  )}
                  {job.videoUrl && (
                    <a
                      href={job.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-semibold"
                    >
                      <Play className="w-3 h-3" /> MP4
                    </a>
                  )}
                </div>
              </div>

              <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-gold-500 rounded-full"
                  style={{ width: `${Math.min(100, Math.max(0, job.progress))}%` }}
                />
              </div>

              {job.errorMessage && (
                <p className="text-[11px] text-rose-400 bg-rose-950/30 border border-rose-500/20 rounded p-2">
                  {job.errorMessage}
                </p>
              )}
            </div>
          ))}
          {jobs.length === 0 && (
            <div className="rounded-xl border border-zinc-800 bg-[#111111]/60 p-8 text-center text-xs text-zinc-500">
              Nenhum registro encontrado em {tab}.
            </div>
          )}
        </div>
      )}

      {logsDrawerJob && (
        <div className="fixed inset-0 z-50 bg-black/70 flex justify-end">
          <div className="w-full max-w-xl bg-[#0a0a0a] border-l border-zinc-800 p-5 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-100">Logs do Trabalho: {logsDrawerJob.title}</h2>
              <button type="button" onClick={() => setLogsDrawerJob(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            {logsDrawerJob.videoUrl && (
              <video controls src={logsDrawerJob.videoUrl} className="w-full max-h-56 rounded-xl border border-zinc-800" />
            )}
            <div className="space-y-1.5 font-mono text-[11px]">
              {logs.map((l) => (
                <div key={l.id} className="p-2 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                  <span className="text-zinc-500 mr-2">{l.timestampIso.slice(11, 19)}</span>
                  <span className="text-gold-400 mr-2">[{l.level}]</span>
                  {l.message}
                </div>
              ))}
              {logs.length === 0 && (
                <p className="text-zinc-500">Nenhum log registrado em subcoleção logs/.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
