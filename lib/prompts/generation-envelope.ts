import type { PromptTemplateOverride, UniversalPromptKind } from '@/lib/prompts/universal-prompt-engine';

/**
 * Encapador Universal de Prompts de Geração — Vídeo Turbo v13.0 (100% Cloud-First · Prompt Studio)
 *
 * REGRA ARQUITETURAL:
 * 1. NUNCA enviar o conceito cru gerado pelo LLM diretamente para um motor de geração.
 * 2. Todo encapamento lê ao vivo o template salvo no Prompt Studio (Firestore `prompt_templates`):
 *    - `image_generation_envelope`      → Imagem / Overlay GPU (SDXL-Turbo / FLUX)
 *    - `video_generation_envelope`      → Vídeo GPU (Wan / LTX)
 *    - `procedural_generation_envelope` → Ambiente / Personagem / Objeto 2D/2.5D
 * 3. Qualquer edição feita pelo ADM no Prompt Studio entra em vigor IMEDIATAMENTE em todas as requisições.
 */

export type GenerationEnvelopeKind =
  | 'image'
  | 'overlay'
  | 'video'
  | 'environment'
  | 'character'
  | 'object';

export const DEFAULT_IMAGE_ENVELOPE_TEMPLATE =
  '{{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{COMPOSICAO}}, {{OPTICA}}';

export const DEFAULT_VIDEO_ENVELOPE_TEMPLATE =
  '{{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}';

export const DEFAULT_PROCEDURAL_ENVELOPE_TEMPLATE = [
  '[ENVELOPE DE GERAÇÃO · {{TIPO}} · {{ESCOPO}}]',
  'TEMA DO VÍDEO: "{{TEMA_VIDEO}}"',
  'CONCEITO PLANEJADO PELA IA: {{CONCEITO_IA}}',
  'DIREÇÃO ESTÉTICA CONCEITUAL ({{STYLE_ID}}): {{ESTILO_CONCEITUAL}}',
  'PALETA DA MARCA ({{BRAND_NAME}} · modo={{COLOR_MODE}}): {{PALETA_MARCA}}',
  'ENQUADRAMENTO: {{ENQUADRAMENTO}}',
  '{{ESPECIFICACOES_TECNICAS}}',
].join('\n');

export function resolveEnvelopePromptKind(kind: GenerationEnvelopeKind): UniversalPromptKind {
  if (kind === 'video') return 'video_generation_envelope';
  return 'image_generation_envelope';
}

export interface GenerationEnvelopeInput {
  kind: GenerationEnvelopeKind;
  rawConcept: string;
  videoTitle: string;
  styleId: string;
  styleConceptualDirective: string;
  aspectRatio: string;
  frameWidth?: number;
  frameHeight?: number;
  /** Percentual da vitrine 360x640 ocupado por este slot (ex.: 6.1 para cards 4-em-1) */
  viewportAreaPct?: number;
  /** Classificação de tamanho/densidade do container ('micro' | 'compact' | 'hero' | 'fullbleed') */
  sizeTier?: 'micro' | 'compact' | 'hero' | 'fullbleed';
  slotName?: string;
  scopeLabel?: string;
  colorInputMode?: 'auto' | 'brand' | 'style' | 'neutral' | string;
  brandName?: string;
  brandPrimaryHex?: string;
  brandAccentHex?: string;
  brandBgHex?: string;
  requiresTransparency?: boolean;
  durationSec?: number;
  /** Modelo de destino (ex.: 'flux-1-schnell', 'sdxl-turbo') para calibrar estilo de prosa e orçamento de tokens */
  targetModel?: string;
  /** Override ao vivo do Prompt Studio (Firestore `prompt_templates/{kind}`) */
  promptStudioOverride?: PromptTemplateOverride | null;
}

export interface GenerationEnvelopeResult {
  /** Prompt final pronto para enviar ao motor (GPU Difusão ou LLM Procedural) */
  motorPrompt: string;
  /** Versão estruturada em camadas para exibição transparente no container "PROMPT EXATO (IA)" */
  displayPrompt: string;
  /** Conceito higienizado sem lixo nem cores hardcoded */
  sanitizedConcept: string;
  /** Paleta descritiva resolvida */
  resolvedPaletteEnglish: string;
  /** Kind oficial no Prompt Studio usado para montar este envelope */
  promptStudioKind: UniversalPromptKind;
  /** Indica se um override customizado do Prompt Studio foi aplicado */
  usedPromptStudioOverride: boolean;
}

/** Converte qualquer código hex (#RRGGBB) em nome descritivo cinematográfico em inglês para difusão */
export function hexToDiffusionColorName(hex?: string): string {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return '';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (l < 0.12) return 'deep obsidian black';
  if (l > 0.9) return 'crisp pure white';
  if (d < 0.08) return l < 0.4 ? 'charcoal slate gray' : 'brushed silver gray';
  const h =
    (max === r
      ? (g - b) / d + (g < b ? 6 : 0)
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4) * 60;
  if (h < 20 || h >= 340) return 'rich crimson red';
  if (h < 42) return 'warm amber orange';
  if (h < 62) return 'warm metallic gold';
  if (h < 155) return 'emerald green';
  if (h < 200) return 'electric cyan teal';
  if (h < 255) return 'deep royal blue';
  if (h < 295) return 'royal violet purple';
  return 'vibrant magenta rose';
}

/** Remove lixo de template, cores hardcoded antigas (plum/violet), hex literais e termos que ativam grid/collage/texto */
export function sanitizeRawGenerationConcept(raw: string, customNegativeRules?: string): string {
  let out = String(raw || '')
    .replace(/^<+|>+$/g, '')
    .replace(/cor de entrada autom[áa]tica\.?/gi, '')
    .replace(/(?:in\s+)?tinta\s+plum\s*#?241726/gi, '')
    .replace(/(?:and\s+)?shadows?\s+in\s+violet\s*#?5B5173/gi, '')
    .replace(/#(?:241726|5B5173)/gi, '')
    .replace(/\(\s*#[0-9a-f]{6}\s*\)/gi, '')
    .replace(/#([0-9a-f]{6})\b/gi, (_, hex) => hexToDiffusionColorName(hex) || '')
    .replace(/\b(?:the\s+)?text\s+['"][^'"]{1,80}['"]\s*(?:is\s+)?[^.,;]{0,60}[.,;]?/gi, '')
    .replace(/['"][^'"]{2,40}['"]\s+is\s+centered\s+in\s+bold[^.,;]{0,60}[.,;]?/gi, '')
    .replace(/\b(?:swiss\s+international\s+typographic\s+modernist\s+(?:poster\s+)?design|typographic\s+modernist\s+poster\s+design|strict\s+mathematical\s+grid|poster\s+design|backdrop-word\s+effect|off-white\s+paper|museum[- ]like\s+graphic)\b/gi, 'clean minimalist editorial studio photography')
    .replace(/visual storytelling frame(?: illustrating)?:\s*/gi, '')
    .replace(/\bunreal\s+engine\s*5?(?:\s+render)?\b/gi, 'commercial 3D studio render')
    .replace(/\bue5\b/gi, 'commercial 3D studio')
    .replace(/\bcentral\s+hero\s+(?:scene|figure)\b/gi, 'central focal subject')
    .replace(/\bhero\s+sculptural\b/gi, 'sculptural centerpiece')
    .replace(/\bhero\s+visual\b/gi, 'key focal visual')
    .replace(/\b(a|the)\s+hero\b(?=[,\s.])/gi, '$1 creator')
    .replace(/\b(?:no\s+)?(?:collage|grid|split\s*screen|multi[- ]?panel|watermarks?|logos?)\b/gi, '');

  if (customNegativeRules && customNegativeRules.trim()) {
    const forbiddenTerms = customNegativeRules
      .split(/[\n,;]+/)
      .map((t) => t.replace(/^[-•*]\s*/, '').trim())
      .filter((t) => t.length >= 3 && t.length <= 40);
    for (const term of forbiddenTerms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(escaped, 'gi'), '');
    }
  }

  return out.replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim();
}

type StyleMediaFamily = 'photorealistic' | 'stylized_3d' | 'illustration_2d' | 'editorial_graphic';

function classifyStyleMediaFamily(styleId: string, directive: string): StyleMediaFamily {
  const s = `${styleId} ${directive}`.toLowerCase();
  if (/pixar|3d-animation|cinematic-3d|cel-shaded-3d|claymation|voxel|toy-brick|tin-toy|needle-felt|3d render|octane/.test(s)) {
    return 'stylized_3d';
  }
  if (/anime|cartoon|storybook|rubber-hose|crayon|sand-animation|watercolor|comic|manga|hand-drawn|2d animation|illustrat/.test(s)) {
    return 'illustration_2d';
  }
  if (/swiss-editorial|flat-vector|neon-line|minimal-dark|editorial|typograph|poster|modernist|graphic|blueprint/.test(s)) {
    return 'editorial_graphic';
  }
  return 'photorealistic';
}

/** Remove termos de pôster/tipografia/grade que induzem modelos de difusão a desenhar letras borradas ou grids divididos */
function cleanStyleDirectiveForDiffusion(directive: string, family: StyleMediaFamily): string {
  const cleaned = String(directive || '')
    .replace(/\b(strict\s+mathematical\s+grid|typographic\s+modernist\s+poster\s+design|swiss\s+international\s+typographic|poster\s+design|newspaper\s+layout|bold\s+typography|sans-serif\s+text|grid\s+layout|split\s*screen|collage)\b/gi, '')
    .replace(/#([0-9a-f]{6})\b/gi, (_, hex) => hexToDiffusionColorName(hex) || '')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/^[\s,.;]+|[\s,.;]+$/g, '')
    .trim();

  if (family === 'editorial_graphic') {
    return cleaned.length >= 16
      ? `refined modern editorial visual direction, ${cleaned}, clean architectural space and bold figure-ground contrast`
      : 'refined modern editorial studio art direction, crisp minimalist geometry, rich studio contrast and clean visual hierarchy';
  }
  return cleaned || 'high-end cinematic studio art direction with cohesive lighting';
}

function buildSlotCompositionDirective(
  slotName?: string,
  isIsolated?: boolean,
  sizeTier?: 'micro' | 'compact' | 'hero' | 'fullbleed',
  viewportAreaPct?: number
): string {
  if (isIsolated) {
    return 'single isolated subject centered cleanly with breathing margin against a uniform seamless studio backdrop, sharp silhouette edges, uncluttered frame';
  }
  const s = String(slotName || '').toLowerCase();
  if (sizeTier === 'fullbleed' || s === 'bg' || s === 'background' || s === 'backdrop') {
    return 'wide atmospheric background environment shot with generous clean negative space across the center and upper third, soft depth-of-field backdrop that supports foreground motion graphics without visual clutter';
  }
  if (sizeTier === 'micro') {
    return `bold iconic macro single-subject visual tailored for a small card container (${viewportAreaPct ? `${viewportAreaPct}% of screen` : 'small tile'}), ONE unmistakable central object or symbol filling 75% of the frame, high figure-ground contrast, clean solid backdrop, zero tiny details, zero busy backgrounds, zero embedded text`;
  }
  if (sizeTier === 'compact') {
    return `tight clean medium-close composition tailored for a compact card frame (${viewportAreaPct ? `${viewportAreaPct}% of screen` : 'compact slot'}), single unmistakable focal subject with strong contrast and clean separation from an uncluttered soft backdrop`;
  }
  if (s.startsWith('card')) {
    return 'expressive medium-shot storytelling composition framed cleanly for a feature card, clear focal silhouette, strong separation between subject and soft backdrop';
  }
  if (s === 'hero') {
    return 'commanding central focal subject filling half the frame, eye-level cinematic framing, expressive posture and crisp separation from the background';
  }
  return 'single continuous full-bleed cinematic frame, cohesive focal hierarchy, clean uncluttered background';
}

function buildOpticsDirectiveForFamily(family: StyleMediaFamily): string {
  switch (family) {
    case 'stylized_3d':
      return 'commercial feature-film 3D studio render quality, realistic tactile materials, soft subsurface scattering, expressive studio key light and subtle rim lighting, crisp focal depth';
    case 'illustration_2d':
      return 'feature animation studio keyframe quality, expressive hand-crafted brushwork, clean readable silhouettes, atmospheric cinematic lighting and depth';
    case 'editorial_graphic':
      return 'high-fashion editorial studio lighting, sculpted shadows, crisp clean textures, balanced contrast, clean borderless frame free of any rendered words or letters';
    default:
      return 'shot on 35mm cinema prime lens, shallow depth of field, dramatic studio key light and subtle rim light, natural authentic textures, crisp focus, borderless frame free of any rendered words or letters';
  }
}

function trimToWords(str: string, maxWords: number): string {
  const words = String(str || '').replace(/\s+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ').replace(/[,;:\s]+$/, '');
}

function compactPromptForClip77(
  parts: Array<{ text: string; budget: number }>
): string {
  const budgeted = parts
    .map((p) => trimToWords(p.text, p.budget))
    .filter(Boolean)
    .join(', ')
    .replace(/\s+/g, ' ')
    .trim();
  return trimToWords(budgeted, 64);
}

function interpolateTemplate(template: string, vars: Record<string, string>): string {
  let rendered = template;
  for (const [key, value] of Object.entries(vars)) {
    rendered = rendered.split(`{{${key}}}`).join(value);
  }
  return rendered
    .replace(/,\s*,+/g, ', ')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function wrapGenerationPromptEnvelope(
  args: GenerationEnvelopeInput
): GenerationEnvelopeResult {
  const promptStudioKind = resolveEnvelopePromptKind(args.kind);
  const override = args.promptStudioOverride || null;
  const customTemplate = override?.systemPreamble?.trim() || '';
  const extraInstructions = override?.extraInstructions?.trim() || '';
  const negativeRules = override?.negativeRules?.trim() || '';
  const usedPromptStudioOverride = Boolean(customTemplate || extraInstructions || negativeRules);

  const sanitizedConcept =
    sanitizeRawGenerationConcept(args.rawConcept, negativeRules) ||
    `Editorial studio visual representing "${args.videoTitle}"`;

  const colorMode = String(args.colorInputMode || 'auto').toLowerCase();
  const colorNames = [
    hexToDiffusionColorName(args.brandPrimaryHex),
    hexToDiffusionColorName(args.brandAccentHex),
    hexToDiffusionColorName(args.brandBgHex),
  ].filter(Boolean);
  const uniqueColorNames = Array.from(new Set(colorNames));

  const resolvedPaletteEnglish =
    colorMode === 'style'
      ? 'authentic native color harmony of the selected visual style'
      : colorMode === 'neutral'
        ? 'balanced neutral cinematic studio tones with natural warm key lighting'
        : uniqueColorNames.length > 0
          ? colorMode === 'brand'
            ? `strict brand color palette featuring ${uniqueColorNames.join(', ')} key accents and atmospheric lighting`
            : `harmonious ${uniqueColorNames.join(' and ')} studio lighting accents blended naturally into the scene`
          : 'deep obsidian dark tones with warm metallic gold studio accents';

  const aspect = String(args.aspectRatio || '9:16');
  const framingSpec =
    aspect === '16:9'
      ? '16:9 horizontal widescreen cinematic framing'
      : aspect === '4:3'
        ? '4:3 horizontal editorial card framing'
        : aspect === '1:1'
          ? '1:1 square balanced editorial framing'
          : aspect === '4:5'
            ? '4:5 portrait social card framing'
            : aspect === '3:4'
              ? '3:4 vertical portrait card framing'
              : '9:16 vertical full-bleed portrait framing';

  const inferredPct =
    typeof args.viewportAreaPct === 'number' && args.viewportAreaPct > 0
      ? Number(args.viewportAreaPct.toFixed(1))
      : args.frameWidth && args.frameHeight
        ? Number(Math.max(1, Math.min(100, ((args.frameWidth * args.frameHeight) / (360 * 640)) * 100)).toFixed(1))
        : undefined;
  const inferredTier =
    args.sizeTier ||
    (args.slotName && /^(bg|background|backdrop|video_bg)$/i.test(args.slotName)
      ? 'fullbleed'
      : inferredPct !== undefined && inferredPct < 15
        ? 'micro'
        : inferredPct !== undefined && inferredPct < 30
          ? 'compact'
          : undefined);

  const slotSpec =
    args.frameWidth && args.frameHeight
      ? `tailored for ${args.frameWidth}x${args.frameHeight} ${aspect} container${inferredPct ? ` (${inferredPct}% of stage${inferredTier ? ` · ${inferredTier}` : ''})` : ''}${args.slotName ? ` [${args.slotName}]` : ''}`
      : '';
  const fullFraming = [framingSpec, slotSpec].filter(Boolean).join(', ');

  // ── 1. MOTORES PROCEDURAIS 2D/2.5D (Ambiente, Personagem, Objeto) ────────────────
  if (args.kind === 'environment' || args.kind === 'character' || args.kind === 'object') {
    const hexSummary = [
      args.brandPrimaryHex ? `primária ${args.brandPrimaryHex} (${hexToDiffusionColorName(args.brandPrimaryHex)})` : '',
      args.brandAccentHex ? `destaque ${args.brandAccentHex} (${hexToDiffusionColorName(args.brandAccentHex)})` : '',
      args.brandBgHex ? `fundo ${args.brandBgHex} (${hexToDiffusionColorName(args.brandBgHex)})` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const technicalGuardrails =
      args.kind === 'environment'
        ? 'ESPECIFICAÇÕES TÉCNICAS DO MOTOR DE AMBIENTE 2D/2.5D: calibre groundPlane.groundY (~0.78–0.84) com plano de chão limpo para ancoragem de personagens; camadas de parallax coerentes com profundidade óptica (DoF); iluminação principal coerente com a paleta ativa.'
        : args.kind === 'character'
          ? 'ESPECIFICAÇÕES TÉCNICAS DO MOTOR DE PERSONAGEM 2D: exija transparentBackground=true, rig articulado limpo (silhueta legível em 9:16), pele/expressão naturais e vestuário/acessórios harmonizados à paleta da marca.'
          : 'ESPECIFICAÇÕES TÉCNICAS DO MOTOR DE OBJETO 2D: exija transparentBackground=true, silhueta icônica limpa em destaque central, animação sutil fluida (float/pendulum/pulse) e cores alinhadas à paleta ativa.';

    const vars: Record<string, string> = {
      TIPO: args.kind.toUpperCase(),
      ESCOPO: args.scopeLabel || 'GLOBAL',
      TEMA_VIDEO: args.videoTitle,
      CONCEITO_IA: sanitizedConcept,
      STYLE_ID: args.styleId,
      ESTILO_CONCEITUAL: args.styleConceptualDirective,
      BRAND_NAME: args.brandName || 'Marca Ativa',
      COLOR_MODE: colorMode,
      PALETA_MARCA: hexSummary || resolvedPaletteEnglish,
      ENQUADRAMENTO: fullFraming,
      ESPECIFICACOES_TECNICAS: technicalGuardrails,
    };

    const baseTemplate = customTemplate || DEFAULT_PROCEDURAL_ENVELOPE_TEMPLATE;
    let proceduralEnvelope = interpolateTemplate(baseTemplate, vars);
    if (!baseTemplate.includes('{{CONCEITO_IA}}')) {
      proceduralEnvelope = `${proceduralEnvelope}\nCONCEITO PLANEJADO PELA IA: ${sanitizedConcept}`;
    }
    if (extraInstructions) {
      proceduralEnvelope = `${proceduralEnvelope}\nINSTRUÇÕES EXTRAS (PROMPT STUDIO): ${extraInstructions}`;
    }

    return {
      motorPrompt: proceduralEnvelope,
      displayPrompt: proceduralEnvelope,
      sanitizedConcept,
      resolvedPaletteEnglish,
      promptStudioKind,
      usedPromptStudioOverride,
    };
  }

  // ── 2. MOTOR DE VÍDEO GENERATIVO GPU (Wan / LTX) ─────────────────────────────────
  if (args.kind === 'video') {
    const motionSpec = `single continuous ${Math.max(2, Number(args.durationSec || 4))}s 24fps cinematic shot, smooth stabilized camera dolly motion, natural real-world physics, consistent lighting across every frame`;
    const opticsSpec = '35mm cinema lens, shallow depth of field, crisp studio focus, clean uncluttered frame';

    const vars: Record<string, string> = {
      CONCEITO_IA: sanitizedConcept,
      ESTILO_CONCEITUAL: args.styleConceptualDirective,
      PALETA_MARCA: resolvedPaletteEnglish,
      ENQUADRAMENTO: fullFraming,
      MOVIMENTO: motionSpec,
      OPTICA: opticsSpec,
      TEMA_VIDEO: args.videoTitle,
      STYLE_ID: args.styleId,
      BRAND_NAME: args.brandName || 'Marca Ativa',
    };

    const baseTemplate = customTemplate || DEFAULT_VIDEO_ENVELOPE_TEMPLATE;
    let motorPrompt = interpolateTemplate(baseTemplate, vars);
    if (!baseTemplate.includes('{{CONCEITO_IA}}')) {
      motorPrompt = `${sanitizedConcept}, ${motorPrompt}`;
    }
    if (extraInstructions) {
      motorPrompt = `${motorPrompt}, ${extraInstructions}`;
    }

    const displayPrompt = [
      `[ENVELOPE PROMPT STUDIO · ${promptStudioKind} · ${args.scopeLabel || 'GLOBAL'}]`,
      `• Conceito IA: ${sanitizedConcept}`,
      `• Estilo Conceitual (${args.styleId}): ${args.styleConceptualDirective}`,
      `• Paleta & Luz (${colorMode}): ${resolvedPaletteEnglish}`,
      `• Enquadramento: ${fullFraming}`,
      `• Movimento & Física: ${motionSpec}`,
      `• Óptica & Acabamento: ${opticsSpec}`,
      extraInstructions ? `• Extras (Prompt Studio): ${extraInstructions}` : '',
      `--- PROMPT FINAL ENVIADO AO MOTOR ---`,
      motorPrompt,
    ]
      .filter(Boolean)
      .join('\n');

    return {
      motorPrompt,
      displayPrompt,
      sanitizedConcept,
      resolvedPaletteEnglish,
      promptStudioKind,
      usedPromptStudioOverride,
    };
  }

  // ── 3. MOTOR DE IMAGEM / OVERLAY GPU (DreamShaper XL / RealVisXL / SDXL-Turbo / FLUX) ───
  const isIsolated = args.kind === 'overlay' || Boolean(args.requiresTransparency);
  const mediaFamily = classifyStyleMediaFamily(args.styleId, args.styleConceptualDirective);
  const diffusionStyleDirective = cleanStyleDirectiveForDiffusion(
    args.styleConceptualDirective,
    mediaFamily
  );
  const compositionLock = buildSlotCompositionDirective(
    args.slotName,
    isIsolated,
    inferredTier,
    inferredPct
  );
  const opticsSpec = buildOpticsDirectiveForFamily(mediaFamily);
  const effectiveModel = String(args.targetModel || 'dreamshaper-xl-v2-turbo');
  const isSdxlClip = !/flux/i.test(effectiveModel);

  // Remove instruções extras fotográficas quando o estilo for ilustrativo/3D/editorial (evita conflito de mídia)
  const compatibleExtra =
    mediaFamily === 'photorealistic'
      ? extraInstructions
      : extraInstructions
          .replace(/,?\s*photorealistic\s+surface\s+fidelity/gi, '')
          .replace(/,?\s*photorealistic/gi, '')
          .replace(/^[\s,]+|[\s,]+$/g, '')
          .trim();

  const vars: Record<string, string> = {
    CONCEITO_IA: sanitizedConcept,
    ESTILO_CONCEITUAL: diffusionStyleDirective,
    PALETA_MARCA: resolvedPaletteEnglish,
    ENQUADRAMENTO: fullFraming,
    COMPOSICAO: compositionLock,
    OPTICA: opticsSpec,
    TEMA_VIDEO: args.videoTitle,
    STYLE_ID: args.styleId,
    BRAND_NAME: args.brandName || 'Marca Ativa',
  };

  let motorPrompt: string;
  if (isSdxlClip) {
    // Modo com orçamento equilibrado por pilar (<= 64 palavras / ~75 tokens CLIP) para preservar
    // sujeito, câmera, luz, estilo, paleta e enquadramento sem truncar o final no encoder SDXL
    const shortSlotHint = isIsolated
      ? 'isolated centered subject on clean uniform studio backdrop'
      : inferredTier === 'fullbleed' || /^(bg|background|backdrop)$/i.test(String(args.slotName || ''))
        ? `${framingSpec}, wide background with clean negative space`
        : inferredTier === 'micro'
          ? `${framingSpec}, macro single bold icon/object, uncluttered clean backdrop, no text`
          : inferredTier === 'compact'
            ? `${framingSpec}, tight single focal subject, clean high-contrast backdrop`
            : `${framingSpec}, centered expressive focal subject`;
    motorPrompt = compactPromptForClip77([
      { text: sanitizedConcept, budget: 42 },
      { text: diffusionStyleDirective, budget: 9 },
      { text: resolvedPaletteEnglish, budget: 7 },
      { text: shortSlotHint, budget: 6 },
    ]);
  } else {
    const baseTemplate = customTemplate || DEFAULT_IMAGE_ENVELOPE_TEMPLATE;
    motorPrompt = interpolateTemplate(baseTemplate, vars);
    if (!baseTemplate.includes('{{CONCEITO_IA}}')) {
      motorPrompt = `${sanitizedConcept}. ${motorPrompt}`;
    }
    if (compatibleExtra) {
      motorPrompt = `${motorPrompt}, ${compatibleExtra}`;
    }
    // Prosa natural sem texto renderizado, ideal para T5-XXL do FLUX.1-schnell
    motorPrompt = `${motorPrompt}. Pure visual storytelling with zero embedded text, letters, numbers, or UI overlays.`
      .replace(/\.{2,}/g, '.')
      .replace(/,\s*,+/g, ', ')
      .trim();
  }

  const displayPrompt = [
    `[ENVELOPE PROMPT STUDIO · ${promptStudioKind} · ${args.scopeLabel || 'GLOBAL'} · motor=${effectiveModel} · mídia=${mediaFamily}]`,
    `• Conceito IA: ${sanitizedConcept}`,
    `• Estilo Adaptado (${args.styleId}): ${diffusionStyleDirective}`,
    `• Paleta & Luz (${colorMode}): ${resolvedPaletteEnglish}`,
    `• Enquadramento: ${fullFraming}`,
    `• Composição (Slot "${args.slotName || 'global'}"): ${compositionLock}`,
    `• Óptica & Acabamento: ${opticsSpec}`,
    compatibleExtra ? `• Extras (Prompt Studio): ${compatibleExtra}` : '',
    `--- PROMPT FINAL ENVIADO AO MOTOR ---`,
    motorPrompt,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    motorPrompt,
    displayPrompt,
    sanitizedConcept,
    resolvedPaletteEnglish,
    promptStudioKind,
    usedPromptStudioOverride,
  };
}
