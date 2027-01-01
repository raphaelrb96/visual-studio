import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { recordTrainingSample } from '@/lib/ai-telemetry/training-dataset';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';
import type { ExportVariantRecord, StudioTimelineProject } from '@/types/studio-timeline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/editor/export-variant
 * Persiste o projeto/variante MP4 no Firestore e dispara o `render-worker` (Cloud Run)
 * quando configurado, garantindo exportação MP4 sob comando explícito do usuário.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      uid?: string;
      brandId?: string;
      jobId?: string;
      projectId?: string;
      variant?: ExportVariantRecord;
      project?: StudioTimelineProject;
    };

    const { uid, brandId = 'default', jobId, projectId, variant, project } = body;
    if (!project || !variant) {
      return NextResponse.json(
        { error: 'Projeto e metadados da variante MP4 são obrigatórios.' },
        { status: 400 }
      );
    }

    const globalSettings = await getPlatformGlobalSettings().catch(() => null);
    const renderWorkerUrl = (
      globalSettings?.infraEndpoints?.renderWorkerUrl ||
      process.env.RENDER_WORKER_URL ||
      ''
    ).replace(/\/+$/, '');
    const workerSecret = process.env.WORKER_SHARED_SECRET || '';
    const appBaseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || '').replace(/\/+$/, '');

    let dispatched = false;
    let workerMessage = 'Variante salva na fila da nuvem aguardando worker de renderização.';
    let finalStatus: ExportVariantRecord['status'] = 'queued';

    if (renderWorkerUrl) {
      try {
        const res = await fetch(`${renderWorkerUrl}/render`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(workerSecret ? { 'x-worker-secret': workerSecret } : {}),
          },
          body: JSON.stringify({
            uid: uid || 'anonymous',
            brandId,
            jobId: jobId || projectId || project.id,
            variantId: variant.id,
            title: project.title,
            aspectRatio: variant.aspectRatio,
            fps: variant.fps,
            timelineProject: project,
            telemetryCallbackUrl:
              appBaseUrl && jobId
                ? `${appBaseUrl}/api/studio/jobs/${encodeURIComponent(jobId)}/telemetry`
                : undefined,
          }),
        });
        if (res.ok) {
          dispatched = true;
          finalStatus = 'rendering';
          workerMessage = 'Renderização MP4 iniciada no worker da nuvem.';
        } else {
          workerMessage = `Worker respondeu HTTP ${res.status}; variante mantida na fila.`;
        }
      } catch (err) {
        workerMessage = `Worker indisponível no momento (${err instanceof Error ? err.message : 'rede'}); variante salva na fila.`;
      }
    }

    const updatedVariant: ExportVariantRecord = {
      ...variant,
      status: finalStatus,
      progressPct: dispatched ? 10 : 0,
    };

    const updatedProject: StudioTimelineProject = {
      ...project,
      exportVariants: [
        updatedVariant,
        ...(project.exportVariants || []).filter((v) => v.id !== updatedVariant.id),
      ],
    };

    // Persiste no Job (se houver jobId + uid) ou na coleção `projects` (editor livre)
    if (uid && jobId) {
      await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection('jobs')
        .doc(jobId)
        .set(
          {
            timelineProject: updatedProject,
            aspectRatio: updatedProject.aspectRatio || '9:16',
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
    } else {
      const targetId = projectId || project.id;
      await adminDb
        .collection('projects')
        .doc(targetId)
        .set(
          {
            ...updatedProject,
            userId: uid || 'anonymous',
            brandId,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
    }

    if (Array.isArray(project.tracks) && project.tracks.length > 0) {
      void recordTrainingSample({
        taskKind: 'planning_scenes_batch',
        systemPrompt: 'Estrutura de cenas exportada para MP4 no Super Editor.',
        userPrompt: `Projeto: ${project.title || 'Sem título'} | Aspect: ${variant.aspectRatio} | FPS: ${variant.fps}`,
        outputJson: {
          scenes: project.tracks.slice(0, 12).map((t, idx) => ({
            order: idx + 1,
            title: String(t.name || `Faixa ${idx + 1}`),
            act: 'demo',
            effectId: 'cover-star',
            spoken: String(t.name || ''),
            onScreenText: String(project.title || '').slice(0, 28),
            visualIntent: `Track ${t.kind || 'visual'}`,
          })),
        },
        sourceModel: 'human_exported_editor',
        qualitySignal: 'human_exported',
        qualityScore: 1.0,
        metadata: { variantId: variant.id, aspectRatio: variant.aspectRatio },
      }).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      dispatched,
      variant: updatedVariant,
      message: workerMessage,
    });
  } catch (err) {
    console.error('[POST /api/studio/editor/export-variant] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao disparar exportação MP4.' },
      { status: 500 }
    );
  }
}
