import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { JobBlockState, JobLogLevel, RenderJobStatus, TelemetryDetails } from '@/types/job-queue';

const VALID_STATUSES: RenderJobStatus[] = [
  'queued',
  'downloading_assets',
  'script_generation',
  'ai_media_generation',
  'public_media_search',
  'visual_code_generation',
  'sound_search',
  'awaiting_approval',
  'tts_audio',
  'compiling',
  'rendering',
  'qa_check',
  'done',
  'failed',
  'cancelled',
];

const VALID_LEVELS: JobLogLevel[] = ['INFO', 'CMD', 'WARN', 'ERR'];

export async function GET(
  req: NextRequest,
  { params }: { params: { jobId: string } }
) {
  try {
    const { jobId } = params;
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get('uid');
    const brandId = searchParams.get('brandId');
    const jobToken = searchParams.get('jobToken');

    if (!jobId || !uid || !brandId) {
      return NextResponse.json(
        { error: 'jobId, uid e brandId são obrigatórios' },
        { status: 400 }
      );
    }

    const jobSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('jobs')
      .doc(jobId)
      .get();

    if (!jobSnap.exists) {
      return NextResponse.json({ error: 'Job não encontrado' }, { status: 404 });
    }

    const data = jobSnap.data() || {};
    if (!jobToken || data.jobToken !== jobToken) {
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
    console.error('[telemetry GET] error:', err);
    return NextResponse.json(
      { error: 'Erro ao consultar status do job' },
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
      thumbnailUrl,
      outputFilename,
      storagePath,
      errorMessage,
      durationMs,
      tokensUsed,
      inputTokens,
      outputTokens,
      modelUsed,
      details,
      approvalStage,
      approvalTitle,
      approvalSummary,
      approvalContent,
      blockSizeSec,
      totalBlocks,
      currentBlock,
      blockUpdate,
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
      thumbnailUrl?: string;
      outputFilename?: string;
      storagePath?: string;
      errorMessage?: string;
      durationMs?: number;
      tokensUsed?: number;
      inputTokens?: number;
      outputTokens?: number;
      modelUsed?: string;
      details?: TelemetryDetails;
      approvalStage?: string;
      approvalTitle?: string;
      approvalSummary?: string;
      approvalContent?: string;
      blockSizeSec?: number;
      totalBlocks?: number;
      currentBlock?: number;
      blockUpdate?: {
        index: number;
        startSec?: number;
        endSec?: number;
        subStage?: string;
        status?: 'pending' | 'running' | 'done' | 'failed';
        summary?: string;
      };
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

    const resolvedBlockSize =
      typeof blockSizeSec === 'number' && blockSizeSec > 0
        ? blockSizeSec
        : Number(jobData.blockSizeSec || 10);
    if (typeof blockSizeSec === 'number' && blockSizeSec > 0) {
      updatePayload.blockSizeSec = blockSizeSec;
    }

    const resolvedTotalBlocks =
      typeof totalBlocks === 'number' && totalBlocks > 0
        ? totalBlocks
        : Number(jobData.totalBlocks || 0);
    if (typeof totalBlocks === 'number' && totalBlocks > 0) {
      updatePayload.totalBlocks = totalBlocks;
    }

    if (typeof currentBlock === 'number' && currentBlock > 0) {
      updatePayload.currentBlock = currentBlock;
    }

    if (blockUpdate && typeof blockUpdate.index === 'number' && blockUpdate.index > 0) {
      const existingBlocks: JobBlockState[] = Array.isArray(jobData.blocksState)
        ? [...(jobData.blocksState as JobBlockState[])]
        : [];
      const count = Math.max(resolvedTotalBlocks, blockUpdate.index);
      const byIndex = new Map<number, JobBlockState>(existingBlocks.map((b) => [b.index, b]));
      for (let i = 1; i <= count; i++) {
        if (!byIndex.has(i)) {
          byIndex.set(i, {
            index: i,
            startSec: (i - 1) * resolvedBlockSize,
            endSec: i * resolvedBlockSize,
            subStage: 'pending',
            status: 'pending',
          });
        }
      }
      const prevBlock = byIndex.get(blockUpdate.index)!;
      byIndex.set(blockUpdate.index, {
        index: blockUpdate.index,
        startSec: typeof blockUpdate.startSec === 'number' ? blockUpdate.startSec : prevBlock.startSec,
        endSec: typeof blockUpdate.endSec === 'number' ? blockUpdate.endSec : prevBlock.endSec,
        subStage: blockUpdate.subStage || prevBlock.subStage || 'running',
        status: blockUpdate.status || prevBlock.status || 'running',
        summary: blockUpdate.summary !== undefined ? blockUpdate.summary : prevBlock.summary,
        updatedAt: new Date().toISOString(),
      });
      updatePayload.blocksState = Array.from(byIndex.values()).sort((a, b) => a.index - b.index);
    }

    if (typeof outputUrl === 'string' && outputUrl.trim()) {
      let resolvedUrl = outputUrl.trim();
      if (
        resolvedUrl.startsWith('https://storage.googleapis.com/') &&
        !resolvedUrl.includes('Signature=')
      ) {
        try {
          const withoutPrefix = resolvedUrl.replace('https://storage.googleapis.com/', '');
          const slashIdx = withoutPrefix.indexOf('/');
          if (slashIdx > 0) {
            const bucketName = withoutPrefix.slice(0, slashIdx);
            const objectPath = decodeURIComponent(withoutPrefix.slice(slashIdx + 1));
            const [signed] = await admin
              .storage()
              .bucket(bucketName)
              .file(objectPath)
              .getSignedUrl({ action: 'read', expires: '2030-12-31' });
            resolvedUrl = signed;
          }
        } catch (signErr) {
          console.warn('[telemetry POST] failed to auto-sign outputUrl:', signErr);
        }
      }
      updatePayload.outputUrl = resolvedUrl;
    }

    if (typeof errorMessage === 'string' && errorMessage.trim()) {
      updatePayload.errorMessage = errorMessage.trim();
    }

    if (typeof thumbnailUrl === 'string' && thumbnailUrl.trim()) {
      updatePayload.thumbnailUrl = thumbnailUrl.trim();
    }

    if (typeof outputFilename === 'string' && outputFilename.trim()) {
      updatePayload.outputFilename = outputFilename.trim();
    }

    if (typeof storagePath === 'string' && storagePath.trim()) {
      updatePayload.storagePath = storagePath.trim();
    }

    if (typeof durationMs === 'number' && durationMs >= 0) {
      updatePayload.durationMs = Math.round(durationMs);
    } else if (status === 'done' && !jobData.durationMs && jobData.startedAt) {
      const startedMs =
        typeof jobData.startedAt.toMillis === 'function'
          ? jobData.startedAt.toMillis()
          : typeof jobData.startedAt.seconds === 'number'
            ? jobData.startedAt.seconds * 1000
            : 0;
      if (startedMs > 0) {
        updatePayload.durationMs = Math.max(0, Date.now() - startedMs);
      }
    }

    if (typeof tokensUsed === 'number' && tokensUsed >= 0) {
      updatePayload.tokensUsed = Math.round(tokensUsed);
    }
    if (typeof inputTokens === 'number' && inputTokens >= 0) {
      updatePayload.inputTokens = Math.round(inputTokens);
    }
    if (typeof outputTokens === 'number' && outputTokens >= 0) {
      updatePayload.outputTokens = Math.round(outputTokens);
    }
    if (typeof modelUsed === 'string' && modelUsed.trim()) {
      updatePayload.modelUsed = modelUsed.trim();
    }

    if (status === 'awaiting_approval' && approvalStage) {
      updatePayload.approvalGate = {
        stage: approvalStage,
        title: approvalTitle || approvalStage,
        summary: approvalSummary || '',
        content: approvalContent || '',
        decision: 'pending',
        updatedAt: now,
      };
    }

    await jobRef.update(updatePayload);

    if (status === 'done' && (updatePayload.outputUrl || jobData.outputUrl)) {
      const finalUrl = String(updatePayload.outputUrl || jobData.outputUrl).trim();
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
            outputUrl: finalUrl,
            thumbnailUrl: updatePayload.thumbnailUrl || jobData.thumbnailUrl || null,
            outputFilename: updatePayload.outputFilename || jobData.outputFilename || null,
            storagePath: storagePath || jobData.storagePath || null,
            durationMs: updatePayload.durationMs ?? jobData.durationMs ?? null,
            tokensUsed: updatePayload.tokensUsed ?? jobData.tokensUsed ?? null,
            modelUsed: updatePayload.modelUsed ?? jobData.modelUsed ?? null,
            createdAt: now,
            updatedAt: now,
          },
          { merge: true }
        );
    }

    if (message || command || details) {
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
        details: details || null,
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
