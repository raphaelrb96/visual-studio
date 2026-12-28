'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  Upload,
  Trash2,
  Copy,
  Check,
  Image as ImageIcon,
  Film,
  Music,
  FileCode2,
  Loader2,
  Building2,
  ExternalLink,
  Play,
  Pause,
  Star,
  ShieldCheck,
  Globe,
} from 'lucide-react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { BrandFavoriteAsset, updateUserBrand } from '@/lib/brands-db';

type AssetTypeCategory = 'image' | 'video' | 'music' | 'sfx' | 'code';
type MediaScope = 'brand' | 'global';

interface RawAssetDoc {
  id: string;
  uid: string;
  brand_id: string;
  filename: string;
  relative_path: string;
  storage_path: string;
  url?: string;
  gs_url?: string;
  category?: string;
  subcategory?: string;
  type?: string;
  durationSec?: number;
  size_bytes?: number;
}

interface ResolvedAsset extends RawAssetDoc {
  fileType: AssetTypeCategory;
  groupLabel: string;
  ext: string;
  url: string;
}

const TYPE_TABS: Array<{
  id: AssetTypeCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accept: string;
}> = [
  { id: 'image', label: 'Imagens & Logos', icon: ImageIcon, accept: 'image/*,.svg' },
  { id: 'video', label: 'Vídeos', icon: Film, accept: 'video/*' },
  { id: 'music', label: 'Trilhas Sonoras', icon: Music, accept: 'audio/*' },
  { id: 'sfx', label: 'Efeitos Sonoros', icon: Music, accept: 'audio/*' },
  {
    id: 'code',
    label: 'Códigos & Docs',
    icon: FileCode2,
    accept: '.md,.json,.html,.css,.js,.ts,.txt',
  },
];

function isHttpUrl(u?: string): boolean {
  return Boolean(u && /^https?:\/\//i.test(u));
}

function getExtension(filename: string): string {
  const parts = (filename || '').toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function classifyByType(
  filename: string,
  docCategory?: string,
  relativePath?: string,
  subcategory?: string
): AssetTypeCategory {
  if (docCategory === 'audios' || docCategory === 'music') return 'music';
  if (docCategory === 'sons' || docCategory === 'sfx') return 'sfx';
  const ext = getExtension(filename);
  if (['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) {
    const hint = `${relativePath || ''} ${subcategory || ''} ${filename}`.toLowerCase();
    if (/sfx|whoosh|blip|click|hit|impact|riser|sweep|pop|type|key|sons/.test(hint)) {
      return 'sfx';
    }
    return 'music';
  }
  if (
    ['md', 'json', 'html', 'htm', 'css', 'js', 'ts', 'tsx', 'jsx', 'txt', 'yaml', 'yml', 'xml'].includes(
      ext
    )
  ) {
    return 'code';
  }
  return 'image';
}

function formatGroupLabel(raw?: string): string {
  if (!raw) return 'Geral';
  return raw.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatTime(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '--:--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Painel de Arquivos & Cofre da Biblioteca de Mídia.
 * Consome EXCLUSIVAMENTE a Marca Ativa Global do cabeçalho (`useActiveBrand()`), sem seletor duplicado.
 */
export default function MediaFilesVaultPanel() {
  const { user } = useAuth();
  const { activeBrand, activeBrandId } = useActiveBrand();

  const [scope, setScope] = useState<MediaScope>('brand');
  const [activeType, setActiveType] = useState<AssetTypeCategory>('image');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [brandRawAssets, setBrandRawAssets] = useState<RawAssetDoc[]>([]);
  const [globalRawAssets, setGlobalRawAssets] = useState<RawAssetDoc[]>([]);
  const [urlMap, setUrlMap] = useState<Record<string, string>>({});
  const [durationMap, setDurationMap] = useState<Record<string, number>>({});
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);

  // Troca de marca global limpa filtro de subgrupo
  useEffect(() => {
    setSelectedGroup('ALL');
  }, [activeBrandId]);

  // Assets da Marca Ativa Global
  useEffect(() => {
    if (!user?.uid || !activeBrandId) {
      setBrandRawAssets([]);
      return;
    }

    const colRef = collection(db, 'users', user.uid, 'brands', activeBrandId, 'assets');
    const unsub = onSnapshot(
      colRef,
      (snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
        const list: RawAssetDoc[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            uid: user.uid,
            brand_id: activeBrandId,
            filename: String(data.filename || d.id),
            relative_path: String(data.relative_path || ''),
            storage_path: String(data.storage_path || ''),
            url: data.url ? String(data.url) : undefined,
            gs_url: data.gs_url ? String(data.gs_url) : undefined,
            category: data.category ? String(data.category) : undefined,
            subcategory: data.subcategory ? String(data.subcategory) : undefined,
            type: data.type ? String(data.type) : undefined,
            durationSec:
              typeof data.duration_sec === 'number'
                ? data.duration_sec
                : typeof data.duration === 'number'
                  ? data.duration
                  : undefined,
            size_bytes: typeof data.size_bytes === 'number' ? data.size_bytes : undefined,
          };
        });
        setBrandRawAssets(list);
      },
      () => setBrandRawAssets([])
    );

    return () => unsub();
  }, [user?.uid, activeBrandId]);

  // Assets Globais da Plataforma (trilhas sonoras e efeitos sonoros oficiais)
  useEffect(() => {
    if (scope !== 'global') return;
    const byCat = new Map<string, RawAssetDoc[]>();
    const emit = () => {
      const merged: RawAssetDoc[] = [];
      byCat.forEach((arr) => merged.push(...arr));
      setGlobalRawAssets(merged);
    };

    const cats = ['audios', 'sons'] as const;
    const unsubs = cats.map((cat) =>
      onSnapshot(
        collection(db, 'assets', cat, 'items'),
        (snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
          const list: RawAssetDoc[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: `${cat}_${d.id}`,
              uid: 'global',
              brand_id: 'global',
              filename: String(data.filename || data.name || data.file || d.id),
              relative_path: String(data.relative_path || ''),
              storage_path: String(data.storage_path || ''),
              url: data.url
                ? String(data.url)
                : data.downloadUrl
                  ? String(data.downloadUrl)
                  : undefined,
              category: String(data.category || cat),
              subcategory: data.subcategory ? String(data.subcategory) : undefined,
              type: data.type ? String(data.type) : undefined,
              durationSec:
                typeof data.duration_sec === 'number'
                  ? data.duration_sec
                  : typeof data.duration === 'number'
                    ? data.duration
                    : undefined,
              size_bytes: typeof data.size_bytes === 'number' ? data.size_bytes : undefined,
            };
          });
          byCat.set(cat, list);
          emit();
        },
        () => {
          byCat.set(cat, []);
          emit();
        }
      )
    );

    return () => unsubs.forEach((u) => u());
  }, [scope]);

  // Resolve URLs HTTPS do Firebase Storage
  useEffect(() => {
    let cancelled = false;
    const resolveUrls = async () => {
      const allPending = [...brandRawAssets, ...globalRawAssets];
      const missing = allPending.filter(
        (a) =>
          (a.storage_path || a.gs_url || (a.url && !isHttpUrl(a.url))) &&
          !isHttpUrl(a.url) &&
          !urlMap[a.id]
      );
      if (missing.length === 0) return;

      const updates: Record<string, string> = {};
      await Promise.all(
        missing.map(async (asset) => {
          const rawPath =
            asset.storage_path ||
            asset.gs_url ||
            (!isHttpUrl(asset.url) ? asset.url : '') ||
            '';
          const targetPath = rawPath.startsWith('gs://') ? rawPath : rawPath.replace(/^\/+/, '');
          if (!targetPath) return;
          try {
            const url = await getDownloadURL(ref(storage, targetPath));
            updates[asset.id] = url;
          } catch {
            // ignore
          }
        })
      );

      if (!cancelled && Object.keys(updates).length > 0) {
        setUrlMap((prev) => ({ ...prev, ...updates }));
      }
    };

    void resolveUrls();
    return () => {
      cancelled = true;
    };
  }, [brandRawAssets, globalRawAssets, urlMap]);

  const activeRawList = scope === 'global' ? globalRawAssets : brandRawAssets;

  const resolvedAllAssets = useMemo<ResolvedAsset[]>(() => {
    return activeRawList.map((a) => {
      const fileType = classifyByType(a.filename, a.category, a.relative_path, a.subcategory);
      const rawGroup =
        a.subcategory ||
        a.type ||
        (a.category === 'audios'
          ? 'Trilhas'
          : a.category === 'sons'
            ? 'Efeitos Sonoros'
            : undefined);
      return {
        ...a,
        fileType,
        groupLabel: formatGroupLabel(rawGroup),
        ext: getExtension(a.filename).toUpperCase() || 'FILE',
        url: (isHttpUrl(a.url) ? a.url : '') || urlMap[a.id] || '',
      };
    });
  }, [activeRawList, urlMap]);

  const isAudioTab = activeType === 'music' || activeType === 'sfx';

  useEffect(() => {
    if (!isAudioTab) return;
    let cancelled = false;
    const audioItems = resolvedAllAssets.filter(
      (a) =>
        (a.fileType === 'music' || a.fileType === 'sfx') &&
        a.url &&
        !durationMap[a.id] &&
        !a.durationSec
    );
    if (audioItems.length === 0) return;

    audioItems.slice(0, 24).forEach((asset) => {
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.src = asset.url;
      probe.addEventListener('loadedmetadata', () => {
        if (!cancelled && Number.isFinite(probe.duration) && probe.duration > 0) {
          setDurationMap((prev) => ({ ...prev, [asset.id]: probe.duration }));
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [isAudioTab, resolvedAllAssets, durationMap]);

  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
    };
  }, []);

  const essentialAssetsMap = useMemo(() => {
    const map = new Map<string, BrandFavoriteAsset>();
    for (const f of activeBrand?.essentialAssets || []) map.set(f.id, f);
    return map;
  }, [activeBrand]);

  const essentialIds = useMemo(() => new Set(essentialAssetsMap.keys()), [essentialAssetsMap]);

  const favoriteAssetsMap = useMemo(() => {
    const map = new Map<string, BrandFavoriteAsset>();
    for (const f of activeBrand?.favoriteAssets || []) map.set(f.id, f);
    return map;
  }, [activeBrand]);

  const favoriteIds = useMemo(() => {
    const set = new Set<string>(activeBrand?.favoriteAudioIds || []);
    favoriteAssetsMap.forEach((_v, k) => set.add(k));
    return set;
  }, [activeBrand, favoriteAssetsMap]);

  const typeAssets = useMemo(
    () => resolvedAllAssets.filter((a) => a.fileType === activeType),
    [resolvedAllAssets, activeType]
  );

  const availableGroups = useMemo(() => {
    const groups = new Set<string>();
    typeAssets.forEach((a) => {
      if (a.groupLabel && a.groupLabel !== 'Geral') groups.add(a.groupLabel);
    });
    return Array.from(groups).sort();
  }, [typeAssets]);

  const displayedAssets = useMemo(() => {
    let list =
      selectedGroup === 'ALL'
        ? typeAssets
        : typeAssets.filter((a) => a.groupLabel === selectedGroup);

    if (onlyFavorites && activeBrand) {
      list = list.filter((a) => favoriteIds.has(a.id));
    }

    if (activeBrand) {
      list = [...list].sort((a, b) => {
        const ea = essentialIds.has(a.id) ? 0 : 1;
        const eb = essentialIds.has(b.id) ? 0 : 1;
        if (ea !== eb) return ea - eb;
        const fa = favoriteIds.has(a.id) ? 0 : 1;
        const fb = favoriteIds.has(b.id) ? 0 : 1;
        return fa - fb;
      });
    }

    return list;
  }, [typeAssets, selectedGroup, onlyFavorites, activeBrand, favoriteIds, essentialIds]);

  const activeTypeMeta = TYPE_TABS.find((t) => t.id === activeType)!;

  const handleTogglePlay = (asset: ResolvedAsset) => {
    if (!asset.url) return;
    if (playingAudioId === asset.id && audioElRef.current) {
      audioElRef.current.pause();
      setPlayingAudioId(null);
      return;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = '';
    }
    const audio = new Audio(asset.url);
    audioElRef.current = audio;
    setPlayingAudioId(asset.id);
    setAudioCurrentTime(0);

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDurationMap((prev) => ({ ...prev, [asset.id]: audio.duration }));
      }
    });
    audio.addEventListener('timeupdate', () => setAudioCurrentTime(audio.currentTime || 0));
    audio.addEventListener('ended', () => {
      setPlayingAudioId(null);
      setAudioCurrentTime(0);
    });
    audio.play().catch(() => setPlayingAudioId(null));
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (audioElRef.current && Number.isFinite(val)) {
      audioElRef.current.currentTime = val;
      setAudioCurrentTime(val);
    }
  };

  const defaultUsageDescription = (asset: ResolvedAsset): string => {
    if (asset.fileType === 'sfx') {
      return `Efeito sonoro de ${asset.groupLabel} (${asset.filename}) — aplicar em transições correspondentes.`;
    }
    if (asset.fileType === 'music') {
      return `Trilha sonora ${asset.groupLabel} (${asset.filename}) — manter contínua durante blocos desse clima.`;
    }
    return `Asset ${asset.fileType.toUpperCase()} (${asset.groupLabel}) — elemento visual padrão da marca.`;
  };

  const handleToggleEssential = async (asset: ResolvedAsset) => {
    if (!user?.uid || !activeBrand) return;
    const currentList = [...(activeBrand.essentialAssets || [])];
    const existsIdx = currentList.findIndex((f) => f.id === asset.id);

    if (existsIdx >= 0) {
      await updateUserBrand(user.uid, activeBrand.id, {
        essentialAssets: currentList.filter((f) => f.id !== asset.id),
      });
    } else {
      currentList.push({
        id: asset.id,
        scope,
        fileType: asset.fileType,
        filename: asset.filename,
        groupLabel: asset.groupLabel,
        usageDescription: defaultUsageDescription(asset),
        storage_path: asset.storage_path || undefined,
        relative_path: asset.relative_path || undefined,
        url: asset.url || undefined,
        isEssential: true,
      });
      await updateUserBrand(user.uid, activeBrand.id, { essentialAssets: currentList });
    }
  };

  const handleToggleFavorite = async (asset: ResolvedAsset) => {
    if (!user?.uid || !activeBrand) return;
    const currentList = [...(activeBrand.favoriteAssets || [])];
    const currentAudioIds = new Set(activeBrand.favoriteAudioIds || []);
    const existsIdx = currentList.findIndex((f) => f.id === asset.id);

    if (existsIdx >= 0 || currentAudioIds.has(asset.id)) {
      currentAudioIds.delete(asset.id);
      await updateUserBrand(user.uid, activeBrand.id, {
        favoriteAssets: currentList.filter((f) => f.id !== asset.id),
        favoriteAudioIds: Array.from(currentAudioIds),
      });
    } else {
      currentList.push({
        id: asset.id,
        scope,
        fileType: asset.fileType,
        filename: asset.filename,
        groupLabel: asset.groupLabel,
        usageDescription: defaultUsageDescription(asset),
        storage_path: asset.storage_path || undefined,
        relative_path: asset.relative_path || undefined,
        url: asset.url || undefined,
      });
      if (asset.fileType === 'music' || asset.fileType === 'sfx') {
        currentAudioIds.add(asset.id);
      }
      await updateUserBrand(user.uid, activeBrand.id, {
        favoriteAssets: currentList,
        favoriteAudioIds: Array.from(currentAudioIds),
      });
    }
  };

  const handleEditFavoriteDescription = async (asset: ResolvedAsset) => {
    if (!user?.uid || !activeBrand) return;
    const existing = favoriteAssetsMap.get(asset.id);
    const currentText = existing?.usageDescription || defaultUsageDescription(asset);
    const nextText = window.prompt(
      `Descrição de quando a IA deve usar "${asset.filename}":`,
      currentText
    );
    if (nextText === null) return;
    const currentList = [...(activeBrand.favoriteAssets || [])];
    const idx = currentList.findIndex((f) => f.id === asset.id);
    if (idx >= 0) {
      currentList[idx] = { ...currentList[idx], usageDescription: nextText.trim() || currentText };
    } else {
      currentList.push({
        id: asset.id,
        scope,
        fileType: asset.fileType,
        filename: asset.filename,
        groupLabel: asset.groupLabel,
        usageDescription: nextText.trim() || currentText,
        storage_path: asset.storage_path || undefined,
        relative_path: asset.relative_path || undefined,
        url: asset.url || undefined,
      });
    }
    await updateUserBrand(user.uid, activeBrand.id, { favoriteAssets: currentList });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !user?.uid || !activeBrand) return;
    const brandSlug = activeBrand.brandKey || activeBrand.id;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const relativePath = `${activeType}/${file.name}`;
        const storagePath = `users/${user.uid}/brands/${brandSlug}/${relativePath}`;
        const storageRef = ref(storage, storagePath);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);

        const docRef = await addDoc(
          collection(db, 'users', user.uid, 'brands', activeBrand.id, 'assets'),
          {
            uid: user.uid,
            brand_id: brandSlug,
            filename: file.name,
            relative_path: relativePath,
            storage_path: storagePath,
            url,
            category: activeType,
            size_bytes: file.size,
            updated_at: serverTimestamp(),
          }
        );
        setUrlMap((prev) => ({ ...prev, [docRef.id]: url }));
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (assetId: string) => {
    if (!user?.uid || !activeBrandId || scope !== 'brand') return;
    await deleteDoc(doc(db, 'users', user.uid, 'brands', activeBrandId, 'assets', assetId));
  };

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const toggleSelectAsset = (assetId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(assetId)) next.delete(assetId);
      else next.add(assetId);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (!user?.uid || !activeBrandId || scope !== 'brand' || selectedIds.size === 0 || bulkDeleting) {
      return;
    }
    const ids = Array.from(selectedIds);
    if (!window.confirm(`Excluir permanentemente ${ids.length} mídia(s) selecionada(s)?`)) {
      return;
    }
    setBulkDeleting(true);
    try {
      await Promise.all(
        ids.map((id) =>
          deleteDoc(doc(db, 'users', user.uid, 'brands', activeBrandId, 'assets', id)).catch(() => {})
        )
      );
      setSelectedIds(new Set());
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleCopyUrl = async (asset: ResolvedAsset) => {
    if (!asset.url) return;
    await navigator.clipboard.writeText(asset.url);
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const renderAudioPlayer = (asset: ResolvedAsset) => {
    const isPlaying = playingAudioId === asset.id;
    const totalDur = asset.durationSec || durationMap[asset.id] || 0;
    return (
      <div
        className={`w-full h-full p-4 flex flex-col justify-between transition-colors ${
          isPlaying
            ? 'bg-gradient-to-br from-[#0a0a0a] via-[#0a0a0a] to-[#050505]'
            : 'bg-gradient-to-br from-zinc-900/90 to-[#050505]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pr-8">
          <span className="px-2 py-0.5 rounded-md bg-zinc-500/15 border border-zinc-500/30 text-[10px] font-bold text-zinc-300 truncate">
            {asset.groupLabel}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!asset.url}
            onClick={() => handleTogglePlay(asset)}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
              !asset.url
                ? 'bg-zinc-800 text-zinc-600'
                : isPlaying
                  ? 'bg-gold-400 text-zinc-950 shadow-lg shadow-gold-500/30'
                  : 'bg-gold-600 hover:bg-gold-500 text-black'
            }`}
          >
            {!asset.url ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <div className="flex-1 min-w-0 space-y-1">
            <input
              type="range"
              min={0}
              max={totalDur > 0 ? totalDur : 100}
              step={0.1}
              value={isPlaying ? audioCurrentTime : 0}
              onChange={handleSeek}
              disabled={!isPlaying}
              className="w-full accent-gold-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
            />
            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
              <span>{isPlaying ? formatTime(audioCurrentTime) : '0:00'}</span>
              <span>{formatTime(totalDur)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header do Cofre de Arquivos — Sem seletor de marca duplicado (controlado no topo) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl md:text-2xl font-black text-white flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-gold-400" />
            Arquivos & Cofre de Mídia
          </h2>
          <p className="text-xs md:text-sm text-zinc-400 mt-1">
            Logomarcas, imagens, vídeos, trilhas e SFX sincronizados com a marca ativa no topo.{' '}
            <span className="text-emerald-300 font-semibold">Essenciais</span> entram em todo vídeo;{' '}
            <span className="text-gold-300 font-semibold">Favoritos</span> ficam no topo.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto shrink-0">
          {/* Toggle Escopo: Da Marca Ativa vs Plataforma (Globais) */}
          <div className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-800 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setScope('brand');
                setSelectedGroup('ALL');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                scope === 'brand' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              {activeBrand ? activeBrand.name : 'Da Marca Ativa'}
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('global');
                setSelectedGroup('ALL');
                if (activeType === 'image' || activeType === 'video' || activeType === 'code') {
                  setActiveType('sfx');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                scope === 'global' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Globais da Plataforma
            </button>
          </div>

          {scope === 'brand' && activeBrand && (
            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-bold shadow-lg hover:opacity-95 transition-opacity">
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploading ? 'Enviando...' : `Enviar ${activeTypeMeta.label}`}
              <input
                type="file"
                multiple
                accept={activeTypeMeta.accept}
                onChange={handleUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* Sub-abas por Tipo de Arquivo */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex flex-wrap gap-2">
          {TYPE_TABS.map((tab) => {
            const Icon = tab.icon;
            const count = resolvedAllAssets.filter((a) => a.fileType === tab.id).length;
            const isActive = activeType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveType(tab.id);
                  setSelectedGroup('ALL');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                  isActive
                    ? 'bg-gold-500/15 text-gold-300 border-gold-500/40'
                    : 'bg-zinc-900/40 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
                <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] text-zinc-300">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {activeBrand && (
          <button
            type="button"
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              onlyFavorites
                ? 'bg-gold-500/15 text-gold-300 border-gold-400/50'
                : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-gold-300'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-gold-400' : ''}`} />
            Favoritos de {activeBrand.name}
          </button>
        )}
      </div>

      {availableGroups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-500 font-semibold">Categorias:</span>
          <button
            type="button"
            onClick={() => setSelectedGroup('ALL')}
            className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
              selectedGroup === 'ALL'
                ? 'bg-gold-500/15 text-gold-300 border-gold-500/40'
                : 'bg-zinc-900/50 text-zinc-400 border-zinc-800 hover:text-white'
            }`}
          >
            Todos ({typeAssets.length})
          </button>
          {availableGroups.map((grp) => (
            <button
              key={grp}
              type="button"
              onClick={() => setSelectedGroup(grp)}
              className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                selectedGroup === grp
                  ? 'bg-gold-500/15 text-gold-300 border-gold-500/40'
                  : 'bg-zinc-900/50 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              {grp}
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      {scope === 'brand' && !activeBrand ? (
        <div className="p-10 rounded-2xl bg-[#0a0a0a] border border-zinc-800 text-center space-y-2">
          <Building2 className="w-9 h-9 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-white">Nenhuma marca selecionada no cabeçalho</p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Escolha uma marca no seletor global do topo da tela para ver seus arquivos e logomarcas, ou clique em <strong>Globais da Plataforma</strong> acima para ouvir trilhas e efeitos sonoros oficiais.
          </p>
        </div>
      ) : displayedAssets.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#0a0a0a] border border-zinc-800/80 text-center text-xs text-zinc-500">
          Nenhum arquivo encontrado em <strong>{activeTypeMeta.label}</strong>.
        </div>
      ) : (
        <>
        {scope === 'brand' && displayedAssets.length > 0 && (
          <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#0a0a0a] border border-zinc-800/90 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.size === displayedAssets.length) {
                    setSelectedIds(new Set());
                  } else {
                    setSelectedIds(new Set(displayedAssets.map((a) => a.id)));
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 transition"
              >
                {selectedIds.size === displayedAssets.length
                  ? 'Desmarcar todos'
                  : `Selecionar todos (${displayedAssets.length})`}
              </button>
              {selectedIds.size > 0 && (
                <span className="text-xs font-semibold text-zinc-400">
                  {selectedIds.size} selecionado(s)
                </span>
              )}
            </div>
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:text-white"
                >
                  Limpar
                </button>
                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={() => void handleBulkDelete()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black disabled:opacity-60 transition"
                >
                  {bulkDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  Excluir selecionados ({selectedIds.size})
                </button>
              </div>
            )}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {displayedAssets.map((asset) => {
            const isEss = essentialIds.has(asset.id);
            const isFav = favoriteIds.has(asset.id);
            const isChecked = selectedIds.has(asset.id);
            const favMeta = favoriteAssetsMap.get(asset.id);
            return (
              <div
                key={asset.id}
                className={`rounded-2xl bg-[#0a0a0a] border overflow-hidden flex flex-col justify-between transition ${
                  isChecked
                    ? 'border-rose-500/70 ring-1 ring-rose-500/50'
                    : isEss
                      ? 'border-emerald-400/50'
                      : isFav
                        ? 'border-gold-400/40'
                        : 'border-zinc-800'
                }`}
              >
                <div className="aspect-video bg-[#050505] flex items-center justify-center overflow-hidden relative">
                  {scope === 'brand' && (
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-2 left-2 z-20 flex items-center justify-center w-6 h-6 rounded-lg bg-black/70 border border-zinc-700 hover:border-gold-400 cursor-pointer"
                      title="Selecionar para exclusão em massa"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectAsset(asset.id)}
                        className="w-3.5 h-3.5 accent-rose-500 cursor-pointer"
                      />
                    </label>
                  )}
                  {isEss && (
                    <span className={`absolute top-2 ${scope === 'brand' ? 'left-10' : 'left-2'} z-10 px-2 py-0.5 rounded-md bg-emerald-500/90 text-black text-[9px] font-black uppercase tracking-wider shadow`}>
                      ESSENCIAL
                    </span>
                  )}
                  {activeBrand && (
                    <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleEssential(asset)}
                        title={
                          isEss
                            ? `Remover dos Essenciais de ${activeBrand.name}`
                            : `Marcar como Essencial de ${activeBrand.name}`
                        }
                        className={`p-1.5 rounded-lg backdrop-blur-md transition-colors ${
                          isEss
                            ? 'text-emerald-300 bg-emerald-500/25 border border-emerald-400/50'
                            : 'text-zinc-300 bg-black/55 hover:text-emerald-300 border border-white/10'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(asset)}
                        title={
                          isFav
                            ? `Remover dos favoritos de ${activeBrand.name}`
                            : `Favoritar para ${activeBrand.name}`
                        }
                        className={`p-1.5 rounded-lg backdrop-blur-md transition-colors ${
                          isFav
                            ? 'text-gold-400 bg-gold-500/20 border border-gold-400/40'
                            : 'text-zinc-300 bg-black/55 hover:text-gold-300 border border-white/10'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-gold-400' : ''}`} />
                      </button>
                    </div>
                  )}

                  {asset.fileType === 'code' ? (
                    <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center bg-gradient-to-br from-zinc-900 to-[#050505]">
                      <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center mb-1.5">
                        <FileCode2 className="w-5 h-5 text-gold-400" />
                      </div>
                      <span className="px-2 py-0.5 rounded bg-gold-500/20 text-gold-300 text-[10px] font-mono font-bold">
                        .{asset.ext}
                      </span>
                      <span className="text-[11px] text-zinc-400 font-mono mt-1 truncate max-w-full px-2">
                        {asset.filename}
                      </span>
                    </div>
                  ) : asset.fileType === 'music' || asset.fileType === 'sfx' ? (
                    renderAudioPlayer(asset)
                  ) : !asset.url ? (
                    <Loader2 className="w-5 h-5 animate-spin text-zinc-600" />
                  ) : asset.fileType === 'video' ? (
                    <video
                      src={asset.url}
                      controls
                      preload="metadata"
                      playsInline
                      className="w-full h-full object-cover bg-black"
                    />
                  ) : (
                    <img
                      src={asset.url}
                      alt={asset.filename}
                      className="w-full h-full object-contain p-2 bg-black"
                    />
                  )}
                </div>

                <div className="p-3 flex items-center justify-between gap-2 border-t border-zinc-800/80">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-200 truncate" title={asset.relative_path}>
                      {asset.filename}
                    </p>
                    <p className="text-[10px] text-zinc-500 truncate">
                      {asset.groupLabel}
                      {asset.size_bytes ? ` • ${formatBytes(asset.size_bytes)}` : ''}
                    </p>
                    {isFav && (
                      <button
                        type="button"
                        onClick={() => handleEditFavoriteDescription(asset)}
                        className="text-[10px] text-gold-300/90 hover:text-gold-200 truncate block text-left mt-0.5 max-w-full"
                      >
                        ★ {favMeta?.usageDescription || 'Editar descrição de uso...'}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {asset.url && (
                      <a
                        href={asset.url}
                        target="_blank"
                        rel="noreferrer"
                        title="Abrir arquivo"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(asset)}
                      title="Copiar URL"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-gold-400 hover:bg-zinc-800"
                    >
                      {copiedId === asset.id ? (
                        <Check className="w-3.5 h-3.5 text-gold-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {scope === 'brand' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(asset.id)}
                        title="Excluir"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </>
      )}
    </div>
  );
}
