/**
 * Verificação Automatizada — Prompt Studio + 100% Catálogo + Prefix Cache Congelado
 *
 * Valida:
 * 1. Etapa 1 (`planning`) injeta 100% dos estilos e gera `systemPrompt` + `prefixCacheHash` idênticos entre vídeos distintos.
 * 2. Etapa 2 (`planning_scenes_batch`) injeta 100% dos efeitos e gera `systemPrompt` + `prefixCacheHash` idênticos mesmo com arrays do snapshot embaralhados.
 * 3. Alterações do ADM (`extraInstructions`) invalidam/atualizam o `prefixCacheHash` imediatamente.
 * 4. `executionTarget: 'vllm_guided_json'` reduz tokens de schema sem cortar catálogo.
 * 5. Regressão estática em `plans/generate/route.ts`, `orchestrator.ts`, `oss-llm-client.ts` e `admin/prompts/page.tsx`.
 */

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const Module = require('node:module');
const ts = require('typescript');

const ROOT = process.cwd();

// Loader leve de TypeScript com resolução de alias `@/*`
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  let mapped = request;
  if (mapped.startsWith('@/')) {
    mapped = path.join(ROOT, mapped.slice(2));
  }
  const candidates = [
    mapped,
    `${mapped}.ts`,
    `${mapped}.tsx`,
    path.join(mapped, 'index.ts'),
    path.join(mapped, 'index.tsx'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
      return cand;
    }
  }
  return origResolve.call(this, mapped, parent, isMain, options);
};

for (const ext of ['.ts', '.tsx']) {
  require.extensions[ext] = function (mod, filename) {
    const source = fs.readFileSync(filename, 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
      },
      fileName: filename,
    });
    mod._compile(outputText, filename);
  };
}

// Stub de módulos server-only do Firebase caso importados transitivamente por cloud-catalog-snapshot
const firebaseAdminPath = path.join(ROOT, 'app', 'lib', 'firebase-admin.ts');
require.cache[firebaseAdminPath] = {
  id: firebaseAdminPath,
  filename: firebaseAdminPath,
  loaded: true,
  exports: { adminDb: {} },
};

const { buildUniversalPrompt, computePrefixCacheHash } = require('@/lib/prompts/universal-prompt-engine');

function makeMockSnapshot(reversed = false) {
  const styles = Array.from({ length: 41 }, (_, i) => ({
    id: `style-${String(i + 1).padStart(2, '0')}`,
    name: `Estilo ${i + 1}`,
    family: i % 2 === 0 ? 'editorial' : 'cinema',
    surfaceFx: { material: 'matte', motionFeel: 'smooth-cinema' },
  }));
  const effects = Array.from({ length: 64 }, (_, i) => ({
    id: `fx-${String(i + 1).padStart(2, '0')}`,
    name: `Efeito ${i + 1}`,
    category: i % 3 === 0 ? 'kinetic' : 'motion',
    minDurationSec: 3 + (i % 4),
    sfxCount: 2,
    mappedVariables: [
      { key: 'headline', type: 'text', minChars: 4, maxChars: 28 },
      { key: 'subtitle', type: 'text', minChars: 6, maxChars: 64 },
    ],
  }));
  const worlds = [
    { id: 'world-studio-a', name: 'Estúdio A', preset: 'studio', groundPlane: { groundY: 78 } },
    { id: 'world-city-b', name: 'Cidade B', preset: 'city', groundPlane: { groundY: 80 } },
  ];
  const characters = [
    { id: 'char-host-1', name: 'Apresentador', archetype: 'narrator', framing: 'full-body-rig' },
  ];
  const objects = [
    { id: 'obj-phone-1', name: 'Smartphone', kind: 'tech', motionPreset: 'float' },
  ];
  const models = [
    { id: 'model-viral-1', name: 'Viral 30s', totalDurationSec: 30, defaultStyleId: 'style-01', scenes: [{}, {}, {}] },
  ];
  const animatedTexts = [
    { id: 'text-hormozi', name: 'Hormozi Pop', layer: { kind: 'caption', themeId: 'hormozi-pop' } },
  ];
  const audioAssets = [
    { id: 'bgm-upbeat-1', title: 'Upbeat Tech', category: 'bgm', role: 'music' },
    { id: 'sfx-whoosh-1', title: 'Whoosh Fast', category: 'sfx', role: 'whoosh' },
  ];

  const maybeRev = (arr) => (reversed ? arr.slice().reverse() : arr.slice());
  return {
    fetchedAtIso: reversed ? '2026-12-30T02:00:00Z' : '2026-12-30T01:00:00Z',
    styles: maybeRev(styles),
    effects: maybeRev(effects),
    worlds: maybeRev(worlds),
    characters: maybeRev(characters),
    objects: maybeRev(objects),
    models: maybeRev(models),
    animatedTexts: maybeRev(animatedTexts),
    audioAssets: maybeRev(audioAssets),
    globalSettings: {},
  };
}

const pendingTests = [];
function test(name, fn) {
  pendingTests.push({ name, fn });
}

console.log('=== Teste Prompt Studio + 100% Catálogo + Prefix Cache ===');

test('Etapa 1 (planning) injeta 100% dos 41 estilos e congela systemPrompt entre vídeos diferentes', () => {
  const snapA = makeMockSnapshot(false);
  const snapB = makeMockSnapshot(true);

  const runA = buildUniversalPrompt({
    kind: 'planning',
    snapshot: snapA,
    params: {
      brandName: 'Marca Alpha',
      title: 'Como vender mais no Instagram',
      idea: 'Dicas práticas de marketing digital para iniciantes',
      styleId: 'style-05',
      durationSec: 45,
      aspectRatio: '9:16',
      promptDensity: 'compact',
      deliveryMode: 'internal_api',
    },
  });

  const runB = buildUniversalPrompt({
    kind: 'planning',
    snapshot: snapB,
    params: {
      brandName: 'Clínica Odonto Beta',
      title: 'Clareamento dental em 3 passos',
      idea: 'Explicação educativa sobre saúde bucal e estética',
      styleId: 'style-22',
      durationSec: 90,
      aspectRatio: '16:9',
      promptDensity: 'compact',
      deliveryMode: 'internal_api',
    },
  });

  assert.equal(runA.metadata.catalogCoverage.stylesTotal, 41);
  assert.equal(runA.metadata.catalogCoverage.stylesInjected, 41);
  assert.equal(runA.systemPrompt, runB.systemPrompt, 'systemPrompt da Etapa 1 deve ser 100% idêntico entre vídeos!');
  assert.equal(runA.metadata.prefixCacheHash, runB.metadata.prefixCacheHash);
  assert.equal(runA.metadata.prefixCacheHash, computePrefixCacheHash(runA.systemPrompt));
  assert.ok(!runA.systemPrompt.includes('Marca Alpha'), 'systemPrompt não pode vazar nome da marca dinâmica');
  assert.ok(!runA.systemPrompt.includes('Instagram'), 'systemPrompt não pode vazar título/ideia dinâmica');
  assert.ok(runA.userPrompt.includes('Marca Alpha'), 'userPrompt deve conter contexto dinâmico do vídeo');
  assert.ok(runA.systemPrompt.includes('`style-41`'), '41º estilo deve estar presente no systemPrompt');
});

test('Etapa 2 (planning_scenes_batch) injeta 100% dos 64 efeitos e congela systemPrompt entre lotes e vídeos', () => {
  const snapA = makeMockSnapshot(false);
  const snapB = makeMockSnapshot(true);

  const batch1 = buildUniversalPrompt({
    kind: 'planning_scenes_batch',
    snapshot: snapA,
    params: {
      brandName: 'Vídeo Turbo',
      title: 'Vídeo 1',
      idea: 'Ideia 1',
      styleId: 'style-01',
      durationSec: 30,
      promptDensity: 'compact',
      deliveryMode: 'internal_api',
      instruction: 'LOTE 1: Cenas 1 a 4',
    },
  });

  const batch2OtherVideo = buildUniversalPrompt({
    kind: 'planning_scenes_batch',
    snapshot: snapB,
    params: {
      brandName: 'Outra Marca',
      title: 'Vídeo 2 Completamente Diferente',
      idea: 'Outra ideia totalmente distinta',
      styleId: 'style-39',
      durationSec: 120,
      promptDensity: 'compact',
      deliveryMode: 'internal_api',
      instruction: 'LOTE 9: Cenas 33 a 36',
    },
  });

  assert.equal(batch1.metadata.catalogCoverage.effectsTotal, 64);
  assert.equal(batch1.metadata.catalogCoverage.effectsInjected, 64);
  assert.equal(batch1.systemPrompt, batch2OtherVideo.systemPrompt, 'systemPrompt da Etapa 2 deve ser 100% idêntico!');
  assert.equal(batch1.metadata.prefixCacheHash, batch2OtherVideo.metadata.prefixCacheHash);
  assert.ok(batch1.systemPrompt.includes('`fx-64`'), '64º efeito deve estar presente no systemPrompt');
  assert.ok(!batch1.systemPrompt.includes('LOTE 1'), 'Instrução de lote deve ficar apenas no userPrompt');
});

test('Override do ADM altera prefixCacheHash imediatamente (invalidação automática de cache)', () => {
  const snap = makeMockSnapshot(false);
  const base = buildUniversalPrompt({
    kind: 'planning',
    snapshot: snap,
    params: { promptDensity: 'compact', deliveryMode: 'internal_api' },
  });
  const withAdminEdit = buildUniversalPrompt({
    kind: 'planning',
    snapshot: snap,
    override: {
      kind: 'planning',
      extraInstructions: 'Sempre incluir pergunta retórica no primeiro segundo.',
    },
    params: { promptDensity: 'compact', deliveryMode: 'internal_api' },
  });

  assert.notEqual(base.metadata.prefixCacheHash, withAdminEdit.metadata.prefixCacheHash);
  assert.ok(withAdminEdit.systemPrompt.includes('pergunta retórica'));
});

test('executionTarget=vllm_guided_json economiza tokens de schema sem reduzir catálogo', () => {
  const snap = makeMockSnapshot(false);
  const standardJson = buildUniversalPrompt({
    kind: 'planning',
    snapshot: snap,
    params: { promptDensity: 'compact', executionTarget: 'gemini_json' },
  });
  const guidedJson = buildUniversalPrompt({
    kind: 'planning',
    snapshot: snap,
    params: { promptDensity: 'compact', executionTarget: 'vllm_guided_json' },
  });

  assert.equal(guidedJson.metadata.catalogCoverage.stylesInjected, 41);
  assert.ok(
    guidedJson.metadata.systemTokensEstimate < standardJson.metadata.systemTokensEstimate,
    'vllm_guided_json deve gerar menos tokens de systemPrompt ao omitir schema textual redundante'
  );
});

test('Integridade estática das rotas (zero slice(0,18), zero bypass hardcoded, split SYSTEM+USER conectado)', () => {
  const plansRoute = fs.readFileSync(
    path.join(ROOT, 'app', 'api', 'studio', 'plans', 'generate', 'route.ts'),
    'utf8'
  );
  const orchestrator = fs.readFileSync(
    path.join(ROOT, 'lib', 'server', 'microjobs', 'orchestrator.ts'),
    'utf8'
  );
  const ossClient = fs.readFileSync(
    path.join(ROOT, 'lib', 'server', 'oss-llm-client.ts'),
    'utf8'
  );
  const promptsPage = fs.readFileSync(
    path.join(ROOT, 'app', '(admin)', 'admin', 'prompts', 'page.tsx'),
    'utf8'
  );

  assert.ok(!plansRoute.includes('styles.slice(0, 18)'), 'Não pode haver corte styles.slice(0, 18)');
  assert.ok(!plansRoute.includes('pruneSnapshotForPrompt(snapshot'), 'Etapa 2 não pode podar catálogo de efeitos');
  assert.ok(plansRoute.includes('systemPrompt: stage1SystemPrompt'), 'Etapa 1 deve enviar systemPrompt separado');
  assert.ok(plansRoute.includes('stage2StaticSystemPrompt = stage2BaseBuilt.systemPrompt'), 'Etapa 2 deve congelar stage2BaseBuilt.systemPrompt');
  assert.ok(orchestrator.includes('buildStudioPromptPartsForStep'), 'orchestrator deve usar buildStudioPromptPartsForStep');
  assert.ok(ossClient.includes('prefixCacheHash'), 'oss-llm-client deve propagar prefixCacheHash');
  assert.ok(promptsPage.includes('1. SYSTEM · Congelado (Prefix Cache VRAM)'), 'Prompt Studio UI deve exibir bloco SYSTEM');
  assert.ok(promptsPage.includes('2. USER · Dinâmico (Por Vídeo / Lote)'), 'Prompt Studio UI deve exibir bloco USER');
});

test('runViaVturboCore grava promptKind, jsonSchema Draft-07 (sem $ref), reasoningLevel, promptDensity=compact, prefixCacheHash e espera >=600s em processing', async () => {
  const { runViaVturboCore } = require('@/lib/server/ai-provider-router');
  let writtenDoc = null;
  const fakeDb = {
    collection: (name) => {
      assert.equal(name, 'edge_llm_queue');
      return {
        doc: () => ({
          set: async (doc) => {
            writtenDoc = doc;
          },
          onSnapshot: (onNext) => {
            // Simula transição real: pending -> processing -> completed
            setImmediate(() => onNext({ data: () => ({ status: 'processing' }) }));
            setTimeout(
              () => onNext({ data: () => ({ status: 'completed', outputText: '{"ok":true}' }) }),
              15
            );
            return () => {};
          },
        }),
      };
    },
  };

  const observedStatuses = [];
  const out = await runViaVturboCore({
    db: fakeDb,
    taskType: 'code',
    subType: 'object_code',
    promptKind: 'object_create_edit',
    responseFormat: 'json',
    jsonSchema: {
      type: 'object',
      $ref: '#/definitions/ShouldBeStripped',
      properties: { summary: { type: 'string' }, proposedPatch: { type: 'object' } },
      required: ['summary', 'proposedPatch'],
    },
    systemPrompt: 'SYSTEM CONGELADO OBJETO',
    prompt: 'Crie um microfone retrô dourado',
    timeoutMs: 30_000, // mesmo pedindo 30s, deve respeitar guarda de 2h sem timeout curto em pending/processing
    onStatusChange: (st) => observedStatuses.push(st),
  });

  assert.equal(out, '{"ok":true}');
  assert.deepEqual(observedStatuses, ['pending', 'processing', 'completed']);
  assert.equal(writtenDoc.promptKind, 'object_create_edit');
  assert.equal(writtenDoc.promptDensity, 'compact');
  assert.equal(writtenDoc.reasoningLevel, 'high');
  assert.equal(writtenDoc.prefixCacheHash, computePrefixCacheHash('SYSTEM CONGELADO OBJETO'));
  assert.equal(writtenDoc.responseFormat, 'json');
  assert.equal(writtenDoc.jsonSchema.type, 'object');
  assert.equal(writtenDoc.jsonSchema.$ref, undefined, 'jsonSchema não pode conter $ref recursivo');
  const ttlMs = Date.parse(writtenDoc.expiresAt) - Date.parse(writtenDoc.createdAt);
  assert.ok(ttlMs >= 7_200_000, `TTL esperado >= 2h (7200s) para fila + processing sem cortes, recebido ${ttlMs}ms`);
});

(async () => {
  let passed = 0;
  for (const t of pendingTests) {
    try {
      await t.fn();
      passed++;
      console.log(`  [PASS] ${t.name}`);
    } catch (err) {
      console.error(`  [FAIL] ${t.name}:`, err.message || err);
      process.exitCode = 1;
    }
  }
  console.log(`\nResultado: ${passed}/${pendingTests.length} teste(s) passaram.`);
})();
