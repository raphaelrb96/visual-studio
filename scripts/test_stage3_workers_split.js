#!/usr/bin/env node
/**
 * Suíte de Testes da Etapa 3 — Separação ai-llm-worker vs ai-media-worker,
 * Sync GCS, Cold Start, Deploy 3 serviços, Router e /api/admin/health.
 */
const assert = require('assert');
const fs = require('fs');
const http = require('http');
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

function startJsonServer(payload) {
  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function main() {
  let passed = 0;
  const runCheck = async (label, fn) => {
    await fn();
    passed++;
    console.log(`  [PASS] ${label}`);
  };

  console.log('=== Suíte de Testes da Etapa 3 (Workers Split + GCS + Health) ===');

  // 3.1 — ai-media-worker enxuto
  await runCheck('3.1 workers/ai-media-worker sem Qwen/LLM e com VRAM Manager + resolve_local_or_hf + 410 em /llm/generate', async () => {
    const df = fs.readFileSync(path.join(ROOT, 'workers/ai-media-worker/Dockerfile'), 'utf8');
    const py = fs.readFileSync(path.join(ROOT, 'workers/ai-media-worker/main.py'), 'utf8');
    assert.ok(!df.includes('Qwen'), 'Dockerfile do ai-media-worker não deve baixar Qwen');
    checkBalancedDelimiters(py, 'workers/ai-media-worker/main.py');
    assert.ok(py.includes('class GpuVramManager:'), 'Falta GpuVramManager');
    assert.ok(py.includes('_GPU_LOCK = threading.Lock()'), 'Falta _GPU_LOCK');
    assert.ok(py.includes('def resolve_local_or_hf('), 'Falta resolve_local_or_hf');
    assert.ok(!py.includes('_LLM_CACHE'), 'ai-media-worker não deve manter _LLM_CACHE');
    assert.ok(py.includes('status_code=410'), 'Endpoint /llm/generate deve retornar 410');
  });

  // 3.2 — Scripts sync GCS
  await runCheck('3.2 sync_gcs_model_weights (.ps1 e .py) válidos e -DryRun executando com exit 0', async () => {
    const ps1Path = path.join(ROOT, 'scripts/sync_gcs_model_weights.ps1');
    const pyPath = path.join(ROOT, 'scripts/sync_gcs_model_weights.py');
    const pySrc = fs.readFileSync(pyPath, 'utf8');
    checkBalancedDelimiters(pySrc, 'scripts/sync_gcs_model_weights.py');
    assert.ok(pySrc.includes('llm/qwen2.5-7b-instruct-awq'));
    assert.ok(pySrc.includes('image/sdxl-turbo'));
    assert.ok(pySrc.includes('tts/xtts-v2'));

    const res = spawnSync(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1Path, '-DryRun'],
      { encoding: 'utf8' }
    );
    assert.strictEqual(res.status, 0, `DryRun falhou: ${res.stderr}`);
    assert.ok(res.stdout.includes('llm/qwen2.5-7b-instruct-awq/'));
    assert.ok(res.stdout.includes('image/sdxl-turbo/'));
    assert.ok(res.stdout.includes('tts/xtts-v2/'));
    assert.ok(res.stdout.includes('loras/'));
  });

  // 3.3 — Cold start ai-llm-worker
  await runCheck('3.3 workers/ai-llm-worker/start.sh com LF puro, check de config.json, LOAD_FORMAT e PRELOAD_TO_TMPFS', async () => {
    const startSh = fs.readFileSync(path.join(ROOT, 'workers/ai-llm-worker/start.sh'), 'utf8');
    assert.ok(!startSh.includes('\r'), 'start.sh não pode conter CRLF');
    assert.ok(startSh.includes('config.json'), 'Deve validar config.json antes de usar MODEL_LOCAL_PATH');
    assert.ok(startSh.includes('--load-format'), 'Deve suportar --load-format');
    assert.ok(startSh.includes('PRELOAD_TO_TMPFS'), 'Deve suportar PRELOAD_TO_TMPFS');
  });

  // 3.4 — deploy_cloud_workers.ps1 com 3 serviços
  await runCheck('3.4 deploy_cloud_workers.ps1 válido no parser PS1 e configurando os 3 serviços', async () => {
    const ps1Path = path.join(ROOT, 'scripts/deploy_cloud_workers.ps1');
    const ps1 = fs.readFileSync(ps1Path, 'utf8');
    assert.ok(!ps1.includes('vt_wrk_43b601a4d7d2fe8b4893ccc0e4a882f6'), 'Secret hardcoded encontrado');
    assert.ok(ps1.includes('"render-worker"'), 'Falta render-worker');
    assert.ok(ps1.includes('"ai-llm-worker"'), 'Falta ai-llm-worker');
    assert.ok(ps1.includes('"ai-media-worker"'), 'Falta ai-media-worker');
    assert.ok(ps1.includes('readonly=true'), 'ai-llm-worker deve montar GCS FUSE readonly=true');
    assert.ok(ps1.includes('"--concurrency", "16"'), 'ai-llm-worker deve usar concurrency 16');
    assert.ok(ps1.includes('"--concurrency", "2"'), 'ai-media-worker deve usar concurrency 2');

    const parseRes = spawnSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `$e=$null;[System.Management.Automation.Language.Parser]::ParseFile('${ps1Path.replace(/'/g, "''")}',[ref]$null,[ref]$e)|Out-Null;if($e.Count -gt 0){exit 1}`,
      ],
      { encoding: 'utf8' }
    );
    assert.strictEqual(parseRes.status, 0, 'Erro de sintaxe PowerShell em deploy_cloud_workers.ps1');
  });

  // 3.5a — Router priorizando AI_MEDIA_WORKER_URL
  await runCheck('3.5a getMediaWorkerUrl e resolveAiProviderTarget priorizam AI_MEDIA_WORKER_URL', async () => {
    const router = loadTsWithMocks('lib/server/ai-provider-router.ts', {
      '@/app/lib/firebase-admin': { adminDb: {} },
    });
    const prevMedia = process.env.AI_MEDIA_WORKER_URL;
    const prevGpu = process.env.AI_GPU_WORKER_URL;
    const prevLlm = process.env.OSS_LLM_BASE_URL;
    try {
      process.env.AI_MEDIA_WORKER_URL = 'https://media.example.run.app/';
      process.env.AI_GPU_WORKER_URL = 'https://legacy-gpu.example.run.app/';
      process.env.OSS_LLM_BASE_URL = 'https://llm.example.run.app/v1/';
      assert.strictEqual(router.getMediaWorkerUrl(), 'https://media.example.run.app');
      const target = await router.resolveAiProviderTarget({
        profile: 'self_hosted_oss',
        uid: 'u1',
      });
      assert.strictEqual(target.mediaWorkerUrl, 'https://media.example.run.app');
      assert.strictEqual(target.llmBaseUrl, 'https://llm.example.run.app/v1');
      assert.strictEqual(target.hasDedicatedOssLlm, true);
    } finally {
      if (prevMedia === undefined) delete process.env.AI_MEDIA_WORKER_URL;
      else process.env.AI_MEDIA_WORKER_URL = prevMedia;
      if (prevGpu === undefined) delete process.env.AI_GPU_WORKER_URL;
      else process.env.AI_GPU_WORKER_URL = prevGpu;
      if (prevLlm === undefined) delete process.env.OSS_LLM_BASE_URL;
      else process.env.OSS_LLM_BASE_URL = prevLlm;
    }
  });

  // 3.5b — /api/admin/health com 3 workers reais simulados
  await runCheck('3.5b GET /api/admin/health monitora ai-llm-worker, ai-media-worker (com VRAM) e render-worker', async () => {
    const llmSrv = await startJsonServer({ status: 'ok' });
    const mediaSrv = await startJsonServer({
      ok: true,
      worker: 'ai-media-worker',
      vram: { estimatedLoadedGb: 7.5, vramBudgetGb: 21.5, cudaFreeGb: 16.2 },
    });
    const renderSrv = await startJsonServer({ ok: true });

    const prevEnv = {
      OSS_LLM_BASE_URL: process.env.OSS_LLM_BASE_URL,
      AI_MEDIA_WORKER_URL: process.env.AI_MEDIA_WORKER_URL,
      RENDER_WORKER_URL: process.env.RENDER_WORKER_URL,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    };

    try {
      process.env.OSS_LLM_BASE_URL = `${llmSrv.url}/v1`;
      process.env.AI_MEDIA_WORKER_URL = mediaSrv.url;
      process.env.RENDER_WORKER_URL = renderSrv.url;
      process.env.GEMINI_API_KEY = 'dummy-key';

      const healthRoute = loadTsWithMocks('app/api/admin/health/route.ts', {
        '@/app/lib/firebase-admin': {
          adminDb: { collection: () => ({ limit: () => ({ get: async () => ({}) }) }) },
          adminStorage: { bucket: () => ({ name: 'b', exists: async () => [true] }) },
        },
        '@/lib/admin/rbac': {
          AdminAuthError: class AdminAuthError extends Error {
            constructor(msg, status = 401) {
              super(msg);
              this.status = status;
            }
          },
          requireAdmin: async () => ({ uid: 'adm', role: 'superadmin' }),
        },
        '@/lib/admin/integrations-vault': {
          resolveVaultSecret: async () => ({ secret: null, source: 'none' }),
        },
      });

      const res = await healthRoute.GET(new Request('http://localhost/api/admin/health'));
      const checks = res.body.checks;
      const llmCheck = checks.find((c) => c.id === 'ai-llm-worker');
      const mediaCheck = checks.find((c) => c.id === 'ai-media-worker');
      const renderCheck = checks.find((c) => c.id === 'render-worker');

      assert.strictEqual(llmCheck.status, 'operational');
      assert.strictEqual(mediaCheck.status, 'operational');
      assert.ok(mediaCheck.detail.includes('VRAM 7.5/21.5 GB'), `Detail inesperado: ${mediaCheck.detail}`);
      assert.strictEqual(renderCheck.status, 'operational');
    } finally {
      llmSrv.server.close();
      mediaSrv.server.close();
      renderSrv.server.close();
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  console.log(`\nTEST_STAGE3_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_STAGE3_FAIL:', err);
  process.exit(1);
});
