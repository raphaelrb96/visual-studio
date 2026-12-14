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
  Box,
  FileCode2,
  Loader2,
  Building2,
  ExternalLink,
  Play,
  Pause,
  Star,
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
import {
  BrandFavoriteAsset,
  subscribeUserBrands,
  updateUserBrand,
  UserBrandKit,
} from '@/lib/brands-db';
import Select from '@/components/ui/Select';

type AssetTypeCategory = 'image' | 'video' | 'music' | 'sfx' | '3d' | 'code';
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
  { id: 'image', label: 'Imagens', icon: ImageIcon, accept: 'image/*,.svg' },
  { id: 'video', label: 'Vídeos', icon: Film, accept: 'video/*' },
  { id: 'music', label: 'Trilhas Sonoras', icon: Music, accept: 'audio/*' },
  { id: 'sfx', label: 'Efeitos Sonoros', icon: Music, accept: 'audio/*' },
  { id: '3d', label: 'Modelos 3D', icon: Box, accept: '.glb,.gltf,.obj,.fbx' },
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
  if (docCategory === 'model-3d' || docCategory === '3d') return '3d';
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
  if (['glb', 'gltf', 'obj', 'fbx', 'usdz'].includes(ext)) return '3d';
  if (
    [
      'md',
      'json',
      'html',
      'htm',
      'css',
      'js',
      'ts',
      'tsx',
      'jsx',
      'txt',
      'yaml',
      'yml',
      'xml',
    ].includes(ext)
  ) {
    return 'code';
  }
  return 'image';
}

function formatGroupLabel(raw?: string): string {
  if (!raw) return 'Geral';
  return raw
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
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

export default function MediaLibraryPage() {
  const { user } = useAuth();
  const [scope, setScope] = useState<MediaScope>('brand');
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [activeType, setActiveType] = useState<AssetTypeCategory>('image');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [brandRawAssets, setBrandRawAssets] = useState<RawAssetDoc[]>([]);
  const [globalRawAssets, setGlobalRawAssets] = useState<RawAssetDoc[]>([]);
  const [urlMap, setUrlMap] = useState<Record<string, string>>({});
  const [durationMap, setDurationMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Player único global (nunca sobrepõe áudio)
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      setSelectedBrandId((prev) =>
        list.length > 0 && !list.some((b) => b.id === prev) ? list[0].id : prev
      );
      setLoading(false);
    });
    return () => unsub();
  }, [user?.uid]);

  // Assets da Marca selecionada
  useEffect(() => {
    if (!user?.uid || !selectedBrandId) {
      setBrandRawAssets([]);
      return;
    }

    const colRef = collection(
      db,
      'users',
      user.uid,
      'brands',
      selectedBrandId,
      'assets'
    );

    const unsub = onSnapshot(
      colRef,
      (snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
        const list: RawAssetDoc[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            uid: user.uid,
            brand_id: selectedBrandId,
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
  }, [user?.uid, selectedBrandId]);

  // Assets Globais (lê model-3d, audios e sons unificados)
  useEffect(() => {
    if (scope !== 'global') return;
    const byCat = new Map<string, RawAssetDoc[]>();
    const emit = () => {
      const merged: RawAssetDoc[] = [];
      byCat.forEach((arr) => merged.push(...arr));
      setGlobalRawAssets(merged);
    };

    const cats = ['model-3d', 'audios', 'sons'] as const;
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
              url: data.url ? String(data.url) : data.downloadUrl ? String(data.downloadUrl) : undefined,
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
          const targetPath = rawPath.startsWith('gs://')
            ? rawPath
            : rawPath.replace(/^\/+/, '');
          if (!targetPath) return;
          try {
            const url = await getDownloadURL(ref(storage, targetPath));
            updates[asset.id] = url;
          } catch {
            // ignore inaccessible path
          }
        })
      );

      if (!cancelled && Object.keys(updates).length > 0) {
        setUrlMap((prev) => ({ ...prev, ...updates }));
      }
    };

    resolveUrls();
    return () => {
      cancelled = true;
    };
  }, [brandRawAssets, globalRawAssets, urlMap]);

  // Precarrega duração total dos áudios visíveis assim que têm URL HTTPS
  const activeRawList = scope === 'global' ? globalRawAssets : brandRawAssets;

  const resolvedAllAssets = useMemo<ResolvedAsset[]>(() => {
    return activeRawList.map((a) => {
      const fileType = classifyByType(
        a.filename,
        a.category,
        a.relative_path,
        a.subcategory
      );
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

  const activeBrand = brands.find((b) => b.id === selectedBrandId) || null;
  const favoriteAssetsMap = useMemo(() => {
    const map = new Map<string, BrandFavoriteAsset>();
    for (const f of activeBrand?.favoriteAssets || []) {
      map.set(f.id, f);
    }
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
      if (a.groupLabel && a.groupLabel !== 'Geral') {
        groups.add(a.groupLabel);
      }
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

    // Prioriza favoritos da marca no topo em qualquer consulta/aba
    if (activeBrand) {
      list = [...list].sort((a, b) => {
        const fa = favoriteIds.has(a.id) ? 0 : 1;
        const fb = favoriteIds.has(b.id) ? 0 : 1;
        return fa - fb;
      });
    }

    return list;
  }, [typeAssets, selectedGroup, onlyFavorites, activeBrand, favoriteIds]);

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
    audio.addEventListener('timeupdate', () => {
      setAudioCurrentTime(audio.currentTime || 0);
    });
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
      return `Efeito sonoro de ${asset.groupLabel} (${asset.filename}) — aplicar quando houver ação ou transição correspondente a ${asset.groupLabel}.`;
    }
    if (asset.fileType === 'music') {
      return `Trilha sonora estilo ${asset.groupLabel} (${asset.filename}) — manter contínua durante blocos desse clima narrativo.`;
    }
    return `Asset ${asset.fileType.toUpperCase()} (${asset.groupLabel}) — usar como referência ou elemento visual padrão da marca.`;
  };

  const handleToggleFavorite = async (asset: ResolvedAsset) => {
    if (!user?.uid || !activeBrand) return;
    const currentList = [...(activeBrand.favoriteAssets || [])];
    const currentAudioIds = new Set(activeBrand.favoriteAudioIds || []);
    const existsIdx = currentList.findIndex((f) => f.id === asset.id);

    if (existsIdx >= 0 || currentAudioIds.has(asset.id)) {
      const nextList = currentList.filter((f) => f.id !== asset.id);
      currentAudioIds.delete(asset.id);
      await updateUserBrand(user.uid, activeBrand.id, {
        favoriteAssets: nextList,
        favoriteAudioIds: Array.from(currentAudioIds),
      });
    } else {
      const newFav: BrandFavoriteAsset = {
        id: asset.id,
        scope,
        fileType: asset.fileType,
        filename: asset.filename,
        groupLabel: asset.groupLabel,
        usageDescription: defaultUsageDescription(asset),
        storage_path: asset.storage_path || undefined,
        relative_path: asset.relative_path || undefined,
        url: asset.url || undefined,
      };
      currentList.push(newFav);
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
    if (!user?.uid || !selectedBrandId || scope !== 'brand') return;
    await deleteDoc(
      doc(db, 'users', user.uid, 'brands', selectedBrandId, 'assets', assetId)
    );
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
            ? 'bg-gradient-to-br from-indigo-950/70 via-[#0b101d] to-cyan-950/50'
            : 'bg-gradient-to-br from-slate-900/90 to-[#070b15]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pr-8">
          <span className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-[10px] font-bold text-violet-300 truncate">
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
                ? 'bg-slate-800 text-slate-600'
                : isPlaying
                ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/30'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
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
              className="w-full accent-cyan-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>{isPlaying ? formatTime(audioCurrentTime) : '0:00'}</span>
              <span>{formatTime(totalDur)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <FolderOpen className="w-6 h-6 text-cyan-400" />
            Biblioteca de Mídia
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Classificação por tipo de arquivo, categorias reais do acervo e favoritos por marca.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Seletor de Escopo */}
          <Select
            value={scope}
            onChange={(val) => {
              setScope(val as MediaScope);
              setSelectedGroup('ALL');
            }}
            options={[
              { value: 'brand', label: 'Assets da Marca' },
              { value: 'global', label: 'Assets Globais' },
            ]}
            className="min-w-[160px]"
          />

          {/* Seletor de Marca */}
          {brands.length > 0 && (
            <Select
              value={selectedBrandId}
              onChange={(val) => {
                setSelectedBrandId(val);
                setSelectedGroup('ALL');
              }}
              options={brands.map((b) => ({ value: b.id, label: b.name }))}
              className="min-w-[160px]"
            />
          )}

          {scope === 'brand' && activeBrand && (
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold shadow-lg hover:opacity-95 transition-opacity">
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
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

      {/* Abas SÓ por Tipo de Arquivo */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex flex-wrap gap-2">
          {TYPE_TABS.map((tab) => {
            const Icon = tab.icon;
            const count = resolvedAllAssets.filter((a) => a.fileType === tab.id).length;
            const isActive = activeType === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveType(tab.id);
                  setSelectedGroup('ALL');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'bg-slate-900/40 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300">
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
                ? 'bg-amber-500/15 text-amber-300 border-amber-400/50'
                : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-amber-300'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-amber-400' : ''}`} />
            Favoritos de {activeBrand.name}
          </button>
        )}
      </div>

      {/* Filtros baseados nos metadados reais do documento (subcategory / type) */}
      {availableGroups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-semibold">Categorias:</span>
          <button
            onClick={() => setSelectedGroup('ALL')}
            className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
              selectedGroup === 'ALL'
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Todos ({typeAssets.length})
          </button>
          {availableGroups.map((grp) => (
            <button
              key={grp}
              onClick={() => setSelectedGroup(grp)}
              className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                selectedGroup === grp
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                  : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {grp}
            </button>
          ))}
        </div>
      )}

      {/* Grid de Assets */}
      {loading && scope === 'brand' ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando biblioteca de mídia...</span>
        </div>
      ) : scope === 'brand' && brands.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800 text-center space-y-2">
          <Building2 className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">Nenhuma marca encontrada</p>
          <p className="text-xs text-slate-400">
            Crie uma marca em <strong>Marcas & Brand Kits</strong> ou mude o seletor acima para <strong>Assets Globais</strong>.
          </p>
        </div>
      ) : displayedAssets.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800/80 text-center text-xs text-slate-500">
          Nenhum arquivo encontrado em <strong>{activeTypeMeta.label}</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {displayedAssets.map((asset) => {
            const isFav = favoriteIds.has(asset.id);
            const favMeta = favoriteAssetsMap.get(asset.id);
            return (
            <div
              key={asset.id}
              className={`rounded-2xl bg-[#0b101d] border overflow-hidden flex flex-col justify-between ${
                isFav ? 'border-amber-400/40' : 'border-slate-800'
              }`}
            >
              <div className="aspect-video bg-[#060913] flex items-center justify-center overflow-hidden relative">
                {activeBrand && (
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(asset)}
                    title={
                      isFav
                        ? `Remover dos favoritos de ${activeBrand.name}`
                        : `Favoritar para ${activeBrand.name} (enviar em todos os prompts)`
                    }
                    className={`absolute top-2 right-2 z-10 p-1.5 rounded-lg backdrop-blur-md transition-colors ${
                      isFav
                        ? 'text-amber-400 bg-amber-500/20 border border-amber-400/40'
                        : 'text-slate-300 bg-black/55 hover:text-amber-300 border border-white/10'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                  </button>
                )}
                {asset.fileType === 'code' ? (
                  <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center bg-gradient-to-br from-slate-900 to-[#080d1a]">
                    <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mb-2">
                      <FileCode2 className="w-5 h-5 text-indigo-400" />
                    </div>
                    <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-mono font-bold">
                      .{asset.ext}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono mt-1.5 truncate max-w-full px-2">
                      {asset.filename}
                    </span>
                  </div>
                ) : asset.fileType === '3d' ? (
                  <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center bg-gradient-to-br from-slate-900 to-[#080d1a]">
                    <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mb-2">
                      <Box className="w-5 h-5 text-cyan-400" />
                    </div>
                    <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-mono font-bold">
                      3D • .{asset.ext}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono mt-1.5 truncate max-w-full px-2">
                      {asset.filename}
                    </span>
                  </div>
                ) : asset.fileType === 'music' || asset.fileType === 'sfx' ? (
                  renderAudioPlayer(asset)
                ) : !asset.url ? (
                  <Loader2 className="w-5 h-5 animate-spin text-slate-600" />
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

              {/* Rodapé do Card */}
              <div className="p-3 flex items-center justify-between gap-2 border-t border-slate-800/80">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-200 truncate" title={asset.relative_path}>
                    {asset.filename}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {asset.groupLabel}
                    {asset.size_bytes ? ` • ${formatBytes(asset.size_bytes)}` : ''}
                  </p>
                  {isFav && (
                    <button
                      type="button"
                      onClick={() => handleEditFavoriteDescription(asset)}
                      title="Editar descrição de uso para a IA"
                      className="text-[10px] text-amber-300/90 hover:text-amber-200 truncate block text-left mt-0.5 max-w-full"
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
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    onClick={() => handleCopyUrl(asset)}
                    title="Copiar URL"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-800"
                  >
                    {copiedId === asset.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {scope === 'brand' && (
                    <button
                      onClick={() => handleDelete(asset.id)}
                      title="Excluir"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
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
      )}
    </div>
  );
}
