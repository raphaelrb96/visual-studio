'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  Play,
  Plus,
  Search,
  Square,
  Volume2,
} from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';
import type { StudioLayerKind } from '@/types/studio-timeline';

export type AccountMediaType = 'image' | 'video' | 'music' | 'sfx' | '3d';

export interface AccountMediaItem {
  id: string;
  filename: string;
  fileType: AccountMediaType;
  url: string;
  brandName?: string;
  source: 'account' | 'global' | 'public';
}

interface EmbeddedMediaLibraryPanelProps {
  uid?: string;
  onInsertMedia: (item: AccountMediaItem, targetLayerKind: StudioLayerKind) => void;
}

const MEDIA_TABS: Array<{
  id: AccountMediaType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  targetKind: StudioLayerKind;
}> = [
  { id: 'image', label: 'Imagens', icon: ImageIcon, targetKind: 'media' },
  { id: 'video', label: 'Vídeos', icon: Film, targetKind: 'media' },
  { id: 'music', label: 'Trilhas', icon: Music, targetKind: 'audio' },
  { id: 'sfx', label: 'SFX', icon: Volume2, targetKind: 'audio' },
  { id: '3d', label: '3D', icon: Box, targetKind: '3d' },
];

function classifyAssetType(
  filename: string,
  docCategory?: string,
  subcategory?: string
): AccountMediaType {
  if (docCategory === 'model-3d' || docCategory === '3d') return '3d';
  if (docCategory === 'audios' || docCategory === 'music') return 'music';
  if (docCategory === 'sons' || docCategory === 'sfx') return 'sfx';
  const ext = (filename.split('.').pop() || '').toLowerCase();
  if (['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac'].includes(ext)) {
    const hint = `${subcategory || ''} ${filename}`.toLowerCase();
    return /sfx|whoosh|blip|click|hit|impact|riser|sweep|pop|type|key|sons/.test(hint)
      ? 'sfx'
      : 'music';
  }
  if (['glb', 'gltf', 'obj', 'fbx', 'usdz'].includes(ext)) return '3d';
  return 'image';
}

export default function EmbeddedMediaLibraryPanel({
  uid,
  onInsertMedia,
}: EmbeddedMediaLibraryPanelProps) {
  const [activeTab, setActiveTab] = useState<AccountMediaType>('image');
  const [searchTerm, setSearchTerm] = useState('');
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [brandAssetsMap, setBrandAssetsMap] = useState<Record<string, AccountMediaItem[]>>({});
  const [globalAssetsMap, setGlobalAssetsMap] = useState<Record<string, AccountMediaItem[]>>({});
  const [publicResults, setPublicResults] = useState<AccountMediaItem[]>([]);
  const [searchingPublic, setSearchingPublic] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 1. Carregar marcas do usuário
  useEffect(() => {
    if (!uid) return;
    return subscribeUserBrands(uid, (list) => setBrands(list));
  }, [uid]);

  // 2. Carregar ativos de todas as marcas da conta (nível de conta)
  useEffect(() => {
    if (!uid || brands.length === 0) return;

    const unsubs = brands.map((brand) =>
      onSnapshot(
        collection(db, 'users', uid, 'brands', brand.id, 'assets'),
        (snap: { docs: Array<{ id: string; data: () => unknown }> }) => {
          const items: AccountMediaItem[] = snap.docs
            .map((d: { id: string; data: () => unknown }) => {
              const data = d.data() as Record<string, unknown>;
              const filename = String(data.filename || d.id);
              const url = String(data.url || data.storageUrl || '');
              if (!url) return null;
              return {
                id: `${brand.id}_${d.id}`,
                filename,
                fileType: classifyAssetType(
                  filename,
                  data.category as string | undefined,
                  data.subcategory as string | undefined
                ),
                url,
                brandName: brand.name,
                source: 'account' as const,
              };
            })
            .filter(Boolean) as AccountMediaItem[];

          setBrandAssetsMap((prev) => ({ ...prev, [brand.id]: items }));
        },
        () => {}
      )
    );

    return () => unsubs.forEach((u) => u());
  }, [uid, brands]);

  // 3. Carregar ativos globais da biblioteca (3D, Trilhas, SFX)
  useEffect(() => {
    const cats = ['model-3d', 'audios', 'sons'] as const;
    const unsubs = cats.map((cat) =>
      onSnapshot(
        collection(db, 'assets', cat, 'items'),
        (snap: { docs: Array<{ id: string; data: () => unknown }> }) => {
          const items: AccountMediaItem[] = snap.docs
            .map((d: { id: string; data: () => unknown }) => {
              const data = d.data() as Record<string, unknown>;
              const filename = String(data.filename || data.name || d.id);
              const url = String(data.url || data.storageUrl || '');
              if (!url) return null;
              return {
                id: `global_${cat}_${d.id}`,
                filename,
                fileType: classifyAssetType(filename, cat, data.subcategory as string | undefined),
                url,
                brandName: 'Biblioteca Global',
                source: 'global' as const,
              };
            })
            .filter(Boolean) as AccountMediaItem[];

          setGlobalAssetsMap((prev) => ({ ...prev, [cat]: items }));
        },
        () => {}
      )
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  const accountItems = useMemo(() => {
    const all = [
      ...Object.values(brandAssetsMap).flat(),
      ...Object.values(globalAssetsMap).flat(),
    ];
    const q = searchTerm.trim().toLowerCase();
    return all.filter(
      (item) =>
        item.fileType === activeTab &&
        (!q ||
          item.filename.toLowerCase().includes(q) ||
          (item.brandName || '').toLowerCase().includes(q))
    );
  }, [brandAssetsMap, globalAssetsMap, activeTab, searchTerm]);

  const countsByType = useMemo(() => {
    const all = [
      ...Object.values(brandAssetsMap).flat(),
      ...Object.values(globalAssetsMap).flat(),
    ];
    const counts: Record<AccountMediaType, number> = {
      image: 0,
      video: 0,
      music: 0,
      sfx: 0,
      '3d': 0,
    };
    for (const item of all) {
      counts[item.fileType] = (counts[item.fileType] || 0) + 1;
    }
    return counts;
  }, [brandAssetsMap, globalAssetsMap]);

  const handlePublicSearch = async () => {
    if (!searchTerm.trim() || activeTab !== 'image') return;
    setSearchingPublic(true);
    try {
      const res = await fetch(
        `/api/media/search?q=${encodeURIComponent(searchTerm.trim())}&limit=8`
      );
      const data = await res.json();
      const mapped: AccountMediaItem[] = Array.isArray(data?.items)
        ? data.items.map((it: { id: string; title?: string; url: string; thumb?: string }) => ({
            id: `pub_${it.id}`,
            filename: it.title || 'Imagem Pública',
            fileType: 'image',
            url: it.url || it.thumb,
            brandName: 'Acervo Público',
            source: 'public',
          }))
        : [];
      setPublicResults(mapped);
    } catch {
      setPublicResults([]);
    } finally {
      setSearchingPublic(false);
    }
  };

  const togglePreviewAudio = (item: AccountMediaItem) => {
    if (playingAudioId === item.id) {
      audioRef.current?.pause();
      setPlayingAudioId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(item.url);
    audioRef.current = audio;
    setPlayingAudioId(item.id);
    audio.onended = () => setPlayingAudioId(null);
    audio.play().catch(() => setPlayingAudioId(null));
  };

  const activeTabMeta = MEDIA_TABS.find((t) => t.id === activeTab) || MEDIA_TABS[0];

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Sub-tabs por Tipo de Mídia */}
      <div className="grid grid-cols-5 border-b border-zinc-800 bg-[#050505] shrink-0">
        {MEDIA_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-2 px-1 flex flex-col items-center justify-center gap-0.5 border-b-2 transition-colors ${
                isActive
                  ? 'border-gold-400 text-gold-400 bg-zinc-900/60'
                  : 'border-transparent text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="text-[9px] font-bold truncate">{tab.label}</span>
              <span className="text-[8px] font-mono text-zinc-500">{countsByType[tab.id]}</span>
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <div className="p-2.5 border-b border-zinc-800/80 flex items-center gap-1.5 shrink-0">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && activeTab === 'image') handlePublicSearch();
            }}
            placeholder={`Filtrar ${activeTabMeta.label.toLowerCase()} da conta...`}
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/50"
          />
        </div>
        {activeTab === 'image' && (
          <button
            type="button"
            onClick={handlePublicSearch}
            disabled={searchingPublic || !searchTerm.trim()}
            title="Buscar também no acervo público"
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-bold text-gold-400 disabled:opacity-40 shrink-0"
          >
            {searchingPublic ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Web'}
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {accountItems.length === 0 && publicResults.length === 0 ? (
          <div className="text-center py-8 px-3 space-y-1.5">
            <p className="text-xs font-semibold text-zinc-400">
              Nenhum arquivo em {activeTabMeta.label}
            </p>
            <p className="text-[11px] text-zinc-600">
              Suba ativos na Biblioteca de Mídia ou busque imagens públicas acima.
            </p>
          </div>
        ) : (
          <>
            {accountItems.map((item) => (
              <div
                key={item.id}
                className="p-2 rounded-xl bg-[#050505] border border-zinc-800/90 hover:border-gold-500/40 flex items-center gap-2.5 transition-colors"
              >
                {item.fileType === 'image' ? (
                  <img
                    src={item.url}
                    alt={item.filename}
                    className="w-10 h-10 rounded-lg object-cover bg-zinc-900 shrink-0 border border-zinc-800"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 text-gold-400">
                    {item.fileType === 'music' || item.fileType === 'sfx' ? (
                      <button
                        type="button"
                        onClick={() => togglePreviewAudio(item)}
                        className="w-full h-full flex items-center justify-center"
                        title="Ouvir prévia"
                      >
                        {playingAudioId === item.id ? (
                          <Square className="w-3.5 h-3.5 fill-gold-400" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-gold-400" />
                        )}
                      </button>
                    ) : (
                      <activeTabMeta.icon className="w-4 h-4" />
                    )}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-zinc-100 truncate">{item.filename}</p>
                  <p className="text-[9px] text-zinc-500 truncate">{item.brandName}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onInsertMedia(item, activeTabMeta.targetKind)}
                  title="Inserir na Timeline"
                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500 hover:text-black border border-zinc-700 text-gold-400 transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {activeTab === 'image' && publicResults.length > 0 && (
              <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Acervo Público
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {publicResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onInsertMedia(item, 'media')}
                      className="group relative rounded-lg overflow-hidden border border-zinc-800 hover:border-gold-400 aspect-video bg-zinc-900"
                    >
                      <img
                        src={item.url}
                        alt={item.filename}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Plus className="w-5 h-5 text-gold-400" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
