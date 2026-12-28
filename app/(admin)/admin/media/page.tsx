'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/app/lib/AuthContext';
import Select from '@/components/ui/Select';
import {
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  LayoutGrid,
  List,
  Loader2,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Square,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  StorageDirectoryTree,
  type StorageFolderNode,
} from '@/components/admin/media/StorageDirectoryTree';
import {
  MediaAssetInspector,
  type StorageFileItem,
} from '@/components/admin/media/MediaAssetInspector';
import { MediaUploadModal } from '@/components/admin/media/MediaUploadModal';
import { StorageSyncAuditModal } from '@/components/admin/media/StorageSyncAuditModal';

export default function AdminMediaStoragePage() {
  const [prefix, setPrefix] = useState('global/');
  const [bucket, setBucket] = useState('');
  const [folders, setFolders] = useState<StorageFolderNode[]>([]);
  const [files, setFiles] = useState<StorageFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [selectedFile, setSelectedFile] = useState<StorageFileItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [playingAudioPath, setPlayingAudioPath] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const { user } = useAuth();
  const [adminView, setAdminView] = useState<'storage' | 'biblioteca'>('storage');
  const [mediaScope, setMediaScope] = useState<'global' | 'brands'>('global');
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('video-turbo');
  const [previewFile, setPreviewFile] = useState<StorageFileItem | null>(null);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const toggleSelectPath = (storagePath: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(storagePath)) next.delete(storagePath);
      else next.add(storagePath);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedPaths.size === 0 || bulkDeleting) return;
    const targets = files.filter((f) => selectedPaths.has(f.storagePath));
    if (targets.length === 0) return;
    if (
      !window.confirm(
        `Excluir permanentemente ${targets.length} arquivo(s) selecionado(s) do Storage e Firestore?`
      )
    ) {
      return;
    }
    setBulkDeleting(true);
    try {
      await Promise.all(
        targets.map(async (file) => {
          const params = new URLSearchParams({ path: file.storagePath });
          if (file.firestoreDoc) {
            params.set('collection', file.firestoreDoc.collection);
            params.set('docId', file.firestoreDoc.id);
          }
          await fetch(`/api/admin/storage/object?${params.toString()}`, {
            method: 'DELETE',
          }).catch(() => {});
        })
      );
      setSelectedPaths(new Set());
      if (selectedFile && selectedPaths.has(selectedFile.storagePath)) {
        setSelectedFile(null);
      }
      await loadDir(prefix);
    } finally {
      setBulkDeleting(false);
    }
  };

  const scopeMode: 'global' | 'users' = prefix.startsWith('users/') ? 'users' : 'global';

  useEffect(() => {
    try {
      const saved = localStorage.getItem('vt_admin_media_favorites');
      if (saved) setFavorites(JSON.parse(saved));
    } catch {}
  }, []);

  const toggleFavorite = (storagePath: string) => {
    setFavorites((prev) => {
      const next = { ...prev, [storagePath]: !prev[storagePath] };
      try {
        localStorage.setItem('vt_admin_media_favorites', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const audioPreviewRef = React.useRef<HTMLAudioElement | null>(null);

  const toggleInlineAudio = (e: React.MouseEvent, file: StorageFileItem) => {
    e.stopPropagation();
    if (audioPreviewRef.current) {
      audioPreviewRef.current.pause();
      audioPreviewRef.current = null;
    }
    if (playingAudioPath === file.storagePath) {
      setPlayingAudioPath(null);
      return;
    }
    const a = new Audio(file.streamUrl);
    audioPreviewRef.current = a;
    setPlayingAudioPath(file.storagePath);
    a.onended = () => setPlayingAudioPath(null);
    a.play().catch(() => setPlayingAudioPath(null));
  };

  const loadDir = async (targetPrefix = prefix) => {
    setLoading(true);
    try {
      const effectivePrefix =
        adminView === 'biblioteca'
          ? mediaScope === 'global'
            ? 'global/'
            : user?.uid
              ? `users/${user.uid}/brands/`
              : 'users/'
          : targetPrefix;
      const params = new URLSearchParams({ prefix: effectivePrefix });
      if (adminView === 'biblioteca') params.set('flat', '1');
      if (search.trim()) params.set('q', search.trim());
      if (typeFilter) params.set('type', typeFilter);
      const res = await fetch(`/api/admin/storage/browse?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setBucket(json.bucket || '');
        setFolders(json.folders || []);
        setFiles(json.files || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDir(prefix);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefix, typeFilter, adminView, mediaScope]);

  const handleCreateFolder = async () => {
    const name = window.prompt(`Nome da nova subpasta dentro de /${prefix}:`);
    if (!name?.trim()) return;
    const res = await fetch('/api/admin/storage/folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, folderName: name }),
    });
    if (res.ok) loadDir(prefix);
  };

  const breadcrumbs = prefix
    .split('/')
    .filter(Boolean)
    .map((part, idx, arr) => ({
      label: part,
      prefix: `${arr.slice(0, idx + 1).join('/')}/`,
    }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">
            Biblioteca de Mídia Global & Storage Explorer
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Bucket: <code className="text-gold-400">{bucket || 'Firebase Storage'}</code> · Navegação real pasta por pasta sincronizada com o Firestore.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
            <button
              type="button"
              onClick={() => setAdminView('storage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                adminView === 'storage' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Storage
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminView('biblioteca');
                if (prefix === 'global/' || !prefix) {
                  setMediaScope('global');
                  setPrefix('global/audio/');
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                adminView === 'biblioteca' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Biblioteca
            </button>
          </div>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-xs font-bold"
          >
            <Upload className="w-3.5 h-3.5" /> Subir Mídia
          </button>
        </div>
      </div>

      {adminView === 'biblioteca' ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a]/90 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Folder className="w-4 h-4 text-gold-400" />
                Arquivos & Cofre de Mídia
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Logomarcas, imagens, vídeos, trilhas e SFX. <span className="text-gold-300 font-semibold">Favoritos</span> ficam no topo.
              </p>
            </div>

            <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setMediaScope('brands');
                  setSelectedFile(null);
                  setPrefix('users/');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  mediaScope === 'brands' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Marcas
              </button>
              <button
                type="button"
                onClick={() => {
                  setMediaScope('global');
                  setSelectedFile(null);
                  setPrefix('global/audio/');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  mediaScope === 'global' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Globais da Plataforma
              </button>
            </div>
          </div>

          {mediaScope === 'brands' && (
            <div className="flex flex-wrap items-center gap-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl p-2.5">
              <span className="text-[11px] font-bold text-zinc-400">Marca do ADM:</span>
              <Select
                value={selectedBrandFilter}
                onChange={setSelectedBrandFilter}
                options={[
                  { value: 'video-turbo', label: 'Vídeo Turbo (Padrão ADM)' },
                  ...Array.from(
                    new Set(
                      files
                        .map((f) => {
                          const m = f.storagePath.match(/users\/[^/]+\/brands\/([^/]+)\//);
                          return m ? m[1] : '';
                        })
                        .filter((b) => Boolean(b) && b !== 'video-turbo')
                    )
                  ).map((b) => ({ value: b, label: b })),
                  { value: '', label: 'Todas as Minhas Marcas' },
                ]}
                className="min-w-[220px]"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: '', label: 'Todos' },
              { id: 'image', label: 'Imagens & Logos' },
              { id: 'video', label: 'Vídeos' },
              { id: 'audio', label: 'Áudios & SFX' },
              { id: 'other', label: 'Códigos & Docs' },
            ].map((t) => (
              <button
                key={t.id || 'all'}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  typeFilter === t.id
                    ? 'bg-gold-500/15 text-gold-300 border-gold-500/50'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                onlyFavorites
                  ? 'bg-gold-500/20 text-gold-300 border-gold-400'
                  : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-gold-400' : ''}`} />
              Favoritos
            </button>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (selectedPaths.size === files.length && files.length > 0) {
                    setSelectedPaths(new Set());
                  } else {
                    setSelectedPaths(new Set(files.map((f) => f.storagePath)));
                  }
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white transition"
              >
                {selectedPaths.size > 0 && selectedPaths.size === files.length
                  ? 'Desmarcar todos'
                  : 'Selecionar todos'}
              </button>
              {selectedPaths.size > 0 && (
                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={() => void handleBulkDelete()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white transition disabled:opacity-60"
                >
                  {bulkDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  Excluir selecionados ({selectedPaths.size})
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-gold-400" />
              <p className="text-xs font-semibold text-zinc-300">
                Buscando arquivos na nuvem...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {files
                .filter((f) => {
                  if (onlyFavorites && !favorites[f.storagePath]) return false;
                  if (mediaScope === 'brands' && selectedBrandFilter) {
                    if (!f.storagePath.includes(`/brands/${selectedBrandFilter}/`)) return false;
                  }
                  if (typeFilter === 'image') return f.contentType.startsWith('image/');
                  if (typeFilter === 'video') return f.contentType.startsWith('video/');
                  if (typeFilter === 'audio') return f.contentType.startsWith('audio/');
                  if (typeFilter === 'other') {
                    return (
                      !f.contentType.startsWith('image/') &&
                      !f.contentType.startsWith('video/') &&
                      !f.contentType.startsWith('audio/')
                    );
                  }
                  return true;
                })
                .map((file) => {
                  const isImg = file.contentType.startsWith('image/');
                  const isVid = file.contentType.startsWith('video/');
                  return (
                    <div
                      key={file.storagePath}
                      onClick={() => setPreviewFile(file)}
                      className={`cursor-pointer rounded-xl border bg-[#111111]/85 overflow-hidden flex flex-col group transition-all ${
                        selectedPaths.has(file.storagePath)
                          ? 'border-rose-500/70 ring-1 ring-rose-500/50'
                          : 'border-zinc-800 hover:border-gold-500/50'
                      }`}
                    >
                      <div className="aspect-video w-full bg-[#070709] border-b border-zinc-800/80 flex items-center justify-center relative overflow-hidden">
                        <label
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-2 left-2 z-20 flex items-center justify-center w-6 h-6 rounded-lg bg-black/70 border border-zinc-700 hover:border-gold-400 cursor-pointer"
                          title="Selecionar para ação em massa"
                        >
                          <input
                            type="checkbox"
                            checked={selectedPaths.has(file.storagePath)}
                            onChange={() => toggleSelectPath(file.storagePath)}
                            className="w-3.5 h-3.5 accent-rose-500 cursor-pointer"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(file.storagePath);
                          }}
                          title={favorites[file.storagePath] ? 'Remover dos favoritos' : 'Favoritar'}
                          className={`absolute top-2 right-2 z-10 p-1.5 rounded-lg border transition-colors ${
                            favorites[file.storagePath]
                              ? 'bg-gold-500/20 border-gold-400 text-gold-300'
                              : 'bg-black/60 border-zinc-700 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${favorites[file.storagePath] ? 'fill-gold-400' : ''}`} />
                        </button>
                        {isImg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={file.streamUrl} alt={file.name} className="w-full h-full object-cover" />
                        ) : isVid ? (
                          <>
                            <video src={file.streamUrl} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-80 group-hover:opacity-100 transition-opacity">
                              <span className="p-2.5 rounded-full bg-gold-500 text-black shadow-lg">
                                <Play className="w-4 h-4 fill-current" />
                              </span>
                            </span>
                          </>
                        ) : file.contentType.startsWith('audio/') ? (
                          <FileAudio className="w-7 h-7 text-gold-400" />
                        ) : (
                          <FileText className="w-7 h-7 text-zinc-400" />
                        )}
                      </div>
                      <div className="p-3">
                        <p className="text-xs font-semibold text-zinc-100 truncate">
                          {file.firestoreDoc?.title || file.name}
                        </p>
                        <p className="text-[10px] font-mono text-zinc-500 truncate mt-0.5">
                          {(file.sizeBytes / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      ) : (
      <>
      {/* Split-View Explorer */}
      <div className="rounded-2xl border border-zinc-800 bg-[#111111]/60 flex h-[calc(100vh-11rem)] overflow-hidden">
        <StorageDirectoryTree
          currentPrefix={prefix}
          folders={folders}
          onNavigate={(p) => {
            setSelectedFile(null);
            setPrefix(p);
          }}
          onCreateFolder={handleCreateFolder}
        />

        {/* Center File List */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-[#0a0a0a]/60">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: '', label: 'Todos' },
                { id: 'audio', label: 'Áudio / SFX' },
                { id: 'image', label: 'Imagens' },
                { id: 'video', label: 'Vídeos' },
                { id: 'other', label: 'Outros' },
              ].map((t) => (
                <button
                  key={t.id || 'all'}
                  type="button"
                  onClick={() => setTypeFilter(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    typeFilter === t.id
                      ? 'bg-gold-500 text-black border-gold-400'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 text-xs font-mono">
              <button
                type="button"
                onClick={() => setPrefix('')}
                className="text-gold-400 hover:underline"
              >
                /
              </button>
              {breadcrumbs.map((b) => (
                <React.Fragment key={b.prefix}>
                  <span className="text-zinc-600">/</span>
                  <button
                    type="button"
                    onClick={() => setPrefix(b.prefix)}
                    className="text-zinc-200 hover:text-gold-300"
                  >
                    {b.label}
                  </button>
                </React.Fragment>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadDir(prefix)}
                  placeholder="Filtrar pasta..."
                  className="pl-8 pr-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 w-44"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
              >
                <option value="">Todos tipos</option>
                <option value="audio">Áudio</option>
                <option value="image">Imagem</option>
                <option value="video">Vídeo</option>
              </select>
              <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1 rounded ${viewMode === 'grid' ? 'bg-gold-500 text-black' : 'text-zinc-400'}`}
                  title="Grade Visual"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1 rounded ${viewMode === 'list' ? 'bg-gold-500 text-black' : 'text-zinc-400'}`}
                  title="Lista"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {loading ? (
              <div className="flex items-center justify-center py-16 text-xs text-zinc-400 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando diretório...
              </div>
            ) : (
              <>
                {folders.map((f) => (
                  <button
                    key={f.prefix}
                    type="button"
                    onClick={() => setPrefix(f.prefix)}
                    className="w-full text-left rounded-xl border border-zinc-800/80 bg-[#111111]/75 hover:border-amber-500/40 p-3 flex items-center gap-3"
                  >
                    <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs font-semibold text-zinc-100 font-mono">{f.name}/</span>
                  </button>
                ))}

                {viewMode === 'grid' ? (
                  <>
                  {selectedPaths.size > 0 && (
                    <div className="mb-2 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/35 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-rose-200">
                        {selectedPaths.size} item(ns) selecionado(s)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPaths(new Set())}
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:text-white"
                        >
                          Limpar
                        </button>
                        <button
                          type="button"
                          disabled={bulkDeleting}
                          onClick={() => void handleBulkDelete()}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black disabled:opacity-60"
                        >
                          {bulkDeleting ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                          Excluir selecionados
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
                    {(onlyFavorites ? files.filter((f) => favorites[f.storagePath]) : files).map((file) => {
                      const isSel = selectedFile?.storagePath === file.storagePath;
                      const isChecked = selectedPaths.has(file.storagePath);
                      const isImg = file.contentType.startsWith('image/');
                      const isVid = file.contentType.startsWith('video/');
                      const isAud = file.contentType.startsWith('audio/');
                      const isPlayingThis = playingAudioPath === file.storagePath;
                      return (
                        <div
                          key={file.storagePath}
                          onClick={() => setSelectedFile(file)}
                          className={`cursor-pointer rounded-xl border overflow-hidden transition-all flex flex-col ${
                            isChecked
                              ? 'border-rose-500/70 ring-1 ring-rose-500/50 bg-rose-500/5'
                              : isSel
                                ? 'border-gold-500/60 bg-gold-500/10'
                                : 'border-zinc-800 bg-[#111111]/85 hover:border-gold-500/40'
                          }`}
                        >
                          <div className="aspect-video w-full bg-[#070709] border-b border-zinc-800/80 flex items-center justify-center relative overflow-hidden">
                            <label
                              onClick={(e) => e.stopPropagation()}
                              className="absolute top-2 left-2 z-20 flex items-center justify-center w-6 h-6 rounded-lg bg-black/70 border border-zinc-700 hover:border-gold-400 cursor-pointer"
                              title="Selecionar para ação em massa"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectPath(file.storagePath)}
                                className="w-3.5 h-3.5 accent-rose-500 cursor-pointer"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavorite(file.storagePath);
                              }}
                              title={favorites[file.storagePath] ? 'Remover dos favoritos' : 'Favoritar'}
                              className={`absolute top-2 right-2 z-10 p-1.5 rounded-lg border transition-colors ${
                                favorites[file.storagePath]
                                  ? 'bg-gold-500/20 border-gold-400 text-gold-300'
                                  : 'bg-black/60 border-zinc-700 text-zinc-400 hover:text-white'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${favorites[file.storagePath] ? 'fill-gold-400' : ''}`} />
                            </button>
                            {isImg ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={file.streamUrl}
                                alt={file.name}
                                loading="lazy"
                                className="w-full h-full object-contain"
                              />
                            ) : isVid ? (
                              <video
                                src={file.streamUrl}
                                muted
                                playsInline
                                preload="metadata"
                                onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                                onMouseLeave={(e) => {
                                  e.currentTarget.pause();
                                  e.currentTarget.currentTime = 0;
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : isAud ? (
                              <button
                                type="button"
                                onClick={(e) => toggleInlineAudio(e, file)}
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                                  isPlayingThis
                                    ? 'bg-gold-500 text-black'
                                    : 'bg-zinc-900 border border-gold-500/30 text-gold-400 hover:bg-gold-500/20'
                                }`}
                                title={isPlayingThis ? 'Parar' : 'Ouvir áudio'}
                              >
                                {isPlayingThis ? (
                                  <Square className="w-4 h-4 fill-black" />
                                ) : (
                                  <Play className="w-4 h-4 fill-current" />
                                )}
                              </button>
                            ) : (
                              <FileText className="w-7 h-7 text-zinc-500" />
                            )}
                            <span
                              className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                file.firestoreDoc
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {file.firestoreDoc ? 'Indexado' : 'Órfão'}
                            </span>
                          </div>
                          <div className="p-2.5">
                            <p className="text-[11px] font-semibold text-zinc-100 truncate">
                              {file.firestoreDoc?.title || file.name}
                            </p>
                            <p className="text-[10px] text-zinc-500 truncate">
                              {(file.sizeBytes / 1024).toFixed(1)} KB
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  </>
                ) : (
                  (onlyFavorites ? files.filter((f) => favorites[f.storagePath]) : files).map((file) => {
                    const isSel = selectedFile?.storagePath === file.storagePath;
                    const Icon = file.contentType.startsWith('audio/')
                      ? FileAudio
                      : file.contentType.startsWith('image/')
                        ? FileImage
                        : file.contentType.startsWith('video/')
                          ? FileVideo
                          : FileText;
                    return (
                      <button
                        key={file.storagePath}
                        type="button"
                        onClick={() => setSelectedFile(file)}
                        className={`w-full text-left rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
                          isSel
                            ? 'border-gold-500/50 bg-gold-500/10'
                            : 'border-zinc-800 bg-[#111111]/85 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 text-gold-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-100 truncate">
                              {file.firestoreDoc?.title || file.name}
                            </p>
                            <p className="text-[10px] font-mono text-zinc-500 truncate">{file.name}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[10px]">
                          <span className="text-zinc-400">{(file.sizeBytes / 1024).toFixed(1)} KB</span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              file.firestoreDoc
                                ? 'bg-gold-500/15 text-gold-300'
                                : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {file.firestoreDoc ? 'Indexado' : 'Órfão'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}

                {folders.length === 0 && files.length === 0 && (
                  <p className="text-center py-12 text-xs text-zinc-500">
                    Diretório vazio. Use &ldquo;Subir Mídia&rdquo; para adicionar arquivos aqui.
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <MediaAssetInspector
          file={selectedFile}
          onSaved={() => loadDir(prefix)}
          onDeleted={() => {
            setSelectedFile(null);
            loadDir(prefix);
          }}
        />
      </div>
      </>
      )}

      <MediaUploadModal
        open={uploadOpen}
        folderPrefix={prefix}
        onClose={() => setUploadOpen(false)}
        onUploaded={() => loadDir(prefix)}
      />
      <StorageSyncAuditModal
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        onDone={() => loadDir(prefix)}
      />

      {previewFile && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#0a0a0a] border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white truncate">
                  {previewFile.firestoreDoc?.title || previewFile.name}
                </h3>
                <p className="text-[11px] font-mono text-zinc-500 truncate">{previewFile.storagePath}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-300 border border-zinc-700"
              >
                Fechar
              </button>
            </div>
            <div className="p-5 bg-black/60 flex items-center justify-center min-h-[240px]">
              {previewFile.contentType.startsWith('image/') ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewFile.streamUrl} alt={previewFile.name} className="max-h-[60vh] w-auto rounded-lg" />
              ) : previewFile.contentType.startsWith('video/') ? (
                <video src={previewFile.streamUrl} controls autoPlay className="max-h-[60vh] w-auto rounded-lg" />
              ) : previewFile.contentType.startsWith('audio/') ? (
                <audio src={previewFile.streamUrl} controls autoPlay className="w-full" />
              ) : (
                <div className="text-center space-y-3">
                  <FileText className="w-10 h-10 text-gold-400 mx-auto" />
                  <p className="text-xs text-zinc-300 font-mono">{previewFile.contentType}</p>
                  <a
                    href={previewFile.streamUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block px-4 py-2 rounded-xl bg-gold-500 text-black text-xs font-bold"
                  >
                    Abrir / Baixar Arquivo
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
