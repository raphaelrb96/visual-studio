#!/usr/bin/env node
/**
 * Suíte de Testes da Etapa 7 — Pipeline Completo de Fine-Tuning:
 * Gold Dataset (PII sanitization), Curadoria JSONL, Eval Suite, QLoRA script, Multi-LoRA Canary.
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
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

  console.log('=== Suíte de Testes da Etapa 7 (Fine-Tuning QLoRA + Multi-LoRA Canary) ===');

  // 7.1 — Gold Dataset & Sanitização PII
  await runCheck('7.1 training-dataset.ts sanitiza PII/segredos e grava amostra deduplicada', async () => {
    const savedDocs = new Map();
    const dsMod = loadTsWithMocks('lib/ai-telemetry/training-dataset.ts', {
      '@/app/lib/firebase-admin': {
        __esModule: true,
        default: { firestore: { FieldValue: { serverTimestamp: () => 'TS' } } },
        adminDb: {
          collection: () => ({
            doc: (id) => ({
              set: async (data) => {
                savedDocs.set(id, data);
              },
            }),
          }),
        },
      },
    });

    const raw =
      'Email: joao@empresa.com, CPF: 123.456.789-00, Tel: (11) 99876-5432, Key: vt_live_abc123456, GKey: AIzaSyTestKey1234567890, Auth: Bearer secret_tok_999';
    const clean = dsMod.sanitizePiiAndSecrets(raw);
    assert.ok(!clean.includes('joao@empresa.com'));
    assert.ok(!clean.includes('123.456.789-00'));
    assert.ok(!clean.includes('99876-5432'));
    assert.ok(!clean.includes('vt_live_'));
    assert.ok(!clean.includes('AIzaSy'));
    assert.ok(!clean.includes('secret_tok_999'));

    const res = await dsMod.recordTrainingSample({
      taskKind: 'planning_general',
      systemPrompt: 'Sys',
      userPrompt: 'Contato: maria@teste.com',
      outputJson: { title: 'T', idea: 'I', styleId: 'flat-vector', fullNarration: 'Narração limpa sem segredos.' },
      sourceModel: 'gemini-2.5-pro',
      qualitySignal: 'gemini_distillation',
      qualityScore: 0.9,
    });
    assert.strictEqual(res.saved, true);
    const saved = savedDocs.get(res.sampleHash);
    assert.ok(saved && !saved.userPrompt.includes('maria@teste.com'));
  });

  // 7.2 — Curadoria & Exportação JSONL
  await runCheck('7.2 export_finetune_dataset.js --seed-sample filtra inválidos e gera train/val JSONL ChatML', async () => {
    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'vt_ft_ds_'));
    try {
      const res = spawnSync(
        'node',
        [path.join(ROOT, 'scripts/export_finetune_dataset.js'), '--seed-sample', '--out-dir', tmpOut],
        { encoding: 'utf8' }
      );
      assert.strictEqual(res.status, 0, `export_finetune_dataset falhou: ${res.stderr}`);
      assert.ok(res.stdout.includes('EXPORT_FINETUNE_DATASET_OK'));

      const stats = JSON.parse(fs.readFileSync(path.join(tmpOut, 'dataset_stats.json'), 'utf8'));
      assert.strictEqual(stats.acceptedCount, 20);
      assert.strictEqual(stats.rejectedCount, 2);
      assert.ok(stats.trainCount > 0 && stats.valCount > 0);

      const trainLines = fs.readFileSync(path.join(tmpOut, 'train.jsonl'), 'utf8').trim().split('\n');
      assert.strictEqual(trainLines.length, stats.trainCount);
      const first = JSON.parse(trainLines[0]);
      assert.strictEqual(first.messages.length, 3);
      assert.strictEqual(first.messages[0].role, 'system');
      assert.strictEqual(first.messages[1].role, 'user');
      assert.strictEqual(first.messages[2].role, 'assistant');
      JSON.parse(first.messages[2].content);
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  // 7.3 — Eval Suite Offline
  await runCheck('7.3 eval_cases.json (12 casos) e eval_llm_quality.js --dry-run passam com 100%', async () => {
    const cases = JSON.parse(fs.readFileSync(path.join(ROOT, 'training/eval_cases.json'), 'utf8'));
    assert.strictEqual(cases.length, 12);
    const res = spawnSync(
      'node',
      [path.join(ROOT, 'scripts/eval_llm_quality.js'), '--dry-run'],
      { encoding: 'utf8' }
    );
    assert.strictEqual(res.status, 0, `eval_llm_quality falhou: ${res.stderr}`);
    assert.ok(res.stdout.includes('EVAL_SUITE_OK'));
    assert.ok(res.stdout.includes('"overallScore":100'));
  });

  // 7.4 — Pipeline QLoRA Python + docs
  await runCheck('7.4 training/train_qlora_qwen.py, requirements.txt e README.md íntegros', async () => {
    const py = fs.readFileSync(path.join(ROOT, 'training/train_qlora_qwen.py'), 'utf8');
    checkBalancedDelimiters(py, 'training/train_qlora_qwen.py');
    assert.ok(py.includes('LoraConfig'));
    assert.ok(py.includes('BitsAndBytesConfig'));
    assert.ok(py.includes('SFTTrainer'));
    assert.ok(py.includes('EarlyStoppingCallback'));
    assert.ok(py.includes('--gcs-upload-uri'));
    assert.ok(fs.existsSync(path.join(ROOT, 'training/requirements.txt')));
    assert.ok(fs.existsSync(path.join(ROOT, 'training/README.md')));
  });

  // 7.5 — Canary Multi-LoRA & deploy_cloud_workers.ps1 -EnableLora
  await runCheck('7.5 selectOssModelWithLoraCanary determinístico + deploy_cloud_workers.ps1 com -EnableLora', async () => {
    const ossClient = loadTsWithMocks('lib/server/oss-llm-client.ts', {
      '@google/genai': { GoogleGenAI: class {} },
      '@/lib/server/gemini-interactions': {
        DEFAULT_GEMINI_API_MODEL: 'gemma-4-26b-a4b-it',
        runGeminiInteraction: async () => ({ rawText: '{}', modelUsed: 'gemma-4-26b-a4b-it', usage: { promptTokens: 0, completionTokens: 0, cachedTokens: 0, thinkingTokens: 0, totalTokens: 0 }, latencyMs: 1 }),
      },
      '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
      '@/lib/admin/feature-flags-server': { getPlatformFeatureFlags: async () => ({}) },
    });

    const off = ossClient.selectOssModelWithLoraCanary({
      baseModel: 'qwen2.5-7b-instruct',
      enableLoraRollout: false,
      rolloutPct: 100,
      loraModelName: 'vt-planner-v1',
      seedKey: 'user_1',
    });
    assert.strictEqual(off.model, 'qwen2.5-7b-instruct');
    assert.strictEqual(off.isLoraCanary, false);

    const full = ossClient.selectOssModelWithLoraCanary({
      baseModel: 'qwen2.5-7b-instruct',
      enableLoraRollout: true,
      rolloutPct: 100,
      loraModelName: 'vt-planner-v1',
      seedKey: 'user_1',
    });
    assert.strictEqual(full.model, 'vt-planner-v1');
    assert.strictEqual(full.isLoraCanary, true);

    let loraHits = 0;
    for (let i = 0; i < 100; i++) {
      const p = ossClient.selectOssModelWithLoraCanary({
        baseModel: 'qwen2.5-7b-instruct',
        enableLoraRollout: true,
        rolloutPct: 50,
        loraModelName: 'vt-planner-v1',
        seedKey: `seed_${i}`,
      });
      if (p.isLoraCanary) loraHits++;
    }
    assert.ok(loraHits >= 30 && loraHits <= 70, `Distribuição canary fora do esperado: ${loraHits}/100`);

    const ps1Path = path.join(ROOT, 'scripts/deploy_cloud_workers.ps1');
    const ps1 = fs.readFileSync(ps1Path, 'utf8');
    assert.ok(ps1.includes('$EnableLora'));
    assert.ok(ps1.includes('ENABLE_LORA=true'));
    assert.ok(ps1.includes('LORA_MODULES='));
    const parseRes = spawnSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `$e=$null;[System.Management.Automation.Language.Parser]::ParseFile('${ps1Path.replace(/'/g, "''")}',[ref]$null,[ref]$e)|Out-Null;if($e.Count -gt 0){exit 1}`,
      ],
      { encoding: 'utf8' }
    );
    assert.strictEqual(parseRes.status, 0);
  });

  console.log(`\nTEST_STAGE7_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_STAGE7_FAIL:', err);
  process.exit(1);
});
