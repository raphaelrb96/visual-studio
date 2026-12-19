import { OPUS_NATIVE_EFFECTS } from './opus-native-effects';

export interface BuiltinSfxCue {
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

export const BUILTIN_EFFECTS: BuiltinEffectDef[] = [
  {
    "id": "orbit",
    "name": "/orbit — Órbita 3D com Foto Central",
    "category": "3D & Ecossistema",
    "description": "Núcleo fotográfico central em 360×640 cercado por anéis duplos e 4 satélites em órbita sincronizados com pop.",
    "whenToUse": "Apresentar ecossistema completo, plataforma integrada ou 4 pilares orbitando um visual central.",
    "durationSec": 5.6,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "1:1",
        "kind": "photo",
        "label": "Foto Central"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Orbital"
      }
    ],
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
        "L0:bg-photo",
        "L1:orbit-rings",
        "L2:photo-core",
        "L3:satellites-4x"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.13,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Núcleo + Anéis",
          "vol": 0.36
        },
        {
          "offsetSec": 0.62,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Satélite 01",
          "vol": 0.36
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Satélite 02",
          "vol": 0.36
        },
        {
          "offsetSec": 1.29,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Satélite 03",
          "vol": 0.36
        },
        {
          "offsetSec": 1.62,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Satélite 04",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Anéis + Foto Núcleo",
        "kind": "subject",
        "startSec": 0.13,
        "endSec": 5.6,
        "detail": "Slot hero 1:1"
      },
      {
        "id": "l2",
        "label": "L2 · 4 Satélites Órbita",
        "kind": "typography",
        "startSec": 0.62,
        "endSec": 5.6,
        "detail": "Stagger 0.30s exato"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b19-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b19-stage\"><div class=\"ring r1\"></div><div class=\"ring r2\"></div><div class=\"fx-card b19-core\"><div class=\"fx-media-box b19-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2002%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><strong>SISTEMA</strong></div><div class=\"fx-pill sat s1\">⚡ PIX</div><div class=\"fx-pill sat s2\">📱 APP</div><div class=\"fx-pill sat s3\">🤖 IA</div><div class=\"fx-pill sat s4\">✓ 100%</div></div></div>",
    "cssTemplate": ".b19-stage{position:relative;z-index:3;width:316px;height:410px;display:flex;align-items:center;justify-content:center}.b19-stage .ring{position:absolute;border-radius:50%;pointer-events:none}.b19-stage .r1{width:292px;height:292px;border:1.5px dashed var(--st-border)}.b19-stage .r2{width:206px;height:206px;border:1.5px solid var(--st-accent);opacity:0.45}.b19-core{position:relative;z-index:3;width:136px;padding:7px;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}.b19-pic{width:120px;height:102px}.b19-core strong{font-size:13px;font-weight:900;letter-spacing:0.06em}.b19-stage .sat{position:absolute;z-index:4;padding:7px 14px;font-size:11px}.b19-stage .s1{top:14px;left:114px}.b19-stage .s2{right:4px;top:186px}.b19-stage .s3{bottom:14px;left:114px}.b19-stage .s4{left:4px;top:186px}",
    "gsapTimeline": "var __sub=gsap.timeline();__sub.from('.b19-stage .ring',{scale:0.3,opacity:0,stagger:0.06,duration:0.42,ease:'power2.out'},0.12);__sub.from('.b19-core',{scale:0.4,opacity:0,duration:0.42,ease:'back.out(1.7)'},0.12);__sub.to('.b19-stage .r1',{rotation:180,duration:4.8,ease:'none'},0.12);__sub.to('.b19-stage .r2',{rotation:-150,duration:4.8,ease:'none'},0.12);__sub.from('.b19-stage .s1',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},0.55);__sub.from('.b19-stage .s2',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},0.85);__sub.from('.b19-stage .s3',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},1.15);__sub.from('.b19-stage .s4',{scale:0,opacity:0,duration:0.32,ease:'back.out(1.8)'},1.45);__sub.timeScale(0.8929);tl.add(__sub,0);tl.to('.fx-bg-media',{scale:1.06,duration:5.6,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "spotlight",
    "name": "/spotlight — Holofote sobre Foto & Palavra",
    "category": "Tipografia & Destaque",
    "description": "Feixe cônico teatral ilumina uma moldura fotográfica hero e a palavra-chave principal abaixo.",
    "whenToUse": "Enfatizar promessa principal, produto em destaque ou número decisivo com clima de palco.",
    "durationSec": 3.8,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Iluminada"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Palco"
      }
    ],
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
        "L0:bg-photo",
        "L1:spotlight-beam",
        "L2:hero-photo",
        "L3:hero-word"
      ]
    },
    "audio": {
      "suggestedSfx": "confirm",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Feixe de Luz",
          "vol": 0.36
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Foto + Palavra",
          "vol": 0.44
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Cone de Holofote",
        "kind": "lighting",
        "startSec": 0.14,
        "endSec": 3.8,
        "detail": "Feixe cônico superior"
      },
      {
        "id": "l2",
        "label": "L2 · Foto Hero + Título",
        "kind": "subject",
        "startSec": 0.55,
        "endSec": 3.8,
        "detail": "Slot hero iluminado"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b20-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b20-beam\"></div><div class=\"b20-content\"><span class=\"fx-pill b20-k\">★ FOCO TOTAL</span><div class=\"fx-media-box b20-pic\"><span class=\"fx-media-tag\" data-draft-only=\"1\">DESTAQUE</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><strong class=\"fx-title b20-word\">RESULTADO</strong><small class=\"fx-muted\">Clareza máxima no ponto-chave</small></div></div>",
    "cssTemplate": ".b20-beam{position:absolute;top:-30px;width:320px;height:480px;background:linear-gradient(180deg,var(--st-accent),transparent 85%);opacity:0.28;clip-path:polygon(38% 0%,62% 0%,100% 100%,0% 100%);filter:blur(10px);z-index:2;pointer-events:none}.b20-content{position:relative;z-index:4;width:312px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}.b20-k{padding:6px 14px;font-size:10px;letter-spacing:0.18em}.b20-pic{width:100%;height:190px}.b20-word{display:block;font-size:38px;font-weight:900;line-height:1.05}.b20-content small{font-size:12px;font-weight:700}",
    "gsapTimeline": "tl.from('.b20-beam',{opacity:0,scaleY:0.3,transformOrigin:'top center',duration:0.45,ease:'power3.out'},0.14);tl.from('.b20-k',{y:-14,opacity:0,duration:0.3},0.28);tl.from('.b20-pic',{scale:0.86,y:20,opacity:0,duration:0.42,ease:'back.out(1.6)'},0.48);tl.from('.b20-word',{y:24,scale:0.82,opacity:0,duration:0.44,ease:'back.out(1.7)'},0.62);tl.from('.b20-content small',{opacity:0,y:10,duration:0.32},0.85);tl.to('.fx-bg-media',{scale:1.06,duration:3.8,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "backdrop-word",
    "name": "/backdrop-word — Palavra Gigante Atrás da Foto",
    "category": "Atrás de você",
    "description": "Tipografia monumental translúcida atrás de um card fotográfico frontal em parallax Z-depth sandwich.",
    "whenToUse": "Criar profundidade editorial (texto gigante atrás + foto nítida na frente).",
    "durationSec": 4,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Foto Frontal Z2"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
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
        "L0:bg-photo",
        "L1:giant-word-z1",
        "L2:front-photo-card"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.12,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Palavra Gigante Z1",
          "vol": 0.36
        },
        {
          "offsetSec": 0.62,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Card Foto Z2",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Palavra Gigante Z1",
        "kind": "typography",
        "startSec": 0.12,
        "endSec": 4,
        "detail": "Parallax horizontal"
      },
      {
        "id": "l2",
        "label": "L2 · Card Foto Frontal Z2",
        "kind": "subject",
        "startSec": 0.62,
        "endSec": 4,
        "detail": "Slot hero em destaque"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b21-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b21-giant\">ESCALA</div><div class=\"fx-card b21-card\"><div class=\"fx-media-box b21-pic\"><span class=\"fx-media-tag\" data-draft-only=\"1\">Z-DEPTH</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><small>CAMADA FRONTAL · Z2</small><strong>Profundidade Real</strong><p>Texto gigante atrás + imagem nítida na frente</p></div></div>",
    "cssTemplate": ".b21-giant{position:absolute;top:116px;z-index:2;font-size:80px;font-weight:900;letter-spacing:-0.05em;color:var(--st-accent);opacity:0.22;user-select:none;white-space:nowrap;font-family:var(--st-font-display)}.b21-card{margin-top:64px;width:304px;padding:14px;text-align:center;display:flex;flex-direction:column;gap:8px}.b21-pic{width:100%;height:186px}.b21-card small{font-size:9.5px;font-weight:900;letter-spacing:0.16em}.b21-card strong{font-size:22px;font-weight:900}.b21-card p{margin:0;font-size:11.5px;opacity:0.8}",
    "gsapTimeline": "tl.from('.b21-giant',{scale:1.3,opacity:0,duration:0.52,ease:'power3.out'},0.12);tl.from('.b21-card',{y:44,scale:0.9,opacity:0,duration:0.44,ease:'back.out(1.6)'},0.62);tl.to('.b21-giant',{x:-18,duration:3.8,ease:'sine.inOut'},0.7);tl.to('.b21-card',{x:8,duration:3.8,ease:'sine.inOut'},0.7);tl.to('.fx-bg-media',{scale:1.06,duration:4,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "lineup",
    "name": "/lineup — Fila de 3 Fotos em Perspectiva",
    "category": "Movimento",
    "description": "Três cards verticais fotográficos entram em cascata com o pilar central elevado em destaque.",
    "whenToUse": "Comparar 3 planos, 3 produtos, 3 pilares ou 3 etapas visuais lado a lado.",
    "durationSec": 4.2,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "card-1",
        "aspectRatio": "3:4",
        "kind": "photo",
        "label": "Pilar 01"
      },
      {
        "slot": "hero",
        "aspectRatio": "3:4",
        "kind": "photo",
        "label": "Pilar 02 Destaque"
      },
      {
        "slot": "card-3",
        "aspectRatio": "3:4",
        "kind": "photo",
        "label": "Pilar 03"
      }
    ],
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
        "L0:bg-photo",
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
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Pilar 01",
          "vol": 0.36
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Pilar 02 Destaque",
          "vol": 0.4
        },
        {
          "offsetSec": 0.88,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Pilar 03",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Pilar Foto 01",
        "kind": "subject",
        "startSec": 0.22,
        "endSec": 4.2,
        "detail": "Slot card-1"
      },
      {
        "id": "l2",
        "label": "L2 · Pilar Hero 02",
        "kind": "subject",
        "startSec": 0.55,
        "endSec": 4.2,
        "detail": "Slot hero central"
      },
      {
        "id": "l3",
        "label": "L3 · Pilar Foto 03",
        "kind": "subject",
        "startSec": 0.88,
        "endSec": 4.2,
        "detail": "Slot card-3"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b22-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b22-wrap\"><span class=\"fx-pill b22-head\">COMPARATIVO 3 PILARES</span><div class=\"b22-row\"><div class=\"fx-card b22-c c1\"><div class=\"fx-media-box b22-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-1\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2001%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>01 · BASE</b></div><div class=\"fx-card b22-c c2\"><div class=\"fx-media-box b22-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20240%20320%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%233F3F46%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2250%25%22%20cy%3D%2232%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2334D399%22%20stop-opacity%3D%220.38%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.10)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22106%22%20x2%3D%22240%22%20y2%3D%22106%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22213%22%20x2%3D%22240%22%20y2%3D%22213%22%2F%3E%20%3Cline%20x1%3D%2280%22%20y1%3D%220%22%20x2%3D%2280%22%20y2%3D%22320%22%2F%3E%20%3Cline%20x1%3D%22160%22%20y1%3D%220%22%20x2%3D%22160%22%20y2%3D%22320%22%2F%3E%20%3C%2Fg%3E%20%3Ccircle%20cx%3D%22120%22%20cy%3D%22112%22%20r%3D%2234%22%20fill%3D%22rgba(255%2C255%2C255%2C0.16)%22%2F%3E%20%3Cpath%20d%3D%22M56%20266%20C56%20204%2082%20174%20120%20174%20C158%20174%20184%20204%20184%20266%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M16%2030%20V16%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%2016%20H224%20V30%22%2F%3E%20%3Cpath%20d%3D%22M16%20290%20V304%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%20304%20H224%20V290%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2248%22%20y%3D%22144%22%20width%3D%22144%22%20height%3D%2234%22%20rx%3D%2217%22%20fill%3D%22rgba(9%2C9%2C11%2C0.75)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22120%22%20y%3D%22165%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20HERO%20%C2%B7%203%3A4%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><span class=\"fx-pill b22-hi\">★ PRO</span><b>02 · IDEAL</b></div><div class=\"fx-card b22-c c3\"><div class=\"fx-media-box b22-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-3\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2003%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>03 · PLUS</b></div></div></div></div>",
    "cssTemplate": ".b22-wrap{position:relative;z-index:3;width:322px;display:flex;flex-direction:column;align-items:center;gap:18px}.b22-head{padding:5px 14px;font-size:10px;letter-spacing:0.14em}.b22-row{width:100%;display:grid;grid-template-columns:1fr 1.18fr 1fr;gap:8px;align-items:center}.b22-c{padding:7px;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}.b22-c.c2{transform:translateY(-10px);border-width:2px!important;border-color:var(--st-accent)!important}.b22-pic{width:100%;height:146px}.b22-c.c2 .b22-pic{height:178px}.b22-hi{padding:2px 9px;font-size:8.5px}.b22-c b{font-size:10.5px;font-weight:900}",
    "gsapTimeline": "tl.from('.b22-c.c1',{x:-40,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.22);tl.from('.b22-c.c2',{y:34,scale:0.86,opacity:0,duration:0.42,ease:'back.out(1.7)'},0.55);tl.from('.b22-c.c3',{x:40,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.88);tl.to('.fx-bg-media',{scale:1.06,duration:4.2,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "led-sign",
    "name": "/led-sign — Letreiro Neon + Foto Noturna",
    "category": "Na tela",
    "description": "Placa luminosa estilo letreiro neon sobre fotografia real com cintilação controlada e texto em destaque.",
    "whenToUse": "Avisos chamativos, ofertas ao vivo, abertura estilo vitrine urbana ou destaque noturno.",
    "durationSec": 3,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Cenário"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Urbano"
      }
    ],
    "camera": {
      "movement": "subtle-push"
    },
    "lighting": {
      "style": "neon-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:photo-frame",
        "L2:led-banner"
      ]
    },
    "audio": {
      "suggestedSfx": "ding",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Painel Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "ding",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Neon Acende",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Cenário",
        "kind": "subject",
        "startSec": 0.16,
        "endSec": 3,
        "detail": "Slot hero 16:9"
      },
      {
        "id": "l2",
        "label": "L2 · Letreiro LED",
        "kind": "typography",
        "startSec": 0.55,
        "endSec": 3,
        "detail": "Acendimento flicker"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b23-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b23-sign\"><div class=\"fx-media-box b23-pic\"><span class=\"fx-media-tag\">● AO VIVO</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"b23-led\"><small>DESTAQUE ATIVO</small><strong>NOVIDADE NO AR</strong></div></div></div>",
    "cssTemplate": ".b23-sign{width:316px;padding:14px;display:flex;flex-direction:column;gap:14px}.b23-pic{width:100%;height:186px}.b23-led{padding:16px 12px;border-radius:14px;border:2px solid var(--st-accent);text-align:center;box-shadow:0 0 24px rgba(56,189,248,0.28);background:var(--st-surface-alt)}.b23-led small{display:block;font-size:9.5px;font-weight:900;letter-spacing:0.2em;color:var(--st-accent)!important;opacity:1!important}.b23-led strong{display:block;font-size:26px;font-weight:900;margin-top:4px}",
    "gsapTimeline": "tl.from('.b23-sign',{scale:0.9,opacity:0,duration:0.38,ease:'back.out(1.5)'},0.16);tl.from('.b23-led',{opacity:0,duration:0.08},0.55).to('.b23-led',{opacity:0.35,duration:0.06},0.64).to('.b23-led',{opacity:1,duration:0.14},0.71);tl.to('.fx-bg-media',{scale:1.06,duration:3,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "huge-strike",
    "name": "/huge-strike — Riscar Erro + Novo Caminho",
    "category": "Visual",
    "description": "Mostra o jeito antigo riscado em vermelho e revela abaixo o card fotográfico da solução certa.",
    "whenToUse": "Quebrar mitos, rejeitar o método antigo e apresentar imediatamente a solução correta.",
    "durationSec": 3.4,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Solução Certa"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
    "camera": {
      "movement": "punch-zoom"
    },
    "lighting": {
      "style": "dramatic-rim"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:old-way-strike",
        "L2:new-photo-solution"
      ]
    },
    "audio": {
      "suggestedSfx": "impact",
      "sfxCues": [
        {
          "offsetSec": 0.45,
          "sfxRole": "impact",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_kenney-impact-impactpunch-heavy-000_ogg",
          "label": "Risco Vermelho",
          "vol": 0.44
        },
        {
          "offsetSec": 1.05,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Solução Nova",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Mito Riscado",
        "kind": "typography",
        "startSec": 0.12,
        "endSec": 3.4,
        "detail": "Strike vermelho 0.45s"
      },
      {
        "id": "l2",
        "label": "L2 · Card Foto Solução",
        "kind": "subject",
        "startSec": 1.05,
        "endSec": 3.4,
        "detail": "Slot hero 16:9"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b24-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b24-wrap\"><div class=\"fx-card b24-old\"><span>JEITO ANTIGO</span><div class=\"b24-line\"></div></div><div class=\"fx-card b24-new\"><div class=\"fx-media-box b24-pic\"><span class=\"fx-media-tag\">JEITO CERTO</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><strong>MÉTODO MODERNO</strong></div></div></div>",
    "cssTemplate": ".b24-wrap{position:relative;z-index:3;width:314px;display:flex;flex-direction:column;gap:16px}.b24-old{position:relative;padding:18px;text-align:center}.b24-old span{font-size:24px;font-weight:900;opacity:0.78}.b24-line{position:absolute;left:16px;right:16px;top:50%;height:5px;border-radius:99px;background:#EF4444;transform:scaleX(0) rotate(-3deg);transform-origin:left}.b24-new{padding:12px;display:flex;flex-direction:column;gap:10px;text-align:center}.b24-pic{width:100%;height:178px}.b24-new strong{font-size:21px;font-weight:900}",
    "gsapTimeline": "tl.from('.b24-old',{y:-20,opacity:0,duration:0.32},0.12);tl.to('.b24-line',{scaleX:1,duration:0.26,ease:'power3.out'},0.45);tl.to('.b24-old',{opacity:0.48,duration:0.25},0.72);tl.from('.b24-new',{y:34,scale:0.88,opacity:0,duration:0.42,ease:'back.out(1.6)'},1.05);tl.to('.fx-bg-media',{scale:1.06,duration:3.4,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "locked-on",
    "name": "/locked-on — Mira Travada na Foto",
    "category": "Na tela",
    "description": "Mira telescópica de câmera trava exatamente sobre o sujeito fotográfico central com clique de foco.",
    "whenToUse": "Destacar alvo exato, cliente ideal, produto-estrela ou foco cirúrgico.",
    "durationSec": 3.2,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "3:4",
        "kind": "photo",
        "label": "Foto Alvo Travado"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Escuro"
      }
    ],
    "camera": {
      "movement": "zoom-punch"
    },
    "lighting": {
      "style": "rim-light"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:target-photo",
        "L2:reticle-lock",
        "L3:locked-badge"
      ]
    },
    "audio": {
      "suggestedSfx": "camera",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg",
          "label": "Busca Alvo",
          "vol": 0.34
        },
        {
          "offsetSec": 0.72,
          "sfxRole": "camera",
          "sfxAssetId": "assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg",
          "label": "Foco Travado",
          "vol": 0.44
        },
        {
          "offsetSec": 1.05,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Alvo Confirmado",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Alvo 3:4",
        "kind": "subject",
        "startSec": 0.16,
        "endSec": 3.2,
        "detail": "Slot hero"
      },
      {
        "id": "l2",
        "label": "L2 · Mira Reticle",
        "kind": "overlay",
        "startSec": 0.45,
        "endSec": 3.2,
        "detail": "Lock 0.72s"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b25-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b25-box\"><div class=\"fx-media-box b25-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20240%20320%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%233F3F46%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2250%25%22%20cy%3D%2232%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2334D399%22%20stop-opacity%3D%220.38%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.10)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22106%22%20x2%3D%22240%22%20y2%3D%22106%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22213%22%20x2%3D%22240%22%20y2%3D%22213%22%2F%3E%20%3Cline%20x1%3D%2280%22%20y1%3D%220%22%20x2%3D%2280%22%20y2%3D%22320%22%2F%3E%20%3Cline%20x1%3D%22160%22%20y1%3D%220%22%20x2%3D%22160%22%20y2%3D%22320%22%2F%3E%20%3C%2Fg%3E%20%3Ccircle%20cx%3D%22120%22%20cy%3D%22112%22%20r%3D%2234%22%20fill%3D%22rgba(255%2C255%2C255%2C0.16)%22%2F%3E%20%3Cpath%20d%3D%22M56%20266%20C56%20204%2082%20174%20120%20174%20C158%20174%20184%20204%20184%20266%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M16%2030%20V16%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%2016%20H224%20V30%22%2F%3E%20%3Cpath%20d%3D%22M16%20290%20V304%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%20304%20H224%20V290%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2248%22%20y%3D%22144%22%20width%3D%22144%22%20height%3D%2234%22%20rx%3D%2217%22%20fill%3D%22rgba(9%2C9%2C11%2C0.75)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22120%22%20y%3D%22165%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20HERO%20%C2%B7%203%3A4%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"b25-reticle\"><i></i></div></div><span class=\"fx-pill b25-tag\">◉ FOCO TRAVADO</span><strong>ALVO EXATO</strong></div></div>",
    "cssTemplate": ".b25-box{width:302px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}.b25-pic{width:100%;height:282px}.b25-reticle{position:absolute;inset:24px;border:2.5px dashed var(--st-accent);border-radius:18px;display:flex;align-items:center;justify-content:center;pointer-events:none}.b25-reticle i{width:46px;height:46px;border-radius:50%;border:2.5px solid var(--st-accent);display:block}.b25-tag{padding:5px 14px;font-size:10px;letter-spacing:0.14em}.b25-box strong{font-size:22px;font-weight:900}",
    "gsapTimeline": "tl.from('.b25-box',{scale:0.9,opacity:0,duration:0.38,ease:'power3.out'},0.16);tl.from('.b25-reticle',{scale:1.45,opacity:0,rotation:18,duration:0.38,ease:'power3.out'},0.45);tl.to('.b25-reticle',{scale:0.94,duration:0.14,yoyo:true,repeat:1},0.72);tl.from('.b25-tag',{y:12,opacity:0,duration:0.3,ease:'back.out(1.7)'},1.05);tl.to('.fx-bg-media',{scale:1.06,duration:3.2,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "rabbit-hole",
    "name": "/rabbit-hole — Túnel 3D até a Foto",
    "category": "Movimento",
    "description": "Molduras concêntricas de profundidade puxam o olhar até a fotografia central com imersão cinematográfica.",
    "whenToUse": "Introduzir um segredo, mergulho profundo no assunto ou transição envolvente.",
    "durationSec": 4,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Foto Núcleo Túnel"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Túnel"
      }
    ],
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "portal-glow"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:tunnel-frames",
        "L2:core-photo-card"
      ]
    },
    "audio": {
      "suggestedSfx": "riser",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "riser",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_riser_fs-685256-riser-sound-effect-short-wav_ogg",
          "label": "Mergulho Túnel",
          "vol": 0.36,
          "maxDurationSec": 1
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Foto Revelada",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Molduras Túnel 3x",
        "kind": "lighting",
        "startSec": 0.14,
        "endSec": 4,
        "detail": "Profundidade concêntrica"
      },
      {
        "id": "l2",
        "label": "L2 · Foto Central",
        "kind": "subject",
        "startSec": 0.55,
        "endSec": 4,
        "detail": "Slot hero 4:3"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b26-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b26-f f1\"></div><div class=\"b26-f f2\"></div><div class=\"fx-card b26-card\"><div class=\"fx-media-box b26-pic\"><span class=\"fx-media-tag\" data-draft-only=\"1\">IMERSÃO</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><small>POR DENTRO DO PROCESSO</small><strong>IMERSÃO TOTAL</strong></div></div>",
    "cssTemplate": ".b26-f{position:absolute;z-index:2;border:2px solid var(--st-accent);border-radius:var(--st-radius);pointer-events:none;opacity:0.35}.b26-f.f1{width:334px;height:470px}.b26-f.f2{width:316px;height:410px;opacity:0.55}.b26-card{width:292px;padding:12px;display:flex;flex-direction:column;gap:9px;text-align:center}.b26-pic{width:100%;height:192px}.b26-card small{font-size:9px;font-weight:900;letter-spacing:0.16em}.b26-card strong{font-size:22px;font-weight:900}",
    "gsapTimeline": "tl.from('.b26-f',{scale:0.4,opacity:0,stagger:0.12,duration:0.65,ease:'power3.out'},0.14);tl.from('.b26-card',{scale:0.5,opacity:0,duration:0.55,ease:'back.out(1.6)'},0.48);tl.to('.b26-f.f1',{scale:1.06,duration:3.5,ease:'sine.inOut'},1.0);tl.to('.fx-bg-media',{scale:1.06,duration:4,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "phone-fan",
    "name": "/phone-fan — Leque 3D de 3 Telas Reais",
    "category": "3D & UI",
    "description": "Três telas mobile com fotos distintas abrem em leque 3D (-14°, 0°, +14°) exibindo variedade visual instantânea.",
    "whenToUse": "Exibir 3 exemplos, 3 telas de app, 3 estilos ou portfólio visual em leque.",
    "durationSec": 4,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "card-1",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Tela Esquerda"
      },
      {
        "slot": "hero",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Tela Central"
      },
      {
        "slot": "card-3",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Tela Direita"
      }
    ],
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
        "L0:bg-photo",
        "L1:screen-left-right",
        "L2:screen-center",
        "L3:title-pill"
      ]
    },
    "audio": {
      "suggestedSfx": "swipe",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Tela Central",
          "vol": 0.36
        },
        {
          "offsetSec": 0.58,
          "sfxRole": "swipe",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg",
          "label": "Leque Abre 3x",
          "vol": 0.42
        },
        {
          "offsetSec": 1.08,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Título Leque",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Tela Central",
        "kind": "subject",
        "startSec": 0.16,
        "endSec": 4,
        "detail": "Slot hero"
      },
      {
        "id": "l2",
        "label": "L2 · Leque Lateral",
        "kind": "subject",
        "startSec": 0.58,
        "endSec": 4,
        "detail": "Slots card-1 & card-3"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b27-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b27-fan\"><div class=\"fx-card b27-ph p1\"><div class=\"fx-media-box b27-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-1\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2001%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div></div><div class=\"fx-card b27-ph p3\"><div class=\"fx-media-box b27-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-3\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2003%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div></div><div class=\"fx-card b27-ph p2\"><div class=\"fx-media-box b27-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20240%20320%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%233F3F46%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2250%25%22%20cy%3D%2232%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2334D399%22%20stop-opacity%3D%220.38%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.10)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22106%22%20x2%3D%22240%22%20y2%3D%22106%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22213%22%20x2%3D%22240%22%20y2%3D%22213%22%2F%3E%20%3Cline%20x1%3D%2280%22%20y1%3D%220%22%20x2%3D%2280%22%20y2%3D%22320%22%2F%3E%20%3Cline%20x1%3D%22160%22%20y1%3D%220%22%20x2%3D%22160%22%20y2%3D%22320%22%2F%3E%20%3C%2Fg%3E%20%3Ccircle%20cx%3D%22120%22%20cy%3D%22112%22%20r%3D%2234%22%20fill%3D%22rgba(255%2C255%2C255%2C0.16)%22%2F%3E%20%3Cpath%20d%3D%22M56%20266%20C56%20204%2082%20174%20120%20174%20C158%20174%20184%20204%20184%20266%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M16%2030%20V16%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%2016%20H224%20V30%22%2F%3E%20%3Cpath%20d%3D%22M16%20290%20V304%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%20304%20H224%20V290%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2248%22%20y%3D%22144%22%20width%3D%22144%22%20height%3D%2234%22%20rx%3D%2217%22%20fill%3D%22rgba(9%2C9%2C11%2C0.75)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22120%22%20y%3D%22165%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20HERO%20%C2%B7%203%3A4%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div></div></div><div class=\"fx-pill b27-title\">MÚLTIPLOS VISUAIS</div></div>",
    "cssTemplate": ".b27-root{gap:24px}.b27-fan{position:relative;z-index:3;width:316px;height:286px;display:flex;align-items:center;justify-content:center}.b27-ph{position:absolute;width:146px;height:254px;padding:6px;border-radius:22px!important}.b27-pic{width:100%;height:100%;border-radius:16px!important}.b27-ph.p2{z-index:4}.b27-ph.p1{z-index:2}.b27-ph.p3{z-index:2}.b27-title{position:relative;z-index:4;padding:9px 20px;font-size:13px;letter-spacing:0.1em}",
    "gsapTimeline": "tl.from('.b27-ph.p2',{y:40,scale:0.82,opacity:0,duration:0.4,ease:'back.out(1.6)'},0.16);tl.fromTo('.b27-ph.p1',{x:0,rotation:0,opacity:0},{x:-78,y:12,rotation:-13,opacity:1,duration:0.46,ease:'back.out(1.5)'},0.58);tl.fromTo('.b27-ph.p3',{x:0,rotation:0,opacity:0},{x:78,y:12,rotation:13,opacity:1,duration:0.46,ease:'back.out(1.5)'},0.58);tl.from('.b27-title',{y:16,opacity:0,duration:0.32,ease:'back.out(1.6)'},1.08);tl.to('.fx-bg-media',{scale:1.06,duration:4,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "swipe",
    "name": "/swipe — Carrossel de Fotos Deslizante",
    "category": "Transição",
    "description": "Card fotográfico anterior desliza para fora enquanto o novo card com foto real entra com paginação limpa.",
    "whenToUse": "Mudar de tópico, avançar carrossel antes/depois ou trocar de cena visual.",
    "durationSec": 3,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "card-1",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Antes"
      },
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Depois (Ativa)"
      }
    ],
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
        "L0:bg-photo",
        "L1:prev-photo-card",
        "L2:next-photo-card",
        "L3:dots"
      ]
    },
    "audio": {
      "suggestedSfx": "swipe",
      "sfxCues": [
        {
          "offsetSec": 0.45,
          "sfxRole": "swipe",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Swipe Lateral",
          "vol": 0.42
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Trava Card 02",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Card 01 Sai",
        "kind": "subject",
        "startSec": 0,
        "endSec": 0.85,
        "detail": "Slot card-1"
      },
      {
        "id": "l2",
        "label": "L2 · Foto Card 02 Entra",
        "kind": "subject",
        "startSec": 0.45,
        "endSec": 3,
        "detail": "Slot hero ativo"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b28-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b28-track\"><div class=\"fx-card b28-c old\"><div class=\"fx-media-box b28-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-1\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2001%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>Antes</b></div><div class=\"fx-card b28-c cur\"><div class=\"fx-media-box b28-pic\"><span class=\"fx-media-tag\">ATIVO</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><strong>Próximo Nível →</strong><p>Transição limpa com imagem real</p></div></div><div class=\"b28-dots\"><i></i><i class=\"on\"></i><i></i></div></div>",
    "cssTemplate": ".b28-root{gap:20px}.b28-track{position:relative;z-index:3;width:312px;height:282px;display:flex;align-items:center;justify-content:center}.b28-c{position:absolute;width:304px;padding:12px;text-align:center;display:flex;flex-direction:column;gap:9px}.b28-pic{width:100%;height:170px}.b28-c strong,.b28-c b{font-size:21px;font-weight:900}.b28-c p{margin:0;font-size:11.5px;opacity:0.8}.b28-dots{position:relative;z-index:3;display:flex;gap:8px}.b28-dots i{width:8px;height:8px;border-radius:999px;background:var(--st-border);display:block}.b28-dots i.on{width:26px;background:var(--st-accent)}",
    "gsapTimeline": "tl.set('.b28-c.cur',{x:340,opacity:0});tl.to('.b28-c.old',{x:-340,rotate:-6,opacity:0,duration:0.42,ease:'power3.in'},0.45);tl.to('.b28-c.cur',{x:0,opacity:1,duration:0.46,ease:'back.out(1.4)'},0.48);tl.from('.b28-dots i.on',{scaleX:0.4,duration:0.25},0.95);tl.to('.fx-bg-media',{scale:1.06,duration:3,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "tap",
    "name": "/tap — Card Visual + Clique CTA",
    "category": "Na tela",
    "description": "Card de oferta com imagem hero acima e botão CTA com compressão tátil, onda ripple e confirmação.",
    "whenToUse": "Sempre que a locução pedir para clicar, tocar, ativar ou testar agora.",
    "durationSec": 3,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Imagem Oferta/CTA"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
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
        "L0:bg-photo",
        "L1:photo-card",
        "L2:cta-tap",
        "L3:ripple-confirm"
      ]
    },
    "audio": {
      "suggestedSfx": "click",
      "sfxCues": [
        {
          "offsetSec": 0.15,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_fs788933_ogg",
          "label": "Card CTA Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.78,
          "sfxRole": "click",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_fs788933_ogg",
          "label": "Toque Tátil",
          "vol": 0.44
        },
        {
          "offsetSec": 1.05,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Ativado ✓",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto + Botão CTA",
        "kind": "subject",
        "startSec": 0.15,
        "endSec": 3,
        "detail": "Slot hero + botão"
      },
      {
        "id": "l2",
        "label": "L2 · Clique + Ripple",
        "kind": "lighting",
        "startSec": 0.78,
        "endSec": 1.45,
        "detail": "Compressão + onda"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b29-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b29-card\"><div class=\"fx-media-box b29-pic\"><span class=\"fx-media-tag\" data-draft-only=\"1\">CLIQUE</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"b29-stage\"><div class=\"ripple\"></div><div class=\"fx-cta b29-btn\"><span class=\"dot\"></span><b>Ativar Agora</b></div></div><div class=\"b29-ok\">✓ Ação confirmada com 1 toque</div></div></div>",
    "cssTemplate": ".b29-card{width:312px;padding:14px;display:flex;flex-direction:column;align-items:center;gap:14px}.b29-pic{width:100%;height:178px}.b29-stage{position:relative;width:100%;display:flex;align-items:center;justify-content:center}.b29-stage .ripple{position:absolute;width:240px;height:54px;border-radius:999px;border:2.5px solid var(--st-accent);opacity:0;pointer-events:none}.b29-btn{position:relative;z-index:2;width:100%;padding:14px 20px;font-size:17px}.b29-btn .dot{width:11px;height:11px;border-radius:50%;background:var(--st-on-primary);opacity:0.9}.b29-ok{font-size:11.5px;font-weight:800;opacity:0}",
    "gsapTimeline": "tl.from('.b29-card',{y:28,opacity:0,duration:0.38,ease:'back.out(1.5)'},0.15);tl.to('.b29-btn',{scale:0.92,duration:0.09},0.78).to('.b29-btn',{scale:1,duration:0.24,ease:'back.out(2)'},0.88);tl.fromTo('.b29-stage .ripple',{scale:0.9,opacity:0.9},{scale:1.3,opacity:0,duration:0.52,ease:'power2.out'},0.80);tl.fromTo('.b29-ok',{y:10,opacity:0},{y:0,opacity:1,duration:0.34,ease:'back.out(1.6)'},1.05);tl.to('.fx-bg-media',{scale:1.06,duration:3,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "comment-box",
    "name": "/comment-box — Pergunta Social + Foto Resposta",
    "category": "Na tela",
    "description": "Card de comentário real acompanhado de foto ilustrativa e resposta oficial da marca logo abaixo.",
    "whenToUse": "Responder objeções reais da audiência, caixinha de perguntas ou prova social visual.",
    "durationSec": 4.2,
    "energyLevel": "low",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Contexto Resposta"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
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
        "L0:bg-photo",
        "L1:question-card",
        "L2:photo-reply-card"
      ]
    },
    "audio": {
      "suggestedSfx": "notification",
      "sfxCues": [
        {
          "offsetSec": 0.18,
          "sfxRole": "notification",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-001_ogg",
          "label": "Comentário Entra",
          "vol": 0.38
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Resposta + Foto",
          "vol": 0.36
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Pergunta Social",
        "kind": "typography",
        "startSec": 0.18,
        "endSec": 4.2,
        "detail": "Balão comentário"
      },
      {
        "id": "l2",
        "label": "L2 · Foto + Resposta",
        "kind": "subject",
        "startSec": 0.95,
        "endSec": 4.2,
        "detail": "Slot hero 16:9"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b30-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b30-wrap\"><div class=\"fx-card b30-q\"><div class=\"head\"><div class=\"fx-pill av\">MC</div><div><b>@mariaclara</b><small>comentou há 2m</small></div></div><p>“Funciona mesmo pra quem quer resultado rápido?”</p></div><div class=\"fx-card b30-a\"><div class=\"fx-media-box b30-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><span class=\"fx-pill b30-tag\">RESPOSTA</span><strong>Sim! Em minutos já está no ar.</strong></div></div></div>",
    "cssTemplate": ".b30-wrap{position:relative;z-index:3;width:316px;display:flex;flex-direction:column;gap:12px}.b30-q{padding:14px 16px}.b30-q .head{display:flex;align-items:center;gap:10px;margin-bottom:8px}.b30-q .av{width:34px;height:34px;padding:0;font-size:11px;flex-shrink:0}.b30-q b{display:block;font-size:12.5px;font-weight:900}.b30-q small{display:block;font-size:9.5px}.b30-q p{margin:0;font-size:13.5px;font-weight:800;line-height:1.3}.b30-a{padding:12px;display:flex;flex-direction:column;align-items:flex-start;gap:8px}.b30-pic{width:100%;height:138px}.b30-tag{padding:3px 10px;font-size:9px;letter-spacing:0.14em}.b30-a strong{font-size:15px;font-weight:900;line-height:1.25}",
    "gsapTimeline": "tl.from('.b30-q',{y:26,scale:0.92,opacity:0,duration:0.40,ease:'back.out(1.6)'},0.18);tl.from('.b30-a',{y:24,opacity:0,duration:0.42,ease:'back.out(1.5)'},0.95);tl.to('.fx-bg-media',{scale:1.06,duration:4.2,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "glass-widgets",
    "name": "/glass-widgets — Widgets Vidro + Foto",
    "category": "3D & UI",
    "description": "Dois widgets vidro empilhados sobre imagem real em fundo com brilho especular diagonal.",
    "whenToUse": "Apresentar recursos de dashboard, benefícios técnicos ou resumo visual limpo.",
    "durationSec": 4,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Widget Principal"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Aurora"
      }
    ],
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
        "L0:bg-photo",
        "L1:widget-main",
        "L2:widget-sub",
        "L3:sheen"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Widget Foto",
          "vol": 0.36
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Widget Status",
          "vol": 0.35
        },
        {
          "offsetSec": 0.95,
          "sfxRole": "ding",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Reflexo Sheen",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Widget Fotográfico",
        "kind": "subject",
        "startSec": 0.16,
        "endSec": 4,
        "detail": "Slot hero 16:9"
      },
      {
        "id": "l2",
        "label": "L2 · Widget Status",
        "kind": "subject",
        "startSec": 0.55,
        "endSec": 4,
        "detail": "Cartão inferior"
      },
      {
        "id": "l3",
        "label": "L3 · Reflexo Sheen",
        "kind": "lighting",
        "startSec": 0.95,
        "endSec": 1.7,
        "detail": "Brilho diagonal"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b31-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b31-stack\"><div class=\"fx-card b31-w w1\"><div class=\"b31-sheen\"></div><div class=\"fx-media-box b31-pic\"><span class=\"fx-media-tag\">PAINEL ATIVO</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><strong>Visual Inteligente</strong></div><div class=\"fx-card b31-w w2\"><div class=\"b31-row\"><span class=\"fx-pill b31-dot\">✓</span><div><b>Automação 100% Ativa</b><small>Qualidade constante em cada cena</small></div></div></div></div></div>",
    "cssTemplate": ".b31-stack{position:relative;z-index:3;width:314px;display:flex;flex-direction:column;gap:12px}.b31-w{padding:12px;backdrop-filter:blur(12px)}.b31-pic{width:100%;height:166px;margin-bottom:10px}.b31-w strong{display:block;font-size:19px;font-weight:900}.b31-row{display:flex;align-items:center;gap:12px;padding:4px}.b31-dot{width:34px;height:34px;padding:0;font-size:14px;flex-shrink:0}.b31-row b{display:block;font-size:14px;font-weight:900}.b31-row small{display:block;font-size:11px;margin-top:2px}.b31-sheen{position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,0.28) 50%,transparent 70%);transform:translateX(-120%);pointer-events:none;z-index:5}",
    "gsapTimeline": "tl.from('.b31-w.w1',{y:30,opacity:0,duration:0.38,ease:'back.out(1.5)'},0.16);tl.from('.b31-w.w2',{y:24,opacity:0,duration:0.38,ease:'back.out(1.5)'},0.55);tl.to('.b31-sheen',{x:'130%',duration:0.75,ease:'power2.inOut'},0.95);tl.to('.fx-bg-media',{scale:1.06,duration:4,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "todo",
    "name": "/todo — Checklist Progressivo + Miniatura",
    "category": "Na tela",
    "description": "Lista de tarefas com foto no cabeçalho e 3 checkboxes que marcam um por um em sincronia exata.",
    "whenToUse": "Explicar passo a passo prático ou plano de ação objetivo.",
    "durationSec": 5.6,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Cabeçalho"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
    "camera": {
      "movement": "subtle-push"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:todo-card",
        "L2:check-1-to-3"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.5,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Check 01",
          "vol": 0.36
        },
        {
          "offsetSec": 1.01,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Check 02",
          "vol": 0.36
        },
        {
          "offsetSec": 1.51,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Check 03 Completo",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto + Card Lista",
        "kind": "subject",
        "startSec": 0.13,
        "endSec": 5.6,
        "detail": "Slot hero 16:9"
      },
      {
        "id": "l2",
        "label": "L2 · 3 Checks Progressivos",
        "kind": "typography",
        "startSec": 0.5,
        "endSec": 5.6,
        "detail": "0.45 / 0.90 / 1.35s"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b32-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b32-card\"><div class=\"fx-media-box b32-pic\"><span class=\"fx-media-tag\">PLANO DE AÇÃO</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"b32-list\"><div class=\"fx-card-alt it i1\"><span class=\"fx-pill ck\">✓</span><b>Escolher o objetivo</b></div><div class=\"fx-card-alt it i2\"><span class=\"fx-pill ck\">✓</span><b>Aplicar visual e mídias</b></div><div class=\"fx-card-alt it i3\"><span class=\"fx-pill ck\">✓</span><b>Publicar com consistência</b></div></div></div></div>",
    "cssTemplate": ".b32-card{width:314px;padding:14px;display:flex;flex-direction:column;gap:12px}.b32-pic{width:100%;height:142px}.b32-list{display:flex;flex-direction:column;gap:9px}.b32-list .it{display:flex;align-items:center;gap:10px;padding:11px 12px}.b32-list .ck{width:26px;height:26px;padding:0;font-size:12px;flex-shrink:0}.b32-list b{font-size:13.5px;font-weight:900}",
    "gsapTimeline": "var __sub=gsap.timeline();__sub.from('.b32-card',{y:28,opacity:0,duration:0.35},0.12);__sub.from('.b32-list .i1',{x:-24,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.45);__sub.from('.b32-list .i2',{x:-24,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.90);__sub.from('.b32-list .i3',{x:-24,opacity:0,duration:0.32,ease:'back.out(1.6)'},1.35);__sub.timeScale(0.8929);tl.add(__sub,0);tl.to('.fx-bg-media',{scale:1.06,duration:5.6,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "split-headline",
    "name": "/split-headline — Foto Split + Título Partido",
    "category": "Tipografia & Destaque",
    "description": "Divisão de tela dinâmica entre fotografia cinematográfica superior e headline de impacto inferior.",
    "whenToUse": "Mudança de ato, gancho de tensão ou contraste entre visual e chamada forte.",
    "durationSec": 2.8,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Superior"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
    "camera": {
      "movement": "punch-zoom"
    },
    "lighting": {
      "style": "dramatic-rim"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:top-photo",
        "L2:divider-bar",
        "L3:bottom-headline"
      ]
    },
    "audio": {
      "suggestedSfx": "impact",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Corte Split",
          "vol": 0.36
        },
        {
          "offsetSec": 0.56,
          "sfxRole": "impact",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg",
          "label": "Impacto Título",
          "vol": 0.44
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Bloco Foto Topo",
        "kind": "subject",
        "startSec": 0.14,
        "endSec": 2.8,
        "detail": "Slot hero 16:9"
      },
      {
        "id": "l2",
        "label": "L2 · Bloco Título Base",
        "kind": "typography",
        "startSec": 0.56,
        "endSec": 2.8,
        "detail": "Slide oposto"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b33-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b33-wrap\"><div class=\"fx-card b33-top\"><div class=\"fx-media-box b33-pic\"><span class=\"fx-media-tag\" data-draft-only=\"1\">VIRADA</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div></div><div class=\"fx-bar b33-bar\"></div><div class=\"fx-card b33-bot\"><small>ATENÇÃO TOTAL</small><strong>NOVO PADRÃO</strong></div></div></div>",
    "cssTemplate": ".b33-wrap{position:relative;z-index:3;width:316px;display:flex;flex-direction:column;gap:12px}.b33-top{padding:10px}.b33-pic{width:100%;height:192px}.b33-bar{width:100%;height:6px;border-radius:99px}.b33-bot{padding:22px 16px;text-align:center}.b33-bot small{display:block;font-size:10px;font-weight:900;letter-spacing:0.18em}.b33-bot strong{display:block;font-size:30px;font-weight:900;margin-top:4px;line-height:1.08}",
    "gsapTimeline": "tl.from('.b33-top',{x:-120,opacity:0,duration:0.40,ease:'power3.out'},0.14);tl.from('.b33-bar',{scaleX:0,duration:0.32,ease:'power2.out'},0.42);tl.from('.b33-bot',{x:120,opacity:0,duration:0.42,ease:'back.out(1.4)'},0.56);tl.to('.fx-bg-media',{scale:1.06,duration:2.8,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "reject-stamp",
    "name": "/reject-stamp — Foto + Carimbo de Alerta",
    "category": "Visual",
    "description": "Card fotográfico recebe carimbo físico diagonal de alerta com impacto pesado sincronizado no frame exato da colisão.",
    "whenToUse": "Alertar sobre erro comum, desperdício de tempo ou prática proibida.",
    "durationSec": 2.6,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Foto do Erro / Alerta"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
    "camera": {
      "movement": "shake-impact"
    },
    "lighting": {
      "style": "dramatic-rim"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:photo-card",
        "L2:stamp-collision"
      ]
    },
    "audio": {
      "suggestedSfx": "impact",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg",
          "label": "Card Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.86,
          "sfxRole": "impact",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg",
          "label": "Batida Carimbo",
          "vol": 0.46
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Card",
        "kind": "subject",
        "startSec": 0.14,
        "endSec": 2.6,
        "detail": "Slot hero 4:3"
      },
      {
        "id": "l2",
        "label": "L2 · Carimbo Colisão",
        "kind": "overlay",
        "startSec": 0.6,
        "endSec": 0.86,
        "detail": "power4.in → impacto 0.86s"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b34-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b34-card\"><div class=\"fx-media-box b34-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"b34-stamp\">PARE ISSO</div></div><small>ERRO COMUM</small><strong>NÃO FAÇA ASSIM</strong></div></div>",
    "cssTemplate": ".b34-card{width:312px;padding:14px;display:flex;flex-direction:column;gap:10px;text-align:center}.b34-pic{width:100%;height:208px;display:flex;align-items:center;justify-content:center}.b34-stamp{position:absolute;z-index:5;padding:10px 20px;border:4px solid #EF4444;border-radius:10px;background:rgba(255,255,255,0.95);color:#EF4444;font-size:24px;font-weight:900;letter-spacing:0.12em;transform:rotate(-11deg);box-shadow:0 12px 26px rgba(0,0,0,0.45)}.b34-card small{font-size:10px;font-weight:900;letter-spacing:0.16em}.b34-card strong{font-size:22px;font-weight:900}",
    "gsapTimeline": "tl.from('.b34-card',{y:30,opacity:0,duration:0.35},0.14);tl.from('.b34-stamp',{scale:2.6,opacity:0,duration:0.26,ease:'power4.in'},0.60);tl.to('.b34-card',{x:-5,duration:0.05,yoyo:true,repeat:3},0.86);tl.to('.fx-bg-media',{scale:1.06,duration:2.6,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "tape-label",
    "name": "/tape-label — Faixa Diagonal sobre Foto",
    "category": "Visual",
    "description": "Fotografia em destaque atravessada por faixa diagonal estilo fita adesiva editorial.",
    "whenToUse": "Destacar aviso urgente, etiqueta de edição limitada ou alerta visual rápido.",
    "durationSec": 2.8,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "3:4",
        "kind": "photo",
        "label": "Foto Principal"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
    "camera": {
      "movement": "subtle-push"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:photo-card",
        "L2:diagonal-tape"
      ]
    },
    "audio": {
      "suggestedSfx": "paper",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Foto Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.62,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg",
          "label": "Fita Cola",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Vertical",
        "kind": "subject",
        "startSec": 0.14,
        "endSec": 2.8,
        "detail": "Slot hero 3:4"
      },
      {
        "id": "l2",
        "label": "L2 · Faixa Adesiva",
        "kind": "typography",
        "startSec": 0.62,
        "endSec": 2.8,
        "detail": "Desliza em diagonal"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b35-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b35-card\"><div class=\"fx-media-box b35-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20240%20320%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%233F3F46%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2250%25%22%20cy%3D%2232%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2334D399%22%20stop-opacity%3D%220.38%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.10)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22106%22%20x2%3D%22240%22%20y2%3D%22106%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22213%22%20x2%3D%22240%22%20y2%3D%22213%22%2F%3E%20%3Cline%20x1%3D%2280%22%20y1%3D%220%22%20x2%3D%2280%22%20y2%3D%22320%22%2F%3E%20%3Cline%20x1%3D%22160%22%20y1%3D%220%22%20x2%3D%22160%22%20y2%3D%22320%22%2F%3E%20%3C%2Fg%3E%20%3Ccircle%20cx%3D%22120%22%20cy%3D%22112%22%20r%3D%2234%22%20fill%3D%22rgba(255%2C255%2C255%2C0.16)%22%2F%3E%20%3Cpath%20d%3D%22M56%20266%20C56%20204%2082%20174%20120%20174%20C158%20174%20184%20204%20184%20266%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M16%2030%20V16%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%2016%20H224%20V30%22%2F%3E%20%3Cpath%20d%3D%22M16%20290%20V304%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%20304%20H224%20V290%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2248%22%20y%3D%22144%22%20width%3D%22144%22%20height%3D%2234%22%20rx%3D%2217%22%20fill%3D%22rgba(9%2C9%2C11%2C0.75)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22120%22%20y%3D%22165%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20HERO%20%C2%B7%203%3A4%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"fx-pill b35-tape\">★ PONTO DE VIRADA ★</div><strong>ATENÇÃO AO DETALHE</strong></div></div>",
    "cssTemplate": ".b35-card{width:304px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}.b35-pic{width:100%;height:262px}.b35-tape{width:106%;padding:10px 14px;font-size:13px;letter-spacing:0.12em;transform:rotate(-3deg);border-radius:8px!important;margin-top:-28px;z-index:5}.b35-card strong{font-size:20px;font-weight:900;padding-bottom:4px}",
    "gsapTimeline": "tl.from('.b35-card',{scale:0.9,opacity:0,duration:0.38,ease:'back.out(1.5)'},0.14);tl.from('.b35-tape',{x:-220,opacity:0,duration:0.42,ease:'power3.out'},0.62);tl.to('.fx-bg-media',{scale:1.06,duration:2.8,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "moody",
    "name": "/moody — Cinema Editorial Full-Bleed",
    "category": "Iluminação & Clima",
    "description": "Fotografia atmosférica full-bleed com zoom lento cinematográfico e legenda editorial minimalista.",
    "whenToUse": "Storytelling emocional, reflexão, bastidores ou abertura estilo documentário.",
    "durationSec": 4.2,
    "energyLevel": "low",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Foto Cinema Full-Bleed"
      }
    ],
    "camera": {
      "movement": "slow-push"
    },
    "lighting": {
      "style": "moody-vignette"
    },
    "environment": {
      "backdropType": "full-bleed-photo"
    },
    "motion": {
      "zLayers": [
        "L0:cinema-photo",
        "L1:vignette-scrim",
        "L2:editorial-quote"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0,
          "sfxRole": "riser",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_riser_fs-685256-riser-sound-effect-short-wav_ogg",
          "label": "Tensão Cinema",
          "vol": 0.28,
          "maxDurationSec": 0.55
        },
        {
          "offsetSec": 0.55,
          "sfxRole": "impact",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg",
          "label": "Frase Editorial",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Foto Cinema 9:16",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 4.2,
        "detail": "Ken Burns lento"
      },
      {
        "id": "l1",
        "label": "L1 · Card Citação Editorial",
        "kind": "typography",
        "startSec": 0.65,
        "endSec": 4.2,
        "detail": "Contraste garantido"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b36-root\"><img class=\"b36-full\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20240%20320%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%233F3F46%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2250%25%22%20cy%3D%2232%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2334D399%22%20stop-opacity%3D%220.38%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.10)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22106%22%20x2%3D%22240%22%20y2%3D%22106%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22213%22%20x2%3D%22240%22%20y2%3D%22213%22%2F%3E%20%3Cline%20x1%3D%2280%22%20y1%3D%220%22%20x2%3D%2280%22%20y2%3D%22320%22%2F%3E%20%3Cline%20x1%3D%22160%22%20y1%3D%220%22%20x2%3D%22160%22%20y2%3D%22320%22%2F%3E%20%3C%2Fg%3E%20%3Ccircle%20cx%3D%22120%22%20cy%3D%22112%22%20r%3D%2234%22%20fill%3D%22rgba(255%2C255%2C255%2C0.16)%22%2F%3E%20%3Cpath%20d%3D%22M56%20266%20C56%20204%2082%20174%20120%20174%20C158%20174%20184%20204%20184%20266%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M16%2030%20V16%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%2016%20H224%20V30%22%2F%3E%20%3Cpath%20d%3D%22M16%20290%20V304%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%20304%20H224%20V290%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2248%22%20y%3D%22144%22%20width%3D%22144%22%20height%3D%2234%22%20rx%3D%2217%22%20fill%3D%22rgba(9%2C9%2C11%2C0.75)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22120%22%20y%3D%22165%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EFOTO%20HERO%20%C2%B7%203%3A4%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"b36-veil\"></div><div class=\"fx-card b36-box\"><small>HISTÓRIA REAL</small><strong>Cada detalhe muda o resultado final.</strong><p>Atmosfera cinematográfica com foco total na mensagem</p></div></div>",
    "cssTemplate": ".b36-full{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}.b36-veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(9,9,11,0.18),rgba(9,9,11,0.82));z-index:1}.b36-box{position:relative;z-index:2;width:308px;padding:20px 18px;margin-top:auto;margin-bottom:16px;display:flex;flex-direction:column;gap:8px}.b36-box small{font-size:9.5px;font-weight:900;letter-spacing:0.2em}.b36-box strong{font-size:21px;font-weight:900;line-height:1.18}.b36-box p{margin:0;font-size:12px;opacity:0.82}",
    "gsapTimeline": "tl.to('.b36-full',{scale:1.1,duration:5,ease:'none'},0);tl.from('.b36-box',{y:34,opacity:0,duration:0.55,ease:'power3.out'},0.55);tl.to('.fx-bg-media',{scale:1.06,duration:4.2,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "cover-star",
    "name": "/cover-star — Capa Pôster com Foto (Frame 0)",
    "category": "Tipografia & Destaque",
    "description": "Pôster de capa impactante já visível no frame 0, combinando fotografia hero real, badge superior e headline de alta retenção.",
    "whenToUse": "Frame inicial (0.0s–5.0s) garantindo capa/thumbnail realista e atraente nos feeds.",
    "durationSec": 3,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Capa Principal"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Poster"
      }
    ],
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
        "L0:bg-photo",
        "L1:cover-card-photo",
        "L2:badge-pill",
        "L3:cover-headline"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.08,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Selo Capa",
          "vol": 0.38
        },
        {
          "offsetSec": 0.38,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Headline Principal",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Capa Hero",
        "kind": "subject",
        "startSec": 0,
        "endSec": 3,
        "detail": "Pronto desde 0.0s"
      },
      {
        "id": "l2",
        "label": "L2 · Selo + Headline",
        "kind": "typography",
        "startSec": 0.08,
        "endSec": 3,
        "detail": "Capa de alta retenção"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b37-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b37-card\"><span class=\"fx-pill b37-pill\">★ NOVO MÉTODO</span><div class=\"fx-media-box b37-pic\"><span class=\"fx-media-tag\" data-draft-only=\"1\">CAPA HERO</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><h1>Domine em 5 Minutos</h1><div class=\"sub\">Guia visual passo a passo</div></div></div>",
    "cssTemplate": ".b37-card{width:316px;padding:16px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px}.b37-pill{padding:6px 15px;font-size:10px;letter-spacing:0.14em}.b37-pic{width:100%;height:178px}.b37-card h1{margin:2px 0 0;font-size:28px;line-height:1.1;font-weight:900}.b37-card .sub{font-size:12px;font-weight:700;opacity:0.78}",
    "gsapTimeline": "tl.from('.b37-pill',{y:-12,scale:0.86,opacity:0,duration:0.28,ease:'back.out(1.7)'},0.08);tl.from('.b37-card h1',{scale:0.88,y:14,opacity:0,duration:0.38,ease:'back.out(1.6)'},0.38);tl.from('.b37-card .sub',{opacity:0,y:8,duration:0.3},0.62);tl.to('.fx-bg-media',{scale:1.06,duration:3,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "fast-punch"
  },
  {
    "id": "place-in-grid",
    "name": "/place-in-grid — Grade Bento 2×2 Fotográfica",
    "category": "3D & UI",
    "description": "Quatro cards Bento 2×2 com fotografias reais acendendo um a um em sincronia exata com 4 pops sonoros.",
    "whenToUse": "Resumir 4 entregáveis, 4 produtos, 4 cenários ou 4 diferenciais na mesma tela.",
    "durationSec": 5.6,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "card-1",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Foto Bento 01"
      },
      {
        "slot": "card-2",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Foto Bento 02"
      },
      {
        "slot": "card-3",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Foto Bento 03"
      },
      {
        "slot": "hero",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Foto Bento 04"
      }
    ],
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
        "L0:bg-photo",
        "L1:bento-1-2",
        "L2:bento-3-4"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.22,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Foto Bento 01",
          "vol": 0.35
        },
        {
          "offsetSec": 0.62,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Foto Bento 02",
          "vol": 0.35
        },
        {
          "offsetSec": 1.01,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Foto Bento 03",
          "vol": 0.35
        },
        {
          "offsetSec": 1.4,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Foto Bento 04",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Bento Fotos 01 e 02",
        "kind": "subject",
        "startSec": 0.22,
        "endSec": 5.6,
        "detail": "0.20s e 0.55s"
      },
      {
        "id": "l2",
        "label": "L2 · Bento Fotos 03 e 04",
        "kind": "subject",
        "startSec": 1.01,
        "endSec": 5.6,
        "detail": "0.90s e 1.25s"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b38-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b38-wrap\"><span class=\"fx-pill b38-head\">PAINEL 4 EM 1</span><div class=\"b38-grid\"><div class=\"fx-card b38-c c1\"><div class=\"fx-media-box b38-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-1\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2001%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>01 · Roteiro</b></div><div class=\"fx-card b38-c c2\"><div class=\"fx-media-box b38-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-2\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2002%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>02 · Voz</b></div><div class=\"fx-card b38-c c3\"><div class=\"fx-media-box b38-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-3\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2003%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>03 · Cenas</b></div><div class=\"fx-card b38-c c4\"><div class=\"fx-media-box b38-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2004%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>04 · Render</b></div></div></div></div>",
    "cssTemplate": ".b38-wrap{position:relative;z-index:3;width:316px;display:flex;flex-direction:column;align-items:center;gap:16px}.b38-head{padding:5px 14px;font-size:10px;letter-spacing:0.16em}.b38-grid{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:10px}.b38-c{padding:8px;display:flex;flex-direction:column;gap:7px;text-align:center}.b38-pic{width:100%;height:102px}.b38-c b{font-size:12px;font-weight:900}",
    "gsapTimeline": "var __sub=gsap.timeline();__sub.from('.b38-c.c1',{scale:0.76,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.20);__sub.from('.b38-c.c2',{scale:0.76,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.55);__sub.from('.b38-c.c3',{scale:0.76,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.90);__sub.from('.b38-c.c4',{scale:0.76,opacity:0,duration:0.32,ease:'back.out(1.6)'},1.25);__sub.timeScale(0.8929);tl.add(__sub,0);tl.to('.fx-bg-media',{scale:1.06,duration:5.6,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "growth-chart-confetti",
    "name": "Gráfico Crescente + Foto + Confetes",
    "category": "Dados & Métricas",
    "description": "Gráfico de 4 colunas com foto contextual no topo, explosão real de confetes e sino financeiro no pico +340%.",
    "whenToUse": "Celebrar recorde de vendas, alcance, ROI ou meta batida com visual real.",
    "durationSec": 5.8,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Recorde"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Celebração"
      }
    ],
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
        "L0:bg-photo",
        "L1:chart-card",
        "L2:bars-1-to-4",
        "L3:confetti-burst"
      ]
    },
    "audio": {
      "suggestedSfx": "money",
      "sfxCues": [
        {
          "offsetSec": 0.29,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Barra 1",
          "vol": 0.32
        },
        {
          "offsetSec": 0.57,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Barra 2",
          "vol": 0.34
        },
        {
          "offsetSec": 0.85,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Barra 3",
          "vol": 0.36
        },
        {
          "offsetSec": 1.33,
          "sfxRole": "money",
          "sfxAssetId": "assets_audio_sfx_money_mixkit_1999_cash_register_bell_ogg",
          "label": "Pico + Confetes!",
          "vol": 0.45
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto + Card +340%",
        "kind": "subject",
        "startSec": 0.14,
        "endSec": 5.8,
        "detail": "Slot hero + painel"
      },
      {
        "id": "l2",
        "label": "L2 · 4 Barras + Confetes",
        "kind": "overlay",
        "startSec": 0.29,
        "endSec": 2.9,
        "detail": "Explosão em 1.15s"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b39-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"b39-confetti\"><i class=\"p1\"></i><i class=\"p2\"></i><i class=\"p3\"></i><i class=\"p4\"></i><i class=\"p5\"></i><i class=\"p6\"></i><i class=\"p7\"></i><i class=\"p8\"></i></div><div class=\"fx-card b39-card\"><div class=\"fx-media-box b39-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"b39-top\"><small>CRESCIMENTO RECORD</small><strong class=\"fx-accent-text\">+340%</strong></div><div class=\"b39-bars\"><div class=\"fx-bar b1\"></div><div class=\"fx-bar b2\"></div><div class=\"fx-bar b3\"></div><div class=\"fx-bar b4\"></div></div></div></div>",
    "cssTemplate": ".b39-card{width:314px;padding:15px;display:flex;flex-direction:column;gap:12px}.b39-pic{width:100%;height:112px}.b39-top{display:flex;align-items:baseline;justify-content:space-between}.b39-top small{font-size:9.5px;font-weight:900;letter-spacing:0.14em}.b39-top strong{font-size:34px;font-weight:900;color:var(--st-accent)!important}.b39-bars{height:126px;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;align-items:end}.b39-bars .fx-bar{border-radius:10px 10px 4px 4px;transform-origin:bottom}.b39-bars .b1{height:28%}.b39-bars .b2{height:52%}.b39-bars .b3{height:74%}.b39-bars .b4{height:100%}.b39-confetti{position:absolute;z-index:8;pointer-events:none}.b39-confetti i{position:absolute;width:11px;height:11px;border-radius:3px;opacity:0}.p1,.p5{background:#FBBF24}.p2,.p6{background:#34D399}.p3,.p7{background:#38BDF8}.p4,.p8{background:#F472B6}",
    "gsapTimeline": "var __sub=gsap.timeline();__sub.from('.b39-card',{y:28,opacity:0,duration:0.35,ease:'power2.out'},0.12);__sub.from('.b39-bars .fx-bar',{scaleY:0,stagger:0.24,duration:0.38,ease:'back.out(1.4)'},0.25);__sub.from('.b39-top strong',{scale:0.6,opacity:0,duration:0.38,ease:'back.out(1.8)'},1.15);__sub.fromTo('.p1',{x:0,y:0,opacity:1},{x:-120,y:-150,rotate:140,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.fromTo('.p2',{x:0,y:0,opacity:1},{x:120,y:-150,rotate:-140,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.fromTo('.p3',{x:0,y:0,opacity:1},{x:-145,y:-40,rotate:95,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.fromTo('.p4',{x:0,y:0,opacity:1},{x:145,y:-40,rotate:-95,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.fromTo('.p5',{x:0,y:0,opacity:1},{x:-90,y:130,rotate:180,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.fromTo('.p6',{x:0,y:0,opacity:1},{x:90,y:130,rotate:-180,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.fromTo('.p7',{x:0,y:0,opacity:1},{x:-35,y:-175,rotate:110,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.fromTo('.p8',{x:0,y:0,opacity:1},{x:35,y:-175,rotate:-110,opacity:0,duration:1.1,ease:'power2.out'},1.15);__sub.timeScale(0.8621);tl.add(__sub,0);tl.to('.fx-bg-media',{scale:1.06,duration:5.8,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "live-notification-stack",
    "name": "Pilha de Notificações + Wallpaper Real",
    "category": "Na tela",
    "description": "Tela de bloqueio sobre foto full-bleed real onde 3 notificações push empilham em 0.25s, 1.00s e 1.75s.",
    "whenToUse": "Mostrar chuva de vendas, pedidos chegando em sequência ou notificações automáticas.",
    "durationSec": 6,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Wallpaper Tela Bloqueio"
      }
    ],
    "camera": {
      "movement": "subtle-parallax"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "full-bleed-photo"
    },
    "motion": {
      "zLayers": [
        "L0:lockscreen-photo",
        "L1:toast-1",
        "L2:toast-2",
        "L3:toast-3"
      ]
    },
    "audio": {
      "suggestedSfx": "notification",
      "sfxCues": [
        {
          "offsetSec": 0.3,
          "sfxRole": "notification",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-001_ogg",
          "label": "Push #1",
          "vol": 0.4
        },
        {
          "offsetSec": 1.2,
          "sfxRole": "money",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-001_ogg",
          "label": "Push #2",
          "vol": 0.42
        },
        {
          "offsetSec": 2.1,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Push #3",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l0",
        "label": "L0 · Foto Tela Bloqueio",
        "kind": "backdrop",
        "startSec": 0,
        "endSec": 6,
        "detail": "Slot hero 9:16"
      },
      {
        "id": "l1",
        "label": "L1 · 3 Pushes Sequenciais",
        "kind": "subject",
        "startSec": 0.3,
        "endSec": 6,
        "detail": "0.25 / 1.00 / 1.75s"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b40-root\"><img class=\"b40-bg\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20240%20320%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%233F3F46%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2250%25%22%20cy%3D%2232%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2334D399%22%20stop-opacity%3D%220.38%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22240%22%20height%3D%22320%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.10)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22106%22%20x2%3D%22240%22%20y2%3D%22106%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22213%22%20x2%3D%22240%22%20y2%3D%22213%22%2F%3E%20%3Cline%20x1%3D%2280%22%20y1%3D%220%22%20x2%3D%2280%22%20y2%3D%22320%22%2F%3E%20%3Cline%20x1%3D%22160%22%20y1%3D%220%22%20x2%3D%22160%22%20y2%3D%22320%22%2F%3E%20%3C%2Fg%3E%20%3Ccircle%20cx%3D%22120%22%20cy%3D%22112%22%20r%3D%2234%22%20fill%3D%22rgba(255%2C255%2C255%2C0.16)%22%2F%3E%20%3Cpath%20d%3D%22M56%20266%20C56%20204%2082%20174%20120%20174%20C158%20174%20184%20204%20184%20266%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M16%2030%20V16%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%2016%20H224%20V30%22%2F%3E%20%3Cpath%20d%3D%22M16%20290%20V304%20H30%22%2F%3E%20%3Cpath%20d%3D%22M210%20304%20H224%20V290%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2248%22%20y%3D%22144%22%20width%3D%22144%22%20height%3D%2234%22%20rx%3D%2217%22%20fill%3D%22rgba(9%2C9%2C11%2C0.75)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22120%22%20y%3D%22165%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3ECAPA%20HERO%20%C2%B7%203%3A4%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"b40-veil\"></div><div class=\"b40-wrap\"><div class=\"fx-title b40-time\">09:41</div><div class=\"fx-card b40-n n1\"><span class=\"fx-pill ic\">⚡</span><div><b>Novo pedido aprovado</b><small>há 1 segundo</small></div></div><div class=\"fx-card b40-n n2\"><span class=\"fx-pill ic\">$</span><div><b>Pagamento recebido +R$ 197</b><small>instantâneo</small></div></div><div class=\"fx-card b40-n n3\"><span class=\"fx-pill ic\">✓</span><div><b>Meta diária batida</b><small>automação ativa</small></div></div></div></div>",
    "cssTemplate": ".b40-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;filter:brightness(0.7)}.b40-veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(2,6,23,0.45),rgba(2,6,23,0.78));z-index:1}.b40-wrap{position:relative;z-index:3;width:312px;display:flex;flex-direction:column;gap:10px}.b40-time{text-align:center;font-size:48px;font-weight:900;margin-bottom:8px;color:#FFFFFF!important}.b40-n{display:flex;align-items:center;gap:11px;padding:12px 14px;backdrop-filter:blur(12px)}.b40-n .ic{width:32px;height:32px;padding:0;font-size:14px;flex-shrink:0}.b40-n b{display:block;font-size:13.5px;font-weight:900}.b40-n small{display:block;font-size:10px;margin-top:2px}",
    "gsapTimeline": "var __sub=gsap.timeline();__sub.from('.b40-n.n1',{y:-26,scale:0.9,opacity:0,duration:0.38,ease:'back.out(1.7)'},0.25);__sub.from('.b40-n.n2',{y:-26,scale:0.9,opacity:0,duration:0.38,ease:'back.out(1.7)'},1.00);__sub.from('.b40-n.n3',{y:-26,scale:0.9,opacity:0,duration:0.38,ease:'back.out(1.7)'},1.75);__sub.timeScale(0.8333);tl.add(__sub,0);tl.to('.fx-bg-media',{scale:1.06,duration:6,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "chat-bubble-dialogue",
    "name": "Conversa Chat / DM com Foto Anexada",
    "category": "Na tela",
    "description": "Interface de chat limpa exibindo pergunta, foto enviada na conversa e resposta confirmada em sequência.",
    "whenToUse": "Simular atendimento rápido, conversa no WhatsApp/Direct ou envio de prova visual.",
    "durationSec": 6,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Enviada no Chat"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
    "camera": {
      "movement": "subtle-push"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:chat-frame",
        "L2:msg-in",
        "L3:photo-msg",
        "L4:msg-out"
      ]
    },
    "audio": {
      "suggestedSfx": "notification",
      "sfxCues": [
        {
          "offsetSec": 0.34,
          "sfxRole": "notification",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-001_ogg",
          "label": "Mensagem Recebida",
          "vol": 0.36
        },
        {
          "offsetSec": 1.08,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Foto Anexada",
          "vol": 0.38
        },
        {
          "offsetSec": 1.86,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Resposta Enviada",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Mensagem Entrada",
        "kind": "typography",
        "startSec": 0.34,
        "endSec": 6,
        "detail": "Balão cliente"
      },
      {
        "id": "l2",
        "label": "L2 · Foto no Chat",
        "kind": "subject",
        "startSec": 1.08,
        "endSec": 6,
        "detail": "Slot hero 16:9"
      },
      {
        "id": "l3",
        "label": "L3 · Confirmação",
        "kind": "typography",
        "startSec": 1.86,
        "endSec": 6,
        "detail": "Balão resposta"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b41-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b41-phone\"><div class=\"b41-head\"><span class=\"dot\"></span><b>Atendimento IA</b></div><div class=\"fx-card-alt msg in\">Como fica o resultado na prática?</div><div class=\"fx-media-box b41-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"fx-pill msg out\">Pronto em Full HD e no seu estilo! ✓</div></div></div>",
    "cssTemplate": ".b41-phone{width:310px;padding:14px;display:flex;flex-direction:column;gap:10px}.b41-head{display:flex;align-items:center;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--st-border)}.b41-head .dot{width:10px;height:10px;border-radius:50%;background:#10B981}.b41-head b{font-size:13px;font-weight:900}.b41-phone .msg{padding:10px 13px;font-size:12.5px;font-weight:800;line-height:1.3}.b41-phone .msg.in{align-self:flex-start;max-width:86%}.b41-pic{width:88%;height:138px;align-self:flex-end}.b41-phone .msg.out{align-self:flex-end;border-radius:16px!important;padding:10px 14px}",
    "gsapTimeline": "var __sub=gsap.timeline();__sub.from('.b41-phone',{y:30,opacity:0,duration:0.35},0.10);__sub.from('.b41-phone .msg.in',{x:-22,opacity:0,duration:0.32,ease:'back.out(1.6)'},0.28);__sub.from('.b41-pic',{x:22,scale:0.88,opacity:0,duration:0.36,ease:'back.out(1.6)'},0.90);__sub.from('.b41-phone .msg.out',{x:22,opacity:0,duration:0.32,ease:'back.out(1.6)'},1.55);__sub.timeScale(0.8333);tl.add(__sub,0);tl.to('.fx-bg-media',{scale:1.06,duration:6,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "map-route-pin",
    "name": "Mapa + Rota Traçada (A → B) + Foto Destino",
    "category": "Movimento",
    "description": "Trajeto animado conectando ponto A ao ponto B com card fotográfico real do destino.",
    "whenToUse": "Mostrar jornada do zero ao resultado, logística, entrega ou expansão geográfica.",
    "durationSec": 4.5,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Destino / Resultado"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Mapa"
      }
    ],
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
        "L0:bg-photo",
        "L1:route-svg",
        "L2:pins-ab",
        "L3:destination-photo"
      ]
    },
    "audio": {
      "suggestedSfx": "whoosh",
      "sfxCues": [
        {
          "offsetSec": 0.25,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Pin Origem",
          "vol": 0.35
        },
        {
          "offsetSec": 0.65,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Traça Rota",
          "vol": 0.38
        },
        {
          "offsetSec": 1.35,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Destino + Foto",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Rota Animada A → B",
        "kind": "overlay",
        "startSec": 0.25,
        "endSec": 1.45,
        "detail": "Curva SVG tracejada"
      },
      {
        "id": "l2",
        "label": "L2 · Foto do Destino",
        "kind": "subject",
        "startSec": 1.25,
        "endSec": 4.5,
        "detail": "Slot hero 16:9"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b42-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b42-map\"><div class=\"b42-route-box\"><svg class=\"b42-svg\" viewBox=\"0 0 280 120\"><path class=\"fx-accent-stroke b42-path\" d=\"M36 92 Q140 16 244 36\" fill=\"none\" stroke=\"var(--st-accent)\" stroke-width=\"4\" stroke-dasharray=\"280\" stroke-dashoffset=\"280\" stroke-linecap=\"round\"/></svg><div class=\"fx-card-alt pin a\">📍 PONTO A</div><div class=\"fx-pill pin b\">🚀 DESTINO</div></div><div class=\"fx-media-box b42-pic\"><span class=\"fx-media-tag\">CHEGADA</span><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><strong>Caminho Direto ao Resultado</strong></div></div>",
    "cssTemplate": ".b42-map{width:316px;padding:14px;display:flex;flex-direction:column;gap:12px;text-align:center}.b42-route-box{position:relative;height:118px;border-radius:14px;background:var(--st-surface-alt);border:1px solid var(--st-border);overflow:hidden}.b42-svg{position:absolute;inset:0;width:100%;height:100%}.b42-route-box .pin{position:absolute;padding:5px 10px;font-size:10px;font-weight:900}.b42-route-box .pin.a{bottom:10px;left:10px}.b42-route-box .pin.b{top:10px;right:10px}.b42-pic{width:100%;height:152px}.b42-map strong{font-size:18px;font-weight:900}",
    "gsapTimeline": "tl.from('.b42-map',{y:28,opacity:0,duration:0.35},0.10);tl.from('.pin.a',{scale:0,opacity:0,duration:0.28,ease:'back.out(1.8)'},0.25);tl.to('.b42-path',{strokeDashoffset:0,duration:0.85,ease:'power2.inOut'},0.65);tl.from('.pin.b',{scale:0,opacity:0,duration:0.32,ease:'back.out(2)'},1.35);tl.from('.b42-pic',{y:20,opacity:0,duration:0.38,ease:'back.out(1.5)'},1.25);tl.to('.fx-bg-media',{scale:1.06,duration:4.5,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "search-bar-typing",
    "name": "Barra de Busca + Resultados em Foto",
    "category": "Na tela",
    "description": "Barra de pesquisa com digitação sincronizada revelando 2 cards fotográficos reais como resultado imediato.",
    "whenToUse": "Simular dúvida pesquisada no Google/IA seguida da resposta visual na tela.",
    "durationSec": 5.8,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Resultado Foto 01"
      },
      {
        "slot": "card-2",
        "aspectRatio": "4:3",
        "kind": "photo",
        "label": "Resultado Foto 02"
      }
    ],
    "camera": {
      "movement": "subtle-push"
    },
    "lighting": {
      "style": "studio-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:search-bar",
        "L2:typing-text",
        "L3:photo-results"
      ]
    },
    "audio": {
      "suggestedSfx": "typing",
      "sfxCues": [
        {
          "offsetSec": 0.29,
          "sfxRole": "typing",
          "sfxAssetId": "assets_audio_sfx_typing_mixkit_1392_fast_laptop_typing_ogg",
          "label": "Digitando Busca",
          "vol": 0.36,
          "maxDurationSec": 1.45
        },
        {
          "offsetSec": 1.8,
          "sfxRole": "click",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_fs788933_ogg",
          "label": "Enter Busca",
          "vol": 0.4
        },
        {
          "offsetSec": 1.97,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Fotos Encontradas",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Digitação Busca",
        "kind": "typography",
        "startSec": 0.29,
        "endSec": 1.74,
        "detail": "steps(22)"
      },
      {
        "id": "l2",
        "label": "L2 · 2 Fotos Resultado",
        "kind": "subject",
        "startSec": 1.95,
        "endSec": 5.8,
        "detail": "Slots hero & card-2"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b43-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b43-card\"><div class=\"fx-card-alt b43-bar\"><span class=\"mag\">🔍</span><div class=\"mask\"><span class=\"typed\">como escalar vídeos IA</span></div></div><div class=\"b43-res\"><div class=\"fx-card-alt b43-item i1\"><div class=\"fx-media-box b43-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2001%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>Opção 01</b></div><div class=\"fx-card-alt b43-item i2\"><div class=\"fx-media-box b43-pic\"><img class=\"fx-media-img\" data-media-slot=\"card-2\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3EIMAGEM%2002%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><b>Opção 02</b></div></div></div></div>",
    "cssTemplate": ".b43-card{width:316px;padding:14px;display:flex;flex-direction:column;gap:14px}.b43-bar{display:flex;align-items:center;gap:9px;padding:11px 13px}.b43-bar .mask{overflow:hidden;white-space:nowrap;width:0}.b43-bar .typed{font-size:13.5px;font-weight:900}.b43-res{display:grid;grid-template-columns:1fr 1fr;gap:10px}.b43-item{padding:7px;display:flex;flex-direction:column;gap:6px;text-align:center}.b43-pic{width:100%;height:126px}.b43-item b{font-size:11.5px;font-weight:900}",
    "gsapTimeline": "var __sub=gsap.timeline();__sub.from('.b43-card',{y:24,opacity:0,duration:0.3},0.08);__sub.to('.b43-bar .mask',{width:'210px',duration:1.25,ease:'steps(22)'},0.25);__sub.from('.b43-item',{y:20,scale:0.86,opacity:0,stagger:0.14,duration:0.36,ease:'back.out(1.6)'},1.68);__sub.timeScale(0.8621);tl.add(__sub,0);tl.to('.fx-bg-media',{scale:1.06,duration:5.8,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "metric-ring-burst",
    "name": "Anel de Progresso Circular + Foto",
    "category": "Dados & Métricas",
    "description": "Anel circular de alta precisão acompanhado de foto hero no topo e número central 100% com brilho.",
    "whenToUse": "Mostrar taxa de aprovação, performance 100%, economia ou meta atingida.",
    "durationSec": 4.2,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Contexto Métrica"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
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
        "L0:bg-photo",
        "L1:photo-header",
        "L2:ring-arc",
        "L3:metric-value"
      ]
    },
    "audio": {
      "suggestedSfx": "confirm",
      "sfxCues": [
        {
          "offsetSec": 0.25,
          "sfxRole": "riser",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_riser_fs-685256-riser-sound-effect-short-wav_ogg",
          "label": "Preenche Anel",
          "vol": 0.34,
          "maxDurationSec": 1
        },
        {
          "offsetSec": 1.25,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "100% Atingido",
          "vol": 0.44
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Contexto",
        "kind": "subject",
        "startSec": 0.12,
        "endSec": 4.2,
        "detail": "Slot hero 16:9"
      },
      {
        "id": "l2",
        "label": "L2 · Anel 100%",
        "kind": "overlay",
        "startSec": 0.25,
        "endSec": 1.35,
        "detail": "Arco completo"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b44-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b44-card\"><div class=\"fx-media-box b44-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"b44-ring\"><svg viewBox=\"0 0 140 140\"><circle cx=\"70\" cy=\"70\" r=\"56\" fill=\"none\" stroke=\"rgba(148,163,184,0.22)\" stroke-width=\"12\"/><circle class=\"fx-accent-stroke b44-arc\" cx=\"70\" cy=\"70\" r=\"56\" fill=\"none\" stroke=\"var(--st-accent)\" stroke-width=\"12\" stroke-linecap=\"round\" transform=\"rotate(-90 70 70)\"/></svg><div class=\"b44-val\"><strong>100%</strong><small>PRECISÃO</small></div></div><p>Áudio, visual e ritmo cravados</p></div></div>",
    "cssTemplate": ".b44-card{width:312px;padding:14px;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}.b44-pic{width:100%;height:124px}.b44-ring{position:relative;width:142px;height:142px}.b44-ring svg{width:100%;height:100%}.b44-arc{stroke-dasharray:352;stroke-dashoffset:352}.b44-val{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}.b44-val strong{font-size:32px;font-weight:900;line-height:1}.b44-val small{font-size:9px;font-weight:900;letter-spacing:0.16em;margin-top:4px}.b44-card p{margin:0;font-size:12px;opacity:0.8}",
    "gsapTimeline": "tl.from('.b44-card',{y:26,opacity:0,duration:0.35},0.12);tl.to('.b44-arc',{strokeDashoffset:0,duration:1.0,ease:'power2.out'},0.25);tl.from('.b44-val',{scale:0.7,opacity:0,duration:0.36,ease:'back.out(1.8)'},1.25);tl.to('.fx-bg-media',{scale:1.06,duration:4.2,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "countdown-urgency",
    "name": "Contador de Urgência + Foto Oferta",
    "category": "Dados & Métricas",
    "description": "Cronômetro digital de urgência combinado com fotografia do produto/oferta e badge de ação imediata.",
    "whenToUse": "Oferta relâmpago, últimas vagas, prazo curto ou chamada de urgência.",
    "durationSec": 4.2,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "16:9",
        "kind": "photo",
        "label": "Foto Oferta Urgente"
      },
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Suave"
      }
    ],
    "camera": {
      "movement": "subtle-push"
    },
    "lighting": {
      "style": "dramatic-rim"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-photo",
        "L1:photo-offer",
        "L2:timer-ticks"
      ]
    },
    "audio": {
      "suggestedSfx": "tick",
      "sfxCues": [
        {
          "offsetSec": 0.3,
          "sfxRole": "tick",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_tick_fs384187_ogg",
          "label": "Tick 01",
          "vol": 0.38
        },
        {
          "offsetSec": 0.9,
          "sfxRole": "tick",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_tick_fs384187_ogg",
          "label": "Tick 02",
          "vol": 0.38
        },
        {
          "offsetSec": 1.5,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Ação Agora",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Foto Oferta",
        "kind": "subject",
        "startSec": 0.12,
        "endSec": 4.2,
        "detail": "Slot hero 16:9"
      },
      {
        "id": "l2",
        "label": "L2 · Timer Regressivo",
        "kind": "typography",
        "startSec": 0.3,
        "endSec": 4.2,
        "detail": "Ticks sincronizados"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage b45-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card b45-box\"><span class=\"fx-pill b45-tag\">⏱ TEMPO LIMITADO</span><div class=\"fx-media-box b45-pic\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20180%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22s%22%20cx%3D%2272%25%22%20cy%3D%2228%25%22%20r%3D%2255%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.45%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url(%23s)%22%2F%3E%20%3Cg%20stroke%3D%22rgba(255%2C255%2C255%2C0.12)%22%20stroke-width%3D%221%22%3E%20%3Cline%20x1%3D%220%22%20y1%3D%2260%22%20x2%3D%22320%22%20y2%3D%2260%22%2F%3E%20%3Cline%20x1%3D%220%22%20y1%3D%22120%22%20x2%3D%22320%22%20y2%3D%22120%22%2F%3E%20%3Cline%20x1%3D%22106%22%20y1%3D%220%22%20x2%3D%22106%22%20y2%3D%22180%22%2F%3E%20%3Cline%20x1%3D%22213%22%20y1%3D%220%22%20x2%3D%22213%22%20y2%3D%22180%22%2F%3E%20%3C%2Fg%3E%20%3Cpath%20d%3D%22M0%20154%20L76%2096%20L142%20136%20L216%2074%20L320%20144%20L320%20180%20L0%20180%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.11)%22%2F%3E%20%3Ccircle%20cx%3D%22242%22%20cy%3D%2248%22%20r%3D%2220%22%20fill%3D%22rgba(255%2C255%2C255%2C0.22)%22%2F%3E%20%3Cg%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.55)%22%20stroke-width%3D%222%22%3E%20%3Cpath%20d%3D%22M14%2028%20V14%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%2014%20H306%20V28%22%2F%3E%20%3Cpath%20d%3D%22M14%20152%20V166%20H28%22%2F%3E%20%3Cpath%20d%3D%22M292%20166%20H306%20V152%22%2F%3E%20%3C%2Fg%3E%20%3Crect%20x%3D%2292%22%20y%3D%2272%22%20width%3D%22136%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.28)%22%2F%3E%20%3Ctext%20x%3D%22160%22%20y%3D%2294%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2211%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.4%22%3EIMAGEM%20CENA%20%C2%B7%2016%3A9%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><div class=\"b45-clock\"><span class=\"fx-card-alt dig d1\">00</span><i>:</i><span class=\"fx-card-alt dig d2\">05</span><i>:</i><span class=\"fx-card-alt dig d3\">00</span></div><strong>GARANTA HOJE</strong></div></div>",
    "cssTemplate": ".b45-box{width:314px;padding:14px;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}.b45-tag{padding:5px 14px;font-size:10px;letter-spacing:0.14em}.b45-pic{width:100%;height:146px}.b45-clock{display:flex;align-items:center;gap:6px}.b45-clock .dig{width:64px;height:56px;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900;font-family:'JetBrains Mono',monospace}.b45-clock i{font-style:normal;font-size:24px;font-weight:900}.b45-box strong{font-size:21px;font-weight:900}",
    "gsapTimeline": "tl.from('.b45-box',{scale:0.9,opacity:0,duration:0.35,ease:'back.out(1.5)'},0.12);tl.fromTo('.b45-clock .d2',{scale:1.18},{scale:1,duration:0.25},0.30);tl.fromTo('.b45-clock .d3',{scale:1.18},{scale:1,duration:0.25},0.90);tl.from('.b45-box strong',{y:14,opacity:0,duration:0.34,ease:'back.out(1.7)'},1.50);tl.to('.fx-bg-media',{scale:1.06,duration:4.2,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "medium-editorial"
  },
  {
    "id": "kinetic-hook-text",
    "name": "Gancho Tipográfico Cinético",
    "category": "Texto Animado",
    "description": "Cena pura de texto de alto impacto com entrada por palavra e carimbo de destaque sincronizado.",
    "whenToUse": "Aberturas fortes, ganchos de retenção e transições de impacto sem poluição visual.",
    "durationSec": 5,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Atmosférico Opcional"
      }
    ],
    "camera": {
      "movement": "dolly-in"
    },
    "lighting": {
      "style": "clean-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-scrim",
        "L1:kicker-pill",
        "L2:kinetic-words",
        "L3:sub-caption"
      ]
    },
    "audio": {
      "suggestedSfx": "impact",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Kicker Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.42,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Palavra 1",
          "vol": 0.32
        },
        {
          "offsetSec": 0.56,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Palavra 2",
          "vol": 0.32
        },
        {
          "offsetSec": 0.7,
          "sfxRole": "impact",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg",
          "label": "Palavra Destaque",
          "vol": 0.42
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Kicker",
        "kind": "typography",
        "startSec": 0.14,
        "endSec": 5,
        "detail": "Badge superior"
      },
      {
        "id": "l2",
        "label": "L2 · Palavras Cinéticas",
        "kind": "typography",
        "startSec": 0.42,
        "endSec": 5,
        "detail": "Cascata sincronizada"
      },
      {
        "id": "l3",
        "label": "L3 · Subtítulo",
        "kind": "typography",
        "startSec": 0.95,
        "endSec": 5,
        "detail": "Apoio editorial"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage kh-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><span class=\"fx-pill kh-kick\">ATENÇÃO</span><div class=\"kh-words\"><span class=\"w w1\">O SEGREDO</span><span class=\"w w2\">ESTÁ</span><span class=\"fx-card w w3\">AQUI</span></div><p class=\"fx-muted kh-sub\">Tipografia cinética com foco total na mensagem</p></div>",
    "cssTemplate": ".kh-root{gap:16px;text-align:center}.kh-kick{position:relative;z-index:2;padding:5px 14px;font-size:10px;letter-spacing:0.16em}.kh-words{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:8px}.kh-words .w{font-size:34px;font-weight:900;line-height:1.05;color:var(--st-surface-text,#FAFAFA)}.kh-words .w3{padding:6px 18px;border-color:var(--st-accent)!important}.kh-sub{position:relative;z-index:2;margin:0;max-width:280px;font-size:12.5px}",
    "gsapTimeline": "tl.from('.kh-kick',{y:-16,opacity:0,duration:0.3,ease:'back.out(1.6)'},0.14);tl.from('.kh-words .w1',{y:24,opacity:0,duration:0.28,ease:'power3.out'},0.42);tl.from('.kh-words .w2',{y:24,opacity:0,duration:0.28,ease:'power3.out'},0.56);tl.from('.kh-words .w3',{scale:1.45,opacity:0,duration:0.26,ease:'power4.in'},0.70);tl.from('.kh-sub',{y:14,opacity:0,duration:0.35,ease:'power2.out'},0.95);tl.to('.fx-bg-media',{scale:1.06,duration:5,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "code-typewriter-card",
    "name": "Bloco de Código Animado",
    "category": "Texto Animado",
    "description": "Janela de código minimalista com digitação sincronizada e destaque progressivo de linha.",
    "whenToUse": "Tutoriais técnicos, demonstração de prompts, APIs ou bastidores de programação.",
    "durationSec": 5,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Estúdio"
      }
    ],
    "camera": {
      "movement": "subtle-push"
    },
    "lighting": {
      "style": "clean-softbox"
    },
    "environment": {
      "backdropType": "dark-studio"
    },
    "motion": {
      "zLayers": [
        "L0:bg-scrim",
        "L1:terminal-card",
        "L2:code-lines"
      ]
    },
    "audio": {
      "suggestedSfx": "typing",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Terminal Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.45,
          "sfxRole": "typing",
          "sfxAssetId": "assets_audio_sfx_typing_mixkit_1392_fast_laptop_typing_ogg",
          "label": "Digitando Código",
          "vol": 0.36,
          "maxDurationSec": 1.5
        },
        {
          "offsetSec": 2.05,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Execução OK",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Janela Terminal",
        "kind": "subject",
        "startSec": 0.14,
        "endSec": 5,
        "detail": "Entrada limpa"
      },
      {
        "id": "l2",
        "label": "L2 · Linhas de Código",
        "kind": "typography",
        "startSec": 0.45,
        "endSec": 2,
        "detail": "4 linhas em sequência"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage ct-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card ct-win\"><div class=\"ct-head\"><span>scene.ts</span><small>TS</small></div><pre class=\"ct-code\"><span class=\"ln l1\">const scene = createWorld('3d');</span><span class=\"ln l2\">scene.setFog(0x09090b, 0.06);</span><span class=\"ln l3\">hero.play('walk-cycle');</span><span class=\"ln l4\">renderTimeline(tl, { fps: 60 });</span></pre></div></div>",
    "cssTemplate": ".ct-root{gap:12px}.ct-win{position:relative;z-index:2;width:316px;padding:16px;display:flex;flex-direction:column;gap:12px}.ct-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;opacity:0.75}.ct-code{margin:0;display:flex;flex-direction:column;gap:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;line-height:1.45;white-space:pre-wrap}.ct-code .ln{padding:4px 8px;border-radius:6px;background:rgba(255,255,255,0.05)}",
    "gsapTimeline": "tl.from('.ct-win',{y:32,scale:0.94,opacity:0,duration:0.38,ease:'back.out(1.4)'},0.14);tl.from('.ct-code .ln',{x:-14,opacity:0,stagger:0.36,duration:0.28,ease:'power2.out'},0.45);tl.to('.ct-code .l4',{borderLeft:'3px solid var(--st-accent,#E4E4E7)',duration:0.25},2.05);tl.to('.fx-bg-media',{scale:1.06,duration:5,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "topic-cascade-list",
    "name": "Lista de Tópicos em Cascata",
    "category": "Texto Animado",
    "description": "Cena pura de tópicos/checklist entrando em cascata com som tátil em cada item.",
    "whenToUse": "Resumos, 3 passos, benefícios ou listas de tópicos com leitura rápida.",
    "durationSec": 5,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Limpo"
      }
    ],
    "camera": {
      "movement": "static"
    },
    "lighting": {
      "style": "clean-softbox"
    },
    "environment": {
      "backdropType": "studio-clean"
    },
    "motion": {
      "zLayers": [
        "L0:bg-scrim",
        "L1:title",
        "L2:topic-items"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.14,
          "sfxRole": "paper",
          "sfxAssetId": "assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg",
          "label": "Título Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.5,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Tópico 1",
          "vol": 0.35
        },
        {
          "offsetSec": 0.9,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Tópico 2",
          "vol": 0.35
        },
        {
          "offsetSec": 1.3,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Tópico 3",
          "vol": 0.35
        },
        {
          "offsetSec": 1.75,
          "sfxRole": "confirm",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg",
          "label": "Checklist Completo",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Título",
        "kind": "typography",
        "startSec": 0.14,
        "endSec": 5,
        "detail": "Cabeçalho"
      },
      {
        "id": "l2",
        "label": "L2 · 3 Tópicos",
        "kind": "typography",
        "startSec": 0.5,
        "endSec": 5,
        "detail": "Cascata 0.4s"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage tc-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><h2 class=\"fx-title tc-title\">3 Pilares do Vídeo</h2><div class=\"tc-list\"><div class=\"fx-card-alt tc-item t1\"><b>01</b><span>Gancho nos 2 primeiros segundos</span></div><div class=\"fx-card-alt tc-item t2\"><b>02</b><span>Ritmo visual e som sincronizado</span></div><div class=\"fx-card-alt tc-item t3\"><b>03</b><span>Chamada clara para ação</span></div></div></div>",
    "cssTemplate": ".tc-root{gap:18px}.tc-title{position:relative;z-index:2;margin:0;font-size:24px;font-weight:900;text-align:center}.tc-list{position:relative;z-index:2;width:308px;display:flex;flex-direction:column;gap:12px}.tc-item{display:flex;align-items:center;gap:12px;padding:14px 16px;font-size:13px;font-weight:700}.tc-item b{color:var(--st-accent,#E4E4E7);font-size:15px;font-weight:900}",
    "gsapTimeline": "tl.from('.tc-title',{y:20,opacity:0,duration:0.32,ease:'power3.out'},0.14);tl.from('.tc-item',{x:-22,opacity:0,stagger:0.40,duration:0.32,ease:'back.out(1.5)'},0.50);tl.to('.fx-bg-media',{scale:1.06,duration:5,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "stage-2d-character-story",
    "name": "Palco 2D · Personagem & História",
    "category": "Mundos & Personagens",
    "description": "Palco narrativo 2D com cenário em paralaxe, personagem articulado e balão de fala sincronizado.",
    "whenToUse": "Histórias animadas, desenhos, explicações guiadas por personagem e diálogos.",
    "durationSec": 5,
    "energyLevel": "medium",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "bg",
        "aspectRatio": "9:16",
        "kind": "photo",
        "label": "Fundo Cenário 2D"
      }
    ],
    "camera": {
      "movement": "pan"
    },
    "lighting": {
      "style": "clean-softbox"
    },
    "environment": {
      "backdropType": "parallax-2d"
    },
    "motion": {
      "zLayers": [
        "L0:parallax-bg",
        "L1:character-rig",
        "L2:speech-bubble"
      ]
    },
    "audio": {
      "suggestedSfx": "pop",
      "sfxCues": [
        {
          "offsetSec": 0.16,
          "sfxRole": "whoosh",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg",
          "label": "Personagem Entra",
          "vol": 0.34
        },
        {
          "offsetSec": 0.65,
          "sfxRole": "pop",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
          "label": "Balão de Fala",
          "vol": 0.38
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Personagem Rigado 2D",
        "kind": "subject",
        "startSec": 0.16,
        "endSec": 5,
        "detail": "Walk / Talk"
      },
      {
        "id": "l2",
        "label": "L2 · Balão Narrativo",
        "kind": "typography",
        "startSec": 0.65,
        "endSec": 5,
        "detail": "Texto sincronizado"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage s2d-root\"><img class=\"fx-bg-media\" data-media-slot=\"bg\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20360%20640%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2327272A%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3CradialGradient%20id%3D%22r1%22%20cx%3D%2225%25%22%20cy%3D%2222%25%22%20r%3D%2248%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23D4D4D8%22%20stop-opacity%3D%220.35%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3CradialGradient%20id%3D%22r2%22%20cx%3D%2280%25%22%20cy%3D%2276%25%22%20r%3D%2252%25%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2310B981%22%20stop-opacity%3D%220.28%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2309090B%22%20stop-opacity%3D%220%22%2F%3E%20%3C%2FradialGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r1)%22%2F%3E%20%3Crect%20width%3D%22360%22%20height%3D%22640%22%20fill%3D%22url(%23r2)%22%2F%3E%20%3Cpath%20d%3D%22M0%20470%20Q90%20390%20180%20440%20T360%20410%20L360%20640%20L0%20640%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.06)%22%2F%3E%20%3C%2Fsvg%3E\" alt=\"\"/><div class=\"fx-scrim\"></div><div class=\"fx-card s2d-bubble\">Vamos construir sua história!</div><div class=\"s2d-char\"><svg viewBox=\"0 0 140 200\" width=\"140\" height=\"200\"><g transform=\"translate(70,100)\"><rect x=\"-22\" y=\"-26\" width=\"44\" height=\"60\" rx=\"12\" fill=\"var(--st-primary,#52525B)\"/><circle cx=\"0\" cy=\"-50\" r=\"22\" fill=\"var(--st-accent,#E4E4E7)\"/><circle cx=\"-7\" cy=\"-53\" r=\"2.8\" fill=\"#09090B\"/><circle cx=\"7\" cy=\"-53\" r=\"2.8\" fill=\"#09090B\"/><rect x=\"-5\" y=\"-43\" width=\"10\" height=\"4\" rx=\"2\" fill=\"#09090B\"/></g></svg></div></div>",
    "cssTemplate": ".s2d-root{gap:12px;justify-content:flex-end;padding-bottom:28px}.s2d-bubble{position:relative;z-index:2;max-width:290px;padding:14px 18px;font-size:15px;font-weight:800;text-align:center}.s2d-char{position:relative;z-index:2;display:flex;justify-content:center}",
    "gsapTimeline": "tl.from('.s2d-char',{x:-40,opacity:0,duration:0.42,ease:'power3.out'},0.16);tl.from('.s2d-bubble',{scale:0.78,opacity:0,duration:0.32,ease:'back.out(1.7)'},0.65);tl.to('.fx-bg-media',{scale:1.06,duration:5,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  {
    "id": "stage-3d-world-camera",
    "name": "Palco 3D · Mundo & Câmera Virtual",
    "category": "Mundos & Personagens",
    "description": "Cena 3D procedural com terreno, iluminação de 3 pontos, objetos geométricos e movimento de câmera.",
    "whenToUse": "Documentários, visualizações espaciais, aberturas 3D e cenas de longa/curta-metragem.",
    "durationSec": 5,
    "energyLevel": "high",
    "supportsMedia": true,
    "mediaSlots": [
      {
        "slot": "hero",
        "aspectRatio": "1:1",
        "kind": "photo",
        "label": "Referência Mundo 3D"
      }
    ],
    "camera": {
      "movement": "orbit"
    },
    "lighting": {
      "style": "three-point"
    },
    "environment": {
      "backdropType": "3d-world"
    },
    "motion": {
      "zLayers": [
        "L0:3d-canvas",
        "L1:camera-rig",
        "L2:hud-title"
      ]
    },
    "audio": {
      "suggestedSfx": "riser",
      "sfxCues": [
        {
          "offsetSec": 0,
          "sfxRole": "riser",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_riser_fs-685256-riser-sound-effect-short-wav_ogg",
          "label": "Abertura Espacial",
          "vol": 0.3,
          "maxDurationSec": 0.6
        },
        {
          "offsetSec": 0.6,
          "sfxRole": "impact",
          "sfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg",
          "label": "Foco no Objeto 3D",
          "vol": 0.4
        }
      ]
    },
    "timelineLayers": [
      {
        "id": "l1",
        "label": "L1 · Câmera Orbit 3D",
        "kind": "camera",
        "startSec": 0,
        "endSec": 5,
        "detail": "Three.js + FogExp2"
      },
      {
        "id": "l2",
        "label": "L2 · Título HUD",
        "kind": "typography",
        "startSec": 0.6,
        "endSec": 5,
        "detail": "Legenda de cena"
      }
    ],
    "htmlTemplate": "<div class=\"fx-stage s3d-root\"><div class=\"fx-media-box s3d-preview\"><img class=\"fx-media-img\" data-media-slot=\"hero\" src=\"data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%20%3Cdefs%3E%20%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2352525B%22%2F%3E%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2318181B%22%2F%3E%20%3C%2FlinearGradient%3E%20%3C%2Fdefs%3E%20%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22url(%23g)%22%2F%3E%20%3Cpath%20d%3D%22M0%20164%20L54%20108%20L104%20146%20L148%2092%20L200%20144%20L200%20200%20L0%20200%20Z%22%20fill%3D%22rgba(255%2C255%2C255%2C0.13)%22%2F%3E%20%3Ccircle%20cx%3D%22144%22%20cy%3D%2256%22%20r%3D%2218%22%20fill%3D%22rgba(255%2C255%2C255%2C0.24)%22%2F%3E%20%3Crect%20x%3D%2234%22%20y%3D%2284%22%20width%3D%22132%22%20height%3D%2230%22%20rx%3D%2215%22%20fill%3D%22rgba(9%2C9%2C11%2C0.72)%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.26)%22%2F%3E%20%3Ctext%20x%3D%22100%22%20y%3D%22103%22%20fill%3D%22%23FAFAFA%22%20font-family%3D%22sans-serif%22%20font-size%3D%2210%22%20font-weight%3D%22800%22%20text-anchor%3D%22middle%22%20letter-spacing%3D%221.2%22%3ECENA%3C%2Ftext%3E%20%3C%2Fsvg%3E\" alt=\"\"/></div><span class=\"fx-pill s3d-tag\">CÂMERA 3D · ORBIT</span><h2 class=\"fx-title s3d-title\">Mundo 3D Procedural</h2></div>",
    "cssTemplate": ".s3d-root{gap:16px;text-align:center}.s3d-preview{width:240px;height:240px;border-radius:20px}.s3d-tag{padding:5px 14px;font-size:10px;letter-spacing:0.15em}.s3d-title{margin:0;font-size:22px;font-weight:900}",
    "gsapTimeline": "tl.from('.s3d-preview',{scale:0.86,opacity:0,duration:0.6,ease:'power3.out'},0);tl.from('.s3d-tag,.s3d-title',{y:18,opacity:0,stagger:0.12,duration:0.35,ease:'power2.out'},0.60);tl.to('.fx-bg-media',{scale:1.06,duration:5,ease:'none'},0);",
    "source": "builtin",
    "pacingTier": "rich-multi-step"
  },
  ...OPUS_NATIVE_EFFECTS,
];
