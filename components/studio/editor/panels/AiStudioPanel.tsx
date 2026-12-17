'use client';

import React, { useState } from 'react';
import { Loader2, Send, Sparkles, Wand2 } from 'lucide-react';

interface AiStudioPanelProps {
  runningAi: boolean;
  selectedClipLabel?: string;
  onEnrichProject: (customInstruction?: string) => Promise<void> | void;
  onGenerateSceneImage?: (prompt: string) => Promise<void> | void;
}

export default function AiStudioPanel({
  runningAi,
  selectedClipLabel,
  onEnrichProject,
  onGenerateSceneImage,
}: AiStudioPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [imagePrompt, setImagePrompt] = useState('');

  const handleRunPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || runningAi) return;
    await onEnrichProject(prompt.trim());
    setPrompt('');
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3 py-2.5 border-b border-zinc-800 bg-[#050505] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
          <Sparkles className="w-3.5 h-3.5 text-gold-400" />
          <span>Container de IA</span>
        </div>
        {runningAi && <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-400" />}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div className="p-3 rounded-xl bg-[#050505] border border-zinc-800/90 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Ações Rápidas
          </p>
          <button
            type="button"
            disabled={runningAi}
            onClick={() => onEnrichProject()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-500 text-black text-xs font-extrabold disabled:opacity-50 hover:brightness-110 transition-all"
          >
            {runningAi ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>Otimizar Copy &amp; Efeitos com IA</span>
          </button>
          <p className="text-[10px] text-zinc-500 leading-relaxed">
            Reescreve headlines de retenção e ajusta os gatilhos visuais das cenas automaticamente.
          </p>
        </div>

        <form
          onSubmit={handleRunPrompt}
          className="p-3 rounded-xl bg-[#050505] border border-zinc-800/90 space-y-2.5"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Comando Direto para IA
          </p>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex.: Deixe o gancho inicial mais agressivo e reduza as cenas para 3.5s..."
            className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/50"
          />
          <button
            type="submit"
            disabled={runningAi || !prompt.trim()}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 text-xs font-bold text-gold-400 disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Executar Instrução</span>
          </button>
        </form>

        {onGenerateSceneImage && (
          <div className="p-3 rounded-xl bg-[#050505] border border-zinc-800/90 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Gerar Imagem para Cena
            </p>
            {selectedClipLabel && (
              <p className="text-[10px] text-zinc-500 truncate">
                Alvo: <span className="text-gold-400">{selectedClipLabel}</span>
              </p>
            )}
            <input
              type="text"
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              placeholder="Descreva o B-roll ou imagem da cena..."
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/50"
            />
            <button
              type="button"
              disabled={runningAi || !imagePrompt.trim()}
              onClick={async () => {
                if (!imagePrompt.trim()) return;
                await onGenerateSceneImage(imagePrompt.trim());
                setImagePrompt('');
              }}
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 disabled:opacity-40"
            >
              Gerar e Inserir na Timeline
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
