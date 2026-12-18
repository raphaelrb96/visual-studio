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

  check('Catálogos carregados com contagem mínima oficial v11.1 (33 estilos + Gato Curioso 2D)', () => {
    assert.strictEqual(SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS, true, 'Feature flag 2D deve estar ativa');
    assert.strictEqual(BUILTIN_VISUAL_STYLES.length, 33, 'Deve haver 33 estilos (27 + 6 do vídeo de referência)');
    assert.ok(BUILTIN_VIDEO_MODELS.length >= 10, 'Deve haver >= 10 modelos');
    assert.ok(BUILTIN_ANIMATED_TEXT_PRESETS.length >= 14, 'Deve haver >= 14 textos animados');
    assert.ok(BUILTIN_PROCEDURAL_WORLDS.length >= 12, 'Deve haver >= 12 ambientes 2D');
    assert.ok(BUILTIN_PROCEDURAL_OBJECTS.length >= 19, 'Deve haver >= 19 objetos 2D');
    assert.ok(BUILTIN_PROCEDURAL_CHARACTERS.length >= 13, 'Deve haver >= 13 personagens 2D');
    assert.ok(getProceduralCharacterById('char-cat-mascot'), 'Gato Curioso (char-cat-mascot) deve existir no catálogo global');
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

  check('Imersão Estrutural v11.1: 33 Estilos -> Motor Semântico + Geometria Real de Personagens', () => {
    const byId = new Map(BUILTIN_VISUAL_STYLES.map((s) => [s.id, s]));
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('comic-book')).archetype, 'comic-hq');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('crayon-drawing')).archetype, 'crayon-boil');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('needle-felt')).archetype, 'felt-wool');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('claymation')).archetype, 'clay-sculpt');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('rubber-hose')).archetype, 'rubber-hose-1930');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('sand-animation')).archetype, 'sand-amber');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('neon-line')).archetype, 'neon-cyber');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('hologram-scifi')).archetype, 'hologram-scifi');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('paper-cutout')).archetype, 'paper-cutout');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('blueprint-cad')).archetype, 'blueprint-cad');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('thermal-camera')).archetype, 'thermal-ir');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('matrix-terminal')).archetype, 'matrix-ascii');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('watercolor-art')).archetype, 'watercolor-wash');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('pixel-art')).archetype, 'pixel-retro');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('green-lcd-handheld')).archetype, 'lcd-gameboy');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('storybook')).archetype, 'storybook-gouache');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('cinematic-3d')).archetype, 'cinema-pbr');
    assert.strictEqual(resolveStudio2DStyleProfile(byId.get('pixar-3d')).archetype, 'pixar-soft');

    // Quantização temporal real
    assert.strictEqual(quantizeStyleTime(0.19, 'stepped-8bit'), 0.125);
    assert.strictEqual(quantizeStyleTime(0.19, 'stop-motion-12fps'), 2 / 12);

    // Prova que o MESMO Personagem (Gato Curioso) muda de GEOMETRIA, MATERIAL, CONTORNO E PALCO em cada estilo!
    const cat = getProceduralCharacterById('char-cat-mascot');
    const cNeon = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('neon-line'), 'aa', true);
    const cHolo = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('hologram-scifi'), 'aa', true);
    const cBlue = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('blueprint-cad'), 'aa', true);
    const cTherm = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('thermal-camera'), 'aa', true);
    const cMatx = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('matrix-terminal'), 'aa', true);
    const cPaper = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('paper-cutout'), 'aa', true);
    const cClay = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('claymation'), 'aa', true);
    const cPixel = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('pixel-art'), 'aa', true);
    const cBrick = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('toy-bricks'), 'aa', true);
    const cRubber = renderCharacter2DSvg(cat, 0.5, 'wave-hand', true, undefined, null, null, byId.get('rubber-hose'), 'aa', true);

    assert.ok(cNeon.includes('data-geometry-mode="neon-wireframe"') && cNeon.includes('#FF2A9D') && cNeon.includes('#0D051F'), 'Neon deve usar corpo escuro vazado + tubos neon');
    assert.ok(cHolo.includes('data-geometry-mode="hologram-mesh"') && cHolo.includes('-holomesh'), 'Holograma deve usar malha ciano translúcida');
    assert.ok(cBlue.includes('data-geometry-mode="blueprint-cad"') && cBlue.includes('1.78m') && cBlue.includes('#E8F4FF'), 'Blueprint deve usar cianótipo + cotas técnicas brancas');
    assert.ok(cTherm.includes('data-geometry-mode="thermal-ir"') && cTherm.includes('-thermal-hot') && cTherm.includes('FLIR'), 'Câmera Térmica deve usar gradiente FLIR e escala');
    assert.ok(cMatx.includes('data-geometry-mode="matrix-ascii"') && cMatx.includes('-matrixfill') && cMatx.includes('#00FF41'), 'Matrix deve usar matriz verde fósforo');
    assert.ok(cPaper.includes('data-geometry-mode="paper-cutout"') && cPaper.includes('-papershadow'), 'Papel Recortado deve usar sombras físicas por camada');
    assert.ok(cClay.includes('data-geometry-mode="clay-sculpt"') && cClay.includes('stroke="none"') && cClay.includes('-clay3d'), 'Claymation deve ter zero contorno preto + volume 3D');
    assert.ok(cPixel.includes('data-geometry-mode="pixel-grid"') && cPixel.includes('shape-rendering="crispEdges"'), 'Pixel Art deve usar construtor real em grade pixelada');
    assert.ok(cBrick.includes('data-geometry-mode="toy-brick"'), 'Toy Bricks deve usar geometria minifigure com pino');
    assert.ok(cRubber.includes('data-geometry-mode="rubber-hose"') && cRubber.includes('-sepia-boil'), 'Rubber Hose deve usar geometria 1930 + sépia');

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
  });

  check('Sistema Dual-Color v11.0 (ZERO logomarca automática em globais) + 6 Visemas PT-BR', () => {
    const testPalette = { primary: '#E11D48', accent: '#10B981' };
    const testLogo = 'https://example.com/brand-logo.png';

    const envSvg = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[0], 0.5, '9:16', testPalette, testLogo, BUILTIN_VISUAL_STYLES[0]);
    assert.ok(envSvg.includes('#E11D48'), 'Ambiente 2D deve aplicar paleta da marca nos telões/LEDs');
    assert.ok(!envSvg.includes('data-brand-logo="true"') && !envSvg.includes(testLogo), 'Ambiente 2D global NÃO deve injetar logomarca automaticamente');

    const objSvg = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[0], 0.5, testPalette, testLogo, BUILTIN_VISUAL_STYLES[0]);
    assert.ok(objSvg.includes('#E11D48'), 'Objeto 2D deve aplicar paleta da marca nos atributos adaptáveis');
    assert.ok(!objSvg.includes('data-brand-logo="true"') && !objSvg.includes(testLogo), 'Objeto 2D global NÃO deve injetar logomarca automaticamente');

    const visemes = ['sil', 'aa', 'ee', 'ih', 'oh', 'ou'];
    const outputs = new Set(
      visemes.map((v) => {
        const svg = renderCharacter2DSvg(BUILTIN_PROCEDURAL_CHARACTERS[0], 0.2, 'talk-gesture', true, undefined, testPalette, testLogo, null, v);
        assert.ok(!svg.includes('data-brand-logo="true"') && !svg.includes(testLogo), 'Personagem 2D global NÃO deve injetar logomarca automaticamente');
        return svg;
      })
    );
    assert.strictEqual(outputs.size, 6, 'Cada um dos 6 visemas PT-BR deve gerar SVG distinto');

    assert.deepStrictEqual(extractPtBrVisemes('vídeo'), ['ih', 'ee', 'oh']);
    const fb = buildFallbackSyncedWords('Crie vídeos incríveis hoje');
    assert.strictEqual(resolveActiveSpeechAt(fb.words, fb.words[0].startSec + 0.02).isSpeaking, true);
  });

  check('Etapa 1 & 2 v11.1: Sidebar com /styles + /media limpo sem card de marca + Prévias Animadas em /styles + Seletor Sofisticado', () => {
    const layoutSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/layout.tsx'), 'utf8');
    for (const href of ['/dashboard', '/guide', '/planning', '/engine', '/videos', '/templates', '/styles', '/media', '/brands', '/skills']) {
      assert.ok(layoutSrc.includes(`href: '${href}'`), `Sidebar deve conter ${href}`);
    }
    for (const href of ['/effects', '/animated-texts', '/worlds', '/objects', '/characters']) {
      assert.ok(!layoutSrc.includes(`href: '${href}'`), `Sidebar NÃO deve listar ${href}`);
    }

    const mediaSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/media/page.tsx'), 'utf8');
    assert.ok(!mediaSrc.includes('data-media-palette-switch="true"'), 'Switch de paleta deve estar oculto na sub-sidebar de /media');
    assert.ok(!mediaSrc.includes('useActiveBrand'), 'Card de marca deve ter sido removido do container de filtro de /media');
    assert.ok(!mediaSrc.includes("id: 'styles'"), 'Aba styles deve ter sido promovida para a sidebar principal');
    assert.ok(mediaSrc.includes('MediaHubProvider'), '/media deve envolver o container direito com MediaHubProvider');

    const stylesPageSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/styles/page.tsx'), 'utf8');
    assert.ok(stylesPageSrc.includes('AnimatedStyleShowcase'), '/styles deve usar prévias 2D animadas ao vivo (AnimatedStyleShowcase)');

    const navbarSrc = fs.readFileSync(path.join(ROOT, 'components/studio/DashboardTopNavbar.tsx'), 'utf8');
    assert.ok(!navbarSrc.includes('role="switch"'), 'Switch de paleta deve estar oculto no dropdown do cabeçalho');

    const toolbarSrc = fs.readFileSync(path.join(ROOT, 'components/studio/StylePreviewToolbar.tsx'), 'utf8');
    assert.ok(toolbarSrc.includes('data-style-selector="v11"') && toolbarSrc.includes('data-active-style-badge="true"'), 'StylePreviewToolbar deve usar o seletor customizado sofisticado v11 com badge ATIVO');
    assert.ok(!toolbarSrc.includes('<select') && !toolbarSrc.includes('role="switch"'), 'StylePreviewToolbar não deve usar <select> nativo nem switch de paleta');

    const headerPages = [
      'app/(dashboard)/effects/page.tsx',
      'app/(dashboard)/animated-texts/page.tsx',
      'app/(dashboard)/styles/page.tsx',
      'app/(dashboard)/worlds/page.tsx',
      'app/(dashboard)/objects/page.tsx',
      'app/(dashboard)/characters/page.tsx',
      'app/(dashboard)/templates/page.tsx',
      'components/studio/MediaFilesVaultPanel.tsx',
    ];
    for (const rel of headerPages) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(src.includes('ml-auto shrink-0'), `${rel} deve alinhar os botões do cabeçalho rentes à direita (ml-auto shrink-0)`);
    }

    const textRtSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/AnimatedTextRuntime.tsx'), 'utf8');
    assert.ok(textRtSrc.includes('useStyleGoogleFont') && textRtSrc.includes('styleContainerOverride') && textRtSrc.includes('buildStageBackdropMarkup'), 'AnimatedTextRuntime deve aplicar Google Fonts, backdrop e tokens estruturais do estilo');

    const compSrc = fs.readFileSync(path.join(ROOT, 'components/studio/SceneMasterCompositor.tsx'), 'utf8');
    assert.ok(compSrc.includes('useStyleGoogleFont') && compSrc.includes('L5: Camada Atmosférica'), 'SceneMasterCompositor deve incluir Google Fonts e camada atmosférica L5');
  });

  check('Etapa 2.5 v11.2: Super Timeline Padronizada (viewOnly) em TODOS os 7 Modais + Extrator 8-em-1 (Admin Global vs Marca)', () => {
    const unifiedSrc = fs.readFileSync(
      path.join(ROOT, 'components/studio/timeline/UnifiedStudioTimeline.tsx'),
      'utf8'
    );
    assert.ok(
      unifiedSrc.includes('viewOnly?: boolean') && unifiedSrc.includes('Modo Visualização'),
      'UnifiedStudioTimeline deve suportar modo viewOnly'
    );

    assert.ok(
      fs.existsSync(path.join(ROOT, 'components/studio/timeline/PreviewSuperTimeline.tsx')),
      'PreviewSuperTimeline.tsx deve existir'
    );

    const previewModals = [
      'app/(dashboard)/templates/page.tsx',
      'components/effects/EffectPreviewModal.tsx',
      'app/(dashboard)/styles/page.tsx',
      'app/(dashboard)/animated-texts/page.tsx',
      'app/(dashboard)/worlds/page.tsx',
      'app/(dashboard)/objects/page.tsx',
      'app/(dashboard)/characters/page.tsx',
    ];
    for (const rel of previewModals) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(
        src.includes('PreviewSuperTimeline'),
        `${rel} deve acoplar PreviewSuperTimeline abaixo da prévia animada`
      );
    }

    const skillSrc = fs.readFileSync(
      path.join(ROOT, '.agents/skills/design-system-extractor/SKILL.md'),
      'utf8'
    );
    for (const token of [
      'styles/{id}',
      'effects/{id}',
      'global_audio_assets/{id}',
      'animated_texts/{id}',
      'procedural_worlds/{id}',
      'procedural_objects/{id}',
      'procedural_characters/{id}',
      'video_models/{id}',
    ]) {
      assert.ok(skillSrc.includes(token), `SKILL design-system-extractor deve documentar ${token}`);
    }

    const extractApiSrc = fs.readFileSync(
      path.join(ROOT, 'app/api/studio/effects/extract/route.ts'),
      'utf8'
    );
    for (const col of [
      "collection('styles')",
      "collection('effects')",
      "collection('global_audio_assets')",
      "collection('animated_texts')",
      "collection('procedural_worlds')",
      "collection('procedural_objects')",
      "collection('procedural_characters')",
      "collection('video_models')",
      'requireAdmin',
    ]) {
      assert.ok(extractApiSrc.includes(col), `API extract deve incluir ${col}`);
    }

    assert.ok(
      fs.existsSync(path.join(ROOT, 'components/studio/ReferenceVideoExtractorModal.tsx')),
      'ReferenceVideoExtractorModal.tsx deve existir'
    );
    const adminCatalogSrc = fs.readFileSync(
      path.join(ROOT, 'components/admin/catalog/CatalogSectionView.tsx'),
      'utf8'
    );
    assert.ok(
      adminCatalogSrc.includes('ReferenceVideoExtractorModal') && adminCatalogSrc.includes('mode="admin"'),
      'Admin CatalogSectionView deve oferecer extração em modo admin (global)'
    );
    const templatesSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/templates/page.tsx'), 'utf8');
    assert.ok(
      templatesSrc.includes('ReferenceVideoExtractorModal') && templatesSrc.includes('mode="user"'),
      '/templates deve oferecer extração em modo user (usuário e marca)'
    );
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
