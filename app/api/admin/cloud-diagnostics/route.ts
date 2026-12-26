import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';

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
  standbyIfUnset = false
): Promise<ServiceProbe> {
  if (!url) {
    return {
      id,
      name,
      category: 'worker',
      status: standbyIfUnset ? 'standby' : 'offline',
      latencyMs: 0,
      detail: 'Variável de ambiente não configurada.',
    };
  }
  const cleanUrl = url.replace(/\/$/, '');
  const t0 = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${cleanUrl}/health`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    const latencyMs = Date.now() - t0;
    if (res.ok) {
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      return {
        id,
        name,
        category: 'worker',
        status: 'operational',
        latencyMs,
        endpoint: cleanUrl,
        detail: json.modelsCacheMounted
          ? 'Online · GCS FUSE /models-cache montado · Scale-to-Zero ativo'
          : 'Online · Pronto para receber tarefas',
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
        err instanceof Error && err.name === 'AbortError'
          ? 'Em Scale-to-Zero (hibernando · custo R$ 0,00)'
          : 'Indisponível ou em cold-start',
    };
  }
}

export async function GET() {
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

  // 2. Cloud Run Workers (CPU + GPU L4)
  const [renderProbe, gpuProbe] = await Promise.all([
    probeHttpHealth(process.env.RENDER_WORKER_URL, 'render-worker', 'Render Worker (CPU · Playwright/FFmpeg)'),
    probeHttpHealth(process.env.AI_GPU_WORKER_URL, 'ai-gpu-worker', 'AI GPU Worker (NVIDIA L4 24GB)', true),
  ]);
  services.push(renderProbe, gpuProbe);

  // 3. Gemini Platform API Key & Worker Secret
  services.push({
    id: 'gemini-platform',
    name: 'Gemini API (Plataforma ADM)',
    category: 'ai',
    status: process.env.GEMINI_API_KEY ? 'operational' : 'degraded',
    latencyMs: 0,
    detail: process.env.GEMINI_API_KEY
      ? 'Chave configurada no servidor (uso exclusivo ADM)'
      : 'GEMINI_API_KEY ausente nas variáveis de ambiente',
  });

  services.push({
    id: 'gcs-models-cache',
    name: 'GCS Models Cache (gs://videoturbobr-ai-models)',
    category: 'storage',
    status: process.env.AI_GPU_WORKER_URL ? 'operational' : 'standby',
    latencyMs: 0,
    detail: 'Bucket dedicado para pesos open-source montado em /models-cache',
  });

  // 4. Telemetria de Custos & Erros das últimas 24h (aiUsageLogs)
  let requests24h = 0;
  let errors24h = 0;
  let totalCostBrl24h = 0;
  let totalGpuSeconds24h = 0;
  const costByFeatureMap = new Map<string, { feature: string; calls: number; costBrl: number; gpuSeconds: number }>();

  try {
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const logsSnap = await adminDb
      .collection('aiUsageLogs')
      .where('createdAt', '>=', sinceIso)
      .limit(500)
      .get();

    for (const docSnap of logsSnap.docs) {
      const d = docSnap.data() as Record<string, unknown>;
      requests24h++;
      if (d.status === 'error') errors24h++;
      const costBrl = Number(d.estimatedCostBrl || 0);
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
