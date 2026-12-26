#!/usr/bin/env node
/**
 * Suíte de Testes da Etapa 6 — Observabilidade FinOps, Cobertura 100% Telemetria,
 * KPIs GPU/Cache/Vídeo, Rate Limiting 429 e Runbook GCP.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('../node_modules/typescript');

const ROOT = path.resolve(__dirname, '..');

function loadTsWithMocks(relPath, extraMocks = {}) {
  const abs = path.resolve(ROOT, relPath);
  const src = fs.readFileSync(abs, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const customReq = (r) => {
    if (Object.prototype.hasOwnProperty.call(extraMocks, r)) return extraMocks[r];
    let base = null;
    if (r.startsWith('.')) base = path.resolve(path.dirname(abs), r);
    else if (r.startsWith('@/')) base = path.resolve(ROOT, r.slice(2));
    if (base) {
      for (const c of [base + '.ts', path.join(base, 'index.ts'), base + '.js', base]) {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) {
          return c.endsWith('.ts') ? loadTsWithMocks(path.relative(ROOT, c), extraMocks) : require(c);
        }
      }
    }
    return require(r);
  };

  new Function('exports', 'require', 'module', out)(mod.exports, customReq, mod);
  return mod.exports;
}

async function main() {
  let passed = 0;
  const runCheck = async (label, fn) => {
    await fn();
    passed++;
    console.log(`  [PASS] ${label}`);
  };

  console.log('=== Suíte de Testes da Etapa 6 (FinOps + Telemetria 100% + Rate Limit 429) ===');

  // 6.1 — pricing.ts com concurrencyFactor
  await runCheck('6.1 calculateAiCostUsd amortiza custo por concurrencyFactor e estima baseline FP16', async () => {
    const pricing = loadTsWithMocks('lib/ai-telemetry/pricing.ts');
    const c1 = pricing.calculateAiCostUsd({
      mode: 'standard',
      tokens: { input: 0, output: 0, thinking: 0, cached: 0, total: 0 },
      gpu: { gpuModel: 'nvidia-l4', gpuSeconds: 10 },
    });
    const c4 = pricing.calculateAiCostUsd({
      mode: 'standard',
      tokens: { input: 0, output: 0, thinking: 0, cached: 0, total: 0 },
      gpu: { gpuModel: 'nvidia-l4', gpuSeconds: 10, concurrencyFactor: 4 },
    });
    assert.strictEqual(c1, 0.00222);
    assert.strictEqual(c4, 0.000555);
    assert.ok(pricing.estimateBaselineFp16CostUsd({ gpuSeconds: 10 }) > c1);
  });

  // 6.2 — Cobertura 100% de telemetria
  await runCheck('6.2 Todas as rotas de IA auditadas registram recordAiUsage + workerService', async () => {
    const stepRoute = fs.readFileSync(path.join(ROOT, 'app/api/studio/cloud-ai/step/route.ts'), 'utf8');
    const lipRoute = fs.readFileSync(path.join(ROOT, 'app/api/v1/media/lipsync/route.ts'), 'utf8');
    const faceRoute = fs.readFileSync(path.join(ROOT, 'app/api/v1/media/faceswap/route.ts'), 'utf8');
    const ossClient = fs.readFileSync(path.join(ROOT, 'lib/server/oss-llm-client.ts'), 'utf8');
    const imgRoute = fs.readFileSync(path.join(ROOT, 'app/api/v1/media/image/route.ts'), 'utf8');

    assert.ok(stepRoute.includes('recordAiUsage('), 'cloud-ai/step deve chamar recordAiUsage');
    assert.ok(lipRoute.includes("workerService: 'ai-media-worker'") && lipRoute.includes("status: 'error'"));
    assert.ok(faceRoute.includes("workerService: 'ai-media-worker'") && faceRoute.includes("status: 'error'"));
    assert.ok(ossClient.includes('prefixCachedTokens') && ossClient.includes('workerService'));
    assert.ok(imgRoute.includes('cacheHit: true') && imgRoute.includes('cacheHit: false'));
  });

  // 6.3 — computeAiAnalytics FinOps
  await runCheck('6.3 computeAiAnalytics calcula KPIs FinOps (worker, cacheHit, prefixCache, custo/vídeo)', async () => {
    const queries = loadTsWithMocks('lib/ai-telemetry/queries.ts');
    const logs = [
      {
        timestampIso: '2026-12-25T10:00:00Z',
        provider: 'self_hosted_oss',
        model: 'qwen2.5-7b-instruct',
        category: 'video',
        feature: 'plans/generate',
        mode: 'standard',
        status: 'success',
        latencyMs: 1200,
        tokens: { input: 600, output: 200, thinking: 0, cached: 300, total: 800 },
        gpu: {
          gpuModel: 'nvidia-l4',
          gpuSeconds: 4.0,
          concurrencyFactor: 2,
          workerStage: 'llm_planning',
          workerService: 'ai-llm-worker',
          prefixCachedTokens: 300,
        },
        costUsd: 0.000444,
        exchangeRateBrl: 5.85,
        costBrl: 0.0026,
        inputSummary: 'p1',
        outputSummary: 'ok',
      },
      {
        timestampIso: '2026-12-25T10:01:00Z',
        provider: 'self_hosted_oss',
        model: 'sdxl-turbo',
        category: 'image',
        feature: 'api_v1_media_image',
        mode: 'standard',
        status: 'success',
        latencyMs: 1500,
        tokens: { input: 0, output: 0, thinking: 0, cached: 0, total: 0 },
        gpu: {
          gpuModel: 'nvidia-l4',
          gpuSeconds: 1.5,
          workerStage: 'generating_assets',
          workerService: 'ai-media-worker',
          cacheHit: false,
        },
        costUsd: 0.000333,
        exchangeRateBrl: 5.85,
        costBrl: 0.0019,
        inputSummary: 'img1',
        outputSummary: 'ok',
      },
      {
        timestampIso: '2026-12-25T10:02:00Z',
        provider: 'self_hosted_oss',
        model: 'sdxl-turbo',
        category: 'image',
        feature: 'api_v1_media_image',
        mode: 'standard',
        status: 'success',
        latencyMs: 30,
        tokens: { input: 0, output: 0, thinking: 0, cached: 0, total: 0 },
        gpu: {
          gpuModel: 'nvidia-l4',
          gpuSeconds: 0,
          workerStage: 'generating_assets',
          workerService: 'ai-media-worker',
          cacheHit: true,
        },
        costUsd: 0,
        exchangeRateBrl: 5.85,
        costBrl: 0,
        inputSummary: 'img1',
        outputSummary: 'cache_hit:abc',
      },
    ];

    const res = queries.computeAiAnalytics(logs);
    assert.strictEqual(res.finops.mediaCacheHits, 1);
    assert.strictEqual(res.finops.mediaCacheRequests, 2);
    assert.strictEqual(res.finops.mediaCacheHitRatePct, 50);
    assert.strictEqual(res.finops.totalPromptTokens, 600);
    assert.strictEqual(res.finops.totalPrefixCachedTokens, 300);
    assert.strictEqual(res.finops.prefixCacheHitRatePct, 50);
    assert.ok(res.finops.byWorkerService['ai-llm-worker']);
    assert.ok(res.finops.byWorkerService['ai-media-worker']);
    assert.ok(res.finops.effectiveGpuSeconds < res.finops.totalGpuSeconds);
    assert.strictEqual(res.finops.videoJobsCount, 1);
    assert.ok(res.finops.avgCostPerVideoUsd > 0);
  });

  // 6.4 — Rate Limit 429 & Runbook FinOps
  await runCheck('6.4 Rate limiting por API key (HTTP 429) e docs/FINOPS_GPU_RUNBOOK.md', async () => {
    const authMod = loadTsWithMocks('lib/server/public-api-auth.ts', {
      '@/app/lib/firebase-admin': {
        adminDb: {
          collection: () => ({
            where: () => ({
              where: () => ({
                limit: () => ({
                  get: async () => ({
                    empty: false,
                    docs: [
                      {
                        id: 'key_rl_test',
                        data: () => ({
                          ownerUid: 'u1',
                          tier: 'pro',
                          rateLimitPerMinute: 2,
                          scopes: ['*'],
                        }),
                      },
                    ],
                  }),
                }),
              }),
            }),
          }),
        },
      },
    });

    authMod.resetApiKeyRateLimits();
    const r1 = authMod.checkApiKeyRateLimit('k_unit', 'pro', 3);
    const r2 = authMod.checkApiKeyRateLimit('k_unit', 'pro', 3);
    const r3 = authMod.checkApiKeyRateLimit('k_unit', 'pro', 3);
    const r4 = authMod.checkApiKeyRateLimit('k_unit', 'pro', 3);
    assert.strictEqual(r1.allowed, true);
    assert.strictEqual(r2.allowed, true);
    assert.strictEqual(r3.allowed, true);
    assert.strictEqual(r4.allowed, false);
    assert.strictEqual(r4.remaining, 0);

    const makeReq = () =>
      new Request('http://localhost/api/v1/media/image', {
        headers: { Authorization: 'Bearer vt_live_test_123' },
      });
    await authMod.requirePublicApiKey(makeReq());
    await authMod.requirePublicApiKey(makeReq());
    let caught429 = null;
    try {
      await authMod.requirePublicApiKey(makeReq());
    } catch (err) {
      caught429 = err;
    }
    assert.ok(caught429 && caught429.status === 429, 'Deveria lançar PublicApiAuthError 429 na 3a chamada');

    const runbook = fs.readFileSync(path.join(ROOT, 'docs/FINOPS_GPU_RUNBOOK.md'), 'utf8');
    assert.ok(runbook.includes('gcloud billing budgets create'));
    assert.ok(runbook.includes('ai-llm-worker') && runbook.includes('ai-media-worker'));
  });

  console.log(`\nTEST_STAGE6_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_STAGE6_FAIL:', err);
  process.exit(1);
});
