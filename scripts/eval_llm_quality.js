#!/usr/bin/env node
/**
 * Suíte de Avaliação Offline (`Eval Suite`) para comparar Modelo Base vs LoRA vs Gemini.
 *
 * Uso:
 *   node scripts/eval_llm_quality.js --dry-run
 *   node scripts/eval_llm_quality.js --url https://ai-llm-worker-xxx.a.run.app/v1 --secret $env:WORKER_SHARED_SECRET --model vt-planner-v1
 */
const fs = require('fs');
const http = require('http');
const path = require('path');

function parseArgs(argv) {
  const args = {
    url: process.env.OSS_LLM_BASE_URL || '',
    secret: process.env.WORKER_SHARED_SECRET || '',
    model: process.env.OSS_LLM_MODEL || 'qwen2.5-7b-instruct',
    cases: path.resolve(process.cwd(), 'training/eval_cases.json'),
    dryRun: false,
    guidedJson: false,
    withPostprocess: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--guided-json') args.guidedJson = true;
    else if (a === '--with-postprocess') args.withPostprocess = true;
    else if (a === '--url' && argv[i + 1]) args.url = argv[++i].replace(/\/$/, '');
    else if (a === '--secret' && argv[i + 1]) args.secret = argv[++i];
    else if (a === '--model' && argv[i + 1]) args.model = argv[++i];
    else if (a === '--cases' && argv[i + 1]) args.cases = path.resolve(process.cwd(), argv[++i]);
  }
  return args;
}

function makeWords(targetCount) {
  const base = 'Automatize sua produção de vídeos curtos com roteiro humano, ritmo dinâmico e visual de estúdio em minutos.'.split(' ');
  const out = [];
  while (out.length < targetCount) {
    out.push(base[out.length % base.length]);
  }
  return out.join(' ');
}

function startMockEvalServer(cases) {
  const caseByPrompt = new Map(cases.map((c) => [c.userPrompt, c]));
  const server = http.createServer((req, res) => {
    if (req.url === '/v1/chat/completions' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const parsed = JSON.parse(body);
        const userMsg = parsed.messages?.[1]?.content || '';
        const evalCase = caseByPrompt.get(userMsg);
        let contentObj = {};

        if (evalCase?.taskKind === 'planning_general') {
          const targetWords = Math.round(
            ((evalCase.constraints.minWords || 30) + (evalCase.constraints.maxWords || 60)) / 2
          );
          contentObj = {
            title: `Vídeo ${evalCase.id}`,
            idea: 'Apresentar valor claro com gancho forte e prova prática.',
            styleId: 'flat-vector',
            fullNarration: makeWords(targetWords),
          };
        } else if (evalCase?.taskKind === 'planning_scenes_batch') {
          const effs = evalCase.constraints.validEffects || ['cover-star', 'spotlight'];
          const count = evalCase.constraints.expectedScenes || 3;
          contentObj = {
            scenes: Array.from({ length: count }, (_, idx) => ({
              order: idx + 1,
              title: `Cena ${idx + 1}`,
              act: idx === 0 ? 'hook' : idx === count - 1 ? 'cta' : 'demo',
              effectId: effs[idx % effs.length],
              spoken: `Fala da cena ${idx + 1}`,
              onScreenText: `DESTAQUE ${idx + 1}`,
              visualIntent: 'Composição limpa em estúdio',
            })),
          };
        } else {
          contentObj = {
            variations: [
              'Pare de perder tempo hoje',
              'O método simples que funciona',
              'Veja como acelerar resultados',
            ],
          };
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            model: parsed.model || 'mock-eval',
            choices: [{ message: { content: JSON.stringify(contentObj) } }],
            usage: { prompt_tokens: 180, completion_tokens: 90, total_tokens: 270 },
          })
        );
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

function evaluateCaseOutput(evalCase, parsed) {
  const c = evalCase.constraints || {};
  let schemaOk = false;
  let wordBudgetOk = true;
  let catalogOk = true;
  let visualLimitsOk = true;

  if (!parsed || typeof parsed !== 'object') {
    return { jsonOk: false, schemaOk: false, wordBudgetOk: false, catalogOk: false, visualLimitsOk: false };
  }

  if (evalCase.taskKind === 'planning_general') {
    schemaOk = (c.requiredKeys || []).every((k) => Boolean(parsed[k]));
    const words = String(parsed.fullNarration || '').trim().split(/\s+/).filter(Boolean).length;
    wordBudgetOk = words >= (c.minWords || 10) && words <= (c.maxWords || 500);
  } else if (evalCase.taskKind === 'planning_scenes_batch') {
    const scenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
    schemaOk = scenes.length === (c.expectedScenes || scenes.length) && scenes.length > 0;
    const validSet = new Set(c.validEffects || []);
    let prev = null;
    for (const sc of scenes) {
      const eff = String(sc.effectId || '');
      if ((validSet.size > 0 && !validSet.has(eff)) || (prev !== null && eff === prev)) {
        catalogOk = false;
      }
      prev = eff;
      const text = String(sc.onScreenText || '');
      if (text.length > (c.maxHeadlineChars || 28)) visualLimitsOk = false;
    }
  } else if (evalCase.taskKind === 'granular_rewrite') {
    const vars = Array.isArray(parsed.variations) ? parsed.variations : [];
    schemaOk = vars.length >= (c.minVariations || 1);
    for (const v of vars) {
      const wc = String(v).trim().split(/\s+/).filter(Boolean).length;
      if (wc > (c.maxWordsPerVariation || 8)) visualLimitsOk = false;
    }
  }

  return { jsonOk: true, schemaOk, wordBudgetOk, catalogOk, visualLimitsOk };
}

function buildGuidedJsonSchema(evalCase) {
  const c = evalCase.constraints || {};
  if (evalCase.taskKind === 'planning_general') {
    const req = Array.isArray(c.requiredKeys) && c.requiredKeys.length > 0 ? c.requiredKeys : ['title', 'hook', 'fullNarration'];
    const properties = {};
    for (const k of req) properties[k] = { type: 'string' };
    return { type: 'object', properties, required: req };
  }
  if (evalCase.taskKind === 'planning_scenes_batch') {
    const sceneProps = {
      effectId: Array.isArray(c.validEffects) && c.validEffects.length > 0 ? { type: 'string', enum: c.validEffects } : { type: 'string' },
      onScreenText: { type: 'string', maxLength: c.maxHeadlineChars || 28 },
    };
    const sceneSchema = { type: 'object', properties: sceneProps, required: ['effectId', 'onScreenText'] };
    const scenesField = { type: 'array', items: sceneSchema };
    if (typeof c.expectedScenes === 'number') {
      scenesField.minItems = c.expectedScenes;
      scenesField.maxItems = c.expectedScenes;
    }
    return { type: 'object', properties: { scenes: scenesField }, required: ['scenes'] };
  }
  if (evalCase.taskKind === 'granular_rewrite') {
    return {
      type: 'object',
      properties: {
        variations: {
          type: 'array',
          items: { type: 'string' },
          minItems: c.minVariations || 1,
        },
      },
      required: ['variations'],
    };
  }
  return null;
}

function applyDeterministicPostprocess(evalCase, parsed) {
  if (!parsed || typeof parsed !== 'object') return parsed;
  const c = evalCase.constraints || {};
  const clone = JSON.parse(JSON.stringify(parsed));

  if (evalCase.taskKind === 'planning_scenes_batch' && Array.isArray(clone.scenes)) {
    const valid = Array.isArray(c.validEffects) ? c.validEffects : [];
    const maxChars = c.maxHeadlineChars || 28;
    let prev = null;
    let cursor = 0;
    clone.scenes = clone.scenes.map((sc) => {
      let eff = String(sc.effectId || '').trim();
      if ((valid.length > 0 && !valid.includes(eff)) || (prev !== null && eff === prev)) {
        let picked = valid[cursor % valid.length];
        if (valid.length > 1 && picked === prev) {
          cursor++;
          picked = valid[cursor % valid.length];
        }
        cursor++;
        eff = picked || eff;
      }
      prev = eff;
      let text = String(sc.onScreenText || '').replace(/\s+/g, ' ').trim();
      if (text.length > maxChars) {
        const sliced = text.slice(0, maxChars);
        const sp = sliced.lastIndexOf(' ');
        text = (sp >= Math.floor(maxChars * 0.55) ? sliced.slice(0, sp) : sliced).trim();
      }
      return { ...sc, effectId: eff, onScreenText: text };
    });
  } else if (evalCase.taskKind === 'granular_rewrite' && Array.isArray(clone.variations)) {
    const maxWords = c.maxWordsPerVariation || 8;
    clone.variations = clone.variations.map((v) =>
      String(v || '').trim().split(/\s+/).filter(Boolean).slice(0, maxWords).join(' ')
    );
  }
  return clone;
}

async function fetchVllmPrefixCacheHitRate(baseUrl) {
  try {
    const origin = baseUrl.replace(/\/v1$/, '');
    const res = await fetch(`${origin}/metrics`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const text = await res.text();
    const m = text.match(/vllm:gpu_prefix_cache_hit_rate(?:\{[^}]*\})?\s+([0-9.eE+-]+)/);
    return m ? Number((Number(m[1]) * 100).toFixed(2)) : null;
  } catch {
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const cases = JSON.parse(fs.readFileSync(args.cases, 'utf8'));
  let mockHandle = null;
  if (args.dryRun) {
    mockHandle = await startMockEvalServer(cases);
    args.url = mockHandle.url;
  } else if (!args.url) {
    console.error('Erro: informe --url <baseUrl> ou --dry-run.');
    process.exit(1);
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(args.secret ? { Authorization: `Bearer ${args.secret}`, 'x-worker-secret': args.secret } : {}),
  };

  let jsonOkCount = 0;
  let schemaOkCount = 0;
  let wordOkCount = 0;
  let catalogOkCount = 0;
  let visualOkCount = 0;
  let totalLatencyMs = 0;

  try {
    for (const evalCase of cases) {
      const t0 = Date.now();
      const payload = {
        model: args.model,
        messages: [
          { role: 'system', content: evalCase.systemPrompt },
          { role: 'user', content: evalCase.userPrompt },
        ],
        temperature: 0.2,
        max_tokens: 1024,
      };
      if (args.guidedJson) {
        const schema = buildGuidedJsonSchema(evalCase);
        if (schema) {
          payload.response_format = {
            type: 'json_schema',
            json_schema: { name: evalCase.taskKind, schema },
          };
        }
      }
      const res = await fetch(`${args.url}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60_000),
      });
      totalLatencyMs += Date.now() - t0;
      const json = await res.json();
      let parsed = null;
      try {
        parsed = JSON.parse(json.choices?.[0]?.message?.content || 'null');
      } catch {
        parsed = null;
      }
      if (args.withPostprocess && parsed) {
        parsed = applyDeterministicPostprocess(evalCase, parsed);
      }
      const ev = evaluateCaseOutput(evalCase, parsed);
      if (ev.jsonOk) jsonOkCount++;
      if (ev.schemaOk) schemaOkCount++;
      if (ev.wordBudgetOk) wordOkCount++;
      if (ev.catalogOk) catalogOkCount++;
      if (ev.visualLimitsOk) visualOkCount++;
    }
  } finally {
    if (mockHandle) mockHandle.server.close();
  }

  const vllmPrefixCacheHitRatePct = args.dryRun ? null : await fetchVllmPrefixCacheHitRate(args.url);
  const n = cases.length || 1;
  const pct = (v) => Number(((v / n) * 100).toFixed(1));
  const summary = {
    casesCount: cases.length,
    model: args.model,
    dryRun: args.dryRun,
    guidedJson: args.guidedJson,
    withPostprocess: args.withPostprocess,
    jsonValidPct: pct(jsonOkCount),
    schemaCompliancePct: pct(schemaOkCount),
    narrationWordBudgetPct: pct(wordOkCount),
    catalogIntegrityPct: pct(catalogOkCount),
    visualLimitsPct: pct(visualOkCount),
    avgLatencyMs: Math.round(totalLatencyMs / n),
    ...(vllmPrefixCacheHitRatePct !== null ? { vllmPrefixCacheHitRatePct } : {}),
  };
  summary.overallScore = Number(
    (
      (summary.jsonValidPct +
        summary.schemaCompliancePct +
        summary.narrationWordBudgetPct +
        summary.catalogIntegrityPct +
        summary.visualLimitsPct) /
      5
    ).toFixed(1)
  );

  console.log('| Métrica | Score |');
  console.log('| :--- | :---: |');
  console.log(`| JSON Válido 1ª Tentativa | ${summary.jsonValidPct}% |`);
  console.log(`| Aderência ao Schema | ${summary.schemaCompliancePct}% |`);
  console.log(`| Faixa de Palavras | ${summary.narrationWordBudgetPct}% |`);
  console.log(`| Integridade de Catálogo | ${summary.catalogIntegrityPct}% |`);
  console.log(`| Limites Visuais | ${summary.visualLimitsPct}% |`);
  console.log(`| **Overall Score** | **${summary.overallScore}** |`);
  console.log(JSON.stringify(summary));
  console.log('EVAL_SUITE_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
