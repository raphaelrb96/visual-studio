#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROJECT_DIR = __dirname;
const ROOT = path.resolve(PROJECT_DIR, '..', '..', '..');
const MANIFEST_PATH = path.join(PROJECT_DIR, 'render_manifest.json');
const OUT_MP4 = path.join(PROJECT_DIR, 'output.mp4');
const THUMB_JPG = path.join(PROJECT_DIR, 'thumbnail.jpg');
const QA_SHEET = path.join(PROJECT_DIR, 'qa_sheet_final.jpg');

/**
 * Gera arte Art Déco Gold 100% VISUAL (ZERO texto colidindo com os textos nativos dos efeitos!)
 * para preencher slots [data-media-slot] (hero, card1..3, avatar, preview) com elegância cinematográfica.
 */
function artDecoVisualSvg(motif = 'sunburst', seed = 1) {
  const motifs = {
    sunburst: `
      <g stroke="#D4AF37" fill="none" opacity="0.58">
        ${Array.from({ length: 16 }, (_, i) => {
          const ang = (i * 22.5 * Math.PI) / 180;
          const x2 = (320 + Math.cos(ang) * 290).toFixed(1);
          const y2 = (180 + Math.sin(ang) * 290).toFixed(1);
          return `<line x1="320" y1="180" x2="${x2}" y2="${y2}" stroke-width="${i % 2 === 0 ? 2 : 1}" opacity="${i % 2 === 0 ? 0.45 : 0.22}"/>`;
        }).join('')}
        <circle cx="320" cy="180" r="92" stroke-width="3" opacity="0.82"/>
        <circle cx="320" cy="180" r="68" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.65"/>
        <polygon points="304,148 358,180 304,212" fill="url(#gold)" stroke="#FFF4C2" stroke-width="2"/>
      </g>`,
    cinema: `
      <g stroke="#D4AF37" fill="none">
        <rect x="130" y="76" width="380" height="208" rx="18" fill="#171222" stroke-width="2.5"/>
        <rect x="148" y="94" width="344" height="172" rx="10" stroke="#F4D878" stroke-opacity="0.4" stroke-width="1.2"/>
        <circle cx="320" cy="180" r="56" fill="url(#goldSoft)" stroke="#D4AF37" stroke-width="3"/>
        <circle cx="320" cy="180" r="38" stroke="#FFF4C2" stroke-width="1.5" stroke-dasharray="8 4"/>
        <polygon points="309,162 344,180 309,198" fill="#D4AF37"/>
        <rect x="160" y="106" width="24" height="12" rx="2" fill="#D4AF37" opacity="0.75"/>
        <rect x="456" y="106" width="24" height="12" rx="2" fill="#D4AF37" opacity="0.45"/>
      </g>`,
    dashboard: `
      <g stroke="#D4AF37" fill="none">
        <rect x="96" y="54" width="448" height="252" rx="16" fill="#14101D" stroke-width="2.2"/>
        <line x1="96" y1="96" x2="544" y2="96" stroke-opacity="0.45" stroke-width="1.5"/>
        <circle cx="122" cy="75" r="5" fill="#D4AF37"/><circle cx="140" cy="75" r="5" fill="#F4D878" opacity="0.6"/><circle cx="158" cy="75" r="5" fill="#D4AF37" opacity="0.35"/>
        <rect x="120" y="116" width="184" height="112" rx="10" fill="url(#goldSoft)" stroke-opacity="0.65"/>
        <polygon points="198,154 234,172 198,190" fill="#D4AF37"/>
        <rect x="322" y="116" width="198" height="48" rx="8" fill="#1E172B" stroke-opacity="0.5"/>
        <rect x="322" y="178" width="198" height="50" rx="8" fill="#1E172B" stroke-opacity="0.5"/>
        <rect x="120" y="244" width="400" height="42" rx="8" fill="#1A1424" stroke-opacity="0.45"/>
        <rect x="134" y="258" width="142" height="14" rx="4" fill="#D4AF37" opacity="0.85"/>
        <rect x="286" y="258" width="112" height="14" rx="4" fill="#F4D878" opacity="0.5"/>
        <rect x="408" y="258" width="96" height="14" rx="4" fill="#D4AF37" opacity="0.35"/>
      </g>`,
    growth: `
      <g stroke="#D4AF37" fill="none">
        <line x1="112" y1="286" x2="528" y2="286" stroke-width="2" opacity="0.6"/>
        <rect x="144" y="216" width="54" height="70" rx="6" fill="url(#goldBar)" stroke-width="1.5"/>
        <rect x="226" y="176" width="54" height="110" rx="6" fill="url(#goldBar)" stroke-width="1.5"/>
        <rect x="308" y="132" width="54" height="154" rx="6" fill="url(#goldBar)" stroke-width="1.5"/>
        <rect x="390" y="78" width="54" height="208" rx="6" fill="url(#gold)" stroke="#FFF4C2" stroke-width="2"/>
        <polyline points="171,196 253,154 335,110 417,58" stroke="#FFF4C2" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="417" cy="58" r="8" fill="#FFF4C2"/>
      </g>`,
    formats: `
      <g stroke="#D4AF37" fill="none">
        <rect x="92" y="114" width="184" height="104" rx="10" fill="#181323" stroke-width="2.2"/>
        <rect x="306" y="66" width="102" height="184" rx="12" fill="url(#goldSoft)" stroke="#FFF4C2" stroke-width="2.5"/>
        <rect x="438" y="102" width="118" height="118" rx="10" fill="#181323" stroke-width="2.2"/>
        <polygon points="174,154 200,166 174,178" fill="#D4AF37"/>
        <polygon points="348,144 374,158 348,172" fill="#FFF4C2"/>
        <polygon points="488,148 514,161 488,174" fill="#D4AF37"/>
      </g>`,
    gift: `
      <g stroke="#D4AF37" fill="none">
        <circle cx="320" cy="180" r="108" fill="url(#goldSoft)" stroke-opacity="0.55" stroke-width="2"/>
        <rect x="234" y="136" width="172" height="118" rx="12" fill="#1A1426" stroke="#F4D878" stroke-width="2.5"/>
        <line x1="320" y1="136" x2="320" y2="254" stroke="#D4AF37" stroke-width="10"/>
        <line x1="234" y1="186" x2="406" y2="186" stroke="#D4AF37" stroke-width="10"/>
        <path d="M320 136 C284 96, 246 112, 274 136 M320 136 C356 96, 394 112, 366 136" stroke="#FFF4C2" stroke-width="4" stroke-linecap="round"/>
        <circle cx="176" cy="102" r="5" fill="#F4D878"/><circle cx="472" cy="110" r="6" fill="#D4AF37"/><circle cx="456" cy="256" r="4" fill="#FFF4C2"/>
      </g>`,
    audio: `
      <g stroke="#D4AF37" fill="none">
        ${Array.from({ length: 19 }, (_, i) => {
          const x = 112 + i * 22;
          const h = 28 + Math.round(Math.abs(Math.sin((i + seed) * 0.72)) * 136);
          const y = 180 - h / 2;
          return `<rect x="${x}" y="${y}" width="12" height="${h}" rx="6" fill="url(#goldBar)" stroke="#F4D878" stroke-width="1"/>`;
        }).join('')}
      </g>`,
    emblem: `
      <g stroke="#D4AF37" fill="none">
        <polygon points="320,52 436,180 320,308 204,180" fill="url(#goldSoft)" stroke-width="2.5"/>
        <polygon points="320,84 404,180 320,276 236,180" stroke="#FFF4C2" stroke-width="1.5" opacity="0.7"/>
        <circle cx="320" cy="180" r="48" fill="#151020" stroke="#D4AF37" stroke-width="3"/>
        <polygon points="308,158 346,180 308,202" fill="#D4AF37"/>
      </g>`,
  };

  const body = motifs[motif] || motifs.sunburst;
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">',
    '<defs>',
    '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E162B"/><stop offset="55%" stop-color="#120E1A"/><stop offset="100%" stop-color="#09070E"/></linearGradient>',
    '<radialGradient id="gl" cx="50%" cy="46%" r="58%"><stop offset="0%" stop-color="#D4AF37" stop-opacity="0.34"/><stop offset="100%" stop-color="#09070E" stop-opacity="0"/></radialGradient>',
    '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFF2B8"/><stop offset="50%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#9A7518"/></linearGradient>',
    '<linearGradient id="goldBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F4D878" stop-opacity="0.92"/><stop offset="100%" stop-color="#8A6714" stop-opacity="0.68"/></linearGradient>',
    '<radialGradient id="goldSoft" cx="50%" cy="50%" r="60%"><stop offset="0%" stop-color="#D4AF37" stop-opacity="0.30"/><stop offset="100%" stop-color="#181224" stop-opacity="0.88"/></radialGradient>',
    '</defs>',
    '<rect width="640" height="360" fill="url(#bg)"/>',
    '<rect width="640" height="360" fill="url(#gl)"/>',
    '<rect x="14" y="14" width="612" height="332" fill="none" stroke="#D4AF37" stroke-width="2" stroke-opacity="0.55"/>',
    '<rect x="24" y="24" width="592" height="312" fill="none" stroke="#F4D878" stroke-width="1" stroke-opacity="0.28"/>',
    body,
    '</svg>',
  ].join('');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Copy real por cena (elimina 100% dos textos placeholder de catálogo em todos os 23 efeitos!)
const SCENE_COPY_OVERRIDES = {
  1: { motif: 'cinema', badge: 'VÍDEO TURBO · 16:9', headline: 'QUALIDADE DE CINEMA', subtitle: 'Repare no ritmo, na luz e na precisão deste vídeo' },
  2: { motif: 'sunburst', badge: 'EM POUCOS MINUTOS', headline: 'NÍVEL DE ESTÚDIO', subtitle: 'Sem perder tempo nem travar na produção' },
  3: { motif: 'emblem', badge: 'SEM BUROCRACIA', headline: 'SEM EQUIPES CARAS', subtitle: 'Esqueça semanas editando e folhas fixas pesadas' },
  4: { motif: 'sunburst', badge: '★ VÍDEO TURBO', headline: 'VÍDEO TURBO', subtitle: 'Do briefing ao MP4 finalizado em minutos' },
  5: { motif: 'dashboard', badge: 'ECOSSISTEMA COMPLETO', headline: 'VÍDEO TURBO STUDIO', cards: ['EMPRESAS ✓', 'ESTÚDIO', 'PESSOAL'] },
  6: { motif: 'growth', badge: 'AGÊNCIA B2B', metric: '365d', metricLabel: 'VENDAS NO AR', headline: 'PARA EMPRESAS', subtitle: 'Vídeos prontos toda semana para vender todo dia' },
  7: { motif: 'dashboard', badge: 'AGÊNCIA MENSAL', headline: 'FLUXO AUTOMÁTICO', items: ['Briefing Único', 'Agenda Exata', 'Roteiro + Voz', 'Entrega Pronta'] },
  8: { motif: 'cinema', badge: 'ENTREGA COMPLETA', headline: 'TUDO PRONTO', items: ['Roteiro persuasivo', 'Voz neural PT-BR', 'Identidade da marca'], subItems: ['Gancho forte nos 3s iniciais', 'Ritmo natural e humano', 'Cores e estilo oficiais'] },
  9: { motif: 'dashboard', badge: 'ESTÚDIO ONLINE', headline: 'CONTROLE TOTAL', items: ['Legendas Karaoke', 'Personagens 2D', '64 Efeitos + SFX', '33+ Estilos Visuais'] },
  10: { motif: 'dashboard', badge: 'NO NAVEGADOR', headline: 'EDITE TUDO AO VIVO', items: ['MODELOS', 'FONTES', 'CORES', 'ANIMAÇÕES'], subItems: ['Prontos p/ usar', 'Tipografia Pro', 'Paleta da Marca', 'Motion 100% 2D'] },
  11: { motif: 'emblem', badge: 'TEMPO REAL', headline: '33+ ESTILOS AO VIVO', subtitle: 'Personagens, cenários e shaders no navegador' },
  12: { motif: 'formats', badge: 'MULTI-FORMATO', headline: '16:9 · 9:16 · 1:1', subtitle: 'YouTube, Reels, Shorts e Feed em 1 clique' },
  13: { motif: 'gift', badge: 'USO PESSOAL', headline: 'PACOTE PESSOAL', subtitle: 'Para celebrar quem você ama em grande estilo' },
  14: { motif: 'gift', badge: '★ HOMENAGEM', metric: 'PELO NOME', metricLabel: 'EMOCIONE HOJE', headline: 'HOMENAGENS ÚNICAS', messages: ['Vídeo exclusivo chamando pelo nome!'] },
  15: { motif: 'gift', badge: 'WHATSAPP · B2C', headline: 'PARABÉNS ANIMADO', messages: ['Quer mandar um parabéns inesquecível?', 'Personagem pronto em minutos no WhatsApp! ✓'] },
  16: { motif: 'emblem', badge: 'SEM MENSALIDADE', headline: 'PAGAMENTO ÚNICO', ctaLabel: 'ESCOLHER AGORA' },
  17: { motif: 'growth', badge: 'RETENÇÃO & ROI', metric: '+312%', metricLabel: 'Retenção Real', headline: 'MULTIPLIQUE VENDAS' },
  18: { motif: 'cinema', badge: 'KARAOKE SYNC', headline: 'LEGENDAS DINÂMICAS', subtitle: 'Palavra por palavra mantendo a atenção até o fim' },
  19: { motif: 'audio', badge: 'MASTER -14 LUFS', headline: 'ÁUDIO DE ESTÚDIO', items: ['VOZ NEURAL', 'TRILHA BGM', 'SFX REAIS', 'MIX -14 LUFS'] },
  20: { motif: 'sunburst', badge: 'VELOCIDADE TURBO', headline: 'FRAÇÃO DO TEMPO', cards: ['ROTEIRO IA', 'MOTION 2D', 'VÍDEO TURBO', 'ÁUDIO PRO'] },
  21: { motif: 'emblem', badge: 'SUA VEZ AGORA', metric: '03 : OPÇÕES', headline: 'ESCOLHA SEU CAMINHO', ctaLabel: 'COMECE AGORA' },
  22: { motif: 'sunburst', badge: 'VÍDEO TURBO', handle: '@videoturbo', headline: 'CLIQUE AO LADO', subtitle: 'Escolha um dos 3 botões e comece agora', ctaLabel: 'Começar Agora' },
  23: { motif: 'emblem', badge: '★ VÍDEO TURBO', headline: 'VÍDEO TURBO', subtitle: 'Sua produtora audiovisual inteligente' },
};

async function main() {
  // 1. Injeta variablesOverride reais + mediaOverrides Art Déco Gold (100% visuais, sem texto) + posicionamento 16:9 limpo
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  manifest.scenes = manifest.scenes.map((sc) => {
    const ov = SCENE_COPY_OVERRIDES[sc.order] || { motif: 'sunburst', badge: 'VÍDEO TURBO', headline: sc.headline };
    const art = artDecoVisualSvg(ov.motif, sc.order);
    const { motif, ...copyVars } = ov;
    return {
      ...sc,
      variablesOverride: {
        brandName: 'Vídeo Turbo',
        handle: '@videoturbo',
        ...copyVars,
      },
      characterBindings: (sc.characterBindings || []).map((cb) => ({
        ...cb,
        // Ancora o apresentador com folga no corredor direito reservado (166px) em 16:9 -> ZERO colisão com efeitos!
        xPct: 86,
        yPct: 82,
        scale: 0.84,
      })),
      mediaOverrides: {
        hero: art,
        card1: art,
        card2: art,
        card3: art,
        img1: art,
        img2: art,
        img3: art,
        preview: art,
        avatar: art,
      },
    };
  });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('[OK] variablesOverride reais + mediaOverrides Art Déco visuais + corredor 16:9 aplicados nas 23 cenas.');

  if (process.argv.includes('--prepare-only')) {
    console.log('[OK] Modo --prepare-only concluído.');
    return;
  }

  // 2. Telemetria rendering
  try {
    const res = await fetch('http://localhost:3000/api/studio/jobs/UrWXoRqCSZ2FZequBm5A/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-job-token': 'vt_mxxcq2xb_1msur2so' },
      body: JSON.stringify({
        uid: 'kNpdVBbIFINV1NxPQvXYHt6pA7A2',
        brandId: 'video-turbo',
        jobToken: 'vt_mxxcq2xb_1msur2so',
        status: 'rendering',
        progress: 65,
        step: 'Passo 8: Re-renderizando 23 cenas 16:9 corrigidas via /stage-render (1920x1080 · art-deco-gold)',
        message: 'Renderizador v8 corrigido: zero dupla escala, auto-fit 16:9 sem cortes, corredor de apresentador e copy real Vídeo Turbo.',
      }),
    });
    console.log('[Telemetry] rendering ->', res.status, await res.text());
  } catch (e) {
    console.warn('[Telemetry] Aviso:', e.message);
  }

  // 3. Render determinístico via /stage-render (Playwright + FFmpeg)
  execFileSync(
    'node',
    [
      path.join(ROOT, 'render-engine', 'v8_deterministic_renderer.js'),
      '--manifest', MANIFEST_PATH,
      '--out', OUT_MP4,
      '--appUrl', 'http://localhost:3000',
      '--fps', '24',
    ],
    { stdio: 'inherit' }
  );

  // 4. Thumbnail + Contact Sheet 4x4 + ffprobe
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', OUT_MP4, '-ss', '00:00:13.0', '-vframes', '1', '-q:v', '2', THUMB_JPG], { stdio: 'inherit' });
  execFileSync(
    'ffmpeg',
    [
      '-y', '-v', 'error',
      '-i', OUT_MP4,
      '-vf', "fps=1/5.5,scale=480:-1,drawtext=text='%{pts\\:hms}':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.7,tile=4x4",
      '-frames:v', '1',
      QA_SHEET,
    ],
    { stdio: 'inherit' }
  );
  const info = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate', '-of', 'default=noprint_wrappers=1', OUT_MP4],
    { encoding: 'utf8' }
  );
  console.log('\n=== FFPROBE OUTPUT ===\n' + info);
}

main().catch((err) => {
  console.error('[ERRO RENDER]', err);
  process.exit(1);
});
