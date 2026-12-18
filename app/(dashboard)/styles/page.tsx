'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Palette,
  Sparkles,
  Loader2,
  X,
  Check,
  Copy,
  Layers,
  Sliders,
  Eye,
  Wand2,
} from 'lucide-react';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import { BUILTIN_PROCEDURAL_CHARACTERS } from '@/lib/procedural-world/characters';
import EffectStageFrame, { type EffectStageFrameHandle } from '@/components/effects/EffectStageFrame';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import AnimatedStyleShowcase from '@/components/studio/AnimatedStyleShowcase';
import PreviewSuperTimeline, {
  buildStylePreviewTimeline,
  usePreviewPlaybackClock,
} from '@/components/studio/timeline/PreviewSuperTimeline';

const SHOWCASE_CHARACTER_IDS = [
  'char-cat-mascot',
  'char-fox-mascot',
  'char-narrator-pro',
  'char-robot-ai',
  'char-cartoon-creator',
];

const FAMILIES = [
  'Todos',
  '3D & Cinema',
  'Artesanal & Tátil',
  'Ilustração & Anime',
  'Games & Retrô',
] as const;

export default function VisualStylesPage() {
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [effects, setEffects] = useState<VideoEffectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedFamily, setSelectedFamily] = useState<string>('Todos');
  const [showcaseCharId, setShowcaseCharId] = useState<string>('char-cat-mascot');
  const [modalPreviewMode, setModalPreviewMode] = useState<'scene2d' | 'effect'>('scene2d');
  const [activeStyle, setActiveStyle] = useState<VisualStyleRecord | null>(null);
  const [testEffectId, setTestEffectId] = useState<string>('ig-01-orbit');
  const [copiedDirective, setCopiedDirective] = useState(false);

  const showcaseCharacters = useMemo(
    () =>
      SHOWCASE_CHARACTER_IDS.map((id) =>
        BUILTIN_PROCEDURAL_CHARACTERS.find((c) => c.id === id)
      ).filter((x): x is NonNullable<typeof x> => Boolean(x)),
    []
  );

  const activeShowcaseCharacter = useMemo(
    () =>
      showcaseCharacters.find((c) => c.id === showcaseCharId) ||
      BUILTIN_PROCEDURAL_CHARACTERS[0],
    [showcaseCharacters, showcaseCharId]
  );

  const loadAll = () => {
    setLoading(true);
    const qs = activeBrand?.id ? `?brandId=${encodeURIComponent(activeBrand.id)}` : '';
    Promise.all([
      fetch(`/api/studio/styles${qs}`).then((r) => r.json()),
      fetch(`/api/studio/effects${qs}`).then((r) => r.json()),
    ])
      .then(([sData, eData]) => {
        if (Array.isArray(sData?.styles)) setStyles(sData.styles);
        if (Array.isArray(eData?.effects)) {
          setEffects(eData.effects);
          if (eData.effects.length > 0 && !eData.effects.some((x: VideoEffectItem) => x.id === testEffectId)) {
            setTestEffectId(eData.effects[0].id);
          }
        }
      })
      .catch((err) => console.error('Erro ao carregar estilos:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBrand?.id]);

  const handleSeedStyles = async () => {
    setSyncing(true);
    try {
      await fetch('/api/studio/styles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_styles' }),
      });
      loadAll();
    } finally {
      setSyncing(false);
    }
  };

  const filtered = useMemo(() => {
    if (selectedFamily === 'Todos') return styles;
    return styles.filter((s) => s.family === selectedFamily);
  }, [styles, selectedFamily]);

  const testEffect = useMemo(
    () => effects.find((e) => e.id === testEffectId) || effects[0] || null,
    [effects, testEffectId]
  );

  const styleStageRef = useRef<EffectStageFrameHandle | null>(null);
  const styleModalDuration =
    modalPreviewMode === 'effect' ? Math.max(3, testEffect?.durationSec || 5) : 6;
  const styleClock = usePreviewPlaybackClock(
    styleModalDuration,
    activeStyle ? `${activeStyle.id}:${modalPreviewMode}:${testEffect?.id || ''}` : null,
    true
  );

  useEffect(() => {
    if (modalPreviewMode === 'effect') {
      styleStageRef.current?.seek(styleClock.currentTimeSec);
    }
  }, [modalPreviewMode, styleClock.currentTimeSec]);

  const styleTimelineProject = useMemo(() => {
    if (!activeStyle) return null;
    return buildStylePreviewTimeline(
      activeStyle,
      activeShowcaseCharacter.name,
      modalPreviewMode,
      testEffect?.name,
      styleModalDuration
    );
  }, [activeStyle, activeShowcaseCharacter.name, modalPreviewMode, testEffect?.name, styleModalDuration]);

  const handleCopyPrompt = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedDirective(true);
    setTimeout(() => setCopiedDirective(false), 2000);
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-300 text-xs font-bold mb-2">
            <Palette className="w-3.5 h-3.5" />
            <span>Motor Estrutural v11.1 • {styles.length || 33} Estilos Animados ao Vivo</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Temas & Estilos Visuais
          </h1>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
            Cada estilo transforma estruturalmente geometria, materiais, contornos, volume, iluminação, tipografia e FPS em Personagens, Ambientes, Objetos, Textos e Efeitos.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={handleSeedStyles}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs disabled:opacity-50"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{syncing ? 'Sincronizando...' : `Sincronizar ${styles.length || 33} Estilos no Banco`}</span>
          </button>
        </div>
      </div>

      {/* Barra de Protagonista das Prévias Animadas (troque o personagem em TODOS os 33 cards ao vivo!) */}
      <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0c] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs">
          <span className="font-black text-white block">
            Protagonista das Prévias Animadas (estilo cena 2D ao vivo)
          </span>
          <span className="text-[11px] text-zinc-400">
            Troque o personagem da biblioteca global para ver todos os {styles.length} estilos transformando a mesma cena em tempo real.
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto shrink-0">
          {showcaseCharacters.map((ch) => {
            const selected = ch.id === showcaseCharId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setShowcaseCharId(ch.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                  selected
                    ? 'bg-gold-500 text-black border-gold-400 shadow'
                    : 'bg-zinc-900/90 text-zinc-300 border-zinc-800 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {ch.name.replace(/ \(.*\)$/, '')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtros por Família */}
      <div className="flex flex-wrap gap-2">
        {FAMILIES.map((fam) => {
          const count = fam === 'Todos' ? styles.length : styles.filter((s) => s.family === fam).length;
          return (
            <button
              key={fam}
              type="button"
              onClick={() => setSelectedFamily(fam)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                selectedFamily === fam
                  ? 'bg-gold-600 text-black'
                  : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
              }`}
            >
              {fam} ({count})
            </button>
          );
        })}
      </div>

      {/* Grid de Estilos com Prévia Visual em Código */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando catálogo de Temas & Estilos...</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStyle(st)}
              className="text-left rounded-2xl bg-[#0a0a0a] border border-zinc-800 hover:border-gold-400/80 hover:shadow-[0_12px_36px_rgba(251,191,36,0.18)] transition-all overflow-hidden flex flex-col group"
            >
              {/* Prévia 100% ANIMADA 2D ao vivo (Personagem + Ambiente + Xícara transformados pelo estilo) */}
              <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-zinc-800/80 bg-[#09090B]">
                <AnimatedStyleShowcase
                  styleRecord={st}
                  character={activeShowcaseCharacter}
                  brandPalette={effectiveBrandPalette}
                />
                <div className="absolute inset-x-2.5 bottom-2.5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30">
                  <div className="px-2.5 py-1.5 rounded-xl bg-gold-500 text-black text-[10px] font-black flex items-center justify-center gap-1.5 shadow-lg">
                    <Eye className="w-3 h-3" />
                    <span>Inspecionar & Testar</span>
                  </div>
                </div>
              </div>

              {/* Rodapé */}
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h2 className="text-xs font-black text-white group-hover:text-gold-300 transition-colors line-clamp-1">
                    {st.name}
                  </h2>
                  <p className="text-[10px] text-zinc-400 line-clamp-2 mt-1 leading-snug">
                    {st.tagline}
                  </p>
                </div>

                <div className="pt-2 border-t border-zinc-800/70 flex items-center justify-between text-[9px] font-mono text-zinc-400">
                  <span className="truncate">{st.surfaceFx.material}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ background: st.tokens.primary }} />
                    <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ background: st.tokens.secondary }} />
                    <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ background: st.tokens.accent }} />
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Modal de Inspeção do Estilo + Teste ao Vivo sobre qualquer Efeito */}
      {activeStyle && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setActiveStyle(null)}
        >
          <div
            className="w-full max-w-5xl bg-[#0a0a0a] border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[94vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-zinc-800 bg-[#0d0d10]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
                    Tema & Estilo v4.0 • {activeStyle.family}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[9px] font-mono text-zinc-400">
                    {activeStyle.id}
                  </span>
                </div>
                <h3 className="text-base font-black text-white">{activeStyle.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveStyle(null)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body + Super Timeline Padronizada abaixo da prévia */}
            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
              {/* Live Skin Tester: Cena 2D Animada do Estilo ou Teste sobre qualquer Efeito */}
              <div className="flex flex-col items-center gap-3">
                <div className="w-full inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-1 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setModalPreviewMode('scene2d')}
                    className={`flex-1 py-1.5 rounded-lg transition-colors ${
                      modalPreviewMode === 'scene2d'
                        ? 'bg-gold-500 text-black'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Cena 2D Animada
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalPreviewMode('effect')}
                    className={`flex-1 py-1.5 rounded-lg transition-colors ${
                      modalPreviewMode === 'effect'
                        ? 'bg-gold-500 text-black'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Testar em Efeito
                  </button>
                </div>

                {modalPreviewMode === 'effect' && (
                  <div className="w-full">
                    <label className="text-[10px] font-bold uppercase text-zinc-400 flex items-center gap-1.5 mb-1.5">
                      <Layers className="w-3 h-3 text-gold-400" />
                      Escolher Efeito Visual:
                    </label>
                    <select
                      value={testEffectId}
                      onChange={(e) => setTestEffectId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
                    >
                      {effects.map((fx) => (
                        <option key={fx.id} value={fx.id}>
                          {fx.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="aspect-[9/16] w-full max-w-[270px] rounded-2xl overflow-hidden bg-[#09090B] border border-zinc-800 shadow-2xl">
                  {modalPreviewMode === 'scene2d' ? (
                    <AnimatedStyleShowcase
                      styleRecord={activeStyle}
                      character={activeShowcaseCharacter}
                      brandPalette={effectiveBrandPalette}
                      mode="controlled"
                      currentTimeSec={styleClock.currentTimeSec}
                    />
                  ) : testEffect ? (
                    <EffectStageFrame
                      ref={styleStageRef}
                      effectId={testEffect.id}
                      name={`${testEffect.name} + ${activeStyle.name}`}
                      durationSec={testEffect.durationSec || 5}
                      htmlTemplate={testEffect.htmlTemplate}
                      cssTemplate={testEffect.cssTemplate}
                      gsapTimeline={testEffect.gsapTimeline}
                      activeStyle={activeStyle}
                      brandPalette={effectiveBrandPalette}
                      mode="controlled"
                    />
                  ) : null}
                </div>
                <p className="text-[10px] text-zinc-500 text-center">
                  {modalPreviewMode === 'scene2d'
                    ? 'Cena 2D viva transformada estruturalmente por geometria, materiais, contorno e FPS deste estilo.'
                    : 'O estilo veste o efeito ao vivo sem alterar a estrutura nem a sincronia de áudio.'}
                </p>
              </div>

              {/* Design System Tokens + Variáveis + Diretrizes IA */}
              <div className="space-y-4 min-w-0">
                <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                  <span className="text-[10px] font-bold uppercase text-gold-400">Descrição & Uso</span>
                  <p className="text-xs text-zinc-200 leading-relaxed">{activeStyle.description}</p>
                  <p className="text-[11px] text-zinc-400">
                    <strong className="text-zinc-300">Quando usar:</strong> {activeStyle.whenToUse}
                  </p>
                </div>

                {/* Paleta & Tokens */}
                <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Sliders className="w-3.5 h-3.5 text-gold-400" />
                    <span>Tokens & Variáveis do Design System</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md border border-white/20 shrink-0" style={{ background: activeStyle.tokens.primary }} />
                      <div className="min-w-0">
                        <span className="text-[9px] text-zinc-500 block">Primary</span>
                        <span className="font-mono text-zinc-200 truncate block">{activeStyle.tokens.primary}</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md border border-white/20 shrink-0" style={{ background: activeStyle.tokens.secondary }} />
                      <div className="min-w-0">
                        <span className="text-[9px] text-zinc-500 block">Secondary</span>
                        <span className="font-mono text-zinc-200 truncate block">{activeStyle.tokens.secondary}</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md border border-white/20 shrink-0" style={{ background: activeStyle.tokens.accent }} />
                      <div className="min-w-0">
                        <span className="text-[9px] text-zinc-500 block">Accent</span>
                        <span className="font-mono text-zinc-200 truncate block">{activeStyle.tokens.accent}</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800">
                      <span className="text-[9px] text-zinc-500 block">Material / Textura</span>
                      <span className="font-mono text-zinc-200">{activeStyle.surfaceFx.material}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800">
                      <span className="text-[9px] text-zinc-500 block">Sensação de Movimento</span>
                      <span className="font-mono text-zinc-200">{activeStyle.surfaceFx.motionFeel}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800">
                      <span className="text-[9px] text-zinc-500 block">Borda / Raio</span>
                      <span className="font-mono text-zinc-200">
                        {activeStyle.tokens.borderWidthPx}px {activeStyle.tokens.borderStyle} • {activeStyle.tokens.radiusPx}px
                      </span>
                    </div>
                  </div>
                </div>

                {/* Diretrizes para Geração de Imagens IA */}
                <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5 text-gold-400" />
                      Diretriz de Prompt IA (Imagens & B-Roll)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(activeStyle.aiDirectives.imagePromptPrefix)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-zinc-200"
                    >
                      {copiedDirective ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedDirective ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] font-mono text-emerald-200 bg-emerald-950/30 border border-emerald-500/20 rounded-xl p-3">
                    {activeStyle.aiDirectives.imagePromptPrefix}
                  </p>
                  <p className="text-[10px] font-mono text-rose-300/90">
                    <strong>Evitar:</strong> {activeStyle.aiDirectives.imagePromptNegative}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {activeStyle.tags.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
              </div>

              {/* Super Timeline Padronizada (Modo Visualização) acoplada abaixo da prévia */}
              {styleTimelineProject && (
                <PreviewSuperTimeline
                  project={styleTimelineProject}
                  currentTimeSec={styleClock.currentTimeSec}
                  isPlaying={styleClock.isPlaying}
                  defaultZoomPxPerSec={110}
                  heightClassName="h-[225px]"
                  subtitle={`${activeStyle.name} · ${modalPreviewMode === 'scene2d' ? 'Cena 2D Viva' : testEffect?.name || 'Efeito'}`}
                  onSeek={(t) => {
                    styleClock.setIsPlaying(false);
                    styleClock.seek(t);
                  }}
                  onTogglePlay={styleClock.togglePlay}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
