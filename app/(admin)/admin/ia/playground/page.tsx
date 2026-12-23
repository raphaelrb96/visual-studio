'use client';

import React, { useState } from 'react';
import { Loader2, Play, Sparkles, Image as ImageIcon, Mic, Video } from 'lucide-react';

export default function AdminAiPlaygroundPage() {
  const [mode, setMode] = useState<'image' | 'voice' | 'lipsync' | 'faceswap'>('image');
  const [prompt, setPrompt] = useState('Estúdio minimalista escuro com iluminação dourada cinematográfica');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1'>('16:9');
  const [quality, setQuality] = useState<'fast' | 'hd'>('fast');
  const [videoUrl, setVideoUrl] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  const runTest = async () => {
    setLoading(true);
    setResult(null);
    try {
      const endpointMap = {
        image: '/api/v1/media/image',
        voice: '/api/v1/media/voice',
        lipsync: '/api/v1/media/lipsync',
        faceswap: '/api/v1/media/faceswap',
      };
      const payload =
        mode === 'image'
          ? { prompt, aspectRatio, quality }
          : mode === 'voice'
            ? { text: prompt, voiceProfile: 'natural' }
            : mode === 'lipsync'
              ? { videoUrl, audioUrl }
              : { sourceFaceUrl: audioUrl, targetVideoUrl: videoUrl, enhanceFace: true };

      const res = await fetch(endpointMap[mode], {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-worker-secret': process.env.NEXT_PUBLIC_DEV_WORKER_SECRET || '',
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({ error: 'Resposta inválida' }));
      setResult({ status: res.status, ...json });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 flex items-center gap-3 border border-zinc-800/80">
        <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5 text-gold-400" />
        </div>
        <div>
          <h1 className="text-lg font-black text-white tracking-tight">Playground da API de IA</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Teste geração de imagem, voz, lip-sync e troca de rosto direto pelo Admin.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'image', label: 'Imagem', icon: ImageIcon },
          { id: 'voice', label: 'Voz (TTS)', icon: Mic },
          { id: 'lipsync', label: 'Lip-Sync', icon: Video },
          { id: 'faceswap', label: 'Troca de Rosto', icon: Video },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id as typeof mode);
                setResult(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                mode === t.id
                  ? 'bg-gold-500 text-black border-gold-400'
                  : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-4">
          {(mode === 'image' || mode === 'voice') ? (
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-zinc-300">
                {mode === 'image' ? 'Prompt Visual' : 'Texto da Narração'}
              </span>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3 text-xs text-white focus:outline-none focus:border-gold-500/50"
              />
            </label>
          ) : (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-zinc-300">URL do Vídeo Alvo</span>
                <input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-zinc-300">
                  {mode === 'lipsync' ? 'URL do Áudio' : 'URL da Foto do Rosto'}
                </span>
                <input
                  value={audioUrl}
                  onChange={(e) => setAudioUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                />
              </label>
            </div>
          )}

          {mode === 'image' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Formato</span>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                >
                  <option value="16:9">16:9 (Horizontal)</option>
                  <option value="9:16">9:16 (Vertical)</option>
                  <option value="1:1">1:1 (Quadrado)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Qualidade</span>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as typeof quality)}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                >
                  <option value="fast">Fast (Turbo)</option>
                  <option value="hd">HD (High Fidelity)</option>
                </select>
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={runTest}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
            {loading ? 'Executando na GPU...' : 'Executar Teste'}
          </button>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Resposta da API</h2>
          {typeof result?.imageUrl === 'string' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={result.imageUrl} alt="Resultado" className="w-full max-h-64 object-contain rounded-xl bg-black" />
          )}
          <pre className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-80">
            {result ? JSON.stringify(result, null, 2) : '// Aguardando execução...'}
          </pre>
        </div>
      </div>
    </div>
  );
}
