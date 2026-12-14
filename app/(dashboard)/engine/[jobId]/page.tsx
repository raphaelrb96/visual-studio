'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import {
  Activity,
  ArrowLeft,
  Terminal,
  XCircle,
  Trash2,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
  Loader2,
  Zap,
  Layers,
} from 'lucide-react';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands } from '@/lib/brands-db';
import {
  cancelRenderJob,
  respondToJobApprovalGate,
  subscribeJobLogs,
  subscribeUserJobs,
} from '@/lib/job-queue-db';
import {
  ACTIVE_JOB_STATUSES,
  JOB_PIPELINE_STEPS,
  JobLogEntry,
  JobLogLevel,
  RenderJobRecord,
} from '@/types/job-queue';
import { buildSecureDispatchJson } from '@/lib/prompt-manifest';

const LEVEL_COLOR: Record<JobLogLevel, string> = {
  INFO: 'text-slate-300',
  CMD: 'text-cyan-300',
  WARN: 'text-amber-300',
  ERR: 'text-rose-400',
};

const PRIORITY_WEIGHT: Record<string, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

function getCreatedMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && 'seconds' in (val as Record<string, unknown>)) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export default function JobDetailsPage() {
  const router = useRouter();
  const params = useParams<{ jobId: string }>();
  const searchParams = useSearchParams();
  const jobId = params?.jobId;
  const brandId = searchParams.get('brandId') || '';

  const { user } = useAuth();
  const [job, setJob] = useState<RenderJobRecord | null>(null);
  const [allJobs, setAllJobs] = useState<RenderJobRecord[]>([]);
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<JobLogEntry[]>([]);
  const [levelFilter, setLevelFilter] = useState<'ALL' | JobLogLevel>('ALL');
  const [copiedJson, setCopiedJson] = useState(false);
  const [approvalFeedback, setApprovalFeedback] = useState('');
  const [approvalBusy, setApprovalBusy] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrandIds(list.map((b) => b.id));
    });
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || brandIds.length === 0) return;
    const unsub = subscribeUserJobs(user.uid, brandIds, setAllJobs);
    return () => unsub();
  }, [user?.uid, brandIds]);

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

  const queueContext = useMemo(() => {
    const runningJob =
      allJobs.find(
        (j) =>
          j.id !== jobId &&
          ACTIVE_JOB_STATUSES.includes(j.status) &&
          j.status !== 'queued'
      ) || null;

    const queuedList = [...allJobs]
      .filter((j) => j.status === 'queued')
      .sort((a, b) => {
        const pw = (PRIORITY_WEIGHT[a.priority] ?? 1) - (PRIORITY_WEIGHT[b.priority] ?? 1);
        if (pw !== 0) return pw;
        return getCreatedMs(a.createdAt) - getCreatedMs(b.createdAt);
      });

    const queuePosition = queuedList.findIndex((j) => j.id === jobId) + 1;
    const firstQueued = queuedList[0] || null;

    return {
      runningJob,
      queuedCount: queuedList.length,
      queuePosition,
      firstQueued,
    };
  }, [allJobs, jobId]);

  const isPhaseZero = Boolean(job && job.status === 'queued' && logs.length === 0);
  const isActive = Boolean(job && ACTIVE_JOB_STATUSES.includes(job.status));

  const handleCopyJobJson = async () => {
    if (!job) return;
    const jsonText = buildSecureDispatchJson({
      uid: job.uid,
      brandId: job.brandId,
      jobId: job.id,
      jobToken: job.jobToken,
      executionMode: job.executionMode || 'turbo',
    });
    await navigator.clipboard.writeText(jsonText);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2500);
  };

  const handleDeleteJob = async () => {
    if (!user?.uid || !job) return;
    await deleteDoc(doc(db, 'users', user.uid, 'brands', job.brandId, 'jobs', job.id));
    router.push('/engine');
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopyJobJson}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-xs font-bold text-white shadow-lg hover:opacity-95"
            >
              {copiedJson ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedJson ? 'Copiado!' : 'Copiar JSON'}
            </button>

            {isActive && user?.uid ? (
              <button
                onClick={() => cancelRenderJob(user.uid, job.brandId, job.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-xs font-semibold text-rose-300 border border-rose-500/30"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancelar
              </button>
            ) : (
              <button
                onClick={handleDeleteJob}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-xs font-semibold text-rose-300 border border-rose-500/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Apagar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* PORTÃO DE APROVAÇÃO (MODO MANUAL) */}
      {(job.status === 'awaiting_approval' || job.approvalGate?.decision === 'pending') &&
        user?.uid && (
          <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-[#0b101d] to-indigo-950/40 border border-amber-400/50 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  Modo Manual • Aprovação Necessária
                </span>
                <h2 className="text-base font-black text-white mt-0.5">
                  {job.approvalGate?.title || 'Aguardando sua aprovação para avançar'}
                </h2>
                {job.approvalGate?.summary && (
                  <p className="text-xs text-slate-300 mt-1">{job.approvalGate.summary}</p>
                )}
              </div>
            </div>

            {job.approvalGate?.content && (
              <div className="p-3.5 rounded-xl bg-black/50 border border-slate-800 max-h-60 overflow-y-auto">
                <pre className="text-xs text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                  {job.approvalGate.content}
                </pre>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={approvalFeedback}
                onChange={(e) => setApprovalFeedback(e.target.value)}
                placeholder="Comentário ou ajuste opcional (caso peça revisão)..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
              <button
                disabled={approvalBusy}
                onClick={async () => {
                  setApprovalBusy(true);
                  try {
                    await respondToJobApprovalGate(
                      user.uid,
                      job.brandId,
                      job.id,
                      'changes_requested',
                      approvalFeedback
                    );
                    setApprovalFeedback('');
                  } finally {
                    setApprovalBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 border border-amber-500/30 disabled:opacity-50"
              >
                Solicitar Ajustes
              </button>
              <button
                disabled={approvalBusy}
                onClick={async () => {
                  setApprovalBusy(true);
                  try {
                    await respondToJobApprovalGate(
                      user.uid,
                      job.brandId,
                      job.id,
                      'approved'
                    );
                  } finally {
                    setApprovalBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-500 text-xs font-bold text-white shadow-lg hover:opacity-95 disabled:opacity-50"
              >
                Aprovar e Continuar
              </button>
            </div>
          </div>
        )}

      {/* CONTAINER HÍBRIDO DE FASE ZERO / STATUS DA FILA (Paleta Indigo/Cyan) */}
      {isPhaseZero && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-950/60 via-[#0b101d] to-cyan-950/40 border border-cyan-500/40 space-y-3">
          {queueContext.runningJob ? (
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-300 shrink-0">
                <Play className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h2 className="text-sm font-black text-cyan-200">
                  Na Fila — Outro Trabalho Está em Execução Agora
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  O trabalho{' '}
                  <Link
                    href={`/engine/${queueContext.runningJob.id}?brandId=${encodeURIComponent(queueContext.runningJob.brandId)}`}
                    className="text-cyan-300 font-bold underline hover:text-cyan-200"
                  >
                    {queueContext.runningJob.title}
                  </Link>{' '}
                  está em execução ({queueContext.runningJob.progress}%). Assim que ele terminar, a IA local puxará este trabalho automaticamente da fila.
                </p>
              </div>
            </div>
          ) : queueContext.queuePosition > 1 && queueContext.firstQueued ? (
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h2 className="text-sm font-black text-indigo-200">
                  Posição #{queueContext.queuePosition} na Fila ({queueContext.queuedCount} aguardando)
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Não há nenhum trabalho rodando no momento, mas{' '}
                  <Link
                    href={`/engine/${queueContext.firstQueued.id}?brandId=${encodeURIComponent(queueContext.firstQueued.brandId)}`}
                    className="text-cyan-300 font-bold underline hover:text-cyan-200"
                  >
                    {queueContext.firstQueued.title}
                  </Link>{' '}
                  está na frente na fila. Se quiser iniciar por este trabalho aqui agora, clique em <strong>Copiar JSON</strong> e cole na sua IA local.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-300 shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h2 className="text-sm font-black text-cyan-200">
                  Fase Zero — Pronto para Ativação ({queueContext.queuedCount} na fila)
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Este é o próximo trabalho da fila. Nenhuma notificação foi recebida ainda:
                </p>
                <ol className="list-decimal list-inside text-xs text-slate-200 space-y-1">
                  <li>
                    Clique em <strong>Copiar JSON</strong> acima.
                  </li>
                  <li>
                    Cole o JSON na sua IA local dentro de <code>c:\Users\Vaio\Desktop\Motions</code>.
                  </li>
                  <li>
                    Assim que a IA enviar a notificação inicial, os logs aparecerão aqui em tempo real e os próximos itens da fila serão puxados automaticamente.
                  </li>
                </ol>
              </div>
            </div>
          )}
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
              <div key={log.id} className="leading-relaxed break-words space-y-1.5">
                <div>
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

                {log.details?.type === 'ai_image_input' && (
                  <div className="ml-4 p-2.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-cyan-300">
                        Imagem IA {log.details.index}/{log.details.total}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {log.details.localPath}
                      </span>
                    </div>
                    {log.details.visualIntent && (
                      <p className="text-[11px] text-indigo-200">
                        Intenção: {log.details.visualIntent}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-300 font-sans">
                      Prompt: {log.details.prompt}
                    </p>
                  </div>
                )}

                {log.details?.type === 'public_media_url' && (
                  <div className="ml-4 p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        Query: {log.details.query}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.details.accepted
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {log.details.accepted ? 'ACEITA' : 'DESCARTADA'}
                      </span>
                    </div>
                    <a
                      href={log.details.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-cyan-400 underline break-all block"
                    >
                      {log.details.url}
                    </a>
                    <p className="text-[11px] text-slate-300 font-sans">
                      Motivo: {log.details.reason}
                    </p>
                  </div>
                )}

                {log.details?.type === 'favorite_audio_sync' && (
                  <div className="ml-4 p-2.5 rounded-xl bg-violet-950/30 border border-violet-500/30 text-[11px] text-violet-200">
                    ★ {log.details.totalFavorites} áudio(s)/SFX favoritos sincronizados —{' '}
                    {log.details.rolesSummary}
                  </div>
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
