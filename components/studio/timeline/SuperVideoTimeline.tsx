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
  Layers,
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
import { EditorClockStore, formatSmpteTimecode } from '@/lib/studio-editor/clock-store';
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
  /** Clock 60fps desacoplado para mover a agulha e o timecode via DOM sem re-render React */
  clock?: EditorClockStore | null;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onChangePlaybackRate?: (rate: number) => void;
  onSelectClip: (clipId: string | null, multi?: boolean) => void;
  onChangeZoom?: (zoom: number) => void;
  /** Legado retrocompatível */
  onUpdateClipTiming?: (clipId: string, startSec: number, durationSec: number, ripple?: boolean) => void;
  /** Física v14.0: mover horizontal/vertical com zero-sobreposição */
  onMoveClip?: (
    clipId: string,
    targetStartSec: number,
    targetTrackId: string | undefined,
    options: { ripple: boolean; magneticLink: boolean }
  ) => void;
  /** Física v14.0: trim com bloqueio físico na borda (ou Alt para auto-camada) */
  onTrimClip?: (
    clipId: string,
    edge: 'left' | 'right',
    newEdgeSec: number,
    options: { allowAutoLane: boolean; ripple: boolean }
  ) => void;
  /** Transações atômicas de Undo/Redo para drag e trim */
  onBeginEditTransaction?: () => void;
  onCommitEditTransaction?: (label: string) => void;
  onCompactTracks?: () => void;
  onSaveProject?: () => void;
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

const TRACK_HEADER_WIDTH_PX = 188;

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

function formatDurationBadge(durSec: number): string {
  const ms = Math.round(durSec * 1000);
  if (ms < 1000) return `${ms}ms`;
  return `${durSec.toFixed(2)}s`;
}

function formatRulerTick(sec: number, stepSec: number): string {
  if (stepSec < 1) {
    const ms = Math.round(sec * 1000);
    if (ms % 1000 === 0) return `${ms / 1000}s`;
    return `${ms}ms`;
  }
  if (sec >= 60) {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${mins}:${String(rem).padStart(2, '0')}`;
  }
  return `${sec}s`;
}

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
  clock,
  onSeek,
  onTogglePlay,
  onChangePlaybackRate,
  onSelectClip,
  onChangeZoom,
  onUpdateClipTiming,
  onMoveClip,
  onTrimClip,
  onBeginEditTransaction,
  onCommitEditTransaction,
  onCompactTracks,
  onSaveProject,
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
  const [internalZoom, setInternalZoom] = useState(controlledZoom ?? 84);
  const zoom = controlledZoom ?? internalZoom;
  const setZoom = useCallback(
    (next: number) => {
      // Micro-zoom até 1200px/s (permite editar em precisão de 10ms!)
      const clamped = Math.max(15, Math.min(1200, Math.round(next)));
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
  const [hoverTrackId, setHoverTrackId] = useState<string | null>(null);
  const [showAddTrackMenu, setShowAddTrackMenu] = useState(false);

  // Refs para 60fps direto no DOM (agulha + timecode)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const timecodeRef = useRef<HTMLSpanElement | null>(null);
  const msBadgeRef = useRef<HTMLSpanElement | null>(null);

  const [viewportScroll, setViewportScroll] = useState({ left: 0, width: 1200 });

  const dragRef = useRef<{
    type: 'move' | 'trim-left' | 'trim-right';
    clipId: string;
    startX: number;
    origStart: number;
    origDur: number;
    origTrackId: string;
    label: string;
  } | null>(null);
  const scrubbingRef = useRef(false);

  const fps = project.fps || 30;
  const sortedTracks = useMemo(
    () => [...project.tracks].sort((a, b) => a.order - b.order),
    [project.tracks]
  );

  const totalDurationSec = Math.max(4, project.totalDurationSec || 30);
  const timelineLaneWidthPx = Math.max(960, Math.ceil((totalDurationSec + 3) * zoom));

  // Subscrição direta 60fps ao EditorClockStore para mover a agulha e o timecode sem re-render React
  useEffect(() => {
    const applyDomTime = (t: number) => {
      if (playheadRef.current) {
        playheadRef.current.style.transform = `translate3d(${t * zoom}px, 0, 0)`;
      }
      if (timecodeRef.current) {
        timecodeRef.current.textContent = formatSmpteTimecode(t, fps);
      }
      if (msBadgeRef.current) {
        msBadgeRef.current.textContent = `${Math.round(t * 1000)}ms`;
      }
    };

    applyDomTime(clock ? clock.getTime() : currentTimeSec);
    if (!clock) return;
    return clock.subscribeTime((t) => applyDomTime(t));
  }, [clock, zoom, fps, currentTimeSec]);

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
      const thresholdSec = Math.max(0.015, 9 / zoom);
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

  // Atualiza janela de virtualização horizontal no scroll/resize
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const syncScroll = () => {
      setViewportScroll({
        left: Math.max(0, el.scrollLeft - TRACK_HEADER_WIDTH_PX),
        width: el.clientWidth || 1200,
      });
    };
    syncScroll();
    el.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll);
    return () => {
      el.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  // Atalhos NLE Profissionais (inclui J/K/L, Ctrl+S, V, C, S, R, K, Ctrl+B, Ctrl+D, Ctrl+Z)
  useEffect(() => {
    if (viewOnly) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }

      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && lower === 's') {
        e.preventDefault();
        onSaveProject?.();
      } else if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (lower === 'j' && !e.ctrlKey && !e.metaKey) {
        onChangePlaybackRate?.(-1);
        if (!isPlaying) onTogglePlay();
      } else if (lower === 'l' && !e.ctrlKey && !e.metaKey) {
        onChangePlaybackRate?.(1);
        if (!isPlaying) onTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSeek(Math.max(0, currentTimeSec - (e.shiftKey ? 1 : 1 / fps)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSeek(Math.min(totalDurationSec, currentTimeSec + (e.shiftKey ? 1 : 1 / fps)));
      } else if (lower === 'v' && !e.ctrlKey && !e.metaKey) {
        setTool('select');
      } else if (lower === 'c' && !e.ctrlKey && !e.metaKey) {
        setTool('razor');
      } else if (lower === 's' && !e.ctrlKey && !e.metaKey) {
        setSnapEnabled((prev) => !prev);
      } else if (lower === 'r' && !e.ctrlKey && !e.metaKey) {
        setRippleMode((prev) => !prev);
      } else if (lower === 'k' && !e.ctrlKey && !e.metaKey) {
        setShowKeyframes((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && lower === 'b' && selectedClipId) {
        e.preventDefault();
        onSplitClipAtPlayhead?.(selectedClipId, currentTimeSec);
      } else if ((e.ctrlKey || e.metaKey) && lower === 'd' && selectedClipId) {
        e.preventDefault();
        onDuplicateClip?.(selectedClipId);
      } else if ((e.ctrlKey || e.metaKey) && lower === 'z') {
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
    isPlaying,
    onTogglePlay,
    onChangePlaybackRate,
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
    onSaveProject,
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

  // Listeners globais de drag horizontal/vertical, trim físico e scrub
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (scrubbingRef.current) {
        scrubFromClientX(e.clientX);
        return;
      }
      const act = dragRef.current;
      if (!act) return;

      const deltaSec = (e.clientX - act.startX) / zoom;

      if (act.type === 'move') {
        const rawStart = Math.max(0, act.origStart + deltaSec);
        const { snapped, guide } = snapTime(rawStart, act.origStart);
        setSnapGuideSec(guide);

        // Detecta pista alvo sob o cursor para drag vertical entre pistas
        let targetTrackId: string | undefined = act.origTrackId;
        const hoveredEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
        const laneEl = hoveredEl?.closest('[data-timeline-track-id]') as HTMLElement | null;
        if (laneEl?.dataset.timelineTrackId) {
          targetTrackId = laneEl.dataset.timelineTrackId;
          setHoverTrackId(targetTrackId);
        }

        if (onMoveClip) {
          onMoveClip(act.clipId, snapped, targetTrackId, {
            ripple: rippleMode,
            magneticLink,
          });
        } else {
          onUpdateClipTiming?.(act.clipId, snapped, act.origDur, rippleMode);
        }
      } else if (act.type === 'trim-right') {
        const rawEnd = Math.max(act.origStart + 0.05, act.origStart + act.origDur + deltaSec);
        const { snapped, guide } = snapTime(rawEnd, act.origStart + act.origDur);
        setSnapGuideSec(guide);
        if (onTrimClip) {
          onTrimClip(act.clipId, 'right', snapped, {
            allowAutoLane: e.altKey,
            ripple: rippleMode,
          });
        } else {
          onUpdateClipTiming?.(act.clipId, act.origStart, Math.max(0.05, snapped - act.origStart), rippleMode);
        }
      } else if (act.type === 'trim-left') {
        const maxStart = act.origStart + act.origDur - 0.05;
        const rawStart = Math.max(0, Math.min(maxStart, act.origStart + deltaSec));
        const { snapped, guide } = snapTime(rawStart, act.origStart);
        const clampedStart = Math.min(maxStart, snapped);
        setSnapGuideSec(guide);
        if (onTrimClip) {
          onTrimClip(act.clipId, 'left', clampedStart, {
            allowAutoLane: e.altKey,
            ripple: rippleMode,
          });
        } else {
          const nextDur = Math.max(0.05, act.origStart + act.origDur - clampedStart);
          onUpdateClipTiming?.(act.clipId, clampedStart, nextDur, rippleMode);
        }
      }
    };

    const onUp = () => {
      const act = dragRef.current;
      scrubbingRef.current = false;
      dragRef.current = null;
      setSnapGuideSec(null);
      setHoverTrackId(null);
      if (act && onCommitEditTransaction) {
        const actionLabel =
          act.type === 'move'
            ? `Mover ${act.label}`
            : act.type === 'trim-left'
              ? `Ajustar início de ${act.label}`
              : `Ajustar fim de ${act.label}`;
        onCommitEditTransaction(actionLabel);
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [
    zoom,
    snapTime,
    onMoveClip,
    onTrimClip,
    onUpdateClipTiming,
    onCommitEditTransaction,
    rippleMode,
    magneticLink,
    scrubFromClientX,
  ]);

  const handleFitToView = () => {
    const avail = Math.max(400, (scrollContainerRef.current?.clientWidth || 1000) - TRACK_HEADER_WIDTH_PX - 40);
    setZoom(avail / Math.max(4, totalDurationSec + 1));
  };

  const visibleStartSec = Math.max(0, (viewportScroll.left - 320) / zoom);
  const visibleEndSec = (viewportScroll.left + viewportScroll.width + 320) / zoom;

  // Régua adaptativa dinâmica até 10ms no micro-zoom!
  const tickStepSec = useMemo(() => {
    if (zoom >= 900) return 0.05; // 50ms major ticks
    if (zoom >= 450) return 0.1;  // 100ms
    if (zoom >= 220) return 0.25; // 250ms
    if (zoom >= 120) return 0.5;  // 500ms
    if (zoom >= 55) return 1;
    if (zoom >= 28) return 2;
    return 5;
  }, [zoom]);

  const ticks = useMemo(() => {
    const out: number[] = [];
    const startTick = Math.max(0, Math.floor(visibleStartSec / tickStepSec) * tickStepSec);
    const endTick = Math.min(totalDurationSec + 2, Math.ceil(visibleEndSec / tickStepSec) * tickStepSec);
    for (let s = startTick; s <= endTick + 0.0001; s = Number((s + tickStepSec).toFixed(3))) {
      out.push(s);
      if (out.length > 400) break;
    }
    return out;
  }, [visibleStartSec, visibleEndSec, tickStepSec, totalDurationSec]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#050505] text-zinc-100 select-none overflow-hidden">
      {/* Toolbar Profissional da Super Timeline v2 */}
      <div className="h-10 px-3 border-b border-zinc-800/90 bg-[#09090c] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5">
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

          <span
            ref={timecodeRef}
            className="ml-1 inline-block w-[92px] text-center tabular-nums shrink-0 px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 font-mono text-[11px] font-bold text-gold-300"
          >
            {formatSmpteTimecode(currentTimeSec, fps)}
          </span>
          <span
            ref={msBadgeRef}
            className="inline-block w-[68px] text-right tabular-nums shrink-0 px-1.5 py-0.5 rounded bg-zinc-900/90 border border-zinc-800 font-mono text-[9px] text-zinc-400"
          >
            {Math.round(currentTimeSec * 1000)}ms
          </span>
          <span className="inline-block w-[86px] tabular-nums shrink-0 font-mono text-[10px] text-zinc-500">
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
                title="Link Magnético Áudio-Visual (move SFX vinculado junto)"
                className={`p-1.5 rounded-lg transition ${
                  magneticLink ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40' : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setRippleMode((p) => !p)}
                title="Ripple Edit (R) — empurra clipes subsequentes"
                className={`px-1.5 py-1 rounded-lg text-[9px] font-mono font-bold transition ${
                  rippleMode
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-zinc-500 hover:text-zinc-200 border border-transparent'
                }`}
              >
                RPL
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

              {onCompactTracks && (
                <button
                  type="button"
                  onClick={onCompactTracks}
                  title="Organizar e compactar camadas vazias (mantendo 0% sobreposição)"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-300 hover:text-gold-300 transition"
                >
                  <Layers className="w-3 h-3" />
                  <span className="hidden xl:inline">Organizar</span>
                </button>
              )}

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

        {/* Micro-Zoom (15..1200px/s) + Adicionar Pista */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom(zoom * 0.78)}
            className="p-1 rounded text-zinc-400 hover:text-white"
            title="Diminuir Zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={15}
            max={1200}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-24 accent-gold-400"
          />
          <button
            type="button"
            onClick={() => setZoom(zoom * 1.28)}
            className="p-1 rounded text-zinc-400 hover:text-white"
            title="Aumentar Zoom (até precisão em ms)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="hidden lg:inline text-[9px] font-mono text-zinc-500 w-12 text-right">
            {zoom}px/s
          </span>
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
                <div className="absolute right-0 bottom-8 z-50 w-44 rounded-xl bg-[#0D0D10] border border-zinc-800 shadow-2xl p-1 space-y-0.5">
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

      {/* Container Unificado Scrollável (Zero Desalinhamento entre Cabeçalhos Sticky e Pistas!) */}
      <div
        ref={scrollContainerRef}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom(e.deltaY < 0 ? zoom * 1.18 : zoom * 0.85);
          }
        }}
        className="flex-1 min-h-0 overflow-auto relative bg-[#050505]"
      >
        <div
          style={{ width: `${TRACK_HEADER_WIDTH_PX + timelineLaneWidthPx}px` }}
          className="relative"
        >
          {/* Linha Sticky da Régua */}
          <div className="sticky top-0 z-30 flex h-9 border-b border-zinc-800/90 bg-[#0a0a0d]">
            <div
              style={{ width: `${TRACK_HEADER_WIDTH_PX}px` }}
              className="sticky left-0 z-40 shrink-0 px-3 border-r border-zinc-800/90 bg-[#08080b] flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-500"
            >
              <span>Camadas ({sortedTracks.length})</span>
              <span className="text-gold-400 font-bold">{fps}fps</span>
            </div>

            <div
              ref={rulerRef}
              onMouseDown={(e) => {
                scrubbingRef.current = true;
                scrubFromClientX(e.clientX);
              }}
              style={{ width: `${timelineLaneWidthPx}px` }}
              className="relative h-full cursor-ew-resize shrink-0"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${sec * zoom}px` }}
                  className="absolute top-0 h-full border-l border-zinc-800/80 pl-1 pt-0.5 pointer-events-none"
                >
                  <span className="text-[9px] font-mono text-zinc-500">
                    {formatRulerTick(sec, tickStepSec)}
                  </span>
                </div>
              ))}

              {/* Chips de Palavras TTS */}
              {(project.narrationWords || [])
                .filter((w) => w.endSec >= visibleStartSec && w.startSec <= visibleEndSec)
                .map((w, idx) => (
                  <button
                    key={`${w.word}_${w.startSec}_${idx}`}
                    type="button"
                    style={{ left: `${w.startSec * zoom}px` }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => onSeek(w.startSec)}
                    title={`Ir para palavra "${w.word}" (${w.startSec.toFixed(3)}s)`}
                    className="absolute bottom-0.5 px-1 rounded bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-[8px] font-mono text-emerald-300 truncate max-w-[68px]"
                  >
                    {w.word}
                  </button>
                ))}
            </div>
          </div>

          {/* Linhas de Pistas (Cabeçalho Sticky + Faixa de Clipes na mesma Row!) */}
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
              const isDropHover = hoverTrackId === track.id;

              return (
                <div key={track.id} className="flex flex-col">
                  <div className="flex">
                    {/* Cabeçalho Sticky Esquerdo */}
                    <div
                      style={{ width: `${TRACK_HEADER_WIDTH_PX}px` }}
                      className={`sticky left-0 z-20 shrink-0 h-12 px-2.5 border-r border-zinc-800/90 flex items-center justify-between gap-1.5 transition ${
                        isDropHover ? 'bg-gold-500/10' : 'bg-[#08080b] hover:bg-zinc-900/60'
                      }`}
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

                    {/* Faixa de Clipes */}
                    <div
                      data-timeline-track-id={track.id}
                      style={{ width: `${timelineLaneWidthPx}px` }}
                      onDragOver={(e) => {
                        if (!viewOnly && onDropAsset) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        if (viewOnly || !onDropAsset) return;
                        e.preventDefault();
                        const payload =
                          e.dataTransfer.getData('application/x-videoturbo-asset') ||
                          e.dataTransfer.getData('text/plain');
                        if (!payload) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const dropSec = Math.max(0, (e.clientX - rect.left) / zoom);
                        onDropAsset(payload, track.id, Number(dropSec.toFixed(3)));
                      }}
                      className={`relative h-12 shrink-0 transition-colors ${
                        isDropHover ? 'bg-gold-500/[0.05]' : ''
                      } ${track.muted || !track.visible ? 'opacity-45' : ''}`}
                    >
                      {trackClips.map((clip) => {
                        const leftPx = clip.startSec * zoom;
                        // Largura física 100% fiel ao tempo real (sem min-width 26px invadindo vizinhos!)
                        const rawWidthPx = clip.durationSec * zoom;
                        const widthPx = Math.max(3, rawWidthPx);
                        const isNarrow = widthPx < 36;
                        const isSelected = clip.id === selectedClipId || selectedClipIds.includes(clip.id);
                        const style = CLIP_STYLE_BY_KIND[clip.kind] || CLIP_STYLE_BY_KIND.effect;
                        const busKind = clip.kind === 'audio' ? inferAudioBus(clip, track.name) : null;
                        const audioUrl = clip.kind === 'audio' ? resolveAudioClipUrl(clip) : null;
                        const isGenerating = clip.generation?.status === 'generating';
                        const isUserLocked = Boolean(clip.generation?.userLocked);
                        const endSec = clip.startSec + clip.durationSec;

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
                              title={`${clip.label} · ${clip.startSec.toFixed(3)}s → ${endSec.toFixed(3)}s (${formatDurationBadge(clip.durationSec)})`}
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
                                onBeginEditTransaction?.();
                                dragRef.current = {
                                  type: 'move',
                                  clipId: clip.id,
                                  startX: e.clientX,
                                  origStart: clip.startSec,
                                  origDur: clip.durationSec,
                                  origTrackId: clip.trackId,
                                  label: clip.label,
                                };
                              }}
                              className={`group absolute top-1 bottom-1 rounded-md border overflow-hidden transition-shadow ${
                                style.bg
                              } ${
                                isSelected
                                  ? 'border-gold-400 ring-1 ring-gold-400/70 z-10 shadow-lg shadow-gold-500/15'
                                  : `${style.border} hover:border-zinc-400/70`
                              } ${tool === 'razor' ? 'cursor-crosshair' : viewOnly || track.locked ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
                            >
                              {clip.kind === 'audio' && widthPx >= 18 && (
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

                              {!isNarrow && (
                                <div className="relative z-10 px-1.5 pt-0.5 flex items-center justify-between gap-1 text-[10px]">
                                  <div className="flex items-center gap-1 min-w-0">
                                    {!viewOnly && widthPx >= 64 && (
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
                                  {widthPx >= 78 && (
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
                                        {formatDurationBadge(clip.durationSec)}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {!viewOnly && !track.locked && widthPx >= 12 && (
                                <>
                                  <div
                                    onMouseDown={(e) => {
                                      e.stopPropagation();
                                      onSelectClip(clip.id);
                                      onBeginEditTransaction?.();
                                      dragRef.current = {
                                        type: 'trim-left',
                                        clipId: clip.id,
                                        startX: e.clientX,
                                        origStart: clip.startSec,
                                        origDur: clip.durationSec,
                                        origTrackId: clip.trackId,
                                        label: clip.label,
                                      };
                                    }}
                                    title="Ajustar início (segure Alt para mudar de camada se colidir)"
                                    className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-transparent hover:bg-gold-400/70 z-20"
                                  />
                                  <div
                                    onMouseDown={(e) => {
                                      e.stopPropagation();
                                      onSelectClip(clip.id);
                                      onBeginEditTransaction?.();
                                      dragRef.current = {
                                        type: 'trim-right',
                                        clipId: clip.id,
                                        startX: e.clientX,
                                        origStart: clip.startSec,
                                        origDur: clip.durationSec,
                                        origTrackId: clip.trackId,
                                        label: clip.label,
                                      };
                                    }}
                                    title="Ajustar fim (segure Alt para mudar de camada se colidir)"
                                    className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-transparent hover:bg-gold-400/70 z-20"
                                  />
                                </>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sub-pista de Keyframes 100% alinhada (Sticky Esquerdo + Faixa Direita na mesma Row!) */}
                  {selectedClipInTrack && (
                    <div className="flex border-t border-zinc-800/80 bg-[#070709]">
                      <div
                        style={{ width: `${TRACK_HEADER_WIDTH_PX}px` }}
                        className="sticky left-0 z-20 shrink-0 px-3 py-1 border-r border-zinc-800/90 bg-[#070709] flex items-center gap-1.5 text-[9px] font-mono text-gold-400"
                      >
                        <Diamond className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">Keyframes · {selectedClipInTrack.label}</span>
                      </div>
                      <div style={{ width: `${timelineLaneWidthPx}px` }} className="shrink-0">
                        <KeyframeLane
                          clip={selectedClipInTrack}
                          zoomPxPerSec={zoom}
                          currentTimeSec={currentTimeSec}
                          viewOnly={viewOnly}
                          onSeek={onSeek}
                          onAddKeyframeAtPlayhead={onAddKeyframeAtPlayhead}
                          onDeleteKeyframe={onDeleteKeyframe}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Camada de Overlay (Snap Guide + Agulha 60fps deslocados pela largura do cabeçalho) */}
          <div
            style={{ left: `${TRACK_HEADER_WIDTH_PX}px`, width: `${timelineLaneWidthPx}px` }}
            className="pointer-events-none absolute top-0 bottom-0 z-30"
          >
            {snapGuideSec !== null && (
              <div
                style={{ transform: `translate3d(${snapGuideSec * zoom}px, 0, 0)` }}
                className="absolute top-0 bottom-0 w-px bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]"
              />
            )}

            <div
              ref={playheadRef}
              style={{ transform: `translate3d(${currentTimeSec * zoom}px, 0, 0)` }}
              className="absolute top-0 bottom-0 w-0.5 bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.85)] z-40 will-change-transform"
            >
              <div className="w-3 h-3 -ml-[5px] bg-gold-400 rotate-45 -mt-1.5 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
