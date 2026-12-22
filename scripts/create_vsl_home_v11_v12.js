#!/usr/bin/env node
/**
 * Cria `vsl-home-11` e `vsl-home-12` (100% idênticas entre si para teste de motor):
 * - Novo estilo: `cel-shaded-3d` (luminoso, moderno e expressivo)
 * - 90 segundos (30 cenas de 3 segundos)
 * - Efeitos renovados + sincronização sonora cirúrgica por cena
 * - Narrativa ultra-simples, humana e persuasiva (ZERO termos técnicos)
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
  // 0-18s: Abertura simples, direta e magnética
  { fx: 'kinetic-hook-text', w: 'world-infinity-cyclorama', sfx: ['impact'], strat: 'hook-1', spoken: 'Olhe bem para este vídeo que está passando agora na sua frente.' },
  { fx: 'ig-04-digital-zoom', w: 'world-infinity-cyclorama', sfx: ['whoosh'], strat: 'hook-2', spoken: 'Bonito, rápido e impossível de ignorar, não é?' },
  { fx: 'backdrop-word', w: 'world-editorial-paper', sfx: ['pop'], strat: 'hook-3', spoken: 'Hoje em dia, quem não chama atenção nos primeiros segundos fica para trás.' },
  { fx: 'ig-11-paper-cut', w: 'world-editorial-paper', sfx: ['paper'], strat: 'hook-4', spoken: 'E a verdade é que fazer vídeos assim costumava ser caro e demorado.' },
  { fx: 'cover-star', w: 'world-cinema-bokeh', sfx: ['ding', 'impact'], strat: 'hook-5', spoken: 'Foi exatamente para mudar isso que nasceu o Vídeo Turbo.' },
  { fx: 'ig-10-pull-back-reveal', w: 'world-infinity-cyclorama', sfx: ['whoosh'], strat: 'hook-6', spoken: 'Aqui, você resolve tudo de um jeito simples, rápido e no seu ritmo.' },

  // 18-30s: Caminho 1 (Para quem quer vender todo dia)
  { fx: 'growth-chart-confetti', w: 'world-infinity-cyclorama', sfx: ['riser', 'ding'], strat: 'path1-1', spoken: 'Se você quer vídeo todo dia para aumentar as suas vendas...' },
  { fx: 'daily-30min-routine-dial', w: 'world-editorial-paper', sfx: ['click'], strat: 'path1-2', spoken: '...sem perder tempo tentando fazer tudo sozinho...' },
  { fx: 'ig-06-checklist', w: 'world-infinity-cyclorama', sfx: ['confirm'], strat: 'path1-3', spoken: '...nós temos um serviço pronto, com um pacote feito para você.' },
  { fx: 'metric-ring-burst', w: 'world-cinema-bokeh', sfx: ['pop', 'ding'], strat: 'path1-4', spoken: 'É só pedir e receber pronto para postar e vender mais.' },

  // 30-42s: Caminho 2 (Para quem quer criar do próprio jeito)
  { fx: 'keynote-bento-snap', w: 'world-editorial-paper', sfx: ['whoosh', 'click'], strat: 'path2-1', spoken: 'Agora, se você prefere criar os seus próprios vídeos...' },
  { fx: 'glass-widgets', w: 'world-infinity-cyclorama', sfx: ['pop'], strat: 'path2-2', spoken: '...do seu jeito, com a sua cara e na hora que você quiser...' },
  { fx: 'ig-02-ui-world', w: 'world-editorial-paper', sfx: ['click'], strat: 'path2-3', spoken: '...com liberdade total para mudar o que desejar em poucos cliques...' },
  { fx: 'ig-03-frame-break', w: 'world-cinema-bokeh', sfx: ['impact'], strat: 'path2-4', spoken: '...nós temos a ferramenta perfeita esperando por você.' },

  // 42-54s: Caminho 3 (Para quem quer apenas um único vídeo)
  { fx: 'ig-05-phone-mockup', w: 'world-cinema-bokeh', sfx: ['pop', 'ding'], strat: 'path3-1', spoken: 'Ou se você precisa de apenas um único vídeo...' },
  { fx: 'chat-bubble-dialogue', w: 'world-infinity-cyclorama', sfx: ['pop'], strat: 'path3-2', spoken: '...seja para algo pessoal ou para o seu negócio...' },
  { fx: 'live-notification-stack', w: 'world-editorial-paper', sfx: ['click'], strat: 'path3-3', spoken: '...sem compromisso nenhum e pronto em poucos minutos...' },
  { fx: 'ig-14-number-cards-flip', w: 'world-cinema-bokeh', sfx: ['confirm'], strat: 'path3-4', spoken: '...nós também conseguimos fazer isso para você.' },

  // 54-78s: Desejo simples e humano
  { fx: 'ig-13-glass-type', w: 'world-infinity-cyclorama', sfx: ['whoosh'], strat: 'desire-1', spoken: 'Imagine ter um vídeo com essa qualidade pronto ainda hoje.' },
  { fx: 'ig-01-orbit', w: 'world-cinema-bokeh', sfx: ['ding'], strat: 'desire-2', spoken: 'Fazendo as pessoas pararem para assistir até o último segundo.' },
  { fx: 'forensic-circle-loupe', w: 'world-editorial-paper', sfx: ['camera'], strat: 'desire-3', spoken: 'Cada detalhe no lugar certo, do jeito que chama atenção de verdade.' },
  { fx: 'ig-09-chart-grow', w: 'world-infinity-cyclorama', sfx: ['riser'], strat: 'desire-4', spoken: 'Mais atenção significa mais curtidas, mais mensagens e mais vendas.' },
  { fx: 'ig-12-doodle-boil', w: 'world-editorial-paper', sfx: ['pop'], strat: 'desire-5', spoken: 'Sem dor de cabeça, sem complicação e sem perder horas.' },
  { fx: 'ig-08-zoom-through-cut', w: 'world-infinity-cyclorama', sfx: ['whoosh'], strat: 'desire-6', spoken: 'Você está a apenas um clique de ver como tudo funciona.' },
  { fx: 'led-sign', w: 'world-cinema-bokeh', sfx: ['ding'], strat: 'desire-7', spoken: 'É rápido, é simples e foi feito para dar resultado.' },
  { fx: 'countdown-urgency', w: 'world-infinity-cyclorama', sfx: ['click', 'riser'], strat: 'desire-8', spoken: 'Qual dessas três opções combina mais com você agora?' },

  // 78-90s: CTA claro e convidativo
  { fx: 'ig-07-headline-wall', w: 'world-editorial-paper', sfx: ['pop'], strat: 'cta-1', spoken: 'Dê uma olhada nos três botões aqui ao lado.' },
  { fx: 'ig-15-follow-cta-pill', w: 'world-infinity-cyclorama', sfx: ['impact', 'confirm'], strat: 'cta-2', spoken: 'Escolha o seu e clique agora mesmo.' },
  { fx: 'ig-03-frame-break', w: 'world-cinema-bokeh', sfx: ['whoosh'], strat: 'cta-3', spoken: 'Em menos de um minuto você já vai ver o próximo passo.' },
  { fx: 'cover-star', w: 'world-infinity-cyclorama', sfx: ['ding'], strat: 'outro', spoken: 'Comece agora no Vídeo Turbo.' },
];

function buildScenes() {
  return ITEMS_30.map((item, idx) => ({
    startSec: idx * 3,
    endSec: (idx + 1) * 3,
    effectId: item.fx,
    worldId: item.w,
    characterIds: ['char-minimal-mascot-3d'],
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

  for (const id of ['vsl-home-11', 'vsl-home-12']) {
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
        title: `Micro-VSL Principal — Vídeo Turbo (90s • Cel-Shaded • ${id.toUpperCase()})`,
        idea: 'VSL 90s simples, persuasiva e sem termos técnicos, com estilo cel-shaded-3d e SFX sincronizados.',
        styleId: 'cel-shaded-3d',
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
        origin: 'curated_superadmin_v11_v12',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(`[OK] plans/${id} | style=cel-shaded-3d | 90s | 30 cenas (3s cada)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
