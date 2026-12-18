#!/usr/bin/env node
/**
 * Visual Studio v10.0 — Suíte Automatizada de Testes & Integridade Estrutural
 * (Imersão Ultra-Granulada 27 Estilos × 100% 2D × Dual-Color × Logos Full-Bleed × Sub-Sidebar /media)
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('../node_modules/typescript');

const ROOT = path.resolve(__dirname, '..');
const noop = function () {
  return [];
};
const stub = new Proxy({}, { get: (_t, p) => (p === '__esModule' ? true : noop) });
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
    if (r.startsWith('firebase') || r === 'react') return stub;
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
  let passed = 0;

  const check = (name, fn) => {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  };

  console.log('=== Visual Studio v10.0 — Suíte de Testes & Integridade (27 Estilos Ultra-Granulados) ===');

  const { BUILTIN_VISUAL_STYLES } = loadTs('lib/visual-styles.ts');
  const { BUILTIN_VIDEO_MODELS } = loadTs('lib/video-models.ts');
  const { BUILTIN_ANIMATED_TEXT_PRESETS } = loadTs('lib/animated-text.ts');
  const { BUILTIN_PROCEDURAL_WORLDS, renderEnvironment2DSvg, getProceduralWorldById } = loadTs(
    'lib/procedural-world/environments.ts'
  );
  const { BUILTIN_PROCEDURAL_OBJECTS, renderObject2DSvg, getProceduralObjectById } = loadTs(
    'lib/procedural-world/objects.ts'
  );
  const { BUILTIN_PROCEDURAL_CHARACTERS, renderCharacter2DSvg, getProceduralCharacterById } = loadTs(
    'lib/procedural-world/characters.ts'
  );
  const { resolveStudio2DStyleProfile, quantizeStyleTime } = loadTs('lib/studio-2d/style-shader-2d.ts');
  const { scoreBrandLogoCandidate } = loadTs('lib/brands-db.ts');
  const { extractPtBrVisemes, resolveActiveSpeechAt, buildFallbackSyncedWords } = loadTs(
    'lib/tts-viseme-sync.ts'
  );
  const { SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS } = loadTs('lib/feature-flags.ts');

  check('Catálogos carregados com contagem mínima oficial v10.0', () => {
    assert.strictEqual(SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS, true, 'Feature flag 2D deve estar ativa');
    assert.strictEqual(BUILTIN_VISUAL_STYLES.length, 27, 'Deve haver 27 estilos');
    assert.ok(BUILTIN_VIDEO_MODELS.length >= 10, 'Deve haver >= 10 modelos');
    assert.ok(BUILTIN_ANIMATED_TEXT_PRESETS.length >= 14, 'Deve haver >= 14 textos animados');
    assert.ok(BUILTIN_PROCEDURAL_WORLDS.length >= 12, 'Deve haver >= 12 ambientes 2D');
    assert.ok(BUILTIN_PROCEDURAL_OBJECTS.length >= 19, 'Deve haver >= 19 objetos 2D');
    assert.ok(BUILTIN_PROCEDURAL_CHARACTERS.length >= 12, 'Deve haver >= 12 personagens 2D');
  });

  check('Integridade referencial 100% em todos os Modelos de Vídeo', () => {
    const styleIds = new Set(BUILTIN_VISUAL_STYLES.map((x) => x.id));
    for (const m of BUILTIN_VIDEO_MODELS) {
      assert.ok(styleIds.has(m.defaultStyleId), `Estilo inválido ${m.defaultStyleId} no modelo ${m.id}`);
      assert.strictEqual(m.previewTopic, 'Geração de Vídeos com IA');
      for (const s of m.scenes) {
        if (s.worldId) assert.ok(getProceduralWorldById(s.worldId), `Ambiente inválido ${s.worldId} em ${m.id}`);
        for (const p of s.propBindings || []) {
          assert.ok(getProceduralObjectById(p.propId), `Objeto inválido ${p.propId} em ${m.id}`);
        }
        for (const c of s.characterBindings || []) {
          assert.ok(getProceduralCharacterById(c.characterId), `Personagem inválido ${c.characterId} em ${m.id}`);
        }
      }
    }
  });

  check('100% 2D sem Three.js / WebGL / VRM em Ambientes, Objetos e Personagens', () => {
    const files2d = [
      'lib/procedural-world/environments.ts',
      'lib/procedural-world/objects.ts',
      'lib/procedural-world/characters.ts',
      'components/studio/runtimes/ProceduralWorldRuntime.tsx',
      'components/studio/runtimes/ProceduralObjectRuntime.tsx',
      'components/studio/runtimes/ProceduralCharacterRuntime.tsx',
    ];
    for (const rel of files2d) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(!/from\s+['"]three['"]/.test(src), `${rel} não deve importar three`);
      assert.ok(!/WebGLRenderer/.test(src), `${rel} não deve usar WebGLRenderer`);
      assert.ok(!/@pixiv\/three-vrm/.test(src), `${rel} não deve importar @pixiv/three-vrm`);
    }
  });

  check('Fix da 3ª Logomarca (Revendy _bg > _alpha escuro) + Avatares 100% Full-Bleed sem padding', () => {
    const bgScore = scoreBrandLogoCandidate('brands/revendy/assets/logo/logo_revendy_bg.jpg', 'logo_revendy_bg.jpg');
    const alphaScore = scoreBrandLogoCandidate('brands/revendy/assets/logo/logo_revendy_alpha.png', 'logo_revendy_alpha.png');
    assert.ok(bgScore > alphaScore, `logo_revendy_bg.jpg (${bgScore}) deve superar logo_revendy_alpha.png (${alphaScore})`);

    const navbarSrc = fs.readFileSync(path.join(ROOT, 'components/studio/DashboardTopNavbar.tsx'), 'utf8');
    assert.ok(navbarSrc.includes('object-cover block') && navbarSrc.includes('p-0 m-0'), 'DashboardTopNavbar deve renderizar logo full-bleed sem padding');

    const brandsPageSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/brands/page.tsx'), 'utf8');
    assert.ok(brandsPageSrc.includes('object-cover block'), '/brands deve renderizar logo full-bleed');
  });

  check('Imersão Ultra-Granulada v10.0: 27 Estilos -> 16 Arquétipos + Quantização FPS + Transformação Real em SVG', () => {
    const byId = new Map(BUILTIN_VISUAL_STYLES.map((s) => [s.id, s]));
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('comic-book')).archetype, 'comic-hq');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('crayon-drawing')).archetype, 'crayon-boil');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('needle-felt')).archetype, 'felt-wool');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('claymation')).archetype, 'clay-sculpt');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('rubber-hose')).archetype, 'rubber-hose-1930');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('sand-animation')).archetype, 'sand-amber');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('neon-line')).archetype, 'neon-cyber');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('pixel-art')).archetype, 'pixel-retro');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('green-lcd-handheld')).archetype, 'lcd-gameboy');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('storybook')).archetype, 'storybook-gouache');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('cinematic-3d')).archetype, 'cinema-pbr');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('pixar-3d')).archetype, 'pixar-soft');

    // Quantização temporal real
    assert.strictEqual(quantizeStyleTime(0.19, 'stepped-8bit'), 0.125);
    assert.strictEqual(quantizeStyleTime(0.19, 'stop-motion-12fps'), 2 / 12);

    // Prova que o mesmo Ambiente, Objeto e Personagem se transformam estruturalmente entre estilos (não só cor!)
    const comicStyle = byId.get('comic-book');
    const lcdStyle = byId.get('green-lcd-handheld');
    const feltStyle = byId.get('needle-felt');
    const crayonStyle = byId.get('crayon-drawing');

    const envComic = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[0], 0.5, '9:16', null, null, comicStyle);
    const envLcd = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[0], 0.5, '9:16', null, null, lcdStyle);
    assert.ok(envComic.includes('-halftone') && envComic.includes('stroke-width="5"'), 'Ambiente Comic HQ deve aplicar halftone e moldura HQ');
    assert.ok(envLcd.includes('shape-rendering="crispEdges"') && envLcd.includes('-lcd'), 'Ambiente Green LCD deve aplicar crispEdges e matriz Game Boy');

    const objCrayon = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[0], 0.5, null, null, crayonStyle);
    const objFelt = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[0], 0.5, null, null, feltStyle);
    assert.ok(objCrayon.includes('feDisplacementMap') && objCrayon.includes('-boil'), 'Objeto Crayon deve aplicar line boil via feDisplacementMap');
    assert.ok(objFelt.includes('stroke-dasharray'), 'Objeto Needle Felt deve aplicar costura tracejada');

    const charComic = renderCharacter2DSvg(BUILTIN_PROCEDURAL_CHARACTERS[0], 0.5, 'talk-gesture', true, undefined, null, null, comicStyle, 'aa');
    const charRubber = renderCharacter2DSvg(BUILTIN_PROCEDURAL_CHARACTERS[0], 0.5, 'talk-gesture', true, undefined, null, null, byId.get('rubber-hose'), 'aa');
    assert.ok(charComic.includes('-hardshadow') && charComic.includes('-halftone'), 'Personagem Comic HQ deve aplicar sombra dura e halftone');
    assert.ok(charRubber.includes('-sepia-boil') && charRubber.includes('feColorMatrix'), 'Personagem Rubber Hose deve aplicar sépia 1930 + line boil');
  });

  check('Sistema Dual-Color + Slot de Logomarca Full-Bleed + 6 Visemas PT-BR', () => {
    const testPalette = { primary: '#E11D48', accent: '#10B981' };
    const testLogo = 'https://example.com/brand-logo.png';

    const envSvg = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[0], 0.5, '9:16', testPalette, testLogo, BUILTIN_VISUAL_STYLES[0]);
    assert.ok(envSvg.includes('data-brand-logo="true"') && envSvg.includes('xMidYMid slice'), 'Ambiente 2D deve renderizar logo full-bleed');

    const objSvg = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[0], 0.5, testPalette, testLogo, BUILTIN_VISUAL_STYLES[0]);
    assert.ok(objSvg.includes('#E11D48') && objSvg.includes('data-brand-logo="true"'));

    const visemes = ['sil', 'aa', 'ee', 'ih', 'oh', 'ou'];
    const outputs = new Set(
      visemes.map((v) =>
        renderCharacter2DSvg(BUILTIN_PROCEDURAL_CHARACTERS[0], 0.2, 'talk-gesture', true, undefined, testPalette, testLogo, null, v)
      )
    );
    assert.strictEqual(outputs.size, 6, 'Cada um dos 6 visemas PT-BR deve gerar SVG distinto');

    assert.deepStrictEqual(extractPtBrVisemes('vídeo'), ['ih', 'ee', 'oh']);
    const fb = buildFallbackSyncedWords('Crie vídeos incríveis hoje');
    assert.strictEqual(resolveActiveSpeechAt(fb.words, fb.words[0].startSec + 0.02).isSpeaking, true);
  });

  check('Sub-Sidebar de /media com Switch de Paleta + Sidebar limpa (9 itens) + Textos/Cenas com Google Fonts & L5', () => {
    const layoutSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/layout.tsx'), 'utf8');
    for (const href of ['/dashboard', '/guide', '/planning', '/engine', '/videos', '/templates', '/media', '/brands', '/skills']) {
      assert.ok(layoutSrc.includes(`href: '${href}'`), `Sidebar deve conter ${href}`);
    }
    for (const href of ['/effects', '/animated-texts', '/styles', '/worlds', '/objects', '/characters']) {
      assert.ok(!layoutSrc.includes(`href: '${href}'`), `Sidebar NÃO deve listar ${href}`);
    }

    const mediaSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/media/page.tsx'), 'utf8');
    assert.ok(mediaSrc.includes('data-media-palette-switch="true"'), 'Sub-sidebar de /media deve hospedar o switch da paleta nas prévias');
    assert.ok(mediaSrc.includes('MediaHubProvider'), '/media deve envolver o container direito com MediaHubProvider');

    const toolbarSrc = fs.readFileSync(path.join(ROOT, 'components/studio/StylePreviewToolbar.tsx'), 'utf8');
    assert.ok(toolbarSrc.includes('useIsInsideMediaHub'), 'StylePreviewToolbar deve omitir switch duplicado dentro de /media');

    const textRtSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/AnimatedTextRuntime.tsx'), 'utf8');
    assert.ok(textRtSrc.includes('useStyleGoogleFont') && textRtSrc.includes('styleContainerOverride'), 'AnimatedTextRuntime deve aplicar Google Fonts e tokens granulados do estilo');

    const compSrc = fs.readFileSync(path.join(ROOT, 'components/studio/SceneMasterCompositor.tsx'), 'utf8');
    assert.ok(compSrc.includes('useStyleGoogleFont') && compSrc.includes('L5: Camada Atmosférica'), 'SceneMasterCompositor deve incluir Google Fonts e camada atmosférica L5');
  });

  check('Buscador Iconify CC0 2D + Renderizador Determinístico + Guia /guide presentes', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'app/api/studio/assets-2d/search/route.ts')));
    assert.ok(fs.existsSync(path.join(ROOT, 'app/stage-render/page.tsx')));
    assert.ok(fs.existsSync(path.join(ROOT, 'render-engine/v8_deterministic_renderer.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'app/(dashboard)/guide/page.tsx')));
  });

  console.log(`\nVERIFY_STUDIO_V10_OK: ${passed} verificações passaram com 0 erros.`);
}

main().catch((err) => {
  console.error('\nVERIFY_STUDIO_V10_FAIL:', err);
  process.exit(1);
});
