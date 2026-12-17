'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

interface ResizableEditorShellProps {
  storageKey?: string;
  header: React.ReactNode;
  leftPanel: React.ReactNode;
  centerStage: React.ReactNode;
  rightPanel?: React.ReactNode;
  timeline: React.ReactNode;
  defaultLeftWidthPx?: number;
  defaultRightWidthPx?: number;
  defaultTimelineHeightPx?: number;
}

export default function ResizableEditorShell({
  storageKey = 'vt_editor_layout_v1',
  header,
  leftPanel,
  centerStage,
  rightPanel,
  timeline,
  defaultLeftWidthPx = 310,
  defaultRightWidthPx = 320,
  defaultTimelineHeightPx = 290,
}: ResizableEditorShellProps) {
  const [leftWidth, setLeftWidth] = useState(defaultLeftWidthPx);
  const [rightWidth, setRightWidth] = useState(defaultRightWidthPx);
  const [timelineHeight, setTimelineHeight] = useState(defaultTimelineHeightPx);
  const [activeDrag, setActiveDrag] = useState<'left' | 'right' | 'timeline' | null>(null);

  const dragStartRef = useRef<{
    startX: number;
    startY: number;
    origVal: number;
  }>({ startX: 0, startY: 0, origVal: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.leftWidth === 'number') setLeftWidth(parsed.leftWidth);
      if (typeof parsed.rightWidth === 'number') setRightWidth(parsed.rightWidth);
      if (typeof parsed.timelineHeight === 'number') setTimelineHeight(parsed.timelineHeight);
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const persist = (next: { leftWidth: number; rightWidth: number; timelineHeight: number }) => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!activeDrag) return;

    const handleMove = (e: MouseEvent) => {
      if (activeDrag === 'left') {
        const delta = e.clientX - dragStartRef.current.startX;
        setLeftWidth(Math.min(520, Math.max(220, dragStartRef.current.origVal + delta)));
      } else if (activeDrag === 'right') {
        const delta = dragStartRef.current.startX - e.clientX;
        setRightWidth(Math.min(520, Math.max(240, dragStartRef.current.origVal + delta)));
      } else if (activeDrag === 'timeline') {
        const delta = dragStartRef.current.startY - e.clientY;
        setTimelineHeight(Math.min(580, Math.max(150, dragStartRef.current.origVal + delta)));
      }
    };

    const handleUp = () => {
      setActiveDrag(null);
      persist({ leftWidth, rightWidth, timelineHeight });
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [activeDrag, leftWidth, rightWidth, timelineHeight]);

  const applyTimelinePreset = (heightPx: number) => {
    setTimelineHeight(heightPx);
    persist({ leftWidth, rightWidth, timelineHeight: heightPx });
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#050505] text-zinc-100">
      {/* Immersive Editor Top Bar */}
      <div className="shrink-0">{header}</div>

      {/* Upper Workspace (Resizable Left | Center Stage | Resizable Right) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Panel */}
        <div
          style={{ width: `${leftWidth}px` }}
          className="shrink-0 hidden md:flex flex-col min-h-0 bg-[#080808] border-r border-zinc-800/90 overflow-hidden"
        >
          {leftPanel}
        </div>

        {/* Left Resize Handle */}
        <div
          onMouseDown={(e) => {
            setActiveDrag('left');
            dragStartRef.current = { startX: e.clientX, startY: e.clientY, origVal: leftWidth };
          }}
          title="Arraste para ajustar a largura do painel esquerdo"
          className={`hidden md:block w-1 shrink-0 cursor-col-resize transition-colors ${
            activeDrag === 'left' ? 'bg-gold-400' : 'bg-zinc-900 hover:bg-gold-500/60'
          }`}
        />

        {/* Center Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#050505] overflow-hidden">
          {centerStage}
        </div>

        {/* Right Resize Handle & Panel */}
        {rightPanel && (
          <>
            <div
              onMouseDown={(e) => {
                setActiveDrag('right');
                dragStartRef.current = { startX: e.clientX, startY: e.clientY, origVal: rightWidth };
              }}
              title="Arraste para ajustar a largura do painel direito"
              className={`hidden lg:block w-1 shrink-0 cursor-col-resize transition-colors ${
                activeDrag === 'right' ? 'bg-gold-400' : 'bg-zinc-900 hover:bg-gold-500/60'
              }`}
            />
            <div
              style={{ width: `${rightWidth}px` }}
              className="shrink-0 hidden lg:flex flex-col min-h-0 bg-[#080808] border-l border-zinc-800/90 overflow-hidden"
            >
              {rightPanel}
            </div>
          </>
        )}
      </div>

      {/* Horizontal Timeline Resize Handle + Quick Height Presets */}
      <div
        onMouseDown={(e) => {
          setActiveDrag('timeline');
          dragStartRef.current = { startX: e.clientX, startY: e.clientY, origVal: timelineHeight };
        }}
        title="Arraste para personalizar a altura da timeline"
        className={`h-2 shrink-0 cursor-row-resize flex items-center justify-between px-4 border-t border-b border-zinc-800 transition-colors ${
          activeDrag === 'timeline' ? 'bg-gold-500/30' : 'bg-[#0a0a0a] hover:bg-zinc-900'
        }`}
      >
        <span className="text-[9px] font-mono uppercase tracking-widest text-zinc-600">
          Altura da Timeline ({timelineHeight}px)
        </span>
        <div className="w-12 h-1 rounded-full bg-zinc-700" />
        <div
          className="flex items-center gap-1"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => applyTimelinePreset(200)}
            title="Timeline Compacta"
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
              timelineHeight <= 220 ? 'text-gold-400 font-bold' : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Minimize2 className="w-2.5 h-2.5 inline mr-0.5" />
            P
          </button>
          <button
            type="button"
            onClick={() => applyTimelinePreset(300)}
            title="Timeline Média"
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
              timelineHeight > 220 && timelineHeight <= 360
                ? 'text-gold-400 font-bold'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            M
          </button>
          <button
            type="button"
            onClick={() => applyTimelinePreset(440)}
            title="Timeline Expandida"
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
              timelineHeight > 360 ? 'text-gold-400 font-bold' : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Maximize2 className="w-2.5 h-2.5 inline mr-0.5" />
            G
          </button>
        </div>
      </div>

      {/* Bottom Timeline */}
      <div style={{ height: `${timelineHeight}px` }} className="shrink-0 min-h-0 overflow-hidden">
        {timeline}
      </div>
    </div>
  );
}
