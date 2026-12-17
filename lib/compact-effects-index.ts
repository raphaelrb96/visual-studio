import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { EFFECT_NATURAL_DURATION } from '@/lib/video-models';

export interface CompactVariableRule {
  key: string;
  maxChars: number;
  required?: boolean;
}

export interface CompactEffectEntry {
  id: string;
  category: string;
  whenToUse: string;
  durationSec: number;
  slots: string[];
  vars: CompactVariableRule[];
}

// Índice semântico leve dos 18 efeitos IG + AI Runtime (os outros 27 vêm automaticamente de BUILTIN_EFFECTS)
const EXTRA_EFFECTS_COMPACT: CompactEffectEntry[] = [
  { id: 'ig-01-orbit', category: '3D & Ecossistema', whenToUse: 'Ecossistema ou 3 módulos orbitando', durationSec: 5, slots: ['card-1', 'card-2', 'card-3', 'bg'], vars: [{ key: 'kicker', maxChars: 22 }, { key: 'headline', maxChars: 20, required: true }] },
  { id: 'ig-02-ui-world', category: 'Na tela', whenToUse: 'Fluxo de software, prompt e 3 clipes', durationSec: 5, slots: ['card-1', 'hero', 'card-3'], vars: [{ key: 'typedText', maxChars: 28, required: true }, { key: 'okText', maxChars: 30 }] },
  { id: 'ig-03-frame-break', category: 'Na tela', whenToUse: 'Produto ou resultado rompendo moldura 3D', durationSec: 4, slots: ['hero', 'sticker', 'bg'], vars: [{ key: 'kicker', maxChars: 20 }, { key: 'headline', maxChars: 20, required: true }] },
  { id: 'ig-04-digital-zoom', category: 'Movimento de Câmera', whenToUse: 'Foco cirúrgico em detalhe ou garantia', durationSec: 4, slots: ['hero', 'bg'], vars: [{ key: 'headline', maxChars: 26, required: true }] },
  { id: 'ig-05-phone-mockup', category: 'Na tela', whenToUse: 'Tela de app + notificação push no celular', durationSec: 5, slots: ['hero', 'bg'], vars: [{ key: 'notificationTitle', maxChars: 28, required: true }, { key: 'balanceValue', maxChars: 18 }] },
  { id: 'ig-06-checklist', category: 'Listas & Passos', whenToUse: '3 passos ou benefícios com foto no topo', durationSec: 5, slots: ['hero', 'bg'], vars: [{ key: 'badge', maxChars: 18 }, { key: 'items', maxChars: 34, required: true }] },
  { id: 'ig-07-headline-wall', category: 'Tipografia & Destaque', whenToUse: 'Gancho explosivo (Hook) com foto + título', durationSec: 4, slots: ['hero', 'bg'], vars: [{ key: 'kicker', maxChars: 20 }, { key: 'headline', maxChars: 22, required: true }] },
  { id: 'ig-08-zoom-through-cut', category: 'Transições', whenToUse: 'Portal revelando nova cena/fase', durationSec: 4, slots: ['hero', 'bg'], vars: [{ key: 'headline', maxChars: 20, required: true }] },
  { id: 'ig-09-chart-grow', category: 'Dados & Gráficos', whenToUse: 'Gráfico de 4 barras crescentes + KPI', durationSec: 5, slots: ['hero', 'bg'], vars: [{ key: 'title', maxChars: 22 }, { key: 'kpiValue', maxChars: 10, required: true }] },
  { id: 'ig-10-pull-back-reveal', category: 'Movimento de Câmera', whenToUse: 'Zoom-out revelando 4 módulos Bento', durationSec: 5, slots: ['card-1', 'card-2', 'card-3', 'hero'], vars: [{ key: 'headline', maxChars: 18, required: true }] },
  { id: 'ig-11-paper-cut', category: 'Textura & Colagem', whenToUse: 'Estudo de caso polaroid editorial', durationSec: 5, slots: ['hero', 'bg'], vars: [{ key: 'headline', maxChars: 22, required: true }, { key: 'subtitle', maxChars: 42 }] },
  { id: 'ig-12-doodle-boil', category: 'Textura & Colagem', whenToUse: 'Insight circulado à mão com foto', durationSec: 4, slots: ['hero', 'bg'], vars: [{ key: 'headline', maxChars: 20, required: true }] },
  { id: 'ig-13-glass-type', category: 'Tipografia & Destaque', whenToUse: 'Vidro fosco sobre foto full-bleed', durationSec: 5, slots: ['hero'], vars: [{ key: 'badge', maxChars: 18 }, { key: 'headline', maxChars: 24, required: true }, { key: 'subtitle', maxChars: 48 }] },
  { id: 'ig-14-number-cards-flip', category: 'CTA & Retenção', whenToUse: '3 cards numerados + botão CTA final', durationSec: 4, slots: ['card-1', 'card-2', 'card-3'], vars: [{ key: 'headline', maxChars: 20, required: true }] },
  { id: 'ig-15-follow-cta-pill', category: 'CTA & Retenção', whenToUse: 'CTA final de perfil com clique Seguir', durationSec: 4, slots: ['hero', 'bg'], vars: [{ key: 'handle', maxChars: 24, required: true }, { key: 'ctaLabel', maxChars: 18 }] },
  { id: 'daily-30min-routine-dial', category: 'Dados & Gráficos', whenToUse: 'Rotina cronometrada em 3 blocos', durationSec: 5, slots: ['hero', 'bg'], vars: [{ key: 'headline', maxChars: 14, required: true }] },
  { id: 'pix-split-flow-pipeline', category: 'Dados & Gráficos', whenToUse: 'Divisão de receita ou fluxo 1 → 3', durationSec: 5, slots: ['hero', 'bg'], vars: [{ key: 'sourceLabel', maxChars: 22 }, { key: 'sourceValue', maxChars: 16, required: true }] },
  { id: 'six-channel-radar-hub', category: '3D & Ecossistema', whenToUse: 'Distribuição multicanal 6 redes', durationSec: 5, slots: ['hero', 'bg'], vars: [{ key: 'hubLabel', maxChars: 14, required: true }] },
];

export function getCompactEffectsIndex(): CompactEffectEntry[] {
  const builtinEntries: CompactEffectEntry[] = BUILTIN_EFFECTS.map((fx) => {
    const slots = Array.isArray(fx.mediaSlots) && fx.mediaSlots.length > 0
      ? fx.mediaSlots.map((s) => s.slot)
      : ['hero', 'bg'];
    return {
      id: fx.id,
      category: fx.category,
      whenToUse: fx.whenToUse.slice(0, 68),
      durationSec: fx.durationSec || 5,
      slots,
      vars: [
        { key: 'headline', maxChars: 26, required: true },
        { key: 'subtitle', maxChars: 46 },
      ],
    };
  });

  const seen = new Set<string>();
  const all: CompactEffectEntry[] = [];
  for (const item of [...EXTRA_EFFECTS_COMPACT, ...builtinEntries]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      all.push({
        ...item,
        durationSec: EFFECT_NATURAL_DURATION[item.id] || item.durationSec,
      });
    }
  }
  return all;
}

/**
 * Formata o índice compacto em linhas ultracurtas (~2.2k tokens para todos os 45 efeitos)
 * para caber no Manifesto v5.0 e no futuro Gemini Context Caching na nuvem.
 */
export function formatCompactEffectsForPrompt(): string {
  return getCompactEffectsIndex()
    .map(
      (e) =>
        `- \`${e.id}\` [${e.category} · ${e.durationSec}s] slots:[${e.slots.join(',')}] vars:[${e.vars
          .map((v) => `${v.key}<=${v.maxChars}c`)
          .join(',')}] — ${e.whenToUse}`
    )
    .join('\n');
}
