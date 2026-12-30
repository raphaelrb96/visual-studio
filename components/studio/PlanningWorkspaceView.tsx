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
  Copy,
  Check,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import type { AiProviderProfile } from '@/types/ai';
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
import {
  buildLocalExecutionPrompt,
  buildPlanningAgentPrompt,
} from '@/lib/prompt-manifest';
import SceneEffectOptionsCard, {
  EffectStrategyBadge,
} from '@/components/studio/SceneEffectOptionsCard';
import Select from '@/components/ui/Select';
import { NewPlanAiDrawer } from '@/components/studio/NewPlanAiDrawer';
import { buildUnifiedPlanGeneratePayload } from '@/lib/studio/plan-generation-client';
import type { AdminJobItem } from '@/app/api/admin/jobs/route';

const STATUS_META: Record<PlannedJobStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: 'Rascunho',
    badgeClass: 'bg-zinc-800 text-zinc-300 border-zinc-700',
  },
  ready: {
    label: 'Pronto',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/40',
  },
  dispatched: {
    label: 'Na Fila',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/40',
  },
  done: {
    label: 'Concluído',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/30',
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

export interface PlanningWorkspaceViewProps {
  scope?: 'user' | 'admin';
}

export default function PlanningWorkspaceView({ scope = 'user' }: PlanningWorkspaceViewProps) {
  const isAdmin = scope === 'admin';
  const router = useRouter();
  const { user } = useAuth();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('ALL');
  const [newPlanDrawerOpen, setNewPlanDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'ALL' | 'DISPATCHED' | 'DONE'>(
    isAdmin ? 'ALL' : 'PENDING'
  );
  const [executionMode, setExecutionMode] = useState<'turbo' | 'manual'>('turbo');
  const [aiProviderProfile, setAiProviderProfile] = useState<AiProviderProfile>(
    isAdmin ? 'gemini_platform' : 'self_hosted_oss'
  );
  const [items, setItems] = useState<PlannedJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PlannedJobRecord | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showAiPlanModal, setShowAiPlanModal] = useState(false);
  const [aiPlanBrandId, setAiPlanBrandId] = useState<string>('');
  const [aiPlanCount, setAiPlanCount] = useState<number>(3);
  const [aiPlanDuration, setAiPlanDuration] = useState<number>(30);
  const [aiPlanSceneSpeed, setAiPlanSceneSpeed] = useState<number>(5);
  const [aiPlanTopic, setAiPlanTopic] = useState<string>('');
  const [copiedAiPrompt, setCopiedAiPrompt] = useState(false);
  const [copiedItemKey, setCopiedItemKey] = useState<string | null>(null);
  const [generatingDraftKey, setGeneratingDraftKey] = useState<string | null>(null);
  const [doneJobIds, setDoneJobIds] = useState<Set<string>>(new Set());
  const [doneTitles, setDoneTitles] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isAdmin) {
      let cancelled = false;
      setLoading(true);
      fetch('/api/admin/jobs?tab=plans&full=1&limit=250', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (cancelled || !json) return;
          const rawItems: AdminJobItem[] = json.jobs || [];
          const mapped: PlannedJobRecord[] = rawItems.map((item) => {
            const raw = (item.raw || {}) as Record<string, unknown>;
            return {
              ...(raw as unknown as PlannedJobRecord),
              id: item.id,
              userId: item.uid,
              brandId: item.brandId,
              title: item.title,
              status: (item.status as PlannedJobStatus) || 'ready',
              styleId: item.styleId || String(raw.styleId || ''),
              createdAt: raw.createdAt || item.createdAtIso,
              updatedAt: raw.updatedAt || item.updatedAtIso,
            };
          });
          setItems(mapped);
          const uniqueBrandIds = Array.from(new Set(mapped.map((m) => m.brandId).filter(Boolean)));
          setBrands(
            uniqueBrandIds.map(
              (id) =>
                ({
                  id,
                  brandKey: id,
                  name: id,
                }) as UserBrandKit
            )
          );
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    if (!user?.uid) return;
    const unsubBrands = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      if (list.length === 0) {
        setLoading(false);
      }
    });
    return () => unsubBrands();
  }, [isAdmin, user?.uid]);

  const brandKeys = useMemo(() => {
    const keys: string[] = [];
    for (const b of brands) {
      if (b.brandKey) keys.push(b.brandKey);
      if (b.id) keys.push(b.id);
    }
    return Array.from(new Set(keys));
  }, [brands]);

  useEffect(() => {
    if (isAdmin) return;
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
    const getMs = (val: unknown): number => {
      if (!val) return 0;
      if (typeof val === 'string') {
        const parsed = Date.parse(val);
        return Number.isNaN(parsed) ? 0 : parsed;
      }
      if (typeof val === 'object') {
        const obj = val as { toMillis?: () => number; seconds?: number };
        if (typeof obj.toMillis === 'function') return obj.toMillis();
        if (typeof obj.seconds === 'number') return obj.seconds * 1000;
      }
      return 0;
    };

    return items
      .map((item) => {
        if (
          item.status !== 'done' &&
          ((item.renderJobId && doneJobIds.has(item.renderJobId)) ||
            (item.title && doneTitles.has(item.title.trim().toLowerCase())))
        ) {
          return { ...item, status: 'done' as PlannedJobStatus };
        }
        return item;
      })
      .sort((a, b) => {
        const tb = getMs(b.updatedAt || b.createdAt || b.scheduledFor);
        const ta = getMs(a.updatedAt || a.createdAt || a.scheduledFor);
        return tb - ta;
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

    // Dispara Orquestrador em Grafo DAG (Passo 1: Inicialização & Manifesto)
    await fetch('/api/studio/microjobs/step_1_init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: item.userId || user.uid,
        brandId: item.brandId,
        jobId,
        taskId: 'step_1_init',
        providerProfile: aiProviderProfile,
        input: {
          planId: item.id,
          executionMode,
        },
      }),
    }).catch(() => {});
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
    () => displayedItems.filter((i) => !isExecuted(i) && i.status !== 'draft'),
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
      router.push(isAdmin ? '/admin/jobs' : '/engine');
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
      router.push(isAdmin ? '/admin/jobs' : '/engine');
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
      router.push(isAdmin ? '/admin/jobs' : '/engine');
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
    const basePath = isAdmin ? '/admin/create' : '/create';
    const uidParam = isAdmin && item.userId ? `&uid=${encodeURIComponent(item.userId)}` : '';
    router.push(`${basePath}/${item.id}?brandId=${encodeURIComponent(item.brandId)}${uidParam}`);
  };

  const activeAiBrand = useMemo(
    () => brands.find((b) => b.id === aiPlanBrandId) || brands[0] || null,
    [brands, aiPlanBrandId]
  );

  const aiPlanningPrompt = useMemo(() => {
    if (!user?.uid || !activeAiBrand) return '';
    return buildPlanningAgentPrompt({
      uid: user.uid,
      brand: activeAiBrand,
      count: aiPlanCount,
      durationSec: aiPlanDuration,
      sceneDurationSec: aiPlanSceneSpeed,
      campaignTopic: aiPlanTopic.trim() || undefined,
    });
  }, [user?.uid, activeAiBrand, aiPlanCount, aiPlanDuration, aiPlanSceneSpeed, aiPlanTopic]);

  const handleCopyAiPlanningPrompt = async () => {
    if (!aiPlanningPrompt) return;
    await navigator.clipboard.writeText(aiPlanningPrompt);
    setCopiedAiPrompt(true);
    setTimeout(() => setCopiedAiPrompt(false), 2500);
  };

  const handleCopyItemPrompt = async (item: PlannedJobRecord) => {
    const text = item.generatedPrompt || item.idea;
    if (!text) return;
    await navigator.clipboard.writeText(text);
    const key = itemKey(item);
    setCopiedItemKey(key);
    setTimeout(() => setCopiedItemKey((prev) => (prev === key ? null : prev)), 2200);
  };

  const handleGenerateDraftWithAi = async (item: PlannedJobRecord) => {
    if (!user?.uid) return;
    const promptText = item.generatedPrompt || item.idea;
    if (!promptText) {
      alert('Este rascunho não possui prompt para enviar à IA.');
      return;
    }
    const key = itemKey(item);
    setGeneratingDraftKey(key);
    try {
      const res = await fetch('/api/studio/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          buildUnifiedPlanGeneratePayload({
            uid: user.uid,
            brandId: item.brandId,
            planId: item.id,
            sourceCollection: item.sourceCollection,
            promptText,
            title: item.title,
            idea: item.idea,
            styleId: item.styleId,
            modelId: item.modelId,
            selectedEffectIds: item.selectedEffectIds,
            durationSec: item.durationSec,
            sceneDurationSec: item.sceneDurationSec,
            aspectRatio: item.aspectRatio,
            fps: item.fps,
          })
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || 'Não foi possível gerar o planejamento com IA.');
      }
    } catch (err) {
      console.error('Erro ao gerar rascunho com IA:', err);
      alert('Erro ao conectar com a API Gemini.');
    } finally {
      setGeneratingDraftKey((prev) => (prev === key ? null : prev));
    }
  };

  const handleSelectBeatOption = async (beatIdx: number, optionId: string) => {
    const currentScenes = selectedItem?.scenes || selectedItem?.beats;
    if (!user?.uid || !selectedItem || !Array.isArray(currentScenes)) return;
    const nextScenes = currentScenes.map((b, i) =>
      i === beatIdx ? { ...b, selectedCustomOptionId: optionId } : b
    );
    setSelectedItem({ ...selectedItem, scenes: nextScenes, beats: nextScenes });
    await updatePlannedJob(
      user.uid,
      selectedItem.brandId,
      selectedItem.id,
      { scenes: nextScenes, beats: nextScenes },
      selectedItem.sourceCollection
    );
  };

  const allSelected =
    selectableItems.length > 0 && selectedItemsList.length === selectableItems.length;

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <CalendarClock className="w-6 h-6 text-gold-400" />
            Planejamento de Produção
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Organize ideias futuras, selecione os roteiros prontos e envie para a fila do motor de renderização.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Switch Minimalista Turbo / Manual com ícones vetoriais (habilitado apenas com seleção) */}
          <div
            className={`inline-flex items-center p-1 rounded-xl bg-[#0a0a0a] border border-zinc-800 transition-opacity ${
              selectedItemsList.length === 0 || bulkBusy ? 'opacity-45' : ''
            }`}
          >
            <button
              type="button"
              disabled={selectedItemsList.length === 0 || bulkBusy}
              onClick={() => setExecutionMode('turbo')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:cursor-not-allowed ${
                executionMode === 'turbo'
                  ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40'
                  : 'text-zinc-400 hover:text-white border border-transparent'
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
                  ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40'
                  : 'text-zinc-400 hover:text-white border border-transparent'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Manual
            </button>
          </div>

          <button
            onClick={handleBulkStartJobs}
            disabled={selectedItemsList.length === 0 || bulkBusy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 disabled:opacity-40 text-black text-xs font-bold shadow-lg hover:opacity-95 transition-opacity"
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
      <div className="p-3.5 rounded-2xl bg-[#0a0a0a] border border-zinc-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={toggleSelectAll}
            disabled={selectableItems.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 border border-zinc-700 text-xs font-bold text-zinc-200 transition-colors"
          >
            {allSelected ? (
              <CheckSquare className="w-4 h-4 text-gold-400" />
            ) : (
              <Square className="w-4 h-4 text-zinc-500" />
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

          <span className="text-xs text-zinc-400 pl-1">
            <strong className="text-white">{selectedItemsList.length}</strong> selecionado(s)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleBulkMarkReady}
            disabled={selectedItemsList.length === 0 || bulkBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs font-semibold text-gold-300 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Marcar Prontos
          </button>

          <button
            onClick={handleBulkDelete}
            disabled={selectedItemsList.length === 0 || bulkBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-600/15 hover:bg-zinc-600/25 disabled:opacity-40 text-xs font-semibold text-zinc-300 border border-zinc-500/30 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>

          <button
            onClick={() => setShowGuide(true)}
            title="Guia de Execução"
            className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-gold-400 border border-zinc-700 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Card Component: Criar Novo Planejamento (/create) */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-[#0d0d0d] via-[#0a0a0a] to-[#080808] border border-gold-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-gold-400" />
            <h2 className="text-sm font-black text-white">
              Criar Novo Planejamento de Vídeo
            </h2>
          </div>
          <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
            Configure marca, modelo visual, tema, efeitos e ideia central para gerar seu planejamento com IA.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => router.push(isAdmin ? '/admin/planning/queue' : '/planning/queue')}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold transition"
          >
            <CalendarClock className="w-4 h-4 text-gold-400" />
            Fila de Planejamento
          </button>
          <button
            type="button"
            onClick={() => setNewPlanDrawerOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-bold shadow-lg hover:opacity-95 transition-opacity shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            Gerar Plano
          </button>
        </div>
      </div>

      {/* Lista da Fila de Planejamento */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando planejamentos...</span>
        </div>
      ) : displayedItems.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0a0a0a] border border-zinc-800 text-center text-xs text-zinc-500">
          Nenhum planejamento encontrado para os filtros selecionados.
        </div>
      ) : (
        <div className="space-y-3">
          {displayedItems.map((item, idx) => {
            const isDraft = item.status === 'draft';
            const disabled = isExecuted(item) || isDraft;
            const isChecked = !disabled && selectedIds.has(itemKey(item));
            const statusMeta = STATUS_META[item.status] || STATUS_META.ready;
            const isCopied = copiedItemKey === itemKey(item);

            return (
              <div
                key={`${item.brandId}_${item.id}`}
                className={`p-4 rounded-2xl border transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isExecuted(item)
                    ? 'bg-[#050505] border-zinc-800/60 opacity-75'
                    : isChecked
                    ? 'bg-[#0a0a0a] border-gold-500/50'
                    : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    onClick={() => toggleSelect(item)}
                    disabled={disabled}
                    className={`mt-0.5 shrink-0 ${
                      disabled
                        ? 'text-zinc-700 cursor-not-allowed'
                        : 'text-zinc-400 hover:text-gold-400'
                    }`}
                    title={
                      isDraft
                        ? 'Rascunho: copie o prompt e envie ao motor de IA para virar um planejamento real'
                        : disabled
                          ? 'Planejamento já executado não pode ser selecionado'
                          : 'Selecionar planejamento'
                    }
                  >
                    {isChecked ? (
                      <CheckSquare className="w-5 h-5 text-gold-400" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>

                  <div
                    onClick={() => setSelectedItem(item)}
                    className="space-y-1 min-w-0 cursor-pointer flex-1"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-xs font-mono text-zinc-500">#{idx + 1}</span>
                      <h3 className="text-sm font-bold text-white hover:text-gold-300 transition-colors truncate">
                        {item.title}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    {item.idea && (
                      <p className="text-xs text-zinc-400 line-clamp-2">{item.idea}</p>
                    )}
                    <p className="text-[11px] text-zinc-500">
                      Marca: {item.brandId} • Estilo: {item.styleId} • Prioridade: {item.priority}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    onClick={() => setSelectedItem(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200"
                  >
                    <Eye className="w-3.5 h-3.5 text-gold-400" />
                    Detalhes
                  </button>
                  {(item.userId || user?.uid) && (
                    <button
                      onClick={async () => {
                        const targetUid = item.userId || user?.uid;
                        if (!targetUid) return;
                        setItems((prev) =>
                          prev.filter((x) => !(x.id === item.id && x.brandId === item.brandId))
                        );
                        await deletePlannedJob(targetUid, item.brandId, item.id, item.sourceCollection);
                      }}
                      title="Excluir"
                      className="p-2 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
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
        <div className="fixed inset-0 !mt-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-zinc-800 rounded-2xl max-w-2xl w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-gold-400" />
                Guia: Como Executar o Planejamento em Lote
              </h2>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-zinc-300 leading-relaxed">
              <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2">
                <h3 className="text-sm font-bold text-gold-300 flex items-center gap-2">
                  <Monitor className="w-4 h-4" />
                  1. O que você faz aqui no Front (Web)
                </h3>
                <ul className="list-disc list-inside space-y-1 text-zinc-300">
                  <li>Clique em um card (ou em <strong>Detalhes</strong>) para conferir todo o roteiro e campos gerados.</li>
                  <li>Use as caixas de seleção para marcar um ou vários planejamentos ainda não executados.</li>
                  <li>Clique em <strong>Iniciar Trabalho</strong> na barra de ações em massa para transformar os itens selecionados em trabalhos na fila.</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2">
                <h3 className="text-sm font-bold text-gold-300 flex items-center gap-2">
                  <Cpu className="w-4 h-4" />
                  2. O que o Agente Local faz na Máquina
                </h3>
                <ul className="list-disc list-inside space-y-1 text-zinc-300">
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
          className="fixed inset-0 !mt-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setSelectedItem(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col shadow-2xl"
          >
            {/* Header do Drawer */}
            <div className="px-6 py-5 border-b border-zinc-800 flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      (STATUS_META[selectedItem.status] || STATUS_META.ready).badgeClass
                    }`}
                  >
                    {(STATUS_META[selectedItem.status] || STATUS_META.ready).label}
                  </span>
                  <span className="text-[11px] font-semibold text-gold-400">
                    {selectedItem.brandId}
                  </span>
                  <span className="text-[11px] text-zinc-500">•</span>
                  <span className="text-[11px] text-zinc-400">
                    Prioridade: {selectedItem.priority}
                  </span>
                </div>
                <h2 className="text-lg font-black text-white leading-snug">
                  {selectedItem.title}
                </h2>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Corpo Amigável */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Agendamento & Entrega */}
              {(selectedItem.scheduledFor || selectedItem.outputFilename) && (
                <div className="p-4 rounded-2xl bg-[#111111] border border-zinc-800/90 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {selectedItem.scheduledFor && (
                    <div>
                      <span className="text-zinc-500 block text-[10px] uppercase">Agendado para</span>
                      <span className="text-zinc-200 font-semibold">
                        {new Date(selectedItem.scheduledFor).toLocaleString('pt-BR')}
                      </span>
                    </div>
                  )}
                  {selectedItem.outputFilename && (
                    <div>
                      <span className="text-zinc-500 block text-[10px] uppercase">Arquivo Final</span>
                      <span className="text-gold-300 font-mono truncate block">
                        {selectedItem.outputFilename}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Estratégia DOP */}
              {selectedItem.strategy && (
                <div className="p-4 rounded-2xl bg-[#111111] border border-zinc-800/90 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" />
                    Estratégia DOP
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {selectedItem.strategy.pillar && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                        <span className="text-zinc-500 block text-[10px] uppercase">Pilar</span>
                        <span className="text-zinc-200 font-semibold">{selectedItem.strategy.pillar}</span>
                      </div>
                    )}
                    {selectedItem.strategy.persona && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                        <span className="text-zinc-500 block text-[10px] uppercase">Persona</span>
                        <span className="text-zinc-200 font-semibold">{selectedItem.strategy.persona}</span>
                      </div>
                    )}
                    {selectedItem.strategy.funnel_stage && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                        <span className="text-zinc-500 block text-[10px] uppercase">Funil</span>
                        <span className="text-zinc-200 font-semibold">{selectedItem.strategy.funnel_stage}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Configuração Técnica */}
              {selectedItem.production_config && (
                <div className="p-4 rounded-2xl bg-[#111111] border border-zinc-800/90 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5" />
                    Configuração Técnica
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    {selectedItem.production_config.duration_sec && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                        <span className="text-zinc-500 block text-[10px] uppercase">Duração</span>
                        <span className="text-zinc-200 font-semibold">{selectedItem.production_config.duration_sec}s</span>
                      </div>
                    )}
                    <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                      <span className="text-zinc-500 block text-[10px] uppercase">Velocidade da Cena</span>
                      <span className="text-gold-300 font-semibold">
                        {selectedItem.production_config.scene_duration_sec || 5}s / cena •{' '}
                        {Math.max(
                          1,
                          Math.ceil(
                            (selectedItem.production_config.duration_sec || 60) /
                              (selectedItem.production_config.scene_duration_sec || 5)
                          )
                        )}{' '}
                        cenas
                      </span>
                    </div>
                    {selectedItem.production_config.aspect_ratio && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                        <span className="text-zinc-500 block text-[10px] uppercase">Formato</span>
                        <span className="text-zinc-200 font-semibold">{selectedItem.production_config.aspect_ratio}</span>
                      </div>
                    )}
                    {selectedItem.production_config.fps && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                        <span className="text-zinc-500 block text-[10px] uppercase">FPS</span>
                        <span className="text-zinc-200 font-semibold">{selectedItem.production_config.fps} fps</span>
                      </div>
                    )}
                    {selectedItem.production_config.narration?.voice && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 sm:col-span-2">
                        <span className="text-zinc-500 block text-[10px] uppercase">Voz</span>
                        <span className="text-zinc-200 font-semibold">{selectedItem.production_config.narration.voice}</span>
                      </div>
                    )}
                    {selectedItem.production_config.pace && (
                      <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                        <span className="text-zinc-500 block text-[10px] uppercase">Ritmo</span>
                        <span className="text-gold-300 font-semibold">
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

              {/* Narração Completa (Narrativa-Primeiro) */}
              {selectedItem.fullNarration && (
                <div className="p-4 rounded-2xl bg-[#111111] border border-emerald-500/30 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Narração Completa (Sem Cortes)
                  </h3>
                  <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
                    &ldquo;{selectedItem.fullNarration}&rdquo;
                  </p>
                </div>
              )}

              {/* Cenas */}
              {(selectedItem.scenes || selectedItem.beats) &&
                (selectedItem.scenes || selectedItem.beats)!.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#111111] border border-zinc-800/90 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gold-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    Cenas ({(selectedItem.scenes || selectedItem.beats)!.length})
                  </h3>
                  <div className="space-y-2.5">
                    {(selectedItem.scenes || selectedItem.beats)!.map((beat, idx) => (
                      <div
                        key={beat.id || idx}
                        className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/80 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-gold-300">
                              {idx + 1}. {beat.act || 'Cena'}
                            </span>
                            <EffectStrategyBadge strategy={beat.effectStrategy} />
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-mono">
                            {(beat.effectId || beat.visual_archetype) && (
                              <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-gold-300">
                                {beat.effectId || beat.visual_archetype}
                              </span>
                            )}
                            {beat.worldId && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                                {beat.worldId}
                              </span>
                            )}
                            {typeof beat.startSec === 'number' && typeof beat.endSec === 'number' ? (
                              <span>
                                • {beat.startSec}s→{beat.endSec}s
                              </span>
                            ) : (
                              beat.duration_hint_sec && <span>• {beat.duration_hint_sec}s</span>
                            )}
                          </div>
                        </div>
                        {(beat.characterIds?.length || beat.propIds?.length || beat.sfxRoles?.length) ? (
                          <div className="flex flex-wrap gap-1 pt-0.5 text-[10px] font-mono text-zinc-400">
                            {beat.characterIds?.map((cid) => (
                              <span key={cid} className="px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-300">
                                Personagem: {cid}
                              </span>
                            ))}
                            {beat.propIds?.map((pid) => (
                              <span key={pid} className="px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-300">
                                Objeto: {pid}
                              </span>
                            ))}
                            {beat.sfxRoles?.map((sr) => (
                              <span key={sr} className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                                Som: {sr}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        {beat.spoken && (
                          <p className="text-zinc-200">&ldquo;{beat.spoken}&rdquo;</p>
                        )}
                        {beat.caption && (
                          <p className="text-[11px] text-gold-300 font-semibold">
                            Legenda: {beat.caption}
                          </p>
                        )}
                        {Array.isArray(beat.customEffectOptions) && beat.customEffectOptions.length > 0 && (
                          <SceneEffectOptionsCard
                            options={beat.customEffectOptions}
                            selectedOptionId={beat.selectedCustomOptionId}
                            startSec={beat.startSec}
                            endSec={beat.endSec}
                            durationSec={beat.duration_hint_sec}
                            onSelectOption={(optId) => handleSelectBeatOption(idx, optId)}
                          />
                        )}
                        {Array.isArray(beat.micro_scenes_1s) && beat.micro_scenes_1s.length > 0 && (
                          <div className="pt-2 mt-2 border-t border-zinc-800/80 space-y-1.5">
                            {beat.micro_scenes_1s.map((ms, msIdx) => (
                              <div
                                key={msIdx}
                                className="p-2 rounded-lg bg-zinc-950/70 border border-zinc-800/70 space-y-1"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 font-mono text-[10px] font-bold">
                                      +{ms.offsetSec.toFixed(1)}s
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-zinc-500/15 text-zinc-300 font-mono text-[10px] font-bold inline-flex items-center gap-1">
                                      <Volume2 className="w-2.5 h-2.5" />
                                      {ms.sfxRole}
                                    </span>
                                    <span className="text-[10px] font-mono text-zinc-500">
                                      {ms.motion_fx} • {ms.transition}
                                    </span>
                                  </div>
                                  {ms.on_screen_label && (
                                    <span className="text-[10px] font-bold text-gold-300">
                                      &ldquo;{ms.on_screen_label}&rdquo;
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-zinc-300 leading-snug">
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
                <div className="p-4 rounded-2xl bg-[#111111] border border-zinc-800/90 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gold-300 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" />
                    Anexos ({selectedItem.manifestAssets.length})
                  </h3>
                  <div className="space-y-1.5">
                    {selectedItem.manifestAssets.map((asset, i) => (
                      <div
                        key={asset.name + i}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-900/70 border border-zinc-800/80 text-xs"
                      >
                        <span className="text-zinc-200 font-medium truncate">{asset.name}</span>
                        <span className="text-[10px] font-mono text-zinc-400 truncate max-w-[50%]">
                          {asset.localPath}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Resumo / Ideia */}
              {selectedItem.idea && (
                <div className="p-4 rounded-2xl bg-[#111111] border border-zinc-800/90 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Ideia & Briefing
                  </h3>
                  <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
                    {selectedItem.idea}
                  </p>
                </div>
              )}

              {/* Configurações Gerais */}
              <div className="p-4 rounded-2xl bg-[#111111] border border-zinc-800/90 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  Configurações do Planejamento
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block text-[10px] uppercase">Estilo</span>
                    <span className="text-zinc-200 font-semibold">{selectedItem.styleId}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
                    <span className="text-zinc-500 block text-[10px] uppercase">Marca</span>
                    <span className="text-zinc-200 font-semibold">{selectedItem.brandId}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Rodapé de Ações */}
            <div className="px-6 py-4 border-t border-zinc-800 bg-[#0a0a0a] flex flex-wrap items-center justify-between gap-3">
              {!isExecuted(selectedItem) ? (
                <button
                  onClick={() => handleEditInCreate(selectedItem)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-xs font-black text-black transition-all"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar Plano
                </button>
              ) : (
                <span className="text-xs text-zinc-500">
                  Planejamento já enviado/executado — edição bloqueada.
                </span>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Gaveta Lateral Imersiva de Chat IA para Novo Planejamento */}
      <NewPlanAiDrawer
        open={newPlanDrawerOpen}
        onClose={() => setNewPlanDrawerOpen(false)}
        uid={user?.uid || ''}
        brandId={
          (selectedBrandFilter !== 'ALL' ? selectedBrandFilter : brands[0]?.id) || ''
        }
        brandName={
          brands.find((b) => b.id === (selectedBrandFilter !== 'ALL' ? selectedBrandFilter : brands[0]?.id))?.name
        }
        brandLogoUrl={(() => {
          const b = brands.find((x) => x.id === (selectedBrandFilter !== 'ALL' ? selectedBrandFilter : brands[0]?.id));
          if (!b) return undefined;
          const raw = b as unknown as Record<string, unknown>;
          if (typeof raw.logoUrl === 'string' && /^https?:\/\//i.test(raw.logoUrl)) return raw.logoUrl;
          return b.essentialAssets?.find((a) => a.fileType === 'image' && a.url)?.url;
        })()}
        isAdmin={isAdmin}
      />

      {/* Modal Lateral (Drawer) ocultado — fluxo unificado em /create */}
      {false && showAiPlanModal && (
        <div
          className="fixed inset-0 !mt-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setShowAiPlanModal(false)}
        >
          <aside
            className="w-full max-w-2xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-800">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
                  Automação de Planejamento • Agente Local
                </span>
                <h2 className="text-base font-black text-white flex items-center gap-2 mt-0.5">
                  <Sparkles className="w-4 h-4 text-gold-400" />
                  Gerar Planejamentos via Prompt
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAiPlanModal(false)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              <div className="p-4 rounded-xl bg-gold-500/10 border border-gold-500/30 text-xs text-zinc-200 space-y-1.5">
                <p className="font-bold text-gold-300">Guia Passo a Passo:</p>
                <ol className="list-decimal list-inside space-y-1 text-zinc-300">
                  <li>Selecione a marca, quantidade (até 10 planejamentos) e duração alvo.</li>
                  <li>Escreva sua <strong>ideia livremente</strong> no campo abaixo (a IA expande o restante).</li>
                  <li>Clique em <strong>Copiar Prompt de Planejamento</strong> e cole no seu agente local — ele envia o JSON completo para <code>POST /api/studio/plans</code> e os planos aparecem aqui automaticamente!</li>
                </ol>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                    Marca
                  </label>
                  <Select
                    value={activeAiBrand?.id || ''}
                    onChange={setAiPlanBrandId}
                    options={brands.map((b) => ({ value: b.id, label: b.name }))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                    Quantidade (até 10)
                  </label>
                  <Select
                    value={String(aiPlanCount)}
                    onChange={(v) => setAiPlanCount(Number(v))}
                    options={Array.from({ length: 10 }, (_, idx) => ({
                      value: String(idx + 1),
                      label: idx === 0 ? '1 planejamento' : `${idx + 1} planejamentos`,
                    }))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                    Duração-Alvo
                  </label>
                  <Select
                    value={String(aiPlanDuration)}
                    onChange={(v) => setAiPlanDuration(Number(v))}
                    options={[
                      { value: '30', label: `30s (~${Math.ceil(30 / aiPlanSceneSpeed)} cenas)` },
                      { value: '60', label: `60s (~${Math.ceil(60 / aiPlanSceneSpeed)} cenas)` },
                      { value: '90', label: `90s (~${Math.ceil(90 / aiPlanSceneSpeed)} cenas)` },
                      { value: '180', label: `3 min (~${Math.ceil(180 / aiPlanSceneSpeed)} cenas)` },
                    ]}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                    Velocidade da Cena (1s a 10s)
                  </label>
                  <Select
                    value={String(aiPlanSceneSpeed)}
                    onChange={(v) => setAiPlanSceneSpeed(Number(v))}
                    options={Array.from({ length: 10 }, (_, idx) => ({
                      value: String(idx + 1),
                      label: `${idx + 1}s por cena`,
                    }))}
                    className="w-full"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1.5">
                  Sua Ideia (Input Livre)
                </label>
                <textarea
                  rows={4}
                  value={aiPlanTopic}
                  onChange={(e) => setAiPlanTopic(e.target.value)}
                  placeholder="Descreva livremente sua ideia, ângulo, dor do cliente ou oferta... Ex.: Mostrar como qualquer pessoa pode começar a revender pelo celular sem estoque e receber comissão no Pix na hora..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white leading-relaxed focus:outline-none focus:border-gold-500 resize-y"
                />
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
                  Preview do Prompt Enriquecido (JSON Schema v2.2 + Endpoint POST)
                </span>
                <pre className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap max-h-72 overflow-y-auto">
                  {aiPlanningPrompt}
                </pre>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 bg-[#0a0a0a] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowAiPlanModal(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={handleCopyAiPlanningPrompt}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-bold shadow-lg hover:opacity-95"
              >
                {copiedAiPrompt ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedAiPrompt ? 'Prompt Copiado!' : 'Copiar Prompt de Planejamento'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
