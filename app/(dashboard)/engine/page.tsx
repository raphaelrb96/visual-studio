'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Terminal,
  Download,
  RotateCcw,
  XCircle,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands } from '@/lib/brands-db';
import {
  cancelRenderJob,
  retryRenderJob,
  subscribeJobLogs,
  subscribeUserJobs,
} from '@/lib/job-queue-db';
import {
  JOB_PIPELINE_STEPS,
  JobLogEntry,
  JobLogLevel,
  RenderJobRecord,
  RenderJobStatus,
} from '@/types/job-queue';

const STATUS_BADGE: Record<RenderJobStatus, string> = {
  queued: 'bg-slate-800 text-slate-300 border-slate-700',
  downloading_assets: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  tts_audio: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  compiling: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  rendering: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  qa_check: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  done: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  cancelled: 'bg-slate-800/70 text-slate-400 border-slate-700',
};

const LEVEL_COLOR: Record<JobLogLevel, string> = {
  INFO: 'text-slate-300',
  CMD: 'text-cyan-300',
  WARN: 'text-amber-300',
  ERR: 'text-rose-400',
};

export default function EngineLogsPage() {
  const { user } = useAuth();
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [jobs, setJobs] = useState<RenderJobRecord[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [logs, setLogs] = useState<JobLogEntry[]>([]);
  const [levelFilter, setLevelFilter] = useState<'ALL' | JobLogLevel>('ALL');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrandIds(list.map((b) => b.id));
    });
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || brandIds.length === 0) {
      setJobs([]);
      return;
    }
    const unsub = subscribeUserJobs(user.uid, brandIds, (list) => {
      setJobs(list);
      setSelectedJobId((prev) => (!prev && list.length > 0 ? list[0].id : prev));
    });
    return () => unsub();
  }, [user?.uid, brandIds]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || jobs[0] || null,
    [jobs, selectedJobId]
  );

  useEffect(() => {
    if (!user?.uid || !selectedJob?.id || !selectedJob?.brandId) {
      setLogs([]);
      return;
    }
    const unsub = subscribeJobLogs(
      user.uid,
      selectedJob.brandId,
      selectedJob.id,
      (entries) => {
        setLogs(entries);
      }
    );
    return () => unsub();
  }, [user?.uid, selectedJob?.id, selectedJob?.brandId]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs.length]);

  const filteredLogs = useMemo(() => {
    if (levelFilter === 'ALL') return logs;
    return logs.filter((l) => l.level === levelFilter);
  }, [logs, levelFilter]);

  const activeStepIndex = useMemo(() => {
    if (!selectedJob) return -1;
    return JOB_PIPELINE_STEPS.findIndex((s) => s.status === selectedJob.status);
  }, [selectedJob]);

  const handleCopyPrompt = async () => {
    if (!selectedJob?.promptText) return;
    await navigator.clipboard.writeText(selectedJob.promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleExportLogs = (format: 'txt' | 'json') => {
    if (!selectedJob) return;
    const content =
      format === 'json'
        ? JSON.stringify({ job: selectedJob, logs }, null, 2)
        : logs
            .map(
              (l) =>
                `[${l.level}] [${l.step}] ${l.command ? `$ ${l.command} | ` : ''}${l.message}`
            )
            .join('\n');

    const blob = new Blob([content], {
      type: format === 'json' ? 'application/json' : 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `job-${selectedJob.id}-logs.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-cyan-400" />
            <h1 className="text-2xl font-black tracking-tight text-white">
              Motor & Logs (Live)
            </h1>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Acompanhe a fila de renderização, etapas do pipeline e comandos em tempo real.
          </p>
        </div>

        {selectedJob && (
          <div className="flex flex-wrap items-center gap-2">
            {selectedJob.promptText && (
              <button
                onClick={handleCopyPrompt}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors"
              >
                {copiedPrompt ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-cyan-400" />
                )}
                {copiedPrompt ? 'Prompt Copiado' : 'Copiar Prompt'}
              </button>
            )}

            {(selectedJob.status === 'failed' || selectedJob.status === 'cancelled') && user?.uid && (
              <button
                onClick={() => retryRenderJob(user.uid, selectedJob.brandId, selectedJob.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry
              </button>
            )}

            {selectedJob.status !== 'done' &&
              selectedJob.status !== 'failed' &&
              selectedJob.status !== 'cancelled' &&
              user?.uid && (
                <button
                  onClick={() => cancelRenderJob(user.uid, selectedJob.brandId, selectedJob.id)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-xs font-semibold text-rose-300 border border-rose-500/30 transition-colors"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Cancelar
                </button>
              )}

            <button
              onClick={() => handleExportLogs('txt')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              .TXT
            </button>
            <button
              onClick={() => handleExportLogs('json')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              .JSON
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Fila de Jobs */}
        <div className="lg:col-span-4 bg-[#0b101d] border border-slate-800/80 rounded-2xl p-4 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
              Fila de Trabalhos ({jobs.length})
            </h2>
          </div>

          {jobs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Nenhum job registrado ainda. Crie um vídeo em &ldquo;Criar Vídeo&rdquo; para iniciar.
            </div>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {jobs.map((job) => {
                const isSelected = selectedJob?.id === job.id;
                return (
                  <button
                    key={job.id}
                    onClick={() => setSelectedJobId(job.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      isSelected
                        ? 'bg-indigo-950/40 border-cyan-500/50'
                        : 'bg-slate-900/50 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-bold text-white truncate">
                        {job.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          STATUS_BADGE[job.status]
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span>
                        {job.brandId} • {job.styleId}
                      </span>
                      <span className="font-mono text-cyan-400">{job.progress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, job.progress))}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Detalhes + Timeline + Terminal */}
        <div className="lg:col-span-8 space-y-6">
          {selectedJob ? (
            <>
              {/* Timeline Visual */}
              <div className="bg-[#0b101d] border border-slate-800/80 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-slate-400">
                      JOB_ID: <span className="text-cyan-400">{selectedJob.id}</span>
                    </p>
                    <p className="text-sm font-semibold text-slate-200 mt-0.5">
                      {selectedJob.currentStep}
                    </p>
                  </div>
                  {typeof selectedJob.currentFrame === 'number' &&
                    typeof selectedJob.totalFrames === 'number' && (
                      <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300">
                        Frame {selectedJob.currentFrame} / {selectedJob.totalFrames}
                      </div>
                    )}
                </div>

                {/* Pipeline Steps */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                  {JOB_PIPELINE_STEPS.map((step, idx) => {
                    const isDone =
                      selectedJob.status === 'done' ||
                      (activeStepIndex > idx && activeStepIndex !== -1);
                    const isCurrent = selectedJob.status === step.status;
                    return (
                      <div
                        key={step.status}
                        className={`p-2.5 rounded-xl border text-center transition-all ${
                          isCurrent
                            ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                            : isDone
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-slate-900/50 border-slate-800 text-slate-500'
                        }`}
                      >
                        <div className="flex justify-center mb-1">
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : isCurrent ? (
                            <Play className="w-4 h-4 text-cyan-400 animate-pulse" />
                          ) : (
                            <Clock className="w-4 h-4 opacity-50" />
                          )}
                        </div>
                        <span className="text-[11px] font-semibold block leading-tight">
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {selectedJob.errorMessage && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{selectedJob.errorMessage}</span>
                  </div>
                )}
              </div>

              {/* Terminal Web ao Vivo */}
              <div className="bg-[#050811] border border-slate-800 rounded-2xl overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#0b101d] border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Terminal Live ({filteredLogs.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(['ALL', 'INFO', 'CMD', 'WARN', 'ERR'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => setLevelFilter(lvl)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          levelFilter === lvl
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 font-mono text-xs space-y-1.5 max-h-[420px] overflow-y-auto">
                  {filteredLogs.length === 0 ? (
                    <p className="text-slate-600">
                      Aguardando eventos de telemetria para este job...
                    </p>
                  ) : (
                    filteredLogs.map((log) => (
                      <div key={log.id} className="leading-relaxed break-words">
                        <span className="text-slate-500 mr-2">[{log.step}]</span>
                        <span className={`font-bold mr-2 ${LEVEL_COLOR[log.level]}`}>
                          [{log.level}]
                        </span>
                        {log.command && (
                          <span className="text-cyan-300 mr-2">$ {log.command}</span>
                        )}
                        <span className="text-slate-200">{log.message}</span>
                        {typeof log.frame === 'number' && (
                          <span className="text-slate-500 ml-2">
                            (frame {log.frame}
                            {log.totalFrames ? `/${log.totalFrames}` : ''})
                          </span>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={terminalEndRef} />
                </div>
              </div>
            </>
          ) : (
            <div className="bg-[#0b101d] border border-slate-800/80 rounded-2xl p-12 text-center text-sm text-slate-500">
              Selecione um trabalho na fila para visualizar os logs e o progresso em tempo real.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
