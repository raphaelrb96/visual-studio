import { getVisualStyleById } from '@/lib/visual-styles';
import type { JsonSchemaObject } from '@/lib/prompts/schemas/planning-schemas';

export type VisualGenerationMode = 'code' | 'generative';

export type CodeVisualKind = 'code_image' | 'code_animation';

export type CodeVisualArchetype =
  | 'atmospheric_backdrop'
  | 'iconic_emblem'
  | 'ui_mockup'
  | 'metric_chart'
  | 'before_after'
  | 'process_flow'
  | 'feature_showcase'
  | 'social_proof';

export type CodeVisualAnimationStyle = 'rise' | 'pulse' | 'flow' | 'reveal' | 'orbit';

export interface CodeVisualSpec {
  mode: CodeVisualKind;
  archetype: CodeVisualArchetype;
  icon: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  metricValue?: string;
  metricLabel?: string;
  beforeLabel?: string;
  afterLabel?: string;
  items?: string[];
  chartValues?: number[];
  animationStyle?: CodeVisualAnimationStyle;
}

export interface CodeVisualSlotPayload {
  kind: CodeVisualKind;
  archetype: CodeVisualArchetype;
  html: string;
  css: string;
  gsapJs?: string;
  svgUrl?: string;
  blueprint?: Record<string, unknown>;
}

export interface CompiledCodeVisualBundle {
  kind: CodeVisualKind;
  archetype: CodeVisualArchetype;
  svgMarkup: string;
  svgDataUrl: string;
  html: string;
  css: string;
  gsapJs: string;
  spec: CodeVisualSpec;
  width: number;
  height: number;
}

export const CODE_VISUAL_ICONS = [
  'rocket',
  'shopping-bag',
  'shopping-cart',
  'play',
  'video',
  'sparkles',
  'trending-up',
  'zap',
  'clock',
  'shield',
  'check',
  'star',
  'smartphone',
  'monitor',
  'dollar',
  'target',
  'megaphone',
  'layers',
  'flame',
  'award',
  'heart',
  'users',
  'eye',
  'bar-chart',
  'cpu',
  'globe',
  'lock',
  'camera',
] as const;

export const CODE_VISUAL_SPEC_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  additionalProperties: false,
  required: ['mode', 'archetype', 'icon', 'badge', 'title', 'subtitle', 'items', 'animationStyle'],
  properties: {
    mode: {
      type: 'string',
      enum: ['code_image', 'code_animation'],
    },
    archetype: {
      type: 'string',
      enum: [
        'atmospheric_backdrop',
        'iconic_emblem',
        'ui_mockup',
        'metric_chart',
        'before_after',
        'process_flow',
        'feature_showcase',
        'social_proof',
      ],
    },
    icon: {
      type: 'string',
      enum: [...CODE_VISUAL_ICONS],
    },
    badge: { type: 'string' },
    title: { type: 'string' },
    subtitle: { type: 'string' },
    metricValue: { type: 'string' },
    metricLabel: { type: 'string' },
    beforeLabel: { type: 'string' },
    afterLabel: { type: 'string' },
    items: {
      type: 'array',
      items: { type: 'string' },
    },
    chartValues: {
      type: 'array',
      items: { type: 'number' },
    },
    animationStyle: {
      type: 'string',
      enum: ['rise', 'pulse', 'flow', 'reveal', 'orbit'],
    },
  },
};

const ICON_SVG_PATHS: Record<string, string> = {
  rocket:
    '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  'shopping-bag':
    '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  'shopping-cart':
    '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  video:
    '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  sparkles:
    '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  'trending-up':
    '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  dollar: '<line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  layers:
    '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/>',
  flame:
    '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  heart:
    '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  'bar-chart': '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
  cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  camera:
    '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
};

function escXml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanShort(str: unknown, maxChars: number): string {
  const s = String(str ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  if (s.length <= maxChars) return s;
  const cut = s.slice(0, maxChars).trim();
  const sp = cut.lastIndexOf(' ');
  return (sp > maxChars * 0.45 ? cut.slice(0, sp) : cut).replace(/[,.;:!?-]+$/, '').trim();
}

function isHexColor(v?: string): boolean {
  return Boolean(v && /^#[0-9a-f]{6}$/i.test(v.trim()));
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(clean)) return `rgba(212,175,55,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function deriveHarmoniousAccent(primaryHex: string): string {
  const clean = primaryHex.replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(clean)) return '#FDE047';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Clareia suavemente a própria cor primária da marca (ex.: Dourado #D4AF37 -> Ouro Luminoso #F2D675)
  const lift = (c: number) => Math.min(255, Math.round(c + (255 - c) * 0.38));
  const toHex = (c: number) => c.toString(16).padStart(2, '0');
  return `#${toHex(lift(r))}${toHex(lift(g))}${toHex(lift(b))}`.toUpperCase();
}

function resolvePalette(opts: {
  styleId?: string;
  brandPrimaryHex?: string;
  brandAccentHex?: string;
  brandBgHex?: string;
  colorInputMode?: string;
}) {
  const st = opts.styleId ? getVisualStyleById(opts.styleId) : undefined;
  const stTokens = st?.tokens;
  const useBrand = String(opts.colorInputMode || 'auto').toLowerCase() !== 'style';
  const hasBrandPrimary = useBrand && isHexColor(opts.brandPrimaryHex);
  const hasBrandAccent = useBrand && isHexColor(opts.brandAccentHex);
  const hasBrandAny = hasBrandPrimary || hasBrandAccent;
  // Marcas no Firestore podem cadastrar apenas `accentColor` (ex.: Vídeo Turbo = #D4AF37) sem `primaryColor`.
  // Quando a marca possui qualquer cor oficial, ela comanda 100% da paleta e NUNCA mistura ciano/azul genérico!
  const primary =
    (hasBrandPrimary ? opts.brandPrimaryHex!.trim() : '') ||
    (hasBrandAccent ? opts.brandAccentHex!.trim() : '') ||
    (isHexColor(stTokens?.primary) ? stTokens!.primary : '') ||
    '#D4AF37';
  const accent =
    (hasBrandPrimary &&
    hasBrandAccent &&
    opts.brandAccentHex!.trim().toLowerCase() !== opts.brandPrimaryHex!.trim().toLowerCase()
      ? opts.brandAccentHex!.trim()
      : '') ||
    (hasBrandAny ? deriveHarmoniousAccent(primary) : '') ||
    (isHexColor(stTokens?.accent) ? stTokens!.accent : '') ||
    (isHexColor(stTokens?.secondary) ? stTokens!.secondary : '') ||
    deriveHarmoniousAccent(primary);
  const bgDark =
    (useBrand && isHexColor(opts.brandBgHex) ? opts.brandBgHex!.trim() : '') || '#09090B';
  const bgMid = '#121216';
  const surface = '#16161B';
  const textMain = '#FAFAFA';
  const textMuted = '#A1A1AA';
  const radius = Math.max(10, Math.min(24, Number(stTokens?.radiusPx ?? 16) || 16));
  return { primary, accent, bgDark, bgMid, surface, textMain, textMuted, radius };
}

function renderIconSvg(
  iconName: string,
  x: number,
  y: number,
  size: number,
  strokeColor: string,
  strokeWidth = 2
): string {
  const key = iconName in ICON_SVG_PATHS ? iconName : 'sparkles';
  const inner = ICON_SVG_PATHS[key];
  const scale = Number((size / 24).toFixed(4));
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
}

function extractMetricFromText(text: string): { value: string; label: string } | null {
  const t = String(text || '');
  const pct = t.match(/([+-]?\d{1,4}\s*%)/);
  if (pct) return { value: pct[1].replace(/\s+/g, ''), label: 'Resultado' };
  const ratio = t.match(/(\d+\s*(?:em|de)\s*\d+)/i);
  if (ratio) return { value: ratio[1], label: 'Impacto Real' };
  const sec = t.match(/(\d{1,3}\s*(?:s|seg|segundos|min|minutos))/i);
  if (sec) return { value: sec[1].replace(/segundos?/i, 's').replace(/minutos?/i, 'm').replace(/\s+/g, ''), label: 'Velocidade' };
  const curr = t.match(/(R\$\s*[\d.,]+(?:\s*mil)?)/i);
  if (curr) return { value: curr[1], label: 'Valor' };
  const mult = t.match(/(\d+x)/i);
  if (mult) return { value: mult[1].toUpperCase(), label: 'Escala' };
  return null;
}

function inferIconFromText(text: string): string {
  const t = String(text || '').toLowerCase();
  if (/loja|ecommerce|e-commerce|produto|vend|comp/.test(t)) return 'shopping-bag';
  if (/carrinho|checkout|convers/.test(t)) return 'shopping-cart';
  if (/vídeo|video|comercial|cena|gravar|câmera/.test(t)) return 'video';
  if (/clique|tráfego|ctr|engaj|cresc|resultado|escala/.test(t)) return 'trending-up';
  if (/rápido|segundo|minuto|veloc|tempo/.test(t)) return 'clock';
  if (/celular|feed|reels|tiktok|shorts|mobile|redes/.test(t)) return 'smartphone';
  if (/dinheiro|lucro|fatura|custo|caro|preço|mil|r\$/.test(t)) return 'dollar';
  if (/estrela|nota|prova|cliente|depoimento/.test(t)) return 'star';
  if (/ia|intelig|autom|motor|código|sistema|plataf/.test(t)) return 'cpu';
  if (/anúncio|anuncio|campanha|atenção|olhar|impacto/.test(t)) return 'megaphone';
  if (/segur|garant|confian/.test(t)) return 'shield';
  if (/foco|meta|estratég|público/.test(t)) return 'target';
  if (/passo|etapa|camada|método|fluxo/.test(t)) return 'layers';
  return 'sparkles';
}

export type CodeSlotSizeTier = 'micro' | 'compact' | 'hero' | 'fullbleed';

export function resolveCodeSlotSizeTier(args: {
  slotName?: string;
  frameWidth?: number;
  frameHeight?: number;
  viewportAreaPct?: number;
  sizeTier?: CodeSlotSizeTier;
}): { sizeTier: CodeSlotSizeTier; viewportAreaPct: number } {
  const slot = String(args.slotName || 'hero').toLowerCase();
  const isBg = slot === 'bg' || slot === 'background' || slot === 'backdrop';
  const fw = Number(args.frameWidth || 0);
  const fh = Number(args.frameHeight || 0);
  const pct =
    typeof args.viewportAreaPct === 'number' && args.viewportAreaPct > 0
      ? Number(args.viewportAreaPct.toFixed(1))
      : fw > 0 && fh > 0
        ? Number(Math.max(1, Math.min(100, ((fw * fh) / (360 * 640)) * 100)).toFixed(1))
        : isBg
          ? 100
          : 44;
  if (args.sizeTier) return { sizeTier: args.sizeTier, viewportAreaPct: pct };
  if (isBg || pct >= 60) return { sizeTier: 'fullbleed', viewportAreaPct: pct };
  if (pct < 15 || (fw > 0 && fh > 0 && Math.min(fw, fh) < 120)) {
    return { sizeTier: 'micro', viewportAreaPct: pct };
  }
  if (pct < 30 || (fw > 0 && fh > 0 && Math.min(fw, fh) < 185)) {
    return { sizeTier: 'compact', viewportAreaPct: pct };
  }
  return { sizeTier: 'hero', viewportAreaPct: pct };
}

export function buildDeterministicCodeVisualSpec(args: {
  slotName?: string;
  act?: string;
  headline?: string;
  narrationText?: string;
  conceptPrompt?: string;
  videoTitle?: string;
  sceneIndex?: number;
  preferAnimation?: boolean;
  frameWidth?: number;
  frameHeight?: number;
  viewportAreaPct?: number;
  sizeTier?: CodeSlotSizeTier;
}): CodeVisualSpec {
  const slot = String(args.slotName || 'hero').toLowerCase();
  const isBg = slot === 'bg' || slot === 'background' || slot === 'backdrop';
  const sceneText = `${args.headline || ''} ${args.narrationText || ''} ${args.conceptPrompt || ''}`.trim();
  const combinedText = `${sceneText} ${args.videoTitle || ''}`;
  const icon = inferIconFromText(sceneText || combinedText);
  // NUNCA extrai métrica do título global — só mostra número quando a FALA DA PRÓPRIA CENA contiver um número real!
  const metric = extractMetricFromText(args.narrationText || args.headline || '');
  const { sizeTier } = resolveCodeSlotSizeTier({
    slotName: args.slotName,
    frameWidth: args.frameWidth,
    frameHeight: args.frameHeight,
    viewportAreaPct: args.viewportAreaPct,
    sizeTier: args.sizeTier,
  });

  if (isBg) {
    return {
      mode: args.preferAnimation ? 'code_animation' : 'code_image',
      archetype: 'atmospheric_backdrop',
      icon,
      badge: '',
      title: '',
      subtitle: '',
      items: [],
      animationStyle: 'orbit',
    };
  }

  // MICRO CONTAINER (<15% da vitrine ou lado <120px): PROIBIDO textos minúsculos / dashboards densos!
  if (sizeTier === 'micro') {
    const shortPunch =
      (metric?.value && metric.value.length <= 6 ? metric.value : '') ||
      cleanShort(args.headline, 11);
    return {
      mode: args.preferAnimation !== false ? 'code_animation' : 'code_image',
      archetype: 'iconic_emblem',
      icon,
      badge: '',
      title: shortPunch,
      subtitle: '',
      metricValue: metric && metric.value.length <= 6 ? metric.value : '',
      metricLabel: '',
      items: [],
      animationStyle: 'pulse',
    };
  }

  const act = String(args.act || '').toLowerCase();
  const sIdx = Number(args.sceneIndex || 0);
  const slotHash = slot.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const nonBgPool: CodeVisualArchetype[] = metric
    ? ['metric_chart', 'ui_mockup', 'before_after', 'process_flow', 'feature_showcase', 'social_proof']
    : ['ui_mockup', 'before_after', 'process_flow', 'feature_showcase', 'social_proof'];

  const isMultiCardSlot = /^card[-_]?\d+$/i.test(slot);
  let archetype: CodeVisualArchetype = nonBgPool[(sIdx + slotHash) % nonBgPool.length];
  if (!isMultiCardSlot) {
    if (metric && /\b(\d+\s*%|em\s*cada|\d+x|convers|cliques|vendas|métrica|resultado)\b/i.test(sceneText)) {
      archetype = 'metric_chart';
    } else if (/\b(antes|depois|estátic|enquanto|versus|vs|diferença|perde|desperceb)\b/i.test(sceneText) || act === 'tension') {
      archetype = 'before_after';
    } else if (/\b(passo|etapa|escreve|escolhe|gera|pronto|fluxo|método|3\s*passos)\b/i.test(sceneText) || act === 'demo') {
      archetype = 'process_flow';
    } else if (/\b(feed|loja|app|tela|celular|anúncio|site|dashboard|plataforma)\b/i.test(sceneText)) {
      archetype = 'ui_mockup';
    } else if (act === 'proof' || /\b(prova|cliente|aprov|avalia|garantia|nível de agência)\b/i.test(sceneText)) {
      archetype = 'social_proof';
    } else if (act === 'cta' || act === 'hook') {
      archetype = 'feature_showcase';
    }
  }

  const title =
    cleanShort(args.headline, 24) ||
    cleanShort(args.videoTitle, 24) ||
    'Destaque Visual';
  const subtitle =
    cleanShort(args.narrationText || args.conceptPrompt, 46) ||
    'Comunicação visual clara e direta';
  const words = String(args.narrationText || title)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const derivedItems = [
    cleanShort(words[0] ? `${words[0][0].toUpperCase()}${words[0].slice(1)}` : 'Ideia Clara', 18),
    cleanShort(words[2] ? `${words[2][0].toUpperCase()}${words[2].slice(1)}` : 'Visual Vivo', 18),
    cleanShort(words[4] ? `${words[4][0].toUpperCase()}${words[4].slice(1)}` : 'Mais Cliques', 18),
  ];

  const badgeByAct: Record<string, string> = {
    hook: 'IMPACTO IMEDIATO',
    tension: 'ANTES vs DEPOIS',
    demo: 'NA PRÁTICA',
    proof: 'RESULTADO REAL',
    climax: 'VIRADA DE JOGO',
    cta: 'COMECE AGORA',
  };

  return {
    mode: args.preferAnimation !== false ? 'code_animation' : 'code_image',
    archetype,
    icon,
    badge: badgeByAct[act] || 'VISUAL STUDIO',
    title,
    subtitle,
    metricValue: metric ? metric.value : '',
    metricLabel: metric ? metric.label : '',
    beforeLabel: 'Estático e Comum',
    afterLabel: 'Dinâmico e Vivo',
    items: derivedItems,
    chartValues: [24, 36, 52, 74, 96],
    animationStyle: archetype === 'metric_chart' ? 'rise' : archetype === 'process_flow' ? 'flow' : 'reveal',
  };
}

export function normalizeCodeVisualSpec(
  raw: Record<string, unknown> | null | undefined,
  fallback: CodeVisualSpec,
  slotName?: string,
  sizeTier?: CodeSlotSizeTier
): CodeVisualSpec {
  const slot = String(slotName || 'hero').toLowerCase();
  const isBg = slot === 'bg' || slot === 'background' || slot === 'backdrop';
  if (isBg) {
    return {
      ...fallback,
      mode: raw?.mode === 'code_image' ? 'code_image' : fallback.mode,
      archetype: 'atmospheric_backdrop',
      badge: '',
      title: '',
      subtitle: '',
      items: [],
    };
  }
  const r = raw || {};
  const iconRaw = String(r.icon || '').trim();
  const icon = iconRaw in ICON_SVG_PATHS ? iconRaw : fallback.icon;
  const mode: CodeVisualKind =
    fallback.mode === 'code_animation'
      ? 'code_animation'
      : r.mode === 'code_image' || r.mode === 'code_animation'
        ? r.mode
        : fallback.mode;

  // Escudo absoluto para containers MICRO (<15% da vitrine): SEMPRE iconic_emblem limpo e legível!
  if (sizeTier === 'micro' || fallback.archetype === 'iconic_emblem') {
    const rawMetric = cleanShort(r.metricValue, 6) || cleanShort(fallback.metricValue, 6);
    const shortLabel = cleanShort(r.title, 11) || cleanShort(fallback.title, 11);
    return {
      mode,
      archetype: 'iconic_emblem',
      icon,
      badge: '',
      title: shortLabel,
      subtitle: '',
      metricValue: rawMetric,
      metricLabel: '',
      items: [],
      animationStyle: 'pulse',
    };
  }

  const validArchetypes: CodeVisualArchetype[] = [
    'iconic_emblem',
    'ui_mockup',
    'metric_chart',
    'before_after',
    'process_flow',
    'feature_showcase',
    'social_proof',
  ];
  const archRaw = String(r.archetype || '').trim() as CodeVisualArchetype;
  const archetype = validArchetypes.includes(archRaw) ? archRaw : fallback.archetype;
  const animRaw = String(r.animationStyle || '').trim() as CodeVisualAnimationStyle;
  const animationStyle: CodeVisualAnimationStyle = ['rise', 'pulse', 'flow', 'reveal', 'orbit'].includes(
    animRaw
  )
    ? animRaw
    : fallback.animationStyle || 'reveal';

  const maxItemsAllowed = sizeTier === 'compact' ? 2 : 3;
  const maxItemChars = sizeTier === 'compact' ? 16 : 22;
  const rawItems = Array.isArray(r.items)
    ? r.items.map((x) => cleanShort(x, maxItemChars)).filter(Boolean).slice(0, maxItemsAllowed)
    : [];
  const items =
    rawItems.length >= 2
      ? rawItems
      : (fallback.items || ['Passo 1', 'Passo 2', 'Passo 3']).slice(0, maxItemsAllowed);

  const rawChart = Array.isArray(r.chartValues)
    ? r.chartValues
        .map((n) => Math.max(12, Math.min(100, Math.round(Number(n) || 40))))
        .slice(0, 5)
    : [];
  const chartValues = rawChart.length >= 4 ? rawChart : fallback.chartValues || [22, 38, 56, 76, 95];

  const resolvedMetric = cleanShort(r.metricValue, 14) || fallback.metricValue || '';
  const finalArchetype: CodeVisualArchetype =
    archetype === 'metric_chart' && !resolvedMetric ? 'feature_showcase' : archetype;

  return {
    mode,
    archetype: finalArchetype,
    icon,
    badge: cleanShort(r.badge, sizeTier === 'compact' ? 14 : 20) || fallback.badge || 'DESTAQUE',
    title: cleanShort(r.title, sizeTier === 'compact' ? 18 : 26) || fallback.title || 'Destaque Visual',
    subtitle: sizeTier === 'compact' ? '' : cleanShort(r.subtitle, 50) || fallback.subtitle || '',
    metricValue: resolvedMetric,
    metricLabel: cleanShort(r.metricLabel, 18) || fallback.metricLabel || '',
    beforeLabel: cleanShort(r.beforeLabel, 18) || fallback.beforeLabel || 'Antes',
    afterLabel: cleanShort(r.afterLabel, 18) || fallback.afterLabel || 'Depois',
    items,
    chartValues,
    animationStyle,
  };
}

function getDimensionsForSlot(
  aspectRatio: string,
  slotName?: string,
  frameWidth?: number,
  frameHeight?: number,
  archetype?: CodeVisualArchetype
): { width: number; height: number } {
  const slot = String(slotName || 'hero').toLowerCase();
  if (slot === 'bg' || slot === 'background' || slot === 'backdrop') {
    if (aspectRatio === '16:9') return { width: 640, height: 360 };
    if (aspectRatio === '1:1') return { width: 480, height: 480 };
    return { width: 360, height: 640 };
  }
  const fw = Number(frameWidth || 0);
  const fh = Number(frameHeight || 0);
  // Para iconic_emblem (micro containers), mantém a proporção EXATA do slot sem distorção ou barras pretas!
  if (archetype === 'iconic_emblem' && fw >= 40 && fh >= 40) {
    const ratio = Math.max(0.5, Math.min(2.2, fw / fh));
    if (ratio >= 1) {
      return { width: 360, height: Math.max(180, Math.round(360 / ratio)) };
    }
    return { width: Math.max(180, Math.round(360 * ratio)), height: 360 };
  }
  if (fw >= 40 && fh >= 40) {
    // Mantém a proporção real do slot em 6 faixas limpas sem recortar nada!
    const ratio = fw / fh;
    if (ratio >= 1.75) return { width: 480, height: 220 };
    if (ratio >= 1.45) return { width: 480, height: 270 };
    if (ratio >= 1.15) return { width: 440, height: 330 };
    if (ratio >= 0.88) return { width: 400, height: 400 };
    if (ratio >= 0.72) return { width: 360, height: 450 };
    return { width: 320, height: 500 };
  }
  if (slot.startsWith('card')) return { width: 440, height: 330 };
  if (aspectRatio === '16:9') return { width: 480, height: 270 };
  if (aspectRatio === '4:3') return { width: 440, height: 330 };
  if (aspectRatio === '3:4') return { width: 360, height: 450 };
  if (aspectRatio === '4:5') return { width: 360, height: 440 };
  if (aspectRatio === '1:1') return { width: 400, height: 400 };
  return { width: 380, height: 380 };
}

function buildSvgAndGsap(
  spec: CodeVisualSpec,
  width: number,
  height: number,
  pal: ReturnType<typeof resolvePalette>,
  uidPrefix: string
): { svgMarkup: string; gsapJs: string } {
  const gBg = `${uidPrefix}_bg`;
  const gAcc = `${uidPrefix}_acc`;
  const gGlow = `${uidPrefix}_glow`;
  const gGlow2 = `${uidPrefix}_glow2`;
  const gCard = `${uidPrefix}_card`;
  const font = "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif";

  const defs = `<defs>
    <linearGradient id="${gBg}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.bgDark}"/>
      <stop offset="55%" stop-color="${pal.bgMid}"/>
      <stop offset="100%" stop-color="#050507"/>
    </linearGradient>
    <linearGradient id="${gAcc}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.primary}"/>
      <stop offset="100%" stop-color="${pal.accent}"/>
    </linearGradient>
    <linearGradient id="${gCard}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.09)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0.02)"/>
    </linearGradient>
    <radialGradient id="${gGlow}" cx="50%" cy="35%" r="60%">
      <stop offset="0%" stop-color="${hexToRgba(pal.primary, 0.36)}"/>
      <stop offset="55%" stop-color="${hexToRgba(pal.accent, 0.12)}"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </radialGradient>
    <radialGradient id="${gGlow2}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${hexToRgba(pal.accent, 0.32)}"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </radialGradient>
  </defs>`;

  const cx = width / 2;
  const cy = height / 2;
  let body = '';
  let gsapJs = '';

  if (spec.archetype === 'atmospheric_backdrop') {
    const gridLines: string[] = [];
    const step = 36;
    for (let x = step; x < width; x += step) {
      gridLines.push(
        `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="rgba(255,255,255,0.04)" stroke-width="1"/>`
      );
    }
    for (let y = step; y < height; y += step) {
      gridLines.push(
        `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="rgba(255,255,255,0.04)" stroke-width="1"/>`
      );
    }
    const rMain = Math.round(Math.min(width, height) * 0.38);
    body = `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <g class="vtc-grid">${gridLines.join('')}</g>
      <ellipse class="vtc-glow-a" cx="${Math.round(width * 0.25)}" cy="${Math.round(height * 0.24)}" rx="${Math.round(width * 0.65)}" ry="${Math.round(height * 0.42)}" fill="url(#${gGlow})"/>
      <ellipse class="vtc-glow-b" cx="${Math.round(width * 0.8)}" cy="${Math.round(height * 0.78)}" rx="${Math.round(width * 0.55)}" ry="${Math.round(height * 0.38)}" fill="url(#${gGlow2})"/>
      <g class="vtc-rings" transform="translate(${cx} ${cy})">
        <circle r="${rMain}" fill="none" stroke="${hexToRgba(pal.primary, 0.22)}" stroke-width="1.2" stroke-dasharray="6 10"/>
        <circle r="${Math.round(rMain * 0.72)}" fill="none" stroke="${hexToRgba(pal.accent, 0.16)}" stroke-width="1"/>
      </g>
      <polygon class="vtc-beam" points="${Math.round(width * 0.12)},0 ${Math.round(width * 0.38)},0 ${Math.round(width * 0.78)},${height} ${Math.round(width * 0.48)},${height}" fill="${hexToRgba(pal.primary, 0.05)}"/>
      <circle class="vtc-orb-1" cx="${Math.round(width * 0.18)}" cy="${Math.round(height * 0.72)}" r="4" fill="${pal.primary}" opacity="0.65"/>
      <circle class="vtc-orb-2" cx="${Math.round(width * 0.84)}" cy="${Math.round(height * 0.28)}" r="3.5" fill="${pal.accent}" opacity="0.7"/>
      <circle class="vtc-orb-3" cx="${Math.round(width * 0.72)}" cy="${Math.round(height * 0.62)}" r="2.5" fill="#FFFFFF" opacity="0.45"/>
    `;
    gsapJs = `
      var d = Math.max(1.5, Number(dur) || 4);
      var rings = el.querySelector('.vtc-rings');
      var glowA = el.querySelector('.vtc-glow-a');
      var glowB = el.querySelector('.vtc-glow-b');
      var orbs = el.querySelectorAll('.vtc-orb-1,.vtc-orb-2,.vtc-orb-3');
      if (rings) tl.to(rings, { rotation: 24, svgOrigin: '${cx} ${cy}', duration: d, ease: 'none' }, 0);
      if (glowA) tl.to(glowA, { opacity: 0.72, scale: 1.08, transformOrigin: 'center center', duration: d * 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0);
      if (glowB) tl.to(glowB, { opacity: 0.68, scale: 1.1, transformOrigin: 'center center', duration: d * 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.2);
      if (orbs.length) tl.to(orbs, { y: -14, opacity: 0.95, stagger: 0.15, duration: d * 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0);
    `;
  } else if (spec.archetype === 'iconic_emblem') {
    // Layout exclusivo para MICRO CONTAINERS (<15% da vitrine): 1 emblema/ícone gigante + brilho da marca + (opcional) 1 número/sigla grande e ZERO texto miúdo!
    const minDim = Math.min(width, height);
    const shortMetric = cleanShort(spec.metricValue, 6);
    const hasBigMetric = Boolean(shortMetric && shortMetric.length <= 6);
    const hasShortTag = !hasBigMetric && Boolean(spec.title && spec.title.length <= 10 && minDim >= 210);
    const hasBottomLabel = hasBigMetric || hasShortTag;
    const medCy = hasBottomLabel ? Math.round(height * 0.41) : cy;
    const rOuter = Math.round(minDim * (hasBottomLabel ? 0.34 : 0.40));
    const rMed = Math.round(minDim * (hasBottomLabel ? 0.25 : 0.30));
    const iconSize = Math.round(rMed * 1.15);
    const labelText = hasBigMetric ? shortMetric : cleanShort(spec.title, 10).toUpperCase();
    const labelFontSize = hasBigMetric
      ? Math.max(26, Math.round(minDim * 0.155))
      : Math.max(18, Math.round(minDim * 0.095));
    const labelY = Math.round(height * 0.84);

    body = `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse class="vtc-glow-a" cx="${cx}" cy="${medCy}" rx="${Math.round(width * 0.68)}" ry="${Math.round(height * 0.52)}" fill="url(#${gGlow})"/>
      <g class="vtc-orbit" transform="translate(${cx} ${medCy})">
        <circle r="${rOuter}" fill="none" stroke="${hexToRgba(pal.primary, 0.34)}" stroke-width="2" stroke-dasharray="8 10"/>
        <circle cx="${rOuter}" cy="0" r="5" fill="${pal.primary}"/>
        <circle cx="-${rOuter}" cy="0" r="4" fill="${pal.accent}"/>
      </g>
      <g class="vtc-medallion">
        <circle cx="${cx}" cy="${medCy}" r="${rMed}" fill="${pal.surface}" stroke="url(#${gAcc})" stroke-width="3.2"/>
        <circle cx="${cx}" cy="${medCy}" r="${Math.round(rMed * 0.82)}" fill="${hexToRgba(pal.primary, 0.16)}"/>
        ${renderIconSvg(spec.icon, Math.round(cx - iconSize / 2), Math.round(medCy - iconSize / 2), iconSize, pal.primary, 2.2)}
      </g>
      ${
        hasBottomLabel
          ? `<text class="vtc-metric" x="${cx}" y="${labelY}" text-anchor="middle" fill="${hasBigMetric ? `url(#${gAcc})` : pal.textMain}" font-family="${font}" font-size="${labelFontSize}" font-weight="900" letter-spacing="${hasBigMetric ? '-0.5' : '0.8'}">${escXml(labelText)}</text>`
          : ''
      }
    `;
    gsapJs = `
      var d = Math.max(1.2, Number(dur) || 4);
      var orb = el.querySelector('.vtc-orbit');
      var med = el.querySelector('.vtc-medallion');
      var met = el.querySelector('.vtc-metric');
      if (orb) tl.to(orb, { rotation: 60, svgOrigin: '${cx} ${medCy}', duration: d, ease: 'none' }, 0);
      if (med) tl.fromTo(med, { opacity: 0, scale: 0.55, transformOrigin: 'center center' }, { opacity: 1, scale: 1, duration: 0.48, ease: 'back.out(1.8)' }, 0.04);
      if (med) tl.to(med, { scale: 1.05, transformOrigin: 'center center', duration: d * 0.45, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.55);
      if (met) tl.fromTo(met, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.36, ease: 'power3.out' }, 0.22);
    `;
  } else if (spec.archetype === 'metric_chart') {
    const isWideCard = width / Math.max(1, height) >= 1.25;
    const pad = isWideCard ? 16 : 22;
    const cardW = width - pad * 2;
    const cardH = height - pad * 2;
    const vals = (spec.chartValues && spec.chartValues.length >= 4 ? spec.chartValues : [24, 38, 56, 76, 95]).slice(0, 5);

    const chartX = isWideCard ? pad + Math.round(cardW * 0.48) : pad + 24;
    const chartW = isWideCard ? cardW - Math.round(cardW * 0.48) - 20 : cardW - 48;
    const chartBottom = pad + cardH - (isWideCard ? 26 : 34);
    const chartMaxH = isWideCard
      ? Math.max(68, cardH - 64)
      : Math.max(82, Math.round(cardH * 0.36));
    const barGap = isWideCard ? 9 : 14;
    const barW = Math.max(14, Math.floor((chartW - barGap * (vals.length - 1)) / vals.length));

    const barsSvg = vals
      .map((v, i) => {
        const bh = Math.max(14, Math.round((v / 100) * chartMaxH));
        const bx = chartX + i * (barW + barGap);
        const by = chartBottom - bh;
        const isLast = i === vals.length - 1;
        return `
          <rect class="vtc-bar" x="${bx}" y="${by}" width="${barW}" height="${bh}" rx="6" fill="${
            isLast ? `url(#${gAcc})` : hexToRgba(pal.primary, 0.28 + i * 0.12)
          }" stroke="${isLast ? pal.primary : 'rgba(255,255,255,0.12)'}" stroke-width="${isLast ? 1.5 : 1}"/>
          <text x="${bx + barW / 2}" y="${chartBottom + 14}" text-anchor="middle" fill="${pal.textMuted}" font-family="${font}" font-size="9.5" font-weight="700">0${i + 1}</text>
        `;
      })
      .join('');

    const pts = vals.map((v, i) => {
      const px = Math.round(chartX + i * (barW + barGap) + barW / 2);
      const py = Math.round(chartBottom - Math.max(14, Math.round((v / 100) * chartMaxH)) - 9);
      return { px, py };
    });
    const polyPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.px},${p.py}`).join(' ');
    const lastPt = pts[pts.length - 1];

    body = isWideCard
      ? `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse cx="${Math.round(width * 0.72)}" cy="${cy}" rx="${Math.round(width * 0.48)}" ry="${Math.round(height * 0.55)}" fill="url(#${gGlow})"/>
      <g class="vtc-card">
        <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="${pal.surface}" stroke="rgba(255,255,255,0.14)" stroke-width="1.2"/>
        <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="url(#${gCard})"/>
        <rect x="${pad + 16}" y="${pad + 16}" width="124" height="22" rx="11" fill="${hexToRgba(pal.primary, 0.16)}" stroke="${hexToRgba(pal.primary, 0.42)}" stroke-width="1"/>
        <text x="${pad + 26}" y="${pad + 30.5}" fill="${pal.primary}" font-family="${font}" font-size="9.5" font-weight="800" letter-spacing="0.7">${escXml(cleanShort((spec.badge || 'RESULTADO').toUpperCase(), 15))}</text>
        <text class="vtc-metric" x="${pad + 16}" y="${pad + Math.round(cardH * 0.56)}" fill="url(#${gAcc})" font-family="${font}" font-size="${height <= 230 ? 36 : 42}" font-weight="900" letter-spacing="-1">${escXml(cleanShort(spec.metricValue || '+312%', 10))}</text>
        <text x="${pad + 16}" y="${pad + Math.round(cardH * 0.74)}" fill="${pal.textMain}" font-family="${font}" font-size="13.5" font-weight="800">${escXml(cleanShort(spec.title || spec.metricLabel, 21))}</text>
        <text x="${pad + 16}" y="${pad + Math.round(cardH * 0.88)}" fill="${pal.textMuted}" font-family="${font}" font-size="10.5" font-weight="500">${escXml(cleanShort(spec.subtitle || spec.metricLabel, 28))}</text>
        <line x1="${chartX}" y1="${chartBottom - chartMaxH}" x2="${chartX + chartW}" y2="${chartBottom - chartMaxH}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 5"/>
        <line x1="${chartX}" y1="${chartBottom - Math.round(chartMaxH / 2)}" x2="${chartX + chartW}" y2="${chartBottom - Math.round(chartMaxH / 2)}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 5"/>
        <line x1="${chartX}" y1="${chartBottom}" x2="${chartX + chartW}" y2="${chartBottom}" stroke="rgba(255,255,255,0.16)"/>
        ${barsSvg}
        <path class="vtc-trend" d="${polyPath}" fill="none" stroke="${pal.accent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <circle class="vtc-peak-halo" cx="${lastPt.px}" cy="${lastPt.py}" r="10" fill="${hexToRgba(pal.accent, 0.25)}"/>
        <circle class="vtc-peak-dot" cx="${lastPt.px}" cy="${lastPt.py}" r="4.5" fill="#FFFFFF" stroke="${pal.accent}" stroke-width="2.2"/>
      </g>
    `
      : `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse cx="${cx}" cy="${Math.round(height * 0.28)}" rx="${Math.round(width * 0.6)}" ry="${Math.round(height * 0.35)}" fill="url(#${gGlow})"/>
      <g class="vtc-card">
        <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="${pal.surface}" stroke="rgba(255,255,255,0.14)" stroke-width="1.2"/>
        <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="url(#${gCard})"/>
        <rect x="${pad + 20}" y="${pad + 20}" width="134" height="24" rx="12" fill="${hexToRgba(pal.primary, 0.16)}" stroke="${hexToRgba(pal.primary, 0.42)}" stroke-width="1"/>
        <text x="${pad + 32}" y="${pad + 36}" fill="${pal.primary}" font-family="${font}" font-size="10" font-weight="800" letter-spacing="0.8">${escXml(cleanShort((spec.badge || 'RESULTADO').toUpperCase(), 16))}</text>
        <circle cx="${pad + cardW - 36}" cy="${pad + 36}" r="18" fill="${hexToRgba(pal.accent, 0.16)}" stroke="${hexToRgba(pal.accent, 0.45)}" stroke-width="1"/>
        ${renderIconSvg(spec.icon, pad + cardW - 46, pad + 26, 20, pal.accent)}
        <text class="vtc-metric" x="${pad + 22}" y="${pad + 96}" fill="url(#${gAcc})" font-family="${font}" font-size="42" font-weight="900" letter-spacing="-1">${escXml(cleanShort(spec.metricValue || '+312%', 12))}</text>
        <text x="${pad + 22}" y="${pad + 120}" fill="${pal.textMain}" font-family="${font}" font-size="15" font-weight="700">${escXml(cleanShort(spec.title || spec.metricLabel, 24))}</text>
        <text x="${pad + 22}" y="${pad + 139}" fill="${pal.textMuted}" font-family="${font}" font-size="11.5" font-weight="500">${escXml(cleanShort(spec.subtitle || spec.metricLabel, 38))}</text>
        <line x1="${chartX}" y1="${chartBottom - chartMaxH}" x2="${chartX + chartW}" y2="${chartBottom - chartMaxH}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 5"/>
        <line x1="${chartX}" y1="${chartBottom - Math.round(chartMaxH / 2)}" x2="${chartX + chartW}" y2="${chartBottom - Math.round(chartMaxH / 2)}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 5"/>
        <line x1="${chartX}" y1="${chartBottom}" x2="${chartX + chartW}" y2="${chartBottom}" stroke="rgba(255,255,255,0.16)"/>
        ${barsSvg}
        <path class="vtc-trend" d="${polyPath}" fill="none" stroke="${pal.accent}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle class="vtc-peak-halo" cx="${lastPt.px}" cy="${lastPt.py}" r="11" fill="${hexToRgba(pal.accent, 0.25)}"/>
        <circle class="vtc-peak-dot" cx="${lastPt.px}" cy="${lastPt.py}" r="5" fill="#FFFFFF" stroke="${pal.accent}" stroke-width="2.5"/>
      </g>
    `;
    gsapJs = `
      var d = Math.max(1.2, Number(dur) || 4);
      var card = el.querySelector('.vtc-card');
      var bars = el.querySelectorAll('.vtc-bar');
      var metric = el.querySelector('.vtc-metric');
      var trend = el.querySelector('.vtc-trend');
      var halo = el.querySelector('.vtc-peak-halo');
      if (card) tl.fromTo(card, { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'expo.out' }, 0);
      if (metric) tl.fromTo(metric, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out' }, 0.14);
      if (bars.length) tl.fromTo(bars, { scaleY: 0.08, transformOrigin: '50% 100%', opacity: 0.2 }, { scaleY: 1, opacity: 1, duration: 0.55, stagger: 0.08, ease: 'back.out(1.2)' }, 0.2);
      if (trend && trend.getTotalLength) {
        var len = trend.getTotalLength();
        tl.fromTo(trend, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.75, ease: 'power2.out' }, 0.35);
      }
      if (halo) tl.to(halo, { scale: 1.45, opacity: 0.5, transformOrigin: 'center center', duration: 0.9, yoyo: true, repeat: Math.max(1, Math.floor(d / 1.2)), ease: 'sine.inOut' }, 0.85);
    `;
  } else if (spec.archetype === 'ui_mockup') {
    const isWideCard = width / Math.max(1, height) >= 1.25;
    const pad = isWideCard ? 14 : 20;
    const winW = width - pad * 2;
    const winH = height - pad * 2;
    const rows = (spec.items && spec.items.length > 0 ? spec.items : ['Anúncio em Vídeo IA', 'Narração Natural', 'Pronto em 15s']).slice(0, 3);

    if (isWideCard) {
      const leftW = Math.round(winW * 0.44);
      const rightX = pad + leftW + 8;
      const rightW = winW - leftW - 22;
      const rowStartY = pad + 44;
      const rowGap = 8;
      const rowH = Math.max(36, Math.floor((winH - 58 - rowGap * (rows.length - 1)) / rows.length));
      const wideRowsSvg = rows
        .map((item, i) => {
          const ry = rowStartY + i * (rowH + rowGap);
          const pct = 60 + i * 15;
          return `
            <g class="vtc-row">
              <rect x="${rightX}" y="${ry}" width="${rightW}" height="${rowH}" rx="10" fill="rgba(255,255,255,0.045)" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
              <rect x="${rightX + 8}" y="${ry + Math.round((rowH - 22) / 2)}" width="22" height="22" rx="6" fill="${hexToRgba(i === 2 ? pal.accent : pal.primary, 0.2)}"/>
              ${renderIconSvg(i === 0 ? spec.icon : i === 1 ? 'zap' : 'check', rightX + 12, ry + Math.round((rowH - 14) / 2), 14, i === 2 ? pal.accent : pal.primary)}
              <text x="${rightX + 38}" y="${ry + Math.round(rowH * 0.46)}" fill="${pal.textMain}" font-family="${font}" font-size="11" font-weight="700">${escXml(cleanShort(item, 20))}</text>
              <rect x="${rightX + 38}" y="${ry + Math.round(rowH * 0.68)}" width="${rightW - 48}" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>
              <rect class="vtc-prog" x="${rightX + 38}" y="${ry + Math.round(rowH * 0.68)}" width="${Math.round(((rightW - 48) * pct) / 100)}" height="5" rx="2.5" fill="url(#${gAcc})"/>
            </g>
          `;
        })
        .join('');
      const ctaY = pad + winH - 42;
      body = `
        <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
        <ellipse cx="${Math.round(width * 0.3)}" cy="${cy}" rx="${Math.round(width * 0.55)}" ry="${Math.round(height * 0.55)}" fill="url(#${gGlow})"/>
        <g class="vtc-window">
          <rect x="${pad}" y="${pad}" width="${winW}" height="${winH}" rx="${pal.radius}" fill="${pal.surface}" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
          <rect x="${pad}" y="${pad}" width="${winW}" height="32" rx="${pal.radius}" fill="rgba(255,255,255,0.04)"/>
          <circle cx="${pad + 16}" cy="${pad + 16}" r="4" fill="#F87171"/>
          <circle cx="${pad + 28}" cy="${pad + 16}" r="4" fill="#FBBF24"/>
          <circle cx="${pad + 40}" cy="${pad + 16}" r="4" fill="#34D399"/>
          <text x="${pad + 56}" y="${pad + 19.5}" fill="${pal.textMuted}" font-family="${font}" font-size="9.5" font-weight="700">${escXml(cleanShort(spec.badge || 'STUDIO ATIVO', 24))}</text>
          <circle cx="${pad + 30}" cy="${pad + 68}" r="18" fill="${hexToRgba(pal.primary, 0.2)}" stroke="${hexToRgba(pal.primary, 0.5)}" stroke-width="1.2"/>
          ${renderIconSvg(spec.icon, pad + 21, pad + 59, 18, pal.primary)}
          <text x="${pad + 16}" y="${pad + 112}" fill="${pal.textMain}" font-family="${font}" font-size="15" font-weight="900">${escXml(cleanShort(spec.title, 20))}</text>
          <text x="${pad + 16}" y="${pad + 130}" fill="${pal.textMuted}" font-family="${font}" font-size="10.5" font-weight="500">${escXml(cleanShort(spec.subtitle, 26))}</text>
          <g class="vtc-cta">
            <rect x="${pad + 14}" y="${ctaY}" width="${leftW - 22}" height="30" rx="9" fill="url(#${gAcc})"/>
            <text x="${pad + 14 + (leftW - 22) / 2}" y="${ctaY + 19}" text-anchor="middle" fill="#05070D" font-family="${font}" font-size="11" font-weight="900">${escXml(cleanShort(spec.metricValue || 'ATIVAR AGORA', 16))}</text>
          </g>
          ${wideRowsSvg}
        </g>
      `;
    } else {
    const rowStartY = pad + 114;
    const rowH = Math.max(40, Math.min(54, Math.floor((winH - 180) / Math.max(2, rows.length))));
    const rowsSvg = rows
      .map((item, i) => {
        const ry = rowStartY + i * (rowH + 8);
        const pct = 58 + i * 16;
        return `
          <g class="vtc-row">
            <rect x="${pad + 18}" y="${ry}" width="${winW - 36}" height="${rowH}" rx="12" fill="rgba(255,255,255,0.045)" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
            <rect x="${pad + 28}" y="${ry + Math.round((rowH - 26) / 2)}" width="26" height="26" rx="8" fill="${hexToRgba(i === 2 ? pal.accent : pal.primary, 0.2)}"/>
            ${renderIconSvg(i === 0 ? spec.icon : i === 1 ? 'zap' : 'check', pad + 33, ry + Math.round((rowH - 16) / 2), 16, i === 2 ? pal.accent : pal.primary)}
            <text x="${pad + 64}" y="${ry + Math.round(rowH * 0.46)}" fill="${pal.textMain}" font-family="${font}" font-size="12" font-weight="700">${escXml(cleanShort(item, 22))}</text>
            <rect x="${pad + 64}" y="${ry + Math.round(rowH * 0.65)}" width="${winW - 102}" height="5.5" rx="3" fill="rgba(255,255,255,0.08)"/>
            <rect class="vtc-prog" x="${pad + 64}" y="${ry + Math.round(rowH * 0.65)}" width="${Math.round(((winW - 102) * pct) / 100)}" height="5.5" rx="3" fill="url(#${gAcc})"/>
          </g>
        `;
      })
      .join('');

    const ctaY = pad + winH - 48;
    body = `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse cx="${cx}" cy="${Math.round(height * 0.22)}" rx="${Math.round(width * 0.62)}" ry="${Math.round(height * 0.36)}" fill="url(#${gGlow})"/>
      <g class="vtc-window">
        <rect x="${pad}" y="${pad}" width="${winW}" height="${winH}" rx="${pal.radius}" fill="${pal.surface}" stroke="rgba(255,255,255,0.16)" stroke-width="1.3"/>
        <rect x="${pad}" y="${pad}" width="${winW}" height="34" rx="${pal.radius}" fill="rgba(255,255,255,0.04)"/>
        <circle cx="${pad + 18}" cy="${pad + 17}" r="4.5" fill="#F87171"/>
        <circle cx="${pad + 32}" cy="${pad + 17}" r="4.5" fill="#FBBF24"/>
        <circle cx="${pad + 46}" cy="${pad + 17}" r="4.5" fill="#34D399"/>
        <rect x="${pad + 64}" y="${pad + 9}" width="${winW - 84}" height="16" rx="8" fill="rgba(255,255,255,0.06)"/>
        <text x="${pad + 74}" y="${pad + 20.5}" fill="${pal.textMuted}" font-family="${font}" font-size="9" font-weight="600">${escXml(cleanShort(spec.badge || 'STUDIO ATIVO', 24))}</text>
        <circle cx="${pad + 36}" cy="${pad + 72}" r="18" fill="${hexToRgba(pal.primary, 0.2)}" stroke="${hexToRgba(pal.primary, 0.5)}" stroke-width="1.2"/>
        ${renderIconSvg(spec.icon, pad + 27, pad + 63, 18, pal.primary)}
        <text x="${pad + 64}" y="${pad + 69}" fill="${pal.textMain}" font-family="${font}" font-size="15" font-weight="800">${escXml(cleanShort(spec.title, 20))}</text>
        <text x="${pad + 64}" y="${pad + 88}" fill="${pal.textMuted}" font-family="${font}" font-size="10.5" font-weight="500">${escXml(cleanShort(spec.subtitle, 30))}</text>
        ${rowsSvg}
        <g class="vtc-cta">
          <rect x="${pad + 18}" y="${ctaY}" width="${winW - 36}" height="34" rx="10" fill="url(#${gAcc})"/>
          <text x="${cx}" y="${ctaY + 21}" text-anchor="middle" fill="#05070D" font-family="${font}" font-size="12" font-weight="900">${escXml(cleanShort(spec.metricValue ? `${spec.metricValue} · ATIVAR` : 'ATIVO EM 1 CLIQUE', 22))}</text>
        </g>
      </g>
    `;
    }
    gsapJs = `
      var d = Math.max(1.2, Number(dur) || 4);
      var win = el.querySelector('.vtc-window');
      var rows = el.querySelectorAll('.vtc-row');
      var progs = el.querySelectorAll('.vtc-prog');
      var toast = el.querySelector('.vtc-toast');
      var cta = el.querySelector('.vtc-cta');
      if (win) tl.fromTo(win, { opacity: 0, y: 20, scale: 0.95 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'expo.out' }, 0);
      if (rows.length) tl.fromTo(rows, { opacity: 0, x: -16 }, { opacity: 1, x: 0, stagger: 0.12, duration: 0.4, ease: 'power3.out' }, 0.18);
      if (progs.length) tl.fromTo(progs, { scaleX: 0.05, transformOrigin: '0% 50%' }, { scaleX: 1, stagger: 0.12, duration: 0.6, ease: 'power2.out' }, 0.3);
      if (toast) tl.fromTo(toast, { opacity: 0, scale: 0.7, y: -10 }, { opacity: 1, scale: 1, y: 0, duration: 0.45, ease: 'back.out(1.7)' }, 0.55);
      if (cta) tl.to(cta, { scale: 1.03, transformOrigin: 'center center', duration: 0.75, yoyo: true, repeat: Math.max(1, Math.floor(d / 1.4)), ease: 'sine.inOut' }, 0.75);
    `;
  } else if (spec.archetype === 'before_after') {
    const isWide = width > height;
    const pad = isWide ? 16 : 20;
    const cardW = width - pad * 2;
    const topBand = isWide ? 32 : 36;
    const panelW = isWide ? Math.floor((cardW - 26) / 2) : cardW;
    const panelH = isWide ? height - pad * 2 - topBand : Math.floor((height - pad * 2 - topBand - 34) / 2);
    const p1X = pad;
    const p1Y = pad + topBand;
    const p2X = isWide ? pad + panelW + 26 : pad;
    const p2Y = isWide ? p1Y : p1Y + panelH + 34;

    body = `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse cx="${cx}" cy="${Math.round(height * 0.72)}" rx="${Math.round(width * 0.65)}" ry="${Math.round(height * 0.36)}" fill="url(#${gGlow})"/>
      <rect x="${pad}" y="${pad}" width="150" height="24" rx="12" fill="${hexToRgba(pal.primary, 0.16)}" stroke="${hexToRgba(pal.primary, 0.4)}" stroke-width="1"/>
      <text x="${pad + 14}" y="${pad + 16}" fill="${pal.primary}" font-family="${font}" font-size="10" font-weight="800" letter-spacing="0.8">${escXml((spec.badge || 'COMPARATIVO').toUpperCase())}</text>
      <g class="vtc-before">
        <rect x="${p1X}" y="${p1Y}" width="${panelW}" height="${panelH}" rx="${pal.radius}" fill="rgba(255,255,255,0.03)" stroke="rgba(248,113,113,0.34)" stroke-width="1.2"/>
        <rect x="${p1X + 16}" y="${p1Y + 16}" width="66" height="22" rx="11" fill="rgba(248,113,113,0.16)"/>
        <text x="${p1X + 49}" y="${p1Y + 31}" text-anchor="middle" fill="#FCA5A5" font-family="${font}" font-size="10" font-weight="800">ANTES</text>
        <text x="${p1X + 16}" y="${p1Y + 66}" fill="#CBD5E1" font-family="${font}" font-size="16" font-weight="800">${escXml(cleanShort(spec.beforeLabel || 'Comum e Estático', 22))}</text>
        <rect x="${p1X + 16}" y="${p1Y + 84}" width="${Math.round(panelW * 0.42)}" height="8" rx="4" fill="rgba(248,113,113,0.35)"/>
        <rect x="${p1X + 16}" y="${p1Y + 100}" width="${Math.round(panelW * 0.28)}" height="8" rx="4" fill="rgba(148,163,184,0.2)"/>
      </g>
      <g class="vtc-arrow">
        <circle cx="${isWide ? p1X + panelW + 14 : cx}" cy="${isWide ? p1Y + panelH / 2 : p1Y + panelH + 20}" r="16" fill="url(#${gAcc})"/>
        <text x="${isWide ? p1X + panelW + 14 : cx}" y="${(isWide ? p1Y + panelH / 2 : p1Y + panelH + 20) + 5}" text-anchor="middle" fill="#05070D" font-family="${font}" font-size="15" font-weight="900">${isWide ? '→' : '↓'}</text>
      </g>
      <g class="vtc-after">
        <rect x="${p2X}" y="${p2Y}" width="${panelW}" height="${panelH}" rx="${pal.radius}" fill="${pal.surface}" stroke="${pal.primary}" stroke-width="1.8"/>
        <rect x="${p2X}" y="${p2Y}" width="${panelW}" height="${panelH}" rx="${pal.radius}" fill="url(#${gCard})"/>
        <rect x="${p2X + 16}" y="${p2Y + 16}" width="74" height="22" rx="11" fill="${hexToRgba(pal.primary, 0.22)}"/>
        <text x="${p2X + 53}" y="${p2Y + 31}" text-anchor="middle" fill="${pal.primary}" font-family="${font}" font-size="10" font-weight="900">DEPOIS</text>
        ${renderIconSvg(spec.icon, p2X + panelW - 42, p2Y + 16, 22, pal.accent)}
        <text x="${p2X + 16}" y="${p2Y + 66}" fill="${pal.textMain}" font-family="${font}" font-size="17" font-weight="900">${escXml(cleanShort(spec.afterLabel || spec.title, 22))}</text>
        <rect class="vtc-after-bar" x="${p2X + 16}" y="${p2Y + 84}" width="${Math.round(panelW * 0.82)}" height="9" rx="4.5" fill="url(#${gAcc})"/>
        <text x="${p2X + 16}" y="${p2Y + 116}" fill="${pal.accent}" font-family="${font}" font-size="13" font-weight="800">${escXml(cleanShort(spec.metricValue ? `${spec.metricValue} ${spec.metricLabel || ''}`.trim() : spec.subtitle, 30))}</text>
      </g>
    `;
    gsapJs = `
      var bef = el.querySelector('.vtc-before');
      var arr = el.querySelector('.vtc-arrow');
      var aft = el.querySelector('.vtc-after');
      var bar = el.querySelector('.vtc-after-bar');
      if (bef) tl.fromTo(bef, { opacity: 0, y: -14 }, { opacity: 0.82, y: 0, duration: 0.4, ease: 'power2.out' }, 0);
      if (arr) tl.fromTo(arr, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }, 0.28);
      if (aft) tl.fromTo(aft, { opacity: 0, y: 20, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.4)' }, 0.42);
      if (bar) tl.fromTo(bar, { scaleX: 0.05, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.55, ease: 'expo.out' }, 0.58);
    `;
  } else if (spec.archetype === 'process_flow') {
    const isWideCard = width / Math.max(1, height) >= 1.25;
    const pad = isWideCard ? 16 : 22;
    const steps = (spec.items && spec.items.length >= 3 ? spec.items : ['1. Ideia', '2. Estilo IA', '3. Vídeo Pronto']).slice(0, 3);
    const stepIcons = [spec.icon, 'layers', 'check'];

    if (isWideCard) {
      const gap = 14;
      const boxW = Math.floor((width - pad * 2 - gap * 2) / 3);
      const boxY = pad + 52;
      const boxH = Math.max(96, height - boxY - pad);
      const nodesSvg = steps
        .map((stLabel, i) => {
          const nx = pad + i * (boxW + gap);
          const isLast = i === steps.length - 1;
          return `
            ${
              i < steps.length - 1
                ? `<line class="vtc-conn" x1="${nx + boxW}" y1="${boxY + boxH / 2}" x2="${nx + boxW + gap}" y2="${boxY + boxH / 2}" stroke="url(#${gAcc})" stroke-width="2.5" stroke-dasharray="4 3"/>`
                : ''
            }
            <g class="vtc-node">
              <rect x="${nx}" y="${boxY}" width="${boxW}" height="${boxH}" rx="${pal.radius}" fill="${pal.surface}" stroke="${isLast ? pal.primary : 'rgba(255,255,255,0.14)'}" stroke-width="${isLast ? 1.7 : 1.1}"/>
              <circle cx="${nx + boxW / 2}" cy="${boxY + Math.round(boxH * 0.34)}" r="18" fill="${isLast ? `url(#${gAcc})` : hexToRgba(pal.primary, 0.18)}" stroke="${hexToRgba(pal.primary, 0.5)}" stroke-width="1"/>
              ${renderIconSvg(stepIcons[i], nx + boxW / 2 - 9, boxY + Math.round(boxH * 0.34) - 9, 18, isLast ? '#05070D' : pal.primary)}
              <text x="${nx + boxW / 2}" y="${boxY + Math.round(boxH * 0.67)}" text-anchor="middle" fill="${pal.primary}" font-family="${font}" font-size="9.5" font-weight="800">PASSO 0${i + 1}</text>
              <text x="${nx + boxW / 2}" y="${boxY + Math.round(boxH * 0.85)}" text-anchor="middle" fill="${pal.textMain}" font-family="${font}" font-size="11.5" font-weight="800">${escXml(cleanShort(stLabel, 15))}</text>
            </g>
          `;
        })
        .join('');
      body = `
        <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
        <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(width * 0.6)}" ry="${Math.round(height * 0.5)}" fill="url(#${gGlow})"/>
        <text x="${pad}" y="${pad + 15}" fill="${pal.primary}" font-family="${font}" font-size="9.5" font-weight="800" letter-spacing="1">${escXml(cleanShort((spec.badge || 'FLUXO AUTOMÁTICO').toUpperCase(), 20))}</text>
        <text x="${pad}" y="${pad + 38}" fill="${pal.textMain}" font-family="${font}" font-size="17" font-weight="900">${escXml(cleanShort(spec.title, 28))}</text>
        ${nodesSvg}
      `;
    } else {
    const stepH = Math.max(56, Math.min(78, Math.floor((height - pad * 2 - 96) / 3)));
    const startY = pad + 72;
    const cardW = width - pad * 2;

    const nodesSvg = steps
      .map((stLabel, i) => {
        const ny = startY + i * (stepH + 14);
        const isLast = i === steps.length - 1;
        return `
          ${
            i < steps.length - 1
              ? `<line class="vtc-conn" x1="${pad + 34}" y1="${ny + stepH}" x2="${pad + 34}" y2="${ny + stepH + 14}" stroke="url(#${gAcc})" stroke-width="2.5" stroke-dasharray="4 4"/>`
              : ''
          }
          <g class="vtc-node">
            <rect x="${pad}" y="${ny}" width="${cardW}" height="${stepH}" rx="${pal.radius}" fill="${pal.surface}" stroke="${isLast ? pal.primary : 'rgba(255,255,255,0.14)'}" stroke-width="${isLast ? 1.7 : 1.1}"/>
            <circle cx="${pad + 34}" cy="${ny + stepH / 2}" r="17" fill="${isLast ? `url(#${gAcc})` : hexToRgba(pal.primary, 0.18)}" stroke="${hexToRgba(pal.primary, 0.5)}" stroke-width="1"/>
            ${renderIconSvg(stepIcons[i], pad + 25, ny + stepH / 2 - 9, 18, isLast ? '#05070D' : pal.primary)}
            <text x="${pad + 62}" y="${ny + stepH / 2 - 4}" fill="${pal.primary}" font-family="${font}" font-size="9.5" font-weight="800" letter-spacing="0.8">PASSO 0${i + 1}</text>
            <text x="${pad + 62}" y="${ny + stepH / 2 + 13}" fill="${pal.textMain}" font-family="${font}" font-size="14" font-weight="800">${escXml(cleanShort(stLabel, 22))}</text>
          </g>
        `;
      })
      .join('');

    body = `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(width * 0.6)}" ry="${Math.round(height * 0.45)}" fill="url(#${gGlow})"/>
      <text x="${pad}" y="${pad + 16}" fill="${pal.primary}" font-family="${font}" font-size="10" font-weight="800" letter-spacing="1">${escXml(cleanShort((spec.badge || 'FLUXO AUTOMÁTICO').toUpperCase(), 20))}</text>
      <text x="${pad}" y="${pad + 42}" fill="${pal.textMain}" font-family="${font}" font-size="18.5" font-weight="900">${escXml(cleanShort(spec.title, 24))}</text>
      <text x="${pad}" y="${pad + 59}" fill="${pal.textMuted}" font-family="${font}" font-size="11" font-weight="500">${escXml(cleanShort(spec.subtitle, 38))}</text>
      ${nodesSvg}
    `;
    }
    gsapJs = `
      var nodes = el.querySelectorAll('.vtc-node');
      var conns = el.querySelectorAll('.vtc-conn');
      if (nodes.length) tl.fromTo(nodes, { opacity: 0, x: -20, scale: 0.96 }, { opacity: 1, x: 0, scale: 1, stagger: 0.22, duration: 0.42, ease: 'back.out(1.3)' }, 0.08);
      if (conns.length) tl.fromTo(conns, { opacity: 0, scaleY: 0, transformOrigin: '50% 0%' }, { opacity: 1, scaleY: 1, stagger: 0.22, duration: 0.28, ease: 'power2.out' }, 0.3);
    `;
  } else if (spec.archetype === 'social_proof') {
    const isWideCard = width / Math.max(1, height) >= 1.25;
    const pad = isWideCard ? 16 : 22;
    const cardW = width - pad * 2;
    const cardH = height - pad * 2;
    const chips = (spec.items && spec.items.length > 0 ? spec.items : ['Qualidade de Agência', 'Zero Equipe', 'Pronto em 15s']).slice(0, 3);
    const starsSvg = [0, 1, 2, 3, 4]
      .map(
        (i) =>
          `<g class="vtc-star" transform="translate(${pad + 18 + i * 24} ${pad + 20}) scale(0.8)" fill="#FBBF24" stroke="#F59E0B" stroke-width="1.5">${ICON_SVG_PATHS.star}</g>`
      )
      .join('');

    if (isWideCard) {
      const rightX = pad + Math.round(cardW * 0.5);
      const rightW = cardW - Math.round(cardW * 0.5) - 16;
      const chipGap = 10;
      const chipH = Math.max(28, Math.min(38, Math.floor((cardH - 58 - chipGap * 2) / 3)));
      const chipStartY = pad + 44;
      const wideChipsSvg = chips
        .map((ch, i) => {
          const chipY = chipStartY + i * (chipH + chipGap);
          return `
            <g class="vtc-chip">
              <rect x="${rightX}" y="${chipY}" width="${rightW}" height="${chipH}" rx="12" fill="rgba(255,255,255,0.05)" stroke="${hexToRgba(pal.primary, 0.34)}" stroke-width="1"/>
              <circle cx="${rightX + 14}" cy="${chipY + chipH / 2}" r="4" fill="${pal.primary}"/>
              <text x="${rightX + 26}" y="${chipY + chipH / 2 + 4}" fill="${pal.textMain}" font-family="${font}" font-size="11" font-weight="700">${escXml(cleanShort(ch, 20))}</text>
            </g>
          `;
        })
        .join('');
      body = `
        <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
        <ellipse cx="${Math.round(width * 0.3)}" cy="${cy}" rx="${Math.round(width * 0.55)}" ry="${Math.round(height * 0.55)}" fill="url(#${gGlow})"/>
        <g class="vtc-card">
          <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="${pal.surface}" stroke="${hexToRgba(pal.primary, 0.45)}" stroke-width="1.3"/>
          <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="url(#${gCard})"/>
          ${starsSvg}
          <g class="vtc-seal">
            <rect x="${pad + cardW - 94}" y="${pad + 14}" width="78" height="22" rx="11" fill="rgba(52,211,153,0.16)" stroke="rgba(52,211,153,0.45)" stroke-width="1"/>
            <text x="${pad + cardW - 55}" y="${pad + 28.5}" text-anchor="middle" fill="#6EE7B7" font-family="${font}" font-size="9" font-weight="800">VERIFICADO</text>
          </g>
          ${
            spec.metricValue
              ? `<text class="vtc-metric" x="${pad + 18}" y="${pad + Math.round(cardH * 0.56)}" fill="url(#${gAcc})" font-family="${font}" font-size="${height <= 230 ? 34 : 40}" font-weight="900">${escXml(cleanShort(spec.metricValue, 10))}</text>
                 <text x="${pad + 18}" y="${pad + Math.round(cardH * 0.74)}" fill="${pal.textMain}" font-family="${font}" font-size="14" font-weight="800">${escXml(cleanShort(spec.title, 20))}</text>
                 <text x="${pad + 18}" y="${pad + Math.round(cardH * 0.88)}" fill="${pal.textMuted}" font-family="${font}" font-size="10.5" font-weight="500">${escXml(cleanShort(spec.subtitle, 28))}</text>`
              : `<text class="vtc-metric" x="${pad + 18}" y="${pad + Math.round(cardH * 0.54)}" fill="url(#${gAcc})" font-family="${font}" font-size="19" font-weight="900">${escXml(cleanShort(spec.title, 22))}</text>
                 <text x="${pad + 18}" y="${pad + Math.round(cardH * 0.74)}" fill="${pal.textMuted}" font-family="${font}" font-size="11.5" font-weight="600">${escXml(cleanShort(spec.subtitle, 30))}</text>`
          }
          ${wideChipsSvg}
        </g>
      `;
    } else {
    const chipsSvg = chips
      .map((ch, i) => {
        const chipY = pad + cardH - 108 + i * 31;
        return `
          <g class="vtc-chip">
            <rect x="${pad + 20}" y="${chipY}" width="${cardW - 40}" height="25" rx="12.5" fill="rgba(255,255,255,0.05)" stroke="${hexToRgba(pal.primary, 0.3)}" stroke-width="1"/>
            <circle cx="${pad + 34}" cy="${chipY + 12.5}" r="4" fill="${pal.primary}"/>
            <text x="${pad + 46}" y="${chipY + 16.5}" fill="${pal.textMain}" font-family="${font}" font-size="11.5" font-weight="700">${escXml(cleanShort(ch, 26))}</text>
          </g>
        `;
      })
      .join('');

    body = `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse cx="${cx}" cy="${Math.round(height * 0.35)}" rx="${Math.round(width * 0.65)}" ry="${Math.round(height * 0.4)}" fill="url(#${gGlow})"/>
      <g class="vtc-card">
        <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="${pal.surface}" stroke="${hexToRgba(pal.primary, 0.45)}" stroke-width="1.4"/>
        <rect x="${pad}" y="${pad}" width="${cardW}" height="${cardH}" rx="${pal.radius}" fill="url(#${gCard})"/>
        ${starsSvg}
        <g class="vtc-seal">
          <rect x="${pad + cardW - 100}" y="${pad + 20}" width="80" height="22" rx="11" fill="rgba(52,211,153,0.16)" stroke="rgba(52,211,153,0.45)" stroke-width="1"/>
          <text x="${pad + cardW - 60}" y="${pad + 34.5}" text-anchor="middle" fill="#6EE7B7" font-family="${font}" font-size="9" font-weight="800">VERIFICADO</text>
        </g>
        ${
          spec.metricValue
            ? `<text class="vtc-metric" x="${pad + 20}" y="${pad + 98}" fill="url(#${gAcc})" font-family="${font}" font-size="40" font-weight="900">${escXml(cleanShort(spec.metricValue, 10))}</text>
               <text x="${pad + 20}" y="${pad + 125}" fill="${pal.textMain}" font-family="${font}" font-size="15.5" font-weight="800">${escXml(cleanShort(spec.title, 24))}</text>
               <text x="${pad + 20}" y="${pad + 146}" fill="${pal.textMuted}" font-family="${font}" font-size="11.5" font-weight="500">${escXml(cleanShort(spec.subtitle, 38))}</text>`
            : `<text class="vtc-metric" x="${pad + 20}" y="${pad + 96}" fill="url(#${gAcc})" font-family="${font}" font-size="22" font-weight="900">${escXml(cleanShort(spec.title, 24))}</text>
               <text x="${pad + 20}" y="${pad + 124}" fill="${pal.textMuted}" font-family="${font}" font-size="12" font-weight="600">${escXml(cleanShort(spec.subtitle, 40))}</text>`
        }
        ${chipsSvg}
      </g>
    `;
    }
    gsapJs = `
      var card = el.querySelector('.vtc-card');
      var stars = el.querySelectorAll('.vtc-star');
      var seal = el.querySelector('.vtc-seal');
      var chips = el.querySelectorAll('.vtc-chip');
      if (card) tl.fromTo(card, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.42, ease: 'expo.out' }, 0);
      if (stars.length) tl.fromTo(stars, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, stagger: 0.08, duration: 0.3, ease: 'back.out(2)' }, 0.16);
      if (seal) tl.fromTo(seal, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(1.7)' }, 0.35);
      if (chips.length) tl.fromTo(chips, { opacity: 0, y: 12 }, { opacity: 1, y: 0, stagger: 0.12, duration: 0.36, ease: 'power3.out' }, 0.45);
    `;
  } else {
    // feature_showcase
    const isWideCard = width / Math.max(1, height) >= 1.25;
    const medCx = isWideCard ? Math.round(width * 0.24) : cx;
    const medCy = isWideCard ? cy : Math.round(height * 0.34);
    const chips = (spec.items && spec.items.length > 0 ? spec.items : ['Foco Total', 'Ritmo Vivo', 'Alta Conversão']).slice(0, 3);

    if (isWideCard) {
      const rightX = Math.round(width * 0.45);
      const rightW = width - rightX - 20;
      const chipGap = 8;
      const chipH = 26;
      const chipStartY = Math.round(height * 0.44);
      const wideChipsSvg = chips
        .map((ch, i) => {
          const y = chipStartY + i * (chipH + chipGap);
          return `
            <g class="vtc-chip">
              <rect x="${rightX}" y="${y}" width="${rightW}" height="${chipH}" rx="13" fill="rgba(255,255,255,0.06)" stroke="${hexToRgba(pal.primary, 0.35)}" stroke-width="1"/>
              <circle cx="${rightX + 14}" cy="${y + 13}" r="3.8" fill="${i === 0 ? pal.primary : pal.accent}"/>
              <text x="${rightX + 26}" y="${y + 17}" fill="${pal.textMain}" font-family="${font}" font-size="11" font-weight="700">${escXml(cleanShort(ch, 24))}</text>
            </g>
          `;
        })
        .join('');
      const rOuter = Math.min(76, Math.round(height * 0.37));
      const rInner = Math.round(rOuter * 0.74);
      body = `
        <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
        <ellipse cx="${medCx}" cy="${medCy}" rx="${Math.round(width * 0.42)}" ry="${Math.round(height * 0.55)}" fill="url(#${gGlow})"/>
        <g class="vtc-orbit" transform="translate(${medCx} ${medCy})">
          <circle r="${rOuter}" fill="none" stroke="${hexToRgba(pal.primary, 0.28)}" stroke-width="1.2" stroke-dasharray="6 8"/>
          <circle r="${rInner}" fill="none" stroke="${hexToRgba(pal.accent, 0.24)}" stroke-width="1"/>
          <circle cx="${rOuter}" cy="0" r="4" fill="${pal.primary}"/>
          <circle cx="-${rInner}" cy="0" r="3" fill="${pal.accent}"/>
        </g>
        <g class="vtc-medallion">
          <circle cx="${medCx}" cy="${medCy}" r="38" fill="${pal.surface}" stroke="url(#${gAcc})" stroke-width="2.2"/>
          <circle cx="${medCx}" cy="${medCy}" r="31" fill="${hexToRgba(pal.primary, 0.14)}"/>
          ${renderIconSvg(spec.icon, medCx - 17, medCy - 17, 34, pal.primary, 1.9)}
        </g>
        <g class="vtc-copy">
          <rect x="${rightX}" y="${Math.round(height * 0.1)}" width="128" height="22" rx="11" fill="${hexToRgba(pal.primary, 0.18)}" stroke="${hexToRgba(pal.primary, 0.42)}" stroke-width="1"/>
          <text x="${rightX + 12}" y="${Math.round(height * 0.1) + 14.5}" fill="${pal.primary}" font-family="${font}" font-size="9" font-weight="800" letter-spacing="0.8">${escXml(cleanShort((spec.badge || 'DESTAQUE').toUpperCase(), 16))}</text>
          <text x="${rightX}" y="${Math.round(height * 0.34)}" fill="${pal.textMain}" font-family="${font}" font-size="18" font-weight="900">${escXml(cleanShort(spec.title, 22))}</text>
        </g>
        ${wideChipsSvg}
      `;
    } else {
    const chipStartY = height - 108;
    const chipW = Math.min(width - 44, 300);
    const chipX = Math.round((width - chipW) / 2);

    const chipsSvg = chips
      .map((ch, i) => {
        const y = chipStartY + i * 31;
        return `
          <g class="vtc-chip">
            <rect x="${chipX}" y="${y}" width="${chipW}" height="25" rx="12.5" fill="rgba(255,255,255,0.06)" stroke="${hexToRgba(pal.primary, 0.35)}" stroke-width="1"/>
            <circle cx="${chipX + 16}" cy="${y + 12.5}" r="4" fill="${i === 0 ? pal.primary : pal.accent}"/>
            <text x="${chipX + 30}" y="${y + 16.5}" fill="${pal.textMain}" font-family="${font}" font-size="11.5" font-weight="700">${escXml(cleanShort(ch, 28))}</text>
          </g>
        `;
      })
      .join('');

    body = `
      <rect width="${width}" height="${height}" fill="url(#${gBg})"/>
      <ellipse cx="${medCx}" cy="${medCy}" rx="${Math.round(width * 0.62)}" ry="${Math.round(height * 0.34)}" fill="url(#${gGlow})"/>
      <g class="vtc-orbit" transform="translate(${medCx} ${medCy})">
        <circle r="86" fill="none" stroke="${hexToRgba(pal.primary, 0.28)}" stroke-width="1.2" stroke-dasharray="6 8"/>
        <circle r="64" fill="none" stroke="${hexToRgba(pal.accent, 0.24)}" stroke-width="1"/>
        <circle cx="86" cy="0" r="4.5" fill="${pal.primary}"/>
        <circle cx="-64" cy="0" r="3.5" fill="${pal.accent}"/>
      </g>
      <g class="vtc-medallion">
        <circle cx="${medCx}" cy="${medCy}" r="44" fill="${pal.surface}" stroke="url(#${gAcc})" stroke-width="2.4"/>
        <circle cx="${medCx}" cy="${medCy}" r="36" fill="${hexToRgba(pal.primary, 0.14)}"/>
        ${renderIconSvg(spec.icon, medCx - 19, medCy - 19, 38, pal.primary, 1.9)}
      </g>
      <g class="vtc-copy">
        <rect x="${cx - 72}" y="${medCy + 56}" width="144" height="22" rx="11" fill="${hexToRgba(pal.primary, 0.18)}" stroke="${hexToRgba(pal.primary, 0.42)}" stroke-width="1"/>
        <text x="${cx}" y="${medCy + 70.5}" text-anchor="middle" fill="${pal.primary}" font-family="${font}" font-size="9.5" font-weight="800" letter-spacing="0.9">${escXml(cleanShort((spec.badge || 'DESTAQUE').toUpperCase(), 18))}</text>
        <text x="${cx}" y="${medCy + 102}" text-anchor="middle" fill="${pal.textMain}" font-family="${font}" font-size="18.5" font-weight="900">${escXml(cleanShort(spec.title, 22))}</text>
      </g>
      ${chipsSvg}
    `;
    }
    gsapJs = `
      var d = Math.max(1.2, Number(dur) || 4);
      var orb = el.querySelector('.vtc-orbit');
      var med = el.querySelector('.vtc-medallion');
      var copy = el.querySelector('.vtc-copy');
      var chips = el.querySelectorAll('.vtc-chip');
      if (orb) tl.to(orb, { rotation: 45, svgOrigin: '${medCx} ${medCy}', duration: d, ease: 'none' }, 0);
      if (med) tl.fromTo(med, { opacity: 0, scale: 0.65, transformOrigin: 'center center' }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, 0.05);
      if (copy) tl.fromTo(copy, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, 0.2);
      if (chips.length) tl.fromTo(chips, { opacity: 0, y: 14 }, { opacity: 1, y: 0, stagger: 0.12, duration: 0.36, ease: 'power3.out' }, 0.35);
    `;
  }

  const parMode = spec.archetype === 'atmospheric_backdrop' ? 'xMidYMid slice' : 'xMidYMid meet';
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="${parMode}">${defs}${body}</svg>`;
  return { svgMarkup, gsapJs: gsapJs.trim() };
}

export function compileCodeVisualToBundle(args: {
  spec: CodeVisualSpec;
  aspectRatio?: string;
  slotName?: string;
  frameWidth?: number;
  frameHeight?: number;
  viewportAreaPct?: number;
  sizeTier?: CodeSlotSizeTier;
  styleId?: string;
  brandPrimaryHex?: string;
  brandAccentHex?: string;
  brandBgHex?: string;
  colorInputMode?: string;
  uidPrefix?: string;
}): CompiledCodeVisualBundle {
  const aspect = String(args.aspectRatio || '9:16');
  const resolvedTier = resolveCodeSlotSizeTier({
    slotName: args.slotName,
    frameWidth: args.frameWidth,
    frameHeight: args.frameHeight,
    viewportAreaPct: args.viewportAreaPct,
    sizeTier: args.sizeTier,
  });
  const effectiveSpec: CodeVisualSpec =
    resolvedTier.sizeTier === 'micro' && args.spec.archetype !== 'atmospheric_backdrop'
      ? normalizeCodeVisualSpec(args.spec as unknown as Record<string, unknown>, args.spec, args.slotName, 'micro')
      : args.spec;
  const { width, height } = getDimensionsForSlot(
    aspect,
    args.slotName,
    args.frameWidth,
    args.frameHeight,
    effectiveSpec.archetype
  );
  const pal = resolvePalette({
    styleId: args.styleId,
    brandPrimaryHex: args.brandPrimaryHex,
    brandAccentHex: args.brandAccentHex,
    brandBgHex: args.brandBgHex,
    colorInputMode: args.colorInputMode,
  });
  const uidPrefix =
    (args.uidPrefix || `vtc_${Math.random().toString(36).slice(2, 8)}`).replace(/[^a-z0-9_]/gi, '_');

  const { svgMarkup, gsapJs } = buildSvgAndGsap(effectiveSpec, width, height, pal, uidPrefix);
  const svgBase64 = Buffer.from(svgMarkup, 'utf8').toString('base64');
  const svgDataUrl = `data:image/svg+xml;base64,${svgBase64}`;

  const html = `<div class="vtc-slot-wrap" data-vtc-archetype="${escXml(effectiveSpec.archetype)}" data-vtc-kind="${escXml(effectiveSpec.mode)}" data-vtc-tier="${escXml(resolvedTier.sizeTier)}">${svgMarkup}</div>`;
  const css = `.vtc-slot-wrap{width:100%;height:100%;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;border-radius:inherit;background:${pal.bgDark};}.vtc-slot-wrap>svg{width:100%;height:100%;display:block;}`;

  return {
    kind: effectiveSpec.mode,
    archetype: effectiveSpec.archetype,
    svgMarkup,
    svgDataUrl,
    html,
    css,
    gsapJs: effectiveSpec.mode === 'code_animation' ? gsapJs : '',
    spec: effectiveSpec,
    width,
    height,
  };
}
