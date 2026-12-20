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
import EffectStageFrame, {
  type EffectStageFrameHandle,
  type StageBrandPalette,
  type StageSkinStyle,
} from './EffectStageFrame';
import PreviewSuperTimeline from '@/components/studio/timeline/PreviewSuperTimeline';
import StudioFullscreenPreviewModal, {
  type StudioPreviewAspectRatio,
} from '@/components/studio/StudioFullscreenPreviewModal';
import type {
  StudioLayerKind,
  StudioTimelineClip,
  StudioTimelineProject,
  StudioTimelineTrack,
} from '@/types/studio-timeline';
import { getDefaultVariablesForKind } from '@/types/studio-timeline';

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
  activeStyle?: StageSkinStyle | null;
  brandPalette?: StageBrandPalette | null;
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
  const snap30 = (sec: number) => Math.max(0, Math.round(sec * 30) / 30);
  const html = fx.htmlTemplate || '';
  const gsapCode = fx.gsapTimeline || '';

  const findEnter = (selectors: string[], fallbackAt: number) => {
    for (const sel of selectors) {
      const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(`tl\\.(?:fromTo|from|to)\\([^)]*${esc}[^)]*\\)\\s*(?:,\\s*([0-9.]+))?`, 'i');
      const m = gsapCode.match(rx);
      if (m && m[1] !== undefined) {
        const val = Number(m[1]);
        if (Number.isFinite(val)) return snap30(Math.min(duration - 0.25, val));
      }
    }
    return snap30(Math.min(duration - 0.25, fallbackAt));
  };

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

  // Elementos de Imagem / Mídia simultâneos no DOM
  const slotRx = /data-media-slot=["']([^"']+)["']/gi;
  const slots = new Set<string>();
  let sm: RegExpExecArray | null;
  while ((sm = slotRx.exec(html)) !== null) slots.add(sm[1]);
  if (slots.size === 0 && /fx-media-box|fx-bg-media|<img/i.test(html)) slots.add('hero');
  let sIdx = 0;
  slots.forEach((slot) => {
    const at = slot === 'bg' ? 0 : findEnter([`[data-media-slot="${slot}"]`, '.fx-media-box', '.fx-sticker'], 0.08 + sIdx * 0.08);
    layers.push({
      id: `media-${slot}`,
      label: slot === 'bg' ? 'Imagem · Fundo (bg)' : `Imagem · Capa (${slot})`,
      kind: slot === 'bg' ? 'backdrop' : 'overlay',
      startSec: at,
      endSec: duration,
      detail: 'slot de mídia',
    });
    sIdx++;
  });

  // Elementos de Texto simultâneos no DOM (Gancho, Título, Subtítulo, CTA)
  if (/<[^>]*class=["'][^"']*(?:fx-pill|fx-badge)[^"']*["']|<small/i.test(html)) {
    layers.push({
      id: 'txt-hook',
      label: 'Texto · Gancho / Pill',
      kind: 'typography',
      startSec: findEnter(['.fx-pill', '.fx-badge', 'small'], 0.05),
      endSec: duration,
      detail: 'gancho',
    });
  }
  if (/<h1|<h2|class=["'][^"']*fx-title[^"']*["']/i.test(html)) {
    layers.push({
      id: 'txt-title',
      label: 'Texto · Título Principal',
      kind: 'typography',
      startSec: findEnter(['.fx-title', 'h1', 'h2'], 0.12),
      endSec: duration,
      detail: 'título',
    });
  }
  if (/<p[\s>]|class=["'][^"']*fx-muted[^"']*["']/i.test(html)) {
    layers.push({
      id: 'txt-sub',
      label: 'Texto · Subtítulo',
      kind: 'typography',
      startSec: findEnter(['.fx-muted', 'p'], 0.22),
      endSec: duration,
      detail: 'subtítulo',
    });
  }
  if (/class=["'][^"']*(?:fx-cta|fx-btn)[^"']*["']/i.test(html)) {
    layers.push({
      id: 'txt-cta',
      label: 'Texto · Botão CTA',
      kind: 'typography',
      startSec: findEnter(['.fx-cta', '.fx-btn'], 0.34),
      endSec: duration,
      detail: 'cta',
    });
  }

  const zLayers = fx.motion?.zLayers || ['L0:backdrop', 'L1:lighting', 'L2:subject'];
  zLayers.forEach((raw, idx) => {
    const lower = raw.toLowerCase();
    let kind: TimelineLayerItem['kind'] = 'subject';
    if (lower.includes('backdrop') || lower.includes('bg') || lower.includes('grid')) kind = 'backdrop';
    else if (lower.includes('light') || lower.includes('glow') || lower.includes('flash') || lower.includes('aura')) kind = 'lighting';
    else if (lower.includes('word') || lower.includes('type') || lower.includes('title') || lower.includes('pill') || lower.includes('tag')) kind = 'typography';
    else if (lower.includes('overlay') || lower.includes('cursor') || lower.includes('reticle') || lower.includes('tape')) kind = 'overlay';

    const start = idx === 0 ? 0 : Math.min(duration - 0.8, snap30(0.1 + idx * 0.22));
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
  activeStyle,
  brandPalette,
  onClose,
}: EffectPreviewModalProps) {
  const duration = effect.durationSec || 5;
  const stageRef = useRef<EffectStageFrameHandle | null>(null);
  const trackLaneRef = useRef<HTMLDivElement | null>(null);

  const [playKey, setPlayKey] = useState(1);
  const [aspectRatio, setAspectRatio] = useState<StudioPreviewAspectRatio>('9:16');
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

  const [selectedUnifiedClipId, setSelectedUnifiedClipId] = useState<string | null>(null);
  const [customTimelineProject, setCustomTimelineProject] = useState<StudioTimelineProject | null>(null);
  const [timelineZoom, setTimelineZoom] = useState(110);

  useEffect(() => {
    const mapLayerKind = (kind: TimelineLayerItem['kind']): StudioLayerKind => {
      if (kind === 'typography') return 'text';
      if (kind === 'audio') return 'audio';
      if (kind === 'backdrop' || kind === 'overlay') return 'media';
      return 'effect';
    };

    const tracks: StudioTimelineTrack[] = [];
    const clips: StudioTimelineClip[] = [];

    layers.forEach((layer, idx) => {
      const studioKind = mapLayerKind(layer.kind);
      const trackId = `fx_trk_${layer.id}`;
      tracks.push({
        id: trackId,
        code: `${studioKind === 'text' ? 'T' : studioKind === 'media' ? 'M' : 'FX'}${idx + 1}`,
        name: layer.label,
        kind: studioKind,
        order: idx,
        visible: true,
        locked: false,
        muted: false,
      });

      const defs = getDefaultVariablesForKind(studioKind, { label: layer.label });
      clips.push({
        id: `fx_clip_${layer.id}`,
        trackId,
        kind: studioKind,
        label: layer.label,
        startSec: Number(layer.startSec.toFixed(3)),
        durationSec: Math.max(0.25, Number((layer.endSec - layer.startSec).toFixed(3))),
        detail: layer.detail,
        effectId: effect.id,
        variables: {
          ...defs.variables,
          detail: layer.detail || '',
          layerKind: layer.kind,
        },
        variableSchema: defs.schema,
      });
    });

    resolvedCues.forEach((cue, idx) => {
      const trackId = `fx_audio_trk_${idx}`;
      const realAudioName =
        cue.asset?.filename ||
        (cue.sfxAssetId ? `${cue.sfxAssetId.split('_').slice(-3).join('_')}` : `${cue.sfxRole}.ogg`);
      const clipDurSec = Math.max(0.28, Number(cue.maxDurationSec || 0.45));
      tracks.push({
        id: trackId,
        code: `A${idx + 1}`,
        name: realAudioName,
        kind: 'audio',
        order: layers.length + idx,
        visible: true,
        locked: false,
        muted: false,
      });

      const defs = getDefaultVariablesForKind('audio', {
        label: cue.label || cue.sfxRole,
        audioUrl: cue.asset?.url || '',
        sfxRole: cue.sfxRole,
        volume: cue.vol ?? 0.38,
      });

      clips.push({
        id: `fx_audio_clip_${idx}`,
        trackId,
        kind: 'audio',
        label: `${realAudioName}`,
        startSec: Number(cue.offsetSec.toFixed(3)),
        durationSec: clipDurSec,
        assetId: cue.sfxAssetId || cue.asset?.id,
        audioUrl: cue.asset?.url,
        sfxRole: cue.sfxRole,
        volume: cue.vol ?? 0.38,
        maxDurationSec: cue.maxDurationSec,
        variables: defs.variables,
        variableSchema: defs.schema,
      });
    });

    setCustomTimelineProject({
      id: effect.id,
      title: effect.name,
      totalDurationSec: duration,
      tracks,
      clips,
    });
  }, [effect.id, effect.name, duration, layers, resolvedCues]);

  const handleSelectUnifiedClip = useCallback(
    (clipId: string | null) => {
      setSelectedUnifiedClipId(clipId);
      if (!clipId || !customTimelineProject) {
        setSelectedTimelineItem(null);
        return;
      }
      const clip = customTimelineProject.clips.find((c) => c.id === clipId);
      const track = clip ? customTimelineProject.tracks.find((t) => t.id === clip.trackId) : null;
      if (!clip) return;
      const ms = Math.round(clip.startSec * 1000);
      if (clip.kind === 'audio') {
        setSelectedTimelineItem({
          kind: 'audio',
          trackCode: track?.code || 'A1',
          title: clip.sfxRole || 'SFX',
          fullName: clip.label,
          assetId: clip.assetId,
          timeLabel: `${clip.startSec.toFixed(3)}s (${ms}ms)`,
          extra: `Volume ${(clip.volume ?? 0.38).toFixed(2)} · Duração ${clip.durationSec.toFixed(2)}s`,
        });
      } else {
        setSelectedTimelineItem({
          kind: 'layer',
          trackCode: track?.code || 'FX1',
          title: clip.label,
          fullName: clip.label,
          timeLabel: `${clip.startSec.toFixed(2)}s → ${(clip.startSec + clip.durationSec).toFixed(2)}s`,
          extra: clip.detail,
        });
      }
    },
    [customTimelineProject]
  );

  const handleTestUnifiedAudio = (clip: StudioTimelineClip) => {
    const cueIdx = resolvedCues.findIndex(
      (c, i) => `fx_audio_clip_${i}` === clip.id || c.sfxAssetId === clip.assetId
    );
    if (cueIdx >= 0) {
      seekToTime(clip.startSec);
      triggerCueSound(resolvedCues[cueIdx], cueIdx);
    }
  };

  const modalContent = (
    <StudioFullscreenPreviewModal
      modalId={`effect-preview-${effect.id}`}
      title={effect.name}
      subtitle={effect.description}
      aspectRatio={aspectRatio}
      onChangeAspectRatio={setAspectRatio}
      onClose={onClose}
      headerBadges={
        <>
          <span className="text-[10px] font-black uppercase tracking-wider text-gold-400">
            Clock Mestre Sincronizado • {effect.category || 'motion'}
          </span>
          {effect.schemaVersion && (
            <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[9px] font-mono text-zinc-400">
              v{effect.schemaVersion}
            </span>
          )}
          {realSyncedCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/30 text-[9px] font-bold text-gold-300">
              {realSyncedCount} SFX Global Real
            </span>
          )}
        </>
      }
      headerActions={
        <>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="p-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800"
          >
            {muted ? <VolumeX className="w-4 h-4 text-zinc-500" /> : <Volume2 className="w-4 h-4 text-gold-400" />}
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
        </>
      }
      renderStage={({ aspectRatio: ar }) => (
        <EffectStageFrame
          ref={stageRef}
          effectId={effect.id}
          name={effect.name}
          durationSec={duration}
          htmlTemplate={effect.htmlTemplate}
          cssTemplate={effect.cssTemplate}
          gsapTimeline={effect.gsapTimeline}
          activeStyle={activeStyle}
          brandPalette={brandPalette}
          aspectRatio={ar}
          mode="controlled"
          playKey={playKey}
          onReady={handleStageReady}
        />
      )}
      inspector={
        <>
          {effect.description && (
            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 leading-relaxed">
              {effect.description}
            </div>
          )}

          {/* Detalhes do Elemento Selecionado na Timeline (Copiar Nome / ID Completo) */}
          {selectedTimelineItem ? (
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
                      <span>{copiedKey === 'full' ? 'Copiado!' : 'Copiar Ref.'}</span>
                    </button>
                  </div>
                )}

                {selectedTimelineItem.extra && (
                  <div className="text-[10px] text-zinc-400 px-1">{selectedTimelineItem.extra}</div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-zinc-950/70 border border-zinc-800 text-[11px] text-zinc-400">
              Clique em qualquer camada ou clipe de áudio na <strong className="text-zinc-200">Super Timeline</strong> abaixo para inspecionar o nome exato, timestamp em ms e AssetID completo.
            </div>
          )}

          {/* Schema Metadata Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
              <span className="text-[9px] font-bold uppercase text-zinc-500 block">Câmera</span>
              <span className="text-xs font-bold text-white mt-0.5 block truncate">
                {effect.camera?.movement || 'drift'}
              </span>
              <span className="text-[10px] font-mono text-zinc-400">
                {effect.camera?.perspectivePx ? `${effect.camera.perspectivePx}px` : aspectRatio}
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
              <span className="text-[10px] font-mono text-gold-400">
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
        </>
      }
      timeline={
        customTimelineProject ? (
          <PreviewSuperTimeline
            project={customTimelineProject}
            currentTimeSec={playTime}
            isPlaying={isPlaying}
            selectedClipId={selectedUnifiedClipId}
            defaultZoomPxPerSec={timelineZoom}
            fillHeight={true}
            subtitle={`${layers.length} camadas visuais · ${resolvedCues.length} SFX sincronizados`}
            onSeek={(t) => {
              setIsPlaying(false);
              seekToTime(t);
            }}
            onTogglePlay={handleTogglePlay}
            onSelectClip={handleSelectUnifiedClip}
            onTestAudioClip={handleTestUnifiedAudio}
          />
        ) : null
      }
    />
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
}
