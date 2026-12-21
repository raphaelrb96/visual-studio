#!/usr/bin/env node
/**
 * Cria 2 cópias menos dark do planejamento da Home (`vsl-home-3` e `vsl-home-4`)
 * sob o Super ADM (`kNpdVBbIFINV1NxPQvXYHt6pA7A2` / video-turbo):
 * - 60 segundos de vídeo
 * - 60 cenas de 1 segundo cada (0..60s)
 * - Mundos e estilos claros/luminosos (sem visual dark)
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..');
const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const gacPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';

if (!admin.apps.length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (privateKey && clientEmail && privateKey !== 'YOUR_PRIVATE_KEY') {
    admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    });
  } else {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(fs.readFileSync(gacPath, 'utf8'))),
    });
  }
}

const db = admin.firestore();
const SUPER_ADMIN_UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';

const BRIGHT_WORLDS = [
  'world-infinity-cyclorama',
  'world-editorial-paper',
  'world-whiteboard-glossy',
  'world-paper-lightbox',
];

const FAST_EFFECTS = [
  'kinetic-hook-text',
  'ig-07-headline-wall',
  'cover-star',
  'ig-02-ui-world',
  'metric-ring-burst',
  'assembly-pipeline-flow',
  'ig-06-checklist',
  'exploded-teardown-layers',
  'keynote-bento-snap',
  'glass-widgets',
  'ig-03-frame-break',
  'ig-04-digital-zoom',
  'ig-05-phone-mockup',
  'chat-bubble-dialogue',
  'ig-14-number-cards-flip',
  'ig-09-chart-grow',
  'ig-13-glass-type',
  'ig-10-pull-back-reveal',
  'ig-01-orbit',
  'ig-15-follow-cta-pill',
];

const SPOKEN_BEATS = [
  'Olhe para este vídeo.',
  'Qualidade de estúdio.',
  'Em poucos minutos.',
  'Com poucos cliques.',
  'Sem complicação.',
  'Sem perder tempo.',
  'Sem equipe cara.',
  'Esse é o Vídeo Turbo.',
  'Feito para você.',
  'Para qualquer objetivo.',
  'Tem uma empresa?',
  'Venda todos os dias.',
  'Anúncios que convertem.',
  'Preencha o briefing.',
  'Agende a entrega.',
  'Receba tudo pronto.',
  'Roteiro persuasivo.',
  'Voz neural real.',
  'Legendas dinâmicas.',
  'Sua identidade visual.',
  'Quer criar sozinho?',
  'Acesse o estúdio.',
  'Direto no navegador.',
  'Edite em tempo real.',
  'Escolha os modelos.',
  'Troque as fontes.',
  'Ajuste as cores.',
  'Adicione personagens.',
  'Dezenas de estilos.',
  'Renderização na nuvem.',
  'Formato horizontal.',
  'Formato vertical.',
  'Formato quadrado.',
  'Pronto para Reels.',
  'Pronto para TikTok.',
  'Pronto para YouTube.',
  'Quer uso pessoal?',
  'Temos o pacote ideal.',
  'Homenagens únicas.',
  'Chame pelo nome.',
  'Personagens animados.',
  'Aniversários especiais.',
  'Surpreenda a família.',
  'Envie no WhatsApp.',
  'Pagamento único.',
  'Sem mensalidade.',
  'Rápido e fácil.',
  'Retenção lá em cima.',
  'Atenção do início ao fim.',
  'Trilha e efeitos.',
  'Áudio masterizado.',
  'Visual cinematográfico.',
  'Resultado imediato.',
  'Sem curva de aprendizado.',
  'Do zero ao pronto.',
  'Escolha seu caminho.',
  'Empresas ou criadores.',
  'Ou pacote pessoal.',
  'Clique ao lado agora.',
  'Comece no Vídeo Turbo.',
];

function build60Scenes(characterId) {
  return SPOKEN_BEATS.map((spoken, idx) => ({
    startSec: idx,
    endSec: idx + 1,
    effectId: FAST_EFFECTS[idx % FAST_EFFECTS.length],
    worldId: BRIGHT_WORLDS[idx % BRIGHT_WORLDS.length],
    characterIds: [characterId],
    propIds: [],
    sfxRoles: idx % 3 === 0 ? ['pop', 'whoosh'] : ['click'],
    spoken,
    effectStrategy: 'fast-cut-1s',
  }));
}

async function main() {
  const brandRef = db.collection('users').doc(SUPER_ADMIN_UID).collection('brands').doc(BRAND_ID);
  const brandSnap = await brandRef.get();
  const logoUrl = brandSnap.exists ? brandSnap.data()?.logoUrl || '' : '';
  const nowIso = new Date().toISOString();

  const copies = [
    {
      id: 'vsl-home-3',
      title: 'Micro-VSL Principal — Vídeo Turbo (60s • Cenas 1s • Claro #3)',
      styleId: 'swiss-editorial',
      characterId: 'char-narrator-pro',
    },
    {
      id: 'vsl-home-4',
      title: 'Micro-VSL Principal — Vídeo Turbo (60s • Cenas 1s • Claro #4)',
      styleId: 'pixar-3d',
      characterId: 'char-creative-designer',
    },
  ];

  for (const c of copies) {
    const scenes = build60Scenes(c.characterId);
    const fullNarration = scenes.map((s) => s.spoken).join(' ');

    await brandRef.collection('plans').doc(c.id).set(
      {
        id: c.id,
        schema_version: '5.3.0',
        uid: SUPER_ADMIN_UID,
        userId: SUPER_ADMIN_UID,
        brandId: BRAND_ID,
        brandName: 'Vídeo Turbo',
        logoUrl,
        logoPath: logoUrl,
        title: c.title,
        idea: 'VSL dinâmica 60s com cortes de 1 segundo em visual claro e luminoso.',
        styleId: c.styleId,
        aspectRatio: '16:9',
        durationSec: 60,
        voice: 'pt-BR-AntonioNeural',
        fullNarration,
        scenes,
        beats: scenes,
        production_config: {
          aspect_ratio: '16:9',
          duration_sec: 60,
          scene_duration_sec: 1,
          fps: 30,
          brand_logo_url: logoUrl,
          narration: { voice: 'pt-BR-AntonioNeural' },
        },
        status: 'ready',
        origin: 'curated_superadmin_bright_60s',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(`[OK] plans/${c.id} | style=${c.styleId} | 60s | ${scenes.length} cenas de 1s`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
