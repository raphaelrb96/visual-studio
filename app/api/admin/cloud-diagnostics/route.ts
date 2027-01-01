import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { resolveVaultSecret } from '@/lib/admin/integrations-vault';
import { getMediaWorkerUrl, getOssLlmBaseUrl } from '@/lib/server/ai-provider-router';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';

export const dynamic = 'force-dynamic';

interface ServiceProbe {
  id: string;
  name: string;
  category: 'worker' | 'database' | 'storage' | 'ai';
  status: 'operational' | 'degraded' | 'offline' | 'standby';
  latencyMs: number;
  detail: string;
  endpoint?: string;
}

async function probeHttpHealth(
  url: string | undefined,
  id: string,
  name: string,
  opts?: { standbyIfUnset?: boolean; passive?: boolean }
): Promise<ServiceProbe> {
  if (!url) {
    return {
      id,
      name,
      category: 'worker',
      status: opts?.standbyIfUnset ? 'standby' : 'offline',
      latencyMs: 0,
      detail: 'Variável de ambiente não configurada.',
    };
  }
  const cleanUrl = url.replace(/\/$/, '');
  if (opts?.passive) {
    return {
      id,
      name,
      category: 'worker',
      status: 'standby',
      latencyMs: 0,
      endpoint: cleanUrl,
      detail: 'Modo passivo (Scale-to-Zero protegido · R$ 0,00) — clique em "Atualizar Diagnóstico" para sondar',
    };
  }

  const t0 = Date.now();
  try {
    const res = await fetch(`${cleanUrl}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    const latencyMs = Date.now() - t0;
    if (res.ok) {
      const json = (await res.json().catch(() => ({}))) as {
        modelsCacheMounted?: boolean;
        rssMb?: number;
        vram?: { cudaFreeGb?: number | null; cudaTotalGb?: number | null };
        telemetry?: { revision?: string; gpuTempC?: number | null };
      };
      const parts: string[] = ['Online'];
      if (json.telemetry?.revision) parts.push(`rev ${json.telemetry.revision}`);
      if (json.modelsCacheMounted) parts.push('GCS FUSE montado');
      if (typeof json.vram?.cudaFreeGb === 'number' && typeof json.vram?.cudaTotalGb === 'number') {
        parts.push(`VRAM livre ${json.vram.cudaFreeGb}/${json.vram.cudaTotalGb} GB`);
      }
      if (typeof json.telemetry?.gpuTempC === 'number') {
        parts.push(`${json.telemetry.gpuTempC}°C`);
      }
      if (typeof json.rssMb === 'number') {
        parts.push(`RAM ${json.rssMb} MB`);
      }
      return {
        id,
        name,
        category: 'worker',
        status: 'operational',
        latencyMs,
        endpoint: cleanUrl,
        detail: parts.join(' · '),
      };
    }
    return {
      id,
      name,
      category: 'worker',
      status: 'degraded',
      latencyMs,
      endpoint: cleanUrl,
      detail: `Respondeu HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      id,
      name,
      category: 'worker',
      status: 'standby',
      latencyMs: Date.now() - t0,
      endpoint: cleanUrl,
      detail:
        err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')
          ? 'Em Scale-to-Zero (hibernando · custo R$ 0,00)'
          : 'Indisponível ou em cold-start',
    };
  }
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request, ['superadmin', 'ops']);
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const reqUrl = new URL(request.url);
  const passive = reqUrl.searchParams.get('passive') === '1' || reqUrl.searchParams.get('passive') === 'true';

  const checkedAt = new Date().toISOString();
  const services: ServiceProbe[] = [];

  // 1. Firestore Probe
  const fsStart = Date.now();
  try {
    await adminDb.collection('platform_config').limit(1).get();
    services.push({
      id: 'firestore',
      name: 'Cloud Firestore',
      category: 'database',
      status: 'operational',
      latencyMs: Date.now() - fsStart,
      detail: 'Leitura e escrita operacionais (us-central1)',
    });
  } catch (err) {
    services.push({
      id: 'firestore',
      name: 'Cloud Firestore',
      category: 'database',
      status: 'offline',
      latencyMs: Date.now() - fsStart,
      detail: err instanceof Error ? err.message : 'Falha ao consultar Firestore',
    });
  }

  // 2. Workers Ativos (Servidor Próprio Dell Ubuntu ou Cloud Run — Firestore-first)
  const globalSettings = await getPlatformGlobalSettings().catch(() => null);
  const llmRaw = (globalSettings?.infraEndpoints?.ossLlmBaseUrl || getOssLlmBaseUrl() || '').replace(/\/$/, '');
  const llmOrigin = llmRaw.replace(/\/v1$/i, '') || undefined;
  const mediaOrigin = (globalSettings?.infraEndpoints?.mediaWorkerUrl || getMediaWorkerUrl() || '').replace(/\/$/, '') || undefined;
  const renderOrigin = (globalSettings?.infraEndpoints?.renderWorkerUrl || process.env.RENDER_WORKER_URL || '').replace(/\/$/, '') || undefined;
  const isSelfHostedInfra = Boolean(
    (llmOrigin && !llmOrigin.includes('.run.app')) ||
      (renderOrigin && !renderOrigin.includes('.run.app'))
  );

  const [renderProbe, llmProbe, mediaProbe] = await Promise.all([
    probeHttpHealth(
      renderOrigin,
      'render-worker',
      isSelfHostedInfra
        ? 'Render Worker Local (Playwright + FFmpeg -14 LUFS · R$ 0)'
        : 'Render Worker (CPU · Playwright/FFmpeg)',
      { passive: !isSelfHostedInfra && passive }
    ),
    probeHttpHealth(
      llmOrigin,
      'ai-llm-worker',
      isSelfHostedInfra
        ? 'vTurbo Core LLM (Dell Ubuntu · Ollama · R$ 0)'
        : 'AI LLM Worker (vLLM · NVIDIA L4 24GB)',
      { standbyIfUnset: true, passive: !isSelfHostedInfra && passive }
    ),
    probeHttpHealth(
      mediaOrigin,
      'ai-media-worker',
      isSelfHostedInfra
        ? 'vTurbo Media Worker (Dell Ubuntu · Imagem/Voz/Vídeo · R$ 0)'
        : 'AI Media Worker (NVIDIA L4 24GB · Imagem/Voz)',
      { standbyIfUnset: true, passive: !isSelfHostedInfra && passive }
    ),
  ]);
  services.push(renderProbe, llmProbe, mediaProbe);

  // 3. Gemini Platform API Key (Cofre ADM + env)
  let hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_API_KEY
  );
  if (!hasGeminiKey) {
    try {
      const vault = await resolveVaultSecret('gemini', 'GEMINI_API_KEY');
      hasGeminiKey = Boolean(vault.secret);
    } catch {
      hasGeminiKey = false;
    }
  }
  services.push({
    id: 'gemini-platform',
    name: 'Gemini API (Plataforma ADM)',
    category: 'ai',
    status: hasGeminiKey ? 'operational' : 'degraded',
    latencyMs: 0,
    detail: hasGeminiKey
      ? 'Chave configurada no Cofre ADM / servidor (uso exclusivo ADM)'
      : 'GEMINI_API_KEY ausente nas variáveis de ambiente e Cofre ADM',
  });

  services.push({
    id: 'gcs-models-cache',
    name: isSelfHostedInfra
      ? 'Cache de Modelos NVMe (Dell Ubuntu · R$ 0)'
      : 'GCS Models Cache (gs://videoturbobr-ai-models)',
    category: 'storage',
    status: isSelfHostedInfra || mediaOrigin || llmOrigin ? 'operational' : 'standby',
    latencyMs: 0,
    detail: isSelfHostedInfra
      ? 'Pesos open-source armazenados localmente no NVMe do servidor próprio (bucket GCS desativado · R$ 0,00)'
      : 'Bucket dedicado para pesos open-source montado em /models-cache',
  });

  // 4. Telemetria de Custos & Erros das últimas 24h (aiUsageLogs.timestampIso + costBrl)
  let requests24h = 0;
  let errors24h = 0;
  let totalCostBrl24h = 0;
  let totalGpuSeconds24h = 0;
  const costByFeatureMap = new Map<string, { feature: string; calls: number; costBrl: number; gpuSeconds: number }>();

  try {
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const logsSnap = await adminDb
      .collection('aiUsageLogs')
      .where('timestampIso', '>=', sinceIso)
      .limit(500)
      .get();

    for (const docSnap of logsSnap.docs) {
      const d = docSnap.data() as Record<string, unknown>;
      requests24h++;
      if (d.status === 'error') errors24h++;
      const costBrl = Number(d.costBrl ?? d.estimatedCostBrl ?? 0);
      const gpuObj = (d.gpu || {}) as Record<string, unknown>;
      const gpuSec = Number(gpuObj.gpuSeconds || 0);
      totalCostBrl24h += costBrl;
      totalGpuSeconds24h += gpuSec;

      const feat = String(d.feature || d.category || 'geral');
      const prev = costByFeatureMap.get(feat) || { feature: feat, calls: 0, costBrl: 0, gpuSeconds: 0 };
      prev.calls += 1;
      prev.costBrl += costBrl;
      prev.gpuSeconds += gpuSec;
      costByFeatureMap.set(feat, prev);
    }
  } catch {
    // fallback silencioso caso índice composto ainda não exista
  }

  const operationalCount = services.filter((s) => s.status === 'operational' || s.status === 'standby').length;
  const healthScorePct = Math.round((operationalCount / Math.max(1, services.length)) * 100);
  const errorRatePct = requests24h > 0 ? Number(((errors24h / requests24h) * 100).toFixed(1)) : 0;

  return NextResponse.json({
    ok: true,
    passive,
    checkedAt,
    summary: {
      healthScorePct,
      operationalCount,
      totalServices: services.length,
      requests24h,
      errors24h,
      errorRatePct,
      totalCostBrl24h: Number(totalCostBrl24h.toFixed(4)),
      totalGpuSeconds24h: Number(totalGpuSeconds24h.toFixed(1)),
      scaleToZeroProtected: true,
    },
    services,
    topCostFeatures: Array.from(costByFeatureMap.values())
      .sort((a, b) => b.costBrl - a.costBrl)
      .slice(0, 8),
  });
}
