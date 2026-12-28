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
  if (kind === 'environment' || kind === 'character' || kind === 'object') {
    return 'procedural_generation_envelope';
  }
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
  slotName?: string;
  scopeLabel?: string;
  colorInputMode?: 'auto' | 'brand' | 'style' | 'neutral' | string;
  brandName?: string;
  brandPrimaryHex?: string;
  brandAccentHex?: string;
  brandBgHex?: string;
  requiresTransparency?: boolean;
  durationSec?: number;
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

/** Remove lixo de template, cores hardcoded antigas (plum/violet) e termos que ativam grid/collage em CFG=0 */
export function sanitizeRawGenerationConcept(raw: string, customNegativeRules?: string): string {
  let out = String(raw || '')
    .replace(/^<+|>+$/g, '')
    .replace(/cor de entrada autom[áa]tica\.?/gi, '')
    .replace(/(?:in\s+)?tinta\s+plum\s*#?241726/gi, '')
    .replace(/(?:and\s+)?shadows?\s+in\s+violet\s*#?5B5173/gi, '')
    .replace(/#(?:241726|5B5173)/gi, '')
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

  return out.replace(/\s+/g, ' ').trim();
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
      : aspect === '1:1'
        ? '1:1 square balanced editorial framing'
        : '9:16 vertical full-bleed portrait framing';

  const slotSpec =
    args.frameWidth && args.frameHeight
      ? `tailored for ${args.frameWidth}x${args.frameHeight} viewport${args.slotName ? ` (${args.slotName})` : ''}`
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

  // ── 3. MOTOR DE IMAGEM / OVERLAY GPU (SDXL-Turbo / FLUX) ─────────────────────────
  const isIsolated = args.kind === 'overlay' || Boolean(args.requiresTransparency);
  const compositionLock = isIsolated
    ? 'single clean isolated subject centered in frame, uniform clean backdrop ready for alpha cutout, balanced silhouette'
    : 'single unbroken full-bleed cinematic photograph, one unified continuous scene, one single camera shot, edge-to-edge borderless composition, clean uncluttered background';
  const opticsSpec =
    '35mm cinema lens, shallow depth of field, dramatic studio key light and subtle rim light, ultra sharp micro-details, crisp focus, clean frame';

  const vars: Record<string, string> = {
    CONCEITO_IA: sanitizedConcept,
    ESTILO_CONCEITUAL: args.styleConceptualDirective,
    PALETA_MARCA: resolvedPaletteEnglish,
    ENQUADRAMENTO: fullFraming,
    COMPOSICAO: compositionLock,
    OPTICA: opticsSpec,
    TEMA_VIDEO: args.videoTitle,
    STYLE_ID: args.styleId,
    BRAND_NAME: args.brandName || 'Marca Ativa',
  };

  const baseTemplate = customTemplate || DEFAULT_IMAGE_ENVELOPE_TEMPLATE;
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
    `• Composição (Quadro Único): ${compositionLock}`,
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
