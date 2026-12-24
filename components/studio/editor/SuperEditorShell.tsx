'use client';

import React, { useEffect, useRef, useState } from 'react';
import LeftIconRail, { type EditorRailTabId } from './LeftIconRail';

export type EditorWorkspacePreset = 'editing' | 'audio' | '3d' | 'review';

interface SuperEditorShellProps {
  topBar: React.ReactNode;
  activeRailTab: EditorRailTabId | null;
  onSelectRailTab: (tab: EditorRailTabId | null) => void;
  logsAlertCount?: number;
  leftDrawer: React.ReactNode;
  centerStage: React.ReactNode;
  rightInspector: React.ReactNode;
  bottomTimeline: React.ReactNode;
  showRightInspector?: boolean;
  workspacePreset?: EditorWorkspacePreset;
  isFullscreen?: boolean;
  storageKey?: string;
}

export default function SuperEditorShell({
  topBar,
  activeRailTab,
  onSelectRailTab,
  logsAlertCount = 0,
  leftDrawer,
  centerStage,
  rightInspector,
  bottomTimeline,
  showRightInspector = true,
  workspacePreset = 'editing',
  isFullscreen = false,
  storageKey = 'vt_super_editor_layout_v13',
}: SuperEditorShellProps) {
  const [leftWidth, setLeftWidth] = useState(296);
  const [rightWidth, setRightWidth] = useState(312);
  const [bottomHeight, setBottomHeight] = useState(272);

  const sizesRef = useRef({ l: 296, r: 312, b: 272 });
  sizesRef.current = { l: leftWidth, r: rightWidth, b: bottomHeight };

  const dragModeRef = useRef<'left' | 'right' | 'bottom' | null>(null);
  const startPosRef = useRef(0);
  const startSizeRef = useRef(0);

  // Restaura proporções salvas
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { l?: number; r?: number; b?: number };
      if (parsed.l) setLeftWidth(Math.max(220, Math.min(460, parsed.l)));
      if (parsed.r) setRightWidth(Math.max(240, Math.min(460, parsed.r)));
      if (parsed.b) setBottomHeight(Math.max(180, Math.min(520, parsed.b)));
    } catch {
      // ignore
    }
  }, [storageKey]);

  // Aplica presets de workspace
  useEffect(() => {
    if (workspacePreset === 'audio') {
      setBottomHeight(360);
    } else if (workspacePreset === 'review') {
      setBottomHeight(200);
    } else if (workspacePreset === '3d') {
      setRightWidth(340);
      setBottomHeight(230);
    }
  }, [workspacePreset]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const mode = dragModeRef.current;
      if (!mode) return;
      if (mode === 'left') {
        const next = Math.max(220, Math.min(460, startSizeRef.current + (e.clientX - startPosRef.current)));
        setLeftWidth(next);
      } else if (mode === 'right') {
        const next = Math.max(240, Math.min(460, startSizeRef.current - (e.clientX - startPosRef.current)));
        setRightWidth(next);
      } else if (mode === 'bottom') {
        const maxH = Math.min(540, Math.floor(window.innerHeight * 0.6));
        const next = Math.max(180, Math.min(maxH, startSizeRef.current - (e.clientY - startPosRef.current)));
        setBottomHeight(next);
      }
    };

    const onUp = () => {
      if (!dragModeRef.current) return;
      dragModeRef.current = null;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(sizesRef.current));
      } catch {
        // ignore
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [storageKey]);

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen bg-[#050505] text-zinc-100 flex flex-col overflow-hidden'
          : 'h-[calc(100vh-3.5rem)] w-full min-w-0 bg-[#050505] text-zinc-100 flex flex-col overflow-hidden'
      }
    >
      {/* Zona 1: Top Studio Bar */}
      <div className="shrink-0">{topBar}</div>

      {/* Área Intermediária: Rail + Drawer + Palco + Inspetor */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Zona 2: Left Canva-Style Icon Rail */}
        <LeftIconRail
          activeTab={activeRailTab}
          onSelectTab={onSelectRailTab}
          logsAlertCount={logsAlertCount}
        />

        {/* Zona 3: Collapsible Resizable Tool Drawer */}
        {activeRailTab && (
          <>
            <aside
              style={{ width: `${leftWidth}px` }}
              className="shrink-0 bg-[#09090c] border-r border-zinc-800/90 flex flex-col min-h-0 overflow-hidden"
            >
              {leftDrawer}
            </aside>
            <div
              onMouseDown={(e) => {
                dragModeRef.current = 'left';
                startPosRef.current = e.clientX;
                startSizeRef.current = leftWidth;
              }}
              className="w-1 shrink-0 cursor-col-resize bg-transparent hover:bg-gold-500/50 transition"
            />
          </>
        )}

        {/* Zona 4: Center Interactive Stage */}
        <main className="flex-1 min-w-0 min-h-0 bg-[#050505] flex flex-col overflow-hidden relative">
          {centerStage}
        </main>

        {/* Zona 5: Right Contextual Granular Inspector */}
        {showRightInspector && (
          <>
            <div
              onMouseDown={(e) => {
                dragModeRef.current = 'right';
                startPosRef.current = e.clientX;
                startSizeRef.current = rightWidth;
              }}
              className="w-1 shrink-0 cursor-col-resize bg-transparent hover:bg-gold-500/50 transition"
            />
            <aside
              style={{ width: `${rightWidth}px` }}
              className="shrink-0 bg-[#09090c] border-l border-zinc-800/90 flex flex-col min-h-0 overflow-hidden"
            >
              {rightInspector}
            </aside>
          </>
        )}
      </div>

      {/* Divisor Horizontal da Super Timeline */}
      <div
        onMouseDown={(e) => {
          dragModeRef.current = 'bottom';
          startPosRef.current = e.clientY;
          startSizeRef.current = bottomHeight;
        }}
        className="h-1 shrink-0 cursor-row-resize bg-zinc-900 hover:bg-gold-500/60 border-t border-zinc-800/90 transition"
      />

      {/* Zona 6: Bottom Pro Multi-Track Super Timeline */}
      <section
        style={{ height: `${bottomHeight}px` }}
        className="shrink-0 min-h-0 overflow-hidden bg-[#050505]"
      >
        {bottomTimeline}
      </section>
    </div>
  );
}
