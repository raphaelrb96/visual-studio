#!/usr/bin/env node
/**
 * Suíte de Verificação & Testes Reais da Etapa 1
 * (VRAM Lock/Eviction, Allowlist, Edge TTS vs XTTS WAV/MP3, Cache Preview, Telemetria OSS, Deploy Hardening)
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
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
    if (Object.prototype.hasOwnProperty.call(extraMocks, r)) {
      return extraMocks[r];
    }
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
        NextRequest: class {},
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
  assert.strictEqual(stack.length, 0, `${filename}: delimitadores não fechados (${stack.join(', ')})`);
}

async function main() {
  let passed = 0;
  const runCheck = async (label, fn) => {
    await fn();
    passed++;
    console.log(`  [PASS] ${label}`);
  };

  console.log('=== Verificação Completa da Etapa 1 ===');

  // 1.1 — ai-gpu-worker/main.py: VRAM Manager, Lock, Eviction e Tokens
  await runCheck('1.1 ai-gpu-worker/main.py possui GpuVramManager, _GPU_LOCK, inference_mode, del tensores e usage', async () => {
    const mainPy = fs.readFileSync(path.join(ROOT, 'workers/ai-gpu-worker/main.py'), 'utf8');
    checkBalancedDelimiters(mainPy, 'workers/ai-gpu-worker/main.py');
    assert.ok(mainPy.includes('class GpuVramManager:'), 'Falta GpuVramManager');
    assert.ok(mainPy.includes('_GPU_LOCK = threading.Lock()'), 'Falta _GPU_LOCK');
    assert.ok(mainPy.includes('def ensure_headroom('), 'Falta ensure_headroom');
    assert.ok(mainPy.includes('def evict_all('), 'Falta evict_all');
    assert.ok(mainPy.includes('torch.inference_mode()'), 'Falta torch.inference_mode()');
    assert.ok(mainPy.includes('del inputs, output_ids'), 'Falta liberação explícita de tensores LLM dentro do lock');
    assert.ok(mainPy.includes('del output'), 'Falta liberação explícita de output de vídeo dentro do lock');
    assert.ok(mainPy.includes('"prompt_tokens": prompt_tokens'), 'Falta usage.prompt_tokens');
    assert.ok(mainPy.includes('"vram": vram_manager.snapshot()'), 'Falta snapshot de VRAM no /health');
  });

  // 1.2 — Allowlist & Remoção de hardcode FLUX
  await runCheck('1.2 Allowlist em main.py + zero hardcode flux-1-schnell/flux-1-dev em orchestrator.ts e v1/media/image', async () => {
    const mainPy = fs.readFileSync(path.join(ROOT, 'workers/ai-gpu-worker/main.py'), 'utf8');
    const orchTs = fs.readFileSync(path.join(ROOT, 'lib/server/microjobs/orchestrator.ts'), 'utf8');
    const imgRouteTs = fs.readFileSync(path.join(ROOT, 'app/api/v1/media/image/route.ts'), 'utf8');

    assert.ok(mainPy.includes('APPROVED_IMAGE_REPOS'), 'Falta APPROVED_IMAGE_REPOS');
    assert.ok(mainPy.includes('APPROVED_VIDEO_REPOS'), 'Falta APPROVED_VIDEO_REPOS');
    assert.ok(mainPy.includes('ALLOW_UNAPPROVED_MODEL_DOWNLOADS'), 'Falta ALLOW_UNAPPROVED_MODEL_DOWNLOADS');
    assert.ok(!orchTs.includes("'flux-1-schnell'"), 'orchestrator.ts ainda possui flux-1-schnell hardcoded');
    assert.ok(orchTs.includes('DEFAULT_OSS_IMAGE_MODEL'), 'orchestrator.ts deve usar DEFAULT_OSS_IMAGE_MODEL');
    assert.ok(!imgRouteTs.includes("'flux-1-dev'"), 'v1/media/image ainda possui flux-1-dev hardcoded');
    assert.ok(imgRouteTs.includes('V1_FAST_IMAGE_MODEL') && imgRouteTs.includes('V1_HD_IMAGE_MODEL'), 'v1/media/image deve usar env vars');
  });

  // 1.3 — Testes executáveis de Storage WAV + /api/v1/media/voice (Edge vs XTTS) + /api/studio/tts/preview cache
  await runCheck('1.3a saveGeneratedMediaToStorage aceita wav e grava contentType audio/wav', async () => {
    const savedCalls = [];
    const { saveGeneratedMediaToStorage } = loadTsWithMocks('lib/server/storage-media-save.ts', {
      '@/app/lib/firebase-admin': {
        adminStorage: {
          bucket: () => ({
            name: 'test-bucket',
            file: (storagePath) => ({
              save: async (buf, opts) => savedCalls.push({ storagePath, buf, opts }),
              makePublic: async () => {},
            }),
          }),
        },
      },
    });
    const res = await saveGeneratedMediaToStorage({
      ownerUid: 'u1',
      brandId: 'b1',
      folder: 'audio',
      extension: 'wav',
      contentType: 'audio/wav',
      dataUrl: 'data:audio/wav;base64,UklGRg==',
    });
    assert.ok(res.storagePath.endsWith('.wav'), 'Path deveria terminar em .wav');
    assert.strictEqual(savedCalls[0].opts.metadata.contentType, 'audio/wav');
  });

  await runCheck('1.3b POST /api/v1/media/voice usa Edge TTS (0s GPU) sem clonagem e XTTS (.wav) com referenceAudioUrl', async () => {
    const telemetryEvents = [];
    const savedFiles = [];
    let edgeCallCount = 0;
    let gpuFetchCount = 0;

    const origFetch = global.fetch;
    const origGpuUrl = process.env.AI_GPU_WORKER_URL;
    process.env.AI_GPU_WORKER_URL = 'http://mock-gpu.local';

    global.fetch = async (url) => {
      gpuFetchCount++;
      assert.ok(String(url).endsWith('/tts/generate'), 'Deveria chamar /tts/generate');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          engine: 'xtts-v2 (Damien Black)',
          audioDataUrl: 'data:audio/wav;base64,UklGRg==',
          gpuSeconds: 2.35,
        }),
      };
    };

    try {
      const voiceRoute = loadTsWithMocks('app/api/v1/media/voice/route.ts', {
        '@/lib/server/edge-tts-resilient': {
          synthesizeEdgeTtsResilient: async (opts) => {
            edgeCallCount++;
            return {
              audioBuffer: Buffer.from('ID3_MOCK_MP3'),
              subtitles: [],
              endpointUsed: 'api.msedgeservices.com',
              voiceUsed: opts?.voice || 'pt-BR-AntonioNeural',
              latencyMs: 120,
              fallbackUsed: false,
            };
          },
        },
        'node-edge-tts': {
          EdgeTTS: class {
            async ttsPromise(_text, outPath) {
              edgeCallCount++;
              fs.writeFileSync(outPath, Buffer.from('ID3_MOCK_MP3'));
            }
          },
        },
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
        '@/lib/admin/feature-flags-server': {
          getPlatformFeatureFlags: async () => ({ enableDirectSignedMediaUpload: false }),
        },
        '@/lib/billing/credits-engine': {
          InsufficientCreditsError: class InsufficientCreditsError extends Error {},
          estimateMediaCreditCost: () => 0.5,
          debitCreditsForJob: async () => ({ deduplicated: false, recurringDebited: 0.5, oneOffDebited: 0, balanceAfter: 9.5 }),
          refundCreditsForJob: async () => ({ refunded: true, deduplicated: false, amount: 0.5 }),
        },
        '@/lib/server/public-api-auth': {
          PublicApiAuthError: class extends Error {},
          requirePublicApiKey: async () => ({ keyId: 'k1', ownerUid: 'user_test', tier: 'pro', scopes: ['*'] }),
        },
        '@/lib/ai-telemetry/logger': {
          recordAiUsage: async (ev) => telemetryEvents.push(ev),
        },
        '@/lib/server/storage-media-save': {
          saveGeneratedMediaToStorage: async (args) => {
            savedFiles.push(args);
            return {
              publicUrl: `https://storage.example/${args.extension}`,
              storagePath: `users/u/audio/file.${args.extension}`,
            };
          },
        },
      });

      // Caso 1: voz padrão (CPU Edge TTS)
      const resCpu = await voiceRoute.POST(
        new Request('http://localhost/api/v1/media/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: 'Olá mundo!', voiceProfile: 'fast' }),
        })
      );
      assert.strictEqual(resCpu.status, 200);
      assert.strictEqual(resCpu.body.gpuSeconds, 0);
      assert.strictEqual(edgeCallCount, 1);
      assert.strictEqual(gpuFetchCount, 0);
      assert.strictEqual(savedFiles[0].extension, 'mp3');
      assert.strictEqual(savedFiles[0].contentType, 'audio/mpeg');
      assert.strictEqual(telemetryEvents[0].model, 'edge-tts');
      assert.strictEqual(telemetryEvents[0].gpu, undefined);

      // Caso 2: clonagem de voz (GPU XTTS-v2 retornando WAV)
      const resGpu = await voiceRoute.POST(
        new Request('http://localhost/api/v1/media/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: 'Olá clone!', referenceAudioUrl: 'https://example.com/ref.wav' }),
        })
      );
      assert.strictEqual(resGpu.status, 200);
      assert.strictEqual(resGpu.body.gpuSeconds, 2.35);
      assert.strictEqual(gpuFetchCount, 1);
      assert.strictEqual(savedFiles[1].extension, 'wav');
      assert.strictEqual(savedFiles[1].contentType, 'audio/wav');
      assert.strictEqual(telemetryEvents[1].gpu.gpuSeconds, 2.35);
    } finally {
      global.fetch = origFetch;
      if (origGpuUrl === undefined) delete process.env.AI_GPU_WORKER_URL;
      else process.env.AI_GPU_WORKER_URL = origGpuUrl;
    }
  });

  await runCheck('1.3c POST /api/studio/tts/preview usa cache LRU na 2a chamada', async () => {
    let edgeCalls = 0;
    const previewRoute = loadTsWithMocks('app/api/studio/tts/preview/route.ts', {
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
      '@/lib/server/edge-tts-resilient': {
        synthesizeEdgeTtsResilient: async (opts) => {
          edgeCalls++;
          return {
            audioBuffer: Buffer.from('ID3_PREVIEW'),
            subtitles: [],
            endpointUsed: 'api.msedgeservices.com',
            voiceUsed: opts?.voice || 'pt-BR-AntonioNeural',
            latencyMs: 95,
            fallbackUsed: false,
          };
        },
      },
      'node-edge-tts': {
        EdgeTTS: class {
          async ttsPromise(_text, outPath) {
            edgeCalls++;
            fs.writeFileSync(outPath, Buffer.from('ID3_PREVIEW'));
          }
        },
      },
    });
    const req1 = new Request('http://localhost/api/studio/tts/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voiceLib: 'edge-tts', voice: 'pt-BR-AntonioNeural' }),
    });
    const r1 = await previewRoute.POST(req1);
    assert.strictEqual(r1.body.ok, true);
    assert.strictEqual(r1.body.cached, undefined);
    assert.strictEqual(edgeCalls, 1);

    const req2 = new Request('http://localhost/api/studio/tts/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voiceLib: 'edge-tts', voice: 'pt-BR-AntonioNeural' }),
    });
    const r2 = await previewRoute.POST(req2);
    assert.strictEqual(r2.body.ok, true);
    assert.strictEqual(r2.body.cached, true);
    assert.strictEqual(edgeCalls, 1, 'Não deveria chamar EdgeTTS novamente no cache hit');
  });

  // 1.4 — Telemetria completa OSS
  await runCheck('1.4 Telemetria OSS completa em types/ai, plans/generate e microjobs/orchestrator', async () => {
    const aiTypes = fs.readFileSync(path.join(ROOT, 'types/ai/index.ts'), 'utf8');
    const plansTs = fs.readFileSync(path.join(ROOT, 'app/api/studio/plans/generate/route.ts'), 'utf8');
    const orchTs = fs.readFileSync(path.join(ROOT, 'lib/server/microjobs/orchestrator.ts'), 'utf8');

    assert.ok(aiTypes.includes("'llm_planning'") && aiTypes.includes("'llm_enrichment'"));
    assert.ok(plansTs.includes('totalGpuSeconds'), 'plans/generate deve acumular totalGpuSeconds');
    assert.ok(plansTs.includes("workerStage: 'llm_planning'"), 'plans/generate deve registrar workerStage llm_planning');
    assert.ok(orchTs.includes("feature: `microjob_${stage}`"), 'orchestrator deve registrar microjob_${stage}');
    assert.ok(orchTs.includes("feature: 'microjob_step_2_tts'"), 'orchestrator deve registrar TTS GPU');
    assert.ok(orchTs.includes("feature: 'microjob_step_5_asset_item'"), 'orchestrator deve registrar ativos GPU');
    assert.ok(orchTs.includes("feature: 'microjob_step_6_slot_image'"), 'orchestrator deve registrar imagem slot GPU');

    const callSites = orchTs.match(/await callMicrojobLlmJson\(\{[\s\S]*?\}\);/g) || [];
    assert.strictEqual(callSites.length, 6, `Esperados 6 call sites de callMicrojobLlmJson, encontrados ${callSites.length}`);
    for (const site of callSites) {
      assert.ok(/\buid\b/.test(site), `Call site sem uid: ${site.slice(0, 80)}`);
    }
  });

  // 1.5 — Hardening deploy_cloud_workers.ps1
  await runCheck('1.5 deploy_cloud_workers.ps1 sem secret hardcoded e bloqueando execução sem WORKER_SHARED_SECRET', async () => {
    const ps1Path = path.join(ROOT, 'scripts/deploy_cloud_workers.ps1');
    const ps1 = fs.readFileSync(ps1Path, 'utf8');
    assert.ok(!ps1.includes('vt_wrk_43b601a4d7d2fe8b4893ccc0e4a882f6'), 'Secret hardcoded ainda presente!');
    assert.ok(ps1.includes('--concurrency'), 'Falta --concurrency');
    assert.ok(ps1.includes('--cpu-boost'), 'Falta --cpu-boost');
    assert.ok(ps1.includes('VRAM_BUDGET_GB=21.5'), 'Falta VRAM_BUDGET_GB=21.5');
    assert.ok(ps1.includes('ALLOW_UNAPPROVED_MODEL_DOWNLOADS=false'), 'Falta ALLOW_UNAPPROVED_MODEL_DOWNLOADS=false');

    const envCopy = { ...process.env };
    delete envCopy.WORKER_SHARED_SECRET;
    const res = spawnSync(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1Path],
      { env: envCopy, encoding: 'utf8' }
    );
    assert.notStrictEqual(res.status, 0, 'Script deveria abortar com exit != 0 sem WORKER_SHARED_SECRET');
  });

  console.log(`\nTEST_STAGE1_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_STAGE1_FAIL:', err);
  process.exit(1);
});
