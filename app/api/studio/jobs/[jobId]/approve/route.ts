import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { recordTrainingSample } from '@/lib/ai-telemetry/training-dataset';

export async function GET(
  req: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get('uid');
    const brandId = searchParams.get('brandId');
    const token =
      searchParams.get('token') ||
      req.headers.get('x-job-token') ||
      '';

    if (!uid || !brandId || !jobId) {
      return NextResponse.json(
        { error: 'uid, brandId e jobId são obrigatórios' },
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
      return NextResponse.json({ error: 'Job não encontrado' }, { status: 404 });
    }

    const data = snap.data() || {};
    if (data.jobToken && token && data.jobToken !== token) {
      return NextResponse.json({ error: 'jobToken inválido' }, { status: 401 });
    }

    return NextResponse.json({
      ok: true,
      jobId,
      status: data.status,
      executionMode: data.executionMode || 'turbo',
      approvalGate: data.approvalGate || null,
    });
  } catch (err) {
    console.error('[approve GET] error:', err);
    return NextResponse.json(
      { error: 'Erro ao consultar aprovação do job' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;
    const body = await req.json();
    const { uid, brandId, decision, feedback, editedContent } = body as {
      uid?: string;
      brandId?: string;
      decision?: 'approved' | 'changes_requested';
      feedback?: string;
      editedContent?: string;
    };

    if (!uid || !brandId || !jobId || !decision) {
      return NextResponse.json(
        { error: 'uid, brandId, jobId e decision são obrigatórios' },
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
      return NextResponse.json({ error: 'Job não encontrado' }, { status: 404 });
    }

    const data = snap.data() || {};
    const now = admin.firestore.FieldValue.serverTimestamp();
    const currentGate = data.approvalGate || {};

    const updatedGate = {
      ...currentGate,
      decision,
      feedback: feedback || '',
      editedContent: editedContent ?? currentGate.content ?? '',
      updatedAt: now,
    };

    const nextStepMsg =
      decision === 'approved'
        ? `Etapa "${currentGate.title || currentGate.stage}" aprovada pelo usuário`
        : `Ajustes solicitados em "${currentGate.title || currentGate.stage}"`;

    const statusUpdate: Record<string, unknown> = {
      approvalGate: updatedGate,
      currentStep: nextStepMsg,
      updatedAt: now,
    };

    if (decision === 'approved') {
      if (
        currentGate.stage === 'audio_checkpoint' ||
        currentGate.stage === 'sound_approval' ||
        data.status === 'checkpoint_1'
      ) {
        statusUpdate.status = 'generating_assets';
        statusUpdate.workflowStepNumber = 5;
      } else if (
        currentGate.stage === 'final_preview_checkpoint' ||
        currentGate.stage === 'blocks_approval' ||
        data.status === 'checkpoint_2'
      ) {
        statusUpdate.status = 'mixing';
        statusUpdate.workflowStepNumber = 11;
      }
    }

    await jobRef.update(statusUpdate);

    await jobRef.collection('logs').add({
      jobId,
      uid,
      brandId,
      level: decision === 'approved' ? 'INFO' : 'WARN',
      step: 'approval_gate',
      message: feedback ? `${nextStepMsg} — ${feedback}` : nextStepMsg,
      timestamp: now,
    });

    if (decision === 'approved' && typeof data.fullNarration === 'string' && data.fullNarration.trim()) {
      void recordTrainingSample({
        taskKind: 'planning_general',
        systemPrompt: 'Planejamento aprovado pelo usuário no checkpoint do Visual Studio.',
        userPrompt: `Título: ${String(data.title || jobId)} | Estilo: ${String(data.styleId || 'neon-line')}`,
        outputJson: {
          title: String(data.title || jobId),
          idea: String(data.idea || data.title || ''),
          styleId: String(data.styleId || 'neon-line'),
          fullNarration: String(data.fullNarration).trim(),
        },
        sourceModel: String(data.llmModel || 'human_curated'),
        qualitySignal: 'human_approved',
        qualityScore: 0.95,
        metadata: { jobId, stage: currentGate.stage || data.status || 'checkpoint' },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, approvalGate: updatedGate });
  } catch (err) {
    console.error('[approve POST] error:', err);
    return NextResponse.json(
      { error: 'Erro ao registrar decisão de aprovação' },
      { status: 500 }
    );
  }
}
