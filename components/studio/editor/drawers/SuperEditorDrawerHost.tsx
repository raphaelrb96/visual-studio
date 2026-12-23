'use client';

import React from 'react';
import type { StudioTimelineClip, StudioTimelineProject } from '@/types/studio-timeline';
import type { EditorRailTabId } from '../LeftIconRail';
import type { DraggableEditorAsset } from '@/lib/studio-editor/dnd-protocol';
import ScenesPanel from '../panels/ScenesPanel';
import EmbeddedMediaLibraryPanel from '../panels/EmbeddedMediaLibraryPanel';
import JobLogsPanel, { type EditorLogEntry } from '../panels/JobLogsPanel';
import CatalogAssetDrawer from './CatalogAssetDrawer';
import TextTranscriptDrawer from './TextTranscriptDrawer';
import { Sparkles } from 'lucide-react';

interface SuperEditorDrawerHostProps {
  activeTab: EditorRailTabId;
  project: StudioTimelineProject;
  currentTimeSec: number;
  selectedClipId: string | null;
  uid?: string;
  jobId?: string | null;
  localLogs?: EditorLogEntry[];
  onClearLocalLogs?: () => void;
  onSeek: (timeSec: number) => void;
  onJumpToScene: (clip: StudioTimelineClip) => void;
  onAddScene?: () => void;
  onAddAssetAtPlayhead: (asset: DraggableEditorAsset) => void;
  onTriggerGranularAi?: (action: string, prompt: string) => void;
}

export default function SuperEditorDrawerHost({
  activeTab,
  project,
  currentTimeSec,
  selectedClipId,
  uid,
  jobId,
  localLogs = [],
  onClearLocalLogs,
  onSeek,
  onJumpToScene,
  onAddScene,
  onAddAssetAtPlayhead,
  onTriggerGranularAi,
}: SuperEditorDrawerHostProps) {
  switch (activeTab) {
    case 'scenes':
      return (
        <ScenesPanel
          clips={project.clips}
          currentTimeSec={currentTimeSec}
          selectedClipId={selectedClipId}
          onJumpToScene={onJumpToScene}
          onAddScene={onAddScene}
        />
      );

    case 'media':
      return (
        <EmbeddedMediaLibraryPanel
          uid={uid}
          onInsertMedia={(item, targetLayerKind) => {
            const isAudio = item.fileType === 'music' || item.fileType === 'sfx' || targetLayerKind === 'audio';
            const is3d = item.fileType === '3d' || targetLayerKind === '3d';
            onAddAssetAtPlayhead({
              kind: isAudio ? 'audio' : is3d ? '3d' : 'media',
              id: item.id,
              label: item.filename,
              assetId: item.id,
              mediaUrl: !isAudio && !is3d ? item.url : undefined,
              audioUrl: isAudio ? item.url : undefined,
              model3dUrl: is3d ? item.url : undefined,
              sfxRole: item.fileType === 'music' ? 'bgm' : item.fileType === 'sfx' ? 'sfx' : undefined,
              durationSec: isAudio ? 4 : 5,
            });
          }}
        />
      );

    case 'audio':
    case 'effects':
    case 'transitions':
    case 'worlds':
    case 'characters':
    case 'objects':
      return (
        <CatalogAssetDrawer
          mode={activeTab}
          onAddAtPlayhead={onAddAssetAtPlayhead}
        />
      );

    case 'texts':
      return (
        <TextTranscriptDrawer
          narrationWords={project.narrationWords}
          currentTimeSec={currentTimeSec}
          onSeek={onSeek}
          onAddTextAsset={onAddAssetAtPlayhead}
        />
      );

    case 'ai':
      return (
        <div className="flex flex-col h-full min-h-0 p-3 space-y-3 overflow-y-auto">
          <div className="flex items-center gap-2 text-xs font-black text-gold-300">
            <Sparkles className="w-4 h-4" />
            <span>IA Co-Pilot · Cirurgia Granular</span>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Selecione qualquer clipe na timeline e dispare uma regeneração cirúrgica sem refazer o restante do vídeo.
          </p>
          {[
            { id: 'resync_tts', label: 'Re-sincronizar só esta fala (TTS)' },
            { id: 'regen_image', label: 'Gerar nova imagem 2.5D / frame' },
            { id: 'regen_video', label: 'Gerar clipe de vídeo IA nesta cena' },
            { id: 'lipsync_clip', label: 'Aplicar Lip-Sync neste personagem' },
            { id: 'swap_sfx_fav', label: 'Trocar SFX por Favorito compatível' },
            { id: 'rewrite_hook', label: 'Gerar 3 variações de texto/hook' },
          ].map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => onTriggerGranularAi?.(act.id, act.label)}
              className="w-full text-left px-3 py-2.5 rounded-xl bg-[#050505] hover:bg-zinc-900 border border-zinc-800 hover:border-gold-500/50 text-[11px] font-semibold text-zinc-200 transition"
            >
              {act.label}
            </button>
          ))}
        </div>
      );

    case 'logs':
      return (
        <JobLogsPanel
          jobId={jobId || null}
          localLogs={localLogs}
          onClearLocalLogs={onClearLocalLogs}
        />
      );
  }
}
