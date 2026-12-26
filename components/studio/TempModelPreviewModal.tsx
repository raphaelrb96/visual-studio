'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Clapperboard,
  ExternalLink,
  Layers,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import StudioFullscreenPreviewModal, {
  type StudioPreviewAspectRatio,
} from '@/components/studio/StudioFullscreenPreviewModal';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';
import type { EffectStageFrameHandle } from '@/components/effects/EffectStageFrame';
import PreviewSuperTimeline, {
  buildModelPreviewTimeline,
} from '@/components/studio/timeline/PreviewSuperTimeline';
import { injectSceneCopyIntoEffectHtml } from '@/lib/studio-2d/inject-effect-copy';
import { extractPtBrVisemes, type SyncedWordTiming } from '@/lib/tts-viseme-sync';
import { CAPTION_THEMES, type CaptionThemeId } from '@/lib/animated-text';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { resolveBrandPalette, type UserBrandKit } from '@/lib/brands-db';
import type { GlobalAudioAssetInfo, VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  resolveSceneSfxCues,
  type VideoModelRecord,
  type VideoModelScene,
} from '@/lib/video-models';
import type { TempModelArtifact } from '@/lib/microjobs/types';
import type { StudioTimelineClip, StudioTimelineProject, StudioTimelineTrack } from '@/types/studio-timeline';
import { enforceNonOverlappingTimeline } from '@/lib/studio-editor/timeline-physics';

interface TempModelPreviewModalProps {
  open: boolean;
  onClose: () => void;
  tempModel: TempModelArtifact | null;
  brandId?: string;
  editorHref?: string;
}

const ACT_BADGE: Record<string, string> = {
  hook: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  tension: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  demo: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  proof: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  climax: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  cta: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
};

export function TempModelPreviewModal({
  open,
  onClose,
  tempModel,
  brandId,
  editorHref,
}: TempModelPreviewModalProps) {
  const { user } = useAuth();
  const { brands, activeBrand } = useActiveBrand();
  const [fetchedBrandDoc, setFetchedBrandDoc] = useState<UserBrandKit | null>(null);
  const [stageFullscreen, setStageFullscreen] = useState(false);
  const [effects, setEffects] = useState<VideoEffectItem[]>([]);
  const [styles, setStyles] = useState<VisualStyleRecord[]>([]);
  const [globalAudioById, setGlobalAudioById] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [globalAudioByRole, setGlobalAudioByRole] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const [aspectRatio, setAspectRatio] = useState<StudioPreviewAspectRatio>(
    tempModel?.aspectRatio || '9:16'
  );
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muteVoice, setMuteVoice] = useState(false);
  const [muteBgm, setMuteBgm] = useState(false);
  const [bgmVolume, setBgmVolume] = useState<number>(tempModel?.bgm?.volume ?? 0.18);
  const [playKey, setPlayKey] = useState(0);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [stageReady, setStageReady] = useState(false);
  const [hasInitialStageLoaded, setHasInitialStageLoaded] = useState(false);
  const [realNarrationDurationSec, setRealNarrationDurationSec] = useState<number | null>(null);
  const [captionThemeId, setCaptionThemeId] = useState<CaptionThemeId>('hormozi-pop');

  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const firedSfxKeysRef = useRef<Set<string>>(new Set());
  const activeSfxAudiosRef = useRef<Set<HTMLAudioElement>>(new Set());
  const sfxStopTimersRef = useRef<Set<number>>(new Set());

  const stopAllSfx = useCallback(() => {
    sfxStopTimersRef.current.forEach((tId) => window.clearTimeout(tId));
    sfxStopTimersRef.current.clear();
    activeSfxAudiosRef.current.forEach((a) => {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {
        // ignore
      }
    });
    activeSfxAudiosRef.current.clear();
  }, []);

  const playBoundedSfx = useCallback((url: string, volume: number, maxDurationSec: number) => {
    try {
      const audio = new Audio(url);
      audio.volume = Math.max(0.05, Math.min(1, volume));
      activeSfxAudiosRef.current.add(audio);
      const cleanup = () => {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore
        }
        activeSfxAudiosRef.current.delete(audio);
      };
      audio.addEventListener('ended', cleanup, { once: true });
      const boundedMs = Math.max(250, Math.round(Math.min(2.5, maxDurationSec) * 1000));
      const timerId = window.setTimeout(() => {
        sfxStopTimersRef.current.delete(timerId);
        cleanup();
      }, boundedMs);
      sfxStopTimersRef.current.add(timerId);
      audio.play().catch(cleanup);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!open || !tempModel) return;
    setAspectRatio(tempModel.aspectRatio || '9:16');
    setBgmVolume(tempModel.bgm?.volume ?? 0.18);
    setCurrentTimeSec(0);
    setIsPlaying(false);
    setHasInitialStageLoaded(false);
    setPlayKey((k) => k + 1);
  }, [open, tempModel]);

  useEffect(() => {
    if (!open) {
      setStageFullscreen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stageFullscreen) {
        e.stopPropagation();
        setStageFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, stageFullscreen]);

  // Carrega o documento exato da marca do trabalho (caso não esteja na lista local do contexto)
  useEffect(() => {
    if (!open || !brandId || !user?.uid) {
      setFetchedBrandDoc(null);
      return;
    }
    const existing = brands.find((b) => b.id === brandId);
    if (existing) {
      setFetchedBrandDoc(existing);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'users', user.uid, 'brands', brandId))
      .then((snap: { exists: () => boolean; data: () => Record<string, unknown> }) => {
        if (cancelled || !snap.exists()) return;
        setFetchedBrandDoc({ id: brandId, ...(snap.data() || {}) } as UserBrandKit);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, brandId, user?.uid, brands]);

  // Usa resolveBrandPalette oficial (ignora toggle brandThemeEnabled para sempre aplicar a paleta real da marca na prévia e na legenda)
  const activeBrandPalette = useMemo(() => {
    const targetBrand = brands.find((b) => b.id === brandId) || fetchedBrandDoc || activeBrand;
    if (!targetBrand) return null;
    const p = resolveBrandPalette(targetBrand);
    return {
      primary: p.primary,
      accent: p.accent,
      secondary: p.secondary,
    };
  }, [brands, brandId, fetchedBrandDoc, activeBrand]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingCatalog(true);
    const qs = brandId ? `?brandId=${encodeURIComponent(brandId)}` : '';
    Promise.all([
      fetch(`/api/studio/effects${qs}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => ({})),
      fetch(`/api/studio/styles${qs}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => ({})),
    ])
      .then(([eData, sData]) => {
        if (cancelled) return;
        if (Array.isArray(eData?.effects)) setEffects(eData.effects);
        if (eData?.globalAudioById) setGlobalAudioById(eData.globalAudioById);
        if (eData?.globalAudioByRole) setGlobalAudioByRole(eData.globalAudioByRole);
        if (Array.isArray(sData?.styles)) setStyles(sData.styles);
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, brandId]);

  const totalDurationSec = useMemo(() => {
    if (!tempModel) return 10;
    const sum = tempModel.scenes.reduce((acc, s) => acc + Math.max(0.5, s.durationSec), 0);
    return Math.max(2, Number((tempModel.totalDurationSec || sum).toFixed(2)));
  }, [tempModel]);

  // Converte TempModelArtifact em VideoModelRecord para o SceneMasterCompositor + buildModelPreviewTimeline
  const videoModelRecord = useMemo<VideoModelRecord | null>(() => {
    if (!tempModel) return null;
    const scenes: VideoModelScene[] = tempModel.scenes.map((s) => {
      const dur = Math.max(0.5, Number(s.durationSec || 3));
      const wordsRaw = String(s.narrationText || s.headline || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      const step = wordsRaw.length > 0 ? dur / wordsRaw.length : dur;
      const narrationWords: SyncedWordTiming[] = wordsRaw.map((word, wIdx) => {
        const vTrack = extractPtBrVisemes(word);
        return {
          word,
          startSec: Number((wIdx * step).toFixed(3)),
          endSec: Number(Math.min(dur, (wIdx + 1) * step).toFixed(3)),
          viseme: vTrack[0] || 'sil',
          visemeTrack: vTrack,
        };
      });
      return {
        order: s.order,
        effectId: s.effectId,
        startSec: s.startSec,
        durationSec: dur,
        act: s.act,
        title: s.title,
        headline: s.headline,
        caption: s.caption,
        narrationText: s.narrationText,
        narrationWords,
        fallbackSfxCues: s.fallbackSfxCues,
        worldId: s.worldId,
        ...(s.variablesOverride ? { variablesOverride: s.variablesOverride } : {}),
      };
    }) as VideoModelScene[];
    return {
      id: tempModel.id,
      name: tempModel.name,
      category: 'Modelo Temporário',
      description: `Montado automaticamente em ${tempModel.scenes.length} cenas`,
      defaultStyleId: tempModel.styleId,
      aspectRatio,
      totalDurationSec,
      previewTopic: tempModel.name,
      scenes,
    } as unknown as VideoModelRecord;
  }, [tempModel, aspectRatio, totalDurationSec]);

  const activeStyle = useMemo<VisualStyleRecord | null>(() => {
    if (!tempModel || styles.length === 0) return null;
    return styles.find((s) => s.id === tempModel.styleId) || styles[0] || null;
  }, [tempModel, styles]);

  const effectById = useMemo(() => {
    const map = new Map<string, VideoEffectItem>();
    for (const ef of effects) map.set(ef.id, ef);
    return map;
  }, [effects]);

  // Determina qual cena está ativa no timestamp atual
  const activeSceneInfo = useMemo(() => {
    if (!videoModelRecord || videoModelRecord.scenes.length === 0) {
      return { scene: null as VideoModelScene | null, index: 0, localTimeSec: 0 };
    }
    for (let i = 0; i < videoModelRecord.scenes.length; i++) {
      const sc = videoModelRecord.scenes[i];
      const start = sc.startSec;
      const end = sc.startSec + sc.durationSec;
      if (currentTimeSec >= start && (currentTimeSec < end || i === videoModelRecord.scenes.length - 1)) {
        return {
          scene: sc,
          index: i,
          localTimeSec: Math.max(0, Math.min(sc.durationSec, currentTimeSec - start)),
        };
      }
    }
    const first = videoModelRecord.scenes[0];
    return { scene: first, index: 0, localTimeSec: 0 };
  }, [videoModelRecord, currentTimeSec]);

  // Reseta stageReady ao trocar de cena para aguardar o iframe carregar
  useEffect(() => {
    setStageReady(false);
  }, [activeSceneInfo.index, activeSceneInfo.scene?.effectId]);

  // Move o GSAP do EffectStageFrame quadro a quadro em sincronia exata com a timeline (playing e scrubbing)
  useEffect(() => {
    if (!stageReady) return;
    stageRef.current?.seek(activeSceneInfo.localTimeSec);
  }, [stageReady, activeSceneInfo.index, activeSceneInfo.localTimeSec]);

  // Sincroniza relógio 60fps (Narrativa-Primeiro: enquanto a narração toca, voice.currentTime comanda o relógio sem jamais voltar atrás)
  useEffect(() => {
    if (!open || !isPlaying || loadingCatalog) {
      lastFrameTsRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      const voice = voiceAudioRef.current;
      const voiceIsMaster =
        Boolean(voice) &&
        !voice!.paused &&
        !voice!.ended &&
        Number.isFinite(voice!.duration) &&
        voice!.currentTime < voice!.duration - 0.04;

      if (voiceIsMaster && voice) {
        setCurrentTimeSec(Math.min(totalDurationSec, voice.currentTime));
      } else if (lastFrameTsRef.current !== null) {
        const dt = Math.min(0.1, (now - lastFrameTsRef.current) / 1000);
        setCurrentTimeSec((prev) => {
          const next = prev + dt;
          if (next >= totalDurationSec) {
            firedSfxKeysRef.current.clear();
            if (voice && Number.isFinite(voice.duration)) {
              try {
                voice.currentTime = 0;
              } catch {
                // ignore
              }
            }
            return 0;
          }
          return next;
        });
      }
      lastFrameTsRef.current = now;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, isPlaying, loadingCatalog, totalDurationSec]);

  // Dispara os SFX nativos de cada efeito em sincronia exata com o relógio da timeline
  useEffect(() => {
    if (!open || !isPlaying || loadingCatalog || !activeSceneInfo.scene) return;
    const sc = activeSceneInfo.scene;
    const fx = effectById.get(sc.effectId) || null;
    const cues = resolveSceneSfxCues(sc, fx);
    const localT = activeSceneInfo.localTimeSec;
    cues.forEach((cue, qIdx) => {
      const offset = Number(cue.offsetSec || 0);
      const key = `${activeSceneInfo.index}:${qIdx}:${offset}`;
      if (localT >= offset && localT < offset + 0.35 && !firedSfxKeysRef.current.has(key)) {
        firedSfxKeysRef.current.add(key);
        const asset =
          (cue.sfxAssetId && globalAudioById[cue.sfxAssetId]) ||
          globalAudioByRole[(cue.sfxRole || '').toLowerCase()] ||
          null;
        if (asset?.url) {
          const remainingSceneSec = Math.max(0.3, sc.durationSec - offset);
          const maxDur = Math.min(
            remainingSceneSec,
            Number(cue.maxDurationSec || 1.5)
          );
          playBoundedSfx(asset.url, Number(cue.vol ?? 0.5), maxDur);
        }
      }
    });
  }, [open, isPlaying, loadingCatalog, activeSceneInfo, effectById, globalAudioById, globalAudioByRole, playBoundedSfx]);

  // Para todos os SFX ativos ao pausar, fechar o modal ou desmontar
  useEffect(() => {
    if (!open || !isPlaying) {
      stopAllSfx();
    }
    return () => {
      if (!open) stopAllSfx();
    };
  }, [open, isPlaying, stopAllSfx]);

  // Sincroniza áudio da Narração (Etapa 2) e da Trilha Sonora (Etapa 3)
  useEffect(() => {
    const voice = voiceAudioRef.current;
    const bgm = bgmAudioRef.current;

    if (!open) {
      voice?.pause();
      bgm?.pause();
      return;
    }

    if (voice) {
      voice.muted = muteVoice;
      voice.volume = 0.95;
      if (isPlaying && !loadingCatalog) {
        // Nunca faz seek forçado durante o play (evita duplicidade/repetição de palavras);
        // seek na narração ocorre SOMENTE em handleSeek/handleRestart.
        if (voice.paused && (!Number.isFinite(voice.duration) || currentTimeSec < voice.duration - 0.1)) {
          voice.play().catch(() => {});
        }
      } else {
        voice.pause();
      }
    }

    if (bgm) {
      bgm.muted = muteBgm;
      bgm.volume = bgmVolume;
      bgm.loop = true;
      if (isPlaying && !loadingCatalog) {
        if (bgm.paused) {
          bgm.play().catch(() => {});
        }
      } else {
        bgm.pause();
      }
    }
  }, [open, isPlaying, loadingCatalog, muteVoice, muteBgm, bgmVolume, currentTimeSec]);

  const handleSeek = useCallback((sec: number) => {
    const clamped = Math.max(0, Math.min(totalDurationSec, sec));
    firedSfxKeysRef.current.clear();
    stopAllSfx();
    setCurrentTimeSec(clamped);
    if (voiceAudioRef.current && Number.isFinite(voiceAudioRef.current.duration)) {
      voiceAudioRef.current.currentTime = Math.min(clamped, voiceAudioRef.current.duration);
    }
    if (bgmAudioRef.current && Number.isFinite(bgmAudioRef.current.duration) && bgmAudioRef.current.duration > 0) {
      bgmAudioRef.current.currentTime = clamped % bgmAudioRef.current.duration;
    }
  }, [totalDurationSec]);

  const handleRestart = useCallback(() => {
    handleSeek(0);
    setIsPlaying(true);
    setPlayKey((k) => k + 1);
  }, [handleSeek]);

  // Constrói StudioTimelineProject GRANULADO (100% fiel à prévia oficial da plataforma):
  // - Topo: M1..Mn (Imagens & Mídia), FX1..FXn (Efeitos Visuais), T1..Tn (Textos & Legendas granulados), SFX nativos
  // - Base (últimas camadas): Narração Principal (1 único clipe contínuo) e Trilha Sonora BGM (1 único clipe contínuo)
  const timelineProject = useMemo<StudioTimelineProject>(() => {
    if (!tempModel || !videoModelRecord) {
      return {
        id: 'temp_model_preview',
        title: 'Prévia do Modelo Temporário',
        aspectRatio,
        fps: 30,
        totalDurationSec,
        tracks: [],
        clips: [],
      };
    }

    const base = buildModelPreviewTimeline(
      videoModelRecord,
      effectById,
      globalAudioById,
      globalAudioByRole
    );

    // Remove a camada de voz fragmentada por cena gerada pelo template padrão
    const tracks: StudioTimelineTrack[] = base.tracks
      .filter((t) => t.id !== 'trk_voice')
      .map((t, idx) => ({ ...t, order: idx }));
    const clips: StudioTimelineClip[] = base.clips.filter((c) => c.trackId !== 'trk_voice');

    // Última camada 1: Narração Principal contínua com duração REAL do áudio (nunca esticada!)
    if (tempModel.narrationAudioUrl) {
      const voiceTrackId = 'trk_voice_continuous';
      const voiceDurSec =
        realNarrationDurationSec && realNarrationDurationSec > 0.2
          ? Math.min(totalDurationSec, Number(realNarrationDurationSec.toFixed(2)))
          : totalDurationSec;
      tracks.push({
        id: voiceTrackId,
        code: `A${tracks.filter((t) => t.kind === 'audio').length + 1}`,
        name: 'Narração Principal (Contínua)',
        kind: 'audio',
        order: tracks.length,
        visible: true,
        locked: false,
        muted: muteVoice,
      });
      clips.push({
        id: 'tm-voice-main',
        trackId: voiceTrackId,
        kind: 'audio',
        label: `Narração Principal (${voiceDurSec.toFixed(1)}s)`,
        startSec: 0,
        durationSec: voiceDurSec,
        mediaUrl: tempModel.narrationAudioUrl,
        audioUrl: tempModel.narrationAudioUrl,
        sfxRole: 'narration-pt-br',
        volume: 0.96,
        variables: {},
        generation: { status: 'ready' },
      });
    }

    // Última camada 2: Trilha Sonora (BGM) contínua de ponta a ponta
    if (tempModel.bgm?.url) {
      const bgmTrackId = 'trk_bgm_main';
      tracks.push({
        id: bgmTrackId,
        code: `A${tracks.filter((t) => t.kind === 'audio').length + 1}`,
        name: 'Trilha Sonora (BGM)',
        kind: 'audio',
        order: tracks.length,
        visible: true,
        locked: false,
        muted: muteBgm,
      });
      clips.push({
        id: 'tm-bgm-main',
        trackId: bgmTrackId,
        kind: 'audio',
        label: `BGM: ${tempModel.bgm.name}`,
        startSec: 0,
        durationSec: totalDurationSec,
        mediaUrl: tempModel.bgm.url,
        audioUrl: tempModel.bgm.url,
        sfxRole: 'bgm',
        volume: bgmVolume,
        variables: {},
        generation: { status: 'ready' },
      });
    }

    const packed = enforceNonOverlappingTimeline({
      ...base,
      id: tempModel.id || base.id,
      title: tempModel.name || base.title,
      aspectRatio,
      fps: 30,
      totalDurationSec,
      tracks,
      clips,
    });

    // Elimina 100% das camadas vazias (mantém apenas trilhas com pelo menos 1 clipe real)
    const usedTrackIds = new Set(packed.clips.map((c) => c.trackId));
    const nonEmptyTracks = packed.tracks
      .filter((t) => usedTrackIds.has(t.id))
      .map((t, idx) => ({ ...t, order: idx }));

    return {
      ...packed,
      tracks: nonEmptyTracks,
    };
  }, [tempModel, videoModelRecord, effectById, globalAudioById, globalAudioByRole, aspectRatio, totalDurationSec, realNarrationDurationSec, muteVoice, muteBgm, bgmVolume]);

  if (!open || !tempModel) return null;

  const activeEffect = activeSceneInfo.scene
    ? effectById.get(activeSceneInfo.scene.effectId) || null
    : null;

  return (
    <>
      {tempModel.narrationAudioUrl && (
        <audio
          ref={voiceAudioRef}
          src={tempModel.narrationAudioUrl}
          preload="auto"
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0.2) {
              setRealNarrationDurationSec(dur);
            }
          }}
        />
      )}
      {tempModel.bgm?.url && (
        <audio ref={bgmAudioRef} src={tempModel.bgm.url} preload="auto" loop />
      )}

      <StudioFullscreenPreviewModal
        modalId="temp-model-preview-modal"
        title={tempModel.name}
        subtitle={`${tempModel.scenes.length} cenas com efeitos · Estilo: ${activeStyle?.name || tempModel.styleId} · ${totalDurationSec.toFixed(1)}s`}
        aspectRatio={aspectRatio}
        onChangeAspectRatio={setAspectRatio}
        onClose={onClose}
        headerBadges={
          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-300 inline-flex items-center gap-1">
            <Clapperboard className="w-3 h-3" />
            Modelo Temporário · Etapa 3
          </span>
        }
        headerActions={
          editorHref ? (
            <Link
              href={editorHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-[#F5B800]/50 text-[#F5B800] text-xs font-bold transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir no Editor NLE
            </Link>
          ) : null
        }
        stageTopBar={
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0b0b0f]/95 border border-zinc-800 text-xs shadow-lg">
            <button
              type="button"
              disabled={loadingCatalog}
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 font-black text-[11px] transition"
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {isPlaying ? 'Pausar' : 'Reproduzir'}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="p-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300"
              title="Reiniciar prévia"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] text-[#F5B800] px-1">
              {currentTimeSec.toFixed(1)}s / {totalDurationSec.toFixed(1)}s
            </span>
            <div className="h-3.5 w-px bg-zinc-800" />
            <button
              type="button"
              onClick={() => setMuteVoice((m) => !m)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                muteVoice
                  ? 'bg-zinc-900 border-zinc-700 text-zinc-500'
                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              }`}
              title="Alternar áudio da Narração"
            >
              {muteVoice ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              Voz
            </button>
            <button
              type="button"
              onClick={() => setMuteBgm((m) => !m)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                muteBgm
                  ? 'bg-zinc-900 border-zinc-700 text-zinc-500'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
              title="Alternar Trilha Sonora (BGM)"
            >
              {muteBgm ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              BGM
            </button>
            <div className="h-3.5 w-px bg-zinc-800" />
            <button
              type="button"
              onClick={() => setStageFullscreen((f) => !f)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold transition ${
                stageFullscreen
                  ? 'bg-[#F5B800] border-[#F5B800] text-zinc-950'
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200 hover:text-[#F5B800]'
              }`}
              title={stageFullscreen ? 'Restaurar timeline e painel lateral' : 'Recolher timeline para expandir a prévia'}
            >
              {stageFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
              {stageFullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}
            </button>
          </div>
        }
        stageBottomBar={undefined}
        renderStage={(metrics) => (
          <div
            style={{ width: metrics.width, height: metrics.height }}
            className="relative rounded-2xl overflow-hidden border border-zinc-800 bg-[#050507] shadow-2xl"
          >
            {activeSceneInfo.scene && !loadingCatalog && (
              <SceneMasterCompositor
                ref={stageRef}
                scene={activeSceneInfo.scene}
                model={videoModelRecord}
                effect={activeEffect}
                injectedEffectHtml={injectSceneCopyIntoEffectHtml(
                  activeEffect?.htmlTemplate,
                  activeSceneInfo.scene
                )}
                activeStyle={activeStyle}
                brandPalette={activeBrandPalette}
                mediaOverrides={tempModel.scenes[activeSceneInfo.index]?.mediaOverrides || null}
                captionThemeId={captionThemeId}
                aspectRatio={aspectRatio}
                wordTimings={activeSceneInfo.scene.narrationWords}
                mode="controlled"
                currentTimeSec={activeSceneInfo.localTimeSec}
                playKey={playKey + activeSceneInfo.index}
                showAutoCaption
                onReady={() => {
                  setStageReady(true);
                  setHasInitialStageLoaded(true);
                  stageRef.current?.seek(activeSceneInfo.localTimeSec);
                }}
                onTriggerSfx={(sfxAssetId) => {
                  const asset = globalAudioById[sfxAssetId] || globalAudioByRole[sfxAssetId.toLowerCase()];
                  if (asset?.url) {
                    playBoundedSfx(asset.url, 0.5, 1.5);
                  }
                }}
              />
            )}

            {/* Splash Premium Obsidian & Gold somente no carregamento inicial (nunca na troca de cena) */}
            {(loadingCatalog || !hasInitialStageLoaded) && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#07070a]/96 backdrop-blur-md px-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-[#F5B800]/40 flex items-center justify-center mb-3 shadow-[0_0_30px_rgba(245,184,0,0.2)]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#F5B800]" />
                </div>
                <div className="text-xs font-black tracking-wide text-white uppercase">
                  Preparando Palco da Prévia
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 max-w-[220px] leading-relaxed">
                  {loadingCatalog
                    ? 'Sincronizando efeitos, paleta da marca e sons da nuvem...'
                    : 'Renderizando cena e animações em alta definição...'}
                </p>
              </div>
            )}

            {!loadingCatalog && !activeSceneInfo.scene && (
              <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                Nenhuma cena encontrada no modelo temporário.
              </div>
            )}
          </div>
        )}
        inspector={
          stageFullscreen ? undefined : (
          <div className="p-4 space-y-4">
            {/* Estilo da Legenda */}
            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                Tema da Legenda
              </label>
              <select
                value={captionThemeId}
                onChange={(e) => setCaptionThemeId(e.target.value as CaptionThemeId)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
              >
                {Object.values(CAPTION_THEMES).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Trilha Sonora (BGM) */}
            <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Music className="w-3.5 h-3.5" />
                  Trilha Sonora (BGM)
                </div>
                <span className="text-[10px] font-mono text-zinc-400">
                  Vol: {Math.round(bgmVolume * 100)}%
                </span>
              </div>
              {tempModel.bgm?.url ? (
                <>
                  <div className="text-xs font-semibold text-white truncate">
                    {tempModel.bgm.name}
                  </div>
                  {tempModel.bgm.mood && (
                    <div className="text-[11px] text-zinc-400">Clima: {tempModel.bgm.mood}</div>
                  )}
                  <input
                    type="range"
                    min={0.05}
                    max={0.5}
                    step={0.01}
                    value={bgmVolume}
                    onChange={(e) => setBgmVolume(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  Nenhuma trilha sonora anexada a este modelo temporário.
                </p>
              )}
            </div>

            {/* Cenas & Efeitos Aplicados */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  Cenas & Efeitos ({tempModel.scenes.length})
                </span>
                {tempModel.llmModel && (
                  <span className="text-[10px] font-mono text-zinc-500">{tempModel.llmModel}</span>
                )}
              </div>

              <div className="space-y-2">
                {tempModel.scenes.map((sc, idx) => {
                  const isCurrent = idx === activeSceneInfo.index;
                  return (
                    <button
                      key={sc.order}
                      type="button"
                      onClick={() => handleSeek(sc.startSec + 0.01)}
                      className={`w-full text-left p-3 rounded-xl border transition ${
                        isCurrent
                          ? 'bg-amber-500/10 border-amber-400/60'
                          : 'bg-zinc-950/80 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {sc.order}. {sc.headline}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                            ACT_BADGE[sc.act] || 'bg-zinc-800 text-zinc-300 border-zinc-700'
                          }`}
                        >
                          {sc.act}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-zinc-400">
                        <span className="inline-flex items-center gap-1 text-amber-300 font-medium truncate">
                          <Sparkles className="w-2.5 h-2.5 shrink-0" />
                          {sc.effectName}
                        </span>
                        <span className="font-mono shrink-0">
                          {sc.startSec.toFixed(1)}s–{(sc.startSec + sc.durationSec).toFixed(1)}s
                        </span>
                      </div>
                      {sc.narrationText && (
                        <p className="mt-1.5 text-[11px] text-zinc-400 line-clamp-2 leading-snug">
                          {sc.narrationText}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          )
        }
        timeline={
          stageFullscreen ? undefined : (
          <PreviewSuperTimeline
            project={timelineProject}
            currentTimeSec={currentTimeSec}
            isPlaying={isPlaying}
            selectedClipId={selectedClipId}
            fillHeight
            subtitle="Modelo Temporário · Etapa 3"
            onSeek={handleSeek}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onSelectClip={setSelectedClipId}
          />
          )
        }
      />
    </>
  );
}
