'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';

type AssetTypeCategory = 'image' | 'video' | 'audio' | '3d' | 'code';
type MediaScope = 'brand' | 'global';
type GlobalCategory = 'model-3d' | 'audios' | 'sons' | 'brolls' | 'overlays';

const GLOBAL_CATEGORIES: Array<{ id: GlobalCategory; label: string }> = [
  { id: 'model-3d', label: 'model-3d (Modelos 3D)' },
  { id: 'audios', label: 'audios (Trilhas)' },
  { id: 'sons', label: 'sons (SFX)' },
];

interface UserBrandAssetDoc {
  id: string;
  uid: string;
  brand_id: string;
  filename: string;
  relative_path: string;
  storage_path: string;
  url?: string;
  gs_url?: string;
  size_bytes?: number;
  updated_at?: unknown;
}

interface ResolvedAsset extends UserBrandAssetDoc {
  category: AssetTypeCategory;
  directory: string;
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
  { id: 'audio', label: 'Áudios', icon: Music, accept: 'audio/*' },
  { id: '3d', label: 'Modelos 3D', icon: Box, accept: '.glb,.gltf,.obj,.fbx' },
  { id: 'code', label: 'Códigos & Docs', icon: FileCode2, accept: '.md,.json,.html,.css,.js,.ts,.txt' },
];

function isHttpUrl(u?: string): boolean {
  return Boolean(u && /^https?:\/\//i.test(u));
}

function getExtension(filename: string): string {
  const parts = (filename || '').toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function classifyByType(filename: string): AssetTypeCategory {
  const ext = getExtension(filename);
  if (['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) return 'audio';
  if (['glb', 'gltf', 'obj', 'fbx', 'usdz'].includes(ext)) return '3d';
  if (['md', 'json', 'html', 'htm', 'css', 'js', 'ts', 'tsx', 'jsx', 'txt', 'yaml', 'yml', 'xml'].includes(ext)) {
    return 'code';
  }
  return 'image';
}

function getDirectoryFromPath(relativePath: string): string {
  if (!relativePath) return '/';
  const idx = relativePath.lastIndexOf('/');
  return idx > 0 ? relativePath.slice(0, idx) : '/';
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function MediaLibraryPage() {
  const { user } = useAuth();
  const [scope, setScope] = useState<MediaScope>('brand');
  const [globalCategory, setGlobalCategory] = useState<GlobalCategory>('model-3d');
  const [globalAssets, setGlobalAssets] = useState<ResolvedAsset[]>([]);
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [activeType, setActiveType] = useState<AssetTypeCategory>('image');
  const [selectedDir, setSelectedDir] = useState<string>('ALL');
  const [rawAssets, setRawAssets] = useState<UserBrandAssetDoc[]>([]);
  const [urlMap, setUrlMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  useEffect(() => {
    if (!user?.uid || !selectedBrandId) {
      setRawAssets([]);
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
      (snapshot: { docs: Array<{ id: string; data: () => unknown }> }) => {
        const list: UserBrandAssetDoc[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<UserBrandAssetDoc, 'id'>),
          id: d.id,
          brand_id: selectedBrandId,
        }));
        setRawAssets(list);
      },
      (err: unknown) => {
        console.error('[MediaLibraryPage] brand assets error:', err);
        setRawAssets([]);
      }
    );

    return () => unsub();
  }, [user?.uid, selectedBrandId]);

  useEffect(() => {
    if (scope !== 'global') return;
    const colRef = collection(db, 'assets', globalCategory, 'items');
    const unsub = onSnapshot(
      colRef,
      (snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
        const list: ResolvedAsset[] = snapshot.docs.map((d) => {
          const data = d.data();
          const filename = String(data.filename || data.name || data.file || d.id);
          const rawUrl = String(data.url || data.downloadUrl || '');
          const subcategory = data.subcategory ? String(data.subcategory) : globalCategory;
          const cat: AssetTypeCategory =
            globalCategory === 'model-3d' ? '3d' : classifyByType(filename);
          return {
            id: d.id,
            uid: 'global',
            brand_id: 'global',
            filename,
            relative_path: String(data.relative_path || `${globalCategory}/${filename}`),
            storage_path: String(data.storage_path || ''),
            url: rawUrl,
            size_bytes: typeof data.size_bytes === 'number' ? data.size_bytes : undefined,
            category: cat,
            directory: subcategory,
            ext: getExtension(filename).toUpperCase() || 'FILE',
          };
        });
        setGlobalAssets(list);
      },
      (err: unknown) => {
        console.error(`[MediaLibraryPage:global:${globalCategory}] error:`, err);
        setGlobalAssets([]);
      }
    );
    return () => unsub();
  }, [scope, globalCategory]);

  useEffect(() => {
    let cancelled = false;
    const resolveUrls = async () => {
      const allPending = [...rawAssets, ...globalAssets];
      const missing = allPending.filter(
        (a) => (a.storage_path || a.gs_url || (a.url && !isHttpUrl(a.url))) && !isHttpUrl(a.url) && !urlMap[a.id]
      );
      if (missing.length === 0) return;

      const updates: Record<string, string> = {};

      await Promise.all(
        missing.map(async (asset) => {
          const rawPath = asset.storage_path || asset.gs_url || (!isHttpUrl(asset.url) ? asset.url : '') || '';
          const targetPath = rawPath.startsWith('gs://') ? rawPath : rawPath.replace(/^\/+/, '');
          if (!targetPath) return;
          try {
            const url = await getDownloadURL(ref(storage, targetPath));
            updates[asset.id] = url;
          } catch (err) {
            console.warn('[resolveUrls] Falha ao obter URL:', targetPath, err);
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
  }, [rawAssets, globalAssets, urlMap]);

  const activeBrand = brands.find((b) => b.id === selectedBrandId) || null;

  const brandAssets = useMemo<ResolvedAsset[]>(() => {
    if (!activeBrand) return [];
    const keys = new Set(
      [activeBrand.id, activeBrand.brandKey, activeBrand.name?.toLowerCase()]
        .filter(Boolean)
        .map((k) => String(k).toLowerCase())
    );

    return rawAssets
      .filter((a) => keys.has(String(a.brand_id || '').toLowerCase()))
      .map((a) => ({
        ...a,
        category: classifyByType(a.filename),
        directory: getDirectoryFromPath(a.relative_path),
        ext: getExtension(a.filename).toUpperCase() || 'FILE',
        url: (isHttpUrl(a.url) ? a.url : '') || urlMap[a.id] || '',
      }));
  }, [rawAssets, activeBrand, urlMap]);

  const typeAssets = useMemo(
    () => brandAssets.filter((a) => a.category === activeType),
    [brandAssets, activeType]
  );

  const availableDirs = useMemo(() => {
    const dirs = new Set<string>();
    typeAssets.forEach((a) => dirs.add(a.directory));
    return Array.from(dirs).sort();
  }, [typeAssets]);

  const displayedAssets = useMemo(() => {
    if (scope === 'global') {
      return globalAssets.map((a) => ({
        ...a,
        url: (isHttpUrl(a.url) ? a.url : '') || urlMap[a.id] || '',
      }));
    }
    if (selectedDir === 'ALL') return typeAssets;
    return typeAssets.filter((a) => a.directory === selectedDir);
  }, [scope, globalAssets, urlMap, typeAssets, selectedDir]);

  const activeTypeMeta = TYPE_TABS.find((t) => t.id === activeType)!;

  const handleTypeChange = (typeId: AssetTypeCategory) => {
    setActiveType(typeId);
    setSelectedDir('ALL');
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !user?.uid || !activeBrand) return;

    const brandSlug = activeBrand.brandKey || activeBrand.id;
    const targetFolder = selectedDir !== 'ALL' ? selectedDir : activeType;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const relativePath = `${targetFolder}/${file.name}`;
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
            size_bytes: file.size,
            updated_at: serverTimestamp(),
          }
        );

        setUrlMap((prev) => ({ ...prev, [docRef.id]: url }));
      }
    } catch (err) {
      console.error('[handleUpload] Erro ao enviar asset:', err);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (assetId: string) => {
    if (!user?.uid || !selectedBrandId) return;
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

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <FolderOpen className="w-6 h-6 text-cyan-400" />
            Biblioteca de Mídia
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Classificação automática por tipo de arquivo, com filtro por diretório dentro de cada marca.
          </p>
        </div>

        {activeBrand && (
          <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold shadow-lg hover:opacity-95 transition-opacity">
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

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setScope('brand')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            scope === 'brand'
              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
              : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
          }`}
        >
          Assets da Marca
        </button>
        <button
          onClick={() => setScope('global')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            scope === 'global'
              ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40'
              : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
          }`}
        >
          Assets Globais (assets/)
        </button>
      </div>

      {scope === 'global' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
            {GLOBAL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setGlobalCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all ${
                  globalCategory === cat.id
                    ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40'
                    : 'bg-slate-900/40 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                assets/{cat.label}
              </button>
            ))}
          </div>

          {displayedAssets.length === 0 ? (
            <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800/80 text-center text-xs text-slate-500">
              Nenhum asset encontrado em <code>assets/{globalCategory}/items</code>.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {displayedAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-2xl bg-[#0b101d] border border-slate-800 overflow-hidden flex flex-col justify-between"
                >
                  <div className="aspect-video bg-[#060913] flex items-center justify-center overflow-hidden relative">
                    {asset.category === '3d' ? (
                      <div className="text-center p-4">
                        <Box className="w-7 h-7 text-cyan-400 mx-auto mb-1" />
                        <span className="text-[11px] font-mono text-cyan-300">.{asset.ext}</span>
                      </div>
                    ) : !asset.url ? (
                      <Loader2 className="w-5 h-5 animate-spin text-slate-600" />
                    ) : asset.category === 'audio' ? (
                      <div className="w-full h-full p-4 flex flex-col items-center justify-center gap-2">
                        <Music className="w-7 h-7 text-violet-400" />
                        <audio src={asset.url} controls preload="metadata" className="w-full" />
                      </div>
                    ) : asset.category === 'video' ? (
                      <video
                        src={asset.url}
                        controls
                        preload="metadata"
                        playsInline
                        className="w-full h-full object-cover bg-black"
                      />
                    ) : (
                      <img src={asset.url} alt={asset.filename} className="w-full h-full object-contain p-2 bg-black" />
                    )}
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2 border-t border-slate-800/80">
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-slate-200 truncate block">{asset.filename}</span>
                      <span className="text-[10px] font-mono text-slate-500 truncate block">{asset.directory}</span>
                    </div>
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
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando marcas e mídias...</span>
        </div>
      ) : brands.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800 text-center space-y-2">
          <Building2 className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">Nenhuma marca encontrada</p>
          <p className="text-xs text-slate-400">
            Crie uma marca em <strong>Marcas & Brand Kits</strong> para visualizar seus assets.
          </p>
        </div>
      ) : (
        <>
          {/* Seletor de Marca */}
          <div className="flex flex-wrap gap-2">
            {brands.map((b) => (
              <button
                key={b.id}
                onClick={() => {
                  setSelectedBrandId(b.id);
                  setSelectedDir('ALL');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                  selectedBrandId === b.id
                    ? 'bg-slate-800 text-white border-cyan-500/50'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: b.accentColor || '#1C75BC' }}
                />
                {b.name}
              </button>
            ))}
          </div>

          {/* Abas por TIPO DE ARQUIVO */}
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
            {TYPE_TABS.map((tab) => {
              const Icon = tab.icon;
              const count = brandAssets.filter((a) => a.category === tab.id).length;
              const isActive = activeType === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTypeChange(tab.id)}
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

          {/* Sub-filtro de Diretórios dentro do Tipo */}
          {availableDirs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-semibold">Diretórios:</span>
              <button
                onClick={() => setSelectedDir('ALL')}
                className={`px-2.5 py-1 rounded-lg font-mono border transition-colors ${
                  selectedDir === 'ALL'
                    ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40'
                    : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                Todos ({typeAssets.length})
              </button>
              {availableDirs.map((dir) => (
                <button
                  key={dir}
                  onClick={() => setSelectedDir(dir)}
                  className={`px-2.5 py-1 rounded-lg font-mono border transition-colors ${
                    selectedDir === dir
                      ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40'
                      : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {dir}/
                </button>
              ))}
            </div>
          )}

          {/* Grid de Assets */}
          {displayedAssets.length === 0 ? (
            <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800/80 text-center text-xs text-slate-500">
              Nenhum arquivo do tipo <strong>{activeTypeMeta.label}</strong> encontrado para esta marca.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {displayedAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-2xl bg-[#0b101d] border border-slate-800 overflow-hidden flex flex-col justify-between"
                >
                  {/* Preview padronizado por tipo */}
                  <div className="aspect-video bg-[#060913] flex items-center justify-center overflow-hidden relative">
                    {asset.category === 'code' ? (
                      <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center bg-gradient-to-br from-slate-900 to-[#080d1a]">
                        <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mb-2">
                          <FileCode2 className="w-5 h-5 text-indigo-400" />
                        </div>
                        <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-mono font-bold">
                          .{asset.ext}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono mt-1.5 truncate max-w-full px-2">
                          {asset.relative_path}
                        </span>
                      </div>
                    ) : asset.category === '3d' ? (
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
                    ) : !asset.url ? (
                      <Loader2 className="w-5 h-5 animate-spin text-slate-600" />
                    ) : asset.category === 'video' ? (
                      <video
                        src={asset.url}
                        controls
                        preload="metadata"
                        playsInline
                        className="w-full h-full object-cover bg-black"
                      />
                    ) : asset.category === 'audio' ? (
                      <div className="w-full h-full p-4 flex flex-col items-center justify-center gap-2">
                        <Music className="w-7 h-7 text-violet-400" />
                        <audio src={asset.url} controls preload="metadata" className="w-full" />
                      </div>
                    ) : (
                      <img
                        src={asset.url}
                        alt={asset.filename}
                        className="w-full h-full object-contain p-2 bg-black"
                      />
                    )}

                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 border border-slate-700/80 text-[10px] font-mono text-slate-300">
                      {asset.directory}/
                    </span>
                  </div>

                  {/* Rodapé do Card */}
                  <div className="p-3 flex items-center justify-between gap-2 border-t border-slate-800/80">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-200 truncate" title={asset.relative_path}>
                        {asset.filename}
                      </p>
                      {asset.size_bytes && (
                        <p className="text-[10px] text-slate-500">{formatBytes(asset.size_bytes)}</p>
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
                      <button
                        onClick={() => handleDelete(asset.id)}
                        title="Excluir"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
