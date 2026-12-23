'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';
import { subscribeUserJobs } from '@/lib/job-queue-db';
import { ACTIVE_JOB_STATUSES, RenderJobRecord, RenderJobStatus } from '@/types/job-queue';
import Select from '@/components/ui/Select';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';
import type { AdminJobItem } from '@/app/api/admin/jobs/route';

const STATUS_META: Record<RenderJobStatus, { label: string; badgeClass: string }> = {
  queued: {
    label: '1. Inicialização & Fila',
    badgeClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
  },
  temporary_model: {
    label: '3. Trilha & Modelo Temporário',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  checkpoint_1: {
    label: '4. Checkpoint 1 · Voz e Trilha',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  generating_assets: {
    label: '5. Gerando Ativos Novos',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  enriching: {
    label: '6. Enriquecendo Espaços',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  validating: {
    label: '7. Validando & Coletando',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  polishing: {
    label: '9. Polish & Transições IA',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  checkpoint_2: {
    label: '10. Checkpoint 2 · Prévia Final',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  mixing: {
    label: '11. Mixagem Final & Entrega',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  script_generation: {
    label: 'Gerando Roteiro',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  },
  ai_media_generation: {
    label: 'Gerando Mídia IA',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  },
  public_media_search: {
    label: 'Buscando B-Rolls',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  },
  visual_code_generation: {
    label: 'Código 2D/3D (Blocos)',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/30',
  },
  sound_search: {
    label: 'Buscando Áudios',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  },
  awaiting_approval: {
    label: 'Aguardando Aprovação',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/30',
  },
  downloading_assets: {
    label: 'Baixando Assets',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  },
  tts_audio: {
    label: 'Áudio / TTS',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  },
  compiling: {
    label: 'Compilando',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/30',
  },
  rendering: {
    label: 'Renderizando',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/40',
  },
  qa_check: {
    label: 'QA Visual',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/30',
  },
  done: {
    label: 'Concluído',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/30',
  },
  failed: {
    label: 'Falhou',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  },
  cancelled: {
    label: 'Cancelado',
    badgeClass: 'bg-zinc-800/70 text-zinc-400 border-zinc-700',
  },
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
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

type JobWithDocPath = RenderJobRecord & { _docPath?: string; userId?: string };

export interface JobsWorkspaceViewProps {
  scope?: 'user' | 'admin';
}

export default function JobsWorkspaceView({ scope = 'user' }: JobsWorkspaceViewProps) {
  const isAdmin = scope === 'admin';
  const { user } = useAuth();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'OPEN' | 'DONE' | 'FAILED' | 'ALL'>(
    isAdmin ? 'ALL' : 'OPEN'
  );
  const [jobs, setJobs] = useState<JobWithDocPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedNext, setCopiedNext] = useState(false);
  const [nextPromptText, setNextPromptText] = useState('');

  // Admin Logs Drawer
  const [logsDrawerJob, setLogsDrawerJob] = useState<JobWithDocPath | null>(null);
  const [logs, setLogs] = useState<Array<{ id: string; level: string; message: string; timestampIso: string }>>([]);

  const loadAdminJobs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/jobs?tab=jobs&full=1&limit=250', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const items: AdminJobItem[] = json.jobs || [];
        const mapped: JobWithDocPath[] = items.map((item) => {
          const raw = (item.raw || {}) as Record<string, unknown>;
          return {
            ...(raw as unknown as RenderJobRecord),
            id: item.id,
            userId: item.uid,
            brandId: item.brandId,
            title: item.title,
            status: (item.status as RenderJobStatus) || 'queued',
            progress: item.progress,
            currentStep: item.currentStep,
            styleId: item.styleId || String(raw.styleId || ''),
            priority: (item.priority as RenderJobRecord['priority']) || 'normal',
            durationMs: item.durationMs,
            createdAt: raw.createdAt || item.createdAtIso,
            updatedAt: raw.updatedAt || item.updatedAtIso,
            _docPath: item.docPath,
          };
        });
        setJobs(mapped);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadAdminJobs();
      return;
    }
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      const ids = list.map((b) => b.id);
      setBrandIds(ids);
      if (ids.length === 0) setLoading(false);
    });
    return () => unsub();
  }, [isAdmin, user?.uid]);

  useEffect(() => {
    if (isAdmin) return;
    if (!user?.uid || brandIds.length === 0) {
      return;
    }
    const unsub = subscribeUserJobs(user.uid, brandIds, (list) => {
      setJobs(list);
      setLoading(false);
    });
    return () => unsub();
  }, [isAdmin, user?.uid, brandIds]);

  const adminBrandOptions = useMemo(() => {
    if (!isAdmin) return brands.map((b) => ({ value: b.id, label: b.name }));
    const unique = Array.from(new Set(jobs.map((j) => j.brandId).filter(Boolean)));
    return unique.map((id) => ({ value: id, label: id }));
  }, [isAdmin, brands, jobs]);

  const sortedJobs = useMemo(() => {
    return [...jobs].sort((a, b) => {
      const timeB = getCreatedMs(b.updatedAt || b.createdAt);
      const timeA = getCreatedMs(a.updatedAt || a.createdAt);
      if (timeB !== timeA) return timeB - timeA;
      return (PRIORITY_WEIGHT[a.priority] ?? 1) - (PRIORITY_WEIGHT[b.priority] ?? 1);
    });
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    return sortedJobs.filter((job) => {
      if (selectedBrand !== 'ALL' && job.brandId !== selectedBrand) {
        return false;
      }
      if (statusFilter === 'OPEN') {
        return ACTIVE_JOB_STATUSES.includes(job.status);
      }
      if (statusFilter === 'DONE') {
        return job.status === 'done';
      }
      if (statusFilter === 'FAILED') {
        return job.status === 'failed' || job.status === 'cancelled';
      }
      return true;
    });
  }, [sortedJobs, selectedBrand, statusFilter]);

  const openQueue = useMemo(
    () =>
      sortedJobs.filter(
        (j) =>
          ACTIVE_JOB_STATUSES.includes(j.status) &&
          (selectedBrand === 'ALL' || j.brandId === selectedBrand)
      ),
    [sortedJobs, selectedBrand]
  );

  const hasRunningJob = openQueue.some((j) => j.status !== 'queued');
  const nextInQueue = !hasRunningJob ? openQueue[0] || null : null;

  useEffect(() => {
    const uidForNext = isAdmin ? nextInQueue?.userId : user?.uid;
    if (!nextInQueue || !uidForNext) {
      setNextPromptText('');
      return;
    }
    setNextPromptText(nextInQueue.promptText || '');
    let cancelled = false;
    fetch(
      `/api/studio/jobs/next?uid=${encodeURIComponent(uidForNext)}&brandId=${encodeURIComponent(nextInQueue.brandId)}&jobId=${encodeURIComponent(nextInQueue.id)}&token=${encodeURIComponent(nextInQueue.jobToken || '')}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.job?.promptText) {
          setNextPromptText(String(data.job.promptText));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdmin, nextInQueue?.id, nextInQueue?.brandId, nextInQueue?.jobToken, nextInQueue?.promptText, nextInQueue?.userId, user?.uid]);

  const [queuePromptModalOpen, setQueuePromptModalOpen] = useState(false);
  const [queuePromptPreview, setQueuePromptPreview] = useState('');
  const [loadingQueuePrompt, setLoadingQueuePrompt] = useState(false);

  const handleOpenQueuePromptModal = async () => {
    if (!nextInQueue) return;
    setQueuePromptModalOpen(true);
    setQueuePromptPreview('');
    setLoadingQueuePrompt(true);
    try {
      const uidForNext = isAdmin ? nextInQueue.userId || nextInQueue.uid : user?.uid || nextInQueue.uid;
      const res = await fetch('/api/studio/prompts/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'worker_job',
          params: {
            deliveryMode: 'manual_copy',
            appUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
            uid: uidForNext,
            brandId: nextInQueue.brandId,
            jobId: nextInQueue.id,
            jobToken: nextInQueue.jobToken,
            title: nextInQueue.title,
            idea: nextInQueue.title,
            styleId: nextInQueue.styleId,
          },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.prompt) {
          setQueuePromptPreview(String(json.prompt));
          return;
        }
      }
      setQueuePromptPreview(nextPromptText || nextInQueue.promptText || '');
    } catch {
      setQueuePromptPreview(nextPromptText || nextInQueue.promptText || '');
    } finally {
      setLoadingQueuePrompt(false);
    }
  };

  const handleCopyNextPrompt = async () => {
    const text = queuePromptPreview || nextPromptText || nextInQueue?.promptText || '';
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
    setCopiedNext(true);
    setTimeout(() => setCopiedNext(false), 2500);
  };

  const handleAdminAction = async (job: JobWithDocPath, action: 'retry' | 'cancel') => {
    if (!job._docPath) return;
    const res = await fetch('/api/admin/jobs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ docPath: job._docPath, action }),
    });
    if (res.ok) loadAdminJobs();
  };

  const openLogs = async (job: JobWithDocPath) => {
    if (!job._docPath) return;
    setLogsDrawerJob(job);
    setLogs([]);
    const res = await fetch(`/api/admin/jobs?logsFor=${encodeURIComponent(job._docPath)}`);
    if (res.ok) {
      const json = await res.json();
      setLogs(json.logs || []);
    }
  };

  return (
    <div className={isAdmin ? 'space-y-6' : 'p-6 md:p-10 max-w-7xl mx-auto space-y-6'}>
      {/* Header com Seletores de Marca e Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-gold-400" />
            {isAdmin ? 'Trabalhos (Global)' : 'Trabalhos'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {isAdmin
              ? 'Fila multi-tenant de todos os trabalhos da plataforma ordenada por prioridade.'
              : 'Fila ordenada por prioridade e ordem de chegada (mais antigo no topo).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedBrand}
            onChange={setSelectedBrand}
            options={[{ value: 'ALL', label: 'Todas as Marcas' }, ...adminBrandOptions]}
            className="min-w-[165px]"
          />

          <Select
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as typeof statusFilter)}
            options={[
              { value: 'OPEN', label: `Em Aberto (${openQueue.length})` },
              { value: 'DONE', label: 'Finalizados' },
              { value: 'FAILED', label: 'Com Erro / Cancelados' },
              { value: 'ALL', label: 'Todos' },
            ]}
            className="min-w-[180px]"
          />

          {isAdmin && (
            <button
              type="button"
              onClick={loadAdminJobs}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-gold-400 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          )}
        </div>
      </div>

      {/* Container Iniciar Trabalho em Fila (só aparece quando NÃO há nenhum trabalho em execução) */}
      {!hasRunningJob && nextInQueue && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a] to-[#050505] border border-gold-500/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <Play className="w-4 h-4 text-gold-400 shrink-0" />
              <span className="text-xs font-black uppercase tracking-wider text-gold-300">
                Fila Pronta ({openQueue.length} aguardando)
              </span>
            </div>
            <h2 className="text-base font-bold text-white truncate">
              Próximo: {nextInQueue.title}
            </h2>
            <p className="text-xs text-zinc-400">
              Abra o prompt compilado da nuvem para iniciar o próximo trabalho da fila.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenQueuePromptModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-black shadow-lg hover:opacity-95"
            >
              <Play className="w-4 h-4 fill-black" />
              Iniciar Trabalho em Fila
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando fila de trabalhos...</span>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0a0a0a] border border-zinc-800 text-center space-y-3">
          <Activity className="w-10 h-10 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-white">
            Nenhum trabalho encontrado para este filtro
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Inicie um trabalho a partir de <strong>Planejamento</strong> ou <strong>Criar Vídeo</strong>.
          </p>
          <Link
            href={isAdmin ? '/admin/planning' : '/planning'}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-500 text-zinc-950 text-xs font-bold hover:bg-gold-400"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ir para Planejamento
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredJobs.map((job) => {
            const meta = STATUS_META[job.status] || STATUS_META.queued;
            return (
              <div
                key={`${job.userId || ''}_${job.brandId}_${job.id}`}
                className="p-5 rounded-2xl bg-[#0a0a0a] border border-zinc-800/90 hover:border-gold-500/40 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-white leading-snug line-clamp-2">
                      {job.title}
                    </h2>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-400 line-clamp-2">
                    {job.currentStep || 'Aguardando ativação na IA local'}
                  </p>

                  <div className="text-[11px] font-mono text-zinc-500 truncate">
                    {job.brandId} • {job.styleId} • {job.priority}
                    {isAdmin && job.userId ? ` • ${job.userId.slice(0, 8)}` : ''}
                  </div>

                  {(typeof job.durationMs === 'number' ||
                    typeof job.tokensUsed === 'number' ||
                    job.modelUsed) && (
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-zinc-300">
                      {typeof job.durationMs === 'number' && job.durationMs > 0 && (
                        <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                          ⏱ {Math.round(job.durationMs / 1000)}s
                        </span>
                      )}
                      {typeof job.tokensUsed === 'number' && (
                        <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-gold-300">
                          ⚡ {job.tokensUsed.toLocaleString('pt-BR')} tok
                        </span>
                      )}
                      {job.modelUsed && (
                        <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 truncate max-w-[160px]">
                          {job.modelUsed}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-zinc-800/80">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-400">Progresso</span>
                      <span className="font-mono font-bold text-gold-400">{job.progress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-gold-500 to-gold-400 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, job.progress))}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`${isAdmin ? '/admin/engine' : '/engine'}/${job.id}?brandId=${encodeURIComponent(job.brandId)}${isAdmin && job.userId ? `&uid=${encodeURIComponent(job.userId)}` : ''}`}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white border border-zinc-700 transition-colors"
                    >
                      Ver Detalhes
                      <ArrowRight className="w-3.5 h-3.5 text-gold-400" />
                    </Link>

                    <Link
                      href={`${isAdmin ? '/admin/engine' : '/engine'}/${job.id}/editor?brandId=${encodeURIComponent(job.brandId)}${isAdmin && job.userId ? `&uid=${encodeURIComponent(job.userId)}` : ''}`}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gold-500/15 hover:bg-gold-500/25 text-gold-300 border border-gold-500/30 text-xs font-bold transition-colors"
                    >
                      Editor
                    </Link>

                    {isAdmin && job._docPath && (
                      <>
                        {(job.status === 'checkpoint_1' || job.status === 'checkpoint_2') && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(
                                `/api/studio/jobs/${encodeURIComponent(job.id)}/approve?uid=${encodeURIComponent(job.userId || '')}&brandId=${encodeURIComponent(job.brandId)}&token=${encodeURIComponent(job.jobToken || '')}`,
                                {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ approved: true }),
                                }
                              );
                              loadAdminJobs();
                            }}
                            title="Aprovar Checkpoint"
                            className="px-2.5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold"
                          >
                            Aprovar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openLogs(job)}
                          title="Ver Logs"
                          className="p-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminAction(job, 'retry')}
                          title="Reprocessar"
                          className="px-2.5 py-2.5 rounded-xl bg-gold-500/15 hover:bg-gold-500/25 text-gold-300 border border-gold-500/30 text-[11px] font-bold"
                        >
                          Retry
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin Logs Drawer */}
      {logsDrawerJob && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-xl bg-[#0a0a0a] border-l border-zinc-800 p-6 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-sm font-bold text-zinc-100 truncate">
                Logs do Trabalho: {logsDrawerJob.title}
              </h2>
              <button
                type="button"
                onClick={() => setLogsDrawerJob(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
      {queuePromptModalOpen && nextInQueue && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-2xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-white truncate">
                  Prompt do Trabalho em Fila · {nextInQueue.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQueuePromptModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-300 hover:text-white border border-zinc-800 shrink-0"
              >
                Fechar
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              {loadingQueuePrompt || !queuePromptPreview ? (
                <div className="flex items-center justify-center py-20 gap-2 text-xs text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
                  <span>Compilando prompt na nuvem...</span>
                </div>
              ) : (
                <RichMarkdownPrompt content={queuePromptPreview} />
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-zinc-800 bg-[#0a0a0a] shrink-0 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyNextPrompt}
                disabled={loadingQueuePrompt || !queuePromptPreview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-xs font-bold text-black shadow-lg hover:opacity-95 disabled:opacity-50"
              >
                {copiedNext ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedNext ? 'Prompt Copiado!' : 'Copiar Prompt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
