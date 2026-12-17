import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { buildLocalExecutionPrompt } from '@/lib/prompt-manifest';
import {
  PUBLIC_STORAGE_BASE_URL,
  buildPublicStorageUrl,
  extractStorageObjectPath,
  resolveBrandFavoriteAudios,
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

        if (data.status !== 'queued' && (!jobIdFilter || doc.id !== jobIdFilter)) continue;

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

      const next =
        (jobIdFilter && queuedJobs.find((j) => j.id === jobIdFilter)) || queuedJobs[0];

      // Geração de prompt em tempo de execução com os favoritos atuais da marca (favoriteAssets + favoriteAudioIds)
      const brandDoc = brandDataMap.get(next.brandId) || {};
      const favoriteAssets = Array.isArray(brandDoc.favoriteAssets)
        ? (brandDoc.favoriteAssets as BrandFavoriteAsset[])
        : [];
      const essentialAssets = Array.isArray(brandDoc.essentialAssets)
        ? (brandDoc.essentialAssets as BrandFavoriteAsset[])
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

      // Mídias privadas da marca + Preferências + Style Pack (enriquecimento centralizado no endpoint)
      const [brandAssetsSnap, prefsSnap, styleSnap] = await Promise.all([
        adminDb
          .collection('users')
          .doc(uid)
          .collection('brands')
          .doc(next.brandId)
          .collection('assets')
          .get(),
        adminDb
          .collection('users')
          .doc(uid)
          .collection('brands')
          .doc(next.brandId)
          .collection('preferences')
          .doc('default')
          .get(),
        next.styleId && next.styleId !== 'automatico'
          ? adminDb.collection('styles').doc(next.styleId).get()
          : Promise.resolve(null),
      ]);

      const brandPreferences = prefsSnap.exists ? prefsSnap.data() || null : null;
      const stylePackDoc = styleSnap && styleSnap.exists ? styleSnap.data() || null : null;

      const privateBrandManifest: JobManifestAsset[] = brandAssetsSnap.docs
        .map((d) => {
          const data = d.data() || {};
          const filename = String(data.filename || d.id);
          const rawUrl = String(data.storage_path || data.gs_url || data.url || '');
          const objectPath = extractStorageObjectPath(rawUrl);
          if (!objectPath) return null;
          return {
            name: filename,
            storageUrl: buildPublicStorageUrl(objectPath),
            localPath: objectPath,
            required: true,
          };
        })
        .filter((x): x is JobManifestAsset => Boolean(x));

      const jobManifest = next.manifestAssets.filter(
        (m) => !m.storageUrl.includes('/global/') || favoriteIdsSet.has(m.name)
      );
      const seenLocal = new Set(jobManifest.map((m) => m.localPath));
      const mergedAssets = [...jobManifest];

      // Se o usuário já selecionou mídias específicas no /create, envia apenas as selecionadas + áudios favoritos obrigatórios
      // e expõe o restante em availableBrandAssets para consulta sob demanda.
      const fallbackAssets =
        jobManifest.length > 0
          ? favAudioManifest
          : [...privateBrandManifest, ...favManifest, ...favAudioManifest];

      for (const item of fallbackAssets) {
        if (!seenLocal.has(item.localPath)) {
          seenLocal.add(item.localPath);
          mergedAssets.push(item);
        }
      }

      const availableBrandAssets = privateBrandManifest.filter(
        (a) => !seenLocal.has(a.localPath)
      );

      const estimatedDurationSec = Number(
        loadedPlan?.production_config?.duration_sec || 60
      );
      const rawSceneDur = Number(loadedPlan?.production_config?.scene_duration_sec || 5);
      const sceneSizeSec = Math.min(10, Math.max(1, Number.isNaN(rawSceneDur) ? 5 : rawSceneDur));
      const scalableConfig = {
        blockSizeSec: sceneSizeSec,
        sceneSizeSec,
        scenesPerBlock: 1,
        estimatedDurationSec,
        estimatedBlocks: Math.max(1, Math.ceil(estimatedDurationSec / sceneSizeSec)),
        checkpointAfterBlocks: next.executionMode === 'manual',
      };

      const mediaRoutes: Record<string, Array<{ name: string; localPath: string; storageUrl: string }>> = {};
      for (const item of privateBrandManifest) {
        const parts = item.localPath.split('/');
        const folderKey = parts.length >= 3 ? `brand.${parts[2]}` : 'brand.assets';
        if (!mediaRoutes[folderKey]) mediaRoutes[folderKey] = [];
        mediaRoutes[folderKey].push({
          name: item.name,
          localPath: item.localPath,
          storageUrl: item.storageUrl,
        });
      }
      // Apenas Trilhas Musicais (BGM) — SFX já são nativos nos 45 efeitos v4.2!
      for (const a of favoriteAudios) {
        if (a.role !== 'bgm') continue;
        const bgmPath = extractStorageObjectPath(a.storageUrl || a.localPath);
        if (!bgmPath) continue;
        const key = `bgm.${a.category || 'favorite'}`;
        if (!mediaRoutes[key]) mediaRoutes[key] = [];
        mediaRoutes[key].push({
          name: a.filename,
          localPath: bgmPath,
          storageUrl: buildPublicStorageUrl(bgmPath),
        });
      }

      const logoAsset =
        privateBrandManifest.find((a) => /logo/i.test(a.localPath) || /logo/i.test(a.name)) ||
        null;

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
        manifestAssets: logoAsset ? [logoAsset] : [],
        favoriteAssets,
        essentialAssets,
        favoriteAudios: favoriteAudios.filter((a) => a.role === 'bgm'),
        preflight,
        scalableConfig,
        brandPreferences,
        stylePackDoc,
        availableBrandAssets,
        mediaRoutes,
        publicStorageBaseUrl: PUBLIC_STORAGE_BASE_URL,
        appUrl: reqUrl.origin,
      });

      return NextResponse.json({
        hasNext: true,
        source: 'jobs',
        remainingInQueue: queuedJobs.length,
        job: {
          ...next,
          storage: {
            publicBaseUrl: PUBLIC_STORAGE_BASE_URL,
            urlPattern: '{publicBaseUrl}/{path}',
          },
          scalableConfig,
          mediaRoutes,
          brandKit: {
            id: next.brandId,
            name: brandDoc.name || next.brandId,
            ttsPronunciation: brandDoc.ttsPronunciation || brandDoc.name || next.brandId,
            palette: brandDoc.palette || null,
            preferences: brandPreferences,
          },
          plan: loadedPlan || null,
          manifestAssets: mergedAssets,
          availableBrandAssets,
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
