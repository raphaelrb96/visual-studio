/**
 * Visual Studio v11.0 — Engine 100% 2D Editorial de Objetos & Elementos (Dual-Color + Micro-Animações)
 *
 * Arquitetura v11.0 (ZERO WebGL / ZERO Three.js / ZERO injeção automática de logomarca):
 * - '2d-vector': Ilustrações vetoriais 2D de alta sofisticação (gradientes em 3 camadas, sombras de contato,
 *   micro-animações internas sincronizadas com `t`, e acabamento dos 27 Temas & Estilos).
 * - 'ultrarealistic-cutout': Slot leve para fotos reais/produtos recortados em PNG.
 * - Suporte a vetores CC0 importados da Iconify API (`customSvgMarkup`).
 *
 * Sistema Dual-Color v11.0:
 * - CORES FIÉIS (imutáveis): alumínio, grafite, madeira, papel, vidro, lente óptica e fogo natural.
 * - ATRIBUTOS VARIÁVEIS DA MARCA: telas, faixas, gráficos, botões, fitas, LEDs e badges herdam a Marca Ativa
 *   Global (com fallback prata/cinza neutro quando sem marca — zero azul, zero dourado).
 */
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  contrastOnHex,
  hexToRgba,
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  shadeHex,
  type BrandColorInput,
} from '@/lib/studio-2d';

/** Mantemos aliases legados no union para compatibilidade com Firestore/modelos antigos, renderizando tudo em 2D */
export type ObjectRenderMode =
  | '2d-vector'
  | 'ultrarealistic-cutout'
  | '3d-procedural'
  | '3d-model-gltf';

export type ObjectRealismTier = 'flat-2d' | 'cartoon' | 'stylized-3d' | 'ultrarealistic';
export type ObjectComplexity = 'simple' | 'complex';
export type ObjectMotionBehavior = 'static' | 'animated';
export type StudioAssetScope = 'global' | 'brand';

export type ObjectMotionPreset =
  | 'none'
  | 'float'
  | 'spin-3d'
  | 'orbit-pulse'
  | 'bounce-pop'
  | 'draw-stroke'
  | 'pendulum';

export type ProceduralObjectKind =
  | 'prop-laptop'
  | 'prop-rocket'
  | 'prop-microphone'
  | 'prop-book'
  | 'prop-cinema-camera'
  | 'prop-planet-rings'
  | 'prop-smartphone'
  | 'prop-chart-card'
  | 'prop-trophy'
  | 'prop-gear-system'
  | 'prop-spaceship'
  | 'prop-studio-desk'
  | 'prop-geometric-totem'
  | 'prop-megaphone'
  | 'prop-clapperboard'
  | 'prop-lightbulb'
  | 'prop-checklist'
  | 'prop-pix-card'
  | 'prop-custom-svg';

export interface ProceduralObjectBlueprint {
  id: string;
  name?: string;
  label: string;
  category?: string;
  description?: string;
  tags?: string[];
  kind: ProceduralObjectKind;
  renderMode?: ObjectRenderMode;
  realismTier?: ObjectRealismTier;
  complexity?: ObjectComplexity;
  motionBehavior?: ObjectMotionBehavior;
  motionPreset?: ObjectMotionPreset;
  primaryColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  scale?: number;
  /** Escopo do ativo na Biblioteca de Mídia: global da plataforma ou exclusivo de uma marca */
  scope?: StudioAssetScope;
  brandId?: string | null;
  /** URL de PNG recortado / produto real para renderMode === 'ultrarealistic-cutout' */
  mediaUrl?: string;
  /** SVG inline importado do buscador Iconify CC0 ou gerado pela IA */
  customSvgMarkup?: string;
  /** Crédito/origem opcional (ex.: Iconify CC0) */
  sourceCredit?: string;
  /** Prompt de IA sugerido para gerar variações sob demanda */
  aiPrompt?: string;
}

export const BUILTIN_PROCEDURAL_OBJECTS: ProceduralObjectBlueprint[] = [
  {
    id: 'obj-laptop-studio',
    name: 'Laptop Editorial de Estúdio (2D)',
    label: 'Laptop Studio',
    category: 'Tecnologia & UI',
    description:
      'Chassi fiel em alumínio escovado com tela animada de timeline/código e selo de logomarca na cor da marca ativa.',
    tags: ['laptop', 'codigo', 'ia', 'workspace', 'generico', '2d'],
    kind: 'prop-laptop',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-smartphone-916',
    name: 'Smartphone Vertical 9:16 (2D)',
    label: 'Smartphone 9:16',
    category: 'Tecnologia & UI',
    description:
      'Moldura fiel em titânio grafite com feed vertical animado, botão de ação e logomarca adaptados à marca ativa.',
    tags: ['celular', 'reels', 'shorts', 'social', 'generico', '2d'],
    kind: 'prop-smartphone',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'pendulum',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#09090B',
    scale: 1,
  },
  {
    id: 'obj-cinema-camera',
    name: 'Câmera de Cinema & Estúdio (2D)',
    label: 'Câmera Cinema',
    category: 'Produção & Mídia',
    description:
      'Corpo metálico e lente óptica fiéis com anel de foco girando, LED REC piscando e faixa lateral da marca.',
    tags: ['camera', 'cinema', 'video', 'producao', 'documentario'],
    kind: 'prop-cinema-camera',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1.02,
  },
  {
    id: 'obj-clapperboard',
    name: 'Claquete Cinematográfica Animada (2D)',
    label: 'Claquete 2D',
    category: 'Produção & Mídia',
    description:
      'Base grafite clássica com braço articulado batendo no ritmo do vídeo, listras e selo oficial na cor da marca.',
    tags: ['claquete', 'filme', 'acao', 'roteiro', 'generico'],
    kind: 'prop-clapperboard',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'bounce-pop',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-microphone-pro',
    name: 'Microfone Condensador Podcast (2D)',
    label: 'Microfone Pro',
    category: 'Produção & Mídia',
    description:
      'Grade metálica e braço articulado fiéis com ondas sonoras concêntricas e anel luminoso na cor da marca.',
    tags: ['microfone', 'podcast', 'audio', 'narracao', 'voz'],
    kind: 'prop-microphone',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'orbit-pulse',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#F4F4F5',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-megaphone-alert',
    name: 'Megafone de Impacto & CTA (2D)',
    label: 'Megafone CTA',
    category: 'Marketing & Negócios',
    description:
      'Estrutura cinza/grafite fiel com cone, faixa de destaque e ondas acústicas pulsando na cor da marca.',
    tags: ['megafone', 'alerta', 'cta', 'marketing', 'anuncio'],
    kind: 'prop-megaphone',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'pendulum',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-chart-card',
    name: 'Painel Analítico de Crescimento (2D)',
    label: 'Gráfico ROI',
    category: 'Marketing & Negócios',
    description:
      'Cartão de vidro escuro com barras subindo, curva de tendência desenhada ao vivo e selo da marca.',
    tags: ['grafico', 'crescimento', 'dados', 'metricas', 'negocios'],
    kind: 'prop-chart-card',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'bounce-pop',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-trophy-silver',
    name: 'Troféu Editorial de Conquista (2D)',
    label: 'Troféu',
    category: 'Marketing & Negócios',
    description:
      'Taça metálica com brilho contínuo e base em madeira escura + faixa, estrelas e placa oficial da marca.',
    tags: ['trofeu', 'premio', 'sucesso', 'conquista', 'negocios'],
    kind: 'prop-trophy',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'pendulum',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-pix-card',
    name: 'Cartão Inteligente & Pagamento (2D)',
    label: 'Cartão / Pix',
    category: 'Marketing & Negócios',
    description:
      'Cartão corporativo com chip metálico fiel, ondas contactless animadas e acabamento na paleta + logo da marca.',
    tags: ['cartao', 'pix', 'vendas', 'financas', 'pagamento'],
    kind: 'prop-pix-card',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-checklist-board',
    name: 'Prancheta Checklist Interativa (2D)',
    label: 'Checklist 2D',
    category: 'Narrativa & Educação',
    description:
      'Prancheta em madeira/papel creme fiel com itens sendo marcados em sequência na cor da marca ativa.',
    tags: ['checklist', 'passo-a-passo', 'tarefas', 'tutorial', 'generico'],
    kind: 'prop-checklist',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-lightbulb-idea',
    name: 'Lâmpada de Ideia & Insight (2D)',
    label: 'Ideia / Insight',
    category: 'Narrativa & Educação',
    description:
      'Bulbo de vidro e rosca metálica fiéis com filamento pulsante e raios geométricos na cor da marca.',
    tags: ['ideia', 'insight', 'criatividade', 'educacao', 'solucao'],
    kind: 'prop-lightbulb',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'orbit-pulse',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#F4F4F5',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-book-story',
    name: 'Livro Aberto de Histórias (2D)',
    label: 'Livro Aberto',
    category: 'Narrativa & Educação',
    description:
      'Páginas de papel creme fiéis com capa, marcador de cetim e partículas narrativas na cor da marca.',
    tags: ['livro', 'historia', 'educacao', 'documentario', 'storytelling'],
    kind: 'prop-book',
    renderMode: '2d-vector',
    realismTier: 'cartoon',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#F4F4F5',
    surfaceColor: '#27272A',
    scale: 1,
  },
  {
    id: 'obj-rocket-orbital',
    name: 'Foguete de Lançamento Editorial (2D)',
    label: 'Foguete 2D',
    category: 'Espaço & Tecnologia',
    description:
      'Fuselagem metálica e chama quente fiéis com aletas, faixas e escotilha iluminada na cor da marca.',
    tags: ['foguete', 'lancamento', 'crescimento', 'espaco', 'startup'],
    kind: 'prop-rocket',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#FAFAFA',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-gear-system',
    name: 'Engrenagens de Automação (2D)',
    label: 'Engrenagens',
    category: 'Marketing & Negócios',
    description:
      'Duas engrenagens metálicas engrenadas girando em sentidos opostos sincronizados com núcleo na cor da marca.',
    tags: ['automacao', 'sistema', 'engrenagem', 'ia', 'processo'],
    kind: 'prop-gear-system',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'none',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-planet-rings',
    name: 'Planeta Orbital com Anéis (2D)',
    label: 'Planeta 2D',
    category: 'Espaço & Tecnologia',
    description:
      'Esfera atmosférica com anéis inclinados e satélite em órbita contínua + faixas energéticas da marca.',
    tags: ['planeta', 'universo', 'ciencia', 'futuro', '2d'],
    kind: 'prop-planet-rings',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#27272A',
    scale: 1,
  },
  {
    id: 'obj-geometric-totem',
    name: 'Cristal & Giroscópio Editorial (2D)',
    label: 'Cristal IA',
    category: 'Abstrato & Design',
    description:
      'Núcleo facetado com anéis orbitais contrarrotativos — perfeito para transições de IA e branding.',
    tags: ['cristal', 'totem', 'ia', 'design', 'abstrato'],
    kind: 'prop-geometric-totem',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'orbit-pulse',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-spaceship-3d',
    name: 'Nave Futurista Aerodinâmica (2D)',
    label: 'Nave Sci-Fi',
    category: 'Espaço & Tecnologia',
    description:
      'Casco metálico aerodinâmico com propulsores pulsantes e faixas luminosas na paleta da marca.',
    tags: ['nave', 'ficcao', 'aventura', 'futuro', '2d'],
    kind: 'prop-spaceship',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
  },
  {
    id: 'obj-studio-desk',
    name: 'Bancada de Estúdio com Monitor (2D)',
    label: 'Mesa Estúdio',
    category: 'Produção & Mídia',
    description:
      'Tampo em madeira natural e pés grafite fiéis + monitor exibindo timeline animada e logo da marca.',
    tags: ['mesa', 'estatico', 'cenario', 'escritorio', 'monitor'],
    kind: 'prop-studio-desk',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'static',
    motionPreset: 'none',
    scope: 'global',
    primaryColor: '#71717A',
    accentColor: '#D4D4D8',
    surfaceColor: '#18181B',
    scale: 1.04,
  },
  {
    id: 'obj-ultrareal-camera-cutout',
    name: 'Slot Produto / Cutout Real (PNG 2.5D)',
    label: 'Cutout Real',
    category: 'Ultra-Realista & Real',
    description:
      'Slot leve para qualquer produto real da sua marca ou PNG recortado com sombra de contato 2.5D e selo opcional.',
    tags: ['ultrarealista', 'real', 'cutout', 'png', 'produto'],
    kind: 'prop-cinema-camera',
    renderMode: 'ultrarealistic-cutout',
    realismTier: 'ultrarealistic',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#52525B',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
    aiPrompt: 'Studio product photography isolated on transparent background, crisp studio rim light',
  },
];

const LEGACY_OBJECT_ALIASES: Record<string, string> = {
  'obj-retro-tv-3d': 'obj-laptop-studio',
  'obj-vintage-radio-3d': 'obj-microphone-pro',
  'obj-cinema-lantern-3d': 'obj-lightbulb-idea',
  'obj-scifi-helmet-3d': 'obj-spaceship-3d',
  'obj-trophy-award': 'obj-trophy-silver',
  'obj-smartphone-pro': 'obj-smartphone-916',
  'obj-open-book': 'obj-book-story',
  'obj-ultrareal-cutout': 'obj-ultrareal-camera-cutout',
};

export function getProceduralObjectById(id?: string): ProceduralObjectBlueprint {
  if (!id) return BUILTIN_PROCEDURAL_OBJECTS[0];
  const direct = BUILTIN_PROCEDURAL_OBJECTS.find((item) => item.id === id);
  if (direct) return direct;
  const alias = LEGACY_OBJECT_ALIASES[id];
  if (alias) {
    const found = BUILTIN_PROCEDURAL_OBJECTS.find((item) => item.id === alias);
    if (found) return found;
  }
  return BUILTIN_PROCEDURAL_OBJECTS[0];
}

function buildGearPath(cx: number, cy: number, outerR: number, innerR: number, teeth: number): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.45;
    const a3 = a0 + step * 0.68;
    pts.push(
      `${i === 0 ? 'M' : 'L'} ${(cx + Math.cos(a0) * innerR).toFixed(1)} ${(cy + Math.sin(a0) * innerR).toFixed(1)}`
    );
    pts.push(`L ${(cx + Math.cos(a1) * outerR).toFixed(1)} ${(cy + Math.sin(a1) * outerR).toFixed(1)}`);
    pts.push(`L ${(cx + Math.cos(a2) * outerR).toFixed(1)} ${(cy + Math.sin(a2) * outerR).toFixed(1)}`);
    pts.push(`L ${(cx + Math.cos(a3) * innerR).toFixed(1)} ${(cy + Math.sin(a3) * innerR).toFixed(1)}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

/**
 * Renderizador 2D Editorial de Alta Sofisticação para todos os Objetos (Dual-Color + 27 Estilos + Micro-Animação, sem logo automática).
 */
export function renderObject2DSvg(
  bp: ProceduralObjectBlueprint,
  rawT = 0,
  brandPalette?: BrandColorInput | null,
  _brandLogoUrl?: string | null,
  activeStyle?: VisualStyleRecord | null
): string {
  // Regra v11.0: objetos globais NUNCA injetam logomarca automaticamente
  const brand = resolveDualBrandTokens(
    brandPalette,
    bp.primaryColor || '#71717A',
    bp.accentColor || '#E4E4E7',
    null
  );
  const style = resolveStudio2DStyleProfile(activeStyle);
  const t = style.quantizeTime(rawT);
  const uid = sanitizeSvgId(`obj-${bp.id}`);
  const strokeInk = style.inkStrokeColor;
  const strokeW = Math.min(3.4, Math.max(0.8, style.inkStrokeWidth));
  const glowAttr = style.neonGlow ? `filter="url(#${uid}-glow)"` : '';
  const artFilter = style.getArtGroupFilterAttr(uid);
  const subjectShadow = style.getSubjectShadowAttr(uid);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  const safeFont = style.fontDisplay.replace(/"/g, "'");

  let scopedSvgStyle = `#${uid}-art text { font-family: ${safeFont}, system-ui, sans-serif; }`;
  if (style.archetype === 'comic-hq') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #09090B; stroke-width: 2.8px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'cel-anime' || style.archetype === 'toy-plastic') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art polygon, #${uid}-art rect { stroke: ${style.inkStrokeColor}; stroke-width: ${Math.min(2.6, style.inkStrokeWidth).toFixed(1)}px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'crayon-boil') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #9A3412; stroke-width: 2.4px; stroke-dasharray: 8 2 4 1.5; stroke-linecap: round; }`;
  } else if (style.archetype === 'felt-wool') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #9D174D; stroke-width: 2.2px; stroke-dasharray: 4.5 3.2; stroke-linecap: round; }`;
  } else if (style.archetype === 'rubber-hose-1930') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #1C1917; stroke-width: 3px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'neon-cyber') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: ${style.stylePrimary}; stroke-width: 1.8px; }`;
  } else if (style.archetype === 'pixel-retro') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: ${style.inkStrokeColor}; stroke-width: 1.8px; }`;
  } else if (style.archetype === 'lcd-gameboy') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #0F380F; stroke-width: 2.4px; }`;
  } else if (style.archetype === 'clay-sculpt' || style.archetype === 'storybook-gouache' || style.archetype === 'tin-vintage') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: ${style.inkStrokeColor}; stroke-width: 1.9px; stroke-linejoin: round; }`;
  }

  // Paleta fiel imutável de materiais físicos reais
  const FIXED = {
    metalLight: '#D4D4DA',
    metalMid: '#8C909B',
    metalDark: '#3A3D47',
    chassisTop: '#262933',
    chassisDeep: '#111319',
    woodLight: '#B47A44',
    woodDark: '#6B4220',
    paperCream: '#F4F1EA',
    paperShade: '#DFD9CC',
    glassTint: 'rgba(255,255,255,0.22)',
    recRed: '#EF4444',
    flameOuter: '#F97316',
    flameInner: '#FDE68A',
  };

  // Vetor customizado importado (Iconify CC0 ou gerado por IA)
  if (bp.kind === 'prop-custom-svg' && bp.customSvgMarkup) {
    const cleanInner = bp.customSvgMarkup
      .replace(/^<\?xml[^>]*>/i, '')
      .replace(/<svg[^>]*>/i, '')
      .replace(/<\/svg>/i, '');
    const viewBoxMatch = bp.customSvgMarkup.match(/viewBox=["']([^"']+)["']/i);
    const innerVb = viewBoxMatch ? viewBoxMatch[1] : '0 0 24 24';
    return `<svg viewBox="0 0 240 240" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <defs>
        ${style.buildSvgDefs(uid, brand.accent)}
        <linearGradient id="${uid}-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${FIXED.chassisTop}"/>
          <stop offset="100%" stop-color="${FIXED.chassisDeep}"/>
        </linearGradient>
        <linearGradient id="${uid}-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${brand.primaryLight}"/>
          <stop offset="100%" stop-color="${brand.accent}"/>
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="212" rx="68" ry="12" fill="rgba(0,0,0,0.42)"/>
      <rect x="34" y="32" width="172" height="168" rx="34" fill="url(#${uid}-card)" stroke="url(#${uid}-ring)" stroke-width="3.2" filter="url(#${uid}-softshadow)"/>
      <rect x="44" y="42" width="152" height="148" rx="26" fill="${hexToRgba(brand.primary, 0.14)}" stroke="${hexToRgba(brand.accent, 0.35)}" stroke-width="1"/>
      <svg x="68" y="64" width="104" height="104" viewBox="${innerVb}" color="${brand.accent}" fill="none" stroke="currentColor" ${glowAttr}>
        ${cleanInner}
      </svg>
      ${style.buildOverlayMarkup(uid, 240, 240)}
    </svg>`;
  }

  let bodySvg = '';

  switch (bp.kind) {
    case 'prop-laptop': {
      const w1 = 44 + Math.sin(t * 2.8) * 14;
      const w2 = 70 + Math.cos(t * 2.2) * 18;
      const w3 = 52 + Math.sin(t * 3.1 + 1.2) * 16;
      const playheadX = 56 + ((t * 24) % 108);
      const miniWidget = `
        <rect x="136" y="66" width="44" height="26" rx="5" fill="#0D0F16" stroke="${hexToRgba(brand.accent, 0.6)}" stroke-width="1.2"/>
        <circle cx="145" cy="75" r="3" fill="${brand.accent}"/>
        <rect x="152" y="73" width="22" height="4" rx="2" fill="${brand.primary}"/>
        <rect x="142" y="83" width="32" height="4" rx="2" fill="rgba(255,255,255,0.22)"/>
      `;
      bodySvg = `
        <ellipse cx="120" cy="196" rx="88" ry="11" fill="rgba(0,0,0,0.45)"/>
        <!-- Tampa alumínio fiel -->
        <rect x="36" y="46" width="168" height="114" rx="12" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Moldura tela -->
        <rect x="43" y="53" width="154" height="100" rx="7" fill="${FIXED.chassisDeep}"/>
        <!-- Câmera webcam -->
        <circle cx="120" cy="58" r="2" fill="#52525B"/>
        <!-- UI animada na cor da marca -->
        <rect x="49" y="62" width="142" height="85" rx="4" fill="#161822"/>
        <rect x="55" y="68" width="26" height="5" rx="2.5" fill="${brand.accent}" ${glowAttr}/>
        <rect x="55" y="79" width="${w1.toFixed(1)}" height="6" rx="3" fill="${brand.primary}"/>
        <rect x="55" y="90" width="${w2.toFixed(1)}" height="6" rx="3" fill="${hexToRgba(brand.primaryLight, 0.85)}"/>
        <rect x="55" y="101" width="${w3.toFixed(1)}" height="6" rx="3" fill="${brand.accent}" opacity="0.9"/>
        <!-- Timeline de vídeo na parte inferior da tela -->
        <rect x="55" y="116" width="130" height="24" rx="4" fill="#0D0F16" stroke="${hexToRgba(brand.primary, 0.45)}" stroke-width="1"/>
        <rect x="60" y="121" width="38" height="6" rx="2" fill="${brand.primary}"/>
        <rect x="102" y="121" width="46" height="6" rx="2" fill="${brand.accent}"/>
        <rect x="68" y="130" width="66" height="5" rx="2" fill="${shadeHex(brand.primary, 20)}" opacity="0.8"/>
        <line x1="${playheadX.toFixed(1)}" y1="115" x2="${playheadX.toFixed(1)}" y2="141" stroke="${brand.accent}" stroke-width="1.8"/>
        ${miniWidget}
        <!-- Reflexo diagonal de vidro -->
        <polygon points="49,62 94,62 66,147 49,147" fill="rgba(255,255,255,0.05)"/>
        <!-- Base teclado alumínio fiel -->
        <path d="M 18 164 L 222 164 L 210 183 Q 207 188 200 188 L 40 188 Q 33 188 30 183 Z" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        <rect x="96" y="164" width="48" height="6" rx="3" fill="${FIXED.metalDark}"/>
        <line x1="28" y1="181" x2="212" y2="181" stroke="${brand.primary}" stroke-width="2" opacity="0.85"/>
      `;
      break;
    }

    case 'prop-smartphone': {
      const scrollY = Math.sin(t * 2.2) * 8;
      const heartScale = 1 + 0.16 * Math.abs(Math.sin(t * 3.6));
      const appHeaderBar = `
        <rect x="82" y="54" width="76" height="18" rx="6" fill="rgba(18,20,28,0.9)" stroke="${hexToRgba(brand.accent, 0.45)}" stroke-width="1"/>
        <circle cx="91" cy="63" r="3" fill="${brand.accent}"/>
        <rect x="98" y="60.5" width="34" height="5" rx="2.5" fill="${brand.primary}"/>
        <rect x="138" y="60.5" width="14" height="5" rx="2.5" fill="rgba(255,255,255,0.22)"/>
      `;
      bodySvg = `
        <ellipse cx="120" cy="214" rx="52" ry="9" fill="rgba(0,0,0,0.44)"/>
        <!-- Corpo titânio fiel -->
        <rect x="64" y="24" width="112" height="184" rx="22" fill="url(#${uid}-metal-dark)" stroke="${FIXED.metalMid}" stroke-width="2.2" filter="url(#${uid}-softshadow)"/>
        <!-- Tela interna -->
        <rect x="72" y="33" width="96" height="166" rx="15" fill="#12141C"/>
        <!-- Dynamic Island -->
        <rect x="102" y="39" width="36" height="7" rx="3.5" fill="#050608"/>
        <!-- Banner vídeo na cor da marca -->
        <g transform="translate(0, ${scrollY.toFixed(1)})">
          <rect x="80" y="82" width="80" height="58" rx="10" fill="url(#${uid}-brand)" ${glowAttr}/>
          <polygon points="113,101 113,121 131,111" fill="${brand.onPrimary}" opacity="0.95"/>
          <rect x="80" y="146" width="54" height="6" rx="3" fill="${brand.accent}"/>
          <rect x="80" y="156" width="76" height="5" rx="2.5" fill="rgba(255,255,255,0.28)"/>
          <rect x="80" y="166" width="60" height="5" rx="2.5" fill="rgba(255,255,255,0.18)"/>
        </g>
        ${appHeaderBar}
        <!-- Botão flutuante lateral -->
        <g transform="translate(154, 150) scale(${heartScale.toFixed(2)})">
          <circle cx="0" cy="0" r="10" fill="${brand.accent}" stroke="#09090B" stroke-width="1.5"/>
          <path d="M 0 4.5 C -5 1 -6 -3.5 -3 -5 C -1 -5.8 0 -4 0 -3 C 0 -4 1 -5.8 3 -5 C 6 -3.5 5 1 0 4.5 Z" fill="${brand.onAccent}"/>
        </g>
        <!-- Barra home -->
        <rect x="100" y="191" width="40" height="3.5" rx="1.8" fill="rgba(255,255,255,0.55)"/>
      `;
      break;
    }

    case 'prop-cinema-camera': {
      const recOpacity = Math.sin(t * 5.2) > 0 ? 1 : 0.28;
      const lensRot = (t * 48) % 360;
      const lcdMeter = `
        <rect x="50" y="120" width="44" height="22" rx="4" fill="#090B10" stroke="${brand.primary}" stroke-width="1.3"/>
        <rect x="55" y="125" width="22" height="4" rx="2" fill="${brand.accent}"/>
        <rect x="55" y="133" width="${(14 + Math.abs(Math.sin(t * 4)) * 20).toFixed(1)}" height="4" rx="2" fill="${brand.primary}"/>
      `;
      bodySvg = `
        <ellipse cx="120" cy="198" rx="76" ry="11" fill="rgba(0,0,0,0.44)"/>
        <!-- Alça superior metálica fiel -->
        <path d="M 64 82 L 64 60 Q 64 52 74 52 L 136 52 Q 146 52 146 60 L 146 82" fill="none" stroke="${FIXED.metalMid}" stroke-width="10" stroke-linecap="round"/>
        <rect x="82" y="45" width="44" height="14" rx="5" fill="${brand.primary}"/>
        <!-- Corpo principal da câmera -->
        <rect x="38" y="80" width="128" height="86" rx="14" fill="url(#${uid}-metal-dark)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Faixa lateral na cor da marca -->
        <rect x="38" y="96" width="128" height="10" fill="${brand.primary}" opacity="0.92"/>
        <!-- Matte box & Lente -->
        <path d="M 164 94 L 204 78 L 204 166 L 164 150 Z" fill="url(#${uid}-metal-dark)" stroke="${FIXED.metalMid}" stroke-width="2"/>
        <ellipse cx="204" cy="122" rx="10" ry="42" fill="#0A0C12" stroke="${brand.accent}" stroke-width="2"/>
        <!-- Anel de lente central vista 3/4 -->
        <g transform="translate(128, 126)">
          <circle cx="0" cy="0" r="30" fill="#0B0D14" stroke="${FIXED.metalLight}" stroke-width="4.5"/>
          <g transform="rotate(${lensRot.toFixed(1)})">
            <circle cx="0" cy="0" r="22" fill="none" stroke="${brand.accent}" stroke-width="2.2" stroke-dasharray="7 5"/>
          </g>
          <circle cx="0" cy="0" r="14" fill="url(#${uid}-lens)"/>
          <circle cx="-5" cy="-5" r="4" fill="rgba(255,255,255,0.65)"/>
        </g>
        <!-- LED REC fiel vermelho -->
        <circle cx="56" cy="92" r="5" fill="${FIXED.recRed}" opacity="${recOpacity.toFixed(2)}"/>
        <text x="66" y="95.5" font-family="system-ui, sans-serif" font-weight="800" font-size="9" fill="#F4F4F5">REC</text>
        ${lcdMeter}
        <!-- Base tripé -->
        <rect x="74" y="166" width="60" height="14" rx="4" fill="${FIXED.metalDark}"/>
      `;
      break;
    }

    case 'prop-clapperboard': {
      // Animação rítmica do braço da claquete abrindo e fechando suavemente
      const phase = (t * 1.1) % 2.4;
      const clapAngle =
        phase < 0.5
          ? -24 * Math.sin((phase / 0.5) * (Math.PI / 2))
          : phase < 0.72
            ? -24 * (1 - (phase - 0.5) / 0.22)
            : 0;
      const slateGrid = `
        <rect x="60" y="128" width="120" height="36" rx="6" fill="rgba(10,12,18,0.86)" stroke="${hexToRgba(brand.accent, 0.55)}" stroke-width="1.3"/>
        <line x1="60" y1="146" x2="180" y2="146" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
        <line x1="120" y1="128" x2="120" y2="164" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
        <text x="90" y="140.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="9" fill="${brand.accent}">SCENE 01</text>
        <text x="150" y="140.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="9" fill="#E4E4E7">TAKE 02</text>
        <rect x="70" y="152" width="38" height="5" rx="2.5" fill="${brand.primary}"/>
        <rect x="130" y="152" width="38" height="5" rx="2.5" fill="rgba(255,255,255,0.28)"/>
      `;
      bodySvg = `
        <ellipse cx="120" cy="204" rx="76" ry="10" fill="rgba(0,0,0,0.44)"/>
        <!-- Corpo principal da claquete -->
        <rect x="44" y="96" width="152" height="96" rx="10" fill="url(#${uid}-metal-dark)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Faixa fixa listrada -->
        <rect x="44" y="96" width="152" height="20" rx="4" fill="${FIXED.chassisDeep}"/>
        <polygon points="56,96 74,96 64,116 46,116" fill="${brand.accent}"/>
        <polygon points="92,96 110,96 100,116 82,116" fill="${brand.primary}"/>
        <polygon points="128,96 146,96 136,116 118,116" fill="${brand.accent}"/>
        <polygon points="164,96 182,96 172,116 154,116" fill="${brand.primary}"/>
        <!-- Braço superior articulado -->
        <g transform="rotate(${clapAngle.toFixed(1)} 48 94)">
          <rect x="44" y="72" width="152" height="22" rx="5" fill="${FIXED.chassisTop}" stroke="${strokeInk}" stroke-width="1.2"/>
          <polygon points="58,72 76,72 86,94 68,94" fill="${brand.primary}"/>
          <polygon points="94,72 112,72 122,94 104,94" fill="${brand.accent}"/>
          <polygon points="130,72 148,72 158,94 140,94" fill="${brand.primary}"/>
          <polygon points="166,72 184,72 192,94 176,94" fill="${brand.accent}"/>
          <circle cx="52" cy="83" r="4" fill="${FIXED.metalLight}"/>
        </g>
        <!-- Grade de cena editorial -->
        ${slateGrid}
        <line x1="60" y1="176" x2="180" y2="176" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
        <rect x="60" y="180" width="38" height="5" rx="2" fill="${brand.primary}"/>
        <rect x="142" y="180" width="38" height="5" rx="2" fill="${brand.accent}"/>
      `;
      break;
    }

    case 'prop-microphone': {
      const r1 = 38 + ((t * 28) % 28);
      const r2 = 38 + (((t + 0.5) * 28) % 28);
      const o1 = Math.max(0, 0.72 - (r1 - 38) / 36);
      const o2 = Math.max(0, 0.72 - (r2 - 38) / 36);
      const vu1 = 8 + Math.abs(Math.sin(t * 7)) * 18;
      const vu2 = 8 + Math.abs(Math.cos(t * 5.6)) * 22;
      bodySvg = `
        <ellipse cx="120" cy="208" rx="58" ry="9" fill="rgba(0,0,0,0.44)"/>
        <!-- Ondas sonoras animadas na cor da marca -->
        <circle cx="120" cy="82" r="${r1.toFixed(1)}" fill="none" stroke="${brand.accent}" stroke-width="2.2" opacity="${o1.toFixed(2)}" ${glowAttr}/>
        <circle cx="120" cy="82" r="${r2.toFixed(1)}" fill="none" stroke="${brand.primary}" stroke-width="2.2" opacity="${o2.toFixed(2)}"/>
        <!-- Base e suporte metálicos fiéis -->
        <path d="M 80 100 C 80 148 160 148 160 100" fill="none" stroke="${FIXED.metalMid}" stroke-width="7" stroke-linecap="round"/>
        <line x1="120" y1="138" x2="120" y2="188" stroke="${FIXED.metalMid}" stroke-width="8" stroke-linecap="round"/>
        <rect x="78" y="186" width="84" height="14" rx="7" fill="url(#${uid}-metal-dark)" stroke="${FIXED.metalMid}" stroke-width="1.5"/>
        <!-- Cápsula do microfone -->
        <rect x="92" y="36" width="56" height="92" rx="28" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Grade acústica superior fiel -->
        <line x1="100" y1="54" x2="140" y2="54" stroke="${FIXED.metalDark}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="97" y1="64" x2="143" y2="64" stroke="${FIXED.metalDark}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="97" y1="74" x2="143" y2="74" stroke="${FIXED.metalDark}" stroke-width="2.5" stroke-linecap="round"/>
        <!-- Anel luminoso + corpo inferior da marca -->
        <rect x="92" y="84" width="56" height="8" fill="${brand.accent}" ${glowAttr}/>
        <path d="M 92 92 L 148 92 L 148 100 A 28 28 0 0 1 92 100 Z" fill="${brand.primary}"/>
        <!-- Barras VU laterais -->
        <rect x="52" y="${(96 - vu1).toFixed(1)}" width="6" height="${vu1.toFixed(1)}" rx="3" fill="${brand.accent}" opacity="0.85"/>
        <rect x="182" y="${(96 - vu2).toFixed(1)}" width="6" height="${vu2.toFixed(1)}" rx="3" fill="${brand.primary}" opacity="0.85"/>
      `;
      break;
    }

    case 'prop-megaphone': {
      const waveOff = (t * 36) % 24;
      const wAlpha = Math.max(0.1, 0.9 - waveOff / 26);
      bodySvg = `
        <ellipse cx="114" cy="200" rx="68" ry="10" fill="rgba(0,0,0,0.42)"/>
        <!-- Cabo fiel grafite -->
        <path d="M 76 134 L 92 184 Q 95 192 84 194 L 74 195 Q 66 196 63 187 L 52 134 Z" fill="url(#${uid}-metal-dark)" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        <!-- Cone principal do megafone (alumínio fiel + faixa da marca) -->
        <path d="M 46 98 L 166 48 L 166 168 L 46 132 Z" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <path d="M 118 68 L 166 48 L 166 168 L 118 154 Z" fill="url(#${uid}-brand)"/>
        <!-- Boca elíptica -->
        <ellipse cx="166" cy="108" rx="14" ry="60" fill="${FIXED.chassisDeep}" stroke="${brand.accent}" stroke-width="3.5"/>
        <ellipse cx="164" cy="108" rx="7" ry="26" fill="${brand.accent}" opacity="0.9"/>
        <!-- Parte traseira -->
        <rect x="30" y="96" width="22" height="38" rx="8" fill="${FIXED.chassisTop}" stroke="${FIXED.metalMid}" stroke-width="1.5"/>
        <!-- Ondas sonoras animadas -->
        <path d="M ${(186 + waveOff * 0.5).toFixed(1)} 82 Q ${(204 + waveOff * 0.6).toFixed(1)} 108 ${(186 + waveOff * 0.5).toFixed(1)} 134" fill="none" stroke="${brand.accent}" stroke-width="4" stroke-linecap="round" opacity="${wAlpha.toFixed(2)}" ${glowAttr}/>
        <path d="M ${(198 + waveOff).toFixed(1)} 66 Q ${(224 + waveOff).toFixed(1)} 108 ${(198 + waveOff).toFixed(1)} 150" fill="none" stroke="${brand.primaryLight}" stroke-width="3.2" stroke-linecap="round" opacity="${(wAlpha * 0.72).toFixed(2)}"/>
      `;
      break;
    }

    case 'prop-chart-card': {
      const b1 = 36 + Math.sin(t * 2.1) * 10;
      const b2 = 58 + Math.cos(t * 1.9) * 12;
      const b3 = 82 + Math.sin(t * 2.3 + 0.7) * 14;
      const b4 = 104 + Math.cos(t * 2.5) * 12;
      const kpiHeaderPill = `
        <rect x="42" y="44" width="66" height="22" rx="11" fill="rgba(12,14,20,0.88)" stroke="${brand.primary}" stroke-width="1.3"/>
        <circle cx="53" cy="55" r="3.5" fill="${brand.accent}"/>
        <text x="80" y="58.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="9" fill="#E4E4E7">GROWTH</text>
      `;
      bodySvg = `
        <ellipse cx="120" cy="206" rx="82" ry="10" fill="rgba(0,0,0,0.44)"/>
        <!-- Cartão vidro escuro editorial -->
        <rect x="28" y="32" width="184" height="162" rx="18" fill="url(#${uid}-metal-dark)" stroke="${hexToRgba(brand.accent, 0.5)}" stroke-width="2" filter="url(#${uid}-softshadow)"/>
        ${kpiHeaderPill}
        <!-- Badge KPI -->
        <rect x="148" y="44" width="50" height="22" rx="11" fill="${brand.primary}"/>
        <text x="173" y="58.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="10" fill="${brand.onPrimary}">+148%</text>
        <!-- Linhas de grade -->
        <line x1="44" y1="100" x2="196" y2="100" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 4"/>
        <line x1="44" y1="138" x2="196" y2="138" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 4"/>
        <line x1="44" y1="174" x2="196" y2="174" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
        <!-- 4 Barras animadas na paleta da marca -->
        <rect x="52" y="${(174 - b1).toFixed(1)}" width="24" height="${b1.toFixed(1)}" rx="6" fill="${shadeHex(brand.primary, -12)}"/>
        <rect x="88" y="${(174 - b2).toFixed(1)}" width="24" height="${b2.toFixed(1)}" rx="6" fill="${brand.primary}"/>
        <rect x="124" y="${(174 - b3).toFixed(1)}" width="24" height="${b3.toFixed(1)}" rx="6" fill="${brand.primaryLight}"/>
        <rect x="160" y="${(174 - b4).toFixed(1)}" width="24" height="${b4.toFixed(1)}" rx="6" fill="${brand.accent}" ${glowAttr}/>
        <!-- Linha de tendência -->
        <polyline points="64,${(166 - b1).toFixed(1)} 100,${(166 - b2).toFixed(1)} 136,${(166 - b3).toFixed(1)} 172,${(166 - b4).toFixed(1)}" fill="none" stroke="#FAFAFA" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="172" cy="${(166 - b4).toFixed(1)}" r="${(5 + pulse * 2).toFixed(1)}" fill="${brand.accent}" stroke="#09090B" stroke-width="2"/>
      `;
      break;
    }

    case 'prop-trophy': {
      const sparkA = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.4));
      const plaqueSvg = `
        <rect x="84" y="167" width="72" height="22" rx="5" fill="#13161F" stroke="${brand.accent}" stroke-width="1.3"/>
        <text x="120" y="181.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="9.5" letter-spacing="1.2" fill="${brand.accent}">TOP #1</text>
      `;
      bodySvg = `
        <ellipse cx="120" cy="208" rx="64" ry="9" fill="rgba(0,0,0,0.44)"/>
        <!-- Alças metálicas fiéis -->
        <path d="M 74 58 C 44 58 44 106 78 108" fill="none" stroke="${FIXED.metalLight}" stroke-width="9" stroke-linecap="round"/>
        <path d="M 166 58 C 196 58 196 106 162 108" fill="none" stroke="${FIXED.metalLight}" stroke-width="9" stroke-linecap="round"/>
        <!-- Taça metálica fiel -->
        <path d="M 70 42 L 170 42 L 160 108 C 155 132 138 144 120 144 C 102 144 85 132 80 108 Z" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Faixa e estrela central na cor da marca -->
        <rect x="74" y="66" width="92" height="14" rx="4" fill="${brand.primary}" opacity="0.92"/>
        <polygon points="120,86 125,97 137,98 128,106 130,118 120,112 110,118 112,106 103,98 115,97" fill="${brand.accent}" ${glowAttr}/>
        <!-- Haste + Base de madeira fiel -->
        <rect x="110" y="142" width="20" height="20" fill="${FIXED.metalMid}"/>
        <path d="M 70 160 L 170 160 L 178 196 L 62 196 Z" fill="url(#${uid}-wood)" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        ${plaqueSvg}
        <!-- Brilhos orbitais -->
        <circle cx="56" cy="44" r="4" fill="${brand.accent}" opacity="${sparkA.toFixed(2)}"/>
        <circle cx="188" cy="54" r="3.2" fill="#FAFAFA" opacity="${(1 - sparkA * 0.5).toFixed(2)}"/>
      `;
      break;
    }

    case 'prop-pix-card': {
      const shimmerX = -40 + ((t * 95) % 280);
      const nfcAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 3.5));
      const payBadge = `
        <rect x="142" y="68" width="52" height="22" rx="11" fill="rgba(9,10,16,0.55)" stroke="${hexToRgba(brand.onPrimary, 0.35)}" stroke-width="1"/>
        <text x="168" y="82.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="9.5" letter-spacing="1.2" fill="${brand.onPrimary}">PAY</text>
      `;
      bodySvg = `
        <ellipse cx="120" cy="196" rx="84" ry="10" fill="rgba(0,0,0,0.44)"/>
        <defs>
          <clipPath id="${uid}-cardclip"><rect x="26" y="54" width="188" height="122" rx="18"/></clipPath>
        </defs>
        <!-- Cartão na cor da marca com profundidade editorial -->
        <rect x="26" y="54" width="188" height="122" rx="18" fill="url(#${uid}-brand)" stroke="${hexToRgba(brand.accent, 0.7)}" stroke-width="2" filter="url(#${uid}-softshadow)"/>
        <g clip-path="url(#${uid}-cardclip)">
          <circle cx="192" cy="166" r="56" fill="${hexToRgba(brand.accent, 0.22)}"/>
          <polygon points="${shimmerX.toFixed(1)},54 ${(shimmerX + 36).toFixed(1)},54 ${(shimmerX - 10).toFixed(1)},176 ${(shimmerX - 46).toFixed(1)},176" fill="rgba(255,255,255,0.16)"/>
        </g>
        <!-- Chip metálico fiel -->
        <rect x="44" y="78" width="34" height="26" rx="6" fill="url(#${uid}-metal)" stroke="${FIXED.metalDark}" stroke-width="1.2"/>
        <line x1="44" y1="91" x2="78" y2="91" stroke="${FIXED.metalDark}" stroke-width="1"/>
        <line x1="61" y1="78" x2="61" y2="104" stroke="${FIXED.metalDark}" stroke-width="1"/>
        <!-- Ondas NFC animadas -->
        <path d="M 92 84 Q 98 91 92 98" fill="none" stroke="${brand.onPrimary}" stroke-width="2.2" stroke-linecap="round" opacity="${nfcAlpha.toFixed(2)}"/>
        <path d="M 98 79 Q 107 91 98 103" fill="none" stroke="${brand.onPrimary}" stroke-width="2.2" stroke-linecap="round" opacity="${(nfcAlpha * 0.72).toFixed(2)}"/>
        ${payBadge}
        <!-- Linhas estilizadas do cartão -->
        <rect x="44" y="132" width="112" height="7" rx="3.5" fill="${hexToRgba(brand.onPrimary, 0.85)}"/>
        <rect x="44" y="148" width="66" height="5" rx="2.5" fill="${hexToRgba(brand.onPrimary, 0.5)}"/>
        <circle cx="182" cy="146" r="11" fill="${brand.accent}" opacity="0.9"/>
        <circle cx="194" cy="146" r="11" fill="${brand.onPrimary}" opacity="0.45"/>
      `;
      break;
    }

    case 'prop-checklist': {
      const cycle = t % 4.2;
      const checks = [cycle > 0.4, cycle > 1.25, cycle > 2.1];
      const pct = checks.filter(Boolean).length / 3;
      bodySvg = `
        <ellipse cx="120" cy="212" rx="68" ry="9" fill="rgba(0,0,0,0.42)"/>
        <!-- Prancheta em madeira fiel -->
        <rect x="46" y="34" width="148" height="170" rx="16" fill="url(#${uid}-wood)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Folha de papel creme fiel -->
        <rect x="58" y="48" width="124" height="144" rx="8" fill="${FIXED.paperCream}"/>
        <!-- Prendedor metálico superior fiel -->
        <rect x="92" y="24" width="56" height="22" rx="6" fill="url(#${uid}-metal)" stroke="${FIXED.metalDark}" stroke-width="1.5"/>
        <circle cx="120" cy="35" r="4" fill="${brand.primary}"/>
        <!-- Barra de progresso superior na cor da marca -->
        <rect x="70" y="64" width="100" height="7" rx="3.5" fill="${FIXED.paperShade}"/>
        <rect x="70" y="64" width="${Math.max(12, pct * 100).toFixed(1)}" height="7" rx="3.5" fill="${brand.primary}"/>
        <!-- 3 Itens com checks sequenciais -->
        ${[0, 1, 2]
          .map((idx) => {
            const y = 92 + idx * 32;
            const done = checks[idx];
            return `
              <rect x="70" y="${y}" width="20" height="20" rx="6" fill="${done ? brand.primary : '#E5E0D5'}" stroke="${done ? brand.primaryDark : '#B6AFA0'}" stroke-width="1.4"/>
              ${done ? `<path d="M 75 ${y + 10} L 79 ${y + 14} L 86 ${y + 6}" fill="none" stroke="${brand.onPrimary}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
              <rect x="98" y="${y + 3}" width="${idx === 1 ? 66 : 72}" height="6" rx="3" fill="${done ? '#27272A' : '#A1A1AA'}"/>
              <rect x="98" y="${y + 12}" width="${idx === 2 ? 44 : 54}" height="4.5" rx="2.2" fill="#B8B2A5"/>
            `;
          })
          .join('')}
      `;
      break;
    }

    case 'prop-lightbulb': {
      const glowScale = 1 + 0.14 * Math.sin(t * 4);
      bodySvg = `
        <ellipse cx="120" cy="208" rx="48" ry="8" fill="rgba(0,0,0,0.4)"/>
        <!-- Raios radiantes animados na cor da marca -->
        <g transform="translate(120, 96) scale(${glowScale.toFixed(2)})" ${glowAttr}>
          ${[0, 45, 90, 135, 180, 225, 270, 315]
            .map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x1 = Math.cos(rad) * 58;
              const y1 = Math.sin(rad) * 58;
              const x2 = Math.cos(rad) * 74;
              const y2 = Math.sin(rad) * 74;
              return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${brand.accent}" stroke-width="4" stroke-linecap="round" opacity="0.82"/>`;
            })
            .join('')}
        </g>
        <!-- Halo de luz -->
        <circle cx="120" cy="96" r="56" fill="${hexToRgba(brand.primary, 0.25 + pulse * 0.14)}"/>
        <!-- Bulbo de vidro fiel com interior da marca -->
        <path d="M 120 44 C 88 44 68 68 72 98 C 75 118 92 128 96 146 L 144 146 C 148 128 165 118 168 98 C 172 68 152 44 120 44 Z" fill="url(#${uid}-brand)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Filamento brilhante -->
        <path d="M 106 144 L 106 106 Q 113 94 120 106 Q 127 94 134 106 L 134 144" fill="none" stroke="${brand.onPrimary}" stroke-width="3.2" stroke-linecap="round"/>
        <!-- Reflexo especular do vidro -->
        <path d="M 88 76 Q 94 60 112 56" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="4" stroke-linecap="round"/>
        <!-- Rosca metálica fiel -->
        <rect x="96" y="148" width="48" height="12" rx="4" fill="url(#${uid}-metal)"/>
        <rect x="99" y="162" width="42" height="11" rx="4" fill="${FIXED.metalMid}"/>
        <path d="M 106 174 L 134 174 L 128 186 Q 120 190 112 186 Z" fill="${FIXED.metalDark}"/>
      `;
      break;
    }

    case 'prop-book': {
      const pageLift = Math.sin(t * 2.6) * 4;
      bodySvg = `
        <ellipse cx="120" cy="198" rx="84" ry="10" fill="rgba(0,0,0,0.42)"/>
        <!-- Capa dura na cor da marca -->
        <path d="M 28 74 Q 74 62 120 82 Q 166 62 212 74 L 212 174 Q 166 162 120 182 Q 74 162 28 174 Z" fill="url(#${uid}-brand)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Páginas creme fiéis -->
        <path d="M 38 64 Q 80 54 120 76 L 120 168 Q 80 148 38 160 Z" fill="${FIXED.paperCream}" stroke="${FIXED.paperShade}" stroke-width="1.2"/>
        <path d="M 202 ${(64 - pageLift).toFixed(1)} Q 160 ${(54 - pageLift).toFixed(1)} 120 76 L 120 168 Q 160 148 202 160 Z" fill="#FFFDF8" stroke="${FIXED.paperShade}" stroke-width="1.2"/>
        <!-- Linhas tipográficas nas páginas -->
        <line x1="52" y1="88" x2="104" y2="96" stroke="#A8A29E" stroke-width="3" stroke-linecap="round"/>
        <line x1="52" y1="104" x2="104" y2="112" stroke="#A8A29E" stroke-width="3" stroke-linecap="round"/>
        <line x1="52" y1="120" x2="96" y2="127" stroke="#A8A29E" stroke-width="3" stroke-linecap="round"/>
        <rect x="134" y="88" width="52" height="28" rx="5" fill="${hexToRgba(brand.primary, 0.25)}" stroke="${brand.primary}" stroke-width="1.5"/>
        <line x1="134" y1="130" x2="184" y2="124" stroke="#A8A29E" stroke-width="3" stroke-linecap="round"/>
        <!-- Marcador de página na cor de destaque -->
        <path d="M 114 76 L 126 76 L 126 192 L 120 184 L 114 192 Z" fill="${brand.accent}"/>
        <!-- Partículas flutuantes -->
        <circle cx="96" cy="${(46 - pulse * 10).toFixed(1)}" r="3.5" fill="${brand.accent}" opacity="0.85"/>
        <circle cx="146" cy="${(40 - (1 - pulse) * 10).toFixed(1)}" r="2.8" fill="${brand.primaryLight}" opacity="0.85"/>
      `;
      break;
    }

    case 'prop-rocket': {
      const flameH = 26 + Math.sin(t * 18) * 10;
      bodySvg = `
        <ellipse cx="120" cy="212" rx="52" ry="8" fill="rgba(0,0,0,0.4)"/>
        <!-- Chama natural fiel (laranja + amarelo quente) -->
        <path d="M 104 166 Q 120 ${(176 + flameH).toFixed(1)} 136 166 Z" fill="${FIXED.flameOuter}" opacity="0.92"/>
        <path d="M 110 166 Q 120 ${(170 + flameH * 0.65).toFixed(1)} 130 166 Z" fill="${FIXED.flameInner}"/>
        <!-- Aletas laterais na cor da marca -->
        <path d="M 88 124 L 58 158 L 86 154 Z" fill="${brand.primary}" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        <path d="M 152 124 L 182 158 L 154 154 Z" fill="${brand.primary}" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        <!-- Fuselagem metálica fiel -->
        <path d="M 120 26 C 154 58 158 118 144 162 L 96 162 C 82 118 86 58 120 26 Z" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <!-- Ogiva e faixa da marca -->
        <path d="M 120 26 C 134 40 142 54 146 68 L 94 68 C 98 54 106 40 120 26 Z" fill="url(#${uid}-brand)"/>
        <rect x="94" y="138" width="52" height="10" rx="3" fill="${brand.accent}"/>
        <!-- Escotilha de vidro -->
        <circle cx="120" cy="100" r="18" fill="#0F172A" stroke="${FIXED.metalDark}" stroke-width="4.5"/>
        <circle cx="120" cy="100" r="12" fill="${brand.accent}" opacity="0.45"/>
        <circle cx="115" cy="95" r="4" fill="rgba(255,255,255,0.75)"/>
        <!-- Motor bocal -->
        <rect x="102" y="160" width="36" height="10" rx="4" fill="${FIXED.metalDark}"/>
      `;
      break;
    }

    case 'prop-gear-system': {
      const rot1 = (t * 44) % 360;
      const rot2 = -((t * 44 * (10 / 7)) % 360) + 18;
      const gear1 = buildGearPath(0, 0, 56, 44, 10);
      const gear2 = buildGearPath(0, 0, 40, 30, 7);
      bodySvg = `
        <ellipse cx="120" cy="204" rx="76" ry="10" fill="rgba(0,0,0,0.4)"/>
        <!-- Engrenagem maior metálica fiel + centro da marca -->
        <g transform="translate(92, 118) rotate(${rot1.toFixed(1)})" filter="url(#${uid}-softshadow)">
          <path d="${gear1}" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}"/>
          <circle cx="0" cy="0" r="26" fill="${FIXED.chassisTop}" stroke="${brand.primary}" stroke-width="4"/>
          <circle cx="0" cy="0" r="12" fill="${brand.accent}"/>
        </g>
        <!-- Engrenagem menor na cor da marca -->
        <g transform="translate(166, 94) rotate(${rot2.toFixed(1)})" filter="url(#${uid}-softshadow)">
          <path d="${gear2}" fill="url(#${uid}-brand)" stroke="${strokeInk}" stroke-width="${strokeW}"/>
          <circle cx="0" cy="0" r="16" fill="${FIXED.chassisDeep}" stroke="${brand.accent}" stroke-width="2.5"/>
          <circle cx="0" cy="0" r="7" fill="${FIXED.metalLight}"/>
        </g>
      `;
      break;
    }

    case 'prop-planet-rings': {
      const moonAngle = t * 1.4;
      const moonX = 120 + Math.cos(moonAngle) * 86;
      const moonY = 120 + Math.sin(moonAngle) * 28;
      bodySvg = `
        <ellipse cx="120" cy="206" rx="70" ry="9" fill="rgba(0,0,0,0.38)"/>
        <!-- Metade traseira do anel -->
        <path d="M 32 134 A 94 28 -18 0 1 208 106" fill="none" stroke="${brand.primary}" stroke-width="11" opacity="0.65"/>
        <!-- Planeta -->
        <circle cx="120" cy="120" r="56" fill="url(#${uid}-metal-dark)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <path d="M 68 104 Q 120 88 172 104 Q 168 118 120 112 Q 72 118 68 104 Z" fill="${brand.primary}" opacity="0.72"/>
        <path d="M 74 134 Q 120 124 166 134 Q 158 148 120 142 Q 82 148 74 134 Z" fill="${brand.accent}" opacity="0.45"/>
        <circle cx="98" cy="96" r="16" fill="rgba(255,255,255,0.12)"/>
        <!-- Metade frontal do anel -->
        <path d="M 208 106 A 94 28 -18 0 1 32 134" fill="none" stroke="${brand.accent}" stroke-width="9" stroke-linecap="round" ${glowAttr}/>
        <!-- Satélite em órbita -->
        <circle cx="${moonX.toFixed(1)}" cy="${moonY.toFixed(1)}" r="10" fill="url(#${uid}-metal)" stroke="${brand.accent}" stroke-width="2"/>
      `;
      break;
    }

    case 'prop-geometric-totem': {
      const rA = (t * 42) % 360;
      const rB = (-t * 58) % 360;
      bodySvg = `
        <ellipse cx="120" cy="208" rx="64" ry="9" fill="rgba(0,0,0,0.42)"/>
        <g transform="translate(120, 114)">
          <g transform="rotate(${rA.toFixed(1)})">
            <ellipse cx="0" cy="0" rx="74" ry="30" fill="none" stroke="${brand.primary}" stroke-width="4" opacity="0.85"/>
          </g>
          <g transform="rotate(${rB.toFixed(1)})">
            <ellipse cx="0" cy="0" rx="66" ry="26" fill="none" stroke="${brand.accent}" stroke-width="3" stroke-dasharray="14 8" ${glowAttr}/>
          </g>
          <!-- Cristal facetado central -->
          <polygon points="0,-54 40,0 0,54 -40,0" fill="url(#${uid}-brand)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
          <polygon points="0,-54 40,0 0,6" fill="rgba(255,255,255,0.28)"/>
          <polygon points="0,6 40,0 0,54" fill="rgba(0,0,0,0.22)"/>
          <circle cx="0" cy="0" r="${(9 + pulse * 3).toFixed(1)}" fill="${brand.onPrimary}" opacity="0.9"/>
        </g>
      `;
      break;
    }

    case 'prop-spaceship': {
      const thrust = 18 + Math.sin(t * 16) * 8;
      bodySvg = `
        <ellipse cx="120" cy="204" rx="78" ry="10" fill="rgba(0,0,0,0.4)"/>
        <!-- Propulsor de plasma na cor de destaque -->
        <path d="M 36 116 L ${(36 - thrust).toFixed(1)} 124 L 36 132 Z" fill="${brand.accent}" ${glowAttr}/>
        <!-- Asas traseiras -->
        <path d="M 52 108 L 86 64 L 116 102 Z" fill="${brand.primary}" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        <path d="M 52 140 L 86 184 L 116 146 Z" fill="${brand.primaryDark}" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        <!-- Fuselagem aerodinâmica metálica fiel -->
        <path d="M 42 110 C 86 92 154 96 206 124 C 154 152 86 156 42 138 Z" fill="url(#${uid}-metal)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <path d="M 68 120 L 182 124 L 68 128 Z" fill="${brand.accent}"/>
        <!-- Cockpit -->
        <ellipse cx="142" cy="118" rx="22" ry="10" fill="#0F172A" stroke="${brand.accent}" stroke-width="2"/>
        <path d="M 128 115 Q 142 110 156 115" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="2.5" stroke-linecap="round"/>
      `;
      break;
    }

    case 'prop-studio-desk': {
      const studioScreenUi = Array.from({ length: 9 }, (_, i) => {
        const bh = 8 + Math.abs(Math.sin(t * 3.4 + i * 0.75)) * 22;
        const bx = 80 + i * 9.5;
        return `<rect x="${bx.toFixed(1)}" y="${(82 - bh / 2).toFixed(1)}" width="5.5" height="${bh.toFixed(1)}" rx="2.75" fill="${i % 2 === 0 ? brand.primary : brand.accent}"/>`;
      }).join('');
      bodySvg = `
        <ellipse cx="120" cy="204" rx="92" ry="10" fill="rgba(0,0,0,0.44)"/>
        <!-- Monitor de estúdio -->
        <rect x="64" y="48" width="112" height="68" rx="10" fill="url(#${uid}-metal-dark)" stroke="${FIXED.metalMid}" stroke-width="2" filter="url(#${uid}-softshadow)"/>
        <rect x="70" y="54" width="100" height="56" rx="5" fill="#10121A"/>
        ${studioScreenUi}
        <rect x="78" y="99" width="84" height="4" rx="2" fill="rgba(255,255,255,0.16)"/>
        <rect x="78" y="99" width="${(26 + Math.abs(Math.sin(t * 1.1)) * 50).toFixed(1)}" height="4" rx="2" fill="${brand.accent}"/>
        <rect x="112" y="116" width="16" height="18" fill="${FIXED.metalMid}"/>
        <rect x="96" y="130" width="48" height="6" rx="3" fill="${FIXED.metalDark}"/>
        <!-- Pés metálicos fiéis -->
        <rect x="44" y="146" width="12" height="52" rx="3" fill="${FIXED.metalDark}"/>
        <rect x="184" y="146" width="12" height="52" rx="3" fill="${FIXED.metalDark}"/>
        <!-- Tampo em madeira fiel + fita LED da marca -->
        <rect x="26" y="136" width="188" height="14" rx="5" fill="url(#${uid}-wood)" stroke="${strokeInk}" stroke-width="${strokeW}"/>
        <rect x="34" y="148" width="172" height="3.5" rx="1.8" fill="${brand.primary}" ${glowAttr}/>
      `;
      break;
    }

    default: {
      bodySvg = `
        <ellipse cx="120" cy="204" rx="68" ry="10" fill="rgba(0,0,0,0.4)"/>
        <rect x="52" y="52" width="136" height="136" rx="28" fill="url(#${uid}-brand)" stroke="${strokeInk}" stroke-width="${strokeW}" filter="url(#${uid}-softshadow)"/>
        <circle cx="120" cy="120" r="32" fill="${brand.onPrimary}" opacity="0.22"/>
      `;
      break;
    }
  }

  return `<svg viewBox="0 0 240 240" width="100%" height="100%" shape-rendering="${style.shapeRendering}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <style>${scopedSvgStyle}</style>
      ${style.buildSvgDefs(uid, brand.accent, t)}
      <linearGradient id="${uid}-brand" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${brand.primaryLight}"/>
        <stop offset="100%" stop-color="${brand.primaryDark}"/>
      </linearGradient>
      <linearGradient id="${uid}-metal" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="${FIXED.metalLight}"/>
        <stop offset="52%" stop-color="${FIXED.metalMid}"/>
        <stop offset="100%" stop-color="${FIXED.metalDark}"/>
      </linearGradient>
      <linearGradient id="${uid}-metal-dark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${FIXED.chassisTop}"/>
        <stop offset="100%" stop-color="${FIXED.chassisDeep}"/>
      </linearGradient>
      <linearGradient id="${uid}-wood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${FIXED.woodLight}"/>
        <stop offset="100%" stop-color="${FIXED.woodDark}"/>
      </linearGradient>
      <radialGradient id="${uid}-lens" cx="35%" cy="35%" r="68%">
        <stop offset="0%" stop-color="${brand.accent}"/>
        <stop offset="45%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#020617"/>
      </radialGradient>
    </defs>
    <g id="${uid}-art" ${artFilter}>
      <g ${subjectShadow}>
        ${bodySvg}
      </g>
    </g>
    ${style.buildOverlayMarkup(uid, 240, 240, t)}
  </svg>`;
}

export function formatCompactObjectsForPrompt(
  items: ProceduralObjectBlueprint[] = BUILTIN_PROCEDURAL_OBJECTS
): string {
  return items
    .map(
      (obj) =>
        `- ${obj.id} (${obj.kind} | 2D Dual-Color | ${obj.motionBehavior || 'animated'}): ${obj.name || obj.label} — ${obj.description || ''}`
    )
    .join('\n');
}
