'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wand2,
  X,
} from 'lucide-react';
import { buildEffectExtractorPrompt } from '@/lib/prompt-manifest';

export interface ExtractionResultSummary {
  scope: 'global' | 'brand';
  saved: {
    styles: number;
    effects: number;
    sfxAssets: number;
    animatedTexts: number;
    worlds: number;
    objects: number;
    characters: number;
    videoModels: number;
  };
  ids?: {
    styleId?: string | null;
    modelId?: string | null;
    effectIds?: string[];
    sfxIds?: string[];
    animatedTextIds?: string[];
    worldIds?: string[];
    objectIds?: string[];
    characterIds?: string[];
  };
}

interface ReferenceVideoExtractorModalProps {
  /** 'admin' salva todas as 8 camadas e SFX como Mídia Global da Plataforma; 'user' salva isolado em Usuário + Marca Ativa */
  mode: 'admin' | 'user';
  uid?: string | null;
  brandId?: string | null;
  brandName?: string | null;
  onClose: () => void;
  onExtracted?: (summary: ExtractionResultSummary) => void;
}

/**
 * Modal Unificado Extrator Completo 8-em-1 de Vídeo de Referência (v11.2)
 * Extrai e salva separadamente no Firestore:
 * 1. Estilo & Tema | 2. Efeitos Visuais | 3. Efeitos Sonoros (SFX) | 4. Textos Animados
 * 5. Ambientes 2D | 6. Objetos 2D | 7. Personagens 2D | 8. Modelo de Vídeo Composto
 */
export default function ReferenceVideoExtractorModal({
  mode,
  uid,
  brandId,
  brandName,
  onClose,
  onExtracted,
}: ReferenceVideoExtractorModalProps) {
  const isGlobal = mode === 'admin';
  const [refUrl, setRefUrl] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractionResultSummary | null>(null);

  const extractorPrompt = buildEffectExtractorPrompt({
    referenceUrl: refUrl.trim() || 'https://www.instagram.com/reel/...',
    notes: refNotes.trim() || undefined,
    targetScope: isGlobal ? 'global' : 'brand',
    uid: uid || undefined,
    brandId: brandId || undefined,
    brandName: brandName || undefined,
  });

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(extractorPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const handleExtract = async () => {
    setErrorMsg(null);
    setResult(null);

    if (!refUrl.trim()) {
      setErrorMsg('Informe a URL ou caminho do vídeo de referência.');
      return;
    }

    if (!isGlobal && (!uid || !brandId)) {
      setErrorMsg('Selecione uma Marca Ativa no cabeçalho antes de extrair para sua marca.');
      return;
    }

    setExtracting(true);
    try {
      const res = await fetch('/api/studio/effects/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceUrl: refUrl.trim(),
          notes: refNotes.trim() || undefined,
          promptText: extractorPrompt,
          targetScope: isGlobal ? 'global' : 'brand',
          uid: isGlobal ? undefined : uid,
          brandId: isGlobal ? undefined : brandId,
          brandName: isGlobal ? undefined : brandName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Não foi possível concluir a extração com a API Gemini.');
        return;
      }
      const summary: ExtractionResultSummary = {
        scope: data.scope || (isGlobal ? 'global' : 'brand'),
        saved: data.saved || {
          styles: data.styleId ? 1 : 0,
          effects: data.savedEffects || 0,
          sfxAssets: 0,
          animatedTexts: 0,
          worlds: 0,
          objects: 0,
          characters: 0,
          videoModels: data.modelId ? 1 : 0,
        },
        ids: data.ids,
      };
      setResult(summary);
      onExtracted?.(summary);
    } catch (err) {
      console.error('[ReferenceVideoExtractorModal] Erro:', err);
      setErrorMsg('Erro de conexão ao executar o extrator 8-em-1.');
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 !m-0 z-[110] bg-black/80 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-2xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-800 bg-[#0d0d10]">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
                Extrator Completo 8-em-1 • v11.2
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isGlobal
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-200'
                }`}
              >
                {isGlobal ? (
                  <>
                    <ShieldCheck className="w-3 h-3" />
                    <span>Admin · Salva como Mídia Global</span>
                  </>
                ) : (
                  <>
                    <UserRound className="w-3 h-3 text-gold-400" />
                    <span>Marca · {brandName || 'Selecione uma marca'}</span>
                  </>
                )}
              </span>
            </div>
            <h2 className="text-base font-black text-white flex items-center gap-2 mt-1">
              <Wand2 className="w-4 h-4 text-gold-400" />
              Extrair Modelo Completo de Vídeo de Referência
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {/* Mapa visual dos 8 ativos separados */}
          <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-black text-white">
              <Globe className="w-3.5 h-3.5 text-gold-400" />
              <span>Extração Separada Automática em 8 Coleções do Banco:</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-semibold text-zinc-300">
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">1. Tema & Estilo</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">2. Efeitos Visuais</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">3. Efeitos Sonoros</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">4. Textos Animados</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">5. Ambientes 2D</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">6. Objetos 2D</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">7. Personagens 2D</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-gold-300">8. Modelo de Vídeo</span>
            </div>
            <p className="text-[10.5px] text-zinc-400 leading-relaxed">
              {isGlobal
                ? 'Destino Admin: todos os 8 ativos e arquivos de SFX serão salvos como Mídia Global da Plataforma (visíveis para todos os usuários).'
                : `Destino Usuário & Marca: todos os 8 ativos e arquivos de SFX serão isolados no cofre de "${brandName || 'Marca Ativa'}" (scope: brand).`}
            </p>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1.5">
              URL ou Caminho do Vídeo de Referência
            </label>
            <input
              type="text"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="https://www.instagram.com/reel/..., TikTok, YouTube Shorts ou URL MP4"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1.5">
              Observações / Foco da Extração (opcional)
            </label>
            <textarea
              rows={2}
              value={refNotes}
              onChange={(e) => setRefNotes(e.target.value)}
              placeholder="Ex.: Focar nas transições rápidas, estilo de legenda karaoke, personagem mascote e efeitos sonoros..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 font-semibold">
              {errorMsg}
            </div>
          )}

          {result && (
            <div className="p-4 rounded-2xl bg-emerald-950/35 border border-emerald-500/35 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-emerald-300">
                <Check className="w-4 h-4" />
                <span>
                  Extração 8-em-1 concluída e salva em{' '}
                  {result.scope === 'global' ? 'Escopo Global (Admin)' : `Marca (${brandName || brandId})`}!
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-zinc-200">
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800">Estilos: {result.saved.styles}</div>
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800">Efeitos: {result.saved.effects}</div>
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800">SFX: {result.saved.sfxAssets}</div>
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800">Textos: {result.saved.animatedTexts}</div>
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800">Ambientes: {result.saved.worlds}</div>
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800">Objetos: {result.saved.objects}</div>
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800">Personagens: {result.saved.characters}</div>
                <div className="p-2 rounded-lg bg-black/40 border border-zinc-800 text-gold-300">Modelos: {result.saved.videoModels}</div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-zinc-500 block">
              Prompt da Skill `/design-system-extractor` v11.2 (pronto para copiar ou rodar via IA)
            </span>
            <pre className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap max-h-64 overflow-y-auto">
              {extractorPrompt}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-800 bg-[#0a0a0a] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300"
          >
            Fechar
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold border border-zinc-700"
            >
              {copiedPrompt ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-gold-400" />}
              {copiedPrompt ? 'Prompt Copiado!' : 'Copiar Prompt Skill'}
            </button>
            <button
              type="button"
              disabled={extracting}
              onClick={handleExtract}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-black shadow-lg hover:opacity-95 disabled:opacity-50"
            >
              {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {extracting
                ? 'Extraindo 8 Ativos...'
                : isGlobal
                  ? 'Extrair & Salvar Global'
                  : 'Extrair & Salvar na Marca'}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
