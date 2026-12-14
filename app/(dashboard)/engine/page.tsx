'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  Loader2,
  Play,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';
import { subscribeUserJobs } from '@/lib/job-queue-db';
import { ACTIVE_JOB_STATUSES, RenderJobRecord, RenderJobStatus } from '@/types/job-queue';
import { buildSecureDispatchJson } from '@/lib/prompt-manifest';
import Select from '@/components/ui/Select';

const STATUS_META: Record<RenderJobStatus, { label: string; badgeClass: string }> = {
  queued: {
    label: 'Fase Zero',
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
  },
  script_generation: {
    label: 'Gerando Roteiro',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  ai_media_generation: {
    label: 'Gerando Mídia IA',
    badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  },
  public_media_search: {
    label: 'Buscando B-Rolls',
    badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
  sound_search: {
    label: 'Buscando Áudios',
    badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
  },
  awaiting_approval: {
    label: 'Aguardando Aprovação',
    badgeClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30',
  },
  downloading_assets: {
    label: 'Baixando Assets',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  tts_audio: {
    label: 'Áudio / TTS',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  compiling: {
    label: 'Compilando',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  rendering: {
    label: 'Renderizando',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  },
  qa_check: {
    label: 'QA Visual',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  done: {
    label: 'Concluído',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  failed: {
    label: 'Falhou',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  cancelled: {
    label: 'Cancelado',
    badgeClass: 'bg-slate-800/70 text-slate-400 border-slate-700',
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
  return 0;
}

export default function JobsGridPage() {
  const { user } = useAuth();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'OPEN' | 'DONE' | 'FAILED' | 'ALL'>('OPEN');
  const [jobs, setJobs] = useState<RenderJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedNext, setCopiedNext] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      const ids = list.map((b) => b.id);
      setBrandIds(ids);
      if (ids.length === 0) setLoading(false);
    });
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || brandIds.length === 0) {
      return;
    }
    const unsub = subscribeUserJobs(user.uid, brandIds, (list) => {
      setJobs(list);
      setLoading(false);
    });
    return () => unsub();
  }, [user?.uid, brandIds]);

  const sortedJobs = useMemo(() => {
    return [...jobs].sort((a, b) => {
      const pw = (PRIORITY_WEIGHT[a.priority] ?? 1) - (PRIORITY_WEIGHT[b.priority] ?? 1);
      if (pw !== 0) return pw;
      return getCreatedMs(a.createdAt) - getCreatedMs(b.createdAt);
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

  const handleCopyNextJson = async () => {
    if (!nextInQueue) return;
    const jsonText = buildSecureDispatchJson({
      uid: nextInQueue.uid,
      brandId: nextInQueue.brandId,
      jobId: nextInQueue.id,
      jobToken: nextInQueue.jobToken,
      executionMode: nextInQueue.executionMode || 'turbo',
    });
    await navigator.clipboard.writeText(jsonText);
    setCopiedNext(true);
    setTimeout(() => setCopiedNext(false), 2500);
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header com Seletores de Marca e Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-cyan-400" />
            Trabalhos
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Fila ordenada por prioridade e ordem de chegada (mais antigo no topo).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedBrand}
            onChange={setSelectedBrand}
            options={[
              { value: 'ALL', label: 'Todas as Marcas' },
              ...brands.map((b) => ({ value: b.id, label: b.name })),
            ]}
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
        </div>
      </div>

      {/* Container Iniciar Trabalho em Fila */}
      {nextInQueue && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-950/60 via-[#0b101d] to-cyan-950/40 border border-cyan-500/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <Play className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="text-xs font-black uppercase tracking-wider text-cyan-300">
                Iniciar Trabalho em Fila ({openQueue.length} em aberto)
              </span>
            </div>
            <h2 className="text-base font-bold text-white truncate">
              Próximo: {nextInQueue.title}
            </h2>
            <p className="text-xs text-slate-400">
              Copie o JSON estruturado do trabalho e cole na sua IA local para iniciar este trabalho e puxar os próximos automaticamente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleCopyNextJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold shadow-lg hover:opacity-95"
            >
              {copiedNext ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copiedNext ? 'JSON Copiado!' : 'Copiar JSON'}
            </button>
            <Link
              href={`/engine/${nextInQueue.id}?brandId=${encodeURIComponent(nextInQueue.brandId)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700"
            >
              Ver Detalhes
              <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
            </Link>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando fila de trabalhos...</span>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800 text-center space-y-3">
          <Activity className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">
            Nenhum trabalho encontrado para este filtro
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Inicie um trabalho a partir de <strong>Planejamento</strong> ou <strong>Criar Vídeo</strong>.
          </p>
          <Link
            href="/planning"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400"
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
                key={`${job.brandId}_${job.id}`}
                className="p-5 rounded-2xl bg-[#0b101d] border border-slate-800/90 hover:border-cyan-500/40 transition-all flex flex-col justify-between gap-4"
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

                  <p className="text-xs text-slate-400 line-clamp-2">
                    {job.currentStep || 'Aguardando ativação na IA local'}
                  </p>

                  <div className="text-[11px] font-mono text-slate-500">
                    {job.brandId} • {job.styleId} • {job.priority}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-800/80">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Progresso</span>
                      <span className="font-mono font-bold text-cyan-400">{job.progress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, job.progress))}%` }}
                      />
                    </div>
                  </div>

                  <Link
                    href={`/engine/${job.id}?brandId=${encodeURIComponent(job.brandId)}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 transition-colors"
                  >
                    Ver Detalhes
                    <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
