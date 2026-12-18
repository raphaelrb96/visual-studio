import type { AnimatedTextLayer, CaptionThemeId } from './animated-text';
import type {
  CameraMoveKind,
  CharacterActionKind,
  CharacterBlueprint,
  CharacterExpression,
  EnvironmentBlueprint,
  ObjectMotionPreset,
  ProceduralObjectBlueprint,
} from './procedural-world';

export type VideoModelAct = 'hook' | 'tension' | 'demo' | 'proof' | 'climax' | 'cta';

export type VideoNarrativeFormat =
  | 'viral-short'
  | 'cartoon-story'
  | 'documentary'
  | 'short-film'
  | 'feature-film'
  | 'explainer';

export type VideoAspectRatio = '9:16' | '16:9' | '1:1';

export interface SceneCharacterBinding {
  characterId: string;
  action: CharacterActionKind;
  expression?: CharacterExpression;
  isSpeaking?: boolean;
  xPct?: number;
  yPct?: number;
  scale?: number;
  startSec?: number;
  endSec?: number;
  targetPoint?: { x: number; y: number };
}

export interface ScenePropBinding {
  propId: string;
  xPct?: number;
  yPct?: number;
  scale?: number;
  motionPreset?: ObjectMotionPreset;
  startSec?: number;
  endSec?: number;
}

export interface VideoModelScene {
  order: number;
  effectId: string;
  startSec: number;
  durationSec: number;
  act: VideoModelAct;
  title: string;
  headline: string;
  caption?: string;
  narrationText: string;
  mediaQuery?: string;
  /** Conexão v6.1: Mundo/Ambiente 2D, 3D ou Ultra-Realista da cena */
  worldId?: string;
  cameraMove?: CameraMoveKind;
  /** Conexão v6.1: Personagens atuando nesta cena */
  characterBindings?: SceneCharacterBinding[];
  /** Conexão v6.1: Objetos 2D/3D/Cutout posicionados nesta cena */
  propBindings?: ScenePropBinding[];
  /** Conexão v6.1: Camadas de Texto Animado (legenda, headline, tópico, código, checklist) */
  animatedTextLayers?: AnimatedTextLayer[];
  /** Se false e worldId existir, renderiza cena narrativa procedural pura sem sobrepor EffectStageFrame */
  useEffectOverlay?: boolean;
}

const SCENE_MEDIA_QUERY_POOL: Record<string, string> = {
  'cover-star': 'cinema studio camera neon lighting',
  'split-headline': 'video editor timeline dark monitor',
  'ig-02-ui-world': 'laptop creative workspace interface',
  'ig-03-frame-break': '3d digital studio neon sculpture',
  'metric-ring-burst': 'analytics dashboard screen glowing',
  'tap': 'smartphone hand modern interface',
  'spotlight': 'film production studio spotlight',
  'ig-01-orbit': 'futuristic technology network workspace',
  'ig-06-checklist': 'creative director notebook studio desk',
  'ig-08-zoom-through-cut': 'futuristic neon corridor cinema',
  'phone-fan': 'smartphones social media video creator',
  'ig-05-phone-mockup': 'creator filming smartphone vertical video',
  'growth-chart-confetti': 'business analytics growth chart screen',
  'daily-30min-routine-dial': 'minimalist desk clock laptop studio',
  'ig-15-follow-cta-pill': 'content creator smiling studio lighting',
  'ig-07-headline-wall': 'film set camera lens close up',
  'ig-10-pull-back-reveal': 'multi monitor video editing suite',
  'ig-09-chart-grow': 'financial analytics monitor office',
  'ig-11-paper-cut': 'editorial collage desk storyboard',
  'ig-12-doodle-boil': 'creative designer sketching tablet',
  'ig-13-glass-type': 'futuristic glass office night lights',
  'ig-14-number-cards-flip': 'studio lights camera tripod setup',
  'ig-04-digital-zoom': 'cinema camera viewfinder focus lens',
  'backdrop-word': 'modern recording studio microphone',
  'lineup': 'creative agency production studio',
  'led-sign': 'neon studio sign night creative',
  'huge-strike': 'cluttered desk old papers stress',
  'locked-on': 'camera lens autofocus studio close up',
  'rabbit-hole': 'abstract futuristic light tunnel',
  'swipe': 'video creator editing on tablet',
  'comment-box': 'person texting smartphone cafe',
  'glass-widgets': 'clean futuristic software monitor',
  'todo': 'modern desk checklist coffee laptop',
  'reject-stamp': 'busy office tired worker desk',
  'tape-label': 'film clapperboard studio production',
  'moody': 'cinematic dark studio portrait lighting',
  'place-in-grid': 'four creative studio workspaces grid',
  'live-notification-stack': 'smartphone screen glow night desk',
  'chat-bubble-dialogue': 'team collaborating smartphone laptop',
  'map-route-pin': 'modern city skyline night lights',
  'search-bar-typing': 'hands typing laptop keyboard studio',
  'countdown-urgency': 'digital studio timer broadcast desk',
  'pix-split-flow-pipeline': 'fintech payment terminal digital screen',
  'six-channel-radar-hub': 'social media broadcast studio screens',
  'kinetic-hook-text': 'minimal dark studio spotlight typography',
  'code-typewriter-card': 'software engineer coding dark monitor',
  'topic-cascade-list': 'creative studio checklist desk minimal',
  'stage-2d-character-story': 'animation studio storyboard workspace',
  'stage-3d-world-camera': '3d cinema camera virtual production stage',
};

export function resolveModelSceneMediaQuery(scene: VideoModelScene): string {
  if (scene.mediaQuery && scene.mediaQuery.trim()) return scene.mediaQuery.trim();
  return SCENE_MEDIA_QUERY_POOL[scene.effectId] || 'video production studio technology';
}

export interface VideoModelRecord {
  id: string;
  schemaVersion: '1.0.0' | '2.0.0';
  name: string;
  tagline: string;
  description: string;
  totalDurationSec: number;
  defaultStyleId: string;
  previewTopic: 'Geração de Vídeos com IA';
  pacingLabel: string;
  bgmCategory: string;
  tags: string[];
  scenes: VideoModelScene[];
  /** Conexão v6.1: Formato narrativo, proporção, tema de legenda e ativos persistentes do modelo */
  aspectRatio?: VideoAspectRatio;
  narrativeFormat?: VideoNarrativeFormat;
  defaultCaptionThemeId?: CaptionThemeId;
  cast?: CharacterBlueprint[];
  worlds?: EnvironmentBlueprint[];
  props?: ProceduralObjectBlueprint[];
}

export const EFFECT_NATURAL_DURATION: Record<string, number> = {
  'reject-stamp': 2.6,
  'ig-08-zoom-through-cut': 2.8,
  'split-headline': 2.8,
  'tape-label': 2.8,
  'ig-07-headline-wall': 3.0,
  'swipe': 3.0,
  'tap': 3.0,
  'led-sign': 3.0,
  'cover-star': 3.0,
  'ig-03-frame-break': 3.2,
  'ig-04-digital-zoom': 3.2,
  'ig-12-doodle-boil': 3.2,
  'ig-15-follow-cta-pill': 3.2,
  'locked-on': 3.2,
  'huge-strike': 3.4,
  'spotlight': 3.8,
  'ig-11-paper-cut': 3.8,
  'backdrop-word': 4.0,
  'rabbit-hole': 4.0,
  'phone-fan': 4.0,
  'glass-widgets': 4.0,
  'moody': 4.2,
  'ig-13-glass-type': 4.2,
  'comment-box': 4.2,
  'lineup': 4.2,
  'ig-14-number-cards-flip': 4.2,
  'metric-ring-burst': 4.2,
  'countdown-urgency': 4.2,
  'ig-05-phone-mockup': 4.5,
  'map-route-pin': 4.5,
  'orbit': 5.6,
  'todo': 5.6,
  'place-in-grid': 5.6,
  'ig-01-orbit': 5.8,
  'ig-10-pull-back-reveal': 5.8,
  'daily-30min-routine-dial': 5.8,
  'pix-split-flow-pipeline': 5.8,
  'six-channel-radar-hub': 5.8,
  'growth-chart-confetti': 5.8,
  'search-bar-typing': 5.8,
  'ig-06-checklist': 6.0,
  'ig-09-chart-grow': 6.0,
  'live-notification-stack': 6.0,
  'chat-bubble-dialogue': 6.0,
  'ig-02-ui-world': 6.5,
  'kinetic-hook-text': 3.8,
  'code-typewriter-card': 5.0,
  'topic-cascade-list': 4.8,
  'stage-2d-character-story': 5.0,
  'stage-3d-world-camera': 5.2,
};

function applyDynamicModelPacing(rawModels: VideoModelRecord[]): VideoModelRecord[] {
  return rawModels.map((m) => {
    let cursor = 0;
    const scenes = m.scenes.map((sc) => {
      const naturalDur = EFFECT_NATURAL_DURATION[sc.effectId] || sc.durationSec || 4.0;
      const startSec = Math.round(cursor * 10) / 10;
      cursor += naturalDur;
      return {
        ...sc,
        startSec,
        durationSec: naturalDur,
      };
    });
    const durs = scenes.map((s) => s.durationSec);
    const minD = Math.min(...durs).toFixed(1);
    const maxD = Math.max(...durs).toFixed(1);
    const totalSec = Math.round(cursor * 10) / 10;
    return {
      ...m,
      totalDurationSec: Math.round(totalSec),
      pacingLabel: `${scenes.length} Cenas · Dinâmico (${minD}s–${maxD}s)`,
      scenes,
    };
  });
}

const RAW_BUILTIN_VIDEO_MODELS: VideoModelRecord[] = [
  // 1. 30 SEGUNDOS (6 cenas x 5s)
  {
    id: 'model-30s-ai-hook-sprint',
    schemaVersion: '1.0.0',
    name: 'Sprint Viral 30s · Vídeos com IA em 1 Clique',
    tagline: 'Curto, direto e explosivo para Reels e Shorts de altíssima retenção',
    description:
      'Estrutura enxuta de 30 segundos (6 efeitos de alto impacto) focada em prender nos primeiros 3s, mostrar a mágica da geração de vídeos com IA e converter rapidamente.',
    totalDurationSec: 30,
    defaultStyleId: 'neon-line',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '6 Cenas × 5s (30s)',
    bgmCategory: 'high-energy',
    tags: ['30s', 'sprint', 'reels', 'ia-video', 'hook-forte'],
    scenes: [
      {
        order: 1,
        effectId: 'cover-star',
        startSec: 0,
        durationSec: 5,
        act: 'hook',
        title: 'Capa Explosiva',
        headline: 'Vídeos IA em 30s',
        caption: 'Sem timeline manual',
        narrationText: 'Você pode gerar vídeos profissionais com IA em segundos sem abrir um editor complexo.',
      },
      {
        order: 2,
        effectId: 'split-headline',
        startSec: 5,
        durationSec: 5,
        act: 'tension',
        title: 'Corte de Tensão',
        headline: 'CHEGOU A IA',
        narrationText: 'Enquanto a maioria perde horas cortando cenas, o motor automatiza tudo por você.',
      },
      {
        order: 3,
        effectId: 'ig-02-ui-world',
        startSec: 10,
        durationSec: 5,
        act: 'demo',
        title: 'Prompt na Tela',
        headline: 'Gerar Vídeo IA',
        narrationText: 'Você digita sua ideia, escolhe o estilo visual e a inteligência monta cada cena.',
      },
      {
        order: 4,
        effectId: 'ig-03-frame-break',
        startSec: 15,
        durationSec: 5,
        act: 'proof',
        title: 'Impacto 3D',
        headline: 'QUALIDADE PRO',
        narrationText: 'Os elementos ganham profundidade 3D e efeitos sonoros cravados no milissegundo exato.',
      },
      {
        order: 5,
        effectId: 'metric-ring-burst',
        startSec: 20,
        durationSec: 5,
        act: 'climax',
        title: '100% Sincronizado',
        headline: '100%',
        caption: 'Áudio e visual travados',
        narrationText: 'Tudo sai sincronizado em Full HD vertical pronto para publicar nas suas redes.',
      },
      {
        order: 6,
        effectId: 'tap',
        startSec: 25,
        durationSec: 5,
        act: 'cta',
        title: 'Toque e Gere',
        headline: 'Criar Vídeo IA',
        narrationText: 'Toque agora e crie seu primeiro vídeo com inteligência artificial hoje mesmo.',
      },
    ],
  },

  // 2. 45 SEGUNDOS (9 cenas x 5s)
  {
    id: 'model-45s-ai-product-demo',
    schemaVersion: '1.0.0',
    name: 'Demo Interativa 45s · Como a IA Monta seu Vídeo',
    tagline: 'Demonstração envolvente passo a passo com visual 3D amigável',
    description:
      'Modelo de 45 segundos (9 cenas × 5s) ideal para apresentar como funciona a criação automatizada de vídeos com IA, combinando checklist, orbit, celular e prova de resultado.',
    totalDurationSec: 45,
    defaultStyleId: 'pixar-3d',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '9 Cenas × 5s (45s)',
    bgmCategory: 'corporate-uplifting',
    tags: ['45s', 'demo', 'pixar-3d', 'ia-video', 'tutorial'],
    scenes: [
      {
        order: 1,
        effectId: 'spotlight',
        startSec: 0,
        durationSec: 5,
        act: 'hook',
        title: 'Holofote Inicial',
        headline: 'VÍDEO COM IA',
        caption: 'Do texto ao MP4 pronto',
        narrationText: 'Veja na prática como uma simples frase vira um vídeo completo com inteligência artificial.',
      },
      {
        order: 2,
        effectId: 'ig-01-orbit',
        startSec: 5,
        durationSec: 5,
        act: 'demo',
        title: 'Ecossistema Modular',
        headline: '45 EFEITOS',
        narrationText: 'O estúdio combina 45 efeitos visuais atômicos com 27 estilos de design system.',
      },
      {
        order: 3,
        effectId: 'ig-06-checklist',
        startSec: 10,
        durationSec: 5,
        act: 'demo',
        title: 'Checklist 3 Passos',
        headline: '3 Passos IA',
        narrationText: 'Primeiro o roteiro, depois a narração neural e por fim o áudio masterizado.',
      },
      {
        order: 4,
        effectId: 'ig-08-zoom-through-cut',
        startSec: 15,
        durationSec: 5,
        act: 'demo',
        title: 'Portal de Cena',
        headline: 'MOTOR 3D',
        narrationText: 'A cada troca de bloco, a câmera atravessa para o próximo efeito sem corte seco.',
      },
      {
        order: 5,
        effectId: 'phone-fan',
        startSec: 20,
        durationSec: 5,
        act: 'proof',
        title: 'Leque de Estilos',
        headline: '27 ESTILOS',
        narrationText: 'Você troca de Pixar 3D para Comic Book ou Pixel Art em apenas um clique.',
      },
      {
        order: 6,
        effectId: 'ig-05-phone-mockup',
        startSec: 25,
        durationSec: 5,
        act: 'proof',
        title: 'Pronto no Celular',
        headline: 'Vídeo Pronto ✓',
        narrationText: 'O resultado já sai no formato 9:16 com legenda karaoke e som de cinema.',
      },
      {
        order: 7,
        effectId: 'growth-chart-confetti',
        startSec: 30,
        durationSec: 5,
        act: 'climax',
        title: 'Salto de Retenção',
        headline: '+340% Alcance',
        narrationText: 'Com ritmo visual constante, sua retenção dispara e o algoritmo entrega muito mais.',
      },
      {
        order: 8,
        effectId: 'daily-30min-routine-dial',
        startSec: 35,
        durationSec: 5,
        act: 'proof',
        title: 'Rotina Rápida',
        headline: '30 MIN',
        narrationText: 'Você produz a semana inteira de vídeos em apenas 30 minutos no seu painel.',
      },
      {
        order: 9,
        effectId: 'ig-15-follow-cta-pill',
        startSec: 40,
        durationSec: 5,
        act: 'cta',
        title: 'CTA Seguir',
        headline: '@videoturbo',
        narrationText: 'Siga o perfil para dominar a geração de vídeos com IA todos os dias.',
      },
    ],
  },

  // 3. 60 SEGUNDOS — EXPLICADOR CINEMATOGRÁFICO (12 cenas x 5s)
  {
    id: 'model-60s-ai-video-explainer',
    schemaVersion: '1.0.0',
    name: 'Explicador Viral 60s · Fábrica de Vídeos com IA',
    tagline: '12 efeitos cinematográficos para apresentar sua máquina de conteúdo',
    description:
      'Estrutura completa de 60 segundos (12 cenas × 5s) com estética Cinematic 3D: abre com gancho forte, mostra a engenharia do vídeo com IA, comprova escala em 6 canais e fecha com duplo CTA.',
    totalDurationSec: 60,
    defaultStyleId: 'cinematic-3d',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '12 Cenas × 5s (60s)',
    bgmCategory: 'high-energy',
    tags: ['60s', 'explainer', 'cinematic-3d', 'ia-video', '12-cenas'],
    scenes: [
      {
        order: 1,
        effectId: 'cover-star',
        startSec: 0,
        durationSec: 5,
        act: 'hook',
        title: 'Capa Cinema 0s',
        headline: 'Fábrica de Vídeos IA',
        caption: 'Produção em escala real',
        narrationText: 'Descubra como criar uma fábrica completa de vídeos curtos usando inteligência artificial.',
      },
      {
        order: 2,
        effectId: 'huge-strike',
        startSec: 5,
        durationSec: 5,
        act: 'tension',
        title: 'Elimina o Manual',
        headline: '10x Mais Rápido',
        narrationText: 'Chega de perder dias em edições manuais lentas que travam sua consistência.',
      },
      {
        order: 3,
        effectId: 'ig-02-ui-world',
        startSec: 10,
        durationSec: 5,
        act: 'demo',
        title: 'Comando na Interface',
        headline: 'Prompt → Vídeo',
        narrationText: 'Basta enviar a ideia no painel e o motor monta a estrutura inteira em segundos.',
      },
      {
        order: 4,
        effectId: 'ig-01-orbit',
        startSec: 15,
        durationSec: 5,
        act: 'demo',
        title: 'Órbita de Camadas',
        headline: '4 CAMADAS IA',
        narrationText: 'Efeitos visuais, temas de design, modelos de vídeo e identidade da marca trabalham juntos.',
      },
      {
        order: 5,
        effectId: 'ig-06-checklist',
        startSec: 20,
        durationSec: 5,
        act: 'demo',
        title: 'Pipeline Completo',
        headline: 'Pipeline Ativo',
        narrationText: 'Roteiro natural, voz neural com timestamps e efeitos sonoros reais sem atraso.',
      },
      {
        order: 6,
        effectId: 'ig-08-zoom-through-cut',
        startSec: 25,
        durationSec: 5,
        act: 'demo',
        title: 'Travessia de Ato',
        headline: 'RENDER 1080P',
        narrationText: 'Cada transição atravessa a tela com impacto sincronizado ao milissegundo.',
      },
      {
        order: 7,
        effectId: 'ig-03-frame-break',
        startSec: 30,
        durationSec: 5,
        act: 'proof',
        title: 'Rompe a Moldura',
        headline: 'VISUAL ÚNICO',
        narrationText: 'Nenhum vídeo sai igual ao outro porque o estilo veste os efeitos dinamicamente.',
      },
      {
        order: 8,
        effectId: 'ig-09-chart-grow',
        startSec: 35,
        durationSec: 5,
        act: 'proof',
        title: 'Retenção +312%',
        headline: '+312% Retenção',
        narrationText: 'Ritmo visual constante e áudio coerente multiplicam a retenção até o último segundo.',
      },
      {
        order: 9,
        effectId: 'six-channel-radar-hub',
        startSec: 40,
        durationSec: 5,
        act: 'proof',
        title: 'Radar 6 Redes',
        headline: '6 CANAIS',
        narrationText: 'Um único vídeo gerado com IA abastece Reels, TikTok, Shorts, Kwai e LinkedIn.',
      },
      {
        order: 10,
        effectId: 'daily-30min-routine-dial',
        startSec: 45,
        durationSec: 5,
        act: 'climax',
        title: 'Rotina 30 Min',
        headline: '30 MIN/DIA',
        narrationText: 'Com 30 minutos por dia você escala sua produção audiovisual sem precisar de equipe.',
      },
      {
        order: 11,
        effectId: 'ig-14-number-cards-flip',
        startSec: 50,
        durationSec: 5,
        act: 'cta',
        title: 'Escolha seu Estilo',
        headline: 'COMENTE "IA"',
        narrationText: 'Comente qual estilo visual você quer testar primeiro no seu próximo vídeo.',
      },
      {
        order: 12,
        effectId: 'ig-15-follow-cta-pill',
        startSec: 55,
        durationSec: 5,
        act: 'cta',
        title: 'CTA Seguir',
        headline: '@videoturbo',
        narrationText: 'Siga agora para acompanhar mais modelos de geração de vídeos com IA.',
      },
    ],
  },

  // 4. 60 SEGUNDOS — STORYTELLING EDITORIAL HQ (12 cenas x 5s)
  {
    id: 'model-60s-ai-video-storytelling',
    schemaVersion: '1.0.0',
    name: 'Storytelling Editorial 60s · A Revolução do Vídeo IA',
    tagline: 'Narrativa envolvente estilo HQ/Editorial com contraste impecável',
    description:
      'Modelo de 60 segundos (12 cenas × 5s) com estética Comic Book de alto contraste: quebra mitos, usa colagens, rabiscos didáticos, zoom em detalhes e clímax com confetes.',
    totalDurationSec: 60,
    defaultStyleId: 'comic-book',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '12 Cenas × 5s (60s)',
    bgmCategory: 'corporate-uplifting',
    tags: ['60s', 'storytelling', 'comic-book', 'ia-video', 'editorial'],
    scenes: [
      {
        order: 1,
        effectId: 'ig-07-headline-wall',
        startSec: 0,
        durationSec: 5,
        act: 'hook',
        title: 'Manchete HQ',
        headline: 'NOVA ERA IA',
        narrationText: 'A nova era da geração de vídeos com IA acabou com os templates repetitivos.',
      },
      {
        order: 2,
        effectId: 'reject-stamp',
        startSec: 5,
        durationSec: 5,
        act: 'tension',
        title: 'Carimbo Bloqueado',
        headline: 'SEM CÓPIAS',
        narrationText: 'Vídeos com a mesma cara e sem ritmo são ignorados nos primeiros dois segundos.',
      },
      {
        order: 3,
        effectId: 'ig-11-paper-cut',
        startSec: 10,
        durationSec: 5,
        act: 'demo',
        title: 'Dossiê Editorial',
        headline: 'DESIGN REAL',
        caption: 'Estilo separado do efeito',
        narrationText: 'Separando o movimento da capa visual, você cria identidades completamente diferentes.',
      },
      {
        order: 4,
        effectId: 'ig-12-doodle-boil',
        startSec: 15,
        durationSec: 5,
        act: 'demo',
        title: 'Rabisco Didático',
        headline: 'O SEGREDO',
        narrationText: 'O segredo é simples: o estilo reveste cada efeito sem quebrar a sincronia.',
      },
      {
        order: 5,
        effectId: 'ig-04-digital-zoom',
        startSec: 20,
        durationSec: 5,
        act: 'demo',
        title: 'Foco no Roteiro',
        headline: 'Texto 100% Real',
        narrationText: 'Cada variável do efeito recebe o texto exato da sua narração em tempo de execução.',
      },
      {
        order: 6,
        effectId: 'ig-10-pull-back-reveal',
        startSec: 25,
        durationSec: 5,
        act: 'demo',
        title: 'Visão Macro',
        headline: '1 CLIQUE',
        narrationText: 'Um único comando aciona roteiro, voz neural, efeitos sonoros e renderização.',
      },
      {
        order: 7,
        effectId: 'chat-bubble-dialogue',
        startSec: 30,
        durationSec: 5,
        act: 'proof',
        title: 'Objeção Respondida',
        headline: 'Dúvida Real',
        narrationText: 'E se eu quiser mudar todo o visual depois? Você troca o estilo sem refazer o vídeo.',
      },
      {
        order: 8,
        effectId: 'ig-05-phone-mockup',
        startSec: 35,
        durationSec: 5,
        act: 'proof',
        title: 'Entrega no Celular',
        headline: 'MP4 Publicado',
        narrationText: 'Em poucos minutos seu vídeo vertical está pronto para bombar no feed.',
      },
      {
        order: 9,
        effectId: 'growth-chart-confetti',
        startSec: 40,
        durationSec: 5,
        act: 'climax',
        title: 'Explosão de Alcance',
        headline: '+340% Views',
        narrationText: 'Publicar com qualidade de estúdio todos os dias multiplica seu alcance orgânico.',
      },
      {
        order: 10,
        effectId: 'place-in-grid',
        startSec: 45,
        durationSec: 5,
        act: 'climax',
        title: 'Bento 4 em 1',
        headline: '4 PILARES IA',
        narrationText: 'Efeitos, estilos, voz e modelos trabalhando em harmonia total.',
      },
      {
        order: 11,
        effectId: 'metric-ring-burst',
        startSec: 50,
        durationSec: 5,
        act: 'proof',
        title: 'Sincronia Perfeita',
        headline: '100%',
        narrationText: 'Áudio real sem latência casado frame a frame com cada movimento.',
      },
      {
        order: 12,
        effectId: 'tap',
        startSec: 55,
        durationSec: 5,
        act: 'cta',
        title: 'CTA Final',
        headline: 'Gerar Meu Vídeo',
        narrationText: 'Toque no botão e gere seu próximo vídeo com inteligência artificial agora.',
      },
    ],
  },

  // 5. 75 SEGUNDOS — TUTORIAL GAMIFICADO ARCADE (15 cenas x 5s)
  {
    id: 'model-75s-ai-arcade-tutorial',
    schemaVersion: '1.0.0',
    name: 'Tutorial Gamificado 75s · Do Zero ao Vídeo Viral IA',
    tagline: '15 fases estilo Arcade/Tutorial para ensinar um método passo a passo',
    description:
      'Modelo de 75 segundos (15 cenas × 5s) com estética Tutorial de Arcade CRT: guia o espectador por cada fase da geração de vídeos com IA como um jogo de alto engajamento.',
    totalDurationSec: 75,
    defaultStyleId: 'arcade-tutorial',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '15 Cenas × 5s (75s)',
    bgmCategory: 'high-energy',
    tags: ['75s', 'arcade', 'tutorial', 'gamificado', 'ia-video'],
    scenes: [
      { order: 1, effectId: 'led-sign', startSec: 0, durationSec: 5, act: 'hook', title: 'Start Game', headline: 'FASE 01 · IA', narrationText: 'Bem-vindo ao tutorial definitivo para gerar vídeos virais com inteligência artificial.' },
      { order: 2, effectId: 'backdrop-word', startSec: 5, durationSec: 5, act: 'hook', title: 'Escala Real', headline: 'ESCALA IA', narrationText: 'Você vai aprender as 5 fases que transformam ideias simples em vídeos prontos.' },
      { order: 3, effectId: 'search-bar-typing', startSec: 10, durationSec: 5, act: 'demo', title: 'Fase 1: Ideia', headline: 'Como criar com IA', narrationText: 'Fase 1: digite o tema ou objetivo do vídeo diretamente no gerador de planejamento.' },
      { order: 4, effectId: 'lineup', startSec: 15, durationSec: 5, act: 'demo', title: 'Fase 2: Pilares', headline: '3 PILARES', narrationText: 'Fase 2: a IA organiza gancho, desenvolvimento e chamada para ação automaticamente.' },
      { order: 5, effectId: 'ig-01-orbit', startSec: 20, durationSec: 5, act: 'demo', title: 'Fase 3: Efeitos', headline: 'EFEITOS 3D', narrationText: 'Fase 3: o motor seleciona os melhores efeitos visuais sem repetir nenhum em sequência.' },
      { order: 6, effectId: 'ig-13-glass-type', startSec: 25, durationSec: 5, act: 'demo', title: 'Fase 4: Estilo', headline: '27 ESTILOS', narrationText: 'Fase 4: escolha a capa visual — Arcade, Pixel Art, Pixar 3D, Neon ou Cinema.' },
      { order: 7, effectId: 'todo', startSec: 30, durationSec: 5, act: 'demo', title: 'Checklist Voz & Som', headline: 'Áudio Real', narrationText: 'A voz neural gera os timestamps de cada palavra e sincroniza todos os efeitos sonoros.' },
      { order: 8, effectId: 'swipe', startSec: 35, durationSec: 5, act: 'demo', title: 'Transição Rápida', headline: 'PRÓXIMA FASE', narrationText: 'Cada cena de 5 segundos entra com ritmo rápido para manter a atenção no máximo.' },
      { order: 9, effectId: 'locked-on', startSec: 40, durationSec: 5, act: 'proof', title: 'Mira na Retenção', headline: 'FOCO TOTAL', narrationText: 'A legenda karaoke destaca cada palavra falada sem cobrir os elementos da tela.' },
      { order: 10, effectId: 'live-notification-stack', startSec: 45, durationSec: 5, act: 'proof', title: 'Alertas de Engajamento', headline: 'Chuva de Views', narrationText: 'Mais retenção gera mais comentários, salvamentos e novos seguidores todos os dias.' },
      { order: 11, effectId: 'map-route-pin', startSec: 50, durationSec: 5, act: 'proof', title: 'Rota A → B', headline: 'Ideia → Viral', narrationText: 'Você sai da ideia bruta até o MP4 masterizado em -14 LUFS em uma única rota.' },
      { order: 12, effectId: 'ig-09-chart-grow', startSec: 55, durationSec: 5, act: 'climax', title: 'Score Máximo', headline: '+312% Score', narrationText: 'O resultado é um canal consistente com qualidade visual de estúdio profissional.' },
      { order: 13, effectId: 'countdown-urgency', startSec: 60, durationSec: 5, act: 'climax', title: 'Tempo Recorde', headline: '05:00', narrationText: 'O que antes demorava dias agora fica pronto em poucos minutos na sua máquina.' },
      { order: 14, effectId: 'ig-14-number-cards-flip', startSec: 65, durationSec: 5, act: 'cta', title: 'Escolha o Estilo', headline: 'COMENTE O N°', narrationText: 'Comente qual fase mais chamou sua atenção para receber o guia completo.' },
      { order: 15, effectId: 'ig-15-follow-cta-pill', startSec: 70, durationSec: 5, act: 'cta', title: 'Insert Coin · Seguir', headline: '@videoturbo', narrationText: 'Siga agora e desbloqueie a próxima fase da geração de vídeos com IA.' },
    ],
  },

  // 6. 90 SEGUNDOS — MINI-DOC MASTERCLASS (18 cenas x 5s)
  {
    id: 'model-90s-ai-masterclass',
    schemaVersion: '1.0.0',
    name: 'Mini-Doc 90s · Arquitetura Completa de Vídeos com IA',
    tagline: '18 cenas aprofundadas para autoridade máxima, YouTube Shorts e vendas consultivas',
    description:
      'Nosso modelo mais completo de 90 segundos (18 cenas × 5s) com estética Realista Nova Geração: constrói autoridade profunda explicando toda a engenharia de geração de vídeos com IA do começo ao fim.',
    totalDurationSec: 90,
    defaultStyleId: 'nextgen-realistic',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '18 Cenas × 5s (90s)',
    bgmCategory: 'calm-explainer',
    tags: ['90s', 'masterclass', 'mini-doc', 'autoridade', 'ia-video'],
    scenes: [
      { order: 1, effectId: 'moody', startSec: 0, durationSec: 5, act: 'hook', title: 'Abertura Reflexiva', headline: 'O Futuro do Vídeo', narrationText: 'Já parou para pensar por que algumas marcas publicam vídeos incríveis todos os dias sem esforço?' },
      { order: 2, effectId: 'cover-star', startSec: 5, durationSec: 5, act: 'hook', title: 'Tese Central', headline: 'Arquitetura IA v4', narrationText: 'O segredo não é trabalhar mais horas — é usar uma arquitetura modular de vídeos com IA.' },
      { order: 3, effectId: 'huge-strike', startSec: 10, durationSec: 5, act: 'tension', title: 'Fim do Engessamento', headline: 'Modelo Antigo', narrationText: 'Ferramentas comuns prendem você em um único molde rígido que cansa o público.' },
      { order: 4, effectId: 'tape-label', startSec: 15, durationSec: 5, act: 'tension', title: 'Regra de Ouro', headline: '4 Camadas Reais', narrationText: 'A regra de ouro para escalar com qualidade é separar movimento, estilo, modelo e marca.' },
      { order: 5, effectId: 'ig-01-orbit', startSec: 20, durationSec: 5, act: 'demo', title: 'Camada 1: Efeitos', headline: '45 EFEITOS', narrationText: 'Na camada de Efeitos Visuais, cada cena tem animação GSAP, câmera e áudio sincronizado.' },
      { order: 6, effectId: 'glass-widgets', startSec: 25, durationSec: 5, act: 'demo', title: 'Camada 2: Estilos', headline: '27 Design Systems', narrationText: 'Na camada de Temas e Estilos, você escolhe a capa visual que veste o vídeo inteiro.' },
      { order: 7, effectId: 'phone-fan', startSec: 30, durationSec: 5, act: 'demo', title: 'Camaleão Visual', headline: 'Troca em 1 Clique', narrationText: 'O mesmo roteiro pode virar Cinema 3D, Anime HD, Claymation ou Comic Book instantaneamente.' },
      { order: 8, effectId: 'ig-02-ui-world', startSec: 35, durationSec: 5, act: 'demo', title: 'Camada 3: Modelos', headline: 'Modelos 30s–90s', narrationText: 'Os Modelos de Vídeo encadeiam sequências testadas de efeitos para qualquer duração.' },
      { order: 9, effectId: 'ig-04-digital-zoom', startSec: 40, durationSec: 5, act: 'demo', title: 'Camada 4: Marca', headline: 'Copy 100% Sua', narrationText: 'Por fim, a IA injeta a paleta, a voz e o roteiro real da sua marca em cada variável.' },
      { order: 10, effectId: 'ig-06-checklist', startSec: 45, durationSec: 5, act: 'demo', title: 'Áudio de Cinema', headline: 'Som Sincronizado', narrationText: 'Cada clique, transição e gráfico dispara efeitos sonoros reais com corte de silêncio.' },
      { order: 11, effectId: 'rabbit-hole', startSec: 50, durationSec: 5, act: 'demo', title: 'Mergulho no Motor', headline: 'RENDER LOCAL', narrationText: 'O motor local compila tudo em 1080×1920 com escala perfeita e zero sobreposição.' },
      { order: 12, effectId: 'pix-split-flow-pipeline', startSec: 55, durationSec: 5, act: 'proof', title: 'Fluxo Escalável', headline: 'Custo Zero/Render', narrationText: 'Você escala de 1 para 100 vídeos por mês mantendo controle total e custo mínimo.' },
      { order: 13, effectId: 'six-channel-radar-hub', startSec: 60, durationSec: 5, act: 'proof', title: 'Onipresença Digital', headline: '6 PLATAFORMAS', narrationText: 'Sua marca passa a aparecer todos os dias em todas as redes verticais simultaneamente.' },
      { order: 14, effectId: 'ig-09-chart-grow', startSec: 65, durationSec: 5, act: 'proof', title: 'Crescimento Composto', headline: '+312% Crescimento', narrationText: 'Consistência somada à qualidade visual gera crescimento composto de audiência e vendas.' },
      { order: 15, effectId: 'comment-box', startSec: 70, durationSec: 5, act: 'proof', title: 'Prova Social', headline: 'Dúvida Comum', narrationText: 'E mesmo começando hoje, qualquer pessoa consegue operar todo o fluxo em minutos.' },
      { order: 16, effectId: 'daily-30min-routine-dial', startSec: 75, durationSec: 5, act: 'climax', title: 'Rotina Enxuta', headline: '30 MINUTOS', narrationText: 'Planeje, aprove os blocos e deixe a fila trabalhar para você no piloto automático.' },
      { order: 17, effectId: 'metric-ring-burst', startSec: 80, durationSec: 5, act: 'climax', title: 'Padrão de Estúdio', headline: '100% PRO', narrationText: 'Qualidade de agência entregue na velocidade da inteligência artificial.' },
      { order: 18, effectId: 'ig-15-follow-cta-pill', startSec: 85, durationSec: 5, act: 'cta', title: 'CTA Autoridade', headline: '@videoturbo', narrationText: 'Salve este vídeo e siga o perfil para construir sua própria fábrica de vídeos com IA.' },
    ],
  },

  // 7. DESENHO ANIMADO 2D · HISTÓRIA COM PERSONAGENS RIGADOS + MUNDOS PARALAXE + OBJETOS + LEGENDAS COMIC
  {
    id: 'model-story-2d-ai-cartoon',
    schemaVersion: '2.0.0',
    name: 'História Animada 2D · A Fábrica de Vídeos com IA',
    tagline: 'Desenho animado 2D editorial com elenco contínuo Dual-Color, cenários paralaxe e legendas estilo HQ',
    description:
      'Modelo narrativo completo conectando elenco de personagens 2D com lip-sync PT-BR, 3 ambientes paralaxe Dual-Color, objetos animados e legendas Comic sincronizadas sobre Geração de Vídeos com IA.',
    totalDurationSec: 25,
    defaultStyleId: 'pixar-3d',
    defaultCaptionThemeId: 'comic-burst',
    aspectRatio: '9:16',
    narrativeFormat: 'cartoon-story',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '5 Cenas Narrativas (25s)',
    bgmCategory: 'corporate-uplifting',
    tags: ['desenho', 'historia', 'personagens', '2d', 'paralaxe', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 0,
        durationSec: 5,
        act: 'hook',
        title: 'Abertura na Cidade Noturna',
        headline: 'A FÁBRICA DE IA',
        narrationText: 'Era uma vez um criador que levava dias inteiros tentando editar um único vídeo.',
        worldId: 'world-night-city-parallax',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-cartoon-creator', action: 'walk-cycle', expression: 'focused', isSpeaking: true, xPct: 50, yPct: 56, scale: 1.05 },
        ],
        propBindings: [
          { propId: 'obj-laptop-studio', xPct: 78, yPct: 30, scale: 0.52 },
        ],
        animatedTextLayers: [
          {
            id: 's2d-1-topic',
            kind: 'topic',
            badge: 'EP. 01',
            text: 'História Animada IA',
            position: { anchor: 'top', yPct: 12, maxWidthPx: 290, align: 'center' },
            timing: { startSec: 0.15, endSec: 4.8 },
            animation: { enterFx: 'pop-spring', emphasisFx: 'none', exitFx: 'fade-out' },
            sync: { mode: 'fixed' },
            themeId: 'minimal-bar',
            fontSizePx: 12,
          },
        ],
      },
      {
        order: 2,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 5,
        durationSec: 5,
        act: 'demo',
        title: 'Encontro com o Robô IA',
        headline: 'CHEGOU O ROBÔ IA',
        narrationText: 'Até que o Robô Assistente entrou em cena para montar mundos, personagens e legendas na hora.',
        worldId: 'world-cartoon-forest',
        cameraMove: 'tracking-shot',
        characterBindings: [
          { characterId: 'char-cartoon-creator', action: 'wave-hand', expression: 'happy', isSpeaking: false, xPct: 30, yPct: 56, scale: 0.92 },
          { characterId: 'char-robot-ai', action: 'talk-gesture', expression: 'excited', isSpeaking: true, xPct: 70, yPct: 54, scale: 0.95 },
        ],
        propBindings: [
          { propId: 'obj-rocket-orbital', xPct: 50, yPct: 24, scale: 0.55 },
        ],
      },
      {
        order: 3,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 10,
        durationSec: 5,
        act: 'proof',
        title: 'Mentor Apontando o Resultado',
        headline: 'TUDO SINCRONIZADO',
        narrationText: 'Com rigging de 14 juntas e IK, cada personagem aponta, conversa e interage com objetos reais.',
        worldId: 'world-modern-office',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-teacher-mentor', action: 'point-to-target', expression: 'focused', isSpeaking: true, xPct: 36, yPct: 56, scale: 1.0, targetPoint: { x: 52, y: -22 } },
        ],
        propBindings: [
          { propId: 'obj-chart-card', xPct: 72, yPct: 36, scale: 0.68 },
        ],
      },
      {
        order: 4,
        effectId: 'kinetic-hook-text',
        useEffectOverlay: true,
        startSec: 15,
        durationSec: 3.8,
        act: 'climax',
        title: 'Impacto Tipográfico',
        headline: 'HISTÓRIAS EM MINUTOS',
        caption: 'Personagens + Mundos + Legendas IA',
        narrationText: 'Agora qualquer história, desenho ou série ganha vida em minutos com inteligência artificial.',
      },
      {
        order: 5,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 18.8,
        durationSec: 5,
        act: 'cta',
        title: 'Comemoração Final',
        headline: 'CRIE SUA HISTÓRIA',
        narrationText: 'Escolha seu elenco, monte seu mundo e produza sua próxima história animada hoje mesmo!',
        worldId: 'world-studio-editorial',
        cameraMove: 'dolly-in',
        characterBindings: [
          { characterId: 'char-cartoon-creator', action: 'jump-celebrate', expression: 'excited', isSpeaking: true, xPct: 50, yPct: 54, scale: 1.05 },
        ],
        propBindings: [
          { propId: 'obj-megaphone-alert', xPct: 78, yPct: 28, scale: 0.55 },
        ],
      },
    ],
  },

  // 8. DOCUMENTÁRIO 3D CINEMA · MUNDOS 3D THREE.JS + FOGEXP2 + OBJETOS 3D + TIPOGRAFIA EDITORIAL
  {
    id: 'model-doc-3d-ai-cinema',
    schemaVersion: '2.0.0',
    name: 'Documentário Editorial 2D · Por Dentro da Geração de Vídeos com IA',
    tagline: 'Ambientes 2D paralaxe cinematográficos, objetos animados Dual-Color, investigador Noir e legendas Vox',
    description:
      'Modelo documental 100% 2D combinando cenários paralaxe em camadas, objetos editoriais com logo da marca, narrador Noir e legendas Vox para explicar a geração de vídeos com IA.',
    totalDurationSec: 26,
    defaultStyleId: 'cinematic-3d',
    defaultCaptionThemeId: 'vox-editorial',
    aspectRatio: '9:16',
    narrativeFormat: 'documentary',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '5 Cenas Doc 2D (26s)',
    bgmCategory: 'calm-explainer',
    tags: ['documentario', '2d', 'paralaxe', 'cinema', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 0,
        durationSec: 5.2,
        act: 'hook',
        title: 'Prólogo nas Montanhas 3D',
        headline: 'A NOVA ERA DO VÍDEO',
        narrationText: 'Por trás de cada vídeo gerado com inteligência artificial existe um verdadeiro estúdio em código.',
        worldId: 'world-low-poly-mountains',
        cameraMove: 'crane-up',
        propBindings: [
          { propId: 'obj-cinema-camera', xPct: 50, yPct: 44, scale: 0.92 },
        ],
        animatedTextLayers: [
          {
            id: 'doc-1-title',
            kind: 'headline',
            badge: 'DOCUMENTÁRIO · 2026',
            text: 'A NOVA ERA DO VÍDEO',
            position: { anchor: 'top', yPct: 18, maxWidthPx: 310, align: 'center' },
            timing: { startSec: 0.25, endSec: 4.9 },
            animation: { enterFx: 'blur-in', emphasisFx: 'none', exitFx: 'blur-out' },
            sync: { mode: 'fixed' },
            themeId: 'editorial-serif',
            fontSizePx: 22,
          },
        ],
      },
      {
        order: 2,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 5.2,
        durationSec: 5.2,
        act: 'tension',
        title: 'Investigação no Beco Noir',
        headline: 'COMO A IA DIRIGE?',
        narrationText: 'Mas como um algoritmo consegue coordenar câmera, iluminação de três pontos e trilha sonora?',
        worldId: 'world-noir-rain-alley',
        cameraMove: 'dolly-in',
        characterBindings: [
          { characterId: 'char-detective-noir', action: 'think-chin', expression: 'serious', isSpeaking: true, xPct: 50, yPct: 54, scale: 1.02 },
        ],
      },
      {
        order: 3,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 10.4,
        durationSec: 5.2,
        act: 'demo',
        title: 'Laboratório Cyber Grid 3D',
        headline: 'MOTOR PROCEDURAL 3D',
        narrationText: 'Terrenos, neblina exponencial e objetos tridimensionais respondem frame a frame ao mesmo relógio.',
        worldId: 'world-cyber-grid-lab',
        cameraMove: 'orbit',
        propBindings: [
          { propId: 'obj-geometric-totem', xPct: 50, yPct: 44, scale: 0.96 },
        ],
      },
      {
        order: 4,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 15.6,
        durationSec: 5.2,
        act: 'proof',
        title: 'Escala Cósmica',
        headline: 'CURTAS E LONGAS COM IA',
        narrationText: 'De vídeos curtos virais a documentários e longa-metragens inteiros sem perder consistência.',
        worldId: 'world-deep-space-nebula',
        cameraMove: 'orbit',
        propBindings: [
          { propId: 'obj-planet-rings', xPct: 50, yPct: 40, scale: 0.95 },
        ],
      },
      {
        order: 5,
        effectId: 'moody',
        useEffectOverlay: true,
        startSec: 20.8,
        durationSec: 4.2,
        act: 'cta',
        title: 'Encerramento Cinema',
        headline: 'DIRIJA SEU PRÓXIMO FILME',
        caption: 'Visual Studio · Narrativa 2D/3D com IA',
        narrationText: 'O estúdio completo está pronto — agora o diretor é você.',
      },
    ],
  },

  // 9. CURTA-METRAGEM HÍBRIDO · AMBIENTES ULTRA-REALISTAS 2.5D + PERSONAGENS + EFEITOS + LEGENDA CINEMA
  {
    id: 'model-shortfilm-hybrid-ai',
    schemaVersion: '2.0.0',
    name: 'Curta-Metragem Híbrido 2D · O Diretor de IA',
    tagline: 'Une ambientes 2D paralaxe e foto 2.5D, personagens com lip-sync PT-BR, objetos Dual-Color e legendas de cinema',
    description:
      'Estrutura híbrida para curtas e histórias que mistura cenários foto 2.5D e 2D paralaxe, apresentador Dual-Color, efeitos cinematográficos e legendas Cinema sobre Geração de Vídeos com IA.',
    totalDurationSec: 23,
    defaultStyleId: 'nextgen-realistic',
    defaultCaptionThemeId: 'cinema-subtitle',
    aspectRatio: '9:16',
    narrativeFormat: 'short-film',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '5 Cenas Híbridas (23s)',
    bgmCategory: 'calm-explainer',
    tags: ['curta', 'longa', 'ultrarealista', 'hibrido', 'cinema', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 0,
        durationSec: 5.0,
        act: 'hook',
        title: 'Cena 01 · Estúdio Ultra-Realista',
        headline: 'O DIRETOR DE IA',
        narrationText: 'Imagine dirigir um curta-metragem inteiro combinando cenários ultra-realistas e gráficos 3D.',
        worldId: 'world-ultrareal-photo-25d',
        cameraMove: 'dolly-in',
        characterBindings: [
          { characterId: 'char-ultrareal-presenter', action: 'talk-gesture', expression: 'neutral', isSpeaking: true, xPct: 50, yPct: 55, scale: 1.0 },
        ],
      },
      {
        order: 2,
        effectId: 'ig-13-glass-type',
        useEffectOverlay: true,
        startSec: 5.0,
        durationSec: 4.2,
        act: 'tension',
        title: 'Cena 02 · Estética de Cinema',
        headline: 'CINEMA EM CÓDIGO',
        caption: 'Foto real + vidro fosco + áudio sincronizado',
        narrationText: 'Cada transição respeita o ritmo da narração e a paleta exata do seu projeto.',
      },
      {
        order: 3,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 9.2,
        durationSec: 5.0,
        act: 'demo',
        title: 'Cena 03 · Palco Podcast & Voz',
        headline: 'VOZ & LIP-SYNC',
        narrationText: 'O narrador entra em palco com microfone, ondas sonoras e gestos sincronizados com a voz.',
        worldId: 'world-podcast-stage',
        cameraMove: 'static',
        characterBindings: [
          { characterId: 'char-narrator-pro', action: 'present-board', expression: 'happy', isSpeaking: true, xPct: 44, yPct: 55, scale: 1.0 },
        ],
        propBindings: [
          { propId: 'obj-microphone-pro', xPct: 76, yPct: 38, scale: 0.62 },
        ],
      },
      {
        order: 4,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 14.2,
        durationSec: 5.0,
        act: 'proof',
        title: 'Cena 04 · Viagem Espacial 3D',
        headline: 'MUNDOS ILIMITADOS',
        narrationText: 'Em um corte, você sai do estúdio realista para uma nave futurista cruzando o espaço em 3D.',
        worldId: 'world-deep-space-nebula',
        cameraMove: 'orbit',
        characterBindings: [
          { characterId: 'char-astronaut-3d', action: 'wave-hand', expression: 'focused', isSpeaking: false, xPct: 36, yPct: 55, scale: 0.92 },
        ],
        propBindings: [
          { propId: 'obj-spaceship-3d', xPct: 70, yPct: 32, scale: 0.65 },
        ],
      },
      {
        order: 5,
        effectId: 'kinetic-hook-text',
        useEffectOverlay: true,
        startSec: 19.2,
        durationSec: 3.8,
        act: 'cta',
        title: 'Cena 05 · Crédito Final',
        headline: 'PRODUZA SEU CURTA',
        caption: 'Geração de Vídeos com IA · v6.1',
        narrationText: 'Abra este modelo no editor e transforme seu roteiro em um curta-metragem completo.',
      },
    ],
  },

  // 10. EXPLICADOR TIPOGRÁFICO & CÓDIGO · CENAS PURAS DE TEXTO + CODE-BLOCK + CHECKLIST + DEV
  {
    id: 'model-kinetic-code-ai-explainer',
    schemaVersion: '2.0.0',
    name: 'Explicador Código & Tipografia · Pipeline de Vídeos com IA',
    tagline: 'Cenas puras de texto cinético, blocos de código typewriter, checklists e tópicos sincronizados',
    description:
      'Modelo técnico e didático focado nos novos blocos de Texto Animado (headline, code-block, checklist-block, topic e legenda Mono Terminal) demonstrando o pipeline de Geração de Vídeos com IA.',
    totalDurationSec: 23,
    defaultStyleId: 'neon-line',
    defaultCaptionThemeId: 'mono-terminal',
    aspectRatio: '9:16',
    narrativeFormat: 'explainer',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '5 Cenas Tipografia/Código (23s)',
    bgmCategory: 'high-energy',
    tags: ['texto-animado', 'codigo', 'checklist', 'explicador', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'kinetic-hook-text',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 3.8,
        act: 'hook',
        title: 'Gancho Tipográfico',
        headline: 'VÍDEO VIA CÓDIGO',
        caption: 'Tipografia cinética + SFX sincronizado',
        narrationText: 'Você sabia que vídeos inteiros podem ser gerados com precisão cirúrgica via código e IA?',
      },
      {
        order: 2,
        effectId: 'code-typewriter-card',
        useEffectOverlay: false,
        startSec: 3.8,
        durationSec: 5.0,
        act: 'demo',
        title: 'Bloco de Código Animado',
        headline: 'director.ts',
        narrationText: 'Em quatro linhas você cria o mundo 3D, posiciona o personagem e ativa o lip-sync automático.',
        worldId: 'world-cyber-grid-lab',
        cameraMove: 'dolly-in',
        animatedTextLayers: [
          {
            id: 'expl-code-1',
            kind: 'code-block',
            badge: 'director.ts',
            language: 'TypeScript',
            text: "const world = createWorld('3d-procedural');\nconst hero = spawn('robot-ai-assistant');\nhero.play('talk-gesture', { lipSync: true });\nrenderModel(world, { fps: 60 });",
            position: { anchor: 'center', yPct: 44, maxWidthPx: 320, align: 'left' },
            timing: { startSec: 0.15, endSec: 4.85 },
            animation: { enterFx: 'typewriter', emphasisFx: 'line-highlight', exitFx: 'fade-out' },
            sync: { mode: 'sfx-cue', sfxAssetId: 'assets_audio_sfx_typing_mixkit_1392_fast_laptop_typing_ogg' },
            themeId: 'mono-terminal',
            fontSizePx: 11,
          },
        ],
      },
      {
        order: 3,
        effectId: 'topic-cascade-list',
        useEffectOverlay: false,
        startSec: 8.8,
        durationSec: 4.8,
        act: 'proof',
        title: 'Checklist Animado da Cena',
        headline: 'PIPELINE COMPLETO',
        narrationText: 'O motor valida cenário, personagem, legenda karaoke e efeitos sonoros automaticamente.',
        worldId: 'world-studio-editorial',
        cameraMove: 'static',
        animatedTextLayers: [
          {
            id: 'expl-check-1',
            kind: 'checklist-block',
            badge: 'PIPELINE IA v6.1',
            text: 'Pipeline Completo',
            items: [
              { label: 'Mundos 2D/3D & Foto 2.5D', checked: true },
              { label: 'Objetos & Personagens Rigados', checked: true },
              { label: 'Legendas com 10 Temas', checked: true },
              { label: 'Sincronia Voz + SFX Exata', checked: true },
            ],
            position: { anchor: 'center', yPct: 44, maxWidthPx: 316, align: 'left' },
            timing: { startSec: 0.15, endSec: 4.6 },
            animation: { enterFx: 'slide-up', emphasisFx: 'line-highlight', exitFx: 'fade-out', staggerMs: 260 },
            sync: { mode: 'sfx-cue', sfxAssetId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg' },
            themeId: 'mono-terminal',
            fontSizePx: 12,
          },
        ],
      },
      {
        order: 4,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 13.6,
        durationSec: 5.0,
        act: 'climax',
        title: 'Dev + Engrenagens em Ação',
        headline: 'AUTOMAÇÃO TOTAL',
        narrationText: 'Enquanto o motor trabalha nos bastidores, você foca apenas na criatividade da história.',
        worldId: 'world-night-city-parallax',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-cyber-hacker', action: 'sit-typing', expression: 'focused', isSpeaking: false, xPct: 44, yPct: 58, scale: 1.0 },
        ],
        propBindings: [
          { propId: 'obj-gear-system', xPct: 76, yPct: 30, scale: 0.65 },
        ],
      },
      {
        order: 5,
        effectId: 'topic-cascade-list',
        useEffectOverlay: true,
        startSec: 18.6,
        durationSec: 4.8,
        act: 'cta',
        title: '3 Passos para Começar',
        headline: 'COMECE AGORA',
        narrationText: 'Escolha o modelo, personalize com a IA e publique seu próximo vídeo profissional hoje.',
      },
    ],
  },
];

export const BUILTIN_VIDEO_MODELS: VideoModelRecord[] = applyDynamicModelPacing(RAW_BUILTIN_VIDEO_MODELS);
