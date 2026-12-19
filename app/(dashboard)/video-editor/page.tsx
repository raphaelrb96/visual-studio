'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Clapperboard,
  FolderOpen,
  Layers,
  Loader2,
  Palette,
  Play,
  Plus,
  Rocket,
  Sliders,
  Sparkles,
  Terminal,
  Wand2,
} from 'lucide-react';
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import {
  ARCHIVED_PROCEDURAL_EFFECT_IDS,
  SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS,
} from '@/lib/feature-flags';
import { resolveBrandLogoUrl, resolveBrandPalette } from '@/lib/brands-db';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  BUILTIN_ANIMATED_TEXT_PRESETS,
  type AnimatedTextKind,
  type AnimatedTextLayer,
  type CaptionThemeId,
  type TextEmphasisFx,
  type TextEnterFx,
  type TextExitFx,
  type TextSyncMode,
} from '@/lib/animated-text';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  BUILTIN_PROCEDURAL_OBJECTS,
  BUILTIN_PROCEDURAL_WORLDS,
  ENVIRONMENT_LOOK_PRESETS,
  extractSceneLightContext,
  getProceduralCharacterById,
  getProceduralObjectById,
  getProceduralWorldById,
  type CameraMoveKind,
  type CharacterActionKind,
  type CharacterExpression,
  type ObjectMotionPreset,
  type ParticleKind,
} from '@/lib/procedural-world';
import { hexToRgba } from '@/lib/studio-2d';
import EffectStageFrame, { type EffectStageFrameHandle } from '@/components/effects/EffectStageFrame';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import AnimatedTextRuntime from '@/components/studio/runtimes/AnimatedTextRuntime';
import VirtualStageCanvas, { getVirtualStageDimensions } from '@/components/studio/VirtualStageCanvas';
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

function VideoEditorInner() {
  const { user } = useAuth();
  const {
    brands,
    activeBrand: globalActiveBrand,
    selectBrand: selectGlobalBrand,
    brandThemeEnabled,
  } = useActiveBrand();
  const searchParams = useSearchParams();
  const modelIdParam = searchParams.get('model') || 'model-30s-ai-hook-sprint';
  const styleIdParam = searchParams.get('style') || '';
  const planIdParam = searchParams.get('planId') || '';
  const jobIdParam = searchParams.get('jobId') || '';

  const [loading, setLoading] = useState(true);
  const [styles, setStyles] = useState<VisualStyleRecord[]>([]);
  const [effects, setEffects] = useState<VideoEffectItem[]>([]);
  const [styleId, setStyleId] = useState(styleIdParam || 'cinematic-3d');
  const [project, setProject] = useState<StudioTimelineProject | null>(null);

  // Render settings
  const [fps, setFps] = useState<30 | 60>(30);
  const [format, setFormat] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [brandLock, setBrandLock] = useState(brandThemeEnabled);
  const [activeJobId, setActiveJobId] = useState<string | null>(jobIdParam || null);
  const [submittingJob, setSubmittingJob] = useState(false);

  // Workspace state
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(64);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'scenes' | 'media' | 'effects' | 'narrative'>('scenes');
  const [narrativeSubTab, setNarrativeSubTab] = useState<'text' | 'world' | 'character' | 'object'>('text');
  const [rightTab, setRightTab] = useState<'logs' | 'ai' | 'render'>('logs');
  const [runningAi, setRunningAi] = useState(false);
  const [logs, setLogs] = useState<EditorLogEntry[]>([]);

  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const effectsMap = useMemo(() => new Map(effects.map((e) => [e.id, e])), [effects]);
  const stylesMap = useMemo(() => new Map(styles.map((s) => [s.id, s])), [styles]);

  const pushLog = (source: string, message: string, level: EditorLogEntry['level'] = 'info') => {
    setLogs((prev) => [
      {
        id: `vlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('pt-BR'),
        level,
        source,
        message,
      },
      ...prev.slice(0, 120),
    ]);
  };

  useEffect(() => {
    setBrandLock(brandThemeEnabled);
  }, [brandThemeEnabled]);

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
      planIdParam
        ? getDoc(doc(db, 'planning_projects', planIdParam))
            .then((s: { exists: () => boolean; id: string; data: () => Record<string, unknown> }) =>
              s.exists() ? { id: s.id, ...s.data() } : null
            )
            .catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([mData, sData, eData, planDoc]) => {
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
        setStyleId(chosenStyle);

        const nleInitial = buildNleProjectFromModel(
          foundModel,
          chosenStyle,
          fxMap,
          planIdParam || undefined
        );
        const unified = nleProjectToStudioTimeline(nleInitial);

        if (planDoc && typeof (planDoc as { title?: string }).title === 'string') {
          unified.title = (planDoc as { title: string }).title;
          pushLog('Planejamento', `Plano "${unified.title}" carregado no Editor de Vídeo.`, 'success');
        } else {
          pushLog('Editor de Vídeo', `Projeto iniciado a partir de "${foundModel.name}".`, 'success');
        }

        setProject(unified);
        const firstFx = unified.clips.find((c) => c.kind === 'effect');
        if (firstFx) setSelectedClipId(firstFx.id);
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

  const activeBrand = globalActiveBrand || brands[0] || null;
  const activeBrandId = activeBrand?.id || '';
  const activeBrandLogoUrl = useMemo(() => resolveBrandLogoUrl(activeBrand), [activeBrand]);
  const editorBrandPalette = useMemo(
    () => (brandLock && activeBrand ? resolveBrandPalette(activeBrand) : null),
    [brandLock, activeBrand]
  );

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
      ) || null
    );
  }, [project, currentTime]);

  const activeWorldClip = useMemo(() => {
    if (!project) return null;
    const visibleTracks = new Set(project.tracks.filter((t) => t.visible).map((t) => t.id));
    return (
      project.clips.find(
        (c) =>
          c.kind === 'world' &&
          visibleTracks.has(c.trackId) &&
          currentTime >= c.startSec &&
          currentTime < c.startSec + c.durationSec
      ) || null
    );
  }, [project, currentTime]);

  const activeObjectClips = useMemo(() => {
    if (!project) return [];
    const visibleTracks = new Set(project.tracks.filter((t) => t.visible).map((t) => t.id));
    return project.clips.filter(
      (c) =>
        c.kind === 'object' &&
        visibleTracks.has(c.trackId) &&
        currentTime >= c.startSec &&
        currentTime < c.startSec + c.durationSec
    );
  }, [project, currentTime]);

  const activeCharacterClips = useMemo(() => {
    if (!project) return [];
    const visibleTracks = new Set(project.tracks.filter((t) => t.visible).map((t) => t.id));
    return project.clips.filter(
      (c) =>
        c.kind === 'character' &&
        visibleTracks.has(c.trackId) &&
        currentTime >= c.startSec &&
        currentTime < c.startSec + c.durationSec
    );
  }, [project, currentTime]);

  const activeTextClips = useMemo(() => {
    if (!project) return [];
    const visibleTracks = new Set(project.tracks.filter((t) => t.visible).map((t) => t.id));
    return project.clips.filter(
      (c) =>
        c.kind === 'text' &&
        visibleTracks.has(c.trackId) &&
        currentTime >= c.startSec &&
        currentTime < c.startSec + c.durationSec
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
    pushLog('Timeline', `Nova camada ${newTrack.code} (${meta.label}) criada.`);
  };

  const handleAddScene = () => {
    if (!project) return;
    let fxTrack = project.tracks.find((t) => t.kind === 'effect' && !t.locked);
    let nextTracks = project.tracks;
    if (!fxTrack) {
      fxTrack = {
        id: `trk_effect_${Date.now()}`,
        code: 'FX1',
        name: 'Camada de Efeitos',
        kind: 'effect',
        order: 0,
        visible: true,
        locked: false,
        muted: false,
      };
      nextTracks = [fxTrack, ...project.tracks];
    }
    const lastEnd = project.clips
      .filter((c) => c.kind === 'effect')
      .reduce((acc, c) => Math.max(acc, c.startSec + c.durationSec), 0);
    const defaultFx = effects[0];
    const defs = getDefaultVariablesForKind('effect', { label: 'Nova Cena' });
    const newClip: StudioTimelineClip = {
      id: `clip_sc_${Date.now()}`,
      trackId: fxTrack.id,
      kind: 'effect',
      label: defaultFx?.name || 'Nova Cena',
      startSec: Number(lastEnd.toFixed(2)),
      durationSec: 4,
      effectId: defaultFx?.id,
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
    setCurrentTime(newClip.startSec);
    pushLog('Cenas', `Cena adicionada em ${newClip.startSec.toFixed(2)}s.`, 'success');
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
    const defs = getDefaultVariablesForKind('effect', { label: fx.name });
    const newClip: StudioTimelineClip = {
      id: `clip_${Date.now()}`,
      trackId: targetTrack.id,
      kind: 'effect',
      label: fx.name,
      startSec: Number(currentTime.toFixed(2)),
      durationSec: Math.max(1.5, Number(fx.durationSec || 4)),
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
    pushLog('Efeitos', `Efeito "${fx.name}" inserido em ${currentTime.toFixed(2)}s.`);
  };

  const handleInsertNarrativeClip = (
    targetKind: 'text' | 'world' | 'character' | 'object',
    label: string,
    varsPatch: Record<string, string | number | boolean>,
    refs: { worldId?: string; characterId?: string; propId?: string } = {},
    duration = 4.5
  ) => {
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
    const defs = getDefaultVariablesForKind(targetKind, { label, ...refs });
    const newClip: StudioTimelineClip = {
      id: `clip_${targetKind}_${Date.now()}`,
      trackId: targetTrack.id,
      kind: targetKind,
      label,
      startSec: Number(currentTime.toFixed(2)),
      durationSec: duration,
      ...refs,
      variables: { ...defs.variables, ...varsPatch },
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
    pushLog('Narrativa', `"${label}" inserido em ${currentTime.toFixed(2)}s.`, 'success');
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
    pushLog('Biblioteca de Mídia', `"${item.filename}" inserido na camada ${targetTrack.code}.`, 'success');
  };

  const handleEnrichAi = async (customInstruction?: string) => {
    if (!project) return;
    setRunningAi(true);
    pushLog('IA', customInstruction ? `Instrução: ${customInstruction}` : 'Otimizando copy e retenção...');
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
        pushLog('IA', 'Copy das cenas atualizada pela IA.', 'success');
      }
    } catch {
      pushLog('IA', 'Erro ao executar IA.', 'error');
    } finally {
      setRunningAi(false);
    }
  };

  const handleGenerateSceneImage = async (prompt: string) => {
    if (!project) return;
    setRunningAi(true);
    pushLog('IA Imagem', `Gerando imagem: "${prompt}"...`);
    try {
      const res = await fetch('/api/studio/generate-ai-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, styleId }),
      });
      const data = await res.json();
      if (data?.url) {
        handleInsertMedia(
          {
            id: `ai_img_${Date.now()}`,
            filename: `IA: ${prompt.slice(0, 28)}`,
            fileType: 'image',
            url: data.url,
            brandName: 'Gerado por IA',
            source: 'account',
          },
          'media'
        );
      } else {
        pushLog('IA Imagem', 'API não retornou URL de imagem.', 'warn');
      }
    } catch {
      pushLog('IA Imagem', 'Falha na geração de imagem IA.', 'error');
    } finally {
      setRunningAi(false);
    }
  };

  const handleDispatchRenderJob = async () => {
    if (!project || !user?.uid) return;
    setSubmittingJob(true);
    setRightTab('logs');
    pushLog('Trabalhos', 'Preparando envio manual para fila de renderização...');
    try {
      const jobDoc = await addDoc(collection(db, 'render_jobs'), {
        uid: user.uid,
        title: project.title,
        brandId: activeBrand?.id || '',
        brandName: activeBrand?.name || 'Sem marca',
        styleId,
        modelId: modelIdParam,
        planId: planIdParam || null,
        fps,
        format,
        brandLock,
        status: 'queued',
        progress: 5,
        currentStep: 'Na fila (enviado pelo Editor de Vídeo)',
        timelineSnapshot: {
          totalDurationSec: project.totalDurationSec,
          tracksCount: project.tracks.length,
          clipsCount: project.clips.length,
        },
        logs: ['Job criado manualmente no Editor de Vídeo'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActiveJobId(jobDoc.id);
      pushLog('Trabalhos', `Job ${jobDoc.id} criado e vinculado aos Logs em tempo real.`, 'success');
    } catch (err) {
      pushLog(
        'Trabalhos',
        `Erro ao criar job: ${err instanceof Error ? err.message : 'desconhecido'}`,
        'error'
      );
    } finally {
      setSubmittingJob(false);
    }
  };

  if (loading || !project) {
    return (
      <div className="h-screen w-screen bg-[#050505] text-zinc-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
        <p className="text-xs font-semibold text-zinc-400">Abrindo Editor de Vídeo Imersivo...</p>
      </div>
    );
  }

  return (
    <ResizableEditorShell
      storageKey="vt_video_editor_layout_v1"
      header={
        <header className="h-14 px-4 bg-[#0a0a0a] border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/planning"
              className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white"
              title="Voltar para Planejamentos"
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
                Editor de Vídeo Manual · {project.tracks.length} Camadas · {project.totalDurationSec.toFixed(1)}s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Marca Ativa com Logo Oficial */}
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800">
              {activeBrandLogoUrl ? (
                <img
                  src={activeBrandLogoUrl}
                  alt={activeBrand?.name || 'Marca'}
                  className="w-4 h-4 rounded object-contain bg-zinc-950 p-0.5 border border-zinc-700 shrink-0"
                />
              ) : (
                <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              )}
              <select
                value={activeBrandId}
                onChange={(e) => selectGlobalBrand(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none max-w-[140px]"
              >
                {brands.length === 0 && <option value="">Sem marca</option>}
                {brands.map((b) => (
                  <option key={b.id} value={b.id} className="bg-zinc-900">
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Estilo */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800">
              <Palette className="w-3.5 h-3.5 text-gold-400" />
              <select
                value={styleId}
                onChange={(e) => setStyleId(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none max-w-[140px]"
              >
                {styles.map((st) => (
                  <option key={st.id} value={st.id} className="bg-zinc-900">
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleDispatchRenderJob}
              disabled={submittingJob}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-500 text-black text-xs font-extrabold shadow-lg shadow-gold-500/20 hover:brightness-110 disabled:opacity-50"
            >
              {submittingJob ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Rocket className="w-3.5 h-3.5" />
              )}
              <span>Renderizar (Trabalhos)</span>
            </button>
          </div>
        </header>
      }
      leftPanel={
        <div className="flex flex-col h-full min-h-0">
          <div className="grid grid-cols-4 border-b border-zinc-800 bg-[#050505] text-[10px] font-bold shrink-0">
            <button
              type="button"
              onClick={() => setLeftTab('scenes')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                leftTab === 'scenes'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Clapperboard className="w-3 h-3" />
              <span>Cenas</span>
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
              <FolderOpen className="w-3 h-3" />
              <span>Mídias</span>
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('effects')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                leftTab === 'effects'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>Efeitos</span>
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('narrative')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                leftTab === 'narrative'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS ? 'Narrativa' : 'Textos'}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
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
                onAddScene={handleAddScene}
              />
            )}

            {leftTab === 'media' && (
              <EmbeddedMediaLibraryPanel uid={user?.uid} onInsertMedia={handleInsertMedia} />
            )}

            {leftTab === 'effects' && (
              <div className="h-full overflow-y-auto p-2.5 space-y-2">
                {(SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS
                  ? effects
                  : effects.filter((fx) => !ARCHIVED_PROCEDURAL_EFFECT_IDS.has(fx.id))
                ).map((fx) => (
                  <div
                    key={fx.id}
                    className="p-2.5 rounded-xl bg-[#050505] border border-zinc-800 hover:border-gold-500/40 flex items-center justify-between gap-2"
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
                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500 hover:text-black border border-zinc-700 text-gold-400 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {leftTab === 'narrative' && (
              <div className="h-full flex flex-col min-h-0">
                {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && (
                  <div className="grid grid-cols-4 gap-1 p-2 border-b border-zinc-800 bg-[#070709] text-[10px] font-bold">
                    {(
                      [
                        ['text', 'Textos'],
                        ['world', 'Mundos'],
                        ['character', 'Elenco'],
                        ['object', 'Objetos'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setNarrativeSubTab(k)}
                        className={`py-1.5 rounded-lg transition ${
                          narrativeSubTab === k
                            ? 'bg-zinc-200 text-zinc-950'
                            : 'bg-zinc-900 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                  {(!SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS || narrativeSubTab === 'text') &&
                    BUILTIN_ANIMATED_TEXT_PRESETS.map((p) => (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-xl bg-[#050505] border border-zinc-800 hover:border-zinc-600 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-zinc-100 truncate">{p.name}</p>
                          <p className="text-[9px] font-mono text-zinc-500">
                            {p.layer.kind} · {p.layer.themeId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleInsertNarrativeClip(
                              'text',
                              p.name,
                              {
                                text:
                                  p.layer.kind === 'checklist-block' && p.layer.items?.length
                                    ? p.layer.items.map((i) => i.label).join('\n')
                                    : p.layer.text,
                                textKind: p.layer.kind,
                                themeId: p.layer.themeId,
                                enterFx: p.layer.animation.enterFx,
                                emphasisFx: p.layer.animation.emphasisFx,
                                exitFx: p.layer.animation.exitFx,
                                syncMode: p.layer.sync.mode,
                                badge: p.layer.badge || '',
                                fontSize: p.layer.fontSizePx || 16,
                                positionY: p.layer.position.yPct ?? 50,
                              },
                              {},
                              p.defaultDurationSec
                            )
                          }
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-200 hover:text-zinc-950 border border-zinc-700 text-zinc-200 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                  {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && narrativeSubTab === 'world' &&
                    BUILTIN_PROCEDURAL_WORLDS.map((w) => (
                      <div
                        key={w.id}
                        className="p-2.5 rounded-xl bg-[#050505] border border-zinc-800 hover:border-zinc-600 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-zinc-100 truncate">{w.name || w.preset}</p>
                          <p className="text-[9px] font-mono text-zinc-500">
                            {w.renderMode || w.mode} · {w.cameraMove || 'dolly-in'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleInsertNarrativeClip(
                              'world',
                              w.name || w.preset,
                              {
                                worldId: w.id,
                                cameraMove: w.cameraMove || 'dolly-in',
                                particleKind: w.particleKind || 'dust',
                                fogDensity: w.fogDensity ?? 0.055,
                              },
                              { worldId: w.id },
                              5.0
                            )
                          }
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-200 hover:text-zinc-950 border border-zinc-700 text-zinc-200 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                  {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && narrativeSubTab === 'character' &&
                    BUILTIN_PROCEDURAL_CHARACTERS.map((ch) => (
                      <div
                        key={ch.id}
                        className="p-2.5 rounded-xl bg-[#050505] border border-zinc-800 hover:border-zinc-600 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-zinc-100 truncate">{ch.name}</p>
                          <p className="text-[9px] font-mono text-zinc-500">
                            {ch.renderMode || '2d-vector-rig'} · {ch.defaultAction || 'idle'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleInsertNarrativeClip(
                              'character',
                              ch.name,
                              {
                                characterId: ch.id,
                                action: ch.defaultAction || 'talk-gesture',
                                expression: ch.expression || 'happy',
                                isSpeaking: true,
                                posX: 50,
                                posY: 80,
                                scale: 0.94,
                              },
                              { characterId: ch.id },
                              5.0
                            )
                          }
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-200 hover:text-zinc-950 border border-zinc-700 text-zinc-200 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                  {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && narrativeSubTab === 'object' &&
                    BUILTIN_PROCEDURAL_OBJECTS.map((obj) => (
                      <div
                        key={obj.id}
                        className="p-2.5 rounded-xl bg-[#050505] border border-zinc-800 hover:border-zinc-600 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-zinc-100 truncate">{obj.name || obj.label}</p>
                          <p className="text-[9px] font-mono text-zinc-500">
                            {obj.renderMode || '2d-vector'} · {obj.motionBehavior || 'animated'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleInsertNarrativeClip(
                              'object',
                              obj.name || obj.label,
                              {
                                propId: obj.id,
                                motionPreset: obj.motionPreset || 'float',
                                posX: 72,
                                posY: 34,
                                scale: 0.72,
                              },
                              { propId: obj.id },
                              4.5
                            )
                          }
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-200 hover:text-zinc-950 border border-zinc-700 text-zinc-200 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      }
      centerStage={
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4 relative overflow-hidden">
          <div
            className={`${
              format === '16:9' ? 'aspect-video w-full max-w-[680px]' : format === '1:1' ? 'aspect-square h-full max-h-[500px]' : 'aspect-[9/16] h-full max-h-[540px]'
            } rounded-2xl overflow-hidden bg-[#09090B] border border-zinc-800 shadow-2xl relative`}
          >
            <VirtualStageCanvas aspectRatio={format}>
            <div className="relative w-full h-full overflow-hidden bg-[#09090B]">
            {/* L0: Ambiente 2D Paralaxe + Pipeline de 8 Camadas */}
            {(() => {
              const resolvedEditorWorld = (() => {
                if (!activeWorldClip) return null;
                const wId = String(activeWorldClip.variables?.worldId || activeWorldClip.worldId || 'world-infinity-cyclorama');
                const baseW = getProceduralWorldById(wId);
                if (!baseW) return null;
                const lookPresetId = String(activeWorldClip.variables?.lookPreset || '');
                const lookMatch = lookPresetId
                  ? ENVIRONMENT_LOOK_PRESETS.find((lp) => lp.id === lookPresetId)
                  : undefined;
                return {
                  ...baseW,
                  cameraMove: (String(activeWorldClip.variables?.cameraMove || baseW.cameraMove || 'dolly-in') as CameraMoveKind),
                  particleKind: (String(activeWorldClip.variables?.particleKind || baseW.particleKind || 'dust') as ParticleKind),
                  fogDensity: Number(activeWorldClip.variables?.fogDensity ?? baseW.fogDensity ?? 0.055),
                  renderPipeline: lookMatch ? lookMatch.pipeline : baseW.renderPipeline,
                };
              })();
              const editorSceneLight = extractSceneLightContext(
                resolvedEditorWorld,
                editorBrandPalette?.primary,
                editorBrandPalette?.accent
              );
              const calibratedFloorY = resolvedEditorWorld?.groundPlane?.groundY ?? 80;
              const shadowAlpha = Math.max(0, Math.min(1, resolvedEditorWorld?.groundPlane?.contactShadowOpacity ?? 0.54));
              const perspScale = Math.max(0.7, Math.min(1.3, resolvedEditorWorld?.groundPlane?.perspectiveScale ?? 1.0));

              return (
                <>
                  {activeWorldClip && resolvedEditorWorld && (
                    <div className="absolute inset-0 z-0">
                      <ProceduralWorldRuntime
                        blueprint={resolvedEditorWorld}
                        activeStyle={activeStyle}
                        brandPalette={editorBrandPalette}
                        includeOverlay={false}
                        mode="controlled"
                        currentTimeSec={Math.max(0, currentTime - activeWorldClip.startSec)}
                        durationSec={activeWorldClip.durationSec}
                        aspectRatio={format}
                      />
                    </div>
                  )}

                  {/* L1: Efeito Visual Atômico (COM estilo + paleta da marca) */}
                  {activeEffectDef && (
                    <div className="absolute inset-0 z-10">
                      <EffectStageFrame
                        ref={stageRef}
                        effectId={activeEffectDef.id}
                        name={activeEffectDef.name}
                        durationSec={activeEffectClip?.durationSec || 4}
                        htmlTemplate={injectClipCopy(activeEffectDef.htmlTemplate, activeEffectClip)}
                        cssTemplate={activeEffectDef.cssTemplate}
                        gsapTimeline={activeEffectDef.gsapTimeline}
                        activeStyle={activeStyle}
                        brandPalette={editorBrandPalette}
                        brandPriorityMode={true}
                        aspectRatio={format}
                        mode="controlled"
                      />
                    </div>
                  )}

                  {/* L2: Objetos 2D 100% Transparentes (proporção 1:1 preservada + Keyframes + SceneLight) */}
                  {activeObjectClips.map((clip) => {
                    const pId = String(clip.variables?.propId || clip.propId || 'obj-cinema-camera');
                    const baseO = getProceduralObjectById(pId);
                    if (!baseO) return null;
                    const mergedO = {
                      ...baseO,
                      motionPreset: String(clip.variables?.motionPreset || baseO.motionPreset || 'float') as ObjectMotionPreset,
                    };
                    const localT = Math.max(0, currentTime - clip.startSec);
                    const kp = Math.max(0, Math.min(1, localT / Math.max(0.1, clip.durationSec)));
                    const ease = kp < 0.5 ? 4 * kp * kp * kp : 1 - Math.pow(-2 * kp + 2, 3) / 2;
                    const x0 = Number(clip.variables?.posX ?? 72);
                    const y0 = Number(clip.variables?.posY ?? 46);
                    const s0 = Number(clip.variables?.scale ?? 0.72);
                    const x = clip.variables?.endPosX !== undefined ? x0 + (Number(clip.variables.endPosX) - x0) * ease : x0;
                    const y = clip.variables?.endPosY !== undefined ? y0 + (Number(clip.variables.endPosY) - y0) * ease : y0;
                    const s = clip.variables?.endScale !== undefined ? s0 + (Number(clip.variables.endScale) - s0) * ease : s0;
                    const boxPx = Math.round((format === '16:9' ? 148 : 176) * s);
                    return (
                      <div
                        key={clip.id}
                        className="absolute pointer-events-none z-20"
                        style={{
                          left: `${x}%`,
                          top: `${y}%`,
                          width: `${boxPx}px`,
                          height: `${boxPx}px`,
                          transform: 'translate(-50%, -50%)',
                        }}
                      >
                        <ProceduralObjectRuntime
                          blueprint={mergedO}
                          activeStyle={activeStyle}
                          brandPalette={editorBrandPalette}
                          sceneLight={editorSceneLight}
                          standaloneStage={false}
                          mode="controlled"
                          currentTimeSec={localT}
                        />
                      </div>
                    );
                  })}

                  {/* L3: Personagens 2D 100% Transparentes Ancorados no Chão Calibrado (`groundPlane`) + SceneLight */}
                  {activeCharacterClips.map((clip) => {
                    const cId = String(clip.variables?.characterId || clip.characterId || 'char-narrator-pro');
                    const baseC = getProceduralCharacterById(cId);
                    if (!baseC) return null;

                    const mergedC = {
                      ...baseC,
                      expression: String(clip.variables?.expression || baseC.expression || 'happy') as CharacterExpression,
                    };
                    const localT = Math.max(0, currentTime - clip.startSec);
                    const kp = Math.max(0, Math.min(1, localT / Math.max(0.1, clip.durationSec)));
                    const ease = kp < 0.5 ? 4 * kp * kp * kp : 1 - Math.pow(-2 * kp + 2, 3) / 2;
                    const x0 = Number(clip.variables?.posX ?? 50);
                    const rawY0 = clip.variables?.posY !== undefined ? Number(clip.variables.posY) : calibratedFloorY;
                    const y0 = rawY0 < 66 ? calibratedFloorY : rawY0;
                    const s0 = Number(clip.variables?.scale ?? 0.92);
                    const x = clip.variables?.endPosX !== undefined ? x0 + (Number(clip.variables.endPosX) - x0) * ease : x0;
                    const y = clip.variables?.endPosY !== undefined ? y0 + (Number(clip.variables.endPosY) - y0) * ease : y0;
                    const s = clip.variables?.endScale !== undefined ? s0 + (Number(clip.variables.endScale) - s0) * ease : s0;
                    const isBust = mergedC.framing === 'editorial-bust';
                    const wPx = Math.round(
                      (format === '16:9' ? (isBust ? 190 : 168) : (isBust ? 228 : 204)) *
                        s *
                        (isBust ? 1 : perspScale)
                    );
                    const hPx = Math.round(wPx * (isBust ? 0.94 : 1.2));
                    return (
                      <div
                        key={clip.id}
                        data-character-anchor={isBust ? 'bottom-bust' : 'floor'}
                        className="absolute pointer-events-none z-20"
                        style={
                          isBust
                            ? {
                                left: `${x}%`,
                                bottom: 0,
                                width: `${wPx}px`,
                                height: `${hPx}px`,
                                transform: 'translateX(-50%)',
                              }
                            : {
                                left: `${x}%`,
                                top: `${Math.max(66, Math.min(92, y))}%`,
                                width: `${wPx}px`,
                                height: `${hPx}px`,
                                transform: 'translate(-50%, -100%)',
                              }
                        }
                      >
                        {!isBust && (
                          <div
                            className="absolute left-1/2 pointer-events-none"
                            style={{
                              bottom: '2%',
                              width: '56%',
                              height: '13px',
                              borderRadius: '9999px',
                              transform: `translateX(calc(-50% + ${(editorSceneLight.shadowOffsetX * 0.6).toFixed(1)}px))`,
                              background: `radial-gradient(ellipse at center, ${hexToRgba(editorSceneLight.shadowColor, shadowAlpha)} 0%, ${hexToRgba(editorSceneLight.shadowColor, 0)} 74%)`,
                            }}
                          />
                        )}
                        <ProceduralCharacterRuntime
                          blueprint={mergedC}
                          action={String(clip.variables?.action || baseC.defaultAction || 'talk-gesture') as CharacterActionKind}
                          isSpeaking={Boolean(clip.variables?.isSpeaking ?? true)}
                          activeStyle={activeStyle}
                          brandPalette={editorBrandPalette}
                          sceneLight={editorSceneLight}
                          standaloneStage={false}
                          mode="controlled"
                          currentTimeSec={localT}
                        />
                      </div>
                    );
                  })}
                </>
              );
            })()}

            {/* L4: Camadas de Texto Animado + Legendas Karaoke (escalam proporcionalmente no VirtualStageCanvas!) */}
            {activeTextClips.map((clip) => {
              const { width: virtualW } = getVirtualStageDimensions(format);
              const rawText = String(clip.variables?.text || clip.label || '');
              const tKind = String(clip.variables?.textKind || 'caption') as AnimatedTextKind;
              const posY = Number(clip.variables?.positionY ?? (tKind === 'caption' ? 88 : 46));
              const atl: AnimatedTextLayer = {
                id: clip.id,
                kind: tKind,
                badge: String(clip.variables?.badge || '') || undefined,
                text: rawText,
                items:
                  tKind === 'checklist-block'
                    ? rawText
                        .split('\n')
                        .filter(Boolean)
                        .map((label) => ({ label, checked: true }))
                    : undefined,
                position: {
                  anchor: posY < 28 ? 'top' : posY > 68 ? 'bottom' : 'center',
                  yPct: posY,
                  maxWidthPx: virtualW - 28,
                  align: tKind === 'code-block' || tKind === 'checklist-block' ? 'left' : 'center',
                },
                timing: { startSec: 0, endSec: Math.max(0.5, clip.durationSec) },
                animation: {
                  enterFx: String(clip.variables?.enterFx || 'pop-spring') as TextEnterFx,
                  emphasisFx: String(clip.variables?.emphasisFx || 'word-pop') as TextEmphasisFx,
                  exitFx: String(clip.variables?.exitFx || 'fade-out') as TextExitFx,
                },
                sync: {
                  mode: String(clip.variables?.syncMode || 'speech-word') as TextSyncMode,
                },
                themeId: String(clip.variables?.themeId || 'hormozi-pop') as CaptionThemeId,
                fontSizePx: Number(clip.variables?.fontSize ?? (tKind === 'code-block' ? 11 : 14)),
              };
              return (
                <AnimatedTextRuntime
                  key={clip.id}
                  layer={atl}
                  mode="controlled"
                  currentTimeSec={Math.max(0, currentTime - clip.startSec)}
                  activeStyle={activeStyle}
                  brandPalette={editorBrandPalette}
                  brandPriorityMode={true}
                />
              );
            })}

            {!activeEffectDef && !activeWorldClip && activeCharacterClips.length === 0 && activeObjectClips.length === 0 && activeTextClips.length === 0 && (
              <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500 text-center px-6">
                {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS
                  ? 'Selecione ou adicione uma cena, mundo, personagem, objeto ou texto animado na timeline'
                  : 'Selecione ou adicione uma cena, efeito visual ou texto animado na timeline'}
              </div>
            )}
            </div>
            </VirtualStageCanvas>
          </div>
        </div>
      }
      rightPanel={
        <div className="flex flex-col h-full min-h-0">
          <div className="grid grid-cols-3 border-b border-zinc-800 bg-[#050505] text-[11px] font-bold shrink-0">
            <button
              type="button"
              onClick={() => setRightTab('logs')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                rightTab === 'logs'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Logs</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('ai')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                rightTab === 'ai'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>IA</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('render')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 ${
                rightTab === 'render'
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Saída</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {rightTab === 'logs' && (
              <JobLogsPanel
                jobId={activeJobId}
                localLogs={logs}
                onClearLocalLogs={() => setLogs([])}
              />
            )}

            {rightTab === 'ai' && (
              <AiStudioPanel
                runningAi={runningAi}
                selectedClipLabel={selectedClip?.label}
                onEnrichProject={handleEnrichAi}
                onGenerateSceneImage={handleGenerateSceneImage}
              />
            )}

            {rightTab === 'render' && (
              <div className="p-4 space-y-4 overflow-y-auto h-full">
                <div className="p-3.5 rounded-xl bg-[#050505] border border-zinc-800 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Parâmetros de Renderização
                  </p>

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Formato</label>
                    <select
                      value={format}
                      onChange={(e) => setFormat(e.target.value as '9:16' | '16:9' | '1:1')}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    >
                      <option value="9:16">9:16 Vertical (1080×1920)</option>
                      <option value="16:9">16:9 Horizontal (1920×1080)</option>
                      <option value="1:1">1:1 Quadrado (1080×1080)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">FPS</label>
                    <select
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value) as 30 | 60)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    >
                      <option value={30}>30 FPS (Padrão)</option>
                      <option value={60}>60 FPS (Alta Fluidez)</option>
                    </select>
                  </div>

                  <label className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800 cursor-pointer">
                    <span className="text-xs font-semibold text-zinc-200">
                      Brand Palette Lock
                    </span>
                    <input
                      type="checkbox"
                      checked={brandLock}
                      onChange={(e) => setBrandLock(e.target.checked)}
                      className="w-4 h-4 accent-gold-500"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch('/api/studio/render-manifest', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            title: project.title,
                            modelId: modelIdParam,
                            styleId,
                            aspectRatio: format,
                            fps,
                            brandPalette: editorBrandPalette,
                          }),
                        });
                        const data = await res.json();
                        if (data?.ok && data.manifest) {
                          const blob = new Blob([JSON.stringify(data.manifest, null, 2)], {
                            type: 'application/json',
                          });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_manifest_v8.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          pushLog('Render v8.0', 'Manifesto determinístico v8.0 baixado (.json). Use render-engine/v8_deterministic_renderer.js para gerar o MP4.', 'success');
                        }
                      } catch {
                        pushLog('Render v8.0', 'Falha ao exportar manifesto determinístico.', 'error');
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200"
                  >
                    Baixar Manifesto Offline v8.0 (.JSON)
                  </button>
                </div>

                {activeJobId && (
                  <Link
                    href={`/engine/${activeJobId}`}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 text-xs font-bold text-gold-400"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Ver Job em Trabalhos</span>
                  </Link>
                )}
              </div>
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
            setProject({
              ...project,
              clips: project.clips.filter((c) => c.id !== clipId),
            });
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
            setProject({
              ...project,
              clips: [
                ...project.clips.map((c) =>
                  c.id === selectedClip.id ? { ...c, durationSec: firstDur } : c
                ),
                part2,
              ],
            });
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

export default function VideoEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen bg-[#050505] text-zinc-100 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
        </div>
      }
    >
      <VideoEditorInner />
    </Suspense>
  );
}
