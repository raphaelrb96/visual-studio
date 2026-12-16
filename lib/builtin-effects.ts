export interface BuiltinSfxCue {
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

export const BUILTIN_EFFECTS: BuiltinEffectDef[] = [
  {
    "id": "orbit",
    "name": "/orbit — Órbita 3D",
    "category": "3D & Ecossistema",
    "description": "Núcleo luminoso central em 360×640 cercado por 4 satélites em órbita dupla com entrada sincronizada a cada pop.",
    "whenToUse": "Apresentar ecossistema completo, plataforma integrada ou 4 pilares orbitando o produto.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "orbit"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-grid",
        "L1:orbit-rings",
        "L2:core-hub",
        "L3:satellites-4x"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.12,
          "sfxRole": "money",
          "sfxAssetId": "assets_audio_sfx_money_mixkit_1993_coins_chime_ogg",
          "label": "Núcleo + Anéis",
          "vol": 0.36
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Satélite PIX",
          "vol": 0.36
        },
        {
          "offsetSec": 0.85,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Satélite APP",
          "vol": 0.36
        },
        {
          "offsetSec": 1.15,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Satélite IA",
          "vol": 0.36
        },
        {
          "offsetSec": 1.45,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Satélite 100%",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "cam",
        "label": "Câmera Orbit",
        "kind": "camera",
        "startSec": 0,
        "endSec": 5,
        "detail": "Rotação orbital contínua"
      },
      {
        "id": "l0",
        "label": "L0 · Grid Espacial",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Radial azul profundo"
      },
      {
        "id": "l1",
        "label": "L1 · Anéis Duplos",
        "kind": "lighting",
        "startSec": 0.12,
        "endSec": 5,
        "detail": "286px + 196px"
      },
      {
        "id": "l2",
        "label": "L2 · Núcleo SISTEMA",
        "kind": "subject",
        "startSec": 0.12,
        "endSec": 5,
        "detail": "108px esfera neon"
      },
      {
        "id": "l3",
        "label": "L3 · 4 Satélites",
        "kind": "typography",
        "startSec": 0.55,
        "endSec": 5,
        "detail": "Stagger 0.30s exato"
      }
    ],
    "htmlTemplate": "<div class=\"b19-root\"><div class=\"b19-stage\"><div class=\"ring r1\"></div><div class=\"ring r2\"></div><div class=\"core\"><small>HUB</small><b>SISTEMA</b></div><div class=\"sat s1\">⚡ PIX</div><div class=\"sat s2\">📱 APP</div><div class=\"sat s3\">🤖 IA</div><div class=\"sat s4\">✓ 100%</div></div></div>",
    "cssTemplate": ".b19-root{width:360px;height:640px;background:radial-gradient(circle,#0F1E3A,#040711 76%);display:flex;align-items:center;justify-content:center}.b19-stage{position:relative;width:316px;height:360px;display:flex;align-items:center;justify-content:center}.b19-stage .ring{position:absolute;border-radius:50%}.b19-stage .r1{width:286px;height:286px;border:1.5px dashed rgba(56,189,248,0.5)}.b19-stage .r2{width:194px;height:194px;border:1.5px solid rgba(59,130,246,0.45)}.b19-stage .core{position:relative;z-index:3;width:108px;height:108px;border-radius:50%;background:linear-gradient(135deg,#1C75BC,#3B82F6);border:2px solid #7DD3FC;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 0 38px rgba(56,189,248,0.5)}.b19-stage .core small{font-size:9px;font-weight:800;letter-spacing:0.16em;color:#BAE6FD}.b19-stage .core b{font-size:15px;font-weight:900;color:#fff;margin-top:2px}.b19-stage .sat{position:absolute;z-index:4;padding:8px 16px;border-radius:999px;background:#0F172A;border:1.5px solid #38BDF8;font-size:12px;font-weight:800;color:#F8FAFC;box-shadow:0 12px 24px rgba(0,0,0,0.6)}.b19-stage .s1{top:16px;left:114px}.b19-stage .s2{right:4px;top:160px}.b19-stage .s3{bottom:16px;left:118px}.b19-stage .s4{left:4px;top:160px}",
    "gsapTimeline": "tl.from('.b19-stage .ring',{scale:0.3,opacity:0,stagger:0.06,duration:0.42,ease:'power2.out'},0.12);tl.from('.b19-stage .core',{scale:0.3,opacity:0,duration:0.42,ease:'back.out(1.7)'},0.12);tl.to('.b19-stage .r1',{rotation:180,duration:4.8,ease:'none'},0.12);tl.to('.b19-stage .r2',{rotation:-150,duration:4.8,ease:'none'},0.12);tl.from('.b19-stage .s1',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},0.55);tl.from('.b19-stage .s2',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},0.85);tl.from('.b19-stage .s3',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},1.15);tl.from('.b19-stage .s4',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},1.45);",
    "source": "builtin"
  },
  {
    "id": "spotlight",
    "name": "/spotlight — Holofote de Palavra",
    "category": "Tipografia & Destaque",
    "description": "Feixe cônico de holofote teatral acende de cima para baixo iluminando a palavra-chave dourada com partículas.",
    "whenToUse": "Enfatizar promessa principal, palavra de ouro ou número decisivo.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "gobo-diagonal"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:noir-stage",
        "L1:spotlight-beam",
        "L2:kicker-pill",
        "L3:hero-word"
      ]
    },
    "audio": {
      "suggestedSfx": "confirm",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1104_page_turn_ogg",
          "label": "Feixe de Luz",
          "vol": 0.36
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Palavra Iluminada",
          "vol": 0.44
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Palco Escuro",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Preto teatral"
      },
      {
        "id": "l1",
        "label": "L1 · Cone de Luz Ouro",
        "kind": "lighting",
        "startSec": 0.14,
        "endSec": 5,
        "detail": "Feixe cônico superior"
      },
      {
        "id": "l2",
        "label": "L2 · Kicker DESTAQUE",
        "kind": "overlay",
        "startSec": 0.3,
        "endSec": 5,
        "detail": "Badge âmbar"
      },
      {
        "id": "l3",
        "label": "L3 · Palavra RESULTADO",
        "kind": "typography",
        "startSec": 0.55,
        "endSec": 5,
        "detail": "Glow dourado intenso"
      }
    ],
    "htmlTemplate": "<div class=\"b20-root\"><div class=\"b20-beam\"></div><div class=\"b20-floor\"></div><div class=\"b20-content\"><span class=\"k\">★ FOCO TOTAL</span><strong>RESULTADO</strong><small>Clareza máxima no ponto-chave</small></div></div>",
    "cssTemplate": ".b20-root{position:relative;width:360px;height:640px;background:#03050B;display:flex;align-items:center;justify-content:center;overflow:hidden}.b20-beam{position:absolute;top:-40px;width:300px;height:480px;background:linear-gradient(180deg,rgba(251,191,36,0.38),rgba(251,191,36,0.03) 85%,transparent);clip-path:polygon(38% 0%,62% 0%,100% 100%,0% 100%);filter:blur(8px)}.b20-floor{position:absolute;bottom:140px;width:240px;height:44px;border-radius:50%;background:radial-gradient(circle,rgba(251,191,36,0.35),transparent 72%);filter:blur(6px)}.b20-content{position:relative;z-index:3;text-align:center;padding:24px}.b20-content .k{display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(251,191,36,0.16);border:1px solid rgba(251,191,36,0.5);font-size:10px;font-weight:900;letter-spacing:0.2em;color:#FCD34D}.b20-content strong{display:block;font-size:44px;font-weight:900;letter-spacing:-0.03em;color:#FFFFFF;margin-top:16px;text-shadow:0 0 34px rgba(251,191,36,0.75)}.b20-content small{display:block;font-size:12px;color:#CBD5E1;margin-top:10px;font-weight:600}",
    "gsapTimeline": "tl.from('.b20-beam,.b20-floor',{opacity:0,scaleY:0.3,transformOrigin:'top center',duration:0.45,ease:'power3.out'},0.14);tl.from('.b20-content .k',{y:-14,opacity:0,duration:0.3},0.30);tl.from('.b20-content strong',{y:28,scale:0.78,opacity:0,duration:0.44,ease:'back.out(1.7)'},0.55);tl.from('.b20-content small',{opacity:0,y:10,duration:0.35},0.78);",
    "source": "builtin"
  },
  {
    "id": "backdrop-word",
    "name": "/backdrop-word — Palavra Gigante Atrás",
    "category": "Atrás de você",
    "description": "Tipografia monumental translúcida no fundo Z com card vidro frontal flutuando em parallax sem bloquear a leitura.",
    "whenToUse": "Criar sensação de profundidade editorial (Z-depth sandwich) atrás de um card ou sujeito.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "parallax"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-canvas",
        "L1:giant-word-z1",
        "L2:front-glass-card"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.12,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Palavra Gigante Z1",
          "vol": 0.36
        },
        {
          "offsetSec": 0.62,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Card Frontal Z2",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "cam",
        "label": "Câmera Parallax Z",
        "kind": "camera",
        "startSec": 0,
        "endSec": 5,
        "detail": "Deriva oposta Z1/Z2"
      },
      {
        "id": "l0",
        "label": "L0 · Studio Azul",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo escuro profundo"
      },
      {
        "id": "l1",
        "label": "L1 · Texto ESCALA",
        "kind": "typography",
        "startSec": 0.12,
        "endSec": 5,
        "detail": "84px stroke/translúcido"
      },
      {
        "id": "l2",
        "label": "L2 · Card Frontal 3D",
        "kind": "subject",
        "startSec": 0.62,
        "endSec": 5,
        "detail": "Elevação + sombra"
      }
    ],
    "htmlTemplate": "<div class=\"b21-root\"><div class=\"b21-giant\">ESCALA</div><div class=\"b21-card\"><small>CAMADA FRONTAL · Z2</small><strong>Profundidade Real</strong><p>Texto gigante atrás + foco nítido na frente</p></div></div>",
    "cssTemplate": ".b21-root{position:relative;width:360px;height:640px;background:radial-gradient(circle,#0E1B33,#030712 78%);display:flex;align-items:center;justify-content:center;padding:24px;overflow:hidden}.b21-giant{position:absolute;top:185px;font-size:78px;font-weight:900;letter-spacing:-0.05em;color:rgba(56,189,248,0.18);-webkit-text-stroke:1.5px rgba(56,189,248,0.38);user-select:none;white-space:nowrap}.b21-card{position:relative;z-index:3;margin-top:70px;width:296px;padding:26px 22px;border-radius:24px;background:rgba(15,23,42,0.92);border:1.5px solid #38BDF8;backdrop-filter:blur(12px);box-shadow:0 28px 56px rgba(0,0,0,0.7);text-align:center}.b21-card small{display:block;font-size:10px;font-weight:800;letter-spacing:0.18em;color:#38BDF8}.b21-card strong{display:block;font-size:24px;font-weight:900;color:#fff;margin-top:8px}.b21-card p{margin:8px 0 0;font-size:12px;color:#94A3B8;font-weight:600}",
    "gsapTimeline": "tl.from('.b21-giant',{scale:1.35,opacity:0,duration:0.52,ease:'power3.out'},0.12);tl.from('.b21-card',{y:44,scale:0.9,opacity:0,duration:0.44,ease:'back.out(1.6)'},0.62);tl.to('.b21-giant',{x:-16,duration:3.8,ease:'sine.inOut'},0.7);tl.to('.b21-card',{x:8,duration:3.8,ease:'sine.inOut'},0.7);",
    "source": "builtin"
  },
  {
    "id": "lineup",
    "name": "/lineup — Fila em Perspectiva",
    "category": "Movimento",
    "description": "Três cards verticais entram em cascata da esquerda para a direita com o pilar central iluminado em destaque.",
    "whenToUse": "Comparar 3 planos, 3 pilares estratégicos ou 3 etapas lado a lado.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "pan"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-grid",
        "L1:card-01",
        "L2:card-02-hero",
        "L3:card-03"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.22,
          "sfxRole": "camera",
          "sfxAssetId": "assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg",
          "label": "Pilar 01",
          "vol": 0.36
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Pilar 02 Destaque",
          "vol": 0.4
        },
        {
          "offsetSec": 0.88,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Pilar 03",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Escuro",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Grid sutil"
      },
      {
        "id": "l1",
        "label": "L1 · Card 01 (Atrair)",
        "kind": "subject",
        "startSec": 0.22,
        "endSec": 5,
        "detail": "Slide-up"
      },
      {
        "id": "l2",
        "label": "L2 · Card 02 (Converter)",
        "kind": "subject",
        "startSec": 0.55,
        "endSec": 5,
        "detail": "Hero azul elevado"
      },
      {
        "id": "l3",
        "label": "L3 · Card 03 (Escalar)",
        "kind": "subject",
        "startSec": 0.88,
        "endSec": 5,
        "detail": "Slide-up"
      }
    ],
    "htmlTemplate": "<div class=\"b22-root\"><div class=\"b22-head\">3 PILARES DO MÉTODO</div><div class=\"b22-row\"><div class=\"c c1\"><b>01</b><span>ATRAIR</span></div><div class=\"c c2\"><b>02</b><span>VENDER</span><small>FOCO</small></div><div class=\"c c3\"><b>03</b><span>RETER</span></div></div></div>",
    "cssTemplate": ".b22-root{width:360px;height:640px;background:radial-gradient(circle,#0F172A,#020617 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding:20px}.b22-head{font-size:11px;font-weight:900;letter-spacing:0.2em;color:#7DD3FC}.b22-row{width:320px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;align-items:center}.b22-row .c{height:168px;border-radius:18px;background:#0E1629;border:1.5px solid rgba(56,189,248,0.35);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}.b22-row .c2{height:196px;background:linear-gradient(155deg,#1C75BC,#2563EB);border:2px solid #7DD3FC;box-shadow:0 20px 40px rgba(37,99,235,0.45)}.b22-row b{font-size:28px;font-weight:900;color:#fff}.b22-row span{font-size:11px;font-weight:800;letter-spacing:0.1em;color:#CBD5E1}.b22-row small{padding:3px 8px;border-radius:999px;background:#020617;color:#38BDF8;font-size:9px;font-weight:900}",
    "gsapTimeline": "tl.from('.b22-row .c1',{y:44,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.22);tl.from('.b22-row .c2',{y:52,scale:0.88,opacity:0,duration:0.40,ease:'back.out(1.7)'},0.55);tl.from('.b22-row .c3',{y:44,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.88);",
    "source": "builtin"
  },
  {
    "id": "led-sign",
    "name": "/led-sign — Letreiro LED Neon",
    "category": "Na tela",
    "description": "Painel de transmissão LED neon laranja com indicador pulsante AO VIVO, ondas de sinal e contador de audiência.",
    "whenToUse": "Avisos urgentes, status em tempo real, lives ou alertas quentes.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "rim-neon"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-brick",
        "L1:neon-halo",
        "L2:led-panel",
        "L3:live-metrics"
      ]
    },
    "audio": {
      "suggestedSfx": "notification",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg",
          "label": "Liga Neon LED",
          "vol": 0.42
        },
        {
          "offsetSec": 0.85,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Status Ativo",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Fundo Noturno",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Halo âmbar/laranja"
      },
      {
        "id": "l1",
        "label": "L1 · Letreiro LED",
        "kind": "lighting",
        "startSec": 0.16,
        "endSec": 5,
        "detail": "Flicker + pulso neon"
      },
      {
        "id": "l2",
        "label": "L2 · Sub-card Sinal",
        "kind": "typography",
        "startSec": 0.85,
        "endSec": 5,
        "detail": "Transmissão ativa"
      }
    ],
    "htmlTemplate": "<div class=\"b23-root\"><div class=\"b23-halo\"></div><div class=\"b23-sign\"><div class=\"row\"><span class=\"dot\"></span><b>AO VIVO AGORA</b></div><small>SINAL DE ALTA PRIORIDADE</small></div><div class=\"b23-sub\">⚡ Atualização em tempo real</div></div>",
    "cssTemplate": ".b23-root{position:relative;width:360px;height:640px;background:radial-gradient(circle,#1F1209,#050507 76%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px}.b23-halo{position:absolute;width:280px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(249,115,22,0.35),transparent 72%);filter:blur(18px)}.b23-sign{position:relative;z-index:2;width:304px;padding:26px 20px;border-radius:22px;border:2.5px solid #F97316;background:rgba(24,12,6,0.92);text-align:center;box-shadow:0 0 36px rgba(249,115,22,0.45),inset 0 0 18px rgba(249,115,22,0.2)}.b23-sign .row{display:flex;align-items:center;justify-content:center;gap:12px}.b23-sign .dot{width:14px;height:14px;border-radius:50%;background:#F97316;box-shadow:0 0 14px #F97316}.b23-sign b{font-size:23px;font-weight:900;color:#FFEDD5;letter-spacing:0.06em}.b23-sign small{display:block;margin-top:10px;font-size:10px;font-weight:800;letter-spacing:0.18em;color:#FB923C}.b23-sub{position:relative;z-index:2;padding:10px 18px;border-radius:999px;background:#18181B;border:1px solid #3F3F46;font-size:12px;font-weight:700;color:#E4E4E7}",
    "gsapTimeline": "tl.from('.b23-sign',{scale:0.75,opacity:0,duration:0.36,ease:'back.out(1.7)'},0.16);tl.to('.b23-sign .dot',{opacity:0.2,repeat:8,yoyo:true,duration:0.28},0.45);tl.from('.b23-sub',{y:16,opacity:0,duration:0.34,ease:'back.out(1.5)'},0.85);",
    "source": "builtin"
  },
  {
    "id": "huge-strike",
    "name": "/huge-strike — Riscar Erro Gigante",
    "category": "Visual",
    "description": "Método antigo é riscado com barra vermelha luminosa em 0.75s e substituído abaixo pela nova solução verde.",
    "whenToUse": "Quebrar objeção eliminando o jeito antigo/caro antes de revelar o novo método.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "dramatic-noir"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:old-word",
        "L2:red-strike",
        "L3:new-solution"
      ]
    },
    "audio": {
      "suggestedSfx": "swipe",
      "sfxCues": [
        {
          "offsetSec": 0.15,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Texto Antigo",
          "vol": 0.35
        },
        {
          "offsetSec": 0.75,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg",
          "label": "Risco Vermelho",
          "vol": 0.44
        },
        {
          "offsetSec": 1.35,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Novo Jeito",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Noir",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Contraste dramático"
      },
      {
        "id": "l1",
        "label": "L1 · \"JEITO ANTIGO\"",
        "kind": "typography",
        "startSec": 0.15,
        "endSec": 5,
        "detail": "Texto cinza"
      },
      {
        "id": "l2",
        "label": "L2 · Corte Vermelho",
        "kind": "overlay",
        "startSec": 0.75,
        "endSec": 5,
        "detail": "ScaleX 0→1 rápido"
      },
      {
        "id": "l3",
        "label": "L3 · Card Solução",
        "kind": "subject",
        "startSec": 1.35,
        "endSec": 5,
        "detail": "Badge esmeralda"
      }
    ],
    "htmlTemplate": "<div class=\"b24-root\"><div class=\"b24-old\"><span>JEITO ANTIGO</span><div class=\"strike\"></div></div><div class=\"b24-new\"><small>AGORA</small><strong>10x Mais Rápido ✓</strong></div></div>",
    "cssTemplate": ".b24-root{width:360px;height:640px;background:radial-gradient(circle,#18181B,#030712 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;padding:24px}.b24-old{position:relative;padding:8px 14px}.b24-old span{font-size:34px;font-weight:900;color:#94A3B8;letter-spacing:-0.02em}.b24-old .strike{position:absolute;left:0;right:0;top:50%;height:10px;margin-top:-5px;border-radius:999px;background:#EF4444;box-shadow:0 0 24px rgba(239,68,68,0.8);transform-origin:left center}.b24-new{width:288px;padding:20px;border-radius:20px;background:rgba(16,185,129,0.15);border:2px solid #10B981;text-align:center}.b24-new small{display:block;font-size:10px;font-weight:900;letter-spacing:0.2em;color:#6EE7B7}.b24-new strong{display:block;font-size:22px;font-weight:900;color:#fff;margin-top:6px}",
    "gsapTimeline": "tl.from('.b24-old span',{scale:0.85,opacity:0,duration:0.32,ease:'back.out(1.5)'},0.15);tl.from('.b24-old .strike',{scaleX:0,duration:0.28,ease:'power4.out'},0.75);tl.to('.b24-old span',{opacity:0.45,duration:0.2},0.85);tl.from('.b24-new',{y:26,scale:0.9,opacity:0,duration:0.40,ease:'back.out(1.7)'},1.35);",
    "source": "builtin"
  },
  {
    "id": "locked-on",
    "name": "/locked-on — Mira Travada",
    "category": "Na tela",
    "description": "Mira tática HUD se aproxima e trava no alvo central em 0.65s com cantoneiras verdes e som de obturador.",
    "whenToUse": "Travar a atenção exatamente no objetivo, público-alvo ou métrica principal.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "rim-neon"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:hud-grid",
        "L1:reticle-brackets",
        "L2:target-core"
      ]
    },
    "audio": {
      "suggestedSfx": "camera",
      "sfxCues": [
        {
          "offsetSec": 0.15,
          "sfxRole": "riser",
          "sfxAssetId": "assets_audio_sfx_riser_mixkit_790_cinematic_trailer_riser_ogg",
          "label": "Busca Alvo",
          "vol": 0.34
        },
        {
          "offsetSec": 0.65,
          "sfxRole": "camera",
          "sfxAssetId": "assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg",
          "label": "Trava Mira",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Radar Grid",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Eixos cruzados"
      },
      {
        "id": "l1",
        "label": "L1 · Cantoneiras HUD",
        "kind": "overlay",
        "startSec": 0.15,
        "endSec": 5,
        "detail": "Fecha e trava em 0.65s"
      },
      {
        "id": "l2",
        "label": "L2 · Card Alvo",
        "kind": "subject",
        "startSec": 0.65,
        "endSec": 5,
        "detail": "Glow esmeralda"
      }
    ],
    "htmlTemplate": "<div class=\"b25-root\"><div class=\"b25-hud\"><i class=\"tl\"></i><i class=\"tr\"></i><i class=\"bl\"></i><i class=\"br\"></i><div class=\"b25-box\"><span>● LOCKED ON</span><strong>Alvo Confirmado</strong><small>Precisão 99.8%</small></div></div></div>",
    "cssTemplate": ".b25-root{width:360px;height:640px;background:radial-gradient(circle,#052E16,#020617 76%);display:flex;align-items:center;justify-content:center}.b25-hud{position:relative;width:292px;height:250px;display:flex;align-items:center;justify-content:center}.b25-hud i{position:absolute;width:28px;height:28px;border:3px solid #10B981}.b25-hud .tl{top:0;left:0;border-right:0;border-bottom:0}.b25-hud .tr{top:0;right:0;border-left:0;border-bottom:0}.b25-hud .bl{bottom:0;left:0;border-right:0;border-top:0}.b25-hud .br{bottom:0;right:0;border-left:0;border-top:0}.b25-box{width:244px;padding:24px 18px;border-radius:20px;background:rgba(16,185,129,0.14);border:1.5px solid rgba(16,185,129,0.6);text-align:center;box-shadow:0 0 36px rgba(16,185,129,0.28)}.b25-box span{display:inline-block;padding:4px 12px;border-radius:999px;background:#10B981;color:#022C22;font-size:10px;font-weight:900;letter-spacing:0.14em}.b25-box strong{display:block;font-size:22px;font-weight:900;color:#fff;margin-top:12px}.b25-box small{display:block;font-size:11px;color:#6EE7B7;margin-top:6px;font-weight:700}",
    "gsapTimeline": "tl.from('.b25-hud',{scale:1.45,opacity:0,duration:0.48,ease:'power3.out'},0.15);tl.from('.b25-box',{scale:0.75,opacity:0,duration:0.35,ease:'back.out(1.8)'},0.65);",
    "source": "builtin"
  },
  {
    "id": "rabbit-hole",
    "name": "/rabbit-hole — Túnel de Profundidade",
    "category": "Movimento",
    "description": "Quatro portais concêntricos 3D se abrem em profundidade criando túnel infinito até o núcleo luminoso.",
    "whenToUse": "Transições de mergulho profundo em um assunto, bastidores ou revelação técnica.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:void",
        "L1:outer-portals",
        "L2:inner-portals",
        "L3:core-badge"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.12,
          "sfxRole": "click",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg",
          "label": "Mergulho Túnel",
          "vol": 0.38
        },
        {
          "offsetSec": 0.75,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Núcleo Revelado",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "cam",
        "label": "Câmera Dolly Tunnel",
        "kind": "camera",
        "startSec": 0,
        "endSec": 5,
        "detail": "Zoom contínuo 1.0→1.15"
      },
      {
        "id": "l1",
        "label": "L1 · 4 Portais 3D",
        "kind": "subject",
        "startSec": 0.12,
        "endSec": 5,
        "detail": "Stagger concêntrico"
      },
      {
        "id": "l2",
        "label": "L2 · Núcleo IMERSÃO",
        "kind": "typography",
        "startSec": 0.75,
        "endSec": 5,
        "detail": "Centro iluminado"
      }
    ],
    "htmlTemplate": "<div class=\"b26-root\"><div class=\"b26-tunnel\"><div class=\"p p1\"></div><div class=\"p p2\"></div><div class=\"p p3\"></div><div class=\"core\"><span>NÍVEL PRO</span><b>IMERSÃO</b></div></div></div>",
    "cssTemplate": ".b26-root{width:360px;height:640px;background:#020617;display:flex;align-items:center;justify-content:center;overflow:hidden}.b26-tunnel{position:relative;width:310px;height:310px;display:flex;align-items:center;justify-content:center}.b26-tunnel .p{position:absolute;border-radius:38px;border:2px solid #38BDF8}.b26-tunnel .p1{width:300px;height:300px;opacity:0.22}.b26-tunnel .p2{width:236px;height:236px;opacity:0.42}.b26-tunnel .p3{width:174px;height:174px;opacity:0.68}.b26-tunnel .core{position:relative;z-index:3;width:122px;height:122px;border-radius:26px;background:linear-gradient(135deg,#1C75BC,#3B82F6);border:2px solid #BAE6FD;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 0 38px rgba(56,189,248,0.55)}.b26-tunnel .core span{font-size:8px;font-weight:800;letter-spacing:0.16em;color:#DBEAFE}.b26-tunnel .core b{font-size:16px;font-weight:900;color:#fff;margin-top:4px}",
    "gsapTimeline": "tl.from('.b26-tunnel .p',{scale:0.25,opacity:0,stagger:0.14,duration:0.48,ease:'power3.out'},0.12);tl.from('.b26-tunnel .core',{scale:0,opacity:0,duration:0.42,ease:'back.out(1.7)'},0.75);tl.to('.b26-tunnel',{scale:1.14,duration:3.8,ease:'sine.inOut'},0.8);",
    "source": "builtin"
  },
  {
    "id": "phone-fan",
    "name": "/phone-fan — Leque 3D de Telas",
    "category": "3D & UI",
    "description": "Três telas mobile se abrem em leque 3D espaçado em 360×640 mantendo a tela central em primeiro plano nítido.",
    "whenToUse": "Exibir múltiplas telas do app, catálogo de modelos ou variações visuais.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "orbit"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-aura",
        "L1:side-screens",
        "L2:center-hero-screen"
      ]
    },
    "audio": {
      "suggestedSfx": "swipe",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "camera",
          "sfxAssetId": "assets_audio_sfx_camera_mixkit_1133_camera_shutter_click_ogg",
          "label": "Tela Central",
          "vol": 0.36
        },
        {
          "offsetSec": 0.52,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg",
          "label": "Abre Leque 3D",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Azul",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Glow central"
      },
      {
        "id": "l1",
        "label": "L1 · Tela Hero Centro",
        "kind": "subject",
        "startSec": 0.14,
        "endSec": 5,
        "detail": "Z-index topo"
      },
      {
        "id": "l2",
        "label": "L2 · Leque Lateral Esq/Dir",
        "kind": "subject",
        "startSec": 0.52,
        "endSec": 5,
        "detail": "Abre ±84px e ±14°"
      }
    ],
    "htmlTemplate": "<div class=\"b27-root\"><div class=\"b27-title\">CATÁLOGO DE TELAS</div><div class=\"b27-fan\"><div class=\"sc s-left\"><small>TELA 01</small><b>FEED</b></div><div class=\"sc s-mid\"><small>PRINCIPAL</small><b>CHECKOUT</b><span>✓ PIX</span></div><div class=\"sc s-right\"><small>TELA 03</small><b>PAINEL</b></div></div></div>",
    "cssTemplate": ".b27-root{width:360px;height:640px;background:radial-gradient(circle,#0F1E38,#020617 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px}.b27-title{font-size:10px;font-weight:900;letter-spacing:0.2em;color:#7DD3FC}.b27-fan{position:relative;width:320px;height:260px;display:flex;align-items:center;justify-content:center}.b27-fan .sc{position:absolute;width:136px;height:216px;border-radius:22px;background:#0F172A;border:1.5px solid rgba(56,189,248,0.45);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;box-shadow:0 22px 44px rgba(0,0,0,0.65)}.b27-fan .s-mid{z-index:4;width:148px;height:234px;background:linear-gradient(155deg,#1C75BC,#0F172A);border:2px solid #7DD3FC}.b27-fan small{font-size:9px;font-weight:800;letter-spacing:0.14em;color:#93C5FD}.b27-fan b{font-size:17px;font-weight:900;color:#fff}.b27-fan span{padding:4px 10px;border-radius:999px;background:#10B981;color:#022C22;font-size:10px;font-weight:900}",
    "gsapTimeline": "tl.from('.b27-fan .s-mid',{y:34,scale:0.84,opacity:0,duration:0.40,ease:'back.out(1.5)'},0.14);tl.fromTo('.b27-fan .s-left',{x:0,rotation:0,opacity:0},{x:-82,rotation:-14,scale:0.9,opacity:1,duration:0.46,ease:'back.out(1.5)'},0.52);tl.fromTo('.b27-fan .s-right',{x:0,rotation:0,opacity:0},{x:82,rotation:14,scale:0.9,opacity:1,duration:0.46,ease:'back.out(1.5)'},0.52);",
    "source": "builtin"
  },
  {
    "id": "swipe",
    "name": "/swipe — Deslize Rápido",
    "category": "Transição",
    "description": "Card anterior desliza para fora enquanto o novo card entra em velocidade com rastro luminoso e paginação.",
    "whenToUse": "Mudar de tópico, avançar carrossel ou demonstrar fluidez de navegação.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "pan"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-grid",
        "L1:prev-card",
        "L2:next-card",
        "L3:dots-indicator"
      ]
    },
    "audio": {
      "suggestedSfx": "swipe",
      "sfxCues": [
        {
          "offsetSec": 0.45,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg",
          "label": "Swipe Lateral",
          "vol": 0.42
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Trava Card 02",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Canvas Escuro",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo carrossel"
      },
      {
        "id": "l1",
        "label": "L1 · Card 01 Sai",
        "kind": "subject",
        "startSec": 0,
        "endSec": 0.85,
        "detail": "Slide para esquerda"
      },
      {
        "id": "l2",
        "label": "L2 · Card 02 Entra",
        "kind": "subject",
        "startSec": 0.45,
        "endSec": 5,
        "detail": "Slide da direita"
      },
      {
        "id": "l3",
        "label": "L3 · Paginação Dots",
        "kind": "overlay",
        "startSec": 0.95,
        "endSec": 5,
        "detail": "Indicador ativo"
      }
    ],
    "htmlTemplate": "<div class=\"b28-root\"><div class=\"b28-track\"><div class=\"card old\"><small>PASSO 01</small><b>Antes</b></div><div class=\"card cur\"><small>PASSO 02 · ATIVO</small><strong>Próximo Nível →</strong><p>Transição limpa sem corte seco</p></div></div><div class=\"b28-dots\"><i></i><i class=\"on\"></i><i></i></div></div>",
    "cssTemplate": ".b28-root{width:360px;height:640px;background:radial-gradient(circle,#0F172A,#020617 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;overflow:hidden}.b28-track{position:relative;width:304px;height:210px;display:flex;align-items:center;justify-content:center}.b28-track .card{position:absolute;width:296px;padding:28px 22px;border-radius:24px;text-align:center}.b28-track .old{background:#0F172A;border:1.5px solid #334155;color:#94A3B8}.b28-track .cur{background:linear-gradient(135deg,#1C75BC,#2563EB);border:2px solid #7DD3FC;color:#fff;box-shadow:0 24px 48px rgba(37,99,235,0.45)}.b28-track small{display:block;font-size:10px;font-weight:800;letter-spacing:0.18em;opacity:0.85}.b28-track strong,.b28-track b{display:block;font-size:24px;font-weight:900;margin-top:8px}.b28-track p{margin:8px 0 0;font-size:12px;color:#DBEAFE}.b28-dots{display:flex;gap:8px}.b28-dots i{width:8px;height:8px;border-radius:999px;background:#334155;display:block}.b28-dots i.on{width:24px;background:#38BDF8}",
    "gsapTimeline": "tl.set('.b28-track .cur',{x:340,opacity:0});tl.to('.b28-track .old',{x:-340,rotate:-6,opacity:0,duration:0.42,ease:'power3.in'},0.45);tl.to('.b28-track .cur',{x:0,opacity:1,duration:0.46,ease:'back.out(1.4)'},0.48);tl.from('.b28-dots i.on',{scaleX:0.4,duration:0.25},0.95);",
    "source": "builtin"
  },
  {
    "id": "tap",
    "name": "/tap — Clique com Micro-Zoom",
    "category": "Na tela",
    "description": "Botão CTA premium recebe toque com cursor, compressão tátil, onda ripple concêntrica e confirmação.",
    "whenToUse": "Sempre que a locução pedir para clicar, tocar, ativar ou confirmar.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:ripple-ring",
        "L2:cta-button",
        "L3:finger-cursor"
      ]
    },
    "audio": {
      "suggestedSfx": "click",
      "sfxCues": [
        {
          "offsetSec": 0.15,
          "sfxRole": "notification",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg",
          "label": "Botão Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.78,
          "sfxRole": "click",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg",
          "label": "Toque Tátil",
          "vol": 0.44
        },
        {
          "offsetSec": 1.05,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Ativado ✓",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Dark",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo escuro limpo"
      },
      {
        "id": "l1",
        "label": "L1 · Botão Principal",
        "kind": "subject",
        "startSec": 0.15,
        "endSec": 5,
        "detail": "Press scale 0.91 em 0.78s"
      },
      {
        "id": "l2",
        "label": "L2 · Onda Ripple",
        "kind": "lighting",
        "startSec": 0.8,
        "endSec": 1.5,
        "detail": "Expansão radial ciano"
      },
      {
        "id": "l3",
        "label": "L3 · Badge Confirmado",
        "kind": "typography",
        "startSec": 1.05,
        "endSec": 5,
        "detail": "Status ativo"
      }
    ],
    "htmlTemplate": "<div class=\"b29-root\"><div class=\"b29-stage\"><div class=\"ripple\"></div><div class=\"btn\"><span class=\"dot\"></span><b>Ativar Agora</b></div></div><div class=\"b29-ok\">✓ Ação confirmada com 1 toque</div></div>",
    "cssTemplate": ".b29-root{width:360px;height:640px;background:radial-gradient(circle,#0E1A2F,#020617 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px}.b29-stage{position:relative;display:flex;align-items:center;justify-content:center}.b29-stage .ripple{position:absolute;width:240px;height:74px;border-radius:999px;border:2.5px solid #38BDF8;opacity:0}.b29-stage .btn{position:relative;z-index:2;padding:20px 36px;border-radius:999px;background:#FFFFFF;color:#0F172A;display:flex;align-items:center;gap:12px;box-shadow:0 22px 44px rgba(0,0,0,0.6)}.b29-stage .dot{width:14px;height:14px;border-radius:50%;background:#2563EB}.b29-stage b{font-size:19px;font-weight:900}.b29-ok{padding:9px 18px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid #10B981;color:#6EE7B7;font-size:12px;font-weight:800;opacity:0}",
    "gsapTimeline": "tl.from('.b29-stage .btn',{y:24,opacity:0,duration:0.36,ease:'back.out(1.5)'},0.15);tl.to('.b29-stage .btn',{scale:0.9,duration:0.09},0.78).to('.b29-stage .btn',{scale:1,duration:0.24,ease:'back.out(2)'},0.88);tl.fromTo('.b29-stage .ripple',{scale:0.9,opacity:0.9},{scale:1.45,opacity:0,duration:0.55,ease:'power2.out'},0.80);tl.to('.b29-stage .dot',{backgroundColor:'#10B981',duration:0.15},0.88);tl.fromTo('.b29-ok',{y:12,opacity:0},{y:0,opacity:1,duration:0.34,ease:'back.out(1.6)'},1.05);",
    "source": "builtin"
  },
  {
    "id": "comment-box",
    "name": "/comment-box — Caixa de Comentário / DM",
    "category": "Na tela",
    "description": "Card de pergunta social realista com avatar, selo verificado e resposta oficial encaixada abaixo sem colisão.",
    "whenToUse": "Responder objeções reais da audiência, caixinha de perguntas ou prova social.",
    "durationSec": 5,
    "energyLevel": "low",
    "camera": {
      "movement": "subtle-parallax"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:question-card",
        "L2:reply-pill"
      ]
    },
    "audio": {
      "suggestedSfx": "notification",
      "sfxCues": [
        {
          "offsetSec": 0.18,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg",
          "label": "Comentário Entra",
          "vol": 0.38
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Resposta Oficial",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Escuro",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo social"
      },
      {
        "id": "l1",
        "label": "L1 · Card Pergunta",
        "kind": "subject",
        "startSec": 0.18,
        "endSec": 5,
        "detail": "Balão branco limpo"
      },
      {
        "id": "l2",
        "label": "L2 · Resposta Criador",
        "kind": "typography",
        "startSec": 0.95,
        "endSec": 5,
        "detail": "Card azul conectado"
      }
    ],
    "htmlTemplate": "<div class=\"b30-root\"><div class=\"b30-q\"><div class=\"head\"><div class=\"av\">MC</div><div><b>@mariaclara</b><small>comentou há 2m</small></div></div><p>“Funciona mesmo pra quem está começando do zero?”</p></div><div class=\"b30-a\"><span>RESPOSTA</span><b>Sim! Em menos de 5 minutos você publica o primeiro.</b></div></div>",
    "cssTemplate": ".b30-root{width:360px;height:640px;background:radial-gradient(circle,#111827,#020617 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px}.b30-q{width:312px;padding:20px;border-radius:22px;background:#FFFFFF;color:#0F172A;box-shadow:0 24px 48px rgba(0,0,0,0.55)}.b30-q .head{display:flex;align-items:center;gap:10px;margin-bottom:12px}.b30-q .av{width:38px;height:38px;border-radius:50%;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900}.b30-q b{display:block;font-size:13px;font-weight:900}.b30-q small{display:block;font-size:10px;color:#64748B}.b30-q p{margin:0;font-size:15px;font-weight:800;line-height:1.35}.b30-a{width:312px;padding:18px 20px;border-radius:20px;background:linear-gradient(135deg,#1C75BC,#2563EB);border:1.5px solid #7DD3FC;color:#fff}.b30-a span{display:inline-block;padding:3px 9px;border-radius:999px;background:rgba(2,6,23,0.4);font-size:9px;font-weight:900;letter-spacing:0.14em;margin-bottom:8px}.b30-a b{display:block;font-size:14px;line-height:1.35}",
    "gsapTimeline": "tl.from('.b30-q',{y:30,scale:0.92,opacity:0,duration:0.42,ease:'back.out(1.6)'},0.18);tl.from('.b30-a',{y:24,opacity:0,duration:0.40,ease:'back.out(1.5)'},0.95);",
    "source": "builtin"
  },
  {
    "id": "glass-widgets",
    "name": "/glass-widgets — Cards Glassmorphism + Sheen",
    "category": "3D & UI",
    "description": "Dois widgets translúcidos empilhados sobre luz ambiente com varredura especular sincronizada.",
    "whenToUse": "Apresentar recursos de dashboard, métricas limpas ou módulos de tecnologia.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "specular-sweep"
    },
    "environment": {
      "backdropType": "glass-depth"
    },
    "motion": {
      "zLayers": [
        "L0:aurora-bg",
        "L1:widget-main",
        "L2:widget-sub",
        "L3:sheen-sweep"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "money",
          "sfxAssetId": "assets_audio_sfx_money_mixkit_1993_coins_chime_ogg",
          "label": "Widget Principal",
          "vol": 0.36
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Widget Secundário",
          "vol": 0.35
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Reflexo Sheen",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Luzes Fundo",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Orbs ciano/azul"
      },
      {
        "id": "l1",
        "label": "L1 · Widget 01",
        "kind": "subject",
        "startSec": 0.16,
        "endSec": 5,
        "detail": "Painel Inteligente"
      },
      {
        "id": "l2",
        "label": "L2 · Widget 02",
        "kind": "subject",
        "startSec": 0.55,
        "endSec": 5,
        "detail": "Status Automático"
      },
      {
        "id": "l3",
        "label": "L3 · Varredura Sheen",
        "kind": "lighting",
        "startSec": 0.95,
        "endSec": 1.75,
        "detail": "Brilho diagonal"
      }
    ],
    "htmlTemplate": "<div class=\"b31-root\"><div class=\"glow\"></div><div class=\"w w1\"><div class=\"bar\"></div><div><small>MÓDULO 01</small><strong>Painel Inteligente</strong></div><div class=\"sheen\"></div></div><div class=\"w w2\"><div class=\"bar g\"></div><div><small>MÓDULO 02</small><strong>Sincronia Real 60fps</strong></div></div></div>",
    "cssTemplate": ".b31-root{position:relative;width:360px;height:640px;background:#050914;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;overflow:hidden}.b31-root .glow{position:absolute;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(56,189,248,0.34),transparent 70%);filter:blur(22px)}.b31-root .w{position:relative;z-index:2;width:312px;padding:20px;border-radius:22px;background:rgba(15,23,42,0.78);border:1.5px solid rgba(125,211,252,0.4);backdrop-filter:blur(16px);display:flex;align-items:center;gap:14px;box-shadow:0 22px 44px rgba(0,0,0,0.5);overflow:hidden}.b31-root .bar{width:6px;height:46px;border-radius:999px;background:linear-gradient(180deg,#38BDF8,#2563EB);flex-shrink:0}.b31-root .bar.g{background:linear-gradient(180deg,#34D399,#059669)}.b31-root small{display:block;font-size:10px;font-weight:800;letter-spacing:0.16em;color:#7DD3FC}.b31-root strong{display:block;font-size:18px;font-weight:900;color:#fff;margin-top:4px}.b31-root .sheen{position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,0.28) 50%,transparent 65%);transform:translateX(-120%)}",
    "gsapTimeline": "tl.from('.b31-root .w1',{y:26,opacity:0,duration:0.40,ease:'back.out(1.5)'},0.16);tl.from('.b31-root .w2',{y:26,opacity:0,duration:0.40,ease:'back.out(1.5)'},0.55);tl.to('.b31-root .sheen',{x:'130%',duration:0.8,ease:'power2.inOut'},0.95);",
    "source": "builtin"
  },
  {
    "id": "todo",
    "name": "/todo — Checklist Progressivo",
    "category": "Na tela",
    "description": "Três tarefas entram nos tempos exatos 0.35s, 1.15s e 1.95s com confirmação sonora cravada em cada entrada.",
    "whenToUse": "Explicar passo a passo curto de 3 etapas sem poluição visual.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "subtle-parallax"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:step-1",
        "L2:step-2",
        "L3:step-3"
      ]
    },
    "audio": {
      "suggestedSfx": "confirm",
      "sfxCues": [
        {
          "offsetSec": 0.35,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1104_page_turn_ogg",
          "label": "Passo 1",
          "vol": 0.38
        },
        {
          "offsetSec": 1.15,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Passo 2",
          "vol": 0.38
        },
        {
          "offsetSec": 1.95,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Passo 3 Concluído",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Escuro",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo limpo"
      },
      {
        "id": "l1",
        "label": "L1 · Passo 01",
        "kind": "subject",
        "startSec": 0.35,
        "endSec": 5,
        "detail": "Entrada 0.35s"
      },
      {
        "id": "l2",
        "label": "L2 · Passo 02",
        "kind": "subject",
        "startSec": 1.15,
        "endSec": 5,
        "detail": "Entrada 1.15s"
      },
      {
        "id": "l3",
        "label": "L3 · Passo 03",
        "kind": "subject",
        "startSec": 1.95,
        "endSec": 5,
        "detail": "Entrada 1.95s"
      }
    ],
    "htmlTemplate": "<div class=\"b32-root\"><div class=\"b32-list\"><div class=\"k\">PASSO A PASSO</div><div class=\"row r1\"><span>1</span><b>Definir a Ideia</b><i>✓</i></div><div class=\"row r2\"><span>2</span><b>Sincronizar Efeitos</b><i>✓</i></div><div class=\"row r3\"><span>3</span><b>Exportar em 1080p</b><i>✓</i></div></div></div>",
    "cssTemplate": ".b32-root{width:360px;height:640px;background:radial-gradient(circle,#0F172A,#020617 78%);display:flex;align-items:center;justify-content:center;padding:24px}.b32-list{width:312px;display:flex;flex-direction:column;gap:14px}.b32-list .k{font-size:10px;font-weight:900;letter-spacing:0.2em;color:#38BDF8;margin-bottom:4px}.b32-list .row{display:flex;align-items:center;gap:12px;padding:16px;border-radius:18px;background:#0E1629;border:1.5px solid rgba(56,189,248,0.35)}.b32-list span{width:28px;height:28px;border-radius:9px;background:#1E293B;color:#7DD3FC;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900}.b32-list b{flex:1;font-size:14px;font-weight:800;color:#F8FAFC}.b32-list i{font-style:normal;width:26px;height:26px;border-radius:50%;background:#10B981;color:#022C22;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900}",
    "gsapTimeline": "tl.from('.b32-list .r1',{x:-34,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.35);tl.from('.b32-list .r2',{x:-34,opacity:0,duration:0.36,ease:'back.out(1.6)'},1.15);tl.from('.b32-list .r3',{x:-34,opacity:0,duration:0.36,ease:'back.out(1.6)'},1.95);",
    "source": "builtin"
  },
  {
    "id": "split-headline",
    "name": "/split-headline — Título Partido",
    "category": "Tipografia & Destaque",
    "description": "Duas metades tipográficas entram de lados opostos com linha divisória central luminosa expandindo no encontro.",
    "whenToUse": "Hooks de contraste forte nos primeiros segundos do vídeo.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:top-half",
        "L2:divider-beam",
        "L3:bottom-half"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Bloco Superior",
          "vol": 0.38
        },
        {
          "offsetSec": 0.42,
          "sfxRole": "impact",
          "sfxAssetId": "assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg",
          "label": "Encontro Central",
          "vol": 0.44
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Escuro",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo alto contraste"
      },
      {
        "id": "l1",
        "label": "L1 · Topo (Esquerda→)",
        "kind": "typography",
        "startSec": 0.14,
        "endSec": 5,
        "detail": "PARE DE"
      },
      {
        "id": "l2",
        "label": "L2 · Base (←Direita)",
        "kind": "typography",
        "startSec": 0.42,
        "endSec": 5,
        "detail": "IMPROVISAR"
      },
      {
        "id": "l3",
        "label": "L3 · Feixe Divisor",
        "kind": "lighting",
        "startSec": 0.44,
        "endSec": 5,
        "detail": "Linha neon central"
      }
    ],
    "htmlTemplate": "<div class=\"b33-root\"><div class=\"b33-box\"><div class=\"top\">PARE DE</div><div class=\"line\"></div><div class=\"bot\">IMPROVISAR</div></div></div>",
    "cssTemplate": ".b33-root{width:360px;height:640px;background:radial-gradient(circle,#0F1E3A,#020617 78%);display:flex;align-items:center;justify-content:center;padding:24px}.b33-box{width:312px;text-align:center}.b33-box .top{font-size:26px;font-weight:900;letter-spacing:0.18em;color:#38BDF8}.b33-box .line{height:4px;border-radius:999px;background:linear-gradient(90deg,transparent,#38BDF8,transparent);margin:14px 0}.b33-box .bot{font-size:40px;font-weight:900;letter-spacing:-0.03em;color:#FFFFFF}",
    "gsapTimeline": "tl.from('.b33-box .top',{x:-110,opacity:0,duration:0.36,ease:'power3.out'},0.14);tl.from('.b33-box .bot',{x:110,opacity:0,duration:0.38,ease:'back.out(1.6)'},0.42);tl.from('.b33-box .line',{scaleX:0,duration:0.35,ease:'power3.out'},0.44);",
    "source": "builtin"
  },
  {
    "id": "reject-stamp",
    "name": "/reject-stamp — Carimbo de Alerta",
    "category": "Visual",
    "description": "Documento de fundo recebe impacto seco de carimbo vermelho BLOQUEADO em 0.45s com tremor de câmera.",
    "whenToUse": "Alertar erro grave, conta bloqueada, mito falso ou prática proibida.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "dramatic-noir"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:file-card",
        "L2:red-stamp"
      ]
    },
    "audio": {
      "suggestedSfx": "impact",
      "sfxCues": [
        {
          "offsetSec": 0.12,
          "sfxRole": "camera",
          "sfxAssetId": "assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg",
          "label": "Ficha Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.52,
          "sfxRole": "impact",
          "sfxAssetId": "assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg",
          "label": "Impacto Carimbo",
          "vol": 0.45
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Noir Vermelho",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Halo de alerta"
      },
      {
        "id": "l1",
        "label": "L1 · Ficha sob Análise",
        "kind": "subject",
        "startSec": 0.12,
        "endSec": 5,
        "detail": "Card escuro"
      },
      {
        "id": "l2",
        "label": "L2 · Carimbo + Shake",
        "kind": "typography",
        "startSec": 0.52,
        "endSec": 5,
        "detail": "Slam 2.5x → 1x"
      }
    ],
    "htmlTemplate": "<div class=\"b34-root\"><div class=\"b34-stage\"><div class=\"doc\"><small>STATUS DA TENTATIVA</small><b>Estratégia sem retenção</b><div class=\"ln\"></div><div class=\"ln s\"></div></div><div class=\"stamp\">BLOQUEADO</div></div></div>",
    "cssTemplate": ".b34-root{width:360px;height:640px;background:radial-gradient(circle,#2A0A0E,#03050A 78%);display:flex;align-items:center;justify-content:center;padding:24px}.b34-stage{position:relative;width:304px;display:flex;align-items:center;justify-content:center}.b34-stage .doc{width:292px;padding:28px 22px;border-radius:22px;background:#0F172A;border:1.5px solid #334155}.b34-stage small{display:block;font-size:10px;font-weight:800;letter-spacing:0.14em;color:#94A3B8}.b34-stage b{display:block;font-size:17px;font-weight:800;color:#CBD5E1;margin:8px 0 16px}.b34-stage .ln{height:8px;border-radius:4px;background:#1E293B;margin-top:8px}.b34-stage .ln.s{width:65%}.b34-stage .stamp{position:absolute;padding:12px 24px;border:4px solid #EF4444;border-radius:12px;background:rgba(24,6,8,0.92);color:#EF4444;font-size:28px;font-weight:900;letter-spacing:0.12em;transform:rotate(-9deg);box-shadow:0 0 34px rgba(239,68,68,0.5)}",
    "gsapTimeline": "tl.from('.b34-stage .doc',{y:26,opacity:0,duration:0.34,ease:'power2.out'},0.12);tl.from('.b34-stage .stamp',{scale:2.5,opacity:0,duration:0.22,ease:'power4.in'},0.52);tl.to('.b34-stage',{x:-6,duration:0.05,yoyo:true,repeat:3},0.72);",
    "source": "builtin"
  },
  {
    "id": "tape-label",
    "name": "/tape-label — Faixa Estilo Fita Adesiva",
    "category": "Visual",
    "description": "Duas faixas amarelas estilo fita de isolamento cruzam o palco em ângulos opostos destacando o aviso central.",
    "whenToUse": "Chamar atenção imediata para um aviso importante, segredo ou regra de ouro.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "pan"
    },
    "lighting": {
      "style": "dramatic-noir"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:top-tape",
        "L2:center-card",
        "L3:bottom-tape"
      ]
    },
    "audio": {
      "suggestedSfx": "paper",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg",
          "label": "Faixa Superior",
          "vol": 0.38
        },
        {
          "offsetSec": 0.48,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1104_page_turn_ogg",
          "label": "Faixa Inferior",
          "vol": 0.38
        },
        {
          "offsetSec": 0.8,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Aviso Central",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Fundo Brutalista",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Preto fosco"
      },
      {
        "id": "l1",
        "label": "L1 · Fita Topo (-4°)",
        "kind": "overlay",
        "startSec": 0.16,
        "endSec": 5,
        "detail": "ATENÇÃO • REGRA"
      },
      {
        "id": "l2",
        "label": "L2 · Fita Base (+3°)",
        "kind": "overlay",
        "startSec": 0.48,
        "endSec": 5,
        "detail": "LEIA COM CUIDADO"
      },
      {
        "id": "l3",
        "label": "L3 · Card Central",
        "kind": "typography",
        "startSec": 0.8,
        "endSec": 5,
        "detail": "Headline principal"
      }
    ],
    "htmlTemplate": "<div class=\"b35-root\"><div class=\"tape t1\">⚠ ATENÇÃO • REGRA DE OURO • ATENÇÃO</div><div class=\"card\"><strong>Não pule esta etapa</strong></div><div class=\"tape t2\">LEIA ISSO • IMPACTO DIRETO • LEIA ISSO</div></div>",
    "cssTemplate": ".b35-root{width:360px;height:640px;background:#07090E;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;overflow:hidden}.b35-root .tape{width:420px;padding:11px 0;background:#FBBF24;color:#090D16;font-size:12px;font-weight:900;letter-spacing:0.14em;text-align:center;box-shadow:0 12px 24px rgba(0,0,0,0.6)}.b35-root .t1{transform:rotate(-4deg)}.b35-root .t2{transform:rotate(3deg)}.b35-root .card{width:296px;padding:24px 20px;border-radius:20px;background:#111827;border:2px solid #FBBF24;text-align:center}.b35-root strong{font-size:24px;font-weight:900;color:#fff}",
    "gsapTimeline": "tl.from('.b35-root .t1',{x:-380,duration:0.36,ease:'power3.out'},0.16);tl.from('.b35-root .t2',{x:380,duration:0.36,ease:'power3.out'},0.48);tl.from('.b35-root .card',{scale:0.82,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.80);",
    "source": "builtin"
  },
  {
    "id": "moody",
    "name": "/moody — Atmosfera Editorial Escura",
    "category": "Iluminação & Clima",
    "description": "Iluminação cinematográfica suave com aspas editoriais e frase de reflexão revelada com elegância.",
    "whenToUse": "Momentos de empatia, dor do cliente, pausa dramática ou reflexão.",
    "durationSec": 5,
    "energyLevel": "low",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "dramatic-noir"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:noir-vignette",
        "L1:soft-orb",
        "L2:editorial-quote"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.2,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Entrada Suave",
          "vol": 0.3
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "cam",
        "label": "Câmera Slow Push",
        "kind": "camera",
        "startSec": 0,
        "endSec": 5,
        "detail": "Dolly lento dramático"
      },
      {
        "id": "l0",
        "label": "L0 · Luz Difusa Azul",
        "kind": "lighting",
        "startSec": 0,
        "endSec": 5,
        "detail": "Respiração suave"
      },
      {
        "id": "l1",
        "label": "L1 · Citação Editorial",
        "kind": "typography",
        "startSec": 0.2,
        "endSec": 5,
        "detail": "Fade + elevação"
      }
    ],
    "htmlTemplate": "<div class=\"b36-root\"><div class=\"orb\"></div><div class=\"quote\"><span>REFLEXÃO</span><p>“Quanto tempo você ainda vai perder editando tudo do zero?”</p><div class=\"line\"></div></div></div>",
    "cssTemplate": ".b36-root{position:relative;width:360px;height:640px;background:#03060D;display:flex;align-items:center;justify-content:center;padding:32px;overflow:hidden}.b36-root .orb{position:absolute;width:280px;height:280px;border-radius:50%;background:radial-gradient(circle,rgba(28,117,188,0.28),transparent 72%);filter:blur(20px)}.b36-root .quote{position:relative;z-index:2;text-align:center}.b36-root span{font-size:10px;font-weight:800;letter-spacing:0.24em;color:#60A5FA}.b36-root p{margin:18px 0;font-size:24px;font-weight:800;line-height:1.35;color:#F1F5F9}.b36-root .line{width:56px;height:3px;border-radius:999px;background:#38BDF8;margin:0 auto}",
    "gsapTimeline": "tl.from('.b36-root .orb',{scale:0.5,opacity:0,duration:1.0,ease:'power2.out'},0.05);tl.from('.b36-root .quote',{y:22,opacity:0,duration:0.75,ease:'power2.out'},0.20);tl.to('.b36-root .quote',{scale:1.04,duration:4.0,ease:'sine.inOut'},0.95);",
    "source": "builtin"
  },
  {
    "id": "cover-star",
    "name": "/cover-star — Capa Estrela (Frame 0)",
    "category": "Tipografia & Destaque",
    "description": "Pôster de capa impactante já visível para thumbnail, com estrela central, badge superior e headline de alta retenção.",
    "whenToUse": "Frame inicial (0.0s–3.0s) garantindo capa/thumbnail limpa nos feeds.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:poster-bg",
        "L1:star-badge",
        "L2:cover-headline",
        "L3:cta-chip"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.08,
          "sfxRole": "riser",
          "sfxAssetId": "assets_audio_sfx_riser_mixkit_790_cinematic_trailer_riser_ogg",
          "label": "Selo Capa",
          "vol": 0.38
        },
        {
          "offsetSec": 0.38,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Headline Principal",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Poster Radial",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Pronto desde 0.0s"
      },
      {
        "id": "l1",
        "label": "L1 · Badge NOVO MÉTODO",
        "kind": "overlay",
        "startSec": 0.08,
        "endSec": 5,
        "detail": "Selo superior"
      },
      {
        "id": "l2",
        "label": "L2 · Headline Capa",
        "kind": "typography",
        "startSec": 0.38,
        "endSec": 5,
        "detail": "Domine em 5 Minutos"
      }
    ],
    "htmlTemplate": "<div class=\"b37-root\"><div class=\"b37-card\"><span class=\"pill\">★ NOVO MÉTODO</span><h1>Domine em <em>5 Minutos</em></h1><div class=\"sub\">Guia prático passo a passo</div></div></div>",
    "cssTemplate": ".b37-root{width:360px;height:640px;background:radial-gradient(circle at 50% 42%,#172554,#020617 76%);display:flex;align-items:center;justify-content:center;padding:24px}.b37-card{width:312px;padding:34px 24px;border-radius:28px;background:rgba(15,23,42,0.9);border:2px solid rgba(56,189,248,0.5);text-align:center;box-shadow:0 28px 56px rgba(0,0,0,0.7)}.b37-card .pill{display:inline-block;padding:6px 16px;border-radius:999px;background:#2563EB;color:#fff;font-size:11px;font-weight:900;letter-spacing:0.14em}.b37-card h1{margin:18px 0 12px;font-size:34px;line-height:1.1;font-weight:900;color:#fff;letter-spacing:-0.03em}.b37-card em{font-style:normal;color:#38BDF8;display:block}.b37-card .sub{font-size:13px;font-weight:700;color:#94A3B8}",
    "gsapTimeline": "tl.from('.b37-card .pill',{y:-14,scale:0.85,opacity:0,duration:0.28,ease:'back.out(1.7)'},0.08);tl.from('.b37-card h1',{scale:0.88,y:16,opacity:0,duration:0.38,ease:'back.out(1.6)'},0.38);tl.from('.b37-card .sub',{opacity:0,y:10,duration:0.3},0.62);",
    "source": "builtin"
  },
  {
    "id": "place-in-grid",
    "name": "/place-in-grid — Grade Bento 2×2",
    "category": "3D & UI",
    "description": "Quatro cards Bento 2×2 espaçados em 360×640 que acendem um a um em sincronia exata com 4 pops sonoros.",
    "whenToUse": "Resumir 4 entregáveis, 4 canais ou 4 diferenciais na mesma tela.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "subtle-parallax"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:bento-1-2",
        "L2:bento-3-4"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.2,
          "sfxRole": "click",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg",
          "label": "Card 01",
          "vol": 0.35
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Card 02",
          "vol": 0.35
        },
        {
          "offsetSec": 0.9,
          "sfxRole": "pop",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg",
          "label": "Card 03",
          "vol": 0.35
        },
        {
          "offsetSec": 1.25,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Card 04 Completo",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Grid Studio",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Canvas escuro"
      },
      {
        "id": "l1",
        "label": "L1 · Cards 01 e 02",
        "kind": "subject",
        "startSec": 0.2,
        "endSec": 5,
        "detail": "0.20s e 0.55s"
      },
      {
        "id": "l2",
        "label": "L2 · Cards 03 e 04",
        "kind": "subject",
        "startSec": 0.9,
        "endSec": 5,
        "detail": "0.90s e 1.25s"
      }
    ],
    "htmlTemplate": "<div class=\"b38-root\"><div class=\"b38-head\">PAINEL 4 EM 1</div><div class=\"b38-grid\"><div class=\"c c1 hi\"><small>01</small><b>Roteiro IA</b></div><div class=\"c c2\"><small>02</small><b>Voz Neural</b></div><div class=\"c c3\"><small>03</small><b>Efeitos 3D</b></div><div class=\"c c4\"><small>04</small><b>Render MP4</b></div></div></div>",
    "cssTemplate": ".b38-root{width:360px;height:640px;background:radial-gradient(circle,#0F172A,#020617 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px}.b38-head{font-size:10px;font-weight:900;letter-spacing:0.2em;color:#38BDF8}.b38-grid{width:312px;display:grid;grid-template-columns:1fr 1fr;gap:14px}.b38-grid .c{height:132px;padding:18px;border-radius:20px;background:#0E1629;border:1.5px solid rgba(56,189,248,0.32);display:flex;flex-direction:column;justify-content:space-between}.b38-grid .c.hi{background:linear-gradient(135deg,#1C75BC,#2563EB);border-color:#7DD3FC;box-shadow:0 16px 32px rgba(37,99,235,0.4)}.b38-grid small{font-size:11px;font-weight:900;color:#7DD3FC}.b38-grid b{font-size:16px;font-weight:900;color:#fff}",
    "gsapTimeline": "tl.from('.b38-grid .c1',{scale:0.75,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.20);tl.from('.b38-grid .c2',{scale:0.75,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.55);tl.from('.b38-grid .c3',{scale:0.75,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.90);tl.from('.b38-grid .c4',{scale:0.75,opacity:0,duration:0.32,ease:'back.out(1.6)'},1.25);",
    "source": "builtin"
  },
  {
    "id": "growth-chart-confetti",
    "name": "Gráfico Crescente + Confetes",
    "category": "Dados & Métricas",
    "description": "Gráfico de 4 colunas crescentes com explosão real de 8 partículas de confete colorido e sino de dinheiro no recorde +340%.",
    "whenToUse": "Celebrar recorde de vendas, lucro, ROI ou meta batida.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:chart-card",
        "L2:bars-1-to-4",
        "L3:confetti-burst"
      ]
    },
    "audio": {
      "suggestedSfx": "money",
      "sfxCues": [
        {
          "offsetSec": 0.25,
          "sfxRole": "camera",
          "sfxAssetId": "assets_audio_sfx_camera_mixkit_1133_camera_shutter_click_ogg",
          "label": "Barras Sobem",
          "vol": 0.35
        },
        {
          "offsetSec": 1.15,
          "sfxRole": "money",
          "sfxAssetId": "assets_audio_sfx_money_mixkit_1999_cash_register_bell_ogg",
          "label": "Pico + Confetes!",
          "vol": 0.45
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Verde",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo celebração"
      },
      {
        "id": "l1",
        "label": "L1 · Card +340%",
        "kind": "subject",
        "startSec": 0.12,
        "endSec": 5,
        "detail": "Painel métrica"
      },
      {
        "id": "l2",
        "label": "L2 · 4 Barras",
        "kind": "subject",
        "startSec": 0.25,
        "endSec": 1.25,
        "detail": "Crescimento escalonado"
      },
      {
        "id": "l3",
        "label": "L3 · Burst Confetes",
        "kind": "overlay",
        "startSec": 1.15,
        "endSec": 2.6,
        "detail": "Explosão radial 8 partículas"
      }
    ],
    "htmlTemplate": "<div class=\"b39-root\"><div class=\"b39-confetti\"><i class=\"p1\"></i><i class=\"p2\"></i><i class=\"p3\"></i><i class=\"p4\"></i><i class=\"p5\"></i><i class=\"p6\"></i><i class=\"p7\"></i><i class=\"p8\"></i></div><div class=\"b39-card\"><small>CRESCIMENTO RECORD</small><div class=\"num\">+340%</div><div class=\"bars\"><div class=\"b b1\"></div><div class=\"b b2\"></div><div class=\"b b3\"></div><div class=\"b b4\"></div></div></div></div>",
    "cssTemplate": ".b39-root{position:relative;width:360px;height:640px;background:radial-gradient(circle,#064E3B,#020617 78%);display:flex;align-items:center;justify-content:center;padding:24px;overflow:hidden}.b39-card{position:relative;z-index:2;width:304px;padding:26px 22px;border-radius:26px;background:rgba(15,23,42,0.94);border:2px solid rgba(16,185,129,0.55);box-shadow:0 28px 56px rgba(0,0,0,0.7)}.b39-card small{font-size:10px;font-weight:900;letter-spacing:0.16em;color:#6EE7B7}.b39-card .num{font-size:42px;font-weight:900;color:#10B981;margin:6px 0 18px}.b39-card .bars{height:150px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px;align-items:end}.b39-card .b{border-radius:10px 10px 4px 4px;background:linear-gradient(180deg,#38BDF8,#1C75BC);transform-origin:bottom}.b39-card .b1{height:28%}.b39-card .b2{height:50%}.b39-card .b3{height:72%}.b39-card .b4{height:100%;background:linear-gradient(180deg,#6EE7B7,#10B981);box-shadow:0 0 24px rgba(16,185,129,0.55)}.b39-confetti{position:absolute;z-index:5;pointer-events:none}.b39-confetti i{position:absolute;width:12px;height:12px;border-radius:3px;opacity:0}.p1,.p5{background:#FBBF24}.p2,.p6{background:#34D399}.p3,.p7{background:#38BDF8}.p4,.p8{background:#F472B6}",
    "gsapTimeline": "tl.from('.b39-card',{y:28,opacity:0,duration:0.35,ease:'power2.out'},0.12);tl.from('.b39-card .b',{scaleY:0,stagger:0.24,duration:0.38,ease:'back.out(1.4)'},0.25);tl.from('.b39-card .num',{scale:0.6,opacity:0,duration:0.38,ease:'back.out(1.8)'},1.15);tl.fromTo('.p1',{x:0,y:0,opacity:1},{x:-120,y:-150,rotate:140,opacity:0,duration:1.1,ease:'power2.out'},1.15);tl.fromTo('.p2',{x:0,y:0,opacity:1},{x:120,y:-150,rotate:-140,opacity:0,duration:1.1,ease:'power2.out'},1.15);tl.fromTo('.p3',{x:0,y:0,opacity:1},{x:-145,y:-40,rotate:95,opacity:0,duration:1.1,ease:'power2.out'},1.15);tl.fromTo('.p4',{x:0,y:0,opacity:1},{x:145,y:-40,rotate:-95,opacity:0,duration:1.1,ease:'power2.out'},1.15);tl.fromTo('.p5',{x:0,y:0,opacity:1},{x:-90,y:130,rotate:180,opacity:0,duration:1.1,ease:'power2.out'},1.15);tl.fromTo('.p6',{x:0,y:0,opacity:1},{x:90,y:130,rotate:-180,opacity:0,duration:1.1,ease:'power2.out'},1.15);tl.fromTo('.p7',{x:0,y:0,opacity:1},{x:-35,y:-175,rotate:110,opacity:0,duration:1.1,ease:'power2.out'},1.15);tl.fromTo('.p8',{x:0,y:0,opacity:1},{x:35,y:-175,rotate:-110,opacity:0,duration:1.1,ease:'power2.out'},1.15);",
    "source": "builtin"
  },
  {
    "id": "live-notification-stack",
    "name": "Pilha de Notificações ao Vivo",
    "category": "Na tela",
    "description": "Três notificações push financeiras empilham em 0.25s, 1.00s e 1.75s com sons distintos de alerta, moeda e confirmação.",
    "whenToUse": "Mostrar chuva de vendas, pedidos chegando em sequência ou notificações automáticas.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "subtle-parallax"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:toast-1",
        "L2:toast-2",
        "L3:toast-3"
      ]
    },
    "audio": {
      "suggestedSfx": "notification",
      "sfxCues": [
        {
          "offsetSec": 0.25,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg",
          "label": "Novo Pedido #1",
          "vol": 0.4
        },
        {
          "offsetSec": 1,
          "sfxRole": "money",
          "sfxAssetId": "assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg",
          "label": "Pix +R$ 197",
          "vol": 0.42
        },
        {
          "offsetSec": 1.75,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Pix +R$ 340",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Tela Bloqueio",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo mobile escuro"
      },
      {
        "id": "l1",
        "label": "L1 · Push 01 (0.25s)",
        "kind": "subject",
        "startSec": 0.25,
        "endSec": 5,
        "detail": "Novo pedido"
      },
      {
        "id": "l2",
        "label": "L2 · Push 02 (1.00s)",
        "kind": "subject",
        "startSec": 1,
        "endSec": 5,
        "detail": "Pix R$ 197,00"
      },
      {
        "id": "l3",
        "label": "L3 · Push 03 (1.75s)",
        "kind": "subject",
        "startSec": 1.75,
        "endSec": 5,
        "detail": "Pix R$ 340,00"
      }
    ],
    "htmlTemplate": "<div class=\"b40-root\"><div class=\"b40-time\">09:42</div><div class=\"b40-stack\"><div class=\"n n1\"><span class=\"i\">🔔</span><div><b>Novo pedido aprovado</b><small>há 1 min</small></div></div><div class=\"n n2\"><span class=\"i g\">R$</span><div><b>Pix recebido · +R$ 197,00</b><small>agora</small></div></div><div class=\"n n3\"><span class=\"i g\">✓</span><div><b>Pix recebido · +R$ 340,00</b><small>agora</small></div></div></div></div>",
    "cssTemplate": ".b40-root{width:360px;height:640px;background:radial-gradient(circle at 50% 20%,#1E293B,#020617 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:24px}.b40-time{font-size:46px;font-weight:900;color:#F8FAFC;letter-spacing:-0.03em}.b40-stack{width:312px;display:flex;flex-direction:column;gap:12px}.b40-stack .n{display:flex;align-items:center;gap:12px;padding:15px 16px;border-radius:20px;background:rgba(15,23,42,0.92);border:1.5px solid rgba(56,189,248,0.4);backdrop-filter:blur(12px);box-shadow:0 16px 32px rgba(0,0,0,0.5)}.b40-stack .i{width:36px;height:36px;border-radius:11px;background:#1E293B;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;color:#fff;flex-shrink:0}.b40-stack .i.g{background:#10B981;color:#022C22}.b40-stack b{display:block;font-size:13px;font-weight:800;color:#fff}.b40-stack small{display:block;font-size:10px;color:#94A3B8;margin-top:2px}",
    "gsapTimeline": "tl.from('.b40-stack .n1',{y:-26,scale:0.92,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.25);tl.from('.b40-stack .n2',{y:-26,scale:0.92,opacity:0,duration:0.36,ease:'back.out(1.6)'},1.00);tl.from('.b40-stack .n3',{y:-26,scale:0.92,opacity:0,duration:0.36,ease:'back.out(1.6)'},1.75);",
    "source": "builtin"
  },
  {
    "id": "chat-bubble-dialogue",
    "name": "Conversa Chat / DM Animada",
    "category": "Na tela",
    "description": "Interface de mensagem direta com pergunta do cliente à esquerda e duas respostas rápidas à direita sincronizadas.",
    "whenToUse": "Simular conversa no WhatsApp/Direct, quebra de objeção ou atendimento rápido.",
    "durationSec": 5,
    "energyLevel": "low",
    "camera": {
      "movement": "subtle-parallax"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:chat-bg",
        "L1:bubble-in",
        "L2:bubble-out-1",
        "L3:bubble-out-2"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.25,
          "sfxRole": "notification",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg",
          "label": "Mensagem Cliente",
          "vol": 0.36
        },
        {
          "offsetSec": 1.05,
          "sfxRole": "notification",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg",
          "label": "Resposta 01",
          "vol": 0.38
        },
        {
          "offsetSec": 1.75,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Link Enviado ✓✓",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Fundo Chat",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Header + conversa"
      },
      {
        "id": "l1",
        "label": "L1 · Balão Cliente",
        "kind": "subject",
        "startSec": 0.25,
        "endSec": 5,
        "detail": "Alinhado à esquerda"
      },
      {
        "id": "l2",
        "label": "L2 · Resposta Azul",
        "kind": "typography",
        "startSec": 1.05,
        "endSec": 5,
        "detail": "Alinhado à direita"
      },
      {
        "id": "l3",
        "label": "L3 · Confirmação ✓✓",
        "kind": "typography",
        "startSec": 1.75,
        "endSec": 5,
        "detail": "Fechamento rápido"
      }
    ],
    "htmlTemplate": "<div class=\"b41-root\"><div class=\"b41-phone\"><div class=\"head\"><span class=\"dot\"></span><b>Atendimento Online</b></div><div class=\"msg in\">Tem pronta entrega pra hoje?</div><div class=\"msg out o1\">Sim! Separamos em 15 min 🚀</div><div class=\"msg out o2\">Pedido enviado ✓✓</div></div></div>",
    "cssTemplate": ".b41-root{width:360px;height:640px;background:radial-gradient(circle,#0F172A,#020617 78%);display:flex;align-items:center;justify-content:center;padding:24px}.b41-phone{width:312px;padding:20px;border-radius:26px;background:#0B1120;border:1.5px solid #1E293B;display:flex;flex-direction:column;gap:14px;box-shadow:0 26px 52px rgba(0,0,0,0.65)}.b41-phone .head{display:flex;align-items:center;gap:8px;padding-bottom:12px;border-bottom:1px solid #1E293B;font-size:12px;font-weight:800;color:#CBD5E1}.b41-phone .dot{width:9px;height:9px;border-radius:50%;background:#10B981}.b41-phone .msg{padding:13px 16px;border-radius:18px;font-size:13px;font-weight:700;max-width:84%;line-height:1.35}.b41-phone .in{align-self:flex-start;background:#1E293B;color:#F8FAFC;border-bottom-left-radius:4px}.b41-phone .out{align-self:flex-end;background:linear-gradient(135deg,#1C75BC,#2563EB);color:#fff;border-bottom-right-radius:4px}",
    "gsapTimeline": "tl.from('.b41-phone .in',{scale:0.85,y:16,opacity:0,duration:0.34,ease:'back.out(1.6)'},0.25);tl.from('.b41-phone .o1',{scale:0.85,y:16,opacity:0,duration:0.34,ease:'back.out(1.6)'},1.05);tl.from('.b41-phone .o2',{scale:0.85,y:16,opacity:0,duration:0.34,ease:'back.out(1.6)'},1.75);",
    "source": "builtin"
  },
  {
    "id": "map-route-pin",
    "name": "Mapa + Rota Traçada (A → B)",
    "category": "Movimento",
    "description": "Card de mapa estilizado 360×640 com pino de origem, curva SVG desenhada suavemente e pino de destino sem sobreposição.",
    "whenToUse": "Ilustrar entrega rápida, logística nacional, jornada do ponto A ao ponto B.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "pan"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:map-grid",
        "L1:origin-pin",
        "L2:svg-route",
        "L3:dest-pin"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.2,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg",
          "label": "Pino Origem",
          "vol": 0.36
        },
        {
          "offsetSec": 0.5,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg",
          "label": "Traça Rota",
          "vol": 0.36
        },
        {
          "offsetSec": 1.55,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Chegada Destino",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Grade Cartográfica",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Mapa escuro"
      },
      {
        "id": "l1",
        "label": "L1 · Pino Origem (Base)",
        "kind": "subject",
        "startSec": 0.2,
        "endSec": 5,
        "detail": "Ponto A"
      },
      {
        "id": "l2",
        "label": "L2 · Rota Curva SVG",
        "kind": "lighting",
        "startSec": 0.5,
        "endSec": 1.55,
        "detail": "Draw 0→100%"
      },
      {
        "id": "l3",
        "label": "L3 · Pino Destino (Topo)",
        "kind": "typography",
        "startSec": 1.55,
        "endSec": 5,
        "detail": "Ponto B entregue"
      }
    ],
    "htmlTemplate": "<div class=\"b42-root\"><div class=\"b42-map\"><div class=\"pin b\">🚀 Destino Final</div><svg viewBox=\"0 0 260 180\"><path class=\"rt\" d=\"M 36 156 C 50 60, 190 120, 224 28\" fill=\"none\" stroke=\"#10B981\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg><div class=\"pin a\">📍 Ponto A</div></div></div>",
    "cssTemplate": ".b42-root{width:360px;height:640px;background:radial-gradient(circle,#0B192C,#020617 78%);display:flex;align-items:center;justify-content:center;padding:24px}.b42-map{position:relative;width:312px;height:320px;border-radius:26px;background-color:#0B1324;background-image:linear-gradient(rgba(56,189,248,0.08) 1px,transparent 1px),linear-gradient(90deg,rgba(56,189,248,0.08) 1px,transparent 1px);background-size:24px 24px;border:1.5px solid rgba(56,189,248,0.4);padding:20px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 24px 48px rgba(0,0,0,0.65)}.b42-map svg{width:100%;height:180px;overflow:visible}.b42-map .rt{stroke-dasharray:290;stroke-dashoffset:290}.b42-map .pin{padding:8px 16px;border-radius:999px;font-size:12px;font-weight:900;box-shadow:0 10px 20px rgba(0,0,0,0.5)}.b42-map .pin.a{align-self:flex-start;background:#1C75BC;color:#fff}.b42-map .pin.b{align-self:flex-end;background:#10B981;color:#022C22}",
    "gsapTimeline": "tl.from('.b42-map .pin.a',{scale:0,opacity:0,duration:0.34,ease:'back.out(1.7)'},0.20);tl.to('.b42-map .rt',{strokeDashoffset:0,duration:1.05,ease:'power2.inOut'},0.50);tl.from('.b42-map .pin.b',{scale:0,opacity:0,duration:0.36,ease:'back.out(1.8)'},1.55);",
    "source": "builtin"
  },
  {
    "id": "search-bar-typing",
    "name": "Barra de Busca + Chips",
    "category": "Na tela",
    "description": "Barra de busca com digitação real caractere por caractere acompanhada de áudio de teclado e 3 chips de sugestão.",
    "whenToUse": "Quando a narração falar em pesquisar no Google, procurar fornecedor ou buscar solução.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:search-bar",
        "L2:typing-text",
        "L3:result-chips"
      ]
    },
    "audio": {
      "suggestedSfx": "typing",
      "sfxCues": [
        {
          "offsetSec": 0.15,
          "sfxRole": "money",
          "sfxAssetId": "assets_audio_sfx_money_mixkit_1993_coins_chime_ogg",
          "label": "Abre Busca",
          "vol": 0.34
        },
        {
          "offsetSec": 0.45,
          "sfxRole": "typing",
          "sfxAssetId": "assets_audio_sfx_typing_mixkit_1392_fast_laptop_typing_ogg",
          "label": "Digita Pesquisa",
          "vol": 0.38
        },
        {
          "offsetSec": 1.65,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Resultados Prontos",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Dark",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Fundo limpo"
      },
      {
        "id": "l1",
        "label": "L1 · Barra de Busca",
        "kind": "subject",
        "startSec": 0.15,
        "endSec": 5,
        "detail": "312px arredondada"
      },
      {
        "id": "l2",
        "label": "L2 · Digitação Texto",
        "kind": "typography",
        "startSec": 0.45,
        "endSec": 1.55,
        "detail": "Steps(19) realista"
      },
      {
        "id": "l3",
        "label": "L3 · Chips Resultado",
        "kind": "overlay",
        "startSec": 1.65,
        "endSec": 5,
        "detail": "3 sugestões abaixo"
      }
    ],
    "htmlTemplate": "<div class=\"b43-root\"><div class=\"b43-bar\"><span>🔍</span><div class=\"msk\"><b>Como escalar vendas</b></div><i class=\"cur\"></i></div><div class=\"b43-chips\"><span class=\"ch on\">★ Método 9:16</span><span class=\"ch\">⚡ Automação</span><span class=\"ch\">📈 Escala</span></div></div>",
    "cssTemplate": ".b43-root{width:360px;height:640px;background:radial-gradient(circle,#0F172A,#020617 78%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px}.b43-bar{width:312px;padding:16px 18px;border-radius:999px;background:#0E1629;border:2px solid #38BDF8;display:flex;align-items:center;gap:10px;box-shadow:0 18px 38px rgba(0,0,0,0.55)}.b43-bar .msk{overflow:hidden;white-space:nowrap;width:0}.b43-bar b{font-size:15px;font-weight:800;color:#fff}.b43-bar .cur{width:2.5px;height:18px;background:#38BDF8;display:block}.b43-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;width:312px}.b43-chips .ch{padding:9px 15px;border-radius:999px;background:#1E293B;border:1px solid #334155;font-size:12px;font-weight:800;color:#CBD5E1}.b43-chips .ch.on{background:rgba(56,189,248,0.18);border-color:#38BDF8;color:#fff}",
    "gsapTimeline": "tl.from('.b43-bar',{scale:0.88,opacity:0,duration:0.32,ease:'back.out(1.5)'},0.15);tl.to('.b43-bar .msk',{width:'175px',duration:1.10,ease:'steps(19)'},0.45);tl.to('.b43-bar .cur',{opacity:0,repeat:6,yoyo:true,duration:0.28},0.45);tl.from('.b43-chips .ch',{y:16,opacity:0,stagger:0.12,duration:0.32,ease:'back.out(1.6)'},1.65);",
    "source": "builtin"
  },
  {
    "id": "metric-ring-burst",
    "name": "Anel de Progresso Circular",
    "category": "Dados & Métricas",
    "description": "Anel medidor SVG de alta precisão preenchendo até 100% com confirmação sonora no fechamento do ciclo.",
    "whenToUse": "Destacar taxa de aprovação, 100% de aproveitamento, garantia ou conclusão.",
    "durationSec": 5,
    "energyLevel": "medium",
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "ambient-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:ring-track",
        "L2:emerald-arc",
        "L3:metric-label"
      ]
    },
    "audio": {
      "suggestedSfx": "confirm",
      "sfxCues": [
        {
          "offsetSec": 0.2,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1104_page_turn_ogg",
          "label": "Giro Medidor",
          "vol": 0.34
        },
        {
          "offsetSec": 1.35,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "100% Atingido",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Studio Escuro",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Glow esmeralda"
      },
      {
        "id": "l1",
        "label": "L1 · Arco SVG",
        "kind": "subject",
        "startSec": 0.2,
        "endSec": 1.35,
        "detail": "Preenche 0 → 100%"
      },
      {
        "id": "l2",
        "label": "L2 · Selo 100%",
        "kind": "typography",
        "startSec": 1.35,
        "endSec": 5,
        "detail": "Pulse de conclusão"
      }
    ],
    "htmlTemplate": "<div class=\"b44-root\"><div class=\"b44-ring\"><svg viewBox=\"0 0 220 220\"><circle cx=\"110\" cy=\"110\" r=\"88\" fill=\"none\" stroke=\"rgba(255,255,255,0.1)\" stroke-width=\"16\"/><circle class=\"arc\" cx=\"110\" cy=\"110\" r=\"88\" fill=\"none\" stroke=\"#10B981\" stroke-width=\"16\" stroke-linecap=\"round\" transform=\"rotate(-90 110 110)\"/></svg><div class=\"val\"><strong>100%</strong><small>SINCRONIZADO</small></div></div><div class=\"b44-sub\">✓ Meta concluída com sucesso</div></div>",
    "cssTemplate": ".b44-root{width:360px;height:640px;background:radial-gradient(circle,#064E3B,#020617 76%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px}.b44-ring{position:relative;width:236px;height:236px;display:flex;align-items:center;justify-content:center}.b44-ring svg{position:absolute;inset:0;width:100%;height:100%}.b44-ring .arc{stroke-dasharray:553;stroke-dashoffset:553;filter:drop-shadow(0 0 12px rgba(16,185,129,0.55))}.b44-ring .val{text-align:center}.b44-ring strong{display:block;font-size:44px;font-weight:900;color:#fff;line-height:1}.b44-ring small{display:block;font-size:10px;font-weight:800;letter-spacing:0.16em;color:#6EE7B7;margin-top:6px}.b44-sub{padding:10px 20px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid #10B981;color:#A7F3D0;font-size:12px;font-weight:800}",
    "gsapTimeline": "tl.from('.b44-ring',{scale:0.8,opacity:0,duration:0.35,ease:'back.out(1.5)'},0.12);tl.to('.b44-ring .arc',{strokeDashoffset:0,duration:1.15,ease:'power3.inOut'},0.20);tl.to('.b44-ring strong',{scale:1.12,duration:0.18,yoyo:true,repeat:1},1.35);tl.from('.b44-sub',{y:16,opacity:0,duration:0.34,ease:'back.out(1.6)'},1.35);",
    "source": "builtin"
  },
  {
    "id": "countdown-urgency",
    "name": "Contador de Urgência / Prazo",
    "category": "Dados & Métricas",
    "description": "Card cronômetro de urgência com barra regressiva drenando em tempo real e alerta luminoso.",
    "whenToUse": "Gatilhos de escassez, últimas vagas, oferta 24h ou prazo encerrando.",
    "durationSec": 5,
    "energyLevel": "high",
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "rim-neon"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:dark-bg",
        "L1:timer-card",
        "L2:drain-bar"
      ]
    },
    "audio": {
      "suggestedSfx": "notification",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg",
          "label": "Alerta Prazo",
          "vol": 0.42
        },
        {
          "offsetSec": 1.2,
          "sfxRole": "click",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg",
          "label": "Tick Regressivo",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Fundo Alerta",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 5,
        "detail": "Radial azul/âmbar"
      },
      {
        "id": "l1",
        "label": "L1 · Card Cronômetro",
        "kind": "subject",
        "startSec": 0.16,
        "endSec": 5,
        "detail": "24H RESTANTES"
      },
      {
        "id": "l2",
        "label": "L2 · Barra Regressiva",
        "kind": "lighting",
        "startSec": 0.45,
        "endSec": 4.5,
        "detail": "100% → 12%"
      }
    ],
    "htmlTemplate": "<div class=\"b45-root\"><div class=\"b45-box\"><span class=\"tag\">⏱ PRAZO LIMITADO</span><div class=\"num\">24:00</div><small>ÚLTIMAS HORAS DISPONÍVEIS</small><div class=\"bar\"><div class=\"fill\"></div></div></div></div>",
    "cssTemplate": ".b45-root{width:360px;height:640px;background:radial-gradient(circle,#1E1B4B,#020617 78%);display:flex;align-items:center;justify-content:center;padding:24px}.b45-box{width:304px;padding:32px 24px;border-radius:26px;background:#0F172A;border:2px solid #F59E0B;text-align:center;box-shadow:0 26px 52px rgba(0,0,0,0.7),0 0 32px rgba(245,158,11,0.22)}.b45-box .tag{display:inline-block;padding:5px 14px;border-radius:999px;background:#F59E0B;color:#090D16;font-size:10px;font-weight:900;letter-spacing:0.14em}.b45-box .num{font-size:58px;font-weight:900;color:#fff;margin:16px 0 8px;font-family:'JetBrains Mono',monospace}.b45-box small{display:block;font-size:10px;font-weight:800;letter-spacing:0.14em;color:#FCD34D;margin-bottom:18px}.b45-box .bar{height:10px;border-radius:999px;background:#1E293B;overflow:hidden}.b45-box .fill{width:100%;height:100%;background:linear-gradient(90deg,#EF4444,#F59E0B)}",
    "gsapTimeline": "tl.from('.b45-box',{scale:0.84,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.16);tl.to('.b45-box .fill',{width:'14%',duration:4.0,ease:'none'},0.45);",
    "source": "builtin"
  }
];
