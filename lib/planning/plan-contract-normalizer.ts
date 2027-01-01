/**
 * Normalizador Determinístico de Contrato (Etapa 1 -> Jobs -> Videos)
 *
 * Garante que NENHUM plano, job ou vídeo publicado seja gravado no Firestore com
 * blocos estruturais vazios (`{}` / `[]`) em `briefing`, `format`, `visual`,
 * `narration`, `audio`, `production`, `delivery` ou `socialPublication`.
 */

import type { SocialPublicationCopySchema } from '@/types/prompt-schemas';

export interface PlanBrandContractDefaults {
  brandName: string;
  titleFallback: string;
  ideaFallback: string;
  styleIdFallback: string;
  primaryColor: string;
  secondaryColor: string;
  sceneBg: string;
  logoPath?: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  durationSec: number;
  sceneDurationSec: number;
  fps: number;
  defaultVoice?: string;
  defaultCta?: string;
  narration?: string;
}

function cleanStr(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function cleanStrArray(v: unknown, maxItems = 12): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((item) => String(item ?? '').trim()).filter(Boolean).slice(0, maxItems);
}

function slugHashtag(word: string): string {
  const clean = word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  return clean.length >= 3 ? `#${clean}` : '';
}

/**
 * Garante que `socialPublication` sempre tenha 3 títulos, 3 legendas curtas,
 * 3 legendas longas e hashtags válidas (nunca arrays vazios `[]`).
 */
export function ensureCompleteSocialPublication(args: {
  raw?: unknown;
  title: string;
  idea: string;
  narration?: string;
  ctaText?: string;
  brandName?: string;
}): SocialPublicationCopySchema {
  const rawObj = (args.raw && typeof args.raw === 'object' ? args.raw : {}) as Record<string, unknown>;
  const title = cleanStr(args.title) || 'Vídeo Exclusivo';
  const brand = cleanStr(args.brandName) || 'Video Turbo';
  const cta = cleanStr(args.ctaText) || `Conheça ${brand} agora!`;

  // Limpa ruído de metadados ("Objetivo: ...", "CTA: ...") da ideia para gerar legendas naturais
  const cleanIdea = cleanStr(args.idea)
    .replace(/\b(?:Objetivo|CTA|Público|Tom)\s*:[^\n.]*[.\n]?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const narrationSnippet = cleanStr(args.narration)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);

  const shortHook = title.length > 72 ? `${title.slice(0, 69).trim()}...` : title;
  const fallbackTitles = [
    shortHook,
    `${brand}: ${shortHook}`.slice(0, 88),
    `Pare de perder tempo — ${shortHook}`.slice(0, 88),
  ];

  const rawTitles = cleanStrArray(rawObj.titleSuggestions, 3);
  const titleSuggestions = [
    rawTitles[0] || fallbackTitles[0],
    rawTitles[1] || fallbackTitles[1],
    rawTitles[2] || fallbackTitles[2],
  ] as [string, string, string];

  const baseDesc = cleanIdea || narrationSnippet || title;
  const fallbackShorts = [
    `${baseDesc.slice(0, 120)} ${cta}`.trim(),
    `${shortHook} Descubra como resolver isso hoje. ${cta}`.trim(),
    `Você se identifica com isso? ${baseDesc.slice(0, 105)} ${cta}`.trim(),
  ];
  const rawShorts = cleanStrArray(rawObj.shortDescriptionSuggestions, 3);
  const shortDescriptionSuggestions = [
    rawShorts[0] || fallbackShorts[0],
    rawShorts[1] || fallbackShorts[1],
    rawShorts[2] || fallbackShorts[2],
  ] as [string, string, string];

  const longLead = narrationSnippet || baseDesc;
  const fallbackLongs = [
    `${shortHook}\n\n${longLead}\n\n👉 ${cta}`,
    `Se você busca resultados práticos sem complicação, confira:\n${baseDesc}\n\nSalve este vídeo para consultar depois e ${cta.toLowerCase()}`,
    `${brand} na prática: ${longLead}\n\nComente "QUERO" ou clique no link da bio — ${cta}`,
  ];
  const rawLongs = cleanStrArray(rawObj.longDescriptionSuggestions, 3);
  const longDescriptionSuggestions = [
    rawLongs[0] || fallbackLongs[0],
    rawLongs[1] || fallbackLongs[1],
    rawLongs[2] || fallbackLongs[2],
  ] as [string, string, string];

  const existingTags = cleanStrArray(rawObj.hashtags, 10).map((t) =>
    t.startsWith('#') ? t : `#${t.replace(/^#+/, '')}`
  );
  const derivedStopwords = new Set([
    'para', 'como', 'quem', 'nunca', 'sempre', 'todo', 'toda', 'mais', 'muito',
    'isso', 'essa', 'esse', 'voce', 'voces', 'sobre', 'com', 'sem', 'entre', 'pelo', 'pela',
  ]);
  const words = `${title} ${cleanIdea}`
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-ZÀ-ÿ0-9]/g, ''))
    .filter((w) => w.length >= 4 && !derivedStopwords.has(w.toLowerCase()));
  const autoTags = [
    slugHashtag(brand),
    ...words.slice(0, 4).map(slugHashtag),
    '#marketingdigital',
    '#conteudo',
    '#reels',
  ].filter(Boolean);

  const hashtags = Array.from(new Set(existingTags.length >= 3 ? existingTags : [...existingTags, ...autoTags])).slice(0, 8);

  return {
    titleSuggestions,
    shortDescriptionSuggestions,
    longDescriptionSuggestions,
    hashtags,
  };
}

/**
 * Normaliza TODOS os blocos obrigatórios de um planejamento (`PlanningGeneralOutput`),
 * preenchendo qualquer objeto `{}` ou subcampo vazio com dados reais da marca e do briefing.
 */
export function normalizeStage1PlanContract(args: {
  plan: Record<string, unknown>;
  defaults: PlanBrandContractDefaults;
}): {
  briefing: Record<string, unknown>;
  format: Record<string, unknown>;
  visual: Record<string, unknown>;
  narration: Record<string, unknown>;
  audio: Record<string, unknown>;
  strategy: Record<string, unknown>;
  production: Record<string, unknown>;
  delivery: Record<string, unknown>;
  socialPublication: SocialPublicationCopySchema;
} {
  const { plan, defaults } = args;
  const title = cleanStr(plan.title) || defaults.titleFallback;
  const idea = cleanStr(plan.idea) || defaults.ideaFallback;
  const fullNarration = cleanStr(plan.fullNarration) || cleanStr(defaults.narration) || idea;

  const rawBriefing = (plan.briefing && typeof plan.briefing === 'object' ? plan.briefing : {}) as Record<string, unknown>;
  const rawFormat = (plan.format && typeof plan.format === 'object' ? plan.format : {}) as Record<string, unknown>;
  const rawVisual = (plan.visual && typeof plan.visual === 'object' ? plan.visual : {}) as Record<string, unknown>;
  const rawNarration = (plan.narration && typeof plan.narration === 'object' ? plan.narration : {}) as Record<string, unknown>;
  const rawAudio = (plan.audio && typeof plan.audio === 'object' ? plan.audio : {}) as Record<string, unknown>;
  const rawStrategy = (plan.strategy && typeof plan.strategy === 'object' ? plan.strategy : {}) as Record<string, unknown>;
  const rawProduction = (plan.production && typeof plan.production === 'object' ? plan.production : {}) as Record<string, unknown>;
  const rawDelivery = (plan.delivery && typeof plan.delivery === 'object' ? plan.delivery : {}) as Record<string, unknown>;

  // Extrai possível CTA / Objetivo escritos dentro da ideia caso o briefing tenha vindo vazio
  const ctaFromIdea = /\bCTA\s*:\s*([^\n]+)/i.exec(idea)?.[1]?.trim() || '';
  const objFromIdea = /\bObjetivo\s*:\s*([^\n]+)/i.exec(idea)?.[1]?.trim() || '';
  const ctaText = cleanStr(rawBriefing.ctaText) || ctaFromIdea || cleanStr(defaults.defaultCta) || `Conheça ${defaults.brandName}`;

  const briefing: Record<string, unknown> = {
    brandOrTopic: cleanStr(rawBriefing.brandOrTopic) || defaults.brandName || title,
    mainMessage: cleanStr(rawBriefing.mainMessage) || fullNarration.slice(0, 180) || title,
    audience: cleanStr(rawBriefing.audience) || 'Empreendedores e criadores digitais',
    region: cleanStr(rawBriefing.region) || 'Brasil',
    objective: cleanStr(rawBriefing.objective) || objFromIdea || 'Retenção e conversão',
    ctaText,
    ...(cleanStr(rawBriefing.pronunciation) ? { pronunciation: cleanStr(rawBriefing.pronunciation) } : {}),
  };

  const format: Record<string, unknown> = {
    aspectRatio:
      rawFormat.aspectRatio === '16:9' || rawFormat.aspectRatio === '1:1' || rawFormat.aspectRatio === '9:16'
        ? rawFormat.aspectRatio
        : defaults.aspectRatio,
    platform: cleanStr(rawFormat.platform) || 'Reels, TikTok e Shorts',
    fps: Number(rawFormat.fps || defaults.fps || 30),
    durationSec: Number(rawFormat.durationSec || defaults.durationSec || 30),
    sceneDurationSec: Number(rawFormat.sceneDurationSec || defaults.sceneDurationSec || 4),
    hookStyle: cleanStr(rawFormat.hookStyle) || 'Gancho visual direto',
    cutPacing: cleanStr(rawFormat.cutPacing) || 'dinamico',
    motionIntensity: cleanStr(rawFormat.motionIntensity) || 'Média',
    transitions: cleanStrArray(rawFormat.transitions, 6).length > 0
      ? cleanStrArray(rawFormat.transitions, 6)
      : ['cross-zoom', 'whip-pan'],
    syncSubtitles: rawFormat.syncSubtitles !== false,
    endCard: rawFormat.endCard !== false,
  };

  const visual: Record<string, unknown> = {
    primaryColor: cleanStr(rawVisual.primaryColor) || defaults.primaryColor || '#D4AF37',
    secondaryColor: cleanStr(rawVisual.secondaryColor) || defaults.secondaryColor || '#F5D67B',
    sceneBg: cleanStr(rawVisual.sceneBg) || defaults.sceneBg || 'Escuro editorial (#09090B)',
    imageType: cleanStr(rawVisual.imageType) || 'Editorial cinematográfico',
    logoPath: cleanStr(rawVisual.logoPath) || defaults.logoPath || '',
    heroCharacterId: typeof rawVisual.heroCharacterId === 'string' ? rawVisual.heroCharacterId : null,
    heroAction: cleanStr(rawVisual.heroAction) || 'talk-gesture',
    heroEnvironmentId: typeof rawVisual.heroEnvironmentId === 'string' ? rawVisual.heroEnvironmentId : null,
    searchArchiveOrg: rawVisual.searchArchiveOrg !== false,
    allowPolymorphicCreativeSlots: rawVisual.allowPolymorphicCreativeSlots !== false,
    allowDynamicEffectExtension: rawVisual.allowDynamicEffectExtension !== false,
  };

  const narration: Record<string, unknown> = {
    voice: cleanStr(rawNarration.voice) || defaults.defaultVoice || 'pt-BR-AntonioNeural',
    rate: cleanStr(rawNarration.rate) || '1.0x',
    tone: cleanStr(rawNarration.tone) || 'Natural e envolvente',
  };

  const audio: Record<string, unknown> = {
    includeBgm: rawAudio.includeBgm !== false,
    bgmType: cleanStr(rawAudio.bgmType) || 'Moderno',
    bgmStyle: cleanStr(rawAudio.bgmStyle) || 'Editorial dinâmico',
    bgmRoute: cleanStr(rawAudio.bgmRoute) || null,
    sfxLevel: cleanStr(rawAudio.sfxLevel) || 'Equilibrado',
    bgmDucking: cleanStr(rawAudio.bgmDucking) || '-12 dB durante a fala',
  };

  const strategy: Record<string, unknown> = {
    pillar: cleanStr(rawStrategy.pillar) || 'Autoridade & Conversão',
    persona: cleanStr(rawStrategy.persona) || String(briefing.audience),
    funnel_stage: cleanStr(rawStrategy.funnel_stage) || 'topo-meio',
    storyboardStrategy: cleanStr(rawStrategy.storyboardStrategy) || 'Ritmo dinâmico e progressivo',
  };

  const production: Record<string, unknown> = {
    renderEngine: cleanStr(rawProduction.renderEngine) || 'HyperFrames (Apache 2.0)',
    visualQa: rawProduction.visualQa !== false,
    extraNotes: cleanStr(rawProduction.extraNotes) || 'Sincronia narrativa-primeiro com End-Card da marca.',
  };

  const safeSlug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42) || 'video-turbo';

  const delivery: Record<string, unknown> = {
    priority:
      rawDelivery.priority === 'high' || rawDelivery.priority === 'medium' || rawDelivery.priority === 'low'
        ? rawDelivery.priority
        : 'high',
    outputFilename: cleanStr(rawDelivery.outputFilename) || `${safeSlug}.mp4`,
    scheduledFor: cleanStr(rawDelivery.scheduledFor),
  };

  const socialPublication = ensureCompleteSocialPublication({
    raw: plan.socialPublication,
    title,
    idea,
    narration: fullNarration,
    ctaText,
    brandName: defaults.brandName,
  });

  return {
    briefing,
    format,
    visual,
    narration,
    audio,
    strategy,
    production,
    delivery,
    socialPublication,
  };
}
