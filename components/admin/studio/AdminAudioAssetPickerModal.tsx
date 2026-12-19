'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Play, Search, Square, Volume2, X } from 'lucide-react';

export interface PickableAudioAsset {
  id: string;
  name: string;
  category: string;
  role?: string;
  streamUrl: string;
}

const ROLE_FILTERS = [
  { id: '', label: 'Todos' },
  { id: 'whoosh', label: 'Whoosh / Transição' },
  { id: 'impact', label: 'Impacto' },
  { id: 'pop', label: 'Pop / UI' },
  { id: 'click', label: 'Click / Typing' },
  { id: 'chime', label: 'Chime / Ding' },
  { id: 'money', label: 'Cash / Money' },
  { id: 'bgm', label: 'BGM / Trilha' },
];

export function AdminAudioAssetPickerModal({
  open,
  currentAssetId,
  onClose,
  onSelect,
}: {
  open: boolean;
  currentAssetId?: string;
  onClose: () => void;
  onSelect: (asset: PickableAudioAsset) => void;
}) {
  const [items, setItems] = useState<PickableAudioAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch('/api/admin/catalog?collection=global_audio_assets&includeMeta=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const list = (json?.items || []) as Array<Record<string, unknown>>;
        setItems(
          list.map((it) => {
            const id = String(it.id || '');
            return {
              id,
              name: String(it.name || id),
              category: String(it.category || 'sfx'),
              role: String(it.role || ''),
              streamUrl: `/api/studio/effects/audio/${encodeURIComponent(id)}`,
            };
          })
        );
      })
      .finally(() => setLoading(false));
  }, [open]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const hay = `${item.id} ${item.name} ${item.category} ${item.role || ''}`.toLowerCase();
      if (roleFilter && !hay.includes(roleFilter)) return false;
      if (q && !hay.includes(q)) return false;
      return true;
    });
  }, [items, search, roleFilter]);

  const togglePreview = (item: PickableAudioAsset) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (playingId === item.id) {
      setPlayingId(null);
      return;
    }
    const audio = new Audio(item.streamUrl);
    audioRef.current = audio;
    setPlayingId(item.id);
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[82vh] rounded-2xl border border-zinc-800 bg-[#0a0a0a] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-gold-400" />
            <h3 className="text-sm font-bold text-zinc-100">
              Selecionar Efeito Sonoro (Biblioteca Global & Storage)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-zinc-800 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, ID ou categoria (ex: whoosh, impact, pop, typing)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-gold-500/50"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ROLE_FILTERS.map((rf) => (
              <button
                key={rf.id}
                type="button"
                onClick={() => setRoleFilter(rf.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  roleFilter === rf.id
                    ? 'bg-gold-500/15 border-gold-500/40 text-gold-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-zinc-400 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
              Carregando biblioteca global de áudios...
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center py-10 text-xs text-zinc-500">
              Nenhum áudio encontrado para o filtro atual.
            </p>
          ) : (
            filtered.slice(0, 120).map((item) => {
              const isCurrent = item.id === currentAssetId;
              const isPlaying = playingId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'border-gold-500/50 bg-gold-500/10'
                      : 'border-zinc-800 bg-[#111111]/75 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => togglePreview(item)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isPlaying
                          ? 'bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15'
                          : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                      }`}
                      title="Ouvir preview"
                    >
                      {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-100 truncate">{item.name}</p>
                      <p className="text-[10px] font-mono text-zinc-500 truncate">{item.id}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (audioRef.current) audioRef.current.pause();
                      onSelect(item);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-[11px] font-semibold shrink-0"
                  >
                    Aplicar SFX
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
