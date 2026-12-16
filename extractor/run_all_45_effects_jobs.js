const fs = require('fs');
const path = require('path');
const admin = require('C:/Users/Vaio/Projetos/visual-studio/node_modules/firebase-admin');

const { SOURCE_URL, SFX, BATCH_1_EFFECTS } = require('./batch_1_ig_01_08');
const { BATCH_2_EFFECTS } = require('./batch_2_ig_09_15_and_ai');
const { BATCH_3_EFFECTS } = require('./batch_3_builtin_19_27');
const { BATCH_4_EFFECTS } = require('./batch_4_builtin_28_36');
const { BATCH_5_EFFECTS } = require('./batch_5_builtin_37_45');

const SA_PATH = process.env.FIREBASE_SA_PATH || 'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(require(SA_PATH)),
  });
}
const db = admin.firestore();

async function main() {
  const builtinEffects = [...BATCH_3_EFFECTS, ...BATCH_4_EFFECTS, ...BATCH_5_EFFECTS];
  const allEffects = [...BATCH_1_EFFECTS, ...BATCH_2_EFFECTS, ...builtinEffects];

  // Diversify opening SFX (cue[0]) so effects don't all start with the same whoosh/pop
  const openingPool = [
    { sfxRole: 'riser', sfxAssetId: SFX.RISER },
    { sfxRole: 'click', sfxAssetId: SFX.CLICK_UI },
    { sfxRole: 'camera', sfxAssetId: SFX.CAMERA_CLICK },
    { sfxRole: 'paper', sfxAssetId: SFX.PAPER_SLIDE },
    { sfxRole: 'notification', sfxAssetId: SFX.NOTIF_ALERT },
    { sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH_ARROW },
    { sfxRole: 'money', sfxAssetId: SFX.MONEY_CHIME },
    { sfxRole: 'paper', sfxAssetId: SFX.PAPER_TURN },
    { sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM_POS },
    { sfxRole: 'camera', sfxAssetId: SFX.CAMERA_MODERN },
    { sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH_FAST },
    { sfxRole: 'pop', sfxAssetId: SFX.POP_UI },
  ];
  allEffects.forEach((fx, idx) => {
    if (Array.isArray(fx.audio?.sfxCues) && fx.audio.sfxCues.length > 0) {
      const pick = openingPool[idx % openingPool.length];
      fx.audio.sfxCues[0] = {
        ...fx.audio.sfxCues[0],
        sfxRole: pick.sfxRole,
        sfxAssetId: pick.sfxAssetId,
      };
    }
  });

  if (allEffects.length !== 45) {
    throw new Error(`Expected 45 effects, got ${allEffects.length}`);
  }

  // 1. Validate every single effect job individually
  for (const fx of allEffects) {
    const dur = fx.durationSec || 5;
    if (!fx.htmlTemplate || !fx.cssTemplate || !fx.gsapTimeline) {
      throw new Error(`Effect ${fx.id} is missing template or gsapTimeline`);
    }
    if (!Array.isArray(fx.timelineLayers) || fx.timelineLayers.length < 3) {
      throw new Error(`Effect ${fx.id} must have >= 3 timelineLayers`);
    }
    if (!Array.isArray(fx.audio?.sfxCues) || fx.audio.sfxCues.length < 1) {
      throw new Error(`Effect ${fx.id} must have >= 1 sfxCue`);
    }
    for (const cue of fx.audio.sfxCues) {
      if (cue.offsetSec < 0 || cue.offsetSec > dur) {
        throw new Error(`Effect ${fx.id} cue ${cue.label} out of range: ${cue.offsetSec}s > ${dur}s`);
      }
      if (!cue.sfxAssetId) {
        throw new Error(`Effect ${fx.id} cue ${cue.sfxRole} missing sfxAssetId`);
      }
    }
  }

  // 2. Write updated lib/builtin-effects.ts (27 effects)
  const builtinTsPath = path.join(__dirname, '..', 'lib', 'builtin-effects.ts');
  const builtinTsContent = `export interface BuiltinSfxCue {
  offsetSec: number;
  sfxRole: string;
  sfxAssetId?: string;
  label?: string;
  vol?: number;
}

export interface BuiltinTimelineLayer {
  id: string;
  label: string;
  kind: 'camera' | 'backdrop' | 'lighting' | 'subject' | 'typography' | 'overlay' | 'audio';
  startSec: number;
  endSec: number;
  color?: string;
  detail?: string;
}

export interface BuiltinEffectDef {
  id: string;
  name: string;
  category: string;
  description: string;
  whenToUse: string;
  durationSec: number;
  energyLevel: 'low' | 'medium' | 'high';
  camera: { movement: string };
  lighting: { style: string };
  environment: { backdropType: string };
  motion: { zLayers: string[] };
  audio: { suggestedSfx: string; sfxCues: BuiltinSfxCue[] };
  timelineLayers?: BuiltinTimelineLayer[];
  htmlTemplate: string;
  cssTemplate: string;
  gsapTimeline: string;
  source: 'builtin';
}

export const BUILTIN_EFFECTS: BuiltinEffectDef[] = ${JSON.stringify(builtinEffects, null, 2)};
`;
  fs.writeFileSync(builtinTsPath, builtinTsContent, 'utf8');

  // 3. Write updated extracted_effects.json (15 IG effects)
  const extractedOnly = allEffects.filter((e) => e.source === 'extracted');
  const extractedJsonPath = path.join(__dirname, 'ig_Dg-HVUPK9MK', 'extracted_effects.json');
  fs.writeFileSync(
    extractedJsonPath,
    JSON.stringify({ sourceUrl: SOURCE_URL, count: extractedOnly.length, effects: extractedOnly }, null, 2),
    'utf8'
  );

  // 4. Delete duplicate ig-14-number-cards-fan and upsert all 45 effects in Firestore
  const batch = db.batch();
  batch.delete(db.collection('effects').doc('ig-14-number-cards-fan'));
  for (const fx of allEffects) {
    const ref = db.collection('effects').doc(fx.id);
    batch.set(
      ref,
      {
        ...fx,
        schemaVersion: '3.1.0',
        virtualStage: '360x640',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();

  // 5. Mark all 45 jobs as verified in effects-jobs-queue.json
  const queuePath = path.join(__dirname, 'effects-jobs-queue.json');
  const nowIso = new Date().toISOString();
  const queueData = {
    schemaVersion: '3.1.0',
    canvas: '360x640 (9:16 virtual stage)',
    syncProtocol: 'FX_READY + FX_SEEK master clock',
    totalJobs: allEffects.length,
    completedJobs: allEffects.length,
    removedDuplicates: ['ig-14-number-cards-fan'],
    verifiedAt: nowIso,
    jobs: allEffects.map((fx, idx) => ({
      jobIndex: idx + 1,
      id: fx.id,
      name: fx.name,
      category: fx.category,
      source: fx.source,
      durationSec: fx.durationSec,
      layersCount: fx.timelineLayers.length,
      sfxCuesCount: fx.audio.sfxCues.length,
      status: 'verified',
      verifiedAt: nowIso,
    })),
  };
  fs.writeFileSync(queuePath, JSON.stringify(queueData, null, 2), 'utf8');

  console.log(`ALL_45_EFFECTS_VERIFIED_AND_SYNCED_OK: ${allEffects.length} effects synced to Firestore & builtin-effects.ts`);
}

main().catch((err) => {
  console.error('SYNC_45_ERR:', err);
  process.exit(1);
});
