'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  FolderOpen,
  Upload,
  Image as ImageIcon,
  Film,
  Music,
  Sparkles,
  Trash2,
  Copy,
  Check,
  Loader2,
  Search,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import {
  MediaAssetRecord,
  MediaCategory,
  deleteMediaAsset,
  listMediaAssets,
  uploadMediaAsset,
} from '@/app/lib/videoturbo-db';

const CATEGORY_TABS: Array<{ id: 'all' | MediaCategory; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'image', label: 'Imagens' },
  { id: 'video', label: 'Vídeos' },
  { id: 'audio', label: 'Áudios' },
  { id: 'logo', label: 'Logos' },
];

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function MediaLibraryPage() {
  const { user } = useAuth();
  const userId = user?.uid || 'public_workspace';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [assets, setAssets] = useState<MediaAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | MediaCategory>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAssets = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listMediaAssets(userId);
      setAssets(list);
    } catch (err: unknown) {
      console.error('Erro ao listar mídias:', err);
      setError(
        'Não foi possível ler o Firestore agora. Verifique se o Firestore está ativado no projeto Firebase videoturbobr.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded: MediaAssetRecord[] = [];
      for (const file of Array.from(files)) {
        const record = await uploadMediaAsset(file, userId);
        uploaded.push(record);
      }
      setAssets((prev) => [...uploaded, ...prev]);
    } catch (err: unknown) {
      console.error('Erro no upload:', err);
      setError(
        'Falha ao enviar arquivo para o Firebase Storage. Verifique as regras de permissão do Storage no console do Firebase.'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (asset: MediaAssetRecord) => {
    if (!confirm(`Remover "${asset.name}" da biblioteca?`)) return;
    try {
      await deleteMediaAsset(asset);
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    } catch (err) {
      console.error('Erro ao excluir mídia:', err);
      setError('Não foi possível remover o arquivo.');
    }
  };

  const handleCopyUrl = (asset: MediaAssetRecord) => {
    navigator.clipboard.writeText(asset.url);
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const filtered = assets.filter((a) => {
    if (filter !== 'all' && a.category !== filter) return false;
    if (search && !a.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Biblioteca de Mídias
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-bold text-cyan-300">
              {assets.length}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Envie imagens, logos, vídeos e trilhas sonoras para usar nos seus projetos do VideoTurbo.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,audio/*"
            onChange={(e) => handleUploadFiles(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-indigo-600/25"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enviando...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Enviar Mídias</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[#0c111e] text-slate-400 border border-slate-800 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar arquivo..."
            className="w-full bg-[#0c111e] border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando arquivos da nuvem...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="p-14 rounded-3xl bg-[#0c111e] border-2 border-dashed border-slate-800 hover:border-indigo-500/50 cursor-pointer flex flex-col items-center justify-center text-center gap-3 transition-colors"
        >
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-extrabold text-white">Sua biblioteca está vazia</p>
            <p className="text-xs text-slate-400 mt-1">
              Clique aqui para enviar fotos de produtos, logos, vídeos ou trilhas sonoras.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((asset) => (
            <div
              key={asset.id}
              className="rounded-2xl bg-[#0c111e] border border-slate-800 overflow-hidden flex flex-col justify-between group"
            >
              <div className="aspect-video bg-slate-950 flex items-center justify-center overflow-hidden relative">
                {asset.category === 'video' ? (
                  <video
                    src={asset.url}
                    controls
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : asset.category === 'audio' ? (
                  <div className="p-4 w-full flex flex-col items-center gap-2">
                    <Music className="w-7 h-7 text-cyan-400" />
                    <audio src={asset.url} controls className="w-full h-8" />
                  </div>
                ) : (
                  <img
                    src={asset.url}
                    alt={asset.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                )}
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-[10px] font-bold uppercase text-cyan-300 flex items-center gap-1">
                  {asset.category === 'video' && <Film className="w-3 h-3" />}
                  {asset.category === 'audio' && <Music className="w-3 h-3" />}
                  {asset.category === 'logo' && <Sparkles className="w-3 h-3" />}
                  {asset.category === 'image' && <ImageIcon className="w-3 h-3" />}
                  {asset.category}
                </span>
              </div>

              <div className="p-3.5 space-y-3">
                <div>
                  <p className="text-xs font-extrabold text-white truncate" title={asset.name}>
                    {asset.name}
                  </p>
                  <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                    {formatSize(asset.sizeBytes)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopyUrl(asset)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    {copiedId === asset.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copiar Link</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(asset)}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-400"
                    title="Excluir mídia"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
