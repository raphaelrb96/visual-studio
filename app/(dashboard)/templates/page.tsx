'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Layers,
  Sparkles,
  Play,
  Loader2,
  X,
  ArrowRight,
} from 'lucide-react';
import type { RegistryStyleEntry } from '@/lib/style-registry';

export default function TemplatesPage() {
  const [styles, setStyles] = useState<RegistryStyleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [modalStyle, setModalStyle] = useState<RegistryStyleEntry | null>(null);

  useEffect(() => {
    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.styles)) {
          setStyles(data.styles);
        }
      })
      .catch((err) => console.error('Erro ao carregar modelos:', err))
      .finally(() => setLoading(false));
  }, []);

  const categories = ['Todos', ...Array.from(new Set(styles.map((s) => s.category)))];
  const filtered =
    selectedCategory === 'Todos'
      ? styles
      : styles.filter((s) => s.category === selectedCategory);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-cyan-300 text-xs font-bold mb-2">
            <Layers className="w-3.5 h-3.5" />
            <span>Modelos Prontos do VideoTurbo</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Modelos e Estilos
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Passe o mouse para assistir em tela cheia no formato Reels/Stories ou clique para ampliar.
          </p>
        </div>

        <Link
          href="/create"
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/25 self-start"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ir para Gerador de Prompt</span>
        </Link>
      </div>

      {/* Filtro de Categorias */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              selectedCategory === cat
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                : 'bg-[#0c111e] text-slate-400 border border-slate-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grade Imersiva 9:16 (Estilo Reels / Stories) */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando prévias em vídeo...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
          {filtered.map((style) => (
            <div
              key={style.id}
              className="group relative aspect-[9/16] rounded-3xl overflow-hidden bg-black border border-slate-800 hover:border-cyan-400 shadow-xl transition-all flex flex-col justify-end"
            >
              {/* Vídeo tela cheia 9:16 */}
              {style.preview_video ? (
                <video
                  src={style.preview_video}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                  onMouseLeave={(e) => {
                    e.currentTarget.pause();
                    e.currentTarget.currentTime = 0;
                  }}
                  onClick={() => setModalStyle(style)}
                  className="absolute inset-0 w-full h-full object-cover cursor-pointer transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 gap-2 bg-slate-950">
                  <Play className="w-8 h-8 opacity-40" />
                  <span className="text-xs">Sem prévia</span>
                </div>
              )}

              {/* Gradientes superior e inferior */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/75 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/95 via-black/65 to-transparent" />

              {/* Badges no topo */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
                <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-[10px] font-bold text-cyan-300 border border-white/10 truncate">
                  {style.category}
                </span>
                <button
                  type="button"
                  onClick={() => setModalStyle(style)}
                  title="Assistir ampliado"
                  className="p-1.5 rounded-full bg-black/65 hover:bg-indigo-600 backdrop-blur-md text-white border border-white/10 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                </button>
              </div>

              {/* Conteúdo sobreposto na base */}
              <div className="relative z-10 p-4 space-y-3">
                <div className="space-y-1">
                  <h2 className="text-base font-black text-white leading-tight drop-shadow">
                    {style.name}
                  </h2>
                  <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                    {style.description}
                  </p>
                </div>

                <Link
                  href={`/create?style=${encodeURIComponent(style.id)}`}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-950/60"
                >
                  <span>Usar este Estilo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Player Fullscreen 9:16 */}
      {modalStyle && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalStyle(null)}
        >
          <div
            className="bg-[#0c111e] border border-slate-700 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-white truncate">{modalStyle.name}</h3>
                <p className="text-[11px] text-slate-400">{modalStyle.category}</p>
              </div>
              <button
                onClick={() => setModalStyle(null)}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center">
              {modalStyle.preview_video && (
                <video
                  src={modalStyle.preview_video}
                  controls
                  autoPlay
                  loop
                  className="max-h-[68vh] w-full object-contain"
                />
              )}
            </div>
            <div className="p-4 flex items-center justify-between gap-3 border-t border-slate-800">
              <p className="text-[11px] text-slate-400 line-clamp-2 flex-1">
                {modalStyle.description}
              </p>
              <Link
                href={`/create?style=${encodeURIComponent(modalStyle.id)}`}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold shrink-0"
              >
                Usar Estilo
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
