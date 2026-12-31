import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { verifyStudioBearerAuth } from '@/lib/server/verify-auth';
import {
  createInitialMicrojobGraph,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobStepCode,
  type SceneEngineMode,
} from '@/lib/microjobs/types';
import { resolveSpecialistForMicrojob } from '@/lib/agents/specialists-registry';

export const dynamic = 'force-dynamic';

const SCALABLE_PARENT_MAP: Record<
  string,
  { childStepCode: MicrojobStepCode; defaultPrefix: string; defaultModel?: string }
> = {
  step_5_assets: {
    childStepCode: 'step_5_asset_item',
    defaultPrefix: 'Ativo IA',
    defaultModel: 'flux-1-schnell',
  },
  step_6_enrich: {
    childStepCode: 'step_6_enrich_scene',
    defaultPrefix: 'Cena',
    defaultModel: 'qwen3-coder',
  },
  step_7_validate: {
    childStepCode: 'step_7_validate_scene',
    defaultPrefix: 'Validação Cena',
  },
  step_8_render: {
    childStepCode: 'step_8_render_scene',
    defaultPrefix: 'Bloco Render',
  },
};

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyStudioBearerAuth(req);
    const body = (await req.json().catch(() => ({}))) as {
      uid?: string;
      brandId?: string;
      jobId?: string;
      parentTaskId?: string;
      label?: string;
      kind?: 'image' | 'video';
      engineMode?: SceneEngineMode;
      prompt?: string;
      model?: string;
    };

    const isAdmin = auth.email === 'super@admin.com';
    const uid = (isAdmin && body.uid) || auth.uid || body.uid || '';
    const brandId = String(body.brandId || '').trim();
    const jobId = String(body.jobId || '').trim();
    const parentTaskId = String(body.parentTaskId || '').trim();

    if (!uid || !brandId || !jobId || !parentTaskId) {
      return NextResponse.json(
        { ok: false, error: 'Parâmetros obrigatórios: uid, brandId, jobId e parentTaskId.' },
        { status: 400 }
      );
    }

    const spec = SCALABLE_PARENT_MAP[parentTaskId];
    if (!spec) {
      return NextResponse.json(
        { ok: false, error: `A etapa "${parentTaskId}" não suporta ramificação de subnós.` },
        { status: 400 }
      );
    }

    const jobRef = adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('jobs')
      .doc(jobId);

    const snap = await jobRef.get();
    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: 'Trabalho não encontrado.' }, { status: 404 });
    }

    const jobData = (snap.data() || {}) as Record<string, unknown>;
    const existing = jobData.microjobGraph as MicrojobGraphState | undefined;
    const graph: MicrojobGraphState =
      existing && Array.isArray(existing.nodes) && existing.nodes.length > 0
        ? { ...existing, nodes: [...existing.nodes] }
        : createInitialMicrojobGraph();

    const siblingCount = graph.nodes.filter(
      (n) => n.category === 'subtask' && n.parentTaskId === parentTaskId
    ).length;
    const nextIndex = siblingCount + 1;
    const taskId = `${spec.childStepCode}:${Date.now().toString(36)}_${nextIndex}`;

    const specialist = resolveSpecialistForMicrojob({
      stepCode: spec.childStepCode,
      kind: body.kind || 'image',
    });

    const baseLabel =
      body.label?.trim() ||
      (parentTaskId === 'step_5_assets'
        ? `${body.kind === 'video' ? 'Vídeo IA' : 'Imagem IA'} ${nextIndex}`
        : `${spec.defaultPrefix} ${nextIndex}`);
    const label = baseLabel.startsWith(specialist.specialistCode)
      ? baseLabel
      : `${specialist.specialistCode} · ${baseLabel}`;

    const newNode: MicrojobNode = {
      taskId,
      stepCode: spec.childStepCode,
      label,
      category: 'subtask',
      parentTaskId,
      dependsOn: [parentTaskId],
      status: 'pending',
      attempts: 0,
      specialist,
      ...(body.engineMode ? { engineMode: body.engineMode } : {}),
      ...(body.model || spec.defaultModel ? { recommendedModel: body.model || spec.defaultModel } : {}),
      sceneIndex: nextIndex - 1,
      input: {
        kind: body.kind || 'image',
        label,
        prompt: body.prompt || label,
        model: body.model || spec.defaultModel,
        sceneIndex: nextIndex - 1,
        engineMode: body.engineMode || '2d-vector',
      },
    };

    graph.nodes.push(newNode);
    graph.totalNodes = graph.nodes.length;
    graph.completedNodes = graph.nodes.filter((n) => n.status === 'done' || n.status === 'skipped').length;
    graph.updatedAt = new Date().toISOString();

    await jobRef.set(
      {
        microjobGraph: graph,
        updatedAt: graph.updatedAt,
      },
      { merge: true }
    );

    return NextResponse.json({ ok: true, node: newNode, graph });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao adicionar subtrabalho.';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
