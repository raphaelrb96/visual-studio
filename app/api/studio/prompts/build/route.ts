import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { getLiveCloudCatalogSnapshot } from '@/lib/server/cloud-catalog-snapshot';
import {
  getGlobalSkillOverrides,
  getPromptTemplateOverride,
} from '@/lib/server/prompt-templates-store';
import {
  buildUniversalPrompt,
  PROMPT_KIND_REGISTRY,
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

    const built = buildUniversalPrompt({
      kind: body.kind,
      params: {
        appUrl: inferredOrigin,
        ...(body.params || {}),
        resolvedSkillsContent,
      },
      snapshot,
      override,
    });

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
