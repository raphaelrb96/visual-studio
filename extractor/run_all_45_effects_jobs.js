const fs = require('fs');
const path = require('path');
const admin = require('C:/Users/Vaio/Projetos/visual-studio/node_modules/firebase-admin');

const { SOURCE_URL, SFX, BATCH_1_EFFECTS } = require('./batch_1_ig_01_08');
const { BATCH_2_EFFECTS } = require('./batch_2_ig_09_15_and_ai');
const { BATCH_3_EFFECTS } = require('./batch_3_builtin_19_27');
const { BATCH_4_EFFECTS } = require('./batch_4_builtin_28_36');
const { BATCH_5_EFFECTS } = require('./batch_5_builtin_37_45');
const { BATCH_6_EFFECTS } = require('./batch_6_narrative_and_text');
const { applyNaturalPacing } = require('./natural_pacing_v5');

const SA_PATH = process.env.FIREBASE_SA_PATH || 'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(require(SA_PATH)),
  });
}
const db = admin.firestore();

async function main() {
  const builtinEffects = [...BATCH_3_EFFECTS, ...BATCH_4_EFFECTS, ...BATCH_5_EFFECTS, ...BATCH_6_EFFECTS].map(applyNaturalPacing);
  const allEffects = [
    ...BATCH_1_EFFECTS.map(applyNaturalPacing),
    ...BATCH_2_EFFECTS.map(applyNaturalPacing),
    ...builtinEffects,
  ];

  if (allEffects.length !== 50) {
    throw new Error(`Expected 50 effects, got ${allEffects.length}`);
  }

  // 1. Validate every single effect job individually
  for (const fx of allEffects) {
    const dur = fx.durationSec || 5;
    if (!fx.htmlTemplate || !fx.cssTemplate || !fx.gsapTimeline) {
      throw new Error(`Effect ${fx.id} is missing template or gsapTimeline`);
    }
    if (!fx.htmlTemplate.includes('data-media-slot=')) {
      throw new Error(`Effect ${fx.id} is missing a [data-media-slot] image container!`);
    }
    if (!Array.isArray(fx.timelineLayers) || fx.timelineLayers.length < 2) {
      throw new Error(`Effect ${fx.id} must have >= 2 timelineLayers`);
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
  maxDurationSec?: number;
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

export interface BuiltinMediaSlotDef {
  slot: string;
  aspectRatio: string;
  kind: 'photo' | 'sticker' | 'broll';
  label: string;
}

export interface BuiltinEffectDef {
  id: string;
  name: string;
  category: string;
  description: string;
  whenToUse: string;
  durationSec: number;
  pacingTier?: 'fast-punch' | 'medium-editorial' | 'rich-multi-step';
  energyLevel: 'low' | 'medium' | 'high';
  supportsMedia?: boolean;
  mediaSlots?: BuiltinMediaSlotDef[];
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

  // 4. Delete duplicate/orphan legacy docs and upsert all 45 v4.2 media-slot effects in Firestore
  const batch = db.batch();
  batch.delete(db.collection('effects').doc('ig-14-number-cards-fan'));
  batch.delete(db.collection('effects').doc('editorial-kinetic-headline-stack'));
  batch.delete(db.collection('effects').doc('trust-credibility-meter'));
  for (const fx of allEffects) {
    const ref = db.collection('effects').doc(fx.id);
    batch.set(
      ref,
      {
        ...fx,
        schemaVersion: '4.2.0',
        virtualStage: '360x640',
        supportsMedia: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: false }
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
