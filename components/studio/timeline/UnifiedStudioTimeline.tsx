'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Sliders,
  Trash2,
  Type,
  Unlock,
  UserRound,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  LAYER_KIND_META,
  StudioLayerKind,
  StudioTimelineClip,
  StudioTimelineProject,
  StudioTimelineTrack,
} from '@/types/studio-timeline';
import TimelineElementVariablesModal from './TimelineElementVariablesModal';
import { SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS } from '@/lib/feature-flags';

interface UnifiedStudioTimelineProps {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  zoomPxPerSec?: number;
  readOnlyStructure?: boolean;
  /**
   * Modo Visualização (v11.2): réplica exata da Super Timeline do editor para modais de prévia.
   * Mantém Play/Pause, Reiniciar, Timecode, Zoom, Scrubbing na régua e clique-para-ir no clipe,
   * mas bloqueia edição/arraste/trim/divisão e não abre o modal de variáveis editáveis.
   */
  viewOnly?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onSelectClip: (clipId: string | null) => void;
  onUpdateClip?: (updated: StudioTimelineClip) => void;
  onUpdateClipTiming?: (clipId: string, startSec: number, durationSec: number) => void;
  onDuplicateClip?: (clip: StudioTimelineClip) => void;
  onDeleteClip?: (clipId: string) => void;
  onSplitAtPlayhead?: () => void;
  onAddTrack?: (kind: StudioLayerKind) => void;
  onDeleteTrack?: (trackId: string) => void;
  onToggleTrackVisibility?: (trackId: string) => void;
  onToggleTrackLock?: (trackId: string) => void;
  onToggleTrackMute?: (trackId: string) => void;
  onMoveTrackOrder?: (trackId: string, direction: 'up' | 'down') => void;
  onChangeZoom?: (zoom: number) => void;
  onTestAudioClip?: (clip: StudioTimelineClip) => void;
}

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s - Math.floor(s)) * 30);
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

function KindIcon({ kind, className = 'w-3.5 h-3.5' }: { kind: StudioLayerKind; className?: string }) {
  switch (kind) {
    case 'effect':
      return <Layers className={className} />;
    case 'text':
      return <Type className={className} />;
    case 'world':
      return <Globe className={className} />;
    case 'character':
      return <UserRound className={className} />;
    case 'object':
      return <Box className={className} />;
    case 'media':
      return <ImageIcon className={className} />;
    case '3d':
      return <Box className={className} />;
    case 'audio':
      return <Volume2 className={className} />;
  }
}

export default function UnifiedStudioTimeline({
  project,
  currentTimeSec,
  isPlaying,
  selectedClipId,
  zoomPxPerSec = 70,
  readOnlyStructure = false,
  viewOnly = false,
  collapsed = false,
  onToggleCollapse,
  onSeek,
  onTogglePlay,
  onSelectClip,
  onUpdateClip,
  onUpdateClipTiming,
  onDuplicateClip,
  onDeleteClip,
  onSplitAtPlayhead,
  onAddTrack,
  onDeleteTrack,
  onToggleTrackVisibility,
  onToggleTrackLock,
  onToggleTrackMute,
  onMoveTrackOrder,
  onChangeZoom,
  onTestAudioClip,
}: UnifiedStudioTimelineProps) {
  const effectiveReadOnlyStructure = readOnlyStructure || viewOnly;
  const rulerRef = useRef<HTMLDivElement>(null);
  const isScrubbingRef = useRef(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [modalClipId, setModalClipId] = useState<string | null>(null);
  const didDragRef = useRef(false);

  const dragActionRef = useRef<{
    type: 'move' | 'trim-right' | 'trim-left';
    clipId: string;
    startX: number;
    origStart: number;
    origDuration: number;
  } | null>(null);

  const sortedTracks = useMemo(
    () => [...project.tracks].sort((a, b) => a.order - b.order),
    [project.tracks]
  );

  const totalDuration = Math.max(1, project.totalDurationSec);
  const totalWidthPx = Math.max(820, Math.ceil((totalDuration + 2) * zoomPxPerSec));
  const totalSecondsInt = Math.ceil(totalDuration + 1);

  const rulerStep = useMemo(() => {
    if (zoomPxPerSec >= 110) return 0.5;
    if (zoomPxPerSec >= 55) return 1;
    if (zoomPxPerSec >= 30) return 2;
    return 5;
  }, [zoomPxPerSec]);

  const rulerTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let t = 0; t <= totalSecondsInt; t = Number((t + rulerStep).toFixed(2))) {
      ticks.push(t);
    }
    return ticks;
  }, [totalSecondsInt, rulerStep]);

  const handleRulerScrub = (clientX: number) => {
    const el = rulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offsetX = Math.max(0, clientX - rect.left);
    const nextT = Math.min(totalDuration, Math.max(0, Number((offsetX / zoomPxPerSec).toFixed(3))));
    onSeek(nextT);
  };

  const handleMouseMoveGlobal = (e: React.MouseEvent) => {
    if (!viewOnly && dragActionRef.current && onUpdateClipTiming) {
      const act = dragActionRef.current;
      const deltaPx = e.clientX - act.startX;
      if (Math.abs(deltaPx) > 3) {
        didDragRef.current = true;
      }
      const deltaSec = deltaPx / zoomPxPerSec;

      if (act.type === 'move') {
        const nextStart = Math.max(0, Number((act.origStart + deltaSec).toFixed(2)));
        onUpdateClipTiming(act.clipId, nextStart, act.origDuration);
      } else if (act.type === 'trim-right') {
        const nextDur = Math.max(0.2, Number((act.origDuration + deltaSec).toFixed(2)));
        onUpdateClipTiming(act.clipId, act.origStart, nextDur);
      } else if (act.type === 'trim-left') {
        const clampedDelta = Math.min(act.origDuration - 0.2, deltaSec);
        const nextStart = Math.max(0, Number((act.origStart + clampedDelta).toFixed(2)));
        const nextDur = Math.max(
          0.2,
          Number((act.origDuration - (nextStart - act.origStart)).toFixed(2))
        );
        onUpdateClipTiming(act.clipId, nextStart, nextDur);
      }
      return;
    }

    if (isScrubbingRef.current) {
      handleRulerScrub(e.clientX);
    }
  };

  const handleMouseUpGlobal = () => {
    isScrubbingRef.current = false;
    dragActionRef.current = null;
  };

  const modalClip = useMemo(
    () => project.clips.find((c) => c.id === modalClipId) || null,
    [project.clips, modalClipId]
  );

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  const playheadLeftPx = currentTimeSec * zoomPxPerSec;

  return (
    <>
      <div
        className="flex flex-col h-full bg-[#050505] select-none overflow-hidden"
        onMouseMove={handleMouseMoveGlobal}
        onMouseUp={handleMouseUpGlobal}
        onMouseLeave={handleMouseUpGlobal}
      >
        {/* Transport & Controls Bar */}
        <div className="px-3.5 py-2 bg-[#0a0a0a] border-b border-zinc-800/90 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSeek(0)}
              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors"
              title="Voltar ao início (00:00)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-400 to-gold-500 text-black text-xs font-extrabold shadow-md shadow-gold-500/20 hover:brightness-110 transition-all"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pausar' : 'Play'}</span>
            </button>

            <div className="px-2.5 py-1 rounded-lg bg-[#050505] border border-zinc-800 font-mono text-[11px] flex items-center gap-2">
              <span className="text-gold-400 font-bold">{formatTimecode(currentTimeSec)}</span>
              <span className="text-zinc-600">/</span>
              <span className="text-zinc-400">{totalDuration.toFixed(2)}s</span>
              <span className="hidden sm:inline text-zinc-600">
                ({Math.round(currentTimeSec * 1000)}ms)
              </span>
            </div>

            {!viewOnly && onSplitAtPlayhead && (
              <button
                type="button"
                onClick={onSplitAtPlayhead}
                disabled={!selectedClip}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-200 disabled:opacity-40 transition-colors"
                title="Dividir clipe selecionado no playhead"
              >
                <Scissors className="w-3.5 h-3.5 text-gold-400" />
                <span className="hidden sm:inline">Dividir</span>
              </button>
            )}

            {!viewOnly && selectedClip && (
              <button
                type="button"
                onClick={() => setModalClipId(selectedClip.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 text-[11px] font-semibold text-gold-400 transition-colors"
                title="Abrir variáveis do elemento selecionado"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Variáveis</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onChangeZoom && (
              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.max(25, zoomPxPerSec - 15))}
                  className="p-1 text-zinc-400 hover:text-white rounded"
                  title="Diminuir zoom da timeline"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-mono text-zinc-400 px-1.5">
                  {Math.round(zoomPxPerSec)}px/s
                </span>
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.min(220, zoomPxPerSec + 15))}
                  className="p-1 text-zinc-400 hover:text-white rounded"
                  title="Aumentar zoom da timeline"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expandir timeline' : 'Recolher timeline'}
                title={collapsed ? 'Expandir timeline' : 'Recolher timeline para micro-barra'}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-gold-400 transition-colors"
              >
                {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}

            {!effectiveReadOnlyStructure && onAddTrack && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAddMenu((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 text-gold-400 text-[11px] font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova Camada</span>
                </button>

                {showAddMenu && (
                  <div className="absolute right-0 bottom-full mb-1.5 w-48 rounded-xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl p-1.5 z-50 space-y-0.5">
                    {(Object.keys(LAYER_KIND_META) as StudioLayerKind[])
                      .filter(
                        (kind) =>
                          SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS ||
                          (kind !== 'world' && kind !== 'character' && kind !== 'object' && kind !== '3d')
                      )
                      .map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => {
                          onAddTrack(kind);
                          setShowAddMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-zinc-200 hover:bg-zinc-900 hover:text-gold-400 transition-colors text-left"
                      >
                        <KindIcon kind={kind} className="w-3.5 h-3.5 text-gold-400" />
                        <span>{LAYER_KIND_META[kind].label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Ruler + Multi-Track Canvas (oculto quando recolhido em micro-barra) */}
        {!collapsed && (
        <div className="flex-1 min-h-0 overflow-auto relative">
          <div style={{ minWidth: `${totalWidthPx + 224}px` }} className="relative min-h-full">
            {/* Sticky Time Ruler */}
            <div className="sticky top-0 z-30 flex bg-[#0a0a0a] border-b border-zinc-800">
              <div className="w-56 shrink-0 sticky left-0 z-40 bg-[#0a0a0a] border-r border-zinc-800 px-3 py-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                <span>Camadas ({sortedTracks.length})</span>
                <span className="text-gold-400 font-bold">NLE</span>
              </div>

              <div
                ref={rulerRef}
                onMouseDown={(e) => {
                  isScrubbingRef.current = true;
                  handleRulerScrub(e.clientX);
                }}
                className="relative h-8 flex-1 cursor-ew-resize hover:bg-zinc-900/40"
              >
                {rulerTicks.map((sec) => {
                  const leftPx = sec * zoomPxPerSec;
                  const isWhole = Number.isInteger(sec);
                  return (
                    <div
                      key={sec}
                      style={{ left: `${leftPx}px` }}
                      className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
                    >
                      <span
                        className={`text-[9px] font-mono -translate-x-1/2 pl-1 ${
                          isWhole ? 'text-zinc-300 font-bold' : 'text-zinc-600'
                        }`}
                      >
                        {sec}s
                      </span>
                      <div className={`w-px ${isWhole ? 'h-2.5 bg-zinc-500' : 'h-1.5 bg-zinc-800'}`} />
                    </div>
                  );
                })}

                {/* Ruler Playhead Cap */}
                <div
                  style={{ left: `${playheadLeftPx}px` }}
                  className="absolute top-0 bottom-0 -translate-x-1/2 flex flex-col items-center pointer-events-none z-30"
                >
                  <div className="w-3 h-3 rounded-full bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.8)] border border-black" />
                  <div className="w-0.5 flex-1 bg-gold-400" />
                </div>
              </div>
            </div>

            {/* Track Rows */}
            <div className="divide-y divide-zinc-900">
              {sortedTracks.map((track: StudioTimelineTrack, trackIdx: number) => {
                const trackClips = project.clips.filter((c) => c.trackId === track.id);
                const isAudio = track.kind === 'audio';

                return (
                  <div key={track.id} className="flex group min-h-[34px] hover:bg-zinc-950/60">
                    {/* Sticky Left Track Header */}
                    <div className="w-56 shrink-0 sticky left-0 z-20 bg-[#080808] border-r border-zinc-800/90 px-2.5 py-1 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700/80 text-[9px] font-mono font-bold text-gold-400 shrink-0">
                          {track.code}
                        </span>
                        <KindIcon kind={track.kind} className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span
                          className={`text-[11px] font-semibold truncate ${
                            track.visible ? 'text-zinc-200' : 'text-zinc-600 line-through'
                          }`}
                          title={track.name}
                        >
                          {track.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {!viewOnly && onToggleTrackVisibility && !isAudio && (
                          <button
                            type="button"
                            onClick={() => onToggleTrackVisibility(track.id)}
                            title={track.visible ? 'Ocultar camada' : 'Mostrar camada'}
                            className={`p-1 rounded hover:bg-zinc-800 ${
                              track.visible ? 'text-zinc-400' : 'text-zinc-600'
                            }`}
                          >
                            {track.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          </button>
                        )}
                        {!viewOnly && onToggleTrackMute && isAudio && (
                          <button
                            type="button"
                            onClick={() => onToggleTrackMute(track.id)}
                            title={track.muted ? 'Ativar som' : 'Silenciar camada'}
                            className={`p-1 rounded hover:bg-zinc-800 ${
                              track.muted ? 'text-gold-400' : 'text-zinc-400'
                            }`}
                          >
                            {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                          </button>
                        )}
                        {!viewOnly && onToggleTrackLock && (
                          <button
                            type="button"
                            onClick={() => onToggleTrackLock(track.id)}
                            title={track.locked ? 'Desbloquear' : 'Bloquear'}
                            className={`p-1 rounded hover:bg-zinc-800 ${
                              track.locked ? 'text-gold-400' : 'text-zinc-500'
                            }`}
                          >
                            {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          </button>
                        )}
                        {!effectiveReadOnlyStructure && onMoveTrackOrder && (
                          <>
                            <button
                              type="button"
                              disabled={trackIdx === 0}
                              onClick={() => onMoveTrackOrder(track.id, 'up')}
                              className="p-0.5 rounded hover:bg-zinc-800 text-zinc-500 disabled:opacity-25"
                              title="Subir camada"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={trackIdx === sortedTracks.length - 1}
                              onClick={() => onMoveTrackOrder(track.id, 'down')}
                              className="p-0.5 rounded hover:bg-zinc-800 text-zinc-500 disabled:opacity-25"
                              title="Descer camada"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        {!effectiveReadOnlyStructure && onDeleteTrack && sortedTracks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteTrack(track.id)}
                            className="p-0.5 rounded hover:bg-zinc-800 text-zinc-600 hover:text-zinc-200"
                            title="Remover camada"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Track Lane */}
                    <div
                      onMouseDown={(e) => {
                        if (e.target === e.currentTarget) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const clickT = Math.max(0, (e.clientX - rect.left) / zoomPxPerSec);
                          onSeek(Number(clickT.toFixed(3)));
                        }
                      }}
                      className="relative flex-1 bg-[#050505] cursor-crosshair"
                    >
                      {/* Vertical Grid Lines */}
                      {rulerTicks.map((sec) => (
                        <div
                          key={sec}
                          style={{ left: `${sec * zoomPxPerSec}px` }}
                          className="absolute inset-y-0 w-px bg-zinc-900 pointer-events-none"
                        />
                      ))}

                      {/* Clips */}
                      {trackClips.map((clip) => {
                        const isSelected = selectedClipId === clip.id;
                        const isPlayheadInside =
                          currentTimeSec >= clip.startSec &&
                          currentTimeSec <= clip.startSec + clip.durationSec;
                        const leftPx = clip.startSec * zoomPxPerSec;
                        const widthPx = Math.max(28, clip.durationSec * zoomPxPerSec - 2);
                        const exactMs = Math.round(clip.startSec * 1000);

                        return (
                          <div
                            key={clip.id}
                            style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              didDragRef.current = false;
                              onSelectClip(clip.id);
                              if (viewOnly || track.locked || !onUpdateClipTiming) return;
                              dragActionRef.current = {
                                type: 'move',
                                clipId: clip.id,
                                startX: e.clientX,
                                origStart: clip.startSec,
                                origDuration: clip.durationSec,
                              };
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (didDragRef.current) return;
                              onSelectClip(clip.id);
                              if (viewOnly) {
                                onSeek(clip.startSec);
                                if (clip.kind === 'audio' && onTestAudioClip) {
                                  onTestAudioClip(clip);
                                }
                              } else {
                                setModalClipId(clip.id);
                              }
                            }}
                            title={`${clip.label} • ${clip.startSec.toFixed(2)}s → ${(clip.startSec + clip.durationSec).toFixed(2)}s (${exactMs}ms)`}
                            className={`absolute top-1.5 bottom-1.5 rounded-lg border px-2 flex items-center justify-between gap-1.5 overflow-hidden transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-gold-500/20 border-gold-400 text-white shadow-[0_0_16px_rgba(212,175,55,0.28)] z-20'
                                : isPlayheadInside
                                  ? 'bg-zinc-900 border-gold-500/50 text-zinc-100 z-10'
                                  : 'bg-zinc-900/90 border-zinc-700/80 text-zinc-200 hover:border-zinc-500 z-10'
                            }`}
                          >
                            {/* Left Trim Handle */}
                            {!viewOnly && !track.locked && onUpdateClipTiming && (
                              <div
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  didDragRef.current = true;
                                  dragActionRef.current = {
                                    type: 'trim-left',
                                    clipId: clip.id,
                                    startX: e.clientX,
                                    origStart: clip.startSec,
                                    origDuration: clip.durationSec,
                                  };
                                }}
                                className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-gold-400/70"
                              />
                            )}

                            {/* Waveform Visual em Clipes de Áudio (Etapa 20) */}
                            {clip.kind === 'audio' && (
                              <div className="absolute inset-0 flex items-center gap-[2px] px-2 opacity-30 pointer-events-none">
                                {Array.from({ length: Math.max(8, Math.min(48, Math.floor(widthPx / 5))) }).map((_, wi) => {
                                  const seed = ((clip.id.charCodeAt(wi % clip.id.length) + wi * 13) % 100) / 100;
                                  const hPct = 22 + Math.round(Math.abs(Math.sin(wi * 0.7 + seed * 4)) * 66);
                                  return (
                                    <span
                                      key={wi}
                                      className="flex-1 rounded-full bg-zinc-300"
                                      style={{ height: `${hPct}%` }}
                                    />
                                  );
                                })}
                              </div>
                            )}

                            {/* Marcadores de Keyframe ◆ (Etapa 20) */}
                            {(clip.variables?.endPosX !== undefined ||
                              clip.variables?.endPosY !== undefined ||
                              clip.variables?.endScale !== undefined) && (
                              <>
                                <span
                                  title="Keyframe Inicial"
                                  className="absolute left-2 top-1 w-1.5 h-1.5 rotate-45 bg-gold-400 pointer-events-none"
                                />
                                <span
                                  title="Keyframe Final"
                                  className="absolute right-2 top-1 w-1.5 h-1.5 rotate-45 bg-gold-400 pointer-events-none"
                                />
                              </>
                            )}

                            <div className="relative z-10 flex items-center gap-1.5 min-w-0 pointer-events-none pl-1">
                              <KindIcon
                                kind={clip.kind}
                                className={`w-3 h-3 shrink-0 ${
                                  isSelected || isPlayheadInside ? 'text-gold-400' : 'text-zinc-400'
                                }`}
                              />
                              <span className="text-[10px] font-bold truncate">{clip.label}</span>
                            </div>

                            <span className="text-[9px] font-mono text-zinc-400 shrink-0 pointer-events-none pr-1">
                              {clip.kind === 'audio' ? `${exactMs}ms` : `${clip.durationSec.toFixed(1)}s`}
                            </span>

                            {/* Right Trim Handle */}
                            {!viewOnly && !track.locked && onUpdateClipTiming && (
                              <div
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  didDragRef.current = true;
                                  dragActionRef.current = {
                                    type: 'trim-right',
                                    clipId: clip.id,
                                    startX: e.clientX,
                                    origStart: clip.startSec,
                                    origDuration: clip.durationSec,
                                  };
                                }}
                                className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-gold-400/70"
                              />
                            )}
                          </div>
                        );
                      })}

                      {/* Playhead Line */}
                      <div
                        style={{ left: `${playheadLeftPx}px` }}
                        className="absolute inset-y-0 w-0.5 bg-gold-400 pointer-events-none z-30"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Modal de Variáveis do Elemento (somente fora de viewOnly) */}
      {!viewOnly && onUpdateClip && (
        <TimelineElementVariablesModal
          clip={modalClip}
          totalDurationSec={totalDuration}
          onClose={() => setModalClipId(null)}
          onSave={onUpdateClip}
          onDuplicate={onDuplicateClip}
          onDelete={onDeleteClip}
          onTestAudio={onTestAudioClip}
        />
      )}
    </>
  );
}
