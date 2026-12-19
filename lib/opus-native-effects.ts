import type { BuiltinEffectDef } from './builtin-effects';

const SFX = {
  WHOOSH: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg',
  POP: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg',
  CONFIRM: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg',
  IMPACT: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg',
  SWIPE: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_swipe_ogg',
  CLICK: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_click_ogg',
  TYPING: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_typing_ogg',
  PAPER: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_paper_ogg',
  RISER: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_riser_fs-685256-riser-sound-effect-short-wav_ogg',
  CAMERA: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_camera_ogg',
} as const;

const DRAFT_WIDE_SVG =
  "data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%3Cpath%20d%3D%22M0%20145%20L80%2088%20L155%20128%20L230%2064%20L320%20136%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.09)%22%2F%3E%3Ccircle%20cx%3D%22248%22%20cy%3D%2248%22%20r%3D%2216%22%20fill%3D%22rgba(255%2C255%2C255%2C0.18)%22%2F%3E%3C%2Fsvg%3E";

/**
 * 14 Efeitos Atômicos "Native Moves" (v12.0)
 * Extraídos da engenharia reversa do lemomo-ai/lemo-opuscar e convertidos para o contrato
 * desacoplado do Visual Studio (`360×640` + reflow `16:9`/`1:1`, tokens `--st-*`, `[data-media-slot]`, `VS_MOTION` e SFX sincronizados).
 */
export const OPUS_NATIVE_EFFECTS: BuiltinEffectDef[] = [
  // 1. Forensic Circle + 2x Loupe
  {
    id: 'forensic-circle-loupe',
    name: '/forensic-circle-loupe — Congela, Circula & Lupa 2x',
    category: 'Investigação & Dados',
    description:
      'Congela a evidência visual, traça um círculo vermelho em sentido horário e abre uma lupa 2x com etiqueta técnica apontando o detalhe decisivo.',
    whenToUse: 'Destacar erro invisível, detalhe de produto, prova forense ou ponto crítico em uma imagem.',
    durationSec: 4.8,
    pacingTier: 'medium-editorial',
    energyLevel: 'high',
    supportsMedia: true,
    mediaSlots: [{ slot: 'hero', aspectRatio: '16:9', kind: 'photo', label: 'Evidência Principal' }],
    camera: { movement: 'macro-push' },
    lighting: { style: 'forensic-desk' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:frame', 'L1:red-circle', 'L2:loupe-2x', 'L3:tag'] },
    audio: {
      suggestedSfx: 'camera',
      sfxCues: [
        { offsetSec: 0.14, sfxRole: 'camera', sfxAssetId: SFX.CAMERA, label: 'Congela Quadro', vol: 0.38 },
        { offsetSec: 0.55, sfxRole: 'swipe', sfxAssetId: SFX.SWIPE, label: 'Traço Círculo', vol: 0.34 },
        { offsetSec: 1.05, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Lupa 2x Aberta', vol: 0.40 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Evidência + Flash', kind: 'subject', startSec: 0.14, endSec: 4.8 },
      { id: 'l2', label: 'L2 · Círculo + Lupa 2x', kind: 'overlay', startSec: 0.55, endSec: 4.8 },
    ],
    htmlTemplate: `<div class="fx-stage op-fcl"><div class="fx-focal-glow"></div><div class="op-fcl-head"><span class="op-chip">EVIDÊNCIA · 01</span><span class="op-tc">T+00:03.2</span></div><div class="fx-card op-fcl-frame"><div class="fx-media-box op-fcl-media"><img class="fx-media-img" data-media-slot="hero" src="${DRAFT_WIDE_SVG}" alt=""/><svg class="op-fcl-svg" viewBox="0 0 300 180"><circle class="op-ring" cx="150" cy="90" r="46" fill="none" stroke="var(--st-primary)" stroke-width="3.5" stroke-dasharray="290" stroke-dashoffset="290"/><line class="op-lead" x1="194" y1="74" x2="262" y2="34" stroke="var(--st-primary)" stroke-width="2" stroke-dasharray="90" stroke-dashoffset="90"/></svg></div><div class="op-loupe"><span class="op-loupe-tag">ZOOM 2.0×</span><strong class="fx-title op-loupe-v">PONTO CRÍTICO</strong></div></div><p class="fx-muted op-fcl-sub">Detalhe ampliado no quadro exato da virada</p></div>`,
    cssTemplate: `.op-fcl{gap:10px}.op-fcl-head{width:316px;display:flex;justify-content:space-between;align-items:center;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:800}.op-chip{background:var(--st-primary);color:var(--st-on-primary);padding:3px 9px;border-radius:3px;letter-spacing:0.12em}.op-tc{color:var(--st-muted)}.op-fcl-frame{width:316px;padding:10px;display:flex;flex-direction:column;gap:10px}.op-fcl-media{width:100%;height:178px;position:relative}.op-fcl-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5}.op-loupe{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:var(--st-surface-alt);border:1.5px solid var(--st-primary)}.op-loupe-tag{font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:800;color:var(--st-primary);letter-spacing:0.12em}.op-loupe-v{font-size:14px;font-weight:900}.op-fcl-sub{margin:0;font-size:11px;font-weight:700;text-align:center;max-width:300px}`,
    gsapTimeline: `tl.from('.op-fcl-head,.op-fcl-frame',{opacity:0,y:16,duration:0.32,ease:'expo.out',stagger:0.08},0.10);tl.to('.op-ring',{strokeDashoffset:0,duration:0.52,ease:'expo.out'},0.52);tl.to('.op-lead',{strokeDashoffset:0,duration:0.35,ease:'power3.out'},0.86);tl.from('.op-loupe',{scale:0.86,opacity:0,duration:0.42,ease:'back.out(1.6)'},1.02);tl.from('.op-fcl-sub',{opacity:0,y:10,duration:0.35,ease:'expo.out'},1.35);tl.to('.op-fcl-media img',{scale:1.08,duration:3.4,ease:'none'},0.6);`,
    source: 'builtin',
  },

  // 2. Three-Column Sync Clock
  {
    id: 'three-col-sync-clock',
    name: '/three-col-sync-clock — Grade Sincronizada com Cronômetro',
    category: 'Investigação & Dados',
    description:
      'Cronômetro mestre no topo comanda 3 colunas independentes (Roteiro, Visual, Áudio) que acendem na ordem exata até a linha de sincronia.',
    whenToUse: 'Mostrar 3 fontes, etapas ou pilares convergindo no mesmo segundo sob um cronômetro.',
    durationSec: 5.2,
    pacingTier: 'rich-multi-step',
    energyLevel: 'medium',
    supportsMedia: false,
    camera: { movement: 'locked-plate' },
    lighting: { style: 'forensic-desk' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:clock', 'L1:cols-3x', 'L2:sync-line'] },
    audio: {
      suggestedSfx: 'click',
      sfxCues: [
        { offsetSec: 0.16, sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH, label: 'Cronômetro Ativo', vol: 0.34 },
        { offsetSec: 0.65, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Fonte 01', vol: 0.34 },
        { offsetSec: 1.15, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Fonte 02', vol: 0.34 },
        { offsetSec: 1.65, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Sincronia Total', vol: 0.42 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Relógio Mestre', kind: 'typography', startSec: 0.16, endSec: 5.2 },
      { id: 'l2', label: 'L2 · 3 Colunas + Linha Sync', kind: 'subject', startSec: 0.65, endSec: 5.2 },
    ],
    htmlTemplate: `<div class="fx-stage op-3cs"><div class="op-clock-bar"><span class="op-dot"></span><strong class="op-clock-val">T+00:05.0</strong><span class="op-clock-lbl">SYNC MASTER</span></div><div class="op-cols"><div class="fx-card op-col c1"><small>01 · ROTEIRO</small><strong>Gancho 3s</strong><span>OK</span></div><div class="fx-card op-col c2"><small>02 · VISUAL</small><strong>Motion 2D</strong><span>OK</span></div><div class="fx-card op-col c3"><small>03 · ÁUDIO</small><strong>-14 LUFS</strong><span>OK</span></div><div class="op-sync-line"></div></div><div class="fx-pill op-sync-badge">✓ 3 CAMADAS SINCRONIZADAS</div></div>`,
    cssTemplate: `.op-3cs{gap:14px}.op-clock-bar{width:316px;padding:10px 14px;border-radius:12px;background:var(--st-surface);border:1.5px solid var(--st-border);display:flex;align-items:center;justify-content:space-between;font-family:'JetBrains Mono',monospace}.op-dot{width:8px;height:8px;border-radius:50%;background:var(--st-primary)}.op-clock-val{font-size:18px;font-weight:900;color:var(--st-text)}.op-clock-lbl{font-size:9px;color:var(--st-muted);letter-spacing:0.14em}.op-cols{position:relative;width:316px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.op-col{padding:14px 8px;text-align:center;display:flex;flex-direction:column;gap:6px}.op-col small{font-family:'JetBrains Mono',monospace;font-size:8.5px;color:var(--st-muted);font-weight:800}.op-col strong{font-size:12px;font-weight:900}.op-col span{font-size:9px;font-weight:900;color:var(--st-primary)}.op-sync-line{position:absolute;left:-4px;right:-4px;top:50%;height:2px;background:var(--st-primary);box-shadow:0 0 12px var(--st-primary);transform-origin:left center;z-index:6}.op-sync-badge{padding:7px 14px;font-size:10px;letter-spacing:0.1em}`,
    gsapTimeline: `tl.from('.op-clock-bar',{y:-20,opacity:0,duration:0.38,ease:'expo.out'},0.14);tl.from('.op-col.c1',{y:24,opacity:0,duration:0.35,ease:'expo.out'},0.62);tl.from('.op-col.c2',{y:24,opacity:0,duration:0.35,ease:'expo.out'},1.10);tl.from('.op-col.c3',{y:24,opacity:0,duration:0.35,ease:'expo.out'},1.58);tl.fromTo('.op-sync-line',{scaleX:0,opacity:0},{scaleX:1,opacity:1,duration:0.42,ease:'expo.out'},2.00);tl.from('.op-sync-badge',{scale:0.8,opacity:0,duration:0.36,ease:'back.out(1.7)'},2.25);`,
    source: 'builtin',
  },

  // 3. Document Red Highlight Wipe
  {
    id: 'doc-red-highlight-wipe',
    name: '/doc-red-highlight-wipe — Recorte de Documento Grifado',
    category: 'Editorial & Prova',
    description:
      'Página de relatório/documento com a frase decisiva sendo riscada por marca-texto translúcido da esquerda para a direita + selo de confirmação.',
    whenToUse: 'Citar prova documental, dado de pesquisa, citação real ou cláusula decisiva.',
    durationSec: 4.5,
    pacingTier: 'medium-editorial',
    energyLevel: 'medium',
    supportsMedia: false,
    camera: { movement: 'dolly-in' },
    lighting: { style: 'editorial-soft' },
    environment: { backdropType: 'paper-desk' },
    motion: { zLayers: ['L0:doc-card', 'L1:highlight-wipe', 'L2:verdict'] },
    audio: {
      suggestedSfx: 'paper',
      sfxCues: [
        { offsetSec: 0.14, sfxRole: 'paper', sfxAssetId: SFX.PAPER, label: 'Documento Entra', vol: 0.36 },
        { offsetSec: 0.72, sfxRole: 'swipe', sfxAssetId: SFX.SWIPE, label: 'Marca-Texto', vol: 0.34 },
        { offsetSec: 1.45, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Veredito', vol: 0.40 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Recorte Editorial', kind: 'subject', startSec: 0.14, endSec: 4.5 },
      { id: 'l2', label: 'L2 · Wipe Marca-Texto', kind: 'overlay', startSec: 0.72, endSec: 4.5 },
    ],
    htmlTemplate: `<div class="fx-stage op-doc"><div class="fx-card op-doc-sheet"><div class="op-doc-meta"><span>RELATÓRIO · DADO VERIFICADO</span><span>#2026</span></div><p class="op-doc-p">Vídeos com ritmo guiado pela narrativa e transições físicas aumentam a retenção em <span class="op-hl-wrap"><span class="op-hl-bg"></span><strong>até 3,4× nos primeiros 15 segundos</strong></span> em comparação a cortes secos.</p><div class="op-doc-stamp">✓ PROVA CONFIRMADA</div></div></div>`,
    cssTemplate: `.op-doc-sheet{width:316px;padding:20px 18px;display:flex;flex-direction:column;gap:14px;text-align:left}.op-doc-meta{display:flex;justify-content:space-between;font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:800;color:var(--st-muted);border-bottom:1px solid var(--st-border);padding-bottom:8px}.op-doc-p{margin:0;font-size:15px;line-height:1.5;font-weight:600;color:var(--st-surface-text)}.op-hl-wrap{position:relative;display:inline;padding:1px 4px}.op-hl-bg{position:absolute;inset:0;background:var(--st-primary);opacity:0.32;transform-origin:left center;border-radius:3px}.op-hl-wrap strong{position:relative;z-index:2;font-weight:900;color:var(--st-text)}.op-doc-stamp{align-self:flex-start;padding:5px 11px;border-radius:6px;background:var(--st-primary);color:var(--st-on-primary);font-size:10px;font-weight:900;letter-spacing:0.12em}`,
    gsapTimeline: `tl.from('.op-doc-sheet',{y:28,opacity:0,scale:0.95,duration:0.46,ease:'expo.out'},0.12);tl.fromTo('.op-hl-bg',{scaleX:0},{scaleX:1,duration:0.55,ease:'expo.out'},0.70);tl.from('.op-doc-stamp',{scale:1.4,opacity:0,duration:0.28,ease:'back.out(1.8)'},1.42);tl.to('.op-doc-sheet',{scale:1.03,duration:2.8,ease:'sine.inOut'},1.5);`,
    source: 'builtin',
  },

  // 4. Keynote Bento Snap
  {
    id: 'keynote-bento-snap',
    name: '/keynote-bento-snap — Caos de Cards → Grade Bento',
    category: 'Na tela',
    description:
      'Cards desordenados espalhados no palco encaixam instantaneamente com mola numa grade Bento simétrica estilo lançamento Keynote Tech.',
    whenToUse: 'Mostrar organização, simplicidade de um app SaaS ou consolidação de ferramentas em 1 clique.',
    durationSec: 5.0,
    pacingTier: 'rich-multi-step',
    energyLevel: 'high',
    supportsMedia: false,
    camera: { movement: 'pull-back' },
    lighting: { style: 'keynote-glow' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:glow', 'L1:bento-grid', 'L2:title'] },
    audio: {
      suggestedSfx: 'impact',
      sfxCues: [
        { offsetSec: 0.14, sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH, label: 'Cards Espalhados', vol: 0.34 },
        { offsetSec: 0.92, sfxRole: 'impact', sfxAssetId: SFX.IMPACT, label: 'Snap Grade Bento', vol: 0.42 },
        { offsetSec: 1.55, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Ordem Pronta', vol: 0.38 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Caos → Snap Bento', kind: 'subject', startSec: 0.14, endSec: 5.0 },
      { id: 'l2', label: 'L2 · Chamada Keynote', kind: 'typography', startSec: 1.45, endSec: 5.0 },
    ],
    htmlTemplate: `<div class="fx-stage op-kb"><div class="fx-focal-glow"></div><span class="fx-pill op-kb-pill">1 CLIQUE · ZERO CAOS</span><div class="op-bento"><div class="fx-card op-b b1"><strong>ROTEIRO</strong><small>IA Cloud</small></div><div class="fx-card op-b b2"><strong>VOZ PT-BR</strong><small>Lip-Sync</small></div><div class="fx-card op-b b3"><strong>MOTION 2D</strong><small>64 Efeitos</small></div><div class="fx-card op-b b4"><strong>RENDER</strong><small>1080p MP4</small></div></div><h2 class="fx-title op-kb-h">Tudo no lugar certo.</h2></div>`,
    cssTemplate: `.op-kb{gap:14px;text-align:center}.op-kb-pill{padding:5px 12px;font-size:9.5px;letter-spacing:0.15em}.op-bento{width:312px;display:grid;grid-template-columns:1fr 1fr;gap:10px}.op-b{padding:16px 12px;display:flex;flex-direction:column;gap:4px;text-align:left}.op-b strong{font-size:13px;font-weight:900;color:var(--st-text)}.op-b small{font-size:10px;font-weight:700;color:var(--st-primary)}.op-kb-h{margin:0;font-size:24px;font-weight:900}`,
    gsapTimeline: `tl.set('.op-b.b1',{x:-38,y:-28,rotation:-12});tl.set('.op-b.b2',{x:42,y:-20,rotation:10});tl.set('.op-b.b3',{x:-34,y:30,rotation:9});tl.set('.op-b.b4',{x:36,y:26,rotation:-11});tl.from('.op-b',{opacity:0,scale:0.75,duration:0.42,stagger:0.06,ease:'power2.out'},0.10);tl.to('.op-b',{x:0,y:0,rotation:0,scale:1,duration:0.55,stagger:0.05,ease:'back.out(1.6)'},0.88);tl.from('.op-kb-pill,.op-kb-h',{y:18,opacity:0,stagger:0.12,duration:0.42,ease:'expo.out'},1.38);`,
    source: 'builtin',
  },

  // 5. Exploded Teardown Layers
  {
    id: 'exploded-teardown-layers',
    name: '/exploded-teardown-layers — Camadas Explodidas com Cotas',
    category: 'Diagramas & Tech',
    description:
      'Quatro placas técnicas se elevam em onda isométrica revelando a anatomia interna com rótulos e linhas de cota.',
    whenToUse: 'Explicar arquitetura de produto, camadas de um sistema, hardware ou stack de IA.',
    durationSec: 5.2,
    pacingTier: 'rich-multi-step',
    energyLevel: 'medium',
    supportsMedia: false,
    camera: { movement: 'crane-up' },
    lighting: { style: 'blueprint-clean' },
    environment: { backdropType: 'blueprint-grid' },
    motion: { zLayers: ['L0:stack', 'L1:wave-lift', 'L2:callouts'] },
    audio: {
      suggestedSfx: 'whoosh',
      sfxCues: [
        { offsetSec: 0.2, sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH, label: 'Elevação Camadas', vol: 0.36 },
        { offsetSec: 0.85, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Cotas Técnicas', vol: 0.34 },
        { offsetSec: 1.55, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Arquitetura Completa', vol: 0.38 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Separação Isométrica', kind: 'subject', startSec: 0.2, endSec: 5.2 },
      { id: 'l2', label: 'L2 · Chamadas L0–L3', kind: 'typography', startSec: 0.85, endSec: 5.2 },
    ],
    htmlTemplate: `<div class="fx-stage op-td"><span class="fx-pill op-td-k">ANATOMIA · 4 CAMADAS</span><div class="op-td-stack"><div class="fx-card op-td-layer l4"><span>L4</span><strong>Legendas & Tipografia</strong></div><div class="fx-card op-td-layer l3"><span>L3</span><strong>Personagens & Objetos</strong></div><div class="fx-card op-td-layer l2"><span>L2</span><strong>Efeitos & Transições</strong></div><div class="fx-card op-td-layer l1"><span>L1</span><strong>Ambiente 8 Camadas</strong></div></div></div>`,
    cssTemplate: `.op-td{gap:16px}.op-td-k{padding:5px 12px;font-size:9.5px;letter-spacing:0.16em}.op-td-stack{width:310px;display:flex;flex-direction:column;gap:10px;perspective:700px}.op-td-layer{padding:13px 14px;display:flex;align-items:center;gap:12px;transform:rotateX(14deg) skewX(-6deg);border-left:4px solid var(--st-primary)}.op-td-layer span{font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:900;padding:3px 7px;border-radius:5px;background:var(--st-primary);color:var(--st-on-primary)}.op-td-layer strong{font-size:13px;font-weight:800}`,
    gsapTimeline: `tl.from('.op-td-k',{y:-14,opacity:0,duration:0.32,ease:'expo.out'},0.12);tl.from('.op-td-layer',{y:40,opacity:0,scale:0.9,stagger:{each:0.14,from:'end'},duration:0.48,ease:'expo.out'},0.24);tl.to('.op-td-layer',{y:-4,stagger:0.08,duration:1.6,yoyo:true,repeat:1,ease:'sine.inOut'},1.35);`,
    source: 'builtin',
  },

  // 6. Assembly Pipeline Flow
  {
    id: 'assembly-pipeline-flow',
    name: '/assembly-pipeline-flow — Esteira de Processo em 4 Estações',
    category: 'Diagramas & Tech',
    description:
      'Fluxograma vivo com 4 estações conectadas por duto luminoso que dispara de uma etapa para a próxima sincronizado à explicação.',
    whenToUse: 'Explicar passo a passo de um fluxo, pipeline automático, funil ou cadeia produtiva.',
    durationSec: 5.4,
    pacingTier: 'rich-multi-step',
    energyLevel: 'medium',
    supportsMedia: false,
    camera: { movement: 'tracking-shot' },
    lighting: { style: 'studio-clean' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:rail', 'L1:stations-4x', 'L2:pulse'] },
    audio: {
      suggestedSfx: 'pop',
      sfxCues: [
        { offsetSec: 0.2, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Estação 01', vol: 0.34 },
        { offsetSec: 0.72, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Estação 02', vol: 0.34 },
        { offsetSec: 1.24, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Estação 03', vol: 0.34 },
        { offsetSec: 1.76, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Entrega Final', vol: 0.42 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Trilho + Pulso', kind: 'overlay', startSec: 0.2, endSec: 5.4 },
      { id: 'l2', label: 'L2 · 4 Estações', kind: 'subject', startSec: 0.2, endSec: 5.4 },
    ],
    htmlTemplate: `<div class="fx-stage op-ap"><h2 class="fx-title op-ap-t">Pipeline Automático</h2><div class="op-ap-rail"><div class="op-ap-line"><div class="op-ap-fill"></div></div><div class="fx-card op-st s1"><b>01</b><span>Ideia & Prompt</span></div><div class="fx-card op-st s2"><b>02</b><span>Narração Cloud</span></div><div class="fx-card op-st s3"><b>03</b><span>Motion & SFX</span></div><div class="fx-card op-st s4"><b>04</b><span>MP4 -14 LUFS</span></div></div></div>`,
    cssTemplate: `.op-ap{gap:16px}.op-ap-t{margin:0;font-size:22px;font-weight:900}.op-ap-rail{position:relative;width:308px;display:flex;flex-direction:column;gap:12px;padding-left:22px}.op-ap-line{position:absolute;left:7px;top:14px;bottom:14px;width:3px;background:rgba(255,255,255,0.12);border-radius:99px;overflow:hidden}.op-ap-fill{width:100%;height:100%;background:var(--st-primary);transform-origin:top center}.op-st{padding:12px 14px;display:flex;align-items:center;gap:12px}.op-st b{font-family:'JetBrains Mono',monospace;font-size:11px;padding:3px 8px;border-radius:99px;background:var(--st-primary);color:var(--st-on-primary)}.op-st span{font-size:13px;font-weight:800}`,
    gsapTimeline: `tl.from('.op-ap-t',{y:-14,opacity:0,duration:0.35,ease:'expo.out'},0.10);tl.fromTo('.op-ap-fill',{scaleY:0},{scaleY:1,duration:1.7,ease:'power2.inOut'},0.24);tl.from('.op-st',{x:26,opacity:0,stagger:0.48,duration:0.38,ease:'back.out(1.5)'},0.20);`,
    source: 'builtin',
  },

  // 7. Whiteboard Stroke Draw
  {
    id: 'whiteboard-stroke-draw',
    name: '/whiteboard-stroke-draw — Traço Vivo em Quadro Branco',
    category: 'Explicador & Aula',
    description:
      'Diagrama e setas desenhados traço a traço (`stroke-dashoffset`) como marcador sobre quadro branco com ícones e ímãs de destaque.',
    whenToUse: 'Aulas rápidas, explicadores visuais, mapas mentais e conceitos "como funciona".',
    durationSec: 5.0,
    pacingTier: 'medium-editorial',
    energyLevel: 'medium',
    supportsMedia: false,
    camera: { movement: 'pan-parallax' },
    lighting: { style: 'window-gloss' },
    environment: { backdropType: 'whiteboard' },
    motion: { zLayers: ['L0:board', 'L1:strokes', 'L2:magnets'] },
    audio: {
      suggestedSfx: 'paper',
      sfxCues: [
        { offsetSec: 0.16, sfxRole: 'paper', sfxAssetId: SFX.PAPER, label: 'Traço 1', vol: 0.32 },
        { offsetSec: 0.95, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Ímã Ideia', vol: 0.34 },
        { offsetSec: 1.65, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Esquema Pronto', vol: 0.38 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Desenho Traço-a-Traço', kind: 'subject', startSec: 0.16, endSec: 5.0 },
      { id: 'l2', label: 'L2 · Rótulos & Destaque', kind: 'typography', startSec: 0.95, endSec: 5.0 },
    ],
    htmlTemplate: `<div class="fx-stage op-wb"><div class="fx-card op-wb-card"><span class="op-wb-k">ESQUEMA NO QUADRO</span><svg class="op-wb-svg" viewBox="0 0 280 150"><rect class="wb-p p1" x="14" y="42" width="76" height="58" rx="10" fill="none" stroke="var(--st-text)" stroke-width="3" stroke-dasharray="270" stroke-dashoffset="270"/><path class="wb-p p2" d="M 94 71 L 136 71 M 128 63 L 136 71 L 128 79" fill="none" stroke="var(--st-primary)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="80" stroke-dashoffset="80"/><circle class="wb-p p3" cx="182" cy="71" r="34" fill="none" stroke="var(--st-primary)" stroke-width="3.5" stroke-dasharray="220" stroke-dashoffset="220"/><path class="wb-p p4" d="M 220 71 L 260 71" fill="none" stroke="var(--st-accent)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="50" stroke-dashoffset="50"/></svg><div class="op-wb-labels"><span>1. IDEIA</span><span class="hi">2. MOTOR IA</span><span>3. VÍDEO</span></div></div></div>`,
    cssTemplate: `.op-wb-card{width:316px;padding:18px 16px;display:flex;flex-direction:column;gap:12px;align-items:center}.op-wb-k{font-family:'JetBrains Mono',monospace;font-size:9.5px;font-weight:800;letter-spacing:0.16em;color:var(--st-primary)}.op-wb-svg{width:100%;height:142px}.op-wb-labels{width:100%;display:flex;justify-content:space-between;font-size:11px;font-weight:900;color:var(--st-muted)}.op-wb-labels .hi{color:var(--st-primary)}`,
    gsapTimeline: `tl.from('.op-wb-card',{scale:0.94,opacity:0,duration:0.35,ease:'expo.out'},0.10);tl.to('.wb-p.p1',{strokeDashoffset:0,duration:0.55,ease:'power2.inOut'},0.22);tl.to('.wb-p.p2',{strokeDashoffset:0,duration:0.35,ease:'expo.out'},0.76);tl.to('.wb-p.p3',{strokeDashoffset:0,duration:0.55,ease:'power2.inOut'},1.05);tl.to('.wb-p.p4',{strokeDashoffset:0,duration:0.28,ease:'expo.out'},1.58);tl.from('.op-wb-labels span',{y:12,opacity:0,stagger:0.16,duration:0.32,ease:'back.out(1.6)'},0.90);`,
    source: 'builtin',
  },

  // 8. Spreadsheet Formula Race
  {
    id: 'spreadsheet-formula-race',
    name: '/spreadsheet-formula-race — Planilha Viva & Fórmula',
    category: 'Dados & Finanças',
    description:
      'Pull-back de uma célula de fórmula revelando planilha comparativa com varredura de formatação condicional destacando a economia real.',
    whenToUse: 'Comparar custos, ROI, economia de tempo, precificação ou finanças com clareza visual.',
    durationSec: 5.0,
    pacingTier: 'medium-editorial',
    energyLevel: 'medium',
    supportsMedia: false,
    camera: { movement: 'pull-back' },
    lighting: { style: 'clean-ui' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:formula', 'L1:grid', 'L2:sweep'] },
    audio: {
      suggestedSfx: 'click',
      sfxCues: [
        { offsetSec: 0.16, sfxRole: 'typing', sfxAssetId: SFX.TYPING, label: 'Fórmula', vol: 0.32, maxDurationSec: 0.7 },
        { offsetSec: 1.05, sfxRole: 'swipe', sfxAssetId: SFX.SWIPE, label: 'Varredura Condicional', vol: 0.34 },
        { offsetSec: 1.75, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Resultado ROI', vol: 0.42 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Barra de Fórmula', kind: 'typography', startSec: 0.16, endSec: 5.0 },
      { id: 'l2', label: 'L2 · Células + Destaque', kind: 'subject', startSec: 0.6, endSec: 5.0 },
    ],
    htmlTemplate: `<div class="fx-stage op-ss"><div class="fx-card op-ss-win"><div class="op-ss-fx"><b>fx</b><span>=ECONOMIA(AGÊNCIA - VISUAL_STUDIO)</span></div><div class="op-ss-grid"><div class="r head"><span>MÉTODO</span><span>TEMPO</span><span>CUSTO</span></div><div class="r r1"><span>Manual</span><span>12h</span><span>R$ 1.800</span></div><div class="r r2"><span>Freela</span><span>48h</span><span>R$ 950</span></div><div class="r r3 hi"><span>IA Studio</span><span>4 min</span><span>-94%</span></div></div></div></div>`,
    cssTemplate: `.op-ss-win{width:320px;padding:12px;display:flex;flex-direction:column;gap:10px;font-family:'JetBrains Mono',monospace}.op-ss-fx{display:flex;gap:8px;align-items:center;padding:7px 10px;border-radius:8px;background:var(--st-surface-alt);border:1px solid var(--st-border);font-size:10px}.op-ss-fx b{color:var(--st-primary);font-style:italic}.op-ss-grid{display:flex;flex-direction:column;gap:6px}.op-ss-grid .r{display:grid;grid-template-columns:1.2fr 0.8fr 1fr;gap:6px;padding:9px 10px;border-radius:8px;background:rgba(255,255,255,0.04);font-size:11px;font-weight:700}.op-ss-grid .r.head{background:transparent;font-size:9px;color:var(--st-muted);padding:2px 10px}.op-ss-grid .r.hi{background:var(--st-primary);color:var(--st-on-primary);font-weight:900}`,
    gsapTimeline: `tl.from('.op-ss-win',{scale:1.22,opacity:0,duration:0.55,ease:'expo.out'},0.10);tl.from('.op-ss-grid .r',{x:-18,opacity:0,stagger:0.16,duration:0.34,ease:'expo.out'},0.55);tl.fromTo('.op-ss-grid .r.hi',{scale:0.92},{scale:1.03,duration:0.35,ease:'back.out(1.8)'},1.55);tl.to('.op-ss-grid .r.hi',{scale:1,duration:0.3,ease:'power2.out'},1.95);`,
    source: 'builtin',
  },

  // 9. Radar Sweep Telemetry
  {
    id: 'radar-sweep-telemetry',
    name: '/radar-sweep-telemetry — Radar & Trava de Alvo HUD',
    category: 'HUD & Telemetria',
    description:
      'Varredura circular de radar com eco luminoso, travamento de alvo em coordenadas e painel numérico de alta precisão.',
    whenToUse: 'Apresentar precisão técnica, rastreamento de audiência, IA em tempo real ou métricas ao vivo.',
    durationSec: 4.8,
    pacingTier: 'medium-editorial',
    energyLevel: 'high',
    supportsMedia: false,
    camera: { movement: 'dolly-in' },
    lighting: { style: 'radar-glow' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:radar-rings', 'L1:sweep', 'L2:lock'] },
    audio: {
      suggestedSfx: 'confirm',
      sfxCues: [
        { offsetSec: 0.15, sfxRole: 'riser', sfxAssetId: SFX.RISER, label: 'Varredura Radar', vol: 0.30, maxDurationSec: 0.6 },
        { offsetSec: 0.95, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Alvo Detectado', vol: 0.36 },
        { offsetSec: 1.50, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Target Lock', vol: 0.42 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Feixe Radar 360°', kind: 'overlay', startSec: 0.15, endSec: 4.8 },
      { id: 'l2', label: 'L2 · Alvo + Telemetria', kind: 'subject', startSec: 0.95, endSec: 4.8 },
    ],
    htmlTemplate: `<div class="fx-stage op-rad"><div class="op-rad-scope"><div class="op-rad-ring r1"></div><div class="op-rad-ring r2"></div><div class="op-rad-sweep"></div><div class="op-rad-blip b1"></div><div class="op-rad-blip b2"></div><div class="op-rad-lock">LOCK · 99.4%</div></div><div class="fx-card op-rad-hud"><span>PRECISÃO DE SINCRONIA</span><strong>0.00ms DRIFT</strong></div></div>`,
    cssTemplate: `.op-rad{gap:16px}.op-rad-scope{position:relative;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,0.06),#09090B 72%);border:1.5px solid var(--st-border);overflow:hidden;display:flex;align-items:center;justify-content:center}.op-rad-ring{position:absolute;border-radius:50%;border:1px dashed var(--st-border)}.op-rad-ring.r1{width:150px;height:150px}.op-rad-ring.r2{width:84px;height:84px}.op-rad-sweep{position:absolute;inset:0;background:conic-gradient(from 0deg,var(--st-primary) 0deg,transparent 58deg,transparent 360deg);opacity:0.42}.op-rad-blip{position:absolute;width:10px;height:10px;border-radius:50%;background:var(--st-primary);box-shadow:0 0 12px var(--st-primary)}.op-rad-blip.b1{top:46px;left:134px}.op-rad-blip.b2{bottom:54px;left:64px}.op-rad-lock{position:relative;z-index:4;padding:4px 10px;border-radius:4px;background:#09090B;border:1.5px solid var(--st-primary);font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:900;color:var(--st-primary)}.op-rad-hud{width:296px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;font-family:'JetBrains Mono',monospace}.op-rad-hud span{font-size:9.5px;color:var(--st-muted)}.op-rad-hud strong{font-size:14px;color:var(--st-primary);font-weight:900}`,
    gsapTimeline: `tl.from('.op-rad-scope',{scale:0.75,opacity:0,duration:0.45,ease:'expo.out'},0.10);tl.to('.op-rad-sweep',{rotation:720,duration:4.6,ease:'none'},0.10);tl.from('.op-rad-blip',{scale:0,opacity:0,stagger:0.35,duration:0.3,ease:'back.out(2)'},0.75);tl.from('.op-rad-lock,.op-rad-hud',{y:14,opacity:0,stagger:0.15,duration:0.38,ease:'expo.out'},1.35);`,
    source: 'builtin',
  },

  // 10. X-Ray Scan Curtain
  {
    id: 'xray-scan-curtain',
    name: '/xray-scan-curtain — Cortina Raio-X / Scanner Técnico',
    category: 'Comparação & Tech',
    description:
      'Feixe de scanner atravessa o quadro revelando o interior técnico/estrutural da imagem com caixa de inspeção e alerta de diagnóstico.',
    whenToUse: 'Mostrar "por baixo do capô", diagnóstico técnico, comparação externa vs interna.',
    durationSec: 4.8,
    pacingTier: 'medium-editorial',
    energyLevel: 'high',
    supportsMedia: true,
    mediaSlots: [{ slot: 'hero', aspectRatio: '16:9', kind: 'photo', label: 'Objeto Escaneado' }],
    camera: { movement: 'locked-plate' },
    lighting: { style: 'xray-cyan' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:photo', 'L1:xray-mask', 'L2:beam'] },
    audio: {
      suggestedSfx: 'whoosh',
      sfxCues: [
        { offsetSec: 0.25, sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH, label: 'Cortina Scanner', vol: 0.36 },
        { offsetSec: 1.55, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Inspeção OK', vol: 0.40 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Varredura Raio-X', kind: 'overlay', startSec: 0.25, endSec: 4.8 },
      { id: 'l2', label: 'L2 · Caixa de Leitura', kind: 'typography', startSec: 1.4, endSec: 4.8 },
    ],
    htmlTemplate: `<div class="fx-stage op-xr"><span class="fx-pill op-xr-k">SCANNER · RAIO-X</span><div class="fx-card op-xr-box"><div class="fx-media-box op-xr-frame"><img class="fx-media-img" data-media-slot="hero" src="${DRAFT_WIDE_SVG}" alt=""/><div class="op-xr-overlay"><div class="op-xr-grid"></div><span class="op-xr-code">CAMADA INTERNA · 100% 2D</span></div><div class="op-xr-beam"></div></div></div><strong class="fx-title op-xr-t">Por dentro do motor</strong></div>`,
    cssTemplate: `.op-xr{gap:14px;text-align:center}.op-xr-k{padding:5px 12px;font-size:9.5px;letter-spacing:0.16em}.op-xr-box{width:316px;padding:10px}.op-xr-frame{width:100%;height:190px;position:relative}.op-xr-overlay{position:absolute;inset:0;background:rgba(8,28,44,0.88);display:flex;align-items:center;justify-content:center;clip-path:inset(0 100% 0 0);z-index:3}.op-xr-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(56,189,248,0.22) 1px,transparent 1px),linear-gradient(90deg,rgba(56,189,248,0.22) 1px,transparent 1px);background-size:18px 18px}.op-xr-code{position:relative;z-index:2;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:900;color:#7DD3FC;padding:6px 10px;border:1px solid #38BDF8;border-radius:6px;background:rgba(2,12,24,0.85)}.op-xr-beam{position:absolute;top:0;bottom:0;left:0%;width:4px;background:var(--st-primary);box-shadow:0 0 18px var(--st-primary);z-index:5}.op-xr-t{font-size:20px;font-weight:900}`,
    gsapTimeline: `tl.from('.op-xr-k,.op-xr-box',{y:20,opacity:0,stagger:0.1,duration:0.38,ease:'expo.out'},0.10);tl.to('.op-xr-beam',{left:'100%',duration:1.45,ease:'power2.inOut'},0.35);tl.to('.op-xr-overlay',{clipPath:'inset(0 0% 0 0)',duration:1.45,ease:'power2.inOut'},0.35);tl.from('.op-xr-t',{y:14,opacity:0,duration:0.38,ease:'expo.out'},1.45);`,
    source: 'builtin',
  },

  // 11. Text Flash Manifesto
  {
    id: 'text-flash-manifesto',
    name: '/text-flash-manifesto — Cartelas Relâmpago de Impacto',
    category: 'Tipografia & Destaque',
    description:
      'Sequência rítmica de 3 cartelas tipográficas de alto contraste (micro kicker + palavra gigante) cortando na batida para aberturas de alta retenção.',
    whenToUse: 'Abertura explosiva, manifesto de marca, pergunta provocativa nos primeiros 3 segundos.',
    durationSec: 3.8,
    pacingTier: 'fast-punch',
    energyLevel: 'high',
    supportsMedia: false,
    camera: { movement: 'snap-cuts' },
    lighting: { style: 'high-contrast' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:card-1', 'L1:card-2', 'L2:card-3'] },
    audio: {
      suggestedSfx: 'impact',
      sfxCues: [
        { offsetSec: 0.12, sfxRole: 'impact', sfxAssetId: SFX.IMPACT, label: 'Batida 1', vol: 0.36 },
        { offsetSec: 1.05, sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH, label: 'Batida 2', vol: 0.36 },
        { offsetSec: 1.98, sfxRole: 'impact', sfxAssetId: SFX.IMPACT, label: 'Batida Final', vol: 0.44 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Cartela 01 → 02 → 03', kind: 'typography', startSec: 0.12, endSec: 3.8 },
    ],
    htmlTemplate: `<div class="fx-stage op-tfm"><div class="op-tfm-c c1"><small>PARE DE FAZER</small><strong class="fx-title">GENÉRICO.</strong></div><div class="op-tfm-c c2"><small>USE DIREÇÃO DE</small><strong class="fx-title">CINEMA.</strong></div><div class="op-tfm-c c3"><small>ESCALA REAL COM</small><strong class="fx-title hi">VÍDEO IA.</strong></div></div>`,
    cssTemplate: `.op-tfm{position:relative}.op-tfm-c{position:absolute;inset:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center}.op-tfm-c small{font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:800;letter-spacing:0.22em;color:var(--st-muted)}.op-tfm-c strong{font-size:48px;font-weight:900;line-height:0.98;letter-spacing:-0.04em}.op-tfm-c strong.hi{color:var(--st-primary)}`,
    gsapTimeline: `tl.set('.op-tfm-c.c2,.op-tfm-c.c3',{opacity:0,scale:1.12});tl.from('.op-tfm-c.c1',{scale:1.18,opacity:0,duration:0.24,ease:'expo.out'},0.08);tl.to('.op-tfm-c.c1',{opacity:0,y:-24,duration:0.18,ease:'power3.in'},0.94);tl.to('.op-tfm-c.c2',{opacity:1,scale:1,duration:0.24,ease:'expo.out'},1.04);tl.to('.op-tfm-c.c2',{opacity:0,y:-24,duration:0.18,ease:'power3.in'},1.88);tl.to('.op-tfm-c.c3',{opacity:1,scale:1,duration:0.28,ease:'back.out(1.6)'},1.98);`,
    source: 'builtin',
  },

  // 12. Transit Route Network
  {
    id: 'transit-route-network',
    name: '/transit-route-network — Linha de Metrô & Conexões',
    category: 'Diagramas & Tech',
    description:
      'Traçado estilo mapa de metrô se estende dinamicamente acendendo estações de baldeação (canais, etapas ou marcos temporais).',
    whenToUse: 'Mostrar jornada do cliente, distribuição multicanal, linha do tempo ou rede de conexões.',
    durationSec: 5.0,
    pacingTier: 'medium-editorial',
    energyLevel: 'medium',
    supportsMedia: false,
    camera: { movement: 'tracking-shot' },
    lighting: { style: 'editorial-clean' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:map-lines', 'L1:stations', 'L2:labels'] },
    audio: {
      suggestedSfx: 'pop',
      sfxCues: [
        { offsetSec: 0.18, sfxRole: 'whoosh', sfxAssetId: SFX.WHOOSH, label: 'Linha Principal', vol: 0.34 },
        { offsetSec: 0.85, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Estação Central', vol: 0.36 },
        { offsetSec: 1.55, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'Rede Conectada', vol: 0.40 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Linhas de Metrô', kind: 'subject', startSec: 0.18, endSec: 5.0 },
      { id: 'l2', label: 'L2 · Estações & Rótulos', kind: 'typography', startSec: 0.85, endSec: 5.0 },
    ],
    htmlTemplate: `<div class="fx-stage op-trn"><span class="fx-pill op-trn-k">REDE DE DISTRIBUIÇÃO</span><div class="fx-card op-trn-card"><svg class="op-trn-svg" viewBox="0 0 300 200"><path class="tr-l l1" d="M 24 100 L 145 100 L 210 46 L 274 46" fill="none" stroke="var(--st-primary)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="340" stroke-dashoffset="340"/><path class="tr-l l2" d="M 145 100 L 210 154 L 274 154" fill="none" stroke="var(--st-accent)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="200" stroke-dashoffset="200"/><circle class="tr-n n1" cx="24" cy="100" r="8" fill="#FFF" stroke="var(--st-primary)" stroke-width="4"/><circle class="tr-n n2" cx="145" cy="100" r="10" fill="#FFF" stroke="var(--st-primary)" stroke-width="4"/><circle class="tr-n n3" cx="274" cy="46" r="8" fill="#FFF" stroke="var(--st-primary)" stroke-width="4"/><circle class="tr-n n4" cx="274" cy="154" r="8" fill="#FFF" stroke="var(--st-accent)" stroke-width="4"/></svg><div class="op-trn-leg"><span>1 ROTEIRO</span><span>→</span><span>REELS · SHORTS · YOUTUBE</span></div></div></div>`,
    cssTemplate: `.op-trn{gap:14px}.op-trn-k{padding:5px 12px;font-size:9.5px;letter-spacing:0.16em}.op-trn-card{width:316px;padding:14px;display:flex;flex-direction:column;gap:10px}.op-trn-svg{width:100%;height:190px}.op-trn-leg{display:flex;justify-content:center;gap:8px;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:800;color:var(--st-muted)}`,
    gsapTimeline: `tl.from('.op-trn-k,.op-trn-card',{y:18,opacity:0,stagger:0.08,duration:0.36,ease:'expo.out'},0.10);tl.to('.tr-l.l1',{strokeDashoffset:0,duration:0.95,ease:'power2.inOut'},0.25);tl.to('.tr-l.l2',{strokeDashoffset:0,duration:0.65,ease:'expo.out'},0.85);tl.from('.tr-n',{scale:0,transformOrigin:'center center',stagger:0.22,duration:0.32,ease:'back.out(2)'},0.25);tl.from('.op-trn-leg',{opacity:0,y:8,duration:0.35,ease:'expo.out'},1.45);`,
    source: 'builtin',
  },

  // 13. DataViz Axis Break
  {
    id: 'dataviz-axis-break',
    name: '/dataviz-axis-break — Gráfico que Rompe a Moldura',
    category: 'Dados & Gráficos',
    description:
      'Os eixos crescem, as barras sobem com anotações e a última barra literalmente rompe o teto do card no pico do resultado.',
    whenToUse: 'Comprovar crescimento exponencial, quebra de teto de resultados ou comparativo de impacto.',
    durationSec: 4.8,
    pacingTier: 'medium-editorial',
    energyLevel: 'high',
    supportsMedia: false,
    camera: { movement: 'dolly-in' },
    lighting: { style: 'studio-glow' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:axes', 'L1:bars', 'L2:breakout-peak'] },
    audio: {
      suggestedSfx: 'impact',
      sfxCues: [
        { offsetSec: 0.20, sfxRole: 'pop', sfxAssetId: SFX.POP, label: 'Barras Base', vol: 0.34 },
        { offsetSec: 1.05, sfxRole: 'impact', sfxAssetId: SFX.IMPACT, label: 'Rompe Moldura', vol: 0.44 },
        { offsetSec: 1.55, sfxRole: 'confirm', sfxAssetId: SFX.CONFIRM, label: 'KPI +400%', vol: 0.38 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · Eixos & Barras', kind: 'subject', startSec: 0.2, endSec: 4.8 },
      { id: 'l2', label: 'L2 · Pico Rompendo Card', kind: 'overlay', startSec: 1.05, endSec: 4.8 },
    ],
    htmlTemplate: `<div class="fx-stage op-dv"><div class="fx-pill op-dv-kpi">+400% PRODUÇÃO</div><div class="fx-card op-dv-card"><div class="op-dv-bars"><div class="b b1"><span>SEM 1</span></div><div class="b b2"><span>SEM 2</span></div><div class="b b3"><span>SEM 3</span></div><div class="b b4 peak"><span>IA</span></div></div><div class="op-dv-axis"></div></div></div>`,
    cssTemplate: `.op-dv{gap:18px}.op-dv-kpi{padding:6px 14px;font-size:11px;letter-spacing:0.12em}.op-dv-card{width:310px;height:210px;padding:18px 18px 14px;display:flex;flex-direction:column;justify-content:flex-end;overflow:visible !important}.op-dv-bars{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;align-items:end;height:165px}.op-dv-bars .b{background:rgba(255,255,255,0.16);border-radius:8px 8px 3px 3px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px;transform-origin:bottom center}.op-dv-bars .b span{font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:900}.op-dv-bars .b1{height:44px}.op-dv-bars .b2{height:72px}.op-dv-bars .b3{height:98px}.op-dv-bars .b4.peak{height:215px;background:var(--st-primary);color:var(--st-on-primary);box-shadow:0 0 26px var(--st-primary)}.op-dv-axis{height:2px;width:100%;background:var(--st-border);margin-top:6px}`,
    gsapTimeline: `tl.from('.op-dv-card',{y:22,opacity:0,duration:0.35,ease:'expo.out'},0.10);tl.from('.op-dv-bars .b1,.op-dv-bars .b2,.op-dv-bars .b3',{scaleY:0,stagger:0.16,duration:0.38,ease:'expo.out'},0.26);tl.from('.op-dv-bars .b4',{scaleY:0,duration:0.52,ease:'back.out(1.7)'},0.98);tl.from('.op-dv-kpi',{scale:0.75,y:12,opacity:0,duration:0.38,ease:'back.out(1.8)'},1.42);`,
    source: 'builtin',
  },

  // 14. Manga Panel Burst
  {
    id: 'manga-panel-burst',
    name: '/manga-panel-burst — Quadros Diagonais & Quebra de Borda',
    category: 'Dinâmico & Viral',
    description:
      'Tela se divide em 3 painéis diagonais estilo mangá/HQ no ritmo da fala enquanto o quadro principal rompe a moldura.',
    whenToUse: 'Viradas dinâmicas, storytelling energético, mostrar 3 cenas ou ângulos ao mesmo tempo.',
    durationSec: 4.4,
    pacingTier: 'fast-punch',
    energyLevel: 'high',
    supportsMedia: true,
    mediaSlots: [{ slot: 'hero', aspectRatio: '16:9', kind: 'photo', label: 'Quadro Central' }],
    camera: { movement: 'snap-cuts' },
    lighting: { style: 'comic-ink' },
    environment: { backdropType: 'dark-studio' },
    motion: { zLayers: ['L0:panel-top', 'L1:panel-mid', 'L2:panel-bot'] },
    audio: {
      suggestedSfx: 'swipe',
      sfxCues: [
        { offsetSec: 0.14, sfxRole: 'swipe', sfxAssetId: SFX.SWIPE, label: 'Quadro 1', vol: 0.36 },
        { offsetSec: 0.52, sfxRole: 'swipe', sfxAssetId: SFX.SWIPE, label: 'Quadro 2', vol: 0.36 },
        { offsetSec: 0.92, sfxRole: 'impact', sfxAssetId: SFX.IMPACT, label: 'Quebra de Borda', vol: 0.44 },
      ],
    },
    timelineLayers: [
      { id: 'l1', label: 'L1 · 3 Painéis Diagonais', kind: 'subject', startSec: 0.14, endSec: 4.4 },
    ],
    htmlTemplate: `<div class="fx-stage op-mp"><div class="op-mp-grid"><div class="fx-card op-mp-p p1"><span>ATO 01</span><strong>IMPACTO</strong></div><div class="fx-card op-mp-p p2"><div class="fx-media-box op-mp-img"><img class="fx-media-img" data-media-slot="hero" src="${DRAFT_WIDE_SVG}" alt=""/></div></div><div class="fx-card op-mp-p p3"><span>ATO 03</span><strong>ESCALA IA</strong></div></div></div>`,
    cssTemplate: `.op-mp-grid{width:316px;display:flex;flex-direction:column;gap:10px}.op-mp-p{padding:14px;border:2.5px solid var(--st-primary);transform:skewY(-3deg)}.op-mp-p span{font-family:'JetBrains Mono',monospace;font-size:9px;font-weight:900;color:var(--st-primary);display:block}.op-mp-p strong{font-size:20px;font-weight:900}.op-mp-p.p2{padding:6px;transform:skewY(-3deg) scale(1.04);z-index:4}.op-mp-img{width:100%;height:142px}`,
    gsapTimeline: `tl.from('.op-mp-p.p1',{x:-120,opacity:0,duration:0.34,ease:'expo.out'},0.12);tl.from('.op-mp-p.p3',{x:120,opacity:0,duration:0.34,ease:'expo.out'},0.48);tl.from('.op-mp-p.p2',{scale:0.7,opacity:0,duration:0.42,ease:'back.out(1.7)'},0.88);`,
    source: 'builtin',
  },
];
