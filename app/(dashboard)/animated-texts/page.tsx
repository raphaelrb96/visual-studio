'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Type,
  Sparkles,
  Check,
  Loader2,
  Wand2,
  X,
  Save,
  Volume2,
  VolumeX,
  Mic,
} from 'lucide-react';
import type { SyncedWordTiming } from '@/lib/tts-viseme-sync';
import {
  BUILTIN_ANIMATED_TEXT_PRESETS,
  CAPTION_THEMES,
  TEXT_ANIMATION_PRESETS,
  type AnimatedTextKind,
  type AnimatedTextPresetRecord,
  type CaptionThemeId,
  type TextAnchor,
  type TextEmphasisFx,
  type TextEnterFx,
  type TextExitFx,
  type TextSyncMode,
} from '@/lib/animated-text';
import AnimatedTextRuntime from '@/components/studio/runtimes/AnimatedTextRuntime';
import StylePreviewToolbar from '@/components/studio/StylePreviewToolbar';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import PreviewSuperTimeline, {
  buildAnimatedTextPreviewTimeline,
} from '@/components/studio/timeline/PreviewSuperTimeline';

export default function AnimatedTextsPage() {
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [presets, setPresets] = useState<AnimatedTextPresetRecord[]>(BUILTIN_ANIMATED_TEXT_PRESETS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [previewThemeOverride, setPreviewThemeOverride] = useState<CaptionThemeId | 'default'>('default');

  // Modal Inspector Interativo
  const [activePreset, setActivePreset] = useState<AnimatedTextPresetRecord | null>(null);
  const [modalTime, setModalTime] = useState(0);
  const [modalPlaying, setModalPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsWords, setTtsWords] = useState<SyncedWordTiming[] | undefined>(undefined);
  const [ttsSourceLabel, setTtsSourceLabel] = useState<string>('');
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);

  // Criador com IA
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const loadPresets = () => {
    setLoading(true);
    const qs = activeBrand?.id ? `?brandId=${encodeURIComponent(activeBrand.id)}` : '';
    fetch(`/api/studio/animated-texts${qs}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.presets) && data.presets.length > 0) {
          setPresets(data.presets);
        }
      })
      .catch((err) => console.error('Erro ao carregar textos animados:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPresets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBrand?.id]);

  // Clock controlado do Modal Inspector
  useEffect(() => {
    if (!activePreset || !modalPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const maxDur = Math.max(2.5, activePreset.defaultDurationSec || activePreset.layer.timing.endSec + 0.4);

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setModalTime((prev) => (prev + dt) % maxDur);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activePreset, modalPlaying]);

  const handleTestNeuralTtsSync = async () => {
    if (!activePreset || ttsLoading) return;
    const text = (activePreset.layer.text || '').trim();
    if (!text) return;
    setTtsLoading(true);
    try {
      const res = await fetch('/api/studio/tts-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: 'pt-BR-ThalitaMultilingualNeural' }),
      });
      const data = await res.json();
      if (data?.ok && Array.isArray(data.words)) {
        setTtsWords(data.words);
        setTtsSourceLabel(
          data.source === 'edge-tts-word-boundary'
            ? `Edge TTS Real (${data.words.length} palavras)`
            : `Fallback (${data.words.length} palavras)`
        );
        setActivePreset((prev) =>
          prev
            ? {
                ...prev,
                defaultDurationSec: Math.max(2.5, Number(data.durationSec) || prev.defaultDurationSec),
                layer: {
                  ...prev.layer,
                  timing: {
                    startSec: 0,
                    endSec: Math.max(2.2, Number(data.durationSec) || prev.layer.timing.endSec),
                  },
                },
              }
            : prev
        );
        if (data.audioDataUrl && !muted) {
          if (ttsAudioRef.current) {
            ttsAudioRef.current.pause();
          }
          const audio = new Audio(data.audioDataUrl);
          ttsAudioRef.current = audio;
          setModalPlaying(false);
          setModalTime(0);
          audio.ontimeupdate = () => {
            setModalTime(audio.currentTime);
          };
          audio.onended = () => {
            setModalPlaying(true);
          };
          audio.play().catch(() => setModalPlaying(true));
        } else {
          setModalTime(0);
          setModalPlaying(true);
        }
      }
    } finally {
      setTtsLoading(false);
    }
  };

  const playSfx = async (assetId: string) => {
    if (muted || typeof window === 'undefined' || !assetId) return;
    try {
      if (!audioCtxRef.current) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctor) audioCtxRef.current = new Ctor();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') await ctx.resume();
      const res = await fetch(`/api/studio/effects/audio/${encodeURIComponent(assetId)}`);
      if (!res.ok) return;
      const buf = await ctx.decodeAudioData((await res.arrayBuffer()).slice(0));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = 0.4;
      src.connect(g);
      g.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore audio error
    }
  };

  const handleSeed = async () => {
    setSyncing(true);
    try {
      await fetch('/api/studio/animated-texts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_builtin' }),
      });
      loadPresets();
    } finally {
      setSyncing(false);
    }
  };

  const handleSavePreset = async () => {
    if (!activePreset) return;
    setSaving(true);
    try {
      const res = await fetch('/api/studio/animated-texts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset: activePreset }),
      });
      if (res.ok) {
        loadPresets();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) return;
    setGeneratingAi(true);
    try {
      const res = await fetch('/api/studio/procedural/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetType: 'animated-text', prompt: aiPrompt.trim() }),
      });
      const data = await res.json();
      if (res.ok && data?.asset) {
        setShowAiModal(false);
        setAiPrompt('');
        loadPresets();
        setActivePreset(data.asset as AnimatedTextPresetRecord);
        setModalTime(0);
        setModalPlaying(true);
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const activeStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(presets.map((p) => p.category || 'Texto')))],
    [presets]
  );

  const activeTextTimelineProject = useMemo(() => {
    if (!activePreset) return null;
    const dur = Math.max(2.5, activePreset.defaultDurationSec || activePreset.layer.timing.endSec + 0.4);
    return buildAnimatedTextPreviewTimeline(activePreset.layer, activePreset.name, dur, ttsWords);
  }, [activePreset, ttsWords]);

  const filtered = useMemo(
    () =>
      selectedCategory === 'Todos'
        ? presets
        : presets.filter((p) => (p.category || 'Texto') === selectedCategory),
    [presets, selectedCategory]
  );

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <Type className="w-3.5 h-3.5 text-zinc-300" />
            <span>Camadas de Texto Animado • 7 Tipos & 10 Temas de Legenda</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Textos Animados & Legendas
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Prévias animadas ao vivo com karaoke palavra-a-palavra, blocos de código, checklists, headlines e sincronia com fala ou SFX.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 ml-auto shrink-0">
          <button
            type="button"
            onClick={handleSeed}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs disabled:opacity-50"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-zinc-300" />}
            <span>{syncing ? 'Sincronizando...' : 'Sincronizar no Banco'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-bold text-xs shadow-lg hover:opacity-95"
          >
            <Wand2 className="w-4 h-4" />
            <span>Criar Texto com IA</span>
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

      {/* Barra de Teste Global de Temas de Legenda */}
      <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Testar Tema de Legenda em Todas as Prévias ({Object.keys(CAPTION_THEMES).length} temas)
          </span>
          {previewThemeOverride !== 'default' && (
            <button
              type="button"
              onClick={() => setPreviewThemeOverride('default')}
              className="text-[11px] font-semibold text-zinc-300 hover:text-white underline"
            >
              Restaurar tema original de cada card
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewThemeOverride('default')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
              previewThemeOverride === 'default'
                ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
            }`}
          >
            Tema Nativo
          </button>
          {Object.values(CAPTION_THEMES).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPreviewThemeOverride(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                previewThemeOverride === t.id
                  ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-700'
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {/* Filtro de Categorias */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              selectedCategory === cat
                ? 'bg-zinc-200 text-zinc-950'
                : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid de Cards com Prévia Viva */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Carregando textos animados...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((preset) => {
            const previewLayer =
              previewThemeOverride === 'default'
                ? preset.layer
                : { ...preset.layer, themeId: previewThemeOverride };
            return (
              <div
                key={preset.id}
                onClick={() => {
                  setActivePreset(JSON.parse(JSON.stringify(preset)));
                  setModalTime(0);
                  setModalPlaying(true);
                }}
                className="group cursor-pointer rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden hover:border-zinc-500 transition-all flex flex-col"
              >
                <div className="relative aspect-[9/12] w-full bg-[#09090B] overflow-hidden border-b border-zinc-800/80">
                  <AnimatedTextRuntime
                    layer={previewLayer}
                    mode="loop"
                    loopDurationSec={preset.defaultDurationSec}
                    brandPalette={effectiveBrandPalette}
                    activeStyle={activeStyle}
                    standaloneStage
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-20">
                    <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-[10px] font-extrabold uppercase text-zinc-200">
                      {preset.layer.kind}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-800 text-[10px] font-bold text-zinc-400">
                      {preset.layer.sync.mode}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-100 group-hover:text-white truncate">
                      {preset.name}
                    </h3>
                    <p className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">
                      {preset.description}
                    </p>
                  </div>
                  <div className="pt-2 flex items-center justify-between text-[10px] text-zinc-500 font-semibold">
                    <span>Tema: {CAPTION_THEMES[previewLayer.themeId]?.name || previewLayer.themeId}</span>
                    <span>{preset.defaultDurationSec}s</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Inspector Interativo */}
      {activePreset && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-white">{activePreset.name}</h2>
                <p className="text-[11px] text-zinc-400">
                  Edite texto, tema, posição, animação e sincronia vendo o resultado em tempo real
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePreset(null)}
                className="p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-[310px_1fr] gap-5 items-start">
              {/* Palco Vivo 9:16 */}
              <div className="flex flex-col items-center gap-3">
                <div className="w-[270px] aspect-[9/16] rounded-2xl overflow-hidden border border-zinc-700 shadow-2xl">
                  <AnimatedTextRuntime
                    layer={activePreset.layer}
                    mode="controlled"
                    currentTimeSec={modalTime}
                    wordTimings={ttsWords}
                    brandPalette={effectiveBrandPalette}
                    activeStyle={activeStyle}
                    standaloneStage
                    onTriggerSfx={(id) => playSfx(id)}
                  />
                </div>

                {/* Controles rápidos de áudio + Teste de Voz Neural Edge TTS */}
                <div className="w-[270px] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-zinc-300 hover:text-white"
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-gold-400" />}
                      <span>{muted ? 'Mudo' : 'Áudio Ativo'}</span>
                    </button>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {modalTime.toFixed(2)}s / {(activePreset.defaultDurationSec || 4.5).toFixed(1)}s
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleTestNeuralTtsSync}
                    disabled={ttsLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 disabled:opacity-50"
                  >
                    {ttsLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-zinc-300" />
                    )}
                    <span>
                      {ttsLoading
                        ? 'Sincronizando Edge TTS...'
                        : ttsSourceLabel
                          ? `Ouvir de Novo · ${ttsSourceLabel}`
                          : 'Testar Voz Neural + Karaoke Real (Edge TTS)'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Controles de Edição */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Tipo do Bloco
                    <select
                      value={activePreset.layer.kind}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: { ...activePreset.layer, kind: e.target.value as AnimatedTextKind },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="caption">Legenda (Karaoke)</option>
                      <option value="headline">Headline</option>
                      <option value="description">Descrição</option>
                      <option value="text">Texto Livre</option>
                      <option value="topic">Tópico</option>
                      <option value="code-block">Bloco de Código</option>
                      <option value="checklist-block">Bloco de Checklist</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Tema Visual
                    <select
                      value={activePreset.layer.themeId}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: { ...activePreset.layer, themeId: e.target.value as CaptionThemeId },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                    >
                      {Object.values(CAPTION_THEMES).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-xs text-zinc-400">
                  Conteúdo (para checklist, use 1 item por linha)
                  <textarea
                    rows={4}
                    value={
                      activePreset.layer.kind === 'checklist-block' && activePreset.layer.items?.length
                        ? activePreset.layer.items.map((i) => i.label).join('\n')
                        : activePreset.layer.text
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setActivePreset({
                        ...activePreset,
                        layer: {
                          ...activePreset.layer,
                          text: val,
                          ...(activePreset.layer.kind === 'checklist-block'
                            ? {
                                items: val
                                  .split('\n')
                                  .filter(Boolean)
                                  .map((label) => ({ label, checked: true })),
                              }
                            : {}),
                        },
                      });
                    }}
                    className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-white font-mono"
                  />
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="text-xs text-zinc-400">
                    Entrada
                    <select
                      value={activePreset.layer.animation.enterFx}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: {
                            ...activePreset.layer,
                            animation: {
                              ...activePreset.layer.animation,
                              enterFx: e.target.value as TextEnterFx,
                            },
                          },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      {Object.entries(TEXT_ANIMATION_PRESETS.enter).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Ênfase
                    <select
                      value={activePreset.layer.animation.emphasisFx}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: {
                            ...activePreset.layer,
                            animation: {
                              ...activePreset.layer.animation,
                              emphasisFx: e.target.value as TextEmphasisFx,
                            },
                          },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      {Object.entries(TEXT_ANIMATION_PRESETS.emphasis).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Saída
                    <select
                      value={activePreset.layer.animation.exitFx}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: {
                            ...activePreset.layer,
                            animation: {
                              ...activePreset.layer.animation,
                              exitFx: e.target.value as TextExitFx,
                            },
                          },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      {Object.entries(TEXT_ANIMATION_PRESETS.exit).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="text-xs text-zinc-400">
                    Posição
                    <select
                      value={activePreset.layer.position.anchor}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: {
                            ...activePreset.layer,
                            position: {
                              ...activePreset.layer.position,
                              anchor: e.target.value as TextAnchor,
                            },
                          },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="top">Topo</option>
                      <option value="center">Centro</option>
                      <option value="bottom">Base</option>
                      <option value="custom">Custom</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Sincronia
                    <select
                      value={activePreset.layer.sync.mode}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: {
                            ...activePreset.layer,
                            sync: { ...activePreset.layer.sync, mode: e.target.value as TextSyncMode },
                          },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="speech-word">Fala (Palavra)</option>
                      <option value="speech-phrase">Fala (Frase)</option>
                      <option value="sfx-cue">Efeito Sonoro (SFX)</option>
                      <option value="fixed">Tempo Fixo</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Fonte (px)
                    <input
                      type="number"
                      min={10}
                      max={44}
                      value={activePreset.layer.fontSizePx || 18}
                      onChange={(e) =>
                        setActivePreset({
                          ...activePreset,
                          layer: { ...activePreset.layer, fontSizePx: Number(e.target.value) || 18 },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                </div>

                <div className="pt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleSavePreset}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Salvar no Catálogo</span>
                  </button>
                </div>
              </div>
              </div>

              {/* Super Timeline Padronizada (Modo Visualização) acoplada abaixo da prévia */}
              {activeTextTimelineProject && (
                <PreviewSuperTimeline
                  project={activeTextTimelineProject}
                  currentTimeSec={modalTime}
                  isPlaying={modalPlaying}
                  defaultZoomPxPerSec={120}
                  heightClassName="h-[225px]"
                  subtitle={`${activePreset.layer.kind} · Entrada ${activePreset.layer.animation.enterFx} · Sincronia ${activePreset.layer.sync.mode}`}
                  onSeek={(t) => {
                    setModalPlaying(false);
                    setModalTime(t);
                  }}
                  onTogglePlay={() => setModalPlaying((p) => !p)}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar com IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-400" />
                <h3 className="text-sm font-black text-white">Criar Texto Animado com IA</h3>
              </div>
              <button type="button" onClick={() => setShowAiModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex.: Crie uma legenda estilo documentário cinema com desfoque na entrada ou um bloco de código TypeScript digitando..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generatingAi || !aiPrompt.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-500 text-black text-xs font-bold disabled:opacity-50"
              >
                {generatingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>Gerar Agora</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
