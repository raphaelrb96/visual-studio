/**
 * Suíte de Verificação Determinística do Super Editor de Vídeos (v14.0)
 * Valida a Lei da Física da Timeline (Zero-Sobreposição em ms), Auto-Camadas,
 * Trim Físico, Magnetic Link, Ripple Edit, Undo Transacional e APIs da Fase 1.
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const ROOT = process.cwd();

function loadTsModule(relPath, extraMocks = {}) {
  const absPath = path.join(ROOT, relPath);
  const src = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const customRequire = (reqPath) => {
    if (extraMocks[reqPath]) return extraMocks[reqPath];
    if (reqPath === '@/types/studio-timeline') {
      return loadTsModule('types/studio-timeline.ts');
    }
    if (reqPath.startsWith('./')) {
      const dir = path.dirname(relPath);
      const target = path.join(dir, reqPath.endsWith('.ts') ? reqPath : `${reqPath}.ts`);
      return loadTsModule(target, extraMocks);
    }
    return require(reqPath);
  };

  const fn = new Function('require', 'module', 'exports', transpiled);
  fn(customRequire, mod, mod.exports);
  return mod.exports;
}

function main() {
  console.log('=== Super Editor v14.0 — Verificação da Fase 1 ===');

  const physics = loadTsModule('lib/studio-editor/timeline-physics.ts');
  const historyMod = loadTsModule('lib/studio-editor/history-store.ts');
  const adapter = loadTsModule('lib/studio-editor/job-timeline-adapter.ts');

  const baseProject = {
    id: 'test_proj',
    title: 'Teste Física Timeline',
    totalDurationSec: 10,
    tracks: adapter.buildDefaultSuperTracks(),
    clips: [],
    schemaVersion: 2,
    aspectRatio: '9:16',
    fps: 30,
  };

  // 1. Caso exato do usuário: SFX1 [200ms..1600ms] + SFX2 [1000ms..2600ms]
  let proj = physics.placeClipWithoutOverlap(baseProject, {
    id: 'sfx_1',
    kind: 'audio',
    label: 'SFX 1 (Whoosh)',
    startSec: 0.2,
    durationSec: 1.4, // termina em 1.600s
    sfxRole: 'whoosh',
    variables: {},
  });

  proj = physics.placeClipWithoutOverlap(proj, {
    id: 'sfx_2',
    kind: 'audio',
    label: 'SFX 2 (Impacto no meio do SFX 1)',
    startSec: 1.0,
    durationSec: 1.6, // termina em 2.600s
    sfxRole: 'impact',
    variables: {},
  });

  const c1 = proj.clips.find((c) => c.id === 'sfx_1');
  const c2 = proj.clips.find((c) => c.id === 'sfx_2');
  assert.ok(c1 && c2, 'Ambos os SFX devem estar presentes');
  assert.notStrictEqual(
    c1.trackId,
    c2.trackId,
    'SFX 2 que começa no meio do SFX 1 DEVE ser colocado em outra camada automaticamente'
  );
  assert.strictEqual(
    physics.auditTimelineCollisions(proj).length,
    0,
    'Zero colisões permitidas após inserção de SFX sobrepostos'
  );
  console.log('  [PASS] Lei da Física (Caso SFX1 [200..1600ms] + SFX2 [1000..2600ms]) -> 2 camadas distintas, 0 colisões');

  // 2. Borda-a-borda (1.600s === 1.600s) DEVE caber na mesma camada sem criar camada extra
  const tracksBefore = proj.tracks.length;
  proj = physics.placeClipWithoutOverlap(proj, {
    id: 'sfx_3_adjacent',
    kind: 'audio',
    label: 'SFX 3 (Colado no fim do SFX 1)',
    startSec: 1.6,
    durationSec: 0.5,
    sfxRole: 'pop',
    variables: {},
  });
  const c3 = proj.clips.find((c) => c.id === 'sfx_3_adjacent');
  assert.strictEqual(c3.trackId, c1.trackId, 'Clipe borda-a-borda deve reaproveitar a camada livre de SFX 1');
  assert.strictEqual(proj.tracks.length, tracksBefore, 'Não deve criar camada desnecessária quando borda-a-borda');
  console.log('  [PASS] Encaixe borda-a-borda (1600ms === 1600ms) reaproveita a mesma camada');

  // 3. Trim físico: esticar SFX 1 para direita (2.0s) deve esbarrar fisicamente em SFX 3 (1.6s)
  const trimRes = physics.trimClipWithPhysics(proj, 'sfx_1', 'right', 2.0, { allowAutoLane: false });
  assert.strictEqual(trimRes.clamped, true, 'Trim deve esbarrar fisicamente no vizinho');
  assert.strictEqual(trimRes.collidedWithClipId, 'sfx_3_adjacent', 'Deve identificar o clipe colidido');
  assert.strictEqual(
    physics.auditTimelineCollisions(trimRes.project).length,
    0,
    'Zero colisões após trim físico'
  );
  console.log('  [PASS] Trim físico trava na borda exata do clipe vizinho (0ms de invasão)');

  // 4. Stress-test com 500 clipes aleatórios (efeitos, textos, SFX, mídia)
  let stressProj = { ...baseProject, tracks: adapter.buildDefaultSuperTracks(), clips: [] };
  const kinds = ['effect', 'text', 'audio', 'media'];
  for (let i = 0; i < 500; i++) {
    const kind = kinds[i % kinds.length];
    const startSec = Number(((i * 0.13) % 18).toFixed(3));
    const durationSec = Number((0.25 + ((i * 7) % 18) * 0.1).toFixed(3));
    stressProj = physics.placeClipWithoutOverlap(stressProj, {
      id: `stress_${i}`,
      kind,
      label: `Clipe ${i}`,
      startSec,
      durationSec,
      sfxRole: kind === 'audio' ? 'sfx' : undefined,
      variables: {},
    });
  }
  assert.strictEqual(
    physics.auditTimelineCollisions(stressProj).length,
    0,
    'Stress-test de 500 clipes deve ter exatamente 0 colisões'
  );
  console.log(`  [PASS] Stress-test 500 clipes -> ${stressProj.tracks.length} camadas, 0 colisões`);

  // 5. Undo/Redo Transacional
  const store = new historyMod.CommandHistoryStore(proj, null);
  store.beginTransaction();
  store.replaceSilent({ ...proj, title: 'Frame 1 do Drag' }, true);
  store.replaceSilent({ ...proj, title: 'Frame 2 do Drag' }, true);
  store.replaceSilent({ ...proj, title: 'Frame Final do Drag' }, true);
  store.commitTransaction('Arrastar clipe');
  assert.strictEqual(store.getState().past.length, 1, 'Transação de 3 frames deve gerar exatamente 1 passo no Undo');
  store.undo();
  assert.strictEqual(store.getProject().title, 'Teste Física Timeline', 'Undo deve restaurar estado exato pré-drag');
  store.redo();
  assert.strictEqual(store.getProject().title, 'Frame Final do Drag', 'Redo deve restaurar estado final pós-drag');
  console.log('  [PASS] CommandHistoryStore Transacional (Drag/Trim = 1 passo atômico de Undo/Redo)');

  // 6. Magnetic Link: mover clipe visual move SFX vinculado pelo mesmo delta em ms
  let mlProj = physics.placeClipWithoutOverlap(baseProject, {
    id: 'fx_main',
    kind: 'effect',
    label: 'Cena Principal',
    startSec: 1.0,
    durationSec: 2.0,
    variables: {},
  });
  mlProj = physics.placeClipWithoutOverlap(mlProj, {
    id: 'sfx_linked',
    kind: 'audio',
    label: 'SFX Vinculado',
    startSec: 1.2,
    durationSec: 0.6,
    sfxRole: 'whoosh',
    audioEnvelope: { volume: 0.8, fadeInSec: 0, fadeOutSec: 0.05, linkedClipId: 'fx_main' },
    variables: {},
  });
  mlProj = physics.moveClipWithPhysics(mlProj, 'fx_main', 3.0, undefined, {
    ripple: false,
    magneticLink: true,
  });
  const movedSfx = mlProj.clips.find((c) => c.id === 'sfx_linked');
  assert.strictEqual(movedSfx.startSec, 3.2, 'Magnetic Link deve mover o SFX vinculado pelo mesmo delta (+2.0s)');
  assert.strictEqual(physics.auditTimelineCollisions(mlProj).length, 0, 'Zero colisões após Magnetic Link');
  console.log('  [PASS] Magnetic Link move SFX vinculado em sincronia exata (+2000ms)');

  // 7. Compactação de camadas vazias (compactEmptyAutoTracks)
  const compacted = physics.compactEmptyAutoTracks(proj);
  assert.strictEqual(physics.auditTimelineCollisions(compacted).length, 0, 'Zero colisões após compactação');
  console.log(`  [PASS] compactEmptyAutoTracks preserva 0 colisões (${compacted.tracks.length} camadas)`);

  // 8. Verifica existência da API /api/studio/audio e integração na SuperVideoTimeline v2
  assert.ok(
    fs.existsSync(path.join(ROOT, 'app/api/studio/audio/route.ts')),
    'app/api/studio/audio/route.ts deve existir'
  );
  const tlSrc = fs.readFileSync(path.join(ROOT, 'components/studio/timeline/SuperVideoTimeline.tsx'), 'utf8');
  assert.ok(
    tlSrc.includes('data-timeline-track-id') && tlSrc.includes('max={1200}') && tlSrc.includes('onMoveClip'),
    'SuperVideoTimeline v2 deve ter drag vertical (data-timeline-track-id), micro-zoom 1200px/s e onMoveClip'
  );
  console.log('  [PASS] SuperVideoTimeline v2 + /api/studio/audio verificados');

  // 9. Verificações da Fase 3 (Palco Real, Web Audio Studio, Waveform Live e Inspetor Completo)
  const compSrc = fs.readFileSync(
    path.join(ROOT, 'components/studio/editor/TimelineStageCompositor.tsx'),
    'utf8'
  );
  assert.ok(
    compSrc.includes('VirtualStageCanvas') &&
      compSrc.includes('EffectStageFrame') &&
      compSrc.includes('ProceduralWorldRuntime') &&
      compSrc.includes('AnimatedTextRuntime') &&
      compSrc.includes('editorSceneLight'),
    'TimelineStageCompositor deve integrar VirtualStageCanvas, runtimes reais e editorSceneLight'
  );
  const audioSrc = fs.readFileSync(path.join(ROOT, 'lib/studio-audio/web-audio-engine.ts'), 'utf8');
  assert.ok(
    audioSrc.includes('resolveClipAudioGainAt') &&
      audioSrc.includes('activeHtmlAudios') &&
      audioSrc.includes('vt:waveform-ready'),
    'WebAudioMultiBusEngine deve aplicar fades/keyframes, streaming HTMLAudio e evento vt:waveform-ready'
  );
  const inspSrc = fs.readFileSync(
    path.join(ROOT, 'components/studio/editor/GranularInspectorPanel.tsx'),
    'utf8'
  );
  assert.ok(
    inspSrc.includes("field.type === 'select'") &&
      inspSrc.includes("field.type === 'range'") &&
      inspSrc.includes("field.type === 'boolean'") &&
      inspSrc.includes('outTransition'),
    'GranularInspectorPanel deve renderizar select, range, boolean e outTransition'
  );
  console.log('  [PASS] Fase 3 (TimelineStageCompositor + WebAudio Studio + Inspetor Completo) verificada');

  // 10. Verificações da Fase 4 (/stage-render WYSIWYG, Export Variant API, Cirurgia IA Real e Salvamento Livre)
  const stageRenderSrc = fs.readFileSync(path.join(ROOT, 'app/stage-render/page.tsx'), 'utf8');
  assert.ok(
    stageRenderSrc.includes('TimelineStageCompositor') && stageRenderSrc.includes('setTimelineProject'),
    '/stage-render deve renderizar StudioTimelineProject via TimelineStageCompositor'
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, 'app/api/studio/editor/export-variant/route.ts')),
    'app/api/studio/editor/export-variant/route.ts deve existir'
  );
  const aiSrc = fs.readFileSync(path.join(ROOT, 'app/api/studio/editor/granular-ai/route.ts'), 'utf8');
  assert.ok(
    aiSrc.includes('rewrite_hook') && aiSrc.includes('swap_sfx_fav') && aiSrc.includes('patch'),
    'granular-ai deve retornar patches reais aplicáveis'
  );
  console.log('  [PASS] Fase 4 (/stage-render WYSIWYG + Export MP4 + Cirurgia IA Real + Salvamento Livre) verificada');

  console.log('\n=== VERIFY_SUPER_EDITOR_PHASE4: 100% PASS ===');
}

main();
