'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Play,
  Loader2,
  X,
  Wand2,
  Copy,
  Check,
  Camera,
  Volume2,
  Clock,
} from 'lucide-react';
import { buildEffectExtractorPrompt } from '@/lib/prompt-manifest';
import EffectPreviewModal, {
  type GlobalAudioAssetInfo,
  type VideoEffectItem,
} from '@/components/effects/EffectPreviewModal';
import EffectStageFrame from '@/components/effects/EffectStageFrame';
import StylePreviewToolbar from '@/components/studio/StylePreviewToolbar';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import {
  ARCHIVED_PROCEDURAL_EFFECT_IDS,
  SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS,
} from '@/lib/feature-flags';

export default function EffectsPage() {
  const { effectiveBrandPalette } = useActiveBrand();
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [effects, setEffects] = useState<VideoEffectItem[]>([]);
  const [globalAudioById, setGlobalAudioById] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [globalAudioByRole, setGlobalAudioByRole] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [activeEffect, setActiveEffect] = useState<VideoEffectItem | null>(null);

  const [showExtractor, setShowExtractor] = useState(false);
  const [refUrl, setRefUrl] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [copiedExt, setCopiedExt] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const loadEffects = () => {
    fetch('/api/studio/effects')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.effects)) setEffects(data.effects);
        if (data?.globalAudioById) setGlobalAudioById(data.globalAudioById);
        if (data?.globalAudioByRole) setGlobalAudioByRole(data.globalAudioByRole);
      })
      .catch((err) => console.error('Erro ao carregar efeitos:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadEffects();
  }, []);

  const handleSyncBuiltin = async () => {
    setSyncing(true);
    try {
      await fetch('/api/studio/effects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_builtin' }),
      });
      loadEffects();
    } finally {
      setSyncing(false);
    }
  };

  const visibleEffects = useMemo(
    () =>
      SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS
        ? effects
        : effects.filter((e) => !ARCHIVED_PROCEDURAL_EFFECT_IDS.has(e.id)),
    [effects]
  );

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(visibleEffects.map((e) => e.category || 'motion')))],
    [visibleEffects]
  );

  const filtered = useMemo(
    () =>
      selectedCategory === 'Todos'
        ? visibleEffects
        : visibleEffects.filter((e) => (e.category || 'motion') === selectedCategory),
    [visibleEffects, selectedCategory]
  );

  const activeStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const handleOpenEffect = (fx: VideoEffectItem) => {
    setActiveEffect(fx);
  };

  const extractorPrompt = buildEffectExtractorPrompt({
    referenceUrl: refUrl.trim() || 'https://www.instagram.com/reel/...',
    notes: refNotes.trim() || undefined,
  });

  const [extractingAi, setExtractingAi] = useState(false);

  const handleCopyExtractor = async () => {
    await navigator.clipboard.writeText(extractorPrompt);
    setCopiedExt(true);
    setTimeout(() => setCopiedExt(false), 2500);
  };

  const handleExtractWithAi = async () => {
    setExtractingAi(true);
    try {
      const res = await fetch('/api/studio/effects/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceUrl: refUrl.trim(),
          notes: refNotes.trim() || undefined,
          promptText: extractorPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || 'Não foi possível extrair com IA.');
        return;
      }
      setShowExtractor(false);
    } catch (err) {
      console.error('Erro ao extrair com IA:', err);
      alert('Erro ao conectar com a API Gemini.');
    } finally {
      setExtractingAi(false);
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-300 text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Biblioteca Atômica • Visual + Áudio Sincronizado</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Efeitos Visuais
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Clique em qualquer efeito para abrir o preview completo com timeline visual e trilha sonora sincronizada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <button
            type="button"
            onClick={handleSyncBuiltin}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs disabled:opacity-50"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{syncing ? 'Sincronizando...' : 'Sincronizar no Banco'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowExtractor(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-bold text-xs shadow-lg hover:opacity-95"
          >
            <Wand2 className="w-4 h-4" />
            <span>Extrair Efeitos de Vídeo</span>
          </button>
        </div>
      </div>

      {/* Barra de Estilo Visual (27) + Marca Ativa Global */}
      <StylePreviewToolbar
        selectedStyleId={selectedStyleId}
        onChangeStyleId={setSelectedStyleId}
        inheritsBrandPalette={true}
        stylesList={styles}
        onStylesLoaded={setStyles}
      />

      {/* Filtro de Categorias */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              selectedCategory === cat
                ? 'bg-gold-600 text-black'
                : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Lista Clicável de Efeitos */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando biblioteca de efeitos...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0a0a0a] border border-zinc-800 text-center space-y-3">
          <Sparkles className="w-10 h-10 text-gold-400 mx-auto" />
          <p className="text-sm font-bold text-white">
            Nenhum efeito cadastrado nesta categoria ainda
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Clique em <strong>Extrair Efeitos de Vídeo</strong> para analisar qualquer vídeo de referência e preencher a biblioteca automaticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((fx) => {
            const cueCount = fx.audio?.sfxCues?.length || 1;
            return (
              <button
                key={fx.id}
                type="button"
                onClick={() => handleOpenEffect(fx)}
                className="text-left rounded-2xl bg-[#0a0a0a] border border-zinc-800 hover:border-gold-400/80 hover:shadow-[0_12px_36px_rgba(251,191,36,0.12)] transition-all overflow-hidden flex flex-col group"
              >
                {/* Live 9:16 Stage Preview */}
                <div className="relative aspect-[9/16] w-full bg-[#09090B] border-b border-zinc-800/80 overflow-hidden">
                  <EffectStageFrame
                    effectId={fx.id}
                    name={fx.name}
                    durationSec={fx.durationSec || 5}
                    htmlTemplate={fx.htmlTemplate}
                    cssTemplate={fx.cssTemplate}
                    gsapTimeline={fx.gsapTimeline}
                    activeStyle={activeStyle}
                    brandPalette={effectiveBrandPalette}
                    mode="loop"
                  />
                  {/* Top floating pills */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-black/70 backdrop-blur-md text-gold-300 border border-gold-500/30 truncate">
                      {fx.category || 'motion'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-black/70 backdrop-blur-md text-zinc-200 border border-zinc-700/70 shrink-0">
                      <Clock className="w-2.5 h-2.5 text-gold-400" />
                      {fx.durationSec || 5}s
                    </span>
                  </div>
                  {/* Hover Play Overlay Badge */}
                  <div className="absolute inset-x-2.5 bottom-2.5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <div className="px-2.5 py-1.5 rounded-xl bg-gold-500 text-black text-[10px] font-black flex items-center justify-center gap-1.5 shadow-lg">
                      <Play className="w-3 h-3 fill-black" />
                      <span>Abrir Áudio + Timeline</span>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-black text-white group-hover:text-gold-300 transition-colors line-clamp-1">
                      {fx.name}
                    </h2>
                    {fx.description && (
                      <p className="text-[10px] text-zinc-400 line-clamp-2 mt-1 leading-snug">
                        {fx.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-zinc-800/70 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                      <Volume2 className="w-3 h-3 text-emerald-400" />
                      {cueCount} SFX
                    </span>
                    <span className="inline-flex items-center gap-1 truncate max-w-[95px]">
                      <Camera className="w-3 h-3 text-sky-400 shrink-0" />
                      <span className="truncate">{fx.camera?.movement || 'drift'}</span>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal Completo de Preview Visual + Timeline Multi-Camadas */}
      {activeEffect && (
        <EffectPreviewModal
          effect={activeEffect}
          globalAudioById={globalAudioById}
          globalAudioByRole={globalAudioByRole}
          activeStyle={activeStyle}
          brandPalette={effectiveBrandPalette}
          onClose={() => setActiveEffect(null)}
        />
      )}

      {/* Modal Lateral: Extrator de Efeitos */}
      {showExtractor && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setShowExtractor(false)}
        >
          <aside
            className="w-full max-w-2xl h-full bg-[#0a0a0a] border-l border-zinc-800 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-800">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
                  Extrator Triplo v4.0 • Estilo + Efeitos + Modelo
                </span>
                <h2 className="text-base font-black text-white flex items-center gap-2 mt-0.5">
                  <Wand2 className="w-4 h-4 text-gold-400" />
                  Extrair Estilo, Efeitos e Modelo de Vídeo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowExtractor(false)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1.5">
                  URL ou Caminho do Vídeo de Referência
                </label>
                <input
                  type="text"
                  value={refUrl}
                  onChange={(e) => setRefUrl(e.target.value)}
                  placeholder="https://www.instagram.com/reel/... ou URL MP4"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1.5">
                  Observações / Foco da Extração (opcional)
                </label>
                <textarea
                  rows={3}
                  value={refNotes}
                  onChange={(e) => setRefNotes(e.target.value)}
                  placeholder="Ex.: Extrair efeitos visuais + sfxCues sincronizados..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
                />
              </div>

              <pre className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap max-h-80 overflow-y-auto">
                {extractorPrompt}
              </pre>
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 bg-[#0a0a0a] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowExtractor(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={handleCopyExtractor}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold border border-zinc-700"
              >
                {copiedExt ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-gold-400" />}
                {copiedExt ? 'Copiado!' : 'Copiar Prompt'}
              </button>
              <button
                type="button"
                disabled={extractingAi}
                onClick={handleExtractWithAi}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-black shadow-lg hover:opacity-95 disabled:opacity-50"
              >
                {extractingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {extractingAi ? 'Extraindo...' : 'Extrair com IA'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
