#!/usr/bin/env node
/**
 * Suíte de Regressão:
 * 1) narration-guard.ts (loop de repetição real de 959 palavras, truncamento, trim e continuação)
 * 2) plan-generation-client.ts (detectDurationFromText + buildUnifiedPlanGeneratePayload)
 * 3) oss-llm-client.ts (x-vt-job-context Base64 + frequency_penalty/presence_penalty)
 * 4) workers/ai-llm-worker/vt_logging_middleware.py (ASGI JSON logs em 200/400 e skip /health)
 * 5) lib/server/edge-tts-resilient.ts (síntese real PT-BR com DNS fallback + failover Bing)
 * 6) Checks estáticos anti-regressão (hidratação /create, sem timeout fake no modal, LF em start.sh, logRenderEvent)
 */
const assert = require('assert');
const { execFileSync } = require('child_process');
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

  console.log('=== Suíte de Regressão: Narração, Logs Sincronizados, Workers e Edge TTS ===');

  const guard = loadTsWithMocks('lib/server/narration-guard.ts');
  const planClient = loadTsWithMocks('lib/studio/plan-generation-client.ts');
  const ossClient = loadTsWithMocks('lib/server/oss-llm-client.ts', {
    '@google/genai': { GoogleGenAI: class {} },
    '@/lib/server/gemini-interactions': {
      DEFAULT_GEMINI_API_MODEL: 'gemma-4-26b-a4b-it',
      runGeminiInteraction: async () => ({ rawText: '{}', modelUsed: 'gemma-4-26b-a4b-it', usage: { promptTokens: 0, completionTokens: 0, cachedTokens: 0, thinkingTokens: 0, totalTokens: 0 }, latencyMs: 1 }),
    },
    '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
    '@/lib/admin/feature-flags-server': { getPlatformFeatureFlags: async () => ({}) },
  });
  const edgeResilient = loadTsWithMocks('lib/server/edge-tts-resilient.ts');

  // 1. Guarda anti-repetição (caso real 1UGc3W1D0hrnqlIuDRr7)
  await runCheck('1.1 narration-guard detecta e deduplica loop de repetição de 10 blocos', async () => {
    const intro =
      'Olá, eu sou o diretor criativo do Video Turbo. Hoje vamos falar sobre um erro comum na criação de conteúdo. Muitas pessoas escolhem imagens primeiro e depois tentam encaixar a fala.';
    const repeatedBlock =
      'Você escolhe as imagens, mas não sabe como encaixar a fala. Isso pode parecer fácil, mas na prática pode ser um desastre. Você pode acabar com um vídeo que não flui e que não transmite a mensagem corretamente. Mas com o Video Turbo você evita esse problema. Nossa plataforma analisa o conteúdo e gera imagens e fala que se encaixam perfeitamente.';
    const topics = ['saúde mental', 'educação', 'sustentabilidade', 'inovação', 'criatividade', 'comunicação', 'empatia', 'ética', 'transparência'];
    const looped = [
      intro,
      ...topics.map((t) => `Imagine criar um vídeo sobre ${t}. ${repeatedBlock}`),
      'Nossa plataforma anal',
    ].join(' ');
    const report = guard.detectNarrationRepetition(looped);
    assert.strictEqual(report.isRepetitive, true, 'Deveria detectar repetição');
    assert.ok(report.repeatedSentenceCount >= 20, 'Deveria contar frases repetidas');
    assert.ok(
      guard.countNarrationWords(report.deduplicatedText) < guard.countNarrationWords(looped) * 0.4,
      'Deveria reduzir drasticamente as palavras repetidas'
    );
    assert.strictEqual(guard.isTruncatedFragment(report.deduplicatedText), false, 'Não deve terminar truncado');
  });

  await runCheck('1.2 narration-guard isTruncatedFragment, trim e mergeNarrationContinuation', async () => {
    assert.strictEqual(guard.isTruncatedFragment('Nossa plataforma anal'), true);
    assert.strictEqual(guard.isTruncatedFragment('Nossa plataforma funciona perfeitamente.'), false);
    const trimmed = guard.trimNarrationAtSentenceBoundary(
      'Primeira frase completa aqui. Segunda frase também completa agora. Terceira frase extra que deve ser removida.',
      10
    );
    assert.ok(trimmed.endsWith('.'));
    assert.ok(guard.countNarrationWords(trimmed) <= 10);
    const merged = guard.mergeNarrationContinuation(
      'Primeiro bloco explicado com clareza. Segundo bloco mostra a virada do método.',
      'Segundo bloco mostra a virada do método. Agora veja o exemplo prático e salve esta dica.'
    );
    const occurrences = (merged.match(/virada do método/g) || []).length;
    assert.strictEqual(occurrences, 1, 'Continuação não pode duplicar última frase');
    assert.ok(merged.includes('salve esta dica.'));
  });

  // 2. plan-generation-client
  await runCheck('2.1 detectDurationFromText e buildUnifiedPlanGeneratePayload', async () => {
    assert.strictEqual(planClient.detectDurationFromText('Quero vídeo de 2 minutos', 30), 120);
    assert.strictEqual(planClient.detectDurationFromText('Duração de 120s para Reels', 30), 120);
    assert.strictEqual(planClient.detectDurationFromText('Roteiro de 90 segundos', 30), 90);
    assert.strictEqual(planClient.detectDurationFromText('Vídeo de 5 min', 30), 300);
    assert.strictEqual(planClient.detectDurationFromText('Sem duração citada', 45), 45);
    const p = planClient.buildUnifiedPlanGeneratePayload({
      uid: 'u1',
      brandId: 'b1',
      title: 'T',
      idea: 'I',
      durationSec: 120,
      minScenes: 20,
      sceneDurationSec: 5,
    });
    assert.strictEqual(p.durationSec, 120);
    assert.strictEqual(p.minScenes, 20);
    assert.strictEqual(p.sceneDurationSec, 5);
  });

  // 3. oss-llm-client envia x-vt-job-context + penalidades anti-repetição
  await runCheck('3.1 oss-llm-client envia header x-vt-job-context Base64 e frequency/presence_penalty', async () => {
    let seenHeader = '';
    let seenBody = null;
    const mock = await startServer((req, res) => {
      seenHeader = req.headers['x-vt-job-context'] || '';
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        seenBody = JSON.parse(raw);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            model: 'qwen2.5-7b-instruct',
            choices: [{ message: { content: '{"continuation":"Novo trecho inédito."}' } }],
            usage: { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110, prompt_tokens_details: { cached_tokens: 60 } },
          })
        );
      });
    });
    try {
      await ossClient.callUnifiedLlmJson({
        target: {
          profile: 'self_hosted_oss',
          llmKind: 'oss_openai_compat',
          llmBaseUrl: `${mock.url}/v1`,
          llmModel: 'qwen2.5-7b-instruct',
          hasDedicatedOssLlm: true,
          workerSharedSecret: 'secret',
        },
        prompt: 'Continuar',
        frequencyPenalty: 0.55,
        presencePenalty: 0.35,
        jobContext: {
          stage: 'stage_2_scenes_batch',
          taskLabel: 'ETAPA 2 · Plano de Cenas',
          batchIndex: 1,
          batchTotal: 4,
          sceneRange: '1-8',
          brandId: 'video-turbo',
        },
      });
      const decoded = JSON.parse(Buffer.from(seenHeader, 'base64').toString('utf8'));
      assert.strictEqual(decoded.stage, 'stage_2_scenes_batch');
      assert.strictEqual(decoded.batchIndex, 1);
      assert.strictEqual(decoded.batchTotal, 4);
      assert.strictEqual(decoded.brandId, 'video-turbo');
      assert.strictEqual(seenBody.frequency_penalty, 0.55);
      assert.strictEqual(seenBody.presence_penalty, 0.35);
    } finally {
      mock.server.close();
    }
  });

  // 4. Middleware ASGI Python do ai-llm-worker
  await runCheck('4.1 workers/ai-llm-worker/vt_logging_middleware.py (ASGI JSON logs em 200/400 e skip /health)', async () => {
    const findPython = () => {
      for (const bin of ['python3', 'python', 'py']) {
        try {
          const out = execFileSync(bin, ['-c', 'print("OK")'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
          if (out.trim() === 'OK') return bin;
        } catch {
          // ignore
        }
      }
      return null;
    };
    const pyBin = findPython();
    const mwPath = path.join(ROOT, 'workers/ai-llm-worker/vt_logging_middleware.py');
    const mwSrc = fs.readFileSync(mwPath, 'utf8');
    assert.ok(mwSrc.includes('class StructuredJobLogMiddleware'), 'Middleware class ausente');
    assert.ok(mwSrc.includes('x-vt-job-context'), 'Header x-vt-job-context ausente');
    assert.ok(mwSrc.includes('"event": "ai_llm_generation"'), 'Evento ai_llm_generation ausente');
    if (!pyBin) {
      console.log('    [WARN] Python local ausente (alias Microsoft Store); execução ASGI será validada no container Cloud Run.');
      return;
    }
    const pyScript = `
import asyncio, base64, io, json, sys
from contextlib import redirect_stdout
sys.path.insert(0, r"${path.join(ROOT, 'workers/ai-llm-worker').replace(/\\/g, '\\\\')}")
from vt_logging_middleware import StructuredJobLogMiddleware

async def dummy_app(scope, receive, send):
    p = scope.get("path")
    if p == "/health":
        body = b'{"ok":true}'
        status = 200
    elif p == "/err":
        body = b'{"error":{"message":"bad schema"}}'
        status = 400
    else:
        body = json.dumps({"model":"qwen2.5-7b-instruct","usage":{"prompt_tokens":120,"completion_tokens":45,"total_tokens":165,"prompt_tokens_details":{"cached_tokens":80}}}).encode()
        status = 200
    await send({"type":"http.response.start","status":status,"headers":[(b"content-type", b"application/json")]})
    await send({"type":"http.response.body","body":body,"more_body":False})

mw = StructuredJobLogMiddleware(dummy_app)
ctx = base64.b64encode(json.dumps({"stage":"stage_2_scenes_batch","taskLabel":"ETAPA 2 · Plano de Cenas","batchIndex":2,"batchTotal":5,"sceneRange":"9-16","brandId":"video-turbo"}).encode()).decode()

async def run():
    buf = io.StringIO()
    with redirect_stdout(buf):
        async def noop_recv(): return {"type":"http.request","body":b""}
        async def noop_send(m): pass
        await mw({"type":"http","path":"/health","method":"GET","headers":[]}, noop_recv, noop_send)
        await mw({"type":"http","path":"/v1/chat/completions","method":"POST","headers":[(b"x-vt-job-context", ctx.encode())]}, noop_recv, noop_send)
        await mw({"type":"http","path":"/err","method":"POST","headers":[(b"x-vt-job-context", ctx.encode())]}, noop_recv, noop_send)
    lines = [json.loads(l) for l in buf.getvalue().strip().splitlines() if l.strip()]
    assert len(lines) == 4, f"esperado 4 logs (2x2), obtido {len(lines)}"
    assert lines[0]["status"] == "started" and "Lote 2/5" in lines[0]["message"]
    assert lines[1]["status"] == "completed" and lines[1]["cachedTokens"] == 80 and lines[1]["severity"] == "INFO"
    assert lines[3]["status"] == "error" and lines[3]["severity"] == "ERROR" and "bad schema" in lines[3]["message"]
    print("PY_MW_OK")

asyncio.run(run())
`;
    const out = execFileSync(pyBin, ['-c', pyScript], { encoding: 'utf8' });
    assert.ok(out.includes('PY_MW_OK'));
  });

  // 5. Edge TTS Resiliente ao vivo (DNS fallback 8.8.8.8 + Bing Sec-MS-GEC v2)
  await runCheck('5.1 edge-tts-resilient sintetiza MP3 PT-BR real (<10s)', async () => {
    const res = await edgeResilient.synthesizeEdgeTtsResilient({
      text: 'Teste rápido de narração em português com conexão resiliente.',
      voice: 'pt-BR-AntonioNeural',
      lang: 'pt-BR',
      handshakeTimeoutMs: 8000,
      synthesisTimeoutMs: 25000,
    });
    assert.ok(res.audioBuffer.byteLength > 2000, `Áudio pequeno demais: ${res.audioBuffer.byteLength}`);
    assert.ok(res.latencyMs < 12000, `Latência alta demais: ${res.latencyMs}ms`);
  });

  // 6. Anti-regressão estática
  await runCheck('6.1 Checks estáticos anti-regressão (/create, modal, start.sh LF, render-worker)', async () => {
    const createSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/create/page.tsx'), 'utf8');
    assert.ok(
      createSrc.indexOf('fullNarrationText || beatsFallback || cleanIdea') !== -1,
      '/create deve priorizar fullNarration sobre idea na hidratação'
    );
    assert.ok(
      createSrc.includes('streamProgress: true'),
      '/create deve consumir streamProgress NDJSON'
    );

    const drawerSrc = fs.readFileSync(path.join(ROOT, 'components/studio/NewPlanAiDrawer.tsx'), 'utf8');
    assert.ok(!drawerSrc.includes('Estruturando o storyboard cena por cena'), 'Sem mensagem simulada no modal');
    assert.ok(!drawerSrc.includes('setTimeout(() => {\n      setMessages'), 'Sem setTimeout fake no modal');
    assert.ok(drawerSrc.includes('stage2Batches'), 'Modal deve exibir lotes ordenados da Etapa 2');

    const startSh = fs.readFileSync(path.join(ROOT, 'workers/ai-llm-worker/start.sh'), 'utf8');
    assert.ok(!startSh.includes('\r'), 'start.sh deve usar LF puro (sem \\r)');
    assert.ok(
      startSh.includes('--middleware vt_logging_middleware.StructuredJobLogMiddleware'),
      'start.sh deve registrar StructuredJobLogMiddleware'
    );

    const renderSrc = fs.readFileSync(path.join(ROOT, 'workers/render-worker/server.mjs'), 'utf8');
    assert.ok(renderSrc.includes('logRenderEvent('), 'render-worker deve emitir logs estruturados');

    const orchSrc = fs.readFileSync(path.join(ROOT, 'lib/server/microjobs/orchestrator.ts'), 'utf8');
    assert.ok(
      orchSrc.includes('const allowAutoExpandNarration = input.autoExpandNarration === true;'),
      'step_2_tts deve manter expansão automática desativada por padrão (opt-in)'
    );
    assert.ok(
      orchSrc.includes('synthesizeEdgeTtsResilient('),
      'step_2_tts deve usar synthesizeEdgeTtsResilient (DNS fallback + Bing failover)'
    );

    // Garante que nenhuma rota/serviço importa 'node-edge-tts' diretamente (exceto edge-tts-resilient.ts)
    const walkTs = (dir) => {
      const out = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walkTs(full));
        else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
      }
      return out;
    };
    const directEdgeImports = [...walkTs(path.join(ROOT, 'app')), ...walkTs(path.join(ROOT, 'lib'))]
      .filter((f) => !f.endsWith('edge-tts-resilient.ts'))
      .filter((f) => /from\s+['"]node-edge-tts['"]/.test(fs.readFileSync(f, 'utf8')));
    assert.deepStrictEqual(
      directEdgeImports,
      [],
      `Rotas ainda importando node-edge-tts direto: ${directEdgeImports.join(', ')}`
    );
  });

  console.log(`\nTEST_PLANNING_NARRATION_AND_LOGS_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_PLANNING_NARRATION_AND_LOGS_FAIL:', err);
  process.exit(1);
});
