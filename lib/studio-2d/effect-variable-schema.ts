/**
 * Analisador determinístico de variáveis e limites de caracteres (`minChars` / `maxChars`)
 * para Efeitos Visuais Atômicos (`htmlTemplate`).
 *
 * Garante que a IA preencha exatamente as variáveis suportadas por cada efeito
 * (headline, subtitle, badge, items[], metric, metricLabel, ctaLabel, mediaSlots[])
 * sem jamais estourar o layout ou deixar textos placeholder de catálogo.
 */

export interface EffectVariableSlot {
  key: 'headline' | 'subtitle' | 'badge' | 'metric' | 'metricLabel' | 'ctaLabel' | 'items';
  label: string;
  minChars: number;
  maxChars: number;
  /** Preenchido quando `key === 'items'` (ex.: 3 cards, 4 tags/etiquetas) */
  count?: number;
}

export type VisualSlotAcceptedType =
  | 'image'
  | 'video'
  | 'object'
  | 'character'
  | 'environment';

export interface EffectVisualSlot {
  slot: string;
  role: 'background' | 'hero' | 'card' | 'portrait' | 'object' | 'thumbnail';
  acceptedTypes: VisualSlotAcceptedType[];
  frameWidth: number;
  frameHeight: number;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5' | '4:3' | '3:4';
  orientation: 'portrait' | 'landscape' | 'square';
  requiresTransparency: boolean;
}

export interface EffectVariableSchema {
  slots: EffectVariableSlot[];
  mediaSlots: string[];
  visualSlots?: EffectVisualSlot[];
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function extractTextMatches(html: string, regex: RegExp): string[] {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  while ((m = re.exec(html)) !== null) {
    const raw = stripTags(m[1] || m[2] || '');
    if (raw.length >= 2) out.push(raw);
  }
  return out;
}

function inferAspectFromDims(w: number, h: number): {
  aspectRatio: EffectVisualSlot['aspectRatio'];
  orientation: EffectVisualSlot['orientation'];
} {
  const r = w / Math.max(1, h);
  if (r <= 0.65) return { aspectRatio: '9:16', orientation: 'portrait' };
  if (r <= 0.78) return { aspectRatio: '3:4', orientation: 'portrait' };
  if (r <= 0.9) return { aspectRatio: '4:5', orientation: 'portrait' };
  if (r <= 1.15) return { aspectRatio: '1:1', orientation: 'square' };
  if (r <= 1.5) return { aspectRatio: '4:3', orientation: 'landscape' };
  return { aspectRatio: '16:9', orientation: 'landscape' };
}

function parseSlotGeometryFromCss(slotName: string, css: string): { w?: number; h?: number } {
  if (!css) return {};
  const escaped = slotName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ruleRe = new RegExp(
    `(?:\\[data-media-slot=["']?${escaped}["']?\\]|\\.${escaped}\\b)[^{]*\\{([^}]*)\\}`,
    'i'
  );
  const m = ruleRe.exec(css);
  if (!m) return {};
  const body = m[1];
  const wPx = /width\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
  const hPx = /height\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
  const wPct = /width\s*:\s*(\d+(?:\.\d+)?)%/i.exec(body);
  const hPct = /height\s*:\s*(\d+(?:\.\d+)?)%/i.exec(body);
  const w = wPx ? Math.round(Number(wPx[1])) : wPct ? Math.round((Number(wPct[1]) / 100) * 360) : undefined;
  const h = hPx ? Math.round(Number(hPx[1])) : hPct ? Math.round((Number(hPct[1]) / 100) * 640) : undefined;
  return { w, h };
}

function buildVisualSlotMeta(slotName: string, css: string): EffectVisualSlot {
  const lower = slotName.toLowerCase();
  const parsed = parseSlotGeometryFromCss(slotName, css);

  if (lower === 'bg' || lower.includes('background') || lower.includes('backdrop') || lower === 'video_bg') {
    const fw = parsed.w || 360;
    const fh = parsed.h || 640;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    return {
      slot: slotName,
      role: 'background',
      acceptedTypes: lower === 'video_bg' ? ['video', 'image'] : ['environment', 'image', 'video'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      requiresTransparency: false,
    };
  }
  if (lower.includes('char') || lower.includes('avatar') || lower.includes('host') || lower.includes('presenter')) {
    const fw = parsed.w || 240;
    const fh = parsed.h || 320;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    return {
      slot: slotName,
      role: 'portrait',
      acceptedTypes: ['character', 'image'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      requiresTransparency: true,
    };
  }
  if (lower.includes('obj') || lower.includes('prop') || lower.includes('icon') || lower.includes('cutout')) {
    const fw = parsed.w || 220;
    const fh = parsed.h || 220;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    return {
      slot: slotName,
      role: 'object',
      acceptedTypes: ['object', 'image'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      requiresTransparency: true,
    };
  }
  if (lower.includes('card') || lower.includes('thumb') || lower.includes('item') || lower.includes('tile')) {
    const fw = parsed.w || 280;
    const fh = parsed.h || 210;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    return {
      slot: slotName,
      role: 'card',
      acceptedTypes: ['image', 'video', 'object'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      requiresTransparency: false,
    };
  }
  // Default hero / featured media frame on 360x640 stage
  const fw = parsed.w || 300;
  const fh = parsed.h || 340;
  const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
  return {
    slot: slotName,
    role: 'hero',
    acceptedTypes: ['image', 'video', 'object', 'character'],
    frameWidth: fw,
    frameHeight: fh,
    aspectRatio,
    orientation,
    requiresTransparency: false,
  };
}

export function extractEffectVariableSchema(
  rawHtml?: string | null,
  rawCss?: string | null
): EffectVariableSchema {
  const html = String(rawHtml || '');
  const css = String(rawCss || '');
  if (!html.trim()) {
    return {
      slots: [{ key: 'headline', label: 'Título', minChars: 4, maxChars: 28 }],
      mediaSlots: [],
      visualSlots: [],
    };
  }

  const slots: EffectVariableSlot[] = [];

  // 1. Media slots (`data-media-slot="..."` + detecção automática de <img>, <video> e containers visuais de fundo/mídia)
  const mediaSlotsSet = new Set<string>();
  const mediaRe = /data-media-slot\s*=\s*["']([^"']+)["']/gi;
  let mm: RegExpExecArray | null;
  while ((mm = mediaRe.exec(html)) !== null) {
    if (mm[1]?.trim()) mediaSlotsSet.add(mm[1].trim());
  }
  if (/<img\b/i.test(html) && mediaSlotsSet.size === 0) {
    mediaSlotsSet.add('hero');
  }
  if (/<video\b/i.test(html) && !mediaSlotsSet.has('video_bg')) {
    mediaSlotsSet.add('video_bg');
  }
  if (
    /class\s*=\s*["'][^"']*(?:bg-media|bg-image|backdrop-media|photo-frame|media-box|media-slot|card-media|hero-media|thumb-box)[^"']*["']/i.test(
      html
    ) &&
    mediaSlotsSet.size === 0
  ) {
    mediaSlotsSet.add('background');
  }

  // 2. Headline (`<h1>`, `<h2>`, `.headline`, `.title`)
  const headingMatches = [
    ...extractTextMatches(html, /<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi),
    ...extractTextMatches(
      html,
      /<(?:div|span)[^>]*class="[^"]*(?:headline|hero-title|main-title|big-word|backdrop-word|led-text)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span)>/gi
    ),
  ];
  const primaryHeadingLen = headingMatches[0]?.length || 18;
  slots.push({
    key: 'headline',
    label: 'Título Principal',
    minChars: 3,
    maxChars: clamp(primaryHeadingLen + 8, 12, 34),
  });

  // 3. Badge / Kicker / Pill
  const badgeMatches = extractTextMatches(
    html,
    /<(?:span|div|small)[^>]*class="[^"]*(?:fx-pill|badge|kicker|pill|eyebrow|op-td-k|op-kb-pill|ig\d+-pill|ig\d+-kicker|kh-pill)[^"]*"[^>]*>([^<]{3,42})<\/(?:span|div|small)>/gi
  );
  if (badgeMatches.length > 0) {
    const bLen = badgeMatches[0].length;
    slots.push({
      key: 'badge',
      label: 'Etiqueta / Kicker',
      minChars: 3,
      maxChars: clamp(bLen + 6, 10, 26),
    });
  }

  // 4. Subtitle / Description (`<p>`, `.sub`, `.desc`, `.subtitle`)
  const subMatches = [
    ...extractTextMatches(html, /<p[^>]*>([\s\S]*?)<\/p>/gi),
    ...extractTextMatches(
      html,
      /<(?:div|span)[^>]*class="[^"]*(?:subtitle|sub-title|desc|description|caption|body-copy)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span)>/gi
    ),
  ];
  if (subMatches.length > 0) {
    const sLen = subMatches[0].length;
    slots.push({
      key: 'subtitle',
      label: 'Subtítulo / Descrição',
      minChars: 8,
      maxChars: clamp(sLen + 14, 24, 72),
    });
  }

  // 5. Metric / KPI / Progress Ring
  const hasMetric = /class="[^"]*(?:metric|kpi|counter|stat-num|ring-val|pct|score)[^"]*"/i.test(html);
  if (hasMetric) {
    slots.push({ key: 'metric', label: 'Métrica / Número', minChars: 1, maxChars: 10 });
    slots.push({ key: 'metricLabel', label: 'Rótulo da Métrica', minChars: 3, maxChars: 18 });
  }

  // 6. CTA Button / Pill
  const hasCta =
    /<button[^>]*>/i.test(html) ||
    /Seguir Agora|GARANTA HOJE|COMEÇAR AGORA|class="[^"]*(?:cta|action-btn)[^"]*"/i.test(html);
  if (hasCta) {
    slots.push({ key: 'ctaLabel', label: 'Texto do Botão CTA', minChars: 4, maxChars: 22 });
  }

  // 7. Repeating Items (cards, checklist, tags, steps, li)
  const liMatches = extractTextMatches(html, /<li[^>]*>([\s\S]*?)<\/li>/gi);
  const tagMatches = extractTextMatches(
    html,
    /<(?:span|div)[^>]*class="[^"]*(?:tag|chip|step-item|check-item|list-item|card-label|pill-item)[^"]*"[^>]*>([^<]{2,40})<\/(?:span|div)>/gi
  );
  const listSource = liMatches.length >= 2 ? liMatches : tagMatches.length >= 2 ? tagMatches : [];
  if (listSource.length >= 2) {
    const avgLen = Math.round(
      listSource.reduce((acc, s) => acc + s.length, 0) / Math.max(1, listSource.length)
    );
    slots.push({
      key: 'items',
      label: 'Itens / Etiquetas',
      count: clamp(listSource.length, 2, 6),
      minChars: 3,
      maxChars: clamp(avgLen + 6, 12, 32),
    });
  }

  const mediaSlots = Array.from(mediaSlotsSet);
  const visualSlots = mediaSlots.map((slotName) => buildVisualSlotMeta(slotName, css));
  return {
    slots,
    mediaSlots,
    visualSlots,
  };
}

/**
 * Formata o schema em uma string compacta para envio no prompt da IA
 * (economiza tokens e informa exatamente cada variável + limites min-max).
 */
export function formatEffectSchemaForPrompt(schema: EffectVariableSchema): string {
  const parts = schema.slots.map((s) =>
    s.count
      ? `${s.key}[${s.count}](${s.minChars}-${s.maxChars}c)`
      : `${s.key}(${s.minChars}-${s.maxChars}c)`
  );
  if (schema.visualSlots && schema.visualSlots.length > 0) {
    const vParts = schema.visualSlots.map(
      (v) =>
        `${v.slot}[${v.acceptedTypes.join('|')} ${v.frameWidth}x${v.frameHeight} ${v.aspectRatio}${v.requiresTransparency ? ' alpha' : ''}]`
    );
    parts.push(`visualSlots:{${vParts.join('; ')}}`);
  } else if (schema.mediaSlots.length > 0) {
    parts.push(`media:[${schema.mediaSlots.join(',')}]`);
  }
  return parts.join(', ');
}

const TRAILING_STOPWORDS_PT = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'ou', 'para', 'pra', 'com', 'sem',
  'em', 'no', 'na', 'nos', 'nas', 'que', 'um', 'uma', 'uns', 'umas',
  'o', 'a', 'os', 'as', 'ao', 'aos', 'à', 'às', 'por', 'pelo', 'pela',
  'seu', 'sua', 'seus', 'suas', 'se', 'te', 'como', 'mas',
]);

function truncateText(value: string, maxChars: number): string {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  let candidate = clean;
  if (candidate.length > maxChars) {
    const cut = candidate.slice(0, Math.max(1, maxChars - 1)).trim();
    const lastSpace = cut.lastIndexOf(' ');
    candidate = lastSpace > maxChars * 0.45 ? cut.slice(0, lastSpace) : cut;
  }
  const words = candidate.split(/\s+/).filter(Boolean);
  while (words.length > 2) {
    const lastWord = words[words.length - 1].toLowerCase().replace(/[.,;:!?—-]+$/g, '');
    if (TRAILING_STOPWORDS_PT.has(lastWord)) {
      words.pop();
    } else {
      break;
    }
  }
  return words.join(' ').replace(/[.,;:!?-]+$/, '').trim();
}

/**
 * Garante determinísticamente que todas as variáveis retornadas pela IA
 * respeitem os limites `maxChars` do efeito escolhido (nunca quebrando a interface).
 */
export function clampEffectVariables(
  rawVars: unknown,
  schema?: EffectVariableSchema | null
): Record<string, string | string[]> {
  if (!rawVars || typeof rawVars !== 'object') return {};
  const input = rawVars as Record<string, unknown>;
  const slotByKey = new Map<string, EffectVariableSlot>();
  for (const s of schema?.slots || []) slotByKey.set(s.key, s);

  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(input)) {
    const slot = slotByKey.get(k);
    if (Array.isArray(v)) {
      const maxItems = slot?.count || 6;
      const maxLen = slot?.maxChars || 32;
      const cleaned = v
        .map((item) => truncateText(String(item || ''), maxLen))
        .filter(Boolean)
        .slice(0, maxItems);
      if (cleaned.length > 0) out[k] = cleaned;
    } else if (typeof v === 'string' && v.trim()) {
      const maxLen = slot?.maxChars || (k === 'headline' ? 32 : k === 'subtitle' ? 72 : 28);
      out[k] = truncateText(v, maxLen);
    }
  }
  return out;
}
