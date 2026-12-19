'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Magnet,
  Play,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react';
import UnifiedStudioTimeline from '@/components/studio/timeline/UnifiedStudioTimeline';
import type { StudioTimelineClip, StudioTimelineProject } from '@/types/studio-timeline';
import { addSfxCueToTimeline } from '@/lib/admin/studio-timeline-adapters';
import { useAdminTimelineAudioPlayer } from './useAdminTimelineAudioPlayer';
import { AdminAudioAssetPickerModal } from './AdminAudioAssetPickerModal';

const SNAP_OPTIONS = [
  { value: 0.01, label: 'Livre (10ms)' },
  { value: 0.05, label: '50ms' },
  { value: 0.1, label: '100ms' },
  { value: 0.033, label: 'Frame (33ms)' },
];

const SFX_ROLES = [
  'transition',
  'impact',
  'ui-pop',
  'ding',
  'typing',
  'cash',
  'ambient',
  'sfx',
];

export interface AdminInteractiveTimelineProps {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onChangeProject: (next: StudioTimelineProject) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onSaveShortcut?: () => void;
}

export function AdminInteractiveTimeline({
  project,
  currentTimeSec,
  isPlaying,
  onSeek,
  onTogglePlay,
  onChangeProject,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onSaveShortcut,
}: AdminInteractiveTimelineProps) {
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(96);
  const [snapSec, setSnapSec] = useState(0.05);
  const [pickerMode, setPickerMode] = useState<'add' | 'replace' | null>(null);

  const { testSingleClip } = useAdminTimelineAudioPlayer({
    project,
    currentTimeSec,
    isPlaying,
  });

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  const quantize = (sec: number) => Math.max(0, Math.round(sec / snapSec) * snapSec);

  const updateClip = (updated: StudioTimelineClip) => {
    onChangeProject({
      ...project,
      clips: project.clips.map((c) => (c.id === updated.id ? updated : c)),
    });
  };

  const updateClipTiming = (clipId: string, startSec: number, durationSec: number) => {
    const qStart = Number(quantize(startSec).toFixed(3));
    const qDur = Math.max(0.1, Number(quantize(durationSec).toFixed(3)));
    onChangeProject({
      ...project,
      totalDurationSec: Math.max(project.totalDurationSec, qStart + qDur),
      clips: project.clips.map((c) =>
        c.id === clipId
          ? { ...c, startSec: qStart, durationSec: qDur, maxDurationSec: c.kind === 'audio' ? qDur : c.maxDurationSec }
          : c
      ),
    });
  };

  const deleteClip = (clipId: string) => {
    onChangeProject({
      ...project,
      clips: project.clips.filter((c) => c.id !== clipId),
    });
    if (selectedClipId === clipId) setSelectedClipId(null);
  };

  const duplicateClip = (clip: StudioTimelineClip) => {
    const copyId = `${clip.id}-dup-${Date.now().toString(36).slice(-4)}`;
    const clone: StudioTimelineClip = {
      ...clip,
      id: copyId,
      startSec: Number((clip.startSec + 0.3).toFixed(3)),
      label: `${clip.label} (2)`,
    };
    onChangeProject({
      ...project,
      totalDurationSec: Math.max(project.totalDurationSec, clone.startSec + clone.durationSec),
      clips: [...project.clips, clone],
    });
    setSelectedClipId(copyId);
  };

  const toggleTrackMute = (trackId: string) => {
    onChangeProject({
      ...project,
      tracks: project.tracks.map((t) => (t.id === trackId ? { ...t, muted: !t.muted } : t)),
    });
  };

  const toggleTrackVisibility = (trackId: string) => {
    onChangeProject({
      ...project,
      tracks: project.tracks.map((t) => (t.id === trackId ? { ...t, visible: !t.visible } : t)),
    });
  };

  const toggleTrackLock = (trackId: string) => {
    onChangeProject({
      ...project,
      tracks: project.tracks.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)),
    });
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSeek(Math.max(0, currentTimeSec - (e.shiftKey ? 0.25 : 0.05)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSeek(Math.min(project.totalDurationSec, currentTimeSec + (e.shiftKey ? 0.25 : 0.05)));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        const clip = project.clips.find((c) => c.id === selectedClipId);
        if (clip && clip.trackId !== 't-main') {
          e.preventDefault();
          deleteClip(selectedClipId);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo?.();
        else onUndo?.();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSaveShortcut?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTimeSec, onRedo, onSaveShortcut, onSeek, onTogglePlay, onUndo, project, selectedClipId]);

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] border-t border-zinc-800">
      {/* Admin Timeline Action Bar */}
      <div className="px-3 py-1.5 border-b border-zinc-800 bg-zinc-900/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerMode('add')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 font-semibold text-[11px]"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar SFX no Playhead ({currentTimeSec.toFixed(2)}s)
          </button>

          <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
            <Magnet className="w-3.5 h-3.5 text-zinc-400" />
            <select
              value={snapSec}
              onChange={(e) => setSnapSec(Number(e.target.value))}
              className="bg-[#0a0a0a] border border-zinc-800 rounded px-1.5 py-0.5 text-[11px] text-zinc-200"
            >
              {SNAP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Snap: {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-30"
              title="Desfazer (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-30"
              title="Refazer (Ctrl+Shift+Z)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Contextual Clip Inspector Strip */}
        {selectedClip && (
          <div className="flex flex-wrap items-center gap-2 bg-[#0a0a0a] border border-gold-500/30 rounded-lg px-2.5 py-1">
            <span className="text-[11px] font-semibold text-gold-300 max-w-[140px] truncate">
              {selectedClip.label}
            </span>

            <label className="flex items-center gap-1 text-[10px] text-zinc-400">
              Início(s)
              <input
                type="number"
                step="0.01"
                min="0"
                value={selectedClip.startSec}
                onChange={(e) =>
                  updateClipTiming(selectedClip.id, Number(e.target.value), selectedClip.durationSec)
                }
                className="w-16 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-100"
              />
            </label>

            <label className="flex items-center gap-1 text-[10px] text-zinc-400">
              Dur(s)
              <input
                type="number"
                step="0.05"
                min="0.1"
                value={selectedClip.durationSec}
                onChange={(e) =>
                  updateClipTiming(selectedClip.id, selectedClip.startSec, Number(e.target.value))
                }
                className="w-14 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-100"
              />
            </label>

            {selectedClip.kind === 'audio' && (
              <>
                <label className="flex items-center gap-1 text-[10px] text-zinc-400">
                  Vol
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="1.5"
                    value={selectedClip.volume ?? 0.9}
                    onChange={(e) =>
                      updateClip({ ...selectedClip, volume: Number(e.target.value) })
                    }
                    className="w-12 px-1 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-100"
                  />
                </label>

                <select
                  value={selectedClip.sfxRole || 'sfx'}
                  onChange={(e) => updateClip({ ...selectedClip, sfxRole: e.target.value })}
                  className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-200"
                >
                  {SFX_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setPickerMode('replace')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-gold-300 text-[11px] font-medium"
                >
                  <Volume2 className="w-3 h-3" /> Trocar SFX
                </button>

                <button
                  type="button"
                  onClick={() => testSingleClip(selectedClip)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gold-500/20 hover:bg-gold-500/30 text-gold-300 text-[11px]"
                  title="Ouvir clipe isolado"
                >
                  <Play className="w-3 h-3" /> Ouvir
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => duplicateClip(selectedClip)}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-300"
              title="Duplicar (+0.3s)"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            {selectedClip.trackId !== 't-main' && (
              <button
                type="button"
                onClick={() => deleteClip(selectedClip.id)}
                className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                title="Remover clipe"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* UnifiedStudioTimeline in full interactive mode */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <UnifiedStudioTimeline
          project={project}
          currentTimeSec={currentTimeSec}
          isPlaying={isPlaying}
          selectedClipId={selectedClipId}
          zoomPxPerSec={zoomPxPerSec}
          viewOnly={false}
          readOnlyStructure={true}
          onSeek={onSeek}
          onTogglePlay={onTogglePlay}
          onSelectClip={setSelectedClipId}
          onUpdateClip={updateClip}
          onUpdateClipTiming={updateClipTiming}
          onDuplicateClip={duplicateClip}
          onDeleteClip={deleteClip}
          onToggleTrackMute={toggleTrackMute}
          onToggleTrackVisibility={toggleTrackVisibility}
          onToggleTrackLock={toggleTrackLock}
          onChangeZoom={setZoomPxPerSec}
          onTestAudioClip={testSingleClip}
        />
      </div>

      <AdminAudioAssetPickerModal
        open={pickerMode !== null}
        currentAssetId={pickerMode === 'replace' ? selectedClip?.assetId : undefined}
        onClose={() => setPickerMode(null)}
        onSelect={(asset) => {
          if (pickerMode === 'replace' && selectedClip) {
            updateClip({
              ...selectedClip,
              assetId: asset.id,
              audioUrl: asset.streamUrl,
              label: asset.name,
              variables: {
                ...selectedClip.variables,
                sfxAssetId: asset.id,
              },
            });
          } else {
            const { project: nextProj, newClipId } = addSfxCueToTimeline(project, {
              startSec: currentTimeSec,
              sfxAssetId: asset.id,
              label: asset.name,
              sfxRole: asset.role || 'transition',
            });
            onChangeProject(nextProj);
            setSelectedClipId(newClipId);
          }
          setPickerMode(null);
        }}
      />
    </div>
  );
}
