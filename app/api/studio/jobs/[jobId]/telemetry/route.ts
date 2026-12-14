import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { JobLogLevel, RenderJobStatus } from '@/types/job-queue';

const VALID_STATUSES: RenderJobStatus[] = [
  'queued',
  'downloading_assets',
  'tts_audio',
  'compiling',
  'rendering',
  'qa_check',
  'done',
  'failed',
  'cancelled',
];

const VALID_LEVELS: JobLogLevel[] = ['INFO', 'CMD', 'WARN', 'ERR'];

export async function POST(
  req: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;
    if (!jobId) {
      return NextResponse.json({ error: 'jobId é obrigatório' }, { status: 400 });
    }

    const body = await req.json();
    const {
      uid,
      brandId,
      jobToken,
      status,
      progress,
      step,
      level,
      message,
      command,
      frame,
      totalFrames,
      outputUrl,
      storagePath,
      errorMessage,
    } = body as {
      uid?: string;
      brandId?: string;
      jobToken?: string;
      status?: RenderJobStatus;
      progress?: number;
      step?: string;
      level?: JobLogLevel;
      message?: string;
      command?: string;
      frame?: number;
      totalFrames?: number;
      outputUrl?: string;
      storagePath?: string;
      errorMessage?: string;
    };

    if (!uid || !brandId) {
      return NextResponse.json(
        { error: 'uid e brandId são obrigatórios' },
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

    const jobSnap = await jobRef.get();
    if (!jobSnap.exists) {
      return NextResponse.json({ error: 'Job não encontrado' }, { status: 404 });
    }

    const jobData = jobSnap.data() || {};
    if (!jobToken || jobData.jobToken !== jobToken) {
      return NextResponse.json({ error: 'jobToken inválido' }, { status: 401 });
    }

    const now = admin.firestore.FieldValue.serverTimestamp();
    const updatePayload: Record<string, unknown> = {
      updatedAt: now,
    };

    if (status && VALID_STATUSES.includes(status)) {
      updatePayload.status = status;
      if (status !== 'queued' && !jobData.startedAt) {
        updatePayload.startedAt = now;
      }
      if (status === 'done' || status === 'failed' || status === 'cancelled') {
        updatePayload.finishedAt = now;
      }
    }

    if (typeof progress === 'number' && !Number.isNaN(progress)) {
      updatePayload.progress = Math.min(100, Math.max(0, Math.round(progress)));
    }

    if (typeof step === 'string' && step.trim()) {
      updatePayload.currentStep = step.trim();
    }

    if (typeof frame === 'number') {
      updatePayload.currentFrame = frame;
    }

    if (typeof totalFrames === 'number') {
      updatePayload.totalFrames = totalFrames;
    }

    if (typeof outputUrl === 'string' && outputUrl.trim()) {
      updatePayload.outputUrl = outputUrl.trim();
    }

    if (typeof errorMessage === 'string' && errorMessage.trim()) {
      updatePayload.errorMessage = errorMessage.trim();
    }

    await jobRef.update(updatePayload);

    if (status === 'done' && (outputUrl || jobData.outputUrl)) {
      await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection('videos')
        .doc(jobId)
        .set(
          {
            jobId,
            uid,
            brandId,
            styleId: jobData.styleId || '',
            title: jobData.title || `Vídeo ${jobId}`,
            outputUrl: (outputUrl || jobData.outputUrl).trim(),
            storagePath: storagePath || null,
            createdAt: now,
            updatedAt: now,
          },
          { merge: true }
        );
    }

    if (message || command) {
      const logLevel: JobLogLevel =
        level && VALID_LEVELS.includes(level) ? level : command ? 'CMD' : 'INFO';

      await jobRef.collection('logs').add({
        jobId,
        uid,
        brandId,
        level: logLevel,
        step: step || status || jobData.status || 'queued',
        message: message || command || '',
        command: command || null,
        frame: typeof frame === 'number' ? frame : null,
        totalFrames: typeof totalFrames === 'number' ? totalFrames : null,
        timestamp: now,
      });
    }

    return NextResponse.json({
      ok: true,
      jobId,
      status: updatePayload.status || jobData.status,
    });
  } catch (err) {
    console.error('[telemetry POST] error:', err);
    return NextResponse.json(
      { error: 'Erro ao registrar telemetria do job' },
      { status: 500 }
    );
  }
}
