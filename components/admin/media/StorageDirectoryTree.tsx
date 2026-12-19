'use client';

import React from 'react';
import { Folder, FolderPlus, HardDrive } from 'lucide-react';

export interface StorageFolderNode {
  prefix: string;
  name: string;
}

const QUICK_ROOTS = [
  { prefix: '', label: '/ (Raiz do Bucket)' },
  { prefix: 'global/', label: 'global/' },
  { prefix: 'global/model-narrations/', label: 'global/model-narrations/' },
  { prefix: 'assets/', label: 'assets/' },
  { prefix: 'brands/', label: 'brands/' },
  { prefix: 'users/', label: 'users/' },
];

export function StorageDirectoryTree({
  currentPrefix,
  folders,
  onNavigate,
  onCreateFolder,
}: {
  currentPrefix: string;
  folders: StorageFolderNode[];
  onNavigate: (prefix: string) => void;
  onCreateFolder: () => void;
}) {
  return (
    <aside className="w-64 shrink-0 border-r border-zinc-800 bg-zinc-950/80 p-3 flex flex-col gap-4 overflow-y-auto">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <HardDrive className="w-3.5 h-3.5 text-emerald-400" /> Diretórios
        </span>
        <button
          type="button"
          onClick={onCreateFolder}
          className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300"
          title="Nova Pasta"
        >
          <FolderPlus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-1">
        <p className="text-[10px] uppercase tracking-wider text-zinc-500 px-2">Atalhos</p>
        {QUICK_ROOTS.map((r) => (
          <button
            key={r.prefix}
            type="button"
            onClick={() => onNavigate(r.prefix)}
            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 transition-colors ${
              currentPrefix === r.prefix
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
            }`}
          >
            <Folder className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-mono text-[11px]">{r.label}</span>
          </button>
        ))}
      </div>

      {folders.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 px-2">
            Subpastas ({folders.length})
          </p>
          {folders.map((f) => (
            <button
              key={f.prefix}
              type="button"
              onClick={() => onNavigate(f.prefix)}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-emerald-300 hover:bg-zinc-900 flex items-center gap-2"
            >
              <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate font-mono text-[11px]">{f.name}/</span>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
