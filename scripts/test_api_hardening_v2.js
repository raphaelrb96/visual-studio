#!/usr/bin/env node
/**
 * Suíte de Testes — Plan 1 (API Hardening v2, Segurança Multi-Tenant, SSRF,
 * Billing Atômico, Flags Tipadas, Budget Guard e Pós-Validadores Determinísticos).
 */
const assert = require('assert');
const fs = require('fs');
const http = require('http');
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
    if (r === 'next/server') {
      return {
        NextResponse: {
          json: (body, init = {}) => ({
            status: init.status || 200,
            body,
            async json() {
              return body;
            },
          }),
        },
      };
    }
    if (r === 'next/cache') {
      return { revalidatePath: () => {} };
    }
    if (r === 'next/headers') {
      return { cookies: async () => ({ get: () => undefined }) };
    }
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

class MockAdminAuthError extends Error {
  constructor(msg, status = 401) {
    super(msg);
    this.status = status;
  }
}

async function main() {
  let passed = 0;
  const runCheck = async (label, fn) => {
    await fn();
    passed++;
    console.log(`  [PASS] ${label}`);
  };

  console.log('=== Suíte de Testes — Plan 1 (API Hardening v2 & Segurança Multi-Tenant) ===');

  // 1. /api/admin/health e /api/admin/cache exigem RBAC + modo ?passive=1 não acorda GPU
  await runCheck('1. /api/admin/health e /api/admin/cache bloqueiam anônimos (401) e ?passive=1 evita wakeup GPU', async () => {
    let gpuPinged = false;
    const srv = http.createServer((req, res) => {
      gpuPinged = true;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;

    const prevLlm = process.env.OSS_LLM_BASE_URL;
    const prevMedia = process.env.AI_MEDIA_WORKER_URL;
    process.env.OSS_LLM_BASE_URL = `http://127.0.0.1:${port}/v1`;
    process.env.AI_MEDIA_WORKER_URL = `http://127.0.0.1:${port}`;

    let allowAuth = false;
    const rbacMock = {
      AdminAuthError: MockAdminAuthError,
      requireAdmin: async () => {
        if (!allowAuth) throw new MockAdminAuthError('Unauthorized', 401);
        return { uid: 'adm', role: 'superadmin' };
      },
      requireSuperAdmin: async () => {
        if (!allowAuth) throw new MockAdminAuthError('Unauthorized', 401);
        return { uid: 'adm', role: 'superadmin' };
      },
    };
    const fbMock = {
      adminDb: { collection: () => ({ limit: () => ({ get: async () => ({}) }) }) },
      adminStorage: { bucket: () => ({ name: 'b', exists: async () => [true], getFiles: async () => [[]] }) },
    };

    try {
      const healthRoute = loadTsWithMocks('app/api/admin/health/route.ts', {
        '@/app/lib/firebase-admin': fbMock,
        '@/lib/admin/rbac': rbacMock,
      });
      const cacheRoute = loadTsWithMocks('app/api/admin/cache/route.ts', {
        '@/app/lib/firebase-admin': fbMock,
        '@/lib/admin/rbac': rbacMock,
      });

      const hAnon = await healthRoute.GET(new Request('http://localhost/api/admin/health'));
      assert.strictEqual(hAnon.status, 401);
      const cAnonGet = await cacheRoute.GET(new Request('http://localhost/api/admin/cache'));
      assert.strictEqual(cAnonGet.status, 401);
      const cAnonPost = await cacheRoute.POST(new Request('http://localhost/api/admin/cache', { method: 'POST' }));
      assert.strictEqual(cAnonPost.status, 401);

      allowAuth = true;
      const hPassive = await healthRoute.GET(new Request('http://localhost/api/admin/health?passive=1'));
      assert.strictEqual(hPassive.status, 200);
      assert.strictEqual(gpuPinged, false, '?passive=1 não pode acordar workers GPU');
    } finally {
      srv.close();
      if (prevLlm === undefined) delete process.env.OSS_LLM_BASE_URL;
      else process.env.OSS_LLM_BASE_URL = prevLlm;
      if (prevMedia === undefined) delete process.env.AI_MEDIA_WORKER_URL;
      else process.env.AI_MEDIA_WORKER_URL = prevMedia;
    }
  });

  // 2. /api/studio/editor/granular-ai exige autenticação e ignora isAdmin forjado no body
  await runCheck('2. /api/studio/editor/granular-ai rejeita anônimo (401) e ignora isAdmin forjado no body', async () => {
    let capturedIsAdmin = null;
    const fbMock = {
      __esModule: true,
      default: { auth: () => ({ verifyIdToken: async () => { throw new Error('bad'); } }) },
      adminDb: { collection: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }) },
      adminAuth: {},
    };
    const granularAnon = loadTsWithMocks('app/api/studio/editor/granular-ai/route.ts', {
      '@/app/lib/firebase-admin': fbMock,
      '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
    });
    const res401 = await granularAnon.POST(
      new Request('http://localhost/api/studio/editor/granular-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clipId: 'c1', actionId: 'rewrite_hook', isAdmin: true, uid: 'spoofed' }),
      })
    );
    assert.strictEqual(res401.status, 401);

    const granularUser = loadTsWithMocks('app/api/studio/editor/granular-ai/route.ts', {
      '@/app/lib/firebase-admin': fbMock,
      '@/lib/server/verify-auth': {
        verifyStudioRequestAuth: async () => ({ authenticated: true, uid: 'real_user', email: 'u@x.com', isAdmin: false }),
      },
      '@/lib/server/ai-provider-router': {
        resolveAiProviderTarget: async (params) => {
          capturedIsAdmin = params.isAdmin;
          throw new Error('admin check');
        },
      },
      '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
    });
    const resOk = await granularUser.POST(
      new Request('http://localhost/api/studio/editor/granular-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clipId: 'c1', actionId: 'rewrite_hook', isAdmin: true, providerProfile: 'gemini_platform' }),
      })
    );
    assert.strictEqual(resOk.status, 200);
    assert.strictEqual(capturedIsAdmin, false, 'isAdmin do body deve ser ignorado');
  });

  // 3. Isolamento BYOK + Vault em ai-provider-router e cloud-ai-orchestrator
  await runCheck('3. ai-provider-router lê Cofre e cloud-ai-orchestrator isola chave BYOK sem vazar chave da plataforma', async () => {
    const router = loadTsWithMocks('lib/server/ai-provider-router.ts', {
      '@/app/lib/firebase-admin': { adminDb: {} },
      '@/lib/admin/integrations-vault': {
        resolveVaultSecret: async () => ({ secret: 'vault_gemini_key_123', source: 'vault' }),
      },
    });
    const target = await router.resolveAiProviderTarget({ profile: 'gemini_platform', uid: 'adm1', isAdmin: true });
    assert.strictEqual(target.apiKey, 'vault_gemini_key_123');

    const orchSrc = fs.readFileSync(path.join(ROOT, 'lib/server/cloud-ai-orchestrator.ts'), 'utf8');
    assert.ok(orchSrc.includes('params.target?.apiKey'), 'cloud-ai-orchestrator deve propagar target.apiKey para callGeminiJson');
    assert.ok(orchSrc.includes('CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA'), 'cloud-ai-orchestrator deve usar schema com scenes[]');
  });

  // 4. Anti-SSRF (url-safety.ts + workers Python & Node)
  await runCheck('4. Anti-SSRF bloqueia 169.254.169.254, 127.0.0.1, 10.0.0.1 e http://localhost', async () => {
    const urlSafety = loadTsWithMocks('lib/server/url-safety.ts');
    assert.strictEqual(urlSafety.isPrivateIpAddress('169.254.169.254'), true);
    assert.strictEqual(urlSafety.isPrivateIpAddress('127.0.0.1'), true);
    assert.strictEqual(urlSafety.isPrivateIpAddress('10.0.0.5'), true);
    assert.strictEqual(urlSafety.isPrivateIpAddress('192.168.1.10'), true);
    assert.strictEqual(urlSafety.isPrivateIpAddress('8.8.8.8'), false);

    for (const bad of ['http://169.254.169.254/latest/meta-data/', 'https://127.0.0.1/secret', 'https://metadata.google.internal/']) {
      let threw = false;
      try {
        await urlSafety.assertSafePublicUrl(bad);
      } catch {
        threw = true;
      }
      assert.ok(threw, `Deveria bloquear ${bad}`);
    }

    const py = fs.readFileSync(path.join(ROOT, 'workers/ai-media-worker/main.py'), 'utf8');
    const mjs = fs.readFileSync(path.join(ROOT, 'workers/render-worker/server.mjs'), 'utf8');
    assert.ok(py.includes('def assert_safe_public_url(') && py.includes('hmac.compare_digest'));
    assert.ok(mjs.includes('async function assertSafePublicUrl(') && mjs.includes('crypto.timingSafeEqual'));
    assert.ok(py.includes('status_code=503, detail="WORKER_SHARED_SECRET not configured"'));
    assert.ok(mjs.includes("res.writeHead(503)") && mjs.includes("WORKER_SHARED_SECRET not configured"));
  });

  // 5. public-api-auth.ts valida scopes (403) + constant-time worker secret
  await runCheck('5. requirePublicApiKey valida scopes (403 quando ausente) e timingSafeEqual', async () => {
    const authMod = loadTsWithMocks('lib/server/public-api-auth.ts', {
      '@/app/lib/firebase-admin': {
        __esModule: true,
        default: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
        adminDb: {
          collection: () => ({
            where: () => ({
              where: () => ({
                limit: () => ({
                  get: async () => ({
                    empty: false,
                    docs: [
                      {
                        id: 'k_scoped',
                        data: () => ({ ownerUid: 'u1', tier: 'pro', scopes: ['media:image'] }),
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
    const okCtx = await authMod.requirePublicApiKey(
      new Request('http://localhost/api/v1/media/image', { headers: { Authorization: 'Bearer vt_live_abc' } }),
      { requiredScope: 'media:image' }
    );
    assert.strictEqual(okCtx.ownerUid, 'u1');

    let err403 = null;
    try {
      await authMod.requirePublicApiKey(
        new Request('http://localhost/api/v1/videos/generate', { headers: { Authorization: 'Bearer vt_live_abc' } }),
        { requiredScope: 'videos:write' }
      );
    } catch (e) {
      err403 = e;
    }
    assert.ok(err403 && err403.status === 403, 'Deveria retornar 403 para escopo ausente');
  });

  // 6. buildMediaCacheHash isola tenant + outputFormat mantendo retrocompatibilidade
  await runCheck('6. buildMediaCacheHash isola ownerScope e outputFormat sem quebrar assinatura antiga', async () => {
    const orch = loadTsWithMocks('lib/server/orchestration-utils.ts');
    const aPng = orch.buildMediaCacheHash({ kind: 'image', model: 'sdxl-turbo', prompt: 'Desk', ownerScope: 'u1:b1', outputFormat: 'png' });
    const aWebp = orch.buildMediaCacheHash({ kind: 'image', model: 'sdxl-turbo', prompt: 'Desk', ownerScope: 'u1:b1', outputFormat: 'webp' });
    const bWebp = orch.buildMediaCacheHash({ kind: 'image', model: 'sdxl-turbo', prompt: 'Desk', ownerScope: 'u2:b1', outputFormat: 'webp' });
    assert.notStrictEqual(aPng, aWebp);
    assert.notStrictEqual(aWebp, bWebp);
  });

  // 7. Billing fracionário + estorno + bloqueio FLUX em /api/v1/media/image
  await runCheck('7. /api/v1/media/image debita créditos fracionários, estorna em erro 5xx e bloqueia FLUX por flag', async () => {
    let debitedAmount = 0;
    let refunded = false;
    const creditsMock = {
      InsufficientCreditsError: class InsufficientCreditsError extends Error {
        constructor() { super('no credits'); this.status = 402; this.available = 0; }
      },
      estimateMediaCreditCost: ({ model }) => (String(model).includes('flux') ? 0.8 : 0.2),
      debitCreditsForJob: async ({ cost }) => { debitedAmount = cost; return { deduplicated: false, recurringDebited: cost, oneOffDebited: 0, balanceAfter: 9.8 }; },
      refundCreditsForJob: async () => { refunded = true; return { refunded: true, deduplicated: false, amount: debitedAmount }; },
    };

    const srv = http.createServer((req, res) => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ detail: 'gpu crash' }));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;
    const prevMedia = process.env.AI_MEDIA_WORKER_URL;
    const prevHd = process.env.V1_HD_IMAGE_MODEL;
    process.env.AI_MEDIA_WORKER_URL = `http://127.0.0.1:${port}`;
    process.env.V1_HD_IMAGE_MODEL = 'flux-1-dev';

    try {
      const imgRoute = loadTsWithMocks('app/api/v1/media/image/route.ts', {
        '@/app/lib/firebase-admin': {
          adminDb: { collection: () => ({ doc: () => ({ get: async () => ({ exists: false }), set: async () => {} }) }) },
        },
        '@/lib/server/public-api-auth': {
          PublicApiAuthError: class extends Error {},
          requirePublicApiKey: async () => ({ keyId: 'k1', ownerUid: 'u1', tier: 'pro', scopes: ['*'] }),
        },
        '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
        '@/lib/admin/feature-flags-server': {
          getPlatformFeatureFlags: async () => ({ enableDirectSignedMediaUpload: false, enableHeavyFluxImageGpu: false }),
        },
        '@/lib/billing/gpu-budget': { checkGpuBudgetAlert: async () => ({ blockHeavyGpu: false, level: 'normal' }) },
        '@/lib/billing/credits-engine': creditsMock,
        '@/lib/server/storage-media-save': {
          createSignedMediaUploadTarget: async () => null,
          finalizeDirectUploadedMedia: async () => {},
          saveGeneratedMediaToStorage: async () => ({ publicUrl: 'x', storagePath: 'y' }),
        },
      });

      const fluxBlocked = await imgRoute.POST(
        new Request('http://localhost/api/v1/media/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: 'test', quality: 'hd' }),
        })
      );
      assert.strictEqual(fluxBlocked.status, 403);

      const fastFail = await imgRoute.POST(
        new Request('http://localhost/api/v1/media/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: 'test', quality: 'fast' }),
        })
      );
      assert.strictEqual(fastFail.status, 500);
      assert.strictEqual(debitedAmount, 0.2);
      assert.strictEqual(refunded, true);
    } finally {
      srv.close();
      if (prevMedia === undefined) delete process.env.AI_MEDIA_WORKER_URL;
      else process.env.AI_MEDIA_WORKER_URL = prevMedia;
      if (prevHd === undefined) delete process.env.V1_HD_IMAGE_MODEL;
      else process.env.V1_HD_IMAGE_MODEL = prevHd;
    }
  });

  // 8. PATCH /api/admin/flags aceita ossLoraRolloutPct numérico e ossLoraModelName string
  await runCheck('8. PATCH /api/admin/flags suporta ossLoraRolloutPct (0..100) e ossLoraModelName validado', async () => {
    const flagsRoute = loadTsWithMocks('app/api/admin/flags/route.ts', {
      '@/app/lib/firebase-admin': {
        __esModule: true,
        default: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
        adminDb: { doc: () => ({ get: async () => ({ exists: false }) }) },
      },
      '@/lib/admin/rbac': {
        AdminAuthError: MockAdminAuthError,
        requireSuperAdmin: async () => ({ uid: 'adm', role: 'superadmin' }),
      },
      '@/lib/ledger/appendLedgerEntry': { appendLedgerEntry: async () => ({}) },
      '@/lib/admin/feature-flags-server': {
        OFFICIAL_FLAGS_DOC: 'platform_config/feature_flags',
        getPlatformFeatureFlags: async () => ({}),
        invalidateFeatureFlagsCache: () => {},
      },
    });

    const pctOk = await flagsRoute.PATCH(
      new Request('http://localhost/api/admin/flags', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'ossLoraRolloutPct', value: 25 }),
      })
    );
    assert.strictEqual(pctOk.status, 200);
    assert.strictEqual(pctOk.body.value, 25);

    const pctBad = await flagsRoute.PATCH(
      new Request('http://localhost/api/admin/flags', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'ossLoraRolloutPct', value: 150 }),
      })
    );
    assert.strictEqual(pctBad.status, 400);

    const nameOk = await flagsRoute.PATCH(
      new Request('http://localhost/api/admin/flags', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'ossLoraModelName', value: 'vt-planner-v2' }),
      })
    );
    assert.strictEqual(nameOk.status, 200);
  });

  // 9. GPU Budget Guard
  await runCheck('9. classifyGpuBudgetStatus classifica normal, warn_70, warn_90 e exceeded_100', async () => {
    const budget = loadTsWithMocks('lib/billing/gpu-budget.ts', {
      '@/app/lib/firebase-admin': { __esModule: true, default: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } }, adminDb: {} },
      '@/lib/ai-telemetry/logger': { AI_USAGE_LOGS_COLLECTION: 'aiUsageLogs' },
    });
    const cfg = budget.DEFAULT_GPU_BUDGET_CONFIG;
    assert.strictEqual(budget.classifyGpuBudgetStatus({ dailySpendUsd: 2, monthlySpendUsd: 20, config: cfg }).level, 'normal');
    assert.strictEqual(budget.classifyGpuBudgetStatus({ dailySpendUsd: 11, monthlySpendUsd: 50, config: cfg }).level, 'warn_70');
    assert.strictEqual(budget.classifyGpuBudgetStatus({ dailySpendUsd: 5, monthlySpendUsd: 140, config: cfg }).level, 'warn_90');
    const ex = budget.classifyGpuBudgetStatus({ dailySpendUsd: 16, monthlySpendUsd: 140, config: cfg });
    assert.strictEqual(ex.level, 'exceeded_100');
    assert.strictEqual(ex.blockHeavyGpu, true);
  });

  // 10. CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA + pós-validadores
  await runCheck('10. CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA e clampHeadlineText/clampVariationsWords', async () => {
    const schemas = loadTsWithMocks('lib/prompts/schemas/planning-schemas.ts');
    assert.ok(schemas.CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA.properties.scenes);
    assert.ok(schemas.GUIDED_JSON_SCHEMAS.cloud_orchestrator_blueprint);

    const orch = loadTsWithMocks('lib/server/orchestration-utils.ts');
    const clamped = orch.clampHeadlineText('ESTE TÍTULO É EXTREMAMENTE LONGO PARA CABER EM UMA CENA CURTA', 28);
    assert.ok(clamped.length <= 28 && clamped.length >= 10, `Clamped inválido: ${clamped}`);

    const vars = orch.clampVariationsWords(['uma duas três quatro cinco seis sete oito nove dez'], 8);
    assert.strictEqual(vars[0].split(/\s+/).length, 8);
  });

  // 11. /api/admin/cloud-diagnostics exige RBAC, lê timestampIso + costBrl e ?passive=1 protege GPU
  await runCheck('11. /api/admin/cloud-diagnostics bloqueia anônimos (401), lê timestampIso/costBrl e ?passive=1 evita wakeup GPU', async () => {
    let gpuPinged = false;
    const srv = http.createServer((req, res) => {
      gpuPinged = true;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;

    const prevLlm = process.env.OSS_LLM_BASE_URL;
    const prevMedia = process.env.AI_MEDIA_WORKER_URL;
    process.env.OSS_LLM_BASE_URL = `http://127.0.0.1:${port}/v1`;
    process.env.AI_MEDIA_WORKER_URL = `http://127.0.0.1:${port}`;

    let allowAuth = false;
    let queriedField = '';
    const rbacMock = {
      AdminAuthError: MockAdminAuthError,
      requireAdmin: async () => {
        if (!allowAuth) throw new MockAdminAuthError('Unauthorized', 401);
        return { uid: 'adm', role: 'superadmin' };
      },
    };
    const fbMock = {
      adminDb: {
        collection: (name) => {
          if (name === 'aiUsageLogs') {
            return {
              where: (field) => {
                queriedField = field;
                return {
                  limit: () => ({
                    get: async () => ({
                      docs: [
                        {
                          data: () => ({
                            feature: 'api_v1_media_image',
                            status: 'success',
                            costBrl: 0.42,
                            gpu: { gpuSeconds: 1.5 },
                          }),
                        },
                        {
                          data: () => ({
                            feature: 'plans/generate',
                            status: 'error',
                            costBrl: 0.08,
                            gpu: { gpuSeconds: 0.5 },
                          }),
                        },
                      ],
                    }),
                  }),
                };
              },
            };
          }
          return { limit: () => ({ get: async () => ({}) }) };
        },
      },
    };

    try {
      const diagRoute = loadTsWithMocks('app/api/admin/cloud-diagnostics/route.ts', {
        '@/app/lib/firebase-admin': fbMock,
        '@/lib/admin/rbac': rbacMock,
        '@/lib/admin/integrations-vault': {
          resolveVaultSecret: async () => ({ secret: 'vault_key', source: 'vault' }),
        },
      });

      const res401 = await diagRoute.GET(new Request('http://localhost/api/admin/cloud-diagnostics'));
      assert.strictEqual(res401.status, 401);

      allowAuth = true;
      const resPassive = await diagRoute.GET(new Request('http://localhost/api/admin/cloud-diagnostics?passive=1'));
      assert.strictEqual(resPassive.status, 200);
      assert.strictEqual(gpuPinged, false, '?passive=1 não pode pingar GPUs');
      assert.strictEqual(queriedField, 'timestampIso');
      assert.strictEqual(resPassive.body.summary.totalCostBrl24h, 0.5);
      assert.strictEqual(resPassive.body.summary.totalGpuSeconds24h, 2);
      assert.strictEqual(resPassive.body.summary.errors24h, 1);
      assert.ok(resPassive.body.services.some((s) => s.id === 'ai-llm-worker'));
      assert.ok(resPassive.body.services.some((s) => s.id === 'ai-media-worker'));
    } finally {
      srv.close();
      if (prevLlm === undefined) delete process.env.OSS_LLM_BASE_URL;
      else process.env.OSS_LLM_BASE_URL = prevLlm;
      if (prevMedia === undefined) delete process.env.AI_MEDIA_WORKER_URL;
      else process.env.AI_MEDIA_WORKER_URL = prevMedia;
    }
  });

  // 12. workers/ai-media-worker/main.py valida SSRF antes de _GPU_LOCK e usa middleware _ACTIVE_REQUESTS
  await runCheck('12. ai-media-worker/main.py valida URLs antes do _GPU_LOCK, usa middleware _ACTIVE_REQUESTS e default webp', async () => {
    const py = fs.readFileSync(path.join(ROOT, 'workers/ai-media-worker/main.py'), 'utf8');
    const ttsIdx = py.indexOf('def tts_fish(');
    const lockIdx = py.indexOf('with _GPU_LOCK:', ttsIdx);
    const ssrfIdx = py.indexOf('assert_safe_public_url(ref_url', ttsIdx);
    assert.ok(ssrfIdx > ttsIdx && ssrfIdx < lockIdx, 'assert_safe_public_url deve rodar ANTES de _GPU_LOCK em tts_fish');
    assert.ok(py.includes('@app.middleware("http")'));
    assert.ok(py.includes('fmt = (req.outputFormat or "webp")'));
    assert.ok(py.includes('os.remove(tmp_f)'));
  });

  // 13. workers/render-worker/server.mjs sobrevive JSON malformado (400), bloqueia SSRF (400) e rastreia activeJobs
  await runCheck('13. render-worker/server.mjs retorna 400 para JSON malformado/SSRF sem crash e rastreia activeJobs', async () => {
    const { spawn, spawnSync } = require('child_process');
    const syntaxRes = spawnSync('node', ['--check', path.join(ROOT, 'workers/render-worker/server.mjs')], { encoding: 'utf8' });
    assert.strictEqual(syntaxRes.status, 0, syntaxRes.stderr);

    const mjs = fs.readFileSync(path.join(ROOT, 'workers/render-worker/server.mjs'), 'utf8');
    assert.ok(mjs.includes('async function readJsonBody('));
    assert.ok(mjs.includes('activeJobs += 1') && mjs.includes('activeJobs = Math.max(0, activeJobs - 1)'));

    const testPort = 18089 + Math.floor(Math.random() * 500);
    const child = spawn('node', [path.join(ROOT, 'workers/render-worker/server.mjs')], {
      env: { ...process.env, PORT: String(testPort), WORKER_SHARED_SECRET: 'test_sec_123' },
      stdio: 'ignore',
    });
    try {
      let ready = false;
      for (let i = 0; i < 20; i++) {
        try {
          const ping = await fetch(`http://127.0.0.1:${testPort}/health`);
          if (ping.ok) { ready = true; break; }
        } catch {
          // retry until server binds
        }
        await new Promise((r) => setTimeout(r, 150));
      }
      assert.ok(ready, 'render-worker não subiu a tempo para teste');
      const badJsonRes = await fetch(`http://127.0.0.1:${testPort}/render/sync`, {
        method: 'POST',
        headers: { 'x-worker-secret': 'test_sec_123', 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });
      assert.strictEqual(badJsonRes.status, 400);

      const ssrfRes = await fetch(`http://127.0.0.1:${testPort}/render/sync`, {
        method: 'POST',
        headers: { 'x-worker-secret': 'test_sec_123', 'Content-Type': 'application/json' },
        body: JSON.stringify({ narrationAudioUrl: 'http://169.254.169.254/latest/meta-data/' }),
      });
      assert.strictEqual(ssrfRes.status, 400);

      const healthAfter = await fetch(`http://127.0.0.1:${testPort}/health`);
      assert.strictEqual(healthAfter.status, 200);
    } finally {
      child.kill();
    }
  });

  // 14. /api/v1/videos/generate isenta tier internal e estorna se Firestore .add falhar
  await runCheck('14. /api/v1/videos/generate isenta tier internal e estorna crédito se Firestore falhar', async () => {
    let debitCount = 0;
    let refundCount = 0;
    let currentTier = 'internal';
    let shouldFailAdd = false;

    const vidRoute = loadTsWithMocks('app/api/v1/videos/generate/route.ts', {
      '@/app/lib/firebase-admin': {
        __esModule: true,
        default: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
        adminDb: {
          collection: () => ({
            doc: () => ({
              collection: () => ({
                doc: () => ({
                  collection: () => ({
                    add: async () => {
                      if (shouldFailAdd) throw new Error('firestore down');
                      return { id: 'job_123', set: async () => {} };
                    },
                  }),
                }),
              }),
            }),
          }),
        },
      },
      '@/lib/server/public-api-auth': {
        PublicApiAuthError: class extends Error {},
        requirePublicApiKey: async () => ({ keyId: 'k1', ownerUid: 'u1', tier: currentTier, scopes: ['*'] }),
      },
      '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
      '@/lib/billing/credits-engine': {
        InsufficientCreditsError: class InsufficientCreditsError extends Error {},
        debitCreditsForJob: async () => { debitCount++; return { deduplicated: false }; },
        refundCreditsForJob: async () => { refundCount++; return { refunded: true }; },
      },
      '@/lib/server/microjobs/orchestrator': {
        executeMicrojobStep: async () => ({}),
      },
    });

    const rInternal = await vidRoute.POST(
      new Request('http://localhost/api/v1/videos/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'T1', idea: 'I1' }),
      })
    );
    assert.strictEqual(rInternal.status, 202);
    assert.strictEqual(debitCount, 0);

    currentTier = 'pro';
    shouldFailAdd = true;
    const rFail = await vidRoute.POST(
      new Request('http://localhost/api/v1/videos/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'T2', idea: 'I2' }),
      })
    );
    assert.strictEqual(rFail.status, 500);
    assert.strictEqual(debitCount, 1);
    assert.strictEqual(refundCount, 1);
  });

  // 15. refundCreditsForJob sem ruído float + /api/v1/media/voice grava cache e telemetria de hit
  await runCheck('15. refundCreditsForJob evita ruído IEEE-754 e /api/v1/media/voice grava cache Edge TTS', async () => {
    let savedUserFields = null;
    const creditsMod = loadTsWithMocks('lib/billing/credits-engine.ts', {
      '@/app/lib/firebase-admin': {
        __esModule: true,
        default: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
        adminDb: {
          collection: () => ({
            where: () => ({
              limit: () => ({
                get: async () => ({
                  empty: false,
                  docs: [{ data: () => ({ amount: -0.2, metadata: { recurringDebited: 0.2, oneOffDebited: 0 } }) }],
                }),
              }),
            }),
            doc: () => ({ set: async () => {} }),
          }),
        },
      },
      '@/lib/ledger/appendLedgerEntry': {
        DATA_LEDGER_COLLECTION: 'ledger',
        appendLedgerEntry: async (_entry, txFn) => {
          await txFn({
            get: async () => ({ exists: true, data: () => ({ recurringCredits: 9.8, oneOffCredits: 0.1 }) }),
            set: (_ref, payload) => { savedUserFields = payload; },
          });
          return { deduplicated: false, entry: { id: 'led_1' } };
        },
      },
      '@/src/config/plans': { getPlanById: () => null },
    });

    await creditsMod.refundCreditsForJob({ uid: 'u1', jobId: 'j1' });
    assert.strictEqual(savedUserFields.recurringCredits, 10);
    assert.strictEqual(savedUserFields.creditsBalance, 10.1);

    const voiceSrc = fs.readFileSync(path.join(ROOT, 'app/api/v1/media/voice/route.ts'), 'utf8');
    assert.ok(voiceSrc.includes('cache_hit:${specHash.slice(0, 12)}'));
    assert.ok(/model:\s*'edge-tts',\s*ownerUid/.test(voiceSrc), 'ai_media_cache deve gravar model edge-tts e ownerUid');
  });

  // 16. url-safety.ts bloqueia IPv6 com colchetes [::1] e [::ffff:169.254.169.254]
  await runCheck('16. url-safety.ts normaliza colchetes IPv6 e bloqueia [::1] e [::ffff:169.254.169.254]', async () => {
    const urlSafety = loadTsWithMocks('lib/server/url-safety.ts');
    for (const bad of ['https://[::1]/secret', 'https://[::ffff:169.254.169.254]/latest/meta-data/']) {
      let threw = false;
      try {
        await urlSafety.assertSafePublicUrl(bad);
      } catch {
        threw = true;
      }
      assert.ok(threw, `Deveria bloquear ${bad}`);
    }
  });

  // 17. callUnifiedLlmJson faz fallback json_object em 400 do xgrammar e usa timeoutMs >= 240_000
  await runCheck('17. callUnifiedLlmJson faz fallback automático para json_object em HTTP 400 e suporta cold start (timeout >= 240s)', async () => {
    const ossClientSrc = fs.readFileSync(path.join(ROOT, 'lib/server/oss-llm-client.ts'), 'utf8');
    assert.ok(ossClientSrc.includes('timeoutMs = 270_000'));

    const seenFormats = [];
    const srv = http.createServer((req, res) => {
      if (req.url === '/v1/chat/completions' && req.method === 'POST') {
        let raw = '';
        req.on('data', (c) => (raw += c));
        req.on('end', () => {
          const body = JSON.parse(raw || '{}');
          seenFormats.push(body.response_format?.type);
          if (body.response_format?.type === 'json_schema') {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ detail: 'schema rejected' }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              model: 'qwen2.5-7b-instruct',
              choices: [{ message: { content: '{"title":"Ok","idea":"Ok","styleId":"flat-vector","fullNarration":"Teste"}' } }],
              usage: { prompt_tokens: 10, completion_tokens: 12, total_tokens: 22 },
            })
          );
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const port = srv.address().port;

    try {
      const ossMod = loadTsWithMocks('lib/server/oss-llm-client.ts', {
        '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
        '@/lib/admin/feature-flags-server': { getPlatformFeatureFlags: async () => ({}) },
      });
      const res = await ossMod.callUnifiedLlmJson({
        target: {
          profile: 'self_hosted_oss',
          llmKind: 'oss_openai_compat',
          llmBaseUrl: `http://127.0.0.1:${port}/v1`,
          llmModel: 'qwen2.5-7b-instruct',
          hasDedicatedOssLlm: true,
        },
        prompt: 'Gere plano',
        jsonSchema: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] },
      });
      assert.deepStrictEqual(seenFormats, ['json_schema', 'json_object']);
      assert.strictEqual(res.parsedJson.title, 'Ok');
    } finally {
      srv.close();
    }
  });

  console.log(`\nTEST_API_HARDENING_V2_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_API_HARDENING_V2_FAIL:', err);
  process.exit(1);
});
