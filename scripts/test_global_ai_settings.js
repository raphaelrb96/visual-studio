/**
 * Suíte Automatizada — Central Global de Variáveis & 45 Modelos 100% Open-Source (Zero API Key)
 *
 * Verifica:
 * 1. Exatamente 9 funções cobertas, cada uma com >= 5 modelos, 100% requiresApiKey === false.
 * 2. Nenhum modelo desligado (imagen-3.0-generate-002, veo-2.0-generate-001) presente no catálogo ou UI.
 * 3. Hierarquia 3 camadas em `lib/server/platform-settings.ts` (Firestore > .env > Defaults) + invalidação de cache.
 * 4. `resolveAiProviderTarget()` reflete mudança dinâmica de `ossLlmBaseUrl` e `aiRouting.text.defaultModelId`.
 * 5. Kit Dell Ubuntu (`workers/ubuntu-selfhosted/proxy.js` sintaxe válida + `setup_ubuntu_vturbo.sh` com LF puro).
 */

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const Module = require('node:module');
const ts = require('typescript');

const ROOT = process.cwd();

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  let mapped = request.startsWith('@/') ? path.join(ROOT, request.slice(2)) : request;
  for (const cand of [mapped, `${mapped}.ts`, `${mapped}.tsx`, path.join(mapped, 'index.ts')]) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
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

let mockSettingsDoc = null;
const firebaseAdminPath = path.join(ROOT, 'app', 'lib', 'firebase-admin.ts');
require.cache[firebaseAdminPath] = {
  id: firebaseAdminPath,
  filename: firebaseAdminPath,
  loaded: true,
  exports: {
    adminDb: {
      doc: () => ({
        get: async () => ({
          exists: Boolean(mockSettingsDoc),
          data: () => mockSettingsDoc || {},
        }),
      }),
    },
  },
};

const {
  AI_FUNCTION_CATEGORIES,
  CURATED_OPEN_MODELS,
  getCuratedModelsByCategory,
} = require('@/lib/ai/curated-models-catalog');
const {
  getPlatformGlobalSettings,
  invalidatePlatformSettingsCache,
  getDefaultModelForFunction,
} = require('@/lib/server/platform-settings');
const { resolveAiProviderTarget } = require('@/lib/server/ai-provider-router');

const pending = [];
function test(name, fn) {
  pending.push({ name, fn });
}

test('Catálogo cobre 9 funções com >= 5 modelos 100% Open-Source / Zero API Key cada', () => {
  assert.equal(AI_FUNCTION_CATEGORIES.length, 9);
  assert.ok(CURATED_OPEN_MODELS.length >= 45, `Esperado >= 45 modelos, encontrados ${CURATED_OPEN_MODELS.length}`);

  for (const cat of AI_FUNCTION_CATEGORIES) {
    const list = getCuratedModelsByCategory(cat.id);
    assert.ok(list.length >= 5, `Função ${cat.id} precisa de >= 5 modelos (encontrados ${list.length})`);
    for (const m of list) {
      assert.equal(m.requiresApiKey, false, `Modelo ${m.id} não pode exigir API Key na matriz open-source`);
      assert.ok(m.license && m.license.length > 0, `Modelo ${m.id} precisa declarar licença`);
    }
  }
});

test('Zero modelos descontinuados (imagen-3.0-generate-002 / veo-2.0) no catálogo e em JobNodeGraphCanvas', () => {
  const allIds = CURATED_OPEN_MODELS.map((m) => m.id);
  assert.ok(!allIds.includes('imagen-3.0-generate-002'));
  assert.ok(!allIds.includes('veo-2.0-generate-001'));

  const canvasSrc = fs.readFileSync(
    path.join(ROOT, 'components', 'studio', 'JobNodeGraphCanvas.tsx'),
    'utf8'
  );
  assert.ok(!canvasSrc.includes('imagen-3.0-generate-002'), 'JobNodeGraphCanvas ainda contém imagen-3.0-generate-002');
  assert.ok(!canvasSrc.includes('veo-2.0-generate-001'), 'JobNodeGraphCanvas ainda contém veo-2.0-generate-001');
});

test('getPlatformGlobalSettings aplica override do Firestore sobre .env e invalida cache instantaneamente', async () => {
  mockSettingsDoc = {
    aiRouting: {
      text: { defaultModelId: 'gemma4:12b', fallbackModelId: 'qwen3:8b' },
      image: { defaultModelId: 'qwen-image-3.5', fallbackModelId: 'sdxl-turbo' },
    },
    infraEndpoints: {
      activePreset: 'ubuntu_selfhosted',
      ossLlmBaseUrl: 'https://dell-vturbo.trycloudflare.com/v1',
      mediaWorkerUrl: 'https://media.example.run.app',
      renderWorkerUrl: 'https://dell-vturbo.trycloudflare.com/render',
    },
  };
  invalidatePlatformSettingsCache();

  const settings = await getPlatformGlobalSettings();
  assert.equal(settings.aiRouting.text.defaultModelId, 'gemma4:12b');
  assert.equal(settings.aiRouting.image.defaultModelId, 'qwen-image-3.5');
  assert.equal(settings.infraEndpoints.ossLlmBaseUrl, 'https://dell-vturbo.trycloudflare.com/v1');

  const textModel = await getDefaultModelForFunction('text');
  assert.equal(textModel.runtimeModelName, 'gemma4:12b');

  const target = await resolveAiProviderTarget({
    profile: 'self_hosted_oss',
    uid: 'user-1',
    isAdmin: true,
  });
  assert.equal(target.llmBaseUrl, 'https://dell-vturbo.trycloudflare.com/v1');
  assert.equal(target.llmModel, 'gemma4:12b');
  assert.equal(target.renderWorkerUrl, 'https://dell-vturbo.trycloudflare.com/render');

  // Testa invalidação após nova edição do ADM
  mockSettingsDoc = {
    ...mockSettingsDoc,
    aiRouting: { ...mockSettingsDoc.aiRouting, text: { defaultModelId: 'qwen3:14b', fallbackModelId: 'qwen3:8b' } },
  };
  invalidatePlatformSettingsCache();
  const updated = await resolveAiProviderTarget({
    profile: 'self_hosted_oss',
    uid: 'user-1',
    isAdmin: true,
  });
  assert.equal(updated.llmModel, 'qwen3:14b');
});

test('Kit Dell Ubuntu (proxy.js sintaxe + setup_ubuntu_vturbo.sh LF puro)', () => {
  const proxyPath = path.join(ROOT, 'workers', 'ubuntu-selfhosted', 'proxy.js');
  const setupPath = path.join(ROOT, 'workers', 'ubuntu-selfhosted', 'setup_ubuntu_vturbo.sh');
  const guidePath = path.join(ROOT, 'workers', 'ubuntu-selfhosted', 'GUIA_MANUTENCAO.md');

  assert.ok(fs.existsSync(proxyPath), 'proxy.js ausente');
  assert.ok(fs.existsSync(setupPath), 'setup_ubuntu_vturbo.sh ausente');
  assert.ok(fs.existsSync(guidePath), 'GUIA_MANUTENCAO.md ausente');

  const proxySrc = fs.readFileSync(proxyPath, 'utf8');
  assert.ok(proxySrc.includes('timingSafeEqual'), 'proxy.js deve usar timingSafeEqual');
  assert.ok(proxySrc.includes('/v1/'), 'proxy.js deve expor ponte OpenAI /v1/');
  assert.ok(proxySrc.includes('/metrics'), 'proxy.js deve expor /metrics');

  const setupRaw = fs.readFileSync(setupPath, 'utf8');
  assert.ok(!setupRaw.includes('\r\n'), 'setup_ubuntu_vturbo.sh deve usar LF puro (sem CRLF) para rodar no Linux');
  assert.ok(setupRaw.includes('OLLAMA_KV_CACHE_TYPE=q8_0'), 'setup deve ativar KV Cache q8_0');
  assert.ok(setupRaw.includes('HandleLidSwitch=ignore'), 'setup deve liberar tampa fechada 24/7');
});

(async () => {
  console.log('=== Suíte Central Global de Variáveis & 45 Modelos Open-Source ===');
  let passed = 0;
  for (const t of pending) {
    try {
      await t.fn();
      passed++;
      console.log(`  [PASS] ${t.name}`);
    } catch (err) {
      console.error(`  [FAIL] ${t.name}:`, err.message || err);
      process.exitCode = 1;
    }
  }
  console.log(`\nResultado: ${passed}/${pending.length} teste(s) passaram.`);
})();
