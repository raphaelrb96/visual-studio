'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarClock,
  Send,
  Trash2,
  CheckCircle2,
  Clock,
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
  Copy,
  Check,
  ShieldCheck,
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
import { buildLocalExecutionPrompt, buildSecureDispatchJson } from '@/lib/prompt-manifest';

const STATUS_STYLE: Record<PlannedJobStatus, string> = {
  draft: 'bg-slate-800 text-slate-300 border-slate-700',
  ready: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  dispatched: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
  done: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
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
  const [items, setItems] = useState<PlannedJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PlannedJobRecord | null>(null);
  const [showGuide, setShowGuide] = useState(false);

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

  const [lastDispatchJson, setLastDispatchJson] = useState<string | null>(null);
  const [copiedDispatch, setCopiedDispatch] = useState(false);

  const itemKey = (item: PlannedJobRecord) => `${item.brandId}::${item.id}`;

  const dispatchSingleItem = async (item: PlannedJobRecord) => {
    if (!user?.uid) return;
    const assets = item.manifestAssets || [];
    const { id: jobId, jobToken } = await createRenderJob({
      uid: user.uid,
      planId: item.id,
      scheduledFor: item.scheduledFor,
      brandId: item.brandId,
      styleId: item.styleId,
      title: item.title,
      priority: item.priority,
      manifestAssets: assets,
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
      manifestAssets: assets,
      preflight: item.preflight,
    });

    const dispatchJson = buildSecureDispatchJson({
      uid: user.uid,
      brandId: item.brandId,
      jobId,
      planId: item.id,
      jobToken,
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
    setLastDispatchJson((prev) => prev || dispatchJson);
  };

  const displayedItems = useMemo(() => {
    if (selectedBrandFilter === 'ALL') return items;
    return items.filter(
      (i) => i.brandId.toLowerCase() === selectedBrandFilter.toLowerCase()
    );
  }, [items, selectedBrandFilter]);

  const selectedItemsList = useMemo(
    () => displayedItems.filter((i) => selectedIds.has(itemKey(i))),
    [displayedItems, selectedIds]
  );

  const toggleSelect = (item: PlannedJobRecord) => {
    const key = itemKey(item);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedItemsList.length === displayedItems.length && displayedItems.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(displayedItems.map(itemKey)));
    }
  };

  const handleBulkStartJobs = async () => {
    if (!user?.uid || selectedItemsList.length === 0) return;
    setBulkBusy(true);
    setLastDispatchJson(null);
    try {
      const ordered = [...selectedItemsList].sort((a, b) => {
        const aTime = a.scheduledFor ? Date.parse(a.scheduledFor.replace(' ', 'T')) : Number.MAX_SAFE_INTEGER;
        const bTime = b.scheduledFor ? Date.parse(b.scheduledFor.replace(' ', 'T')) : Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
        return (a.order ?? 999) - (b.order ?? 999);
      });
      for (const item of ordered) {
        if (item.status === 'draft' || item.status === 'ready') {
          await dispatchSingleItem(item);
        }
      }
      setSelectedIds(new Set());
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
    displayedItems.length > 0 && selectedItemsList.length === displayedItems.length;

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

        <button
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition-colors shrink-0"
        >
          <BookOpen className="w-4 h-4 text-cyan-400" />
          Guia de Execução
        </button>
      </div>

      {lastDispatchJson && (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
              Comando JSON Autenticado (Fila Pronta para a IA)
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(lastDispatchJson);
                  setCopiedDispatch(true);
                  setTimeout(() => setCopiedDispatch(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold border border-emerald-500/40"
              >
                {copiedDispatch ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedDispatch ? 'Copiado!' : 'Copiar JSON'}
              </button>
              <button
                onClick={() => setLastDispatchJson(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <pre className="text-[11px] font-mono text-emerald-100/90 bg-black/50 border border-slate-800 rounded-xl p-3 overflow-x-auto">
            {lastDispatchJson}
          </pre>
        </div>
      )}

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

      {/* Container de Seleção em Massa & Ações */}
      {displayedItems.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#0b101d] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              {allSelected ? (
                <CheckSquare className="w-4 h-4 text-cyan-400" />
              ) : (
                <Square className="w-4 h-4 text-slate-500" />
              )}
              {allSelected ? 'Desmarcar Todos' : 'Selecionar Todos'}
            </button>
            <span className="text-xs text-slate-400">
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
      )}

      {/* Lista da Fila de Planejamento */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando planejamentos...</span>
        </div>
      ) : displayedItems.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800 text-center text-xs text-slate-500">
          Nenhum planejamento encontrado para suas marcas.
        </div>
      ) : (
        <div className="space-y-3">
          {displayedItems.map((item, idx) => {
            const isChecked = selectedIds.has(itemKey(item));
            return (
              <div
                key={`${item.brandId}_${item.id}`}
                className={`p-4 rounded-2xl border transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isChecked
                    ? 'bg-indigo-950/30 border-cyan-500/50'
                    : 'bg-[#0b101d] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    onClick={() => toggleSelect(item)}
                    className="mt-0.5 text-slate-400 hover:text-cyan-400 shrink-0"
                    title="Selecionar planejamento"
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
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setSelectedItem(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                  >
                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                    Detalhes
                  </button>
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
                  <li>Use as caixas de seleção para marcar um ou vários planejamentos.</li>
                  <li>Clique em <strong>Iniciar Trabalho</strong> na barra de ações em massa para transformar os itens selecionados em trabalhos na fila do motor.</li>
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
                  <li>Executa TTS, compilação e renderização local (HyperFrames / Remotion / FFmpeg), enviando logs ao vivo para <strong>Motor & Logs (Live)</strong>.</li>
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
                      STATUS_STYLE[selectedItem.status]
                    }`}
                  >
                    {selectedItem.status}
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
                        <span className="text-slate-200 font-semibold">{selectedItem.production_config.pace}</span>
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

              {/* Atributos & Metadados Amigáveis */}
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
                  {selectedItem.rawDoc &&
                    Object.entries(selectedItem.rawDoc)
                      .filter(
                        ([k, v]) =>
                          ![
                            'title',
                            'name',
                            'idea',
                            'briefing',
                            'description',
                            'prompt',
                            'generatedPrompt',
                            'promptText',
                            'status',
                            'brandId',
                            'brand_id',
                            'styleId',
                            'style_id',
                            'priority',
                            'uid',
                            'userId',
                            'order',
                            'renderJobId',
                            'sourceCollection',
                            'scheduledFor',
                            'outputFilename',
                            'strategy',
                            'production_config',
                            'preflight',
                            'manifestAssets',
                            'vault_refs',
                            'beats',
                            'createdAt',
                            'updatedAt',
                            'created_at',
                            'updated_at',
                          ].includes(k) &&
                          v !== null &&
                          v !== undefined &&
                          v !== ''
                      )
                      .map(([k, v]) => (
                        <div
                          key={k}
                          className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 sm:col-span-2"
                        >
                          <span className="text-slate-500 block text-[10px] uppercase">
                            {k.replace(/_/g, ' ')}
                          </span>
                          <span className="text-slate-200 text-xs break-words whitespace-pre-wrap">
                            {typeof v === 'object'
                              ? serializeDocForView(v as Record<string, unknown>)
                              : String(v)}
                          </span>
                        </div>
                      ))}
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

              {(selectedItem.status === 'ready' || selectedItem.status === 'draft') && (
                <button
                  onClick={async () => {
                    await dispatchSingleItem(selectedItem);
                    setSelectedItem(null);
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
