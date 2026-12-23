/**
 * Visual Studio v11.3 — Engine Estrutural 100% 2D para os 19 Objetos & Elementos (33 Estilos + propConfig Numérico)
 *
 * Arquitetura v13.0 (Polimórfica 2D/2.5D + Cinema 3D + IA Realista) · ZERO injeção automática de logomarca em ativos globais.
 *
 * REVOLUÇÃO ESTRUTURAL ETAPA 3:
 * - Substituição Semântica Completa de Materiais (`style.resolveMaterial`) em TODOS os 19 objetos 2D:
 *   cada forma recebe fill, opacidade, contorno, dasharray e filtro físico do estilo ativo (Neon Wireframe,
 *   Holograma Sci-Fi com anel projetor, Blueprint CAD com cotas 180mm, Câmera Térmica FLIR com núcleo quente,
 *   Matrix ASCII verde fósforo, Papel Recortado com sombra física individual por peça, Claymation/Pixar 3D sem
 *   contorno preto, Aquarela úmida, Pixel Art / 8-Bit / Game Boy LCD crispEdges, Toy Bricks com pinos ABS,
 *   Comic HQ / Anime com starburst, Needle Felt com costura, Rubber Hose 1930, Crayon e Sand Animation).
 * - Micro-atributos numéricos (`propConfig`): strokeScale, shadowDepth, glowIntensity, motionSpeed, motionAmplitude.
 * - Sistema Dual-Color: materiais físicos fiéis no modo Editorial + telas, faixas, gráficos e badges na paleta da marca.
 */
import type { VisualStyleRecord } from '@/lib/visual-styles';
import type { SceneLightContext } from './environment-pipeline';
import {
  hexToRgba,
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  shadeHex,
  type BrandColorInput,
  type ResolvedStyleMaterial,
  type SemanticMaterialRole,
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
  | 'prop-dry-erase-marker'
  | 'prop-forensic-loupe'
  | 'prop-stopwatch-hud'
  | 'prop-dossier-folder'
  | 'prop-magnet-pin'
  | 'prop-cutaway-engine'
  | 'prop-custom-svg';

export interface ObjectPropConfig {
  /** Multiplicador de espessura de contorno do estilo (0.5 a 2.0; padrão 1.0) */
  strokeScale?: number;
  /** Profundidade da sombra de contato/camada (0.0 a 1.5; padrão 1.0) */
  shadowDepth?: number;
  /** Intensidade de brilho/glow em elementos emissivos (0.0 a 1.5; padrão 1.0) */
  glowIntensity?: number;
  /** Velocidade da animação interna e de palco (0.25 a 2.5; padrão 1.0) */
  motionSpeed?: number;
  /** Amplitude da animação de palco (0.25 a 2.0; padrão 1.0) */
  motionAmplitude?: number;
}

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
  /** Objetos 2D são camadas transparentes sobrepostas sem background obrigatório em cenas/vídeos (padrão: true) */
  transparentBackground?: boolean;
  primaryColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  scale?: number;
  /** Micro-atributos numéricos do objeto 2D (Etapa 3 v11.3) */
  propConfig?: ObjectPropConfig;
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
  /** Cues de SFX (pop, clique, giro, impacto) editáveis na Super Timeline do ADM (v12.0) */
  audioCues?: Array<{
    sfxAssetId: string;
    sfxRole?: string;
    offsetSec: number;
    maxDurationSec?: number;
    vol?: number;
    label?: string;
  }>;
}

const DEFAULT_PROP_CONFIG: ObjectPropConfig = {
  strokeScale: 1.0,
  shadowDepth: 1.0,
  glowIntensity: 1.0,
  motionSpeed: 1.0,
  motionAmplitude: 1.0,
};

export const BUILTIN_PROCEDURAL_OBJECTS: ProceduralObjectBlueprint[] = [
  {
    id: 'obj-laptop-studio',
    name: 'Laptop Editorial de Estúdio',
    label: 'Laptop Studio',
    category: 'Tecnologia & UI',
    description:
      'Chassi fiel em alumínio escovado com tela animada de timeline/código e interface adaptada à paleta da marca e aos 33 estilos.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-smartphone-916',
    name: 'Smartphone Vertical 9:16',
    label: 'Smartphone 9:16',
    category: 'Tecnologia & UI',
    description:
      'Moldura fiel em titânio grafite com feed vertical animado e botões de ação adaptados à paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-cinema-camera',
    name: 'Câmera de Cinema & Estúdio',
    label: 'Câmera Cinema',
    category: 'Produção & Mídia',
    description:
      'Corpo metálico e lente óptica fiéis com anel de foco girando, LED REC piscando e faixa lateral na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-clapperboard',
    name: 'Claquete Cinematográfica Animada',
    label: 'Claquete',
    category: 'Produção & Mídia',
    description:
      'Base grafite clássica com braço articulado batendo no ritmo do vídeo e listras adaptadas à paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-microphone-pro',
    name: 'Microfone Condensador Podcast',
    label: 'Microfone Pro',
    category: 'Produção & Mídia',
    description:
      'Grade metálica e braço articulado fiéis com ondas sonoras concêntricas e anel luminoso na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-megaphone-alert',
    name: 'Megafone de Impacto & CTA',
    label: 'Megafone CTA',
    category: 'Marketing & Negócios',
    description:
      'Estrutura cinza/grafite fiel com cone, faixa de destaque e ondas acústicas pulsando na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-chart-card',
    name: 'Painel Analítico de Crescimento',
    label: 'Gráfico ROI',
    category: 'Marketing & Negócios',
    description:
      'Cartão de vidro escuro com barras subindo, curva de tendência desenhada ao vivo e KPIs na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-trophy-silver',
    name: 'Troféu Editorial de Conquista',
    label: 'Troféu',
    category: 'Marketing & Negócios',
    description:
      'Taça metálica com brilho contínuo e base em madeira escura + faixa, estrelas e placa TOP #1 na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-pix-card',
    name: 'Cartão Inteligente & Pagamento',
    label: 'Cartão / Pix',
    category: 'Marketing & Negócios',
    description:
      'Cartão corporativo com chip metálico fiel, ondas contactless animadas e acabamento na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-checklist-board',
    name: 'Prancheta Checklist Interativa',
    label: 'Checklist',
    category: 'Narrativa & Educação',
    description:
      'Prancheta em madeira/papel creme fiel com itens sendo marcados em sequência na paleta da marca ativa.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-lightbulb-idea',
    name: 'Lâmpada de Ideia & Insight',
    label: 'Ideia / Insight',
    category: 'Narrativa & Educação',
    description:
      'Bulbo de vidro e rosca metálica fiéis com filamento pulsante e raios geométricos na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-book-story',
    name: 'Livro Aberto de Histórias',
    label: 'Livro Aberto',
    category: 'Narrativa & Educação',
    description:
      'Páginas de papel creme fiéis com capa, marcador de cetim e partículas narrativas na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-rocket-orbital',
    name: 'Foguete de Lançamento Editorial',
    label: 'Foguete',
    category: 'Espaço & Tecnologia',
    description:
      'Fuselagem metálica e chama quente fiéis com aletas, faixas e escotilha iluminada na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-gear-system',
    name: 'Engrenagens de Automação',
    label: 'Engrenagens',
    category: 'Marketing & Negócios',
    description:
      'Duas engrenagens metálicas engrenadas girando em sentidos opostos sincronizados com núcleo na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-planet-rings',
    name: 'Planeta Orbital com Anéis',
    label: 'Planeta',
    category: 'Espaço & Tecnologia',
    description:
      'Esfera atmosférica com anéis inclinados e satélite em órbita contínua + faixas energéticas na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-geometric-totem',
    name: 'Cristal & Giroscópio Editorial',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-spaceship-3d',
    name: 'Nave Futurista Aerodinâmica',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-studio-desk',
    name: 'Bancada de Estúdio com Monitor',
    label: 'Mesa Estúdio',
    category: 'Produção & Mídia',
    description:
      'Tampo em madeira natural e pés grafite fiéis + monitor exibindo ondas animadas na paleta da marca.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-ultrareal-camera-cutout',
    name: 'Slot Produto / Cutout Real (PNG)',
    label: 'Cutout Real',
    category: 'Ultra-Realista & Real',
    description:
      'Slot leve para qualquer produto real da sua marca ou PNG recortado com sombra de contato 2.5D e acabamento do estilo.',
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
    propConfig: { ...DEFAULT_PROP_CONFIG },
    aiPrompt: 'Studio product photography isolated on transparent background, crisp studio rim light',
  },
  {
    id: 'obj-dry-erase-marker',
    name: 'Marcador de Quadro Branco',
    label: 'Marcador Quadro',
    category: 'Explicador & Aula',
    description:
      'Caneta marcadora flutuante com corpo branco, faixa/tampa na cor da marca e sombra projetada dinâmica.',
    tags: ['whiteboard', 'marcador', 'caneta', 'aula', 'explicador'],
    kind: 'prop-dry-erase-marker',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#2563EB',
    accentColor: '#60A5FA',
    surfaceColor: '#F8FAFC',
    scale: 1,
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-forensic-loupe',
    name: 'Lupa Óptica Forense',
    label: 'Lupa Forense',
    category: 'Documentário & Investigação',
    description:
      'Lupa de inspeção com lente translúcida, brilho especular e retícula técnica para investigações visuais.',
    tags: ['lupa', 'investigacao', 'forense', 'detalhe', 'zoom'],
    kind: 'prop-forensic-loupe',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#FF4A2E',
    accentColor: '#F8FAFC',
    surfaceColor: '#18181B',
    scale: 1,
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-stopwatch-hud',
    name: 'Cronômetro de Precisão HUD',
    label: 'Cronômetro HUD',
    category: 'Documentário & Investigação',
    description:
      'Cronômetro circular com ponteiro animado e arco de progresso na cor da marca para cenas sincronizadas.',
    tags: ['cronometro', 'tempo', 'countdown', 'investigacao', 'hud'],
    kind: 'prop-stopwatch-hud',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'orbit-pulse',
    scope: 'global',
    primaryColor: '#FF4A2E',
    accentColor: '#E4E4E7',
    surfaceColor: '#18181B',
    scale: 1,
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-dossier-folder',
    name: 'Pasta Dossiê & Evidência',
    label: 'Pasta Dossiê',
    category: 'Documentário & Investigação',
    description:
      'Pasta de arquivo parda com aba numerada, folha interna visível e selo de destaque na paleta da marca.',
    tags: ['dossie', 'arquivo', 'documento', 'prova', 'editorial'],
    kind: 'prop-dossier-folder',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#D97706',
    accentColor: '#FF4A2E',
    surfaceColor: '#27272A',
    scale: 1,
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-magnet-pin',
    name: 'Ímã de Quadro & Pino',
    label: 'Ímã Quadro',
    category: 'Explicador & Aula',
    description:
      'Ímã brilhante com brilho especular e sombra de contato realista para fixar ideias em quadros brancos.',
    tags: ['ima', 'pino', 'whiteboard', 'destaque', 'quadro'],
    kind: 'prop-magnet-pin',
    renderMode: '2d-vector',
    realismTier: 'cartoon',
    complexity: 'simple',
    motionBehavior: 'animated',
    motionPreset: 'bounce-pop',
    scope: 'global',
    primaryColor: '#2563EB',
    accentColor: '#FFFFFF',
    surfaceColor: '#18181B',
    scale: 0.9,
    propConfig: { ...DEFAULT_PROP_CONFIG },
  },
  {
    id: 'obj-cutaway-engine',
    name: 'Módulo Cutaway em Camadas',
    label: 'Módulo Cutaway',
    category: 'Espaço & Tecnologia',
    description:
      'Bloco técnico em corte explodido com 3 camadas separadas e núcleo energético pulsante na cor da marca.',
    tags: ['teardown', 'cutaway', 'arquitetura', 'camadas', 'tech'],
    kind: 'prop-cutaway-engine',
    renderMode: '2d-vector',
    realismTier: 'flat-2d',
    complexity: 'complex',
    motionBehavior: 'animated',
    motionPreset: 'float',
    scope: 'global',
    primaryColor: '#38BDF8',
    accentColor: '#E4E4E7',
    surfaceColor: '#0F172A',
    scale: 1.05,
    propConfig: { ...DEFAULT_PROP_CONFIG },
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
 * Decorações estruturais de estilo específicas para Objetos 2D:
 * Blueprint CAD (cotas 180mm + eixos), Holograma (base projetora + HUD), Toy Bricks (base ABS com pinos),
 * Comic HQ (starburst de ação atrás do objeto), Câmera Térmica (escala FLIR), Matrix (brackets verdes).
 */
function renderObjectStyleEmbellishments(
  uid: string,
  geometryMode: string,
  t: number
): { back: string; front: string } {
  if (geometryMode === 'blueprint-cad') {
    return {
      back: `<g pointer-events="none" opacity="0.55">
        <line x1="120" y1="12" x2="120" y2="228" stroke="#E8F4FF" stroke-width="0.9" stroke-dasharray="5 4"/>
        <line x1="12" y1="120" x2="228" y2="120" stroke="#E8F4FF" stroke-width="0.9" stroke-dasharray="5 4"/>
      </g>`,
      front: `<g pointer-events="none">
        <line x1="28" y1="224" x2="212" y2="224" stroke="#E8F4FF" stroke-width="1.2"/>
        <line x1="28" y1="219" x2="28" y2="229" stroke="#E8F4FF" stroke-width="1.2"/>
        <line x1="212" y1="219" x2="212" y2="229" stroke="#E8F4FF" stroke-width="1.2"/>
        <rect x="92" y="216" width="56" height="14" rx="2" fill="#0A3573" stroke="#E8F4FF" stroke-width="0.9"/>
        <text x="120" y="226" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#E8F4FF">180mm</text>
        <text x="14" y="20" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#BFDBFE">PART · 2D</text>
      </g>`,
    };
  }
  if (geometryMode === 'hologram-mesh') {
    const scanY = (24 + ((t * 72) % 192)).toFixed(1);
    return {
      back: `<g pointer-events="none">
        <polygon points="62,212 178,212 206,42 34,42" fill="rgba(34,243,255,0.06)"/>
        <ellipse cx="120" cy="212" rx="74" ry="12" fill="none" stroke="#22F3FF" stroke-width="2" stroke-dasharray="9 4" opacity="0.82"/>
        <ellipse cx="120" cy="212" rx="46" ry="7" fill="rgba(34,243,255,0.22)" stroke="#ECFEFF" stroke-width="1.2"/>
      </g>`,
      front: `<g pointer-events="none">
        <line x1="22" y1="${scanY}" x2="218" y2="${scanY}" stroke="#67E8F9" stroke-width="1.6" opacity="0.58"/>
        <path d="M 16 32 L 16 16 L 32 16 M 208 16 L 224 16 L 224 32 M 16 208 L 16 224 L 32 224 M 208 224 L 224 224 L 224 208" fill="none" stroke="#22F3FF" stroke-width="1.8" opacity="0.8"/>
      </g>`,
    };
  }
  if (geometryMode === 'neon-wireframe') {
    return {
      back: `<g pointer-events="none">
        <ellipse cx="120" cy="206" rx="76" ry="12" fill="rgba(255,42,157,0.16)" stroke="#00F0FF" stroke-width="1.8" filter="url(#${uid}-neontube)"/>
      </g>`,
      front: '',
    };
  }
  if (geometryMode === 'thermal-ir') {
    return {
      back: '',
      front: `<g pointer-events="none">
        <rect x="218" y="42" width="7" height="104" rx="3" fill="url(#${uid}-obj-thermal-bar)" stroke="#FEF08A" stroke-width="0.9"/>
        <text x="221" y="36" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700" fill="#FEF08A">40°</text>
        <text x="221" y="156" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700" fill="#C084FC">18°</text>
      </g>`,
    };
  }
  if (geometryMode === 'matrix-ascii') {
    return {
      back: '',
      front: `<g pointer-events="none" opacity="0.72">
        <text x="14" y="20" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#00FF41">[0x2D::OK]</text>
        <text x="180" y="226" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#00FF41">101101</text>
      </g>`,
    };
  }
  if (geometryMode === 'comic-cel') {
    return {
      back: `<g pointer-events="none" opacity="0.22">
        <polygon points="120,10 134,70 188,28 158,86 226,86 170,120 222,162 156,154 176,220 120,174 64,220 84,154 18,162 70,120 14,86 82,86 52,28 106,70" fill="#FDE047"/>
      </g>`,
      front: '',
    };
  }
  if (geometryMode === 'toy-brick') {
    return {
      back: `<g pointer-events="none">
        <rect x="44" y="202" width="152" height="14" rx="3" fill="#1E40AF" stroke="#0F172A" stroke-width="2.2"/>
        ${[58, 86, 114, 142, 170]
          .map(
            (sx) =>
              `<rect x="${sx}" y="196" width="14" height="6" rx="1.5" fill="#2563EB" stroke="#0F172A" stroke-width="1.8"/>`
          )
          .join('')}
      </g>`,
      front: '',
    };
  }
  return { back: '', front: '' };
}

/**
 * Renderizador Estrutural 2D para todos os 19 Objetos (Dual-Color + 33 Estilos + propConfig numérico, ZERO logo automática).
 * Quando `includeStageBackdrop === false` (composição dentro de vídeos/modelos), renderiza o objeto com fundo
 * 100% transparente — sem caixa de backdrop, moldura de palco ou overlay retangular.
 */
export function renderObject2DSvg(
  bp: ProceduralObjectBlueprint,
  rawT = 0,
  brandPalette?: BrandColorInput | null,
  _brandLogoUrl?: string | null,
  activeStyle?: VisualStyleRecord | null,
  includeStageBackdrop = true,
  sceneLight?: SceneLightContext | null
): string {
  // Regra v11.0+: objetos globais NUNCA injetam logomarca automaticamente
  const brand = resolveDualBrandTokens(
    brandPalette,
    bp.primaryColor || '#71717A',
    bp.accentColor || '#E4E4E7',
    null
  );
  const style = resolveStudio2DStyleProfile(activeStyle);
  const cfg = bp.propConfig || {};
  const strokeScale = Math.max(0.5, Math.min(2.0, cfg.strokeScale ?? 1.0));
  const shadowDepth = Math.max(0, Math.min(1.5, cfg.shadowDepth ?? 1.0));
  const glowIntensity = Math.max(0, Math.min(1.5, cfg.glowIntensity ?? 1.0));
  const motionSpeed = Math.max(0.25, Math.min(2.5, cfg.motionSpeed ?? 1.0));

  const t = style.quantizeTime(rawT * motionSpeed);
  const uid = sanitizeSvgId(`obj-${bp.id}`);
  const gMode = style.geometryMode;
  const isPixel = gMode === 'pixel-grid' || gMode === 'lcd-gameboy';
  const isClay = gMode === 'clay-sculpt';
  const isWireStyle =
    gMode === 'neon-wireframe' ||
    gMode === 'hologram-mesh' ||
    gMode === 'blueprint-cad' ||
    gMode === 'matrix-ascii';
  const isThermal = gMode === 'thermal-ir';
  const isLcd = gMode === 'lcd-gameboy';
  const isSand = gMode === 'sand-silhouette';
  const isOverrideMaterial = isWireStyle || isThermal || isLcd || isSand;

  const mat = (role: SemanticMaterialRole, baseHex: string): ResolvedStyleMaterial =>
    style.resolveMaterial(role, baseHex, uid, brand, strokeScale);

  const mMetal = mat('metal', '#B8BCC6');
  const mMetalDark = mat('structure', '#262933');
  const mChassis = mat('structure', '#111319');
  const mWood = mat('wood', '#9E6836');
  const mPaper = mat('paper', '#F4F1EA');
  const mBrandP = mat('outfit-primary', brand.primary);
  const mBrandA = mat('outfit-accent', brand.accent);
  const mEmissive = mat('emissive', '#FDE68A');

  const partShadow = style.getPartShadowAttr(uid);
  const glowAttr =
    (style.neonGlow || glowIntensity > 1.05) && glowIntensity > 0.05
      ? `filter="url(#${uid}-glow)"`
      : '';
  const artFilter = style.getArtGroupFilterAttr(uid);
  const subjectShadow = shadowDepth > 0.05 ? style.getSubjectShadowAttr(uid) : '';
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  const safeFont = style.fontDisplay.replace(/"/g, "'");
  const rPx = (baseRx: number) => (isPixel ? 0 : isClay ? Math.round(baseRx * 1.45) : baseRx);

  // Paleta fiel física para modo editorial, substituída dinamicamente nos 33 estilos
  const FIXED = {
    metalLight: isOverrideMaterial ? mMetal.highlight : '#D4D4DA',
    metalMid: isOverrideMaterial ? mMetal.fill : '#8C909B',
    metalDark: isOverrideMaterial ? mMetalDark.shadow : '#3A3D47',
    chassisTop: isOverrideMaterial ? mMetalDark.fill : '#262933',
    chassisDeep: isOverrideMaterial ? mChassis.fill : '#111319',
    woodLight: isOverrideMaterial ? mWood.highlight : '#B47A44',
    woodDark: isOverrideMaterial ? mWood.shadow : '#6B4220',
    paperCream: isOverrideMaterial ? mPaper.fill : '#F4F1EA',
    paperShade: isOverrideMaterial ? mPaper.shadow : '#DFD9CC',
    recRed: isThermal ? '#FFFFFF' : isWireStyle ? mBrandA.stroke : '#EF4444',
    flameOuter: isThermal ? '#FFFFFF' : isWireStyle ? mBrandA.stroke : '#F97316',
    flameInner: isThermal ? '#FEF08A' : isWireStyle ? mBrandP.stroke : '#FDE68A',
  };

  // Fills semânticos prontos (usam gradiente rico nos modos editoriais/volumétricos, e fill do estilo nos modos override!)
  const fillMetal = isOverrideMaterial ? mMetal.fill : `url(#${uid}-metal)`;
  const fillMetalDark = isOverrideMaterial ? mMetalDark.fill : `url(#${uid}-metal-dark)`;
  const fillWood = isOverrideMaterial ? mWood.fill : `url(#${uid}-wood)`;
  const fillBrand = isOverrideMaterial ? mBrandP.fill : `url(#${uid}-brand)`;
  const colBrandP = isOverrideMaterial ? mBrandP.stroke !== 'none' ? mBrandP.stroke : mBrandP.fill : brand.primary;
  const colBrandA = isOverrideMaterial ? mBrandA.stroke !== 'none' ? mBrandA.stroke : mBrandA.fill : brand.accent;
  const colOnBrand = isWireStyle ? '#FFFFFF' : isLcd ? '#0F380F' : brand.onPrimary;

  const lightMood = sceneLight?.mood || 'auto';
  const lightSide = sceneLight?.lightSide || 'left';
  const sceneShadowHex = sceneLight?.shadowColor || '#3B324C';
  const sceneTintHex = sceneLight?.tintColor || sceneLight?.keyColor || '#FFF6E8';
  const sceneTintStrength = sceneLight
    ? Math.max(0, Math.min(0.32, sceneLight.tintStrength * (sceneLight.intensity || 0.72)))
    : 0;
  const sceneShadowOffsetX = sceneLight?.shadowOffsetX ?? 0;
  const gradX1 = lightSide === 'right' ? '1' : '0';
  const gradX2 = lightSide === 'right' ? '0' : '1';
  const plumInkDx = lightSide === 'left' ? '1.4' : lightSide === 'right' ? '-1.4' : '0.6';
  const rimLightDx = lightSide === 'left' ? '-1.4' : lightSide === 'right' ? '1.4' : '0';
  const usePlumWeightInk = !style.zeroInkOutline && !isOverrideMaterial && !isClay && !isPixel;

  const rawStrokeInk = style.zeroInkOutline ? 'none' : mMetal.stroke !== 'none' ? mMetal.stroke : style.inkStrokeColor;
  const strokeInk =
    !isOverrideMaterial &&
    (rawStrokeInk === '#000000' || rawStrokeInk === '#09090B' || rawStrokeInk === '#18181B') &&
    style.archetype !== 'comic-hq'
      ? '#241726'
      : rawStrokeInk;
  const strokeW = style.zeroInkOutline ? 0 : Math.min(4.2, Math.max(0.8, style.inkStrokeWidth * strokeScale));
  const strokeDash = style.inkStrokeDasharray ? `stroke-dasharray="${style.inkStrokeDasharray}"` : '';
  const contactShadow = (_cx: number, _cy: number, _rx: number, _ry: number) => '';

  // CSS SVG estrutural cobrindo TODOS os 23 arquétipos dos 33 estilos
  let scopedSvgStyle = `#${uid}-art text { font-family: ${safeFont}, system-ui, sans-serif; }`;
  if (style.archetype === 'clay-sculpt' || style.archetype === 'pixar-soft') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle, #${uid}-art ellipse { stroke: none !important; }`;
  } else if (style.archetype === 'paper-cutout') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: rgba(255,253,245,0.58); stroke-width: ${(0.9 * strokeScale).toFixed(2)}px; filter: url(#${uid}-papershadow); }`;
  } else if (style.archetype === 'neon-cyber') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #FF2A9D; stroke-width: ${(2.3 * strokeScale).toFixed(2)}px; filter: url(#${uid}-neontube); }`;
  } else if (style.archetype === 'hologram-scifi') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #22F3FF; stroke-width: ${(1.9 * strokeScale).toFixed(2)}px; fill-opacity: 0.84; filter: url(#${uid}-neontube); }`;
  } else if (style.archetype === 'blueprint-cad') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #E8F4FF; stroke-width: ${(1.8 * strokeScale).toFixed(2)}px; }`;
  } else if (style.archetype === 'matrix-ascii') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #00FF41; stroke-width: ${(1.8 * strokeScale).toFixed(2)}px; filter: url(#${uid}-neontube); }`;
  } else if (style.archetype === 'thermal-ir') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #9333EA; stroke-width: ${(0.9 * strokeScale).toFixed(2)}px; }`;
  } else if (style.archetype === 'watercolor-wash') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #5C402D; stroke-width: ${(1.45 * strokeScale).toFixed(2)}px; fill-opacity: 0.82; filter: url(#${uid}-wash); }`;
  } else if (style.archetype === 'comic-hq') {
    scopedSvgStyle += `#${uid}-art rect, #${uid}-art path, #${uid}-art polygon, #${uid}-art circle { stroke: #09090B; stroke-width: ${(2.8 * strokeScale).toFixed(2)}px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'cel-anime' || style.archetype === 'toy-plastic') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art polygon, #${uid}-art rect { stroke: ${style.inkStrokeColor}; stroke-width: ${(Math.min(2.6, style.inkStrokeWidth) * strokeScale).toFixed(2)}px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'crayon-boil') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #9A3412; stroke-width: ${(2.4 * strokeScale).toFixed(2)}px; stroke-dasharray: 8 2 4 1.5; stroke-linecap: round; }`;
  } else if (style.archetype === 'felt-wool') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #FCE7F3; stroke-width: ${(2.1 * strokeScale).toFixed(2)}px; stroke-dasharray: 4.5 3.2; stroke-linecap: round; filter: url(#${uid}-papershadow); }`;
  } else if (style.archetype === 'rubber-hose-1930') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #1C1917; stroke-width: ${(3.0 * strokeScale).toFixed(2)}px; stroke-linejoin: round; }`;
  } else if (style.archetype === 'pixel-retro') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: ${style.inkStrokeColor}; stroke-width: ${(1.8 * strokeScale).toFixed(2)}px; }`;
  } else if (style.archetype === 'lcd-gameboy') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon, #${uid}-art circle { stroke: #0F380F; stroke-width: ${(2.3 * strokeScale).toFixed(2)}px; }`;
  } else if (style.archetype === 'storybook-gouache' || style.archetype === 'tin-vintage') {
    scopedSvgStyle += `#${uid}-art path, #${uid}-art rect, #${uid}-art polygon { stroke: ${style.inkStrokeColor}; stroke-width: ${(1.7 * strokeScale).toFixed(2)}px; stroke-linejoin: round; }`;
  }

  const embellishments = renderObjectStyleEmbellishments(uid, gMode, t);

  // Vetor customizado importado (Iconify CC0 ou gerado por IA)
  if (bp.kind === 'prop-custom-svg' && bp.customSvgMarkup) {
    const cleanInner = bp.customSvgMarkup
      .replace(/^<\?xml[^>]*>/i, '')
      .replace(/<svg[^>]*>/i, '')
      .replace(/<\/svg>/i, '');
    const viewBoxMatch = bp.customSvgMarkup.match(/viewBox=["']([^"']+)["']/i);
    const innerVb = viewBoxMatch ? viewBoxMatch[1] : '0 0 24 24';
    return `<svg viewBox="0 0 240 240" width="100%" height="100%" data-geometry-mode="${gMode}" data-style-archetype="${style.archetype}" data-scene-light-mood="${lightMood}" data-transparent-overlay="${includeStageBackdrop ? 'false' : 'true'}" shape-rendering="${style.shapeRendering}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <style>${scopedSvgStyle}</style>
        ${style.buildSvgDefs(uid, brand.accent, t)}
        <linearGradient id="${uid}-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${FIXED.chassisTop}"/>
          <stop offset="100%" stop-color="${FIXED.chassisDeep}"/>
        </linearGradient>
        <linearGradient id="${uid}-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${colBrandP}"/>
          <stop offset="100%" stop-color="${colBrandA}"/>
        </linearGradient>
      </defs>
      ${embellishments.back}
      <g id="${uid}-art" ${artFilter}>
        ${contactShadow(120, 212, 68, 12)}
        <rect x="34" y="32" width="172" height="168" rx="${rPx(34)}" fill="${isOverrideMaterial ? mMetalDark.fill : `url(#${uid}-card)`}" stroke="url(#${uid}-ring)" stroke-width="${Math.max(1.5, 3.0 * strokeScale).toFixed(1)}" ${partShadow}/>
        <rect x="44" y="42" width="152" height="148" rx="${rPx(26)}" fill="${hexToRgba(colBrandP, 0.16)}" stroke="${hexToRgba(colBrandA, 0.4)}" stroke-width="1.2"/>
        <svg x="68" y="64" width="104" height="104" viewBox="${innerVb}" color="${colBrandA}" fill="none" stroke="currentColor" ${glowAttr}>
          ${cleanInner}
        </svg>
      </g>
      ${embellishments.front}
      ${style.buildOverlayMarkup(uid, 240, 240, t)}
    </svg>`;
  }

  let bodySvg = '';
  const mainStrokeAttrs =
    strokeW > 0 ? `stroke="${strokeInk}" stroke-width="${strokeW.toFixed(2)}" ${strokeDash}` : `stroke="none"`;

  switch (bp.kind) {
    case 'prop-laptop': {
      const w1 = 44 + Math.sin(t * 2.8) * 14;
      const w2 = 70 + Math.cos(t * 2.2) * 18;
      const w3 = 52 + Math.sin(t * 3.1 + 1.2) * 16;
      const playheadX = 56 + ((t * 24) % 108);
      bodySvg = `
        ${contactShadow(120, 196, 88, 11)}
        <rect x="36" y="46" width="168" height="114" rx="${rPx(12)}" fill="${fillMetal}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="43" y="53" width="154" height="100" rx="${rPx(7)}" fill="${FIXED.chassisDeep}"/>
        <circle cx="120" cy="58" r="2" fill="${FIXED.metalMid}"/>
        <rect x="49" y="62" width="142" height="85" rx="${rPx(4)}" fill="${isThermal ? `url(#${uid}-thermal-warm)` : isOverrideMaterial ? mChassis.fill : '#161822'}"/>
        <rect x="55" y="68" width="26" height="5" rx="${rPx(2.5)}" fill="${colBrandA}" ${glowAttr}/>
        <rect x="55" y="79" width="${w1.toFixed(1)}" height="6" rx="${rPx(3)}" fill="${colBrandP}"/>
        <rect x="55" y="90" width="${w2.toFixed(1)}" height="6" rx="${rPx(3)}" fill="${colBrandA}" opacity="0.88"/>
        <rect x="55" y="101" width="${w3.toFixed(1)}" height="6" rx="${rPx(3)}" fill="${colBrandA}" opacity="0.92"/>
        <rect x="55" y="116" width="130" height="24" rx="${rPx(4)}" fill="${FIXED.chassisDeep}" stroke="${hexToRgba(colBrandP, 0.5)}" stroke-width="1"/>
        <rect x="60" y="121" width="38" height="6" rx="${rPx(2)}" fill="${colBrandP}"/>
        <rect x="102" y="121" width="46" height="6" rx="${rPx(2)}" fill="${colBrandA}"/>
        <rect x="68" y="130" width="66" height="5" rx="${rPx(2)}" fill="${colBrandP}" opacity="0.8"/>
        <line x1="${playheadX.toFixed(1)}" y1="115" x2="${playheadX.toFixed(1)}" y2="141" stroke="${colBrandA}" stroke-width="1.8"/>
        <rect x="136" y="66" width="44" height="26" rx="${rPx(5)}" fill="${FIXED.chassisDeep}" stroke="${hexToRgba(colBrandA, 0.65)}" stroke-width="1.2"/>
        <circle cx="145" cy="75" r="3" fill="${colBrandA}"/>
        <rect x="152" y="73" width="22" height="4" rx="${rPx(2)}" fill="${colBrandP}"/>
        <rect x="142" y="83" width="32" height="4" rx="${rPx(2)}" fill="rgba(255,255,255,0.24)"/>
        ${!isOverrideMaterial ? `<polygon points="49,62 94,62 66,147 49,147" fill="rgba(255,255,255,0.06)"/>` : ''}
        <path d="M 18 164 L 222 164 L 210 183 Q 207 188 200 188 L 40 188 Q 33 188 30 183 Z" fill="${fillMetal}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="96" y="164" width="48" height="6" rx="${rPx(3)}" fill="${FIXED.metalDark}"/>
        <line x1="28" y1="181" x2="212" y2="181" stroke="${colBrandP}" stroke-width="2" opacity="0.88"/>
      `;
      break;
    }

    case 'prop-smartphone': {
      const scrollY = Math.sin(t * 2.2) * 8;
      const heartScale = 1 + 0.16 * Math.abs(Math.sin(t * 3.6));
      bodySvg = `
        ${contactShadow(120, 214, 52, 9)}
        <rect x="64" y="24" width="112" height="184" rx="${rPx(22)}" fill="${fillMetalDark}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="72" y="33" width="96" height="166" rx="${rPx(15)}" fill="${isThermal ? `url(#${uid}-thermal-mid)` : FIXED.chassisDeep}"/>
        <rect x="102" y="39" width="36" height="7" rx="${rPx(3.5)}" fill="#050608"/>
        <g transform="translate(0, ${scrollY.toFixed(1)})">
          <rect x="80" y="82" width="80" height="58" rx="${rPx(10)}" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillBrand}" ${glowAttr}/>
          <polygon points="113,101 113,121 131,111" fill="${colOnBrand}" opacity="0.95"/>
          <rect x="80" y="146" width="54" height="6" rx="${rPx(3)}" fill="${colBrandA}"/>
          <rect x="80" y="156" width="76" height="5" rx="${rPx(2.5)}" fill="rgba(255,255,255,0.28)"/>
          <rect x="80" y="166" width="60" height="5" rx="${rPx(2.5)}" fill="rgba(255,255,255,0.18)"/>
        </g>
        <rect x="82" y="54" width="76" height="18" rx="${rPx(6)}" fill="${FIXED.chassisTop}" stroke="${hexToRgba(colBrandA, 0.5)}" stroke-width="1"/>
        <circle cx="91" cy="63" r="3" fill="${colBrandA}"/>
        <rect x="98" y="60.5" width="34" height="5" rx="${rPx(2.5)}" fill="${colBrandP}"/>
        <g transform="translate(154, 150) scale(${heartScale.toFixed(2)})">
          <circle cx="0" cy="0" r="10" fill="${colBrandA}" ${mainStrokeAttrs}/>
          <path d="M 0 4.5 C -5 1 -6 -3.5 -3 -5 C -1 -5.8 0 -4 0 -3 C 0 -4 1 -5.8 3 -5 C 6 -3.5 5 1 0 4.5 Z" fill="${colOnBrand}"/>
        </g>
        <rect x="100" y="191" width="40" height="3.5" rx="${rPx(1.8)}" fill="rgba(255,255,255,0.58)"/>
      `;
      break;
    }

    case 'prop-cinema-camera': {
      const recOpacity = Math.sin(t * 5.2) > 0 ? 1 : 0.28;
      const lensRot = (t * 48) % 360;
      bodySvg = `
        ${contactShadow(120, 198, 76, 11)}
        <path d="M 64 82 L 64 60 Q 64 52 74 52 L 136 52 Q 146 52 146 60 L 146 82" fill="none" stroke="${FIXED.metalMid}" stroke-width="10" stroke-linecap="round"/>
        <rect x="82" y="45" width="44" height="14" rx="${rPx(5)}" fill="${fillBrand}"/>
        <rect x="38" y="80" width="128" height="86" rx="${rPx(14)}" fill="${fillMetalDark}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="38" y="96" width="128" height="10" fill="${colBrandP}" opacity="0.92"/>
        <path d="M 164 94 L 204 78 L 204 166 L 164 150 Z" fill="${fillMetalDark}" ${mainStrokeAttrs}/>
        <ellipse cx="204" cy="122" rx="10" ry="42" fill="${FIXED.chassisDeep}" stroke="${colBrandA}" stroke-width="2"/>
        <g transform="translate(128, 126)" ${partShadow}>
          <circle cx="0" cy="0" r="30" fill="${FIXED.chassisDeep}" stroke="${FIXED.metalLight}" stroke-width="4.2"/>
          <g transform="rotate(${lensRot.toFixed(1)})">
            <circle cx="0" cy="0" r="22" fill="none" stroke="${colBrandA}" stroke-width="2.2" stroke-dasharray="7 5"/>
          </g>
          <circle cx="0" cy="0" r="14" fill="${isThermal ? `url(#${uid}-thermal-hot)` : `url(#${uid}-lens)`}"/>
          <circle cx="-5" cy="-5" r="4" fill="rgba(255,255,255,0.65)"/>
        </g>
        <circle cx="56" cy="92" r="5" fill="${FIXED.recRed}" opacity="${recOpacity.toFixed(2)}"/>
        <text x="66" y="95.5" font-weight="800" font-size="9" fill="${colOnBrand}">REC</text>
        <rect x="50" y="120" width="44" height="22" rx="${rPx(4)}" fill="${FIXED.chassisDeep}" stroke="${colBrandP}" stroke-width="1.3"/>
        <rect x="55" y="125" width="22" height="4" rx="${rPx(2)}" fill="${colBrandA}"/>
        <rect x="55" y="133" width="${(14 + Math.abs(Math.sin(t * 4)) * 20).toFixed(1)}" height="4" rx="${rPx(2)}" fill="${colBrandP}"/>
        <rect x="74" y="166" width="60" height="14" rx="${rPx(4)}" fill="${FIXED.metalDark}"/>
      `;
      break;
    }

    case 'prop-clapperboard': {
      const phase = (t * 1.1) % 2.4;
      const clapAngle =
        phase < 0.5
          ? -24 * Math.sin((phase / 0.5) * (Math.PI / 2))
          : phase < 0.72
            ? -24 * (1 - (phase - 0.5) / 0.22)
            : 0;
      bodySvg = `
        ${contactShadow(120, 204, 76, 10)}
        <rect x="44" y="96" width="152" height="96" rx="${rPx(10)}" fill="${fillMetalDark}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="44" y="96" width="152" height="20" rx="${rPx(4)}" fill="${FIXED.chassisDeep}"/>
        <polygon points="56,96 74,96 64,116 46,116" fill="${colBrandA}"/>
        <polygon points="92,96 110,96 100,116 82,116" fill="${colBrandP}"/>
        <polygon points="128,96 146,96 136,116 118,116" fill="${colBrandA}"/>
        <polygon points="164,96 182,96 172,116 154,116" fill="${colBrandP}"/>
        <g transform="rotate(${clapAngle.toFixed(1)} 48 94)" ${partShadow}>
          <rect x="44" y="72" width="152" height="22" rx="${rPx(5)}" fill="${FIXED.chassisTop}" ${mainStrokeAttrs}/>
          <polygon points="58,72 76,72 86,94 68,94" fill="${colBrandP}"/>
          <polygon points="94,72 112,72 122,94 104,94" fill="${colBrandA}"/>
          <polygon points="130,72 148,72 158,94 140,94" fill="${colBrandP}"/>
          <polygon points="166,72 184,72 192,94 176,94" fill="${colBrandA}"/>
          <circle cx="52" cy="83" r="4" fill="${FIXED.metalLight}"/>
        </g>
        <rect x="60" y="128" width="120" height="36" rx="${rPx(6)}" fill="${FIXED.chassisDeep}" stroke="${hexToRgba(colBrandA, 0.55)}" stroke-width="1.3"/>
        <line x1="60" y1="146" x2="180" y2="146" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
        <line x1="120" y1="128" x2="120" y2="164" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
        <text x="90" y="140.5" text-anchor="middle" font-weight="800" font-size="9" fill="${colBrandA}">SCENE 01</text>
        <text x="150" y="140.5" text-anchor="middle" font-weight="800" font-size="9" fill="${colOnBrand}">TAKE 02</text>
        <rect x="70" y="152" width="38" height="5" rx="${rPx(2.5)}" fill="${colBrandP}"/>
        <rect x="130" y="152" width="38" height="5" rx="${rPx(2.5)}" fill="rgba(255,255,255,0.28)"/>
        <line x1="60" y1="176" x2="180" y2="176" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
        <rect x="60" y="180" width="38" height="5" rx="${rPx(2)}" fill="${colBrandP}"/>
        <rect x="142" y="180" width="38" height="5" rx="${rPx(2)}" fill="${colBrandA}"/>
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
        ${contactShadow(120, 208, 58, 9)}
        <circle cx="120" cy="82" r="${r1.toFixed(1)}" fill="none" stroke="${colBrandA}" stroke-width="2.2" opacity="${o1.toFixed(2)}" ${glowAttr}/>
        <circle cx="120" cy="82" r="${r2.toFixed(1)}" fill="none" stroke="${colBrandP}" stroke-width="2.2" opacity="${o2.toFixed(2)}"/>
        <path d="M 80 100 C 80 148 160 148 160 100" fill="none" stroke="${FIXED.metalMid}" stroke-width="7" stroke-linecap="round"/>
        <line x1="120" y1="138" x2="120" y2="188" stroke="${FIXED.metalMid}" stroke-width="8" stroke-linecap="round"/>
        <rect x="78" y="186" width="84" height="14" rx="${rPx(7)}" fill="${fillMetalDark}" ${mainStrokeAttrs}/>
        <rect x="92" y="36" width="56" height="92" rx="${rPx(28)}" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillMetal}" ${mainStrokeAttrs} ${partShadow}/>
        <line x1="100" y1="54" x2="140" y2="54" stroke="${FIXED.metalDark}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="97" y1="64" x2="143" y2="64" stroke="${FIXED.metalDark}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="97" y1="74" x2="143" y2="74" stroke="${FIXED.metalDark}" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="92" y="84" width="56" height="8" fill="${colBrandA}" ${glowAttr}/>
        <path d="M 92 92 L 148 92 L 148 100 A 28 28 0 0 1 92 100 Z" fill="${fillBrand}"/>
        <rect x="52" y="${(96 - vu1).toFixed(1)}" width="6" height="${vu1.toFixed(1)}" rx="${rPx(3)}" fill="${colBrandA}" opacity="0.88"/>
        <rect x="182" y="${(96 - vu2).toFixed(1)}" width="6" height="${vu2.toFixed(1)}" rx="${rPx(3)}" fill="${colBrandP}" opacity="0.88"/>
      `;
      break;
    }

    case 'prop-megaphone': {
      const waveOff = (t * 36) % 24;
      const wAlpha = Math.max(0.1, 0.9 - waveOff / 26);
      bodySvg = `
        ${contactShadow(114, 200, 68, 10)}
        <path d="M 76 134 L 92 184 Q 95 192 84 194 L 74 195 Q 66 196 63 187 L 52 134 Z" fill="${fillMetalDark}" ${mainStrokeAttrs}/>
        <path d="M 46 98 L 166 48 L 166 168 L 46 132 Z" fill="${fillMetal}" ${mainStrokeAttrs} ${partShadow}/>
        <path d="M 118 68 L 166 48 L 166 168 L 118 154 Z" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillBrand}"/>
        <ellipse cx="166" cy="108" rx="14" ry="60" fill="${FIXED.chassisDeep}" stroke="${colBrandA}" stroke-width="3.2"/>
        <ellipse cx="164" cy="108" rx="7" ry="26" fill="${colBrandA}" opacity="0.9"/>
        <rect x="30" y="96" width="22" height="38" rx="${rPx(8)}" fill="${FIXED.chassisTop}" ${mainStrokeAttrs}/>
        <path d="M ${(186 + waveOff * 0.5).toFixed(1)} 82 Q ${(204 + waveOff * 0.6).toFixed(1)} 108 ${(186 + waveOff * 0.5).toFixed(1)} 134" fill="none" stroke="${colBrandA}" stroke-width="4" stroke-linecap="round" opacity="${wAlpha.toFixed(2)}" ${glowAttr}/>
        <path d="M ${(198 + waveOff).toFixed(1)} 66 Q ${(224 + waveOff).toFixed(1)} 108 ${(198 + waveOff).toFixed(1)} 150" fill="none" stroke="${colBrandP}" stroke-width="3.2" stroke-linecap="round" opacity="${(wAlpha * 0.72).toFixed(2)}"/>
      `;
      break;
    }

    case 'prop-chart-card': {
      const b1 = 36 + Math.sin(t * 2.1) * 10;
      const b2 = 58 + Math.cos(t * 1.9) * 12;
      const b3 = 82 + Math.sin(t * 2.3 + 0.7) * 14;
      const b4 = 104 + Math.cos(t * 2.5) * 12;
      bodySvg = `
        ${contactShadow(120, 206, 82, 10)}
        <rect x="28" y="32" width="184" height="162" rx="${rPx(18)}" fill="${fillMetalDark}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="42" y="44" width="66" height="22" rx="${rPx(11)}" fill="${FIXED.chassisDeep}" stroke="${colBrandP}" stroke-width="1.3"/>
        <circle cx="53" cy="55" r="3.5" fill="${colBrandA}"/>
        <text x="80" y="58.5" text-anchor="middle" font-weight="800" font-size="9" fill="${colOnBrand}">GROWTH</text>
        <rect x="148" y="44" width="50" height="22" rx="${rPx(11)}" fill="${fillBrand}"/>
        <text x="173" y="58.5" text-anchor="middle" font-weight="800" font-size="10" fill="${colOnBrand}">+148%</text>
        <line x1="44" y1="100" x2="196" y2="100" stroke="rgba(255,255,255,0.1)" stroke-dasharray="4 4"/>
        <line x1="44" y1="138" x2="196" y2="138" stroke="rgba(255,255,255,0.1)" stroke-dasharray="4 4"/>
        <line x1="44" y1="174" x2="196" y2="174" stroke="rgba(255,255,255,0.24)" stroke-width="1.5"/>
        <rect x="52" y="${(174 - b1).toFixed(1)}" width="24" height="${b1.toFixed(1)}" rx="${rPx(6)}" fill="${mBrandP.shadow}"/>
        <rect x="88" y="${(174 - b2).toFixed(1)}" width="24" height="${b2.toFixed(1)}" rx="${rPx(6)}" fill="${colBrandP}"/>
        <rect x="124" y="${(174 - b3).toFixed(1)}" width="24" height="${b3.toFixed(1)}" rx="${rPx(6)}" fill="${mBrandP.highlight}"/>
        <rect x="160" y="${(174 - b4).toFixed(1)}" width="24" height="${b4.toFixed(1)}" rx="${rPx(6)}" fill="${isThermal ? `url(#${uid}-thermal-hot)` : colBrandA}" ${glowAttr}/>
        <polyline points="64,${(166 - b1).toFixed(1)} 100,${(166 - b2).toFixed(1)} 136,${(166 - b3).toFixed(1)} 172,${(166 - b4).toFixed(1)}" fill="none" stroke="${colOnBrand}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="172" cy="${(166 - b4).toFixed(1)}" r="${(5 + pulse * 2).toFixed(1)}" fill="${colBrandA}" ${mainStrokeAttrs}/>
      `;
      break;
    }

    case 'prop-trophy': {
      const sparkA = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.4));
      bodySvg = `
        ${contactShadow(120, 208, 64, 9)}
        <path d="M 74 58 C 44 58 44 106 78 108" fill="none" stroke="${FIXED.metalLight}" stroke-width="9" stroke-linecap="round"/>
        <path d="M 166 58 C 196 58 196 106 162 108" fill="none" stroke="${FIXED.metalLight}" stroke-width="9" stroke-linecap="round"/>
        <path d="M 70 42 L 170 42 L 160 108 C 155 132 138 144 120 144 C 102 144 85 132 80 108 Z" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillMetal}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="74" y="66" width="92" height="14" rx="${rPx(4)}" fill="${fillBrand}" opacity="0.94"/>
        <polygon points="120,86 125,97 137,98 128,106 130,118 120,112 110,118 112,106 103,98 115,97" fill="${colBrandA}" ${glowAttr}/>
        <rect x="110" y="142" width="20" height="20" fill="${FIXED.metalMid}"/>
        <path d="M 70 160 L 170 160 L 178 196 L 62 196 Z" fill="${fillWood}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="84" y="167" width="72" height="22" rx="${rPx(5)}" fill="${FIXED.chassisDeep}" stroke="${colBrandA}" stroke-width="1.3"/>
        <text x="120" y="181.5" text-anchor="middle" font-weight="900" font-size="9.5" letter-spacing="1.2" fill="${colBrandA}">TOP #1</text>
        <circle cx="56" cy="44" r="4" fill="${colBrandA}" opacity="${sparkA.toFixed(2)}"/>
        <circle cx="188" cy="54" r="3.2" fill="${colOnBrand}" opacity="${(1 - sparkA * 0.5).toFixed(2)}"/>
      `;
      break;
    }

    case 'prop-pix-card': {
      const shimmerX = -40 + ((t * 95) % 280);
      const nfcAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 3.5));
      bodySvg = `
        ${contactShadow(120, 196, 84, 10)}
        <defs>
          <clipPath id="${uid}-cardclip"><rect x="26" y="54" width="188" height="122" rx="${rPx(18)}"/></clipPath>
        </defs>
        <rect x="26" y="54" width="188" height="122" rx="${rPx(18)}" fill="${isThermal ? `url(#${uid}-thermal-mid)` : fillBrand}" ${mainStrokeAttrs} ${partShadow}/>
        <g clip-path="url(#${uid}-cardclip)">
          <circle cx="192" cy="166" r="56" fill="${hexToRgba(colBrandA, 0.24)}"/>
          ${!isOverrideMaterial ? `<polygon points="${shimmerX.toFixed(1)},54 ${(shimmerX + 36).toFixed(1)},54 ${(shimmerX - 10).toFixed(1)},176 ${(shimmerX - 46).toFixed(1)},176" fill="rgba(255,255,255,0.16)"/>` : ''}
        </g>
        <rect x="44" y="78" width="34" height="26" rx="${rPx(6)}" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillMetal}" stroke="${FIXED.metalDark}" stroke-width="1.2"/>
        <line x1="44" y1="91" x2="78" y2="91" stroke="${FIXED.metalDark}" stroke-width="1"/>
        <line x1="61" y1="78" x2="61" y2="104" stroke="${FIXED.metalDark}" stroke-width="1"/>
        <path d="M 92 84 Q 98 91 92 98" fill="none" stroke="${colOnBrand}" stroke-width="2.2" stroke-linecap="round" opacity="${nfcAlpha.toFixed(2)}"/>
        <path d="M 98 79 Q 107 91 98 103" fill="none" stroke="${colOnBrand}" stroke-width="2.2" stroke-linecap="round" opacity="${(nfcAlpha * 0.72).toFixed(2)}"/>
        <rect x="142" y="68" width="52" height="22" rx="${rPx(11)}" fill="${FIXED.chassisDeep}" stroke="${hexToRgba(colOnBrand, 0.4)}" stroke-width="1"/>
        <text x="168" y="82.5" text-anchor="middle" font-weight="900" font-size="9.5" letter-spacing="1.2" fill="${colOnBrand}">PAY</text>
        <rect x="44" y="132" width="112" height="7" rx="${rPx(3.5)}" fill="${colOnBrand}" opacity="0.85"/>
        <rect x="44" y="148" width="66" height="5" rx="${rPx(2.5)}" fill="${colOnBrand}" opacity="0.5"/>
        <circle cx="182" cy="146" r="11" fill="${colBrandA}" opacity="0.9"/>
        <circle cx="194" cy="146" r="11" fill="${colOnBrand}" opacity="0.45"/>
      `;
      break;
    }

    case 'prop-checklist': {
      const cycle = t % 4.2;
      const checks = [cycle > 0.4, cycle > 1.25, cycle > 2.1];
      const pct = checks.filter(Boolean).length / 3;
      bodySvg = `
        ${contactShadow(120, 212, 68, 9)}
        <rect x="46" y="34" width="148" height="170" rx="${rPx(16)}" fill="${fillWood}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="58" y="48" width="124" height="144" rx="${rPx(8)}" fill="${FIXED.paperCream}"/>
        <rect x="92" y="24" width="56" height="22" rx="${rPx(6)}" fill="${fillMetal}" ${mainStrokeAttrs}/>
        <circle cx="120" cy="35" r="4" fill="${colBrandP}"/>
        <rect x="70" y="64" width="100" height="7" rx="${rPx(3.5)}" fill="${FIXED.paperShade}"/>
        <rect x="70" y="64" width="${Math.max(12, pct * 100).toFixed(1)}" height="7" rx="${rPx(3.5)}" fill="${colBrandP}"/>
        ${[0, 1, 2]
          .map((idx) => {
            const y = 92 + idx * 32;
            const done = checks[idx];
            return `
              <rect x="70" y="${y}" width="20" height="20" rx="${rPx(6)}" fill="${done ? colBrandP : FIXED.paperShade}" stroke="${done ? colBrandA : FIXED.metalMid}" stroke-width="1.4"/>
              ${done ? `<path d="M 75 ${y + 10} L 79 ${y + 14} L 86 ${y + 6}" fill="none" stroke="${colOnBrand}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
              <rect x="98" y="${y + 3}" width="${idx === 1 ? 66 : 72}" height="6" rx="${rPx(3)}" fill="${done ? FIXED.chassisTop : FIXED.metalMid}"/>
              <rect x="98" y="${y + 12}" width="${idx === 2 ? 44 : 54}" height="4.5" rx="${rPx(2.2)}" fill="${FIXED.metalMid}" opacity="0.65"/>
            `;
          })
          .join('')}
      `;
      break;
    }

    case 'prop-lightbulb': {
      const glowScale = 1 + 0.14 * Math.sin(t * 4);
      bodySvg = `
        ${contactShadow(120, 208, 48, 8)}
        <g transform="translate(120, 96) scale(${glowScale.toFixed(2)})" ${glowAttr}>
          ${[0, 45, 90, 135, 180, 225, 270, 315]
            .map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return `<line x1="${(Math.cos(rad) * 58).toFixed(1)}" y1="${(Math.sin(rad) * 58).toFixed(1)}" x2="${(Math.cos(rad) * 74).toFixed(1)}" y2="${(Math.sin(rad) * 74).toFixed(1)}" stroke="${isThermal ? '#FEF08A' : colBrandA}" stroke-width="4" stroke-linecap="round" opacity="0.86"/>`;
            })
            .join('')}
        </g>
        <circle cx="120" cy="96" r="56" fill="${hexToRgba(colBrandP, 0.22 + pulse * 0.14)}"/>
        <path d="M 120 44 C 88 44 68 68 72 98 C 75 118 92 128 96 146 L 144 146 C 148 128 165 118 168 98 C 172 68 152 44 120 44 Z" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillBrand}" ${mainStrokeAttrs} ${partShadow}/>
        <path d="M 106 144 L 106 106 Q 113 94 120 106 Q 127 94 134 106 L 134 144" fill="none" stroke="${colOnBrand}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M 88 76 Q 94 60 112 56" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="4" stroke-linecap="round"/>
        <rect x="96" y="148" width="48" height="12" rx="${rPx(4)}" fill="${fillMetal}"/>
        <rect x="99" y="162" width="42" height="11" rx="${rPx(4)}" fill="${FIXED.metalMid}"/>
        <path d="M 106 174 L 134 174 L 128 186 Q 120 190 112 186 Z" fill="${FIXED.metalDark}"/>
      `;
      break;
    }

    case 'prop-book': {
      const pageLift = Math.sin(t * 2.6) * 4;
      bodySvg = `
        ${contactShadow(120, 198, 84, 10)}
        <path d="M 28 74 Q 74 62 120 82 Q 166 62 212 74 L 212 174 Q 166 162 120 182 Q 74 162 28 174 Z" fill="${fillBrand}" ${mainStrokeAttrs} ${partShadow}/>
        <path d="M 38 64 Q 80 54 120 76 L 120 168 Q 80 148 38 160 Z" fill="${FIXED.paperCream}" stroke="${FIXED.paperShade}" stroke-width="1.2"/>
        <path d="M 202 ${(64 - pageLift).toFixed(1)} Q 160 ${(54 - pageLift).toFixed(1)} 120 76 L 120 168 Q 160 148 202 160 Z" fill="${mPaper.highlight}" stroke="${FIXED.paperShade}" stroke-width="1.2"/>
        <line x1="52" y1="88" x2="104" y2="96" stroke="${FIXED.metalMid}" stroke-width="3" stroke-linecap="round"/>
        <line x1="52" y1="104" x2="104" y2="112" stroke="${FIXED.metalMid}" stroke-width="3" stroke-linecap="round"/>
        <line x1="52" y1="120" x2="96" y2="127" stroke="${FIXED.metalMid}" stroke-width="3" stroke-linecap="round"/>
        <rect x="134" y="88" width="52" height="28" rx="${rPx(5)}" fill="${hexToRgba(colBrandP, 0.28)}" stroke="${colBrandP}" stroke-width="1.5"/>
        <line x1="134" y1="130" x2="184" y2="124" stroke="${FIXED.metalMid}" stroke-width="3" stroke-linecap="round"/>
        <path d="M 114 76 L 126 76 L 126 192 L 120 184 L 114 192 Z" fill="${colBrandA}"/>
        <circle cx="96" cy="${(46 - pulse * 10).toFixed(1)}" r="3.5" fill="${colBrandA}" opacity="0.85"/>
        <circle cx="146" cy="${(40 - (1 - pulse) * 10).toFixed(1)}" r="2.8" fill="${colBrandP}" opacity="0.85"/>
      `;
      break;
    }

    case 'prop-rocket': {
      const flameH = 26 + Math.sin(t * 18) * 10;
      bodySvg = `
        ${contactShadow(120, 212, 52, 8)}
        <path d="M 104 166 Q 120 ${(176 + flameH).toFixed(1)} 136 166 Z" fill="${FIXED.flameOuter}" opacity="0.94" ${glowAttr}/>
        <path d="M 110 166 Q 120 ${(170 + flameH * 0.65).toFixed(1)} 130 166 Z" fill="${FIXED.flameInner}"/>
        <path d="M 88 124 L 58 158 L 86 154 Z" fill="${fillBrand}" ${mainStrokeAttrs}/>
        <path d="M 152 124 L 182 158 L 154 154 Z" fill="${fillBrand}" ${mainStrokeAttrs}/>
        <path d="M 120 26 C 154 58 158 118 144 162 L 96 162 C 82 118 86 58 120 26 Z" fill="${fillMetal}" ${mainStrokeAttrs} ${partShadow}/>
        <path d="M 120 26 C 134 40 142 54 146 68 L 94 68 C 98 54 106 40 120 26 Z" fill="${fillBrand}"/>
        <rect x="94" y="138" width="52" height="10" rx="${rPx(3)}" fill="${colBrandA}"/>
        <circle cx="120" cy="100" r="18" fill="${FIXED.chassisDeep}" stroke="${FIXED.metalDark}" stroke-width="4.2"/>
        <circle cx="120" cy="100" r="12" fill="${colBrandA}" opacity="0.5"/>
        <circle cx="115" cy="95" r="4" fill="rgba(255,255,255,0.75)"/>
        <rect x="102" y="160" width="36" height="10" rx="${rPx(4)}" fill="${FIXED.metalDark}"/>
      `;
      break;
    }

    case 'prop-gear-system': {
      const rot1 = (t * 44) % 360;
      const rot2 = -((t * 44 * (10 / 7)) % 360) + 18;
      const gear1 = buildGearPath(0, 0, 56, 44, 10);
      const gear2 = buildGearPath(0, 0, 40, 30, 7);
      bodySvg = `
        ${contactShadow(120, 204, 76, 10)}
        <g transform="translate(92, 118) rotate(${rot1.toFixed(1)})" ${partShadow}>
          <path d="${gear1}" fill="${fillMetal}" ${mainStrokeAttrs}/>
          <circle cx="0" cy="0" r="26" fill="${FIXED.chassisTop}" stroke="${colBrandP}" stroke-width="4"/>
          <circle cx="0" cy="0" r="12" fill="${colBrandA}"/>
        </g>
        <g transform="translate(166, 94) rotate(${rot2.toFixed(1)})" ${partShadow}>
          <path d="${gear2}" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillBrand}" ${mainStrokeAttrs}/>
          <circle cx="0" cy="0" r="16" fill="${FIXED.chassisDeep}" stroke="${colBrandA}" stroke-width="2.5"/>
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
        ${contactShadow(120, 206, 70, 9)}
        <path d="M 32 134 A 94 28 -18 0 1 208 106" fill="none" stroke="${colBrandP}" stroke-width="11" opacity="0.68"/>
        <circle cx="120" cy="120" r="56" fill="${isThermal ? `url(#${uid}-thermal-warm)` : fillMetalDark}" ${mainStrokeAttrs} ${partShadow}/>
        <path d="M 68 104 Q 120 88 172 104 Q 168 118 120 112 Q 72 118 68 104 Z" fill="${colBrandP}" opacity="0.72"/>
        <path d="M 74 134 Q 120 124 166 134 Q 158 148 120 142 Q 82 148 74 134 Z" fill="${colBrandA}" opacity="0.48"/>
        <circle cx="98" cy="96" r="16" fill="rgba(255,255,255,0.12)"/>
        <path d="M 208 106 A 94 28 -18 0 1 32 134" fill="none" stroke="${colBrandA}" stroke-width="9" stroke-linecap="round" ${glowAttr}/>
        <circle cx="${moonX.toFixed(1)}" cy="${moonY.toFixed(1)}" r="10" fill="${fillMetal}" stroke="${colBrandA}" stroke-width="2"/>
      `;
      break;
    }

    case 'prop-geometric-totem': {
      const rA = (t * 42) % 360;
      const rB = (-t * 58) % 360;
      bodySvg = `
        ${contactShadow(120, 208, 64, 9)}
        <g transform="translate(120, 114)">
          <g transform="rotate(${rA.toFixed(1)})">
            <ellipse cx="0" cy="0" rx="74" ry="30" fill="none" stroke="${colBrandP}" stroke-width="4" opacity="0.88"/>
          </g>
          <g transform="rotate(${rB.toFixed(1)})">
            <ellipse cx="0" cy="0" rx="66" ry="26" fill="none" stroke="${colBrandA}" stroke-width="3" stroke-dasharray="14 8" ${glowAttr}/>
          </g>
          <polygon points="0,-54 40,0 0,54 -40,0" fill="${isThermal ? `url(#${uid}-thermal-hot)` : fillBrand}" ${mainStrokeAttrs} ${partShadow}/>
          <polygon points="0,-54 40,0 0,6" fill="rgba(255,255,255,0.28)"/>
          <polygon points="0,6 40,0 0,54" fill="rgba(0,0,0,0.22)"/>
          <circle cx="0" cy="0" r="${(9 + pulse * 3).toFixed(1)}" fill="${colOnBrand}" opacity="0.92"/>
        </g>
      `;
      break;
    }

    case 'prop-spaceship': {
      const thrust = 18 + Math.sin(t * 16) * 8;
      bodySvg = `
        ${contactShadow(120, 204, 78, 10)}
        <path d="M 36 116 L ${(36 - thrust).toFixed(1)} 124 L 36 132 Z" fill="${isThermal ? '#FFFFFF' : colBrandA}" ${glowAttr}/>
        <path d="M 52 108 L 86 64 L 116 102 Z" fill="${fillBrand}" ${mainStrokeAttrs}/>
        <path d="M 52 140 L 86 184 L 116 146 Z" fill="${mBrandP.shadow}" ${mainStrokeAttrs}/>
        <path d="M 42 110 C 86 92 154 96 206 124 C 154 152 86 156 42 138 Z" fill="${fillMetal}" ${mainStrokeAttrs} ${partShadow}/>
        <path d="M 68 120 L 182 124 L 68 128 Z" fill="${colBrandA}"/>
        <ellipse cx="142" cy="118" rx="22" ry="10" fill="${FIXED.chassisDeep}" stroke="${colBrandA}" stroke-width="2"/>
        <path d="M 128 115 Q 142 110 156 115" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="2.5" stroke-linecap="round"/>
      `;
      break;
    }

    case 'prop-dry-erase-marker': {
      const lift = Math.sin(t * 2.4) * 5;
      bodySvg = `
        ${contactShadow(120, 198, 72, 9)}
        <g transform="translate(0, ${lift.toFixed(1)}) rotate(-32 120 120)" ${partShadow}>
          <rect x="44" y="102" width="128" height="36" rx="${rPx(8)}" fill="#F8FAFC" ${mainStrokeAttrs}/>
          <rect x="138" y="102" width="34" height="36" rx="${rPx(6)}" fill="${fillBrand}" ${mainStrokeAttrs}/>
          <rect x="74" y="114" width="48" height="10" rx="4" fill="${colBrandP}" opacity="0.85"/>
          <polygon points="44,107 24,115 24,125 44,133" fill="${FIXED.metalDark}" ${mainStrokeAttrs}/>
          <rect x="16" y="116" width="10" height="8" rx="3" fill="${colBrandP}"/>
        </g>
      `;
      break;
    }

    case 'prop-forensic-loupe': {
      const scan = Math.sin(t * 2.1) * 6;
      bodySvg = `
        ${contactShadow(120, 206, 62, 9)}
        <g transform="translate(${scan.toFixed(1)}, 0)" ${partShadow}>
          <rect x="148" y="142" width="22" height="62" rx="${rPx(9)}" transform="rotate(-40 159 173)" fill="${fillMetalDark}" ${mainStrokeAttrs}/>
          <circle cx="108" cy="108" r="56" fill="rgba(224,242,254,0.22)" stroke="${fillMetal}" stroke-width="10"/>
          <circle cx="108" cy="108" r="56" fill="none" stroke="${colBrandP}" stroke-width="3" stroke-dasharray="14 6"/>
          <path d="M 80 86 Q 100 72 126 84" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.72"/>
          <path d="M 96 108 H 120 M 108 96 V 120" stroke="${colBrandP}" stroke-width="2.2" opacity="0.85"/>
        </g>
      `;
      break;
    }

    case 'prop-stopwatch-hud': {
      const handDeg = (t * 60) % 360;
      bodySvg = `
        ${contactShadow(120, 206, 64, 9)}
        <g ${partShadow}>
          <rect x="108" y="34" width="24" height="14" rx="4" fill="${fillMetal}" ${mainStrokeAttrs}/>
          <rect x="160" y="54" width="14" height="20" rx="4" transform="rotate(38 167 64)" fill="${colBrandP}" ${mainStrokeAttrs}/>
          <circle cx="120" cy="122" r="68" fill="${fillMetalDark}" ${mainStrokeAttrs}/>
          <circle cx="120" cy="122" r="56" fill="${FIXED.chassisDeep}" stroke="${colBrandP}" stroke-width="3" stroke-dasharray="8 6"/>
          <g transform="translate(120,122) rotate(${handDeg.toFixed(1)})">
            <line x1="0" y1="8" x2="0" y2="-44" stroke="${colBrandP}" stroke-width="4" stroke-linecap="round" ${glowAttr}/>
          </g>
          <circle cx="120" cy="122" r="7" fill="${colBrandA}"/>
        </g>
      `;
      break;
    }

    case 'prop-dossier-folder': {
      bodySvg = `
        ${contactShadow(120, 204, 82, 9)}
        <g ${partShadow}>
          <path d="M 38 72 L 94 72 L 108 86 L 202 86 L 202 184 L 38 184 Z" fill="#C9A875" ${mainStrokeAttrs}/>
          <rect x="52" y="64" width="136" height="44" rx="${rPx(4)}" fill="#F5F1E6" stroke="#A8A29E" stroke-width="1.5"/>
          <line x1="68" y1="78" x2="156" y2="78" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>
          <path d="M 34 94 L 206 94 L 198 186 L 42 186 Z" fill="#DFBE8B" ${mainStrokeAttrs}/>
          <rect x="74" y="124" width="92" height="26" rx="4" fill="${colBrandP}" opacity="0.92"/>
          <text x="120" y="141" text-anchor="middle" font-family="monospace" font-size="11" font-weight="900" fill="${colOnBrand}">DOSSIÊ #01</text>
        </g>
      `;
      break;
    }

    case 'prop-magnet-pin': {
      const bob = Math.abs(Math.sin(t * 2.8)) * -6;
      bodySvg = `
        ${contactShadow(120, 198, 48, 8)}
        <g transform="translate(0, ${bob.toFixed(1)})" ${partShadow}>
          <circle cx="120" cy="120" r="56" fill="${fillBrand}" ${mainStrokeAttrs}/>
          <circle cx="120" cy="120" r="42" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="4"/>
          <ellipse cx="100" cy="96" rx="18" ry="10" transform="rotate(-30 100 96)" fill="#FFFFFF" opacity="0.58"/>
        </g>
      `;
      break;
    }

    case 'prop-cutaway-engine': {
      const lift = Math.sin(t * 2.2) * 8;
      bodySvg = `
        ${contactShadow(120, 206, 78, 10)}
        <g ${partShadow}>
          <polygon points="120,136 192,162 120,188 48,162" fill="${fillMetalDark}" ${mainStrokeAttrs}/>
          <g transform="translate(0, ${(-lift * 0.5).toFixed(1)})">
            <polygon points="120,100 192,126 120,152 48,126" fill="${fillBrand}" opacity="0.9" ${mainStrokeAttrs}/>
            <circle cx="120" cy="126" r="14" fill="${colBrandA}" ${glowAttr}/>
          </g>
          <g transform="translate(0, ${(-lift).toFixed(1)})">
            <polygon points="120,62 192,88 120,114 48,88" fill="${fillMetal}" ${mainStrokeAttrs}/>
            <polygon points="120,74 166,90 120,106 74,90" fill="none" stroke="${colBrandP}" stroke-width="2.5"/>
          </g>
        </g>
      `;
      break;
    }

    case 'prop-studio-desk': {
      const studioScreenUi = Array.from({ length: 9 }, (_, i) => {
        const bh = 8 + Math.abs(Math.sin(t * 3.4 + i * 0.75)) * 22;
        const bx = 80 + i * 9.5;
        return `<rect x="${bx.toFixed(1)}" y="${(82 - bh / 2).toFixed(1)}" width="5.5" height="${bh.toFixed(1)}" rx="${rPx(2.75)}" fill="${i % 2 === 0 ? colBrandP : colBrandA}"/>`;
      }).join('');
      bodySvg = `
        ${contactShadow(120, 204, 92, 10)}
        <rect x="64" y="48" width="112" height="68" rx="${rPx(10)}" fill="${fillMetalDark}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="70" y="54" width="100" height="56" rx="${rPx(5)}" fill="${isThermal ? `url(#${uid}-thermal-warm)` : FIXED.chassisDeep}"/>
        ${studioScreenUi}
        <rect x="78" y="99" width="84" height="4" rx="${rPx(2)}" fill="rgba(255,255,255,0.16)"/>
        <rect x="78" y="99" width="${(26 + Math.abs(Math.sin(t * 1.1)) * 50).toFixed(1)}" height="4" rx="${rPx(2)}" fill="${colBrandA}"/>
        <rect x="112" y="116" width="16" height="18" fill="${FIXED.metalMid}"/>
        <rect x="96" y="130" width="48" height="6" rx="${rPx(3)}" fill="${FIXED.metalDark}"/>
        <rect x="44" y="146" width="12" height="52" rx="${rPx(3)}" fill="${FIXED.metalDark}"/>
        <rect x="184" y="146" width="12" height="52" rx="${rPx(3)}" fill="${FIXED.metalDark}"/>
        <rect x="26" y="136" width="188" height="14" rx="${rPx(5)}" fill="${fillWood}" ${mainStrokeAttrs} ${partShadow}/>
        <rect x="34" y="148" width="172" height="3.5" rx="${rPx(1.8)}" fill="${colBrandP}" ${glowAttr}/>
      `;
      break;
    }

    default: {
      bodySvg = `
        ${contactShadow(120, 204, 68, 10)}
        <rect x="52" y="52" width="136" height="136" rx="${rPx(28)}" fill="${fillBrand}" ${mainStrokeAttrs} ${partShadow}/>
        <circle cx="120" cy="120" r="32" fill="${colOnBrand}" opacity="0.22"/>
      `;
      break;
    }
  }

  return `<svg viewBox="0 0 240 240" width="100%" height="100%" data-geometry-mode="${gMode}" data-style-archetype="${style.archetype}" data-scene-light-mood="${lightMood}" data-transparent-overlay="${includeStageBackdrop ? 'false' : 'true'}" shape-rendering="${style.shapeRendering}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <style>${scopedSvgStyle}</style>
      ${style.buildSvgDefs(uid, brand.accent, t)}
      <filter id="${uid}-plum-ink-weight" x="-14%" y="-14%" width="128%" height="128%">
        <feDropShadow dx="${plumInkDx}" dy="1.9" stdDeviation="0.35" flood-color="#241726" flood-opacity="0.68"/>
        ${sceneTintStrength > 0.01 ? `<feDropShadow dx="${rimLightDx}" dy="-1.2" stdDeviation="1.4" flood-color="${sceneTintHex}" flood-opacity="${Math.min(0.65, sceneTintStrength * 1.85).toFixed(2)}"/>` : ''}
      </filter>
      <linearGradient id="${uid}-brand" x1="${gradX1}" y1="0" x2="${gradX2}" y2="1">
        <stop offset="0%" stop-color="${mBrandP.highlight}"/>
        <stop offset="100%" stop-color="${mBrandP.shadow}"/>
      </linearGradient>
      <linearGradient id="${uid}-metal" x1="${gradX1}" y1="0" x2="${gradX2}" y2="1">
        <stop offset="0%" stop-color="${FIXED.metalLight}"/>
        <stop offset="52%" stop-color="${FIXED.metalMid}"/>
        <stop offset="100%" stop-color="${FIXED.metalDark}"/>
      </linearGradient>
      <linearGradient id="${uid}-metal-dark" x1="${gradX1}" y1="0" x2="${gradX2}" y2="1">
        <stop offset="0%" stop-color="${FIXED.chassisTop}"/>
        <stop offset="100%" stop-color="${FIXED.chassisDeep}"/>
      </linearGradient>
      <linearGradient id="${uid}-wood" x1="${gradX1}" y1="0" x2="${gradX2}" y2="1">
        <stop offset="0%" stop-color="${FIXED.woodLight}"/>
        <stop offset="100%" stop-color="${FIXED.woodDark}"/>
      </linearGradient>
      <radialGradient id="${uid}-lens" cx="${lightSide === 'right' ? '65%' : '35%'}" cy="35%" r="68%">
        <stop offset="0%" stop-color="${colBrandA}"/>
        <stop offset="45%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#020617"/>
      </radialGradient>
      <linearGradient id="${uid}-obj-thermal-bar" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="30%" stop-color="#FDE047"/>
        <stop offset="60%" stop-color="#F97316"/>
        <stop offset="100%" stop-color="#2E0758"/>
      </linearGradient>
    </defs>
    ${includeStageBackdrop ? embellishments.back : ''}
    <g id="${uid}-art" ${artFilter}>
      <g ${subjectShadow}>
        <g ${usePlumWeightInk ? `filter="url(#${uid}-plum-ink-weight)"` : ''}>
          ${bodySvg}
        </g>
      </g>
    </g>
    ${includeStageBackdrop ? embellishments.front : ''}
    ${includeStageBackdrop ? style.buildOverlayMarkup(uid, 240, 240, t) : ''}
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
