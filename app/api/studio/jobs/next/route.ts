import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { buildLocalExecutionPrompt } from '@/lib/prompt-manifest';
import {
  resolveBrandFavoriteAudios,
  signStoragePath,
} from '@/lib/server/favorite-audio-resolver';
import type { BrandFavoriteAsset, UserBrandKit } from '@/lib/brands-db';
import type { PlannedJobRecord } from '@/lib/planning-db';
import type { JobManifestAsset } from '@/types/job-queue';

const PRIORITY_WEIGHT: Record<string, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

export async function GET(req: NextRequest) {
  try {
    const reqUrl = new URL(req.url);
    const { searchParams } = reqUrl;
    const uid = searchParams.get('uid');
    const brandIdFilter = searchParams.get('brandId');
    const jobIdFilter = searchParams.get('jobId');
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
    const token =
      searchParams.get('token') ||
      req.headers.get('x-job-token') ||
      bearer ||
      '';

    if (!uid) {
      return NextResponse.json({ error: 'uid é obrigatório' }, { status: 400 });
    }
    if (!token) {
      return NextResponse.json(
        { error: 'Token de autenticação (jobToken) obrigatório' },
        { status: 401 }
      );
    }

    const brandsSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .get();

    const brandDataMap = new Map<string, Record<string, unknown>>();
    brandsSnap.docs.forEach((d) => brandDataMap.set(d.id, d.data() || {}));

    const brandIds = brandIdFilter
      ? [brandIdFilter]
      : brandsSnap.docs.map((d) => d.id);

    let tokenAuthorized = false;
    const queuedJobs: Array<{
      id: string;
      brandId: string;
      planId: string | null;
      styleId: string;
      title: string;
      priority: string;
      executionMode: 'turbo' | 'manual';
      jobToken: string;
      scheduledFor: string | null;
      promptText: string;
      manifestAssets: JobManifestAsset[];
      createdAtMs: number;
    }> = [];

    for (const bId of brandIds) {
      const jobsSnap = await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(bId)
        .collection('jobs')
        .get();

      for (const doc of jobsSnap.docs) {
        const data = doc.data() || {};
        if (
          data.jobToken &&
          data.jobToken === token &&
          (!jobIdFilter || doc.id === jobIdFilter || data.status !== 'cancelled')
        ) {
          tokenAuthorized = true;
        }

        if (data.status !== 'queued') continue;

        const scheduledMs =
          typeof data.scheduledFor === 'string' && data.scheduledFor
            ? Date.parse(data.scheduledFor.replace(' ', 'T'))
            : NaN;
        const createdAtMs =
          !Number.isNaN(scheduledMs)
            ? scheduledMs
            : data.createdAt && typeof data.createdAt.toMillis === 'function'
              ? data.createdAt.toMillis()
              : 0;

        queuedJobs.push({
          id: doc.id,
          brandId: bId,
          planId: data.planId ? String(data.planId) : null,
          styleId: String(data.styleId || 'automatico'),
          title: String(data.title || doc.id),
          priority: String(data.priority || 'normal'),
          executionMode: data.executionMode === 'manual' ? 'manual' : 'turbo',
          jobToken: String(data.jobToken || ''),
          scheduledFor: data.scheduledFor ? String(data.scheduledFor) : null,
          promptText: String(data.promptText || ''),
          manifestAssets: Array.isArray(data.manifestAssets)
            ? (data.manifestAssets as JobManifestAsset[])
            : [],
          createdAtMs,
        });
      }
    }

    if (!tokenAuthorized) {
      return NextResponse.json(
        { error: 'jobToken inválido ou não autorizado para este uid' },
        { status: 403 }
      );
    }

    if (queuedJobs.length > 0) {
      queuedJobs.sort((a, b) => {
        const pw = (PRIORITY_WEIGHT[a.priority] ?? 1) - (PRIORITY_WEIGHT[b.priority] ?? 1);
        if (pw !== 0) return pw;
        return a.createdAtMs - b.createdAtMs;
      });

      const next = queuedJobs[0];

      // Geração de prompt em tempo de execução com os favoritos atuais da marca (favoriteAssets + favoriteAudioIds)
      const brandDoc = brandDataMap.get(next.brandId) || {};
      const favoriteAssets = Array.isArray(brandDoc.favoriteAssets)
        ? (brandDoc.favoriteAssets as BrandFavoriteAsset[])
        : [];
      const favoriteAudioIds = Array.isArray(brandDoc.favoriteAudioIds)
        ? (brandDoc.favoriteAudioIds as string[])
        : [];
      const favoriteAudios = await resolveBrandFavoriteAudios(
        uid,
        next.brandId,
        favoriteAudioIds
      );
      const favoriteIdsSet = new Set([
        ...favoriteAssets.map((f) => f.id),
        ...favoriteAudios.map((a) => a.filename),
      ]);

      let briefing = next.promptText;
      let loadedPlan: PlannedJobRecord | undefined;
      let preflight:
        | { required_cli?: string[]; required_npm?: string[]; bootstrap_command?: string }
        | undefined;

      if (next.planId) {
        const planSnap = await adminDb
          .collection('users')
          .doc(uid)
          .collection('brands')
          .doc(next.brandId)
          .collection('plans')
          .doc(next.planId)
          .get();
        if (planSnap.exists) {
          const planData = planSnap.data() || {};
          loadedPlan = {
            ...(planData as Omit<PlannedJobRecord, 'id' | 'uid'>),
            id: planSnap.id,
            uid,
            brandId: next.brandId,
          };
          briefing = String(
            planData.generatedPrompt || planData.idea || next.promptText || ''
          );
          if (planData.preflight) {
            preflight = planData.preflight;
          }
        }
      }

      const favManifest: JobManifestAsset[] = favoriteAssets
        .filter((f) => f.url && /^https?:\/\//i.test(f.url))
        .map((f) => ({
          name: f.filename,
          storageUrl: f.url!,
          localPath: f.relative_path || `brands/${next.brandId}/assets/${f.filename}`,
          required: true,
        }));

      const favAudioManifest: JobManifestAsset[] = favoriteAudios.map((a) => ({
        name: a.filename,
        storageUrl: a.storageUrl,
        localPath: a.localPath,
        required: true,
      }));

      // Todas as mídias privadas da marca (sempre enviadas)
      const brandAssetsSnap = await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(next.brandId)
        .collection('assets')
        .get();

      const privateBrandManifest: JobManifestAsset[] = (
        await Promise.all(
          brandAssetsSnap.docs.map(async (d) => {
            const data = d.data() || {};
            const filename = String(data.filename || d.id);
            const rawUrl = String(data.url || data.gs_url || data.storage_path || '');
            const signedUrl = await signStoragePath(rawUrl);
            if (!signedUrl) return null;
            return {
              name: filename,
              storageUrl: signedUrl,
              localPath: String(
                data.relative_path || `brands/${next.brandId}/assets/${filename}`
              ),
              required: true,
            };
          })
        )
      ).filter((x): x is JobManifestAsset => Boolean(x));

      const jobManifest = next.manifestAssets.filter(
        (m) => !m.storageUrl.includes('/global/') || favoriteIdsSet.has(m.name)
      );
      const seenLocal = new Set(jobManifest.map((m) => m.localPath));
      const mergedAssets = [...jobManifest];
      for (const item of [...privateBrandManifest, ...favManifest, ...favAudioManifest]) {
        if (!seenLocal.has(item.localPath)) {
          seenLocal.add(item.localPath);
          mergedAssets.push(item);
        }
      }

      const runtimePrompt = buildLocalExecutionPrompt({
        jobId: next.id,
        jobToken: next.jobToken,
        uid,
        brandId: next.brandId,
        styleId: next.styleId,
        projectId: next.planId ? `plan_${next.planId}` : `job_${next.id}`,
        title: next.title,
        briefing,
        plan: loadedPlan,
        brand: { ...(brandDoc as Omit<UserBrandKit, 'id'>), id: next.brandId },
        executionMode: next.executionMode,
        manifestAssets: mergedAssets,
        favoriteAssets,
        favoriteAudios,
        preflight,
        appUrl: reqUrl.origin,
      });

      return NextResponse.json({
        hasNext: true,
        source: 'jobs',
        remainingInQueue: queuedJobs.length,
        job: {
          ...next,
          manifestAssets: mergedAssets,
          favoriteAudios,
          promptText: runtimePrompt,
        },
      });
    }

    return NextResponse.json({
      hasNext: false,
      remainingInQueue: 0,
      job: null,
    });
  } catch (err) {
    console.error('[GET /api/studio/jobs/next] error:', err);
    return NextResponse.json(
      { error: 'Erro ao consultar próximo trabalho da fila' },
      { status: 500 }
    );
  }
}
