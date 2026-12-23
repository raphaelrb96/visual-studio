/**
 * Visual Studio v11.6 — 6 Ambientes Minimalistas de Estúdio + Camada 2.5D Gerada por IA com Chão Calibrado
 *
 * Arquitetura v13.0 (Polimórfica 2D/2.5D + Cinema 3D + IA Realista · ZERO clip-art poluído / ZERO logo automática):
 * 1. `world-minimal-dark-studio`  — Estúdio Dark Profundo (luz radial da marca + vinheta cinematográfica)
 * 2. `world-editorial-paper`      — Papel Editorial & Documentário (estilo Vox / Johnny Harris para recortes)
 * 3. `world-blueprint-grid`       — Blueprint & Grade Técnica (quadriculado arquitetônico com paralaxe suave)
 * 4. `world-infinity-cyclorama`   — Ciclorama Infinito (palco oficial com CHÃO FIXO em perspectiva para avatares)
 * 5. `world-cinema-bokeh`         — Atmosfera Cinema & Bokeh (profundidade orgânica com luzes suaves)
 * 6. `world-minimal-collage-layers` — Colagem Minimal em Camadas (3 planos orgânicos suaves com paralaxe)
 * 7. `world-ai-scenic-25d`        — Cenário 2.5D Gerado por IA / Foto Real com `groundPlane` calibrado para avatares
 *
 * Mantém aliases 100% retrocompatíveis para todos os IDs legados (`world-studio-editorial`, `world-cartoon-forest`, etc.).
 */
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
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  buildEnvironmentPipelineDefs,
  buildPostProcessingCssFilter,
  renderArchitecturalModelPass,
  renderFogPass,
  renderLightingPass,
  renderPaintedSkyDetailsPass,
  renderPostProcessingPass,
  renderShadingPass,
  renderTexturePass,
  renderWeatherPass,
  resolveEnvironmentPipeline,
  type EnvironmentRenderPipeline,
} from './environment-pipeline';

export * from './environment-pipeline';

export type MinimalEnvironmentPresetId =
  | 'minimal-dark-studio'
  | 'editorial-paper'
  | 'blueprint-grid'
  | 'infinity-cyclorama'
  | 'cinema-bokeh'
  | 'minimal-collage-layers'
  | 'ai-scenic-25d'
  | 'whiteboard-glossy'
  | 'chalkboard-studio'
  | 'archive-lighttable'
  | 'crt-phosphor-grid'
  | 'paper-lightbox';

export type EnvironmentPresetId =
  | MinimalEnvironmentPresetId
  // Aliases legados mantidos para compatibilidade retroativa com projetos/modelos antigos
  | 'studio-editorial'
  | 'night-city-parallax'
  | 'cartoon-forest'
  | 'deep-space-nebula'
  | 'documentary-desert'
  | 'cyber-grid-lab'
  | 'modern-office'
  | 'podcast-stage'
  | 'noir-rain-alley'
  | 'low-poly-mountains';

export type WorldRenderMode =
  | '2d-parallax'
  | 'fictional-stylized'
  | 'ultrarealistic-photo-2.5d'
  | 'ultrarealistic-video-bg'
  | '3d-procedural';

export type WorldRealismTier =
  | 'flat-2d'
  | 'cartoon'
  | 'editorial-2d'
  | 'fictional'
  | 'ultrarealistic'
  | 'stylized-3d';

export type WorldMotionBehavior = 'static' | 'animated';
export type WorldAspectRatio = '9:16' | '16:9' | '1:1';

export type CameraMoveKind =
  | 'static'
  | 'dolly-in'
  | 'dolly-out'
  | 'orbit'
  | 'tracking-shot'
  | 'crane-up'
  | 'pan-parallax'
  | 'pan-right'
  | 'pan-left'
  | 'ken-burns';

export type ParticleKind =
  | 'none'
  | 'stars'
  | 'dust'
  | 'rain'
  | 'snow'
  | 'sparks'
  | 'bokeh'
  | 'fireflies';

export type EnvironmentLightingMood =
  | 'auto'
  | 'dramatic'
  | 'warm-studio'
  | 'neon-night'
  | 'daylight';

export interface EnvironmentSceneConfig {
  /** Multiplicador de profundidade paralaxe entre camadas (0.2 a 2.0; padrão 1.0) */
  parallaxDepth?: number;
  /** Altura percentual da linha do horizonte / chão (55 a 86; padrão 74) */
  horizonPct?: number;
  /** Zoom base de câmera 2D (0.90 a 1.35; padrão 1.0) */
  cameraZoom?: number;
  /** Densidade atmosférica de partículas e névoa (0.0 a 1.0; padrão 0.6) */
  atmosphereDensity?: number;
  /** Multiplicador da espessura de contorno do estilo (0.5 a 2.0; padrão 1.0) */
  strokeScale?: number;
  /** Clima de iluminação global da cena */
  lightingMood?: EnvironmentLightingMood;
}

export interface EnvironmentGroundPlane {
  /** Posição vertical exata do chão em % da tela (58 a 88), onde os pés do personagem apoiam */
  groundY: number;
  /** Opacidade da sombra de contato sob o personagem (0 a 1; padrão 0.55) */
  contactShadowOpacity?: number;
  /** Escala sugerida de perspectiva para avatares neste cenário (0.7 a 1.25; padrão 1.0) */
  perspectiveScale?: number;
  /** Indica se o palco possui plano de chão fixo pronto para personagens de corpo inteiro */
  hasFixedFloor?: boolean;
}

export interface EnvironmentBlueprint {
  id: string;
  name: string;
  category?: string;
  description?: string;
  tags?: string[];
  preset: EnvironmentPresetId;
  mode: '2d' | '3d';
  renderMode?: WorldRenderMode;
  realismTier?: WorldRealismTier;
  motionBehavior?: WorldMotionBehavior;
  scope?: 'global' | 'brand';
  brandId?: string | null;
  bgColor?: string;
  skyTopColor?: string;
  skyBottomColor?: string;
  horizonColor?: string;
  accentColor?: string;
  fogColor?: string;
  fogDensity?: number;
  cameraMove?: CameraMoveKind;
  particleKind?: ParticleKind;
  sceneConfig?: EnvironmentSceneConfig;
  /** Calibração física do chão para ancoragem perfeita de personagens 2D/avatares (v11.6) */
  groundPlane?: EnvironmentGroundPlane;
  /** Pipeline Cinematográfico de 8 Camadas (1 model -> 8 post-processing, v11.7) */
  renderPipeline?: EnvironmentRenderPipeline;
  /** URL de cenário ilustrado/real gerado por IA ou enviado pelo usuário ('ultrarealistic-photo-2.5d') */
  mediaUrl?: string;
  /** URL de vídeo B-roll ('ultrarealistic-video-bg') */
  videoUrl?: string;
  /** Prompt de IA para gerar cenário 2.5D contextual (neve, casa, floresta, cidade, etc.) */
  aiPrompt?: string;
  /** Cues de SFX / áudio ambiente editáveis na Super Timeline do ADM (v12.0) */
  audioCues?: Array<{
    sfxAssetId: string;
    sfxRole?: string;
    offsetSec: number;
    maxDurationSec?: number;
    vol?: number;
    label?: string;
  }>;
}

/**
 * 6 Ambientes Minimalistas de Estúdio + 1 Cenário 2.5D Gerado por IA (Chão Calibrado)
 * Limpos, elegantes, 100% proporcionais em 9:16 / 16:9 / 1:1 e imunes a distorção entre os 33 estilos.
 */
export const BUILTIN_PROCEDURAL_WORLDS: EnvironmentBlueprint[] = [
  {
    id: 'world-minimal-dark-studio',
    name: 'Estúdio Dark Profundo',
    category: 'Minimalista & Motion',
    description:
      'Plano de fundo escuro fosco de alta sofisticação com luz radial suave na cor da marca e vinheta limpa — ideal para motion graphics, texto cinético, SaaS e Reels de retenção.',
    tags: ['dark', 'minimal', 'motion', 'estudio', 'marca'],
    preset: 'minimal-dark-studio',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#121218',
    skyBottomColor: '#09090D',
    horizonColor: '#050508',
    accentColor: '#71717A',
    cameraMove: 'dolly-in',
    particleKind: 'dust',
    sceneConfig: {
      parallaxDepth: 0.7,
      horizonPct: 76,
      cameraZoom: 1.0,
      atmosphereDensity: 0.45,
      strokeScale: 1.0,
      lightingMood: 'dramatic',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.5,
      perspectiveScale: 1.0,
      hasFixedFloor: false,
    },
  },
  {
    id: 'world-editorial-paper',
    name: 'Papel Editorial & Documentário',
    category: 'Documentário & Colagem',
    description:
      'Fundo off-white quente com textura sutil de papel editorial, margem fina e dobra discreta — estilo Vox e Johnny Harris para recortes de revista, manchetes, setas e gráficos.',
    tags: ['editorial', 'documentario', 'papel', 'vox', 'colagem'],
    preset: 'editorial-paper',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#F6F3EC',
    skyBottomColor: '#ECE6DA',
    horizonColor: '#E2DACA',
    accentColor: '#52525B',
    cameraMove: 'pan-parallax',
    particleKind: 'none',
    sceneConfig: {
      parallaxDepth: 0.6,
      horizonPct: 78,
      cameraZoom: 1.0,
      atmosphereDensity: 0.35,
      strokeScale: 1.0,
      lightingMood: 'daylight',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.35,
      perspectiveScale: 1.0,
      hasFixedFloor: false,
    },
  },
  {
    id: 'world-blueprint-grid',
    name: 'Blueprint & Grade Técnica',
    category: 'Técnico & Código',
    description:
      'Quadriculado milimetrado limpo com paralaxe lenta e marcas de registro sutis — assume azul cianótipo no estilo Blueprint, verde fósforo no Matrix e dark tech com a paleta da marca.',
    tags: ['blueprint', 'grid', 'tecnico', 'codigo', 'arquitetura'],
    preset: 'blueprint-grid',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#0C1220',
    skyBottomColor: '#080C16',
    horizonColor: '#060911',
    accentColor: '#71717A',
    cameraMove: 'pan-parallax',
    particleKind: 'none',
    sceneConfig: {
      parallaxDepth: 0.85,
      horizonPct: 76,
      cameraZoom: 1.0,
      atmosphereDensity: 0.4,
      strokeScale: 1.0,
      lightingMood: 'auto',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.45,
      perspectiveScale: 1.0,
      hasFixedFloor: false,
    },
  },
  {
    id: 'world-infinity-cyclorama',
    name: 'Ciclorama Infinito · Chão Fixo',
    category: 'Palco de Avatares',
    description:
      'Palco de estúdio com fundo infinito e plano de chão fixo em perspectiva (estilo Apple / Pixar / Kurzgesagt). Qualquer personagem pisa firme com sombra de contato real, sem jamais flutuar.',
    tags: ['ciclorama', 'chao-fixo', 'avatar', 'personagem', 'estudio'],
    preset: 'infinity-cyclorama',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#18181F',
    skyBottomColor: '#111117',
    horizonColor: '#1F2029',
    accentColor: '#71717A',
    cameraMove: 'dolly-in',
    particleKind: 'dust',
    sceneConfig: {
      parallaxDepth: 0.65,
      horizonPct: 73,
      cameraZoom: 1.0,
      atmosphereDensity: 0.45,
      strokeScale: 1.0,
      lightingMood: 'auto',
    },
    groundPlane: {
      groundY: 79,
      contactShadowOpacity: 0.6,
      perspectiveScale: 1.0,
      hasFixedFloor: true,
    },
  },
  {
    id: 'world-cinema-bokeh',
    name: 'Atmosfera Cinema & Bokeh',
    category: 'Storytelling & Cinema',
    description:
      'Gradiente atmosférico profundo com luzes bokeh suaves em movimento lento — máxima elegância para storytelling, citações, dados cinematográficos e apresentadores em busto.',
    tags: ['cinema', 'bokeh', 'storytelling', 'atmosfera', 'elegante'],
    preset: 'cinema-bokeh',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#141520',
    skyBottomColor: '#0A0B12',
    horizonColor: '#07080D',
    accentColor: '#71717A',
    cameraMove: 'dolly-in',
    particleKind: 'bokeh',
    sceneConfig: {
      parallaxDepth: 0.9,
      horizonPct: 76,
      cameraZoom: 1.0,
      atmosphereDensity: 0.72,
      strokeScale: 1.0,
      lightingMood: 'dramatic',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.5,
      perspectiveScale: 1.0,
      hasFixedFloor: false,
    },
  },
  {
    id: 'world-minimal-collage-layers',
    name: 'Colagem Minimal em Camadas',
    category: 'Narrativa & Paralaxe',
    description:
      'Três planos orgânicos minimalistas em paralaxe suave com sombra física de papel recortado e piso contínuo — limpo e artístico para histórias 2D sem poluição visual.',
    tags: ['paralaxe', 'camadas', 'papel-recortado', 'historia', 'minimal'],
    preset: 'minimal-collage-layers',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'flat-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#1B2233',
    skyBottomColor: '#2B354C',
    horizonColor: '#181E2C',
    accentColor: '#71717A',
    cameraMove: 'pan-parallax',
    particleKind: 'dust',
    sceneConfig: {
      parallaxDepth: 1.0,
      horizonPct: 74,
      cameraZoom: 1.0,
      atmosphereDensity: 0.5,
      strokeScale: 1.0,
      lightingMood: 'auto',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.55,
      perspectiveScale: 1.0,
      hasFixedFloor: true,
    },
  },
  {
    id: 'world-ai-scenic-25d',
    name: 'Cenário 2.5D Gerado por IA · Chão Calibrado',
    category: 'Cenário 2.5D Real / IA',
    description:
      'Para mundos ricos (neve, floresta real, casa, rua chuvosa, cidade 3D): gere um cenário em alta definição por IA já no estilo escolhido ou suba sua foto/vídeo e calibre a linha exata do chão para o avatar pisar.',
    tags: ['ia', '2.5d', 'neve', 'realista', 'chao-calibrado', 'foto', 'video'],
    preset: 'ai-scenic-25d',
    mode: '2d',
    renderMode: 'ultrarealistic-photo-2.5d',
    realismTier: 'ultrarealistic',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#161B26',
    skyBottomColor: '#0E121B',
    horizonColor: '#182030',
    accentColor: '#71717A',
    cameraMove: 'ken-burns',
    particleKind: 'snow',
    aiPrompt: 'cozy snowy pine valley at golden hour, clear flat snow path in foreground, soft depth of field',
    sceneConfig: {
      parallaxDepth: 0.9,
      horizonPct: 74,
      cameraZoom: 1.04,
      atmosphereDensity: 0.65,
      strokeScale: 1.0,
      lightingMood: 'auto',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.62,
      perspectiveScale: 1.0,
      hasFixedFloor: true,
    },
  },
  {
    id: 'world-whiteboard-glossy',
    name: 'Quadro Branco Glossy · Explicador',
    category: 'Explicador & Aula',
    description:
      'Quadro branco quente com marcas fantasmas sutis, reflexo diagonal de janela em paralaxe 0.35x e base limpa — ideal para explicadores, aulas e diagramas traço-a-traço.',
    tags: ['whiteboard', 'quadro-branco', 'aula', 'explicador', 'marcador'],
    preset: 'whiteboard-glossy',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#FCFBF7',
    skyBottomColor: '#F3F1E9',
    horizonColor: '#E5E1D5',
    accentColor: '#2563EB',
    cameraMove: 'pan-parallax',
    particleKind: 'none',
    sceneConfig: {
      parallaxDepth: 0.45,
      horizonPct: 84,
      cameraZoom: 1.0,
      atmosphereDensity: 0.25,
      strokeScale: 1.0,
      lightingMood: 'daylight',
    },
    groundPlane: {
      groundY: 84,
      contactShadowOpacity: 0.28,
      perspectiveScale: 1.0,
      hasFixedFloor: true,
    },
  },
  {
    id: 'world-chalkboard-studio',
    name: 'Lousa de Giz · Aula & Mitos',
    category: 'Explicador & Aula',
    description:
      'Lousa verde-ardósia com textura sutil de pó de giz apagado, moldura de madeira quente nas bordas e luz lateral suave.',
    tags: ['chalkboard', 'lousa', 'giz', 'educacao', 'aula'],
    preset: 'chalkboard-studio',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#1C2E28',
    skyBottomColor: '#14231E',
    horizonColor: '#0E1915',
    accentColor: '#FBBF24',
    cameraMove: 'dolly-in',
    particleKind: 'dust',
    sceneConfig: {
      parallaxDepth: 0.5,
      horizonPct: 82,
      cameraZoom: 1.0,
      atmosphereDensity: 0.35,
      strokeScale: 1.0,
      lightingMood: 'auto',
    },
    groundPlane: {
      groundY: 82,
      contactShadowOpacity: 0.42,
      perspectiveScale: 1.0,
      hasFixedFloor: true,
    },
  },
  {
    id: 'world-archive-lighttable',
    name: 'Mesa de Luz · Investigação Forense',
    category: 'Documentário & Investigação',
    description:
      'Bancada escura #0B0C0E de investigação visual com grade óptica milimetrada, retículas de medição e foco frio central.',
    tags: ['investigacao', 'forense', 'arquivo', 'documentario', 'lighttable'],
    preset: 'archive-lighttable',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#0E1014',
    skyBottomColor: '#090A0D',
    horizonColor: '#050608',
    accentColor: '#FF4A2E',
    cameraMove: 'dolly-in',
    particleKind: 'none',
    sceneConfig: {
      parallaxDepth: 0.55,
      horizonPct: 80,
      cameraZoom: 1.0,
      atmosphereDensity: 0.35,
      strokeScale: 1.0,
      lightingMood: 'dramatic',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.55,
      perspectiveScale: 1.0,
      hasFixedFloor: false,
    },
  },
  {
    id: 'world-crt-phosphor-grid',
    name: 'Monitor CRT · Grade Osciloscópio',
    category: 'Técnico & Código',
    description:
      'Tela escura de tubo CRT / osciloscópio com linhas fosforescentes calibradas, scanlines discretas e brilho radial central.',
    tags: ['crt', 'osciloscopio', 'codigo', 'retro', 'tech'],
    preset: 'crt-phosphor-grid',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#071411',
    skyBottomColor: '#040B09',
    horizonColor: '#020605',
    accentColor: '#10B981',
    cameraMove: 'dolly-in',
    particleKind: 'none',
    sceneConfig: {
      parallaxDepth: 0.6,
      horizonPct: 78,
      cameraZoom: 1.0,
      atmosphereDensity: 0.4,
      strokeScale: 1.0,
      lightingMood: 'dramatic',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.48,
      perspectiveScale: 1.0,
      hasFixedFloor: false,
    },
  },
  {
    id: 'world-paper-lightbox',
    name: 'Caixa de Luz · Teatro de Papel 2D',
    category: 'Histórias & Artesanal',
    description:
      'Camadas recortadas de papel iluminadas por trás (backlight quente) com sombras suaves entre planos — estilo lanterna de papel e teatro de sombras.',
    tags: ['papel', 'lightbox', 'teatro', 'historia', 'artesanal'],
    preset: 'paper-lightbox',
    mode: '2d',
    renderMode: '2d-parallax',
    realismTier: 'editorial-2d',
    motionBehavior: 'animated',
    scope: 'global',
    skyTopColor: '#2B1B17',
    skyBottomColor: '#18100E',
    horizonColor: '#120C0A',
    accentColor: '#F59E0B',
    cameraMove: 'pan-parallax',
    particleKind: 'fireflies',
    sceneConfig: {
      parallaxDepth: 0.9,
      horizonPct: 78,
      cameraZoom: 1.0,
      atmosphereDensity: 0.55,
      strokeScale: 1.0,
      lightingMood: 'dramatic',
    },
    groundPlane: {
      groundY: 80,
      contactShadowOpacity: 0.52,
      perspectiveScale: 1.0,
      hasFixedFloor: true,
    },
  },
];

const LEGACY_WORLD_ID_MAP: Record<string, string> = {
  'world-studio-editorial': 'world-infinity-cyclorama',
  'world-podcast-stage': 'world-minimal-dark-studio',
  'world-modern-office': 'world-editorial-paper',
  'world-night-city-parallax': 'world-cinema-bokeh',
  'world-low-poly-mountains': 'world-minimal-collage-layers',
  'world-cartoon-forest': 'world-minimal-collage-layers',
  'world-cyber-grid-lab': 'world-blueprint-grid',
  'world-deep-space-nebula': 'world-cinema-bokeh',
  'world-noir-rain-alley': 'world-minimal-dark-studio',
  'world-documentary-desert': 'world-editorial-paper',
  'world-ultrareal-photo-25d': 'world-ai-scenic-25d',
  'world-ultrareal-video-bg': 'world-ai-scenic-25d',
};

const LEGACY_PRESET_MAP: Record<string, MinimalEnvironmentPresetId> = {
  'studio-editorial': 'infinity-cyclorama',
  'podcast-stage': 'minimal-dark-studio',
  'modern-office': 'editorial-paper',
  'night-city-parallax': 'cinema-bokeh',
  'low-poly-mountains': 'minimal-collage-layers',
  'cartoon-forest': 'minimal-collage-layers',
  'cyber-grid-lab': 'blueprint-grid',
  'deep-space-nebula': 'cinema-bokeh',
  'noir-rain-alley': 'minimal-dark-studio',
  'documentary-desert': 'editorial-paper',
};

export function normalizeEnvironmentPreset(preset?: EnvironmentPresetId | string): MinimalEnvironmentPresetId {
  if (!preset) return 'minimal-dark-studio';
  if (preset in LEGACY_PRESET_MAP) return LEGACY_PRESET_MAP[preset];
  const valid: MinimalEnvironmentPresetId[] = [
    'minimal-dark-studio',
    'editorial-paper',
    'blueprint-grid',
    'infinity-cyclorama',
    'cinema-bokeh',
    'minimal-collage-layers',
    'ai-scenic-25d',
    'whiteboard-glossy',
    'chalkboard-studio',
    'archive-lighttable',
    'crt-phosphor-grid',
    'paper-lightbox',
  ];
  return valid.includes(preset as MinimalEnvironmentPresetId)
    ? (preset as MinimalEnvironmentPresetId)
    : 'minimal-dark-studio';
}

export function getProceduralWorldById(id?: string): EnvironmentBlueprint | undefined {
  if (!id) return undefined;
  const direct = BUILTIN_PROCEDURAL_WORLDS.find((w) => w.id === id);
  if (direct) return direct;
  const mappedId = LEGACY_WORLD_ID_MAP[id];
  if (mappedId) {
    return BUILTIN_PROCEDURAL_WORLDS.find((w) => w.id === mappedId);
  }
  return undefined;
}

export function getWorldViewBox(aspectRatio: WorldAspectRatio = '9:16'): { w: number; h: number } {
  if (aspectRatio === '16:9') return { w: 640, h: 360 };
  if (aspectRatio === '1:1') return { w: 480, h: 480 };
  return { w: 360, h: 640 };
}

/**
 * Camada de partículas atmosféricas 2D determinísticas (poeira de luz, bokeh, estrelas, chuva, neve, vaga-lumes).
 */
export function renderParticlesSvgLayer(
  kind: ParticleKind | undefined,
  t: number,
  w: number,
  h: number,
  accentHex = '#E4E4E7',
  density = 0.65,
  isPixel = false
): string {
  const safeDensity = Math.max(0, Math.min(1, density));
  if (!kind || kind === 'none' || safeDensity <= 0.02) return '';

  const baseCount =
    kind === 'rain' ? 28 : kind === 'stars' ? 30 : kind === 'bokeh' ? 10 : 18;
  const count = Math.max(3, Math.round(baseCount * (0.35 + safeDensity * 0.9)));
  const out: string[] = [];

  for (let i = 0; i < count; i++) {
    const seedA = (i * 97.31) % 1;
    const seedB = (i * 53.17) % 1;
    const seedC = (i * 29.73) % 1;

    if (kind === 'rain') {
      const speed = 220 + seedC * 140;
      const x = ((seedA * w + t * 24) % (w + 40)) - 20;
      const y = ((seedB * h + t * speed) % (h + 60)) - 30;
      const len = 14 + seedC * 14;
      out.push(
        `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 4).toFixed(1)}" y2="${(y + len).toFixed(1)}" stroke="${accentHex}" stroke-opacity="${(0.18 + seedC * 0.25).toFixed(2)}" stroke-width="1.2" stroke-linecap="round"/>`
      );
    } else if (kind === 'snow') {
      const speed = 28 + seedC * 34;
      const x = (seedA * w + Math.sin(t * 1.1 + i) * 14 + w) % w;
      const y = ((seedB * h + t * speed) % (h + 24)) - 12;
      const r = 1.6 + seedC * 2.6;
      out.push(
        isPixel
          ? `<rect x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.max(2, Math.round(r * 2))}" height="${Math.max(2, Math.round(r * 2))}" fill="#FFFFFF" opacity="${(0.45 + seedC * 0.45).toFixed(2)}"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#FFFFFF" opacity="${(0.42 + seedC * 0.48).toFixed(2)}"/>`
      );
    } else if (kind === 'bokeh') {
      const x = (seedA * w + Math.sin(t * 0.3 + i * 1.3) * 18 + w) % w;
      const y = (seedB * h + Math.cos(t * 0.25 + i) * 14 + h) % h;
      const r = 12 + seedC * 24;
      const fill = i % 3 === 0 ? accentHex : '#FFFFFF';
      out.push(
        isPixel
          ? `<rect x="${Math.round(x - r * 0.4)}" y="${Math.round(y - r * 0.4)}" width="${Math.round(r * 0.8)}" height="${Math.round(r * 0.8)}" fill="${fill}" opacity="${(0.06 + seedC * 0.08).toFixed(2)}"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${(0.045 + seedC * 0.075).toFixed(2)}"/>`
      );
    } else if (kind === 'stars') {
      const x = seedA * w;
      const y = seedB * h * 0.72;
      const twinkle = 0.25 + Math.abs(Math.sin(t * (1.2 + seedC * 1.8) + i)) * 0.65;
      const r = 0.8 + seedC * 1.5;
      out.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#FFFFFF" opacity="${twinkle.toFixed(2)}"/>`
      );
    } else {
      const speed = 10 + seedC * 16;
      const x = (seedA * w + Math.sin(t * 0.55 + i * 1.7) * 14 + w) % w;
      const y = h - ((seedB * h + t * speed) % (h + 20)) + 10;
      const r = 1.2 + seedC * 1.9;
      const fill = i % 3 === 0 ? accentHex : '#FFFFFF';
      out.push(
        isPixel
          ? `<rect x="${Math.round(x)}" y="${Math.round(y)}" width="3" height="3" fill="${fill}" opacity="${(0.24 + seedC * 0.35).toFixed(2)}"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${(0.18 + seedC * 0.34).toFixed(2)}"/>`
      );
    }
  }

  return `<g pointer-events="none">${out.join('')}</g>`;
}

function renderMinimalStyleHud(
  uid: string,
  geometryMode: string,
  w: number,
  h: number,
  horizonY: number,
  t: number
): string {
  if (geometryMode === 'blueprint-cad') {
    const hPct = Math.round((horizonY / h) * 100);
    return `<g pointer-events="none" opacity="0.72">
      <rect x="10" y="10" width="${w - 20}" height="${h - 20}" fill="none" stroke="#E8F4FF" stroke-width="1" stroke-dasharray="6 4"/>
      <text x="18" y="24" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700" fill="#E8F4FF">CAD · ${w}×${h} · H-LINE ${hPct}%</text>
      <text x="${w - 18}" y="${h - 16}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#BFDBFE">SCALE 1:1</text>
    </g>`;
  }
  if (geometryMode === 'hologram-mesh') {
    const scanY = (20 + ((t * 68) % (h - 40))).toFixed(1);
    return `<g pointer-events="none" opacity="0.65">
      <line x1="14" y1="${scanY}" x2="${w - 14}" y2="${scanY}" stroke="#22F3FF" stroke-width="1.3" opacity="0.5"/>
      <path d="M 14 28 L 14 14 L 28 14 M ${w - 28} 14 L ${w - 14} 14 L ${w - 14} 28 M 14 ${h - 28} L 14 ${h - 14} L 28 ${h - 14} M ${w - 28} ${h - 14} L ${w - 14} ${h - 14} L ${w - 14} ${h - 28}" fill="none" stroke="#22F3FF" stroke-width="1.6"/>
    </g>`;
  }
  if (geometryMode === 'thermal-ir') {
    const barH = Math.min(110, h * 0.22);
    const barY = h * 0.14;
    return `<g pointer-events="none">
      <rect x="${w - 22}" y="${barY.toFixed(1)}" width="7" height="${barH.toFixed(1)}" rx="3" fill="url(#${uid}-thermal-bar-grad)" stroke="#FDE047" stroke-width="0.9"/>
      <text x="${w - 18}" y="${(barY - 5).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700" fill="#FEF08A">42°</text>
      <text x="${w - 18}" y="${(barY + barH + 10).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700" fill="#C084FC">14°</text>
      <circle cx="20" cy="20" r="3.5" fill="#EF4444" opacity="${(0.45 + Math.abs(Math.sin(t * 4)) * 0.55).toFixed(2)}"/>
      <text x="29" y="23" font-family="JetBrains Mono, monospace" font-size="8" font-weight="800" fill="#FEF08A">FLIR · IR</text>
    </g>`;
  }
  if (geometryMode === 'matrix-ascii') {
    const cols = Math.min(10, Math.max(5, Math.floor(w / 48)));
    const glyphs = ['01', '10', 'A7', 'FF', '9C', '3E', '00', '11'];
    const drops = Array.from({ length: cols }, (_, i) => {
      const gx = 20 + i * ((w - 40) / cols);
      const gy = ((i * 89 + t * (64 + (i % 3) * 24)) % (h + 40)) - 20;
      return `<text x="${gx.toFixed(1)}" y="${gy.toFixed(1)}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700" fill="#00FF41" opacity="0.38">${glyphs[i % glyphs.length]}</text>`;
    }).join('');
    return `<g pointer-events="none">${drops}</g>`;
  }
  return '';
}

/**
 * Renderiza os 6 Ambientes Minimalistas de Estúdio + Palco 2.5D Calibrado com Pipeline Cinematográfico de 8 Camadas (v11.7).
 * Passes: 1 model -> 2 base colour -> 3 texture -> 4 shading -> 5 lighting -> 6 fog -> 7 rain/weather -> 8 post-processing.
 */
export function renderEnvironment2DSvg(
  bp: EnvironmentBlueprint,
  t: number,
  aspectRatio: WorldAspectRatio = '9:16',
  brandPalette?: BrandColorInput | null,
  _brandLogoUrl?: string | null,
  activeStyle?: VisualStyleRecord | null,
  includeOverlay = true,
  previewStageLimit?: number | null
): string {
  const { w, h } = getWorldViewBox(aspectRatio);
  const uid = sanitizeSvgId(`w_${bp.id}`);
  const isStatic = bp.motionBehavior === 'static' || bp.cameraMove === 'static';
  const preset = normalizeEnvironmentPreset(bp.preset);
  const pipeline = resolveEnvironmentPipeline(bp, preset, previewStageLimit);
  const isBlockoutClay = !pipeline.baseColour.enabled;

  const effectiveBrandInput =
    !isBlockoutClay && pipeline.baseColour.useBrandAccent ? brandPalette : null;
  const fallbackAccent = pipeline.baseColour.accentColor || bp.accentColor || '#71717A';
  const brand = resolveDualBrandTokens(
    effectiveBrandInput,
    isBlockoutClay ? '#71717A' : fallbackAccent,
    isBlockoutClay ? '#A1A1AA' : fallbackAccent,
    null
  );
  const style2d = resolveStudio2DStyleProfile(activeStyle);
  const tt = isStatic ? 0 : style2d.quantizeTime(t);

  const rawArtFilter = style2d.getArtGroupFilterAttr(uid);
  const artFilter =
    rawArtFilter.includes('-boil') || rawArtFilter.includes('-paint') ? '' : rawArtFilter;
  const partShadow = style2d.getPartShadowAttr(uid);

  const cfg = bp.sceneConfig || {};
  const parallaxDepth = Math.max(0.2, Math.min(2.0, cfg.parallaxDepth ?? 0.85));
  const horizonPct = Math.max(55, Math.min(86, cfg.horizonPct ?? bp.groundPlane?.groundY ?? 74));
  const horizonY = h * (horizonPct / 100);
  const baseCameraZoom = Math.max(0.9, Math.min(1.35, cfg.cameraZoom ?? 1.0));
  const atmosphereDensity = Math.max(0, Math.min(1.0, cfg.atmosphereDensity ?? 0.55));
  const strokeScale = Math.max(0.5, Math.min(2.0, cfg.strokeScale ?? 1.0));
  const lightingMood = cfg.lightingMood || 'auto';

  const gMode = style2d.geometryMode;
  const isPixel = gMode === 'pixel-grid' || gMode === 'lcd-gameboy';
  const isClay = gMode === 'clay-sculpt';
  const isWireStyle =
    gMode === 'neon-wireframe' ||
    gMode === 'hologram-mesh' ||
    gMode === 'blueprint-cad' ||
    gMode === 'matrix-ascii';
  const isThermal = gMode === 'thermal-ir';
  const isLcd = gMode === 'lcd-gameboy';
  const isPaperFamily =
    gMode === 'paper-cutout' ||
    gMode === 'watercolor-wash' ||
    gMode === 'crayon-sketch' ||
    gMode === 'felt-plush' ||
    gMode === 'rubber-hose';

  const mat = (role: SemanticMaterialRole, baseHex: string): ResolvedStyleMaterial =>
    style2d.resolveMaterial(role, isBlockoutClay ? '#3A3E4A' : baseHex, uid, brand, strokeScale);

  const camMove = bp.cameraMove ?? 'dolly-in';
  const panBase =
    (camMove === 'pan-parallax' || camMove === 'tracking-shot' || camMove === 'pan-right'
      ? Math.sin(tt * 0.42) * 14
      : camMove === 'pan-left'
        ? -Math.sin(tt * 0.42) * 14
        : camMove === 'orbit'
          ? Math.sin(tt * 0.5) * 10
          : Math.sin(tt * 0.28) * 4) * parallaxDepth;
  const craneBase =
    (camMove === 'crane-up' ? Math.sin(tt * 0.36) * 8 : Math.sin(tt * 0.3) * 2) * parallaxDepth;
  const dynamicZoom =
    camMove === 'dolly-in' || camMove === 'ken-burns'
      ? 1.01 + (Math.sin(tt * 0.4) * 0.5 + 0.5) * 0.04
      : camMove === 'dolly-out'
        ? 1.05 - (Math.sin(tt * 0.4) * 0.5 + 0.5) * 0.04
        : 1.015;
  const zoomScale = dynamicZoom * baseCameraZoom;

  const layerTransform = (depth: number) =>
    `translate(${(panBase * depth).toFixed(1)}, ${(craneBase * depth).toFixed(1)})`;

  // PASS 2: Base Colour (quando desligado, renderiza Clay Blockout neutro como referência "1 model")
  const skyTop = isBlockoutClay
    ? '#353944'
    : pipeline.baseColour.skyTop || bp.skyTopColor || '#121218';
  const skyBot = isBlockoutClay
    ? '#2A2D36'
    : pipeline.baseColour.skyBottom || bp.skyBottomColor || '#09090D';
  const horizon = isBlockoutClay
    ? '#1F222A'
    : pipeline.baseColour.floorColor || bp.horizonColor || '#060609';
  const brandPrimary = isBlockoutClay
    ? '#71717A'
    : isWireStyle
      ? mat('outfit-primary', brand.primary).stroke
      : isThermal
        ? '#FF8C00'
        : isLcd
          ? '#306230'
          : brand.primary;
  const brandAccent = isBlockoutClay
    ? '#A1A1AA'
    : isWireStyle
      ? mat('outfit-accent', brand.accent).stroke
      : isThermal
        ? '#FFF799'
        : isLcd
          ? '#8BAC0F'
          : brand.accent;
  const glowFilter = style2d.neonGlow && !isBlockoutClay ? `filter="url(#${uid}-glow)"` : '';

  const usesTechnicalBackdrop =
    !isBlockoutClay && style2d.isStyled && (isWireStyle || isThermal || isLcd);

  let bodyLayers = '';

  if (pipeline.model.enabled) {
    switch (preset) {
    case 'minimal-dark-studio': {
      const haloAlpha = isWireStyle ? 0.16 : 0.22;
      bodyLayers = `
        <g transform="${layerTransform(0.25)}">
          <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.32).toFixed(1)}" rx="${(w * 0.58).toFixed(1)}" ry="${(h * 0.34).toFixed(1)}" fill="${hexToRgba(brandPrimary, haloAlpha)}"/>
          <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.78).toFixed(1)}" rx="${(w * 0.48).toFixed(1)}" ry="${(h * 0.16).toFixed(1)}" fill="${hexToRgba(brandAccent, 0.09)}"/>
        </g>
        <g transform="${layerTransform(0.5)}" opacity="0.65">
          <line x1="${(w * 0.08).toFixed(1)}" y1="${horizonY.toFixed(1)}" x2="${(w * 0.92).toFixed(1)}" y2="${horizonY.toFixed(1)}" stroke="${brandPrimary}" stroke-opacity="0.36" stroke-width="1"/>
          <rect x="0" y="${horizonY.toFixed(1)}" width="${w}" height="${(h - horizonY + 30).toFixed(1)}" fill="rgba(0,0,0,0.34)"/>
        </g>
      `;
      break;
    }

    case 'editorial-paper': {
      const isDarkOverride = usesTechnicalBackdrop;
      const lineCol = isDarkOverride ? hexToRgba(brandPrimary, 0.24) : 'rgba(24,24,27,0.10)';
      const dotCol = isDarkOverride ? hexToRgba(brandAccent, 0.26) : 'rgba(24,24,27,0.16)';
      const accentBar = isDarkOverride ? brandPrimary : brand.primary;
      const dotStep = 28;
      const paperDots: string[] = [];
      for (let gx = dotStep; gx < w; gx += dotStep) {
        for (let gy = dotStep; gy < h; gy += dotStep) {
          if ((gx + gy) % (dotStep * 2) === 0) {
            paperDots.push(`<circle cx="${gx}" cy="${gy}" r="0.9" fill="${dotCol}"/>`);
          }
        }
      }
      bodyLayers = `
        <g transform="${layerTransform(0.2)}">
          ${paperDots.join('')}
          <!-- Dobra diagonal ultra-discreta de página editorial -->
          <polygon points="${(w * 0.64).toFixed(1)},0 ${w},0 ${w},${(h * 0.42).toFixed(1)}" fill="${isDarkOverride ? 'rgba(255,255,255,0.03)' : 'rgba(120,96,64,0.055)'}"/>
        </g>
        <g transform="${layerTransform(0.4)}" pointer-events="none">
          <!-- Moldura editorial limpa de margem -->
          <rect x="16" y="16" width="${w - 32}" height="${h - 32}" fill="none" stroke="${lineCol}" stroke-width="1"/>
          <line x1="16" y1="42" x2="${w - 16}" y2="42" stroke="${lineCol}" stroke-width="1"/>
          <rect x="24" y="25" width="38" height="6" rx="3" fill="${accentBar}" opacity="0.82"/>
          <rect x="${w - 58}" y="26" width="34" height="4" rx="2" fill="${dotCol}"/>
          <line x1="16" y1="${horizonY.toFixed(1)}" x2="${w - 16}" y2="${horizonY.toFixed(1)}" stroke="${lineCol}" stroke-width="1" stroke-dasharray="4 4"/>
        </g>
      `;
      break;
    }

    case 'blueprint-grid': {
      const gridStep = 24;
      const majorEvery = 4;
      const isBlueTheme = gMode === 'blueprint-cad';
      const isMatrixTheme = gMode === 'matrix-ascii';
      const isLightPaper = !usesTechnicalBackdrop && isPaperFamily;
      const bgFill = isBlueTheme
        ? '#0A3573'
        : isMatrixTheme
          ? '#031207'
          : isLightPaper
            ? '#F3EFE6'
            : '#090D16';
      const minorStroke = isBlueTheme
        ? 'rgba(232,244,255,0.12)'
        : isMatrixTheme
          ? 'rgba(0,255,65,0.13)'
          : isLightPaper
            ? 'rgba(30,41,59,0.10)'
            : hexToRgba(brandPrimary, 0.14);
      const majorStroke = isBlueTheme
        ? 'rgba(232,244,255,0.28)'
        : isMatrixTheme
          ? 'rgba(0,255,65,0.28)'
          : isLightPaper
            ? 'rgba(30,41,59,0.22)'
            : hexToRgba(brandPrimary, 0.30);
      const crossCol = isBlueTheme ? '#E8F4FF' : isMatrixTheme ? '#00FF41' : brandAccent;

      const vLines: string[] = [];
      const hLines: string[] = [];
      const crosses: string[] = [];
      for (let i = -2; i <= Math.ceil(w / gridStep) + 2; i++) {
        const x = i * gridStep;
        const major = i % majorEvery === 0;
        vLines.push(`<line x1="${x}" y1="-40" x2="${x}" y2="${h + 40}" stroke="${major ? majorStroke : minorStroke}" stroke-width="${major ? '1.1' : '0.7'}"/>`);
      }
      for (let j = -2; j <= Math.ceil(h / gridStep) + 2; j++) {
        const y = j * gridStep;
        const major = j % majorEvery === 0;
        hLines.push(`<line x1="-40" y1="${y}" x2="${w + 40}" y2="${y}" stroke="${major ? majorStroke : minorStroke}" stroke-width="${major ? '1.1' : '0.7'}"/>`);
        if (major) {
          for (let i = 0; i <= Math.ceil(w / gridStep); i += majorEvery) {
            const cx = i * gridStep;
            crosses.push(`<path d="M ${cx - 3.5} ${y} L ${cx + 3.5} ${y} M ${cx} ${y - 3.5} L ${cx} ${y + 3.5}" stroke="${crossCol}" stroke-width="1.1" opacity="0.55"/>`);
          }
        }
      }
      bodyLayers = `
        ${!usesTechnicalBackdrop || isBlueTheme || isMatrixTheme ? `<rect x="-40" y="-40" width="${w + 80}" height="${h + 80}" fill="${bgFill}"/>` : ''}
        <g transform="${layerTransform(0.45)}">
          ${vLines.join('')}
          ${hLines.join('')}
          ${crosses.join('')}
        </g>
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.44).toFixed(1)}" rx="${(w * 0.46).toFixed(1)}" ry="${(h * 0.3).toFixed(1)}" fill="${hexToRgba(brandPrimary, isLightPaper ? 0.06 : 0.14)}" pointer-events="none"/>
      `;
      break;
    }

    case 'infinity-cyclorama': {
      // PALCO OFICIAL DE AVATARES: Ciclorama Infinito com Chão Fixo em Perspectiva Real
      const mFloor = mat('ground', '#161720');
      const isLightCyc = !isBlockoutClay && !usesTechnicalBackdrop && (gMode === 'paper-cutout' || gMode === 'watercolor-wash' || gMode === 'crayon-sketch');
      const wallGradTop = isBlockoutClay ? '#383C47' : isLightCyc ? '#F4F1EA' : skyTop;
      const wallGradBot = isBlockoutClay ? '#2C303A' : isLightCyc ? '#E7E2D6' : skyBot;
      const floorTop = isBlockoutClay ? '#242730' : isLightCyc ? '#DDD6C7' : isWireStyle ? mFloor.fill : (pipeline.baseColour.floorColor || '#1B1D27');
      const floorBot = isBlockoutClay ? '#1B1D24' : isLightCyc ? '#CEC6B5' : isWireStyle ? '#06080E' : '#0B0C11';
      const perspLineStroke = isLightCyc
        ? 'rgba(30,41,59,0.12)'
        : hexToRgba(brandPrimary, isWireStyle ? 0.42 : 0.18);

      const floorY = horizonY;
      const vpX = w * 0.5;
      const vpY = floorY - h * 0.18;

      // Linhas de perspectiva sutis convergindo no plano do chão (dão profundidade real para o avatar pisar!)
      const perspRays = [-2.2, -1.35, -0.65, 0, 0.65, 1.35, 2.2]
        .map((k) => {
          const xTop = vpX + k * (w * 0.24);
          const xBot = vpX + k * (w * 0.66);
          return `<line x1="${xTop.toFixed(1)}" y1="${floorY.toFixed(1)}" x2="${xBot.toFixed(1)}" y2="${(h + 24).toFixed(1)}" stroke="${perspLineStroke}" stroke-width="1"/>`;
        })
        .join('');

      const horizSteps = [0.16, 0.38, 0.68]
        .map((frac) => {
          const ly = floorY + (h - floorY) * frac;
          return `<line x1="-20" y1="${ly.toFixed(1)}" x2="${w + 20}" y2="${ly.toFixed(1)}" stroke="${perspLineStroke}" stroke-width="0.9" opacity="${(0.45 + frac * 0.35).toFixed(2)}"/>`;
        })
        .join('');

      bodyLayers = `
        ${!usesTechnicalBackdrop ? `
          <rect x="-30" y="-30" width="${w + 60}" height="${(floorY + 36).toFixed(1)}" fill="${wallGradTop}"/>
          <rect x="-30" y="${(floorY - h * 0.28).toFixed(1)}" width="${w + 60}" height="${(h * 0.28 + 8).toFixed(1)}" fill="${wallGradBot}" opacity="0.65"/>
        ` : ''}
        <!-- Luz principal suave do estúdio atrás do personagem -->
        <g transform="${layerTransform(0.25)}">
          <ellipse cx="${vpX.toFixed(1)}" cy="${(vpY + h * 0.04).toFixed(1)}" rx="${(w * 0.48).toFixed(1)}" ry="${(h * 0.26).toFixed(1)}" fill="${hexToRgba(brandPrimary, isLightCyc ? 0.14 : 0.24)}" ${glowFilter}/>
        </g>
        <!-- Plano de Chão Fixo em Perspectiva -->
        <g transform="${layerTransform(0.55)}">
          <rect x="-30" y="${floorY.toFixed(1)}" width="${w + 60}" height="${(h - floorY + 40).toFixed(1)}" fill="${floorTop}"/>
          <rect x="-30" y="${(floorY + (h - floorY) * 0.35).toFixed(1)}" width="${w + 60}" height="${(h - floorY + 40).toFixed(1)}" fill="${floorBot}" opacity="0.72"/>
          ${perspRays}
          ${horizSteps}
          <!-- Linha de horizonte do ciclorama + foco de luz no chão onde o avatar pisa -->
          <line x1="-20" y1="${floorY.toFixed(1)}" x2="${w + 20}" y2="${floorY.toFixed(1)}" stroke="${hexToRgba(brandPrimary, isLightCyc ? 0.36 : 0.58)}" stroke-width="${isPixel ? 2 : 1.5}"/>
          <ellipse cx="${vpX.toFixed(1)}" cy="${(floorY + (h - floorY) * 0.24).toFixed(1)}" rx="${(w * 0.36).toFixed(1)}" ry="${Math.max(14, (h - floorY) * 0.16).toFixed(1)}" fill="${hexToRgba(brandPrimary, isLightCyc ? 0.12 : 0.18)}"/>
        </g>
      `;
      break;
    }

    case 'whiteboard-glossy': {
      const sheenX = (w * 0.25 + Math.sin(tt * 0.35) * w * 0.14).toFixed(1);
      bodyLayers = `
        <rect x="-30" y="-30" width="${w + 60}" height="${h + 60}" fill="#FAF8F2"/>
        <!-- Marcas fantasmas sutis de aulas anteriores -->
        <g opacity="0.065" stroke="#64748B" fill="none" stroke-width="2" transform="${layerTransform(0.3)}">
          <circle cx="${(w * 0.22).toFixed(1)}" cy="${(h * 0.24).toFixed(1)}" r="34"/>
          <path d="M ${(w * 0.62).toFixed(1)} ${(h * 0.2).toFixed(1)} L ${(w * 0.84).toFixed(1)} ${(h * 0.28).toFixed(1)}"/>
          <rect x="${(w * 0.16).toFixed(1)}" y="${(h * 0.62).toFixed(1)}" width="92" height="44" rx="8"/>
        </g>
        <!-- Reflexo diagonal de janela (vende o brilho glossy do quadro branco) -->
        <polygon points="${sheenX},-20 ${(Number(sheenX) + w * 0.28).toFixed(1)},-20 ${(Number(sheenX) - w * 0.06).toFixed(1)},${h + 20} ${(Number(sheenX) - w * 0.34).toFixed(1)},${h + 20}" fill="#FFFFFF" opacity="0.32"/>
        <!-- Bandeja inferior discreta -->
        <rect x="0" y="${(h * 0.88).toFixed(1)}" width="${w}" height="${(h * 0.14).toFixed(1)}" fill="#E7E3D7"/>
        <line x1="0" y1="${(h * 0.88).toFixed(1)}" x2="${w}" y2="${(h * 0.88).toFixed(1)}" stroke="#CBD5E1" stroke-width="2"/>
      `;
      break;
    }

    case 'chalkboard-studio': {
      bodyLayers = `
        <rect x="-30" y="-30" width="${w + 60}" height="${h + 60}" fill="#172722"/>
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.42).toFixed(1)}" rx="${(w * 0.52).toFixed(1)}" ry="${(h * 0.36).toFixed(1)}" fill="#264037" opacity="0.55"/>
        <!-- Resíduos sutis de giz apagado -->
        <g opacity="0.08" stroke="#E2E8F0" fill="none" stroke-width="3" stroke-linecap="round">
          <path d="M ${(w * 0.14).toFixed(1)} ${(h * 0.3).toFixed(1)} Q ${(w * 0.4).toFixed(1)} ${(h * 0.24).toFixed(1)} ${(w * 0.72).toFixed(1)} ${(h * 0.34).toFixed(1)}"/>
          <path d="M ${(w * 0.2).toFixed(1)} ${(h * 0.68).toFixed(1)} Q ${(w * 0.55).toFixed(1)} ${(h * 0.62).toFixed(1)} ${(w * 0.84).toFixed(1)} ${(h * 0.72).toFixed(1)}"/>
        </g>
        <!-- Moldura de madeira nas bordas -->
        <rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="none" stroke="#5C3D28" stroke-width="8"/>
        <rect x="9" y="9" width="${w - 18}" height="${h - 18}" fill="none" stroke="#85583A" stroke-width="1.5" opacity="0.6"/>
      `;
      break;
    }

    case 'archive-lighttable': {
      const step = 36;
      const lines: string[] = [];
      for (let x = 0; x <= w; x += step) {
        lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#2E3238" stroke-width="${x % (step * 4) === 0 ? 1.1 : 0.6}" opacity="0.55"/>`);
      }
      for (let y = 0; y <= h; y += step) {
        lines.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#2E3238" stroke-width="${y % (step * 4) === 0 ? 1.1 : 0.6}" opacity="0.55"/>`);
      }
      bodyLayers = `
        <rect x="-20" y="-20" width="${w + 40}" height="${h + 40}" fill="#0B0C0E"/>
        <g transform="${layerTransform(0.35)}">${lines.join('')}</g>
        <rect x="16" y="16" width="${w - 32}" height="${h - 32}" fill="none" stroke="#2E3238" stroke-width="1.2"/>
        <path d="M 16 36 V 16 H 36 M ${w - 36} 16 H ${w - 16} V 36 M 16 ${h - 36} V ${h - 16} H 36 M ${w - 36} ${h - 16} H ${w - 16} V ${h - 36}" fill="none" stroke="${brandPrimary}" stroke-width="2" opacity="0.8"/>
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.45).toFixed(1)}" rx="${(w * 0.48).toFixed(1)}" ry="${(h * 0.34).toFixed(1)}" fill="${hexToRgba(brandPrimary, 0.10)}"/>
      `;
      break;
    }

    case 'crt-phosphor-grid': {
      const step = 32;
      const gridLines: string[] = [];
      for (let x = 0; x <= w; x += step) {
        gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${hexToRgba(brandPrimary, 0.16)}" stroke-width="0.8"/>`);
      }
      for (let y = 0; y <= h; y += step) {
        gridLines.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${hexToRgba(brandPrimary, 0.16)}" stroke-width="0.8"/>`);
      }
      const wavePts = Array.from({ length: 32 }, (_, i) => {
        const px = (i / 31) * w;
        const py = h * 0.5 + Math.sin(i * 0.45 + tt * 2.4) * 28 * Math.sin((i / 31) * Math.PI);
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      }).join(' ');
      bodyLayers = `
        <rect x="-20" y="-20" width="${w + 40}" height="${h + 40}" fill="#040B09"/>
        <g transform="${layerTransform(0.3)}">${gridLines.join('')}</g>
        <polyline points="${wavePts}" fill="none" stroke="${brandPrimary}" stroke-width="2" opacity="0.42" ${glowFilter}/>
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.5).toFixed(1)}" rx="${(w * 0.5).toFixed(1)}" ry="${(h * 0.42).toFixed(1)}" fill="${hexToRgba(brandPrimary, 0.12)}"/>
      `;
      break;
    }

    case 'paper-lightbox': {
      bodyLayers = `
        <rect x="-20" y="-20" width="${w + 40}" height="${h + 40}" fill="#1E1310"/>
        <!-- Luz traseira quente de lanterna de papel -->
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.34).toFixed(1)}" rx="${(w * 0.52).toFixed(1)}" ry="${(h * 0.32).toFixed(1)}" fill="${hexToRgba(brandPrimary, 0.34)}" ${glowFilter}/>
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.32).toFixed(1)}" r="${(Math.min(w, h) * 0.18).toFixed(1)}" fill="#FEF3C7" opacity="0.85"/>
        <!-- 3 silhuetas recortadas em paralaxe -->
        <g transform="${layerTransform(0.25)}">
          <path d="M -30 ${(h * 0.62).toFixed(1)} Q ${(w * 0.28).toFixed(1)} ${(h * 0.50).toFixed(1)} ${(w * 0.55).toFixed(1)} ${(h * 0.58).toFixed(1)} T ${w + 30} ${(h * 0.54).toFixed(1)} L ${w + 30} ${h + 30} L -30 ${h + 30} Z" fill="#3D261F"/>
        </g>
        <g transform="${layerTransform(0.55)}">
          <path d="M -30 ${(h * 0.72).toFixed(1)} Q ${(w * 0.32).toFixed(1)} ${(h * 0.64).toFixed(1)} ${(w * 0.68).toFixed(1)} ${(h * 0.72).toFixed(1)} T ${w + 30} ${(h * 0.68).toFixed(1)} L ${w + 30} ${h + 30} L -30 ${h + 30} Z" fill="#271713"/>
        </g>
        <g transform="${layerTransform(0.85)}">
          <path d="M -30 ${(h * 0.82).toFixed(1)} Q ${(w * 0.5).toFixed(1)} ${(h * 0.78).toFixed(1)} ${w + 30} ${(h * 0.83).toFixed(1)} L ${w + 30} ${h + 30} L -30 ${h + 30} Z" fill="#140C0A"/>
        </g>
      `;
      break;
    }

    case 'cinema-bokeh': {
      const driftA = Math.sin(tt * 0.45) * 20;
      const driftB = Math.cos(tt * 0.38) * 18;
      bodyLayers = `
        <g transform="${layerTransform(0.2)}">
          <ellipse cx="${(w * 0.28 + driftA).toFixed(1)}" cy="${(h * 0.28).toFixed(1)}" rx="${(w * 0.44).toFixed(1)}" ry="${(h * 0.28).toFixed(1)}" fill="${hexToRgba(brandPrimary, 0.24)}"/>
          <ellipse cx="${(w * 0.76 - driftB).toFixed(1)}" cy="${(h * 0.68).toFixed(1)}" rx="${(w * 0.42).toFixed(1)}" ry="${(h * 0.26).toFixed(1)}" fill="${hexToRgba(brandAccent, 0.16)}"/>
        </g>
        <g transform="${layerTransform(0.5)}" opacity="0.55">
          <rect x="0" y="${(h * 0.72).toFixed(1)}" width="${w}" height="${(h * 0.28 + 24).toFixed(1)}" fill="rgba(0,0,0,0.42)"/>
        </g>
      `;
      break;
    }

    case 'minimal-collage-layers': {
      // 3 planos orgânicos suaves com sombra física real de recorte (limpos e sem clip-art)
      const mPlane1 = mat('structure', shadeHex(brand.primary, -36));
      const mPlane2 = mat('structure', shadeHex(brand.primary, -52));
      const mPlane3 = mat('ground', '#141722');
      const rWave = isClay ? 36 : 0;
      const p1Y = horizonY - h * 0.14;
      const p2Y = horizonY - h * 0.05;
      bodyLayers = `
        <g transform="${layerTransform(0.25)}" ${partShadow}>
          ${
            isPixel
              ? `<rect x="-24" y="${Math.round(p1Y)}" width="${w + 48}" height="${Math.round(h - p1Y + 24)}" ${mPlane1.attrs}/>`
              : `<path d="M -30 ${p1Y.toFixed(1)} Q ${(w * 0.28).toFixed(1)} ${(p1Y - 46 - rWave * 0.3).toFixed(1)} ${(w * 0.58).toFixed(1)} ${(p1Y - 10).toFixed(1)} T ${(w + 30).toFixed(1)} ${(p1Y - 26).toFixed(1)} L ${(w + 30).toFixed(1)} ${h + 30} L -30 ${h + 30} Z" ${mPlane1.attrs}/>`
          }
        </g>
        <g transform="${layerTransform(0.52)}" ${partShadow}>
          ${
            isPixel
              ? `<rect x="-24" y="${Math.round(p2Y)}" width="${w + 48}" height="${Math.round(h - p2Y + 24)}" ${mPlane2.attrs}/>`
              : `<path d="M -30 ${p2Y.toFixed(1)} Q ${(w * 0.36).toFixed(1)} ${(p2Y - 24).toFixed(1)} ${(w * 0.72).toFixed(1)} ${(p2Y + 8).toFixed(1)} T ${(w + 30).toFixed(1)} ${(p2Y - 8).toFixed(1)} L ${(w + 30).toFixed(1)} ${h + 30} L -30 ${h + 30} Z" ${mPlane2.attrs}/>`
          }
        </g>
        <g transform="${layerTransform(0.82)}" ${partShadow}>
          <rect x="-30" y="${horizonY.toFixed(1)}" width="${w + 60}" height="${(h - horizonY + 40).toFixed(1)}" ${mPlane3.attrs}/>
          <line x1="-20" y1="${horizonY.toFixed(1)}" x2="${w + 20}" y2="${horizonY.toFixed(1)}" stroke="${hexToRgba(brandAccent, 0.55)}" stroke-width="1.6"/>
        </g>
      `;
      break;
    }

    case 'ai-scenic-25d':
    default: {
      // Fallback elegante quando ainda não foi gerada/enviada foto 2.5D: palco de horizonte limpo calibrado
      const floorY = horizonY;
      bodyLayers = `
        <g transform="${layerTransform(0.2)}">
          <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(floorY * 0.55).toFixed(1)}" rx="${(w * 0.54).toFixed(1)}" ry="${(h * 0.28).toFixed(1)}" fill="${hexToRgba(brandPrimary, 0.22)}"/>
        </g>
        <g transform="${layerTransform(0.55)}">
          <rect x="-30" y="${floorY.toFixed(1)}" width="${w + 60}" height="${(h - floorY + 40).toFixed(1)}" fill="${isBlockoutClay ? '#22252E' : (pipeline.baseColour.floorColor || '#0E1118')}"/>
          <line x1="-20" y1="${floorY.toFixed(1)}" x2="${w + 20}" y2="${floorY.toFixed(1)}" stroke="${hexToRgba(brandAccent, 0.52)}" stroke-width="1.4" stroke-dasharray="6 4"/>
          <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(floorY + (h - floorY) * 0.26).toFixed(1)}" rx="${(w * 0.32).toFixed(1)}" ry="12" fill="${hexToRgba(brandPrimary, 0.2)}"/>
        </g>
      `;
      break;
    }
  }
  }

  // Passes 1 (extensão arquitetônica + ink creases), céu pintado 3 tons, 3 (texture), 4 (shading), 5 (lighting), 6 (fog), 7 (rain/weather), 8 (post-processing + DoF)
  const pipelineDefs = buildEnvironmentPipelineDefs(uid, w, h, horizonY, pipeline, brandPrimary, brandAccent, tt);
  const paintedSkyPass = renderPaintedSkyDetailsPass(w, h, horizonY, pipeline, tt);
  const archModelPass = renderArchitecturalModelPass(w, h, horizonY, pipeline, isBlockoutClay, brandPrimary);
  const texturePass = renderTexturePass(uid, w, h, horizonY, pipeline);
  const shadingPass = renderShadingPass(uid, w, h, horizonY, pipeline, brandPrimary, brandAccent, tt);
  const lightingPass = renderLightingPass(uid, w, h, horizonY, pipeline, brandPrimary, brandAccent);
  const fogPass = renderFogPass(uid, w, h, horizonY, pipeline, tt);
  const weatherPass = renderWeatherPass(pipeline, tt, w, h, horizonY, brandAccent, isPixel);
  const postPass = renderPostProcessingPass(uid, w, h, pipeline);
  const hasDof = Boolean(pipeline.postProcessing.enabled && (pipeline.postProcessing.dofBlur ?? 0) > 0.08);
  const dofBackdropFilter = hasDof ? `filter="url(#${uid}-dof-blur)"` : '';

  let lightingOverlay = '';
  if (pipeline.lighting.enabled) {
    if (lightingMood === 'dramatic') {
      lightingOverlay = `<rect width="${w}" height="${h}" fill="url(#${uid}-mood-dramatic)" pointer-events="none"/>`;
    } else if (lightingMood === 'warm-studio') {
      lightingOverlay = `<rect width="${w}" height="${h}" fill="rgba(251,191,36,0.09)" pointer-events="none"/>`;
    } else if (lightingMood === 'neon-night') {
      lightingOverlay = `<rect width="${w}" height="${h}" fill="rgba(139,92,246,0.11)" pointer-events="none"/>`;
    } else if (lightingMood === 'daylight') {
      lightingOverlay = `<rect width="${w}" height="${h}" fill="rgba(255,255,255,0.04)" pointer-events="none"/>`;
    }
  }

  const skyMarkup = usesTechnicalBackdrop
    ? style2d.buildStageBackdropMarkup(uid, w, h, tt)
    : `<rect width="${w}" height="${h}" fill="url(#${uid}-sky)"/>${
        !isBlockoutClay && style2d.skyAtmosphereTint && style2d.skyAtmosphereOpacity > 0 && preset !== 'editorial-paper'
          ? `<rect width="${w}" height="${h}" fill="${style2d.skyAtmosphereTint}" opacity="${(style2d.skyAtmosphereOpacity * Math.max(0.28, atmosphereDensity * 0.7)).toFixed(2)}" pointer-events="none"/>`
          : ''
      }`;

  const styleHud = isBlockoutClay ? '' : renderMinimalStyleHud(uid, gMode, w, h, horizonY, tt);

  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" data-geometry-mode="${gMode}" data-style-archetype="${style2d.archetype}" data-world-preset="${preset}" data-brand-primary="${brand.primary}" data-pipeline-passes="8" shape-rendering="${style2d.shapeRendering}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="68%" stop-color="${skyBot}"/>
        <stop offset="100%" stop-color="${horizon}"/>
      </linearGradient>
      <radialGradient id="${uid}-mood-dramatic" cx="50%" cy="38%" r="68%">
        <stop offset="0%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0.46)"/>
      </radialGradient>
      <linearGradient id="${uid}-thermal-bar-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="28%" stop-color="#FDE047"/>
        <stop offset="56%" stop-color="#F97316"/>
        <stop offset="80%" stop-color="#A855F7"/>
        <stop offset="100%" stop-color="#1E0545"/>
      </linearGradient>
      ${pipelineDefs}
      ${style2d.buildSvgDefs(uid, brand.accent, tt)}
    </defs>

    <g id="${uid}-art" ${artFilter}>
      <g transform="translate(${(w / 2).toFixed(1)}, ${(h / 2).toFixed(1)}) scale(${zoomScale.toFixed(4)}) translate(${(-w / 2).toFixed(1)}, ${(-h / 2).toFixed(1)})">
        <!-- Planos distantes (recebem Depth-of-Field óptico seletivo quando dofBlur > 0; piso e avatar permanecem 100% nítidos!) -->
        <g data-dof-plane="far" ${dofBackdropFilter}>
          ${skyMarkup}
          ${paintedSkyPass}
          ${bodyLayers}
        </g>
        <!-- Plano focal nítido: arquitetura de contato, piso, textura, shading, luz, neblina e chuva -->
        ${archModelPass}
        ${texturePass}
        ${shadingPass}
        ${lightingPass}
        ${fogPass}
        ${weatherPass}
        ${lightingOverlay}
      </g>
    </g>

    ${postPass}
    ${styleHud}
    ${includeOverlay && !isBlockoutClay ? style2d.buildOverlayMarkup(uid, w, h, tt) : ''}
  </svg>`;
}

/**
 * Renderiza o overlay SVG dos Passes 3–8 (Texture, Shading/Reflexo, Lighting, Fog, Rain/Weather e Post-Processing)
 * sobre fotos 2.5D geradas por IA ou vídeos B-Roll reais no ProceduralWorldRuntime.
 */
export function renderEnvironment25dAtmosphereOverlaySvg(
  bp: EnvironmentBlueprint,
  t: number,
  aspectRatio: WorldAspectRatio = '9:16',
  brandPalette?: BrandColorInput | null,
  activeStyle?: VisualStyleRecord | null,
  previewStageLimit?: number | null
): { svg: string; cssFilter: string } {
  const { w, h } = getWorldViewBox(aspectRatio);
  const uid = sanitizeSvgId(`w25_${bp.id}`);
  const preset = normalizeEnvironmentPreset(bp.preset);
  const pipeline = resolveEnvironmentPipeline(bp, preset, previewStageLimit);
  const style2d = resolveStudio2DStyleProfile(activeStyle);
  const tt = bp.motionBehavior === 'static' ? 0 : style2d.quantizeTime(t);
  const isPixel = style2d.geometryMode === 'pixel-grid' || style2d.geometryMode === 'lcd-gameboy';
  const horizonPct = Math.max(55, Math.min(88, bp.groundPlane?.groundY ?? bp.sceneConfig?.horizonPct ?? 76));
  const horizonY = h * (horizonPct / 100);
  const brand = resolveDualBrandTokens(brandPalette, bp.accentColor || '#71717A', bp.accentColor || '#A1A1AA', null);

  const pipelineDefs = buildEnvironmentPipelineDefs(uid, w, h, horizonY, pipeline, brand.primary, brand.accent, tt);
  const texturePass = renderTexturePass(uid, w, h, horizonY, pipeline);
  const shadingPass = renderShadingPass(uid, w, h, horizonY, pipeline, brand.primary, brand.accent, tt);
  const lightingPass = renderLightingPass(uid, w, h, horizonY, pipeline, brand.primary, brand.accent);
  const fogPass = renderFogPass(uid, w, h, horizonY, pipeline, tt);
  const weatherPass = renderWeatherPass(pipeline, tt, w, h, horizonY, brand.accent, isPixel);
  const postPass = renderPostProcessingPass(uid, w, h, pipeline);

  const svg = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" data-pipeline-passes="8" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>${pipelineDefs}</defs>
    ${texturePass}
    ${shadingPass}
    ${lightingPass}
    ${fogPass}
    ${weatherPass}
    ${postPass}
  </svg>`;

  return {
    svg,
    cssFilter: buildPostProcessingCssFilter(pipeline.postProcessing),
  };
}

export function formatCompactWorldsForPrompt(): string {
  return BUILTIN_PROCEDURAL_WORLDS.map(
    (w) =>
      `- \`${w.id}\` [${w.preset} · chão:${w.groundPlane?.hasFixedFloor ? `${w.groundPlane.groundY}%` : 'minimal'}] — ${w.name}: ${w.description || ''}`
  ).join('\n');
}
