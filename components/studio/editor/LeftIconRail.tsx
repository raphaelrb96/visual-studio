'use client';

import React from 'react';
import {
  Box,
  Clapperboard,
  FolderOpen,
  Globe,
  Music,
  Sparkles,
  Terminal,
  Type,
  UserRound,
  Wand2,
  Zap,
} from 'lucide-react';

export type EditorRailTabId =
  | 'scenes'
  | 'media'
  | 'audio'
  | 'effects'
  | 'transitions'
  | 'worlds'
  | 'characters'
  | 'objects'
  | 'texts'
  | 'ai'
  | 'logs';

export interface EditorRailTabSpec {
  id: EditorRailTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const EDITOR_RAIL_TABS: EditorRailTabSpec[] = [
  { id: 'scenes', label: 'Cenas & Roteiro', shortLabel: 'Cenas', icon: Clapperboard },
  { id: 'media', label: 'Mídia & Cofre', shortLabel: 'Mídia', icon: FolderOpen },
  { id: 'audio', label: 'Áudio · BGM · SFX', shortLabel: 'Áudio', icon: Music },
  { id: 'effects', label: 'Efeitos Visuais (64+)', shortLabel: 'Efeitos', icon: Sparkles },
  { id: 'transitions', label: 'Transições (17)', shortLabel: 'Trans.', icon: Zap },
  { id: 'worlds', label: 'Ambientes 2D/2.5D', shortLabel: 'Mundos', icon: Globe },
  { id: 'characters', label: 'Personagens 2D/3D', shortLabel: 'Pers.', icon: UserRound },
  { id: 'objects', label: 'Objetos & 3D', shortLabel: '3D/Obj', icon: Box },
  { id: 'texts', label: 'Textos & Transcrição', shortLabel: 'Textos', icon: Type },
  { id: 'ai', label: 'IA Co-Pilot (Cirurgia)', shortLabel: 'IA', icon: Wand2 },
  { id: 'logs', label: 'Logs & Checkpoints', shortLabel: 'Logs', icon: Terminal },
];

interface LeftIconRailProps {
  activeTab: EditorRailTabId | null;
  onSelectTab: (tab: EditorRailTabId | null) => void;
  logsAlertCount?: number;
}

export default function LeftIconRail({
  activeTab,
  onSelectTab,
  logsAlertCount = 0,
}: LeftIconRailProps) {
  return (
    <nav
      aria-label="Ferramentas do Editor"
      className="w-14 shrink-0 border-r border-zinc-800/90 bg-[#070709] flex flex-col items-center py-2 gap-1 overflow-y-auto select-none"
    >
      {EDITOR_RAIL_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            title={tab.label}
            onClick={() => onSelectTab(isActive ? null : tab.id)}
            className={`relative w-11 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
              isActive
                ? 'bg-gold-500/15 text-gold-300 border border-gold-500/40 shadow-sm shadow-gold-500/10'
                : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900/80 border border-transparent'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="text-[9px] font-semibold leading-none truncate max-w-[40px]">
              {tab.shortLabel}
            </span>
            {tab.id === 'logs' && logsAlertCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-gold-500 text-black text-[8px] font-black flex items-center justify-center">
                {logsAlertCount > 9 ? '9+' : logsAlertCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
