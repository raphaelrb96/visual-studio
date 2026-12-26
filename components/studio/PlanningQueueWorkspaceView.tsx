'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Box,
  CheckCircle2,
  Clock,
  ExternalLink,
  FlaskConical,
  Footprints,
  List,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import type { PlanningQueueItem } from '@/app/api/studio/plans/queue/route';
import type { BatchVisualItem } from '@/lib/studio-3d/cyber-city/types';
import { BatchCity3DView } from '@/components/studio/orchestrator/BatchCity3DView';

interface PlanningBatchRecord {
  id: string;
  uid: string;
  brandId: string;
  brandName?: string;
  title: string;
  idea: string;
  status: string;
  totalItems: number;
  completedItems: number;
  failedItems: number;
  variedPillars?: string[];
  items: PlanningQueueItem[];
}

export default function PlanningQueueWorkspaceView({ scope = 'user' }: { scope?: 'user' | 'admin' }) {
  const isAdmin = scope === 'admin';
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const focusedBatchId = searchParams.get('batch') || '';

  const [batches, setBatches] = useState<PlanningBatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'base3d' | 'virtual3d'>('list');
  const [processingBatchId, setProcessingBatchId] = useState<string | null>(null);
  const runningRef = useRef(false);

  const flattenedBatchVisualItems = useMemo<{
    items: BatchVisualItem[];
    brandIdByBatchId: Record<string, string>;
    title: string;
  }>(() => {
    const activeBatches = focusedBatchId
      ? batches.filter((b) => b.id === focusedBatchId)
      : batches;
    const source = activeBatches.length > 0 ? activeBatches : batches;
    const brandMap: Record<string, string> = {};
    const items: BatchVisualItem[] = [];

    source.forEach((batch) => {
      brandMap[batch.id] = batch.brandId;
      (batch.items || []).forEach((item, idx) => {
        const pillar =
          batch.variedPillars && batch.variedPillars.length > 0
            ? batch.variedPillars[idx % batch.variedPillars.length]
            : undefined;
        items.push({
          id: `${batch.id}::${item.index}`,
          batchId: batch.id,
          batchTitle: batch.title,
          pillar,
          index: item.index,
          total: item.total,
          label: item.label,
          topic: item.topic,
          status: item.status,
          progressPct: item.progressPct,
          currentStageLabel: item.currentStageLabel,
          planId: item.planId,
          errorMessage: item.errorMessage,
        });
      });
    });

    return {
      items,
      brandIdByBatchId: brandMap,
      title: source.length === 1 ? source[0].title : `${source.length} Lotes Integrados`,
    };
  }, [batches, focusedBatchId]);

  const loadBatches = useCallback(async () => {
    if (!isAdmin && !user?.uid) return;
    try {
      const qs = new URLSearchParams({ scope });
      if (!isAdmin && user?.uid) qs.set('uid', user.uid);
      const res = await fetch(`/api/studio/plans/queue?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.batches)) {
        setBatches(json.batches as PlanningBatchRecord[]);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin, scope, user?.uid]);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  // Processa automaticamente os itens pendentes em fila (1 por vez) de forma sincronizada
  useEffect(() => {
    if (paused || runningRef.current) return;
    const candidate =
      (focusedBatchId ? batches.find((b) => b.id === focusedBatchId) : null) ||
      batches.find((b) => b.items?.some((i) => i.status === 'queued'));

    if (!candidate || !candidate.items?.some((i) => i.status === 'queued')) return;

    runningRef.current = true;
    setProcessingBatchId(candidate.id);
    fetch(`/api/studio/plans/queue/${encodeURIComponent(candidate.id)}/run-next`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.batch) {
          setBatches((prev) => prev.map((b) => (b.id === candidate.id ? json.batch : b)));
        }
      })
      .finally(() => {
        runningRef.current = false;
        setProcessingBatchId(null);
      });
  }, [batches, focusedBatchId, paused]);

  const handleAction = async (batchId: string, action: 'retry_item' | 'cancel_pending', itemIndex?: number) => {
    const res = await fetch(`/api/studio/plans/queue/${encodeURIComponent(batchId)}/run-next`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, itemIndex }),
    });
    const json = await res.json().catch(() => ({}));
    if (json?.batch) {
      setBatches((prev) => prev.map((b) => (b.id === batchId ? json.batch : b)));
    }
  };

  const backHref = isAdmin ? '/admin/planning' : '/planning';
  const editorBase = isAdmin ? '/admin/create' : '/create';

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-black text-white flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-gold-400" />
              <span>Fila de Planejamento</span>
            </h1>
            <p className="text-xs text-zinc-400">
              Acompanhamento sincronizado em tempo real para testes multivariáveis e geração em massa.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-zinc-950 border border-zinc-800">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'list'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode('base3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'base3d'
                  ? 'bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              Base 3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('virtual3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'virtual3d'
                  ? 'bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
              Virtual
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
              paused
                ? 'bg-gold-500 text-black border-gold-400'
                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
            }`}
          >
            {paused ? 'Retomar Fila' : 'Pausar Fila'}
          </button>
          <button
            type="button"
            onClick={() => void loadBatches()}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-gold-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando fila de planejamentos...</span>
        </div>
      ) : batches.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0a0a0c] border border-zinc-800 text-center space-y-2">
          <p className="text-sm font-bold text-white">Nenhum lote na fila de planejamento</p>
          <p className="text-xs text-zinc-400">
            Abra o Assistente de IA em Planejamentos e selecione 2 ou mais em <strong>Testes</strong> para iniciar uma fila automática.
          </p>
        </div>
      ) : viewMode !== 'list' ? (
        <BatchCity3DView
          batchTitle={flattenedBatchVisualItems.title}
          items={flattenedBatchVisualItems.items}
          navigationMode={viewMode === 'virtual3d' ? 'first_person' : 'orbital'}
          onNavigationModeChange={(nextMode) =>
            setViewMode(nextMode === 'first_person' ? 'virtual3d' : 'base3d')
          }
          brandIdByBatchId={flattenedBatchVisualItems.brandIdByBatchId}
          isAdmin={isAdmin}
          onRetryItem={(batchId, itemIndex) => void handleAction(batchId, 'retry_item', itemIndex)}
        />
      ) : (
        <div className="space-y-5">
          {batches.map((batch) => {
            const doneCount = batch.items.filter((i) => i.status === 'done').length;
            const totalCount = batch.items.length || batch.totalItems || 1;
            const pct = Math.round((doneCount / totalCount) * 100);
            const hasQueued = batch.items.some((i) => i.status === 'queued');
            const isFocused = focusedBatchId === batch.id;

            return (
              <div
                key={batch.id}
                className={`rounded-2xl bg-[#0a0a0c] border p-5 space-y-4 ${
                  isFocused ? 'border-gold-500/60 shadow-lg shadow-gold-500/10' : 'border-zinc-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-black text-white">{batch.title}</h2>
                      <span className="px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/35 text-[10px] font-bold text-gold-300">
                        {doneCount}/{totalCount} concluídos ({pct}%)
                      </span>
                      {processingBatchId === batch.id && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-300">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Processando fila
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">
                      Marca: <strong>{batch.brandName || batch.brandId}</strong>
                      {batch.variedPillars && batch.variedPillars.length > 0 && (
                        <> · Pilares variados: <strong>{batch.variedPillars.join(', ')}</strong></>
                      )}
                    </p>
                  </div>

                  {hasQueued && (
                    <button
                      type="button"
                      onClick={() => void handleAction(batch.id, 'cancel_pending')}
                      className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-rose-950/60 border border-zinc-800 hover:border-rose-500/40 text-[11px] font-bold text-zinc-300 hover:text-rose-300 transition"
                    >
                      Cancelar pendentes
                    </button>
                  )}
                </div>

                {/* Barra de Progresso Global do Lote */}
                <div className="w-full h-2 rounded-full bg-zinc-900 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-gold-600 to-gold-400 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Lista Sincronizada de Itens do Lote */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {batch.items.map((item) => (
                    <div
                      key={item.index}
                      className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800/90 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          {item.status === 'done' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : item.status === 'running' ? (
                            <Loader2 className="w-4 h-4 text-gold-400 animate-spin shrink-0" />
                          ) : item.status === 'error' ? (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-zinc-500 shrink-0" />
                          )}
                          <span className="text-xs font-extrabold text-white">{item.label}</span>
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {item.errorMessage || item.currentStageLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.status === 'done' && item.planId && (
                          <>
                            <Link
                              href={`${isAdmin ? '/admin/planning' : '/planning'}/${encodeURIComponent(item.planId)}/log?brand=${encodeURIComponent(batch.brandId)}`}
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <span>Log</span>
                            </Link>
                            <Link
                              href={`${editorBase}/${encodeURIComponent(item.planId)}?brand=${encodeURIComponent(batch.brandId)}`}
                              className="px-2.5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-black text-[11px] font-black inline-flex items-center gap-1"
                            >
                              <span>Abrir</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </>
                        )}
                        {item.status === 'error' && (
                          <button
                            type="button"
                            onClick={() => void handleAction(batch.id, 'retry_item', item.index)}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3 text-gold-400" />
                            <span>Reexecutar</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
