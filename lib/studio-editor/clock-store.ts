/**
 * EditorClockStore (v13.0) — Clock de Playback 60fps Desacoplado do React.
 *
 * Evita re-render storms na árvore da timeline durante o playback:
 * - Listeners de alta frequência (`subscribeTime`) recebem o tempo via RAF para mover
 *   a agulha do playhead via `transform: translate3d(...)`, atualizar o timecode DOM
 *   e sincronizar runtimes 2D/2.5D/3D/Áudio.
 * - Listeners de estado (`subscribeState`) só disparam quando muda play/pause, taxa,
 *   loop In/Out, duração ou seek explícito.
 */

export interface EditorClockState {
  isPlaying: boolean;
  durationSec: number;
  fps: number;
  playbackRate: number;
  loopEnabled: boolean;
  loopInSec: number | null;
  loopOutSec: number | null;
  isScrubbing: boolean;
}

type TimeListener = (timeSec: number, isPlaying: boolean) => void;
type StateListener = (state: EditorClockState) => void;

export class EditorClockStore {
  private currentTimeSec = 0;
  private state: EditorClockState;
  private rafId: number | null = null;
  private lastFrameMs: number | null = null;
  private timeListeners = new Set<TimeListener>();
  private stateListeners = new Set<StateListener>();

  constructor(initial?: Partial<EditorClockState>) {
    this.state = {
      isPlaying: false,
      durationSec: Math.max(1, initial?.durationSec ?? 30),
      fps: initial?.fps ?? 30,
      playbackRate: initial?.playbackRate ?? 1,
      loopEnabled: initial?.loopEnabled ?? true,
      loopInSec: initial?.loopInSec ?? null,
      loopOutSec: initial?.loopOutSec ?? null,
      isScrubbing: false,
    };
  }

  getTime(): number {
    return this.currentTimeSec;
  }

  getState(): EditorClockState {
    return this.state;
  }

  subscribeTime(listener: TimeListener): () => void {
    this.timeListeners.add(listener);
    return () => {
      this.timeListeners.delete(listener);
    };
  }

  subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private emitTime() {
    for (const fn of this.timeListeners) {
      fn(this.currentTimeSec, this.state.isPlaying);
    }
  }

  private emitState() {
    const snap = { ...this.state };
    for (const fn of this.stateListeners) {
      fn(snap);
    }
  }

  setDuration(durationSec: number) {
    const safe = Math.max(1, Number(durationSec) || 1);
    if (safe === this.state.durationSec) return;
    this.state = { ...this.state, durationSec: safe };
    if (this.currentTimeSec > safe) {
      this.currentTimeSec = safe;
      this.emitTime();
    }
    this.emitState();
  }

  setFps(fps: number) {
    const safe = Math.max(12, Math.min(120, Math.round(fps || 30)));
    if (safe === this.state.fps) return;
    this.state = { ...this.state, fps: safe };
    this.emitState();
  }

  setPlaybackRate(rate: number) {
    const clamped = Math.max(-4, Math.min(4, rate || 1));
    if (clamped === this.state.playbackRate) return;
    this.state = { ...this.state, playbackRate: clamped };
    this.emitState();
  }

  setLoopRange(inSec: number | null, outSec: number | null) {
    this.state = {
      ...this.state,
      loopInSec: inSec !== null ? Math.max(0, Math.min(this.state.durationSec, inSec)) : null,
      loopOutSec: outSec !== null ? Math.max(0, Math.min(this.state.durationSec, outSec)) : null,
    };
    this.emitState();
  }

  setLoopEnabled(enabled: boolean) {
    if (enabled === this.state.loopEnabled) return;
    this.state = { ...this.state, loopEnabled: enabled };
    this.emitState();
  }

  setScrubbing(scrubbing: boolean) {
    if (scrubbing === this.state.isScrubbing) return;
    this.state = { ...this.state, isScrubbing: scrubbing };
    this.emitState();
  }

  seek(timeSec: number) {
    const clamped = Math.max(0, Math.min(this.state.durationSec, Number(timeSec) || 0));
    this.currentTimeSec = clamped;
    this.lastFrameMs = typeof performance !== 'undefined' ? performance.now() : null;
    this.emitTime();
  }

  stepFrames(deltaFrames: number) {
    this.pause();
    const frameDur = 1 / Math.max(1, this.state.fps);
    this.seek(this.currentTimeSec + deltaFrames * frameDur);
  }

  play() {
    if (this.state.isPlaying) return;
    if (this.currentTimeSec >= this.state.durationSec - 0.01 && this.state.playbackRate > 0) {
      this.currentTimeSec = this.state.loopInSec ?? 0;
    }
    this.state = { ...this.state, isPlaying: true };
    this.lastFrameMs = typeof performance !== 'undefined' ? performance.now() : null;
    this.emitState();
    this.emitTime();
    this.scheduleTick();
  }

  pause() {
    if (!this.state.isPlaying) return;
    this.state = { ...this.state, isPlaying: false };
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastFrameMs = null;
    this.emitState();
    this.emitTime();
  }

  togglePlay() {
    if (this.state.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  private scheduleTick() {
    if (typeof requestAnimationFrame === 'undefined') return;
    this.rafId = requestAnimationFrame((nowMs) => {
      if (!this.state.isPlaying) return;
      const prevMs = this.lastFrameMs ?? nowMs;
      this.lastFrameMs = nowMs;
      const dtSec = Math.min(0.1, Math.max(0, (nowMs - prevMs) / 1000)) * this.state.playbackRate;

      const minBound = this.state.loopInSec ?? 0;
      const maxBound =
        this.state.loopOutSec !== null && this.state.loopOutSec > minBound + 0.1
          ? this.state.loopOutSec
          : this.state.durationSec;

      let next = this.currentTimeSec + dtSec;

      if (dtSec >= 0 && next >= maxBound) {
        if (this.state.loopEnabled) {
          next = minBound;
        } else {
          this.currentTimeSec = maxBound;
          this.emitTime();
          this.pause();
          return;
        }
      } else if (dtSec < 0 && next <= minBound) {
        if (this.state.loopEnabled) {
          next = maxBound;
        } else {
          this.currentTimeSec = minBound;
          this.emitTime();
          this.pause();
          return;
        }
      }

      this.currentTimeSec = next;
      this.emitTime();
      this.scheduleTick();
    });
  }

  dispose() {
    this.pause();
    this.timeListeners.clear();
    this.stateListeners.clear();
  }
}

/**
 * Formata segundos em timecode SMPTE profissional (00:MM:SS:FF).
 */
export function formatSmpteTimecode(timeSec: number, fps = 30): string {
  const safe = Math.max(0, Number(timeSec) || 0);
  const totalFrames = Math.floor(safe * fps);
  const frames = totalFrames % fps;
  const totalSeconds = Math.floor(totalFrames / fps);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(frames)}`;
}
