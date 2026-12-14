'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Send,
  Trash2,
  CheckCircle2,
  Clock,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';
import {
  deletePlannedJob,
  PlannedJobRecord,
  PlannedJobStatus,
  subscribeScheduledJobsForBrands,
  updatePlannedJob,
} from '@/lib/planning-db';
import { createRenderJob, updateJobPromptText } from '@/lib/job-queue-db';
import { buildLocalExecutionPrompt } from '@/lib/prompt-manifest';

const STATUS_STYLE: Record<PlannedJobStatus, string> = {
  draft: 'bg-slate-800 text-slate-300 border-slate-700',
  ready: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  dispatched: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
  done: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export default function PlanningPage() {
  const { user } = useAuth();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('ALL');
  const [items, setItems] = useState<PlannedJobRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;
    const unsubBrands = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      if (list.length === 0) {
        setLoading(false);
      }
    });
    return () => unsubBrands();
  }, [user?.uid]);

  const brandKeys = useMemo(() => {
    const keys: string[] = [];
    for (const b of brands) {
      if (b.brandKey) keys.push(b.brandKey);
      if (b.id) keys.push(b.id);
    }
    return Array.from(new Set(keys));
  }, [brands]);

  useEffect(() => {
    if (!user?.uid || brandKeys.length === 0) return;
    const unsubPlan = subscribeScheduledJobsForBrands(user.uid, brandKeys, (list) => {
      setItems(list);
      setLoading(false);
    });
    return () => unsubPlan();
  }, [user?.uid, brandKeys]);

  const handleDispatch = async (item: PlannedJobRecord) => {
    if (!user?.uid) return;
    const { id: jobId, jobToken } = await createRenderJob({
      uid: user.uid,
      brandId: item.brandId,
      styleId: item.styleId,
      title: item.title,
      priority: item.priority,
      manifestAssets: [],
    });

    const promptText = buildLocalExecutionPrompt({
      jobId,
      jobToken,
      uid: user.uid,
      brandId: item.brandId,
      styleId: item.styleId,
      projectId: `plan_${item.id}`,
      title: item.title,
      briefing: item.generatedPrompt || item.idea,
      manifestAssets: [],
    });

    await updateJobPromptText(user.uid, item.brandId, jobId, promptText);
    await updatePlannedJob(
      user.uid,
      item.brandId,
      item.id,
      {
        status: 'dispatched',
        renderJobId: jobId,
      },
      item.sourceCollection
    );
  };

  const displayedItems = useMemo(() => {
    if (selectedBrandFilter === 'ALL') return items;
    return items.filter(
      (i) => i.brandId.toLowerCase() === selectedBrandFilter.toLowerCase()
    );
  }, [items, selectedBrandFilter]);

  const nextReady = displayedItems.find((i) => i.status === 'ready');

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <CalendarClock className="w-6 h-6 text-cyan-400" />
            Planejamento & Fila Futura
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Trabalhos agendados em <code>users/{'{uid}'}/brands/{'{brandId}'}/scheduled_jobs</code>.
          </p>
        </div>

        {nextReady && (
          <button
            onClick={() => handleDispatch(nextReady)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold shadow-lg hover:opacity-95"
          >
            <Send className="w-4 h-4" />
            Disparar Próximo ({nextReady.title})
          </button>
        )}
      </div>

      {/* Filtro por Marca */}
      {brands.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedBrandFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              selectedBrandFilter === 'ALL'
                ? 'bg-slate-800 text-white border-cyan-500/50'
                : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Todas ({items.length})
          </button>
          {brands.map((b) => {
            const key = b.brandKey || b.id;
            return (
              <button
                key={b.id}
                onClick={() => setSelectedBrandFilter(key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                  selectedBrandFilter === key
                    ? 'bg-slate-800 text-white border-cyan-500/50'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: b.accentColor || '#1C75BC' }}
                />
                {b.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Lista da Fila de Planejamento */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando planejamentos...</span>
        </div>
      ) : displayedItems.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800 text-center text-xs text-slate-500">
          Nenhum planejamento encontrado em <code>scheduled_jobs</code> para suas marcas.
        </div>
      ) : (
        <div className="space-y-3">
          {displayedItems.map((item, idx) => (
            <div
              key={`${item.brandId}_${item.id}`}
              className="p-4 rounded-2xl bg-[#0b101d] border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-mono text-slate-500">#{idx + 1}</span>
                  <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      STATUS_STYLE[item.status]
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                {item.idea && (
                  <p className="text-xs text-slate-400 line-clamp-2">{item.idea}</p>
                )}
                <p className="text-[11px] text-slate-500">
                  Marca: {item.brandId} • Estilo: {item.styleId} • Prioridade: {item.priority}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.status === 'draft' && user?.uid && (
                  <button
                    onClick={() =>
                      updatePlannedJob(
                        user.uid,
                        item.brandId,
                        item.id,
                        { status: 'ready' },
                        item.sourceCollection
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Marcar Pronto
                  </button>
                )}
                {(item.status === 'ready' || item.status === 'draft') && (
                  <button
                    onClick={() => handleDispatch(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Enviar p/ Render
                  </button>
                )}
                {item.status === 'dispatched' && (
                  <span className="inline-flex items-center gap-1 text-xs text-indigo-300 px-2">
                    <Clock className="w-3.5 h-3.5" />
                    Na Fila
                  </span>
                )}
                {user?.uid && (
                  <button
                    onClick={() =>
                      deletePlannedJob(user.uid, item.brandId, item.id, item.sourceCollection)
                    }
                    title="Excluir"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
