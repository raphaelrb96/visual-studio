'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Activity,
  ArrowLeft,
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
  Loader2,
  Zap,
} from 'lucide-react';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import {
  cancelRenderJob,
  retryRenderJob,
  subscribeJobLogs,
} from '@/lib/job-queue-db';
import {
  JOB_PIPELINE_STEPS,
  JobLogEntry,
  JobLogLevel,
  RenderJobRecord,
} from '@/types/job-queue';

const LEVEL_COLOR: Record<JobLogLevel, string> = {
  INFO: 'text-slate-300',
  CMD: 'text-cyan-300',
  WARN: 'text-amber-300',
  ERR: 'text-rose-400',
};

export default function JobDetailsPage() {
  const params = useParams<{ jobId: string }>();
  const searchParams = useSearchParams();
  const jobId = params?.jobId;
  const brandId = searchParams.get('brandId') || '';

  const { user } = useAuth();
  const [job, setJob] = useState<RenderJobRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<JobLogEntry[]>([]);
  const [levelFilter, setLevelFilter] = useState<'ALL' | JobLogLevel>('ALL');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user?.uid || !brandId || !jobId) {
      setLoading(false);
      return;
    }

    const jobRef = doc(db, 'users', user.uid, 'brands', brandId, 'jobs', jobId);
    const unsub = onSnapshot(
      jobRef,
      (snap: { exists: () => boolean; id: string; data: () => unknown }) => {
        if (snap.exists()) {
          setJob({
            ...(snap.data() as Omit<RenderJobRecord, 'id'>),
            id: snap.id,
            brandId,
            uid: user.uid,
          });
        } else {
          setJob(null);
        }
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsub();
  }, [user?.uid, brandId, jobId]);

  useEffect(() => {
    if (!user?.uid || !brandId || !jobId) return;
    const unsub = subscribeJobLogs(user.uid, brandId, jobId, (entries) => {
      setLogs(entries);
    });
    return () => unsub();
  }, [user?.uid, brandId, jobId]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs.length]);

  const filteredLogs = useMemo(() => {
    if (levelFilter === 'ALL') return logs;
    return logs.filter((l) => l.level === levelFilter);
  }, [logs, levelFilter]);

  const activeStepIndex = useMemo(() => {
    if (!job) return -1;
    return JOB_PIPELINE_STEPS.findIndex((s) => s.status === job.status);
  }, [job]);

  const isPhaseZero = Boolean(job && job.status === 'queued' && logs.length === 0);

  const handleCopyPrompt = async () => {
    if (!job?.promptText) return;
    await navigator.clipboard.writeText(job.promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const handleExportLogs = (format: 'txt' | 'json') => {
    if (!job) return;
    const content =
      format === 'json'
        ? JSON.stringify({ job, logs }, null, 2)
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
    a.download = `job-${job.id}-logs.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-3 text-slate-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
        <span>Carregando detalhes do trabalho...</span>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-8 max-w-4xl mx-auto space-y-4">
        <Link
          href="/engine"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para Trabalhos
        </Link>
        <div className="p-10 rounded-2xl bg-[#0b101d] border border-slate-800 text-center text-sm text-slate-400">
          Trabalho não encontrado.
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      {/* Navegação & Header */}
      <div className="space-y-3">
        <Link
          href="/engine"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-cyan-300 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar para Trabalhos
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-cyan-400" />
              <h1 className="text-2xl font-black text-white">{job.title}</h1>
            </div>
            <p className="text-xs font-mono text-slate-400 mt-1">
              {job.brandId} • {job.styleId} • ID: {job.id}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {job.promptText && (
              <button
                onClick={handleCopyPrompt}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-xs font-bold text-white shadow-lg hover:opacity-95"
              >
                {copiedPrompt ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedPrompt ? 'Prompt Copiado!' : 'Copiar Prompt'}
              </button>
            )}

            {(job.status === 'failed' || job.status === 'cancelled') && user?.uid && (
              <button
                onClick={() => retryRenderJob(user.uid, job.brandId, job.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry
              </button>
            )}

            {job.status !== 'done' &&
              job.status !== 'failed' &&
              job.status !== 'cancelled' &&
              user?.uid && (
                <button
                  onClick={() => cancelRenderJob(user.uid, job.brandId, job.id)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-xs font-semibold text-rose-300 border border-rose-500/30"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Cancelar
                </button>
              )}

            <button
              onClick={() => handleExportLogs('txt')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              .TXT
            </button>
            <button
              onClick={() => handleExportLogs('json')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              .JSON
            </button>
          </div>
        </div>
      </div>

      {/* ALERTA DE FASE ZERO: Guia de Ativação por Notificação */}
      {isPhaseZero && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-indigo-500/10 to-cyan-500/10 border border-amber-400/40 space-y-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 flex-1">
              <h2 className="text-sm font-black text-amber-200">
                Fase Zero — Aguardando Ativação pela IA Local
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Nenhuma notificação foi recebida ainda para este trabalho. Para iniciar a produção:
              </p>
              <ol className="list-decimal list-inside text-xs text-slate-200 space-y-1">
                <li>
                  Clique em <strong>Copiar Prompt</strong> acima (ele já contém o <code>JOB_ID</code>, token e o manifest de assets).
                </li>
                <li>
                  Cole o prompt na sua plataforma de IA local (Antigravity / Claude) dentro de <code>c:\Users\Vaio\Desktop\Motions</code>.
                </li>
                <li>
                  Assim que a IA disparar a notificação inicial para o endpoint, este painel sairá da Fase Zero e exibirá cada etapa ao vivo.
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Timeline Visual */}
      <div className="bg-[#0b101d] border border-slate-800/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs text-slate-400">Etapa atual</span>
            <p className="text-sm font-bold text-white">{job.currentStep}</p>
          </div>
          <div className="flex items-center gap-3">
            {typeof job.currentFrame === 'number' &&
              typeof job.totalFrames === 'number' && (
                <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300">
                  Frame {job.currentFrame} / {job.totalFrames}
                </div>
              )}
            <span className="text-sm font-mono font-black text-cyan-400">
              {job.progress}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {JOB_PIPELINE_STEPS.map((step, idx) => {
            const isDone =
              job.status === 'done' ||
              (activeStepIndex > idx && activeStepIndex !== -1);
            const isCurrent = job.status === step.status;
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

        {job.errorMessage && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{job.errorMessage}</span>
          </div>
        )}
      </div>

      {/* Terminal Web ao Vivo */}
      <div className="bg-[#050811] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#0b101d] border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Logs em Tempo Real ({filteredLogs.length})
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
              Aguardando primeira notificação da IA local...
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
    </div>
  );
}
