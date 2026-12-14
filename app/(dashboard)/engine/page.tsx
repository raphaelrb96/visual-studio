'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands } from '@/lib/brands-db';
import { subscribeUserJobs } from '@/lib/job-queue-db';
import { RenderJobRecord, RenderJobStatus } from '@/types/job-queue';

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

export default function JobsGridPage() {
  const { user } = useAuth();
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [jobs, setJobs] = useState<RenderJobRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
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

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header limpo sem botões de ação */}
      <div>
        <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
          <Activity className="w-6 h-6 text-cyan-400" />
          Trabalhos
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Acompanhe a fila de produção e clique em um trabalho para ativar ou ver os logs em tempo real.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando fila de trabalhos...</span>
        </div>
      ) : jobs.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800 text-center space-y-3">
          <Activity className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">Nenhum trabalho na fila ainda</p>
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
          {jobs.map((job) => (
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
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                      STATUS_BADGE[job.status]
                    }`}
                  >
                    {job.status === 'queued' ? 'Fase Zero' : job.status}
                  </span>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2">
                  {job.currentStep || 'Aguardando ativação na IA local'}
                </p>

                <div className="text-[11px] font-mono text-slate-500">
                  {job.brandId} • {job.styleId}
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
          ))}
        </div>
      )}
    </div>
  );
}
