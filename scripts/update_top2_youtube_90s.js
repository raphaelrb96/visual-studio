#!/usr/bin/env node
/**
 * Atualiza os 2 primeiros planejamentos (`vsl-home` e `vsl-agencia`) sob o Super ADM:
 * - Formato YouTube: `16:9`
 * - Duração total: `90s`
 * - Cada cena com `4s` (22 cenas de 4s + cena final de 2s = 90s exatos)
 * - Logomarca oficial da Vídeo Turbo vinculada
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

function buildScenes(items, characterId) {
  let t = 0;
  return items.map((item, idx) => {
    const dur = idx === items.length - 1 ? 2 : 4;
    const startSec = t;
    const endSec = t + dur;
    t = endSec;
    return {
      startSec,
      endSec,
      effectId: item.fx,
      worldId: item.w,
      characterIds: [characterId],
      propIds: [],
      sfxRoles: item.sfx,
      spoken: item.spoken,
      effectStrategy: item.strat,
    };
  });
}

const HOME_ITEMS = [
  { fx: 'kinetic-hook-text', w: 'world-minimal-dark-studio', sfx: ['impact', 'whoosh'], strat: 'hook', spoken: 'Olhe bem para a qualidade deste vídeo que você está assistindo agora.' },
  { fx: 'ig-07-headline-wall', w: 'world-minimal-dark-studio', sfx: ['pop', 'click'], strat: 'promise', spoken: 'E se você pudesse ter vídeos nesse nível em poucos minutos?' },
  { fx: 'ig-08-zoom-through-cut', w: 'world-blueprint-grid', sfx: ['whoosh'], strat: 'contrast', spoken: 'Sem perder semanas editando e sem depender de equipes caras.' },
  { fx: 'cover-star', w: 'world-minimal-dark-studio', sfx: ['ding', 'impact'], strat: 'brand-reveal', spoken: 'Esse é o poder do Vídeo Turbo.' },
  { fx: 'ig-02-ui-world', w: 'world-blueprint-grid', sfx: ['click', 'pop'], strat: 'overview', spoken: 'Uma plataforma completa criada para qualquer objetivo audiovisual.' },
  { fx: 'metric-ring-burst', w: 'world-minimal-dark-studio', sfx: ['riser', 'pop'], strat: 'b2b-intro', spoken: 'Atendemos empresas que precisam vender todos os dias na internet.' },
  { fx: 'assembly-pipeline-flow', w: 'world-minimal-dark-studio', sfx: ['click'], strat: 'b2b-flow', spoken: 'Você preenche suas preferências e agenda a data exata da entrega.' },
  { fx: 'ig-06-checklist', w: 'world-minimal-dark-studio', sfx: ['confirm', 'pop'], strat: 'b2b-result', spoken: 'E recebe vídeos prontos com roteiro, voz neural e identidade da marca.' },
  { fx: 'exploded-teardown-layers', w: 'world-blueprint-grid', sfx: ['whoosh', 'click'], strat: 'saas-intro', spoken: 'Prefere colocar a mão na massa? Nosso estúdio online é todo seu.' },
  { fx: 'keynote-bento-snap', w: 'world-blueprint-grid', sfx: ['pop'], strat: 'saas-controls', spoken: 'Edite modelos, fontes, cores e animações direto no navegador.' },
  { fx: 'glass-widgets', w: 'world-infinity-cyclorama', sfx: ['click', 'pop'], strat: 'saas-styles', spoken: 'São dezenas de estilos visuais e personagens em tempo real.' },
  { fx: 'ig-03-frame-break', w: 'world-minimal-dark-studio', sfx: ['whoosh', 'impact'], strat: 'saas-formats', spoken: 'Exporte em dezesseis por nove, nove por dezesseis ou quadrado.' },
  { fx: 'ig-04-digital-zoom', w: 'world-cinema-bokeh', sfx: ['pop'], strat: 'b2c-intro', spoken: 'E se o seu objetivo for pessoal, nós também temos o pacote ideal.' },
  { fx: 'ig-05-phone-mockup', w: 'world-cinema-bokeh', sfx: ['ding', 'pop'], strat: 'b2c-gift', spoken: 'Crie homenagens emocionantes chamando quem você ama pelo nome.' },
  { fx: 'chat-bubble-dialogue', w: 'world-cinema-bokeh', sfx: ['pop'], strat: 'b2c-chars', spoken: 'Ou escolha personagens divertidos mandando parabéns no WhatsApp.' },
  { fx: 'ig-14-number-cards-flip', w: 'world-minimal-dark-studio', sfx: ['click', 'ding'], strat: 'b2c-price', spoken: 'Tudo isso em pagamento único, sem nenhuma mensalidade.' },
  { fx: 'ig-09-chart-grow', w: 'world-minimal-dark-studio', sfx: ['riser'], strat: 'retention', spoken: 'Vídeos com ritmo de cinema multiplicam sua retenção e suas vendas.' },
  { fx: 'ig-13-glass-type', w: 'world-minimal-dark-studio', sfx: ['pop'], strat: 'captions', spoken: 'Legendas dinâmicas palavra por palavra mantêm a atenção até o fim.' },
  { fx: 'ig-10-pull-back-reveal', w: 'world-blueprint-grid', sfx: ['whoosh'], strat: 'sound', spoken: 'Com trilha sonora e efeitos sonoros masterizados em estúdio.' },
  { fx: 'ig-01-orbit', w: 'world-minimal-dark-studio', sfx: ['ding'], strat: 'speed', spoken: 'Do zero ao vídeo finalizado em uma fração do tempo tradicional.' },
  { fx: 'countdown-urgency', w: 'world-minimal-dark-studio', sfx: ['click', 'riser'], strat: 'decision', spoken: 'Agora é a sua vez de escolher o caminho ideal para o seu momento.' },
  { fx: 'ig-15-follow-cta-pill', w: 'world-minimal-dark-studio', sfx: ['impact', 'confirm'], strat: 'cta', spoken: 'Clique em um dos três botões aqui ao lado e comece agora.' },
  { fx: 'cover-star', w: 'world-minimal-dark-studio', sfx: ['ding'], strat: 'outro', spoken: 'Vídeo Turbo.' },
];

const AGENCIA_ITEMS = [
  { fx: 'huge-strike', w: 'world-minimal-dark-studio', sfx: ['impact', 'whoosh'], strat: 'hook-pain', spoken: 'Quanto custa manter um editor de vídeo fixo na sua empresa hoje?' },
  { fx: 'ig-14-number-cards-flip', w: 'world-minimal-dark-studio', sfx: ['click', 'impact'], strat: 'cost-clt', spoken: 'Mais de quatro mil e quinhentos reais por mês entre salário e encargos.' },
  { fx: 'ig-08-zoom-through-cut', w: 'world-minimal-dark-studio', sfx: ['whoosh'], strat: 'time-loss', spoken: 'Fora o tempo que você perde cobrando prazos e corrigindo alterações.' },
  { fx: 'kinetic-hook-text', w: 'world-minimal-dark-studio', sfx: ['impact', 'ding'], strat: 'solution', spoken: 'Chegou a hora de eliminar esse gargalo de uma vez por todas.' },
  { fx: 'cover-star', w: 'world-minimal-dark-studio', sfx: ['ding'], strat: 'brand', spoken: 'Conheça a Agência Vídeo Turbo.' },
  { fx: 'ig-02-ui-world', w: 'world-blueprint-grid', sfx: ['click', 'pop'], strat: 'how-it-works', spoken: 'Produção audiovisual recorrente feita sob medida para o seu negócio.' },
  { fx: 'assembly-pipeline-flow', w: 'world-minimal-dark-studio', sfx: ['click'], strat: 'step-1', spoken: 'Passo um: você preenche um formulário rápido com suas preferências.' },
  { fx: 'keynote-bento-snap', w: 'world-blueprint-grid', sfx: ['pop'], strat: 'step-2', spoken: 'Passo dois: você agenda no calendário as datas exatas de entrega.' },
  { fx: 'exploded-teardown-layers', w: 'world-minimal-dark-studio', sfx: ['whoosh'], strat: 'step-3', spoken: 'Passo três: nossa equipe e tecnologia produzem tudo com padrão de estúdio.' },
  { fx: 'ig-06-checklist', w: 'world-minimal-dark-studio', sfx: ['confirm', 'pop'], strat: 'deliverable-1', spoken: 'Roteiro persuasivo focado em retenção e conversão desde o primeiro segundo.' },
  { fx: 'ig-13-glass-type', w: 'world-minimal-dark-studio', sfx: ['pop'], strat: 'deliverable-2', spoken: 'Locução profissional, efeitos sonoros e legendas dinâmicas.' },
  { fx: 'glass-widgets', w: 'world-infinity-cyclorama', sfx: ['click'], strat: 'deliverable-3', spoken: 'Tudo aplicado com as cores, fontes e a identidade da sua marca.' },
  { fx: 'ig-03-frame-break', w: 'world-minimal-dark-studio', sfx: ['whoosh'], strat: 'formats', spoken: 'Entregamos pronto para Reels, TikTok, Shorts e anúncios no YouTube.' },
  { fx: 'growth-chart-confetti', w: 'world-cinema-bokeh', sfx: ['riser', 'ding'], strat: 'results', spoken: 'Empresas que anunciam com vídeos profissionais vendem todos os dias.' },
  { fx: 'metric-ring-burst', w: 'world-minimal-dark-studio', sfx: ['pop'], strat: 'ab-test', spoken: 'No plano Growth você recebe variações de gancho para testar anúncios.' },
  { fx: 'ig-09-chart-grow', w: 'world-minimal-dark-studio', sfx: ['riser'], strat: 'roi', spoken: 'Isso reduz o seu custo por clique e multiplica o retorno das campanhas.' },
  { fx: 'ig-10-pull-back-reveal', w: 'world-minimal-dark-studio', sfx: ['whoosh'], strat: 'anchor', spoken: 'Tudo isso por uma fração do custo de contratar um funcionário.' },
  { fx: 'ig-01-orbit', w: 'world-minimal-dark-studio', sfx: ['ding'], strat: 'price', spoken: 'Planos mensais a partir de novecentos e noventa e sete reais.' },
  { fx: 'ig-04-digital-zoom', w: 'world-minimal-dark-studio', sfx: ['confirm'], strat: 'no-lockin', spoken: 'Sem fidelidade engessada: você ajusta ou cancela quando quiser.' },
  { fx: 'ig-07-headline-wall', w: 'world-minimal-dark-studio', sfx: ['pop'], strat: 'guarantee', spoken: 'Prazo garantido e revisão incluída para sair exatamente como você deseja.' },
  { fx: 'countdown-urgency', w: 'world-minimal-dark-studio', sfx: ['click', 'riser'], strat: 'urgency', spoken: 'Não deixe sua concorrência dominar a atenção do seu cliente.' },
  { fx: 'ig-15-follow-cta-pill', w: 'world-minimal-dark-studio', sfx: ['impact', 'confirm'], strat: 'cta', spoken: 'Clique em Ativar Plano agora e agende sua primeira produção hoje.' },
  { fx: 'cover-star', w: 'world-minimal-dark-studio', sfx: ['ding'], strat: 'outro', spoken: 'Agência Vídeo Turbo.' },
];

async function main() {
  const brandRef = db.collection('users').doc(SUPER_ADMIN_UID).collection('brands').doc(BRAND_ID);
  const brandSnap = await brandRef.get();
  const logoUrl = brandSnap.exists ? brandSnap.data()?.logoUrl || '' : '';

  const plans = [
    {
      id: 'vsl-home',
      title: 'Micro-VSL Principal — Vídeo Turbo (YouTube 90s)',
      idea: 'VSL YouTube 16:9 de 90s (23 cenas) mostrando Empresas, Estúdio Livre e Uso Pessoal.',
      styleId: 'art-deco-gold',
      voice: 'pt-BR-AntonioNeural',
      scenes: buildScenes(HOME_ITEMS, 'char-narrator-pro'),
    },
    {
      id: 'vsl-agencia',
      title: 'Micro-VSL Agência B2B — Vídeo Turbo (YouTube 90s)',
      idea: 'VSL Executiva YouTube 16:9 de 90s (23 cenas): Economia 4.5x vs Editor CLT e entrega agendada.',
      styleId: 'cinematic-3d',
      voice: 'pt-BR-AntonioNeural',
      scenes: buildScenes(AGENCIA_ITEMS, 'char-executive-host'),
    },
  ];

  const nowIso = new Date().toISOString();
  for (const p of plans) {
    const fullNarration = p.scenes.map((s) => s.spoken).join(' ');
    await brandRef.collection('plans').doc(p.id).set(
      {
        id: p.id,
        schema_version: '5.3.0',
        uid: SUPER_ADMIN_UID,
        userId: SUPER_ADMIN_UID,
        brandId: BRAND_ID,
        brandName: 'Vídeo Turbo',
        logoUrl,
        logoPath: logoUrl,
        title: p.title,
        idea: p.idea,
        styleId: p.styleId,
        aspectRatio: '16:9',
        durationSec: 90,
        voice: p.voice,
        fullNarration,
        scenes: p.scenes,
        beats: p.scenes,
        production_config: {
          aspect_ratio: '16:9',
          duration_sec: 90,
          scene_duration_sec: 4,
          fps: 30,
          brand_logo_url: logoUrl,
          narration: { voice: p.voice },
        },
        status: 'ready',
        origin: 'curated_superadmin_youtube_90s',
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(`[OK] plans/${p.id} | 16:9 YouTube | 90s | ${p.scenes.length} cenas (4s cada)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
