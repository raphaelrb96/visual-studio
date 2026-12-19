'use client';

import React, { useEffect, useState } from 'react';
import { Copy, Loader2, Save, Trash2 } from 'lucide-react';

export interface StorageFileItem {
  storagePath: string;
  name: string;
  folder: string;
  sizeBytes: number;
  contentType: string;
  updatedIso: string;
  gsUrl: string;
  streamUrl: string;
  firestoreDoc: {
    collection: 'global_audio_assets' | 'global_media_assets';
    id: string;
    title: string;
    category: string;
    subcategory: string;
    role: string;
    tags: string[];
    durationSec: number;
    isActive: boolean;
  } | null;
}

export function MediaAssetInspector({
  file,
  onSaved,
  onDeleted,
}: {
  file: StorageFileItem | null;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('sfx');
  const [role, setRole] = useState('');
  const [tags, setTags] = useState('');
  const [newStoragePath, setNewStoragePath] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!file) return;
    setTitle(file.firestoreDoc?.title || file.name);
    setCategory(file.firestoreDoc?.category || (file.contentType.startsWith('audio/') ? 'sfx' : 'image'));
    setRole(file.firestoreDoc?.role || '');
    setTags((file.firestoreDoc?.tags || []).join(', '));
    setNewStoragePath(file.storagePath);
    setIsActive(file.firestoreDoc ? file.firestoreDoc.isActive : true);
  }, [file]);

  if (!file) {
    return (
      <div className="w-80 xl:w-96 shrink-0 border-l border-zinc-800 bg-[#0a0a0a]/70 p-6 flex items-center justify-center text-xs text-zinc-500 text-center">
        Selecione um arquivo para inspecionar, ouvir/visualizar ou editar título e metadados.
      </div>
    );
  }

  const isAudio = file.contentType.startsWith('audio/');
  const isImage = file.contentType.startsWith('image/');
  const isVideo = file.contentType.startsWith('video/');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/media/metadata', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storagePath: file.storagePath,
          newStoragePath: newStoragePath.trim() || file.storagePath,
          collection: file.firestoreDoc?.collection,
          docId: file.firestoreDoc?.id,
          contentType: file.contentType,
          title: title.trim(),
          category: category.trim(),
          role: role.trim(),
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          isActive,
        }),
      });
      if (res.ok) onSaved();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Excluir permanentemente ${file.storagePath} do Storage e Firestore?`)) return;
    const params = new URLSearchParams({ path: file.storagePath });
    if (file.firestoreDoc) {
      params.set('collection', file.firestoreDoc.collection);
      params.set('docId', file.firestoreDoc.id);
    }
    const res = await fetch(`/api/admin/storage/object?${params.toString()}`, {
      method: 'DELETE',
    });
    if (res.ok) onDeleted();
  };

  return (
    <form
      onSubmit={handleSave}
      className="w-80 xl:w-96 shrink-0 border-l border-zinc-800 bg-[#0a0a0a]/90 p-4 overflow-y-auto space-y-4 text-xs"
    >
      <div>
        <p className="text-sm font-bold text-zinc-100 truncate">{file.name}</p>
        <p className="text-[10px] font-mono text-zinc-500 break-all mt-0.5">{file.storagePath}</p>
        <p className="text-[11px] text-zinc-400 mt-1">
          {(file.sizeBytes / 1024).toFixed(1)} KB · {file.contentType}
        </p>
      </div>

      {/* Inline Media Preview */}
      <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-3">
        {isAudio && <audio key={file.streamUrl} controls src={file.streamUrl} className="w-full h-9" />}
        {isImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={file.streamUrl}
            alt={file.name}
            className="w-full max-h-44 object-contain rounded-lg bg-[#0a0a0a]"
          />
        )}
        {isVideo && (
          <video key={file.streamUrl} controls src={file.streamUrl} className="w-full max-h-44 rounded-lg" />
        )}
        {!isAudio && !isImage && !isVideo && (
          <p className="text-[11px] text-zinc-500 text-center py-4">Preview indisponível para este tipo.</p>
        )}
      </div>

      <div className="space-y-2.5">
        <label className="block space-y-1">
          <span className="text-zinc-400">Título de Exibição</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-zinc-400">Categoria</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-zinc-400">Role Semântica</span>
            <input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="whoosh, impact, bgm"
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-zinc-400">Tags (separadas por vírgula)</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-zinc-400">Mover / Renomear Caminho no Storage</span>
          <input
            value={newStoragePath}
            onChange={(e) => setNewStoragePath(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 font-mono text-[11px] text-zinc-200"
          />
        </label>

        <label className="flex items-center gap-2 text-zinc-300">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          Ativo na Biblioteca Global
        </label>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-zinc-800">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 font-bold"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Salvar Metadados
        </button>
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(file.gsUrl)}
          className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
          title="Copiar gs://"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25"
          title="Excluir"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </form>
  );
}
