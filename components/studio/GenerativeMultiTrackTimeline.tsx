'use client';

import React, { useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GenerativeMotionProject,
  GenerativeTrack,
  GenerativeTimelineClip,
  GenerativeLayerKind,
} from '@/types/generative-motion';

interface GenerativeMultiTrackTimelineProps {
  project: GenerativeMotionProject;
  currentTimeSec: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  zoomPxPerSec: number;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onSelectClip: (clipId: string | null) => void;
  onToggleTrackVisibility: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
  onToggleTrackMute: (trackId: string) => void;
  onAddTrack: (kind: GenerativeLayerKind) => void;
  onDeleteTrack: (trackId: string) => void;
  onMoveTrackOrder: (trackId: string, direction: 'up' | 'down') => void;
  onUpdateClipTiming: (clipId: string, startSec: number, durationSec: number) => void;
  onChangeZoom: (newZoom: number) => void;
}

/**
 * GenerativeMultiTrackTimeline V2 — Camadas ILIMITADAS + Drag & Trim Real de Clipes!
 */
export default function GenerativeMultiTrackTimeline({
  project,
  currentTimeSec,
  isPlaying,
  selectedClipId,
  zoomPxPerSec,
  onSeek,
  onTogglePlay,
  onSelectClip,
  onToggleTrackVisibility,
  onToggleTrackLock,
  onToggleTrackMute,
  onAddTrack,
  onDeleteTrack,
  onMoveTrackOrder,
  onUpdateClipTiming,
  onChangeZoom,
}: GenerativeMultiTrackTimelineProps) {
  const rulerRef = useRef<HTMLDivElement>(null);
  const isScrubbingRef = useRef(false);
  const [showAddMenu, setShowAddMenu] = useState(false);

  // Estado para Drag (mover no tempo) e Trim (redimensionar borda direita)
  const dragActionRef = useRef<{
    type: 'move' | 'trim-right' | 'trim-left';
    clipId: string;
    startX: number;
    origStart: number;
    origDuration: number;
  } | null>(null);

  const sortedTracks = [...project.tracks].sort((a, b) => a.order - b.order);
  const totalWidthPx = Math.max(900, (project.totalDurationSec + 3) * zoomPxPerSec);
  const totalSecondsInt = Math.ceil(project.totalDurationSec + 2);

  const handleRulerScrub = (clientX: number) => {
    const el = rulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offsetX = Math.max(0, clientX - rect.left);
    const time = Math.min(
      project.totalDurationSec,
      Math.max(0, Number((offsetX / zoomPxPerSec).toFixed(2)))
    );
    onSeek(time);
  };

  const handleMouseMoveGlobal = (e: React.MouseEvent) => {
    if (dragActionRef.current) {
      const act = dragActionRef.current;
      const deltaPx = e.clientX - act.startX;
      const deltaSec = deltaPx / zoomPxPerSec;

      if (act.type === 'move') {
        const nextStart = Math.max(0, Number((act.origStart + deltaSec).toFixed(2)));
        onUpdateClipTiming(act.clipId, nextStart, act.origDuration);
      } else if (act.type === 'trim-right') {
        const nextDur = Math.max(0.5, Number((act.origDuration + deltaSec).toFixed(2)));
        onUpdateClipTiming(act.clipId, act.origStart, nextDur);
      } else if (act.type === 'trim-left') {
        const clampedDelta = Math.min(act.origDuration - 0.5, deltaSec);
        const nextStart = Math.max(0, Number((act.origStart + clampedDelta).toFixed(2)));
        const nextDur = Math.max(0.5, Number((act.origDuration - (nextStart - act.origStart)).toFixed(2)));
        onUpdateClipTiming(act.clipId, nextStart, nextDur);
      }
      return;
    }

    if (isScrubbingRef.current) {
      handleRulerScrub(e.clientX);
    }
  };

  const handleMouseUpGlobal = () => {
    dragActionRef.current = null;
    isScrubbingRef.current = false;
  };

  return (
    <div
      onMouseMove={handleMouseMoveGlobal}
      onMouseUp={handleMouseUpGlobal}
      onMouseLeave={handleMouseUpGlobal}
      className="h-[275px] bg-[#090d18] border-t border-slate-800/90 flex flex-col select-none shrink-0"
    >
      {/* Barra Superior de Controles da Timeline */}
      <div className="h-11 px-4 border-b border-slate-800/80 flex items-center justify-between bg-[#0c1221]">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onSeek(0)}
            title="Voltar ao Início"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onTogglePlay}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/20"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pausar' : 'Reproduzir'}</span>
          </button>

          <div className="ml-1 px-3 py-1 rounded-md bg-slate-950 border border-slate-800 font-mono text-xs text-cyan-400 font-bold">
            {currentTimeSec.toFixed(2)}s{' '}
            <span className="text-slate-500 font-normal">
              / {project.totalDurationSec.toFixed(2)}s
            </span>
          </div>

          {/* Botão + Adicionar Camada Ilimitada */}
          <div className="relative ml-2">
            <button
              onClick={() => setShowAddMenu((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600/30 border border-slate-700 hover:border-indigo-500/50 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-3.5 h-3.5 text-cyan-400" />
              <span>Nova Camada ({sortedTracks.length})</span>
            </button>

            {showAddMenu && (
              <div className="absolute bottom-10 left-0 w-56 bg-[#0e1526] border border-slate-700 rounded-xl shadow-2xl p-1.5 z-50 space-y-0.5">
                {(
                  [
                    { kind: 'tailwind-dom', label: '+ Camada HUD / Texto Tailwind' },
                    { kind: 'svg-vector', label: '+ Camada Vetores SVG' },
                    { kind: 'threejs-3d', label: '+ Camada 3D WebGL (Three.js)' },
                    { kind: 'canvas-2d', label: '+ Camada Efeitos Canvas 2D' },
                    { kind: 'broll-backdrop', label: '+ Camada Mídia / B-Roll' },
                    { kind: 'kinetic-subtitle', label: '+ Camada Legenda Cinética' },
                  ] as { kind: GenerativeLayerKind; label: string }[]
                ).map((item) => (
                  <button
                    key={item.kind}
                    onClick={() => {
                      onAddTrack(item.kind);
                      setShowAddMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-200 hover:bg-indigo-600/30 hover:text-white transition-colors"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Atalhos Rápidos de Cenas */}
        <div className="hidden xl:flex items-center gap-1.5">
          {project.scenes.map((sc) => {
            const isCurrentScene =
              currentTimeSec >= sc.startSec && currentTimeSec < sc.startSec + sc.durationSec;
            return (
              <button
                key={sc.id}
                onClick={() => onSeek(sc.startSec)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all border ${
                  isCurrentScene
                    ? 'bg-indigo-500/25 border-indigo-400 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                C{sc.index + 1} • {sc.role}
              </button>
            );
          })}
        </div>

        {/* Zoom da Timeline */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Arraste ou redimensione clipes livremente
          </span>
          <button
            onClick={() => onChangeZoom(Math.max(28, zoomPxPerSec - 12))}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Diminuir Zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onChangeZoom(Math.min(150, zoomPxPerSec + 12))}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Aumentar Zoom"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Corpo da Timeline Rolável */}
      <div className="flex-1 flex overflow-hidden">
        {/* Coluna Esquerda: Lista de Camadas Ilimitadas */}
        <div className="w-72 shrink-0 border-r border-slate-800/90 bg-[#0b101d] flex flex-col">
          <div className="h-6 border-b border-slate-800/80 px-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Camadas (Topo = Frente)</span>
            <span>Z-Order</span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
            {sortedTracks.map((track: GenerativeTrack, idx) => (
              <div
                key={track.id}
                className="h-9 px-2.5 flex items-center justify-between hover:bg-white/[0.03] group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: track.color }}
                  />
                  <span className="text-[11px] font-semibold text-slate-200 truncate">
                    {track.name}
                  </span>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={() => onMoveTrackOrder(track.id, 'up')}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-slate-800 text-slate-400 disabled:opacity-25"
                    title="Subir Camada"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onMoveTrackOrder(track.id, 'down')}
                    disabled={idx === sortedTracks.length - 1}
                    className="p-1 rounded hover:bg-slate-800 text-slate-400 disabled:opacity-25"
                    title="Descer Camada"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onToggleTrackVisibility(track.id)}
                    className={`p-1 rounded hover:bg-slate-800 ${
                      track.visible ? 'text-slate-300' : 'text-slate-600'
                    }`}
                    title={track.visible ? 'Ocultar' : 'Mostrar'}
                  >
                    {track.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                  <button
                    onClick={() => onToggleTrackMute(track.id)}
                    className={`p-1 rounded hover:bg-slate-800 ${
                      !track.muted ? 'text-slate-300' : 'text-rose-400'
                    }`}
                    title="Silenciar"
                  >
                    {!track.muted ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                  </button>
                  <button
                    onClick={() => onToggleTrackLock(track.id)}
                    className={`p-1 rounded hover:bg-slate-800 ${
                      track.locked ? 'text-amber-400' : 'text-slate-500'
                    }`}
                    title="Travar"
                  >
                    {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  {sortedTracks.length > 1 && (
                    <button
                      onClick={() => onDeleteTrack(track.id)}
                      className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-400"
                      title="Excluir Camada"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Coluna Direita: Régua & Clipes Manipuláveis */}
        <div className="flex-1 overflow-x-auto overflow-y-auto relative bg-[#070a12]">
          <div
            ref={rulerRef}
            onMouseDown={(e) => {
              isScrubbingRef.current = true;
              handleRulerScrub(e.clientX);
            }}
            style={{ width: `${totalWidthPx}px` }}
            className="relative min-h-full cursor-pointer"
          >
            {/* Régua de Segundos */}
            <div className="h-6 border-b border-slate-800 bg-[#0d1323] relative flex items-center sticky top-0 z-30">
              {Array.from({ length: totalSecondsInt + 1 }).map((_, sec) => (
                <div
                  key={sec}
                  style={{ left: `${sec * zoomPxPerSec}px` }}
                  className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                >
                  <span className="text-[9px] font-mono text-slate-400 pl-1 pt-0.5">{sec}s</span>
                  <div className="w-px h-2 bg-slate-600" />
                </div>
              ))}
            </div>

            {/* Pistas e Clipes */}
            <div className="divide-y divide-slate-800/40 relative">
              {sortedTracks.map((track) => {
                const trackClips = project.clips.filter((c) => c.trackId === track.id);
                return (
                  <div
                    key={track.id}
                    className={`h-9 relative ${
                      !track.visible || track.muted ? 'opacity-35' : ''
                    }`}
                  >
                    {trackClips.map((clip: GenerativeTimelineClip) => {
                      const leftPx = clip.startSec * zoomPxPerSec;
                      const widthPx = Math.max(28, clip.durationSec * zoomPxPerSec - 2);
                      const isSelected = selectedClipId === clip.id;

                      return (
                        <div
                          key={clip.id}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                            if (track.locked) return;
                            dragActionRef.current = {
                              type: 'move',
                              clipId: clip.id,
                              startX: e.clientX,
                              origStart: clip.startSec,
                              origDuration: clip.durationSec,
                            };
                          }}
                          style={{
                            left: `${leftPx}px`,
                            width: `${widthPx}px`,
                            backgroundColor: `${track.color}2a`,
                            borderColor: isSelected ? '#ffffff' : track.color,
                          }}
                          className={`absolute top-1 bottom-1 rounded-md border flex items-center justify-between overflow-hidden group cursor-grab active:cursor-grabbing ${
                            isSelected ? 'ring-2 ring-white/90 z-20 shadow-lg' : 'hover:brightness-125'
                          }`}
                        >
                          {/* Alça Trim Esquerda */}
                          {!track.locked && (
                            <div
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                onSelectClip(clip.id);
                                dragActionRef.current = {
                                  type: 'trim-left',
                                  clipId: clip.id,
                                  startX: e.clientX,
                                  origStart: clip.startSec,
                                  origDuration: clip.durationSec,
                                };
                              }}
                              className="w-1.5 h-full cursor-ew-resize hover:bg-white/60 shrink-0"
                            />
                          )}

                          <div className="flex-1 px-1.5 flex items-center justify-between min-w-0">
                            <span className="text-[10px] font-bold text-white truncate">
                              {clip.name}
                            </span>
                            <span className="text-[9px] font-mono text-slate-300/80 ml-1 shrink-0">
                              {clip.durationSec.toFixed(1)}s
                            </span>
                          </div>

                          {/* Alça Trim Direita */}
                          {!track.locked && (
                            <div
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                onSelectClip(clip.id);
                                dragActionRef.current = {
                                  type: 'trim-right',
                                  clipId: clip.id,
                                  startX: e.clientX,
                                  origStart: clip.startSec,
                                  origDuration: clip.durationSec,
                                };
                              }}
                              className="w-1.5 h-full cursor-ew-resize hover:bg-white/60 shrink-0"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Agulha Playhead */}
            <div
              style={{ left: `${currentTimeSec * zoomPxPerSec}px` }}
              className="absolute top-0 bottom-0 w-[2px] bg-cyan-400 z-40 pointer-events-none shadow-[0_0_12px_#22d3ee]"
            >
              <div className="w-3 h-3 -ml-[5px] bg-cyan-400 rotate-45 rounded-[2px] shadow" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
