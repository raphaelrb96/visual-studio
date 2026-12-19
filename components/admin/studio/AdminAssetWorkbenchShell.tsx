'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Code2,
  Eye,
  EyeOff,
  Loader2,
  Redo2,
  Save,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import VirtualStageCanvas, {
  type VirtualStageAspectRatio,
} from '@/components/studio/VirtualStageCanvas';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import type { StudioTimelineProject } from '@/types/studio-timeline';
import {
  applyTimelinePatchToAsset,
  toEditableTimeline,
  type EditableCatalogCollection,
} from '@/lib/admin/studio-timeline-adapters';
import { AdminInteractiveTimeline } from './AdminInteractiveTimeline';

export interface TestBrandPreset {
  id: string;
  label: string;
  palette: { primary: string; accent: string; secondary: string } | null;
}

export const TEST_BRAND_PRESETS: TestBrandPreset[] = [
  { id: 'none', label: 'Sem Marca (Neutro)', palette: null },
  {
    id: 'videoturbo-gold',
    label: 'VideoTurbo (Gold)',
    palette: { primary: '#d4af37', accent: '#f4e1a3', secondary: '#18181b' },
  },
  {
    id: 'luxury-gold',
    label: 'Editorial Gold',
    palette: { primary: '#d4af37', accent: '#f59e0b', secondary: '#1f2937' },
  },
  {
    id: 'vibrant-coral',
    label: 'Creator Coral',
    palette: { primary: '#f43f5e', accent: '#fb7185', secondary: '#1e1b4b' },
  },
];

export interface WorkbenchTab {
  id: string;
  label: string;
  render: () => React.ReactNode;
}

export interface AdminAssetWorkbenchShellProps<T extends Record<string, unknown>> {
  collection: EditableCatalogCollection;
  backHref: string;
  collectionLabel: string;
  asset: T;
  onChangeAsset: (next: T) => void;
  tabs: WorkbenchTab[];
  renderStage: (ctx: {
    asset: T;
    aspectRatio: VirtualStageAspectRatio;
    currentTimeSec: number;
    isPlaying: boolean;
    testStyle: VisualStyleRecord | null;
    testBrandPalette: { primary: string; accent: string; secondary: string } | null;
  }) => React.ReactNode;
  extraSavePayload?: Record<string, unknown>;
}

export function AdminAssetWorkbenchShell<T extends Record<string, unknown>>({
  collection,
  backHref,
  collectionLabel,
  asset,
  onChangeAsset,
  tabs,
  renderStage,
  extraSavePayload,
}: AdminAssetWorkbenchShellProps<T>) {
  const [aspectRatio, setAspectRatio] = useState<VirtualStageAspectRatio>('9:16');
  const [testBrandId, setTestBrandId] = useState<string>('none');
  const [testStyleId, setTestStyleId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>(tabs[0]?.id || 'json');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [timelineHeightPx, setTimelineHeightPx] = useState(240);

  // Undo/Redo history (max 40)
  const [history, setHistory] = useState<T[]>([]);
  const [future, setFuture] = useState<T[]>([]);
  const [dirty, setDirty] = useState(false);

  // Save state
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Raw JSON tab
  const [rawJson, setRawJson] = useState(() => JSON.stringify(asset, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);

  // AI Edit modal
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    summary: string;
    changedFields: string[];
    proposedPatch: Record<string, unknown>;
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    setRawJson(JSON.stringify(asset, null, 2));
  }, [asset]);

  const commitChange = useCallback(
    (next: T) => {
      setHistory((prev) => [...prev.slice(-39), asset]);
      setFuture([]);
      setDirty(true);
      onChangeAsset(next);
    },
    [asset, onChangeAsset]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [asset, ...f.slice(0, 39)]);
    setDirty(true);
    onChangeAsset(prev);
  }, [asset, history, onChangeAsset]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-39), asset]);
    setDirty(true);
    onChangeAsset(next);
  }, [asset, future, onChangeAsset]);

  const timelineProject = useMemo(
    () => toEditableTimeline(collection, asset),
    [collection, asset]
  );

  // Playback loop
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isPlaying) {
      lastTsRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;
      setCurrentTimeSec((prev) => {
        const next = prev + dt;
        return next >= timelineProject.totalDurationSec ? 0 : next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, timelineProject.totalDurationSec]);

  const handleTimelineProjectChange = useCallback(
    (updatedProj: StudioTimelineProject) => {
      const patched = applyTimelinePatchToAsset(collection, asset, updatedProj);
      commitChange(patched);
    },
    [asset, collection, commitChange]
  );

  const handleSaveCloud = useCallback(async () => {
    setSaving(true);
    setSaveToast(null);
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collection,
          id: String(asset.id),
          data: asset,
          ...(extraSavePayload || {}),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.item) {
          onChangeAsset(json.item as T);
        }
        setDirty(false);
        setSaveToast(`Salvo na nuvem às ${new Date().toLocaleTimeString('pt-BR')}`);
      } else {
        const err = await res.json().catch(() => ({}));
        setSaveToast(`Erro ao salvar: ${err.error || res.status}`);
      }
    } finally {
      setSaving(false);
    }
  }, [asset, collection, extraSavePayload, onChangeAsset]);

  const handleRunAiEdit = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      const res = await fetch('/api/admin/catalog/ai-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collection,
          currentItem: asset,
          instruction: aiPrompt,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAiError(json.error || 'Falha ao gerar sugestão da IA');
      } else {
        setAiResult(json);
      }
    } catch (e) {
      setAiError(e instanceof Error ? e.message : 'Erro de rede');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiPatch = () => {
    if (!aiResult?.proposedPatch) return;
    commitChange({ ...asset, ...aiResult.proposedPatch } as T);
    setAiModalOpen(false);
    setAiResult(null);
    setAiPrompt('');
  };

  const testStyle = useMemo(
    () => (testStyleId ? BUILTIN_VISUAL_STYLES.find((s) => s.id === testStyleId) || null : null),
    [testStyleId]
  );

  const testBrandPalette = useMemo(
    () => TEST_BRAND_PRESETS.find((b) => b.id === testBrandId)?.palette || null,
    [testBrandId]
  );

  const isActive = asset.isActive !== false;

  // Vertical resize handler for timeline footer
  const startResizeTimeline = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = timelineHeightPx;
    const onMove = (ev: MouseEvent) => {
      const delta = startY - ev.clientY;
      const maxH = Math.round(window.innerHeight * 0.52);
      setTimelineHeightPx(Math.min(maxH, Math.max(200, startH + delta)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-2rem)] rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden">
      {/* Topbar 52px */}
      <div className="h-13 shrink-0 px-4 py-2 border-b border-zinc-800 bg-zinc-900/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {collectionLabel}
          </Link>
          <span className="text-zinc-700">/</span>
          <input
            value={String(asset.name || asset.id || '')}
            onChange={(e) => commitChange({ ...asset, name: e.target.value } as T)}
            className="bg-transparent text-sm font-bold text-zinc-100 border-b border-transparent focus:border-gold-500/60 focus:outline-none max-w-[220px] truncate"
          />
          <span className="text-[10px] font-mono text-zinc-500 hidden xl:inline">
            {String(asset.id)}
          </span>
          {dirty && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Não salvo
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#0a0a0a] border border-zinc-800 rounded-lg p-0.5">
            {(['9:16', '16:9', '1:1'] as VirtualStageAspectRatio[]).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => setAspectRatio(ar)}
                className={`px-2 py-1 rounded text-[11px] font-semibold ${
                  aspectRatio === ar
                    ? 'bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>

          <select
            value={testBrandId}
            onChange={(e) => setTestBrandId(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-[11px] text-zinc-200"
            title="Marca de Teste"
          >
            {TEST_BRAND_PRESETS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>

          <select
            value={testStyleId}
            onChange={(e) => setTestStyleId(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-[11px] text-zinc-200 max-w-[140px]"
            title="Estilo de Teste (33 Estilos)"
          >
            <option value="">Estilo Padrão</option>
            {BUILTIN_VISUAL_STYLES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 hover:bg-violet-500/25 text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Editar com IA
          </button>

          <button
            type="button"
            onClick={() => commitChange({ ...asset, isActive: !isActive } as T)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
              isActive
                ? 'bg-gold-500/10 border-gold-500/30 text-gold-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-400'
            }`}
          >
            {isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {isActive ? 'Ativo' : 'Oculto'}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveCloud}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-xs font-bold disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Salvar na Nuvem
          </button>
        </div>
      </div>

      {saveToast && (
        <div className="px-4 py-1.5 bg-gold-500/10 border-b border-gold-500/20 text-[11px] text-gold-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" /> {saveToast}
          </span>
          <button type="button" onClick={() => setSaveToast(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Split Main Area: Stage + Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Live Stage */}
        <div className="flex-1 min-w-0 bg-[#0a0a0a]/95 p-4 flex items-center justify-center relative overflow-hidden">
          <div className="w-full h-full max-w-full max-h-full flex items-center justify-center">
            <VirtualStageCanvas aspectRatio={aspectRatio} className="w-full h-full">
              {renderStage({
                asset,
                aspectRatio,
                currentTimeSec,
                isPlaying,
                testStyle,
                testBrandPalette,
              })}
            </VirtualStageCanvas>
          </div>
          <div className="absolute bottom-3 left-3 px-2 py-1 rounded bg-black/70 border border-zinc-800 text-[10px] font-mono text-zinc-400">
            {aspectRatio} · {currentTimeSec.toFixed(2)}s / {timelineProject.totalDurationSec.toFixed(2)}s
          </div>
        </div>

        {/* Right Granular Inspector */}
        <div className="w-full lg:w-[420px] xl:w-[460px] shrink-0 border-t lg:border-t-0 lg:border-l border-zinc-800 bg-[#111111]/75 flex flex-col overflow-hidden">
          <div className="px-3 py-2 border-b border-zinc-800 flex items-center gap-1 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveTab('json')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'json'
                  ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
              }`}
            >
              <Code2 className="w-3 h-3" />
              JSON
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeTab === 'json' ? (
              <div className="space-y-2 h-full flex flex-col">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-zinc-300">Editor JSON Direto</p>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        const parsed = JSON.parse(rawJson) as T;
                        setJsonError(null);
                        commitChange(parsed);
                      } catch (err) {
                        setJsonError(err instanceof Error ? err.message : 'JSON inválido');
                      }
                    }}
                    className="px-2.5 py-1 rounded-md bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 text-[11px] font-bold"
                  >
                    Aplicar JSON
                  </button>
                </div>
                {jsonError && (
                  <p className="text-[11px] text-rose-400 bg-rose-950/40 border border-rose-500/30 rounded p-2">
                    {jsonError}
                  </p>
                )}
                <textarea
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  spellCheck={false}
                  className="flex-1 min-h-[340px] w-full rounded-lg bg-[#0a0a0a] border border-zinc-800 p-3 font-mono text-[11px] text-zinc-200 focus:outline-none focus:border-gold-500/50"
                />
              </div>
            ) : (
              tabs.find((t) => t.id === activeTab)?.render() || null
            )}
          </div>
        </div>
      </div>

      {/* Resizable Divider */}
      <div
        onMouseDown={startResizeTimeline}
        className="h-1.5 bg-zinc-900 hover:bg-gold-500/40 cursor-row-resize shrink-0 transition-colors"
        title="Arraste para redimensionar a Super Timeline"
      />

      {/* Footer: Interactive Admin Super Timeline */}
      <div style={{ height: timelineHeightPx }} className="shrink-0">
        <AdminInteractiveTimeline
          project={timelineProject}
          currentTimeSec={currentTimeSec}
          isPlaying={isPlaying}
          onSeek={setCurrentTimeSec}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onChangeProject={handleTimelineProjectChange}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={history.length > 0}
          canRedo={future.length > 0}
          onSaveShortcut={handleSaveCloud}
        />
      </div>

      {/* AI Edit Modal */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-400" />
                Assistente IA — Edição Estruturada ({collection})
              </h3>
              <button type="button" onClick={() => setAiModalOpen(false)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Ex: Deixe o contorno em plum #241726, aumente o contraste e sincronize um whoosh aos 0.35s..."
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-xs text-zinc-100 focus:outline-none focus:border-violet-500/50"
              />
              {aiError && (
                <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-500/30 rounded-lg p-2.5">
                  {aiError}
                </p>
              )}
              {aiResult && (
                <div className="rounded-xl border border-gold-500/30 bg-gold-500/5 p-3 space-y-2">
                  <p className="text-xs font-semibold text-gold-300">{aiResult.summary}</p>
                  <p className="text-[11px] text-zinc-400">
                    Campos alterados: {aiResult.changedFields.join(', ') || 'nenhum'}
                  </p>
                  <pre className="max-h-48 overflow-auto rounded bg-[#0a0a0a] p-2.5 text-[10px] text-zinc-300 border border-zinc-800">
                    {JSON.stringify(aiResult.proposedPatch, null, 2)}
                  </pre>
                </div>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleRunAiEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Gerar Proposta
                </button>
                {aiResult && (
                  <button
                    type="button"
                    onClick={applyAiPatch}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-xs font-bold"
                  >
                    Aplicar no Editor
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
