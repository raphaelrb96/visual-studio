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

export type VisualSlotSizeTier = 'micro' | 'compact' | 'hero' | 'fullbleed';

export interface EffectVisualSlot {
  slot: string;
  role: 'background' | 'hero' | 'card' | 'portrait' | 'object' | 'thumbnail';
  acceptedTypes: VisualSlotAcceptedType[];
  frameWidth: number;
  frameHeight: number;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5' | '4:3' | '3:4';
  orientation: 'portrait' | 'landscape' | 'square';
  /** Percentual aproximado da vitrine 360x640 ocupado por este container (1..100) */
  viewportAreaPct: number;
  /** Faixa de densidade visual permitida para este container */
  sizeTier: VisualSlotSizeTier;
  /** Regra determinística de composição enviada para prompts de IA e Visual em Código */
  densityDirective: string;
  requiresTransparency: boolean;
}

export function classifySlotSizeTier(args: {
  frameWidth: number;
  frameHeight: number;
  role?: EffectVisualSlot['role'];
  slotName?: string;
}): {
  viewportAreaPct: number;
  sizeTier: VisualSlotSizeTier;
  densityDirective: string;
} {
  const fw = Math.max(24, Math.round(Number(args.frameWidth) || 300));
  const fh = Math.max(24, Math.round(Number(args.frameHeight) || 340));
  const lower = String(args.slotName || '').toLowerCase();
  const isBg =
    args.role === 'background' ||
    lower === 'bg' ||
    lower.includes('background') ||
    lower.includes('backdrop') ||
    lower === 'video_bg';

  const stageArea = 360 * 640;
  const viewportAreaPct = Number(clamp(((fw * fh) / stageArea) * 100, 1, 100).toFixed(1));
  const minSide = Math.min(fw, fh);

  let sizeTier: VisualSlotSizeTier;
  if (isBg || viewportAreaPct >= 60) {
    sizeTier = 'fullbleed';
  } else if (viewportAreaPct < 15 || minSide < 120) {
    sizeTier = 'micro';
  } else if (viewportAreaPct < 30 || minSide < 185) {
    sizeTier = 'compact';
  } else {
    sizeTier = 'hero';
  }

  const densityDirective =
    sizeTier === 'fullbleed'
      ? `FUNDO FULL-BLEED (${fw}x${fh}, ${viewportAreaPct}% da vitrine): cenário/atmosfera limpa com amplo espaço negativo central; PROIBIDO texto, mini-cards ou gráficos competindo com o efeito.`
      : sizeTier === 'micro'
        ? `MICRO CONTAINER (${fw}x${fh}, apenas ${viewportAreaPct}% da vitrine): espaço muito reduzido! PROIBIDO textos pequenos, listas, mini-dashboards ou múltiplos blocos; use SOMENTE 1 ícone/emblema ou objeto macro centralizado com alto contraste e fundo limpo.`
        : sizeTier === 'compact'
          ? `CONTAINER COMPACTO (${fw}x${fh}, ${viewportAreaPct}% da vitrine): foco único bem legível; no máximo 1 título curtíssimo (<=16c) ou 1 número grande + ícone focal; sem parágrafos nem listas densas.`
          : `CONTAINER HERO (${fw}x${fh}, ${viewportAreaPct}% da vitrine): composição principal rica, hierarquia visual clara e elementos grandes legíveis.`;

  return { viewportAreaPct, sizeTier, densityDirective };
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

interface ParsedCssRule {
  selectors: string[];
  body: string;
  order: number;
}

interface DomAncestorNode {
  tag: string;
  classes: string[];
  slotAttr?: string;
  childIndex: number;
  siblingDivCount: number;
}

interface CssBoxProps {
  widthPx?: number;
  widthPct?: number;
  heightPx?: number;
  heightPct?: number;
  aspectRatio?: number;
  padX: number;
  padY: number;
  display?: 'grid' | 'flex' | 'block';
  flexDirection?: 'row' | 'column';
  gridColumns?: Array<{ kind: 'fr' | 'px'; value: number }>;
  gapPx: number;
}

const VOID_HTML_TAGS = new Set([
  'img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'path',
  'circle', 'rect', 'line', 'polygon', 'polyline', 'ellipse', 'stop',
]);

function parseCssRulesList(css: string): ParsedCssRule[] {
  if (!css) return [];
  const cleaned = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: ParsedCssRule[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  let order = 0;
  while ((m = re.exec(cleaned)) !== null) {
    const rawSel = m[1].trim();
    const body = m[2].trim();
    if (!rawSel || !body || rawSel.startsWith('@')) continue;
    const selectors = rawSel
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (selectors.length > 0) {
      rules.push({ selectors, body, order: order++ });
    }
  }
  return rules;
}

function selectorPartMatchesNode(part: string, node: DomAncestorNode): boolean {
  const clean = part.replace(/:(?:before|after|hover|focus|nth-child\([^)]*\)|first-child|last-child)/gi, '').trim();
  if (!clean) return false;
  // Verifica [data-media-slot="..."]
  const attrMatch = /\[data-media-slot\s*=\s*["']?([^"'\]]+)["']?\]/i.exec(clean);
  if (attrMatch) {
    if ((node.slotAttr || '').toLowerCase() !== attrMatch[1].trim().toLowerCase()) return false;
  }
  // Verifica classes (.a.b)
  const classMatches = Array.from(clean.matchAll(/\.([a-zA-Z0-9_-]+)/g)).map((m) => m[1]);
  for (const cls of classMatches) {
    if (!node.classes.includes(cls)) return false;
  }
  // Verifica tag se houver no início
  const tagMatch = /^([a-zA-Z][a-zA-Z0-9]*)/.exec(clean);
  if (tagMatch && tagMatch[1].toLowerCase() !== node.tag.toLowerCase()) return false;
  return Boolean(attrMatch || classMatches.length > 0 || tagMatch);
}

function matchCssSelectorToChain(selector: string, chain: DomAncestorNode[]): number {
  const parts = selector
    .replace(/\s*>\s*/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0 || chain.length === 0) return -1;
  // O último segmento precisa casar com o nó alvo atual
  if (!selectorPartMatchesNode(parts[parts.length - 1], chain[chain.length - 1])) return -1;

  // Segmentos anteriores precisam casar com ancestrais em ordem
  let ancIdx = chain.length - 2;
  for (let p = parts.length - 2; p >= 0; p--) {
    let found = false;
    while (ancIdx >= 0) {
      if (selectorPartMatchesNode(parts[p], chain[ancIdx])) {
        found = true;
        ancIdx--;
        break;
      }
      ancIdx--;
    }
    if (!found) return -1;
  }

  // Especificidade aproximada: nº de classes/atributos * 10 + nº de níveis
  const classCount = (selector.match(/\.[a-zA-Z0-9_-]+|\[[^\]]+\]/g) || []).length;
  return classCount * 10 + parts.length;
}

function parseGridTemplateColumns(val: string): Array<{ kind: 'fr' | 'px'; value: number }> | undefined {
  const raw = val.trim();
  if (!raw) return undefined;
  // Suporta repeat(N, 1fr) ou repeat(N, 90px)
  const rep = /repeat\(\s*(\d+)\s*,\s*([^)]+)\)/i.exec(raw);
  if (rep) {
    const count = clamp(parseInt(rep[1], 10) || 1, 1, 8);
    const inner = rep[2].trim();
    const pxM = /(\d+(?:\.\d+)?)px/i.exec(inner);
    if (pxM) {
      return Array.from({ length: count }, () => ({ kind: 'px' as const, value: Number(pxM[1]) }));
    }
    const frM = /(\d+(?:\.\d+)?)fr/i.exec(inner);
    return Array.from({ length: count }, () => ({ kind: 'fr' as const, value: frM ? Number(frM[1]) : 1 }));
  }
  const tokens = raw.split(/\s+/).filter(Boolean);
  const parsed: Array<{ kind: 'fr' | 'px'; value: number }> = [];
  for (const tok of tokens) {
    const frM = /^(\d+(?:\.\d+)?)fr$/i.exec(tok);
    if (frM) {
      parsed.push({ kind: 'fr', value: Number(frM[1]) });
      continue;
    }
    const pxM = /^(\d+(?:\.\d+)?)px$/i.exec(tok);
    if (pxM) {
      parsed.push({ kind: 'px', value: Number(pxM[1]) });
      continue;
    }
    if (/^minmax\(/i.test(tok) || tok === 'auto') {
      parsed.push({ kind: 'fr', value: 1 });
    }
  }
  return parsed.length > 1 ? parsed : undefined;
}

function parsePaddingBox(body: string): { padX: number; padY: number } {
  let padX = 0;
  let padY = 0;
  const padAll = /(?:^|;|\s)padding\s*:\s*([^;]+)/i.exec(body);
  if (padAll) {
    const nums = Array.from(padAll[1].matchAll(/(\d+(?:\.\d+)?)px/gi)).map((m) => Number(m[1]));
    if (nums.length === 1) {
      padY = nums[0] * 2;
      padX = nums[0] * 2;
    } else if (nums.length === 2) {
      padY = nums[0] * 2;
      padX = nums[1] * 2;
    } else if (nums.length >= 3) {
      padY = nums[0] + (nums[2] ?? nums[0]);
      padX = nums[1] + (nums[3] ?? nums[1]);
    }
  }
  const padL = /(?:^|;|\s)padding-left\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
  const padR = /(?:^|;|\s)padding-right\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
  const padT = /(?:^|;|\s)padding-top\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
  const padB = /(?:^|;|\s)padding-bottom\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
  if (padL || padR) padX = (padL ? Number(padL[1]) : padX / 2) + (padR ? Number(padR[1]) : padX / 2);
  if (padT || padB) padY = (padT ? Number(padT[1]) : padY / 2) + (padB ? Number(padB[1]) : padY / 2);
  return { padX, padY };
}

function resolveCssBoxForNode(chain: DomAncestorNode[], rules: ParsedCssRule[]): CssBoxProps {
  const matched: Array<{ spec: number; order: number; body: string }> = [];
  for (const r of rules) {
    let bestSpec = -1;
    for (const sel of r.selectors) {
      const s = matchCssSelectorToChain(sel, chain);
      if (s > bestSpec) bestSpec = s;
    }
    if (bestSpec >= 0) {
      matched.push({ spec: bestSpec, order: r.order, body: r.body });
    }
  }
  matched.sort((a, b) => a.spec - b.spec || a.order - b.order);

  const out: CssBoxProps = { padX: 0, padY: 0, gapPx: 0 };
  for (const m of matched) {
    const body = m.body;
    const wPx = /(?:^|;|\s)width\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
    const wPct = /(?:^|;|\s)width\s*:\s*(\d+(?:\.\d+)?)%/i.exec(body);
    const hPx = /(?:^|;|\s)height\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);
    const hPct = /(?:^|;|\s)height\s*:\s*(\d+(?:\.\d+)?)%/i.exec(body);
    const ar = /(?:^|;|\s)aspect-ratio\s*:\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/i.exec(body);
    const disp = /(?:^|;|\s)display\s*:\s*(grid|flex|block|inline-flex)/i.exec(body);
    const fdir = /(?:^|;|\s)flex-direction\s*:\s*(row|column)/i.exec(body);
    const gtc = /(?:^|;|\s)grid-template-columns\s*:\s*([^;]+)/i.exec(body);
    const gap = /(?:^|;|\s)(?:column-gap|gap)\s*:\s*(\d+(?:\.\d+)?)px/i.exec(body);

    if (wPx) {
      out.widthPx = Number(wPx[1]);
      out.widthPct = undefined;
    } else if (wPct) {
      out.widthPct = Number(wPct[1]);
      out.widthPx = undefined;
    }
    if (hPx) {
      out.heightPx = Number(hPx[1]);
      out.heightPct = undefined;
    } else if (hPct) {
      out.heightPct = Number(hPct[1]);
      out.heightPx = undefined;
    }
    if (ar) {
      const num = Number(ar[1]);
      const den = Number(ar[2]);
      if (num > 0 && den > 0) out.aspectRatio = num / den;
    }
    if (disp) {
      out.display = disp[1].includes('flex') ? 'flex' : disp[1] === 'grid' ? 'grid' : 'block';
    }
    if (fdir) {
      out.flexDirection = fdir[1].toLowerCase() === 'column' ? 'column' : 'row';
    }
    if (gtc) {
      const cols = parseGridTemplateColumns(gtc[1]);
      if (cols) out.gridColumns = cols;
    }
    if (gap) {
      out.gapPx = Number(gap[1]);
    }
    const pad = parsePaddingBox(body);
    if (pad.padX > 0) out.padX = pad.padX;
    if (pad.padY > 0) out.padY = pad.padY;
  }
  return out;
}

function findAncestorChainForSlot(html: string, slotName: string): DomAncestorNode[] {
  if (!html) return [];
  const targetLower = slotName.toLowerCase();
  const stack: Array<DomAncestorNode & { directElementChildren: number }> = [];
  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g;
  let m: RegExpExecArray | null;

  // Primeiro passo: conta filhos diretos de cada nó pai para suportar flex horizontal com N cards irmãos
  // Fazemos uma varredura simples mantendo a árvore de abertura até encontrar o slot
  let foundChain: DomAncestorNode[] | null = null;
  let foundParentDepth = -1;
  let foundParentChildrenCount = 0;

  while ((m = tagRe.exec(html)) !== null) {
    const isClose = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrs = m[3] || '';
    const isSelfClosing = attrs.trim().endsWith('/') || VOID_HTML_TAGS.has(tag);

    if (isClose) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          if (foundChain && i === foundParentDepth) {
            foundParentChildrenCount = stack[i].directElementChildren;
          }
          stack.splice(i);
          break;
        }
      }
      continue;
    }

    const parent = stack[stack.length - 1];
    const childIndex = parent ? parent.directElementChildren : 0;
    if (parent && (tag === 'div' || tag === 'article' || tag === 'section' || tag === 'figure' || tag === 'li')) {
      parent.directElementChildren += 1;
    }

    const classM = /class\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const classes = classM ? classM[1].split(/\s+/).filter(Boolean) : [];
    const slotM = /data-media-slot\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const slotAttr = slotM ? slotM[1].trim() : undefined;

    const nodeObj: DomAncestorNode & { directElementChildren: number } = {
      tag,
      classes,
      slotAttr,
      childIndex,
      siblingDivCount: 1,
      directElementChildren: 0,
    };

    if (!foundChain && slotAttr && slotAttr.toLowerCase() === targetLower) {
      foundChain = [
        ...stack.map((s) => ({
          tag: s.tag,
          classes: s.classes,
          slotAttr: s.slotAttr,
          childIndex: s.childIndex,
          siblingDivCount: 1,
        })),
        {
          tag: nodeObj.tag,
          classes: nodeObj.classes,
          slotAttr: nodeObj.slotAttr,
          childIndex: nodeObj.childIndex,
          siblingDivCount: 1,
        },
      ];
      foundParentDepth = Math.max(0, stack.length - 2);
    }

    if (!isSelfClosing) {
      stack.push(nodeObj);
    }
  }

  if (foundChain && foundParentChildrenCount > 1 && foundParentDepth >= 0 && foundChain[foundParentDepth + 1]) {
    foundChain[foundParentDepth + 1].siblingDivCount = foundParentChildrenCount;
  }

  return foundChain || [];
}

function parseSlotGeometryFromHtmlAndCss(
  slotName: string,
  html: string,
  css: string
): { w?: number; h?: number } {
  const escaped = slotName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let w: number | undefined;
  let h: number | undefined;

  // 1. Resolve cadeia real de ancestrais DOM + regras CSS (incluindo grid-template-columns, flex, padding e seletores descendentes!)
  if (html && css) {
    const chain = findAncestorChainForSlot(html, slotName);
    if (chain.length > 0) {
      const rules = parseCssRulesList(css);
      let availW = 360;
      let availH = 640;
      let resolvedW: number | undefined;
      let resolvedH: number | undefined;
      let parentGridCols: Array<{ kind: 'fr' | 'px'; value: number }> | undefined;
      let parentGapPx = 0;
      let parentFlexRow = false;

      for (let i = 0; i < chain.length; i++) {
        const subChain = chain.slice(0, i + 1);
        const curNode = chain[i];
        const box = resolveCssBoxForNode(subChain, rules);

        // Largura alocada pela coluna do grid ou linha flex do pai
        let slotAvailW = availW;
        if (parentGridCols && parentGridCols.length > 1) {
          const colIdx = curNode.childIndex % parentGridCols.length;
          const totalGap = parentGapPx * (parentGridCols.length - 1);
          const fixedPxSum = parentGridCols
            .filter((c) => c.kind === 'px')
            .reduce((acc, c) => acc + c.value, 0);
          const frSum = parentGridCols
            .filter((c) => c.kind === 'fr')
            .reduce((acc, c) => acc + c.value, 0);
          const col = parentGridCols[colIdx];
          if (col.kind === 'px') {
            slotAvailW = col.value;
          } else {
            const freeW = Math.max(40, availW - totalGap - fixedPxSum);
            slotAvailW = freeW * (col.value / Math.max(0.01, frSum));
          }
        } else if (parentFlexRow && curNode.siblingDivCount > 1 && box.widthPx === undefined) {
          const totalGap = parentGapPx * (curNode.siblingDivCount - 1);
          slotAvailW = Math.max(40, (availW - totalGap) / curNode.siblingDivCount);
        }

        let nodeW = slotAvailW;
        if (box.widthPx !== undefined) {
          nodeW = box.widthPx;
        } else if (box.widthPct !== undefined) {
          nodeW = (box.widthPct / 100) * slotAvailW;
        }

        let nodeH = availH;
        let hasExplicitH = false;
        if (box.heightPx !== undefined) {
          nodeH = box.heightPx;
          hasExplicitH = true;
        } else if (box.heightPct !== undefined) {
          nodeH = (box.heightPct / 100) * availH;
          hasExplicitH = true;
        } else if (box.aspectRatio && nodeW > 0) {
          nodeH = nodeW / box.aspectRatio;
          hasExplicitH = true;
        }

        const innerW = Math.max(24, nodeW - box.padX);
        const innerH = Math.max(24, nodeH - box.padY);

        // Registra dimensões úteis do container de mídia (wrapper ou próprio <img>)
        const isLastOrDirectBox = i >= chain.length - 2;
        if (isLastOrDirectBox) {
          resolvedW = Math.round(innerW);
          if (hasExplicitH) resolvedH = Math.round(innerH);
        }

        availW = innerW;
        availH = hasExplicitH ? innerH : availH;
        parentGridCols = box.gridColumns;
        parentGapPx = box.gapPx;
        parentFlexRow = box.display === 'flex' && box.flexDirection !== 'column';
      }

      if (resolvedW && resolvedW >= 24) w = resolvedW;
      if (resolvedH && resolvedH >= 24) h = resolvedH;
    }
  }

  // 2. Fallback: lê viewBox="0 0 W H" do SVG placeholder já embutido no src do <img data-media-slot="...">
  if (html && (!w || !h)) {
    const imgTagRe = new RegExp(
      `<img[^>]*data-media-slot=["']${escaped}["'][^>]*>`,
      'i'
    );
    const im = imgTagRe.exec(html);
    if (im?.[0]) {
      let tagStr = im[0];
      try {
        tagStr = decodeURIComponent(tagStr);
      } catch {
        // mantém bruto
      }
      const vb = /viewBox\s*=\s*["']0\s+0\s+(\d+)\s+(\d+)["']/i.exec(tagStr);
      if (vb) {
        if (!w) w = Math.round(Number(vb[1]));
        if (!h) h = Math.round(Number(vb[2]));
      }
    }
  }

  return { w, h };
}

function buildVisualSlotMeta(slotName: string, html: string, css: string): EffectVisualSlot {
  const lower = slotName.toLowerCase();
  const parsed = parseSlotGeometryFromHtmlAndCss(slotName, html, css);

  if (lower === 'bg' || lower.includes('background') || lower.includes('backdrop') || lower === 'video_bg') {
    const fw = parsed.w || 360;
    const fh = parsed.h || 640;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    const tier = classifySlotSizeTier({ frameWidth: fw, frameHeight: fh, role: 'background', slotName });
    return {
      slot: slotName,
      role: 'background',
      acceptedTypes: lower === 'video_bg' ? ['video', 'image'] : ['environment', 'image', 'video'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      ...tier,
      requiresTransparency: false,
    };
  }
  if (lower.includes('char') || lower.includes('avatar') || lower.includes('host') || lower.includes('presenter')) {
    const fw = parsed.w || 240;
    const fh = parsed.h || 320;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    const tier = classifySlotSizeTier({ frameWidth: fw, frameHeight: fh, role: 'portrait', slotName });
    return {
      slot: slotName,
      role: 'portrait',
      acceptedTypes: ['character', 'image'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      ...tier,
      requiresTransparency: true,
    };
  }
  if (lower.includes('obj') || lower.includes('prop') || lower.includes('icon') || lower.includes('cutout')) {
    const fw = parsed.w || 220;
    const fh = parsed.h || 220;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    const tier = classifySlotSizeTier({ frameWidth: fw, frameHeight: fh, role: 'object', slotName });
    return {
      slot: slotName,
      role: 'object',
      acceptedTypes: ['object', 'image'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      ...tier,
      requiresTransparency: true,
    };
  }
  if (lower.includes('card') || lower.includes('thumb') || lower.includes('item') || lower.includes('tile')) {
    const fw = parsed.w || 160;
    const fh = parsed.h || 140;
    const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
    const tier = classifySlotSizeTier({ frameWidth: fw, frameHeight: fh, role: 'card', slotName });
    return {
      slot: slotName,
      role: 'card',
      acceptedTypes: ['image', 'video', 'object'],
      frameWidth: fw,
      frameHeight: fh,
      aspectRatio,
      orientation,
      ...tier,
      requiresTransparency: false,
    };
  }
  // Default hero / featured media frame on 360x640 stage
  const fw = parsed.w || 300;
  const fh = parsed.h || 340;
  const { aspectRatio, orientation } = inferAspectFromDims(fw, fh);
  const tier = classifySlotSizeTier({ frameWidth: fw, frameHeight: fh, role: 'hero', slotName });
  return {
    slot: slotName,
    role: 'hero',
    acceptedTypes: ['image', 'video', 'object', 'character'],
    frameWidth: fw,
    frameHeight: fh,
    aspectRatio,
    orientation,
    ...tier,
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
  const visualSlots = mediaSlots.map((slotName) => buildVisualSlotMeta(slotName, html, css));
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
        `${v.slot}[${v.acceptedTypes.join('|')} ${v.frameWidth}x${v.frameHeight} ${v.aspectRatio} ${v.viewportAreaPct}% ${v.sizeTier}${v.requiresTransparency ? ' alpha' : ''}]`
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
