'use client';

import React, { useState } from 'react';
import { Plus, Tag } from 'lucide-react';

interface ReleaseNote {
  version: string;
  date: string;
  tag: 'Feature' | 'Infra' | 'Schema';
  title: string;
  notes: string;
}

const INITIAL_RELEASES: ReleaseNote[] = [
  {
    version: 'v12.2',
    date: '2026-12-20',
    tag: 'Feature',
    title: 'Prompt Studio Workstation + Estrutura de Dados + Expansão Operacional',
    notes: 'Editor Markdown ao vivo com variáveis específicas ({{CLOUD_MODELS}}, {{CLOUD_EFFECTS}}, etc.), explorador de Data Schema, Saúde do Sistema, Cache, Planos e Webhooks.',
  },
  {
    version: 'v12.1',
    date: '2026-12-19',
    tag: 'Infra',
    title: 'Firestore Rules & Sincronização 100% Cloud-First',
    notes: 'Deploy das regras de segurança do Firestore para catálogo visual, ledger append-only e subcoleções de usuário.',
  },
  {
    version: 'v12.0',
    date: '2026-12-17',
    tag: 'Schema',
    title: 'Admin Manager Studio — Obsidian & Gold',
    notes: '7 editores imersivos, Super Timeline bidirecional, Storage Explorer, Controle de Caixa e Telemetria de IA.',
  },
];

export default function AdminReleasesPage() {
  const [releases, setReleases] = useState<ReleaseNote[]>(INITIAL_RELEASES);
  const [version, setVersion] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');

  const addRelease = () => {
    if (!version.trim() || !title.trim()) return;
    setReleases((prev) => [
      {
        version: version.trim(),
        date: new Date().toISOString().slice(0, 10),
        tag: 'Feature',
        title: title.trim(),
        notes: notes.trim() || 'Atualização registrada via Admin Manager Studio.',
      },
      ...prev,
    ]);
    setVersion('');
    setTitle('');
    setNotes('');
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 flex items-center gap-3 border border-zinc-800/80">
        <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
          <Tag className="w-5 h-5 text-gold-400" />
        </div>
        <div>
          <h1 className="text-lg font-black text-white tracking-tight">Changelog & Releases Internas</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Histórico oficial de versões, migrações de schema e marcos da plataforma.
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80 grid grid-cols-1 md:grid-cols-[140px_1fr_1fr_auto] gap-2">
        <input
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          placeholder="v12.3"
          className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
        />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título da release..."
          className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
        />
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Resumo das alterações..."
          className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
        />
        <button
          onClick={addRelease}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black"
        >
          <Plus className="w-3.5 h-3.5" />
          Registrar
        </button>
      </div>

      <div className="space-y-3">
        {releases.map((r) => (
          <div key={`${r.version}-${r.title}`} className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30">
                  {r.version}
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800">
                  {r.tag}
                </span>
                <h2 className="text-sm font-bold text-white">{r.title}</h2>
              </div>
              <span className="text-[11px] font-mono text-zinc-500">{r.date}</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">{r.notes}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
