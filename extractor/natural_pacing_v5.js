// Visual Studio v5.0 — Calibração de Duração Natural por Efeito (2.6s a 6.5s)
// Elimina o congelamento morto em efeitos rápidos e a correria em efeitos multi-etapas,
// mantendo sincronia matemática 1:1 entre GSAP, Timeline Layers e SFX Cues.

const NATURAL_DURATION_MAP = {
  // Rápidos / Impacto / Transição (2.6s - 3.4s)
  'reject-stamp': 2.6,
  'ig-08-zoom-through-cut': 2.8,
  'split-headline': 2.8,
  'tape-label': 2.8,
  'ig-07-headline-wall': 3.0,
  'swipe': 3.0,
  'tap': 3.0,
  'led-sign': 3.0,
  'cover-star': 3.0,
  'ig-03-frame-break': 3.2,
  'ig-04-digital-zoom': 3.2,
  'ig-12-doodle-boil': 3.2,
  'ig-15-follow-cta-pill': 3.2,
  'locked-on': 3.2,
  'huge-strike': 3.4,

  // Ritmo Médio / Editorial (3.8s - 4.5s)
  'spotlight': 3.8,
  'ig-11-paper-cut': 3.8,
  'backdrop-word': 4.0,
  'rabbit-hole': 4.0,
  'phone-fan': 4.0,
  'glass-widgets': 4.0,
  'moody': 4.2,
  'ig-13-glass-type': 4.2,
  'comment-box': 4.2,
  'lineup': 4.2,
  'ig-14-number-cards-flip': 4.2,
  'metric-ring-burst': 4.2,
  'countdown-urgency': 4.2,
  'ig-05-phone-mockup': 4.5,
  'map-route-pin': 4.5,

  // Ricos / Multi-Etapas / Dados / UI (5.6s - 6.5s)
  'orbit': 5.6,
  'todo': 5.6,
  'place-in-grid': 5.6,
  'ig-01-orbit': 5.8,
  'ig-10-pull-back-reveal': 5.8,
  'daily-30min-routine-dial': 5.8,
  'pix-split-flow-pipeline': 5.8,
  'six-channel-radar-hub': 5.8,
  'growth-chart-confetti': 5.8,
  'search-bar-typing': 5.8,
  'ig-06-checklist': 6.0,
  'ig-09-chart-grow': 6.0,
  'live-notification-stack': 6.0,
  'chat-bubble-dialogue': 6.0,
  'ig-02-ui-world': 6.5,
};

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Aplica a duração natural ao efeito:
 * - Se `naturalDur > oldDur` (efeito rico/multi-etapas): desacelera proporcionalmente
 *   os tempos via `stretch = naturalDur / oldDur` em GSAP (`tl.timeScale`), timelineLayers e sfxCues.
 * - Se `naturalDur < oldDur` (efeito curto/impacto): corta o tempo morto congelado no final
 *   e injeta micro-respiro de câmera contínuo até `naturalDur`.
 */
function applyNaturalPacing(fx) {
  const naturalDur = NATURAL_DURATION_MAP[fx.id] || fx.durationSec || 4.0;
  const oldDur = Number(fx.durationSec || 5);
  const stretch = naturalDur > oldDur ? Number((naturalDur / oldDur).toFixed(4)) : 1;

  const updatedLayers = (fx.timelineLayers || []).map((l) => {
    const rawStart = Number(l.startSec || 0) * stretch;
    const rawEnd = l.endSec >= oldDur - 0.15 ? naturalDur : Number(l.endSec || naturalDur) * stretch;
    const startSec = round2(Math.min(rawStart, naturalDur - 0.15));
    const endSec = round2(Math.min(naturalDur, Math.max(startSec + 0.15, rawEnd)));
    return { ...l, startSec, endSec };
  });

  const updatedCues = (fx.audio?.sfxCues || []).map((c) => {
    const rawOffset = Number(c.offsetSec || 0) * stretch;
    const offsetSec = round2(Math.min(naturalDur - 0.12, Math.max(0, rawOffset)));
    const nextCue = { ...c, offsetSec };
    if (c.maxDurationSec) {
      nextCue.maxDurationSec = round2(Number(c.maxDurationSec) * stretch);
    }
    return nextCue;
  });

  // Limpa/envolve em sub-timeline quando stretch > 1 para que TANTO loop quanto tl.time(t) (FX_SEEK)
  // respeitem a desaceleração exata no milissegundo em sincronia 1:1 com timelineLayers e sfxCues!
  let gsapCode = String(fx.gsapTimeline || '').trim();
  const breathTween = `tl.to('.fx-bg-media',{scale:1.06,duration:${naturalDur},ease:'none'},0);`;
  if (stretch > 1.01) {
    const innerCode = gsapCode.replace(/\btl\./g, '__sub.');
    gsapCode = `var __sub=gsap.timeline();${innerCode}__sub.timeScale(${(1 / stretch).toFixed(4)});tl.add(__sub,0);${breathTween}`;
  } else if (!gsapCode.includes("'.fx-bg-media'")) {
    gsapCode = `${gsapCode}${breathTween}`;
  }

  return {
    ...fx,
    durationSec: naturalDur,
    pacingTier: naturalDur <= 3.4 ? 'fast-punch' : naturalDur <= 4.6 ? 'medium-editorial' : 'rich-multi-step',
    timelineLayers: updatedLayers,
    audio: {
      ...fx.audio,
      sfxCues: updatedCues,
    },
    gsapTimeline: gsapCode,
  };
}

module.exports = { NATURAL_DURATION_MAP, applyNaturalPacing };
