'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  Copy,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import EffectStageFrame, { type EffectStageFrameHandle } from './EffectStageFrame';

export interface SfxCue {
  offsetSec: number;
  sfxRole: string;
  sfxAssetId?: string;
  label?: string;
  vol?: number;
  maxDurationSec?: number;
}

export interface TimelineLayerItem {
  id: string;
  label: string;
  kind: 'camera' | 'backdrop' | 'lighting' | 'subject' | 'typography' | 'overlay' | 'audio';
  startSec: number;
  endSec: number;
  color?: string;
  detail?: string;
}

export interface GlobalAudioAssetInfo {
  id: string;
  filename: string;
  role: string;
  category: string;
  url: string;
}

export interface VideoEffectItem {
  id: string;
  schemaVersion?: string;
  name: string;
  category?: string;
  subcategory?: string;
  description?: string;
  whenToUse?: string;
  durationSec?: number;
  energyLevel?: string;
  camera?: {
    movement?: string;
    perspectivePx?: number;
    zoomRange?: [number, number];
    easing?: string;
  };
  lighting?: {
    style?: string;
    direction?: string;
    specularSweep?: boolean;
  };
  environment?: {
    backdropType?: string;
    polarity?: string;
    texture?: string;
    ambientFx?: string;
  };
  motion?: {
    enterSec?: number;
    exitSec?: number;
    easing?: string;
    zLayers?: string[];
  };
  audio?: {
    suggestedSfx?: string;
    bgmCategory?: string;
    sfxCues?: SfxCue[];
  };
  typography?: {
    fontRole?: string;
    weight?: number;
    highlightMode?: string;
  };
  physics?: {
    springStiffness?: number;
    springDamping?: number;
    staggerSec?: number;
    particleBurst?: string;
  };
  colorGrading?: {
    lutPreset?: string;
    contrast?: number;
    saturation?: number;
  };
  timelineLayers?: TimelineLayerItem[];
  htmlTemplate?: string;
  cssTemplate?: string;
  gsapTimeline?: string;
  source?: string;
}

interface EffectPreviewModalProps {
  effect: VideoEffectItem;
  globalAudioById: Record<string, GlobalAudioAssetInfo>;
  globalAudioByRole: Record<string, GlobalAudioAssetInfo>;
  onClose: () => void;
}

function playSynthSfxFallback(role: string, vol = 0.25) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const r = (role || 'pop').toLowerCase();
    const g = Math.min(0.35, Math.max(0.08, vol * 0.55));
    if (r.includes('money') || r.includes('confirm')) {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
      gain.gain.setValueAtTime(g, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (r.includes('whoosh') || r.includes('swipe') || r.includes('riser') || r.includes('impact')) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.2);
      gain.gain.setValueAtTime(g, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (r.includes('notification')) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1046, now + 0.08);
      gain.gain.setValueAtTime(g, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
      gain.gain.setValueAtTime(g * 0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  } catch {
    // ignore audio restrictions
  }
}

const LAYER_STYLES: Record<
  TimelineLayerItem['kind'],
  { bar: string; activeBar: string; icon: React.ReactNode }
> = {
  camera: {
    bar: 'bg-sky-500/20 border-sky-500/40 text-sky-200',
    activeBar: 'bg-sky-500/40 border-sky-400 text-white shadow-[0_0_12px_rgba(56,189,248,0.3)]',
    icon: <Camera className="w-3 h-3 text-sky-400 shrink-0" />,
  },
  backdrop: {
    bar: 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200',
    activeBar: 'bg-indigo-500/35 border-indigo-400 text-white',
    icon: <Layers className="w-3 h-3 text-indigo-400 shrink-0" />,
  },
  lighting: {
    bar: 'bg-amber-500/20 border-amber-500/40 text-amber-200',
    activeBar: 'bg-amber-500/40 border-amber-400 text-white shadow-[0_0_12px_rgba(251,191,36,0.28)]',
    icon: <Sun className="w-3 h-3 text-amber-400 shrink-0" />,
  },
  subject: {
    bar: 'bg-cyan-500/20 border-cyan-500/40 text-cyan-100',
    activeBar: 'bg-cyan-500/40 border-cyan-400 text-white shadow-[0_0_12px_rgba(34,211,238,0.28)]',
    icon: <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />,
  },
  typography: {
    bar: 'bg-violet-500/20 border-violet-500/40 text-violet-100',
    activeBar: 'bg-violet-500/40 border-violet-400 text-white shadow-[0_0_12px_rgba(167,139,250,0.3)]',
    icon: <Type className="w-3 h-3 text-violet-400 shrink-0" />,
  },
  overlay: {
    bar: 'bg-pink-500/20 border-pink-500/40 text-pink-100',
    activeBar: 'bg-pink-500/40 border-pink-400 text-white',
    icon: <Zap className="w-3 h-3 text-pink-400 shrink-0" />,
  },
  audio: {
    bar: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-100',
    activeBar: 'bg-emerald-500/40 border-emerald-400 text-white',
    icon: <Volume2 className="w-3 h-3 text-emerald-400 shrink-0" />,
  },
};

function deriveTimelineLayers(fx: VideoEffectItem, duration: number): TimelineLayerItem[] {
  if (Array.isArray(fx.timelineLayers) && fx.timelineLayers.length > 0) {
    return fx.timelineLayers;
  }
  const layers: TimelineLayerItem[] = [
    {
      id: 'cam',
      label: `Câmera · ${fx.camera?.movement || 'drift'}`,
      kind: 'camera',
      startSec: 0,
      endSec: duration,
      detail: fx.camera?.easing || 'power2.out',
    },
  ];
  const zLayers = fx.motion?.zLayers || ['L0:backdrop', 'L1:lighting', 'L2:subject'];
  zLayers.forEach((raw, idx) => {
    const lower = raw.toLowerCase();
    let kind: TimelineLayerItem['kind'] = 'subject';
    if (lower.includes('backdrop') || lower.includes('bg') || lower.includes('grid')) kind = 'backdrop';
    else if (lower.includes('light') || lower.includes('glow') || lower.includes('flash') || lower.includes('aura')) kind = 'lighting';
    else if (lower.includes('word') || lower.includes('type') || lower.includes('title') || lower.includes('pill') || lower.includes('tag')) kind = 'typography';
    else if (lower.includes('overlay') || lower.includes('cursor') || lower.includes('reticle') || lower.includes('tape')) kind = 'overlay';

    const start = idx === 0 ? 0 : Math.min(duration - 0.8, Number((0.1 + idx * 0.22).toFixed(2)));
    layers.push({
      id: `z-${idx}`,
      label: raw.replace(':', ' · '),
      kind,
      startSec: start,
      endSec: duration,
      detail: idx === 0 ? fx.environment?.backdropType || 'canvas' : fx.motion?.easing || 'gsap',
    });
  });
  return layers;
}

interface DecodedSfxEntry {
  buffer: AudioBuffer;
  trimStartSec: number;
}

let sharedAudioCtx: AudioContext | null = null;
const decodedAudioCache = new Map<string, DecodedSfxEntry>();

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function findLeadingSilenceSec(buffer: AudioBuffer): number {
  try {
    const ch = buffer.getChannelData(0);
    const threshold = 0.012;
    const maxScan = Math.min(ch.length, Math.floor(buffer.sampleRate * 0.4));
    for (let i = 0; i < maxScan; i += 4) {
      if (Math.abs(ch[i]) >= threshold) {
        return Math.max(0, (i - Math.floor(buffer.sampleRate * 0.004)) / buffer.sampleRate);
      }
    }
  } catch {
    // ignore
  }
  return 0;
}

async function loadDecodedSfx(url: string): Promise<DecodedSfxEntry | null> {
  const existing = decodedAudioCache.get(url);
  if (existing) return existing;
  const ctx = getAudioCtx();
  if (!ctx) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
    const entry: DecodedSfxEntry = {
      buffer: audioBuf,
      trimStartSec: findLeadingSilenceSec(audioBuf),
    };
    decodedAudioCache.set(url, entry);
    return entry;
  } catch {
    return null;
  }
}

export default function EffectPreviewModal({
  effect,
  globalAudioById,
  globalAudioByRole,
  onClose,
}: EffectPreviewModalProps) {
  const duration = effect.durationSec || 5;
  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const trackLaneRef = useRef<HTMLDivElement | null>(null);

  const [playKey, setPlayKey] = useState(1);
  const [stageReady, setStageReady] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [playTime, setPlayTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [lastTriggeredCueIdx, setLastTriggeredCueIdx] = useState<number | null>(null);
  const [selectedTimelineItem, setSelectedTimelineItem] = useState<{
    kind: 'audio' | 'layer';
    trackCode: string;
    title: string;
    fullName: string;
    assetId?: string;
    timeLabel: string;
    extra?: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const playTimeRef = useRef(0);
  const firedCuesRef = useRef<Set<number>>(new Set());
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const stopAllActiveAudio = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current.clear();
  }, []);

  useEffect(() => {
    return () => stopAllActiveAudio();
  }, [stopAllActiveAudio]);

  const sfxCues: SfxCue[] = useMemo(() => {
    if (Array.isArray(effect.audio?.sfxCues) && effect.audio!.sfxCues!.length > 0) {
      return effect.audio!.sfxCues!;
    }
    return [
      {
        offsetSec: 0.2,
        sfxRole: effect.audio?.suggestedSfx || 'pop',
        vol: 0.38,
      },
    ];
  }, [effect]);

  const resolvedCues = useMemo(
    () =>
      sfxCues.map((cue) => {
        const asset =
          (cue.sfxAssetId && globalAudioById[cue.sfxAssetId]) ||
          globalAudioByRole[(cue.sfxRole || '').toLowerCase()] ||
          null;
        return { ...cue, asset };
      }),
    [sfxCues, globalAudioById, globalAudioByRole]
  );

  const layers = useMemo(() => deriveTimelineLayers(effect, duration), [effect, duration]);

  // Decode ALL real global audio buffers into RAM BEFORE starting master clock (zero latency)
  useEffect(() => {
    let cancelled = false;
    setAudioReady(false);
    const urls = Array.from(new Set(resolvedCues.map((c) => c.asset?.url).filter(Boolean) as string[]));

    if (urls.length === 0) {
      setAudioReady(true);
      return;
    }

    const timeout = window.setTimeout(() => {
      if (!cancelled) setAudioReady(true);
    }, 2400);

    Promise.all(urls.map((url) => loadDecodedSfx(url))).then(() => {
      window.clearTimeout(timeout);
      if (!cancelled) setAudioReady(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [resolvedCues]);

  const triggerCueSound = useCallback(
    (cue: (typeof resolvedCues)[number], idx?: number) => {
      if (typeof idx === 'number') setLastTriggeredCueIdx(idx);
      if (muted) return;
      const vol = Math.min(1, Math.max(0.15, cue.vol ?? 0.42));
      if (cue.asset?.url) {
        const decoded = decodedAudioCache.get(cue.asset.url);
        const ctx = getAudioCtx();
        if (decoded && ctx) {
          try {
            const src = ctx.createBufferSource();
            src.buffer = decoded.buffer;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(vol, ctx.currentTime);
            src.connect(gain);
            gain.connect(ctx.destination);

            const avail = Math.max(0.05, decoded.buffer.duration - decoded.trimStartSec);
            const capDur =
              cue.maxDurationSec && cue.maxDurationSec > 0.05
                ? Math.min(avail, cue.maxDurationSec)
                : cue.sfxRole === 'typing'
                  ? Math.min(avail, 1.35)
                  : avail;

            if (capDur < avail && capDur > 0.12) {
              gain.gain.setValueAtTime(vol, ctx.currentTime + capDur - 0.08);
              gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + capDur);
            }

            activeSourcesRef.current.add(src);
            src.onended = () => {
              activeSourcesRef.current.delete(src);
            };
            src.start(0, decoded.trimStartSec, capDur);
            return;
          } catch {
            // fallback below
          }
        }
      }
      playSynthSfxFallback(cue.sfxRole, vol);
    },
    [muted]
  );

  // MASTER CLOCK: only runs when stageReady && audioReady && isPlaying && !isScrubbing
  useEffect(() => {
    if (!stageReady || !audioReady || !isPlaying || isScrubbing) {
      if (!isPlaying || isScrubbing) stopAllActiveAudio();
      return;
    }

    const resumeFrom = playTimeRef.current >= duration - 0.03 ? 0 : playTimeRef.current;
    if (resumeFrom === 0) {
      firedCuesRef.current = new Set();
      setLastTriggeredCueIdx(null);
      stageRef.current?.seek(0);
    } else {
      // Mark past cues as already fired so resuming doesn't re-fire old cues
      const past = new Set<number>();
      resolvedCues.forEach((c, idx) => {
        if (c.offsetSec < resumeFrom - 0.02) past.add(idx);
      });
      firedCuesRef.current = past;
    }

    const startPerf = performance.now() - resumeFrom * 1000;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = (now - startPerf) / 1000;
      if (elapsed >= duration) {
        playTimeRef.current = duration;
        setPlayTime(duration);
        stageRef.current?.seek(duration);
        resolvedCues.forEach((cue, idx) => {
          if (cue.offsetSec <= duration && !firedCuesRef.current.has(idx)) {
            firedCuesRef.current.add(idx);
            triggerCueSound(cue, idx);
          }
        });
        setIsPlaying(false);
        return;
      }

      playTimeRef.current = elapsed;
      setPlayTime(elapsed);
      stageRef.current?.seek(elapsed);

      resolvedCues.forEach((cue, idx) => {
        if (elapsed >= cue.offsetSec && !firedCuesRef.current.has(idx)) {
          firedCuesRef.current.add(idx);
          triggerCueSound(cue, idx);
        }
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [stageReady, audioReady, isPlaying, isScrubbing, duration, resolvedCues, triggerCueSound]);

  const seekToTime = useCallback(
    (newTime: number) => {
      const clamped = Math.max(0, Math.min(duration, newTime));
      playTimeRef.current = clamped;
      setPlayTime(clamped);
      stageRef.current?.seek(clamped);
      const past = new Set<number>();
      resolvedCues.forEach((c, idx) => {
        if (c.offsetSec < clamped) past.add(idx);
      });
      firedCuesRef.current = past;
    },
    [duration, resolvedCues]
  );

  const handleScrubFromPointer = useCallback(
    (clientX: number) => {
      const lane = trackLaneRef.current;
      if (!lane) return;
      const rect = lane.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      seekToTime(ratio * duration);
    },
    [duration, seekToTime]
  );

  useEffect(() => {
    if (!isScrubbing) return;
    const onMove = (e: MouseEvent) => handleScrubFromPointer(e.clientX);
    const onUp = () => setIsScrubbing(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isScrubbing, handleScrubFromPointer]);

  const handleReplay = () => {
    stopAllActiveAudio();
    firedCuesRef.current = new Set();
    setLastTriggeredCueIdx(null);
    playTimeRef.current = 0;
    setPlayTime(0);
    if (stageReady) {
      stageRef.current?.seek(0);
      setIsPlaying(true);
    } else {
      setPlayKey((k) => k + 1);
      setIsPlaying(true);
    }
  };

  const handleTogglePlay = () => {
    if (!isPlaying && playTimeRef.current >= duration - 0.04) {
      handleReplay();
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleStageReady = useCallback(() => {
    setStageReady(true);
  }, []);

  const progressPct = Math.min(100, Math.max(0, (playTime / duration) * 100));
  const rulerTicks = useMemo(() => {
    const count = Math.max(2, Math.ceil(duration));
    return Array.from({ length: count + 1 }, (_, i) => i);
  }, [duration]);

  const realSyncedCount = resolvedCues.filter((c) => Boolean(c.asset?.url)).length;
  const booting = !stageReady || !audioReady;

  const modalContent = (
    <div
      className="fixed inset-0 !m-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl bg-[#0a0a0a] border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-zinc-800 bg-[#0d0d10]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
                Clock Mestre Sincronizado • {effect.category || 'motion'}
              </span>
              {effect.schemaVersion && (
                <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[9px] font-mono text-zinc-400">
                  v{effect.schemaVersion}
                </span>
              )}
              {realSyncedCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-300">
                  {realSyncedCount} SFX Global Real
                </span>
              )}
            </div>
            <h3 className="text-base font-black text-white truncate">{effect.name}</h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              className="p-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={booting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white disabled:opacity-50"
            >
              {booting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-400" />
              ) : isPlaying ? (
                <Pause className="w-3.5 h-3.5 text-gold-400" />
              ) : (
                <Play className="w-3.5 h-3.5 text-gold-400" />
              )}
              <span>{booting ? 'Sincronizando...' : isPlaying ? 'Pausar' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gold-500 text-black text-xs font-bold hover:opacity-95"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay ({playTime.toFixed(2)}s / {duration.toFixed(1)}s)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
          {/* Palco 9:16 Virtual 360x640 */}
          <div className="flex flex-col items-center gap-3">
            <div className="aspect-[9/16] w-full max-w-[270px] rounded-2xl overflow-hidden bg-[#070B14] border border-zinc-800 shadow-2xl relative">
              <EffectStageFrame
                ref={stageRef}
                effectId={effect.id}
                name={effect.name}
                durationSec={duration}
                htmlTemplate={effect.htmlTemplate}
                cssTemplate={effect.cssTemplate}
                gsapTimeline={effect.gsapTimeline}
                mode="controlled"
                playKey={playKey}
                onReady={handleStageReady}
              />
            </div>
            {effect.description && (
              <p className="text-[11px] text-zinc-400 text-center max-w-[270px] leading-relaxed">
                {effect.description}
              </p>
            )}
          </div>

          {/* NLE Multi-Layer Timeline + Scrubbing */}
          <div className="space-y-4 min-w-0">
            <div className="rounded-2xl bg-[#07090F] border border-zinc-800 overflow-hidden select-none">
              {/* Timeline Top Bar */}
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800 bg-zinc-950/90">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
                  <Layers className="w-3.5 h-3.5 text-gold-400" />
                  <span>
                    Timeline NLE ({layers.length} camadas + {resolvedCues.length} SFX) • Clique ou arraste na régua
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-gold-400">
                  {playTime.toFixed(2)}s · {Math.round(progressPct)}%
                </span>
              </div>

              <div className="p-3.5 space-y-2 relative overflow-x-auto">
                <div className="min-w-[600px] space-y-2">
                {/* Interactive Time Ruler */}
                <div className="flex items-center gap-2">
                  <div className="w-36 sm:w-44 shrink-0 text-[10px] font-mono uppercase text-zinc-500 pl-1">
                    Camadas (360×640)
                  </div>
                  <div
                    ref={trackLaneRef}
                    onMouseDown={(e) => {
                      setIsPlaying(false);
                      setIsScrubbing(true);
                      handleScrubFromPointer(e.clientX);
                    }}
                    title="Clique ou arraste para mover a animação frame a frame"
                    className="flex-1 relative h-6 border-b border-zinc-800/90 cursor-ew-resize hover:bg-zinc-900/50 rounded-t"
                  >
                    {rulerTicks.map((sec) => {
                      const left = Math.min(100, (sec / duration) * 100);
                      return (
                        <div
                          key={sec}
                          style={{ left: `${left}%` }}
                          className="absolute top-0.5 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                        >
                          <span className="text-[9px] font-mono text-zinc-400">{sec}s</span>
                          <div className="w-px h-1.5 bg-zinc-600 mt-0.5" />
                        </div>
                      );
                    })}
                    {/* Ruler Playhead Cap */}
                    <div
                      style={{ left: `${progressPct}%` }}
                      className="absolute top-0 bottom-0 -translate-x-1/2 flex flex-col items-center pointer-events-none z-30"
                    >
                      <div className="w-2.5 h-2.5 rounded-full bg-gold-400 shadow-[0_0_8px_#FBBF24]" />
                      <div className="w-0.5 flex-1 bg-gold-400" />
                    </div>
                  </div>
                </div>

                {/* Visual + Camera Layer Rows */}
                <div className="relative space-y-1.5">
                  {layers.map((layer) => {
                    const st = LAYER_STYLES[layer.kind] || LAYER_STYLES.subject;
                    const leftPct = Math.max(0, Math.min(96, (layer.startSec / duration) * 100));
                    const widthPct = Math.max(
                      6,
                      Math.min(100 - leftPct, ((layer.endSec - layer.startSec) / duration) * 100)
                    );
                    const isActive = playTime >= layer.startSec && playTime <= layer.endSec;

                    return (
                      <div key={layer.id} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedTimelineItem({
                              kind: 'layer',
                              trackCode: layer.kind.toUpperCase(),
                              title: layer.label,
                              fullName: layer.label,
                              timeLabel: `${layer.startSec.toFixed(3)}s → ${layer.endSec.toFixed(3)}s (${Math.round(layer.startSec * 1000)}ms → ${Math.round(layer.endSec * 1000)}ms)`,
                              extra: layer.detail || undefined,
                            })
                          }
                          className="w-36 sm:w-44 shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-900/90 hover:border-gold-400/60 border border-zinc-800/80 text-left transition-colors"
                        >
                          {st.icon}
                          <span className="text-[10px] font-semibold text-zinc-200 truncate" title={layer.label}>
                            {layer.label}
                          </span>
                        </button>
                        <div
                          onMouseDown={(e) => {
                            setIsPlaying(false);
                            setIsScrubbing(true);
                            handleScrubFromPointer(e.clientX);
                          }}
                          className="flex-1 relative h-7 rounded-lg bg-zinc-950 border border-zinc-800/80 overflow-hidden cursor-ew-resize"
                        >
                          {rulerTicks.map((sec) => (
                            <div
                              key={sec}
                              style={{ left: `${Math.min(100, (sec / duration) * 100)}%` }}
                              className="absolute inset-y-0 w-px bg-zinc-800/40 pointer-events-none"
                            />
                          ))}
                          <div
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            className={`absolute top-1 bottom-1 rounded-md border px-2 flex items-center justify-between gap-1 transition-colors duration-100 pointer-events-none ${
                              isActive ? st.activeBar : st.bar
                            }`}
                          >
                            <span className="text-[9px] font-mono font-bold truncate">
                              {layer.detail || `${layer.startSec}s–${layer.endSec}s`}
                            </span>
                            <span className="text-[8px] font-mono opacity-75 shrink-0 hidden sm:inline">
                              {layer.startSec.toFixed(2)}s→{layer.endSec.toFixed(1)}s
                            </span>
                          </div>
                          <div
                            style={{ left: `${progressPct}%` }}
                            className="absolute inset-y-0 w-0.5 bg-gold-400/95 pointer-events-none z-20"
                          />
                        </div>
                      </div>
                    );
                  })}

                  {/* Multi-Track Audio Rows (1 camada por cue SFX com nome real do arquivo + milissegundo exato) */}
                  <div className="pt-1.5 border-t border-zinc-800/70 space-y-1.5">
                    {resolvedCues.map((cue, idx) => {
                      const rawLeft = Math.max(0, Math.min(96, (cue.offsetSec / duration) * 100));
                      const clipDurSec = Math.max(0.28, Number(cue.maxDurationSec || 0.45));
                      const widthPct = Math.max(12, Math.min(100 - rawLeft, (clipDurSec / duration) * 100));
                      const exactMs = Math.round(cue.offsetSec * 1000);
                      const realAudioName =
                        cue.asset?.filename ||
                        (cue.sfxAssetId ? `${cue.sfxAssetId.split('_').slice(-3).join('_')}` : `${cue.sfxRole}.ogg`);
                      const isTriggered =
                        lastTriggeredCueIdx === idx ||
                        (playTime >= cue.offsetSec && playTime <= cue.offsetSec + Math.min(0.4, clipDurSec));

                      return (
                        <div key={idx} className="flex items-center gap-2">
                          <div className="w-36 sm:w-44 shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-950/40 border border-emerald-500/30">
                            <span className="px-1 py-0.5 rounded bg-emerald-500/20 text-[8px] font-mono font-black text-emerald-300 shrink-0">
                              A{idx + 1}
                            </span>
                            <span
                              className="text-[10px] font-mono font-bold text-emerald-100 truncate"
                              title={`${realAudioName} @ ${exactMs}ms (${cue.label || cue.sfxRole})`}
                            >
                              {realAudioName}
                            </span>
                          </div>
                          <div className="flex-1 relative h-8 rounded-lg bg-zinc-950 border border-emerald-500/20 overflow-hidden">
                            {rulerTicks.map((sec) => (
                              <div
                                key={sec}
                                style={{ left: `${Math.min(100, (sec / duration) * 100)}%` }}
                                className="absolute inset-y-0 w-px bg-zinc-800/40 pointer-events-none"
                              />
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                seekToTime(cue.offsetSec);
                                triggerCueSound(cue, idx);
                                setSelectedTimelineItem({
                                  kind: 'audio',
                                  trackCode: `A${idx + 1}`,
                                  title: cue.label || cue.sfxRole,
                                  fullName: realAudioName,
                                  assetId: cue.sfxAssetId || cue.asset?.id,
                                  timeLabel: `${cue.offsetSec.toFixed(3)}s (${exactMs}ms)`,
                                  extra: `Role: ${cue.sfxRole} • Vol: ${cue.vol ?? 0.38}${cue.maxDurationSec ? ` • MaxDur: ${cue.maxDurationSec}s` : ''}`,
                                });
                              }}
                              title={`${realAudioName} • Disparo exato: ${cue.offsetSec.toFixed(3)}s (${exactMs}ms) • ${cue.label || cue.sfxRole}`}
                              style={{ left: `${rawLeft}%`, width: `${widthPct}%` }}
                              className={`absolute top-1 bottom-1 px-2 rounded-md border text-[9px] font-mono font-bold transition-all flex items-center justify-between gap-1 overflow-hidden ${
                                isTriggered
                                  ? 'bg-emerald-500 text-black border-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.6)] z-20'
                                  : 'bg-emerald-500/20 text-emerald-100 border-emerald-500/45 hover:bg-emerald-500/35 z-10'
                              }`}
                            >
                              <span className="truncate">🔊 {realAudioName}</span>
                              <span className="opacity-90 shrink-0 font-black">{exactMs}ms</span>
                            </button>
                            <div
                              style={{ left: `${progressPct}%` }}
                              className="absolute inset-y-0 w-0.5 bg-gold-400 pointer-events-none z-30"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                </div>
              </div>
            </div>

            {/* Detalhes do Elemento Selecionado na Timeline (Copiar Nome / ID Completo) */}
            {selectedTimelineItem && (
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-gold-500/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black ${
                        selectedTimelineItem.kind === 'audio'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      }`}
                    >
                      {selectedTimelineItem.trackCode}
                    </span>
                    <span className="text-xs font-black text-white">{selectedTimelineItem.title}</span>
                    <span className="text-[11px] font-mono text-gold-400">{selectedTimelineItem.timeLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTimelineItem(null)}
                    className="text-zinc-500 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5 text-[11px] font-mono">
                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#07090F] border border-zinc-800">
                    <span className="text-zinc-200 break-all">{selectedTimelineItem.fullName}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyText('name', selectedTimelineItem.fullName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-sans font-bold text-white shrink-0"
                    >
                      {copiedKey === 'name' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'name' ? 'Copiado!' : 'Copiar Nome'}</span>
                    </button>
                  </div>

                  {selectedTimelineItem.assetId && (
                    <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#07090F] border border-zinc-800">
                      <span className="text-zinc-400 break-all">ID: {selectedTimelineItem.assetId}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            'full',
                            `Efeito: ${effect.id} | Camada: ${selectedTimelineItem.trackCode} @ ${selectedTimelineItem.timeLabel} | Áudio: ${selectedTimelineItem.fullName} | AssetID: ${selectedTimelineItem.assetId}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gold-500 text-black text-[10px] font-sans font-black shrink-0"
                      >
                        {copiedKey === 'full' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'full' ? 'Copiado!' : 'Copiar Ref. Completa'}</span>
                      </button>
                    </div>
                  )}

                  {selectedTimelineItem.extra && (
                    <div className="text-[10px] text-zinc-400 px-1">{selectedTimelineItem.extra}</div>
                  )}
                </div>
              </div>
            )}

            {/* Schema v3.0 Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[9px] font-bold uppercase text-zinc-500 block">Câmera</span>
                <span className="text-xs font-bold text-white mt-0.5 block truncate">
                  {effect.camera?.movement || 'drift'}
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  {effect.camera?.perspectivePx ? `${effect.camera.perspectivePx}px` : '360×640'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[9px] font-bold uppercase text-zinc-500 block">Iluminação</span>
                <span className="text-xs font-bold text-white mt-0.5 block truncate">
                  {effect.lighting?.style || 'ambient'}
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  {effect.colorGrading?.lutPreset || 'studio'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[9px] font-bold uppercase text-zinc-500 block">Física</span>
                <span className="text-xs font-bold text-white mt-0.5 block truncate">
                  {effect.physics?.particleBurst && effect.physics.particleBurst !== 'none'
                    ? `Burst: ${effect.physics.particleBurst}`
                    : 'Spring Motion'}
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  stagger {effect.physics?.staggerSec ?? 0.15}s
                </span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[9px] font-bold uppercase text-zinc-500 block">Áudio BGM</span>
                <span className="text-xs font-bold text-white mt-0.5 block truncate">
                  {effect.audio?.bgmCategory || 'corporate-uplifting'}
                </span>
                <span className="text-[10px] font-mono text-emerald-400">
                  {resolvedCues.length} cues SFX
                </span>
              </div>
            </div>

            {effect.whenToUse && (
              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300">
                <span className="text-[10px] font-bold uppercase text-gold-400 block mb-1">
                  Quando usar na narração
                </span>
                {effect.whenToUse}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
}
