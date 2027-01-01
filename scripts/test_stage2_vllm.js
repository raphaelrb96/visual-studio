#!/usr/bin/env node
/**
 * Suíte de Testes da Etapa 2 — vLLM OpenAI-Compatible, guided_json, Fallback Legado,
 * safeParseJsonObject, Schemas Draft-07 e Dockerfile/start.sh do ai-llm-worker.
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

function startServer(handler) {
  const server = http.createServer(handler);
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

  console.log('=== Suíte de Testes da Etapa 2 (vLLM + guided_json + Cliente Unificado) ===');

  const telemetryCalls = [];
  const ossClient = loadTsWithMocks('lib/server/oss-llm-client.ts', {
    '@google/genai': { GoogleGenAI: class {} },
    '@/lib/server/gemini-interactions': {
      DEFAULT_GEMINI_API_MODEL: 'gemma-4-26b-a4b-it',
      runGeminiInteraction: async () => ({ rawText: '{}', modelUsed: 'gemma-4-26b-a4b-it', usage: { promptTokens: 0, completionTokens: 0, cachedTokens: 0, thinkingTokens: 0, totalTokens: 0 }, latencyMs: 1 }),
    },
    '@/lib/ai-telemetry/logger': {
      recordAiUsage: async (ev) => telemetryCalls.push(ev),
    },
  });
  const schemas = loadTsWithMocks('lib/prompts/schemas/planning-schemas.ts');

  // 2.1 — Dockerfile e start.sh sem CRLF e com flags vLLM obrigatórias
  await runCheck('2.1 workers/ai-llm-worker/Dockerfile e start.sh (LF puro + flags vLLM)', async () => {
    const dockerfile = fs.readFileSync(path.join(ROOT, 'workers/ai-llm-worker/Dockerfile'), 'utf8');
    const startSh = fs.readFileSync(path.join(ROOT, 'workers/ai-llm-worker/start.sh'), 'utf8');
    assert.ok(dockerfile.includes('vllm/vllm-openai'), 'Dockerfile deve usar vllm/vllm-openai');
    assert.ok(!startSh.includes('\r'), 'start.sh não deve conter CRLF (\\r)');
    assert.ok(startSh.includes('--enable-prefix-caching'), 'start.sh deve suportar --enable-prefix-caching');
    assert.ok(startSh.includes('--guided-decoding-backend'), 'start.sh deve suportar --guided-decoding-backend');
    assert.ok(startSh.includes('--enable-lora'), 'start.sh deve suportar --enable-lora');
    assert.ok(
      startSh.includes('VLLM_API_KEY=') && !startSh.includes('--api-key'),
      'start.sh deve autenticar via VLLM_API_KEY (sem --api-key na CLI para não vazar segredo em logs)'
    );
  });

  // 2.2 — Validação de todos os JSON Schemas
  await runCheck('2.2 Todos os schemas em planning-schemas.ts são Draft-07 válidos, sem $ref e sem type[] (xgrammar)', async () => {
    const assertNoArrayType = (node, pathLabel) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach((item, idx) => assertNoArrayType(item, `${pathLabel}[${idx}]`));
        return;
      }
      assert.ok(!Array.isArray(node.type), `${pathLabel}: xgrammar não aceita type como array (use anyOf)`);
      for (const [k, v] of Object.entries(node)) {
        assertNoArrayType(v, `${pathLabel}.${k}`);
      }
    };

    const entries = Object.entries(schemas.GUIDED_JSON_SCHEMAS);
    assert.ok(entries.length >= 7, 'Esperados ao menos 7 schemas');
    for (const [name, schema] of entries) {
      const serialized = JSON.stringify(schema);
      assert.ok(!serialized.includes('$ref'), `${name} não deve usar $ref`);
      assertNoArrayType(schema, name);
      assert.strictEqual(schema.type, 'object', `${name} deve ter type: object`);
      assert.ok(Array.isArray(schema.required), `${name} deve definir required[]`);
      for (const reqKey of schema.required) {
        assert.ok(
          Object.prototype.hasOwnProperty.call(schema.properties, reqKey),
          `${name}: required '${reqKey}' ausente em properties`
        );
      }
    }
  });

  // 2.3 — safeParseJsonObject resiliente
  await runCheck('2.3 safeParseJsonObject lida com fences, trailing commas, ruído e truncamento', async () => {
    assert.deepStrictEqual(
      ossClient.safeParseJsonObject('Aqui está:\n```json\n{"a": 1, "b": [2, 3,],}\n```\nFim.'),
      { a: 1, b: [2, 3] }
    );
    assert.deepStrictEqual(
      ossClient.safeParseJsonObject('{"scenes": [{"order": 1, "title": "Teste"'),
      { scenes: [{ order: 1, title: 'Teste' }] }
    );
  });

  // 2.4 — callUnifiedLlmJson contra Mock vLLM Server (guided_json + cached_tokens + telemetria)
  await runCheck('2.4 callUnifiedLlmJson contra Mock vLLM valida Bearer, json_schema e cachedTokens', async () => {
    const mockVllm = await startServer((req, res) => {
      assert.strictEqual(req.url, '/v1/chat/completions');
      assert.strictEqual(req.headers.authorization, 'Bearer test-secret');
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        const body = JSON.parse(raw);
        assert.strictEqual(body.messages[0].role, 'system');
        assert.strictEqual(body.response_format.type, 'json_schema');
        assert.strictEqual(body.response_format.json_schema.name, 'narration_expand');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            model: 'qwen2.5-7b-instruct',
            choices: [{ message: { content: '{"fullNarration":"Texto expandido validado"}' } }],
            usage: {
              prompt_tokens: 200,
              completion_tokens: 24,
              total_tokens: 224,
              prompt_tokens_details: { cached_tokens: 150 },
            },
          })
        );
      });
    });

    try {
      const result = await ossClient.callUnifiedLlmJson({
        target: {
          profile: 'self_hosted_oss',
          llmKind: 'oss_openai_compat',
          llmBaseUrl: `${mockVllm.url}/v1`,
          llmModel: 'qwen2.5-7b-instruct',
          hasDedicatedOssLlm: true,
          workerSharedSecret: 'test-secret',
        },
        prompt: 'Expanda a narração',
        jsonSchema: schemas.NARRATION_EXPAND_JSON_SCHEMA,
        schemaName: 'narration_expand',
        telemetry: {
          record: true,
          feature: 'test_vllm_call',
          workerStage: 'llm_planning',
          triggeredBy: 'tester',
        },
      });
      assert.strictEqual(result.engineKind, 'vllm_openai');
      assert.strictEqual(result.parsedJson.fullNarration, 'Texto expandido validado');
      assert.strictEqual(result.usage.cachedTokens, 150);
      assert.strictEqual(result.usage.totalTokens, 224);
      assert.ok(result.gpuSeconds > 0);
      assert.strictEqual(telemetryCalls[telemetryCalls.length - 1].tokens.cached, 150);
    } finally {
      mockVllm.server.close();
    }
  });

  // 2.5 — Fallback transparente para /llm/generate legado quando /v1/chat/completions retorna 404
  await runCheck('2.5 Fallback transparente para /llm/generate legado quando /v1/chat/completions retorna 404', async () => {
    const mockLegacy = await startServer((req, res) => {
      if (req.url === '/v1/chat/completions') {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      if (req.url === '/llm/generate') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: true,
            parsedJson: { variations: ['V1', 'V2', 'V3'] },
            usage: { prompt_tokens: 80, completion_tokens: 20, total_tokens: 100 },
            gpuSeconds: 1.42,
          })
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    try {
      const result = await ossClient.callUnifiedLlmJson({
        target: {
          profile: 'self_hosted_oss',
          llmKind: 'oss_openai_compat',
          llmBaseUrl: `${mockLegacy.url}/v1`,
          gpuWorkerUrl: mockLegacy.url,
          llmModel: 'qwen2.5-7b-instruct',
          hasDedicatedOssLlm: false,
          workerSharedSecret: 'test-secret',
        },
        prompt: 'Reescreva gancho',
        jsonSchema: schemas.GRANULAR_REWRITE_JSON_SCHEMA,
        schemaName: 'granular_rewrite',
      });
      assert.strictEqual(result.engineKind, 'legacy_gpu_worker');
      assert.deepStrictEqual(result.parsedJson.variations, ['V1', 'V2', 'V3']);
      assert.strictEqual(result.gpuSeconds, 1.42);
      assert.strictEqual(result.usage.totalTokens, 100);
    } finally {
      mockLegacy.server.close();
    }
  });

  console.log(`\nTEST_STAGE2_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_STAGE2_FAIL:', err);
  process.exit(1);
});
