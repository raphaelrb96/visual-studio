import {
  VideoStyleId,
  ThreeScenePreset,
  Canvas2DEffectMode,
} from '@/types/generative-motion';

export type ColorPaletteId =
  | 'neon-cyber'
  | 'gold-luxury'
  | 'crimson-fire'
  | 'emerald-growth'
  | 'ocean-breeze'
  | 'sunset-gradient'
  | 'monochrome-steel'
  | 'pastel-dream'
  | 'vintage-retro'
  | 'chalk-classic';

export interface ColorPaletteDefinition {
  id: ColorPaletteId;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  description: string;
}

export const COLOR_PALETTES: ColorPaletteDefinition[] = [
  {
    id: 'neon-cyber',
    name: 'Ciano & Violeta Neon',
    primaryColor: '#06b6d4',
    secondaryColor: '#6366f1',
    accentColor: '#a855f7',
    description: 'Vibrante, tecnológico e futurista.',
  },
  {
    id: 'gold-luxury',
    name: 'Ouro & Âmbar Imperial',
    primaryColor: '#facc15',
    secondaryColor: '#f59e0b',
    accentColor: '#fef08a',
    description: 'Riqueza, autoridade e destaque máximo.',
  },
  {
    id: 'crimson-fire',
    name: 'Escarlate & Fogo',
    primaryColor: '#ef4444',
    secondaryColor: '#f97316',
    accentColor: '#fee2e2',
    description: 'Urgência, energia e quebra de padrão.',
  },
  {
    id: 'emerald-growth',
    name: 'Esmeralda & Menta',
    primaryColor: '#10b981',
    secondaryColor: '#059669',
    accentColor: '#6ee7b7',
    description: 'Escala, lucro e tecnologia sustentável.',
  },
  {
    id: 'ocean-breeze',
    name: 'Azul Cobalto & Celeste',
    primaryColor: '#38bdf8',
    secondaryColor: '#2563eb',
    accentColor: '#bae6fd',
    description: 'Confiança empresarial e precisão técnica.',
  },
  {
    id: 'sunset-gradient',
    name: 'Pôr do Sol & Pêssego',
    primaryColor: '#f43f5e',
    secondaryColor: '#fb923c',
    accentColor: '#fde047',
    description: 'Criativo, envolvente e dinâmico.',
  },
  {
    id: 'monochrome-steel',
    name: 'Aço & Grafite Puro',
    primaryColor: '#ffffff',
    secondaryColor: '#94a3b8',
    accentColor: '#38bdf8',
    description: 'Minimalismo sofisticado e elegância sóbria.',
  },
  {
    id: 'pastel-dream',
    name: 'Pastel Orgânico & Craft',
    primaryColor: '#fb923c',
    secondaryColor: '#34d399',
    accentColor: '#f472b6',
    description: 'Calmo, suave e artesanal.',
  },
  {
    id: 'vintage-retro',
    name: 'Retrô 80s / 90s',
    primaryColor: '#ec4899',
    secondaryColor: '#3b82f6',
    accentColor: '#facc15',
    description: 'Nostálgico, pop e expressivo.',
  },
  {
    id: 'chalk-classic',
    name: 'Giz Branco & Limão',
    primaryColor: '#f8fafc',
    secondaryColor: '#fde047',
    accentColor: '#67e8f9',
    description: 'Clássico de quadro negro e esquema de aula.',
  },
];

export interface VideoStyleDefinition {
  id: VideoStyleId;
  name: string;
  tagline: string;
  badge: string;
  sampleImageUrl: string;
  backgroundCss: string;
  fontClass: string;
  cardClass: string;
  defaultThreeMode: ThreeScenePreset;
  defaultCanvasMode: Canvas2DEffectMode;
  wireframeThree: boolean;
  flatShadingThree: boolean;
  stageFilterCss: string;
  overlayPattern:
    | 'none'
    | 'pixel-grid'
    | 'comic-halftone'
    | 'chalk-texture'
    | 'blueprint-grid'
    | 'vhs-scanlines'
    | 'riso-grain'
    | 'tilt-shift'
    | 'paper-grain'
    | 'crimson-relief';
  aiPromptDirective: string;
}

export const VIDEO_STYLES: VideoStyleDefinition[] = [
  {
    id: 'editorial-vox',
    name: 'Editorial Vox',
    tagline: 'Documentário investigativo com recortes e colagens jornalísticas.',
    badge: 'Documentário',
    sampleImageUrl: '/styles/editorial-vox.svg',
    backgroundCss: 'linear-gradient(160deg, #0f172a 0%, #020617 100%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-slate-950/90 border-2 border-amber-400/80 shadow-[12px_12px_0px_rgba(250,204,21,0.28)]',
    defaultThreeMode: 'floating-monoliths',
    defaultCanvasMode: 'aurora-waves',
    wireframeThree: false,
    flatShadingThree: false,
    stageFilterCss: 'contrast(1.06) saturate(1.05)',
    overlayPattern: 'paper-grain',
    aiPromptDirective:
      'Estilo Editorial Vox: Use fundos escuros editoriais, blocos tipo recorte de jornal, números grandes, diagramas e dados analíticos.',
  },
  {
    id: 'cyber-3d',
    name: 'Cyber 3D Neon',
    tagline: 'Glassmorphism futurista, HUDs holográficos e redes neurais WebGL.',
    badge: 'Tech / IA',
    sampleImageUrl: '/styles/cyber-3d.svg',
    backgroundCss: 'radial-gradient(circle at 50% 20%, #1e1b4b 0%, #030712 85%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-slate-950/75 backdrop-blur-xl border border-cyan-400/50 shadow-[0_0_55px_rgba(6,182,212,0.28)]',
    defaultThreeMode: 'neural-network',
    defaultCanvasMode: 'energy-beams',
    wireframeThree: true,
    flatShadingThree: false,
    stageFilterCss: 'contrast(1.08) saturate(1.18)',
    overlayPattern: 'none',
    aiPromptDirective:
      'Estilo Cyber 3D Neon: Crie cards glassmorphism translúcidos, bordas neon com brilho vibrante, métricas de alto impacto (ex: +380% velocidade, 99.9% uptime) e diagramas holográficos. NUNCA gere controles de player de vídeo, tempo decorrido ou FPS.',
  },
  {
    id: 'pixel-art',
    name: 'Pixel Art 16-Bit',
    tagline: 'Estética retrô arcade com bordas em degraus e blocos voxel.',
    badge: 'Arcade 16-Bit',
    sampleImageUrl: '/styles/pixel-art.svg',
    backgroundCss: 'linear-gradient(180deg, #111827 0%, #090d16 100%)',
    fontClass: 'font-mono',
    cardClass:
      'bg-[#13192b] border-4 border-emerald-400 rounded-none shadow-[10px_10px_0px_#000000]',
    defaultThreeMode: 'voxel-blocks',
    defaultCanvasMode: 'pixel-particles',
    wireframeThree: false,
    flatShadingThree: true,
    stageFilterCss: 'contrast(1.15) saturate(1.25)',
    overlayPattern: 'pixel-grid',
    aiPromptDirective:
      'Estilo Pixel Art 16-Bit: Cantos retos (rounded-none), bordas de 4px, sombras duras (shadow-[8px_8px_0_#000]), fonte mono em caixa alta e ícones pixelados.',
  },
  {
    id: 'comic-art',
    name: 'Comic Art / HQ',
    tagline: 'Quadrinhos pop com contornos pretos grossos e retícula halftone.',
    badge: 'Quadrinhos',
    sampleImageUrl: '/styles/comic-art.svg',
    backgroundCss: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-amber-400 text-slate-950 border-[5px] border-black rounded-2xl shadow-[12px_12px_0px_#000000]',
    defaultThreeMode: 'orbital-rings',
    defaultCanvasMode: 'halftone-pulse',
    wireframeThree: false,
    flatShadingThree: true,
    stageFilterCss: 'contrast(1.2) saturate(1.3)',
    overlayPattern: 'comic-halftone',
    aiPromptDirective:
      'Estilo Comic Art HQ: Bordas pretas grossas (border-[5px] border-black), sombras duras (shadow-[12px_12px_0_#000]), cores pop saturadas e caixas de fala de HQ.',
  },
  {
    id: 'lego-style',
    name: 'Lego Brick Style',
    tagline: 'Blocos plásticos modulares brilhantes com pinos e cores vivas.',
    badge: 'Blocos 3D',
    sampleImageUrl: '/styles/lego-style.svg',
    backgroundCss: 'linear-gradient(160deg, #1d4ed8 0%, #0f172a 100%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-red-600 border-b-8 border-r-8 border-red-900 rounded-xl shadow-2xl',
    defaultThreeMode: 'voxel-blocks',
    defaultCanvasMode: 'pixel-particles',
    wireframeThree: false,
    flatShadingThree: false,
    stageFilterCss: 'saturate(1.35) contrast(1.08)',
    overlayPattern: 'none',
    aiPromptDirective:
      'Estilo Lego Brick: Caixas modulares com acabamento plástico brilhante, bordas inferiores grossas simulando encaixe e cores puras saturadas.',
  },
  {
    id: 'claymation',
    name: 'Claymation / Massinha',
    tagline: 'Modelagem tátil em argila com cantos macios e sombras orgânicas.',
    badge: 'Stop-Motion',
    sampleImageUrl: '/styles/claymation.svg',
    backgroundCss: 'linear-gradient(160deg, #292524 0%, #1c1917 100%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-stone-800/95 rounded-[44px] border-4 border-orange-300/40 shadow-[inset_0_8px_16px_rgba(255,255,255,0.2),0_24px_45px_rgba(0,0,0,0.6)]',
    defaultThreeMode: 'floating-monoliths',
    defaultCanvasMode: 'cosmic-dust',
    wireframeThree: false,
    flatShadingThree: false,
    stageFilterCss: 'saturate(1.12) contrast(1.02)',
    overlayPattern: 'paper-grain',
    aiPromptDirective:
      'Estilo Claymation: Formas ultra arredondadas (rounded-[40px]), sombras internas suaves que parecem argila modelada à mão e tons orgânicos.',
  },
  {
    id: 'paper-cutout',
    name: 'Paper Cutout',
    tagline: 'Camadas artesanais de papel colorido com profundidade de sombra.',
    badge: 'Papel Craft',
    sampleImageUrl: '/styles/paper-cutout.svg',
    backgroundCss: 'linear-gradient(180deg, #1f2937 0%, #111827 100%)',
    fontClass: 'font-serif',
    cardClass:
      'bg-[#fef3c7] text-slate-900 border-2 border-amber-200 shadow-[0_24px_50px_rgba(0,0,0,0.75)] rounded-2xl',
    defaultThreeMode: 'floating-monoliths',
    defaultCanvasMode: 'aurora-waves',
    wireframeThree: false,
    flatShadingThree: true,
    stageFilterCss: 'contrast(1.04) sepia(0.08)',
    overlayPattern: 'paper-grain',
    aiPromptDirective:
      'Estilo Paper Cutout: Camadas de papel sobrepostas, sombras projetadas profundas e leve rotação como recortes artesanais.',
  },
  {
    id: 'retro-anime',
    name: 'Retro Anime 90s',
    tagline: 'Estética cel-shading anos 90, brilho VHS e speedlines cinéticas.',
    badge: 'Anime 90s',
    sampleImageUrl: '/styles/retro-anime.svg',
    backgroundCss: 'linear-gradient(180deg, #1e1b4b 0%, #090514 100%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-indigo-950/85 border-2 border-rose-400/80 shadow-[0_0_35px_rgba(244,63,94,0.4)]',
    defaultThreeMode: 'data-vortex',
    defaultCanvasMode: 'anime-speedlines',
    wireframeThree: false,
    flatShadingThree: false,
    stageFilterCss: 'contrast(1.12) saturate(1.22) blur(0.2px)',
    overlayPattern: 'vhs-scanlines',
    aiPromptDirective:
      'Estilo Retro Anime 90s: Painéis dramáticos inspirados em mecha/anime clássico com barras diagonais e visual VHS analógico.',
  },
  {
    id: 'low-poly-3d',
    name: 'Low Poly 3D',
    tagline: 'Geometrias facetadas angulares, triângulos e iluminação flat.',
    badge: 'Facetado 3D',
    sampleImageUrl: '/styles/low-poly-3d.svg',
    backgroundCss: 'linear-gradient(150deg, #0f172a 0%, #1e1b4b 100%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-slate-900/90 border-2 border-teal-400/60 shadow-[0_20px_50px_rgba(20,184,166,0.22)]',
    defaultThreeMode: 'low-poly-terrain',
    defaultCanvasMode: 'cosmic-dust',
    wireframeThree: false,
    flatShadingThree: true,
    stageFilterCss: 'contrast(1.1) saturate(1.15)',
    overlayPattern: 'none',
    aiPromptDirective:
      'Estilo Low Poly 3D: Layouts angulares facetados, triângulos e polígonos nítidos em SVG e Three.js flat-shaded.',
  },
  {
    id: 'risograph',
    name: 'Risograph Print',
    tagline: 'Impressão com granulação intensa e cores sobrepostas fluorescentes.',
    badge: 'Print Art',
    sampleImageUrl: '/styles/risograph.svg',
    backgroundCss: 'linear-gradient(180deg, #18181b 0%, #09090b 100%)',
    fontClass: 'font-serif',
    cardClass:
      'bg-[#faf5e8] text-slate-950 border-2 border-pink-500 shadow-[8px_8px_0px_#2563eb]',
    defaultThreeMode: 'orbital-rings',
    defaultCanvasMode: 'halftone-pulse',
    wireframeThree: true,
    flatShadingThree: true,
    stageFilterCss: 'contrast(1.14) saturate(1.2)',
    overlayPattern: 'riso-grain',
    aiPromptDirective:
      'Estilo Risograph Print: Efeito de gráfica em papel creme com tintas fluorescentes sobrepostas e leve registro deslocado.',
  },
  {
    id: 'miniature-diorama',
    name: 'Miniature Diorama',
    tagline: 'Maquete isométrica aconchegante com efeito de foco tilt-shift.',
    badge: 'Tilt-Shift',
    sampleImageUrl: '/styles/miniature-diorama.svg',
    backgroundCss: 'linear-gradient(180deg, #1e293b 0%, #0c1220 100%)',
    fontClass: 'font-sans',
    cardClass:
      'bg-slate-900/90 border border-amber-300/40 rounded-3xl shadow-[0_30px_60px_rgba(0,0,0,0.8)]',
    defaultThreeMode: 'voxel-blocks',
    defaultCanvasMode: 'cosmic-dust',
    wireframeThree: false,
    flatShadingThree: false,
    stageFilterCss: 'saturate(1.25) contrast(1.06)',
    overlayPattern: 'tilt-shift',
    aiPromptDirective:
      'Estilo Miniature Diorama: Perspectiva isométrica de maquete com iluminação de estúdio quente e desfoque suave.',
  },
  {
    id: 'chalkboard',
    name: 'Chalkboard (Quadro Negro)',
    tagline: 'Lousa escolar escura com ilustrações feitas a giz explicativo.',
    badge: 'Lousa & Giz',
    sampleImageUrl: '/styles/chalkboard.svg',
    backgroundCss: 'radial-gradient(circle at center, #1e2d24 0%, #0d1511 100%)',
    fontClass: 'font-serif',
    cardClass:
      'bg-[#131d17]/90 border-2 border-dashed border-white/60 rounded-2xl shadow-xl',
    defaultThreeMode: 'neural-network',
    defaultCanvasMode: 'chalk-dust',
    wireframeThree: true,
    flatShadingThree: true,
    stageFilterCss: 'contrast(1.05) saturate(0.9)',
    overlayPattern: 'chalk-texture',
    aiPromptDirective:
      'Estilo Chalkboard: Lousa verde escura com diagramas e títulos que parecem desenhados a giz branco e amarelo.',
  },
  {
    id: 'blueprint',
    name: 'Blueprint (Planta Técnica)',
    tagline: 'Projeto de engenharia em azul cobalto com linhas e cotas milimetradas.',
    badge: 'Engenharia',
    sampleImageUrl: '/styles/blueprint.svg',
    backgroundCss: 'linear-gradient(180deg, #0a2463 0%, #06163d 100%)',
    fontClass: 'font-mono',
    cardClass:
      'bg-[#0a2463]/85 border-2 border-cyan-300/75 rounded-none shadow-[0_0_30px_rgba(56,189,248,0.2)]',
    defaultThreeMode: 'cyber-grid',
    defaultCanvasMode: 'blueprint-scan',
    wireframeThree: true,
    flatShadingThree: true,
    stageFilterCss: 'contrast(1.1)',
    overlayPattern: 'blueprint-grid',
    aiPromptDirective:
      'Estilo Blueprint: Estética de planta técnica azul cobalto com grid, medidas, cotas e linhas finas tracejadas.',
  },
  {
    id: 'relieve-rojo',
    name: 'Relieve-Rojo',
    tagline: 'Alto relevo escultural dramático em carmesim profundo e preto obsidiana.',
    badge: 'Alto Relevo',
    sampleImageUrl: '/styles/relieve-rojo.svg',
    backgroundCss: 'radial-gradient(circle at 30% 20%, #7f1d1d 0%, #1a0404 55%, #070101 100%)',
    fontClass: 'font-serif',
    cardClass:
      'bg-gradient-to-br from-[#450a0a]/95 to-[#180303]/95 border-2 border-red-500/60 rounded-3xl shadow-[inset_0_4px_12px_rgba(255,150,150,0.25),0_25px_55px_rgba(0,0,0,0.9)]',
    defaultThreeMode: 'floating-monoliths',
    defaultCanvasMode: 'energy-beams',
    wireframeThree: false,
    flatShadingThree: false,
    stageFilterCss: 'contrast(1.22) saturate(1.15)',
    overlayPattern: 'crimson-relief',
    aiPromptDirective:
      'Estilo Relieve-Rojo: Monocromático em carmesim profundo (#ef4444, #7f1d1d) e preto, com alto relevo e iluminação lateral dramática.',
  },
];

export function getVideoStyleById(styleId?: string): VideoStyleDefinition {
  return VIDEO_STYLES.find((s) => s.id === styleId) || VIDEO_STYLES[0];
}

export function getColorPaletteById(paletteId?: string): ColorPaletteDefinition {
  return COLOR_PALETTES.find((p) => p.id === paletteId) || COLOR_PALETTES[0];
}
