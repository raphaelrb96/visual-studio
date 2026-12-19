import type React from 'react';

/**
 * Visual Studio v12.0 — Motor Cinematográfico de Transições & Vocabulário de Motion Craft
 *
 * Consolida os 12 fundamentos de direção de movimento profissional:
 * - Movimento: Easing (expo/quart/back, zero linear), Motion Blur direcional, Pull Back, Parallax
 * - Transições entre cenas: Whip Push (Up/Left/Right), Diagonal Wipe, Match Cut (Iris),
 *   Track Matte (Janela Tipográfica), Glitch Slice, Pull Back Morph, Zoom Through, Blur Dissolve
 * - Textos: Mask Reveal (sobe de trás de uma linha), Split Text (palavra no ritmo da voz)
 * - Acabamento: Film Grain tátil, Glow focal direcional e Som (SFX sincronizado ao movimento)
 */

export type SceneTransitionId =
  | 'whip-up'
  | 'whip-left'
  | 'whip-right'
  | 'diagonal-wipe'
  | 'match-cut-iris'
  | 'track-matte-zoom'
  | 'glitch-slice'
  | 'pull-back-morph'
  | 'zoom-through'
  | 'blur-dissolve'
  | 'paper-peel'
  | 'evidence-flash'
  | 'ink-bloom'
  | 'board-whip'
  | 'crt-shutoff'
  | 'panel-split'
  | 'cut';

export interface SceneTransitionSpec {
  id: SceneTransitionId;
  name: string;
  shortLabel: string;
  category: 'momentum' | 'geometric' | 'editorial' | 'impact' | 'physical';
  description: string;
  motionTerm: string;
  defaultDurationSec: number;
  sfxRole: 'whoosh' | 'swipe' | 'impact' | 'confirm' | 'pop' | 'paper' | 'camera';
  recommendedActs: string[];
  usesDirectionalBlur: 'vertical' | 'horizontal' | 'radial' | 'none';
}

export interface SceneMotionPolish {
  grain?: boolean;
  glow?: boolean;
  directionalBlur?: boolean;
  exitMomentum?: boolean;
}

export const SCENE_TRANSITIONS: Record<SceneTransitionId, SceneTransitionSpec> = {
  'whip-up': {
    id: 'whip-up',
    name: 'Whip Up · Chicote Vertical com Motion Blur',
    shortLabel: 'Whip Up',
    category: 'momentum',
    description:
      'Cena anterior e próxima se movem juntas na vertical com curva expo.inOut e motion blur direcional no pico de velocidade.',
    motionTerm: 'whip-up + easing + motion blur vertical',
    defaultDurationSec: 0.46,
    sfxRole: 'whoosh',
    recommendedActs: ['hook', 'tension', 'demo', 'cta'],
    usesDirectionalBlur: 'vertical',
  },
  'whip-left': {
    id: 'whip-left',
    name: 'Whip Left · Empurrão Horizontal Rápido',
    shortLabel: 'Whip Left',
    category: 'momentum',
    description:
      'Empurrão lateral de alta energia com borrão de movimento horizontal, ideal para progressões, listas e etapas.',
    motionTerm: 'whip-left + motion blur horizontal',
    defaultDurationSec: 0.44,
    sfxRole: 'swipe',
    recommendedActs: ['demo', 'proof', 'tension'],
    usesDirectionalBlur: 'horizontal',
  },
  'whip-right': {
    id: 'whip-right',
    name: 'Whip Right · Retorno Horizontal Dinâmico',
    shortLabel: 'Whip Right',
    category: 'momentum',
    description:
      'Deslize lateral reverso com borrão direcional para contrapontos, comparações e viradas narrativas.',
    motionTerm: 'whip-right + motion blur horizontal',
    defaultDurationSec: 0.44,
    sfxRole: 'swipe',
    recommendedActs: ['tension', 'proof'],
    usesDirectionalBlur: 'horizontal',
  },
  'diagonal-wipe': {
    id: 'diagonal-wipe',
    name: 'Wipe Diagonal · Varredura com Feixe de Luz',
    shortLabel: 'Diagonal Wipe',
    category: 'geometric',
    description:
      'Uma cena entra varrendo a outra num corte diagonal limpo de 14° com fio luminoso especular na borda.',
    motionTerm: 'wipe diagonal (14°)',
    defaultDurationSec: 0.50,
    sfxRole: 'swipe',
    recommendedActs: ['demo', 'proof', 'climax'],
    usesDirectionalBlur: 'none',
  },
  'match-cut-iris': {
    id: 'match-cut-iris',
    name: 'Match Cut · Forma que Fecha e Abre',
    shortLabel: 'Match Cut',
    category: 'geometric',
    description:
      'Um ponto focal circular fecha a cena anterior e expande imediatamente revelando a nova composição em continuidade.',
    motionTerm: 'match cut (continuidade de forma)',
    defaultDurationSec: 0.54,
    sfxRole: 'whoosh',
    recommendedActs: ['hook', 'demo', 'climax', 'cta'],
    usesDirectionalBlur: 'none',
  },
  'track-matte-zoom': {
    id: 'track-matte-zoom',
    name: 'Track Matte · Janela Tipográfica com Zoom',
    shortLabel: 'Track Matte',
    category: 'impact',
    description:
      'A palavra-chave vira uma janela recortada onde a próxima cena já aparece por dentro antes de mergulhar em tela cheia.',
    motionTerm: 'track matte (palavra-janela)',
    defaultDurationSec: 0.62,
    sfxRole: 'impact',
    recommendedActs: ['hook', 'climax', 'cta'],
    usesDirectionalBlur: 'radial',
  },
  'glitch-slice': {
    id: 'glitch-slice',
    name: 'Glitch Slice · Falha Proposital de Virada',
    shortLabel: 'Glitch Slice',
    category: 'impact',
    description:
      'Fatias horizontais deslocadas com flash cromático sutil avisam deliberadamente uma quebra de padrão ou mudança de assunto.',
    motionTerm: 'glitch (falha proposital)',
    defaultDurationSec: 0.40,
    sfxRole: 'impact',
    recommendedActs: ['tension', 'climax'],
    usesDirectionalBlur: 'horizontal',
  },
  'pull-back-morph': {
    id: 'pull-back-morph',
    name: 'Pull Back · Câmera Recua do Detalhe ao Todo',
    shortLabel: 'Pull Back',
    category: 'editorial',
    description:
      'A nova cena começa fechada no detalhe macro e recua suavemente em expo.out até revelar toda a composição.',
    motionTerm: 'pull back + easing expo.out',
    defaultDurationSec: 0.56,
    sfxRole: 'whoosh',
    recommendedActs: ['hook', 'demo', 'proof', 'cta'],
    usesDirectionalBlur: 'radial',
  },
  'zoom-through': {
    id: 'zoom-through',
    name: 'Zoom Through · Mergulho de Lente',
    shortLabel: 'Zoom Through',
    category: 'momentum',
    description:
      'A câmera avança através da cena anterior com blur radial e aterrissa na próxima cena com desaceleração elástica.',
    motionTerm: 'zoom through + radial blur',
    defaultDurationSec: 0.48,
    sfxRole: 'whoosh',
    recommendedActs: ['demo', 'climax'],
    usesDirectionalBlur: 'radial',
  },
  'blur-dissolve': {
    id: 'blur-dissolve',
    name: 'Focus Pull · Dissolução de Foco Cinematográfica',
    shortLabel: 'Focus Pull',
    category: 'editorial',
    description:
      'Transição suave de lente (desfoque óptico breve no ponto médio sem queda cinza), perfeita para documentários e histórias.',
    motionTerm: 'focus pull + smooth dissolve',
    defaultDurationSec: 0.52,
    sfxRole: 'whoosh',
    recommendedActs: ['demo', 'proof', 'cta'],
    usesDirectionalBlur: 'radial',
  },
  'paper-peel': {
    id: 'paper-peel',
    name: 'Paper Peel · Folha Descolando em Cilindro',
    shortLabel: 'Paper Peel',
    category: 'physical',
    description:
      'A cena atual enrola e descola da direita para a esquerda como papel prensado em cilindro com sombra projetada e verso iluminado.',
    motionTerm: 'paper peel (cilindro físico + sombra)',
    defaultDurationSec: 0.62,
    sfxRole: 'paper',
    recommendedActs: ['demo', 'proof', 'climax', 'cta'],
    usesDirectionalBlur: 'none',
  },
  'evidence-flash': {
    id: 'evidence-flash',
    name: 'Evidence Flash · Flash de Arquivo & Obturador',
    shortLabel: 'Evidence Flash',
    category: 'impact',
    description:
      'Flash branco ultra-breve de 3 quadros com corte seco tátil estilo dossiê de investigação visual e som de câmera.',
    motionTerm: 'evidence flash (3-frame locker cut)',
    defaultDurationSec: 0.34,
    sfxRole: 'camera',
    recommendedActs: ['hook', 'tension', 'proof'],
    usesDirectionalBlur: 'none',
  },
  'ink-bloom': {
    id: 'ink-bloom',
    name: 'Ink Bloom · Expansão Orgânica de Tinta',
    shortLabel: 'Ink Bloom',
    category: 'physical',
    description:
      'Gota orgânica de tinta expande do centro com bordas fluidas de papel absorvente revelando a próxima composição.',
    motionTerm: 'ink bloom (máscara orgânica)',
    defaultDurationSec: 0.58,
    sfxRole: 'whoosh',
    recommendedActs: ['demo', 'climax', 'cta'],
    usesDirectionalBlur: 'none',
  },
  'board-whip': {
    id: 'board-whip',
    name: 'Board Whip · Pan Contínuo de Quadro Branco',
    shortLabel: 'Board Whip',
    category: 'physical',
    description:
      'Câmera chicoteia sobre um quadro contínuo com micro-inclinação orgânica e motion blur horizontal, unindo ideias no mesmo espaço.',
    motionTerm: 'board whip (pan espacial contínuo)',
    defaultDurationSec: 0.48,
    sfxRole: 'swipe',
    recommendedActs: ['demo', 'proof', 'tension'],
    usesDirectionalBlur: 'horizontal',
  },
  'crt-shutoff': {
    id: 'crt-shutoff',
    name: 'CRT Shutoff · Colapso de Tubo Fosforescente',
    shortLabel: 'CRT Shutoff',
    category: 'physical',
    description:
      'A tela colapsa verticalmente numa linha fosforescente brilhante e reabre instantaneamente na cena seguinte com pulso retro-tech.',
    motionTerm: 'crt shutoff (colapso de tubo)',
    defaultDurationSec: 0.44,
    sfxRole: 'impact',
    recommendedActs: ['tension', 'climax', 'demo'],
    usesDirectionalBlur: 'vertical',
  },
  'panel-split': {
    id: 'panel-split',
    name: 'Panel Split · Divisão de Quadros HQ / Mangá',
    shortLabel: 'Panel Split',
    category: 'geometric',
    description:
      'A tela se parte em faixas diagonais de quadrinho deslizando em sentidos opostos com filete de tinta revelando a cena B.',
    motionTerm: 'panel split (divisão de quadros)',
    defaultDurationSec: 0.50,
    sfxRole: 'swipe',
    recommendedActs: ['hook', 'tension', 'climax'],
    usesDirectionalBlur: 'none',
  },
  cut: {
    id: 'cut',
    name: 'Corte Seco · Hard Cut',
    shortLabel: 'Corte Seco',
    category: 'editorial',
    description: 'Corte seco instantâneo sem sobreposição entre cenas.',
    motionTerm: 'hard cut',
    defaultDurationSec: 0,
    sfxRole: 'pop',
    recommendedActs: [],
    usesDirectionalBlur: 'none',
  },
};

export const SCENE_TRANSITION_LIST: SceneTransitionSpec[] = Object.values(SCENE_TRANSITIONS);

export const VALID_SCENE_TRANSITION_IDS = new Set<SceneTransitionId>(
  Object.keys(SCENE_TRANSITIONS) as SceneTransitionId[]
);

export function normalizeSceneTransitionId(raw?: string | null): SceneTransitionId | null {
  if (!raw) return null;
  const clean = String(raw).trim().toLowerCase();
  if (VALID_SCENE_TRANSITION_IDS.has(clean as SceneTransitionId)) {
    return clean as SceneTransitionId;
  }
  if (clean.includes('peel') || clean.includes('paper') || clean.includes('curl') || clean.includes('page')) return 'paper-peel';
  if (clean.includes('evidence') || clean.includes('flash') || clean.includes('shutter')) return 'evidence-flash';
  if (clean.includes('ink') || clean.includes('bloom') || clean.includes('wash')) return 'ink-bloom';
  if (clean.includes('board') || clean.includes('chalk')) return 'board-whip';
  if (clean.includes('crt') || clean.includes('shutoff') || clean.includes('tube')) return 'crt-shutoff';
  if (clean.includes('panel') || clean.includes('split') || clean.includes('manga')) return 'panel-split';
  if (clean.includes('whip') && (clean.includes('left') || clean.includes('horiz'))) return 'whip-left';
  if (clean.includes('whip') && clean.includes('right')) return 'whip-right';
  if (clean.includes('whip') || clean.includes('push') || clean.includes('slide')) return 'whip-up';
  if (clean.includes('wipe') || clean.includes('varr')) return 'diagonal-wipe';
  if (clean.includes('match') || clean.includes('iris')) return 'match-cut-iris';
  if (clean.includes('matte') || clean.includes('janela')) return 'track-matte-zoom';
  if (clean.includes('glitch') || clean.includes('falha')) return 'glitch-slice';
  if (clean.includes('pull')) return 'pull-back-morph';
  if (clean.includes('zoom')) return 'zoom-through';
  if (clean.includes('blur') || clean.includes('dissolve') || clean.includes('fade')) return 'blur-dissolve';
  if (clean === 'cut' || clean === 'none') return 'cut';
  return null;
}

// ============================================================================
// CURVAS DE EASING PROFISSIONAIS (ZERO MOVIMENTO LINEAR ROBÓTICO)
// ============================================================================

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutExpo(x: number): number {
  const t = clamp01(x);
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

export function easeInExpo(x: number): number {
  const t = clamp01(x);
  return t <= 0 ? 0 : Math.pow(2, 10 * t - 10);
}

export function easeInOutExpo(x: number): number {
  const t = clamp01(x);
  if (t === 0) return 0;
  if (t === 1) return 1;
  return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
}

export function easeInOutQuart(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

export function easeOutQuart(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 4);
}

export function easeInOutCubicSmooth(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Perfil de velocidade (0 nas pontas, pico 1.0 no centro da transição)
 * usado para controlar a intensidade do Motion Blur Direcional e brilhos de passagem.
 */
export function transitionVelocityEnvelope(progress01: number): number {
  const t = clamp01(progress01);
  return Math.pow(Math.sin(Math.PI * t), 1.65);
}

// ============================================================================
// SELETOR INTELIGENTE DE TRANSIÇÃO POR ATO, FORMATO & ANTI-REPETIÇÃO
// ============================================================================

export function pickSmartSceneTransition(params: {
  sceneIndex: number;
  act?: string;
  prevAct?: string;
  narrativeFormat?: string;
  explicitTransition?: string | null;
  prevTransition?: SceneTransitionId | null;
}): { id: SceneTransitionId; durationSec: number } {
  const explicit = normalizeSceneTransitionId(params.explicitTransition);
  if (explicit) {
    return {
      id: explicit,
      durationSec: SCENE_TRANSITIONS[explicit].defaultDurationSec,
    };
  }

  // Cena 1 abre o vídeo — sem transição de cena anterior
  if (params.sceneIndex <= 0) {
    return { id: 'cut', durationSec: 0 };
  }

  const fmt = (params.narrativeFormat || 'viral-short').toLowerCase();
  const act = (params.act || 'demo').toLowerCase();
  const prevAct = (params.prevAct || '').toLowerCase();

  let candidates: SceneTransitionId[];

  if (fmt === 'documentary' || fmt === 'short-film' || fmt === 'feature-film') {
    if (act === 'climax') {
      candidates = ['pull-back-morph', 'match-cut-iris', 'diagonal-wipe', 'blur-dissolve'];
    } else if (act === 'tension') {
      candidates = ['diagonal-wipe', 'blur-dissolve', 'whip-up', 'pull-back-morph'];
    } else {
      candidates = ['blur-dissolve', 'pull-back-morph', 'match-cut-iris', 'diagonal-wipe'];
    }
  } else if (fmt === 'cartoon-story') {
    if (act === 'climax' || act === 'cta') {
      candidates = ['match-cut-iris', 'whip-up', 'pull-back-morph', 'diagonal-wipe'];
    } else {
      candidates = ['whip-left', 'match-cut-iris', 'diagonal-wipe', 'whip-up'];
    }
  } else {
    // Viral Short / Explainer / Motion Graphics de alta retenção
    if (prevAct === 'hook' && act === 'tension') {
      candidates = ['whip-up', 'glitch-slice', 'track-matte-zoom', 'diagonal-wipe'];
    } else if (act === 'tension') {
      candidates = ['glitch-slice', 'whip-up', 'diagonal-wipe', 'whip-left'];
    } else if (act === 'demo') {
      candidates = ['whip-left', 'diagonal-wipe', 'pull-back-morph', 'whip-up'];
    } else if (act === 'proof') {
      candidates = ['match-cut-iris', 'diagonal-wipe', 'whip-left', 'pull-back-morph'];
    } else if (act === 'climax') {
      candidates = ['track-matte-zoom', 'zoom-through', 'glitch-slice', 'match-cut-iris'];
    } else if (act === 'cta') {
      candidates = ['whip-up', 'match-cut-iris', 'pull-back-morph', 'track-matte-zoom'];
    } else {
      candidates = ['whip-up', 'whip-left', 'diagonal-wipe', 'match-cut-iris', 'pull-back-morph'];
    }
  }

  // Rotaciona de forma determinística pelo índice da cena sem nunca repetir a transição anterior
  const startIdx = (params.sceneIndex - 1) % candidates.length;
  let chosen = candidates[startIdx];
  if (params.prevTransition && chosen === params.prevTransition) {
    chosen = candidates.find((c) => c !== params.prevTransition) || candidates[(startIdx + 1) % candidates.length];
  }

  return {
    id: chosen,
    durationSec: SCENE_TRANSITIONS[chosen].defaultDurationSec,
  };
}

// ============================================================================
// MOTOR DETERMINÍSTICO DE ESTILOS POR FRAME (PREVIEW LIVE + EXPORT MP4 1:1)
// ============================================================================

export interface ComputedTransitionFrame {
  outgoingStyle: React.CSSProperties;
  incomingStyle: React.CSSProperties;
  svgFilterDefs: string;
  overlayMarkup: string;
  directionalBlurX: number;
  directionalBlurY: number;
}

function escapeXmlText(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Calcula exatamente os estilos CSS + filtros SVG de Motion Blur Direcional + overlays
 * para um instante `progress01 ∈ [0, 1]` de qualquer uma das 10 transições profissionais.
 */
export function computeSceneTransitionFrame(params: {
  transitionId: SceneTransitionId;
  progress01: number;
  stageW: number;
  stageH: number;
  accentColor?: string;
  accentWord?: string;
  uid: string;
}): ComputedTransitionFrame {
  const { transitionId, stageW, stageH, uid } = params;
  const p = clamp01(params.progress01);
  const accent = params.accentColor || '#F97316';
  const word = (params.accentWord || 'MOTION').trim().slice(0, 12).toUpperCase();
  const vel = transitionVelocityEnvelope(p);

  const blurFilterId = `${uid}-mblur`;

  let outgoingStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    zIndex: 1,
    opacity: 1,
    willChange: 'transform, opacity, clip-path, filter',
  };
  let incomingStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    zIndex: 2,
    opacity: 1,
    willChange: 'transform, opacity, clip-path, filter',
  };
  let blurX = 0;
  let blurY = 0;
  let overlayMarkup = '';

  switch (transitionId) {
    case 'whip-up': {
      const e = easeInOutExpo(p);
      blurY = Number((vel * 16).toFixed(2));
      const scaleDip = 1 - vel * 0.045;
      const outY = -e * 100;
      const inY = (1 - e) * 100;
      const filterStr = blurY > 0.35 ? `url(#${blurFilterId})` : undefined;

      outgoingStyle = {
        ...outgoingStyle,
        transform: `translate3d(0, ${outY.toFixed(2)}%, 0) scale(${scaleDip.toFixed(4)})`,
        opacity: p > 0.94 ? Math.max(0, (1 - p) / 0.06) : 1,
        filter: filterStr,
      };
      incomingStyle = {
        ...incomingStyle,
        transform: `translate3d(0, ${inY.toFixed(2)}%, 0) scale(${scaleDip.toFixed(4)})`,
        opacity: p < 0.04 ? Math.min(1, p / 0.04) : 1,
        filter: filterStr,
      };
      // Sutil feixe luminoso na junção das duas telas durante o chicote
      const seamY = (1 - e) * stageH;
      if (vel > 0.12) {
        overlayMarkup = `<rect x="0" y="${(seamY - 10).toFixed(1)}" width="${stageW}" height="20" fill="${accent}" opacity="${(vel * 0.22).toFixed(3)}" />`;
      }
      break;
    }

    case 'whip-left':
    case 'whip-right': {
      const dir = transitionId === 'whip-left' ? -1 : 1;
      const e = easeInOutExpo(p);
      blurX = Number((vel * 20).toFixed(2));
      const scaleDip = 1 - vel * 0.04;
      const outX = dir * e * 100;
      const inX = -dir * (1 - e) * 100;
      const filterStr = blurX > 0.35 ? `url(#${blurFilterId})` : undefined;

      outgoingStyle = {
        ...outgoingStyle,
        transform: `translate3d(${outX.toFixed(2)}%, 0, 0) scale(${scaleDip.toFixed(4)})`,
        opacity: p > 0.94 ? Math.max(0, (1 - p) / 0.06) : 1,
        filter: filterStr,
      };
      incomingStyle = {
        ...incomingStyle,
        transform: `translate3d(${inX.toFixed(2)}%, 0, 0) scale(${scaleDip.toFixed(4)})`,
        opacity: p < 0.04 ? Math.min(1, p / 0.04) : 1,
        filter: filterStr,
      };
      const seamX = dir < 0 ? (1 - e) * stageW : e * stageW;
      if (vel > 0.12) {
        overlayMarkup = `<rect x="${(seamX - 8).toFixed(1)}" y="0" width="16" height="${stageH}" fill="${accent}" opacity="${(vel * 0.22).toFixed(3)}" />`;
      }
      break;
    }

    case 'diagonal-wipe': {
      const e = easeInOutQuart(p);
      const slant = 16; // 16% inclinação cinematográfica (~14°)
      const lead = -slant + e * (100 + slant * 2);
      const topX = Math.max(0, Math.min(100, lead));
      const botX = Math.max(0, Math.min(100, lead - slant));

      outgoingStyle = {
        ...outgoingStyle,
        transform: `scale(${(1 - e * 0.04).toFixed(4)}) translate3d(${(-e * 3).toFixed(2)}%, 0, 0)`,
        filter: `brightness(${(1 - e * 0.18).toFixed(3)})`,
      };
      incomingStyle = {
        ...incomingStyle,
        clipPath: `polygon(0% 0%, ${topX.toFixed(2)}% 0%, ${botX.toFixed(2)}% 100%, 0% 100%)`,
        transform: `scale(${(1.035 - e * 0.035).toFixed(4)})`,
      };
      if (p > 0.02 && p < 0.98) {
        const x1 = (lead / 100) * stageW;
        const x2 = ((lead - slant) / 100) * stageW;
        overlayMarkup = `
          <line x1="${x1.toFixed(1)}" y1="-10" x2="${x2.toFixed(1)}" y2="${stageH + 10}" stroke="${accent}" stroke-width="5" opacity="${(0.85 * Math.sin(Math.PI * p)).toFixed(3)}" />
          <line x1="${(x1 + 2).toFixed(1)}" y1="-10" x2="${(x2 + 2).toFixed(1)}" y2="${stageH + 10}" stroke="#FFFFFF" stroke-width="1.5" opacity="${(0.65 * Math.sin(Math.PI * p)).toFixed(3)}" />
        `;
      }
      break;
    }

    case 'match-cut-iris': {
      // Fase 1 (0 -> 0.36): ponto focal circular ancora no centro da cena A;
      // Fase 2 (0.36 -> 1): o círculo expande suavemente em expo.out abrindo a cena B!
      const closeP = clamp01(p / 0.36);
      const openP = clamp01((p - 0.32) / 0.68);
      const openE = easeOutExpo(openP);
      const radiusPct = openE * 135;

      outgoingStyle = {
        ...outgoingStyle,
        transform: `scale(${(1 - easeInOutCubicSmooth(p) * 0.08).toFixed(4)})`,
        opacity: p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1,
      };
      incomingStyle = {
        ...incomingStyle,
        clipPath: `circle(${radiusPct.toFixed(2)}% at 50% 50%)`,
        transform: `scale(${(1.12 - openE * 0.12).toFixed(4)})`,
        opacity: p < 0.3 ? 0 : 1,
      };

      const cx = stageW * 0.5;
      const cy = stageH * 0.5;
      const maxR = Math.hypot(stageW, stageH) * 0.52;
      const dotR =
        p < 0.36
          ? Math.max(4, easeOutQuart(closeP) * Math.min(stageW, stageH) * 0.11)
          : Math.min(stageW, stageH) * 0.11 + openE * maxR;
      const ringAlpha = p < 0.36 ? 0.92 * easeOutQuart(closeP) : Math.max(0, (1 - openP) * 0.9);
      const fillAlpha = p < 0.36 ? 0.92 * closeP : Math.max(0, 1 - openP * 3.2);

      overlayMarkup = `
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${dotR.toFixed(1)}" fill="${accent}" fill-opacity="${fillAlpha.toFixed(3)}" stroke="${accent}" stroke-width="${(3 + (1 - openP) * 4).toFixed(1)}" stroke-opacity="${ringAlpha.toFixed(3)}" />
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(dotR * 1.16).toFixed(1)}" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-opacity="${(ringAlpha * 0.55).toFixed(3)}" />
      `;
      break;
    }

    case 'track-matte-zoom': {
      // Inspirado exatamente em `track matte.` do vídeo de referência:
      // Palavra monumental vira máscara/janela e a câmera mergulha pelo centro até abrir a Cena B!
      const maskHold = clamp01(p / 0.42);
      const zoomP = clamp01((p - 0.35) / 0.65);
      const zoomE = easeInExpo(zoomP);
      const textScale = 0.88 + easeOutQuart(maskHold) * 0.18 + zoomE * 11.5;
      const revealRadius = Math.max(0, Math.min(140, (zoomE * 1.15) * 135));

      outgoingStyle = {
        ...outgoingStyle,
        transform: `scale(${(1 + p * 0.12).toFixed(4)})`,
        filter: `brightness(${(1 - Math.min(0.85, p * 1.4)).toFixed(3)})`,
        opacity: p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1,
      };
      incomingStyle = {
        ...incomingStyle,
        clipPath: p < 0.38 ? `inset(42% 18% 42% 18% round 16px)` : `circle(${revealRadius.toFixed(2)}% at 50% 50%)`,
        transform: `scale(${(1.16 - easeOutExpo(zoomP) * 0.16).toFixed(4)})`,
        opacity: p < 0.14 ? p / 0.14 : 1,
      };

      const matteAlpha = p < 0.78 ? Math.min(1, p / 0.16) : Math.max(0, (1 - p) / 0.22);
      const cx = stageW * 0.5;
      const cy = stageH * 0.5;
      const fontSize = Math.round(Math.min(stageW * 0.19, 78));
      const maskId = `${uid}-tm-mask`;
      overlayMarkup = `
        <defs>
          <mask id="${maskId}">
            <rect width="${stageW}" height="${stageH}" fill="white"/>
            <g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${textScale.toFixed(3)})">
              <text x="0" y="${(fontSize * 0.35).toFixed(1)}" text-anchor="middle" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-weight="900" font-size="${fontSize}" letter-spacing="-0.04em" fill="black">${escapeXmlText(word)}</text>
            </g>
          </mask>
        </defs>
        <rect width="${stageW}" height="${stageH}" fill="#09090B" fill-opacity="${(matteAlpha * 0.94).toFixed(3)}" mask="url(#${maskId})" />
        <g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${textScale.toFixed(3)})" opacity="${(matteAlpha * Math.max(0, 1 - zoomP * 1.8)).toFixed(3)}">
          <text x="0" y="${(fontSize * 0.35).toFixed(1)}" text-anchor="middle" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-weight="900" font-size="${fontSize}" letter-spacing="-0.04em" fill="none" stroke="${accent}" stroke-width="1.8">${escapeXmlText(word)}</text>
        </g>
      `;
      break;
    }

    case 'glitch-slice': {
      // Inspirado em `glitch.` do vídeo de referência:
      // 3 micro-pulsos de deslocamento horizontal + scanlines cromáticas + troca limpa em p >= 0.52
      const stepped = Math.floor(p * 10);
      const jitterSeed = Math.sin(stepped * 37.3) * 14 * vel;
      const swap = p >= 0.50;
      const sliceTop = ((stepped * 23) % 62);
      const sliceBot = Math.min(96, sliceTop + 26);

      outgoingStyle = {
        ...outgoingStyle,
        transform: `translate3d(${jitterSeed.toFixed(1)}px, 0, 0) scale(${(1 + vel * 0.03).toFixed(4)})`,
        opacity: swap ? Math.max(0, 1 - (p - 0.5) * 4.5) : 1,
        filter: vel > 0.25 ? `contrast(${(1 + vel * 0.35).toFixed(2)}) saturate(${(1 + vel * 0.4).toFixed(2)})` : undefined,
      };
      incomingStyle = {
        ...incomingStyle,
        transform: `translate3d(${(-jitterSeed * 0.85).toFixed(1)}px, 0, 0)`,
        opacity: swap ? 1 : p > 0.28 ? 0.88 : 0,
        clipPath: swap
          ? p > 0.82
            ? undefined
            : `inset(0% 0% 0% 0%)`
          : `inset(${sliceTop}% 0% ${100 - sliceBot}% 0%)`,
      };

      if (vel > 0.12) {
        const y1 = ((stepped * 73) % stageH);
        const y2 = ((stepped * 131 + 90) % stageH);
        const y3 = ((stepped * 197 + 45) % stageH);
        overlayMarkup = `
          <rect x="0" y="${y1.toFixed(1)}" width="${stageW}" height="${(6 + vel * 14).toFixed(1)}" fill="#09090B" opacity="${(vel * 0.85).toFixed(3)}" />
          <rect x="0" y="${y2.toFixed(1)}" width="${stageW}" height="3" fill="#22D3EE" opacity="${(vel * 0.72).toFixed(3)}" />
          <rect x="0" y="${(y2 + 4).toFixed(1)}" width="${stageW}" height="3" fill="${accent}" opacity="${(vel * 0.78).toFixed(3)}" />
          <rect x="0" y="${y3.toFixed(1)}" width="${stageW}" height="${(4 + vel * 10).toFixed(1)}" fill="#FAFAFA" opacity="${(vel * 0.28).toFixed(3)}" />
        `;
      }
      break;
    }

    case 'pull-back-morph': {
      // Inspirado em `pull back.` do vídeo de referência:
      // Cena B nasce fechada no detalhe (scale 1.24) e recua em expo.out revelando o todo!
      const e = easeOutExpo(p);
      const outScale = 1 - easeInOutCubicSmooth(p) * 0.08;
      const inScale = 1.24 - e * 0.24;
      const inBlur = (1 - e) * 6.5;
      const inOpacity = clamp01(p / 0.45);

      outgoingStyle = {
        ...outgoingStyle,
        transform: `scale(${outScale.toFixed(4)})`,
        opacity: Math.max(0, 1 - easeInOutCubicSmooth(p) * 1.15),
        filter: p > 0.1 ? `blur(${(p * 4.5).toFixed(1)}px)` : undefined,
      };
      incomingStyle = {
        ...incomingStyle,
        transform: `scale(${inScale.toFixed(4)})`,
        opacity: inOpacity,
        filter: inBlur > 0.2 ? `blur(${inBlur.toFixed(1)}px)` : undefined,
      };
      break;
    }

    case 'zoom-through': {
      const e = easeInOutExpo(p);
      const outScale = 1 + e * 0.36;
      const inScale = 0.82 + easeOutExpo(clamp01((p - 0.18) / 0.82)) * 0.18;
      const outOpacity = clamp01(1 - (p - 0.15) / 0.55);
      const inOpacity = clamp01((p - 0.18) / 0.42);
      const radialBlur = vel * 9;

      outgoingStyle = {
        ...outgoingStyle,
        transform: `scale(${outScale.toFixed(4)})`,
        opacity: outOpacity,
        filter: radialBlur > 0.25 ? `blur(${radialBlur.toFixed(1)}px)` : undefined,
      };
      incomingStyle = {
        ...incomingStyle,
        transform: `scale(${inScale.toFixed(4)})`,
        opacity: inOpacity,
        filter: radialBlur > 0.25 ? `blur(${(radialBlur * 0.65).toFixed(1)}px)` : undefined,
      };
      break;
    }

    case 'blur-dissolve': {
      const e = easeInOutCubicSmooth(p);
      const focusBlur = vel * 7.5;
      outgoingStyle = {
        ...outgoingStyle,
        opacity: 1 - e,
        transform: `scale(${(1 - e * 0.025).toFixed(4)})`,
        filter: focusBlur > 0.2 ? `blur(${focusBlur.toFixed(1)}px)` : undefined,
      };
      incomingStyle = {
        ...incomingStyle,
        opacity: e,
        transform: `scale(${(1.03 - e * 0.03).toFixed(4)})`,
        filter: focusBlur > 0.2 ? `blur(${(focusBlur * 0.8).toFixed(1)}px)` : undefined,
      };
      break;
    }

    case 'paper-peel': {
      // Inspirado em lemo-opuscar/styles/woodcut/demo/trans.js (peelState + dobra cilíndrica com sombra + rim brilhante)
      const e = p < 0.22 ? 0.12 * Math.pow(p / 0.22, 2) : 0.12 + 0.88 * (1 - Math.pow(1 - (p - 0.22) / 0.78, 2.2));
      const foldPct = Math.max(0, Math.min(100, (1 - e) * 100));
      const rollW = Math.max(4, Math.min(stageW * 0.22, stageW * 0.18 * Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.04)), 0.7)));
      const foldX = (foldPct / 100) * stageW;

      // Cena A fica acima e vai sendo "descascada" da direita para esquerda
      outgoingStyle = {
        ...outgoingStyle,
        zIndex: 3,
        clipPath: `inset(0% ${(100 - foldPct).toFixed(2)}% 0% 0%)`,
      };
      // Cena B está por baixo já pronta e levemente ampliando ao ser revelada
      incomingStyle = {
        ...incomingStyle,
        zIndex: 1,
        transform: `scale(${(1.03 - e * 0.03).toFixed(4)})`,
        filter: `brightness(${(0.86 + e * 0.14).toFixed(3)})`,
      };

      if (p > 0.01 && p < 0.99) {
        const gradId = `${uid}-peel-g`;
        const shId = `${uid}-peel-sh`;
        overlayMarkup = `
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#181512" stop-opacity="0.72"/>
              <stop offset="35%" stop-color="#F5EFE4" stop-opacity="0.96"/>
              <stop offset="72%" stop-color="#DDD3C2" stop-opacity="0.92"/>
              <stop offset="100%" stop-color="#261F18" stop-opacity="0.65"/>
            </linearGradient>
            <linearGradient id="${shId}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#000000" stop-opacity="0.46"/>
              <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <rect x="${foldX.toFixed(1)}" y="0" width="${(rollW * 1.35).toFixed(1)}" height="${stageH}" fill="url(#${shId})" />
          <rect x="${Math.max(0, foldX - rollW).toFixed(1)}" y="0" width="${rollW.toFixed(1)}" height="${stageH}" fill="url(#${gradId})" />
          <line x1="${foldX.toFixed(1)}" y1="0" x2="${foldX.toFixed(1)}" y2="${stageH}" stroke="#FFFDF5" stroke-width="2" opacity="0.75" />
        `;
      }
      break;
    }

    case 'evidence-flash': {
      // Inspirado em lemo-opuscar/styles/visual-investigation (flash branco 3 frames + corte seco tátil)
      const swap = p >= 0.42;
      const flashAlpha = p < 0.42 ? Math.pow(p / 0.42, 1.8) * 0.92 : Math.pow(1 - (p - 0.42) / 0.58, 2.2) * 0.92;
      outgoingStyle = {
        ...outgoingStyle,
        opacity: swap ? 0 : 1,
        transform: `scale(${(1 + p * 0.025).toFixed(4)})`,
      };
      incomingStyle = {
        ...incomingStyle,
        opacity: swap ? 1 : 0,
        transform: `scale(${(1.02 - easeOutExpo(clamp01((p - 0.42) / 0.58)) * 0.02).toFixed(4)})`,
      };
      if (flashAlpha > 0.02) {
        overlayMarkup = `
          <rect width="${stageW}" height="${stageH}" fill="#F8FAFC" opacity="${flashAlpha.toFixed(3)}" />
          <rect x="14" y="14" width="${stageW - 28}" height="${stageH - 28}" fill="none" stroke="${accent}" stroke-width="2" opacity="${(flashAlpha * 0.7).toFixed(3)}" />
        `;
      }
      break;
    }

    case 'ink-bloom': {
      // Inspirado em ink-wash + watercolor: gota orgânica expandindo com borda turbulenta
      const e = easeOutExpo(p);
      const radiusPct = e * 140;
      const cx = stageW * 0.5;
      const cy = stageH * 0.5;
      const maxR = Math.hypot(stageW, stageH) * 0.58;
      const rPx = Math.max(6, e * maxR);

      outgoingStyle = {
        ...outgoingStyle,
        transform: `scale(${(1 - e * 0.05).toFixed(4)})`,
        filter: `saturate(${(1 - e * 0.45).toFixed(2)})`,
      };
      incomingStyle = {
        ...incomingStyle,
        clipPath: `circle(${radiusPct.toFixed(2)}% at 50% 50%)`,
        transform: `scale(${(1.08 - e * 0.08).toFixed(4)})`,
      };
      if (p > 0.02 && p < 0.96) {
        const turbId = `${uid}-ink-f`;
        const ringAlpha = Math.sin(Math.PI * p) * 0.78;
        overlayMarkup = `
          <defs>
            <filter id="${turbId}" x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="noise"/>
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="18" />
            </filter>
          </defs>
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rPx.toFixed(1)}" fill="none" stroke="#111114" stroke-width="14" opacity="${ringAlpha.toFixed(3)}" filter="url(#${turbId})" />
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rPx * 0.96).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="3" opacity="${(ringAlpha * 0.65).toFixed(3)}" filter="url(#${turbId})" />
        `;
      }
      break;
    }

    case 'board-whip': {
      // Inspirado em whiteboard/chalkboard: câmera chicoteia sobre quadro contínuo com tilt orgânico + blur horizontal
      const e = easeInOutQuart(p);
      blurX = Number((vel * 22).toFixed(2));
      const tiltDeg = Math.sin(Math.PI * p) * -1.8;
      const outX = -e * 100;
      const inX = (1 - e) * 100;
      const filterStr = blurX > 0.35 ? `url(#${blurFilterId})` : undefined;

      outgoingStyle = {
        ...outgoingStyle,
        transform: `translate3d(${outX.toFixed(2)}%, 0, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${(1 - vel * 0.03).toFixed(4)})`,
        filter: filterStr,
      };
      incomingStyle = {
        ...incomingStyle,
        transform: `translate3d(${inX.toFixed(2)}%, 0, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${(1 - vel * 0.03).toFixed(4)})`,
        filter: filterStr,
      };
      const guideY = stageH * 0.5;
      if (vel > 0.14) {
        overlayMarkup = `<line x1="0" y1="${guideY.toFixed(1)}" x2="${stageW}" y2="${guideY.toFixed(1)}" stroke="${accent}" stroke-width="2.5" stroke-dasharray="14 10" opacity="${(vel * 0.55).toFixed(3)}" />`;
      }
      break;
    }

    case 'crt-shutoff': {
      // Inspirado em ascii-crt: colapso vertical de tubo CRT em linha fosforescente -> reabertura na cena B
      const closeP = clamp01(p / 0.46);
      const openP = clamp01((p - 0.50) / 0.50);
      const closeE = easeInExpo(closeP);
      const openE = easeOutExpo(openP);
      const isSecondHalf = p >= 0.48;

      outgoingStyle = {
        ...outgoingStyle,
        opacity: isSecondHalf ? 0 : 1,
        transform: `scale(${(1 + closeE * 0.14).toFixed(4)}, ${Math.max(0.015, 1 - closeE * 0.985).toFixed(4)})`,
        filter: `brightness(${(1 + closeE * 1.4).toFixed(2)})`,
      };
      incomingStyle = {
        ...incomingStyle,
        opacity: isSecondHalf ? 1 : 0,
        transform: `scale(${(1.08 - openE * 0.08).toFixed(4)}, ${Math.max(0.02, openE).toFixed(4)})`,
        filter: `brightness(${(1 + (1 - openE) * 1.1).toFixed(2)})`,
      };
      const beamAlpha = Math.pow(Math.sin(Math.PI * p), 1.4);
      if (beamAlpha > 0.08) {
        const cy = stageH * 0.5;
        overlayMarkup = `
          <rect x="0" y="${(cy - 3).toFixed(1)}" width="${stageW}" height="6" fill="${accent}" opacity="${(beamAlpha * 0.72).toFixed(3)}" />
          <rect x="0" y="${(cy - 1).toFixed(1)}" width="${stageW}" height="2" fill="#FFFFFF" opacity="${(beamAlpha * 0.95).toFixed(3)}" />
          <circle cx="${(stageW * 0.5).toFixed(1)}" cy="${cy.toFixed(1)}" r="${(8 + beamAlpha * 14).toFixed(1)}" fill="#FFFFFF" opacity="${(beamAlpha * 0.65).toFixed(3)}" />
        `;
      }
      break;
    }

    case 'panel-split': {
      // Inspirado em manga-panels: quadro divide-se em 2 metades diagonais deslizando em direções opostas
      const e = easeInOutExpo(p);
      const shiftPct = e * 105;
      outgoingStyle = {
        ...outgoingStyle,
        zIndex: 3,
        clipPath: `polygon(0% 0%, 100% 0%, 100% 42%, 0% 58%)`,
        transform: `translate3d(${(-shiftPct).toFixed(2)}%, ${(-shiftPct * 0.12).toFixed(2)}%, 0)`,
        opacity: p > 0.92 ? (1 - p) / 0.08 : 1,
      };
      incomingStyle = {
        ...incomingStyle,
        zIndex: 1,
        transform: `scale(${(1.06 - easeOutExpo(p) * 0.06).toFixed(4)})`,
      };
      if (p > 0.02 && p < 0.96) {
        const yLeft = stageH * 0.58;
        const yRight = stageH * 0.42;
        const seamAlpha = Math.sin(Math.PI * p);
        overlayMarkup = `
          <line x1="-10" y1="${yLeft.toFixed(1)}" x2="${stageW + 10}" y2="${yRight.toFixed(1)}" stroke="#09090B" stroke-width="10" opacity="${(seamAlpha * 0.9).toFixed(3)}" />
          <line x1="-10" y1="${yLeft.toFixed(1)}" x2="${stageW + 10}" y2="${yRight.toFixed(1)}" stroke="${accent}" stroke-width="3" opacity="${(seamAlpha * 0.95).toFixed(3)}" />
        `;
      }
      break;
    }

    case 'cut':
    default: {
      outgoingStyle = { ...outgoingStyle, opacity: 0, display: 'none' };
      incomingStyle = { ...incomingStyle, opacity: 1 };
      break;
    }
  }

  const svgFilterDefs =
    blurX > 0.35 || blurY > 0.35
      ? `<filter id="${blurFilterId}" x="-18%" y="-18%" width="136%" height="136%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${blurX.toFixed(2)} ${blurY.toFixed(2)}" /></filter>`
      : '';

  return {
    outgoingStyle,
    incomingStyle,
    svgFilterDefs,
    overlayMarkup,
    directionalBlurX: blurX,
    directionalBlurY: blurY,
  };
}

// ============================================================================
// BASE DE CONHECIMENTO DE MOTION CRAFT PARA TODOS OS PROMPTS DE IA (v12.0)
// ============================================================================

export interface MotionCraftTerm {
  id: string;
  term: string;
  pillar: 'movimento' | 'transicoes' | 'textos' | 'acabamento';
  definition: string;
  implementationRule: string;
}

export const MOTION_CRAFT_LEXICON: MotionCraftTerm[] = [
  {
    id: 'easing',
    term: 'Easing',
    pillar: 'movimento',
    definition: 'O movimento sai devagar, acelera e freia antes de parar.',
    implementationRule:
      "NUNCA use ease:'none'/linear em cards, textos ou UI. Use 'expo.out' para entradas limpas, 'power4.inOut' para trocas internas e 'back.out(1.4)' para pops táteis.",
  },
  {
    id: 'motion-blur',
    term: 'Motion Blur Direcional',
    pillar: 'movimento',
    definition: 'O borrão direcional que deixa a velocidade fisicamente visível.',
    implementationRule:
      'Em movimentos rápidos (whip, troca de card, swipe), aplique filtro direcional SVG (#fx-blur-v vertical ou #fx-blur-h horizontal) no pico da curva de velocidade.',
  },
  {
    id: 'pull-back',
    term: 'Pull Back',
    pillar: 'movimento',
    definition: 'A câmera começa fechada num detalhe macro e vai recuando até revelar o todo.',
    implementationRule:
      'Use scale 1.28→1.0 (ease expo.out) ou VS_MOTION.pullBack() para abrir dashboards, grades Bento e cenas de revelação.',
  },
  {
    id: 'parallax',
    term: 'Parallax',
    pillar: 'movimento',
    definition: 'Cada camada (fundo, meio, frente) anda em velocidades distintas gerando profundidade real.',
    implementationRule:
      'Anime L0 (.fx-bg-media) a ~0.3x, L1 (cards/objetos) a 1.0x e L2 (pills/detalhes frontais) a 1.25x com leve deriva contínua (zero tela congelada).',
  },
  {
    id: 'match-cut',
    term: 'Match Cut',
    pillar: 'transicoes',
    definition: 'A forma geométrica ou ponto focal que fecha uma cena abre a próxima em continuidade.',
    implementationRule:
      'Use transitionIn:"match-cut-iris" entre cenas ou VS_MOTION.matchMorph() dentro de um efeito quando um círculo, ícone ou card vira o centro da próxima ideia.',
  },
  {
    id: 'track-matte',
    term: 'Track Matte',
    pillar: 'transicoes',
    definition: 'A palavra-chave vira uma janela recortada e a próxima cena passa por dentro antes de expandir.',
    implementationRule:
      'Use transitionIn:"track-matte-zoom" + transitionAccentWord (1 palavra forte, ex.: "ESCALA", "MOTION", "IA") nos clímax e viradas principais.',
  },
  {
    id: 'wipe',
    term: 'Wipe Diagonal',
    pillar: 'transicoes',
    definition: 'Uma cena entra varrendo a outra com ângulo limpo e fio luminoso.',
    implementationRule:
      'Use transitionIn:"diagonal-wipe" para demonstrar evolução, comparações Antes→Depois ou troca de cenário.',
  },
  {
    id: 'glitch',
    term: 'Glitch',
    pillar: 'transicoes',
    definition: 'A tela falha de propósito em fatias horizontais para anunciar que o contexto mudou.',
    implementationRule:
      'Use transitionIn:"glitch-slice" (ou VS_MOTION.glitchSwap() interno) com moderação apenas em quebras de padrão, alertas ou viradas de tensão.',
  },
  {
    id: 'whip-push',
    term: 'Whip Push (Vertical / Horizontal)',
    pillar: 'transicoes',
    definition: 'Cena de saída e entrada se movem juntas em curva expo.inOut com motion blur direcional.',
    implementationRule:
      'Use transitionIn:"whip-up" (ritmo vertical Reels/Shorts) ou "whip-left" (etapas sequenciais) — nunca repita a mesma transição em cenas consecutivas.',
  },
  {
    id: 'mask-reveal',
    term: 'Mask Reveal',
    pillar: 'textos',
    definition: 'Nos textos, a palavra sobe limpa de trás de uma linha invisível (clip-path baseline).',
    implementationRule:
      'Use enterFx:"mask-reveal" em AnimatedTextLayer ou VS_MOTION.maskReveal() dentro de efeitos HTML/GSAP para headlines editoriais limpas.',
  },
  {
    id: 'split-text',
    term: 'Split Text',
    pillar: 'textos',
    definition: 'Cada palavra entra escalonada no ritmo exato da voz com micro-blur de aterrissagem.',
    implementationRule:
      'Use enterFx:"split-blur" / sync:"speech-word" em legendas e chamadas para evitar despejar blocos de texto estáticos.',
  },
  {
    id: 'grain-glow-sound',
    term: 'Acabamento: Grain + Glow + Som',
    pillar: 'acabamento',
    definition: 'Granulação fina tira o aspecto plástico; glow puxa o olhar pro foco; som dá peso físico a cada movimento.',
    implementationRule:
      'Ative film grain sutil, radial glow no ponto focal e sincronize SFX (whoosh, swipe, pop, impact, confirm) em cada entrada, troca interna e transição entre cenas.',
  },
];

/**
 * Bloco compacto (~350 tokens) injetado automaticamente em TODOS os prompts de IA
 * (Planejamento, Orquestrador Nuvem, Execução Local, Extrator 8-em-1 e Gerador de Código Motion)
 * para garantir direção de movimento profissional em modelos, cenas, efeitos e textos.
 */
export function formatMotionCraftPromptBlock(mode: 'compact' | 'detailed' = 'detailed'): string {
  const transitionIds = Object.keys(SCENE_TRANSITIONS)
    .filter((k) => k !== 'cut')
    .join(' | ');

  if (mode === 'compact') {
    return `DIREÇÃO DE MOTION CRAFT, CINEMA & TRANSIÇÕES (OBRIGATÓRIO v12.0):
- Direção de Cinema: abra com hook nos primeiros 3s, varie o ritmo (alterne rápido e respiro), use >=4 movimentos de câmera distintos, reserve 1 "Native Move" marcante no clímax e use J-cut/L-cut de áudio (\`audioCutStyle\`) em pelo menos 2 cortes.
- Tempo de Leitura (readcheck): toda headline/texto permanece legível por >= max(1.8s, caracteres/15 + 1.5s).
- Movimento interno: use Easing real ('expo.out'/'power4.inOut'/'back.out(1.4)'/'spring', ZERO linear), Motion Blur direcional em movimentos rápidos, Pull Back (macro→todo) e Parallax em camadas (nunca deixe a tela congelada após 1.5s).
- Transições entre cenas (\`transitionIn\`, sem repetir em sequência): ${transitionIds}. Duração ideal \`transitionDurationSec\`: 0.34–0.62s. Para \`track-matte-zoom\`, informe \`transitionAccentWord\` (1 palavra forte, ex.: "ESCALA").
- Textos animados: prefira \`enterFx: "mask-reveal"\` (palavra sobe de trás da linha) em headlines e \`enterFx: "split-blur"\` (cada palavra entra no ritmo da voz) em legendas/chamadas.
- Acabamento: Film Grain sutil + Focal Glow + SFX (whoosh/swipe/impact/pop/paper/camera) sincronizado a cada transição e micro-movimento.`;
  }

  return `## [DIRETRIZES DE DIREÇÃO DE CINEMA, MOTION CRAFT & TRANSIÇÕES (v12.0 — OBRIGATÓRIO)]
Para que nenhum vídeo, cena ou efeito pareça genérico ou estático, aplique obrigatoriamente estes fundamentos (Motion Terms + Lemo Director Grammar):

0. **LEIS DE DIREÇÃO DE CINEMA (OBRIGATÓRIAS EM TODOS OS VÍDEOS)**:
   - **Hook em <=3s + Arco claro** (setup → virada → encerramento que ecoa a abertura).
   - **Variação de Ritmo**: nunca mantenha velocidade uniforme; alterne batidas rápidas com pelo menos 1 respiro/silêncio breve antes da virada ou clímax.
   - **1 Native Move no Clímax**: escolha um momento assinatura (ex.: *Freeze + Circle + Loupe*, *Paper Peel*, *Track Matte Zoom*, *Exploded Teardown* ou *Snap Bento*).
   - **Câmera com Propósito**: varie pelo menos 4 movimentos/enquadramentos distintos (\`dolly-in\`, \`pull-back\`, \`pan-parallax\`, \`tracking-shot\`, \`crane-up\`).
   - **Áudio J-Cut / L-Cut (\`audioCutStyle\`)**: use \`"j-cut"\` (áudio da próxima cena entra 0.3s antes do corte) ou \`"l-cut"\` em pelo menos 2 cortes para fluidez de cinema.
   - **Tempo de Leitura (\`readcheck\`)**: nunca corte um texto antes de \`max(1.8s, chars/15 + 1.5s)\`.

1. **MOVIMENTO INTERNO DOS EFEITOS (DENTRO DA CENA)**:
   - **Easing & Física**: movimento sai devagar, acelera e freia antes de parar (\`expo.out\`, \`power4.inOut\`, \`back.out(1.4)\`, \`VS_MOTION.spring\`, \`VS_MOTION.monotone\` — PROIBIDO \`ease: "none"\` em cards/UI/textos e PROIBIDO \`Math.random()\` sem seed; use \`VS_MOTION.mulberry(seed)\`).
   - **Motion Blur Direcional**: aplique borrão direcional no pico de velocidade de trocas rápidas (\`VS_MOTION.whipSwap(tl, outEl, inEl, t, 'up'|'left')\` ou filtros SVG \`#fx-blur-v\` / \`#fx-blur-h\`).
   - **Pull Back**: comece fechado num detalhe macro e afaste a câmera até mostrar o todo (\`VS_MOTION.pullBack(tl, '.hero', t)\`).
   - **Parallax**: anime camadas em ritmos distintos (fundo ~0.3x, sujeito 1.0x, destaque frontal 1.25x) e mantenha micro-movimento vivo durante toda a cena (zero tempo morto congelado).

2. **TRANSIÇÕES ENTRE CENAS (\`transitionIn\` — 15 TRANSIÇÕES CINEMATOGRÁFICAS, PROIBIDO REPETIR EM SEQUÊNCIA)**:
   - Escolha 1 \`transitionIn\` coerente com o gênero/ato (a partir da Cena 2) com \`transitionDurationSec\` entre \`0.34\` e \`0.62\`:
     - **Momentum**: \`whip-up\` (0.46s), \`whip-left\` / \`whip-right\` (0.44s), \`zoom-through\` (0.48s)
     - **Geométricas**: \`diagonal-wipe\` (0.50s), \`match-cut-iris\` (0.54s), \`panel-split\` (0.50s · HQ/Mangá)
     - **Impacto**: \`track-matte-zoom\` (0.62s + \`transitionAccentWord\`), \`glitch-slice\` (0.40s), \`evidence-flash\` (0.34s · flash 3 quadros de investigação/arquivo)
     - **Físicas de Mídia**: \`paper-peel\` (0.62s · folha enrolando em cilindro), \`ink-bloom\` (0.58s · mancha orgânica de tinta), \`board-whip\` (0.48s · pan contínuo de quadro branco), \`crt-shutoff\` (0.44s · colapso de tubo CRT)
     - **Editoriais**: \`pull-back-morph\` (0.56s), \`blur-dissolve\` (0.52s)

3. **TEXTOS ANIMADOS (CINETICIDADE EDITORIAL)**:
   - **Mask Reveal** (\`enterFx: "mask-reveal"\` ou \`VS_MOTION.maskReveal()\`): a palavra sobe limpa de trás de uma linha invisível.
   - **Split Text** (\`enterFx: "split-blur"\` + \`sync.mode: "speech-word"\`): cada palavra entra no ritmo da voz com micro-blur de aterrissagem.

4. **ACABAMENTO CINEMATOGRÁFICO (GRAIN + GLOW + SOM)**:
   - **Grain**: textura de grão fino sutil para remover o aspecto liso/plástico de vetores.
   - **Glow**: halo radial atrás do ponto focal para guiar o olhar do espectador.
   - **Som (SFX)**: dê peso físico a cada movimento e transição (whoosh, swipe, pop, impact, confirm, paper, camera alinhados ao frame exato).`;
}
