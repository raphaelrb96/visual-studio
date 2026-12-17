'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Clapperboard,
  FolderOpen,
  Layers,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Terminal,
  Wand2,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import EffectStageFrame, { type EffectStageFrameHandle } from '@/components/effects/EffectStageFrame';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import { buildNleProjectFromModel } from '@/lib/nle-converter';
import { nleProjectToStudioTimeline } from '@/lib/studio-timeline-adapter';
import ResizableEditorShell from '@/components/studio/editor/ResizableEditorShell';
import UnifiedStudioTimeline from '@/components/studio/timeline/UnifiedStudioTimeline';
import EmbeddedMediaLibraryPanel, {
  type AccountMediaItem,
} from '@/components/studio/editor/panels/EmbeddedMediaLibraryPanel';
import ScenesPanel from '@/components/studio/editor/panels/ScenesPanel';
import AiStudioPanel from '@/components/studio/editor/panels/AiStudioPanel';
import JobLogsPanel, { type EditorLogEntry } from '@/components/studio/editor/panels/JobLogsPanel';
import {
  getDefaultVariablesForKind,
  LAYER_KIND_META,
  StudioLayerKind,
  StudioTimelineClip,
  StudioTimelineProject,
  StudioTimelineTrack,
} from '@/types/studio-timeline';

function escapeSafe(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectClipCopy(rawHtml?: string, clip?: StudioTimelineClip | null): string {
  if (!rawHtml || !clip) return rawHtml || '';
  let html = rawHtml;
  const headline = String(clip.variables?.headline || clip.label || '');
  const subtitle = String(clip.variables?.subtitle || '');
  if (headline) {
    const h = escapeSafe(headline);
    html = html.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${h}</h1>`);
    html = html.replace(/<strong([^>]*)>[\s\S]*?<\/strong>/i, `<strong$1>${h}</strong>`);
  }
  if (subtitle) {
    const sub = escapeSafe(subtitle);
    html = html.replace(/<p([^>]*)>[^<]{2,90}<\/p>/i, `<p$1>${sub}</p>`);
  }
  return html;
}

function ModelEditorInner() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const modelIdParam = searchParams.get('model') || 'model-30s-ai-hook-sprint';
  const styleIdParam = searchParams.get('style') || '';
  const planIdParam = searchParams.get('planId') || undefined;

  const [loading, setLoading] = useState(true);
  const [styles, setStyles] = useState<VisualStyleRecord[]>([]);
  const [effects, setEffects] = useState<VideoEffectItem[]>([]);
  const [styleId, setStyleId] = useState(styleIdParam || 'editorial-dark');
  const [modelId, setModelId] = useState(modelIdParam);
  const [project, setProject] = useState<StudioTimelineProject | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(56);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'effects' | 'media' | 'scenes'>('effects');
  const [rightTab, setRightTab] = useState<'ai' | 'logs'>('ai');
  const [runningAi, setRunningAi] = useState(false);
  const [logs, setLogs] = useState<EditorLogEntry[]>([]);

  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const effectsMap = useMemo(() => new Map(effects.map((e) => [e.id, e])), [effects]);
  const stylesMap = useMemo(() => new Map(styles.map((s) => [s.id, s])), [styles]);

  const pushLog = (source: string, message: string, level: EditorLogEntry['level'] = 'info') => {
    setLogs((prev) => [
      {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('pt-BR'),
        level,
        source,
        message,
      },
      ...prev.slice(0, 80),
    ]);
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/studio/models')
        .then((r) => r.json())
        .catch(() => ({ models: BUILTIN_VIDEO_MODELS })),
      fetch('/api/studio/styles')
        .then((r) => r.json())
        .catch(() => ({ styles: [] })),
      fetch('/api/studio/effects')
        .then((r) => r.json())
        .catch(() => ({ effects: [] })),
    ])
      .then(([mData, sData, eData]) => {
        const loadedModels: VideoModelRecord[] =
          Array.isArray(mData?.models) && mData.models.length > 0
            ? mData.models
            : BUILTIN_VIDEO_MODELS;
        const loadedStyles: VisualStyleRecord[] = Array.isArray(sData?.styles) ? sData.styles : [];
        const loadedEffects: VideoEffectItem[] = Array.isArray(eData?.effects)
          ? eData.effects
          : [];

        setStyles(loadedStyles);
        setEffects(loadedEffects);

        const fxMap = new Map(loadedEffects.map((e) => [e.id, e]));
        const foundModel = loadedModels.find((m) => m.id === modelIdParam) || loadedModels[0];
        const chosenStyle = styleIdParam || foundModel.defaultStyleId;
        setModelId(foundModel.id);
        setStyleId(chosenStyle);

        const nleInitial = buildNleProjectFromModel(foundModel, chosenStyle, fxMap, planIdParam);
        const unified = nleProjectToStudioTimeline(nleInitial);
        setProject(unified);

        const firstFx = unified.clips.find((c) => c.kind === 'effect');
        if (firstFx) setSelectedClipId(firstFx.id);
        pushLog('Editor de Modelos', `Modelo "${foundModel.name}" carregado com ${unified.tracks.length} camadas.`, 'success');
      })
      .finally(() => setLoading(false));
  }, [modelIdParam, styleIdParam, planIdParam]);

  useEffect(() => {
    if (!isPlaying || !project) return;
    const startMs = performance.now() - currentTime * 1000;
    let raf = 0;
    const tick = (now: number) => {
      const nextT = (now - startMs) / 1000;
      if (nextT >= project.totalDurationSec) {
        setCurrentTime(0);
        setIsPlaying(false);
        return;
      }
      setCurrentTime(nextT);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, project?.totalDurationSec]);

  const activeStyle = useMemo(
    () => stylesMap.get(styleId) || styles[0] || null,
    [styleId, stylesMap, styles]
  );

  const activeEffectClip = useMemo(() => {
    if (!project) return null;
    const visibleTracks = new Set(project.tracks.filter((t) => t.visible).map((t) => t.id));
    return (
      project.clips.find(
        (c) =>
          c.kind === 'effect' &&
          visibleTracks.has(c.trackId) &&
          currentTime >= c.startSec &&
          currentTime < c.startSec + c.durationSec
      ) ||
      project.clips.find((c) => c.kind === 'effect') ||
      null
    );
  }, [project, currentTime]);

  const activeTextClip = useMemo(() => {
    if (!project) return null;
    const visibleTracks = new Set(project.tracks.filter((t) => t.visible).map((t) => t.id));
    return (
      project.clips.find(
        (c) =>
          c.kind === 'text' &&
          visibleTracks.has(c.trackId) &&
          currentTime >= c.startSec &&
          currentTime < c.startSec + c.durationSec
      ) || null
    );
  }, [project, currentTime]);

  const activeEffectDef = activeEffectClip?.effectId
    ? effectsMap.get(activeEffectClip.effectId) || null
    : null;

  useEffect(() => {
    if (!activeEffectClip || !stageRef.current) return;
    stageRef.current.seek(Math.max(0, currentTime - activeEffectClip.startSec));
  }, [currentTime, activeEffectClip]);

  const selectedClip = useMemo(
    () => project?.clips.find((c) => c.id === selectedClipId) || null,
    [project, selectedClipId]
  );

  const recalculateDuration = (clips: StudioTimelineClip[], fallback = 30) => {
    const maxEnd = clips.reduce((acc, c) => Math.max(acc, c.startSec + c.durationSec), 0);
    return Math.max(10, Number(Math.max(maxEnd, fallback).toFixed(2)));
  };

  const handleAddTrack = (kind: StudioLayerKind) => {
    if (!project) return;
    const meta = LAYER_KIND_META[kind];
    const countOfKind = project.tracks.filter((t) => t.kind === kind).length + 1;
    const newTrack: StudioTimelineTrack = {
      id: `trk_${kind}_${Date.now()}`,
      code: `${meta.prefix}${countOfKind}`,
      name: `${meta.defaultTrackName} ${countOfKind}`,
      kind,
      order: project.tracks.length,
      visible: true,
      locked: false,
      muted: false,
    };
    setProject({ ...project, tracks: [...project.tracks, newTrack] });
    pushLog('Timeline', `Nova camada ${newTrack.code} (${meta.label}) adicionada.`);
  };

  const handleInsertEffect = (fx: VideoEffectItem) => {
    if (!project) return;
    let targetTrack = project.tracks.find((t) => t.kind === 'effect' && !t.locked);
    let nextTracks = project.tracks;
    if (!targetTrack) {
      targetTrack = {
        id: `trk_effect_${Date.now()}`,
        code: `FX${project.tracks.filter((t) => t.kind === 'effect').length + 1}`,
        name: 'Camada de Efeitos',
        kind: 'effect',
        order: project.tracks.length,
        visible: true,
        locked: false,
        muted: false,
      };
      nextTracks = [...project.tracks, targetTrack];
    }

    const dur = Math.max(1.5, Number(fx.durationSec || 4));
    const defs = getDefaultVariablesForKind('effect', { label: fx.name });
    const newClip: StudioTimelineClip = {
      id: `clip_${Date.now()}`,
      trackId: targetTrack.id,
      kind: 'effect',
      label: fx.name,
      startSec: Number(currentTime.toFixed(2)),
      durationSec: dur,
      effectId: fx.id,
      variables: defs.variables,
      variableSchema: defs.schema,
    };
    const nextClips = [...project.clips, newClip];
    setProject({
      ...project,
      tracks: nextTracks,
      clips: nextClips,
      totalDurationSec: recalculateDuration(nextClips, project.totalDurationSec),
    });
    setSelectedClipId(newClip.id);
    pushLog('Efeitos', `Inserido efeito "${fx.name}" em ${currentTime.toFixed(2)}s.`, 'success');
  };

  const handleInsertMedia = (item: AccountMediaItem, targetKind: StudioLayerKind) => {
    if (!project) return;
    let targetTrack = project.tracks.find((t) => t.kind === targetKind && !t.locked);
    let nextTracks = project.tracks;
    if (!targetTrack) {
      const meta = LAYER_KIND_META[targetKind];
      targetTrack = {
        id: `trk_${targetKind}_${Date.now()}`,
        code: `${meta.prefix}${project.tracks.filter((t) => t.kind === targetKind).length + 1}`,
        name: meta.defaultTrackName,
        kind: targetKind,
        order: project.tracks.length,
        visible: true,
        locked: false,
        muted: false,
      };
      nextTracks = [...project.tracks, targetTrack];
    }

    const defs = getDefaultVariablesForKind(targetKind, {
      label: item.filename,
      mediaUrl: targetKind === 'media' ? item.url : undefined,
      audioUrl: targetKind === 'audio' ? item.url : undefined,
      model3dUrl: targetKind === '3d' ? item.url : undefined,
    });

    const newClip: StudioTimelineClip = {
      id: `clip_${Date.now()}`,
      trackId: targetTrack.id,
      kind: targetKind,
      label: item.filename,
      startSec: Number(currentTime.toFixed(2)),
      durationSec: targetKind === 'audio' ? 3 : 4.5,
      assetId: item.id,
      mediaUrl: targetKind === 'media' ? item.url : undefined,
      audioUrl: targetKind === 'audio' ? item.url : undefined,
      model3dUrl: targetKind === '3d' ? item.url : undefined,
      variables: defs.variables,
      variableSchema: defs.schema,
    };

    const nextClips = [...project.clips, newClip];
    setProject({
      ...project,
      tracks: nextTracks,
      clips: nextClips,
      totalDurationSec: recalculateDuration(nextClips, project.totalDurationSec),
    });
    setSelectedClipId(newClip.id);
    pushLog('Mídia', `Inserido "${item.filename}" na camada ${targetTrack.code}.`, 'success');
  };

  const handleEnrichAi = async (customInstruction?: string) => {
    if (!project) return;
    setRunningAi(true);
    pushLog('IA', customInstruction ? `Executando: ${customInstruction}` : 'Otimizando copy e ritmo das cenas...');
    try {
      const fxClips = project.clips.filter((c) => c.kind === 'effect');
      const res = await fetch('/api/studio/cloud-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'enrich-nle',
          title: project.title,
          styleId,
          instruction: customInstruction,
          scenes: fxClips.map((c) => ({
            id: c.id,
            headline: c.variables?.headline || c.label,
            subtitle: c.variables?.subtitle || '',
          })),
        }),
      });
      const data = await res.json();
      if (Array.isArray(data?.scenes)) {
        setProject((prev) =>
          prev
            ? {
                ...prev,
                clips: prev.clips.map((c) => {
                  const found = data.scenes.find((s: { id: string }) => s.id === c.id);
                  if (!found) return c;
                  return {
                    ...c,
                    variables: {
                      ...c.variables,
                      headline: found.headline || c.variables.headline,
                      subtitle: found.subtitle || c.variables.subtitle,
                    },
                  };
                }),
              }
            : prev
        );
        pushLog('IA', 'Copy das cenas enriquecida com sucesso.', 'success');
      }
    } catch {
      pushLog('IA', 'Falha ao consultar API de IA.', 'error');
    } finally {
      setRunningAi(false);
    }
  };

  if (loading || !project) {
    return (
      <div className="h-screen w-screen bg-[#050505] text-zinc-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
        <p className="text-xs font-semibold text-zinc-400">Abrindo Editor de Modelos Imersivo...</p>
      </div>
    );
  }

  return (
    <ResizableEditorShell
      storageKey="vt_model_editor_layout_v1"
      header={
        <header className="h-14 px-4 bg-[#0a0a0a] border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/templates"
              className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white"
              title="Voltar para Modelos de Vídeo"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <input
                value={project.title}
                onChange={(e) => setProject({ ...project, title: e.target.value })}
                className="bg-transparent text-sm font-black text-white focus:outline-none truncate max-w-[260px]"
              />
              <p className="text-[10px] font-mono text-zinc-500">
                Editor de Modelos · {project.tracks.length} Camadas · {project.totalDurationSec.toFixed(1)}s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800">
              <Palette className="w-3.5 h-3.5 text-gold-400" />
              <select
                value={styleId}
                onChange={(e) => setStyleId(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none"
              >
                {styles.map((st) => (
                  <option key={st.id} value={st.id} className="bg-zinc-900">
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <Link
              href={`/video-editor?model=${encodeURIComponent(modelId)}&style=${encodeURIComponent(styleId)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-500 text-black text-xs font-extrabold shadow-lg shadow-gold-500/20 hover:brightness-110"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Abrir no Editor de Vídeo</span>
            </Link>
          </div>
        </header>
      }
      leftPanel={
        <div className="flex flex-col h-full min-h-0">
          <div className="grid grid-cols-3 border-b border-zinc-800 bg-[#050505] text-[11px] font-bold shrink-0">
            <button
              type="button"
              onClick={() => setLeftTab('effects')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                leftTab === 'effects'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Efeitos</span>
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('media')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                leftTab === 'media'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Mídias</span>
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('scenes')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                leftTab === 'scenes'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5" />
              <span>Cenas</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {leftTab === 'effects' && (
              <div className="h-full overflow-y-auto p-2.5 space-y-2">
                {effects.map((fx) => (
                  <div
                    key={fx.id}
                    className="p-2.5 rounded-xl bg-[#050505] border border-zinc-800 hover:border-gold-500/40 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-zinc-100 truncate">{fx.name}</p>
                      <p className="text-[9px] font-mono text-zinc-500">
                        {fx.category || 'motion'} · {fx.durationSec || 4}s
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleInsertEffect(fx)}
                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500 hover:text-black border border-zinc-700 text-gold-400 shrink-0 transition-colors"
                      title="Inserir na Timeline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {leftTab === 'media' && (
              <EmbeddedMediaLibraryPanel uid={user?.uid} onInsertMedia={handleInsertMedia} />
            )}

            {leftTab === 'scenes' && (
              <ScenesPanel
                clips={project.clips}
                currentTimeSec={currentTime}
                selectedClipId={selectedClipId}
                onJumpToScene={(clip) => {
                  setIsPlaying(false);
                  setCurrentTime(clip.startSec);
                  setSelectedClipId(clip.id);
                }}
              />
            )}
          </div>
        </div>
      }
      centerStage={
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4 relative overflow-hidden">
          <div className="aspect-[9/16] h-full max-h-[540px] rounded-2xl overflow-hidden bg-black border border-zinc-800 shadow-2xl relative">
            {activeEffectDef ? (
              <EffectStageFrame
                ref={stageRef}
                effectId={activeEffectDef.id}
                name={activeEffectDef.name}
                durationSec={activeEffectClip?.durationSec || 4}
                htmlTemplate={injectClipCopy(activeEffectDef.htmlTemplate, activeEffectClip)}
                cssTemplate={activeEffectDef.cssTemplate}
                gsapTimeline={activeEffectDef.gsapTimeline}
                activeStyle={activeStyle}
                mode="controlled"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                Selecione ou insira um efeito na timeline
              </div>
            )}

            {activeTextClip && (
              <div className="absolute inset-x-4 bottom-8 text-center pointer-events-none">
                <span className="inline-block px-3 py-1.5 rounded-xl bg-black/80 border border-gold-500/40 text-xs font-extrabold text-gold-300 shadow-lg">
                  {String(activeTextClip.variables?.text || activeTextClip.label)}
                </span>
              </div>
            )}
          </div>
        </div>
      }
      rightPanel={
        <div className="flex flex-col h-full min-h-0">
          <div className="grid grid-cols-2 border-b border-zinc-800 bg-[#050505] text-[11px] font-bold shrink-0">
            <button
              type="button"
              onClick={() => setRightTab('ai')}
              className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 ${
                rightTab === 'ai'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Container IA</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('logs')}
              className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 ${
                rightTab === 'logs'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Logs ({logs.length})</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {rightTab === 'ai' ? (
              <AiStudioPanel
                runningAi={runningAi}
                selectedClipLabel={selectedClip?.label}
                onEnrichProject={handleEnrichAi}
              />
            ) : (
              <JobLogsPanel localLogs={logs} onClearLocalLogs={() => setLogs([])} />
            )}
          </div>
        </div>
      }
      timeline={
        <UnifiedStudioTimeline
          project={project}
          currentTimeSec={currentTime}
          isPlaying={isPlaying}
          selectedClipId={selectedClipId}
          zoomPxPerSec={zoomPxPerSec}
          onSeek={(t) => {
            setIsPlaying(false);
            setCurrentTime(t);
          }}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSelectClip={setSelectedClipId}
          onUpdateClip={(updated) => {
            const nextClips = project.clips.map((c) => (c.id === updated.id ? updated : c));
            setProject({
              ...project,
              clips: nextClips,
              totalDurationSec: recalculateDuration(nextClips, project.totalDurationSec),
            });
            pushLog('Variáveis', `Elemento "${updated.label}" atualizado.`);
          }}
          onUpdateClipTiming={(clipId, startSec, durationSec) => {
            const nextClips = project.clips.map((c) =>
              c.id === clipId ? { ...c, startSec, durationSec } : c
            );
            setProject({
              ...project,
              clips: nextClips,
              totalDurationSec: recalculateDuration(nextClips, project.totalDurationSec),
            });
          }}
          onDuplicateClip={(clip) => {
            const copy: StudioTimelineClip = {
              ...clip,
              id: `clip_${Date.now()}`,
              startSec: Number((clip.startSec + clip.durationSec).toFixed(2)),
              label: `${clip.label} (cópia)`,
            };
            const nextClips = [...project.clips, copy];
            setProject({
              ...project,
              clips: nextClips,
              totalDurationSec: recalculateDuration(nextClips, project.totalDurationSec),
            });
          }}
          onDeleteClip={(clipId) => {
            const nextClips = project.clips.filter((c) => c.id !== clipId);
            setProject({ ...project, clips: nextClips });
            if (selectedClipId === clipId) setSelectedClipId(null);
          }}
          onSplitAtPlayhead={() => {
            if (!selectedClip) return;
            if (
              currentTime <= selectedClip.startSec + 0.15 ||
              currentTime >= selectedClip.startSec + selectedClip.durationSec - 0.15
            ) {
              return;
            }
            const firstDur = Number((currentTime - selectedClip.startSec).toFixed(2));
            const secondDur = Number((selectedClip.durationSec - firstDur).toFixed(2));
            const part2: StudioTimelineClip = {
              ...selectedClip,
              id: `clip_${Date.now()}`,
              startSec: Number(currentTime.toFixed(2)),
              durationSec: secondDur,
              label: `${selectedClip.label} (2)`,
            };
            const nextClips = [
              ...project.clips.map((c) =>
                c.id === selectedClip.id ? { ...c, durationSec: firstDur } : c
              ),
              part2,
            ];
            setProject({ ...project, clips: nextClips });
          }}
          onAddTrack={handleAddTrack}
          onDeleteTrack={(trackId) => {
            setProject({
              ...project,
              tracks: project.tracks.filter((t) => t.id !== trackId),
              clips: project.clips.filter((c) => c.trackId !== trackId),
            });
          }}
          onToggleTrackVisibility={(trackId) => {
            setProject({
              ...project,
              tracks: project.tracks.map((t) =>
                t.id === trackId ? { ...t, visible: !t.visible } : t
              ),
            });
          }}
          onToggleTrackLock={(trackId) => {
            setProject({
              ...project,
              tracks: project.tracks.map((t) =>
                t.id === trackId ? { ...t, locked: !t.locked } : t
              ),
            });
          }}
          onToggleTrackMute={(trackId) => {
            setProject({
              ...project,
              tracks: project.tracks.map((t) =>
                t.id === trackId ? { ...t, muted: !t.muted } : t
              ),
            });
          }}
          onMoveTrackOrder={(trackId, direction) => {
            const sorted = [...project.tracks].sort((a, b) => a.order - b.order);
            const idx = sorted.findIndex((t) => t.id === trackId);
            const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return;
            const [moved] = sorted.splice(idx, 1);
            sorted.splice(targetIdx, 0, moved);
            setProject({
              ...project,
              tracks: sorted.map((t, i) => ({ ...t, order: i })),
            });
          }}
          onChangeZoom={setZoomPxPerSec}
        />
      }
    />
  );
}

export default function ModelEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen bg-[#050505] text-zinc-100 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
        </div>
      }
    >
      <ModelEditorInner />
    </Suspense>
  );
}
