import { NextResponse } from 'next/server';
import { adminDb, adminStorage } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const checks: Array<{
    id: string;
    name: string;
    status: 'operational' | 'degraded' | 'offline';
    latencyMs: number;
    detail: string;
  }> = [];

  // 1. Firestore check
  const fsStart = Date.now();
  try {
    await adminDb.collection('platform_config').limit(1).get();
    checks.push({
      id: 'firestore',
      name: 'Cloud Firestore',
      status: 'operational',
      latencyMs: Date.now() - fsStart,
      detail: 'Leitura e conexão Admin SDK operacionais.',
    });
  } catch (err) {
    checks.push({
      id: 'firestore',
      name: 'Cloud Firestore',
      status: 'offline',
      latencyMs: Date.now() - fsStart,
      detail: err instanceof Error ? err.message : 'Falha ao conectar no Firestore',
    });
  }

  // 2. Firebase Storage check
  const stStart = Date.now();
  try {
    const bucket = adminStorage.bucket();
    const [exists] = await bucket.exists();
    checks.push({
      id: 'storage',
      name: 'Firebase Storage',
      status: exists ? 'operational' : 'degraded',
      latencyMs: Date.now() - stStart,
      detail: exists ? `Bucket ${bucket.name} acessível.` : 'Bucket não encontrado.',
    });
  } catch (err) {
    checks.push({
      id: 'storage',
      name: 'Firebase Storage',
      status: 'offline',
      latencyMs: Date.now() - stStart,
      detail: err instanceof Error ? err.message : 'Falha ao acessar Storage',
    });
  }

  // 3. Gemini API Key check
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY);
  checks.push({
    id: 'gemini',
    name: 'Gemini API',
    status: hasGeminiKey ? 'operational' : 'degraded',
    latencyMs: 1,
    detail: hasGeminiKey
      ? 'Chave de API configurada no ambiente.'
      : 'GEMINI_API_KEY não detectada no env (verifique o Cofre de Integrações).',
  });

  // 4. ai-gpu-worker (Cloud Run GPU L4)
  const gpuUrl = (process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
  if (gpuUrl) {
    const gStart = Date.now();
    try {
      const r = await fetch(`${gpuUrl}/health`, { cache: 'no-store' });
      checks.push({
        id: 'ai-gpu-worker',
        name: 'ai-gpu-worker (NVIDIA L4 · Scale-to-Zero)',
        status: r.ok ? 'operational' : 'degraded',
        latencyMs: Date.now() - gStart,
        detail: r.ok ? `Online em ${gpuUrl}` : `HTTP ${r.status} em ${gpuUrl}`,
      });
    } catch (err) {
      checks.push({
        id: 'ai-gpu-worker',
        name: 'ai-gpu-worker (NVIDIA L4 · Scale-to-Zero)',
        status: 'offline',
        latencyMs: Date.now() - gStart,
        detail: err instanceof Error ? err.message : 'Worker GPU inacessível',
      });
    }
  } else {
    checks.push({
      id: 'ai-gpu-worker',
      name: 'ai-gpu-worker (NVIDIA L4 · Scale-to-Zero)',
      status: 'degraded',
      latencyMs: 0,
      detail: 'AI_GPU_WORKER_URL não configurada (aguardando deploy Cloud Run GPU).',
    });
  }

  // 5. render-worker (Cloud Run CPU-only · Playwright + FFmpeg)
  const renderUrl = (process.env.RENDER_WORKER_URL || '').replace(/\/$/, '');
  if (renderUrl) {
    const rStart = Date.now();
    try {
      const r = await fetch(`${renderUrl}/health`, { cache: 'no-store' });
      checks.push({
        id: 'render-worker',
        name: 'render-worker (CPU-only · HyperFrames + FFmpeg)',
        status: r.ok ? 'operational' : 'degraded',
        latencyMs: Date.now() - rStart,
        detail: r.ok ? `Online em ${renderUrl}` : `HTTP ${r.status} em ${renderUrl}`,
      });
    } catch (err) {
      checks.push({
        id: 'render-worker',
        name: 'render-worker (CPU-only · HyperFrames + FFmpeg)',
        status: 'offline',
        latencyMs: Date.now() - rStart,
        detail: err instanceof Error ? err.message : 'Worker de Render inacessível',
      });
    }
  } else {
    checks.push({
      id: 'render-worker',
      name: 'render-worker (CPU-only · HyperFrames + FFmpeg)',
      status: 'degraded',
      latencyMs: 0,
      detail: 'RENDER_WORKER_URL não configurada (aguardando deploy Cloud Run CPU).',
    });
  }

  // 6. Next.js Runtime
  checks.push({
    id: 'runtime',
    name: 'Next.js Runtime',
    status: 'operational',
    latencyMs: 1,
    detail: `Node ${process.version} · Memória RSS ${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`,
  });

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    checks,
  });
}
