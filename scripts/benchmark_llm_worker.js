#!/usr/bin/env node
/**
 * Benchmark de throughput, latência, JSON Schema e Prefix Caching para ai-llm-worker (vLLM) / legado.
 *
 * Exemplos:
 *   node scripts/benchmark_llm_worker.js --dry-run
 *   node scripts/benchmark_llm_worker.js --url https://ai-llm-worker-xxx.a.run.app/v1 --secret $env:WORKER_SHARED_SECRET --concurrency 1,4,8
 */
const http = require('http');

const L4_USD_PER_SEC = 0.000222;

function parseArgs(argv) {
  const args = {
    url: process.env.OSS_LLM_BASE_URL || '',
    secret: process.env.WORKER_SHARED_SECRET || '',
    mode: 'vllm',
    model: process.env.OSS_LLM_MODEL || 'qwen2.5-7b-instruct',
    concurrency: [1, 4, 8],
    dryRun: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--url' && argv[i + 1]) args.url = argv[++i].replace(/\/$/, '');
    else if (a === '--secret' && argv[i + 1]) args.secret = argv[++i];
    else if (a === '--mode' && argv[i + 1]) args.mode = argv[++i];
    else if (a === '--model' && argv[i + 1]) args.model = argv[++i];
    else if (a === '--concurrency' && argv[i + 1]) {
      args.concurrency = argv[++i]
        .split(',')
        .map((n) => Math.max(1, parseInt(n.trim(), 10) || 1));
    }
  }
  return args;
}

const SAMPLE_SCHEMA = {
  type: 'object',
  properties: {
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          order: { type: 'integer' },
          title: { type: 'string' },
          act: { type: 'string', enum: ['hook', 'tension', 'demo', 'proof', 'climax', 'cta'] },
          effectId: { type: 'string' },
          spoken: { type: 'string' },
          onScreenText: { type: 'string' },
          visualIntent: { type: 'string' },
        },
        required: ['order', 'title', 'act', 'effectId', 'spoken', 'onScreenText', 'visualIntent'],
      },
    },
  },
  required: ['scenes'],
};

const SYSTEM_PREFIX =
  'Você é o Diretor de Cenas do Visual Studio. Catálogo compacto: cover-star, spotlight, kinetic-kpi, split-compare. Responda apenas JSON válido.';

function startMockVllmServer() {
  let requestCounter = 0;
  const server = http.createServer((req, res) => {
    if (req.url === '/v1/chat/completions' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        requestCounter++;
        const isWarm = requestCounter > 1;
        const delayMs = isWarm ? 35 : 65;
        setTimeout(() => {
          const payload = {
            id: `chatcmpl-dry-${requestCounter}`,
            model: 'qwen2.5-7b-instruct',
            choices: [
              {
                index: 0,
                message: {
                  role: 'assistant',
                  content: JSON.stringify({
                    scenes: [
                      {
                        order: 1,
                        title: 'Gancho Inicial',
                        act: 'hook',
                        effectId: 'cover-star',
                        spoken: 'Você ainda perde horas editando vídeos manualmente?',
                        onScreenText: 'CHEGA DE EDITAR',
                        visualIntent: 'Close dinâmico com título em destaque',
                      },
                    ],
                  }),
                },
              },
            ],
            usage: {
              prompt_tokens: 420,
              completion_tokens: 110,
              total_tokens: 530,
              prompt_tokens_details: { cached_tokens: isWarm ? 340 : 0 },
            },
          };
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        }, delayMs);
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/v1` });
    });
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

async function runSingleRequest(args, idx) {
  const t0 = Date.now();
  const headers = {
    'Content-Type': 'application/json',
    ...(args.secret ? { Authorization: `Bearer ${args.secret}`, 'x-worker-secret': args.secret } : {}),
  };

  if (args.mode === 'legacy') {
    const res = await fetch(`${args.url.replace(/\/v1$/, '')}/llm/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt: `${SYSTEM_PREFIX}\nGere 1 cena de teste #${idx} em JSON.`,
        model: args.model,
        responseFormat: 'json',
        maxNewTokens: 512,
      }),
    });
    const json = await res.json();
    const latencyMs = Date.now() - t0;
    const validJson = Boolean(json.parsedJson && Array.isArray(json.parsedJson.scenes));
    const completionTokens = Number(json.usage?.completion_tokens || 90);
    return { ok: res.ok, latencyMs, validJson, completionTokens, promptTokens: Number(json.usage?.prompt_tokens || 300), cachedTokens: 0 };
  }

  const res = await fetch(`${args.url}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: args.model,
      messages: [
        { role: 'system', content: SYSTEM_PREFIX },
        { role: 'user', content: `Gere 1 cena de teste #${idx} para vídeo curto.` },
      ],
      temperature: 0.2,
      max_tokens: 512,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'benchmark_scene', schema: SAMPLE_SCHEMA },
      },
    }),
  });
  const json = await res.json();
  const latencyMs = Date.now() - t0;
  let validJson = false;
  try {
    const parsed = JSON.parse(json.choices?.[0]?.message?.content || '{}');
    validJson = Array.isArray(parsed.scenes) && parsed.scenes.length > 0;
  } catch {
    validJson = false;
  }
  const completionTokens = Number(json.usage?.completion_tokens || 0);
  const promptTokens = Number(json.usage?.prompt_tokens || 0);
  const cachedTokens = Number(json.usage?.prompt_tokens_details?.cached_tokens || 0);
  return { ok: res.ok, latencyMs, validJson, completionTokens, promptTokens, cachedTokens };
}

async function main() {
  const args = parseArgs(process.argv);
  let mockHandle = null;
  if (args.dryRun) {
    mockHandle = await startMockVllmServer();
    args.url = mockHandle.url;
  } else if (!args.url) {
    console.error('Erro: informe --url <baseUrl> ou --dry-run.');
    process.exit(1);
  }

  console.log(`Benchmark LLM (${args.dryRun ? 'DRY-RUN MOCK' : args.url}) · modo=${args.mode} · modelo=${args.model}\n`);
  console.log('| Concorrência | Reqs OK | Lat. Média (ms) | P50 (ms) | P95 (ms) | Tok/s Agregado | JSON Válido | Cache Hit | Custo Est. L4 (USD) |');
  console.log('| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |');

  try {
    for (const c of args.concurrency) {
      const totalReqs = Math.max(c, c * 2);
      const wallStart = Date.now();
      const results = [];
      let cursor = 0;

      const workers = Array.from({ length: c }, async () => {
        while (cursor < totalReqs) {
          const id = ++cursor;
          results.push(await runSingleRequest(args, id));
        }
      });
      await Promise.all(workers);

      const wallSec = Math.max(0.001, (Date.now() - wallStart) / 1000);
      const okCount = results.filter((r) => r.ok).length;
      const latencies = results.map((r) => r.latencyMs).sort((a, b) => a - b);
      const avgLat = Math.round(latencies.reduce((s, v) => s + v, 0) / results.length);
      const p50 = percentile(latencies, 50);
      const p95 = percentile(latencies, 95);
      const totalCompTokens = results.reduce((s, r) => s + r.completionTokens, 0);
      const totalPromptTokens = results.reduce((s, r) => s + r.promptTokens, 0);
      const totalCachedTokens = results.reduce((s, r) => s + r.cachedTokens, 0);
      const aggTokPerSec = (totalCompTokens / wallSec).toFixed(1);
      const validPct = ((results.filter((r) => r.validJson).length / results.length) * 100).toFixed(0);
      const cachePct = totalPromptTokens > 0 ? ((totalCachedTokens / totalPromptTokens) * 100).toFixed(0) : '0';
      const estCostUsd = (wallSec * L4_USD_PER_SEC).toFixed(6);

      console.log(
        `| ${c} | ${okCount}/${results.length} | ${avgLat} | ${p50} | ${p95} | ${aggTokPerSec} | ${validPct}% | ${cachePct}% | $${estCostUsd} |`
      );
    }
  } finally {
    if (mockHandle) mockHandle.server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
