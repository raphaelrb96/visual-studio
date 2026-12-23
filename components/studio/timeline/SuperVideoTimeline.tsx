'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Diamond,
  Eye,
  EyeOff,
  Headphones,
  Link2,
  Lock,
  Magnet,
  Maximize2,
  MousePointer2,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  SkipBack,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  LAYER_KIND_META,
  type KeyframeProperty,
  type StudioLayerKind,
  type StudioTimelineClip,
  type StudioTimelineProject,
} from '@/types/studio-timeline';
import { formatSmpteTimecode } from '@/lib/studio-editor/clock-store';
import { inferAudioBus, resolveAudioClipUrl } from '@/lib/studio-audio/web-audio-engine';
import WaveformClipCanvas from './WaveformClipCanvas';
import TransitionBadge from './TransitionBadge';
import KeyframeLane from './KeyframeLane';

export type TimelineToolMode = 'select' | 'razor';

export interface SuperVideoTimelineProps {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  selectedClipIds?: string[];
  zoomPxPerSec?: number;
  viewOnly?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onSelectClip: (clipId: string | null, multi?: boolean) => void;
  onChangeZoom?: (zoom: number) => void;
  onUpdateClipTiming?: (clipId: string, startSec: number, durationSec: number, ripple?: boolean) => void;
  onSplitClipAtPlayhead?: (clipId: string, timeSec: number) => void;
  onDuplicateClip?: (clipId: string) => void;
  onDeleteClip?: (clipId: string) => void;
  onToggleTrackVisibility?: (trackId: string) => void;
  onToggleTrackLock?: (trackId: string) => void;
  onToggleTrackMute?: (trackId: string) => void;
  onToggleTrackSolo?: (trackId: string) => void;
  onAddTrack?: (kind: StudioLayerKind) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onRemoveTransition?: (clipId: string) => void;
  onAddKeyframeAtPlayhead?: (clipId: string, property: KeyframeProperty) => void;
  onDeleteKeyframe?: (clipId: string, property: KeyframeProperty, keyframeId: string) => void;
  onDropAsset?: (rawPayload: string, trackId: string, timeSec: number) => void;
  onTestAudioClip?: (clip: StudioTimelineClip) => void;
}

const CLIP_STYLE_BY_KIND: Record<
  StudioLayerKind,
  { bg: string; border: string; text: string; wave: string }
> = {
  text: {
    bg: 'bg-amber-500/18',
    border: 'border-amber-400/50',
    text: 'text-amber-200',
    wave: '#fbbf24',
  },
  effect: {
    bg: 'bg-violet-500/18',
    border: 'border-violet-400/50',
    text: 'text-violet-200',
    wave: '#a78bfa',
  },
  media: {
    bg: 'bg-fuchsia-500/18',
    border: 'border-fuchsia-400/50',
    text: 'text-fuchsia-200',
    wave: '#e879f9',
  },
  character: {
    bg: 'bg-cyan-500/18',
    border: 'border-cyan-400/50',
    text: 'text-cyan-200',
    wave: '#22d3ee',
  },
  object: {
    bg: 'bg-teal-500/18',
    border: 'border-teal-400/50',
    text: 'text-teal-200',
    wave: '#2dd4bf',
  },
  '3d': {
    bg: 'bg-sky-500/18',
    border: 'border-sky-400/50',
    text: 'text-sky-200',
    wave: '#38bdf8',
  },
  world: {
    bg: 'bg-indigo-500/18',
    border: 'border-indigo-400/50',
    text: 'text-indigo-200',
    wave: '#818cf8',
  },
  audio: {
    bg: 'bg-emerald-500/16',
    border: 'border-emerald-400/45',
    text: 'text-emerald-200',
    wave: '#34d399',
  },
};

export default function SuperVideoTimeline({
  project,
  currentTimeSec,
  isPlaying,
  selectedClipId,
  selectedClipIds = [],
  zoomPxPerSec: controlledZoom,
  viewOnly = false,
  canUndo = false,
  canRedo = false,
  onSeek,
  onTogglePlay,
  onSelectClip,
  onChangeZoom,
  onUpdateClipTiming,
  onSplitClipAtPlayhead,
  onDuplicateClip,
  onDeleteClip,
  onToggleTrackVisibility,
  onToggleTrackLock,
  onToggleTrackMute,
  onToggleTrackSolo,
  onAddTrack,
  onUndo,
  onRedo,
  onRemoveTransition,
  onAddKeyframeAtPlayhead,
  onDeleteKeyframe,
  onDropAsset,
  onTestAudioClip,
}: SuperVideoTimelineProps) {
  const [internalZoom, setInternalZoom] = useState(controlledZoom ?? 72);
  const zoom = controlledZoom ?? internalZoom;
  const setZoom = useCallback(
    (next: number) => {
      const clamped = Math.max(18, Math.min(260, Math.round(next)));
      setInternalZoom(clamped);
      onChangeZoom?.(clamped);
    },
    [onChangeZoom]
  );

  const [tool, setTool] = useState<TimelineToolMode>('select');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [magneticLink, setMagneticLink] = useState(true);
  const [rippleMode, setRippleMode] = useState(false);
  const [showKeyframes, setShowKeyframes] = useState(false);
  const [expandedKeyframeClips, setExpandedKeyframeClips] = useState<Record<string, boolean>>({});
  const [snapGuideSec, setSnapGuideSec] = useState<number | null>(null);
  const [showAddTrackMenu, setShowAddTrackMenu] = useState(false);

  // Virtualização horizontal
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const [viewportScroll, setViewportScroll] = useState({ left: 0, width: 1200 });

  const dragRef = useRef<{
    type: 'move' | 'trim-left' | 'trim-right';
    clipId: string;
    startX: number;
    origStart: number;
    origDur: number;
  } | null>(null);
  const scrubbingRef = useRef(false);

  const fps = project.fps || 30;
  const sortedTracks = useMemo(
    () => [...project.tracks].sort((a, b) => a.order - b.order),
    [project.tracks]
  );

  const totalDurationSec = Math.max(4, project.totalDurationSec || 30);
  const totalWidthPx = Math.max(960, Math.ceil((totalDurationSec + 3) * zoom));

  // Intervalos de narração para desenhar curva de Auto-Ducking nos clipes BGM
  const narrationIntervals = useMemo(() => {
    const trackMap = new Map(project.tracks.map((t) => [t.id, t]));
    return project.clips
      .filter((c) => {
        if (c.kind !== 'audio') return false;
        const tr = trackMap.get(c.trackId);
        return inferAudioBus(c, tr?.name) === 'narration';
      })
      .map((c) => ({ startSec: c.startSec, endSec: c.startSec + c.durationSec }));
  }, [project.clips, project.tracks]);

  // Pontos de snap magnético (playhead + bordas de clipes + palavras TTS + marcadores)
  const snapTargets = useMemo(() => {
    const pts = new Set<number>([0, currentTimeSec]);
    for (const c of project.clips) {
      pts.add(c.startSec);
      pts.add(Number((c.startSec + c.durationSec).toFixed(3)));
    }
    for (const w of project.narrationWords || []) {
      pts.add(w.startSec);
    }
    for (const m of project.markers || []) {
      pts.add(m.timeSec);
    }
    return Array.from(pts);
  }, [project.clips, project.narrationWords, project.markers, currentTimeSec]);

  const snapTime = useCallback(
    (rawSec: number, excludeSec?: number): { snapped: number; guide: number | null } => {
      if (!snapEnabled) return { snapped: Math.max(0, Number(rawSec.toFixed(3))), guide: null };
      const thresholdSec = Math.max(0.06, 10 / zoom);
      let best = rawSec;
      let bestDist = thresholdSec;
      let hit: number | null = null;
      for (const target of snapTargets) {
        if (excludeSec !== undefined && Math.abs(target - excludeSec) < 0.002) continue;
        const d = Math.abs(rawSec - target);
        if (d < bestDist) {
          bestDist = d;
          best = target;
          hit = target;
        }
      }
      return { snapped: Math.max(0, Number(best.toFixed(3))), guide: hit };
    },
    [snapEnabled, snapTargets, zoom]
  );

  // Atualiza janela de virtualização no scroll/resize
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const syncScroll = () => {
      setViewportScroll({ left: el.scrollLeft, width: el.clientWidth || 1200 });
    };
    syncScroll();
    el.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll);
    return () => {
      el.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  // Atalhos NLE Profissionais
  useEffect(() => {
    if (viewOnly) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSeek(Math.max(0, currentTimeSec - (e.shiftKey ? 1 : 1 / fps)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSeek(Math.min(totalDurationSec, currentTimeSec + (e.shiftKey ? 1 : 1 / fps)));
      } else if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey) {
        setTool('select');
      } else if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey) {
        setTool('razor');
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        setSnapEnabled((prev) => !prev);
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        setRippleMode((prev) => !prev);
      } else if (e.key.toLowerCase() === 'k' && !e.ctrlKey && !e.metaKey) {
        setShowKeyframes((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && selectedClipId) {
        e.preventDefault();
        onSplitClipAtPlayhead?.(selectedClipId, currentTimeSec);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedClipId) {
        e.preventDefault();
        onDuplicateClip?.(selectedClipId);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo?.();
        else onUndo?.();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        e.preventDefault();
        onDeleteClip?.(selectedClipId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewOnly,
    onTogglePlay,
    onSeek,
    currentTimeSec,
    fps,
    totalDurationSec,
    selectedClipId,
    onSplitClipAtPlayhead,
    onDuplicateClip,
    onUndo,
    onRedo,
    onDeleteClip,
  ]);

  const scrubFromClientX = useCallback(
    (clientX: number) => {
      const el = rulerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = Math.max(0, clientX - rect.left);
      const sec = Math.min(totalDurationSec, Math.max(0, x / zoom));
      onSeek(Number(sec.toFixed(3)));
    },
    [totalDurationSec, zoom, onSeek]
  );

  // Listeners globais de drag/trim/scrub
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (scrubbingRef.current) {
        scrubFromClientX(e.clientX);
        return;
      }
      const act = dragRef.current;
      if (!act || !onUpdateClipTiming) return;

      const deltaSec = (e.clientX - act.startX) / zoom;
      if (act.type === 'move') {
        const rawStart = Math.max(0, act.origStart + deltaSec);
        const { snapped, guide } = snapTime(rawStart, act.origStart);
        setSnapGuideSec(guide);
        onUpdateClipTiming(act.clipId, snapped, act.origDur, rippleMode);
      } else if (act.type === 'trim-right') {
        const rawEnd = Math.max(act.origStart + 0.15, act.origStart + act.origDur + deltaSec);
        const { snapped, guide } = snapTime(rawEnd, act.origStart + act.origDur);
        setSnapGuideSec(guide);
        onUpdateClipTiming(act.clipId, act.origStart, Math.max(0.15, snapped - act.origStart), rippleMode);
      } else if (act.type === 'trim-left') {
        const maxStart = act.origStart + act.origDur - 0.15;
        const rawStart = Math.max(0, Math.min(maxStart, act.origStart + deltaSec));
        const { snapped, guide } = snapTime(rawStart, act.origStart);
        const clampedStart = Math.min(maxStart, snapped);
        const nextDur = Math.max(0.15, act.origStart + act.origDur - clampedStart);
        setSnapGuideSec(guide);
        onUpdateClipTiming(act.clipId, clampedStart, nextDur, rippleMode);
      }
    };

    const onUp = () => {
      scrubbingRef.current = false;
      dragRef.current = null;
      setSnapGuideSec(null);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [zoom, snapTime, onUpdateClipTiming, rippleMode, scrubFromClientX]);

  const handleFitToView = () => {
    const avail = Math.max(400, (scrollContainerRef.current?.clientWidth || 1000) - 40);
    setZoom(avail / Math.max(4, totalDurationSec + 1));
  };

  const visibleStartSec = Math.max(0, (viewportScroll.left - 320) / zoom);
  const visibleEndSec = (viewportScroll.left + viewportScroll.width + 320) / zoom;

  const tickStepSec = zoom >= 120 ? 1 : zoom >= 55 ? 2 : 5;
  const ticks: number[] = [];
  for (let s = 0; s <= Math.ceil(totalDurationSec + 2); s += tickStepSec) {
    ticks.push(s);
  }

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#050505] text-zinc-100 select-none overflow-hidden">
      {/* Toolbar Profissional da Timeline */}
      <div className="h-10 px-3 border-b border-zinc-800/90 bg-[#09090c] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5">
          {/* Transporte Rápido */}
          <button
            type="button"
            onClick={() => onSeek(0)}
            title="Voltar ao início"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Espaço)"
            className="p-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-black transition"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <span className="ml-1 px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 font-mono text-[11px] font-bold text-gold-300">
            {formatSmpteTimecode(currentTimeSec, fps)}
          </span>
          <span className="font-mono text-[10px] text-zinc-500">
            / {formatSmpteTimecode(totalDurationSec, fps)}
          </span>

          {!viewOnly && (
            <>
              <div className="w-px h-4 bg-zinc-800 mx-1" />
              <button
                type="button"
                onClick={() => setTool('select')}
                title="Seleção (V)"
                className={`p-1.5 rounded-lg text-xs transition ${
                  tool === 'select' ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <MousePointer2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTool('razor')}
                title="Lâmina / Cortar clipe (C)"
                className={`p-1.5 rounded-lg text-xs transition ${
                  tool === 'razor' ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSnapEnabled((p) => !p)}
                title="Imã Magnético (S)"
                className={`p-1.5 rounded-lg transition ${
                  snapEnabled ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40' : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Magnet className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMagneticLink((p) => !p)}
                title="Link Magnético Áudio-Visual"
                className={`p-1.5 rounded-lg transition ${
                  magneticLink ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40' : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowKeyframes((p) => !p)}
                title="Exibir Sub-pista de Keyframes (K)"
                className={`p-1.5 rounded-lg transition ${
                  showKeyframes ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40' : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Diamond className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-4 bg-zinc-800 mx-1" />
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title="Desfazer (Ctrl+Z)"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white disabled:opacity-30"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title="Refazer (Ctrl+Shift+Z)"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white disabled:opacity-30"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              {selectedClipId && (
                <>
                  <div className="w-px h-4 bg-zinc-800 mx-1" />
                  <button
                    type="button"
                    onClick={() => onSplitClipAtPlayhead?.(selectedClipId, currentTimeSec)}
                    title="Cortar no Playhead (Ctrl+B)"
                    className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-200"
                  >
                    Cortar
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateClip?.(selectedClipId)}
                    title="Duplicar (Ctrl+D)"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteClip?.(selectedClipId)}
                    title="Excluir (Del)"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {/* Zoom + Adicionar Pista */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom(zoom - 16)}
            className="p-1 rounded text-zinc-400 hover:text-white"
            title="Diminuir Zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={18}
            max={240}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-20 accent-gold-400"
          />
          <button
            type="button"
            onClick={() => setZoom(zoom + 16)}
            className="p-1 rounded text-zinc-400 hover:text-white"
            title="Aumentar Zoom"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFitToView}
            title="Ajustar à tela"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <Maximize2 className="w-3 h-3" />
          </button>

          {!viewOnly && onAddTrack && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAddTrackMenu((p) => !p)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-gold-500/35 text-[10px] font-bold text-gold-300"
              >
                <Plus className="w-3 h-3" />
                <span>Pista</span>
              </button>
              {showAddTrackMenu && (
                <div className="absolute right-0 bottom-8 z-40 w-44 rounded-xl bg-[#0D0D10] border border-zinc-800 shadow-2xl p-1 space-y-0.5">
                  {(Object.keys(LAYER_KIND_META) as StudioLayerKind[]).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => {
                        onAddTrack(kind);
                        setShowAddTrackMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] text-zinc-200 hover:bg-zinc-800 flex items-center justify-between"
                    >
                      <span>{LAYER_KIND_META[kind].label}</span>
                      <span className="text-[9px] font-mono text-zinc-500">{LAYER_KIND_META[kind].prefix}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Área Principal: Cabeçalhos Fixos + Pistas Scrolláveis Virtualizadas */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Coluna Esquerda Fixa: Cabeçalhos das Pistas */}
        <div className="w-44 shrink-0 border-r border-zinc-800/90 bg-[#08080b] flex flex-col overflow-hidden">
          <div className="h-9 px-3 border-b border-zinc-800/90 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-500 shrink-0">
            <span>Pistas ({sortedTracks.length})</span>
            <span>{fps}fps</span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-900">
            {sortedTracks.map((track) => (
              <div
                key={track.id}
                className="h-12 px-2.5 flex items-center justify-between gap-1.5 bg-[#08080b] hover:bg-zinc-900/50 transition"
              >
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[9px] font-mono font-bold text-gold-400 shrink-0">
                    {track.code}
                  </span>
                  <span className="text-[11px] font-semibold text-zinc-200 truncate" title={track.name}>
                    {track.name}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {track.kind === 'audio' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleTrackMute?.(track.id)}
                        title={track.muted ? 'Ativar som' : 'Mutar pista'}
                        className={`p-1 rounded ${track.muted ? 'text-red-400' : 'text-zinc-500 hover:text-zinc-200'}`}
                      >
                        {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleTrackSolo?.(track.id)}
                        title="Solo"
                        className={`p-1 rounded ${track.solo ? 'text-gold-400' : 'text-zinc-500 hover:text-zinc-200'}`}
                      >
                        <Headphones className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleTrackVisibility?.(track.id)}
                      title={track.visible ? 'Ocultar camada' : 'Mostrar camada'}
                      className={`p-1 rounded ${!track.visible ? 'text-zinc-600' : 'text-zinc-400 hover:text-zinc-100'}`}
                    >
                      {track.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleTrackLock?.(track.id)}
                    title={track.locked ? 'Destravar' : 'Travar pista'}
                    className={`p-1 rounded ${track.locked ? 'text-gold-400' : 'text-zinc-500 hover:text-zinc-200'}`}
                  >
                    {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Coluna Direita Scrollável: Régua + Palavras TTS + Clipes Virtualizados */}
        <div
          ref={scrollContainerRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom(zoom + (e.deltaY < 0 ? 14 : -14));
            }
          }}
          className="flex-1 min-w-0 overflow-auto relative bg-[#050505]"
        >
          <div style={{ width: `${totalWidthPx}px` }} className="relative min-h-full">
            {/* Régua de Tempo + Marcadores de Palavra TTS */}
            <div
              ref={rulerRef}
              onMouseDown={(e) => {
                scrubbingRef.current = true;
                scrubFromClientX(e.clientX);
              }}
              className="sticky top-0 z-30 h-9 border-b border-zinc-800/90 bg-[#0a0a0d] cursor-ew-resize"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${sec * zoom}px` }}
                  className="absolute top-0 h-full border-l border-zinc-800/80 pl-1 pt-0.5 pointer-events-none"
                >
                  <span className="text-[9px] font-mono text-zinc-500">
                    {sec >= 60
                      ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
                      : `${sec}s`}
                  </span>
                </div>
              ))}

              {/* Chips de Palavras TTS (Narrativa-Primeiro) */}
              {(project.narrationWords || [])
                .filter((w) => w.endSec >= visibleStartSec && w.startSec <= visibleEndSec)
                .map((w, idx) => (
                  <button
                    key={`${w.word}_${w.startSec}_${idx}`}
                    type="button"
                    style={{ left: `${w.startSec * zoom}px` }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => onSeek(w.startSec)}
                    title={`Ir para palavra "${w.word}" (${w.startSec.toFixed(2)}s)`}
                    className="absolute bottom-0.5 px-1 rounded bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-[8px] font-mono text-emerald-300 truncate max-w-[68px]"
                  >
                    {w.word}
                  </button>
                ))}
            </div>

            {/* Pistas e Clipes */}
            <div className="divide-y divide-zinc-900">
              {sortedTracks.map((track) => {
                const trackClips = project.clips.filter(
                  (c) =>
                    c.trackId === track.id &&
                    c.startSec + c.durationSec >= visibleStartSec &&
                    c.startSec <= visibleEndSec
                );
                const selectedClipInTrack = trackClips.find(
                  (c) => c.id === selectedClipId && (showKeyframes || expandedKeyframeClips[c.id])
                );

                return (
                  <div key={track.id}>
                    <div
                      onDragOver={(e) => {
                        if (!viewOnly && onDropAsset) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        if (viewOnly || !onDropAsset) return;
                        e.preventDefault();
                        const payload = e.dataTransfer.getData('application/x-videoturbo-asset') || e.dataTransfer.getData('text/plain');
                        if (!payload) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const dropSec = Math.max(0, (e.clientX - rect.left) / zoom);
                        onDropAsset(payload, track.id, Number(dropSec.toFixed(3)));
                      }}
                      className={`relative h-12 ${track.muted || !track.visible ? 'opacity-45' : ''}`}
                    >
                      {trackClips.map((clip) => {
                        const leftPx = clip.startSec * zoom;
                        const widthPx = Math.max(26, clip.durationSec * zoom);
                        const isSelected = clip.id === selectedClipId || selectedClipIds.includes(clip.id);
                        const style = CLIP_STYLE_BY_KIND[clip.kind] || CLIP_STYLE_BY_KIND.effect;
                        const busKind = clip.kind === 'audio' ? inferAudioBus(clip, track.name) : null;
                        const audioUrl = clip.kind === 'audio' ? resolveAudioClipUrl(clip) : null;
                        const isGenerating = clip.generation?.status === 'generating';
                        const isUserLocked = Boolean(clip.generation?.userLocked);

                        return (
                          <React.Fragment key={clip.id}>
                            {clip.inTransition && (
                              <TransitionBadge
                                transition={clip.inTransition}
                                leftPx={leftPx}
                                viewOnly={viewOnly}
                                onRemove={onRemoveTransition ? () => onRemoveTransition(clip.id) : undefined}
                              />
                            )}

                            <div
                              style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!viewOnly && tool === 'razor') {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const clickSec = clip.startSec + (e.clientX - rect.left) / zoom;
                                  onSplitClipAtPlayhead?.(clip.id, Number(clickSec.toFixed(3)));
                                  return;
                                }
                                onSelectClip(clip.id, e.shiftKey);
                              }}
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                if (clip.kind === 'audio' && onTestAudioClip) {
                                  onTestAudioClip(clip);
                                }
                              }}
                              onMouseDown={(e) => {
                                if (viewOnly || track.locked || tool === 'razor') return;
                                e.stopPropagation();
                                onSelectClip(clip.id, e.shiftKey);
                                dragRef.current = {
                                  type: 'move',
                                  clipId: clip.id,
                                  startX: e.clientX,
                                  origStart: clip.startSec,
                                  origDur: clip.durationSec,
                                };
                              }}
                              className={`group absolute top-1 bottom-1 rounded-lg border overflow-hidden transition-shadow ${
                                style.bg
                              } ${
                                isSelected
                                  ? 'border-gold-400 ring-1 ring-gold-400/70 z-10 shadow-lg shadow-gold-500/15'
                                  : `${style.border} hover:border-zinc-400/70`
                              } ${tool === 'razor' ? 'cursor-crosshair' : viewOnly || track.locked ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
                            >
                              {/* Waveform em Canvas para Clipes de Áudio */}
                              {clip.kind === 'audio' && (
                                <div className="absolute inset-x-0 bottom-0 opacity-90 pointer-events-none">
                                  <WaveformClipCanvas
                                    clipId={clip.id}
                                    audioUrl={audioUrl}
                                    peaks={clip.audioEnvelope?.waveformPeaks}
                                    widthPx={widthPx}
                                    heightPx={26}
                                    barColor={
                                      busKind === 'narration'
                                        ? '#34d399'
                                        : busKind === 'bgm'
                                          ? '#38bdf8'
                                          : '#fb7185'
                                    }
                                    clipStartSec={clip.startSec}
                                    clipDurationSec={clip.durationSec}
                                    fadeInSec={clip.audioEnvelope?.fadeInSec}
                                    fadeOutSec={clip.audioEnvelope?.fadeOutSec}
                                    showAutoDuckingCurve={busKind === 'bgm'}
                                    narrationIntervals={narrationIntervals}
                                  />
                                </div>
                              )}

                              {/* Cabeçalho do Clipe */}
                              <div className="relative z-10 px-2 pt-0.5 flex items-center justify-between gap-1 text-[10px]">
                                <div className="flex items-center gap-1 min-w-0">
                                  {!viewOnly && (
                                    <button
                                      type="button"
                                      onMouseDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedKeyframeClips((prev) => ({
                                          ...prev,
                                          [clip.id]: !prev[clip.id],
                                        }));
                                      }}
                                      title="Expandir Keyframes"
                                      className="text-zinc-400 hover:text-gold-300 shrink-0"
                                    >
                                      {expandedKeyframeClips[clip.id] ? (
                                        <ChevronDown className="w-2.5 h-2.5" />
                                      ) : (
                                        <ChevronRight className="w-2.5 h-2.5" />
                                      )}
                                    </button>
                                  )}
                                  <span className={`font-bold truncate ${style.text}`}>{clip.label}</span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {isUserLocked && (
                                    <span title="Editado manualmente (protegido contra sobrescrita do Job)">
                                      <Lock className="w-2.5 h-2.5 text-gold-400" />
                                    </span>
                                  )}
                                  {isGenerating && (
                                    <span className="px-1 rounded bg-gold-500/25 text-[8px] font-mono text-gold-300 animate-pulse">
                                      IA {clip.generation?.progressPct ?? 0}%
                                    </span>
                                  )}
                                  <span className="text-[9px] font-mono text-zinc-400/90">
                                    {clip.durationSec.toFixed(1)}s
                                  </span>
                                </div>
                              </div>

                              {/* Alças de Trim Esquerda / Direita */}
                              {!viewOnly && !track.locked && (
                                <>
                                  <div
                                    onMouseDown={(e) => {
                                      e.stopPropagation();
                                      onSelectClip(clip.id);
                                      dragRef.current = {
                                        type: 'trim-left',
                                        clipId: clip.id,
                                        startX: e.clientX,
                                        origStart: clip.startSec,
                                        origDur: clip.durationSec,
                                      };
                                    }}
                                    className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-transparent hover:bg-gold-400/70 z-20"
                                  />
                                  <div
                                    onMouseDown={(e) => {
                                      e.stopPropagation();
                                      onSelectClip(clip.id);
                                      dragRef.current = {
                                        type: 'trim-right',
                                        clipId: clip.id,
                                        startX: e.clientX,
                                        origStart: clip.startSec,
                                        origDur: clip.durationSec,
                                      };
                                    }}
                                    className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-transparent hover:bg-gold-400/70 z-20"
                                  />
                                </>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>

                    {/* Sub-pista de Keyframes quando expandida */}
                    {selectedClipInTrack && (
                      <KeyframeLane
                        clip={selectedClipInTrack}
                        zoomPxPerSec={zoom}
                        currentTimeSec={currentTimeSec}
                        viewOnly={viewOnly}
                        onSeek={onSeek}
                        onAddKeyframeAtPlayhead={onAddKeyframeAtPlayhead}
                        onDeleteKeyframe={onDeleteKeyframe}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Linha-guia Magnética de Snap */}
            {snapGuideSec !== null && (
              <div
                style={{ transform: `translate3d(${snapGuideSec * zoom}px, 0, 0)` }}
                className="absolute top-0 bottom-0 w-px bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)] pointer-events-none z-30"
              />
            )}

            {/* Agulha Dourada do Playhead (GPU translate3d) */}
            <div
              style={{ transform: `translate3d(${currentTimeSec * zoom}px, 0, 0)` }}
              className="absolute top-0 bottom-0 w-0.5 bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.85)] pointer-events-none z-40"
            >
              <div className="w-3 h-3 -ml-[5px] bg-gold-400 rotate-45 -mt-1.5 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
