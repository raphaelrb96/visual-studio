import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { SPECIALIST_AGENTS_REGISTRY } from '@/lib/agents/specialists-registry';
import {
  bumpAiEngineCacheRevision,
  getAiEngineCacheState,
} from '@/lib/server/ai-engine-cache';
import {
  invalidatePromptTemplatesCache,
  PROMPT_TEMPLATES_COLLECTION,
} from '@/lib/server/prompt-templates-store';
import {
  PROMPT_KIND_REGISTRY,
  type UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';

export const dynamic = 'force-dynamic';

const SYSTEM_AGENTS_COLLECTION = 'system_agents_registry';

const MICRO_PROMPT_KINDS: readonly UniversalPromptKind[] = [
  'planning_m1_identity',
  'planning_m2_narration',
  'planning_m3_style_look',
  'planning_m4_format_pacing',
  'planning_m5_motion_visual_rules',
  'planning_m6_audio_design',
  'planning_m7_global_assets',
  'planning_m8_social_delivery_qa',
  'procedural_generation_envelope',
];

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const cacheState = await getAiEngineCacheState();
    return NextResponse.json({
      ok: true,
      cacheState,
      specialistsCount: SPECIALIST_AGENTS_REGISTRY.length,
      promptKindsCount: Object.keys(PROMPT_KIND_REGISTRY).length,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao consultar estado do cache IA.' }, { status: 500 });
  }
}

/**
 * POST /api/admin/ai-cache/refresh
 * - Invalida caches em memória da Matriz (catálogo + preços + templates)
 * - Publica/atualiza os 20 Agentes Especialistas em `system_agents_registry`
 * - Garante templates base de `planning_m1_*..m8_*` e `procedural_generation_envelope` sem sobrescrever edições manuais
 * - Incrementa `platform_config/ai_engine_cache_state` para sincronia Matriz ↔ Nuvem ↔ Edge (`KV Cache` + `FTS5`)
 */
export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json().catch(() => ({}))) as {
      reason?: string;
      seedRegistry?: boolean;
      seedMicroTemplates?: boolean;
    };

    const nowIso = new Date().toISOString();
    let seededAgents = 0;
    let seededTemplates = 0;

    if (body.seedRegistry !== false) {
      const batch = adminDb.batch();
      for (const ag of SPECIALIST_AGENTS_REGISTRY) {
        const ref = adminDb.collection(SYSTEM_AGENTS_COLLECTION).doc(ag.id);
        batch.set(
          ref,
          {
            slot: ag.slot,
            id: ag.id,
            code: ag.code,
            displayName: ag.displayName,
            layer: ag.layer,
            district: ag.district,
            accentColor: ag.accentColor,
            avatarFile: ag.avatarFile,
            specialtyTags: ag.specialtyTags,
            defaultSkills: ag.defaultSkills,
            promptKinds: ag.promptKinds,
            subTypes: ag.subTypes,
            isActive: true,
            updatedAtIso: nowIso,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        seededAgents += 1;
      }
      await batch.commit();
    }

    if (body.seedMicroTemplates !== false) {
      for (const kind of MICRO_PROMPT_KINDS) {
        const ref = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(kind);
        const snap = await ref.get();
        if (snap.exists) continue;
        const meta = PROMPT_KIND_REGISTRY[kind];
        const owner = SPECIALIST_AGENTS_REGISTRY.find((a) => a.promptKinds.includes(kind));
        await ref.set({
          kind,
          promptDensity: 'compact',
          systemPreamble: '',
          extraInstructions: '',
          negativeRules: '',
          enabledTopics: meta.defaultTopics,
          enabledSkills: meta.defaultSkills || [],
          topicOverrides: {},
          ...(owner
            ? {
                agentId: owner.id,
                agentCode: owner.code,
                agentDisplayName: owner.displayName,
              }
            : {}),
          updatedByAdminUid: session.uid,
          updatedAtIso: nowIso,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        seededTemplates += 1;
      }
    }

    invalidatePromptTemplatesCache();
    const cacheState = await bumpAiEngineCacheRevision({
      reason: body.reason?.trim() || 'admin_manual_refresh_and_seed',
      promptTemplatesCount: Object.keys(PROMPT_KIND_REGISTRY).length,
      specialistAgentsCount: SPECIALIST_AGENTS_REGISTRY.length,
    });

    return NextResponse.json({
      ok: true,
      cacheState,
      seededAgents,
      seededTemplates,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[POST /api/admin/ai-cache/refresh] error:', err);
    return NextResponse.json(
      { error: 'Falha ao atualizar cache do motor de IA.' },
      { status: 500 }
    );
  }
}
