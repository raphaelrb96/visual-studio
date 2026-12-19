'use client';

import React, { useEffect, useState } from 'react';
import {
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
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

  const loadDir = async (targetPrefix = prefix) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ prefix: targetPrefix });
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
  }, [prefix, typeFilter]);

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
          <button
            type="button"
            onClick={() => loadDir(prefix)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <RefreshCw className="w-3.5 h-3.5 text-gold-400" /> Atualizar
          </button>
          <button
            type="button"
            onClick={() => setAuditOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-amber-300 hover:bg-zinc-800"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Auditoria Órfãos
          </button>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-xs font-bold"
          >
            <Upload className="w-3.5 h-3.5" /> Subir Mídia
          </button>
        </div>
      </div>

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

                {files.map((file) => {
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
                })}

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
    </div>
  );
}
