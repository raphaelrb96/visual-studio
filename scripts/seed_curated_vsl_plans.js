#!/usr/bin/env node
/**
 * Grava os 4 planejamentos artesanais das Micro-VSLs (criados diretamente sem API externa)
 * exclusivamente na conta Super ADM (`kNpdVBbIFINV1NxPQvXYHt6pA7A2` / super@admin.com)
 * em `users/kNpdVBbIFINV1NxPQvXYHt6pA7A2/brands/video-turbo/plans/vsl-*`.
 * NÃO cria jobs nem render_jobs — aguarda aprovação do Super ADM em /planning.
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

const CURATED_PLANS = [
  {
    id: 'vsl-home',
    title: 'Micro-VSL Principal — Vídeo Turbo (Landing Raiz)',
    idea: 'Vídeos profissionais rápidos em poucos cliques para qualquer ocasião: Empresas, Estúdio Livre e Uso Pessoal.',
    styleId: 'art-deco-gold',
    aspectRatio: '9:16',
    durationSec: 44,
    voice: 'pt-BR-AntonioNeural',
    fullNarration:
      'Olhe bem para este vídeo que você está assistindo agora. E se você pudesse ter vídeos profissionais exatamente neste nível, de forma rápida e em poucos cliques, para qualquer ocasião? O Vídeo Turbo atende desde empresas e corporações que precisam de vídeos prontos todo mês para vender todos os dias, até criadores e editores que querem controle total dentro do nosso estúdio online em tempo real. E também quem deseja surpreender família e amigos com homenagens e personagens inesquecíveis. Qualidade de estúdio em minutos. Clique em um dos três botões aqui ao lado e comece agora.',
    scenes: [
      {
        startSec: 0,
        endSec: 8,
        effectId: 'kinetic-hook-text',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-narrator-pro'],
        propIds: [],
        sfxRoles: ['impact', 'whoosh'],
        spoken:
          'Olhe bem para este vídeo que você está assistindo agora. E se você pudesse ter vídeos profissionais exatamente neste nível, de forma rápida e em poucos cliques, para qualquer ocasião?',
        effectStrategy: 'highlight-hook',
      },
      {
        startSec: 8,
        endSec: 17,
        effectId: 'metric-ring-burst',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-narrator-pro'],
        propIds: [],
        sfxRoles: ['pop', 'riser'],
        spoken:
          'O Vídeo Turbo atende desde empresas e corporações que precisam de vídeos prontos todo mês para vender todos os dias...',
        effectStrategy: 'corporate-proof',
      },
      {
        startSec: 17,
        endSec: 26,
        effectId: 'exploded-teardown-layers',
        worldId: 'world-blueprint-grid',
        characterIds: ['char-narrator-pro'],
        propIds: [],
        sfxRoles: ['click', 'whoosh'],
        spoken:
          '...até criadores e editores que querem controle total dentro do nosso estúdio online em tempo real.',
        effectStrategy: 'studio-showcase',
      },
      {
        startSec: 26,
        endSec: 35,
        effectId: 'ig-05-phone-mockup',
        worldId: 'world-cinema-bokeh',
        characterIds: ['char-narrator-pro'],
        propIds: [],
        sfxRoles: ['ding', 'pop'],
        spoken:
          'E também quem deseja surpreender família e amigos com homenagens e personagens inesquecíveis.',
        effectStrategy: 'personal-showcase',
      },
      {
        startSec: 35,
        endSec: 44,
        effectId: 'ig-15-follow-cta-pill',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-narrator-pro'],
        propIds: [],
        sfxRoles: ['confirm', 'impact'],
        spoken:
          'Qualidade de estúdio em minutos. Clique em um dos três botões aqui ao lado e comece agora.',
        effectStrategy: 'direct-cta',
      },
    ],
  },
  {
    id: 'vsl-agencia',
    title: 'Micro-VSL Agência B2B — Vídeo Turbo (Recorrência Mensal)',
    idea: 'VSL Executiva B2B: Economia 4.5x vs Editor CLT, entrega agendada todo mês e foco em conversão.',
    styleId: 'cinematic-3d',
    aspectRatio: '9:16',
    durationSec: 44,
    voice: 'pt-BR-AntonioNeural',
    fullNarration:
      'Quanto custa manter um editor fixo hoje? Mais de quatro mil e quinhentos reais por mês, fora encargos e o tempo que você perde cobrando prazos. Na Agência Vídeo Turbo você preenche suas preferências, agenda a data exata de entrega e recebe seus vídeos finalizados com roteiro persuasivo, locução e a identidade da sua marca. Qualidade de estúdio todos os meses a partir de novecentos e noventa e sete reais, sem fidelidade e com foco total em vendas. Clique em Ativar Plano e agende sua primeira produção hoje.',
    scenes: [
      {
        startSec: 0,
        endSec: 9,
        effectId: 'huge-strike',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-executive-host'],
        propIds: [],
        sfxRoles: ['impact', 'whoosh'],
        spoken:
          'Quanto custa manter um editor fixo hoje? Mais de quatro mil e quinhentos reais por mês, fora encargos e o tempo que você perde cobrando prazos.',
        effectStrategy: 'cost-shock',
      },
      {
        startSec: 9,
        endSec: 18,
        effectId: 'assembly-pipeline-flow',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-executive-host'],
        propIds: [],
        sfxRoles: ['click', 'pop'],
        spoken:
          'Na Agência Vídeo Turbo você preenche suas preferências, agenda a data exata de entrega...',
        effectStrategy: 'process-flow',
      },
      {
        startSec: 18,
        endSec: 27,
        effectId: 'ig-06-checklist',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-executive-host'],
        propIds: [],
        sfxRoles: ['confirm', 'pop'],
        spoken:
          '...e recebe seus vídeos finalizados com roteiro persuasivo, locução e a identidade da sua marca.',
        effectStrategy: 'deliverables',
      },
      {
        startSec: 27,
        endSec: 36,
        effectId: 'growth-chart-confetti',
        worldId: 'world-cinema-bokeh',
        characterIds: ['char-executive-host'],
        propIds: [],
        sfxRoles: ['riser', 'ding'],
        spoken:
          'Qualidade de estúdio todos os meses a partir de novecentos e noventa e sete reais, sem fidelidade e com foco total em vendas.',
        effectStrategy: 'roi-anchor',
      },
      {
        startSec: 36,
        endSec: 44,
        effectId: 'ig-15-follow-cta-pill',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-executive-host'],
        propIds: [],
        sfxRoles: ['impact', 'confirm'],
        spoken:
          'Clique em Ativar Plano e agende sua primeira produção hoje.',
        effectStrategy: 'direct-cta',
      },
    ],
  },
  {
    id: 'vsl-plataforma',
    title: 'Micro-VSL Plataforma SaaS — Estúdio Vídeo Turbo',
    idea: 'VSL SaaS: Substitui 4 assinaturas caras por um único estúdio em tempo real a partir de R$ 97/mês.',
    styleId: 'swiss-editorial',
    aspectRatio: '9:16',
    durationSec: 42,
    voice: 'pt-BR-AntonioNeural',
    fullNarration:
      'Chega de pagar quatro assinaturas diferentes todo mês para editar vídeo, gerar voz, legendar e procurar efeitos. No Estúdio Vídeo Turbo você edita modelos, fontes, personagens e cenários em tempo real direto no navegador. São mais de trinta e três estilos visuais e exportação imediata em nove por dezesseis, dezesseis por nove ou quadrado, tudo renderizado na nuvem a partir de noventa e sete reais por mês. Clique em Acessar o Estúdio e crie seu primeiro vídeo agora.',
    scenes: [
      {
        startSec: 0,
        endSec: 8,
        effectId: 'ig-14-number-cards-flip',
        worldId: 'world-blueprint-grid',
        characterIds: ['char-creative-designer'],
        propIds: [],
        sfxRoles: ['impact', 'click'],
        spoken:
          'Chega de pagar quatro assinaturas diferentes todo mês para editar vídeo, gerar voz, legendar e procurar efeitos.',
        effectStrategy: 'stack-consolidation',
      },
      {
        startSec: 8,
        endSec: 17,
        effectId: 'keynote-bento-snap',
        worldId: 'world-blueprint-grid',
        characterIds: ['char-creative-designer'],
        propIds: [],
        sfxRoles: ['pop', 'whoosh'],
        spoken:
          'No Estúdio Vídeo Turbo você edita modelos, fontes, personagens e cenários em tempo real direto no navegador.',
        effectStrategy: 'ui-controls',
      },
      {
        startSec: 17,
        endSec: 26,
        effectId: 'glass-widgets',
        worldId: 'world-infinity-cyclorama',
        characterIds: ['char-creative-designer'],
        propIds: [],
        sfxRoles: ['pop', 'click'],
        spoken:
          'São mais de trinta e três estilos visuais e exportação imediata em nove por dezesseis, dezesseis por nove ou quadrado...',
        effectStrategy: 'multi-format',
      },
      {
        startSec: 26,
        endSec: 34,
        effectId: 'ig-03-frame-break',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-creative-designer'],
        propIds: [],
        sfxRoles: ['riser', 'ding'],
        spoken:
          '...tudo renderizado na nuvem a partir de noventa e sete reais por mês.',
        effectStrategy: 'price-reveal',
      },
      {
        startSec: 34,
        endSec: 42,
        effectId: 'ig-15-follow-cta-pill',
        worldId: 'world-minimal-dark-studio',
        characterIds: ['char-creative-designer'],
        propIds: [],
        sfxRoles: ['confirm', 'impact'],
        spoken:
          'Clique em Acessar o Estúdio e crie seu primeiro vídeo agora.',
        effectStrategy: 'direct-cta',
      },
    ],
  },
  {
    id: 'vsl-pessoal',
    title: 'Micro-VSL Uso Pessoal — Homenagens & Personagens (Pagamento Único)',
    idea: 'VSL B2C Emocional: Pagamento único a partir de R$ 39, sem mensalidade, homenagens e personagens prontos para WhatsApp.',
    styleId: 'pixar-3d',
    aspectRatio: '9:16',
    durationSec: 40,
    voice: 'pt-BR-FranciscaNeural',
    fullNarration:
      'Sabe aquele presente comum que custa caro e logo cai no esquecimento? Imagine a reação da sua família recebendo um vídeo personalizado, chamando quem você ama pelo nome, com música emocionante ou personagens divertidos mandando parabéns. Você personaliza em poucos minutos pelo celular e baixa pronto em alta definição para enviar no WhatsApp. Pagamento único a partir de trinta e nove reais, sem nenhuma mensalidade. Clique em Criar Minha Homenagem e surpreenda hoje mesmo.',
    scenes: [
      {
        startSec: 0,
        endSec: 8,
        effectId: 'cover-star',
        worldId: 'world-cinema-bokeh',
        characterIds: ['char-fox-mascot'],
        propIds: [],
        sfxRoles: ['whoosh', 'ding'],
        spoken:
          'Sabe aquele presente comum que custa caro e logo cai no esquecimento?',
        effectStrategy: 'emotional-hook',
      },
      {
        startSec: 8,
        endSec: 17,
        effectId: 'chat-bubble-dialogue',
        worldId: 'world-cinema-bokeh',
        characterIds: ['char-fox-mascot'],
        propIds: [],
        sfxRoles: ['pop', 'ding'],
        spoken:
          'Imagine a reação da sua família recebendo um vídeo personalizado, chamando quem você ama pelo nome, com música emocionante ou personagens divertidos mandando parabéns.',
        effectStrategy: 'character-greeting',
      },
      {
        startSec: 17,
        endSec: 25,
        effectId: 'ig-05-phone-mockup',
        worldId: 'world-infinity-cyclorama',
        characterIds: ['char-fox-mascot'],
        propIds: [],
        sfxRoles: ['pop', 'confirm'],
        spoken:
          'Você personaliza em poucos minutos pelo celular e baixa pronto em alta definição para enviar no WhatsApp.',
        effectStrategy: 'whatsapp-ready',
      },
      {
        startSec: 25,
        endSec: 33,
        effectId: 'live-notification-stack',
        worldId: 'world-cinema-bokeh',
        characterIds: ['char-fox-mascot'],
        propIds: [],
        sfxRoles: ['ding', 'confirm'],
        spoken:
          'Pagamento único a partir de trinta e nove reais, sem nenhuma mensalidade.',
        effectStrategy: 'one-time-offer',
      },
      {
        startSec: 33,
        endSec: 40,
        effectId: 'ig-15-follow-cta-pill',
        worldId: 'world-cinema-bokeh',
        characterIds: ['char-fox-mascot'],
        propIds: [],
        sfxRoles: ['confirm', 'ding'],
        spoken:
          'Clique em Criar Minha Homenagem e surpreenda hoje mesmo.',
        effectStrategy: 'direct-cta',
      },
    ],
  },
];

async function main() {
  const nowIso = new Date().toISOString();
  const plansCol = db
    .collection('users')
    .doc(SUPER_ADMIN_UID)
    .collection('brands')
    .doc(BRAND_ID)
    .collection('plans');

  for (const plan of CURATED_PLANS) {
    await plansCol.doc(plan.id).set(
      {
        ...plan,
        schema_version: '5.3.0',
        uid: SUPER_ADMIN_UID,
        userId: SUPER_ADMIN_UID,
        brandId: BRAND_ID,
        beats: plan.scenes,
        production_config: {
          aspect_ratio: '9:16',
          duration_sec: plan.durationSec,
          fps: 30,
          narration: { voice: plan.voice },
        },
        status: 'ready',
        origin: 'curated_superadmin_plan',
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(
      `[OK] plans/${plan.id} | style=${plan.styleId} | ${plan.scenes.length} cenas | char=${plan.scenes[0].characterIds[0]}`
    );
  }
  console.log('\n4 planejamentos artesanais atualizados com sucesso em super@admin.com (video-turbo)!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
