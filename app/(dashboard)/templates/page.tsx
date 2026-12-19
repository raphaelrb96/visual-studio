'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Clapperboard,
  Play,
  Pause,
  RotateCcw,
  Loader2,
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
  Mic,
} from 'lucide-react';
import type { VideoModelRecord, VideoModelScene } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import { CAPTION_THEMES, type CaptionThemeId } from '@/lib/animated-text';
import type { SyncedWordTiming } from '@/lib/tts-viseme-sync';
import type { EffectStageFrameHandle } from '@/components/effects/EffectStageFrame';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';
import { StyleSelectorDropdown } from '@/components/studio/StylePreviewToolbar';
import StudioFullscreenPreviewModal, {
  type StudioPreviewAspectRatio,
} from '@/components/studio/StudioFullscreenPreviewModal';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS } from '@/lib/feature-flags';
import type { GlobalAudioAssetInfo, VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import PreviewSuperTimeline, {
  buildModelPreviewTimeline,
} from '@/components/studio/timeline/PreviewSuperTimeline';
import ReferenceVideoExtractorModal from '@/components/studio/ReferenceVideoExtractorModal';
import type { StudioTimelineClip } from '@/types/studio-timeline';

interface CachedSceneNarration {
  audioDataUrl: string | null;
  words: SyncedWordTiming[];
  source: string;
}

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
  const rawHeadline = (scene.headline || scene.title || '').trim();
  const shortHeadline = rawHeadline.length > 22 ? rawHeadline.slice(0, 20).trim() : rawHeadline;
  const headline = escapeHtmlSafe(shortHeadline);
  const kicker = escapeHtmlSafe((scene.act || 'IA').toUpperCase());
  const rawCaption = (scene.caption || '').trim();
  const caption = rawCaption ? escapeHtmlSafe(rawCaption.slice(0, 48)) : '';

  if (headline) {
    if (/<h1[\s>]/i.test(html)) {
      html = html.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${headline}</h1>`);
    } else if (/<h2[\s>]/i.test(html)) {
      html = html.replace(/<h2([^>]*)>[\s\S]*?<\/h2>/i, `<h2$1>${headline}</h2>`);
    } else if (shortHeadline.length <= 16 && /<strong[\s>]/i.test(html)) {
      // Só substitui <strong> quando não há <h1>/<h2> e o texto é bem curto para nunca estourar cards compactos
      html = html.replace(/<strong([^>]*)>[^<]{2,26}<\/strong>/i, `<strong$1>${headline}</strong>`);
    }
    html = html.replace(/@suamarca/gi, rawHeadline.startsWith('@') ? headline : '@visualstudio');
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
  const [modalAspectRatio, setModalAspectRatio] = useState<StudioPreviewAspectRatio>('9:16');
  const [sceneIdx, setSceneIdx] = useState(0);
  const [sceneTime, setSceneTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [stageReady, setStageReady] = useState(false);
  const [selectedTimelineClipId, setSelectedTimelineClipId] = useState<string | null>(null);

  // Narração PT-BR ao vivo via /api/studio/tts-sync (com cache por cena + Karaoke + Lip-Sync)
  const [narrationLoading, setNarrationLoading] = useState(false);
  const [activeSceneWords, setActiveSceneWords] = useState<SyncedWordTiming[] | undefined>(undefined);
  const ttsCacheRef = useRef<Map<string, CachedSceneNarration>>(new Map());
  const ttsPendingRef = useRef<Map<string, Promise<CachedSceneNarration | null>>>(new Map());
  const narrationAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeNarrationKeyRef = useRef<string>('');

  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const firedCuesRef = useRef<Set<number>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const decodedCacheRef = useRef<Map<string, AudioBuffer>>(new Map());

  const stopNarrationAudio = useCallback(() => {
    if (narrationAudioRef.current) {
      narrationAudioRef.current.pause();
      narrationAudioRef.current.src = '';
      narrationAudioRef.current = null;
    }
    activeNarrationKeyRef.current = '';
  }, []);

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

  useEffect(() => {
    return () => stopNarrationAudio();
  }, [stopNarrationAudio]);

  const effectsMap = useMemo(() => new Map(effects.map((e) => [e.id, e])), [effects]);
  const stylesMap = useMemo(() => new Map(styles.map((s) => [s.id, s])), [styles]);

  const activeStyle = useMemo(
    () => stylesMap.get(selectedStyleId) || styles[0] || null,
    [stylesMap, selectedStyleId, styles]
  );

  const activeScene = activeModel?.scenes[sceneIdx] || null;
  const activeEffect = activeScene ? effectsMap.get(activeScene.effectId) || null : null;

  const ensureSceneNarration = useCallback(
    async (text?: string): Promise<CachedSceneNarration | null> => {
      const clean = (text || '').trim();
      if (!clean) return null;
      const existing = ttsCacheRef.current.get(clean);
      if (existing) return existing;

      const inflight = ttsPendingRef.current.get(clean);
      if (inflight) return inflight;

      const req = fetch('/api/studio/tts-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          voice: 'pt-BR-ThalitaMultilingualNeural',
          rate: '+4%',
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          const entry: CachedSceneNarration = {
            audioDataUrl: typeof data?.audioDataUrl === 'string' ? data.audioDataUrl : null,
            words: Array.isArray(data?.words) ? data.words : [],
            source: String(data?.source || 'synthetic-fallback'),
          };
          ttsCacheRef.current.set(clean, entry);
          return entry;
        })
        .catch(() => null)
        .finally(() => {
          ttsPendingRef.current.delete(clean);
        });

      ttsPendingRef.current.set(clean, req);
      return req;
    },
    []
  );

  // Sintetiza/pré-carrega a narração PT-BR da cena ativa + próxima cena e sincroniza o áudio com o playhead
  useEffect(() => {
    if (!activeModel || !activeScene) {
      stopNarrationAudio();
      setActiveSceneWords(undefined);
      return;
    }

    let cancelled = false;
    const text = (activeScene.narrationText || '').trim();
    const sceneKey = `${activeModel.id}:${sceneIdx}:${text}`;

    // Pré-carrega próxima cena em segundo plano para troca instantânea sem silêncio
    const nextScene = activeModel.scenes[sceneIdx + 1];
    if (nextScene?.narrationText) {
      void ensureSceneNarration(nextScene.narrationText);
    }

    if (!text) {
      stopNarrationAudio();
      setActiveSceneWords(undefined);
      return;
    }

    const cached = ttsCacheRef.current.get(text);
    if (!cached) setNarrationLoading(true);

    void ensureSceneNarration(text).then((entry) => {
      if (cancelled) return;
      setNarrationLoading(false);
      if (!entry) return;
      setActiveSceneWords(entry.words.length > 0 ? entry.words : undefined);

      if (!entry.audioDataUrl || muted || !isPlaying || !stageReady) {
        if (muted || !isPlaying) {
          narrationAudioRef.current?.pause();
        }
        return;
      }

      if (activeNarrationKeyRef.current !== sceneKey || !narrationAudioRef.current) {
        stopNarrationAudio();
        const audio = new Audio(entry.audioDataUrl);
        audio.volume = 0.92;
        narrationAudioRef.current = audio;
        activeNarrationKeyRef.current = sceneKey;
        const startOffset = Math.max(0, sceneTime - 0.08);
        audio.addEventListener(
          'loadedmetadata',
          () => {
            if (startOffset > 0.15 && Number.isFinite(audio.duration) && startOffset < audio.duration) {
              try {
                audio.currentTime = startOffset;
              } catch {
                // ignore seek before decode
              }
            }
          },
          { once: true }
        );
        audio.play().catch(() => {
          // autoplay policy fallback
        });
      } else if (narrationAudioRef.current.paused) {
        narrationAudioRef.current.play().catch(() => {});
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModel, activeScene, sceneIdx, isPlaying, muted, stageReady, ensureSceneNarration, stopNarrationAudio]);

  // Pausa ou silencia narração instantaneamente ao alternar Pause / Mute
  useEffect(() => {
    const audio = narrationAudioRef.current;
    if (!audio) return;
    if (muted || !isPlaying) {
      audio.pause();
    } else if (stageReady) {
      audio.play().catch(() => {});
    }
  }, [muted, isPlaying, stageReady]);

  const playCueUrl = useCallback(
    async (url: string, vol = 0.34, maxDur?: number) => {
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
        // Mix equilibrado para os SFX nunca abafarem a narração PT-BR
        g.gain.value = Math.min(0.6, Math.max(0.1, vol * 0.72));
        src.connect(g);
        g.connect(ctx.destination);
        src.start(0, 0, maxDur && maxDur > 0.05 ? Math.min(buf.duration, maxDur) : buf.duration);
      } catch {
        // ignore audio errors
      }
    },
    [muted]
  );

  // Sequential Master Clock driving each scene + SFX cues + auto-advance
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
        stopNarrationAudio();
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
            void playCueUrl(asset.url, cue.vol ?? 0.34, cue.maxDurationSec);
          }
        }
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModel, activeScene, activeEffect, stageReady, isPlaying, sceneIdx, globalAudioById, globalAudioByRole, playCueUrl, stopNarrationAudio]);

  // Sincroniza seek quando pausado ou logo após stageReady
  useEffect(() => {
    if (stageReady && !isPlaying) {
      stageRef.current?.seek(sceneTime);
    }
  }, [stageReady, isPlaying, sceneTime]);

  const handleCloseModal = useCallback(() => {
    stopNarrationAudio();
    setIsPlaying(false);
    setActiveModel(null);
  }, [stopNarrationAudio]);

  const handleOpenModel = (m: VideoModelRecord) => {
    stopNarrationAudio();
    setActiveModel(m);
    setSelectedStyleId(m.defaultStyleId);
    setSelectedCaptionThemeId(m.defaultCaptionThemeId || 'hormozi-pop');
    setModalAspectRatio(m.aspectRatio || '9:16');
    setSceneIdx(0);
    setSceneTime(0);
    setSelectedTimelineClipId(null);
    setStageReady(false);
    setIsPlaying(true);
  };

  const handleJumpToScene = (idx: number) => {
    stopNarrationAudio();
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
        stopNarrationAudio();
        setStageReady(false);
        setSceneIdx(targetIdx);
      } else {
        stageRef.current?.seek(localSec);
        if (narrationAudioRef.current && Number.isFinite(narrationAudioRef.current.duration)) {
          try {
            narrationAudioRef.current.currentTime = Math.min(
              narrationAudioRef.current.duration,
              Math.max(0, localSec - 0.08)
            );
          } catch {
            // ignore
          }
        }
      }
      setSceneTime(localSec);
    },
    [activeModel, sceneIdx, stopNarrationAudio]
  );

  const modelTimelineProject = useMemo(() => {
    if (!activeModel) return null;
    return buildModelPreviewTimeline(activeModel, effectsMap, globalAudioById, globalAudioByRole);
  }, [activeModel, effectsMap, globalAudioById, globalAudioByRole]);

  const handleTestModelAudioClip = useCallback(
    (clip: StudioTimelineClip) => {
      if (clip.sfxRole === 'narration-pt-br' && typeof clip.variables?.narrationText === 'string') {
        void ensureSceneNarration(clip.variables.narrationText).then((entry) => {
          if (entry?.audioDataUrl && !muted) {
            stopNarrationAudio();
            const audio = new Audio(entry.audioDataUrl);
            narrationAudioRef.current = audio;
            audio.play().catch(() => {});
          }
        });
        return;
      }
      const asset =
        (clip.assetId && globalAudioById[clip.assetId]) ||
        (clip.sfxRole && globalAudioByRole[clip.sfxRole.toLowerCase()]) ||
        null;
      const url = clip.audioUrl || asset?.url;
      if (url) {
        void playCueUrl(url, clip.volume ?? 0.34, clip.maxDurationSec);
      }
    },
    [ensureSceneNarration, globalAudioById, globalAudioByRole, muted, playCueUrl, stopNarrationAudio]
  );

  const handleStyleChange = (newStyleId: string) => {
    stopNarrationAudio();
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
    ? ['Todos', 'Narrativos 2D', 'Curtos (≤35s)', 'Médios (36s–60s)', 'Longos (>60s)']
    : ['Todos', 'Curtos (≤35s)', 'Médios (36s–60s)', 'Longos (>60s)'];

  const filteredModels = useMemo(() => {
    if (durationFilter === 'Todos') return visibleBaseModels;
    if (durationFilter === 'Narrativos 2D') {
      return visibleBaseModels.filter(
        (m) =>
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
            <span>Modelos Compostos • Narração PT-BR + Camadas 2D Transparentes + Marca Prioritária</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Modelos de Vídeo
          </h1>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
            Cada modelo une roteiro contextual de <em>Geração de Vídeos com IA</em>, narração PT-BR sincronizada, faixas separadas de áudio na Super Timeline e cores da marca ativa com contraste oposto garantido (slots visuais em branco prontos para receber sua mídia).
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

      {/* Filtros de Duração */}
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
                {/* Preview Ao Vivo da Cena 1 (slots de mídia intencionalmente em branco; apenas variáveis de texto preenchidas) */}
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
                      mediaOverrides={null}
                      captionThemeId={m.defaultCaptionThemeId}
                      mode="loop"
                      showAutoCaption={false}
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
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                        <Mic className="w-3 h-3" />
                        Narração PT-BR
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

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase text-zinc-500 block">
                        Sequência ({m.scenes.length} Cenas Encadeadas • Prévia: {m.previewTopic})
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
                      <span>Player Fullscreen + Voz</span>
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

      {/* Modal Fullscreen Imersivo v11.4 — Palco Adaptativo + Narração PT-BR + Super Timeline Multi-Camadas Redimensionável */}
      {activeModel && activeScene && modelTimelineProject && (
        <StudioFullscreenPreviewModal
          modalId={`model-preview-${activeModel.id}`}
          title={activeModel.name}
          subtitle={`${activeModel.previewTopic} · ${activeModel.totalDurationSec}s`}
          aspectRatio={modalAspectRatio}
          onChangeAspectRatio={setModalAspectRatio}
          onClose={handleCloseModal}
          headerBadges={
            <>
              <span className="px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/30 text-[10px] font-black uppercase tracking-wider text-gold-300">
                Modelo {activeModel.totalDurationSec}s
              </span>
              <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-mono text-zinc-300">
                Cena {sceneIdx + 1}/{activeModel.scenes.length} · {totalElapsedSec.toFixed(1)}s
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                {narrationLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Mic className="w-3 h-3" />
                )}
                <span>{muted ? 'Voz Silenciada' : narrationLoading ? 'Gerando Voz PT-BR...' : 'Narração PT-BR Ativa'}</span>
              </span>
            </>
          }
          headerActions={
            <>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                title={muted ? 'Ativar narração e SFX' : 'Silenciar narração e SFX'}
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 text-black text-xs font-black"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reiniciar</span>
              </button>
            </>
          }
          renderStage={({ aspectRatio }) => (
            <SceneMasterCompositor
              ref={stageRef}
              scene={activeScene}
              model={activeModel}
              effect={activeEffect}
              injectedEffectHtml={injectModelSceneCopy(activeEffect?.htmlTemplate, activeScene)}
              activeStyle={activeStyle}
              brandPalette={effectiveBrandPalette}
              mediaOverrides={null}
              captionThemeId={selectedCaptionThemeId}
              aspectRatio={aspectRatio}
              wordTimings={activeSceneWords}
              mode="controlled"
              currentTimeSec={sceneTime}
              playKey={sceneIdx}
              showAutoCaption
              onReady={() => setStageReady(true)}
              onTriggerSfx={(assetId) => {
                const asset = globalAudioById[assetId];
                if (asset?.url) void playCueUrl(asset.url, 0.34);
              }}
            />
          )}
          inspector={
            <>
              {/* Seletor de Estilo + Tema da Legenda */}
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <div>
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
                    align="right"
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

              {/* Narração da Cena Ativa */}
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-emerald-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5" />
                    Narração PT-BR · Cena {activeScene.order}
                  </span>
                  <span className="font-mono text-zinc-400">{activeScene.durationSec.toFixed(1)}s</span>
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  &ldquo;{activeScene.narrationText}&rdquo;
                </p>
              </div>

              {/* Cenas Encadeadas */}
              <div className="p-3.5 rounded-2xl bg-[#07090F] border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-200">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-gold-400" />
                    Cenas ({activeModel.scenes.length})
                  </span>
                  <span className="font-mono text-gold-400 text-[11px]">
                    {totalElapsedSec.toFixed(1)}s / {activeModel.totalDurationSec}s
                  </span>
                </div>

                <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-gold-500 to-emerald-400 transition-all duration-100"
                    style={{ width: `${Math.min(100, (totalElapsedSec / activeModel.totalDurationSec) * 100)}%` }}
                  />
                </div>

                <div className="space-y-1.5">
                  {activeModel.scenes.map((sc, idx) => {
                    const isCurrent = idx === sceneIdx;
                    return (
                      <button
                        key={sc.order}
                        type="button"
                        onClick={() => handleJumpToScene(idx)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                          isCurrent
                            ? 'bg-gold-500/15 border-gold-400 shadow-[0_0_16px_rgba(251,191,36,0.14)]'
                            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] font-mono font-bold text-zinc-400">
                            {sc.startSec.toFixed(1)}s–{(sc.startSec + sc.durationSec).toFixed(1)}s
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase border ${
                              ACT_BADGE[sc.act] || 'bg-zinc-800 text-zinc-300 border-zinc-700'
                            }`}
                          >
                            {sc.act}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white mt-0.5 truncate">
                          {sc.order}. {sc.title}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
                          {sc.effectId}
                          {sc.worldId ? ` · ${sc.worldId}` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ações Finais */}
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  href={`/video-editor?model=${encodeURIComponent(activeModel.id)}&style=${encodeURIComponent(selectedStyleId)}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold text-xs"
                >
                  <Layers className="w-4 h-4 text-gold-400" />
                  <span>Abrir Timeline no Editor NLE</span>
                </Link>
                <Link
                  href={`/planning?model=${encodeURIComponent(activeModel.id)}&style=${encodeURIComponent(selectedStyleId)}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-black text-xs shadow-lg hover:opacity-95"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Usar Modelo no Planejamento</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </>
          }
          timeline={
            <PreviewSuperTimeline
              project={modelTimelineProject}
              currentTimeSec={totalElapsedSec}
              isPlaying={isPlaying}
              selectedClipId={selectedTimelineClipId}
              defaultZoomPxPerSec={activeModel.totalDurationSec > 45 ? 44 : 68}
              fillHeight={true}
              subtitle={`${activeModel.scenes.length} cenas · A1 Narração + A2/A3 SFX separados`}
              onSeek={handleSeekGlobalTime}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onSelectClip={setSelectedTimelineClipId}
              onTestAudioClip={handleTestModelAudioClip}
            />
          }
        />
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
