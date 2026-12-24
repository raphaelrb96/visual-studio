'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GripVertical, Loader2, Play, Plus, Search, Square, Star } from 'lucide-react';
import {
  attachAssetDragData,
  type DraggableEditorAsset,
} from '@/lib/studio-editor/dnd-protocol';
import { SCENE_TRANSITION_LIST } from '@/lib/studio-2d/motion-transitions';

export type CatalogDrawerMode =
  | 'effects'
  | 'transitions'
  | 'worlds'
  | 'characters'
  | 'objects'
  | 'audio';

interface CatalogRow {
  id: string;
  label: string;
  category?: string;
  description?: string;
  durationSec?: number;
  favorite?: boolean;
  asset: DraggableEditorAsset;
}

interface CatalogAssetDrawerProps {
  mode: CatalogDrawerMode;
  onAddAtPlayhead: (asset: DraggableEditorAsset) => void;
}

const MODE_TITLES: Record<CatalogDrawerMode, string> = {
  effects: 'Efeitos Visuais (64+)',
  transitions: 'Transições Cinematográficas',
  worlds: 'Ambientes 2D / 2.5D',
  characters: 'Personagens 2D / 3D',
  objects: 'Objetos & Malhas 3D',
  audio: 'Áudio · BGM & SFX',
};

export default function CatalogAssetDrawer({
  mode,
  onAddAtPlayhead,
}: CatalogAssetDrawerProps) {
  const [rows, setRows] = useState<CatalogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, [mode]);

  const toggleAudioPreview = (row: CatalogRow) => {
    const url = row.asset.audioUrl;
    if (!url) return;
    if (playingAudioId === row.id) {
      previewAudioRef.current?.pause();
      previewAudioRef.current = null;
      setPlayingAudioId(null);
      return;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    const audio = new Audio(url);
    audio.volume = 0.85;
    audio.onended = () => {
      setPlayingAudioId((curr) => (curr === row.id ? null : curr));
    };
    audio.onerror = () => {
      setPlayingAudioId((curr) => (curr === row.id ? null : curr));
    };
    previewAudioRef.current = audio;
    setPlayingAudioId(row.id);
    void audio.play().catch(() => setPlayingAudioId(null));
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    async function load() {
      try {
        if (mode === 'transitions') {
          const list: CatalogRow[] = SCENE_TRANSITION_LIST.map((t) => ({
            id: t.id,
            label: t.shortLabel,
            category: t.category,
            description: t.description,
            asset: {
              kind: 'transition',
              id: t.id,
              label: t.shortLabel,
              transitionId: t.id,
              durationSec: t.defaultDurationSec,
              sfxRole: t.sfxRole,
            },
          }));
          if (!cancelled) setRows(list);
          return;
        }

        const endpointMap: Record<Exclude<CatalogDrawerMode, 'transitions'>, string> = {
          effects: '/api/studio/effects',
          worlds: '/api/studio/worlds',
          characters: '/api/studio/characters',
          objects: '/api/studio/objects',
          audio: '/api/studio/audio',
        };

        const res = await fetch(endpointMap[mode]).catch(() => null);
        const data = (await res?.json().catch(() => ({}))) || {};
        const rawItems: Array<Record<string, unknown>> =
          (data.effects as Array<Record<string, unknown>>) ||
          (data.worlds as Array<Record<string, unknown>>) ||
          (data.characters as Array<Record<string, unknown>>) ||
          (data.objects as Array<Record<string, unknown>>) ||
          (data.assets as Array<Record<string, unknown>>) ||
          (data.items as Array<Record<string, unknown>>) ||
          [];

        const mapped: CatalogRow[] = rawItems.map((item) => {
          const id = String(item.id || item.slug || Math.random().toString(36).slice(2));
          const label = String(item.name || item.title || item.label || id);
          const category = String(item.category || item.role || item.kind || 'Geral');
          const description = String(item.description || item.summary || '');
          const favorite = Boolean(item.isFavorite || item.favorite);

          const asset: DraggableEditorAsset =
            mode === 'effects'
              ? { kind: 'effect', id, label, effectId: id, durationSec: Number(item.durationSec || 4) }
              : mode === 'worlds'
                ? { kind: 'world', id, label, worldId: id, durationSec: 8 }
                : mode === 'characters'
                  ? { kind: 'character', id, label, characterId: id, durationSec: 5 }
                  : mode === 'objects'
                    ? { kind: 'object', id, label, propId: id, durationSec: 4 }
                    : {
                        kind: 'audio',
                        id,
                        label,
                        assetId: id,
                        audioUrl: typeof item.url === 'string' ? item.url : typeof item.audioUrl === 'string' ? item.audioUrl : undefined,
                        sfxRole: String(item.role || item.sfxRole || 'sfx'),
                        durationSec: Number(item.durationSec || 2),
                      };

          return {
            id,
            label,
            category,
            description,
            durationSec: asset.durationSec,
            favorite,
            asset,
          };
        });

        // Favoritos sempre primeiro
        mapped.sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)));
        if (!cancelled) setRows(mapped);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyFavorites && !r.favorite) return false;
      if (!q) return true;
      return (
        r.label.toLowerCase().includes(q) ||
        (r.category || '').toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, onlyFavorites]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3 py-2.5 border-b border-zinc-800 bg-[#050505] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black text-zinc-100 truncate">{MODE_TITLES[mode]}</span>
          <button
            type="button"
            onClick={() => setOnlyFavorites((p) => !p)}
            title="Filtrar Favoritos"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
              onlyFavorites
                ? 'bg-gold-500/20 border-gold-500/50 text-gold-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Star className="w-2.5 h-2.5" />
            <span>Fav</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar ou arrastar para a timeline..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/50"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {loading ? (
          <div className="py-10 flex items-center justify-center text-zinc-500">
            <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-8 text-center text-[11px] text-zinc-500">
            Nenhum item encontrado neste filtro.
          </div>
        ) : (
          filtered.map((row) => (
            <div
              key={row.id}
              draggable
              onDragStart={(e) => attachAssetDragData(e, row.asset)}
              className="group p-2.5 rounded-xl bg-[#050505] hover:bg-zinc-900/80 border border-zinc-800/90 hover:border-gold-500/40 transition cursor-grab active:cursor-grabbing flex items-start justify-between gap-2"
            >
              <div className="min-w-0 flex items-start gap-2">
                <GripVertical className="w-3.5 h-3.5 text-zinc-600 group-hover:text-gold-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-zinc-100 truncate">{row.label}</span>
                    {row.favorite && <Star className="w-2.5 h-2.5 text-gold-400 fill-gold-400 shrink-0" />}
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase text-zinc-500 truncate">
                    <span className="truncate">{row.category}</span>
                    {typeof row.durationSec === 'number' && row.durationSec > 0 && (
                      <span className="px-1 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-400 shrink-0">
                        {row.durationSec < 1
                          ? `${Math.round(row.durationSec * 1000)}ms`
                          : `${row.durationSec.toFixed(1)}s`}
                      </span>
                    )}
                  </div>
                  {row.description && (
                    <p className="text-[10px] text-zinc-400 line-clamp-2 mt-0.5 leading-snug">
                      {row.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {mode === 'audio' && row.asset.audioUrl && (
                  <button
                    type="button"
                    onClick={() => toggleAudioPreview(row)}
                    title={playingAudioId === row.id ? 'Parar prévia' : 'Ouvir prévia'}
                    className={`p-1.5 rounded-lg border transition ${
                      playingAudioId === row.id
                        ? 'bg-emerald-500 text-black border-emerald-400'
                        : 'bg-zinc-900 hover:bg-emerald-500/20 text-emerald-400 border-zinc-800 hover:border-emerald-500/40'
                    }`}
                  >
                    {playingAudioId === row.id ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAddAtPlayhead(row.asset)}
                  title="Adicionar no Playhead"
                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500 text-zinc-300 hover:text-black border border-zinc-800 hover:border-gold-400 transition shrink-0"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
