import type { VideoModelScene } from '@/lib/video-models';

export interface SceneCopyBrandContext {
  brandName?: string;
  brandHandle?: string;
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncateClean(value: string, maxLen: number): string {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1).trim();
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.55 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:!?-]+$/, '') + '…';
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

  const rawHeadline = String(vars.headline || scene.headline || scene.title || '').trim();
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

  // 2. Substitui badge / kicker genérico de prévia (preserva avatares curtos como .ig15-av e checkmarks ✓)
  const badgeText =
    rawBadge ||
    (brandName && scene.act ? `${brandName.toUpperCase()} · ${scene.act.toUpperCase()}` : '');
  if (badgeText) {
    const safeBadge = escapeHtml(truncateClean(badgeText, 28));
    html = html.replace(
      /(<(?:span|div|small)[^>]*class="[^"]*(?:fx-pill|badge|kicker|pill|tag|eyebrow|op-td-k|op-kb-pill|ig\d+-pill|ig\d+-kicker|kh-pill)[^"]*"[^>]*>)([^<]{3,42})(<\/(?:span|div|small)>)/i,
      (full, openTag: string, inner: string, closeTag: string) => {
        if (/ig15-av|ig06-chk|avatar/i.test(openTag) || inner.trim().length <= 2) return full;
        return `${openTag}${safeBadge}${closeTag}`;
      }
    );
    html = html.replace(
      /(<(?:span|div|small)[^>]*>)(ATENÇÃO|CENA HERO|ESTÉTICA PRO|★ NOVO MÉTODO|GATILHO SIMPLES|PROVA VISUAL · #04|PAINEL ATIVO|MÉTRICA|3 PASSOS VISUAIS|CHECKLIST|ANATOMIA · 4 CAMADAS|1 CLIQUE · ZERO CAOS|⏱ TEMPO LIMITADO|PORTAL|WORKSPACE · IA)(<\/(?:span|div|small)>)/i,
      `$1${safeBadge}$3`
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
    const safeH = escapeHtml(truncateClean(rawHeadline, 34));
    let replacedHeadline = false;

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
