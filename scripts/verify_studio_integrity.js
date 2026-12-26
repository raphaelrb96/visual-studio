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
    if (r.startsWith('firebase') || r === 'react' || r.includes('firebase-admin')) return stub;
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
  const { BUILTIN_VIDEO_MODELS, resolveSceneSfxCues } = loadTs('lib/video-models.ts');
  const { BUILTIN_ANIMATED_TEXT_PRESETS, validateTextReadingDuration } = loadTs('lib/animated-text.ts');
  const { SCENE_TRANSITION_LIST, computeSceneTransitionFrame } = loadTs('lib/studio-2d/motion-transitions.ts');
  const { monotone, springEase, mulberry32 } = loadTs('lib/studio-2d/motion-principles.ts');
  const { getCompactEffectsIndex } = loadTs('lib/compact-effects-index.ts');
  const {
    BUILTIN_PROCEDURAL_WORLDS,
    ENVIRONMENT_LOOK_PRESETS,
    ENVIRONMENT_PASS_META,
    buildPostProcessingCssFilter,
    extractSceneLightContext,
    renderEnvironment25dAtmosphereOverlaySvg,
    renderEnvironment2DSvg,
    getProceduralWorldById,
  } = loadTs('lib/procedural-world/environments.ts');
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

  check('Catálogos carregados com contagem oficial v12.0 (41 estilos + 12 Ambientes + 16 Modelos + 64 Efeitos + 16 Transições)', () => {
    assert.strictEqual(SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS, true, 'Feature flag 2D deve estar ativa');
    assert.strictEqual(BUILTIN_VISUAL_STYLES.length, 41, 'Deve haver 41 estilos (33 + 8 novos curados do Lemo)');
    assert.ok(BUILTIN_VIDEO_MODELS.length >= 16, 'Deve haver >= 16 modelos');
    assert.ok(BUILTIN_ANIMATED_TEXT_PRESETS.length >= 18, 'Deve haver >= 18 textos animados');
    assert.strictEqual(
      BUILTIN_PROCEDURAL_WORLDS.length,
      12,
      'Deve haver exatamente 12 ambientes oficiais (7 anteriores + 5 novos palcos 2D)'
    );
    assert.ok(BUILTIN_PROCEDURAL_OBJECTS.length >= 25, 'Deve haver >= 25 objetos 2D');
    assert.ok(BUILTIN_PROCEDURAL_CHARACTERS.length >= 16, 'Deve haver >= 16 personagens 2D');
    assert.ok(getCompactEffectsIndex().length >= 64, 'Deve haver >= 64 efeitos no índice compacto');
    assert.ok(SCENE_TRANSITION_LIST.length >= 16, 'Deve haver >= 16 transições oficiais');
    assert.ok(getProceduralCharacterById('char-cat-mascot'), 'Gato Curioso (char-cat-mascot) deve existir no catálogo global');
    assert.ok(getProceduralCharacterById('char-stick-explainer'), 'Stick Explainer deve existir no catálogo global');

    // Validação de matemática determinística + readcheck + transições v12.0
    const rngA = mulberry32(42);
    const rngB = mulberry32(42);
    assert.strictEqual(rngA(), rngB(), 'mulberry32 deve ser 100% determinístico');
    const curve = monotone([[0, 0], [0.5, 0.5], [1, 1]]);
    assert.ok(curve(0.5) >= 0.49 && curve(0.5) <= 0.51, 'monotone() deve interpolar suavemente');
    assert.ok(springEase(1) > 0.85, 'springEase() deve assentar próximo de 1');
    assert.strictEqual(validateTextReadingDuration('Teste rápido', 1.0).ok, false, 'readcheck deve detectar texto curto demais');
    const peel = computeSceneTransitionFrame({ transitionId: 'paper-peel', progress01: 0.5, stageW: 360, stageH: 640, uid: 'test' });
    assert.ok(peel.overlayMarkup.includes('peel-g'), 'Transição paper-peel deve gerar dobra cilíndrica');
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

    // Etapa 3: Reconstrução estrutural real em Ambientes 2D & Objetos 2D + sceneConfig / propConfig numéricos
    const envNeon = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[3], 0.5, '9:16', null, null, byId.get('neon-line'));
    const envHolo = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[0], 0.5, '9:16', null, null, byId.get('hologram-scifi'));
    const envBlue = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[2], 0.5, '9:16', null, null, byId.get('blueprint-cad'));
    const envTherm = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[1], 0.5, '9:16', null, null, byId.get('thermal-camera'));
    const envMatx = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[6], 0.5, '9:16', null, null, byId.get('matrix-terminal'));
    const envPaper = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[5], 0.5, '9:16', null, null, byId.get('paper-cutout'));
    const envClay = renderEnvironment2DSvg(BUILTIN_PROCEDURAL_WORLDS[5], 0.5, '9:16', null, null, byId.get('claymation'));
    const envCfgHigh = renderEnvironment2DSvg(
      { ...BUILTIN_PROCEDURAL_WORLDS[0], sceneConfig: { horizonPct: 58, cameraZoom: 1.25, lightingMood: 'dramatic' } },
      0.5,
      '9:16',
      null,
      null,
      byId.get('blueprint-cad')
    );

    assert.ok(envNeon.includes('data-geometry-mode="neon-wireframe"') && envNeon.includes('#FF2A9D'), 'Ambiente Neon deve renderizar arquitetura wireframe neon');
    assert.ok(envHolo.includes('data-geometry-mode="hologram-mesh"') && envHolo.includes('-holomesh'), 'Ambiente Holograma deve aplicar malha ciano e anel emissor');
    assert.ok(envBlue.includes('data-geometry-mode="blueprint-cad"') && envBlue.includes('CAD · 360×640'), 'Ambiente Blueprint deve incluir cotas CAD');
    assert.ok(envTherm.includes('data-geometry-mode="thermal-ir"') && envTherm.includes('FLIR · IR'), 'Ambiente Câmera Térmica deve incluir mapa FLIR e barra de calor');
    assert.ok(envMatx.includes('data-geometry-mode="matrix-ascii"') && envMatx.includes('#00FF41'), 'Ambiente Matrix deve aplicar grade verde fósforo');
    assert.ok(envPaper.includes('data-geometry-mode="paper-cutout"') && envPaper.includes('-papershadow'), 'Ambiente Papel Recortado deve aplicar sombras físicas por camada');
    assert.ok(envClay.includes('data-geometry-mode="clay-sculpt"') && envClay.includes('stroke="none"') && envClay.includes('-clay3d'), 'Ambiente Claymation deve ter zero contorno preto + volume 3D');
    assert.ok(envCfgHigh.includes('H-LINE 58%') && envCfgHigh.includes('-mood-dramatic'), 'sceneConfig numérico deve controlar horizonte, zoom e clima de iluminação');

    const objBlue = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[0], 0.5, null, null, byId.get('blueprint-cad'));
    const objHolo = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[2], 0.5, null, null, byId.get('hologram-scifi'));
    const objTherm = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[10], 0.5, null, null, byId.get('thermal-camera'));
    const objClay = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[7], 0.5, null, null, byId.get('claymation'));
    const objBrick = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[3], 0.5, null, null, byId.get('toy-bricks'));
    const objCustom = renderObject2DSvg(
      { ...BUILTIN_PROCEDURAL_OBJECTS[0], propConfig: { strokeScale: 1.8, shadowDepth: 0, glowIntensity: 1.4, motionSpeed: 2.0 } },
      0.5,
      null,
      null,
      byId.get('comic-book')
    );

    assert.ok(objBlue.includes('data-geometry-mode="blueprint-cad"') && objBlue.includes('180mm'), 'Objeto Blueprint deve incluir cota técnica 180mm');
    assert.ok(objHolo.includes('data-geometry-mode="hologram-mesh"') && objHolo.includes('-holomesh'), 'Objeto Holograma deve incluir base emissora e malha ciano');
    assert.ok(objTherm.includes('data-geometry-mode="thermal-ir"') && objTherm.includes('-obj-thermal-bar'), 'Objeto Câmera Térmica deve incluir gradiente FLIR');
    assert.ok(objClay.includes('data-geometry-mode="clay-sculpt"') && objClay.includes('stroke: none !important'), 'Objeto Claymation deve ter zero contorno preto');
    assert.ok(objBrick.includes('data-geometry-mode="toy-brick"') && objBrick.includes('#2563EB'), 'Objeto Toy Bricks deve incluir base ABS com pinos');
    assert.ok(!objCustom.includes('ellipse cx="120" cy="196"'), 'propConfig.shadowDepth=0 deve ocultar sombra de contato');

    const worldsPageSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/worlds/page.tsx'), 'utf8');
    assert.ok(worldsPageSrc.includes('Micro-Atributos do Cenário (Numéricos)') && worldsPageSrc.includes('parallaxDepth'), '/worlds deve expor sliders numéricos de sceneConfig');
    const objectsPageSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/objects/page.tsx'), 'utf8');
    assert.ok(objectsPageSrc.includes('Micro-Atributos do Objeto (Numéricos)') && objectsPageSrc.includes('motionAmplitude'), '/objects deve expor sliders numéricos de propConfig');
    const objRtSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/ProceduralObjectRuntime.tsx'), 'utf8');
    assert.ok(objRtSrc.includes('buildStageBackdropMarkup'), 'ProceduralObjectRuntime deve renderizar o palco dedicado do estilo ativo');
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

    const actionHeaderPages = [
      'app/(dashboard)/styles/page.tsx',
      'components/studio/MediaFilesVaultPanel.tsx',
    ];
    for (const rel of actionHeaderPages) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(src.includes('ml-auto shrink-0'), `${rel} deve alinhar os controles à direita (ml-auto shrink-0)`);
    }

    const mediaTabHeaderPages = [
      'app/(dashboard)/effects/page.tsx',
      'app/(dashboard)/animated-texts/page.tsx',
      'app/(dashboard)/worlds/page.tsx',
      'app/(dashboard)/objects/page.tsx',
      'app/(dashboard)/characters/page.tsx',
    ];
    for (const rel of mediaTabHeaderPages) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(src.includes('<HeaderStyleSelector'), `${rel} deve montar HeaderStyleSelector no canto direito do cabeçalho desktop`);
      assert.ok(!src.includes('<StylePreviewToolbar'), `${rel} não deve duplicar barra StylePreviewToolbar abaixo do cabeçalho`);
    }
    assert.ok(
      toolbarSrc.includes('export function HeaderStyleSelector') && toolbarSrc.includes('md:ml-auto md:shrink-0'),
      'HeaderStyleSelector deve alinhar o seletor de estilo à direita no desktop e abaixo no mobile'
    );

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
  });

  check('Etapa 4 v11.4: Modais Fullscreen + Timeline Redimensionável + Camadas Transparentes + Modelos Reconstruídos + Áudio Separado', () => {
    // 1. StudioFullscreenPreviewModal + todos os 7 modais usando-o
    const fsModalSrc = fs.readFileSync(
      path.join(ROOT, 'components/studio/StudioFullscreenPreviewModal.tsx'),
      'utf8'
    );
    assert.ok(
      fsModalSrc.includes('fixed inset-0') &&
        fsModalSrc.includes('ResizeObserver') &&
        fsModalSrc.includes('data-modal-format-selector="true"') &&
        fsModalSrc.includes('data-timeline-resizer="true"') &&
        fsModalSrc.includes('minTimelineHeight') &&
        fsModalSrc.includes('maxTimelineHeight'),
      'StudioFullscreenPreviewModal deve ser fullscreen 100vwx100vh com ResizeObserver, seletor de formato e timeline redimensionável com clamp min/max'
    );

    const allSevenModals = [
      'app/(dashboard)/templates/page.tsx',
      'components/effects/EffectPreviewModal.tsx',
      'app/(dashboard)/styles/page.tsx',
      'app/(dashboard)/animated-texts/page.tsx',
      'app/(dashboard)/worlds/page.tsx',
      'app/(dashboard)/objects/page.tsx',
      'app/(dashboard)/characters/page.tsx',
    ];
    for (const rel of allSevenModals) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(
        src.includes('StudioFullscreenPreviewModal'),
        `${rel} deve usar StudioFullscreenPreviewModal (tela cheia + formato + timeline arrastável)`
      );
    }

    // 2. Botões removidos nas 5 abas da Biblioteca de Mídia
    const effectsSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/effects/page.tsx'), 'utf8');
    assert.ok(!effectsSrc.includes('Sincronizar no Banco') && !effectsSrc.includes('Extrair Efeitos de Vídeo'), '/effects deve remover botões de sincronizar e extrair');
    const textsSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/animated-texts/page.tsx'), 'utf8');
    assert.ok(!textsSrc.includes('Sincronizar no Banco') && !textsSrc.includes('Criar Texto com IA'), '/animated-texts deve remover botões de sincronizar e criar texto com IA');
    const worldsSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/worlds/page.tsx'), 'utf8');
    assert.ok(!worldsSrc.includes('Criar Ambiente com IA') && !worldsSrc.includes('Sincronizar ('), '/worlds deve remover botões de criar ambiente e sincronizar');
    const objectsSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/objects/page.tsx'), 'utf8');
    assert.ok(!objectsSrc.includes('Criar Objeto com IA') && !objectsSrc.includes('Buscar 200k+ Vetores') && !objectsSrc.includes('Sincronizar ('), '/objects deve remover botões de criar objeto, sincronizar e buscar vetores');
    const charsSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/characters/page.tsx'), 'utf8');
    assert.ok(!charsSrc.includes('Criar Personagem com IA') && !charsSrc.includes('Sincronizar ('), '/characters deve remover botões de criar personagem e sincronizar');

    // 3. Objetos e Personagens 100% transparentes quando includeStageBackdrop === false (sobreposição em vídeos!)
    const byId = new Map(BUILTIN_VISUAL_STYLES.map((s) => [s.id, s]));
    const objOverlaySvg = renderObject2DSvg(BUILTIN_PROCEDURAL_OBJECTS[0], 0.5, null, null, byId.get('blueprint-cad'), false);
    assert.ok(
      objOverlaySvg.includes('data-transparent-overlay="true"') &&
        !objOverlaySvg.includes('180mm') &&
        !objOverlaySvg.includes('stroke-width="5"'),
      'Objeto em sobreposição (includeStageBackdrop=false) deve ser 100% transparente sem moldura/backdrop'
    );
    const charOverlaySvg = renderCharacter2DSvg(
      BUILTIN_PROCEDURAL_CHARACTERS[0],
      0.5,
      'wave-hand',
      true,
      undefined,
      null,
      null,
      byId.get('comic-book'),
      'aa',
      false
    );
    assert.ok(
      charOverlaySvg.includes('data-transparent-overlay="true"') &&
        !charOverlaySvg.includes('stroke-width="5"') &&
        !charOverlaySvg.includes('width="240" height="296"'),
      'Personagem em sobreposição (includeStageBackdrop=false) NÃO deve trazer caixa de overlay/backdrop'
    );

    // 4. Text wrapping + Brand-first neutral contrast + reserveCaptionFooter
    const fxFrameSrc = fs.readFileSync(path.join(ROOT, 'components/effects/EffectStageFrame.tsx'), 'utf8');
    assert.ok(
      fxFrameSrc.includes('brandPriorityMode') &&
        fxFrameSrc.includes('reserveCaptionFooter') &&
        fxFrameSrc.includes('blankMediaSlots') &&
        fxFrameSrc.includes('overflow-wrap:anywhere'),
      'EffectStageFrame deve suportar brandPriorityMode, reserveCaptionFooter, blankMediaSlots e text-wrap guard'
    );
    const animTxtSrc = fs.readFileSync(path.join(ROOT, 'components/studio/runtimes/AnimatedTextRuntime.tsx'), 'utf8');
    assert.ok(
      animTxtSrc.includes('brandPriorityMode') &&
        animTxtSrc.includes("overflowWrap: 'anywhere'") &&
        animTxtSrc.includes('contrastOnHex'),
      'AnimatedTextRuntime deve garantir brandPriorityMode, text-wrap seguro e contraste oposto'
    );

    // 5. Separação multi-camada de áudio na Super Timeline dos Modelos (A1 Narração + A2/A3 SFX separados)
    const previewTlSrc = fs.readFileSync(
      path.join(ROOT, 'components/studio/timeline/PreviewSuperTimeline.tsx'),
      'utf8'
    );
    assert.ok(
      previewTlSrc.includes("addTrack('trk_voice', 'A1', 'Narração PT-BR (Voz)', 'audio')") &&
        previewTlSrc.includes('SFX Transição & Impacto') &&
        previewTlSrc.includes('SFX Interface & Destaque'),
      'buildModelPreviewTimeline deve separar Narração (A1) e categorias de SFX (A2/A3) sem empilhar tudo numa única camada'
    );

    // 6. Todos os 10 Modelos reconstruídos sem referências 3D legadas + slots visuais em branco + narração PT-BR ao vivo
    const modelsRawSrc = fs.readFileSync(path.join(ROOT, 'lib/video-models.ts'), 'utf8');
    assert.ok(!/Three\.js|FogExp2|3d-procedural|mundo 3D/i.test(modelsRawSrc), 'lib/video-models.ts não deve conter referências 3D/Three.js legadas');
    for (const m of BUILTIN_VIDEO_MODELS) {
      assert.strictEqual(m.schemaVersion, '2.0.0', `Modelo ${m.id} deve estar no schemaVersion 2.0.0`);
      for (const sc of m.scenes) {
        assert.ok(sc.narrationText && sc.narrationText.trim().length > 10, `Cena ${sc.order} de ${m.id} deve ter narração PT-BR`);
        for (const p of sc.propBindings || []) {
          assert.ok((p.yPct ?? 30) <= 55, `Objeto em ${m.id} cena ${sc.order} não pode invadir faixa da legenda`);
        }
        for (const c of sc.characterBindings || []) {
          const bp = getProceduralCharacterById(c.characterId);
          if (bp?.framing !== 'editorial-bust') {
            assert.ok(
              (c.yPct ?? 80) >= 74 && (c.yPct ?? 80) <= 84,
              `Personagem full-body em ${m.id} cena ${sc.order} deve estar ancorado no chão (74%–84%), nunca flutuando`
            );
          }
        }
      }
    }

    // 7. v11.5 Palco Virtual Proporcional + Avatares Aterrados + Ambientes sem duplo overlay
    const vsSrc = fs.readFileSync(path.join(ROOT, 'components/studio/VirtualStageCanvas.tsx'), 'utf8');
    assert.ok(
      vsSrc.includes('ResizeObserver') && vsSrc.includes('data-virtual-stage="v11.5"'),
      'VirtualStageCanvas deve escalar todo o palco proporcionalmente via ResizeObserver'
    );
    const compSrc2 = fs.readFileSync(path.join(ROOT, 'components/studio/SceneMasterCompositor.tsx'), 'utf8');
    assert.ok(
      compSrc2.includes('<VirtualStageCanvas') &&
        compSrc2.includes('data-character-anchor="bottom-bust"') &&
        compSrc2.includes('data-character-anchor="floor"') &&
        compSrc2.includes('includeOverlay={false}'),
      'SceneMasterCompositor deve usar VirtualStageCanvas, ancorar avatares no chão/base e evitar duplo overlay em ambientes'
    );
    const editorSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/video-editor/page.tsx'), 'utf8');
    assert.ok(
      editorSrc.includes('<VirtualStageCanvas') || editorSrc.includes('<SuperVideoEditor'),
      '/video-editor deve renderizar via VirtualStageCanvas ou SuperVideoEditor unificado'
    );
    assert.ok(
      !fxFrameSrc.includes('repeating-linear-gradient'),
      'EffectStageFrame não deve aplicar listras diagonais feias sobre placeholders limpos'
    );

    const templatesSrc = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/templates/page.tsx'), 'utf8');
    const stylesSrcClean = fs.readFileSync(path.join(ROOT, 'app/(dashboard)/styles/page.tsx'), 'utf8');
    assert.ok(
      templatesSrc.includes('activeScene?.narrationAudioUrl') &&
        templatesSrc.includes('activeScene?.narrationWords') &&
        templatesSrc.includes('resolveSceneSfxCues') &&
        templatesSrc.includes('mediaOverrides={null}') &&
        !templatesSrc.includes('model-narrations-manifest') &&
        !templatesSrc.includes('/api/studio/tts-sync') &&
        !templatesSrc.includes('Gerando Voz PT-BR') &&
        !templatesSrc.includes('Sincronizar Modelos no Banco') &&
        !templatesSrc.includes('Extrair Modelo de Vídeo') &&
        !templatesSrc.includes('ensureMediaForQuery'),
      '/templates deve consumir narração PT-BR e words diretamente da nuvem (Firestore/Storage), garantir SFX em todas as cenas, manter mediaOverrides={null} e remover botões de sincronizar/extrair'
    );
    assert.ok(
      !stylesSrcClean.includes('Sincronizar ') && !stylesSrcClean.includes('handleSeedStyles'),
      '/styles não deve exibir botão administrativo de sincronizar no banco'
    );

    // 10. v11.9 Cloud-First ADM + Narrativa-Primeiro + SFX Garantidos + Palco Responsivo Full-Bleed
    assert.ok(
      !fs.existsSync(path.join(ROOT, 'lib/model-narrations-manifest.ts')) &&
        !fs.existsSync(path.join(ROOT, 'public/audio/model-narrations')),
      'Narrações NÃO devem ficar hardcoded no código/public local — devem viver no Firebase Storage + Firestore'
    );
    const cloudNarrSvcSrc = fs.readFileSync(
      path.join(ROOT, 'lib/server/model-narration-cloud.ts'),
      'utf8'
    );
    assert.ok(
      cloudNarrSvcSrc.includes('syncModelNarrationsToCloud') &&
        cloudNarrSvcSrc.includes('computeNarrationHash') &&
        cloudNarrSvcSrc.includes("collection('global_audio_assets')"),
      'model-narration-cloud.ts deve sincronizar narrações por hash no Firebase Storage + global_audio_assets'
    );
    const narrStreamSrc = fs.readFileSync(
      path.join(ROOT, 'app/api/studio/narrations/[assetId]/route.ts'),
      'utf8'
    );
    assert.ok(
      narrStreamSrc.includes('Accept-Ranges') && narrStreamSrc.includes('status: 206'),
      '/api/studio/narrations/[assetId] deve suportar HTTP Range 206 para seek instantâneo da nuvem'
    );
    const adminCatApiSrc = fs.readFileSync(
      path.join(ROOT, 'app/api/admin/catalog/route.ts'),
      'utf8'
    );
    assert.ok(
      adminCatApiSrc.includes('export async function PUT') &&
        adminCatApiSrc.includes('syncModelNarrationsToCloud'),
      'PUT /api/admin/catalog deve salvar edições do ADM ao vivo no Firestore e sincronizar narrações automaticamente na nuvem'
    );
    const studioApis = [
      'app/api/studio/models/route.ts',
      'app/api/studio/worlds/route.ts',
      'app/api/studio/effects/route.ts',
      'app/api/studio/styles/route.ts',
      'app/api/studio/objects/route.ts',
      'app/api/studio/characters/route.ts',
      'app/api/studio/animated-texts/route.ts',
    ];
    for (const rel of studioApis) {
      const apiSrc = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(
        apiSrc.includes("dynamic = 'force-dynamic'") && apiSrc.includes('isActive === false'),
        `${rel} deve ser force-dynamic (Firestore-first) e respeitar desativação via ADM (isActive === false)`
      );
    }

    let totalScenesChecked = 0;
    for (const m of BUILTIN_VIDEO_MODELS) {
      for (const sc of m.scenes) {
        const resolvedCues = resolveSceneSfxCues(sc, null);
        assert.ok(resolvedCues.length >= 2, `Cena ${sc.order} de ${m.id} deve ter >= 2 SFX garantidos`);
        totalScenesChecked++;
      }
    }
    assert.ok(totalScenesChecked >= 75, `Todas as 75 cenas dos 10 modelos devem estar cobertas (atual: ${totalScenesChecked})`);
    assert.ok(
      fxFrameSrc.includes("aspectRatio === '16:9' ? 640") &&
        fxFrameSrc.includes('applyResponsiveReflow') &&
        fxFrameSrc.includes('fx-landscape-row'),
      'EffectStageFrame deve ser 100% responsivo em 16:9 e 1:1 sem criar faixas vazias nas laterais'
    );
    assert.ok(
      compSrc2.includes('isLandscapeSplit'),
      'SceneMasterCompositor deve realocar elementos horizontalmente em 16:9'
    );

    // 8. v11.6 6 Palcos Minimalistas de Estúdio + Cenário 2.5D Gerado por IA + Calibração de Chão (groundPlane)
    const expectedWorldIds = [
      'world-minimal-dark-studio',
      'world-editorial-paper',
      'world-blueprint-grid',
      'world-infinity-cyclorama',
      'world-cinema-bokeh',
      'world-minimal-collage-layers',
      'world-ai-scenic-25d',
    ];
    for (const wid of expectedWorldIds) {
      assert.ok(getProceduralWorldById(wid), `Ambiente v11.6 ${wid} deve existir`);
    }
    // Compatibilidade retroativa de IDs legados -> novos palcos minimalistas
    assert.strictEqual(
      getProceduralWorldById('world-studio-editorial')?.id,
      'world-infinity-cyclorama',
      'Alias legado world-studio-editorial deve resolver para world-infinity-cyclorama'
    );
    assert.strictEqual(
      getProceduralWorldById('world-cartoon-forest')?.id,
      'world-minimal-collage-layers',
      'Alias legado world-cartoon-forest deve resolver para world-minimal-collage-layers'
    );
    const cyc = getProceduralWorldById('world-infinity-cyclorama');
    const scenic25d = getProceduralWorldById('world-ai-scenic-25d');
    assert.ok(
      cyc?.groundPlane?.hasFixedFloor === true && cyc.groundPlane.groundY >= 74 && cyc.groundPlane.groundY <= 84,
      'Ciclorama Infinito deve declarar groundPlane.hasFixedFloor=true e groundY calibrado'
    );
    assert.ok(
      scenic25d?.groundPlane?.hasFixedFloor === true && scenic25d.renderMode === 'ultrarealistic-photo-2.5d',
      'Cenário 2.5D IA deve suportar renderMode ultrarealistic-photo-2.5d e groundPlane calibrado'
    );
    const worldRtSrc = fs.readFileSync(
      path.join(ROOT, 'components/studio/runtimes/ProceduralWorldRuntime.tsx'),
      'utf8'
    );
    assert.ok(
      worldRtSrc.includes('showFloorGuide') && worldRtSrc.includes('data-floor-calibration-guide="true"'),
      'ProceduralWorldRuntime deve renderizar guia visual de calibração de chão quando showFloorGuide=true'
    );
    assert.ok(
      worldsSrc.includes('Linha do Chão (Pés)') &&
        worldsSrc.includes('/api/studio/generate-ai-image') &&
        worldsSrc.includes('Chão Calibrado'),
      '/worlds deve oferecer calibração de linha do chão e geração de cenário 2.5D por IA'
    );
    assert.ok(
      compSrc2.includes('resolvedWorld?.groundPlane?.groundY') &&
        compSrc2.includes('contactShadowOpacity'),
      'SceneMasterCompositor deve ancorar avatares usando groundPlane.groundY e contactShadowOpacity do ambiente'
    );
    const worldsApiSrc = fs.readFileSync(path.join(ROOT, 'app/api/studio/worlds/route.ts'), 'utf8');
    assert.ok(
      worldsApiSrc.includes("WORLD_CATALOG_VERSION = '11.7.0'") &&
        worldsApiSrc.includes('LEGACY_RETIRED_BUILTIN_WORLD_IDS'),
      'GET /api/studio/worlds deve filtrar ambientes clip-art builtin legados da versão anterior'
    );

    // 9. v11.7 Pipeline Cinematográfico de 8 Camadas (1 model -> 8 post-processing)
    assert.strictEqual(ENVIRONMENT_PASS_META.length, 8, 'Devem existir exatamente 8 camadas oficiais no pipeline de ambiente');
    assert.deepStrictEqual(
      ENVIRONMENT_PASS_META.map((p) => p.badge),
      ['1 model', '2 base colour', '3 texture', '4 shading', '5 lighting', '6 fog', '7 rain', '8 post-processing'],
      'As 8 pílulas oficiais do pipeline devem seguir exatamente a ordem 1 model -> 8 post-processing'
    );
    assert.ok(ENVIRONMENT_LOOK_PRESETS.length >= 6, 'Devem existir >= 6 presets rápidos de look de 8 camadas');

    const wetPreset = ENVIRONMENT_LOOK_PRESETS.find((p) => p.id === 'wet-noir-rain');
    assert.ok(wetPreset, 'Preset wet-noir-rain deve existir');
    const worldWith8Passes = { ...cyc, renderPipeline: wetPreset.pipeline };
    const svgStage1 = renderEnvironment2DSvg(worldWith8Passes, 1.2, '9:16', null, null, null, true, 1);
    const svgStage8 = renderEnvironment2DSvg(worldWith8Passes, 1.2, '9:16', null, null, null, true, 8);
    assert.ok(
      svgStage1.includes('data-env-pass="1-model"') &&
        !svgStage1.includes('data-env-pass="3-texture"') &&
        !svgStage1.includes('data-env-pass="7-weather"') &&
        !svgStage1.includes('data-env-pass="8-post-processing"'),
      'Estágio progressivo 1 (model) deve renderizar apenas blockout estrutural sem textura, chuva nem post-processing'
    );
    for (const token of [
      'data-pipeline-passes="8"',
      'data-env-pass="1-model"',
      'data-env-pass="3-texture"',
      'data-env-pass="4-shading"',
      'data-env-pass="5-lighting"',
      'data-env-pass="6-fog"',
      'data-env-pass="7-weather"',
      'data-env-pass="8-post-processing"',
    ]) {
      assert.ok(svgStage8.includes(token), `Estágio 8 completo deve incluir ${token}`);
    }
    assert.ok(
      buildPostProcessingCssFilter(wetPreset.pipeline.postProcessing).includes('contrast('),
      'buildPostProcessingCssFilter deve gerar filtro CSS de pós-processamento'
    );
    const overlay25d = renderEnvironment25dAtmosphereOverlaySvg(
      { ...scenic25d, renderPipeline: wetPreset.pipeline },
      1.2,
      '9:16',
      null,
      null,
      8
    );
    assert.ok(
      overlay25d.svg.includes('data-env-pass="7-weather"') &&
        overlay25d.svg.includes('data-env-pass="6-fog"') &&
        overlay25d.svg.includes('data-env-pass="8-post-processing"'),
      'Cenários 2.5D (foto/vídeo) também devem receber camadas de textura, shading, lighting, fog, rain e post-processing'
    );
    const pipeInspectorSrc = fs.readFileSync(
      path.join(ROOT, 'components/studio/EnvironmentPipelineInspector.tsx'),
      'utf8'
    );
    assert.ok(
      pipeInspectorSrc.includes('data-environment-pipeline-inspector="v11.7"') &&
        pipeInspectorSrc.includes('Comparar 1→8') &&
        pipeInspectorSrc.includes('dofBlur') &&
        pipeInspectorSrc.includes('painted-toon') &&
        worldsSrc.includes('<EnvironmentPipelineInspector'),
      '/worlds deve montar o EnvironmentPipelineInspector com Comparar 1→8, DoF e Painted Toon'
    );

    // 11. v11.10 Receitas cartoon-3d-short -> Skill cartoon-world-director + Painted Toon + DoF + SceneLightContext
    assert.ok(
      fs.existsSync(path.join(ROOT, '.agents/skills/cartoon-world-director/SKILL.md')),
      'Skill .agents/skills/cartoon-world-director/SKILL.md deve existir'
    );
    const paintedDay = ENVIRONMENT_LOOK_PRESETS.find((p) => p.id === 'painted-toon-day');
    const paintedGolden = ENVIRONMENT_LOOK_PRESETS.find((p) => p.id === 'painted-toon-golden');
    assert.ok(
      paintedDay && paintedGolden,
      'ENVIRONMENT_LOOK_PRESETS deve incluir painted-toon-day e painted-toon-golden'
    );
    const goldenWorld = { ...cyc, renderPipeline: paintedGolden.pipeline };
    const goldenEnvSvg = renderEnvironment2DSvg(goldenWorld, 1.0, '9:16', null, null, null, true, 8);
    assert.ok(
      goldenEnvSvg.includes('data-dof-plane="far"') &&
        goldenEnvSvg.includes('-dof-blur') &&
        goldenEnvSvg.includes('data-env-pass="painted-sky"') &&
        goldenEnvSvg.includes('#241726') &&
        goldenEnvSvg.includes('rgba(91,81,115'),
      'Ambiente painted-toon-golden deve aplicar DoF seletivo no fundo, nuvens pintadas/sol, tinta plum #241726 e sombra violeta #5B5173'
    );
    const goldenLight = extractSceneLightContext(goldenWorld);
    assert.strictEqual(goldenLight.mood, 'golden-hour', 'extractSceneLightContext deve detectar golden-hour');
    assert.strictEqual(goldenLight.shadowColor, '#5B5173', 'Sombra golden-hour deve ser violeta estilizado #5B5173');

    const catLitSvg = renderCharacter2DSvg(
      getProceduralCharacterById('char-cat-mascot'),
      0.5,
      'walk-cycle',
      true,
      undefined,
      null,
      null,
      null,
      'aa',
      false,
      goldenLight
    );
    assert.ok(
      catLitSvg.includes('data-scene-light-mood="golden-hour"') &&
        catLitSvg.includes('#241726') &&
        catLitSvg.includes('-plum-ink-weight') &&
        catLitSvg.includes('-scene-shade'),
      'Personagem 2D deve absorver SceneLightContext (rim light, sombra #5B5173 e contorno plum ponderado #241726)'
    );

    const objLitSvg = renderObject2DSvg(
      BUILTIN_PROCEDURAL_OBJECTS[0],
      0.5,
      null,
      null,
      null,
      false,
      goldenLight
    );
    assert.ok(
      objLitSvg.includes('data-scene-light-mood="golden-hour"') &&
        objLitSvg.includes('#241726') &&
        objLitSvg.includes('-plum-ink-weight'),
      'Objeto 2D deve absorver SceneLightContext e contorno plum ponderado #241726'
    );

    assert.ok(
      compSrc2.includes('extractSceneLightContext') &&
        compSrc2.includes('sceneLight={sceneLight}'),
      'SceneMasterCompositor deve extrair SceneLightContext do ambiente e passar para personagens e objetos'
    );
    const stageCompSrc = fs.readFileSync(
      path.join(ROOT, 'components/studio/editor/TimelineStageCompositor.tsx'),
      'utf8'
    );
    assert.ok(
      (editorSrc.includes('extractSceneLightContext') &&
        editorSrc.includes('sceneLight={editorSceneLight}')) ||
        (stageCompSrc.includes('extractSceneLightContext') &&
          stageCompSrc.includes('sceneLight={editorSceneLight}')),
      '/video-editor deve propagar editorSceneLight do ambiente para personagens e objetos'
    );
  });

  check('Buscador Iconify CC0 2D + Renderizador Determinístico + Guia /guide presentes', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'app/api/studio/assets-2d/search/route.ts')));
    assert.ok(fs.existsSync(path.join(ROOT, 'app/stage-render/page.tsx')));
    assert.ok(fs.existsSync(path.join(ROOT, 'render-engine/v8_deterministic_renderer.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'app/(dashboard)/guide/page.tsx')));
  });

  check('v12.0 Admin Studio: Rotas principais + 7 Editores Imersivos + Storage Explorer + Integrações', () => {
    const requiredRoutes = [
      'app/(admin)/admin/page.tsx',
      'app/(admin)/admin/metrics/page.tsx',
      'app/(admin)/admin/media/page.tsx',
      'app/(admin)/admin/integrations/page.tsx',
      'app/(admin)/admin/users/page.tsx',
      'app/(admin)/admin/jobs/page.tsx',
      'app/(admin)/admin/ledger/page.tsx',
      'app/(admin)/admin/flags/page.tsx',
      'app/(admin)/admin/catalog/effects/[id]/page.tsx',
      'app/(admin)/admin/catalog/models/[id]/page.tsx',
      'app/(admin)/admin/catalog/worlds/[id]/page.tsx',
      'app/(admin)/admin/catalog/characters/[id]/page.tsx',
      'app/(admin)/admin/catalog/objects/[id]/page.tsx',
      'app/(admin)/admin/catalog/styles/[id]/page.tsx',
      'app/(admin)/admin/catalog/animated-texts/[id]/page.tsx',
      'components/admin/studio/AdminInteractiveTimeline.tsx',
      'components/admin/studio/AdminAudioAssetPickerModal.tsx',
      'components/admin/studio/AdminAssetWorkbenchShell.tsx',
    ];
    for (const rel of requiredRoutes) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `Arquivo v12 obrigatório ausente: ${rel}`);
    }

    const fbAdminSrc = fs.readFileSync(path.join(ROOT, 'app/lib/firebase-admin.ts'), 'utf8');
    assert.ok(
      fbAdminSrc.includes('export const adminStorage') && fbAdminSrc.includes('getAdminBucket'),
      'app/lib/firebase-admin.ts deve exportar adminStorage e getAdminBucket'
    );

    const jobsApiSrc = fs.readFileSync(path.join(ROOT, 'app/api/admin/jobs/route.ts'), 'utf8');
    assert.ok(
      jobsApiSrc.includes('collectionGroup') && !jobsApiSrc.includes("adminDb.collection('videos')"),
      'app/api/admin/jobs/route.ts deve usar collectionGroup e não collection("videos") na raiz'
    );
  });

  check('v12.0 Admin Studio: Teste unitário bidirecional da Super Timeline (add/move/remove SFX)', () => {
    const {
      toEditableTimeline,
      addSfxCueToTimeline,
      applyTimelinePatchToAsset,
    } = loadTs('lib/admin/studio-timeline-adapters.ts');

    const sampleEffect = {
      id: 'fx-test',
      name: 'Efeito Teste',
      durationSec: 4,
      audio: {
        sfxCues: [{ sfxAssetId: 'sfx_whoosh_1', sfxRole: 'transition', offsetSec: 0.2, maxDurationSec: 0.8, vol: 0.9 }],
      },
    };

    const proj = toEditableTimeline('effects', sampleEffect);
    assert.strictEqual(proj.clips.filter((c) => c.kind === 'audio').length, 1);

    // Add a new SFX at 1.25s
    const { project: withAdded, newClipId } = addSfxCueToTimeline(proj, {
      startSec: 1.25,
      sfxAssetId: 'sfx_impact_2',
      sfxRole: 'impact',
      durationSec: 0.6,
      volume: 1.1,
    });
    assert.strictEqual(withAdded.clips.filter((c) => c.kind === 'audio').length, 2);

    // Drag/move the added clip to 1.85s
    const moved = {
      ...withAdded,
      clips: withAdded.clips.map((c) => (c.id === newClipId ? { ...c, startSec: 1.85 } : c)),
    };
    const patched = applyTimelinePatchToAsset('effects', sampleEffect, moved);
    assert.strictEqual(patched.audio.sfxCues.length, 2);
    assert.strictEqual(patched.audio.sfxCues[1].sfxAssetId, 'sfx_impact_2');
    assert.strictEqual(patched.audio.sfxCues[1].offsetSec, 1.85);

    // Remove the first SFX clip
    const removed = {
      ...moved,
      clips: moved.clips.filter((c) => c.assetId !== 'sfx_whoosh_1'),
    };
    const patchedAfterRemove = applyTimelinePatchToAsset('effects', sampleEffect, removed);
    assert.strictEqual(patchedAfterRemove.audio.sfxCues.length, 1);
    assert.strictEqual(patchedAfterRemove.audio.sfxCues[0].sfxAssetId, 'sfx_impact_2');
  });

  check('v12.0 Admin Studio: Teste unitário do Cofre Criptografado AES-256-GCM', () => {
    const {
      encryptVaultSecret,
      decryptVaultSecret,
      maskVaultSecret,
    } = loadTs('lib/admin/integrations-vault.ts');

    const secret = 'AIzaSyTestKey1234567890SecretValue';
    const enc = encryptVaultSecret(secret);
    assert.ok(enc.startsWith('enc:v1:'), 'Segredo criptografado deve usar prefixo enc:v1:');
    assert.notStrictEqual(enc, secret, 'Segredo não pode ser salvo em texto claro');
    assert.strictEqual(decryptVaultSecret(enc), secret, 'Descriptografia deve restaurar o valor exato');
    const masked = maskVaultSecret(secret);
    assert.ok(masked.startsWith('AIzaSy') && masked.endsWith('alue') && masked.includes('••••'));
  });

  check('v12.0 Admin Studio: Zero textos obsoletos (v4.0/v8.0/HDRI 360°/GLTF/VRM) no ADM', () => {
    const forbidden = ['Catálogo v4.0', 'Catálogo v8.0', 'HDRIs 360°', 'avatares GLTF, VRM'];
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
          const content = fs.readFileSync(full, 'utf8');
          for (const bad of forbidden) {
            assert.ok(
              !content.includes(bad),
              `Texto obsoleto "${bad}" encontrado em ${path.relative(ROOT, full)}`
            );
          }
        }
      }
    };
    walk(path.join(ROOT, 'app/(admin)'));
    walk(path.join(ROOT, 'components/admin'));
  });

  check('v12.0 Admin Studio: Design System Obsidian & Gold unificado + Sidebar fixa com scroll interno', () => {
    const layoutSrc = fs.readFileSync(path.join(ROOT, 'app/(admin)/admin/layout.tsx'), 'utf8');
    const sidebarSrc = fs.readFileSync(path.join(ROOT, 'components/admin/AdminSidebar.tsx'), 'utf8');
    assert.ok(
      layoutSrc.includes('h-screen') && layoutSrc.includes('overflow-hidden') && layoutSrc.includes('bg-[#050505]'),
      'AdminLayout deve travar viewport (h-screen overflow-hidden) e usar bg-[#050505]'
    );
    assert.ok(
      sidebarSrc.includes('h-screen') &&
        sidebarSrc.includes('overflow-y-auto') &&
        sidebarSrc.includes('from-gold-600') &&
        !sidebarSrc.includes('emerald-'),
      'AdminSidebar deve ser fixa (h-screen), scroll interno em nav e 100% paleta Obsidian & Gold'
    );
  });

  check('v12.1 Cloud-First Snapshot: mergeCloudCollection respeita edições do ADM, isActive:false e filtra legados/brand', () => {
    const {
      mergeCloudCollection,
      formatSnapshotEffects,
      formatSnapshotModels,
    } = loadTs('lib/server/cloud-catalog-snapshot.ts');

    const mergedEffects = mergeCloudCollection({
      collection: 'effects',
      builtins: [
        { id: 'fx-a', name: 'Efeito A', category: 'motion', durationSec: 4 },
        { id: 'fx-b', name: 'Efeito B', category: 'motion', durationSec: 5 },
      ],
      firestoreDocs: [
        // ADM editou fx-a
        { id: 'fx-a', name: 'Efeito A Editado ADM', durationSec: 6, audio: { sfxCues: [{ sfxAssetId: 'sfx_1', offsetSec: 0.2 }] } },
        // ADM ocultou fx-b
        { id: 'fx-b', isActive: false },
        // Ativo privado de marca não entra no catálogo global
        { id: 'fx-brand', name: 'Privado Marca', scope: 'brand' },
        // ADM criou novo efeito global
        { id: 'fx-cloud-new', name: 'Novo Cloud', category: 'cinema', durationSec: 3 },
      ],
    });

    assert.strictEqual(mergedEffects.length, 2, 'Deve conter apenas fx-a (editado) e fx-cloud-new (criado)');
    assert.strictEqual(mergedEffects[0].name, 'Efeito A Editado ADM');
    assert.strictEqual(mergedEffects[0].durationSec, 6);
    assert.ok(mergedEffects.some((e) => e.id === 'fx-cloud-new'));
    assert.ok(!mergedEffects.some((e) => e.id === 'fx-b'), 'Item isActive:false deve ser ocultado');
    assert.ok(!mergedEffects.some((e) => e.id === 'fx-brand'), 'Item scope:brand não deve entrar no global');

    const formattedFx = formatSnapshotEffects({
      fetchedAtIso: new Date().toISOString(),
      models: [],
      effects: mergedEffects,
      styles: [],
      animatedTexts: [],
      worlds: [],
      objects: [],
      characters: [],
      audioAssets: [],
      globalSettings: {},
    });
    assert.ok(formattedFx.includes('fx-a') && formattedFx.includes('1 SFX') && formattedFx.includes('fx-cloud-new'));

    const formattedModels = formatSnapshotModels({
      fetchedAtIso: new Date().toISOString(),
      models: BUILTIN_VIDEO_MODELS.slice(0, 1),
      effects: [],
      styles: [],
      animatedTexts: [],
      worlds: [],
      objects: [],
      characters: [],
      audioAssets: [],
      globalSettings: {},
    });
    assert.ok(formattedModels.includes(BUILTIN_VIDEO_MODELS[0].id));
  });

  check('v12.2 Motor Universal de Prompts: 19 tipos + 15 tópicos + Override Manual ADM + Schema JSON obrigatório', () => {
    const {
      PROMPT_KIND_REGISTRY,
      ALL_PROMPT_TOPICS,
      buildUniversalPrompt,
    } = loadTs('lib/prompts/universal-prompt-engine.ts');

    assert.strictEqual(Object.keys(PROMPT_KIND_REGISTRY).length, 19, 'Deve haver 19 tipos de prompt universais');
    assert.strictEqual(ALL_PROMPT_TOPICS.length, 37, 'Deve haver 37 tópicos modulares');

    const snapMock = {
      fetchedAtIso: new Date().toISOString(),
      models: BUILTIN_VIDEO_MODELS.slice(0, 2),
      effects: [{ id: 'fx-cloud-1', category: 'motion', durationSec: 4, whenToUse: 'Hook forte' }],
      styles: BUILTIN_VISUAL_STYLES.slice(0, 2),
      animatedTexts: BUILTIN_ANIMATED_TEXT_PRESETS.slice(0, 2),
      worlds: BUILTIN_PROCEDURAL_WORLDS.slice(0, 2),
      objects: BUILTIN_PROCEDURAL_OBJECTS.slice(0, 2),
      characters: BUILTIN_PROCEDURAL_CHARACTERS.slice(0, 2),
      audioAssets: [{ id: 'sfx-whoosh-cloud', title: 'Whoosh Cloud', category: 'sfx', role: 'transition', storagePath: 'global/sfx.ogg', isActive: true }],
      globalSettings: {},
    };
    const builtPlan = buildUniversalPrompt({
      kind: 'planning',
      params: { brandName: 'VideoTurbo', title: 'Teste Cloud', idea: 'Vídeo curto viral', durationSec: 30 },
      snapshot: snapMock,
      override: {
        kind: 'planning',
        extraInstructions: 'REGRA_CUSTOM_ADM_GLOBAL_123',
        negativeRules: 'PROIBICAO_ADM_456',
      },
    });
    const built = buildUniversalPrompt({
      kind: 'planning_scenes_batch',
      params: { brandName: 'VideoTurbo', title: 'Teste Cloud', idea: 'Vídeo curto viral', durationSec: 30 },
      snapshot: snapMock,
      override: {
        kind: 'planning_scenes_batch',
        extraInstructions: 'REGRA_CUSTOM_ADM_GLOBAL_123',
        negativeRules: 'PROIBICAO_ADM_456',
      },
    });

    assert.ok(built.prompt.includes('fx-cloud-1'), 'Prompt deve incluir efeitos vivos do Snapshot Cloud');
    assert.ok(built.prompt.includes('sfx-whoosh-cloud'), 'Prompt deve incluir SFX vivos do Snapshot Cloud');
    assert.ok(built.prompt.includes('REGRA_CUSTOM_ADM_GLOBAL_123'), 'Prompt deve injetar diretrizes manuais do ADM');
    assert.ok(built.prompt.includes('PROIBICAO_ADM_456'), 'Prompt deve injetar regras negativas do ADM');
    assert.ok(builtPlan.prompt.includes('fullNarration') && built.prompt.includes('effectId'), 'Prompt deve exigir Schema JSON de retorno');
    assert.ok(built.estimatedTokens > 100);
  });

  console.log(`\nVERIFY_STUDIO_V12_OK: ${passed} verificações passaram com 0 erros.`);
}

main().catch((err) => {
  console.error('\nVERIFY_STUDIO_V10_FAIL:', err);
  process.exit(1);
});
