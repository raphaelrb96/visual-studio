'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Download,
  Search,
  Loader2,
  X,
  Sparkles,
} from 'lucide-react';
import type { RenderedVideoItem } from '@/app/api/studio/videos/route';

export default function VideosPage() {
  const [videos, setVideos] = useState<RenderedVideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeVideo, setActiveVideo] = useState<RenderedVideoItem | null>(null);

  useEffect(() => {
    fetch('/api/studio/videos')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.videos)) {
          setVideos(data.videos);
        }
      })
      .catch((err) => console.error('Erro ao carregar vídeos:', err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = videos.filter((v) =>
    `${v.title} ${v.styleLabel} ${v.id}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-white tracking-tight">Meus Vídeos</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300">
              {videos.length}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Passe o mouse para prévia instantânea ou clique em Assistir para player ampliado.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar vídeo..."
            className="w-full bg-[#0c111e] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando galeria de vídeos renderizados...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0c111e] border border-slate-800 text-center text-slate-400 text-sm">
          Nenhum vídeo encontrado em <code className="text-cyan-400">render-engine/projects/</code>.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
          {filtered.map((vid) => (
            <div
              key={vid.id}
              className="rounded-2xl bg-[#0c111e] border border-slate-800/90 hover:border-indigo-500/50 overflow-hidden flex flex-col justify-between transition-all group"
            >
              {/* 9:16 Video Card */}
              <div
                className="relative aspect-[9/16] bg-black overflow-hidden cursor-pointer"
                onClick={() => setActiveVideo(vid)}
              >
                <video
                  src={vid.videoUrl}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                  onMouseLeave={(e) => {
                    e.currentTarget.pause();
                    e.currentTarget.currentTime = 0;
                  }}
                  className="w-full h-full object-cover"
                />

                <span className="absolute top-2.5 left-2.5 right-2.5 truncate px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur text-[10px] font-bold text-slate-200 border border-white/10">
                  {vid.styleLabel}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveVideo(vid);
                  }}
                  className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-indigo-600 text-white text-[11px] font-bold flex items-center gap-1 border border-white/10 transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Assistir</span>
                </button>
              </div>

              {/* Meta & Actions */}
              <div className="p-3.5 space-y-3">
                <div>
                  <h2 className="text-xs font-extrabold text-white line-clamp-2 leading-snug">
                    {vid.title}
                  </h2>
                  <p className="text-[10px] font-mono text-slate-400 mt-1">
                    {vid.sizeLabel} • {vid.aspectRatio}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={vid.styleId ? `/create?style=${encodeURIComponent(vid.styleId)}` : '/create'}
                    className="py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-bold text-slate-200 text-center transition-colors"
                  >
                    Usar Estilo
                  </Link>
                  <a
                    href={vid.videoUrl}
                    download={`${vid.id}.mp4`}
                    className="py-1.5 px-2 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 text-[11px] font-bold text-white flex items-center justify-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>MP4</span>
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Player Ampliado */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="bg-[#0c111e] border border-slate-700 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-white truncate">{activeVideo.title}</h3>
                <p className="text-[11px] text-slate-400">{activeVideo.styleLabel} • {activeVideo.sizeLabel}</p>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center">
              <video
                src={activeVideo.videoUrl}
                controls
                autoPlay
                className="max-h-[70vh] w-full object-contain"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-3 border-t border-slate-800">
              <Link
                href={activeVideo.styleId ? `/create?style=${encodeURIComponent(activeVideo.styleId)}` : '/create'}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Criar com este Estilo</span>
              </Link>
              <a
                href={activeVideo.videoUrl}
                download={`${activeVideo.id}.mp4`}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar MP4</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
