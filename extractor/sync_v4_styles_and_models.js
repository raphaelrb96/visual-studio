const fs = require('fs');
const path = require('path');
const ts = require('C:/Users/Vaio/Projetos/visual-studio/node_modules/typescript');
const admin = require('C:/Users/Vaio/Projetos/visual-studio/node_modules/firebase-admin');

const SA_PATH = process.env.FIREBASE_SA_PATH || 'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(require(SA_PATH)),
  });
}
const db = admin.firestore();

function loadTsModule(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', transpiled.outputText);
  fn(mod.exports, require, mod);
  return mod.exports;
}

async function main() {
  const { BUILTIN_VISUAL_STYLES } = loadTsModule(path.join(__dirname, '..', 'lib', 'visual-styles.ts'));
  const { BUILTIN_VIDEO_MODELS } = loadTsModule(path.join(__dirname, '..', 'lib', 'video-models.ts'));

  // 1. Clean any leftover non-v4 docs in styles collection and write all 27 v4.0 Visual Styles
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

  // 2. Write all 2 Video Models (60s each, 12 scenes x 5s) to video_models collection
  const batch2 = db.batch();
  for (const m of BUILTIN_VIDEO_MODELS) {
    batch2.set(db.collection('video_models').doc(m.id), {
      ...m,
      schemaVersion: '1.0.0',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
  await batch2.commit();

  const [sSnap, mSnap, eSnap] = await Promise.all([
    db.collection('styles').get(),
    db.collection('video_models').get(),
    db.collection('effects').get(),
  ]);

  console.log(
    `SYNC_V4_OK: styles=${sSnap.size} (expected 27), video_models=${mSnap.size} (expected 2), effects=${eSnap.size} (expected 45)`
  );
}

main().catch((err) => {
  console.error('SYNC_V4_ERR:', err);
  process.exit(1);
});
