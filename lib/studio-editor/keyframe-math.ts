import {
  DEFAULT_LAYER_TRANSFORM,
  type EasingCurveId,
  type KeyframePoint,
  type KeyframeProperty,
  type LayerTransform,
  type StudioTimelineClip,
} from '@/types/studio-timeline';

/**
 * Motor Matemático Determinístico de Easing e Keyframes (v13.0)
 * Compartilhado entre a prévia em 60fps do navegador e o render-worker (/stage-render).
 */
export function applyEasing(t: number, curve: EasingCurveId = 'linear'): number {
  const x = Math.min(1, Math.max(0, t));
  switch (curve) {
    case 'ease-out':
    case 'power2-out':
      return 1 - (1 - x) * (1 - x);
    case 'ease-in-out':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'expo-out':
      return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
    case 'back-out': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'spring': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'linear':
    default:
      return x;
  }
}

/**
 * Avalia o valor interpolado de uma trilha de keyframes em um offsetSec relativo ao início do clipe.
 */
export function evaluateKeyframeTrack(
  points: KeyframePoint[] | undefined,
  localTimeSec: number,
  fallbackValue: number
): number {
  if (!points || points.length === 0) return fallbackValue;
  if (points.length === 1) return points[0].value;

  const sorted = [...points].sort((a, b) => a.offsetSec - b.offsetSec);
  if (localTimeSec <= sorted[0].offsetSec) return sorted[0].value;
  const last = sorted[sorted.length - 1];
  if (localTimeSec >= last.offsetSec) return last.value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localTimeSec >= a.offsetSec && localTimeSec <= b.offsetSec) {
      const span = Math.max(0.0001, b.offsetSec - a.offsetSec);
      const rawT = (localTimeSec - a.offsetSec) / span;
      const easedT = applyEasing(rawT, b.easing || a.easing || 'ease-out');
      return a.value + (b.value - a.value) * easedT;
    }
  }

  return fallbackValue;
}

/**
 * Resolve o LayerTransform completo de um clipe no instante localTimeSec (relativo a clip.startSec).
 */
export function resolveClipTransformAt(
  clip: StudioTimelineClip,
  localTimeSec: number
): LayerTransform {
  const base: LayerTransform = {
    ...DEFAULT_LAYER_TRANSFORM,
    ...(clip.transform || {}),
  };
  const kf = clip.keyframes;
  if (!kf) return base;

  const resolved: LayerTransform = {
    ...base,
    x: evaluateKeyframeTrack(kf.x, localTimeSec, base.x),
    y: evaluateKeyframeTrack(kf.y, localTimeSec, base.y),
    scaleX: evaluateKeyframeTrack(kf.scaleX, localTimeSec, base.scaleX),
    scaleY: evaluateKeyframeTrack(kf.scaleY, localTimeSec, base.scaleY),
    rotationDeg: evaluateKeyframeTrack(kf.rotationDeg, localTimeSec, base.rotationDeg),
    opacity: Math.min(1, Math.max(0, evaluateKeyframeTrack(kf.opacity, localTimeSec, base.opacity))),
  };

  if (base.camera3d || kf.cameraYaw || kf.cameraPitch || kf.cameraDistance) {
    const cam = base.camera3d || { orbitYawDeg: 0, orbitPitchDeg: 10, distance: 4.5, fov: 45 };
    resolved.camera3d = {
      orbitYawDeg: evaluateKeyframeTrack(kf.cameraYaw, localTimeSec, cam.orbitYawDeg),
      orbitPitchDeg: evaluateKeyframeTrack(kf.cameraPitch, localTimeSec, cam.orbitPitchDeg),
      distance: evaluateKeyframeTrack(kf.cameraDistance, localTimeSec, cam.distance),
      fov: cam.fov,
    };
  }

  return resolved;
}

/**
 * Resolve o ganho de áudio (0..2) de um clipe no instante localTimeSec considerando keyframes e fade in/out.
 */
export function resolveClipAudioGainAt(
  clip: StudioTimelineClip,
  localTimeSec: number
): number {
  const env = clip.audioEnvelope;
  const baseVol = env?.volume ?? clip.volume ?? 1;
  let gain = evaluateKeyframeTrack(clip.keyframes?.volume, localTimeSec, baseVol);

  const fadeIn = Math.max(0, env?.fadeInSec ?? 0);
  const fadeOut = Math.max(0, env?.fadeOutSec ?? 0);
  const dur = Math.max(0.05, clip.durationSec);

  if (fadeIn > 0 && localTimeSec < fadeIn) {
    gain *= Math.max(0, Math.min(1, localTimeSec / fadeIn));
  }
  if (fadeOut > 0 && localTimeSec > dur - fadeOut) {
    gain *= Math.max(0, Math.min(1, (dur - localTimeSec) / fadeOut));
  }

  return Math.max(0, Math.min(2, gain));
}

/**
 * Insere ou atualiza um keyframe em uma propriedade do clipe (com tolerância de 35ms para sobreescrever).
 */
export function upsertClipKeyframe(
  clip: StudioTimelineClip,
  property: KeyframeProperty,
  offsetSec: number,
  value: number,
  easing: EasingCurveId = 'ease-out'
): StudioTimelineClip {
  const clampedOffset = Math.max(0, Math.min(clip.durationSec, Number(offsetSec.toFixed(3))));
  const existing = [...(clip.keyframes?.[property] || [])];
  const nearIdx = existing.findIndex((p) => Math.abs(p.offsetSec - clampedOffset) <= 0.035);

  if (nearIdx >= 0) {
    existing[nearIdx] = { ...existing[nearIdx], offsetSec: clampedOffset, value, easing };
  } else {
    existing.push({
      id: `kf_${property}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      offsetSec: clampedOffset,
      value,
      easing,
    });
  }

  existing.sort((a, b) => a.offsetSec - b.offsetSec);
  return {
    ...clip,
    keyframes: {
      ...(clip.keyframes || {}),
      [property]: existing,
    },
  };
}
