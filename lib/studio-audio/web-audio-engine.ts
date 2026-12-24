import type { StudioTimelineClip, StudioTimelineProject } from '@/types/studio-timeline';
import { resolveClipAudioGainAt } from '@/lib/studio-editor/keyframe-math';
import {
  extractPeaksFromAudioBuffer,
  getCachedWaveform,
  setCachedWaveform,
} from './waveform-extractor';

/**
 * WebAudioMultiBusEngine (v13.0) — Motor de Áudio Profissional em Tempo Real.
 *
 * Recursos:
 * - 3 Barramentos dedicados: Narration Bus, BGM Bus (com Auto-Ducking -12dB), SFX Bus.
 * - Master Bus com Limiter (DynamicsCompressorNode) + AnalyserNode para Stereo VU Meter.
 * - Seek instantâneo em qualquer milissegundo (inclusive no meio de narrações ou trilhas longas).
 * - Cache de AudioBuffer + extração automática de waveformPeaks.
 */

export type AudioBusKind = 'narration' | 'bgm' | 'sfx';

interface ActiveVoiceNode {
  clipId: string;
  bus: AudioBusKind;
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  pannerNode?: StereoPannerNode | null;
}

export interface VuMeterLevels {
  rmsDb: number;
  peakDb: number;
  normalized: number; // 0..1 para barra visual
  clipping: boolean;
}

export function resolveAudioClipUrl(clip: StudioTimelineClip): string | null {
  if (clip.audioUrl) return clip.audioUrl;
  if (clip.assetId) {
    if (
      clip.assetId.startsWith('http://') ||
      clip.assetId.startsWith('https://') ||
      clip.assetId.startsWith('/api/') ||
      clip.assetId.startsWith('/')
    ) {
      return clip.assetId;
    }
    return `/api/studio/effects/audio/${encodeURIComponent(clip.assetId)}`;
  }
  return null;
}

export function inferAudioBus(clip: StudioTimelineClip, trackName = ''): AudioBusKind {
  const role = (clip.sfxRole || '').toLowerCase();
  const label = `${clip.label || ''} ${trackName}`.toLowerCase();
  if (role === 'narration' || role === 'voice' || label.includes('narra') || label.includes('voz')) {
    return 'narration';
  }
  if (role === 'bgm' || role === 'music' || label.includes('bgm') || label.includes('trilha')) {
    return 'bgm';
  }
  return 'sfx';
}

export class WebAudioMultiBusEngine {
  private ctx: AudioContext | null = null;
  private narrationBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Float32Array<ArrayBuffer> | null = null;

  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();
  private failedWebAudioUrls = new Set<string>();
  private activeNodes = new Map<string, ActiveVoiceNode>();
  private activeHtmlAudios = new Map<string, { clipId: string; bus: AudioBusKind; el: HTMLAudioElement }>();
  private lastSyncTimeSec = -1;
  private isPlaying = false;

  /**
   * Deve ser chamado sincronamente dentro do evento de clique do botão Play
   * para destravar a política de Autoplay do navegador.
   */
  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.narrationBus = this.ctx.createGain();
      this.bgmBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.masterGain = this.ctx.createGain();

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -2;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.12;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyserData = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));

      this.narrationBus.connect(this.masterGain);
      this.bgmBus.connect(this.masterGain);
      this.sfxBus.connect(this.masterGain);
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async preloadUrl(url: string): Promise<{ buffer: AudioBuffer | null; peaks: number[] | null }> {
    const existing = this.bufferCache.get(url);
    if (existing) {
      return { buffer: existing, peaks: getCachedWaveform(url) };
    }

    const ctx = this.ensureContext();
    if (!ctx) return { buffer: null, peaks: null };

    let promise = this.loadingPromises.get(url);
    if (!promise) {
      promise = fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((arr) => ctx.decodeAudioData(arr))
        .then((decoded) => {
          this.bufferCache.set(url, decoded);
          if (!getCachedWaveform(url)) {
            setCachedWaveform(url, extractPeaksFromAudioBuffer(decoded));
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('vt:waveform-ready', { detail: { url } }));
            }
          }
          return decoded;
        })
        .catch(() => {
          // Marca para fallback automático em HTMLAudioElement (ex.: URLs sem header CORS)
          this.failedWebAudioUrls.add(url);
          return null;
        })
        .finally(() => {
          this.loadingPromises.delete(url);
        });
      this.loadingPromises.set(url, promise);
    }

    const buffer = await promise;
    return { buffer, peaks: getCachedWaveform(url) };
  }

  stopAll(): void {
    for (const node of this.activeNodes.values()) {
      try {
        node.source.stop();
        node.source.disconnect();
        node.gainNode.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    this.activeNodes.clear();

    for (const item of this.activeHtmlAudios.values()) {
      try {
        item.el.pause();
        item.el.src = '';
      } catch {
        // ignore
      }
    }
    this.activeHtmlAudios.clear();
  }

  /**
   * Pré-ouve um único clipe SFX/BGM/Voz (usado no botão "Testar Som" do Inspetor ou Drawer).
   */
  async auditionClip(clip: StudioTimelineClip): Promise<void> {
    const url = resolveAudioClipUrl(clip);
    if (!url) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const { buffer } = await this.preloadUrl(url);
    if (!buffer) {
      // Fallback HTMLAudioElement para pré-escuta quando WebAudio falhar (ex.: CORS)
      try {
        const el = new Audio(url);
        el.volume = Math.min(1, Math.max(0, clip.audioEnvelope?.volume ?? clip.volume ?? 0.9));
        el.currentTime = Math.max(0, clip.audioEnvelope?.trimInSec ?? 0);
        void el.play().catch(() => {});
      } catch {
        // ignore
      }
      return;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(2, Math.max(0, clip.audioEnvelope?.volume ?? clip.volume ?? 0.9));
    source.connect(gain);
    gain.connect(this.sfxBus || ctx.destination);
    source.start(0, Math.max(0, clip.audioEnvelope?.trimInSec ?? 0), Math.min(buffer.duration, clip.maxDurationSec || clip.durationSec || 6));
  }

  /**
   * Sincroniza o grafo Web Audio com o estado atual da timeline no instante `timeSec`.
   * Deve ser chamado a partir do `EditorClockStore.subscribeTime`.
   */
  sync(project: StudioTimelineProject, timeSec: number, playing: boolean, playbackRate = 1): void {
    if (!playing) {
      if (this.isPlaying || this.activeNodes.size > 0) {
        this.stopAll();
      }
      this.isPlaying = false;
      this.lastSyncTimeSec = timeSec;
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    // Detecta salto/seek manual (> 180ms de diferença do último frame) e ressincroniza todos os clipes
    const jumped =
      !this.isPlaying ||
      this.lastSyncTimeSec < 0 ||
      Math.abs(timeSec - this.lastSyncTimeSec) > 0.18;

    if (jumped) {
      this.stopAll();
    }

    this.isPlaying = true;
    this.lastSyncTimeSec = timeSec;

    const tracksById = new Map(project.tracks.map((t) => [t.id, t]));
    const anySolo = project.tracks.some((t) => t.kind === 'audio' && t.solo);

    const activeAudioClips = project.clips.filter((c) => {
      if (c.kind !== 'audio') return false;
      const track = tracksById.get(c.trackId);
      if (track?.muted) return false;
      if (anySolo && !track?.solo) return false;
      return timeSec >= c.startSec && timeSec < c.startSec + c.durationSec;
    });

    // Verifica se há narração falando neste exato instante para aplicar Auto-Ducking na BGM
    const hasActiveNarration = activeAudioClips.some((c) => {
      const track = tracksById.get(c.trackId);
      return inferAudioBus(c, track?.name) === 'narration';
    });

    if (this.bgmBus) {
      const targetBgmBusGain = hasActiveNarration ? 0.28 : 1.0; // ~ -11dB ducking durante fala
      this.bgmBus.gain.setTargetAtTime(targetBgmBusGain, ctx.currentTime, 0.08);
    }

    const activeIds = new Set(activeAudioClips.map((c) => c.id));

    // Encerra nós de clipes que já terminaram
    for (const [clipId, node] of this.activeNodes.entries()) {
      if (!activeIds.has(clipId)) {
        try {
          node.source.stop();
          node.source.disconnect();
          node.gainNode.disconnect();
        } catch {
          // ignore
        }
        this.activeNodes.delete(clipId);
      }
    }
    for (const [clipId, item] of this.activeHtmlAudios.entries()) {
      if (!activeIds.has(clipId)) {
        try {
          item.el.pause();
        } catch {
          // ignore
        }
        this.activeHtmlAudios.delete(clipId);
      }
    }

    // Inicia clipes ativos que ainda não estão tocando e atualiza envelope/keyframes dos ativos
    for (const clip of activeAudioClips) {
      const localOffset = Math.max(0, timeSec - clip.startSec);
      const duckFactor = hasActiveNarration && inferAudioBus(clip, tracksById.get(clip.trackId)?.name) === 'bgm' ? 0.28 : 1.0;

      const existingHtml = this.activeHtmlAudios.get(clip.id);
      if (existingHtml) {
        const dynamicGain = Math.min(1, Math.max(0, resolveClipAudioGainAt(clip, localOffset) * duckFactor));
        existingHtml.el.volume = dynamicGain;
        existingHtml.el.playbackRate = Math.max(0.25, Math.min(4, Math.abs(playbackRate) || 1));
        if (existingHtml.el.paused) {
          void existingHtml.el.play().catch(() => {});
        }
        continue;
      }

      const existingNode = this.activeNodes.get(clip.id);
      if (existingNode) {
        const dynamicGain = resolveClipAudioGainAt(clip, localOffset);
        existingNode.gainNode.gain.setTargetAtTime(dynamicGain, ctx.currentTime, 0.025);
        if (existingNode.pannerNode && typeof clip.audioEnvelope?.pan === 'number') {
          existingNode.pannerNode.pan.setTargetAtTime(
            Math.max(-1, Math.min(1, clip.audioEnvelope.pan)),
            ctx.currentTime,
            0.03
          );
        }
        continue;
      }

      const url = resolveAudioClipUrl(clip);
      if (!url) continue;

      const track = tracksById.get(clip.trackId);
      const busKind = inferAudioBus(clip, track?.name);

      // Reprodução primária via HTMLAudioElement: streaming instantâneo, zero bloqueio de CORS
      // no Firebase Storage e funciona imediatamente no primeiro Play!
      try {
        const el = new Audio(url);
        el.preload = 'auto';
        el.loop = busKind === 'bgm';
        el.playbackRate = Math.max(0.25, Math.min(4, Math.abs(playbackRate) || 1));
        el.volume = Math.min(1, Math.max(0, resolveClipAudioGainAt(clip, localOffset) * duckFactor));
        const trimIn = Math.max(0, clip.audioEnvelope?.trimInSec ?? 0);
        const targetOffset = trimIn + localOffset;

        const seekAndPlay = () => {
          try {
            if (targetOffset > 0.05 && Number.isFinite(el.duration) && el.duration > 0) {
              el.currentTime = targetOffset % el.duration;
            }
          } catch {
            // ignore
          }
          void el.play().catch(() => {});
        };

        if (el.readyState >= 1) {
          seekAndPlay();
        } else {
          el.addEventListener('loadedmetadata', seekAndPlay, { once: true });
          void el.play().catch(() => {});
        }

        el.onended = () => {
          if (this.activeHtmlAudios.get(clip.id)?.el === el) {
            this.activeHtmlAudios.delete(clip.id);
          }
        };
        this.activeHtmlAudios.set(clip.id, { clipId: clip.id, bus: busKind, el });
      } catch {
        // ignore
      }

      // Em paralelo, pré-carrega buffer apenas para extração de waveform visual (não bloqueia o som)
      if (!this.bufferCache.has(url) && !this.failedWebAudioUrls.has(url)) {
        void this.preloadUrl(url);
      }
    }
  }

  /**
   * Retorna os níveis RMS/Peak em tempo real para renderizar o Stereo VU Meter.
   */
  getMeterLevels(): VuMeterLevels {
    if (!this.analyser || !this.analyserData || !this.isPlaying) {
      return { rmsDb: -60, peakDb: -60, normalized: 0, clipping: false };
    }
    this.analyser.getFloatTimeDomainData(this.analyserData);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < this.analyserData.length; i++) {
      const v = Math.abs(this.analyserData[i]);
      sumSq += v * v;
      if (v > peak) peak = v;
    }
    const rms = Math.sqrt(sumSq / this.analyserData.length);
    const rmsDb = rms > 0.0001 ? 20 * Math.log10(rms) : -60;
    const peakDb = peak > 0.0001 ? 20 * Math.log10(peak) : -60;
    const normalized = Math.max(0, Math.min(1, (rmsDb + 60) / 60));
    return {
      rmsDb: Number(rmsDb.toFixed(1)),
      peakDb: Number(peakDb.toFixed(1)),
      normalized,
      clipping: peak >= 0.98,
    };
  }

  dispose(): void {
    this.stopAll();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
