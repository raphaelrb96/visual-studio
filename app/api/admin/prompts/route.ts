import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import { bumpAiEngineCacheRevision } from '@/lib/server/ai-engine-cache';
import {
  getAllPromptTemplateOverrides,
  getGlobalSkillOverrides,
  getGlobalTopicCompactOverrides,
  getGlobalTopicOverrides,
  getPlatformCustomTopics,
  GLOBAL_SKILLS_DOC_ID,
  GLOBAL_TOPICS_DOC_ID,
  invalidatePromptTemplatesCache,
  PROMPT_TEMPLATES_COLLECTION,
} from '@/lib/server/prompt-templates-store';
import {
  ALL_PROMPT_TOPICS,
  COMPACT_SKILLS_DEFAULTS,
  getDefaultCompactTopicTemplates,
  getDefaultTopicTemplates,
  PROMPT_KIND_REGISTRY,
  STUDIO_SKILLS_CATALOG,
  type GlobalSkillOverride,
  type PlatformCustomTopic,
  type PromptTemplateOverride,
  type UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';
import {
  formatSnapshotAnimatedTexts,
  formatSnapshotAudioBgm,
  formatSnapshotAudioSfx,
  formatSnapshotAudioSfxOnly,
  formatSnapshotCharacters,
  formatSnapshotEffects,
  formatSnapshotModels,
  formatSnapshotObjects,
  formatSnapshotStyles,
  formatSnapshotWorlds,
  getLiveCloudCatalogSnapshot,
} from '@/lib/server/cloud-catalog-snapshot';
import { formatMotionCraftPromptBlock } from '@/lib/studio-2d/motion-transitions';
import { PROMPT_RESPONSE_SCHEMAS, PROMPT_SCHEMA_TOPICS_META } from '@/types/prompt-schemas';

export const dynamic = 'force-dynamic';

async function loadDefaultSkillContents(): Promise<Record<string, string>> {
  try {
    const raw = await fs.readFile(
      path.join(process.cwd(), 'lib', 'prompts', 'skills-summary.json'),
      'utf8'
    );
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const overridesMap = await getAllPromptTemplateOverrides(true);
    const [
      globalTopicOverrides,
      globalTopicCompactOverrides,
      customTopics,
      globalSkillOverrides,
      defaultSkillContents,
      snapshot,
    ] = await Promise.all([
      getGlobalTopicOverrides(false),
      getGlobalTopicCompactOverrides(false),
      getPlatformCustomTopics(false),
      getGlobalSkillOverrides(false),
      loadDefaultSkillContents(),
      getLiveCloudCatalogSnapshot({ forceRefresh: false }),
    ]);

    // Conteúdo real vivo de todas as variáveis da plataforma (Cloud + Schemas JSON)
    const resolvedVariables: Record<string, string> = {
      '{{CLOUD_MODELS}}':
        snapshot.models.length > 0 ? formatSnapshotModels(snapshot) : '(nenhum modelo ativo no Firestore)',
      '{{CLOUD_EFFECTS}}':
        snapshot.effects.length > 0 ? formatSnapshotEffects(snapshot) : '(nenhum efeito ativo no Firestore)',
      '{{CLOUD_STYLES}}':
        snapshot.styles.length > 0 ? formatSnapshotStyles(snapshot) : '(nenhum estilo ativo no Firestore)',
      '{{CLOUD_WORLDS}}':
        snapshot.worlds.length > 0 ? formatSnapshotWorlds(snapshot) : '(nenhum ambiente ativo no Firestore)',
      '{{CLOUD_CHARACTERS}}':
        snapshot.characters.length > 0
          ? formatSnapshotCharacters(snapshot)
          : '(nenhum personagem ativo no Firestore)',
      '{{CLOUD_OBJECTS}}':
        snapshot.objects.length > 0 ? formatSnapshotObjects(snapshot) : '(nenhum objeto ativo no Firestore)',
      '{{CLOUD_TEXTS}}':
        snapshot.animatedTexts.length > 0
          ? formatSnapshotAnimatedTexts(snapshot)
          : '(nenhum texto animado ativo no Firestore)',
      '{{CLOUD_TRANSITIONS}}': formatMotionCraftPromptBlock(),
      '{{CLOUD_AUDIO}}':
        snapshot.audioAssets.length > 0
          ? formatSnapshotAudioSfx(snapshot, 40)
          : '(nenhum áudio ativo no Storage)',
      '{{CLOUD_AUDIO_BGM}}': formatSnapshotAudioBgm(snapshot, 50),
      '{{CLOUD_AUDIO_SFX}}': formatSnapshotAudioSfxOnly(snapshot, 60),
      '{{CLOUD_REFERENCE}}':
        '(Preenchido em tempo de execução com a análise técnica do vídeo/imagem de referência enviado pelo usuário)',
      '{{CLOUD_BRAND_MEDIA}}':
        '(Preenchido em tempo de execução com as rotas privadas da marca ativa: users/{uid}/brands/{brandId}/assets)',
      '{{PLANNING_DOCUMENT}}':
        '(Preenchido em tempo de execução com o documento JSON completo do planejamento aprovado da Etapa 1)',
      '{{PLANNED_SCENES}}':
        '(Preenchido em tempo de execução com o array JSON completo das cenas planejadas da Etapa 2)',
      ...Object.values(PROMPT_SCHEMA_TOPICS_META).reduce(
        (acc, s) => {
          acc[s.varName] = PROMPT_RESPONSE_SCHEMAS[s.kind];
          return acc;
        },
        {} as Record<string, string>
      ),
    };

    const items = Object.values(PROMPT_KIND_REGISTRY).map((meta) => {
      const specific = overridesMap.get(meta.kind) || null;
      return {
        ...meta,
        defaultTopicContents: getDefaultTopicTemplates(meta.kind),
        defaultCompactTopicContents: getDefaultCompactTopicTemplates(meta.kind),
        override: specific
          ? {
              ...specific,
              topicOverrides: {
                ...(specific.topicOverrides || {}),
                ...globalTopicOverrides,
              },
              topicCompactOverrides: {
                ...(specific.topicCompactOverrides || {}),
                ...globalTopicCompactOverrides,
              },
            }
          : Object.keys(globalTopicOverrides).length > 0 ||
              Object.keys(globalTopicCompactOverrides).length > 0
            ? {
                kind: meta.kind,
                enabledTopics: meta.defaultTopics,
                topicOverrides: globalTopicOverrides,
                topicCompactOverrides: globalTopicCompactOverrides,
              }
            : null,
      };
    });

    // Mescla tópicos nativos + tópicos customizados salvos no banco
    const mergedTopics = [
      ...ALL_PROMPT_TOPICS.map((t) => ({
        id: t.id,
        label: t.label,
        isCustom: false,
      })),
      ...customTopics.map((ct) => ({
        id: ct.id,
        label: ct.label,
        section: ct.section || 'Sessão 6 · Tópicos Padronizados da Plataforma',
        description: ct.description || '',
        content: ct.content,
        compactContent: ct.compactContent || '',
        isCustom: true,
        updatedAtIso: ct.updatedAtIso,
      })),
    ];

    // Mescla skills nativas (PT-BR) + overrides salvos no banco + conteúdo padrão e compacto
    const mergedSkills = STUDIO_SKILLS_CATALOG.map((sk) => {
      const ov = globalSkillOverrides[sk.id] || null;
      const defaultContent = defaultSkillContents[sk.id] || sk.desc;
      const defaultCompactContent = COMPACT_SKILLS_DEFAULTS[sk.id] || sk.desc;
      return {
        id: sk.id,
        label: ov?.label?.trim() || sk.label,
        style: ov?.style?.trim() || sk.style,
        desc: ov?.desc?.trim() || sk.desc,
        content: ov?.content?.trim() || defaultContent,
        compactContent: ov?.compactContent?.trim() || defaultCompactContent,
        defaultLabel: sk.label,
        defaultStyle: sk.style,
        defaultDesc: sk.desc,
        defaultContent,
        defaultCompactContent,
        isCustomized: Boolean(ov),
        updatedAtIso: ov?.updatedAtIso,
      };
    });

    return NextResponse.json({
      ok: true,
      topics: mergedTopics,
      customTopics,
      skills: mergedSkills,
      globalTopicOverrides,
      globalTopicCompactOverrides,
      globalSkillOverrides,
      resolvedVariables,
      prompts: items,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao carregar templates de prompts' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as PromptTemplateOverride & {
      globalTopicId?: string;
      globalTopicContent?: string | null;
      globalTopicCompactContent?: string | null;
      customTopic?: {
        id: string;
        label: string;
        section?: string;
        description?: string;
        content: string;
        compactContent?: string;
      };
      deleteCustomTopicId?: string;
      globalSkillId?: string;
      globalSkillPayload?: {
        label?: string;
        style?: string;
        desc?: string;
        content?: string;
        compactContent?: string;
        reset?: boolean;
      };
    };

    // 1. Criar / Atualizar / Excluir Tópico Padronizado da Plataforma no Firestore
    if (body.customTopic || body.deleteCustomTopicId || body.globalTopicId) {
      const globalRef = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(GLOBAL_TOPICS_DOC_ID);
      const prevSnap = await globalRef.get();
      const prevData = prevSnap.exists ? prevSnap.data() || {} : {};
      const nextOverrides: Record<string, string> = {
        ...((prevData.topicOverrides as Record<string, string>) || {}),
      };
      const nextCompactOverrides: Record<string, string> = {
        ...((prevData.topicCompactOverrides as Record<string, string>) || {}),
      };
      let nextCustomTopics: PlatformCustomTopic[] = Array.isArray(prevData.customTopics)
        ? [...(prevData.customTopics as PlatformCustomTopic[])]
        : [];

      if (body.deleteCustomTopicId) {
        nextCustomTopics = nextCustomTopics.filter((t) => t.id !== body.deleteCustomTopicId);
        delete nextOverrides[body.deleteCustomTopicId];
        delete nextCompactOverrides[body.deleteCustomTopicId];
      } else if (body.customTopic) {
        const cleanId = body.customTopic.id
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '_');
        if (!cleanId) {
          return NextResponse.json({ error: 'ID de tópico inválido' }, { status: 400 });
        }
        const topicEntry: PlatformCustomTopic = {
          id: cleanId,
          label: body.customTopic.label.trim() || cleanId,
          section:
            body.customTopic.section?.trim() || 'Sessão 6 · Tópicos Padronizados da Plataforma',
          description: body.customTopic.description?.trim() || '',
          content: body.customTopic.content.trim(),
          ...(body.customTopic.compactContent?.trim()
            ? { compactContent: body.customTopic.compactContent.trim() }
            : {}),
          updatedAtIso: new Date().toISOString(),
          updatedByAdminUid: session.uid,
        };
        const idx = nextCustomTopics.findIndex((t) => t.id === cleanId);
        if (idx >= 0) nextCustomTopics[idx] = topicEntry;
        else nextCustomTopics.push(topicEntry);
        nextOverrides[cleanId] = topicEntry.content;
        if (topicEntry.compactContent) nextCompactOverrides[cleanId] = topicEntry.compactContent;
        else delete nextCompactOverrides[cleanId];
      } else if (body.globalTopicId) {
        if (!body.globalTopicContent || !body.globalTopicContent.trim()) {
          delete nextOverrides[body.globalTopicId];
        } else {
          nextOverrides[body.globalTopicId] = body.globalTopicContent.trim();
        }
        if (body.globalTopicCompactContent !== undefined) {
          if (!body.globalTopicCompactContent || !body.globalTopicCompactContent.trim()) {
            delete nextCompactOverrides[body.globalTopicId];
          } else {
            nextCompactOverrides[body.globalTopicId] = body.globalTopicCompactContent.trim();
          }
        }
        // Se for um tópico customizado existente, atualiza o conteúdo dele também
        const cIdx = nextCustomTopics.findIndex((t) => t.id === body.globalTopicId);
        if (cIdx >= 0) {
          nextCustomTopics[cIdx] = {
            ...nextCustomTopics[cIdx],
            ...(body.globalTopicContent?.trim()
              ? { content: body.globalTopicContent.trim() }
              : {}),
            ...(body.globalTopicCompactContent !== undefined
              ? { compactContent: body.globalTopicCompactContent?.trim() || '' }
              : {}),
            updatedAtIso: new Date().toISOString(),
            updatedByAdminUid: session.uid,
          };
        }
      }

      await globalRef.set({
        topicOverrides: nextOverrides,
        topicCompactOverrides: nextCompactOverrides,
        customTopics: nextCustomTopics,
        updatedByAdminUid: session.uid,
        updatedAtIso: new Date().toISOString(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      invalidatePromptTemplatesCache();
      const cacheState = await bumpAiEngineCacheRevision({
        reason: `prompt_topics_updated:${body.globalTopicId || body.customTopic?.id || body.deleteCustomTopicId || 'global'}`,
      });
      return NextResponse.json({
        ok: true,
        cacheState,
        globalTopicOverrides: nextOverrides,
        globalTopicCompactOverrides: nextCompactOverrides,
        customTopics: nextCustomTopics,
      });
    }

    // 2. Edição / Restauração de Skill Global no Firestore
    if (body.globalSkillId && body.globalSkillPayload) {
      const skillRef = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(GLOBAL_SKILLS_DOC_ID);
      const prevSnap = await skillRef.get();
      const prevData = prevSnap.exists ? prevSnap.data() || {} : {};
      const nextSkills: Record<string, GlobalSkillOverride> = {
        ...((prevData.skillOverrides as Record<string, GlobalSkillOverride>) || {}),
      };

      if (body.globalSkillPayload.reset) {
        delete nextSkills[body.globalSkillId];
      } else {
        nextSkills[body.globalSkillId] = {
          id: body.globalSkillId,
          label: body.globalSkillPayload.label?.trim() || undefined,
          style: body.globalSkillPayload.style?.trim() || undefined,
          desc: body.globalSkillPayload.desc?.trim() || undefined,
          content: body.globalSkillPayload.content?.trim() || undefined,
          compactContent: body.globalSkillPayload.compactContent?.trim() || undefined,
          updatedAtIso: new Date().toISOString(),
          updatedByAdminUid: session.uid,
        };
      }

      await skillRef.set({
        skillOverrides: nextSkills,
        updatedByAdminUid: session.uid,
        updatedAtIso: new Date().toISOString(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      invalidatePromptTemplatesCache();
      const cacheState = await bumpAiEngineCacheRevision({
        reason: `prompt_skill_updated:${body.globalSkillId}`,
      });
      return NextResponse.json({ ok: true, cacheState, globalSkillOverrides: nextSkills });
    }

    // 3. Edição de um Prompt específico
    if (!body.kind || !PROMPT_KIND_REGISTRY[body.kind]) {
      return NextResponse.json({ error: 'Tipo de prompt inválido' }, { status: 400 });
    }

    const ref = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(body.kind);
    const prevSnap = await ref.get();
    const prev = prevSnap.exists ? prevSnap.data() || {} : null;

    const payload: Record<string, unknown> = {
      kind: body.kind,
      promptDensity:
        body.promptDensity === 'compact' || body.promptDensity === 'standard'
          ? body.promptDensity
          : 'standard',
      systemPreamble: typeof body.systemPreamble === 'string' ? body.systemPreamble : '',
      extraInstructions: typeof body.extraInstructions === 'string' ? body.extraInstructions : '',
      negativeRules: typeof body.negativeRules === 'string' ? body.negativeRules : '',
      enabledTopics: Array.isArray(body.enabledTopics)
        ? body.enabledTopics
        : PROMPT_KIND_REGISTRY[body.kind].defaultTopics,
      enabledSkills: Array.isArray(body.enabledSkills)
        ? body.enabledSkills
        : PROMPT_KIND_REGISTRY[body.kind].defaultSkills || [],
      topicOverrides:
        body.topicOverrides && typeof body.topicOverrides === 'object'
          ? body.topicOverrides
          : {},
      updatedByAdminUid: session.uid,
      updatedAtIso: new Date().toISOString(),
    };

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'prompt_template',
        entityId: body.kind,
        action: prev ? 'update' : 'create',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: prev,
        after: payload,
        idempotencyKey: `prompt_template:${body.kind}:${Date.now()}`,
        reason: `Prompt global "${body.kind}" aprimorado manualmente no ADM`,
      },
      (tx) => {
        tx.set(ref, {
          ...payload,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    );

    invalidatePromptTemplatesCache();
    const cacheState = await bumpAiEngineCacheRevision({
      reason: `prompt_template_updated:${body.kind}`,
      seedText: `${body.kind}:${payload.promptDensity}`,
    });
    return NextResponse.json({ ok: true, cacheState, override: payload });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao salvar template de prompt' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get('kind') as UniversalPromptKind;

    if (!kind || !PROMPT_KIND_REGISTRY[kind]) {
      return NextResponse.json({ error: 'Tipo de prompt inválido' }, { status: 400 });
    }

    const ref = adminDb.collection(PROMPT_TEMPLATES_COLLECTION).doc(kind);
    const prevSnap = await ref.get();

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'prompt_template',
        entityId: kind,
        action: 'delete',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: prevSnap.exists ? (prevSnap.data() as Record<string, unknown>) : null,
        after: null,
        idempotencyKey: `prompt_template:reset:${kind}:${Date.now()}`,
        reason: `Prompt global "${kind}" restaurado para o padrão de fábrica`,
      },
      (tx) => {
        if (prevSnap.exists) tx.delete(ref);
      }
    );

    invalidatePromptTemplatesCache();
    const cacheState = await bumpAiEngineCacheRevision({
      reason: `prompt_template_reset:${kind}`,
    });
    return NextResponse.json({ ok: true, cacheState, reset: kind });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Falha ao restaurar template de prompt' }, { status: 500 });
  }
}
