const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RH = path.join(ROOT, 'render_hyperframes');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;
const B = Object.fromEntries(TL.beats.map(b => [b.id, b]));
const f2 = (n) => +n.toFixed(3);

// 60+ micro-scenes across 26 beats (every 2.0-2.6s a fresh visual event!)
// Format per beat: [ [fraction, template, props], ... ]
const PLAN = {
  b01_hook1: [
    [0.52, 'broll_cutout', { broll: 'b01_phone_home.jpg', img: 'phone_3d_alpha.png', badge: '📱 CELULAR NA MÃO', title: 'RENDA DE CASA', sub: 'COM SEU CELULAR E INTERNET' }],
    [0.48, 'sandwich_kinetic', { word: 'CELULAR', img: 'phone_3d_alpha.png', sub: 'TODA A ESTRUTURA NA SUA MÃO' }],
  ],
  b02_hook2: [
    [0.50, 'broll_cutout', { broll: 'b02_traffic.jpg', img: 'phone_3d_alpha.png', badge: '🚫 ZERO TRÂNSITO', title: 'CHEGA DE TRÂNSITO', sub: 'TRABALHE NO SEU HORÁRIO' }],
    [0.50, 'broll_cutout', { broll: 'b10_work_home.jpg', img: 'products_3d_alpha.png', badge: '🏠 HOME OFFICE', title: 'NOVA RENDA', sub: 'DIRETO DA SUA CASA' }],
  ],
  b03_hook3: [
    [0.10, 'invert_punch', { word: 'SEM ESTOQUE!', img: 'box_3d_alpha.png' }],
    [0.45, 'brutalist_paper', { title: 'ZERO RISCO', sub: 'SEM INVESTIR EM ESTOQUE', img: 'box_3d_alpha.png', shards: ['SEM ESTOQUE', 'SEM ALUGUEL', 'SEM CHEFE', '100% ONLINE'] }],
    [0.45, 'broll_cutout', { broll: 'b06_ecommerce.jpg', img: 'phone_3d_alpha.png', badge: '⚡ AUTONOMIA REAL', title: 'SEM CHEFE', sub: 'VOCÊ NO CONTROLE DO SEU LUCRO' }],
  ],
  b04_brand: [
    [0.50, 'brand_reveal', { badge: 'PLATAFORMA OFICIAL', title: 'REVENDY', sub: 'ESTOQUE FÍSICO + LOGÍSTICA PRÓPRIA' }],
    [0.50, 'broll_cutout', { broll: 'b03_warehouse.jpg', img: 'box_3d_alpha.png', badge: '📦 ESTOQUE PRONTO', title: 'OPERAÇÃO REAL', sub: 'PRONTO PARA DESPACHAR HOJE' }],
  ],
  b05_scroll: [
    [0.55, 'broll_cutout', { broll: 'b07_social.jpg', img: 'phone_3d_alpha.png', badge: '⏳ TEMPO NO CELULAR', title: 'ROLANDO O FEED?', sub: 'HORAS PERDIDAS TODOS OS DIAS' }],
    [0.45, 'grid_statement', { eyebrow: 'A VIRADA DE CHAVE', line1: 'Transforme tempo', line2: 'EM LUCRO DIÁRIO', color: '#10B981' }],
  ],
  b06_profit: [
    [0.50, 'ui_3d_card', { ui: 'ui_painel.jpg', badge: 'PAINEL REVENDY', title: 'LUCRE TODO DIA', toast: '💰 +R$ 20,00 · Venda entregue!', toastColor: '#10B981' }],
    [0.50, 'steps_card', { num: '03', badge: 'MÉTODO VALIDADO', title: '3 PASSOS SIMPLES', pills: ['1. CATÁLOGO', '2. DIVULGAÇÃO', '3. ENTREGA NOSSA'] }],
  ],
  b07_step1a: [
    [0.48, 'steps_card', { num: '01', badge: 'PASSO UM', title: 'ACESSE O CATÁLOGO', pills: ['GIRO RÁPIDO', 'ALTA DEMANDA', 'MARGEM ALTA'] }],
    [0.52, 'ui_3d_card', { ui: 'ui_catalogo.jpg', badge: 'CATÁLOGO LOCAL', title: 'PRODUTOS VIRAIS', toast: '🔥 Lucro estimado: +R$ 20,00', toastColor: '#3B82F6' }],
  ],
  b08_step1b: [
    [0.48, 'broll_cutout', { broll: 'b08_gadgets.jpg', img: 'products_3d_alpha.png', badge: '🎮 HARDWARE & ÁUDIO', title: 'CONTROLES & SOM', sub: 'CAIXAS BLUETOOTH · KARAOKÊ · GAMES' }],
    [0.52, 'brutalist_paper', { title: 'TUDO PRONTO', sub: 'CRIATIVOS + TEXTOS', img: 'products_3d_alpha.png', shards: ['FOTOS PRO', 'TEXTOS PRONTOS', 'LINK DIRETO', 'COPIAR E VENDER'] }],
  ],
  b09_step2a: [
    [0.46, 'steps_card', { num: '02', badge: 'PASSO DOIS', title: 'DIVULGUE ONLINE', pills: ['WHATSAPP', 'MARKETPLACE', 'OLX', 'INSTAGRAM'] }],
    [0.54, 'broll_cutout', { broll: 'b07_social.jpg', img: 'phone_3d_alpha.png', badge: '📣 CANAIS GRATUITOS', title: 'ONDE O CLIENTE TÁ', sub: 'POSTE EM MINUTOS PELO CELULAR' }],
  ],
  b10_step2b: [
    [0.50, 'ui_3d_card', { ui: 'ui_catalogo.jpg', badge: 'CRIAR LINK DE COMPRA', title: 'FECHE NO WHATSAPP', toast: '✅ Novo pedido fechado agora!', toastColor: '#10B981' }],
    [0.50, 'broll_cutout', { broll: 'b15_celebration.jpg', img: 'phone_3d_alpha.png', badge: '⚡ VENDA DIRETA', title: 'SEM COMPLICAÇÃO', sub: 'CLIENTE PEDE, VOCÊ LUCRA' }],
  ],
  b11_step3a: [
    [0.36, 'steps_card', { num: '03', badge: 'PASSO TRÊS', title: 'ENTREGA NOSSA', pills: ['SEPARAÇÃO', 'EMBALAGEM', 'ENTREGA NA PORTA'] }],
    [0.32, 'broll_cutout', { broll: 'b04_packing.jpg', img: 'box_3d_alpha.png', badge: '📦 EQUIPE PRÓPRIA', title: 'NÓS EMBALAMOS', sub: 'DO ESTOQUE DIRETO PRO CLIENTE' }],
    [0.32, 'broll_cutout', { broll: 'b05_delivery.jpg', img: 'box_3d_alpha.png', badge: '🛵 LOGÍSTICA ÁGIL', title: 'ATÉ A PORTA', sub: 'VOCÊ NÃO SAI DE CASA' }],
  ],
  b12_step3b: [
    [0.10, 'invert_punch', { word: 'PIX NA CONTA!', img: 'phone_3d_alpha.png' }],
    [0.45, 'pix_rain', { title: 'COMISSÃO LIMPA', items: ['+R$ 20,00 · Caixa Bluetooth', '+R$ 20,00 · Controle PS4', '+R$ 20,00 · Mini Karaokê', '+R$ 20,00 · Pedido Entregue'] }],
    [0.45, 'ui_3d_card', { ui: 'ui_painel.jpg', badge: 'MINHA CARTEIRA', title: 'SAQUE NO PIX', toast: '💸 PIX liberado na sua carteira!', toastColor: '#10B981' }],
  ],
  b13_comm: [
    [0.50, 'grid_statement', { eyebrow: 'ENTENDA FÁCIL', line1: '1. Comissão', line2: 'DE VENDAS', color: '#3B82F6' }],
    [0.50, 'ui_3d_card', { ui: 'ui_painel.jpg', badge: 'LUCRO DIRETO', title: 'POR VENDA SUA', toast: '💵 Comissão por cada entrega', toastColor: '#3B82F6' }],
  ],
  b14_comm_val: [
    [0.50, 'sandwich_kinetic', { word: 'R$ 20', img: 'products_3d_alpha.png', sub: 'MÉDIA DE LUCRO POR VENDA ENTREGUE' }],
    [0.50, 'broll_cutout', { broll: 'b11_money_growth.jpg', img: 'phone_3d_alpha.png', badge: '📈 ESCALA DIÁRIA', title: 'LUCRO DIRETO', sub: 'QUANTO MAIS VENDE, MAIS GANHA' }],
  ],
  b15_bonus_intro: [
    [0.48, 'ui_3d_card', { ui: 'ui_bonus.jpg', badge: 'CENTRAL DE BÔNUS', title: 'PRÊMIO DIÁRIO', toast: '🏆 Até R$ 200,00 EXTRA por dia!', toastColor: '#FACC15' }],
    [0.52, 'broll_cutout', { broll: 'b11_money_growth.jpg', img: 'trophy_3d_alpha.png', badge: '🔥 DINHEIRO EXTRA', title: 'BÔNUS DE VENDAS', sub: 'ALÉM DA SUA COMISSÃO NORMAL' }],
  ],
  b16_bronze_prata: [
    [0.50, 'ui_3d_card', { ui: 'ui_metas_top.jpg', badge: 'BRONZE & PRATA', title: '+R$ 20 E +R$ 50', toast: '🥉 4 vendas (+R$20) · 🥈 7 vendas (+R$50)', toastColor: '#10B981' }],
    [0.50, 'grid_chart', { title: 'Metas do Dia', highlight: 'BRONZE & PRATA', bars: [{ l: '4v', v: '+R$20', h: 90, c: '#CD7F32' }, { l: '7v', v: '+R$50', h: 140, c: '#94A3B8' }, { l: '12v', v: '+R$100', h: 190, c: '#F59E0B' }, { l: '20v', v: '+R$200', h: 240, c: '#3B82F6' }] }],
  ],
  b17_ouro_diamante: [
    [0.48, 'ui_3d_card', { ui: 'ui_metas_bot.jpg', badge: 'OURO & DIAMANTE', title: '+R$ 100 E +R$ 200', toast: '💎 20 vendas = +R$ 200,00 NO PIX!', toastColor: '#3B82F6' }],
    [0.52, 'sandwich_kinetic', { word: 'R$ 200', img: 'trophy_3d_alpha.png', sub: 'PRÊMIO META DIAMANTE NO MESMO DIA' }],
  ],
  b18_objection: [
    [0.50, 'broll_cutout', { broll: 'b10_work_home.jpg', img: 'phone_3d_alpha.png', badge: '🎯 RESULTADO', title: 'DO ZERO AO TOPO', sub: 'EXPERIENTE OU PRIMEIRA VENDA HOJE' }],
    [0.50, 'brutalist_paper', { title: 'AUTONOMIA', sub: 'NO SEU HORÁRIO', img: 'phone_3d_alpha.png', shards: ['DO ZERO', 'TRÁFEGO PAGO', 'ORGÂNICO', 'SEU RITMO'] }],
  ],
  b19_support: [
    [0.50, 'broll_cutout', { broll: 'b18_support.jpg', img: 'box_3d_alpha.png', badge: '🤝 SUPORTE REAL', title: 'PASSO A PASSO', sub: 'ROTEIRO VALIDADO PRA DESTRAVAR' }],
    [0.50, 'ui_3d_card', { ui: 'ui_painel.jpg', badge: 'MISSÃO 1ª VENDA', title: '5 PASSOS PRÁTICOS', toast: '🚀 Guia completo dentro do painel', toastColor: '#10B981' }],
  ],
  b20_scale_intro: [
    [0.50, 'threejs_network', { badge: 'PLANO DE CARREIRA', title: 'ESCALA POR MÉRITO', sub: 'EXCLUSIVO PARA QUEM BATE METAS' }],
    [0.50, 'broll_cutout', { broll: 'b17_city_brasil.jpg', img: 'trophy_3d_alpha.png', badge: '🚀 SEGUNDA PORTA', title: 'CRESCIMENTO REAL', sub: 'MERITOCRACIA E FATURAMENTO' }],
  ],
  b21_manager: [
    [0.10, 'invert_punch', { word: 'GERENTE!', img: 'trophy_3d_alpha.png' }],
    [0.45, 'broll_cutout', { broll: 'b12_team_leader.jpg', img: 'trophy_3d_alpha.png', badge: '👑 LIDERANÇA', title: 'GERENTE RECRUTADOR', sub: 'MONTE, TREINE E LIDERE SEU TIME' }],
    [0.45, 'threejs_network', { badge: 'COMISSÃO RECORRENTE', title: 'SUA EQUIPE', sub: 'PRODUÇÃO COM SISTEMA REVENDY' }],
  ],
  b22_new_reg: [
    [0.50, 'grid_statement', { eyebrow: 'ENTENDA A DIFERENÇA', line1: 'Novo Cadastro', line2: 'CONTA GRÁTIS NO LINK', color: '#8B5CF6' }],
    [0.50, 'ui_3d_card', { ui: 'ui_indicacao.jpg', badge: 'INDIQUE E GANHE', title: 'ENVIE SEU LINK', toast: '🔗 Amigo cria conta 100% grátis', toastColor: '#8B5CF6' }],
  ],
  b23_weekly_bonus: [
    [0.50, 'brutalist_paper', { title: 'BÔNUS SEMANAL', sub: 'METAS DE 7 DIAS NO PIX', img: 'phone_3d_alpha.png', shards: ['10 CADASTROS', '20 CADASTROS', '50 CADASTROS', '100 CADASTROS'] }],
    [0.50, 'broll_cutout', { broll: 'b13_network.jpg', img: 'trophy_3d_alpha.png', badge: '📅 CICLO 7 DIAS', title: 'PRÊMIO NO PIX', sub: 'MESMO ANTES DA PRIMEIRA VENDA' }],
  ],
  b24_active_seller: [
    [0.48, 'ui_3d_card', { ui: 'ui_indicacao.jpg', badge: 'VENDEDOR ATIVO', title: '5 VENDAS = R$ 25', toast: '🎉 +R$ 25,00 · Vendedor Ativo!', toastColor: '#8B5CF6' }],
    [0.52, 'pix_rain', { title: 'R$ 25 POR ATIVO', items: ['+R$ 25,00 · João completou 5 vendas', '+R$ 25,00 · Ana completou 5 vendas', '+R$ 25,00 · Lucas completou 5 vendas', 'SEM LIMITE DE INDICAÇÕES!'] }],
  ],
  b25_cta1: [
    [0.50, 'broll_cutout', { broll: 'b14_handshake.jpg', img: 'box_3d_alpha.png', badge: '⚡ COMECE HOJE', title: 'ZERO RISCO', sub: 'SEM GASTAR COM ESTOQUE' }],
    [0.50, 'sandwich_kinetic', { word: 'COMECE', img: 'phone_3d_alpha.png', sub: 'LIBERE SEU ACESSO AGORA' }],
  ],
  b26_cta2: [
    [1.0, 'brand_outro', { title: 'REVENDY', sub: 'CATÁLOGO + PASSO A PASSO INICIAL', cta: 'CLIQUE NO BOTÃO ABAIXO →' }],
  ],
};

// Highlight power words in yellow/emerald
const GOLD_WORDS = new Set(['SEM', 'ESTOQUE', 'R$', '200', '200,00', '25', '25,00', '20', '20,00', '100', '50', 'BÔNUS', 'GERENTE', 'RECRUTADOR', 'DIAMANTE', 'HOJE', 'CLIQUE']);
const EMERALD_WORDS = new Set(['PIX', 'REVENDY', 'LUCRO', 'LUCRAM', 'COMISSÃO', 'GRÁTIS', 'ENTREGA', 'CELULAR', 'PRONTOS', 'ATIVO', 'CATÁLOGO']);

const cleanKey = (w) => w.replace(/[^A-ZÀ-Ü0-9$]/gi, '').toUpperCase();

// Build flat shot list with exact timestamps
const order = TL.beats.map(b => b.id);
const shots = [];
order.forEach((id, bi) => {
  const b = B[id];
  const w0 = bi === 0 ? 0 : f2(b.start_sec - 0.06);
  const w1 = bi === order.length - 1 ? TOTAL : f2(B[order[bi + 1]].start_sec - 0.06);
  const plan = PLAN[id];
  const win = w1 - w0;
  let acc = w0;
  plan.forEach(([frac, type, props], k) => {
    let dur = k === plan.length - 1 ? w1 - acc : win * frac;
    if (type === 'invert_punch') dur = Math.max(0.25, Math.min(dur, 0.34));
    shots.push({ beat: id, type, props, start: f2(acc), dur: f2(Math.max(0.25, Math.min(dur, w1 - acc))) });
    acc += dur;
  });
});
for (let k = 0; k < shots.length; k++) {
  const next = shots[k + 1];
  shots[k].dur = f2((next ? next.start : TOTAL) - shots[k].start);
}

// Templates generator
function renderShot(i, t0, d, type, p) {
  const t1 = f2(t0 + d);
  const durMove = f2(Math.min(d, 2.2));
  if (type === 'broll_cutout') {
    return {
      cls: 'mode-dark',
      html: `<img class="broll-bg" id="s${i}bg" src="assets/brolls/${p.broll}" alt=""/>
        <div class="broll-scrim"></div>
        <div class="pill-badge" id="s${i}b">${p.badge}</div>
        <div class="hero-title" id="s${i}t">${p.title}</div>
        <div class="hero-sub" id="s${i}u">${p.sub}</div>
        <div class="cutout-stage" id="s${i}g"><img class="cutout-3d" src="assets/${p.img}" alt=""/></div>`,
      js: `.fromTo('#s${i}bg',{scale:1.0,x:0},{scale:1.14,x:${i % 2 === 0 ? -18 : 18},duration:${d},ease:'none'},${t0})
        .fromTo('#s${i}b',{y:-28,opacity:0},{y:0,opacity:1,duration:0.28,ease:'back.out(1.7)'},${t0})
        .fromTo('#s${i}t',{y:32,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.34,ease:'expo.out'},${f2(t0 + 0.04)})
        .fromTo('#s${i}u',{opacity:0},{opacity:1,duration:0.3},${f2(t0 + 0.12)})
        .fromTo('#s${i}g',{y:60,scale:0.78,rotation:${i % 2 === 0 ? -7 : 7},opacity:0},{y:-8,scale:1.04,rotation:${i % 2 === 0 ? 3 : -3},opacity:1,duration:${durMove},ease:'expo.out'},${t0})`,
    };
  }
  if (type === 'ui_3d_card') {
    return {
      cls: 'mode-obsidian',
      html: `<div class="orb-blue"></div><div class="orb-emerald"></div>
        <div class="pill-badge blue" id="s${i}b">${p.badge}</div>
        <div class="hero-title sm" id="s${i}t">${p.title}</div>
        <div class="ui-3d-wrap" id="s${i}u">
          <div class="ui-3d-card"><img src="assets/ui/${p.ui}" alt=""/></div>
        </div>
        <div class="pix-toast" id="s${i}p" style="border-color:${p.toastColor};">${p.toast}</div>`,
      js: `.fromTo('#s${i}b',{y:-20,opacity:0},{y:0,opacity:1,duration:0.26,ease:'back.out(1.6)'},${t0})
        .fromTo('#s${i}t',{y:24,opacity:0},{y:0,opacity:1,duration:0.3,ease:'expo.out'},${f2(t0 + 0.04)})
        .fromTo('#s${i}u .ui-3d-card',{rotateY:${i % 2 === 0 ? -16 : 16},rotateX:10,scale:0.86,opacity:0},{rotateY:${i % 2 === 0 ? 4 : -4},rotateX:2,scale:1.03,opacity:1,duration:${d},ease:'power2.out'},${t0})
        .fromTo('#s${i}p',{y:34,scale:0.85,opacity:0},{y:0,scale:1,opacity:1,duration:0.35,ease:'back.out(1.8)'},${f2(t0 + 0.25)})`,
    };
  }
  if (type === 'sandwich_kinetic') {
    return {
      cls: 'mode-obsidian',
      html: `<div class="led-bokeh"></div>
        <div class="type-stack layer-back" id="s${i}bk"><span class="outline">${p.word}</span><span class="solid">${p.word}</span><span class="outline">${p.word}</span></div>
        <div class="layer-subj" id="s${i}g"><img class="cutout-3d lg" src="assets/${p.img}" alt=""/></div>
        <div class="type-stack layer-front" id="s${i}fr"><span class="outline">${p.word}</span><span class="outline" style="opacity:.4">${p.word}</span><span class="outline">${p.word}</span></div>
        <div class="saber-slash" id="s${i}s"></div>
        <div class="hero-sub bottom-sub" id="s${i}u">${p.sub}</div>`,
      js: `.fromTo('#s${i}bk,#s${i}fr',{x:-180,opacity:0},{x:0,opacity:1,duration:0.32,ease:'expo.out'},${t0})
        .fromTo('#s${i}g',{scale:0.75,rotation:-10},{scale:1.06,rotation:4,duration:${d},ease:'expo.out'},${t0})
        .fromTo('#s${i}s',{x:-760,opacity:1},{x:760,opacity:0,duration:0.55,ease:'power3.inOut'},${f2(t0 + 0.06)})
        .fromTo('#s${i}u',{y:20,opacity:0},{y:0,opacity:1,duration:0.3},${f2(t0 + 0.14)})`,
    };
  }
  if (type === 'invert_punch') {
    return {
      cls: 'mode-invert',
      html: `<div class="layer-subj"><img class="cutout-3d inv" src="assets/${p.img}" alt=""/></div>
        <div class="invert-word" id="s${i}w">${p.word}</div>`,
      js: `.fromTo('#s${i}w',{scale:1.35},{scale:1.0,duration:${d},ease:'expo.out'},${t0})`,
    };
  }
  if (type === 'brutalist_paper') {
    const pos = [[-165, -135, -7], [160, -115, 6], [-160, 140, -5], [165, 155, 8]];
    return {
      cls: 'mode-paper',
      html: `<img class="paper-tex" src="assets/brolls/b16_paper_tex.jpg" alt=""/>
        <div class="paper-x">×</div><div class="paper-stripes">//////////</div>
        <div class="paper-head" id="s${i}t"><strong>${p.title}</strong><span>${p.sub}</span></div>
        <div class="cutout-stage sm" id="s${i}g"><img class="cutout-3d md" src="assets/${p.img}" alt=""/></div>
        ${p.shards.map((sh, k) => `<div class="spec-shard" id="s${i}sh${k}">${sh}</div>`).join('')}`,
      js: `.fromTo('#s${i}t',{scale:0.72,opacity:0},{scale:1,opacity:1,duration:0.32,ease:'back.out(1.6)'},${t0})
        .fromTo('#s${i}g',{scale:0.74,rotation:-6},{scale:1.03,rotation:3,duration:${durMove},ease:'back.out(1.4)'},${t0})
        ${p.shards.map((_, k) => `.fromTo('#s${i}sh${k}',{x:0,y:0,scale:0.2,opacity:0},{x:${pos[k][0]},y:${pos[k][1]},rotation:${pos[k][2]},scale:1,opacity:1,duration:0.42,ease:'back.out(1.6)'},${f2(t0 + 0.06 + k * 0.11)})`).join('\n        ')}`,
    };
  }
  if (type === 'grid_statement') {
    return {
      cls: 'mode-grid',
      html: `<div class="grid-eyebrow" id="s${i}b">${p.eyebrow}</div>
        <div class="grid-serif" id="s${i}l1">${p.line1}</div>
        <div class="grid-sans" id="s${i}l2" style="color:${p.color};">${p.line2}</div>`,
      js: `.fromTo('#s${i}b',{y:-20,opacity:0},{y:0,opacity:1,duration:0.25},${t0})
        .fromTo('#s${i}l1',{x:-60,opacity:0},{x:0,opacity:1,duration:0.32,ease:'expo.out'},${f2(t0 + 0.05)})
        .fromTo('#s${i}l2',{x:60,scale:0.9,opacity:0},{x:0,scale:1,opacity:1,duration:0.38,ease:'back.out(1.5)'},${f2(t0 + 0.14)})`,
    };
  }
  if (type === 'grid_chart') {
    return {
      cls: 'mode-grid',
      html: `<div class="grid-eyebrow">${p.highlight}</div>
        <div class="grid-serif" style="font-size:48px;margin-bottom:24px;">${p.title}</div>
        <div class="bars-wrap">
          ${p.bars.map((bar, k) => `<div class="bar-col"><div class="bar-val" id="s${i}bv${k}">${bar.v}</div><div class="bar-fill" id="s${i}bf${k}" style="height:${bar.h}px;background:${bar.c};"></div><div class="bar-lbl">${bar.l}</div></div>`).join('')}
        </div>`,
      js: p.bars.map((_, k) => `.fromTo('#s${i}bf${k}',{scaleY:0},{scaleY:1,duration:0.4,ease:'expo.out'},${f2(t0 + k * 0.12)}).fromTo('#s${i}bv${k}',{y:14,opacity:0},{y:0,opacity:1,duration:0.26},${f2(t0 + 0.14 + k * 0.12)})`).join('\n        '),
    };
  }
  if (type === 'pix_rain') {
    return {
      cls: 'mode-obsidian',
      html: `<div class="orb-emerald"></div>
        <div class="pill-badge green">⚡ NOTIFICAÇÕES PIX</div>
        <div class="hero-title sm" id="s${i}t">${p.title}</div>
        <div class="pix-stack">
          ${p.items.map((it, k) => `<div class="pix-row" id="s${i}pr${k}"><span class="pix-dot"></span><span>${it}</span></div>`).join('')}
        </div>`,
      js: `.fromTo('#s${i}t',{scale:0.85,opacity:0},{scale:1,opacity:1,duration:0.28,ease:'expo.out'},${t0})
        ${p.items.map((_, k) => `.fromTo('#s${i}pr${k}',{x:${k % 2 === 0 ? -90 : 90},opacity:0,scale:0.9},{x:0,opacity:1,scale:1,duration:0.34,ease:'back.out(1.6)'},${f2(t0 + 0.12 + k * 0.22)})`).join('\n        ')}`,
    };
  }
  if (type === 'steps_card') {
    return {
      cls: 'mode-obsidian',
      html: `<div class="orb-blue"></div>
        <div class="step-giant" id="s${i}n">${p.num}</div>
        <div class="pill-badge blue">${p.badge}</div>
        <div class="hero-title sm" id="s${i}t">${p.title}</div>
        <div class="step-pills">
          ${p.pills.map((pl, k) => `<div class="step-pill" id="s${i}sp${k}">${pl}</div>`).join('')}
        </div>`,
      js: `.fromTo('#s${i}n',{scale:1.4,opacity:0},{scale:1,opacity:0.14,duration:0.45,ease:'expo.out'},${t0})
        .fromTo('#s${i}t',{y:24,opacity:0},{y:0,opacity:1,duration:0.3,ease:'expo.out'},${t0})
        ${p.pills.map((_, k) => `.fromTo('#s${i}sp${k}',{y:22,scale:0.85,opacity:0},{y:0,scale:1,opacity:1,duration:0.32,ease:'back.out(1.7)'},${f2(t0 + 0.12 + k * 0.14)})`).join('\n        ')}`,
    };
  }
  if (type === 'threejs_network') {
    return {
      cls: 'mode-obsidian',
      html: `<div class="orb-purple"></div>
        <div class="pill-badge purple" id="s${i}b">${p.badge}</div>
        <div class="hero-title sm" id="s${i}t">${p.title}</div>
        <div class="hero-sub" id="s${i}u">${p.sub}</div>
        <canvas class="three-slot" data-three="1" width="440" height="440"></canvas>`,
      js: `.fromTo('#s${i}b',{y:-20,opacity:0},{y:0,opacity:1,duration:0.28},${t0})
        .fromTo('#s${i}t',{scale:0.85,opacity:0},{scale:1,opacity:1,duration:0.35,ease:'expo.out'},${t0})
        .fromTo('#s${i}u',{opacity:0},{opacity:1,duration:0.3},${f2(t0 + 0.12)})`,
    };
  }
  if (type === 'brand_reveal' || type === 'brand_outro') {
    const isOutro = type === 'brand_outro';
    return {
      cls: 'mode-brand',
      html: `<div class="orb-blue lg"></div><div class="orb-emerald"></div>
        ${p.badge ? `<div class="pill-badge blue" id="s${i}b">${p.badge}</div>` : ''}
        <div class="logo-card" id="s${i}l"><img src="assets/ui/logo_revendy_bg.jpg" alt="REVENDY"/></div>
        <div class="brand-word" id="s${i}t">${p.title}</div>
        <div class="hero-sub" id="s${i}u">${p.sub}</div>
        ${isOutro ? `<div class="cta-btn" id="s${i}c">${p.cta}</div>` : ''}`,
      js: `.fromTo('#s${i}l',{scale:0.6,rotation:-8,opacity:0},{scale:1,rotation:0,opacity:1,duration:0.48,ease:'back.out(1.7)'},${t0})
        .fromTo('#s${i}t',{y:28,opacity:0},{y:0,opacity:1,duration:0.38,ease:'expo.out'},${f2(t0 + 0.1)})
        .fromTo('#s${i}u',{opacity:0},{opacity:1,duration:0.3},${f2(t0 + 0.18)})
        ${isOutro ? `.fromTo('#s${i}c',{y:30,scale:0.85,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.8)'},${f2(t0 + 0.3)})` : ''}`,
    };
  }
  return { cls: 'mode-obsidian', html: '', js: '' };
}

let scenesHtml = '';
let scenesJs = '';
shots.forEach((s, i) => {
  const r = renderShot(i, s.start, s.dur, s.type, s.props);
  scenesHtml += `    <section id="s${i}" class="scene ${r.cls}" data-start="${s.start}" data-duration="${s.dur}">\n      ${r.html}\n    </section>\n`;
  scenesJs += `    tl.set('#s${i}',{opacity:1},${s.start})\n      ${r.js}\n      .set('#s${i}',{opacity:0},${f2(s.start + s.dur)});\n`;
});

// Bulletproof spaced Safe-Zone Lyrics (3-word chunks, flex gap: 10px, ZERO word collision!)
let lyricsHtml = '';
let lyricsJs = '';
let chunkIdx = 0;
TL.beats.forEach((b) => {
  const words = (b.caption || b.spoken).split(/\s+/).filter(Boolean);
  const wDur = b.speech_sec / Math.max(1, words.length);
  for (let i = 0; i < words.length; i += 3) {
    const slice = words.slice(i, i + 3);
    const cStart = f2(b.start_sec + i * wDur);
    const cEnd = f2(b.start_sec + (i + slice.length) * wDur + 0.05);
    const spans = slice.map((w, wi) => `<span class="lw" id="lw_${chunkIdx}_${wi}">${w}</span>`).join('');
    lyricsHtml += `      <div class="lyrics-pill" id="lp_${chunkIdx}">${spans}</div>\n`;
    lyricsJs += `    tl.fromTo('#lp_${chunkIdx}',{y:14,scale:0.94,opacity:0},{y:0,scale:1,opacity:1,duration:0.11,ease:'back.out(1.6)'},${cStart}).set('#lp_${chunkIdx}',{opacity:0},${cEnd});\n`;
    slice.forEach((w, wi) => {
      const wt = f2(cStart + wi * wDur);
      const ck = cleanKey(w);
      const bg = GOLD_WORDS.has(ck) ? '#FACC15' : (EMERALD_WORDS.has(ck) ? '#10B981' : '#3B82F6');
      const fg = GOLD_WORDS.has(ck) || EMERALD_WORDS.has(ck) ? '#070A10' : '#FFFFFF';
      lyricsJs += `    tl.to('#lw_${chunkIdx}_${wi}',{backgroundColor:'${bg}',color:'${fg}',y:-2,duration:0.09}, ${wt});\n`;
    });
    chunkIdx++;
  }
});

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@700;800;900&family=JetBrains+Mono:wght@700&family=Montserrat:ital,wght@0,900;1,900&family=Playfair+Display:ital,wght@1,600&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>
  <style>
    :root { --obs: #070A10; --blue: #1C75BC; --eblue: #3B82F6; --emerald: #10B981; --purple: #8B5CF6; --gold: #FACC15; --paper: #ECEBE9; --ink: #121316; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; background: var(--obs); font-family: 'Montserrat', 'Inter', sans-serif; }
    #root { position: relative; width: 720px; height: 1280px; overflow: hidden; background: var(--obs); }

    /* Persistent Cinema Frame + Revendy Top HUD + Progress Bar */
    .cinema-matte { position: absolute; inset: 16px; border-radius: 26px; border: 1.5px solid rgba(255,255,255,0.12); pointer-events: none; z-index: 45; }
    .top-hud { position: absolute; top: 34px; left: 36px; right: 36px; display: flex; align-items: center; justify-content: space-between; z-index: 48; }
    .brand-chip { display: flex; align-items: center; gap: 10px; background: rgba(7,10,16,0.72); border: 1px solid rgba(255,255,255,0.14); padding: 6px 14px 6px 8px; border-radius: 999px; backdrop-filter: blur(8px); }
    .brand-chip img { width: 26px; height: 26px; border-radius: 7px; }
    .brand-chip span { font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.14em; color: #FFFFFF; font-weight: 700; }
    .prog-track { width: 170px; height: 6px; border-radius: 99px; background: rgba(255,255,255,0.16); overflow: hidden; }
    .prog-fill { width: 100%; height: 100%; background: linear-gradient(90deg, var(--eblue), var(--emerald)); transform-origin: left; transform: scaleX(0); }

    .scene { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 112px 36px 260px; opacity: 0; overflow: hidden; text-align: center; }
    .mode-dark { background: #070A10; color: #FFFFFF; }
    .mode-obsidian { background: radial-gradient(circle at 50% 35%, #121A2B 0%, #070A10 72%); color: #FFFFFF; }
    .mode-brand { background: radial-gradient(circle at 50% 42%, #133B6B 0%, #070A10 74%); color: #FFFFFF; justify-content: center; padding-bottom: 240px; }
    .mode-paper { background: #ECEBE9; color: var(--ink); }
    .mode-grid { background: #FCFCFC; color: var(--ink); justify-content: center; padding-bottom: 260px; background-image: linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px); background-size: 38px 38px; }
    .mode-invert { background: #E9ECEF; color: #090A0D; justify-content: center; padding: 0; }

    /* B-roll Full-bleed */
    .broll-bg { position: absolute; inset: 0; width: 720px; height: 1280px; object-fit: cover; opacity: 0.44; z-index: 1; }
    .broll-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(7,10,16,0.82) 0%, rgba(7,10,16,0.45) 45%, rgba(7,10,16,0.92) 100%); z-index: 2; }

    /* Ambient Orbs */
    .orb-blue { position: absolute; width: 420px; height: 420px; border-radius: 50%; background: var(--eblue); filter: blur(95px); opacity: 0.24; top: -80px; left: -90px; z-index: 1; }
    .orb-blue.lg { width: 540px; height: 540px; opacity: 0.34; top: 180px; left: 90px; }
    .orb-emerald { position: absolute; width: 380px; height: 380px; border-radius: 50%; background: var(--emerald); filter: blur(95px); opacity: 0.20; bottom: 180px; right: -80px; z-index: 1; }
    .orb-purple { position: absolute; width: 420px; height: 420px; border-radius: 50%; background: var(--purple); filter: blur(95px); opacity: 0.25; top: 140px; right: -90px; z-index: 1; }

    /* Typography & Badges (all z >= 6!) */
    .pill-badge { position: relative; z-index: 8; padding: 9px 20px; border-radius: 999px; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.22); font-family: 'JetBrains Mono', monospace; font-size: 16px; font-weight: 700; letter-spacing: 0.12em; color: #FFFFFF; margin-bottom: 18px; }
    .pill-badge.blue { background: rgba(59,130,246,0.22); border-color: var(--eblue); color: #93C5FD; }
    .pill-badge.green { background: rgba(16,185,129,0.22); border-color: var(--emerald); color: #6EE7B7; }
    .pill-badge.purple { background: rgba(139,92,246,0.22); border-color: var(--purple); color: #C4B5FD; }
    .hero-title { position: relative; z-index: 8; font-size: 62px; font-weight: 900; font-style: italic; text-transform: uppercase; line-height: 0.94; letter-spacing: -0.02em; text-shadow: 0 12px 32px rgba(0,0,0,0.65); }
    .hero-title.sm { font-size: 52px; }
    .hero-sub { position: relative; z-index: 8; font-family: 'JetBrains Mono', monospace; font-size: 17px; font-weight: 700; letter-spacing: 0.12em; color: var(--gold); margin-top: 12px; }
    .bottom-sub { position: absolute; bottom: 355px; left: 36px; right: 36px; }

    /* 3D Cutout Stage */
    .cutout-stage { position: relative; z-index: 7; margin-top: 28px; display: flex; align-items: center; justify-content: center; }
    .cutout-stage.sm { margin-top: 18px; }
    .cutout-3d { width: 410px; height: auto; filter: drop-shadow(0 28px 46px rgba(0,0,0,0.72)); }
    .cutout-3d.md { width: 350px; filter: drop-shadow(10px 18px 24px rgba(0,0,0,0.26)); }
    .cutout-3d.lg { width: 460px; }
    .cutout-3d.inv { width: 490px; filter: invert(1) hue-rotate(180deg) contrast(1.2); }

    /* Spatial 3D UI Cards */
    .ui-3d-wrap { position: relative; z-index: 8; width: 640px; margin-top: 28px; perspective: 1200px; }
    .ui-3d-card { border-radius: 20px; overflow: hidden; border: 2px solid rgba(59,130,246,0.45); box-shadow: 0 32px 70px rgba(0,0,0,0.75), 0 0 40px rgba(59,130,246,0.22); background: #0B0E14; }
    .ui-3d-card img { width: 100%; height: auto; display: block; }
    .pix-toast { position: relative; z-index: 12; margin-top: 24px; padding: 14px 24px; border-radius: 14px; background: rgba(11,15,25,0.92); border: 2px solid var(--emerald); font-family: 'Inter', sans-serif; font-size: 21px; font-weight: 800; color: #FFFFFF; box-shadow: 0 14px 36px rgba(0,0,0,0.55); }

    /* Industrial Roto Sandwich */
    .led-bokeh { position: absolute; top: 190px; left: 50%; transform: translateX(-50%); width: 340px; height: 20px; border-radius: 99px; background: rgba(59,130,246,0.85); filter: blur(16px); opacity: 0.55; }
    .type-stack { display: flex; flex-direction: column; align-items: center; line-height: 0.86; font-size: 112px; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -0.02em; white-space: nowrap; }
    .type-stack .solid { color: #FFFFFF; }
    .type-stack .outline { color: transparent; -webkit-text-stroke: 2.4px rgba(255,255,255,0.85); }
    .layer-back { position: relative; z-index: 4; margin-top: 150px; }
    .layer-subj { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -56%); z-index: 7; }
    .layer-front { position: absolute; top: 262px; z-index: 10; pointer-events: none; }
    .saber-slash { position: absolute; top: 44%; width: 820px; height: 14px; border-radius: 99px; background: linear-gradient(90deg, transparent, #FFFFFF, var(--eblue), var(--emerald), transparent); box-shadow: 0 0 36px var(--eblue); z-index: 12; transform: rotate(-28deg); }

    /* Invert Impact */
    .invert-word { position: relative; z-index: 14; font-size: 76px; font-weight: 900; font-style: italic; color: #090A0D; text-transform: uppercase; text-shadow: 0 6px 24px rgba(255,255,255,0.7); }

    /* Brutalist Paper Collage */
    .paper-tex { position: absolute; inset: 0; width: 720px; height: 1280px; object-fit: cover; opacity: 0.22; mix-blend-mode: multiply; z-index: 1; }
    .paper-x { position: absolute; top: 96px; left: 42px; font-size: 56px; font-weight: 900; color: var(--ink); z-index: 4; }
    .paper-stripes { position: absolute; bottom: 340px; left: 42px; font-family: 'JetBrains Mono', monospace; font-size: 24px; font-weight: 900; color: var(--ink); z-index: 4; }
    .paper-head { position: relative; z-index: 8; display: flex; flex-direction: column; align-items: center; }
    .paper-head strong { font-size: 62px; font-weight: 900; font-style: italic; line-height: 0.92; text-transform: uppercase; color: var(--ink); }
    .paper-head span { font-size: 24px; font-weight: 900; color: var(--blue); margin-top: 8px; letter-spacing: 0.06em; }
    .spec-shard { position: absolute; top: 530px; left: 50%; margin-left: -130px; width: 260px; padding: 14px 18px; border-radius: 12px; background: #121316; color: #FFFFFF; font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 700; border-left: 7px solid var(--eblue); box-shadow: 8px 14px 24px rgba(0,0,0,0.22); z-index: 12; text-align: left; }

    /* Kinetic Grid Editorial + Chart */
    .grid-eyebrow { position: relative; z-index: 8; font-family: 'JetBrains Mono', monospace; font-size: 17px; font-weight: 700; letter-spacing: 0.16em; color: var(--blue); margin-bottom: 14px; }
    .grid-serif { position: relative; z-index: 8; font-family: 'Playfair Display', serif; font-style: italic; font-size: 56px; color: var(--ink); line-height: 1.05; }
    .grid-sans { position: relative; z-index: 8; font-size: 64px; font-weight: 900; letter-spacing: -0.03em; line-height: 0.96; margin-top: 10px; }
    .bars-wrap { position: relative; z-index: 8; display: flex; align-items: flex-end; gap: 22px; height: 280px; margin-top: 12px; }
    .bar-col { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .bar-val { font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 800; color: var(--ink); }
    .bar-fill { width: 92px; border-radius: 12px 12px 0 0; transform-origin: bottom; box-shadow: 0 10px 24px rgba(0,0,0,0.14); }
    .bar-lbl { font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 700; color: #52525B; }

    /* PIX Notification Cascade */
    .pix-stack { position: relative; z-index: 8; width: 100%; max-width: 600px; display: flex; flex-direction: column; gap: 14px; margin-top: 28px; }
    .pix-row { display: flex; align-items: center; gap: 14px; padding: 18px 22px; border-radius: 16px; background: rgba(16,185,129,0.14); border: 1.5px solid rgba(16,185,129,0.5); font-family: 'Inter', sans-serif; font-size: 22px; font-weight: 800; color: #FFFFFF; text-align: left; }
    .pix-dot { width: 14px; height: 14px; border-radius: 50%; background: var(--emerald); box-shadow: 0 0 14px var(--emerald); flex-shrink: 0; }

    /* Steps Card */
    .step-giant { position: absolute; top: 150px; font-size: 320px; font-weight: 900; font-style: italic; color: var(--eblue); opacity: 0.14; z-index: 2; line-height: 0.85; }
    .step-pills { position: relative; z-index: 8; display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-top: 34px; max-width: 580px; }
    .step-pill { padding: 16px 26px; border-radius: 14px; background: rgba(59,130,246,0.18); border: 1.5px solid rgba(59,130,246,0.55); font-family: 'JetBrains Mono', monospace; font-size: 22px; font-weight: 700; color: #FFFFFF; }

    /* Three.js Canvas */
    .three-slot { position: relative; z-index: 8; margin-top: 16px; }

    /* Brand Reveal / Outro */
    .logo-card { position: relative; z-index: 8; width: 220px; height: 220px; border-radius: 46px; overflow: hidden; box-shadow: 0 24px 70px rgba(28,117,188,0.65), 0 0 0 3px rgba(255,255,255,0.22); margin-bottom: 24px; }
    .logo-card img { width: 100%; height: 100%; object-fit: cover; }
    .brand-word { position: relative; z-index: 8; font-size: 86px; font-weight: 900; font-style: italic; letter-spacing: -0.02em; color: #FFFFFF; text-shadow: 0 12px 36px rgba(28,117,188,0.6); }
    .cta-btn { position: relative; z-index: 10; margin-top: 30px; padding: 20px 36px; border-radius: 16px; background: linear-gradient(90deg, var(--emerald), #059669); color: #070A10; font-size: 26px; font-weight: 900; letter-spacing: 0.02em; box-shadow: 0 16px 40px rgba(16,185,129,0.5); }

    /* Bulletproof Spaced Safe-Zone Lyrics (bottom: 245px, flex gap: 10px -> ZERO overlap!) */
    .lyrics-wrap { position: absolute; bottom: 245px; left: 32px; right: 32px; height: 96px; display: flex; align-items: center; justify-content: center; z-index: 38; pointer-events: none; }
    .lyrics-pill { position: absolute; display: inline-flex; flex-wrap: nowrap; align-items: center; justify-content: center; gap: 10px; max-width: 656px; padding: 12px 20px; border-radius: 18px; background: rgba(7,10,16,0.92); border: 2px solid rgba(59,130,246,0.45); box-shadow: 0 14px 36px rgba(0,0,0,0.45); opacity: 0; }
    .lw { display: inline-block; padding: 4px 10px; border-radius: 9px; font-family: 'Inter', sans-serif; font-size: 27px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.01em; color: #F8FAFC; white-space: nowrap; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="720" data-height="1280">
    <div class="cinema-matte"></div>
    <div class="top-hud">
      <div class="brand-chip"><img src="assets/ui/logo_revendy_bg.jpg" alt=""/><span>REVENDY</span></div>
      <div class="prog-track"><div class="prog-fill" id="progFill"></div></div>
    </div>
    <audio src="assets/narration_mix.wav" data-start="0" data-duration="${TOTAL}"></audio>

${scenesHtml}
    <div class="lyrics-wrap">
${lyricsHtml}    </div>
  </div>
  <script>
    // Real-time Three.js 3D WebGL Geodesic Network Sphere(s)
    const threeNodes = [];
    document.querySelectorAll('canvas[data-three="1"]').forEach((canvas) => {
      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      const scene3 = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      cam.position.z = 4.2;
      const ico = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.35, 2),
        new THREE.MeshBasicMaterial({ color: 0x3B82F6, wireframe: true })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.035, 12, 80),
        new THREE.MeshBasicMaterial({ color: 0x10B981 })
      );
      ring.rotation.x = 1.1;
      scene3.add(ico);
      scene3.add(ring);
      threeNodes.push({ renderer, scene3, cam, ico, ring });
    });

    const tl = gsap.timeline({
      paused: true,
      onUpdate: () => {
        const t = tl.time();
        threeNodes.forEach((n) => {
          n.ico.rotation.y = t * 0.7;
          n.ico.rotation.x = t * 0.35;
          n.ring.rotation.z = -t * 0.9;
          n.renderer.render(n.scene3, n.cam);
        });
      }
    });

    tl.to('#progFill', { scaleX: 1, duration: ${TOTAL}, ease: 'none' }, 0);
${scenesJs}
${lyricsJs}
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(RH, 'index.html'), html);
fs.writeFileSync(path.join(RH, 'hyperframes.json'), JSON.stringify({ name: 'revendy_vsl_pro' }, null, 2));
fs.writeFileSync(path.join(RH, 'meta.json'), JSON.stringify({ name: 'Revendy VSL — Renda Sem Estoque & Metas', style_id: 'hybrid-all-styles', width: 720, height: 1280, fps: 24 }, null, 2));
console.log(`Generated Revendy HyperFrames composition: ${shots.length} micro-scenes (avg ${(TOTAL / shots.length).toFixed(2)}s/scene), ${chunkIdx} lyric pills, total=${TOTAL}s`);
