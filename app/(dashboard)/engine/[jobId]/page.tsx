'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';
import { deleteDoc, doc, getDoc, onSnapshot } from 'firebase/firestore';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Layers,
  Loader2,
  Play,
  Terminal,
  Trash2,
  X,
  XCircle,
  Zap,
  AlertTriangle,
} from 'lucide-react';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import {
  cancelRenderJob,
  respondToJobApprovalGate,
  subscribeJobLogs,
} from '@/lib/job-queue-db';
import {
  ACTIVE_JOB_STATUSES,
  JobLogEntry,
  JobLogLevel,
  RenderJobRecord,
} from '@/types/job-queue';
import { JobNodeGraphCanvas } from '@/components/studio/JobNodeGraphCanvas';

const LEVEL_COLOR: Record<JobLogLevel, string> = {
  INFO: 'text-zinc-300',
  CMD: 'text-amber-300',
  WARN: 'text-amber-300',
  ERR: 'text-rose-400',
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
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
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
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<JobLogEntry[]>([]);
  const [levelFilter, setLevelFilter] = useState<'ALL' | JobLogLevel>('ALL');
  const [logsDrawerOpen, setLogsDrawerOpen] = useState(false);
  const [metricsDrawerOpen, setMetricsDrawerOpen] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [promptPreview, setPromptPreview] = useState<string | null>(null);
  const [preloadedPrompt, setPreloadedPrompt] = useState<string>('');
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [approvalFeedback, setApprovalFeedback] = useState('');
  const [approvalBusy, setApprovalBusy] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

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
  }, [targetUid, brandId, jobId]);

  const mergedLogs = useMemo(() => {
    const docLogsRaw = (job as unknown as { logs?: unknown[] })?.logs;
    const docLogs: JobLogEntry[] = Array.isArray(docLogsRaw)
      ? docLogsRaw
          .map((item, idx): JobLogEntry | null => {
            if (typeof item === 'string') {
              const trimmed = item.trim();
              if (!trimmed) return null;
              const upper = trimmed.toUpperCase();
              const level: JobLogLevel =
                upper.includes('[ERR') || upper.includes('ERRO') || upper.includes('FAIL')
                  ? 'ERR'
                  : upper.includes('[WARN') || upper.includes('AVISO')
                    ? 'WARN'
                    : upper.includes('[CMD')
                      ? 'CMD'
                      : 'INFO';
              return {
                id: `doc-log-${idx}`,
                jobId: job?.id || '',
                uid: targetUid,
                step: 'orchestrator',
                message: trimmed,
                level,
                timestamp: Date.now() - (docLogsRaw.length - idx) * 10,
              };
            }
            if (item && typeof item === 'object') {
              const obj = item as Partial<JobLogEntry>;
              return {
                id: obj.id || `doc-log-${idx}`,
                jobId: obj.jobId || job?.id || '',
                uid: obj.uid || targetUid,
                step: obj.step || 'orchestrator',
                message: String(obj.message || JSON.stringify(item)),
                level: (obj.level as JobLogLevel) || 'INFO',
                timestamp: obj.timestamp || Date.now(),
              };
            }
            return null;
          })
          .filter((x): x is JobLogEntry => x !== null)
      : [];

    if (docLogs.length === 0) return logs;
    if (logs.length === 0) return docLogs;
    const seen = new Set(logs.map((l) => l.message));
    const extra = docLogs.filter((l) => !seen.has(l.message));
    return [...logs, ...extra];
  }, [logs, job]);

  useEffect(() => {
    if (logsDrawerOpen) {
      terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [mergedLogs.length, logsDrawerOpen]);

  const filteredLogs = useMemo(() => {
    if (levelFilter === 'ALL') return mergedLogs;
    return mergedLogs.filter((l) => l.level === levelFilter);
  }, [mergedLogs, levelFilter]);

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
      const planId =
        (job as unknown as { planId?: string; plannedJobId?: string }).planId ||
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
          // fallback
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
      // fallback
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
      <div className="h-screen w-screen flex items-center justify-center gap-3 bg-[#050505] text-zinc-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
        <span>Carregando orquestrador do trabalho...</span>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#050505] p-8 space-y-4">
        <div className="p-8 rounded-2xl bg-[#0a0a0a] border border-zinc-800 text-center space-y-3 max-w-md w-full">
          <p className="text-sm text-zinc-400">Trabalho não encontrado.</p>
          <Link
            href={jobsListHref}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para Trabalhos
          </Link>
        </div>
      </div>
    );
  }

  const editorHref = `${engineBaseHref}/${encodeURIComponent(job.id)}/editor?brandId=${encodeURIComponent(job.brandId)}${
    isAdminRoute && targetUid ? `&uid=${encodeURIComponent(targetUid)}` : ''
  }`;

  const graphStats = job.microjobGraph
    ? `${job.microjobGraph.completedNodes}/${job.microjobGraph.totalNodes} Etapas`
    : `${job.progress}%`;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#050505] text-zinc-100 overflow-hidden">
      {/* ═══════════════════════════════════════════════════════════════════════
          CABEÇALHO SLIM IMERSIVO (Única barra superior, sem cards redundantes)
         ═══════════════════════════════════════════════════════════════════════ */}
      <header className="h-14 shrink-0 px-4 border-b border-zinc-800/90 bg-[#08080a] flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={jobsListHref}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-zinc-400 hover:text-white hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Trabalhos</span>
          </Link>

          <div className="h-4 w-px bg-zinc-800 shrink-0" />

          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-amber-400 shrink-0" />
            <h1 className="text-sm font-black text-white truncate max-w-[260px] md:max-w-[380px]">
              {job.title}
            </h1>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[10px] font-bold text-amber-300">
              {job.executionEngine === 'cloud_api' ? 'Nuvem GPU' : 'Motor v13'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300">
              {graphStats}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400">
              {job.styleId}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLogsDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              logsDrawerOpen
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                : 'bg-zinc-900/90 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logs</span>
            <span className="px-1.5 py-0.2 rounded-full bg-zinc-800 text-[10px] font-mono text-amber-300">
              {logs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMetricsDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 transition"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Métricas</span>
          </button>

          <Link
            href={editorHref}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-xs font-bold text-amber-300 transition"
          >
            <span>Editor NLE →</span>
          </Link>

          {job.status === 'done' && (
            <Link
              href={`${videosHref}?videoId=${encodeURIComponent(job.id)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/45 text-xs font-bold text-emerald-300 transition"
            >
              <Play className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Ver Vídeo</span>
            </Link>
          )}

          {isActive && user?.uid ? (
            <button
              type="button"
              onClick={() => cancelRenderJob(user.uid, job.brandId, job.id)}
              title="Cancelar trabalho"
              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition"
            >
              <XCircle className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDeleteJob}
              title="Apagar trabalho"
              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-rose-950/60 border border-zinc-800 hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Faixa fina de Portão de Aprovação (somente quando pendente) */}
      {(job.status === 'awaiting_approval' || job.approvalGate?.decision === 'pending') &&
        user?.uid && (
          <div className="px-4 py-2.5 bg-gradient-to-r from-amber-500/15 via-[#0b0a07] to-[#08080a] border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 mr-2">
                Checkpoint Pendente
              </span>
              <span className="text-xs font-bold text-white">
                {job.approvalGate?.title || 'Aguardando sua aprovação para avançar'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={approvalFeedback}
                onChange={(e) => setApprovalFeedback(e.target.value)}
                placeholder="Ajuste opcional..."
                className="w-48 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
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
                className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-amber-300 border border-amber-500/30 disabled:opacity-50"
              >
                Solicitar Ajustes
              </button>
              <button
                type="button"
                disabled={approvalBusy}
                onClick={async () => {
                  setApprovalBusy(true);
                  try {
                    await respondToJobApprovalGate(user.uid, job.brandId, job.id, 'approved');
                  } finally {
                    setApprovalBusy(false);
                  }
                }}
                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-black text-zinc-950 disabled:opacity-50"
              >
                Aprovar e Continuar
              </button>
            </div>
          </div>
        )}

      {/* ═══════════════════════════════════════════════════════════════════════
          CONTAINER PRINCIPAL DIRETO: CANVAS NEURAL + INSPETOR DIREITO (Sem divs pais extras)
         ═══════════════════════════════════════════════════════════════════════ */}
      <JobNodeGraphCanvas
        uid={targetUid}
        brandId={job.brandId || brandId}
        jobId={job.id || jobId}
        jobTitle={job.title}
        jobStyleId={job.styleId}
        jobAspectRatio={
          ((job as unknown as { aspectRatio?: string }).aspectRatio === '16:9' ||
          (job as unknown as { aspectRatio?: string }).aspectRatio === '1:1'
            ? (job as unknown as { aspectRatio: '16:9' | '1:1' }).aspectRatio
            : '9:16')
        }
        jobNarrationBrief={String(
          (job as unknown as { fullNarration?: string; narrationText?: string }).fullNarration ||
            (job as unknown as { narrationText?: string }).narrationText ||
            job.title ||
            ''
        )}
        jobCreatedAtMs={getTimestampMs(job.createdAt) || getTimestampMs(job.startedAt) || Date.now()}
        jobFinishedAtMs={getTimestampMs(job.finishedAt) || null}
        liveLogs={logs.map((l) => ({
          id: l.id,
          step: l.step,
          level: l.level,
          message: l.message,
        }))}
        initialGraph={job.microjobGraph || null}
        initialProviderProfile={job.providerProfile}
        isAdmin={isAdminRoute}
        editorHref={editorHref}
        onDeleteJob={handleDeleteJob}
      />

      {/* ═══════════════════════════════════════════════════════════════════════
          GAVETA INFERIOR RETRÁTIL: TERMINAL / LOGS EM TEMPO REAL
         ═══════════════════════════════════════════════════════════════════════ */}
      <div className="shrink-0 border-t border-zinc-800/90 bg-[#070709] z-30">
        <div
          onClick={() => setLogsDrawerOpen((v) => !v)}
          className="h-9 px-4 flex items-center justify-between cursor-pointer hover:bg-zinc-900/60 transition select-none"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
            <Terminal className="w-3.5 h-3.5 text-amber-400" />
            <span>Terminal / Logs em Tempo Real</span>
            <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400">
              {filteredLogs.length}
            </span>
            {logsDrawerOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-400">
            {job.errorMessage && (
              <span className="inline-flex items-center gap-1 text-rose-400 max-w-[260px] truncate">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                {job.errorMessage}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Orquestrador v13: Ativo
            </span>
          </div>
        </div>

        {logsDrawerOpen && (
          <div className="border-t border-zinc-800/80 bg-[#050505]">
            <div className="px-4 py-1.5 border-b border-zinc-800/70 flex items-center justify-between bg-[#09090b]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Stream ao Vivo · ID {job.id}
              </span>
              <div className="flex items-center gap-1">
                {(['ALL', 'INFO', 'CMD', 'WARN', 'ERR'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                      levelFilter === lvl
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-3 font-mono text-[11px] space-y-1 h-56 overflow-y-auto">
              {filteredLogs.length === 0 ? (
                <p className="text-zinc-600">Nenhum log registrado ainda para este trabalho.</p>
              ) : (
                filteredLogs.map((log) => (
                  <div key={log.id} className="leading-relaxed break-words">
                    <span className="text-zinc-500 mr-2">[{log.step}]</span>
                    <span className={`font-bold mr-2 ${LEVEL_COLOR[log.level]}`}>
                      [{log.level}]
                    </span>
                    {log.command && <span className="text-amber-300 mr-2">$ {log.command}</span>}
                    <span className="text-zinc-200">{log.message}</span>
                  </div>
                ))
              )}
              <div ref={terminalEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          DRAWER DE MÉTRICAS & BLOCOS ESCALÁVEIS
         ═══════════════════════════════════════════════════════════════════════ */}
      {metricsDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md h-full bg-[#09090b] border-l border-zinc-800 flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-black text-white">Métricas & Telemetria</h3>
              </div>
              <button
                type="button"
                onClick={() => setMetricsDrawerOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 gap-3">
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                      Tempo Total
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
                  <Clock className="w-5 h-5 text-amber-400" />
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                      Tokens Gastos
                    </span>
                    <span className="text-base font-black font-mono text-amber-300 mt-0.5 block">
                      {typeof job.tokensUsed === 'number'
                        ? job.tokensUsed.toLocaleString('pt-BR')
                        : 'Não informado'}
                    </span>
                  </div>
                  <Zap className="w-5 h-5 text-amber-400" />
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                      Modelo Utilizado
                    </span>
                    <span className="text-sm font-black text-white mt-0.5 block truncate">
                      {job.modelUsed || 'Motor Multi-Agente v13'}
                    </span>
                  </div>
                  <Activity className="w-5 h-5 text-amber-400" />
                </div>
              </div>

              {((job.blocksState && job.blocksState.length > 0) ||
                (job.totalBlocks && job.totalBlocks > 0)) && (
                <div className="space-y-2.5 pt-2 border-t border-zinc-800">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Layers className="w-4 h-4 text-amber-400" />
                    Blocos Escaláveis ({job.blockSizeSec || 10}s / bloco)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(job.blocksState || []).map((blk) => (
                      <div
                        key={blk.index}
                        className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-zinc-200">
                          <span>Bloco {blk.index}</span>
                          <span className="font-mono text-[10px] text-zinc-500">
                            {blk.startSec}–{blk.endSec}s
                          </span>
                        </div>
                        <span className="text-[10px] text-zinc-400 block mt-1 truncate">
                          {blk.subStage}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          DRAWER DE PRÉVIA DO PROMPT UNIVERSAL
         ═══════════════════════════════════════════════════════════════════════ */}
      {promptPreview !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-2xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-black text-white">Prompt Universal de Trabalho</h3>
                {loadingPrompt && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Atualizando da nuvem...
                  </span>
                )}
              </div>
              <button
                type="button"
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
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Compilando prompt na nuvem...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-xs text-zinc-400">
                  <p>Não foi possível carregar o prompt para este trabalho.</p>
                  <button
                    type="button"
                    onClick={handleOpenPromptPreview}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-bold text-xs"
                  >
                    Tentar Novamente
                  </button>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-zinc-800 bg-[#0a0a0a] shrink-0 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyJobPrompt}
                disabled={loadingPrompt || !promptPreview}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 text-xs font-bold text-black shadow-lg hover:opacity-95 disabled:opacity-50"
              >
                {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedJson ? 'Prompt Copiado!' : 'Copiar Prompt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
