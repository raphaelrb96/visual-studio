import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { adminDb } from '@/app/lib/firebase-admin';
import { getVisualStyleById } from '@/lib/visual-styles';
import {
  wrapGenerationPromptEnvelope,
  type GenerationEnvelopeKind,
} from '@/lib/prompts/generation-envelope';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import {
  getGlobalSkillOverrides,
  getPromptTemplateOverride,
} from '@/lib/server/prompt-templates-store';
import {
  buildUniversalPrompt,
  COMPACT_SKILLS_DEFAULTS,
  PROMPT_KIND_REGISTRY,
  type PromptDensity,
  type PromptExecutionTarget,
  type UniversalPromptKind,
  type UniversalPromptParams,
} from '@/lib/prompts/universal-prompt-engine';

export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/prompts/build
 * Endpoint universal de geração de prompt (100% Cloud-First).
 * Retorna EXATAMENTE o mesmo prompt enriquecido (com catálogo vivo do Firestore + overrides do ADM + Schema JSON)
 * para qualquer frente: API Gemini automática ou Colagem Manual.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      kind: UniversalPromptKind;
      params?: UniversalPromptParams;
      forceRefresh?: boolean;
      promptDensity?: PromptDensity;
      executionTarget?: PromptExecutionTarget;
      compareBoth?: boolean;
      uid?: string;
      brandId?: string;
      title?: string;
      idea?: string;
      durationSec?: number;
      sceneDurationSec?: number;
      aspectRatio?: string;
      objective?: string;
      styleId?: string;
    };

    if (!body.kind || !PROMPT_KIND_REGISTRY[body.kind]) {
      return NextResponse.json({ error: 'Invalid prompt kind' }, { status: 400 });
    }

    const normalizedAspect =
      body.aspectRatio === '16:9' || body.aspectRatio === '1:1' || body.aspectRatio === '9:16'
        ? body.aspectRatio
        : undefined;

    const mergedParams: UniversalPromptParams = {
      ...(body.params || {}),
      ...(body.uid ? { uid: body.uid } : {}),
      ...(body.brandId ? { brandId: body.brandId } : {}),
      ...(body.title ? { title: body.title } : {}),
      ...(body.idea ? { idea: body.idea } : {}),
      ...(body.durationSec ? { durationSec: body.durationSec } : {}),
      ...(body.sceneDurationSec ? { sceneDurationSec: body.sceneDurationSec } : {}),
      ...(normalizedAspect ? { aspectRatio: normalizedAspect } : {}),
      ...(body.styleId ? { styleId: body.styleId } : {}),
      ...(body.objective
        ? {
            instruction: [
              body.params?.instruction,
              `Objetivo principal definido pelo usuário: ${body.objective}.`,
            ]
              .filter(Boolean)
              .join('\n'),
          }
        : {}),
    };
    body.params = mergedParams;

    const [snapshot, override, globalSkillOverrides] = await Promise.all([
      getLiveCloudCatalogSnapshot({ forceRefresh: Boolean(body.forceRefresh) }),
      getPromptTemplateOverride(body.kind, Boolean(body.forceRefresh)),
      getGlobalSkillOverrides(Boolean(body.forceRefresh)),
    ]);

    // Encapadores de Geração GPU (Prompt Studio): interpola ao vivo {{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, etc.
    if (
      body.kind === 'image_generation_envelope' ||
      body.kind === 'video_generation_envelope'
    ) {
      const styleId = String(mergedParams.styleId || '').trim();
      let styleConceptual = '';
      if (styleId) {
        try {
          const stSnap = await adminDb.collection('styles').doc(styleId).get();
          if (stSnap.exists) {
            const sd = (stSnap.data() || {}) as Record<string, unknown>;
            const aiDir = (sd.aiDirectives || {}) as Record<string, unknown>;
            styleConceptual = [
              String(aiDir.imagePromptPrefix || '').trim(),
              String(aiDir.lightingDirective || '').trim(),
              String(sd.description || '').trim(),
            ]
              .filter(Boolean)
              .join(', ');
          }
        } catch {
          // fallback builtin
        }
        if (!styleConceptual) {
          const builtin = getVisualStyleById(styleId);
          styleConceptual =
            [builtin?.aiDirectives?.imagePromptPrefix, builtin?.description].filter(Boolean).join(', ') || '';
        }
      }
      if (!styleConceptual) {
        styleConceptual = 'cinematic studio aesthetic, expressive lighting, clean editorial craft';
      }

      let brandName = String(mergedParams.brandId || 'Marca Ativa');
      let brandPrimaryHex = '';
      let brandAccentHex = '';
      let brandBgHex = '';
      if (mergedParams.uid && mergedParams.brandId) {
        try {
          const bSnap = await adminDb
            .collection('users')
            .doc(mergedParams.uid)
            .collection('brands')
            .doc(mergedParams.brandId)
            .get();
          if (bSnap.exists) {
            const bd = (bSnap.data() || {}) as Record<string, unknown>;
            const pal = (bd.palette || bd.colors || {}) as Record<string, unknown>;
            brandName = String(bd.name || brandName);
            brandPrimaryHex = String(bd.primaryColor || pal.primary || '');
            brandAccentHex = String(bd.accentColor || bd.secondaryColor || pal.accent || pal.secondary || '');
            brandBgHex = String(bd.backgroundColor || pal.background || '');
          }
        } catch {
          // segue com fallback
        }
      }

      const rawSubKind = String((body.params as Record<string, unknown> | undefined)?.assetKind || '').toLowerCase();
      const envKind: GenerationEnvelopeKind =
        body.kind === 'video_generation_envelope'
          ? 'video'
          : rawSubKind === 'overlay'
            ? 'overlay'
            : 'image';

      const wrapped = wrapGenerationPromptEnvelope({
        kind: envKind,
        rawConcept: String(mergedParams.idea || mergedParams.title || 'Studio visual concept'),
        videoTitle: String(mergedParams.title || 'Vídeo'),
        styleId,
        styleConceptualDirective: styleConceptual,
        aspectRatio: String(mergedParams.aspectRatio || '9:16'),
        colorInputMode: String((body.params as Record<string, unknown> | undefined)?.colorInputMode || 'auto'),
        brandName,
        brandPrimaryHex,
        brandAccentHex,
        brandBgHex,
        promptStudioOverride: override,
      });

      return NextResponse.json({
        ok: true,
        kind: body.kind,
        prompt: wrapped.displayPrompt,
        motorPrompt: wrapped.motorPrompt,
        estimatedTokens: Math.ceil(wrapped.displayPrompt.length / 4),
        activeTopics: override?.enabledTopics || [],
        snapshotFetchedAtIso: snapshot.fetchedAtIso,
      });
    }

    // Para criação/edição 2D/2.5D (world/character/object), resolve variáveis dinâmicas reais ({{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, etc.)
    if (
      body.kind === 'world_create_edit' ||
      body.kind === 'character_create_edit' ||
      body.kind === 'object_create_edit'
    ) {
      const styleId = String(mergedParams.styleId || '').trim();
      let styleConceptual = '';
      if (styleId) {
        try {
          const stSnap = await adminDb.collection('styles').doc(styleId).get();
          if (stSnap.exists) {
            const sd = (stSnap.data() || {}) as Record<string, unknown>;
            const aiDir = (sd.aiDirectives || {}) as Record<string, unknown>;
            styleConceptual = [
              String(aiDir.imagePromptPrefix || '').trim(),
              String(aiDir.lightingDirective || '').trim(),
              String(sd.description || '').trim(),
            ]
              .filter(Boolean)
              .join(', ');
          }
        } catch {
          // fallback builtin
        }
        if (!styleConceptual) {
          const builtin = getVisualStyleById(styleId);
          styleConceptual =
            [builtin?.aiDirectives?.imagePromptPrefix, builtin?.description].filter(Boolean).join(', ') || '';
        }
      }
      let brandPaletteStr = 'paleta oficial da marca ativa';
      if (mergedParams.uid && mergedParams.brandId) {
        try {
          const bSnap = await adminDb
            .collection('users')
            .doc(mergedParams.uid)
            .collection('brands')
            .doc(mergedParams.brandId)
            .get();
          if (bSnap.exists) {
            const bd = (bSnap.data() || {}) as Record<string, unknown>;
            const pal = (bd.palette || bd.colors || {}) as Record<string, unknown>;
            const parts = [
              bd.primaryColor || pal.primary ? `primária ${String(bd.primaryColor || pal.primary)}` : '',
              bd.accentColor || bd.secondaryColor || pal.accent || pal.secondary
                ? `destaque ${String(bd.accentColor || bd.secondaryColor || pal.accent || pal.secondary)}`
                : '',
              bd.backgroundColor || pal.background ? `fundo ${String(bd.backgroundColor || pal.background)}` : '',
            ].filter(Boolean);
            if (parts.length > 0) brandPaletteStr = parts.join(' | ');
          }
        } catch {
          // ignore
        }
      }
      const aspect = String(mergedParams.aspectRatio || '9:16');
      mergedParams.generationVars = {
        CONCEITO_IA: String(mergedParams.idea || mergedParams.title || 'Conceito visual original').trim(),
        ESTILO_CONCEITUAL: styleConceptual || 'cinematic studio aesthetic, expressive lighting, clean editorial craft',
        PALETA_MARCA: brandPaletteStr,
        ENQUADRAMENTO:
          aspect === '16:9'
            ? '16:9 horizontal widescreen cinematic framing'
            : aspect === '1:1'
              ? '1:1 square balanced editorial framing'
              : '9:16 vertical full-bleed portrait framing',
        MOVIMENTO: 'parallax suave em camadas com movimento sutil de câmera 24fps',
        OPTICA: 'lente 35mm, profundidade de campo óptica (DoF), luz principal de estúdio e silhuetas nítidas',
        EXTRA_INSTRUCTIONS: override?.extraInstructions?.trim() || '',
      };
      if (!mergedParams.instruction && mergedParams.idea) {
        mergedParams.instruction = `CONCEITO PLANEJADO PELA IA: ${String(mergedParams.idea).trim()}`;
      }
    }

    const inferredOrigin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return undefined;
      }
    })();

    const meta = PROMPT_KIND_REGISTRY[body.kind];
    const activeSkills = override?.enabledSkills ?? meta.defaultSkills ?? [];
    const resolvedSkillsContent: Record<string, string> = {};
    const resolvedCompactSkillsContent: Record<string, string> = {};

    let skillSummaries: Record<string, string> = {};
    try {
      const summaryRaw = await fs.readFile(
        path.join(process.cwd(), 'lib', 'prompts', 'skills-summary.json'),
        'utf8'
      );
      skillSummaries = JSON.parse(summaryRaw) as Record<string, string>;
    } catch {
      // fallback para leitura direta
    }

    await Promise.all(
      activeSkills.map(async (sid) => {
        // Conteúdo compacto da skill (Firestore > padrão canônico)
        if (globalSkillOverrides[sid]?.compactContent?.trim()) {
          resolvedCompactSkillsContent[sid] = globalSkillOverrides[sid].compactContent!.trim();
        } else if (COMPACT_SKILLS_DEFAULTS[sid]) {
          resolvedCompactSkillsContent[sid] = COMPACT_SKILLS_DEFAULTS[sid];
        }

        // Prioridade 1: Override da Skill salvo no Firestore (Prompt Studio ADM)
        if (globalSkillOverrides[sid]?.content?.trim()) {
          resolvedSkillsContent[sid] = globalSkillOverrides[sid].content!.trim();
          return;
        }
        // Prioridade 2: Resumo oficial em PT-BR (skills-summary.json)
        if (skillSummaries[sid]) {
          resolvedSkillsContent[sid] = skillSummaries[sid];
          return;
        }
        const candidates = [
          path.join(process.cwd(), '.agents', 'skills', sid, 'SKILL.md'),
          path.join(os.homedir(), '.agents', 'skills', sid, 'SKILL.md'),
        ];
        for (const p of candidates) {
          try {
            const raw = await fs.readFile(p, 'utf8');
            if (raw.trim()) {
              resolvedSkillsContent[sid] = raw.trim().slice(0, 420);
              break;
            }
          } catch {
            // tenta próximo caminho
          }
        }
      })
    );

    const requestedDensity: PromptDensity | undefined =
      body.promptDensity || body.params?.promptDensity;
    const requestedExecutionTarget: PromptExecutionTarget | undefined =
      body.executionTarget || body.params?.executionTarget;

    const baseParams: UniversalPromptParams = {
      appUrl: inferredOrigin,
      ...(body.params || {}),
      ...(requestedExecutionTarget ? { executionTarget: requestedExecutionTarget } : {}),
      resolvedSkillsContent,
      resolvedCompactSkillsContent,
    };

    const built = buildUniversalPrompt({
      kind: body.kind,
      params: {
        ...baseParams,
        ...(requestedDensity ? { promptDensity: requestedDensity } : {}),
      },
      snapshot,
      override,
    });

    if (body.compareBoth) {
      const builtStandard =
        built.metadata.promptDensity === 'standard'
          ? built
          : buildUniversalPrompt({
              kind: body.kind,
              params: { ...baseParams, promptDensity: 'standard' },
              snapshot,
              override,
            });
      const builtCompact =
        built.metadata.promptDensity === 'compact'
          ? built
          : buildUniversalPrompt({
              kind: body.kind,
              params: { ...baseParams, promptDensity: 'compact' },
              snapshot,
              override,
            });
      const savingsPercent =
        builtStandard.estimatedTokens > 0
          ? Math.max(
              0,
              Math.round(
                ((builtStandard.estimatedTokens - builtCompact.estimatedTokens) /
                  builtStandard.estimatedTokens) *
                  100
              )
            )
          : 0;

      return NextResponse.json({
        ok: true,
        kind: body.kind,
        hasAdminOverride: Boolean(override),
        ...built,
        comparison: {
          standard: builtStandard,
          compact: builtCompact,
          savingsPercent,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      kind: body.kind,
      hasAdminOverride: Boolean(override),
      ...built,
    });
  } catch (err) {
    console.error('[POST /api/studio/prompts/build] error:', err);
    return NextResponse.json(
      { error: 'Failed to build universal prompt', detail: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
