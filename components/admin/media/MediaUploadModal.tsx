'use client';

import React, { useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';

export function MediaUploadModal({
  open,
  folderPrefix,
  onClose,
  onUploaded,
}: {
  open: boolean;
  folderPrefix: string;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('sfx');
  const [role, setRole] = useState('transition');
  const [tags, setTags] = useState('');
  const [uploading, setUploading] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folderPrefix', folderPrefix || 'global/uploads/');
      fd.append('title', title || file.name);
      fd.append('category', category);
      fd.append('role', role);
      fd.append('tags', tags);
      fd.append('registerInGlobalCatalog', 'true');

      const res = await fetch('/api/admin/storage/upload', {
        method: 'POST',
        body: fd,
      });
      if (res.ok) {
        setFile(null);
        setTitle('');
        onUploaded();
        onClose();
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <Upload className="w-4 h-4 text-gold-400" /> Subir Mídia para o Storage
          </h3>
          <button type="button" onClick={onClose}>
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        <p className="text-[11px] font-mono text-gold-400 bg-zinc-900 px-2.5 py-1.5 rounded border border-zinc-800">
          Destino: /{folderPrefix || 'global/uploads/'}
        </p>

        <input
          required
          type="file"
          onChange={(e) => {
            const f = e.target.files?.[0] || null;
            setFile(f);
            if (f && !title) setTitle(f.name);
          }}
          className="w-full text-zinc-300"
        />

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título amigável"
          className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
        />

        <div className="grid grid-cols-2 gap-2">
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Categoria (sfx, bgm, image)"
            className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
          />
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Role (whoosh, impact)"
            className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
          />
        </div>

        <input
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="Tags separadas por vírgula"
          className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
        />

        <button
          type="submit"
          disabled={uploading || !file}
          className="w-full py-2.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 font-bold disabled:opacity-50 inline-flex items-center justify-center gap-2"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          Enviar e Indexar
        </button>
      </form>
    </div>
  );
}
