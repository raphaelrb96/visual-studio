'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarClock,
  Send,
  Trash2,
  CheckCircle2,
  Loader2,
  Eye,
  X,
  BookOpen,
  CheckSquare,
  Square,
  Cpu,
  Monitor,
  Pencil,
  Sparkles,
  Tag,
  Film,
  Layers,
  Paperclip,
  Target,
  Zap,
  Sliders,
  Volume2,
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
import {
  createRenderJob,
  subscribeRenderedVideos,
  subscribeUserJobs,
  updateJobPromptText,
} from '@/lib/job-queue-db';
import { buildLocalExecutionPrompt } from '@/lib/prompt-manifest';
import Select from '@/components/ui/Select';

const STATUS_META: Record<PlannedJobStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: 'Rascunho',
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
  },
  ready: {
    label: 'Pronto',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  },
  dispatched: {
    label: 'Na Fila',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
  },
  done: {
    label: 'Concluído',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
};

function serializeDocForView(raw?: Record<string, unknown>): string {
  if (!raw) return '{}';
  return JSON.stringify(
    raw,
    (_key, val) => {
      if (val && typeof val === 'object' && 'seconds' in (val as Record<string, unknown>)) {
        const ts = val as { seconds: number };
        return new Date(ts.seconds * 1000).toISOString();
      }
      return val;
    },
    2
  );
}

export default function PlanningPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'ALL' | 'DISPATCHED' | 'DONE'>('PENDING');
  const [executionMode, setExecutionMode] = useState<'turbo' | 'manual'>('turbo');
  const [items, setItems] = useState<PlannedJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PlannedJobRecord | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [doneJobIds, setDoneJobIds] = useState<Set<string>>(new Set());
  const [doneTitles, setDoneTitles] = useState<Set<string>>(new Set());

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
    const brandIds = Array.from(new Set(brands.map((b) => b.id).filter(Boolean)));
    const unsubJobs = subscribeUserJobs(user.uid, brandIds, (jobs) => {
      const ids = new Set<string>();
      const titles = new Set<string>();
      for (const j of jobs) {
        if (j.status === 'done') {
          ids.add(j.id);
          if (j.title) titles.add(j.title.trim().toLowerCase());
        }
      }
      setDoneJobIds(ids);
      setDoneTitles((prev) => new Set([...Array.from(prev), ...Array.from(titles)]));
    });
    const unsubVideos = subscribeRenderedVideos(user.uid, brandIds, (videos) => {
      setDoneTitles((prev) => {
        const next = new Set(prev);
        for (const v of videos) {
          if (v.title) next.add(v.title.trim().toLowerCase());
        }
        return next;
      });
    });
    return () => {
      unsubPlan();
      unsubJobs();
      unsubVideos();
    };
  }, [user?.uid, brandKeys, brands]);

  const resolvedItems = useMemo(() => {
    return items.map((item) => {
      if (
        item.status !== 'done' &&
        ((item.renderJobId && doneJobIds.has(item.renderJobId)) ||
          (item.title && doneTitles.has(item.title.trim().toLowerCase())))
      ) {
        return { ...item, status: 'done' as PlannedJobStatus };
      }
      return item;
    });
  }, [items, doneJobIds, doneTitles]);

  const itemKey = (item: PlannedJobRecord) => `${item.brandId}::${item.id}`;
  const isExecuted = (item: PlannedJobRecord) =>
    item.status === 'dispatched' || item.status === 'done';

  const dispatchSingleItem = async (item: PlannedJobRecord) => {
    if (!user?.uid) return;
    const brandObj = brands.find(
      (b) => b.id === item.brandId || b.brandKey === item.brandId
    );
    const favoriteAssets = brandObj?.favoriteAssets || [];

    // Resolve TODAS as mídias privadas da marca + áudios/SFX favoritos (favoriteAudioIds) via API
    let favoriteAudios: Array<{
      rawId: string;
      cleanId: string;
      filename: string;
      category: string;
      role: 'bgm' | 'whoosh' | 'pop' | 'click' | 'camera' | 'money' | 'notification' | 'paper' | 'confirm' | 'swipe' | 'maximize';
      storageUrl: string;
      localPath: string;
      recommendedVolume: number;
    }> = [];
    let apiManifestAssets: Array<{
      name: string;
      storageUrl: string;
      localPath: string;
      required: boolean;
    }> = [];

    try {
      const res = await fetch(
        `/api/studio/brands/${encodeURIComponent(item.brandId)}/favorites?uid=${encodeURIComponent(user.uid)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.favoriteAudios)) {
          favoriteAudios = data.favoriteAudios;
        }
        if (Array.isArray(data?.manifestAssets)) {
          apiManifestAssets = data.manifestAssets;
        }
      }
    } catch (err) {
      console.warn('[dispatchSingleItem] Erro ao resolver assets/favoritos da marca:', err);
    }

    // Mídias privadas da marca (TODAS) + ativos favoritados + áudios/SFX favoritos
    const favManifest = favoriteAssets
      .filter((f) => f.url && /^https?:\/\//i.test(f.url))
      .map((f) => ({
        name: f.filename,
        storageUrl: f.url!,
        localPath: f.relative_path || `brands/${item.brandId}/assets/${f.filename}`,
        required: true,
      }));

    const seenPaths = new Set<string>();
    const mergedAssets = [...apiManifestAssets, ...favManifest].filter((a) => {
      if (seenPaths.has(a.localPath)) return false;
      seenPaths.add(a.localPath);
      return true;
    });

    const { id: jobId, jobToken } = await createRenderJob({
      uid: user.uid,
      planId: item.id,
      scheduledFor: item.scheduledFor,
      brandId: item.brandId,
      styleId: item.styleId,
      title: item.title,
      executionMode,
      priority: item.priority,
      manifestAssets: mergedAssets,
    });

    const promptText = buildLocalExecutionPrompt({
      jobId,
      jobToken,
      uid: user.uid,
      brandId: item.brandId,
      styleId: item.styleId,
      projectId: `plan_${item.id}`,
      title: item.title,
      briefing: item.idea,
      plan: item,
      brand: brandObj,
      executionMode,
      manifestAssets: mergedAssets,
      favoriteAssets,
      favoriteAudios,
      preflight: item.preflight,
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
    return resolvedItems.filter((item) => {
      if (
        selectedBrandFilter !== 'ALL' &&
        item.brandId.toLowerCase() !== selectedBrandFilter.toLowerCase()
      ) {
        return false;
      }
      if (statusFilter === 'PENDING') {
        return item.status === 'draft' || item.status === 'ready';
      }
      if (statusFilter === 'DISPATCHED') {
        return item.status === 'dispatched';
      }
      if (statusFilter === 'DONE') {
        return item.status === 'done';
      }
      return true;
    });
  }, [resolvedItems, selectedBrandFilter, statusFilter]);

  const selectableItems = useMemo(
    () => displayedItems.filter((i) => !isExecuted(i)),
    [displayedItems]
  );

  const selectedItemsList = useMemo(
    () => selectableItems.filter((i) => selectedIds.has(itemKey(i))),
    [selectableItems, selectedIds]
  );

  const toggleSelect = (item: PlannedJobRecord) => {
    if (isExecuted(item)) return;
    const key = itemKey(item);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (
      selectableItems.length > 0 &&
      selectedItemsList.length === selectableItems.length
    ) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableItems.map(itemKey)));
    }
  };

  const handleBulkStartJobs = async () => {
    if (!user?.uid || selectedItemsList.length === 0) return;
    setBulkBusy(true);
    try {
      for (const item of selectedItemsList) {
        await dispatchSingleItem(item);
      }
      setSelectedIds(new Set());
      router.push('/engine');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkMarkReady = async () => {
    if (!user?.uid || selectedItemsList.length === 0) return;
    setBulkBusy(true);
    try {
      for (const item of selectedItemsList) {
        if (item.status === 'draft') {
          await updatePlannedJob(
            user.uid,
            item.brandId,
            item.id,
            { status: 'ready' },
            item.sourceCollection
          );
        }
      }
      setSelectedIds(new Set());
      router.push('/engine');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!user?.uid || selectedItemsList.length === 0) return;
    setBulkBusy(true);
    try {
      for (const item of selectedItemsList) {
        await deletePlannedJob(user.uid, item.brandId, item.id, item.sourceCollection);
      }
      setSelectedIds(new Set());
      router.push('/engine');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleEditInCreate = (item: PlannedJobRecord) => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(
        'vt_create_prefill',
        JSON.stringify({
          planId: item.id,
          brandId: item.brandId,
          styleId: item.styleId,
          title: item.title,
          idea: item.idea,
          prompt: item.generatedPrompt,
        })
      );
    }
    router.push(`/create/${item.id}?brandId=${encodeURIComponent(item.brandId)}`);
  };

  const allSelected =
    selectableItems.length > 0 && selectedItemsList.length === selectableItems.length;

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <CalendarClock className="w-6 h-6 text-cyan-400" />
            Planejamento de Produção
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Organize ideias futuras, selecione os roteiros prontos e envie para a fila do motor de renderização.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Switch Minimalista Turbo / Manual com ícones vetoriais (habilitado apenas com seleção) */}
          <div
            className={`inline-flex items-center p-1 rounded-xl bg-[#0b101d] border border-slate-800 transition-opacity ${
              selectedItemsList.length === 0 || bulkBusy ? 'opacity-45' : ''
            }`}
          >
            <button
              type="button"
              disabled={selectedItemsList.length === 0 || bulkBusy}
              onClick={() => setExecutionMode('turbo')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:cursor-not-allowed ${
                executionMode === 'turbo'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Turbo
            </button>
            <button
              type="button"
              disabled={selectedItemsList.length === 0 || bulkBusy}
              onClick={() => setExecutionMode('manual')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:cursor-not-allowed ${
                executionMode === 'manual'
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Manual
            </button>
          </div>

          <button
            onClick={handleBulkStartJobs}
            disabled={selectedItemsList.length === 0 || bulkBusy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 disabled:opacity-40 text-white text-xs font-bold shadow-lg hover:opacity-95 transition-opacity"
          >
            {bulkBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Iniciar Trabalho
          </button>
        </div>
      </div>

      {/* Container de Seleção em Massa, Filtros & Ações */}
      <div className="p-3.5 rounded-2xl bg-[#0b101d] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={toggleSelectAll}
            disabled={selectableItems.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
          >
            {allSelected ? (
              <CheckSquare className="w-4 h-4 text-cyan-400" />
            ) : (
              <Square className="w-4 h-4 text-slate-500" />
            )}
            {allSelected ? 'Desmarcar Todos' : 'Selecionar Todos'}
          </button>

          {/* Seletor de Marca */}
          <Select
            size="sm"
            value={selectedBrandFilter}
            onChange={(val) => {
              setSelectedBrandFilter(val);
              setSelectedIds(new Set());
            }}
            options={[
              { value: 'ALL', label: 'Todas as Marcas' },
              ...brands.map((b) => ({
                value: b.brandKey || b.id,
                label: b.name,
              })),
            ]}
            className="min-w-[155px]"
          />

          {/* Seletor de Filtro de Status */}
          <Select
            size="sm"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as typeof statusFilter);
              setSelectedIds(new Set());
            }}
            options={[
              { value: 'PENDING', label: 'Não Executados' },
              { value: 'DISPATCHED', label: 'Na Fila / Em Produção' },
              { value: 'DONE', label: 'Concluídos' },
              { value: 'ALL', label: 'Todos os Status' },
            ]}
            className="min-w-[175px]"
          />

          <span className="text-xs text-slate-400 pl-1">
            <strong className="text-white">{selectedItemsList.length}</strong> selecionado(s)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleBulkMarkReady}
            disabled={selectedItemsList.length === 0 || bulkBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-cyan-300 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Marcar Prontos
          </button>

          <button
            onClick={handleBulkDelete}
            disabled={selectedItemsList.length === 0 || bulkBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 disabled:opacity-40 text-xs font-semibold text-rose-300 border border-rose-500/30 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>

          <button
            onClick={() => setShowGuide(true)}
            title="Guia de Execução"
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Lista da Fila de Planejamento */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando planejamentos...</span>
        </div>
      ) : displayedItems.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800 text-center text-xs text-slate-500">
          Nenhum planejamento encontrado para os filtros selecionados.
        </div>
      ) : (
        <div className="space-y-3">
          {displayedItems.map((item, idx) => {
            const disabled = isExecuted(item);
            const isChecked = !disabled && selectedIds.has(itemKey(item));
            const statusMeta = STATUS_META[item.status] || STATUS_META.ready;

            return (
              <div
                key={`${item.brandId}_${item.id}`}
                className={`p-4 rounded-2xl border transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  disabled
                    ? 'bg-[#080c16] border-slate-800/60 opacity-75'
                    : isChecked
                    ? 'bg-indigo-950/30 border-cyan-500/50'
                    : 'bg-[#0b101d] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    onClick={() => toggleSelect(item)}
                    disabled={disabled}
                    className={`mt-0.5 shrink-0 ${
                      disabled
                        ? 'text-slate-700 cursor-not-allowed'
                        : 'text-slate-400 hover:text-cyan-400'
                    }`}
                    title={
                      disabled
                        ? 'Planejamento já executado não pode ser selecionado'
                        : 'Selecionar planejamento'
                    }
                  >
                    {isChecked ? (
                      <CheckSquare className="w-5 h-5 text-cyan-400" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>

                  <div
                    onClick={() => setSelectedItem(item)}
                    className="space-y-1 min-w-0 cursor-pointer flex-1"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-xs font-mono text-slate-500">#{idx + 1}</span>
                      <h3 className="text-sm font-bold text-white hover:text-cyan-300 transition-colors truncate">
                        {item.title}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    {item.idea && (
                      <p className="text-xs text-slate-400 line-clamp-2">{item.idea}</p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      Marca: {item.brandId} • Estilo: {item.styleId} • Prioridade: {item.priority}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setSelectedItem(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                  >
                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                    Detalhes
                  </button>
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
            );
          })}
        </div>
      )}

      {/* Modal Guia de Execução */}
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0b101d] border border-slate-800 rounded-2xl max-w-2xl w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-cyan-400" />
                Guia: Como Executar o Planejamento em Lote
              </h2>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                <h3 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                  <Monitor className="w-4 h-4" />
                  1. O que você faz aqui no Front (Web)
                </h3>
                <ul className="list-disc list-inside space-y-1 text-slate-300">
                  <li>Clique em um card (ou em <strong>Detalhes</strong>) para conferir todo o roteiro e campos gerados.</li>
                  <li>Use as caixas de seleção para marcar um ou vários planejamentos ainda não executados.</li>
                  <li>Clique em <strong>Iniciar Trabalho</strong> na barra de ações em massa para transformar os itens selecionados em trabalhos na fila.</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-2">
                  <Cpu className="w-4 h-4" />
                  2. O que o Agente Local faz na Máquina
                </h3>
                <ul className="list-disc list-inside space-y-1 text-slate-300">
                  <li>Puxa o próximo trabalho enfileirado com seu prompt completo e bloco <code>[MANIFEST / ASSETS NECESSÁRIOS]</code>.</li>
                  <li>Baixa apenas os arquivos necessários do Storage para <code>c:\Users\Vaio\Desktop\Motions</code>.</li>
                  <li>Executa TTS, compilação e renderização local, enviando logs ao vivo para <strong>Trabalhos</strong>.</li>
                  <li>Ao concluir e salvar o MP4 final, busca automaticamente o próximo trabalho da fila.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lateral Imersivo de Detalhes */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setSelectedItem(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl h-full bg-[#090d18] border-l border-slate-800 flex flex-col shadow-2xl"
          >
            {/* Header do Drawer */}
            <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      (STATUS_META[selectedItem.status] || STATUS_META.ready).badgeClass
                    }`}
                  >
                    {(STATUS_META[selectedItem.status] || STATUS_META.ready).label}
                  </span>
                  <span className="text-[11px] font-semibold text-cyan-400">
                    {selectedItem.brandId}
                  </span>
                  <span className="text-[11px] text-slate-500">•</span>
                  <span className="text-[11px] text-slate-400">
                    Prioridade: {selectedItem.priority}
                  </span>
                </div>
                <h2 className="text-lg font-black text-white leading-snug">
                  {selectedItem.title}
                </h2>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Corpo Amigável */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Agendamento & Entrega */}
              {(selectedItem.scheduledFor || selectedItem.outputFilename) && (
                <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {selectedItem.scheduledFor && (
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase">Agendado para</span>
                      <span className="text-slate-200 font-semibold">
                        {new Date(selectedItem.scheduledFor).toLocaleString('pt-BR')}
                      </span>
                    </div>
                  )}
                  {selectedItem.outputFilename && (
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase">Arquivo Final</span>
                      <span className="text-cyan-300 font-mono truncate block">
                        {selectedItem.outputFilename}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Estratégia DOP */}
              {selectedItem.strategy && (
                <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" />
                    Estratégia DOP
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {selectedItem.strategy.pillar && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                        <span className="text-slate-500 block text-[10px] uppercase">Pilar</span>
                        <span className="text-slate-200 font-semibold">{selectedItem.strategy.pillar}</span>
                      </div>
                    )}
                    {selectedItem.strategy.persona && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                        <span className="text-slate-500 block text-[10px] uppercase">Persona</span>
                        <span className="text-slate-200 font-semibold">{selectedItem.strategy.persona}</span>
                      </div>
                    )}
                    {selectedItem.strategy.funnel_stage && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                        <span className="text-slate-500 block text-[10px] uppercase">Funil</span>
                        <span className="text-slate-200 font-semibold">{selectedItem.strategy.funnel_stage}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Configuração Técnica */}
              {selectedItem.production_config && (
                <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5" />
                    Configuração Técnica
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    {selectedItem.production_config.duration_sec && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                        <span className="text-slate-500 block text-[10px] uppercase">Duração</span>
                        <span className="text-slate-200 font-semibold">{selectedItem.production_config.duration_sec}s</span>
                      </div>
                    )}
                    {selectedItem.production_config.aspect_ratio && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                        <span className="text-slate-500 block text-[10px] uppercase">Formato</span>
                        <span className="text-slate-200 font-semibold">{selectedItem.production_config.aspect_ratio}</span>
                      </div>
                    )}
                    {selectedItem.production_config.fps && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                        <span className="text-slate-500 block text-[10px] uppercase">FPS</span>
                        <span className="text-slate-200 font-semibold">{selectedItem.production_config.fps} fps</span>
                      </div>
                    )}
                    {selectedItem.production_config.narration?.voice && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 sm:col-span-2">
                        <span className="text-slate-500 block text-[10px] uppercase">Voz</span>
                        <span className="text-slate-200 font-semibold">{selectedItem.production_config.narration.voice}</span>
                      </div>
                    )}
                    {selectedItem.production_config.pace && (
                      <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                        <span className="text-slate-500 block text-[10px] uppercase">Ritmo</span>
                        <span className="text-cyan-300 font-semibold">
                          {selectedItem.production_config.pace === 'dynamic_1s_microcuts' ||
                          !selectedItem.production_config.pace
                            ? '1.0s Micro-cuts'
                            : selectedItem.production_config.pace}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Beats (Cenas) */}
              {selectedItem.beats && selectedItem.beats.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    Beats ({selectedItem.beats.length} cenas)
                  </h3>
                  <div className="space-y-2.5">
                    {selectedItem.beats.map((beat, idx) => (
                      <div
                        key={beat.id || idx}
                        className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/80 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-cyan-300">
                            {idx + 1}. {beat.act || 'Cena'}
                          </span>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                            {beat.visual_archetype && <span>{beat.visual_archetype}</span>}
                            {beat.duration_hint_sec && <span>• {beat.duration_hint_sec}s</span>}
                          </div>
                        </div>
                        {beat.spoken && (
                          <p className="text-slate-200">&ldquo;{beat.spoken}&rdquo;</p>
                        )}
                        {beat.caption && (
                          <p className="text-[11px] text-indigo-300 font-semibold">
                            Legenda: {beat.caption}
                          </p>
                        )}
                        {Array.isArray(beat.micro_scenes_1s) && beat.micro_scenes_1s.length > 0 && (
                          <div className="pt-2 mt-2 border-t border-slate-800/80 space-y-1.5">
                            {beat.micro_scenes_1s.map((ms, msIdx) => (
                              <div
                                key={msIdx}
                                className="p-2 rounded-lg bg-slate-950/70 border border-slate-800/70 space-y-1"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px] font-bold">
                                      +{ms.offsetSec.toFixed(1)}s
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 font-mono text-[10px] font-bold inline-flex items-center gap-1">
                                      <Volume2 className="w-2.5 h-2.5" />
                                      {ms.sfxRole}
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-500">
                                      {ms.motion_fx} • {ms.transition}
                                    </span>
                                  </div>
                                  {ms.on_screen_label && (
                                    <span className="text-[10px] font-bold text-emerald-300">
                                      &ldquo;{ms.on_screen_label}&rdquo;
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-300 leading-snug">
                                  {ms.visual_intent}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Anexos (Manifest Assets) */}
              {selectedItem.manifestAssets && selectedItem.manifestAssets.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" />
                    Anexos ({selectedItem.manifestAssets.length})
                  </h3>
                  <div className="space-y-1.5">
                    {selectedItem.manifestAssets.map((asset, i) => (
                      <div
                        key={asset.name + i}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/70 border border-slate-800/80 text-xs"
                      >
                        <span className="text-slate-200 font-medium truncate">{asset.name}</span>
                        <span className="text-[10px] font-mono text-slate-400 truncate max-w-[50%]">
                          {asset.localPath}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Resumo / Ideia */}
              {selectedItem.idea && (
                <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Ideia & Briefing
                  </h3>
                  <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {selectedItem.idea}
                  </p>
                </div>
              )}

              {/* Prompt / Roteiro Estruturado */}
              {selectedItem.generatedPrompt && selectedItem.generatedPrompt !== selectedItem.idea && (
                <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                    Roteiro / Prompt Estruturado
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {selectedItem.generatedPrompt}
                  </p>
                </div>
              )}

              {/* Configurações Gerais */}
              <div className="p-4 rounded-2xl bg-[#0e1424] border border-slate-800/90 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  Configurações do Planejamento
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                    <span className="text-slate-500 block text-[10px] uppercase">Estilo</span>
                    <span className="text-slate-200 font-semibold">{selectedItem.styleId}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                    <span className="text-slate-500 block text-[10px] uppercase">Marca</span>
                    <span className="text-slate-200 font-semibold">{selectedItem.brandId}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Rodapé de Ações */}
            <div className="px-6 py-4 border-t border-slate-800 bg-[#0b101d] flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => handleEditInCreate(selectedItem)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5 text-cyan-400" />
                Editar Plano
              </button>

              {!isExecuted(selectedItem) && (
                <button
                  onClick={async () => {
                    await dispatchSingleItem(selectedItem);
                    setSelectedItem(null);
                    router.push('/engine');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold shadow-lg hover:opacity-95 transition-opacity"
                >
                  <Send className="w-3.5 h-3.5" />
                  Iniciar Trabalho
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
