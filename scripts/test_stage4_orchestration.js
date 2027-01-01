#!/usr/bin/env node
/**
 * Suíte de Testes da Etapa 4 — Paralelismo, Prefix Caching, Poda Determinística e Cache Normalizado.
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

async function main() {
  let passed = 0;
  const runCheck = async (label, fn) => {
    await fn();
    passed++;
    console.log(`  [PASS] ${label}`);
  };

  console.log('=== Suíte de Testes da Etapa 4 (Paralelismo + Prefix Caching + Cache Normalizado) ===');

  const orchUtils = loadTsWithMocks('lib/server/orchestration-utils.ts');

  // 4.1a — runWithConcurrency
  await runCheck('4.1a runWithConcurrency respeita limite de concorrência, preserva ordem e acelera execução', async () => {
    let active = 0;
    let maxObserved = 0;
    const items = [0, 1, 2, 3, 4, 5, 6, 7];
    const t0 = Date.now();
    const out = await orchUtils.runWithConcurrency(items, 3, async (item) => {
      active++;
      if (active > maxObserved) maxObserved = active;
      await new Promise((r) => setTimeout(r, 40));
      active--;
      return item * 10;
    });
    const wallMs = Date.now() - t0;
    assert.deepStrictEqual(out, [0, 10, 20, 30, 40, 50, 60, 70]);
    assert.ok(maxObserved >= 2 && maxObserved <= 3, `Pico inesperado: ${maxObserved}`);
    assert.ok(wallMs < 280, `Esperado paralelismo (<280ms), levou ${wallMs}ms`);
  });

  // 4.1b — enforceNoConsecutiveEffectRepeats
  await runCheck('4.1b enforceNoConsecutiveEffectRepeats elimina IDs inválidos e repetições consecutivas', async () => {
    const valid = ['fx-a', 'fx-b', 'fx-c'];
    const input = [
      { effectId: 'fx-a' },
      { effectId: 'fx-a' },
      { effectId: 'fx-a' },
      { effectId: 'invalido' },
      { effectId: 'fx-b' },
      { effectId: 'fx-b' },
    ];
    const out = orchUtils.enforceNoConsecutiveEffectRepeats(input, valid);
    assert.strictEqual(out.length, input.length);
    for (let i = 0; i < out.length; i++) {
      assert.ok(valid.includes(out[i].effectId), `Cena ${i} com efeito inválido: ${out[i].effectId}`);
      if (i > 0) {
        assert.notStrictEqual(out[i].effectId, out[i - 1].effectId, `Repetição consecutiva no índice ${i}`);
      }
    }
  });

  // 4.1c — buildMediaCacheHash e pruneSnapshotForPrompt
  await runCheck('4.1c buildMediaCacheHash normaliza prompts e pruneSnapshotForPrompt é determinístico', async () => {
    const h1 = orchUtils.buildMediaCacheHash({ kind: 'image', model: 'sdxl-turbo', aspectRatio: '9:16', prompt: '  Neon   City!! ' });
    const h2 = orchUtils.buildMediaCacheHash({ kind: 'image', model: 'sdxl-turbo', aspectRatio: '9:16', prompt: 'neon city' });
    const h3 = orchUtils.buildMediaCacheHash({ kind: 'image', model: 'sdxl-turbo', aspectRatio: '16:9', prompt: 'neon city' });
    assert.strictEqual(h1, h2);
    assert.notStrictEqual(h1, h3);

    const effectsA = Array.from({ length: 50 }, (_, i) => ({ id: `fx-${String(50 - i).padStart(2, '0')}`, category: i % 2 === 0 ? 'motion' : 'kpi' }));
    const effectsB = [...effectsA].reverse();
    const baseSnap = {
      fetchedAtIso: '2026-01-01T00:00:00Z',
      models: [],
      effects: effectsA,
      styles: [{ id: 'flat-vector' }, { id: 'neon-line' }],
      animatedTexts: [],
      worlds: [],
      objects: [],
      characters: [],
      audioAssets: [],
      globalSettings: {},
    };
    const p1 = orchUtils.pruneSnapshotForPrompt(baseSnap, { preferredEffectIds: ['fx-05'], maxEffects: 12 });
    const p2 = orchUtils.pruneSnapshotForPrompt({ ...baseSnap, effects: effectsB }, { preferredEffectIds: ['fx-05'], maxEffects: 12 });
    assert.strictEqual(p1.effects.length, 12);
    assert.ok(p1.effects.some((e) => e.id === 'fx-05'));
    assert.deepStrictEqual(
      p1.effects.map((e) => e.id),
      p2.effects.map((e) => e.id)
    );
  });

  // 4.2 — buildUniversalPrompt: systemPrompt estático vs userPrompt dinâmico
  await runCheck('4.2 buildUniversalPrompt gera systemPrompt idêntico entre ideias diferentes (Prefix Caching)', async () => {
    const engine = loadTsWithMocks('lib/prompts/universal-prompt-engine.ts', {
      '@/lib/server/cloud-catalog-snapshot': {
        formatSnapshotAnimatedTexts: () => '- caption-1',
        formatSnapshotAudioBgm: () => '- bgm-1',
        formatSnapshotAudioSfx: () => '- sfx-1',
        formatSnapshotAudioSfxOnly: () => '- sfx-1',
        formatSnapshotCharacters: () => '- char-1',
        formatSnapshotEffects: () => '- fx-1',
        formatSnapshotModels: () => '- model-1',
        formatSnapshotObjects: () => '- obj-1',
        formatSnapshotStyles: () => '- style-1',
        formatSnapshotWorlds: () => '- world-1',
      },
      '@/lib/studio-2d/motion-transitions': {
        formatMotionCraftPromptBlock: () => 'TRANSITIONS_BLOCK',
      },
    });
    const dummySnap = {
      fetchedAtIso: '2026-01-01T00:00:00Z',
      models: [],
      effects: [],
      styles: [],
      animatedTexts: [],
      worlds: [],
      objects: [],
      characters: [],
      audioAssets: [{ id: 's1', title: 'S1', category: 'sfx', role: 'pop', storagePath: 'g/s1.ogg', isActive: true }],
      globalSettings: {},
    };
    const r1 = engine.buildUniversalPrompt({
      kind: 'planning',
      snapshot: dummySnap,
      params: { brandName: 'Marca A', title: 'Título 1', idea: 'Ideia X', durationSec: 30 },
    });
    const r2 = engine.buildUniversalPrompt({
      kind: 'planning',
      snapshot: dummySnap,
      params: { brandName: 'Marca B', title: 'Título 2', idea: 'Ideia Y', durationSec: 45 },
    });
    assert.strictEqual(r1.systemPrompt, r2.systemPrompt, 'systemPrompt deve ser 100% idêntico');
    assert.notStrictEqual(r1.userPrompt, r2.userPrompt);
    assert.ok(r1.userPrompt.includes('Ideia X'));
    assert.ok(r2.userPrompt.includes('Ideia Y'));
    assert.ok(r1.prompt.includes(r1.systemPrompt) && r1.prompt.includes(r1.userPrompt));
  });

  // 4.3 — Paralelismo + Prefix Caching em runCloudAiPlanningAndEnrichment
  await runCheck('4.3 runCloudAiPlanningAndEnrichment executa Etapa 4 em paralelo com systemPrompt idêntico', async () => {
    const stage4SystemPrompts = [];
    let inflight = 0;
    let maxInflight = 0;
    let callIdx = 0;

    const server = http.createServer((req, res) => {
      if (req.url === '/v1/chat/completions' && req.method === 'POST') {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          callIdx++;
          const currentCall = callIdx;
          const parsedBody = JSON.parse(body);
          const isStage2 = currentCall === 1;
          if (!isStage2) {
            stage4SystemPrompts.push(parsedBody.messages[0].content);
            inflight++;
            if (inflight > maxInflight) maxInflight = inflight;
          }
          setTimeout(() => {
            if (!isStage2) inflight--;
            const content = isStage2
              ? JSON.stringify({
                  bgmRoute: 'global/bgm/up.mp3',
                  captionThemeId: 'hormozi-pop',
                  narrativeFormat: 'viral-short',
                  fullNarration: 'Narração completa de teste',
                  scenes: [1, 2, 3, 4, 5, 6].map((n) => ({
                    sceneIndex: n,
                    act: n === 1 ? 'hook' : n === 6 ? 'cta' : 'demo',
                    effectId: n % 2 === 0 ? 'cover-star' : 'spotlight',
                    spoken: `Fala ${n}`,
                  })),
                })
              : JSON.stringify({
                  enriched: [
                    { sceneIndex: 1, variablesOverride: { headline: 'H1' }, slotAssignments: { hero: 'publicSearch:studio' } },
                    { sceneIndex: 2, variablesOverride: { headline: 'H2' }, slotAssignments: { hero: 'publicSearch:office' } },
                    { sceneIndex: 3, variablesOverride: { headline: 'H3' }, slotAssignments: { hero: 'publicSearch:camera' } },
                  ],
                });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                model: 'qwen2.5-7b-instruct',
                choices: [{ message: { content } }],
                usage: {
                  prompt_tokens: 300,
                  completion_tokens: 80,
                  total_tokens: 380,
                  prompt_tokens_details: { cached_tokens: isStage2 ? 0 : 250 },
                },
              })
            );
          }, isStage2 ? 10 : 50);
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const prevBase = process.env.OSS_LLM_BASE_URL;
    process.env.OSS_LLM_BASE_URL = `http://127.0.0.1:${port}/v1`;

    try {
      const orch = loadTsWithMocks('lib/server/cloud-ai-orchestrator.ts', {
        '@/lib/compact-effects-index': { formatCompactEffectsForPrompt: () => '' },
        '@/lib/server/cloud-catalog-snapshot': {
          getLiveCloudCatalogSnapshot: async () => ({
            fetchedAtIso: '2026-01-01T00:00:00Z',
            models: [],
            effects: [],
            styles: [],
            animatedTexts: [],
            worlds: [],
            objects: [],
            characters: [],
            audioAssets: [],
            globalSettings: {},
          }),
          formatSnapshotAnimatedTexts: () => '',
          formatSnapshotAudioBgm: () => '',
          formatSnapshotAudioSfx: () => '',
          formatSnapshotAudioSfxOnly: () => '',
          formatSnapshotCharacters: () => '',
          formatSnapshotEffects: () => '',
          formatSnapshotModels: () => '',
          formatSnapshotObjects: () => '',
          formatSnapshotStyles: () => '',
          formatSnapshotWorlds: () => '',
        },
        '@/lib/server/prompt-templates-store': { getPromptTemplateOverride: async () => null },
        '@/lib/ai-telemetry/logger': { recordAiUsage: async () => {} },
        '@/lib/ai-telemetry/modelResolver': {
          fetchAiIntegrationsConfig: async () => ({}),
          resolveDefaultAiModel: (_c, _p, _t, d) => d,
        },
        '@/app/lib/firebase-admin': { adminDb: {} },
        '@google/genai': { GoogleGenAI: class {} },
        '@/lib/server/gemini-interactions': {
          DEFAULT_GEMINI_API_MODEL: 'gemma-4-26b-a4b-it',
          runGeminiInteraction: async () => ({ rawText: '{}', modelUsed: 'gemma-4-26b-a4b-it', usage: { promptTokens: 0, completionTokens: 0, cachedTokens: 0, thinkingTokens: 0, totalTokens: 0 }, latencyMs: 1 }),
        },
      });

      const result = await orch.runCloudAiPlanningAndEnrichment({
        brandName: 'VideoTurbo',
        title: 'Teste Paralelo',
        idea: 'Teste de paralelismo e prefix caching',
        styleId: 'neon-line',
        durationSec: 25,
        providerProfile: 'self_hosted_oss',
        uid: 'u1',
      });

      assert.strictEqual(result.scenes.length, 6);
      assert.strictEqual(stage4SystemPrompts.length, 2);
      assert.strictEqual(stage4SystemPrompts[0], stage4SystemPrompts[1], 'System prompts da Etapa 4 devem ser idênticos');
      assert.ok(maxInflight >= 2, `Esperada execução paralela na Etapa 4 (maxInflight=${maxInflight})`);
      for (let i = 1; i < result.scenes.length; i++) {
        assert.notStrictEqual(result.scenes[i].transitionIn, result.scenes[i - 1].transitionIn);
      }
    } finally {
      server.close();
      if (prevBase === undefined) delete process.env.OSS_LLM_BASE_URL;
      else process.env.OSS_LLM_BASE_URL = prevBase;
    }
  });

  // 4.4 — Cache normalizado em POST /api/v1/media/image
  await runCheck('4.4 POST /api/v1/media/image reaproveita cache normalizado com 0s GPU', async () => {
    const cacheStore = new Map();
    let gpuCalls = 0;
    const origFetch = global.fetch;
    const prevMediaUrl = process.env.AI_MEDIA_WORKER_URL;
    process.env.AI_MEDIA_WORKER_URL = 'http://mock-media.local';

    global.fetch = async () => {
      gpuCalls++;
      return {
        ok: true,
        status: 200,
        json: async () => ({ imageDataUrl: 'data:image/png;base64,AAAA', gpuSeconds: 1.8 }),
      };
    };

    try {
      const imgRoute = loadTsWithMocks('app/api/v1/media/image/route.ts', {
        '@/app/lib/firebase-admin': {
          adminDb: {
            collection: () => ({
              doc: (id) => ({
                get: async () => ({
                  exists: cacheStore.has(id),
                  data: () => cacheStore.get(id),
                }),
                set: async (data) => {
                  cacheStore.set(id, data);
                },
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
            enableDirectSignedMediaUpload: false,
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
          saveGeneratedMediaToStorage: async () => ({
            publicUrl: 'https://storage.example/img.png',
            storagePath: 'users/u1/images/img.png',
          }),
        },
      });

      const r1 = await imgRoute.POST(
        new Request('http://localhost/api/v1/media/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: '  Futuristic Studio!! ', aspectRatio: '9:16' }),
        })
      );
      assert.strictEqual(r1.status, 200);
      assert.strictEqual(gpuCalls, 1);
      assert.strictEqual(r1.body.cached, undefined);

      const r2 = await imgRoute.POST(
        new Request('http://localhost/api/v1/media/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: 'futuristic studio', aspectRatio: '9:16' }),
        })
      );
      assert.strictEqual(r2.status, 200);
      assert.strictEqual(r2.body.cached, true);
      assert.strictEqual(r2.body.gpuSeconds, 0);
      assert.strictEqual(gpuCalls, 1);
    } finally {
      global.fetch = origFetch;
      if (prevMediaUrl === undefined) delete process.env.AI_MEDIA_WORKER_URL;
      else process.env.AI_MEDIA_WORKER_URL = prevMediaUrl;
    }
  });

  console.log(`\nTEST_STAGE4_OK: ${passed} checks passaram com 100% de sucesso.`);
}

main().catch((err) => {
  console.error('\nTEST_STAGE4_FAIL:', err);
  process.exit(1);
});
