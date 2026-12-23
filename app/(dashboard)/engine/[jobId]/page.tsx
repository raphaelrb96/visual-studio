'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';
import { deleteDoc, doc, getDoc, onSnapshot } from 'firebase/firestore';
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
import { JobNodeGraphCanvas } from '@/components/studio/JobNodeGraphCanvas';

const LEVEL_COLOR: Record<JobLogLevel, string> = {
  INFO: 'text-zinc-300',
  CMD: 'text-gold-300',
  WARN: 'text-gold-300',
  ERR: 'text-zinc-400',
};

const PRIORITY_WEIGHT: Record<string, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

function formatDurationMs(ms?: number | null): string {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.round(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function getTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && 'seconds' in (val as Record<string, unknown>)) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export default function JobDetailsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams<{ jobId: string }>();
  const searchParams = useSearchParams();
  const isAdminRoute = pathname?.startsWith('/admin') ?? false;
  const jobsListHref = isAdminRoute ? '/admin/jobs' : '/engine';
  const videosHref = isAdminRoute ? '/admin/videos' : '/videos';
  const engineBaseHref = isAdminRoute ? '/admin/engine' : '/engine';
  const jobId = params?.jobId;
  const brandId = searchParams.get('brandId') || '';

  const { user } = useAuth();
  const targetUid = (isAdminRoute && searchParams.get('uid')) || user?.uid || '';
  const [job, setJob] = useState<RenderJobRecord | null>(null);
  const [allJobs, setAllJobs] = useState<RenderJobRecord[]>([]);
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<JobLogEntry[]>([]);
  const [levelFilter, setLevelFilter] = useState<'ALL' | JobLogLevel>('ALL');
  const [copiedJson, setCopiedJson] = useState(false);
  const [promptPreview, setPromptPreview] = useState<string | null>(null);
  const [preloadedPrompt, setPreloadedPrompt] = useState<string>('');
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [approvalFeedback, setApprovalFeedback] = useState('');
  const [approvalBusy, setApprovalBusy] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!targetUid) return;
    const unsub = subscribeUserBrands(targetUid, (list) => {
      setBrandIds(list.map((b) => b.id));
    });
    return () => unsub();
  }, [targetUid]);

  useEffect(() => {
    if (!targetUid || brandIds.length === 0) return;
    const unsub = subscribeUserJobs(targetUid, brandIds, setAllJobs);
    return () => unsub();
  }, [targetUid, brandIds]);

  useEffect(() => {
    if (!targetUid || !brandId || !jobId) {
      setLoading(false);
      return;
    }

    const jobRef = doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId);
    const unsub = onSnapshot(
      jobRef,
      (snap: { exists: () => boolean; id: string; data: () => unknown }) => {
        if (snap.exists()) {
          setJob({
            ...(snap.data() as Omit<RenderJobRecord, 'id'>),
            id: snap.id,
            brandId,
            uid: targetUid,
          });
        } else {
          setJob(null);
        }
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsub();
  }, [targetUid, brandId, jobId]);

  useEffect(() => {
    if (!targetUid || !brandId || !jobId) return;
    const unsub = subscribeJobLogs(targetUid, brandId, jobId, (entries) => {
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
        return getTimestampMs(a.createdAt) - getTimestampMs(b.createdAt);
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

  useEffect(() => {
    if (!job || !targetUid) {
      setPreloadedPrompt('');
      return;
    }
    setPreloadedPrompt(job.promptText || '');
    let cancelled = false;
    fetch(
      `/api/studio/jobs/next?uid=${encodeURIComponent(targetUid)}&brandId=${encodeURIComponent(job.brandId)}&jobId=${encodeURIComponent(job.id)}&token=${encodeURIComponent(job.jobToken || '')}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.job?.promptText) {
          setPreloadedPrompt(String(data.job.promptText));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [job?.id, job?.brandId, job?.jobToken, job?.promptText, targetUid]);

  const fetchUniversalWorkerPrompt = async (): Promise<string> => {
    if (!job) return '';
    try {
      let planDoc: Record<string, unknown> | null = null;
      const planId = (job as unknown as { planId?: string; plannedJobId?: string }).planId ||
        (job as unknown as { plannedJobId?: string }).plannedJobId;
      if (planId && targetUid && job.brandId) {
        try {
          const planSnap = await getDoc(
            doc(db, 'users', targetUid, 'brands', job.brandId, 'plans', planId)
          );
          if (planSnap.exists()) {
            const { generatedPrompt: _gp, ...cleanPlan } = planSnap.data() as Record<string, unknown>;
            planDoc = { id: planSnap.id, ...cleanPlan };
          }
        } catch {
          // fallback para dados do job
        }
      }

      const { promptText: _omit, ...cleanJob } = job as unknown as Record<string, unknown>;
      const resolvedScenes =
        (planDoc?.scenes as unknown[]) ||
        (planDoc?.blocks as unknown[]) ||
        (cleanJob.scenes as unknown[]) ||
        (cleanJob.plannedScenes as unknown[]) ||
        [];

      const res = await fetch('/api/studio/prompts/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'worker_job',
          forceRefresh: true,
          params: {
            deliveryMode: 'manual_copy',
            appUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
            uid: user?.uid || job.uid,
            brandId: job.brandId,
            jobId: job.id,
            jobToken: job.jobToken,
            title: job.title,
            idea: String(planDoc?.idea || job.title),
            styleId: job.styleId,
            currentItem: planDoc || cleanJob,
            scenesBatch: resolvedScenes,
          },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.prompt) return String(json.prompt);
      }
    } catch {
      // Fallback para prompt pré-carregado do job
    }
    return preloadedPrompt || job.promptText || '';
  };

  const handleCopyJobPrompt = async () => {
    if (!job) return;
    const text = await fetchUniversalWorkerPrompt();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2500);
  };

  const handleOpenPromptPreview = async () => {
    if (!job) return;
    setPromptPreview('');
    setLoadingPrompt(true);
    try {
      const text = await fetchUniversalWorkerPrompt();
      if (text) {
        setPromptPreview(text);
        return;
      }
      const res = await fetch(
        `/api/studio/jobs/next?uid=${encodeURIComponent(targetUid || job.uid)}&brandId=${encodeURIComponent(job.brandId)}&jobId=${encodeURIComponent(job.id)}&token=${encodeURIComponent(job.jobToken || '')}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.job?.promptText) {
          setPreloadedPrompt(String(data.job.promptText));
          setPromptPreview(String(data.job.promptText));
          return;
        }
      }
    } catch {
      // fallback
    } finally {
      setLoadingPrompt(false);
    }
    setPromptPreview(job.promptText || '');
  };

  const handleDeleteJob = async () => {
    if (!user?.uid || !job) return;
    await deleteDoc(doc(db, 'users', user.uid, 'brands', job.brandId, 'jobs', job.id));
    router.push(jobsListHref);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-3 text-zinc-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
        <span>Carregando detalhes do trabalho...</span>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-8 max-w-4xl mx-auto space-y-4">
        <Link
          href={jobsListHref}
          className="inline-flex items-center gap-2 text-xs font-bold text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para Trabalhos
        </Link>
        <div className="p-10 rounded-2xl bg-[#0a0a0a] border border-zinc-800 text-center text-sm text-zinc-400">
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
          href={jobsListHref}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-gold-300 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar para Trabalhos
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-gold-400" />
              <h1 className="text-2xl font-black text-white">{job.title}</h1>
            </div>
            <p className="text-xs font-mono text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
              <span>{job.brandId} • {job.styleId} • ID: {job.id}</span>
              <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-[10px] font-bold text-violet-300">
                {job.executionEngine === 'cloud_api' ? 'API Nuvem' : 'Motor Local v5.0'}
              </span>
              <Link
                href={`/editor?style=${encodeURIComponent(job.styleId || 'neon-line')}`}
                className="px-2.5 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/40 text-[10px] font-bold text-gold-300 hover:bg-gold-500/25"
              >
                Abrir no Editor NLE →
              </Link>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {job.status === 'done' && (
              <Link
                href={`${videosHref}?videoId=${encodeURIComponent(job.id)}`}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-xs font-bold text-emerald-300 border border-emerald-500/40"
              >
                <Play className="w-3.5 h-3.5" />
                Ver Vídeo Gerado
              </Link>
            )}
            <button
              onClick={handleOpenPromptPreview}
              disabled={loadingPrompt}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-xs font-bold text-black shadow-lg hover:opacity-95"
            >
              <Copy className="w-3.5 h-3.5" />
              Copiar Prompt
            </button>

            {isActive && user?.uid ? (
              <button
                onClick={() => cancelRenderJob(user.uid, job.brandId, job.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-600/20 hover:bg-zinc-600/30 text-xs font-semibold text-zinc-300 border border-zinc-500/30"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancelar
              </button>
            ) : (
              <button
                onClick={handleDeleteJob}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-600/20 hover:bg-zinc-600/30 text-xs font-semibold text-zinc-300 border border-zinc-500/30"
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
          <div className="p-5 rounded-2xl bg-gradient-to-r from-gold-500/15 via-[#0a0a0a] to-[#050505] border border-gold-400/50 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gold-300">
                  {job.approvalGate?.stage === 'blocks_approval'
                    ? 'Modo Manual • Checkpoint de Blocos (10s)'
                    : 'Modo Manual • Aprovação Necessária'}
                </span>
                <h2 className="text-base font-black text-white mt-0.5">
                  {job.approvalGate?.title || 'Aguardando sua aprovação para avançar'}
                </h2>
                {job.approvalGate?.summary && (
                  <p className="text-xs text-zinc-300 mt-1">{job.approvalGate.summary}</p>
                )}
              </div>
            </div>

            {job.approvalGate?.content && (
              <div className="p-3.5 rounded-xl bg-black/50 border border-zinc-800 max-h-60 overflow-y-auto">
                <pre className="text-xs text-zinc-200 whitespace-pre-wrap font-sans leading-relaxed">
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
                className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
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
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-gold-300 border border-gold-500/30 disabled:opacity-50"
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
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-xs font-bold text-black shadow-lg hover:opacity-95 disabled:opacity-50"
              >
                Aprovar e Continuar
              </button>
            </div>
          </div>
        )}

      {/* CONTAINER HÍBRIDO DE FASE ZERO / STATUS DA FILA (Paleta Indigo/Cyan) */}
      {isPhaseZero && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a] to-[#050505] border border-gold-500/40 space-y-3">
          {queueContext.runningJob ? (
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-gold-500/15 text-gold-300 shrink-0">
                <Play className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h2 className="text-sm font-black text-gold-200">
                  Na Fila — Outro Trabalho Está em Execução Agora
                </h2>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  O trabalho{' '}
                  <Link
                    href={`${engineBaseHref}/${queueContext.runningJob.id}?brandId=${encodeURIComponent(queueContext.runningJob.brandId)}${isAdminRoute && targetUid ? `&uid=${encodeURIComponent(targetUid)}` : ''}`}
                    className="text-gold-300 font-bold underline hover:text-gold-200"
                  >
                    {queueContext.runningJob.title}
                  </Link>{' '}
                  está em execução ({queueContext.runningJob.progress}%). Assim que ele terminar, a IA local puxará este trabalho automaticamente da fila.
                </p>
              </div>
            </div>
          ) : queueContext.queuePosition > 1 && queueContext.firstQueued ? (
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-gold-500/20 text-gold-300 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h2 className="text-sm font-black text-gold-200">
                  Posição #{queueContext.queuePosition} na Fila ({queueContext.queuedCount} aguardando)
                </h2>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Não há nenhum trabalho rodando no momento, mas{' '}
                  <Link
                    href={`${engineBaseHref}/${queueContext.firstQueued.id}?brandId=${encodeURIComponent(queueContext.firstQueued.brandId)}${isAdminRoute && targetUid ? `&uid=${encodeURIComponent(targetUid)}` : ''}`}
                    className="text-gold-300 font-bold underline hover:text-gold-200"
                  >
                    {queueContext.firstQueued.title}
                  </Link>{' '}
                  está na frente na fila. Se quiser iniciar por este trabalho aqui agora, clique em <strong>Copiar JSON</strong> e cole na sua IA local.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-gold-500/15 text-gold-300 shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h2 className="text-sm font-black text-gold-200">
                  Fase Zero — Pronto para Ativação ({queueContext.queuedCount} na fila)
                </h2>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Este é o próximo trabalho da fila. Nenhuma notificação foi recebida ainda:
                </p>
                <ol className="list-decimal list-inside text-xs text-zinc-200 space-y-1">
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
      <div className="bg-[#0a0a0a] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs text-zinc-400">Etapa atual</span>
            <p className="text-sm font-bold text-white">{job.currentStep}</p>
          </div>
          <div className="flex items-center gap-3">
            {typeof job.currentFrame === 'number' &&
              typeof job.totalFrames === 'number' && (
                <div className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-gold-300">
                  Frame {job.currentFrame} / {job.totalFrames}
              </div>
              )}
            <span className="text-sm font-mono font-black text-gold-400">
              {job.progress}%
            </span>
          </div>
        </div>

        <div className="mb-4">
          <JobNodeGraphCanvas
            uid={targetUid}
            brandId={job.brandId || brandId}
            jobId={job.id || jobId}
            initialGraph={job.microjobGraph || null}
            initialProviderProfile={job.providerProfile}
            isAdmin={isAdminRoute}
          />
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
                    ? 'bg-gold-500/15 border-gold-400/60 text-gold-200'
                    : isDone
                    ? 'bg-gold-500/10 border-gold-500/30 text-gold-300'
                    : 'bg-zinc-900/50 border-zinc-800 text-zinc-500'
                }`}
              >
                <div className="flex justify-center mb-1">
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-gold-400" />
                  ) : isCurrent ? (
                    <Play className="w-4 h-4 text-gold-400 animate-pulse" />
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
          <div className="flex items-start gap-2 p-3 rounded-xl bg-zinc-500/10 border border-zinc-500/30 text-xs text-zinc-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{job.errorMessage}</span>
          </div>
        )}
      </div>

      {/* Monitor Escalável de Blocos (10s / Bloco) */}
      {((job.blocksState && job.blocksState.length > 0) || (job.totalBlocks && job.totalBlocks > 0)) && (
        <div className="bg-[#0a0a0a] border border-zinc-800/80 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-gold-400" />
              <h3 className="text-xs font-black uppercase tracking-wider text-white">
                Blocos Escaláveis ({job.blockSizeSec || 10}s / bloco)
              </h3>
            </div>
            <span className="text-xs font-mono text-gold-300">
              Bloco {job.currentBlock || 0} / {job.totalBlocks || job.blocksState?.length || 0} •{' '}
              {(job.blocksState || []).filter((b) => b.status === 'done').length} concluído(s)
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
            {(job.blocksState && job.blocksState.length > 0
              ? job.blocksState
              : Array.from({ length: job.totalBlocks || 0 }, (_, idx) => ({
                  index: idx + 1,
                  startSec: idx * (job.blockSizeSec || 10),
                  endSec: (idx + 1) * (job.blockSizeSec || 10),
                  subStage: 'pending',
                  status: 'pending' as const,
                }))
            ).map((blk) => (
              <div
                key={blk.index}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  blk.status === 'done'
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                    : blk.status === 'running'
                    ? 'bg-gold-500/15 border-gold-400/60 text-gold-200'
                    : blk.status === 'failed'
                    ? 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                    : 'bg-zinc-900/60 border-zinc-800 text-zinc-400'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>Bloco {blk.index}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {blk.startSec}–{blk.endSec}s
                  </span>
              </div>
                <span className="text-[10px] block mt-1 truncate opacity-90">
                  {blk.subStage}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resumo de Execução (Tempo Total, Modelo e Tokens) */}
      {(job.status === 'done' ||
        typeof job.durationMs === 'number' ||
        typeof job.tokensUsed === 'number' ||
        Boolean(job.modelUsed) ||
        Boolean(job.startedAt)) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[#0a0a0a] border border-zinc-800/80 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                Tempo Total do Trabalho
              </span>
              <span className="text-base font-black font-mono text-white mt-0.5 block">
                {(() => {
                  const computedMs =
                    typeof job.durationMs === 'number' && job.durationMs > 0
                      ? job.durationMs
                      : getTimestampMs(job.finishedAt) > 0 && getTimestampMs(job.startedAt) > 0
                        ? getTimestampMs(job.finishedAt) - getTimestampMs(job.startedAt)
                        : 0;
                  return computedMs > 0
                    ? formatDurationMs(computedMs)
                    : job.status === 'done'
                      ? 'Concluído'
                      : 'Em andamento';
                })()}
              </span>
            </div>
            <Clock className="w-5 h-5 text-gold-400 shrink-0" />
          </div>

          <div className="p-4 rounded-2xl bg-[#0a0a0a] border border-zinc-800/80 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                Tokens Gastos
              </span>
              <span className="text-base font-black font-mono text-gold-300 mt-0.5 block">
                {typeof job.tokensUsed === 'number'
                  ? job.tokensUsed.toLocaleString('pt-BR')
                  : 'Não informado'}
              </span>
              {(typeof job.inputTokens === 'number' || typeof job.outputTokens === 'number') && (
                <span className="text-[10px] font-mono text-zinc-500 block">
                  In: {(job.inputTokens || 0).toLocaleString('pt-BR')} · Out:{' '}
                  {(job.outputTokens || 0).toLocaleString('pt-BR')}
                </span>
              )}
            </div>
            <Zap className="w-5 h-5 text-gold-400 shrink-0" />
          </div>

          <div className="p-4 rounded-2xl bg-[#0a0a0a] border border-zinc-800/80 flex items-center justify-between">
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                Modelo Utilizado
              </span>
              <span className="text-sm font-black text-white mt-0.5 block truncate">
                {job.modelUsed || 'Não informado'}
              </span>
            </div>
            <Activity className="w-5 h-5 text-gold-400 shrink-0" />
          </div>
        </div>
      )}

      {/* Terminal Web ao Vivo */}
      <div className="bg-[#050505] border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#0a0a0a] border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-gold-400" />
            <span className="text-xs font-bold text-zinc-200 uppercase tracking-wider">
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
                    ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 font-mono text-xs space-y-1.5 max-h-[420px] overflow-y-auto">
          {filteredLogs.length === 0 ? (
            <p className="text-zinc-600">
              Aguardando primeira notificação da IA local...
            </p>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="leading-relaxed break-words space-y-1.5">
                <div>
                  <span className="text-zinc-500 mr-2">[{log.step}]</span>
                  <span className={`font-bold mr-2 ${LEVEL_COLOR[log.level]}`}>
                    [{log.level}]
                  </span>
                  {log.command && (
                    <span className="text-gold-300 mr-2">$ {log.command}</span>
                  )}
                  <span className="text-zinc-200">{log.message}</span>
                  {typeof log.frame === 'number' && (
                    <span className="text-zinc-500 ml-2">
                      (frame {log.frame}
                      {log.totalFrames ? `/${log.totalFrames}` : ''})
                    </span>
                  )}
              </div>

                {log.details?.type === 'ai_image_input' && (
                  <div className="ml-4 p-2.5 rounded-xl bg-[#0a0a0a] border border-gold-500/30 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-gold-300">
                        Imagem IA {log.details.index}/{log.details.total}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        {log.details.localPath}
                      </span>
              </div>
                    {log.details.visualIntent && (
                      <p className="text-[11px] text-gold-200">
                        Intenção: {log.details.visualIntent}
                      </p>
                    )}
                    <p className="text-[11px] text-zinc-300 font-sans">
                      Prompt: {log.details.prompt}
                    </p>
              </div>
                )}

                {log.details?.type === 'public_media_url' && (
                  <div className="ml-4 p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-700/80 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-zinc-400">
                        Query: {log.details.query}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.details.accepted
                            ? 'bg-gold-500/20 text-gold-300'
                            : 'bg-zinc-500/20 text-zinc-300'
                        }`}
                      >
                        {log.details.accepted ? 'ACEITA' : 'DESCARTADA'}
                      </span>
              </div>
                    <a
                      href={log.details.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-gold-400 underline break-all block"
                    >
                      {log.details.url}
                    </a>
                    <p className="text-[11px] text-zinc-300 font-sans">
                      Motivo: {log.details.reason}
                    </p>
              </div>
                )}

                {log.details?.type === 'favorite_audio_sync' && (
                  <div className="ml-4 p-2.5 rounded-xl bg-zinc-950/30 border border-zinc-500/30 text-[11px] text-zinc-200">
                    ★ {log.details.totalFavorites} áudio(s)/SFX favoritos sincronizados —{' '}
                    {log.details.rolesSummary}
              </div>
                )}

                {log.details?.type === 'block_progress' && (
                  <div className="ml-4 p-2.5 rounded-xl bg-[#0a0a0a] border border-gold-500/30 text-[11px] text-zinc-200 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong className="text-gold-300">
                        Bloco {log.details.blockIndex}/{log.details.totalBlocks}
                      </strong>{' '}
                      ({log.details.startSec}s–{log.details.endSec}s) · {log.details.subStage}
                      {log.details.summary ? ` — ${log.details.summary}` : ''}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-900 text-[10px] font-bold uppercase text-gold-300">
                      {log.details.blockStatus}
                    </span>
              </div>
                )}
                {log.details?.type === 'video_delivered' && (
                  <div className="ml-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-[11px] text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      🎬 <strong>Vídeo Gerado e Publicado!</strong>{' '}
                      {log.details.outputFilename ? `(${log.details.outputFilename})` : ''}
                    </span>
                    <Link
                      href={`${videosHref}?videoId=${encodeURIComponent(log.details.videoId || job.id)}`}
                      className="px-3 py-1 rounded-lg bg-emerald-500 text-zinc-950 font-bold hover:bg-emerald-400"
                    >
                      Abrir Vídeo Gerado →
                    </Link>
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={terminalEndRef} />
        </div>
      </div>

      {promptPreview !== null && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-2xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-black text-white">Prompt Universal de Trabalho</h3>
                {loadingPrompt && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Atualizando da nuvem...
                  </span>
                )}
              </div>
              <button
                onClick={() => setPromptPreview(null)}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-300 hover:text-white border border-zinc-800"
              >
                Fechar
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              {promptPreview ? (
                <RichMarkdownPrompt content={promptPreview} />
              ) : loadingPrompt ? (
                <div className="flex items-center justify-center py-20 gap-2 text-xs text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
                  <span>Compilando prompt na nuvem...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-xs text-zinc-400">
                  <p>Não foi possível carregar o prompt para este trabalho.</p>
                  <button
                    type="button"
                    onClick={handleOpenPromptPreview}
                    className="px-3 py-1.5 rounded-lg bg-gold-500 text-black font-bold text-xs"
                  >
                    Tentar Novamente
                  </button>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-zinc-800 bg-[#0a0a0a] shrink-0 flex items-center justify-end gap-2">
              <button
                onClick={handleCopyJobPrompt}
                disabled={loadingPrompt || !promptPreview}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-xs font-bold text-black shadow-lg hover:opacity-95 disabled:opacity-50"
              >
                {copiedJson ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedJson ? 'Prompt Copiado!' : 'Copiar Prompt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
