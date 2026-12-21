#!/usr/bin/env node
/**
 * Atualiza `vsl-home-5` e `vsl-home-6` 100% idênticas entre si (para teste de motor):
 * - 90 segundos totais
 * - 30 cenas de 3 segundos cada (0..90s)
 * - Copy de Página de Filtro & Curiosidade (sem entregar detalhes tangíveis)
 * - Estilo vibrante `pixar-3d` + mundos claros + logomarca oficial Vídeo Turbo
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

const ITEMS_30 = [
  { fx: 'kinetic-hook-text', w: 'world-infinity-cyclorama', sfx: ['impact', 'whoosh'], strat: 'hook-1', spoken: 'Pare por um segundo e olhe para o que está passando na sua tela.' },
  { fx: 'cover-star', w: 'world-cinema-bokeh', sfx: ['ding'], strat: 'hook-2', spoken: 'Você está vendo o padrão de qualidade do Vídeo Turbo.' },
  { fx: 'ig-07-headline-wall', w: 'world-editorial-paper', sfx: ['whoosh'], strat: 'hook-3', spoken: 'Vídeos que prendem a atenção nos primeiros segundos.' },
  { fx: 'ig-08-zoom-through-cut', w: 'world-infinity-cyclorama', sfx: ['click'], strat: 'hook-4', spoken: 'Sem que você precise passar meses tentando aprender.' },
  { fx: 'ig-02-ui-world', w: 'world-editorial-paper', sfx: ['pop'], strat: 'filter-intro', spoken: 'Mas antes de revelar como tudo funciona por dentro...' },
  { fx: 'metric-ring-burst', w: 'world-infinity-cyclorama', sfx: ['riser'], strat: 'filter-q', spoken: 'Nós precisamos saber exatamente o que você procura hoje.' },

  // Caminho 1: Corporativo / Vendas todo dia
  { fx: 'ig-09-chart-grow', w: 'world-infinity-cyclorama', sfx: ['impact', 'pop'], strat: 'path1-1', spoken: 'Se você quer vídeo todo dia para aumentar suas vendas...' },
  { fx: 'assembly-pipeline-flow', w: 'world-editorial-paper', sfx: ['click'], strat: 'path1-2', spoken: '...sem ter que parar a sua operação para produzir nada...' },
  { fx: 'ig-06-checklist', w: 'world-infinity-cyclorama', sfx: ['confirm'], strat: 'path1-3', spoken: '...nós temos um serviço com pacote especialmente para você.' },
  { fx: 'growth-chart-confetti', w: 'world-cinema-bokeh', sfx: ['ding'], strat: 'path1-4', spoken: 'Pensado para quem exige resultado constante e previsível.' },

  // Caminho 2: Assinatura / Criar do próprio jeito
  { fx: 'exploded-teardown-layers', w: 'world-editorial-paper', sfx: ['whoosh', 'click'], strat: 'path2-1', spoken: 'Agora, se você quer criar seus próprios vídeos...' },
  { fx: 'keynote-bento-snap', w: 'world-infinity-cyclorama', sfx: ['pop'], strat: 'path2-2', spoken: '...com sua própria assinatura e do seu próprio jeito...' },
  { fx: 'glass-widgets', w: 'world-editorial-paper', sfx: ['click'], strat: 'path2-3', spoken: '...a qualquer hora do dia ou da noite, com total liberdade...' },
  { fx: 'ig-03-frame-break', w: 'world-cinema-bokeh', sfx: ['whoosh', 'impact'], strat: 'path2-4', spoken: '...nós temos a solução ideal para você também.' },

  // Caminho 3: Único vídeo sem compromisso
  { fx: 'ig-04-digital-zoom', w: 'world-cinema-bokeh', sfx: ['pop'], strat: 'path3-1', spoken: 'Ou se você quer apenas um único vídeo...' },
  { fx: 'ig-05-phone-mockup', w: 'world-infinity-cyclorama', sfx: ['ding'], strat: 'path3-2', spoken: '...para qualquer finalidade, seja pessoal ou comercial...' },
  { fx: 'ig-14-number-cards-flip', w: 'world-editorial-paper', sfx: ['click'], strat: 'path3-3', spoken: '...mas quer apenas um único vídeo, direto ao ponto e sem compromisso...' },
  { fx: 'chat-bubble-dialogue', w: 'world-cinema-bokeh', sfx: ['confirm'], strat: 'path3-4', spoken: '...nós também conseguimos te atender.' },

  // Construção de Curiosidade (sem entregar o detalhe)
  { fx: 'ig-10-pull-back-reveal', w: 'world-infinity-cyclorama', sfx: ['whoosh'], strat: 'curiosity-1', spoken: 'Cada um desses três caminhos abre uma experiência diferente.' },
  { fx: 'ig-13-glass-type', w: 'world-editorial-paper', sfx: ['pop'], strat: 'curiosity-2', spoken: 'Com uma estrutura exclusiva preparada para o seu momento.' },
  { fx: 'ig-01-orbit', w: 'world-cinema-bokeh', sfx: ['ding'], strat: 'curiosity-3', spoken: 'Não entregamos tudo aqui porque o próximo passo é personalizado.' },
  { fx: 'ig-02-ui-world', w: 'world-infinity-cyclorama', sfx: ['click'], strat: 'curiosity-4', spoken: 'Assim você vê apenas o que realmente faz sentido para você.' },
  { fx: 'metric-ring-burst', w: 'world-editorial-paper', sfx: ['riser'], strat: 'curiosity-5', spoken: 'Sem ruído, sem perda de tempo e direto na solução.' },
  { fx: 'exploded-teardown-layers', w: 'world-infinity-cyclorama', sfx: ['whoosh'], strat: 'curiosity-6', spoken: 'O que você vai descobrir na próxima página vai te surpreender.' },
  { fx: 'keynote-bento-snap', w: 'world-cinema-bokeh', sfx: ['pop'], strat: 'curiosity-7', spoken: 'Seja para escalar um negócio, criar com liberdade ou resolver algo pontual.' },
  { fx: 'countdown-urgency', w: 'world-infinity-cyclorama', sfx: ['click', 'riser'], strat: 'cta-1', spoken: 'O filtro está bem na sua frente agora.' },
  { fx: 'ig-07-headline-wall', w: 'world-editorial-paper', sfx: ['pop'], strat: 'cta-2', spoken: 'Olhe para os três botões aqui ao lado.' },
  { fx: 'ig-15-follow-cta-pill', w: 'world-infinity-cyclorama', sfx: ['impact', 'confirm'], strat: 'cta-3', spoken: 'Escolha a opção que combina com o que você busca.' },
  { fx: 'ig-03-frame-break', w: 'world-cinema-bokeh', sfx: ['whoosh'], strat: 'cta-4', spoken: 'Clique agora e descubra os detalhes do seu caminho.' },
  { fx: 'cover-star', w: 'world-infinity-cyclorama', sfx: ['ding'], strat: 'outro', spoken: 'Te vejo do outro lado, no Vídeo Turbo.' },
];

function buildScenes() {
  return ITEMS_30.map((item, idx) => ({
    startSec: idx * 3,
    endSec: (idx + 1) * 3,
    effectId: item.fx,
    worldId: item.w,
    characterIds: ['char-cartoon-creator'],
    propIds: [],
    sfxRoles: item.sfx,
    spoken: item.spoken,
    effectStrategy: item.strat,
  }));
}

async function main() {
  const brandRef = db.collection('users').doc(SUPER_ADMIN_UID).collection('brands').doc(BRAND_ID);
  const brandSnap = await brandRef.get();
  const logoUrl = brandSnap.exists ? brandSnap.data()?.logoUrl || '' : '';
  const nowIso = new Date().toISOString();

  const scenes = buildScenes();
  const fullNarration = scenes.map((s) => s.spoken).join(' ');

  for (const id of ['vsl-home-5', 'vsl-home-6']) {
    await brandRef.collection('plans').doc(id).set(
      {
        id,
        schema_version: '5.3.0',
        uid: SUPER_ADMIN_UID,
        userId: SUPER_ADMIN_UID,
        brandId: BRAND_ID,
        brandName: 'Vídeo Turbo',
        logoUrl,
        logoPath: logoUrl,
        title: `Micro-VSL Filtro & Curiosidade — Vídeo Turbo (90s • 30 Cenas 3s • ${id.toUpperCase()})`,
        idea: 'Página de filtro 90s (30 cenas de 3s) focada em curiosidade pura para o lead clicar em um dos 3 botões.',
        styleId: 'pixar-3d',
        aspectRatio: '16:9',
        durationSec: 90,
        voice: 'pt-BR-AntonioNeural',
        fullNarration,
        scenes,
        beats: scenes,
        production_config: {
          aspect_ratio: '16:9',
          duration_sec: 90,
          scene_duration_sec: 3,
          fps: 30,
          brand_logo_url: logoUrl,
          narration: { voice: 'pt-BR-AntonioNeural' },
        },
        status: 'ready',
        origin: 'curated_superadmin_v5_v6_90s',
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(`[OK] plans/${id} | 90s | ${scenes.length} cenas de 3s | copy de filtro e curiosidade`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
