import { NextResponse } from 'next/server';
import { adminDb, adminStorage } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { resolveVaultSecret } from '@/lib/admin/integrations-vault';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';

export const dynamic = 'force-dynamic';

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

  // 3. Gemini API Key check (Cofre ADM + env)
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
  checks.push({
    id: 'gemini',
    name: 'Gemini API',
    status: hasGeminiKey ? 'operational' : 'degraded',
    latencyMs: 1,
    detail: hasGeminiKey
      ? 'Chave de API configurada no Cofre ADM / ambiente.'
      : 'GEMINI_API_KEY não detectada no env nem no Cofre de Integrações.',
  });

  // 4. ai-llm-worker (Cloud Run GPU L4 · vLLM)
  const llmBaseUrl = (process.env.OSS_LLM_BASE_URL || '').replace(/\/$/, '');
  if (llmBaseUrl && passive) {
    const llmOrigin = llmBaseUrl.replace(/\/v1$/, '');
    checks.push({
      id: 'ai-llm-worker',
      name: 'ai-llm-worker (vLLM · NVIDIA L4 · OpenAI-Compat)',
      status: 'operational',
      latencyMs: 0,
      detail: `Modo passivo ($0 GPU) em ${llmOrigin} — clique em "Executar Diagnóstico" para sondar workers GPU`,
    });
  } else if (llmBaseUrl) {
    const llmOrigin = llmBaseUrl.replace(/\/v1$/, '');
    const lStart = Date.now();
    try {
      const r = await fetch(`${llmOrigin}/health`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      checks.push({
        id: 'ai-llm-worker',
        name: 'ai-llm-worker (vLLM · NVIDIA L4 · OpenAI-Compat)',
        status: r.ok ? 'operational' : 'degraded',
        latencyMs: Date.now() - lStart,
        detail: r.ok ? `Online em ${llmOrigin}` : `HTTP ${r.status} em ${llmOrigin}`,
      });
    } catch (err) {
      checks.push({
        id: 'ai-llm-worker',
        name: 'ai-llm-worker (vLLM · NVIDIA L4 · OpenAI-Compat)',
        status: 'offline',
        latencyMs: Date.now() - lStart,
        detail: err instanceof Error ? err.message : 'Worker LLM inacessível',
      });
    }
  } else {
    checks.push({
      id: 'ai-llm-worker',
      name: 'ai-llm-worker (vLLM · NVIDIA L4 · OpenAI-Compat)',
      status: 'degraded',
      latencyMs: 0,
      detail: 'OSS_LLM_BASE_URL não configurada (fallback ativo para ai-media-worker se disponível).',
    });
  }

  // 5. ai-media-worker (Cloud Run GPU L4 · Imagem/Voz/Vídeo)
  const mediaUrl = getMediaWorkerUrl();
  if (mediaUrl && passive) {
    checks.push({
      id: 'ai-media-worker',
      name: 'ai-media-worker (NVIDIA L4 · Imagem/Voz/Vídeo)',
      status: 'operational',
      latencyMs: 0,
      detail: `Modo passivo ($0 GPU) em ${mediaUrl} — clique em "Executar Diagnóstico" para sondar workers GPU`,
    });
  } else if (mediaUrl) {
    const gStart = Date.now();
    try {
      const r = await fetch(`${mediaUrl}/health`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      let detail = r.ok ? `Online em ${mediaUrl}` : `HTTP ${r.status} em ${mediaUrl}`;
      if (r.ok) {
        const healthJson = (await r.json().catch(() => null)) as {
          worker?: string;
          vram?: { estimatedLoadedGb?: number; vramBudgetGb?: number; cudaFreeGb?: number | null };
        } | null;
        if (healthJson) {
          const workerLabel = healthJson.worker ? ` (${healthJson.worker})` : '';
          const vramPart =
            healthJson.vram &&
            typeof healthJson.vram.estimatedLoadedGb === 'number' &&
            typeof healthJson.vram.vramBudgetGb === 'number'
              ? ` · VRAM ${healthJson.vram.estimatedLoadedGb}/${healthJson.vram.vramBudgetGb} GB`
              : '';
          detail = `Online em ${mediaUrl}${workerLabel}${vramPart}`;
        }
      }
      checks.push({
        id: 'ai-media-worker',
        name: 'ai-media-worker (NVIDIA L4 · Imagem/Voz/Vídeo)',
        status: r.ok ? 'operational' : 'degraded',
        latencyMs: Date.now() - gStart,
        detail,
      });
    } catch (err) {
      checks.push({
        id: 'ai-media-worker',
        name: 'ai-media-worker (NVIDIA L4 · Imagem/Voz/Vídeo)',
        status: 'offline',
        latencyMs: Date.now() - gStart,
        detail: err instanceof Error ? err.message : 'Worker de mídia GPU inacessível',
      });
    }
  } else {
    checks.push({
      id: 'ai-media-worker',
      name: 'ai-media-worker (NVIDIA L4 · Imagem/Voz/Vídeo)',
      status: 'degraded',
      latencyMs: 0,
      detail: 'AI_MEDIA_WORKER_URL / AI_GPU_WORKER_URL não configurada (aguardando deploy Cloud Run GPU).',
    });
  }

  // 5. render-worker (Cloud Run CPU-only · Playwright + FFmpeg)
  const renderUrl = (process.env.RENDER_WORKER_URL || '').replace(/\/$/, '');
  if (renderUrl) {
    const rStart = Date.now();
    try {
      const r = await fetch(`${renderUrl}/health`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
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
