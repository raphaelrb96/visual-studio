import type { VideoModelScene } from '@/lib/video-models';

export interface SceneCopyBrandContext {
  brandName?: string;
  brandHandle?: string;
}

function isGenericSceneLabel(value?: unknown): boolean {
  return /^(cena|scene|bloco|beat|passo|step)\s*#?\d+(\s*[/\-:]\s*\d+)?$/i.test(
    String(value || '').trim()
  );
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TRAILING_STOPWORDS_PT = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'ou', 'para', 'pra', 'com', 'sem',
  'em', 'no', 'na', 'nos', 'nas', 'que', 'um', 'uma', 'uns', 'umas',
  'o', 'a', 'os', 'as', 'ao', 'aos', 'à', 'às', 'por', 'pelo', 'pela',
  'seu', 'sua', 'seus', 'suas', 'se', 'te', 'como', 'mas',
]);

function truncateClean(value: string, maxLen: number, addEllipsis = false): string {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  let candidate = clean;
  let wasTruncated = false;
  if (candidate.length > maxLen) {
    wasTruncated = true;
    const cut = candidate.slice(0, Math.max(1, maxLen - (addEllipsis ? 1 : 0))).trim();
    const lastSpace = cut.lastIndexOf(' ');
    candidate = lastSpace > maxLen * 0.45 ? cut.slice(0, lastSpace) : cut;
  }
  const words = candidate.split(/\s+/).filter(Boolean);
  while (words.length > 1) {
    const lastWord = words[words.length - 1].toLowerCase().replace(/[.,;:!?—-]+$/g, '');
    if (TRAILING_STOPWORDS_PT.has(lastWord)) {
      words.pop();
    } else {
      break;
    }
  }
  const finalStr = words.join(' ').replace(/[.,;:!?-]+$/, '').trim();
  return addEllipsis && wasTruncated ? `${finalStr}…` : finalStr;
}

/** Extrai 1 palavra-chave forte (para fundos gigantes tipo `.b21-giant`, `.b20-word` ou núcleo `.b19-core`) */
function extractImpactKeyword(text: string, maxLen = 11): string {
  const words = String(text || '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !TRAILING_STOPWORDS_PT.has(w.toLowerCase()));
  if (words.length === 0) return truncateClean(text || 'FOCO', maxLen).toUpperCase();
  const fitting = words.filter((w) => w.length <= maxLen);
  const picked = (fitting.sort((a, b) => b.length - a.length)[0] || words[0]).slice(0, maxLen);
  return picked.toUpperCase();
}

/** Extrai 3–4 etiquetas curtas da fala da cena para satélites/pilares quando `items` não foi enviado completo */
function deriveShortPillsFromCopy(
  items: string[],
  headline: string,
  narration: string,
  count: number,
  maxLen = 10
): string[] {
  const result = items
    .map((it) => truncateClean(it, maxLen))
    .filter(Boolean)
    .slice(0, count);
  if (result.length >= count) return result;

  const pool = `${headline} ${narration}`
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && w.length <= maxLen && !TRAILING_STOPWORDS_PT.has(w.toLowerCase()));
  const seen = new Set(result.map((r) => r.toLowerCase()));
  for (const w of pool) {
    if (result.length >= count) break;
    const key = w.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(w.toUpperCase());
  }
  const fallbacks = ['FOCO', 'RITMO', 'CLAREZA', 'IMPACTO'];
  let fi = 0;
  while (result.length < count) {
    result.push(fallbacks[fi++ % fallbacks.length]);
  }
  return result;
}

function replaceNthTagText(
  html: string,
  tagRegex: RegExp,
  replacements: string[]
): string {
  if (!replacements.length) return html;
  let idx = 0;
  return html.replace(tagRegex, (full, openTag: string, inner: string, closeTag: string) => {
    if (idx >= replacements.length) return full;
    if (/<[a-z][\s\S]*>/i.test(inner)) return full;
    const next = escapeHtml(replacements[idx++]);
    return `${openTag}${next}${closeTag}`;
  });
}

/**
 * Injeta o texto real da cena (`variablesOverride`, `headline`, `title`, `caption`, `act`, marca)
 * dentro do HTML de qualquer Efeito Visual Atômico sem alterar IDs, classes ou seletores GSAP.
 * Elimina textos placeholder de catálogo ("O SEGREDO ESTÁ AQUI", "@suamarca", "Design de Cinema", etc.)
 * tanto no preview quanto no render determinístico `/stage-render`.
 */
export function injectSceneCopyIntoEffectHtml(
  rawHtml?: string | null,
  scene?: (VideoModelScene & { variablesOverride?: Record<string, unknown> }) | null,
  brandCtx?: SceneCopyBrandContext
): string {
  if (!rawHtml || !scene) return rawHtml || '';

  const vars = (scene.variablesOverride && typeof scene.variablesOverride === 'object'
    ? scene.variablesOverride
    : {}) as Record<string, unknown>;

  const brandName = String(vars.brandName || brandCtx?.brandName || '').trim();
  const brandHandle = String(
    vars.handle ||
      brandCtx?.brandHandle ||
      (brandName ? `@${brandName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')}` : '')
  ).trim();

  const headlineCandidate = [vars.headline, scene.headline, scene.title]
    .map((v) => String(v || '').trim())
    .find((v) => v.length >= 2 && !isGenericSceneLabel(v));
  const rawHeadline =
    headlineCandidate || truncateClean(scene.narrationText || scene.caption || '', 26);
  const rawSubtitle = String(vars.subtitle || '').trim();
  const rawBadge = String(vars.badge || vars.kicker || '').trim();
  const rawCta = String(vars.ctaLabel || vars.cta || '').trim();
  const rawMetric = String(vars.metric || '').trim();
  const rawMetricLabel = String(vars.metricLabel || '').trim();

  let html = rawHtml;

  // 1. Substitui handle, monograma de avatar e CTA genéricos de catálogo
  if (brandHandle) {
    html = html.replace(/@suamarca/gi, escapeHtml(brandHandle));
  }
  if (brandName) {
    const initials = brandName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
    if (initials.length >= 1) {
      html = html.replace(/(class="[^"]*ig15-av[^"]*"[^>]*>)VS(<\/)/i, `$1${escapeHtml(initials)}$2`);
    }
  }
  if (rawCta) {
    html = html
      .replace(/>Seguir Agora</gi, `>${escapeHtml(rawCta)}<`)
      .replace(/>GARANTA HOJE</gi, `>${escapeHtml(rawCta)}<`)
      .replace(/>COMEÇAR AGORA</gi, `>${escapeHtml(rawCta)}<`)
      .replace(/>✓ Seguindo</gi, `>✓ ${escapeHtml(brandName || 'Ativo')}<`);
  } else if (brandName) {
    html = html
      .replace(/>Seguir Agora</gi, `>Começar Agora<`)
      .replace(/>✓ Seguindo</gi, `>✓ ${escapeHtml(brandName)}<`);
  }

  // 2. Substitui badge / kicker genérico de prévia (preserva avatares curtos e satélites `.sat`)
  const actLabelPt: Record<string, string> = {
    hook: 'ATENÇÃO',
    tension: 'DESAFIO',
    demo: 'NA PRÁTICA',
    proof: 'RESULTADO',
    climax: 'VIRADA',
    cta: 'AGORA',
  };
  const badgeText =
    rawBadge ||
    (scene.act && actLabelPt[String(scene.act).toLowerCase()]) ||
    (brandName ? brandName.toUpperCase() : 'DESTAQUE');
  if (badgeText) {
    const safeBadge = escapeHtml(truncateClean(badgeText, 20));
    html = html.replace(
      /(<(?:span|div|small)[^>]*class="[^"]*(?:b20-k|b22-head|badge|kicker|eyebrow|op-td-k|op-kb-pill|ig\d+-pill|ig\d+-kicker|kh-pill)[^"]*"[^>]*>)([^<]{3,42})(<\/(?:span|div|small)>)/i,
      (full, openTag: string, inner: string, closeTag: string) => {
        if (/ig15-av|ig06-chk|avatar|\bsat\b|b22-hi/i.test(openTag) || inner.trim().length <= 2) return full;
        return `${openTag}${safeBadge}${closeTag}`;
      }
    );
    html = html.replace(
      /(<(?:span|div|small)[^>]*>)(ATENÇÃO|CENA HERO|ESTÉTICA PRO|★ NOVO MÉTODO|★ FOCO TOTAL|GATILHO SIMPLES|PROVA VISUAL · #04|PAINEL ATIVO|MÉTRICA|3 PASSOS VISUAIS|COMPARATIVO 3 PILARES|CHECKLIST|ANATOMIA · 4 CAMADAS|1 CLIQUE · ZERO CAOS|⏱ TEMPO LIMITADO|PORTAL|WORKSPACE · IA|CAMADA FRONTAL · Z2|DESTAQUE ATIVO)(<\/(?:span|div|small)>)/gi,
      `$1${safeBadge}$3`
    );
  }

  // 2B. Templates com slots curtos dedicados (evita estourar caixas e elimina 100% de placeholders de catálogo)
  const safeFallbackCopy = rawHeadline || truncateClean(scene.narrationText || scene.caption || '', 24);
  const impactWord = extractImpactKeyword(safeFallbackCopy || scene.narrationText || '', 10);
  const shortCoreWord = extractImpactKeyword(safeFallbackCopy || '', 11);
  const shortHeadline = truncateClean(safeFallbackCopy || '', 22);
  const shortLedHeadline = truncateClean(safeFallbackCopy || '', 18).toUpperCase();
  const shortSub = truncateClean(
    rawSubtitle || scene.caption || scene.narrationText || '',
    44
  );

  // Palavra gigante de fundo (`backdrop-word` .b21-giant -> 1 palavra curta até 10 chars)
  html = html.replace(
    /(<div[^>]*class="[^"]*b21-giant[^"]*"[^>]*>)([^<]{1,40})(<\/div>)/i,
    `$1${escapeHtml(impactWord)}$3`
  );
  // Card frontal do `backdrop-word` (`<strong>Profundidade Real</strong>` e `<p>Texto gigante...</p>`)
  html = html.replace(
    /(<strong[^>]*>)(Profundidade Real)(<\/strong>)/i,
    `$1${escapeHtml(shortHeadline || impactWord)}$3`
  );
  html = html.replace(
    /(<p[^>]*>)(Texto gigante atrás \+ imagem nítida na frente)(<\/p>)/i,
    `$1${escapeHtml(shortSub)}$3`
  );
  // Núcleo e satélites do `orbit` (`.b19-core strong` + `.sat`)
  html = html.replace(
    /(<div[^>]*class="[^"]*b19-core[^"]*"[^>]*>[\s\S]*?<strong[^>]*>)([^<]{1,30})(<\/strong>)/i,
    `$1${escapeHtml(shortCoreWord)}$3`
  );
  if (/class="[^"]*\bsat\b[^"]*"/i.test(html)) {
    const rawItems = Array.isArray(vars.items) ? vars.items.map((x) => String(x || '').trim()).filter(Boolean) : [];
    const satPills = deriveShortPillsFromCopy(rawItems, rawHeadline, scene.narrationText || scene.caption || '', 4, 9);
    const satIcons = ['✦', '▸', '◈', '✓'];
    let satIdx = 0;
    html = html.replace(
      /(<div[^>]*class="[^"]*\bsat\b[^"]*"[^>]*>)([^<]{1,30})(<\/div>)/gi,
      (full, openTag: string, _inner: string, closeTag: string) => {
        if (satIdx >= satPills.length) return full;
        const label = `${satIcons[satIdx % satIcons.length]} ${satPills[satIdx]}`;
        satIdx += 1;
        return `${openTag}${escapeHtml(label)}${closeTag}`;
      }
    );
  }
  // `spotlight` (`.b20-word` + `.fx-muted`)
  html = html.replace(
    /(<strong[^>]*class="[^"]*b20-word[^"]*"[^>]*>)([^<]{1,40})(<\/strong>)/i,
    `$1${escapeHtml(truncateClean(rawHeadline || impactWord, 16).toUpperCase())}$3`
  );
  html = html.replace(
    /(<small[^>]*class="[^"]*fx-muted[^"]*"[^>]*>)(Clareza máxima no ponto-chave)(<\/small>)/i,
    `$1${escapeHtml(truncateClean(shortSub || rawHeadline, 38))}$3`
  );
  // `lineup` (3 pilares `01 · BASE`, `02 · IDEAL`, `03 · PLUS` e badge `★ PRO`)
  if (/class="[^"]*b22-row[^"]*"/i.test(html)) {
    const rawItems = Array.isArray(vars.items) ? vars.items.map((x) => String(x || '').trim()).filter(Boolean) : [];
    const pillarLabels = deriveShortPillsFromCopy(rawItems, rawHeadline, scene.narrationText || scene.caption || '', 3, 10);
    let pIdx = 0;
    html = html.replace(
      /(<b[^>]*>)(01 · BASE|02 · IDEAL|03 · PLUS)(<\/b>)/gi,
      (full, openTag: string, _inner: string, closeTag: string) => {
        const lbl = pillarLabels[pIdx] || `PASSO 0${pIdx + 1}`;
        pIdx += 1;
        return `${openTag}0${pIdx} · ${escapeHtml(lbl.toUpperCase())}${closeTag}`;
      }
    );
    html = html.replace(
      /(<span[^>]*class="[^"]*b22-hi[^"]*"[^>]*>)([^<]{1,24})(<\/span>)/i,
      `$1★ ${escapeHtml(truncateClean(rawBadge || 'DESTAQUE', 10).toUpperCase())}$3`
    );
  }
  // `led-sign` (`.b23-led strong` -> máx 18 chars)
  html = html.replace(
    /(<div[^>]*class="[^"]*b23-led[^"]*"[^>]*>[\s\S]*?<strong[^>]*>)([^<]{1,40})(<\/strong>)/i,
    `$1${escapeHtml(shortLedHeadline || impactWord)}$3`
  );
  // `stage-2d-character-story` (`.s2d-bubble` -> frase real da cena, nunca "Vamos construir sua história!")
  html = html.replace(
    /(<div[^>]*class="[^"]*s2d-bubble[^"]*"[^>]*>)([^<]{2,120})(<\/div>)/i,
    `$1${escapeHtml(truncateClean(rawHeadline || shortSub || scene.narrationText || '', 44))}$3`
  );
  // `tap` (`.b29-btn b` e `.b29-ok` -> CTA e subtítulo reais da cena)
  html = html.replace(
    /(<div[^>]*class="[^"]*b29-btn[^"]*"[^>]*>[\s\S]*?<b[^>]*>)(Ativar Agora)(<\/b>)/i,
    `$1${escapeHtml(truncateClean(rawCta || rawHeadline || 'Ativar Agora', 22))}$3`
  );
  html = html.replace(
    /(<div[^>]*class="[^"]*b29-ok[^"]*"[^>]*>)(✓ Ação confirmada com 1 toque)(<\/div>)/i,
    `$1✓ ${escapeHtml(truncateClean(shortSub || rawHeadline || 'Resultado imediato', 34))}$3`
  );
  // `growth-chart-confetti` (`.b39-top small` e `strong` -> título e métrica reais)
  if (/class="[^"]*b39-top[^"]*"/i.test(html)) {
    const numMatch = `${rawMetric} ${scene.narrationText || ''} ${rawHeadline}`.match(
      /([+-]?\d{1,4}\s*%|\d+\s*em\s*\d+|\d+x|\d+\s*min|\d+\s*s)/i
    );
    const dynamicMetric = truncateClean(rawMetric || (numMatch ? numMatch[1] : '+300%'), 10);
    html = html.replace(
      /(<div[^>]*class="[^"]*b39-top[^"]*"[^>]*>[\s\S]*?<small[^>]*>)([^<]{2,40})(<\/small>)/i,
      `$1${escapeHtml(truncateClean(rawHeadline || badgeText || 'CRESCIMENTO', 22).toUpperCase())}$3`
    );
    html = html.replace(
      /(<div[^>]*class="[^"]*b39-top[^"]*"[^>]*>[\s\S]*?<strong[^>]*>)([^<]{1,20})(<\/strong>)/i,
      `$1${escapeHtml(dynamicMetric)}$3`
    );
  }
  // `radar-sweep-telemetry` (`.op-rad-lock`, `.op-rad-hud span` e `strong`)
  if (/class="[^"]*op-rad-hud[^"]*"/i.test(html)) {
    const numMatch = `${rawMetric} ${scene.narrationText || ''} ${rawHeadline}`.match(
      /([+-]?\d{1,4}\s*%|\d+\s*em\s*\d+|\d+x|\d+\s*min)/i
    );
    const radMetric = truncateClean(rawMetric || (numMatch ? numMatch[1] : impactWord), 14);
    html = html.replace(
      /(<div[^>]*class="[^"]*op-rad-lock[^"]*"[^>]*>)([^<]{2,32})(<\/div>)/i,
      `$1${escapeHtml(truncateClean(badgeText || impactWord, 14).toUpperCase())}$3`
    );
    html = html.replace(
      /(<div[^>]*class="[^"]*op-rad-hud[^"]*"[^>]*>[\s\S]*?<span[^>]*>)([^<]{2,40})(<\/span>)/i,
      `$1${escapeHtml(truncateClean(rawHeadline || 'RESULTADO EM FOCO', 22).toUpperCase())}$3`
    );
    html = html.replace(
      /(<div[^>]*class="[^"]*op-rad-hud[^"]*"[^>]*>[\s\S]*?<strong[^>]*>)([^<]{2,24})(<\/strong>)/i,
      `$1${escapeHtml(radMetric)}$3`
    );
  }
  // `ig-10-pull-back-reveal` (`.ig10-center strong` e 4 mini-cards `.ig10-mod b` sempre contextualizados)
  if (/class="[^"]*ig10-bento[^"]*"/i.test(html)) {
    html = html.replace(
      /(<div[^>]*class="[^"]*ig10-center[^"]*"[^>]*>[\s\S]*?<strong[^>]*>)([^<]{2,56})(<\/strong>)/i,
      `$1${escapeHtml(truncateClean(rawHeadline || shortHeadline || 'DESTAQUE', 20))}$3`
    );
    const rawItems = Array.isArray(vars.items) ? vars.items.map((x) => String(x || '').trim()).filter(Boolean) : [];
    const quadLabels = deriveShortPillsFromCopy(rawItems, rawHeadline, scene.narrationText || scene.caption || '', 4, 14);
    html = replaceNthTagText(
      html,
      /(<div[^>]*class="[^"]*ig10-mod[^"]*"[^>]*>[\s\S]*?<b[^>]*>)([^<]{2,32})(<\/b>)/gi,
      quadLabels.map((q) => q.toUpperCase())
    );
  }

  // 3. Substitui métrica numérica principal se fornecida
  if (rawMetric) {
    const safeMetric = escapeHtml(truncateClean(rawMetric, 12));
    const beforeMetric = html;
    html = html.replace(
      /(<(?:div|span|strong|b)[^>]*>)(100%|\+312%|R\$\s*2\.480,00|00\s*:\s*05\s*:\s*00)(<\/(?:div|span|strong|b)>)/i,
      `$1${safeMetric}$3`
    );
    if (html === beforeMetric) {
      html = html.replace(
        /(<(?:div|span|strong|b)[^>]*class="[^"]*(?:metric|kpi|counter|stat-num|ring-val|b44-val|pct|score)[^"]*"[^>]*>)([^<]{1,20})(<\/(?:div|span|strong|b)>)/i,
        `$1${safeMetric}$3`
      );
    }
  }
  if (rawMetricLabel) {
    html = html.replace(
      /(<(?:div|span|small|p|h3|h4|strong)[^>]*>)(PRECISÃO|Escala Mensal|CONTA ATIVA)(<\/(?:div|span|small|p|h3|h4|strong)>)/i,
      `$1${escapeHtml(rawMetricLabel)}$3`
    );
  }

  // 4. Substitui headline principal (h1 -> h2 -> .fx-title -> textos placeholder conhecidos)
  if (rawHeadline) {
    const safeH = escapeHtml(truncateClean(rawHeadline, 24));
    let replacedHeadline = /class="[^"]*(?:b19-core|b20-word|b21-giant|b23-led)[^"]*"/i.test(html);

    // Substitui textos conhecidos de templates que quebram a linha em múltiplos spans (ex.: kinetic-hook-text)
    if (/O SEGREDO[\s\S]{0,160}ESTÁ[\s\S]{0,160}AQUI/i.test(html)) {
      const words = rawHeadline.split(/\s+/).filter(Boolean);
      const line1 = escapeHtml(words.slice(0, Math.max(1, Math.ceil(words.length / 3))).join(' '));
      const line2 = escapeHtml(
        words.slice(Math.max(1, Math.ceil(words.length / 3)), Math.max(2, Math.ceil((words.length * 2) / 3))).join(' ') || ''
      );
      const line3 = escapeHtml(words.slice(Math.max(2, Math.ceil((words.length * 2) / 3))).join(' ') || brandName.toUpperCase() || 'TURBO');
      html = html
        .replace(/>O SEGREDO</i, `>${line1}<`)
        .replace(/>ESTÁ</i, `>${line2 || 'DE'}<`)
        .replace(/>AQUI</i, `>${line3}<`);
      replacedHeadline = true;
    }

    if (!replacedHeadline && /<h1[\s>]/i.test(html)) {
      html = html.replace(/(<h1[^>]*>)[\s\S]*?(<\/h1>)/i, `$1${safeH}$2`);
      replacedHeadline = true;
    }
    if (!replacedHeadline && /<h2[\s>]/i.test(html)) {
      html = html.replace(/(<h2[^>]*>)[\s\S]*?(<\/h2>)/i, `$1${safeH}$2`);
      replacedHeadline = true;
    }
    if (!replacedHeadline && /class="[^"]*(?:fx-title|headline|hero-title|main-title|big-word|backdrop-word|led-text|card-title)[^"]*"/i.test(html)) {
      html = html.replace(
        /(<(?:div|span|h3|strong)[^>]*class="[^"]*(?:fx-title|headline|hero-title|main-title|big-word|backdrop-word|led-text|card-title)[^"]*"[^>]*>)([^<]{2,64})(<\/(?:div|span|h3|strong)>)/i,
        `$1${safeH}$3`
      );
      replacedHeadline = true;
    }
    if (!replacedHeadline && /<h3[\s>]/i.test(html)) {
      html = html.replace(/(<h3[^>]*>)([^<]{2,64})(<\/h3>)/i, `$1${safeH}$3`);
      replacedHeadline = true;
    }
    if (!replacedHeadline) {
      html = html.replace(
        /(<(?:div|span|strong|h3)[^>]*>)(MUDE O JOGO|Domine em 5 Minutos|Design de Cinema|Resultado Comprovado|IMPACTO VISUAL|FORA DA CAIXA|CRESCIMENTO REAL|Visual Inteligente|NOVO NÍVEL|1 CLIQUE|ECOSSISTEMA 3D)(<\/(?:div|span|strong|h3)>)/i,
        `$1${safeH}$3`
      );
    }
  }

  // 5. Substitui subtítulo / descrição principal
  const subText =
    rawSubtitle ||
    (scene.caption && scene.caption.trim().length > 0 ? truncateClean(scene.caption, 64) : '');
  if (subText) {
    const safeSub = escapeHtml(truncateClean(subText, 68));
    html = html.replace(
      /(<(?:p|div|small)[^>]*>)(Tipografia cinética com foco total na mensagem|Guia visual passo a passo|Fotografia real combinada com vidro fosco e tipografia limpa|Conteúdo prático todos os dias|Áudio, visual e ritmo cravados|Qualidade constante em cada cena|Tudo no lugar certo\.|VISUAL DE ESTÚDIO)(<\/(?:p|div|small)>)/i,
      `$1${safeSub}$3`
    );
    if (rawSubtitle) {
      const beforeSub = html;
      html = html.replace(
        /(<p[^>]*>)([^<]{4,110})(<\/p>)/i,
        `$1${safeSub}$3`
      );
      if (html === beforeSub) {
        html = html.replace(
          /(<(?:div|span|small)[^>]*class="[^"]*(?:subtitle|sub-title|desc|description|caption|body-copy|b33-bot)[^"]*"[^>]*>)([^<]{4,110})(<\/(?:div|span|small)>)/i,
          `$1${safeSub}$3`
        );
      }
    }
  }

  // 6. Substitui itens estruturados quando fornecidos em variablesOverride
  const items = Array.isArray(vars.items) ? vars.items.map((x) => String(x || '').trim()).filter(Boolean) : [];
  if (items.length > 0) {
    const beforeItems = html;
    // Pipeline / Checklist / Layers / Bento titles
    html = replaceNthTagText(
      html,
      /(<(?:strong|span|b)[^>]*>)(Ideia & Prompt|Narração Cloud|Motion & SFX|MP4 -14 LUFS|Roteiro estruturado|Imagens reais em cena|Render em 1 clique|Render 1080p pronto|Legendas & Tipografia|Personagens & Objetos|Efeitos & Transições|Ambiente 8 Camadas|ROTEIRO|VOZ PT-BR|MOTION 2D|RENDER|ROTEIRO IA|MÍDIA REAL|VOZ NEURAL|RENDER MP4)(<\/(?:strong|span|b)>)/gi,
      items
    );
    if (html === beforeItems) {
      html = replaceNthTagText(
        html,
        /(<li[^>]*>)([^<]{2,60})(<\/li>)/gi,
        items
      );
    }
    if (html === beforeItems) {
      html = replaceNthTagText(
        html,
        /(<(?:span|div)[^>]*class="[^"]*(?:tag|chip|step-item|check-item|list-item|card-label|pill-item)[^"]*"[^>]*>)([^<]{2,48})(<\/(?:span|div)>)/gi,
        items
      );
    }
  }

  const subItems = Array.isArray(vars.subItems) ? vars.subItems.map((x) => String(x || '').trim()).filter(Boolean) : [];
  if (subItems.length > 0) {
    html = replaceNthTagText(
      html,
      /(<(?:small|span|p)[^>]*>)(Gancho nos primeiros 3s|Zero tela vazia ou texto solto|Pronto para Reels e Shorts|Áudio masterizado -14 LUFS|IA Cloud|Lip-Sync|64 Efeitos|1080p MP4)(<\/(?:small|span|p)>)/gi,
      subItems
    );
  }

  const messages = Array.isArray(vars.messages) ? vars.messages.map((x) => String(x || '').trim()).filter(Boolean) : [];
  if (messages.length > 0) {
    html = replaceNthTagText(
      html,
      /(<(?:div|p|span)[^>]*>)(Como fica o resultado na prática\?|Pronto em Full HD e no seu estilo! ✓|Novo resultado ativo!)(<\/(?:div|p|span)>)/gi,
      messages
    );
  }

  const labels = Array.isArray(vars.cards) ? vars.cards.map((x) => String(x || '').trim()).filter(Boolean) : [];
  if (labels.length > 0) {
    html = replaceNthTagText(
      html,
      /(<(?:div|span|strong|small)[^>]*>)(TAKE 01 ✓|TAKE 02|TAKE 03|ROTEIRO|CENAS 3D|EM ÓRBITA|ÁUDIO PRO)(<\/(?:div|span|strong|small)>)/gi,
      labels
    );
  }

  return html;
}
