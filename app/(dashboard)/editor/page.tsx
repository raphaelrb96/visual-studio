'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Play,
  Pause,
  RotateCcw,
  Scissors,
  Plus,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Trash2,
  Sparkles,
  Palette,
  Layers,
  Image as ImageIcon,
  Music,
  Type,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  Loader2,
  Wand2,
  Search,
} from 'lucide-react';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import EffectStageFrame, { type EffectStageFrameHandle } from '@/components/effects/EffectStageFrame';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import type { NleClip, NleProjectState, NleTrack, NleTrackKind } from '@/types/nle-editor';
import { buildNleProjectFromModel } from '@/lib/nle-converter';

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s - Math.floor(s)) * 30);
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

function escapeSafe(str: string): string {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function injectClipCopy(rawHtml?: string, clip?: NleClip | null): string {
  if (!rawHtml || !clip) return rawHtml || '';
  let html = rawHtml;
  if (clip.headline) {
    const h = escapeSafe(clip.headline);
    html = html.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${h}</h1>`);
    html = html.replace(/<strong([^>]*)>[\s\S]*?<\/strong>/i, `<strong$1>${h}</strong>`);
  }
  if (clip.subtitle) {
    const sub = escapeSafe(clip.subtitle);
    html = html.replace(/<p([^>]*)>[^<]{2,90}<\/p>/i, `<p$1>${sub}</p>`);
  }
  return html;
}

function NleEditorInner() {
  const searchParams = useSearchParams();
  const modelIdParam = searchParams.get('model') || 'model-30s-ai-hook-sprint';
  const styleIdParam = searchParams.get('style') || '';
  const planIdParam = searchParams.get('planId') || undefined;

  const [loading, setLoading] = useState(true);
  const [styles, setStyles] = useState<VisualStyleRecord[]>([]);
  const [effects, setEffects] = useState<VideoEffectItem[]>([]);
  const [project, setProject] = useState<NleProjectState | null>(null);

  // Player & Timeline State
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(52);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [assetTab, setAssetTab] = useState<'effects' | 'media' | 'audio'>('effects');
  const [mediaQuery, setMediaQuery] = useState('video production studio');
  const [mediaResults, setMediaResults] = useState<Array<{ id: string; title: string; thumb: string; url: string; source: string }>>([]);
  const [searchingMedia, setSearchingMedia] = useState(false);
  const [runningAi, setRunningAi] = useState(false);

  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const effectsMap = useMemo(() => new Map(effects.map((e) => [e.id, e])), [effects]);
  const stylesMap = useMemo(() => new Map(styles.map((s) => [s.id, s])), [styles]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/studio/models').then((r) => r.json()).catch(() => ({ models: BUILTIN_VIDEO_MODELS })),
      fetch('/api/studio/styles').then((r) => r.json()).catch(() => ({ styles: [] })),
      fetch('/api/studio/effects').then((r) => r.json()).catch(() => ({ effects: [] })),
    ])
      .then(([mData, sData, eData]) => {
        const loadedModels: VideoModelRecord[] =
          Array.isArray(mData?.models) && mData.models.length > 0 ? mData.models : BUILTIN_VIDEO_MODELS;
        const loadedStyles: VisualStyleRecord[] = Array.isArray(sData?.styles) ? sData.styles : [];
        const loadedEffects: VideoEffectItem[] = Array.isArray(eData?.effects) ? eData.effects : [];

        setStyles(loadedStyles);
        setEffects(loadedEffects);

        const fxMap = new Map(loadedEffects.map((e) => [e.id, e]));
        const foundModel = loadedModels.find((m) => m.id === modelIdParam) || loadedModels[0];
        const initial = buildNleProjectFromModel(
          foundModel,
          styleIdParam || foundModel.defaultStyleId,
          fxMap,
          planIdParam
        );
        setProject(initial);
        const firstFxClip = initial.clips.find((c) => c.kind === 'effect');
        if (firstFxClip) setSelectedClipId(firstFxClip.id);
      })
      .finally(() => setLoading(false));
  }, [modelIdParam, styleIdParam, planIdParam]);

  // Playback loop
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
    () => (project ? stylesMap.get(project.styleId) || styles[0] || null : null),
    [project, stylesMap, styles]
  );

  // Active effect clip at currentTime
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
      ) || project.clips.find((c) => c.kind === 'effect') || null
    );
  }, [project, currentTime]);

  const activeCaptionClip = useMemo(() => {
    if (!project) return null;
    const visibleTracks = new Set(project.tracks.filter((t) => t.visible).map((t) => t.id));
    return (
      project.clips.find(
        (c) =>
          c.kind === 'caption' &&
          visibleTracks.has(c.trackId) &&
          currentTime >= c.startSec &&
          currentTime < c.startSec + c.durationSec
      ) || null
    );
  }, [project, currentTime]);

  const activeEffectDef = activeEffectClip?.effectId ? effectsMap.get(activeEffectClip.effectId) || null : null;

  useEffect(() => {
    if (!activeEffectClip || !stageRef.current) return;
    const localT = Math.max(0, currentTime - activeEffectClip.startSec);
    stageRef.current.seek(localT);
  }, [currentTime, activeEffectClip]);

  const selectedClip = useMemo(
    () => project?.clips.find((c) => c.id === selectedClipId) || null,
    [project, selectedClipId]
  );

  // Infinite Tracks: Add new track of any kind
  const handleAddTrack = (kind: NleTrackKind) => {
    if (!project) return;
    const sameCount = project.tracks.filter((t) => t.kind === kind).length;
    const prefix = kind === 'audio' ? 'A' : kind === 'caption' ? 'C' : 'V';
    const nextCode = `${prefix}${sameCount + 1}`;
    const newTrack: NleTrack = {
      id: `tr-${kind}-${Date.now()}`,
      code: nextCode,
      name:
        kind === 'audio'
          ? `Áudio ${sameCount + 1}`
          : kind === 'caption'
            ? `Legenda ${sameCount + 1}`
            : kind === 'effect'
              ? `Efeitos ${sameCount + 1}`
              : `Vídeo/Imagem ${sameCount + 1}`,
      kind,
      locked: false,
      visible: true,
      muted: false,
      solo: false,
    };
    setProject((prev) =>
      prev
        ? {
            ...prev,
            tracks: kind === 'audio' ? [...prev.tracks, newTrack] : [newTrack, ...prev.tracks],
          }
        : prev
    );
  };

  const toggleTrackProp = (trackId: string, prop: 'locked' | 'visible' | 'muted' | 'solo') => {
    setProject((prev) =>
      prev
        ? {
            ...prev,
            tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, [prop]: !t[prop] } : t)),
          }
        : prev
    );
  };

  const updateSelectedClip = (patch: Partial<NleClip>) => {
    if (!selectedClipId) return;
    setProject((prev) =>
      prev
        ? {
            ...prev,
            clips: prev.clips.map((c) => (c.id === selectedClipId ? { ...c, ...patch } : c)),
          }
        : prev
    );
  };

  const handleSplitAtPlayhead = () => {
    if (!project || !selectedClip) return;
    if (currentTime <= selectedClip.startSec + 0.2 || currentTime >= selectedClip.startSec + selectedClip.durationSec - 0.2) {
      return;
    }
    const firstDur = Number((currentTime - selectedClip.startSec).toFixed(2));
    const secondDur = Number((selectedClip.durationSec - firstDur).toFixed(2));
    const secondClip: NleClip = {
      ...selectedClip,
      id: `${selectedClip.id}_part2_${Date.now()}`,
      label: `${selectedClip.label} (B)`,
      startSec: Number(currentTime.toFixed(2)),
      durationSec: secondDur,
    };
    setProject((prev) =>
      prev
        ? {
            ...prev,
            clips: prev.clips.flatMap((c) =>
              c.id === selectedClip.id ? [{ ...c, durationSec: firstDur }, secondClip] : [c]
            ),
          }
        : prev
    );
  };

  const handleDeleteSelectedClip = () => {
    if (!selectedClipId) return;
    setProject((prev) =>
      prev ? { ...prev, clips: prev.clips.filter((c) => c.id !== selectedClipId) } : prev
    );
    setSelectedClipId(null);
  };

  const handleAddEffectClip = (fx: VideoEffectItem) => {
    if (!project) return;
    const targetTrack = project.tracks.find((t) => t.kind === 'effect' || t.kind === 'video') || project.tracks[0];
    const newClip: NleClip = {
      id: `clip-fx-${Date.now()}`,
      trackId: targetTrack.id,
      kind: 'effect',
      label: fx.name,
      startSec: Number(currentTime.toFixed(2)),
      durationSec: fx.durationSec || 4,
      hasFx: true,
      effectId: fx.id,
      headline: fx.name.slice(0, 24),
    };
    setProject((prev) =>
      prev
        ? {
            ...prev,
            totalDurationSec: Math.max(prev.totalDurationSec, newClip.startSec + newClip.durationSec),
            clips: [...prev.clips, newClip],
          }
        : prev
    );
    setSelectedClipId(newClip.id);
  };

  const handleSearchPublicMedia = async () => {
    setSearchingMedia(true);
    try {
      const res = await fetch(`/api/media/search?query=${encodeURIComponent(mediaQuery)}&kind=photo&limit=8`);
      const data = await res.json();
      if (Array.isArray(data?.results)) setMediaResults(data.results);
    } finally {
      setSearchingMedia(false);
    }
  };

  const handleApplyMediaToSelected = (url: string, title: string) => {
    if (selectedClip && selectedClip.kind === 'effect') {
      updateSelectedClip({ mediaUrl: url });
      return;
    }
    if (!project) return;
    const vidTrack = project.tracks.find((t) => t.kind === 'video') || project.tracks[0];
    const newClip: NleClip = {
      id: `clip-img-${Date.now()}`,
      trackId: vidTrack.id,
      kind: 'image',
      label: title.slice(0, 26),
      startSec: Number(currentTime.toFixed(2)),
      durationSec: 4,
      mediaUrl: url,
    };
    setProject((prev) => (prev ? { ...prev, clips: [...prev.clips, newClip] } : prev));
    setSelectedClipId(newClip.id);
  };

  const handleRunCloudAiEnrich = async () => {
    if (!project) return;
    setRunningAi(true);
    try {
      const res = await fetch('/api/studio/cloud-ai/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: project.title,
          idea: project.title,
          styleId: project.styleId,
          durationSec: project.totalDurationSec,
        }),
      });
      const data = await res.json();
      if (data?.ok && Array.isArray(data.scenes) && data.scenes.length > 0) {
        let cursor = 0;
        const newFxClips: NleClip[] = [];
        const newCapClips: NleClip[] = [];
        data.scenes.forEach((sc: { effectId: string; durationSec?: number; spoken?: string; variablesOverride?: { headline?: string; subtitle?: string } }, idx: number) => {
          const dur = Number(sc.durationSec || 4);
          newFxClips.push({
            id: `clip-ai-fx-${idx + 1}`,
            trackId: 'tr-v1',
            kind: 'effect',
            label: `${idx + 1}. ${sc.variablesOverride?.headline || sc.effectId}`,
            startSec: Number(cursor.toFixed(2)),
            durationSec: dur,
            hasFx: true,
            effectId: sc.effectId,
            headline: sc.variablesOverride?.headline || '',
            subtitle: sc.variablesOverride?.subtitle || '',
          });
          newCapClips.push({
            id: `clip-ai-cap-${idx + 1}`,
            trackId: 'tr-c1',
            kind: 'caption',
            label: String(sc.spoken || '').slice(0, 34),
            startSec: Number(cursor.toFixed(2)),
            durationSec: dur,
            captionText: sc.spoken || '',
          });
          cursor += dur;
        });
        setProject((prev) =>
          prev
            ? {
                ...prev,
                totalDurationSec: Number(cursor.toFixed(1)),
                clips: [
                  ...prev.clips.filter((c) => c.trackId !== 'tr-v1' && c.trackId !== 'tr-c1'),
                  ...newFxClips,
                  ...newCapClips,
                ],
              }
            : prev
        );
      } else if (data?.error) {
        alert(data.error);
      }
    } finally {
      setRunningAi(false);
    }
  };

  if (loading || !project) {
    return (
      <div className="h-[calc(100vh-2rem)] flex items-center justify-center text-zinc-400 gap-3 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
        <span>Carregando Editor Profissional NLE...</span>
      </div>
    );
  }

  const timelineWidthPx = Math.max(920, Math.ceil((project.totalDurationSec + 4) * zoomPxPerSec));

  return (
    <div className="h-[calc(100vh-1rem)] flex flex-col bg-[#060608] text-white overflow-hidden">
      {/* 1. TOP TOOLBAR */}
      <div className="h-14 px-4 border-b border-zinc-800 bg-[#0b0b0f] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/templates"
            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300"
            title="Voltar para Modelos"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <input
              value={project.title}
              onChange={(e) => setProject({ ...project, title: e.target.value })}
              className="bg-transparent text-sm font-black text-white focus:outline-none truncate max-w-[260px]"
            />
            <div className="text-[10px] font-mono text-zinc-500">
              Editor NLE v5.0 · {project.tracks.length} Camadas · {project.totalDurationSec.toFixed(1)}s
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <Palette className="w-3.5 h-3.5 text-gold-400" />
            <select
              value={project.styleId}
              onChange={(e) => setProject({ ...project, styleId: e.target.value })}
              className="bg-transparent text-xs font-bold text-white focus:outline-none"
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
            onClick={handleRunCloudAiEnrich}
            disabled={runningAi}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold disabled:opacity-50"
          >
            {runningAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
            <span>Enriquecer com IA (API)</span>
          </button>

          <Link
            href={`/create?model=${encodeURIComponent(project.modelId || '')}&style=${encodeURIComponent(project.styleId)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gold-500 hover:brightness-110 text-black text-xs font-black"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ir para Planejamento / Exportar</span>
          </Link>
        </div>
      </div>

      {/* 2. UPPER WORKSPACE (Asset Browser | Monitor 9:16 | Inspector) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[270px_1fr_290px] border-b border-zinc-800">
        {/* Left: Asset Browser */}
        <div className="border-r border-zinc-800 bg-[#09090d] flex flex-col min-h-0">
          <div className="grid grid-cols-3 border-b border-zinc-800 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setAssetTab('effects')}
              className={`py-2.5 flex items-center justify-center gap-1 ${
                assetTab === 'effects' ? 'text-gold-400 border-b-2 border-gold-400 bg-zinc-900/50' : 'text-zinc-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Efeitos
            </button>
            <button
              type="button"
              onClick={() => setAssetTab('media')}
              className={`py-2.5 flex items-center justify-center gap-1 ${
                assetTab === 'media' ? 'text-gold-400 border-b-2 border-gold-400 bg-zinc-900/50' : 'text-zinc-400'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Mídias
            </button>
            <button
              type="button"
              onClick={() => setAssetTab('audio')}
              className={`py-2.5 flex items-center justify-center gap-1 ${
                assetTab === 'audio' ? 'text-gold-400 border-b-2 border-gold-400 bg-zinc-900/50' : 'text-zinc-400'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              Áudio
            </button>
          </div>

          <div className="p-3 overflow-y-auto flex-1 space-y-2">
            {assetTab === 'effects' &&
              effects.slice(0, 45).map((fx) => (
                <div
                  key={fx.id}
                  className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white truncate">{fx.name}</div>
                    <div className="text-[9px] font-mono text-zinc-500">
                      {fx.category} · {fx.durationSec}s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddEffectClip(fx)}
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500 hover:text-black text-zinc-300 shrink-0"
                    title="Inserir na Timeline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

            {assetTab === 'media' && (
              <div className="space-y-2.5">
                <div className="flex gap-1.5">
                  <input
                    value={mediaQuery}
                    onChange={(e) => setMediaQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearchPublicMedia()}
                    placeholder="Buscar fotos públicas..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-400"
                  />
                  <button
                    type="button"
                    onClick={handleSearchPublicMedia}
                    className="p-2 rounded-lg bg-gold-500 text-black"
                  >
                    {searchingMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {mediaResults.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleApplyMediaToSelected(m.thumb || m.url, m.title)}
                      className="group relative aspect-square rounded-lg overflow-hidden border border-zinc-800 hover:border-gold-400"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.thumb} alt={m.title} className="w-full h-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-black/75 text-[8px] px-1 py-0.5 truncate">
                        {m.source}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {assetTab === 'audio' && (
              <div className="text-xs text-zinc-400 space-y-2">
                <p className="text-[11px] leading-relaxed">
                  Os SFX nativos de cada efeito são sincronizados automaticamente em <strong className="text-white">A2</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => handleAddTrack('audio')}
                  className="w-full py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white"
                >
                  + Nova Camada de Áudio
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Center: 9:16 Preview Monitor */}
        <div className="flex flex-col items-center justify-center p-3 bg-[#050507] min-h-0 relative">
          <div className="aspect-[9/16] h-full max-h-[380px] rounded-2xl overflow-hidden bg-[#070B14] border border-zinc-800 shadow-2xl relative">
            {activeEffectDef && activeEffectClip ? (
              <EffectStageFrame
                ref={stageRef}
                effectId={activeEffectDef.id}
                name={activeEffectDef.name}
                durationSec={activeEffectClip.durationSec}
                htmlTemplate={injectClipCopy(activeEffectDef.htmlTemplate, activeEffectClip)}
                cssTemplate={activeEffectDef.cssTemplate}
                gsapTimeline={activeEffectDef.gsapTimeline}
                activeStyle={activeStyle}
                mediaOverrides={
                  activeEffectClip.mediaUrl
                    ? { hero: activeEffectClip.mediaUrl, bg: activeEffectClip.mediaUrl }
                    : null
                }
                mode="controlled"
                playKey={activeEffectClip.id.length}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-zinc-600">
                Selecione ou adicione um efeito
              </div>
            )}
            {activeCaptionClip?.captionText && (
              <div className="absolute inset-x-3 bottom-3 p-2 rounded-xl bg-black/75 backdrop-blur-md border border-white/15 pointer-events-none">
                <p className="text-[10px] font-bold text-white text-center leading-snug">
                  “{activeCaptionClip.captionText}”
                </p>
              </div>
            )}
          </div>

          {/* Transport Bar */}
          <div className="mt-2.5 flex items-center gap-3 px-4 py-1.5 rounded-full bg-zinc-950 border border-zinc-800">
            <button
              type="button"
              onClick={() => setCurrentTime(0)}
              className="text-zinc-400 hover:text-white"
              title="Voltar ao início"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="w-7 h-7 rounded-full bg-gold-500 text-black flex items-center justify-center"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-black" /> : <Play className="w-3.5 h-3.5 fill-black" />}
            </button>
            <span className="font-mono text-xs font-bold text-sky-400">{formatTimecode(currentTime)}</span>
            <span className="font-mono text-[10px] text-zinc-500">/ {formatTimecode(project.totalDurationSec)}</span>
          </div>
        </div>

        {/* Right: Granular Clip Inspector */}
        <div className="border-l border-zinc-800 bg-[#09090d] p-4 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Inspetor do Clipe
            </span>
            {selectedClip && (
              <button
                type="button"
                onClick={handleDeleteSelectedClip}
                className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                title="Remover Clipe"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {selectedClip ? (
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 block mb-1">Nome do Clipe</label>
                <input
                  value={selectedClip.label}
                  onChange={(e) => updateSelectedClip({ label: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">Início (s)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={selectedClip.startSec}
                    onChange={(e) => updateSelectedClip({ startSec: Math.max(0, Number(e.target.value)) })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">Duração (s)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={selectedClip.durationSec}
                    onChange={(e) => updateSelectedClip({ durationSec: Math.max(0.3, Number(e.target.value)) })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono"
                  />
                </div>
              </div>

              {selectedClip.kind === 'effect' && (
                <>
                  <div>
                    <label className="text-[10px] font-bold text-zinc-400 block mb-1">Headline (máx 28c)</label>
                    <input
                      value={selectedClip.headline || ''}
                      onChange={(e) => updateSelectedClip({ headline: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-zinc-400 block mb-1">Subtítulo</label>
                    <input
                      value={selectedClip.subtitle || ''}
                      onChange={(e) => updateSelectedClip({ subtitle: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-zinc-400 block mb-1">URL da Imagem/Vídeo ([data-media-slot])</label>
                    <input
                      value={selectedClip.mediaUrl || ''}
                      onChange={(e) => updateSelectedClip({ mediaUrl: e.target.value })}
                      placeholder="https://... ou clique em Mídias à esquerda"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-[11px]"
                    />
                  </div>
                </>
              )}

              {selectedClip.kind === 'caption' && (
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">Texto da Legenda</label>
                  <textarea
                    rows={3}
                    value={selectedClip.captionText || ''}
                    onChange={(e) => updateSelectedClip({ captionText: e.target.value, label: e.target.value.slice(0, 34) })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                  />
                </div>
              )}

              {selectedClip.kind === 'audio' && (
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">
                    Volume ({Math.round((selectedClip.volume ?? 0.8) * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={selectedClip.volume ?? 0.8}
                    onChange={(e) => updateSelectedClip({ volume: Number(e.target.value) })}
                    className="w-full accent-gold-500"
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">Clique em qualquer clipe na timeline para editar seus parâmetros.</p>
          )}
        </div>
      </div>

      {/* 3. PROFESSIONAL MULTI-TRACK INFINITE TIMELINE */}
      <div className="h-[290px] bg-[#0b0b10] flex flex-col shrink-0">
        {/* Timeline Controls Header */}
        <div className="h-10 px-3 border-b border-zinc-800 flex items-center justify-between gap-2 bg-[#0f0f15] shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleAddTrack('video')}
              className="px-2.5 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[10px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Vídeo/Img
            </button>
            <button
              type="button"
              onClick={() => handleAddTrack('effect')}
              className="px-2.5 py-1 rounded-md bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-violet-300 text-[10px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Efeito
            </button>
            <button
              type="button"
              onClick={() => handleAddTrack('audio')}
              className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Áudio
            </button>
            <button
              type="button"
              onClick={() => handleAddTrack('caption')}
              className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[10px] font-bold flex items-center gap-1"
            >
              <Type className="w-3 h-3" />
              + Legenda
            </button>
            <div className="w-px h-4 bg-zinc-800 mx-1" />
            <button
              type="button"
              onClick={handleSplitAtPlayhead}
              disabled={!selectedClip}
              className="px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-[10px] font-bold flex items-center gap-1 disabled:opacity-40"
              title="Cortar clipe selecionado no Playhead"
            >
              <Scissors className="w-3 h-3 text-gold-400" />
              Cortar
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomPxPerSec((z) => Math.max(24, z - 10))}
              className="p-1 text-zinc-400 hover:text-white"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-zinc-400">{zoomPxPerSec}px/s</span>
            <button
              type="button"
              onClick={() => setZoomPxPerSec((z) => Math.min(120, z + 10))}
              className="p-1 text-zinc-400 hover:text-white"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Tracks + Clips Scroll Area */}
        <div className="flex-1 overflow-auto relative">
          <div style={{ minWidth: `${timelineWidthPx + 170}px` }} className="relative">
            {/* Time Ruler */}
            <div className="sticky top-0 z-20 flex h-7 bg-[#0d0d13] border-b border-zinc-800">
              <div className="w-[170px] shrink-0 border-r border-zinc-800 px-3 flex items-center text-[10px] font-mono text-sky-400 font-bold">
                {formatTimecode(currentTime)}
              </div>
              <div
                className="relative flex-1 cursor-pointer select-none"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  setCurrentTime(Math.max(0, Math.min(project.totalDurationSec, x / zoomPxPerSec)));
                }}
              >
                {Array.from({ length: Math.ceil(project.totalDurationSec + 2) }).map((_, sec) => (
                  <div
                    key={sec}
                    style={{ left: `${sec * zoomPxPerSec}px` }}
                    className="absolute top-0 bottom-0 border-l border-zinc-800 pl-1 text-[9px] font-mono text-zinc-500"
                  >
                    {sec}s
                  </div>
                ))}
              </div>
            </div>

            {/* Playhead Vertical Line */}
            <div
              style={{ left: `${170 + currentTime * zoomPxPerSec}px` }}
              className="absolute top-0 bottom-0 w-[2px] bg-sky-400 z-30 pointer-events-none shadow-[0_0_10px_#38BDF8]"
            />

            {/* Infinite Track Rows */}
            {project.tracks.map((tr) => {
              const trackClips = project.clips.filter((c) => c.trackId === tr.id);
              const isAudio = tr.kind === 'audio';
              return (
                <div key={tr.id} className="flex h-10 border-b border-zinc-800/80 hover:bg-zinc-900/20">
                  {/* Track Header (Lock / Eye / M / S) */}
                  <div className="w-[170px] shrink-0 border-r border-zinc-800 px-2.5 flex items-center justify-between gap-1 bg-[#0b0b10]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[9px] font-mono font-black text-sky-300">
                        {tr.code}
                      </span>
                      <span className="text-[10px] font-bold text-zinc-300 truncate">{tr.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleTrackProp(tr.id, 'locked')}
                        className={`p-1 rounded ${tr.locked ? 'text-amber-400' : 'text-zinc-600 hover:text-zinc-300'}`}
                        title="Travar camada"
                      >
                        {tr.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                      {isAudio ? (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleTrackProp(tr.id, 'muted')}
                            className={`px-1 rounded text-[9px] font-black ${
                              tr.muted ? 'bg-rose-500/30 text-rose-300' : 'text-zinc-500 hover:text-zinc-200'
                            }`}
                          >
                            M
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleTrackProp(tr.id, 'solo')}
                            className={`px-1 rounded text-[9px] font-black ${
                              tr.solo ? 'bg-gold-500/30 text-gold-300' : 'text-zinc-500 hover:text-zinc-200'
                            }`}
                          >
                            S
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleTrackProp(tr.id, 'visible')}
                          className={`p-1 rounded ${tr.visible ? 'text-zinc-300' : 'text-zinc-600'}`}
                          title="Visibilidade"
                        >
                          {tr.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Track Lane */}
                  <div className="relative flex-1 bg-[#08080c]">
                    {trackClips.map((clip) => {
                      const isSel = clip.id === selectedClipId;
                      const bgClass =
                        clip.kind === 'caption'
                          ? 'bg-zinc-800/90 border-zinc-600 text-zinc-100'
                          : clip.kind === 'effect'
                            ? 'bg-sky-500/25 border-sky-400/70 text-sky-100'
                            : clip.kind === 'audio'
                              ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-100'
                              : 'bg-violet-500/25 border-violet-400/70 text-violet-100';
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          onClick={() => {
                            setSelectedClipId(clip.id);
                            setCurrentTime(clip.startSec);
                          }}
                          style={{
                            left: `${clip.startSec * zoomPxPerSec}px`,
                            width: `${Math.max(26, clip.durationSec * zoomPxPerSec - 2)}px`,
                          }}
                          className={`absolute top-1 bottom-1 rounded-md border px-2 flex items-center justify-between gap-1 overflow-hidden text-left transition-all ${bgClass} ${
                            isSel ? 'ring-2 ring-gold-400 z-10' : 'hover:brightness-110'
                          }`}
                        >
                          <span className="text-[10px] font-bold truncate">{clip.label}</span>
                          {clip.hasFx && (
                            <span className="px-1 rounded bg-gold-500 text-black text-[8px] font-black shrink-0">
                              fx
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NleEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center text-zinc-400 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Inicializando Editor NLE...</span>
        </div>
      }
    >
      <NleEditorInner />
    </Suspense>
  );
}
