const fs = require('fs');
const path = require('path');
const ts = require('C:/Users/Vaio/Projetos/visual-studio/node_modules/typescript');
const admin = require('C:/Users/Vaio/Projetos/visual-studio/node_modules/firebase-admin');

const SA_PATH =
  process.env.FIREBASE_SA_PATH ||
  'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(require(SA_PATH)),
  });
}
const db = admin.firestore();
const PROJECT_ROOT = path.resolve(__dirname, '..');

// Stub leve para módulos Three.js ESM que não são executados durante a leitura dos blueprints estáticos
const noopCtor = function () {};
const threeStub = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === '__esModule') return true;
      return noopCtor;
    },
  }
);

const moduleCache = new Map();

function loadTsModule(filePath) {
  const abs = path.resolve(filePath);
  if (moduleCache.has(abs)) return moduleCache.get(abs);

  const src = fs.readFileSync(abs, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  moduleCache.set(abs, mod.exports);

  const localRequire = (reqPath) => {
    if (
      reqPath === 'three' ||
      reqPath.startsWith('three/') ||
      reqPath === '@pixiv/three-vrm'
    ) {
      return threeStub;
    }

    let resolvedBase = null;
    if (reqPath.startsWith('.')) {
      resolvedBase = path.resolve(path.dirname(abs), reqPath);
    } else if (reqPath.startsWith('@/')) {
      resolvedBase = path.resolve(PROJECT_ROOT, reqPath.slice(2));
    }

    if (resolvedBase) {
      const candidates = [
        resolvedBase + '.ts',
        path.join(resolvedBase, 'index.ts'),
        resolvedBase + '.js',
        resolvedBase,
      ];
      for (const c of candidates) {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) {
          return c.endsWith('.ts') ? loadTsModule(c) : require(c);
        }
      }
    }
    return require(reqPath);
  };

  const fn = new Function('exports', 'require', 'module', transpiled.outputText);
  fn(mod.exports, localRequire, mod);
  moduleCache.set(abs, mod.exports);
  return mod.exports;
}

async function syncCollection(colName, docs, schemaVersion = '1.0.0') {
  const batch = db.batch();
  for (const item of docs) {
    batch.set(
      db.collection(colName).doc(item.id),
      {
        ...item,
        schemaVersion: item.schemaVersion || schemaVersion,
        source: 'builtin',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();
}

async function main() {
  const { BUILTIN_VISUAL_STYLES } = loadTsModule(path.join(PROJECT_ROOT, 'lib', 'visual-styles.ts'));
  const { BUILTIN_VIDEO_MODELS } = loadTsModule(path.join(PROJECT_ROOT, 'lib', 'video-models.ts'));
  const { BUILTIN_ANIMATED_TEXT_PRESETS } = loadTsModule(path.join(PROJECT_ROOT, 'lib', 'animated-text.ts'));
  const { BUILTIN_PROCEDURAL_WORLDS } = loadTsModule(path.join(PROJECT_ROOT, 'lib', 'procedural-world', 'environments.ts'));
  const { BUILTIN_PROCEDURAL_OBJECTS } = loadTsModule(path.join(PROJECT_ROOT, 'lib', 'procedural-world', 'objects.ts'));
  const { BUILTIN_PROCEDURAL_CHARACTERS } = loadTsModule(path.join(PROJECT_ROOT, 'lib', 'procedural-world', 'characters.ts'));

  // 1. Sync all 27 v4.0 Visual Styles cleanly
  const existingStyles = await db.collection('styles').get();
  const batch1 = db.batch();
  existingStyles.docs.forEach((d) => batch1.delete(d.ref));
  for (const st of BUILTIN_VISUAL_STYLES) {
    batch1.set(db.collection('styles').doc(st.id), {
      ...st,
      schemaVersion: '4.0.0',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
  await batch1.commit();

  // 2. Sync Video Models (10), Animated Texts (14), Worlds (12), Objects (19), Characters (15)
  await Promise.all([
    syncCollection('video_models', BUILTIN_VIDEO_MODELS, '2.0.0'),
    syncCollection('animated_texts', BUILTIN_ANIMATED_TEXT_PRESETS, '1.0.0'),
    syncCollection('procedural_worlds', BUILTIN_PROCEDURAL_WORLDS, '2.0.0'),
    syncCollection('procedural_objects', BUILTIN_PROCEDURAL_OBJECTS, '2.0.0'),
    syncCollection('procedural_characters', BUILTIN_PROCEDURAL_CHARACTERS, '2.0.0'),
  ]);

  const [sSnap, mSnap, eSnap, tSnap, wSnap, oSnap, cSnap] = await Promise.all([
    db.collection('styles').get(),
    db.collection('video_models').get(),
    db.collection('effects').get(),
    db.collection('animated_texts').get(),
    db.collection('procedural_worlds').get(),
    db.collection('procedural_objects').get(),
    db.collection('procedural_characters').get(),
  ]);

  console.log(
    `SYNC_V7_OK: styles=${sSnap.size} (${BUILTIN_VISUAL_STYLES.length}), video_models=${mSnap.size} (${BUILTIN_VIDEO_MODELS.length}), effects=${eSnap.size} (>=50), animated_texts=${tSnap.size} (${BUILTIN_ANIMATED_TEXT_PRESETS.length}), worlds=${wSnap.size} (${BUILTIN_PROCEDURAL_WORLDS.length}), objects=${oSnap.size} (${BUILTIN_PROCEDURAL_OBJECTS.length}), characters=${cSnap.size} (${BUILTIN_PROCEDURAL_CHARACTERS.length})`
  );
}

main().catch((err) => {
  console.error('SYNC_V7_ERR:', err);
  process.exit(1);
});
