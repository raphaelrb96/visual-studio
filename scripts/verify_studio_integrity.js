#!/usr/bin/env node
/**
 * Visual Studio v8.0 — Etapa 21: Suíte Automatizada de Testes & Integridade Estrutural
 *
 * Valida em < 2s:
 * 1. Carregamento de todos os 7 catálogos (Estilos, Modelos, Efeitos, Textos, Mundos, Objetos, Personagens)
 * 2. Integridade referencial 100% (0 IDs quebrados entre Modelos -> Estilos/Mundos/Objetos/Personagens)
 * 3. Matriz Oficial de Herança de Marca v7.0 (Mundos e Personagens isolados de brandPalette)
 * 4. Testes unitários de resolveThreeStyleProfile (27 estilos), matchGltfClipForAction, extractPtBrVisemes, resolveActiveSpeechAt e renderizador v8
 * 5. (--live) Verificação HTTP 200 de todos os assets 3D/HDRI/GLB externos da Poly Haven / Khronos / Three.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('../node_modules/typescript');

const ROOT = path.resolve(__dirname, '..');
const noop = function () {};
const threeStub = new Proxy({}, { get: (_t, p) => (p === '__esModule' ? true : noop) });
const modCache = new Map();

function loadTs(relPath) {
  const abs = path.resolve(ROOT, relPath);
  if (modCache.has(abs)) return modCache.get(abs);
  const src = fs.readFileSync(abs, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  modCache.set(abs, mod.exports);

  const req = (r) => {
    if (
      r === 'three' ||
      r.startsWith('three/') ||
      r === '@pixiv/three-vrm' ||
      r.startsWith('firebase')
    ) {
      return threeStub;
    }
    let base = null;
    if (r.startsWith('.')) base = path.resolve(path.dirname(abs), r);
    else if (r.startsWith('@/')) base = path.resolve(ROOT, r.slice(2));
    if (base) {
      for (const c of [base + '.ts', path.join(base, 'index.ts'), base + '.js', base]) {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) {
          return c.endsWith('.ts') ? loadTs(path.relative(ROOT, c)) : require(c);
        }
      }
    }
    return require(r);
  };

  new Function('exports', 'require', 'module', out)(mod.exports, req, mod);
  modCache.set(abs, mod.exports);
  return mod.exports;
}

async function main() {
  const isLive = process.argv.includes('--live');
  let passed = 0;

  const check = (name, fn) => {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  };

  console.log('=== Visual Studio v8.0 — Suíte de Testes & Integridade ===');

  const { BUILTIN_VISUAL_STYLES } = loadTs('lib/visual-styles.ts');
  const { BUILTIN_VIDEO_MODELS } = loadTs('lib/video-models.ts');
  const { BUILTIN_ANIMATED_TEXT_PRESETS } = loadTs('lib/animated-text.ts');
  const { BUILTIN_PROCEDURAL_WORLDS } = loadTs('lib/procedural-world/environments.ts');
  const { BUILTIN_PROCEDURAL_OBJECTS } = loadTs('lib/procedural-world/objects.ts');
  const { BUILTIN_PROCEDURAL_CHARACTERS, matchGltfClipForAction } = loadTs('lib/procedural-world/characters.ts');
  const { resolveThreeStyleProfile } = loadTs('lib/procedural-world/pbr-engine.ts');
  const { extractPtBrVisemes, resolveActiveSpeechAt, buildFallbackSyncedWords } = loadTs('lib/tts-viseme-sync.ts');

  check('Catálogos carregados com contagem mínima oficial', () => {
    assert.strictEqual(BUILTIN_VISUAL_STYLES.length, 27, 'Deve haver 27 estilos');
    assert.ok(BUILTIN_VIDEO_MODELS.length >= 10, 'Deve haver >= 10 modelos');
    assert.ok(BUILTIN_ANIMATED_TEXT_PRESETS.length >= 14, 'Deve haver >= 14 textos animados');
    assert.ok(BUILTIN_PROCEDURAL_WORLDS.length >= 12, 'Deve haver >= 12 mundos');
    assert.ok(BUILTIN_PROCEDURAL_OBJECTS.length >= 19, 'Deve haver >= 19 objetos');
    assert.ok(BUILTIN_PROCEDURAL_CHARACTERS.length >= 15, 'Deve haver >= 15 personagens');
  });

  check('Integridade referencial 100% em todos os Modelos de Vídeo', () => {
    const styleIds = new Set(BUILTIN_VISUAL_STYLES.map((x) => x.id));
    const worldIds = new Set(BUILTIN_PROCEDURAL_WORLDS.map((x) => x.id));
    const objIds = new Set(BUILTIN_PROCEDURAL_OBJECTS.map((x) => x.id));
    const charIds = new Set(BUILTIN_PROCEDURAL_CHARACTERS.map((x) => x.id));

    for (const m of BUILTIN_VIDEO_MODELS) {
      assert.ok(styleIds.has(m.defaultStyleId), `Estilo inválido ${m.defaultStyleId} no modelo ${m.id}`);
      for (const s of m.scenes) {
        if (s.worldId) assert.ok(worldIds.has(s.worldId), `Mundo inválido ${s.worldId} em ${m.id}`);
        for (const p of s.propBindings || []) {
          assert.ok(objIds.has(p.propId), `Objeto inválido ${p.propId} em ${m.id}`);
        }
        for (const c of s.characterBindings || []) {
          assert.ok(charIds.has(c.characterId), `Personagem inválido ${c.characterId} em ${m.id}`);
        }
      }
    }
  });

  check('Matriz Oficial de Herança de Marca v7.0 (Mundos e Personagens isolados)', () => {
    const worldSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/ProceduralWorldRuntime.tsx'), 'utf8');
    const charSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/ProceduralCharacterRuntime.tsx'), 'utf8');
    const objSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/ProceduralObjectRuntime.tsx'), 'utf8');
    const txtSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/AnimatedTextRuntime.tsx'), 'utf8');

    assert.ok(!/brandPalette/.test(worldSrc), 'ProceduralWorldRuntime NÃO pode usar brandPalette');
    assert.ok(!/brandPalette/.test(charSrc), 'ProceduralCharacterRuntime NÃO pode usar brandPalette');
    assert.ok(/brandPalette/.test(objSrc), 'ProceduralObjectRuntime DEVE aceitar brandPalette');
    assert.ok(/brandPalette/.test(txtSrc), 'AnimatedTextRuntime DEVE aceitar brandPalette');
  });

  check('Pool WebGL Único ativo em todos os 3 runtimes 3D (Etapa 15)', () => {
    for (const f of [
      'components/studio/runtimes/ProceduralWorldRuntime.tsx',
      'components/studio/runtimes/ProceduralObjectRuntime.tsx',
      'components/studio/runtimes/ProceduralCharacterRuntime.tsx',
    ]) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      assert.ok(src.includes('getSharedWebGLPool'), `${f} deve usar getSharedWebGLPool`);
      assert.ok(!src.includes('new THREE.WebGLRenderer'), `${f} não deve instanciar WebGLRenderer próprio`);
    }
  });

  check('Mapeamento de todos os 27 Estilos para Shaders 3D (Etapa 18)', () => {
    const validModes = new Set(['pbr-realistic', 'toon-cel', 'clay-matte', 'wireframe-neon', 'retro-pixel']);
    for (const st of BUILTIN_VISUAL_STYLES) {
      const profile = resolveThreeStyleProfile(st);
      assert.ok(validModes.has(profile.shaderMode), `Shader inválido para ${st.id}`);
    }
    assert.strictEqual(resolveThreeStyleProfile(BUILTIN_VISUAL_STYLES.find((s) => s.id === 'pixar-3d')).shaderMode, 'pbr-realistic');
    assert.strictEqual(resolveThreeStyleProfile(BUILTIN_VISUAL_STYLES.find((s) => s.id === 'anime-hd')).shaderMode, 'toon-cel');
    assert.strictEqual(resolveThreeStyleProfile(BUILTIN_VISUAL_STYLES.find((s) => s.id === 'claymation')).shaderMode, 'clay-matte');
    assert.strictEqual(resolveThreeStyleProfile(BUILTIN_VISUAL_STYLES.find((s) => s.id === 'neon-line')).shaderMode, 'wireframe-neon');
    assert.strictEqual(resolveThreeStyleProfile(BUILTIN_VISUAL_STYLES.find((s) => s.id === 'pixel-art')).shaderMode, 'retro-pixel');
  });

  check('Mapeamento de AnimationClips .GLB (RobotExpressive)', () => {
    const clips = ['Idle', 'Walking', 'Running', 'Wave', 'Jump', 'Sitting', 'ThumbsUp'].map((name) => ({ name }));
    assert.strictEqual(matchGltfClipForAction(clips, 'walk-cycle').name, 'Walking');
    assert.strictEqual(matchGltfClipForAction(clips, 'run-cycle').name, 'Running');
    assert.strictEqual(matchGltfClipForAction(clips, 'wave-hand').name, 'Wave');
    assert.strictEqual(matchGltfClipForAction(clips, 'jump-celebrate').name, 'Jump');
    assert.strictEqual(matchGltfClipForAction(clips, 'sit-typing').name, 'Sitting');
  });

  check('Motor de Visemas PT-BR e Resolução de Fala (Etapa 17)', () => {
    assert.deepStrictEqual(extractPtBrVisemes('vídeo'), ['ih', 'ee', 'oh']);
    const fb = buildFallbackSyncedWords('Crie vídeos incríveis hoje');
    assert.strictEqual(fb.words.length, 4);
    const active = resolveActiveSpeechAt(fb.words, fb.words[0].startSec + 0.02);
    assert.strictEqual(active.isSpeaking, true);
    assert.strictEqual(active.wordIndex, 0);
  });

  check('Renderizador Determinístico v8.0 + Rota /stage-render + Guia /guide presentes (Etapas 16 e 23)', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'app/stage-render/page.tsx')));
    assert.ok(fs.existsSync(path.join(ROOT, 'render-engine/v8_deterministic_renderer.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'app/(dashboard)/guide/page.tsx')));
    const layoutSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/layout.tsx'), 'utf8');
    assert.ok(layoutSrc.includes("href: '/guide'"), 'Sidebar deve conter link para /guide');
    const v8 = require(path.join(ROOT, 'render-engine/v8_deterministic_renderer.js'));
    assert.deepStrictEqual(v8.resolveDimensions('9:16'), { width: 1080, height: 1920 });
    assert.deepStrictEqual(v8.resolveDimensions('16:9'), { width: 1920, height: 1080 });
  });

  if (isLive) {
    const urls = new Set();
    BUILTIN_PROCEDURAL_OBJECTS.forEach((o) => { if (o.model3dUrl) urls.add(o.model3dUrl); });
    BUILTIN_PROCEDURAL_WORLDS.forEach((w) => { if (w.hdriUrl) urls.add(w.hdriUrl); });
    BUILTIN_PROCEDURAL_CHARACTERS.forEach((c) => {
      if (c.model3dUrl) urls.add(c.model3dUrl);
      if (c.hdriUrl) urls.add(c.hdriUrl);
    });
    const results = await Promise.all(
      Array.from(urls).map(async (url) => {
        const res = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': 'VisualStudioAI/8.0' } });
        return { url, status: res.status };
      })
    );
    const bad = results.filter((r) => r.status !== 200);
    assert.strictEqual(bad.length, 0, `URLs com falha: ${JSON.stringify(bad)}`);
    passed++;
    console.log(`  [PASS] Verificação ao vivo de ${results.length}/${results.length} assets externos CC0 (HTTP 200)`);
  }

  console.log(`\nVERIFY_STUDIO_OK: ${passed} verificações passaram com 0 erros.`);
}

main().catch((err) => {
  console.error('\nVERIFY_STUDIO_FAIL:', err);
  process.exit(1);
});
