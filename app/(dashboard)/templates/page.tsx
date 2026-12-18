'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Clapperboard,
  Play,
  Pause,
  RotateCcw,
  Loader2,
  X,
  Palette,
  Layers,
  Clock,
  Sparkles,
  Check,
  ArrowRight,
  SkipForward,
  Volume2,
  VolumeX,
  Type,
  Globe,
  UserRound,
  Box,
  Wand2,
} from 'lucide-react';
import { resolveModelSceneMediaQuery, type VideoModelRecord, type VideoModelScene } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import { CAPTION_THEMES, type CaptionThemeId } from '@/lib/animated-text';
import type { EffectStageFrameHandle } from '@/components/effects/EffectStageFrame';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';
import { StyleSelectorDropdown } from '@/components/studio/StylePreviewToolbar';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS } from '@/lib/feature-flags';
import type { GlobalAudioAssetInfo, VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import PreviewSuperTimeline, {
  buildModelPreviewTimeline,
} from '@/components/studio/timeline/PreviewSuperTimeline';
import ReferenceVideoExtractorModal from '@/components/studio/ReferenceVideoExtractorModal';
import type { StudioTimelineClip } from '@/types/studio-timeline';

function escapeHtmlSafe(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectModelSceneCopy(rawHtml?: string, scene?: VideoModelScene | null): string {
  if (!rawHtml || !scene) return rawHtml || '';
  let html = rawHtml;
  const headline = escapeHtmlSafe(scene.headline || scene.title || '');
  const kicker = escapeHtmlSafe((scene.act || 'IA').toUpperCase());
  const caption = scene.caption ? escapeHtmlSafe(scene.caption) : '';

  if (headline) {
    html = html.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${headline}</h1>`);
    html = html.replace(/<strong([^>]*)>[\s\S]*?<\/strong>/i, `<strong$1>${headline}</strong>`);
    html = html.replace(/@suamarca/gi, headline.startsWith('@') ? headline : '@videoturbo');
  }
  if (kicker) {
    html = html.replace(/<small([^>]*)>[^<]{2,32}<\/small>/i, `<small$1>${kicker} · VÍDEO IA</small>`);
  }
  if (caption) {
    html = html.replace(/<p([^>]*)>[^<]{4,90}<\/p>/i, `<p$1>${caption}</p>`);
  }
  return html;
}

const ACT_BADGE: Record<string, string> = {
  hook: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  tension: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  demo: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  proof: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  climax: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  cta: 'bg-gold-500/20 text-gold-300 border-gold-500/40',
};

export default function VideoModelsPage() {
  const { user } = useAuth();
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [models, setModels] = useState<VideoModelRecord[]>([]);
  const [styles, setStyles] = useState<VisualStyleRecord[]>([]);
  const [effects, setEffects] = useState<VideoEffectItem[]>([]);
  const [globalAudioById, setGlobalAudioById] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [globalAudioByRole, setGlobalAudioByRole] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [showExtractor, setShowExtractor] = useState(false);
  const [durationFilter, setDurationFilter] = useState<string>('Todos');

  // Active Model Player State
  const [activeModel, setActiveModel] = useState<VideoModelRecord | null>(null);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('neon-line');
  const [selectedCaptionThemeId, setSelectedCaptionThemeId] = useState<CaptionThemeId>('hormozi-pop');
  const [sceneIdx, setSceneIdx] = useState(0);
  const [sceneTime, setSceneTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [stageReady, setStageReady] = useState(false);
  const [selectedTimelineClipId, setSelectedTimelineClipId] = useState<string | null>(null);
  const [mediaCache, setMediaCache] = useState<Record<string, string[]>>({});
  const fetchedQueriesRef = useRef<Set<string>>(new Set());

  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const firedCuesRef = useRef<Set<number>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const decodedCacheRef = useRef<Map<string, AudioBuffer>>(new Map());

  const loadAll = useCallback(() => {
    setLoading(true);
    const qs = activeBrand?.id ? `?brandId=${encodeURIComponent(activeBrand.id)}` : '';
    Promise.all([
      fetch(`/api/studio/models${qs}`).then((r) => r.json()),
      fetch(`/api/studio/styles${qs}`).then((r) => r.json()),
      fetch(`/api/studio/effects${qs}`).then((r) => r.json()),
    ])
      .then(([mData, sData, eData]) => {
        if (Array.isArray(mData?.models)) setModels(mData.models);
        if (Array.isArray(sData?.styles)) setStyles(sData.styles);
        if (Array.isArray(eData?.effects)) setEffects(eData.effects);
        if (eData?.globalAudioById) setGlobalAudioById(eData.globalAudioById);
        if (eData?.globalAudioByRole) setGlobalAudioByRole(eData.globalAudioByRole);
      })
      .catch((err) => console.error('Erro ao carregar modelos:', err))
      .finally(() => setLoading(false));
  }, [activeBrand?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const effectsMap = useMemo(() => new Map(effects.map((e) => [e.id, e])), [effects]);
  const stylesMap = useMemo(() => new Map(styles.map((s) => [s.id, s])), [styles]);

  const activeStyle = useMemo(
    () => stylesMap.get(selectedStyleId) || styles[0] || null,
    [stylesMap, selectedStyleId, styles]
  );

  const activeScene = activeModel?.scenes[sceneIdx] || null;
  const activeEffect = activeScene ? effectsMap.get(activeScene.effectId) || null : null;

  const ensureMediaForQuery = useCallback((query: string) => {
    const q = query.trim();
    if (!q || fetchedQueriesRef.current.has(q)) return;
    fetchedQueriesRef.current.add(q);
    fetch(`/api/media/search?query=${encodeURIComponent(q)}&kind=photo&limit=4`)
      .then((r) => r.json())
      .then((data) => {
        const urls = Array.isArray(data?.results)
          ? data.results
              .map((item: { thumb?: string; url?: string }) => item.thumb || item.url)
              .filter((u: unknown): u is string => typeof u === 'string' && u.startsWith('http'))
          : [];
        if (urls.length > 0) {
          setMediaCache((prev) => ({ ...prev, [q]: urls }));
        }
      })
      .catch(() => {
        // graceful fallback to built-in draft media slot
      });
  }, []);

  // Prefetch cover scene photos for the 6 model cards
  useEffect(() => {
    for (const m of models) {
      if (m.scenes[0]) {
        ensureMediaForQuery(resolveModelSceneMediaQuery(m.scenes[0]));
      }
    }
  }, [models, ensureMediaForQuery]);

  // Prefetch active scene + next 2 scenes inside the sequential model player
  useEffect(() => {
    if (!activeModel) return;
    for (let offset = 0; offset <= 2; offset++) {
      const sc = activeModel.scenes[sceneIdx + offset];
      if (sc) ensureMediaForQuery(resolveModelSceneMediaQuery(sc));
    }
  }, [activeModel, sceneIdx, ensureMediaForQuery]);

  const buildMediaOverrides = useCallback(
    (scene?: VideoModelScene | null): Record<string, string> | null => {
      if (!scene) return null;
      const q = resolveModelSceneMediaQuery(scene);
      const urls = mediaCache[q];
      if (!urls || urls.length === 0) return null;
      return {
        hero: urls[0],
        bg: urls[0],
        'card-1': urls[0],
        'card-2': urls[1 % urls.length],
        'card-3': urls[2 % urls.length],
      };
    },
    [mediaCache]
  );

  const playCueUrl = useCallback(
    async (url: string, vol = 0.38, maxDur?: number) => {
      if (muted || typeof window === 'undefined') return;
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

        let buf = decodedCacheRef.current.get(url);
        if (!buf) {
          const res = await fetch(url);
          if (!res.ok) return;
          const ab = await res.arrayBuffer();
          buf = await ctx.decodeAudioData(ab.slice(0));
          decodedCacheRef.current.set(url, buf);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = Math.min(1, Math.max(0.12, vol));
        src.connect(g);
        g.connect(ctx.destination);
        src.start(0, 0, maxDur && maxDur > 0.05 ? Math.min(buf.duration, maxDur) : buf.duration);
      } catch {
        // ignore audio errors
      }
    },
    [muted]
  );

  // Sequential Master Clock driving each scene + auto-advance
  useEffect(() => {
    if (!activeModel || !activeScene || !stageReady || !isPlaying) return;
    const dur = activeScene.durationSec || 5;
    firedCuesRef.current = new Set();
    const startMs = performance.now() - sceneTime * 1000;
    let rafId = 0;

    const cues = activeEffect?.audio?.sfxCues || [];

    const tick = (now: number) => {
      const elapsed = (now - startMs) / 1000;
      if (elapsed >= dur) {
        if (sceneIdx + 1 < activeModel.scenes.length) {
          setStageReady(false);
          setSceneTime(0);
          setSceneIdx((idx) => idx + 1);
        } else {
          setSceneTime(dur);
          setIsPlaying(false);
        }
        return;
      }

      setSceneTime(elapsed);
      stageRef.current?.seek(elapsed);

      cues.forEach((cue, idx) => {
        if (elapsed >= cue.offsetSec && !firedCuesRef.current.has(idx)) {
          firedCuesRef.current.add(idx);
          const asset =
            (cue.sfxAssetId && globalAudioById[cue.sfxAssetId]) ||
            globalAudioByRole[(cue.sfxRole || '').toLowerCase()];
          if (asset?.url) {
            void playCueUrl(asset.url, cue.vol ?? 0.38, cue.maxDurationSec);
          }
        }
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModel, activeScene, activeEffect, stageReady, isPlaying, sceneIdx, globalAudioById, globalAudioByRole, playCueUrl]);

  // Sincroniza seek quando pausado ou logo após stageReady
  useEffect(() => {
    if (stageReady && !isPlaying) {
      stageRef.current?.seek(sceneTime);
    }
  }, [stageReady, isPlaying, sceneTime]);

  const handleOpenModel = (m: VideoModelRecord) => {
    setActiveModel(m);
    setSelectedStyleId(m.defaultStyleId);
    setSelectedCaptionThemeId(m.defaultCaptionThemeId || 'hormozi-pop');
    setSceneIdx(0);
    setSceneTime(0);
    setSelectedTimelineClipId(null);
    setStageReady(false);
    setIsPlaying(true);
  };

  const handleJumpToScene = (idx: number) => {
    setStageReady(false);
    setSceneIdx(idx);
    setSceneTime(0);
    setIsPlaying(true);
  };

  const handleSeekGlobalTime = useCallback(
    (globalSec: number) => {
      if (!activeModel || activeModel.scenes.length === 0) return;
      const clamped = Math.max(0, Math.min(activeModel.totalDurationSec, globalSec));
      let targetIdx = activeModel.scenes.length - 1;
      for (let i = 0; i < activeModel.scenes.length; i++) {
        const sc = activeModel.scenes[i];
        const end = sc.startSec + (sc.durationSec || 5);
        if (clamped < end || i === activeModel.scenes.length - 1) {
          targetIdx = i;
          break;
        }
      }
      const targetScene = activeModel.scenes[targetIdx];
      const localSec = Math.max(
        0,
        Math.min(targetScene.durationSec || 5, clamped - (targetScene.startSec || 0))
      );
      if (targetIdx !== sceneIdx) {
        setStageReady(false);
        setSceneIdx(targetIdx);
      } else {
        stageRef.current?.seek(localSec);
      }
      setSceneTime(localSec);
    },
    [activeModel, sceneIdx]
  );

  const modelTimelineProject = useMemo(() => {
    if (!activeModel) return null;
    return buildModelPreviewTimeline(activeModel, effectsMap, globalAudioById, globalAudioByRole);
  }, [activeModel, effectsMap, globalAudioById, globalAudioByRole]);

  const handleTestModelAudioClip = useCallback(
    (clip: StudioTimelineClip) => {
      const asset =
        (clip.assetId && globalAudioById[clip.assetId]) ||
        (clip.sfxRole && globalAudioByRole[clip.sfxRole.toLowerCase()]) ||
        null;
      const url = clip.audioUrl || asset?.url;
      if (url) {
        void playCueUrl(url, clip.volume ?? 0.38, clip.maxDurationSec);
      }
    },
    [globalAudioById, globalAudioByRole, playCueUrl]
  );

  const handleStyleChange = (newStyleId: string) => {
    setStageReady(false);
    setSelectedStyleId(newStyleId);
    setSceneTime(0);
    setIsPlaying(true);
  };

  const handleSeedModels = async () => {
    setSyncing(true);
    try {
      await fetch('/api/studio/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_models' }),
      });
      loadAll();
    } finally {
      setSyncing(false);
    }
  };

  const totalElapsedSec = activeScene ? activeScene.startSec + sceneTime : 0;
  const visibleBaseModels = useMemo(() => {
    if (SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS) return models;
    return models.filter(
      (m) =>
        !m.scenes.some(
          (sc) =>
            Boolean(sc.worldId) ||
            (sc.characterBindings && sc.characterBindings.length > 0) ||
            (sc.propBindings && sc.propBindings.length > 0)
        )
    );
  }, [models]);

  const durationOptions = SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS
    ? ['Todos', 'Narrativos 2D/3D', 'Curtos (≤35s)', 'Médios (36s–60s)', 'Longos (>60s)']
    : ['Todos', 'Curtos (≤35s)', 'Médios (36s–60s)', 'Longos (>60s)'];
  const filteredModels = useMemo(() => {
    if (durationFilter === 'Todos') return visibleBaseModels;
    if (durationFilter === 'Narrativos 2D/3D') {
      return visibleBaseModels.filter(
        (m) =>
          m.schemaVersion === '2.0.0' ||
          m.scenes.some(
            (sc) =>
              Boolean(sc.worldId) ||
              (sc.characterBindings && sc.characterBindings.length > 0) ||
              (sc.animatedTextLayers && sc.animatedTextLayers.length > 0)
          )
      );
    }
    if (durationFilter.startsWith('Curtos')) return visibleBaseModels.filter((m) => m.totalDurationSec <= 35);
    if (durationFilter.startsWith('Médios')) return visibleBaseModels.filter((m) => m.totalDurationSec > 35 && m.totalDurationSec <= 60);
    return visibleBaseModels.filter((m) => m.totalDurationSec > 60);
  }, [visibleBaseModels, durationFilter]);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-300 text-xs font-bold mb-2">
            <Clapperboard className="w-3.5 h-3.5" />
            <span>Modelos Compostos • Estilo + Sequência de Efeitos</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Modelos de Vídeo
          </h1>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
            Cada modelo combina um <strong>Tema & Estilo Visual</strong> aplicado sobre uma sequência encadeada de <strong>Efeitos Visuais</strong>. Todas as prévias demonstram o tema padrão <em>Geração de Vídeos com IA</em> e permitem trocar o estilo ao vivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={handleSeedModels}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs disabled:opacity-50"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{syncing ? 'Sincronizando...' : 'Sincronizar Modelos no Banco'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowExtractor(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-black text-xs shadow-lg hover:opacity-95"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Extrair Modelo de Vídeo</span>
          </button>
        </div>
      </div>

      {/* Filtros de Duração (30s a 90s) */}
      <div className="flex flex-wrap gap-2">
        {durationOptions.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => setDurationFilter(opt)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              durationFilter === opt
                ? 'bg-gold-600 text-black'
                : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>

      {/* Lista de Modelos */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando Modelos de Vídeo...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredModels.map((m) => {
            const defStyle = stylesMap.get(m.defaultStyleId) || null;
            const firstScene = m.scenes[0] || null;
            const firstFx = firstScene ? effectsMap.get(firstScene.effectId) || null : null;
            return (
              <div
                key={m.id}
                className="rounded-3xl bg-[#0a0a0a] border border-zinc-800 hover:border-gold-400/70 transition-all overflow-hidden grid grid-cols-1 sm:grid-cols-[200px_1fr]"
              >
                {/* Preview Ao Vivo da Cena 1 com Compositor Multi-Camada (Mundo + Personagens + Objetos + Efeito + Texto) */}
                <button
                  type="button"
                  onClick={() => handleOpenModel(m)}
                  className="relative aspect-[9/16] sm:aspect-auto sm:h-full min-h-[290px] bg-[#09090B] border-b sm:border-b-0 sm:border-r border-zinc-800 overflow-hidden group"
                >
                  {firstScene ? (
                    <SceneMasterCompositor
                      scene={firstScene}
                      model={m}
                      effect={firstFx}
                      injectedEffectHtml={injectModelSceneCopy(firstFx?.htmlTemplate, firstScene)}
                      activeStyle={defStyle}
                      brandPalette={effectiveBrandPalette}
                      mediaOverrides={buildMediaOverrides(firstScene)}
                      captionThemeId={m.defaultCaptionThemeId}
                      mode="loop"
                      showAutoCaption={Boolean(firstScene.worldId)}
                    />
                  ) : null}
                  <div className="absolute inset-x-3 bottom-3 z-30">
                    <div className="px-3 py-2 rounded-xl bg-gold-500 text-black text-[11px] font-black flex items-center justify-center gap-1.5 shadow-xl group-hover:scale-[1.02] transition-transform">
                      <Play className="w-3.5 h-3.5 fill-black" />
                      <span>Assistir Prévia {m.totalDurationSec}s</span>
                    </div>
                  </div>
                </button>

                {/* Detalhes do Modelo */}
                <div className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/30 text-[10px] font-bold text-gold-300">
                        <Clock className="w-3 h-3" />
                        {m.pacingLabel}
                      </span>
                      {defStyle && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-200">
                          <Palette className="w-3 h-3" />
                          {defStyle.name}
                        </span>
                      )}
                      {m.defaultCaptionThemeId && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-300">
                          <Type className="w-3 h-3" />
                          {CAPTION_THEMES[m.defaultCaptionThemeId]?.name || m.defaultCaptionThemeId}
                        </span>
                      )}
                      {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && m.scenes.some((sc) => sc.worldId) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-300">
                          <Globe className="w-3 h-3" />
                          Ambientes 2D
                        </span>
                      )}
                      {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && m.scenes.some((sc) => (sc.characterBindings?.length || 0) > 0) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-300">
                          <UserRound className="w-3 h-3" />
                          Personagens
                        </span>
                      )}
                      {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && m.scenes.some((sc) => (sc.propBindings?.length || 0) > 0) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-300">
                          <Box className="w-3 h-3" />
                          Objetos
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="text-base font-black text-white">{m.name}</h2>
                      <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{m.description}</p>
                    </div>

                    {/* Mini Sequência das 12 Cenas */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase text-zinc-500 block">
                        Sequência ({m.scenes.length} Efeitos Encadeados • Prévia: {m.previewTopic})
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {m.scenes.map((sc) => (
                          <span
                            key={sc.order}
                            className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[9px] font-mono text-zinc-300"
                          >
                            {sc.order}. {sc.effectId}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenModel(m)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white"
                    >
                      <Play className="w-3.5 h-3.5 text-gold-400" />
                      <span>Player {m.totalDurationSec}s + Trocar Estilo</span>
                    </button>
                    <Link
                      href={`/video-editor?model=${encodeURIComponent(m.id)}&style=${encodeURIComponent(m.defaultStyleId)}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 text-black text-xs font-black hover:opacity-95"
                    >
                      <span>Abrir no Editor NLE</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Player Sequencial Multi-Camada com Troca de Estilo e Tema de Legenda ao Vivo */}
      {activeModel && activeScene && (
        <div
          className="fixed inset-0 !m-0 z-[100] bg-black/88 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => {
            setIsPlaying(false);
            setActiveModel(null);
          }}
        >
          <div
            className="w-full max-w-6xl bg-[#0a0a0a] border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[94vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Player */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-zinc-800 bg-[#0d0d10]">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
                    Prévia Modelo {activeModel.totalDurationSec}s • Tema: {activeModel.previewTopic}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-mono text-zinc-300">
                    Cena {sceneIdx + 1}/{activeModel.scenes.length} • {totalElapsedSec.toFixed(1)}s / {activeModel.totalDurationSec}s
                  </span>
                </div>
                <h3 className="text-base font-black text-white">{activeModel.name}</h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="p-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800"
                >
                  {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5 text-gold-400" /> : <Play className="w-3.5 h-3.5 text-gold-400" />}
                  <span>{isPlaying ? 'Pausar' : 'Continuar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToScene((sceneIdx + 1) % activeModel.scenes.length)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white"
                >
                  <SkipForward className="w-3.5 h-3.5 text-sky-400" />
                  <span>Próx. Cena</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToScene(0)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gold-500 text-black text-xs font-black"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar 60s</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setActiveModel(null);
                  }}
                  className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body Player + Super Timeline Padronizada Abaixo do Celular */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
              {/* Palco Multi-Camada 9:16 + Legenda Animada da Cena Atual */}
              <div className="flex flex-col items-center gap-3">
                <div className="aspect-[9/16] w-full max-w-[270px] rounded-2xl overflow-hidden bg-[#09090B] border border-zinc-800 shadow-2xl relative">
                  <SceneMasterCompositor
                    ref={stageRef}
                    scene={activeScene}
                    model={activeModel}
                    effect={activeEffect}
                    injectedEffectHtml={injectModelSceneCopy(activeEffect?.htmlTemplate, activeScene)}
                    activeStyle={activeStyle}
                    brandPalette={effectiveBrandPalette}
                    mediaOverrides={buildMediaOverrides(activeScene)}
                    captionThemeId={selectedCaptionThemeId}
                    mode="controlled"
                    currentTimeSec={sceneTime}
                    playKey={sceneIdx}
                    showAutoCaption
                    onReady={() => setStageReady(true)}
                    onTriggerSfx={(assetId) => {
                      const asset = globalAudioById[assetId];
                      if (asset?.url) void playCueUrl(asset.url, 0.38);
                    }}
                  />
                </div>
              </div>

              {/* Controles de Estilo + Tema de Legenda + Timeline das Cenas */}
              <div className="space-y-4 min-w-0">
                {/* Seletor Sofisticado de Tema & Estilo + Tema de Legenda ao Vivo */}
                <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="block">
                    <span className="text-[10px] font-black uppercase tracking-wider text-gold-400 flex items-center gap-1.5 mb-1.5">
                      <Palette className="w-3.5 h-3.5" />
                      Tema & Estilo ({styles.length})
                    </span>
                    <StyleSelectorDropdown
                      styles={styles}
                      selectedStyleId={selectedStyleId}
                      onSelect={handleStyleChange}
                      allowNeutral={false}
                      compact
                    />
                  </div>

                  <label className="block">
                    <span className="text-[10px] font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5 mb-1.5">
                      <Type className="w-3.5 h-3.5" />
                      Tema da Legenda ({Object.keys(CAPTION_THEMES).length})
                    </span>
                    <select
                      value={selectedCaptionThemeId}
                      onChange={(e) => setSelectedCaptionThemeId(e.target.value as CaptionThemeId)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-white focus:outline-none focus:border-zinc-400"
                    >
                      {Object.values(CAPTION_THEMES).map((ct) => (
                        <option key={ct.id} value={ct.id}>
                          {ct.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Progresso Global 60s */}
                <div className="p-4 rounded-2xl bg-[#07090F] border border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-zinc-200">
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-gold-400" />
                      Timeline Encadeada ({activeModel.totalDurationSec}s • {activeModel.scenes.length} Efeitos)
                    </span>
                    <span className="font-mono text-gold-400">
                      {totalElapsedSec.toFixed(1)}s / {activeModel.totalDurationSec}s
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-gold-500 to-emerald-400 transition-all duration-100"
                      style={{ width: `${Math.min(100, (totalElapsedSec / activeModel.totalDurationSec) * 100)}%` }}
                    />
                  </div>

                  {/* Grid Clicável das 12 Cenas */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                    {activeModel.scenes.map((sc, idx) => {
                      const isCurrent = idx === sceneIdx;
                      return (
                        <button
                          key={sc.order}
                          type="button"
                          onClick={() => handleJumpToScene(idx)}
                          className={`text-left p-2.5 rounded-xl border transition-all ${
                            isCurrent
                              ? 'bg-gold-500/15 border-gold-400 shadow-[0_0_16px_rgba(251,191,36,0.16)]'
                              : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] font-mono font-bold text-zinc-400">
                              {sc.startSec.toFixed(1)}s–{(sc.startSec + sc.durationSec).toFixed(1)}s · {sc.durationSec.toFixed(1)}s
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase border ${
                                ACT_BADGE[sc.act] || 'bg-zinc-800 text-zinc-300 border-zinc-700'
                              }`}
                            >
                              {sc.act}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-white mt-1 truncate">
                            {sc.order}. {sc.title}
                          </div>
                          <div className="text-[10px] font-mono text-sky-400 truncate mt-0.5">
                            {sc.effectId}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* CTA Usar Modelo -> Editor NLE + Planejamento */}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Link
                    href={`/create?model=${encodeURIComponent(activeModel.id)}&style=${encodeURIComponent(selectedStyleId)}`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold"
                  >
                    <span>Planejar Vídeo (/create)</span>
                  </Link>
                  <Link
                    href={`/video-editor?model=${encodeURIComponent(activeModel.id)}&style=${encodeURIComponent(selectedStyleId)}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-black shadow-lg hover:opacity-95"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Abrir no Editor NLE + {activeStyle?.name}</span>
                  </Link>
                </div>
              </div>
              </div>

              {/* Super Timeline Padronizada (Modo Visualização) acoplada abaixo da prévia do celular */}
              {modelTimelineProject && (
                <PreviewSuperTimeline
                  project={modelTimelineProject}
                  currentTimeSec={totalElapsedSec}
                  isPlaying={isPlaying}
                  selectedClipId={selectedTimelineClipId}
                  defaultZoomPxPerSec={activeModel.totalDurationSec > 45 ? 34 : 52}
                  heightClassName="h-[260px]"
                  subtitle={`${activeModel.scenes.length} cenas · ${activeModel.totalDurationSec}s · Clique em qualquer camada ou na régua`}
                  onSeek={(t) => {
                    setIsPlaying(false);
                    handleSeekGlobalTime(t);
                  }}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onSelectClip={setSelectedTimelineClipId}
                  onTestAudioClip={handleTestModelAudioClip}
                />
              )}
            </div>
          </div>
        </div>
      )}
      {/* Modal Extrator Completo 8-em-1 (Usuário + Marca Ativa) */}
      {showExtractor && (
        <ReferenceVideoExtractorModal
          mode="user"
          uid={user?.uid}
          brandId={activeBrand?.id}
          brandName={activeBrand?.name}
          onClose={() => setShowExtractor(false)}
          onExtracted={() => loadAll()}
        />
      )}
    </div>
  );
}
