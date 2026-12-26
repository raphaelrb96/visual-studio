#!/usr/bin/env node
/**
 * Suíte de Testes da Etapa 5 — Otimizações CUDA/WebP, Cache XTTS-v2,
 * Upload Direto Signed URL (sem Base64), Feature Flags e Custos Proporcionais.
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

function checkBalancedDelimiters(source, filename) {
  const stack = [];
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const closers = new Set([')', ']', '}']);
  let inSingle = false;
  let inDouble = false;
  let inComment = false;
  let escape = false;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inComment) {
      if (ch === '\n') inComment = false;
      continue;
    }
    if (escape) {
      escape = false;
      continue;
    }
    if (inSingle) {
      if (ch === '\\') escape = true;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') escape = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === '#') {
      inComment = true;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (pairs[ch]) stack.push(pairs[ch]);
    else if (closers.has(ch)) {
      const expected = stack.pop();
      assert.strictEqual(ch, expected, `${filename}: delimitador desbalanceado '${ch}' na posição ${i}`);
    }
  }
  assert.strictEqual(stack.length, 0, `${filename}: delimitadores não fechados`);
}

async function main() {
  let passed = 0;
  const runCheck = async (label, fn) => {
    await fn();
    passed++;
    console.log(`  [PASS] ${label}`);
  };

  console.log('=== Suíte de Testes da Etapa 5 (Mídia CUDA/WebP + Signed URL + Flags) ===');

  // 5.1 & 5.2 — ai-media-worker/main.py
  await runCheck('5.1 & 5.2 ai-media-worker/main.py com TF32, VAE slicing, AttnProcessor2_0, WebP/JPEG, XTTS latents cache e upload_bytes_to_signed_url', async () => {
    const py = fs.readFileSync(path.join(ROOT, 'workers/ai-media-worker/main.py'), 'utf8');
    checkBalancedDelimiters(py, 'workers/ai-media-worker/main.py');
    assert.ok(py.includes('configure_cuda_optimizations'));
    assert.ok(py.includes('allow_tf32 = True'));
    assert.ok(py.includes('enable_vae_slicing'));
    assert.ok(py.includes('AttnProcessor2_0'));
    assert.ok(py.includes('format="WEBP"'));
    assert.ok(py.includes('_XTTS_SPEAKER_LATENTS_CACHE'));
    assert.ok(py.includes('get_conditioning_latents'));
    assert.ok(py.includes('upload_bytes_to_signed_url'));
    assert.ok(py.includes('"uploadedDirect": True'));
  });

  // 5.3a — storage-media-save.ts createSignedMediaUploadTarget
  await runCheck('5.3a createSignedMediaUploadTarget gera signedUrl e faz fallback null em erro', async () => {
    const storageOk = loadTsWithMocks('lib/server/storage-media-save.ts', {
      '@/app/lib/firebase-admin': {
        adminStorage: {
          bucket: () => ({
            name: 'vt-bucket',
            file: () => ({
              getSignedUrl: async () => ['https://signed.example/put-target'],
              makePublic: async () => {},
            }),
          }),
        },
      },
    });
    const target = await storageOk.createSignedMediaUploadTarget({
      ownerUid: 'u1',
      brandId: 'b1',
      folder: 'images',
      extension: 'webp',
      contentType: 'image/webp',
    });
    assert.ok(target && target.signedUrl === 'https://signed.example/put-target');
    assert.ok(target.storagePath.endsWith('.webp'));
    assert.ok(target.publicUrl.includes('vt-bucket'));

    const storageFail = loadTsWithMocks('lib/server/storage-media-save.ts', {
      '@/app/lib/firebase-admin': {
        adminStorage: {
          bucket: () => ({
            name: 'vt-bucket',
            file: () => ({
              getSignedUrl: async () => {
                throw new Error('no credentials');
              },
            }),
          }),
        },
      },
    });
    const nullTarget = await storageFail.createSignedMediaUploadTarget({
      ownerUid: 'u1',
      folder: 'images',
      extension: 'png',
      contentType: 'image/png',
    });
    assert.strictEqual(nullTarget, null);
  });

  // 5.3b — Upload Direto via Signed URL end-to-end + fallback Base64
  await runCheck('5.3b POST /api/v1/media/image usa Signed URL (PUT direto) e faz fallback Base64 quando necessário', async () => {
    let putBytesReceived = 0;
    let workerMode = 'direct';

    const server = http.createServer((req, res) => {
      if (req.url === '/gcs-upload' && req.method === 'PUT') {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          putBytesReceived = Buffer.concat(chunks).length;
          res.writeHead(200);
          res.end('OK');
        });
        return;
      }
      if (req.url === '/image/generate' && req.method === 'POST') {
        let raw = '';
        req.on('data', (c) => (raw += c));
        req.on('end', async () => {
          const body = JSON.parse(raw);
          if (workerMode === 'direct') {
            assert.ok(body.uploadSignedUrl, 'Worker deveria receber uploadSignedUrl');
            assert.strictEqual(body.outputFormat, 'webp');
            const payloadBytes = Buffer.from('MOCK_WEBP_BYTES_123456');
            await fetch(body.uploadSignedUrl, {
              method: 'PUT',
              headers: { 'Content-Type': body.uploadContentType },
              body: payloadBytes,
            });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: true,
                uploadedDirect: true,
                bytes: payloadBytes.length,
                gpuSeconds: 1.15,
              })
            );
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: true,
                imageDataUrl: 'data:image/png;base64,AAAA',
                gpuSeconds: 1.4,
              })
            );
          }
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const prevMediaUrl = process.env.AI_MEDIA_WORKER_URL;
    process.env.AI_MEDIA_WORKER_URL = `http://127.0.0.1:${port}`;

    let saveBase64Calls = 0;
    let finalizeCalls = 0;

    try {
      const imgRoute = loadTsWithMocks('app/api/v1/media/image/route.ts', {
        '@/app/lib/firebase-admin': {
          adminDb: {
            collection: () => ({
              doc: () => ({
                get: async () => ({ exists: false }),
                set: async () => {},
              }),
            }),
          },
        },
        '@/lib/server/public-api-auth': {
          PublicApiAuthError: class extends Error {},
          requirePublicApiKey: async () => ({ keyId: 'k1', ownerUid: 'u1', tier: 'pro', scopes: ['*'] }),
        },
        '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
        '@/lib/admin/feature-flags-server': {
          getPlatformFeatureFlags: async () => ({
            enableDirectSignedMediaUpload: true,
            enableHeavyFluxImageGpu: false,
          }),
        },
        '@/lib/billing/gpu-budget': {
          checkGpuBudgetAlert: async () => ({ blockHeavyGpu: false, level: 'normal' }),
        },
        '@/lib/billing/credits-engine': {
          InsufficientCreditsError: class InsufficientCreditsError extends Error {},
          estimateMediaCreditCost: () => 0.2,
          debitCreditsForJob: async () => ({ deduplicated: false, recurringDebited: 0.2, oneOffDebited: 0, balanceAfter: 9.8 }),
          refundCreditsForJob: async () => ({ refunded: true, deduplicated: false, amount: 0.2 }),
        },
        '@/lib/server/storage-media-save': {
          createSignedMediaUploadTarget: async ({ extension }) => ({
            signedUrl: `http://127.0.0.1:${port}/gcs-upload`,
            publicUrl: `https://storage.example/img.${extension}`,
            storagePath: `users/u1/images/img.${extension}`,
          }),
          finalizeDirectUploadedMedia: async () => {
            finalizeCalls++;
          },
          saveGeneratedMediaToStorage: async () => {
            saveBase64Calls++;
            return {
              publicUrl: 'https://storage.example/fallback.png',
              storagePath: 'users/u1/images/fallback.png',
            };
          },
        },
      });

      // Modo direto
      const rDirect = await imgRoute.POST(
        new Request('http://localhost/api/v1/media/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: 'Studio portrait', format: 'webp' }),
        })
      );
      assert.strictEqual(rDirect.status, 200);
      assert.strictEqual(rDirect.body.uploadedDirect, true);
      assert.strictEqual(rDirect.body.gpuSeconds, 1.15);
      assert.ok(putBytesReceived > 0, 'Upload PUT direto não recebeu bytes');
      assert.strictEqual(finalizeCalls, 1);
      assert.strictEqual(saveBase64Calls, 0);

      // Modo fallback Base64
      workerMode = 'base64';
      const rFallback = await imgRoute.POST(
        new Request('http://localhost/api/v1/media/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: 'Studio portrait 2', bypassCache: true }),
        })
      );
      assert.strictEqual(rFallback.status, 200);
      assert.strictEqual(rFallback.body.uploadedDirect, undefined);
      assert.strictEqual(saveBase64Calls, 1);
    } finally {
      server.close();
      if (prevMediaUrl === undefined) delete process.env.AI_MEDIA_WORKER_URL;
      else process.env.AI_MEDIA_WORKER_URL = prevMediaUrl;
    }
  });

  // 5.4 — Feature Flags & Tabela de Créditos Proporcional
  await runCheck('5.4 Feature Flags de proteção de custo e estimateMediaCreditCost', async () => {
    const flagsMod = loadTsWithMocks('lib/admin/feature-flags-server.ts', {
      '@/app/lib/firebase-admin': { adminDb: {} },
    });
    assert.strictEqual(flagsMod.DEFAULT_PLATFORM_FEATURE_FLAGS.enableGenerativeVideoGpu, false);
    assert.strictEqual(flagsMod.DEFAULT_PLATFORM_FEATURE_FLAGS.enableHeavyFluxImageGpu, false);
    assert.strictEqual(flagsMod.DEFAULT_PLATFORM_FEATURE_FLAGS.enableDirectSignedMediaUpload, true);
    assert.strictEqual(flagsMod.DEFAULT_PLATFORM_FEATURE_FLAGS.enableOssLoraRollout, false);

    const creditsMod = loadTsWithMocks('lib/billing/credits-engine.ts', {
      '@/app/lib/firebase-admin': { __esModule: true, default: {}, adminDb: {} },
      '@/lib/ledger/appendLedgerEntry': { appendLedgerEntry: async () => ({}), DATA_LEDGER_COLLECTION: 'ledger' },
      '@/src/config/plans': { getPlanById: () => null },
    });
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'voice_edge' }), 0);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'image', model: 'sdxl-turbo' }), 0.2);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'image', model: 'flux-1-dev' }), 0.8);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'voice_clone' }), 0.5);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'full_video' }), 1);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'lipsync' }), 2);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'faceswap' }), 2);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'video_ai', durationSec: 4 }), 3);
    assert.strictEqual(creditsMod.estimateMediaCreditCost({ kind: 'video_ai', durationSec: 8 }), 6);
  });

  console.log(`\nTEST_STAGE5_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_STAGE5_FAIL:', err);
  process.exit(1);
});
