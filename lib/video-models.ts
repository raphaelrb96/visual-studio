import type { AnimatedTextLayer, CaptionThemeId } from './animated-text';
import type { SyncedWordTiming } from './tts-viseme-sync';
import {
  pickSmartSceneTransition,
  type SceneTransitionId,
} from './studio-2d/motion-transitions';
import type {
  CameraMoveKind,
  CharacterActionKind,
  CharacterBlueprint,
  CharacterExpression,
  EnvironmentBlueprint,
  ObjectMotionPreset,
  ProceduralObjectBlueprint,
} from './procedural-world';

export interface SceneSfxCue {
  offsetSec: number;
  sfxRole: string;
  sfxAssetId?: string;
  label?: string;
  vol?: number;
  maxDurationSec?: number;
}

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
  /** ID do ativo de narração na nuvem (`global_audio_assets/{narrationAssetId}`) */
  narrationAssetId?: string;
  /** URL de streaming da narração pré-gerada na nuvem (`/api/studio/narrations/{assetId}`) */
  narrationAudioUrl?: string;
  /** Caminho no Firebase Storage (`global/model-narrations/<modelId>/s<order>-<hash>.mp3`) */
  narrationStoragePath?: string;
  /** Hash SHA-1 de `narrationVoice|narrationText` para regerar na nuvem apenas cenas alteradas no ADM */
  narrationTextHash?: string;
  /** Duração exata medida do áudio de narração na nuvem que comanda a cena (Narrativa-Primeiro) */
  narrationDurationSec?: number;
  /** Voz neural PT-BR usada na narração na nuvem */
  narrationVoice?: string;
  /** Timestamps palavra-a-palavra + visemas PT-BR salvos no Firestore para Karaoke + Lip-Sync */
  narrationWords?: SyncedWordTiming[];
  /** Fallback garantido de SFX coerentes com o ato/cena caso o efeito não traga cues próprios */
  fallbackSfxCues?: SceneSfxCue[];
  /** Override explícito de SFX definidos pelo ADM na Super Timeline v12.0 */
  customSfxCues?: SceneSfxCue[];
  mediaQuery?: string;
  /** Ambiente 2D Paralaxe da cena (L0) */
  worldId?: string;
  cameraMove?: CameraMoveKind;
  /** Personagens 2D transparentes ancorados fisicamente no chão ou base inferior (L3) */
  characterBindings?: SceneCharacterBinding[];
  /** Objetos 2D transparentes em proporção 1:1 (L2) */
  propBindings?: ScenePropBinding[];
  /** Camadas de Texto Animado sobre Palco Virtual Proporcional (L4) */
  animatedTextLayers?: AnimatedTextLayer[];
  /** Se false e worldId existir, renderiza cena 2D narrativa sem sobrepor EffectStageFrame */
  useEffectOverlay?: boolean;
  /** Transição cinematográfica de entrada da cena (v12.0) */
  transitionIn?: SceneTransitionId;
  /** Duração da transição em segundos (0.35s–0.70s) */
  transitionDurationSec?: number;
  /** Palavra de destaque para transição `track-matte-zoom` */
  transitionAccentWord?: string;
}

export function resolveModelSceneMediaQuery(scene: VideoModelScene): string {
  return (scene.mediaQuery || '').trim();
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
  aspectRatio?: VideoAspectRatio;
  narrativeFormat?: VideoNarrativeFormat;
  defaultCaptionThemeId?: CaptionThemeId;
  cast?: CharacterBlueprint[];
  worlds?: EnvironmentBlueprint[];
  props?: ProceduralObjectBlueprint[];
}

export const EFFECT_NATURAL_DURATION: Record<string, number> = {
  'reject-stamp': 3.2,
  'ig-08-zoom-through-cut': 3.2,
  'split-headline': 3.4,
  'tape-label': 3.4,
  'ig-07-headline-wall': 3.6,
  'swipe': 3.6,
  'tap': 3.4,
  'led-sign': 3.6,
  'cover-star': 3.8,
  'ig-03-frame-break': 3.8,
  'ig-04-digital-zoom': 3.8,
  'ig-12-doodle-boil': 3.8,
  'ig-15-follow-cta-pill': 3.8,
  'locked-on': 3.8,
  'huge-strike': 3.8,
  'spotlight': 4.0,
  'ig-11-paper-cut': 4.2,
  'backdrop-word': 4.2,
  'rabbit-hole': 4.2,
  'phone-fan': 4.2,
  'glass-widgets': 4.2,
  'moody': 4.4,
  'ig-13-glass-type': 4.4,
  'comment-box': 4.4,
  'lineup': 4.4,
  'ig-14-number-cards-flip': 4.4,
  'metric-ring-burst': 4.4,
  'countdown-urgency': 4.4,
  'ig-05-phone-mockup': 4.6,
  'map-route-pin': 4.6,
  'orbit': 5.2,
  'todo': 5.2,
  'place-in-grid': 5.2,
  'ig-01-orbit': 5.4,
  'ig-10-pull-back-reveal': 5.4,
  'daily-30min-routine-dial': 5.4,
  'pix-split-flow-pipeline': 5.4,
  'six-channel-radar-hub': 5.4,
  'growth-chart-confetti': 5.4,
  'search-bar-typing': 5.4,
  'ig-06-checklist': 5.6,
  'ig-09-chart-grow': 5.6,
  'live-notification-stack': 5.6,
  'chat-bubble-dialogue': 5.6,
  'ig-02-ui-world': 5.8,
  'kinetic-hook-text': 4.0,
  'code-typewriter-card': 5.2,
  'topic-cascade-list': 5.0,
  'stage-2d-character-story': 5.0,
  'stage-3d-world-camera': 5.2,
};

function makeTopHeadline(
  id: string,
  badge: string,
  text: string,
  endSec: number,
  themeId: CaptionThemeId = 'vox-editorial'
): AnimatedTextLayer {
  return {
    id,
    kind: 'headline',
    badge,
    text,
    position: { anchor: 'top', yPct: 11, maxWidthPx: 300, align: 'center' },
    timing: { startSec: 0.1, endSec: Math.max(1.4, endSec - 0.15) },
    animation: { enterFx: 'slide-up', emphasisFx: 'none', exitFx: 'fade-out' },
    sync: { mode: 'fixed' },
    themeId,
    fontSizePx: 16,
  };
}

export function buildGuaranteedSceneSfxCues(sc: VideoModelScene, dur: number): SceneSfxCue[] {
  const mid = Number(Math.min(Math.max(0.65, dur * 0.42), Math.max(0.8, dur - 0.9)).toFixed(2));
  const late = Number(Math.min(Math.max(1.25, dur * 0.72), Math.max(1.3, dur - 0.55)).toFixed(2));

  if (sc.effectId === 'code-typewriter-card') {
    return [
      { offsetSec: 0.12, sfxRole: 'whoosh', label: 'Entrada Terminal', vol: 0.32, maxDurationSec: 0.45 },
      { offsetSec: 0.45, sfxRole: 'typing', label: 'Digitação Código', vol: 0.34, maxDurationSec: 1.45 },
      { offsetSec: late, sfxRole: 'confirm', label: 'Compilação OK', vol: 0.38, maxDurationSec: 0.55 },
    ];
  }
  if (sc.effectId === 'topic-cascade-list' || sc.effectId === 'ig-06-checklist' || sc.effectId === 'todo') {
    return [
      { offsetSec: 0.14, sfxRole: 'paper', label: 'Entrada Lista', vol: 0.32, maxDurationSec: 0.42 },
      { offsetSec: mid, sfxRole: 'pop', label: 'Item Destaque', vol: 0.34, maxDurationSec: 0.38 },
      { offsetSec: late, sfxRole: 'confirm', label: 'Checklist OK', vol: 0.38, maxDurationSec: 0.55 },
    ];
  }

  switch (sc.act) {
    case 'hook':
      return [
        { offsetSec: 0.12, sfxRole: 'whoosh', label: 'Abertura Dinâmica', vol: 0.34, maxDurationSec: 0.45 },
        { offsetSec: mid, sfxRole: 'impact', label: 'Impacto do Gancho', vol: 0.38, maxDurationSec: 0.55 },
      ];
    case 'tension':
      return [
        { offsetSec: 0.14, sfxRole: 'whoosh', label: 'Corte de Tensão', vol: 0.32, maxDurationSec: 0.45 },
        { offsetSec: mid, sfxRole: 'pop', label: 'Ênfase Visual', vol: 0.32, maxDurationSec: 0.36 },
      ];
    case 'proof':
      return [
        { offsetSec: 0.14, sfxRole: 'whoosh', label: 'Entrada Prova', vol: 0.30, maxDurationSec: 0.42 },
        { offsetSec: mid, sfxRole: 'confirm', label: 'Indicador Confirmado', vol: 0.36, maxDurationSec: 0.50 },
      ];
    case 'climax':
      return [
        { offsetSec: 0.14, sfxRole: 'whoosh', label: 'Transição Clímax', vol: 0.34, maxDurationSec: 0.45 },
        { offsetSec: mid, sfxRole: 'impact', label: 'Destaque Principal', vol: 0.38, maxDurationSec: 0.55 },
        { offsetSec: late, sfxRole: 'confirm', label: 'Fechamento de Impacto', vol: 0.34, maxDurationSec: 0.48 },
      ];
    case 'cta':
      return [
        { offsetSec: 0.14, sfxRole: 'whoosh', label: 'Entrada CTA', vol: 0.32, maxDurationSec: 0.42 },
        { offsetSec: mid, sfxRole: 'confirm', label: 'Chamada Final', vol: 0.40, maxDurationSec: 0.55 },
      ];
    case 'demo':
    default:
      return [
        { offsetSec: 0.14, sfxRole: 'whoosh', label: 'Entrada Cena', vol: 0.30, maxDurationSec: 0.42 },
        { offsetSec: mid, sfxRole: 'pop', label: 'Interação UI', vol: 0.34, maxDurationSec: 0.38 },
      ];
  }
}

/**
 * Resolve os SFX de uma cena garantindo 100% de cobertura sonora:
 * usa os `sfxCues` do efeito quando disponíveis, ou o fallback coerente da cena (adaptado à duração da narrativa).
 */
export function resolveSceneSfxCues(
  scene: VideoModelScene,
  effect?: { audio?: { sfxCues?: SceneSfxCue[] } } | null
): SceneSfxCue[] {
  const dur = Math.max(1.5, scene.durationSec || 4.5);
  const raw =
    effect?.audio?.sfxCues && effect.audio.sfxCues.length > 0
      ? effect.audio.sfxCues
      : scene.fallbackSfxCues && scene.fallbackSfxCues.length > 0
        ? scene.fallbackSfxCues
        : buildGuaranteedSceneSfxCues(scene, dur);

  return raw
    .filter((c) => typeof c.offsetSec === 'number' && c.offsetSec >= 0)
    .map((c) => ({
      ...c,
      offsetSec: Number(Math.min(Math.max(0.05, c.offsetSec), Math.max(0.2, dur - 0.25)).toFixed(3)),
    }));
}

/**
 * Arquitetura NARRATIVA-PRIMEIRO 100% NUVEM (v11.9):
 * A duração real da narração (vinda do Firestore/Storage em `sc.narrationDurationSec`, ou estimada pela contagem
 * de palavras no seed inicial) comanda `scene.durationSec`, `startSec`, textos animados, efeitos e janelas de SFX.
 */
function applyNarrationFirstPacing(rawModels: VideoModelRecord[]): VideoModelRecord[] {
  return rawModels.map((m) => {
    let cursor = 0;
    let prevTransition: SceneTransitionId | null = null;
    let prevAct: string | undefined;
    const scenes = m.scenes.map((sc, scIdx) => {
      const wordsCount = String(sc.narrationText || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      const estimatedSpeechDur = wordsCount > 0 ? Number((wordsCount / 2.55 + 0.55).toFixed(2)) : 0;
      const narrationDur = sc.narrationDurationSec || estimatedSpeechDur;
      const baseDur = narrationDur
        ? Number(Math.max(narrationDur + 0.45, 2.8).toFixed(2))
        : Number((EFFECT_NATURAL_DURATION[sc.effectId] || sc.durationSec || 4.2).toFixed(2));
      const startSec = Number(cursor.toFixed(2));
      cursor += baseDur;

      const syncedTextLayers = sc.animatedTextLayers?.map((layer) => ({
        ...layer,
        timing: {
          ...layer.timing,
          startSec: Math.min(layer.timing.startSec, Math.max(0, baseDur - 0.8)),
          endSec: Number(Math.max(1.2, baseDur - 0.14).toFixed(2)),
        },
      }));

      const smartTr = pickSmartSceneTransition({
        sceneIndex: scIdx,
        act: sc.act,
        prevAct,
        narrativeFormat: m.narrativeFormat,
        explicitTransition: sc.transitionIn,
        prevTransition,
      });
      prevTransition = smartTr.id;
      prevAct = sc.act;

      const nextScene: VideoModelScene = {
        ...sc,
        startSec,
        durationSec: baseDur,
        transitionIn: smartTr.id,
        transitionDurationSec: sc.transitionDurationSec ?? smartTr.durationSec,
        animatedTextLayers: syncedTextLayers,
      };
      nextScene.fallbackSfxCues = buildGuaranteedSceneSfxCues(nextScene, baseDur);
      return nextScene;
    });
    const durs = scenes.map((s) => s.durationSec);
    const minD = Math.min(...durs).toFixed(1);
    const maxD = Math.max(...durs).toFixed(1);
    const totalSec = Number(cursor.toFixed(1));
    return {
      ...m,
      totalDurationSec: Math.round(totalSec),
      pacingLabel: `${scenes.length} Cenas · Narrativa (${minD}s–${maxD}s)`,
      scenes,
    };
  });
}

/**
 * 10 Modelos Oficiais v11.5 — Direção de Arte Coesa, Zero Sobreposição & Personagens Ancorados:
 * - Modelos 1–6 e 10: 100% Motion Graphics & Tipografia Cinética de alta retenção (zero avatares flutuando);
 * - Modelos 7–9: Encenação 2D limpa com personagens ancorados no piso (full-body) ou base inferior (busto) e zero props soltos no céu;
 * - Toda a composição roda dentro de `VirtualStageCanvas` com escala 100% proporcional ao redimensionar a timeline.
 */
const RAW_BUILTIN_VIDEO_MODELS: VideoModelRecord[] = [
  // 1. SPRINT VIRAL (~26s · 6 cenas puras de motion graphics)
  {
    id: 'model-30s-ai-hook-sprint',
    schemaVersion: '2.0.0',
    name: 'Sprint Viral · Vídeos com IA em 1 Clique',
    tagline: 'Ritmo acelerado 100% motion graphics com marca prioritária e narração PT-BR direta',
    description:
      'Estrutura enxuta de alto impacto para Reels e Shorts: abre com gancho direto, demonstra o motor de motion design da plataforma e fecha com CTA claro — zero sobreposição.',
    totalDurationSec: 26,
    defaultStyleId: 'neon-line',
    defaultCaptionThemeId: 'hormozi-pop',
    aspectRatio: '9:16',
    narrativeFormat: 'viral-short',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '6 Cenas Dinâmicas',
    bgmCategory: 'high-energy',
    tags: ['curto', 'viral', 'motion-design', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'cover-star',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 3.8,
        act: 'hook',
        title: 'Gancho Direto',
        headline: 'VÍDEO COM IA',
        caption: 'Do roteiro ao render em minutos',
        narrationText: 'Chega de gastar horas editando cada quadro manualmente no seu computador.',
      },
      {
        order: 2,
        effectId: 'split-headline',
        useEffectOverlay: true,
        startSec: 3.8,
        durationSec: 3.4,
        act: 'tension',
        title: 'Quebra de Padrão',
        headline: 'ZERO EDIÇÃO',
        caption: 'Motion design programático',
        narrationText: 'Nossa plataforma transforma a sua ideia em cenas animadas com precisão de estúdio.',
      },
      {
        order: 3,
        effectId: 'metric-ring-burst',
        useEffectOverlay: true,
        startSec: 7.2,
        durationSec: 4.4,
        act: 'demo',
        title: 'Motor em Tempo Real',
        headline: '33 ESTILOS',
        caption: 'Sua marca sempre em destaque',
        narrationText: 'Escolha o estilo visual enquanto a cor da sua marca comanda o contraste em cada quadro.',
      },
      {
        order: 4,
        effectId: 'ig-06-checklist',
        useEffectOverlay: true,
        startSec: 11.6,
        durationSec: 5.6,
        act: 'proof',
        title: 'Checklist Automático',
        headline: 'TUDO SINCRONIZADO',
        caption: 'Voz neural + SFX em camadas',
        narrationText: 'Narração em português, legendas sincronizadas e efeitos sonoros se encaixam na timeline.',
      },
      {
        order: 5,
        effectId: 'growth-chart-confetti',
        useEffectOverlay: true,
        startSec: 17.2,
        durationSec: 5.4,
        act: 'climax',
        title: 'Escala de Conteúdo',
        headline: 'ESCALA DIÁRIA',
        caption: 'Vertical, horizontal ou quadrado',
        narrationText: 'Exporte em nove por dezesseis, dezesseis por nove ou quadrado pronto para publicar.',
      },
      {
        order: 6,
        effectId: 'ig-15-follow-cta-pill',
        useEffectOverlay: true,
        startSec: 22.6,
        durationSec: 3.8,
        act: 'cta',
        title: 'Chamada Final',
        headline: '@visualstudio',
        caption: 'Crie seu vídeo com IA hoje',
        narrationText: 'Escolha seu modelo agora e gere seu próximo vídeo profissional com inteligência artificial.',
      },
    ],
  },

  // 2. PRODUCT DEMO (~36s · 8 cenas puras de UI, motion e prova visual)
  {
    id: 'model-45s-ai-product-demo',
    schemaVersion: '2.0.0',
    name: 'Product Demo · Motion Design & Identidade',
    tagline: 'Demonstração limpa de produto com UI animada, widgets, celular e prova social',
    description:
      'Mostra passo a passo como a plataforma aplica a paleta da marca, anima interfaces e entrega vídeos de alta retenção com legibilidade perfeita em qualquer formato.',
    totalDurationSec: 36,
    defaultStyleId: 'cinematic-3d',
    defaultCaptionThemeId: 'vox-editorial',
    aspectRatio: '9:16',
    narrativeFormat: 'explainer',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '8 Cenas Dinâmicas',
    bgmCategory: 'tech-clean',
    tags: ['demo', 'produto', 'motion-design', 'marca'],
    scenes: [
      {
        order: 1,
        effectId: 'ig-07-headline-wall',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 3.6,
        act: 'hook',
        title: 'Abertura Impactante',
        headline: 'ESTÚDIO NO BROWSER',
        caption: 'Motion design automatizado',
        narrationText: 'Imagine ter um estúdio completo de motion design rodando direto no seu navegador.',
      },
      {
        order: 2,
        effectId: 'reject-stamp',
        useEffectOverlay: true,
        startSec: 3.6,
        durationSec: 3.2,
        act: 'tension',
        title: 'Fim do Retrabalho',
        headline: 'SEM RETRABALHO',
        caption: 'Layouts que se ajustam sozinhos',
        narrationText: 'Esqueça templates travados onde qualquer alteração de texto quebra o layout inteiro.',
      },
      {
        order: 3,
        effectId: 'ig-02-ui-world',
        useEffectOverlay: true,
        startSec: 6.8,
        durationSec: 5.8,
        act: 'demo',
        title: 'Prompt Para Cenas',
        headline: 'ROTEIRO EM CENA',
        caption: 'Briefing vira timeline pronta',
        narrationText: 'Você escreve sua ideia e a plataforma monta toda a sequência de cenas automaticamente.',
      },
      {
        order: 4,
        effectId: 'glass-widgets',
        useEffectOverlay: true,
        startSec: 12.6,
        durationSec: 4.2,
        act: 'demo',
        title: 'Widgets de Marca',
        headline: 'CONTRASTE LIMPO',
        caption: 'Cores da marca + neutros',
        narrationText: 'A cor da sua marca guia os destaques enquanto o texto mantém contraste oposto sempre legível.',
      },
      {
        order: 5,
        effectId: 'ig-05-phone-mockup',
        useEffectOverlay: true,
        startSec: 16.8,
        durationSec: 4.6,
        act: 'demo',
        title: 'Prévia Multi-Formato',
        headline: '9:16 · 16:9 · 1:1',
        caption: 'Escala proporcional perfeita',
        narrationText: 'Alterne entre vertical, horizontal e quadrado com fontes e elementos sempre proporcionais.',
      },
      {
        order: 6,
        effectId: 'six-channel-radar-hub',
        useEffectOverlay: true,
        startSec: 21.4,
        durationSec: 5.4,
        act: 'proof',
        title: 'Distribuição Integrada',
        headline: '6 CANAIS',
        caption: 'Reels, Shorts, TikTok e YouTube',
        narrationText: 'Com um único roteiro você abastece todos os seus canais com consistência visual impecável.',
      },
      {
        order: 7,
        effectId: 'live-notification-stack',
        useEffectOverlay: true,
        startSec: 26.8,
        durationSec: 5.6,
        act: 'climax',
        title: 'Resultados em Tempo Real',
        headline: 'ALTA RETENÇÃO',
        caption: 'Ritmo visual + sound design',
        narrationText: 'A combinação de movimento fluido, legendas karaoke e áudio tátil segura a atenção até o fim.',
      },
      {
        order: 8,
        effectId: 'ig-15-follow-cta-pill',
        useEffectOverlay: true,
        startSec: 32.4,
        durationSec: 3.8,
        act: 'cta',
        title: 'Teste Agora',
        headline: '@visualstudio',
        caption: 'Personalize este modelo agora',
        narrationText: 'Abra este modelo no editor, insira sua mensagem e publique seu vídeo em minutos.',
      },
    ],
  },

  // 3. EXPLICADOR COMPLETO (~51s · 10 cenas puras de motion editorial)
  {
    id: 'model-60s-ai-video-explainer',
    schemaVersion: '2.0.0',
    name: 'Explicador Completo · Como a IA Cria Motion Design',
    tagline: 'Narrativa educacional limpa em 10 cenas combinando tipografia, UI, dados e gráficos',
    description:
      'Explicador estruturado em cinco atos sobre como funciona nossa engine de geração de vídeos com IA: roteiro, estilos, efeitos modulares, voz neural e super timeline.',
    totalDurationSec: 51,
    defaultStyleId: 'paper-cutout',
    defaultCaptionThemeId: 'vox-editorial',
    aspectRatio: '9:16',
    narrativeFormat: 'explainer',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '10 Cenas Dinâmicas',
    bgmCategory: 'editorial-uplift',
    tags: ['explicador', 'educacional', 'motion-design', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'backdrop-word',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 4.2,
        act: 'hook',
        title: 'A Nova Era do Vídeo',
        headline: 'MOTION EM CÓDIGO',
        caption: 'Precisão vetorial em 60 FPS',
        narrationText: 'Por que os vídeos mais envolventes da internet agora estão nascendo direto do código?',
      },
      {
        order: 2,
        effectId: 'huge-strike',
        useEffectOverlay: true,
        startSec: 4.2,
        durationSec: 3.8,
        act: 'tension',
        title: 'O Gargalo Tradicional',
        headline: 'SEM KEYFRAMES',
        caption: 'Chega de edição manual lenta',
        narrationText: 'Na edição comum você perde dias ajustando quadros, fontes e cortes para um único minuto.',
      },
      {
        order: 3,
        effectId: 'ig-11-paper-cut',
        useEffectOverlay: true,
        startSec: 8.0,
        durationSec: 4.2,
        act: 'demo',
        title: 'Passo 1 · Estilo Visual',
        headline: 'ESTÉTICA ÚNICA',
        caption: 'Traço, fonte, borda e textura',
        narrationText: 'Primeiro você escolhe o estilo visual que unifica fontes, bordas e acabamento de toda a peça.',
      },
      {
        order: 4,
        effectId: 'ig-02-ui-world',
        useEffectOverlay: true,
        startSec: 12.2,
        durationSec: 5.8,
        act: 'demo',
        title: 'Passo 2 · Efeitos Atômicos',
        headline: 'BLOCOS MODULARES',
        caption: 'Cards, métricas e UI animada',
        narrationText: 'Cada cena recebe efeitos modulares já calibrados com a paleta da sua marca ativa.',
      },
      {
        order: 5,
        effectId: 'ig-01-orbit',
        useEffectOverlay: true,
        startSec: 18.0,
        durationSec: 5.4,
        act: 'demo',
        title: 'Passo 3 · Biblioteca Unificada',
        headline: 'ECOSSISTEMA',
        caption: 'Efeitos, textos e sons juntos',
        narrationText: 'Na biblioteca de mídia todas as peças se conectam de forma coerente sem quebrar o layout.',
      },
      {
        order: 6,
        effectId: 'ig-09-chart-grow',
        useEffectOverlay: true,
        startSec: 23.4,
        durationSec: 5.6,
        act: 'proof',
        title: 'Dados Que Convencem',
        headline: 'GRÁFICOS VIVOS',
        caption: 'Visualização clara de crescimento',
        narrationText: 'Gráficos e indicadores sobem no tempo exato da fala para transformar números em impacto.',
      },
      {
        order: 7,
        effectId: 'daily-30min-routine-dial',
        useEffectOverlay: true,
        startSec: 29.0,
        durationSec: 5.4,
        act: 'proof',
        title: 'Velocidade de Produção',
        headline: 'EM MINUTOS',
        caption: 'Produção contínua sem travas',
        narrationText: 'O que antes exigia uma equipe inteira agora sai do zero em poucos minutos de configuração.',
      },
      {
        order: 8,
        effectId: 'ig-14-number-cards-flip',
        useEffectOverlay: true,
        startSec: 34.4,
        durationSec: 4.4,
        act: 'proof',
        title: 'Trilhas Separadas',
        headline: 'VOZ + SFX',
        caption: 'Narração, impacto e interface',
        narrationText: 'Na super timeline, voz, impactos e sons de interface rodam em faixas independentes.',
      },
      {
        order: 9,
        effectId: 'ig-10-pull-back-reveal',
        useEffectOverlay: true,
        startSec: 38.8,
        durationSec: 5.4,
        act: 'climax',
        title: 'Visão Geral do Projeto',
        headline: 'CONTROLE TOTAL',
        caption: 'Ajuste texto, ritmo e formato',
        narrationText: 'Você acompanha toda a composição em tela cheia e ajusta cada detalhe antes de renderizar.',
      },
      {
        order: 10,
        effectId: 'ig-15-follow-cta-pill',
        useEffectOverlay: true,
        startSec: 44.2,
        durationSec: 3.8,
        act: 'cta',
        title: 'Comece Sua Produção',
        headline: '@visualstudio',
        caption: 'Abra no Editor NLE agora',
        narrationText: 'Selecione este modelo, personalize com a sua marca e gere seu primeiro vídeo hoje mesmo.',
      },
    ],
  },

  // 4. STORYTELLING EDITORIAL (~37s · 9 cenas puras cinematográficas de tipografia e motion)
  {
    id: 'model-60s-ai-video-storytelling',
    schemaVersion: '2.0.0',
    name: 'Storytelling Editorial · Da Ideia ao Vídeo Pronto',
    tagline: 'Narrativa envolvente estilo documentário moderno com ritmo editorial limpo',
    description:
      'Conta a jornada real de um criador que sai do bloqueio criativo para uma linha de produção automatizada de vídeos com IA, usando efeitos cinematográficos e legendas de cinema.',
    totalDurationSec: 37,
    defaultStyleId: 'cinematic-3d',
    defaultCaptionThemeId: 'cinema-subtitle',
    aspectRatio: '9:16',
    narrativeFormat: 'short-film',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '9 Cenas Dinâmicas',
    bgmCategory: 'cinematic-story',
    tags: ['storytelling', 'editorial', 'narrativa', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'moody',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 4.4,
        act: 'hook',
        title: 'O Silêncio Antes da Criação',
        headline: 'A IDEIA EXISTE',
        caption: 'Falta dar movimento a ela',
        narrationText: 'Toda grande marca tem histórias incríveis guardadas que nunca chegam às telas.',
      },
      {
        order: 2,
        effectId: 'tape-label',
        useEffectOverlay: true,
        startSec: 4.4,
        durationSec: 3.4,
        act: 'tension',
        title: 'O Peso da Produção',
        headline: 'ZERO ATRITO',
        caption: 'Sem softwares complicados',
        narrationText: 'Gravar, iluminar, animar legendas e mixar trilhas sempre pareceu caro e demorado demais.',
      },
      {
        order: 3,
        effectId: 'spotlight',
        useEffectOverlay: true,
        startSec: 7.8,
        durationSec: 4.0,
        act: 'demo',
        title: 'Foco na Mensagem',
        headline: 'CLAREZA VISUAL',
        caption: 'Uma ideia forte por cena',
        narrationText: 'Cada cena destaca uma mensagem por vez, com leitura rápida e contraste pensado para o celular.',
      },
      {
        order: 4,
        effectId: 'ig-13-glass-type',
        useEffectOverlay: true,
        startSec: 11.8,
        durationSec: 4.4,
        act: 'demo',
        title: 'Tipografia Viva',
        headline: 'VOZ EM MOVIMENTO',
        caption: 'Sincronia exata palavra a palavra',
        narrationText: 'As palavras ganham vida junto com a narração, mantendo o espectador preso do início ao fim.',
      },
      {
        order: 5,
        effectId: 'ig-03-frame-break',
        useEffectOverlay: true,
        startSec: 16.2,
        durationSec: 3.8,
        act: 'demo',
        title: 'Profundidade Editorial',
        headline: 'DESTAQUE REAL',
        caption: 'Assinatura visual da sua marca',
        narrationText: 'Seja qual for o estilo escolhido, a paleta da sua marca garante assinatura visual única.',
      },
      {
        order: 6,
        effectId: 'map-route-pin',
        useEffectOverlay: true,
        startSec: 20.0,
        durationSec: 4.6,
        act: 'proof',
        title: 'Jornada Mapeada',
        headline: 'RITMO CONTÍNUO',
        caption: 'Transições orgânicas entre atos',
        narrationText: 'Cada corte conduz a narrativa para o próximo ponto sem quebrar o ritmo emocional do vídeo.',
      },
      {
        order: 7,
        effectId: 'ig-04-digital-zoom',
        useEffectOverlay: true,
        startSec: 24.6,
        durationSec: 3.8,
        act: 'climax',
        title: 'Detalhe Que Encanta',
        headline: 'ACABAMENTO PRO',
        caption: 'Qualidade de agência em minutos',
        narrationText: 'O resultado final entrega acabamento de agência com a velocidade que a internet exige.',
      },
      {
        order: 8,
        effectId: 'phone-fan',
        useEffectOverlay: true,
        startSec: 28.4,
        durationSec: 4.2,
        act: 'climax',
        title: 'Pronto Para Escalar',
        headline: 'MULTIPLATAFORMA',
        caption: 'Uma história, todos os formatos',
        narrationText: 'Publique sua narrativa em todos os formatos e transforme ideias simples em autoridade.',
      },
      {
        order: 9,
        effectId: 'ig-15-follow-cta-pill',
        useEffectOverlay: true,
        startSec: 32.6,
        durationSec: 3.8,
        act: 'cta',
        title: 'Sua Vez de Contar',
        headline: '@visualstudio',
        caption: 'Crie seu vídeo agora',
        narrationText: 'Traga sua história para o estúdio e deixe a inteligência artificial dar movimento a cada cena.',
      },
    ],
  },

  // 5. TUTORIAL PASSO A PASSO (~47s · 10 cenas puras de UI, busca, chat, lista e fluxo)
  {
    id: 'model-75s-ai-arcade-tutorial',
    schemaVersion: '2.0.0',
    name: 'Tutorial Passo a Passo · Produzindo Vídeos com IA',
    tagline: 'Formato didático super limpo com busca, toque, chat, checklist e pipeline visual',
    description:
      'Estrutura passo a passo ideal para tutoriais e demonstrações guiadas dentro da plataforma usando cards, listas, diálogos e fluxo de pipeline sem elementos flutuando.',
    totalDurationSec: 47,
    defaultStyleId: 'arcade-tutorial',
    defaultCaptionThemeId: 'hormozi-pop',
    aspectRatio: '9:16',
    narrativeFormat: 'explainer',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '10 Cenas Dinâmicas',
    bgmCategory: 'upbeat-synth',
    tags: ['tutorial', 'didatico', 'passo-a-passo', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'led-sign',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 3.6,
        act: 'hook',
        title: 'Abertura Tutorial',
        headline: 'GUIA RÁPIDO IA',
        caption: 'Cinco passos para vídeos incríveis',
        narrationText: 'Aprenda em menos de um minuto como montar um vídeo profissional usando nossa plataforma.',
      },
      {
        order: 2,
        effectId: 'search-bar-typing',
        useEffectOverlay: true,
        startSec: 3.6,
        durationSec: 5.4,
        act: 'demo',
        title: 'Etapa 1 · Defina o Tema',
        headline: 'DIGITE A IDEIA',
        caption: 'A IA estrutura todo o roteiro',
        narrationText: 'Comece escrevendo o assunto do vídeo; o planejador organiza o roteiro cena por cena.',
      },
      {
        order: 3,
        effectId: 'tap',
        useEffectOverlay: true,
        startSec: 9.0,
        durationSec: 3.4,
        act: 'demo',
        title: 'Etapa 2 · Selecione a Marca',
        headline: 'PALETA ATIVA',
        caption: 'Cores aplicadas em tempo real',
        narrationText: 'No topo da tela, selecione sua marca para aplicar automaticamente toda a identidade visual.',
      },
      {
        order: 4,
        effectId: 'ig-01-orbit',
        useEffectOverlay: true,
        startSec: 12.4,
        durationSec: 5.4,
        act: 'demo',
        title: 'Etapa 3 · Combine Efeitos',
        headline: 'BIBLIOTECA',
        caption: 'Efeitos, textos e trilhas',
        narrationText: 'Na biblioteca de mídia você combina efeitos, textos animados e estilos com um clique.',
      },
      {
        order: 5,
        effectId: 'chat-bubble-dialogue',
        useEffectOverlay: true,
        startSec: 17.8,
        durationSec: 5.6,
        act: 'demo',
        title: 'Etapa 4 · Ajuste o Roteiro',
        headline: 'EDIÇÃO RÁPIDA',
        caption: 'Personalize qualquer variável',
        narrationText: 'Quer mudar um texto, trocar a legenda ou ajustar o ritmo? Edite em segundos sem complicação.',
      },
      {
        order: 6,
        effectId: 'todo',
        useEffectOverlay: true,
        startSec: 23.4,
        durationSec: 5.2,
        act: 'proof',
        title: 'Revisão Automática',
        headline: 'QUALIDADE OK',
        caption: 'Contraste e sincronia validados',
        narrationText: 'A plataforma valida contraste, enquadramento, voz e trilhas sonoras antes da exportação.',
      },
      {
        order: 7,
        effectId: 'locked-on',
        useEffectOverlay: true,
        startSec: 28.6,
        durationSec: 3.8,
        act: 'proof',
        title: 'Foco em Retenção',
        headline: 'TIMING EXATO',
        caption: 'Cada corte no segundo certo',
        narrationText: 'Cada transição entra sincronizada com a fala para manter a retenção lá no alto.',
      },
      {
        order: 8,
        effectId: 'pix-split-flow-pipeline',
        useEffectOverlay: true,
        startSec: 32.4,
        durationSec: 5.4,
        act: 'climax',
        title: 'Pipeline Determinístico',
        headline: 'RENDER FIEL',
        caption: 'Prévia idêntica ao MP4 final',
        narrationText: 'O que você vê na prévia em tela cheia é exatamente o vídeo final renderizado em alta definição.',
      },
      {
        order: 9,
        effectId: 'countdown-urgency',
        useEffectOverlay: true,
        startSec: 37.8,
        durationSec: 4.4,
        act: 'climax',
        title: 'Pronto em Segundos',
        headline: 'NO AR AGORA',
        caption: 'Ganhe horas toda semana',
        narrationText: 'Em poucos instantes seu vídeo está pronto para ir ao ar com qualidade profissional.',
      },
      {
        order: 10,
        effectId: 'ig-15-follow-cta-pill',
        useEffectOverlay: true,
        startSec: 42.2,
        durationSec: 3.8,
        act: 'cta',
        title: 'Aplique Agora',
        headline: '@visualstudio',
        caption: 'Abra no Editor NLE',
        narrationText: 'Clique para abrir este modelo e monte agora mesmo o seu próximo vídeo com IA.',
      },
    ],
  },

  // 6. MASTERCLASS COMPLETA (~50s · 11 cenas puras de autoridade motion graphics)
  {
    id: 'model-90s-ai-masterclass',
    schemaVersion: '2.0.0',
    name: 'Masterclass Completa · Ecossistema de Vídeo com IA',
    tagline: 'Apresentação completa de autoridade para lançamentos, VSLs curtas e canais educativos',
    description:
      'Modelo completo de 11 cenas puras de motion graphics combinando grades, gráficos, prova social, comentários, órbita de camadas e roteiro de autoridade sobre produção audiovisual com IA.',
    totalDurationSec: 50,
    defaultStyleId: 'cinematic-3d',
    defaultCaptionThemeId: 'vox-editorial',
    aspectRatio: '9:16',
    narrativeFormat: 'explainer',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '11 Cenas Dinâmicas',
    bgmCategory: 'corporate-inspiring',
    tags: ['longo', 'masterclass', 'autoridade', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'cover-star',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 3.8,
        act: 'hook',
        title: 'Tese Principal',
        headline: 'VÍDEO EM ESCALA',
        caption: 'O novo padrão audiovisual',
        narrationText: 'Marcas que dominam o vídeo hoje não trabalham mais duro, trabalham com arquitetura inteligente.',
      },
      {
        order: 2,
        effectId: 'lineup',
        useEffectOverlay: true,
        startSec: 3.8,
        durationSec: 4.4,
        act: 'tension',
        title: 'Os Quatro Pilares',
        headline: 'QUATRO PILARES',
        caption: 'Estilo, texto, som e ritmo',
        narrationText: 'Um vídeo memorável une roteiro afiado, identidade consistente, animação limpa e som preciso.',
      },
      {
        order: 3,
        effectId: 'place-in-grid',
        useEffectOverlay: true,
        startSec: 8.2,
        durationSec: 5.2,
        act: 'demo',
        title: 'Biblioteca Modular',
        headline: 'PEÇAS UNIDAS',
        caption: 'Zero desalinhamento entre cenas',
        narrationText: 'Cada efeito visual, legenda e bloco segue regras fixas de espaço para nunca sobrepor nada.',
      },
      {
        order: 4,
        effectId: 'ig-03-frame-break',
        useEffectOverlay: true,
        startSec: 13.4,
        durationSec: 3.8,
        act: 'demo',
        title: 'Impacto Visual',
        headline: 'DESIGN DE PALCO',
        caption: 'Movimento fluido em 60 FPS',
        narrationText: 'Camadas animadas em alta fluidez criam sensação de estúdio profissional em qualquer tela.',
      },
      {
        order: 5,
        effectId: 'ig-09-chart-grow',
        useEffectOverlay: true,
        startSec: 17.2,
        durationSec: 5.6,
        act: 'proof',
        title: 'Impacto nos Indicadores',
        headline: 'MAIS RETENÇÃO',
        caption: 'Audiência engajada até o fim',
        narrationText: 'Quando a narrativa tem ritmo dinâmico e visual limpo, o tempo médio de visualização dispara.',
      },
      {
        order: 6,
        effectId: 'comment-box',
        useEffectOverlay: true,
        startSec: 22.8,
        durationSec: 4.4,
        act: 'proof',
        title: 'Interação Real',
        headline: 'PROVA SOCIAL',
        caption: 'Dúvidas reais em destaque',
        narrationText: 'Destaque perguntas reais da sua audiência em cards animados que geram comentários orgânicos.',
      },
      {
        order: 7,
        effectId: 'ig-12-doodle-boil',
        useEffectOverlay: true,
        startSec: 27.2,
        durationSec: 3.8,
        act: 'proof',
        title: 'Toque Autoral',
        headline: 'ESTILO PRÓPRIO',
        caption: 'Longe de vídeos genéricos',
        narrationText: 'Troque o estilo artístico a qualquer momento para dar personalidade única a cada campanha.',
      },
      {
        order: 8,
        effectId: 'orbit',
        useEffectOverlay: true,
        startSec: 31.0,
        durationSec: 5.2,
        act: 'climax',
        title: 'Super Timeline NLE',
        headline: 'TIMELINE',
        caption: 'Narração e SFX separados',
        narrationText: 'A super timeline mostra exatamente onde entram efeitos, textos, voz e cada efeito sonoro.',
      },
      {
        order: 9,
        effectId: 'swipe',
        useEffectOverlay: true,
        startSec: 36.2,
        durationSec: 3.6,
        act: 'climax',
        title: 'Adaptação de Formato',
        headline: 'MULTI-FORMATO',
        caption: '9:16 · 16:9 · 1:1',
        narrationText: 'Mude o formato com um clique e veja palco e textos se recalibrarem proporcionalmente.',
      },
      {
        order: 10,
        effectId: 'growth-chart-confetti',
        useEffectOverlay: true,
        startSec: 39.8,
        durationSec: 5.4,
        act: 'climax',
        title: 'Escala Previsível',
        headline: 'ESCALA REAL',
        caption: 'Qualidade constante todo dia',
        narrationText: 'É assim que você transforma sua estratégia de conteúdo em uma máquina previsível de vídeos.',
      },
      {
        order: 11,
        effectId: 'ig-15-follow-cta-pill',
        useEffectOverlay: true,
        startSec: 45.2,
        durationSec: 3.8,
        act: 'cta',
        title: 'Inicie Agora',
        headline: '@visualstudio',
        caption: 'Personalize no estúdio',
        narrationText: 'Clique para abrir esta masterclass no editor e criar sua próxima produção com IA agora.',
      },
    ],
  },

  // 7. HISTÓRIA ANIMADA 2D COM MASCOTE ANCORADO NO CHÃO (~25s · 5 cenas 2D limpas e aterradas)
  {
    id: 'model-story-2d-ai-cartoon',
    schemaVersion: '2.0.0',
    name: 'História Animada 2D · Aventura do Mascote no Estúdio',
    tagline: 'Desenho animado 2D com personagens plantados no piso e troca ao vivo de estilo',
    description:
      'Modelo narrativo 100% 2D estrelado pelo Mascote Gato, Robô IA e Raposa, todos apoiados fisicamente no piso do cenário (zero elementos flutuando no ar) com lip-sync PT-BR.',
    totalDurationSec: 25,
    defaultStyleId: 'cartoon',
    defaultCaptionThemeId: 'hormozi-pop',
    aspectRatio: '9:16',
    narrativeFormat: 'cartoon-story',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '5 Cenas 2D Animadas',
    bgmCategory: 'playful-cartoon',
    tags: ['historia-2d', 'desenho', 'personagens', 'mascote', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 0,
        durationSec: 5.0,
        act: 'hook',
        title: 'Cena 1 · Boas-Vindas',
        headline: 'HISTÓRIAS 2D',
        narrationText: 'Oi! Quer ver como a inteligência artificial dá vida a histórias animadas em segundos?',
        worldId: 'world-infinity-cyclorama',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-cat-mascot', action: 'wave-hand', expression: 'happy', isSpeaking: true, xPct: 50, yPct: 79, scale: 0.94 },
        ],
        animatedTextLayers: [
          makeTopHeadline('cart-h-1', 'EPISÓDIO 01', 'HISTÓRIAS 2D COM IA', 5.0, 'hormozi-pop'),
        ],
      },
      {
        order: 2,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 5.0,
        durationSec: 5.0,
        act: 'tension',
        title: 'Cena 2 · O Desafio Criativo',
        headline: 'SEM BARREIRAS',
        narrationText: 'Antes era preciso desenhar quadro por quadro só para contar uma história curta.',
        worldId: 'world-minimal-collage-layers',
        cameraMove: 'dolly-in',
        characterBindings: [
          { characterId: 'char-cat-mascot', action: 'think-chin', expression: 'surprised', isSpeaking: true, xPct: 50, yPct: 80, scale: 0.94 },
        ],
        animatedTextLayers: [
          makeTopHeadline('cart-h-2', 'O DESAFIO', 'DESENHO SEM BARREIRAS', 5.0, 'hormozi-pop'),
        ],
      },
      {
        order: 3,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 10.0,
        durationSec: 5.0,
        act: 'demo',
        title: 'Cena 3 · Parceiro de Criação',
        headline: 'RIG 2D AO VIVO',
        narrationText: 'Agora basta escolher o cenário, o personagem transparente e deixar a câmera se mover.',
        worldId: 'world-blueprint-grid',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-robot-ai', action: 'talk-gesture', expression: 'excited', isSpeaking: true, xPct: 50, yPct: 80, scale: 0.92 },
        ],
        animatedTextLayers: [
          makeTopHeadline('cart-h-3', 'NA PRÁTICA', 'CAMADAS 2D TRANSPARENTES', 5.0, 'hormozi-pop'),
        ],
      },
      {
        order: 4,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 15.0,
        durationSec: 5.0,
        act: 'climax',
        title: 'Cena 4 · Troca de Universo',
        headline: '33 ESTILOS',
        narrationText: 'Troque o estilo no painel e veja o mesmo personagem virar pixel, neon ou massinha.',
        worldId: 'world-infinity-cyclorama',
        cameraMove: 'dolly-in',
        characterBindings: [
          { characterId: 'char-cat-mascot', action: 'jump-celebrate', expression: 'excited', isSpeaking: true, xPct: 50, yPct: 79, scale: 0.94 },
        ],
        animatedTextLayers: [
          makeTopHeadline('cart-h-4', 'IMERSÃO', 'TROQUE O ESTILO AO VIVO', 5.0, 'hormozi-pop'),
        ],
      },
      {
        order: 5,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 20.0,
        durationSec: 5.0,
        act: 'cta',
        title: 'Cena 5 · Crie Sua Série',
        headline: 'SUA SÉRIE 2D',
        narrationText: 'Crie agora seu primeiro episódio animado com a identidade da sua marca na plataforma.',
        worldId: 'world-minimal-collage-layers',
        cameraMove: 'dolly-out',
        characterBindings: [
          { characterId: 'char-fox-mascot', action: 'wave-hand', expression: 'happy', isSpeaking: true, xPct: 50, yPct: 80, scale: 0.94 },
        ],
        animatedTextLayers: [
          makeTopHeadline('cart-h-5', 'COMECE JÁ', 'CRIE SUA SÉRIE 2D', 5.0, 'hormozi-pop'),
        ],
      },
    ],
  },

  // 8. DOCUMENTÁRIO CINEMATOGRÁFICO 2D (~26s · 5 cenas limpas, apresentador ancorado na base)
  {
    id: 'model-doc-3d-ai-cinema',
    schemaVersion: '2.0.0',
    name: 'Documentário Cinematográfico 2D · O Futuro do Audiovisual',
    tagline: 'Mini-documentário 2D em paralaxe com apresentador ancorado na base e legendas de cinema',
    description:
      'Formato documental limpo em camadas 2D explorando a revolução do audiovisual com inteligência artificial, combinando paisagens paralaxe, apresentador em busto editorial ancorado na base e legendas de cinema.',
    totalDurationSec: 26,
    defaultStyleId: 'cinematic-3d',
    defaultCaptionThemeId: 'cinema-subtitle',
    aspectRatio: '9:16',
    narrativeFormat: 'documentary',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '5 Cenas Documentais',
    bgmCategory: 'cinematic-documentary',
    tags: ['documentario', 'cinema-2d', 'paralaxe', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 0,
        durationSec: 5.2,
        act: 'hook',
        title: 'Prólogo · Nova Fronteira',
        headline: 'NOVA FRONTEIRA',
        narrationText: 'Em menos de uma década, a forma como produzimos cinema e documentários mudou para sempre.',
        worldId: 'world-minimal-dark-studio',
        cameraMove: 'dolly-in',
        propBindings: [
          { propId: 'obj-cinema-camera', xPct: 50, yPct: 50, scale: 0.85, motionPreset: 'float' },
        ],
        animatedTextLayers: [
          makeTopHeadline('doc-h-1', 'DOCUMENTÁRIO', 'A NOVA FRONTEIRA DO VÍDEO', 5.2, 'cinema-subtitle'),
        ],
      },
      {
        order: 2,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 5.2,
        durationSec: 5.2,
        act: 'tension',
        title: 'Ato I · Cenários Sem Fronteiras',
        headline: 'PARALAXE 2D',
        narrationText: 'Palcos minimalistas de papel editorial, blueprint e ciclorama mantêm foco total na história.',
        worldId: 'world-editorial-paper',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-narrator-pro', action: 'talk-gesture', expression: 'serious', isSpeaking: true, xPct: 50, scale: 0.96 },
        ],
        animatedTextLayers: [
          makeTopHeadline('doc-h-2', 'ATO I', 'CENÁRIOS EM CAMADAS 2D', 5.2, 'cinema-subtitle'),
        ],
      },
      {
        order: 3,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 10.4,
        durationSec: 5.2,
        act: 'demo',
        title: 'Ato II · Inteligência na Direção',
        headline: 'DIREÇÃO EM CÓDIGO',
        narrationText: 'A inteligência artificial coordena iluminação, tipografia, som e tempo de tela sem perder coerência.',
        worldId: 'world-infinity-cyclorama',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-astronaut-3d', action: 'present-board', expression: 'focused', isSpeaking: true, xPct: 50, yPct: 79, scale: 0.92 },
        ],
        animatedTextLayers: [
          makeTopHeadline('doc-h-3', 'ATO II', 'DIREÇÃO PROGRAMÁTICA', 5.2, 'cinema-subtitle'),
        ],
      },
      {
        order: 4,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 15.6,
        durationSec: 5.2,
        act: 'proof',
        title: 'Ato III · Dados & Narrativa',
        headline: 'CLAREZA VISUAL',
        narrationText: 'Cada argumento visual combina estética autoral, paleta da marca e clareza absoluta nas legendas.',
        worldId: 'world-cinema-bokeh',
        cameraMove: 'dolly-in',
        propBindings: [
          { propId: 'obj-chart-card', xPct: 50, yPct: 50, scale: 0.92, motionPreset: 'orbit-pulse' },
        ],
        animatedTextLayers: [
          makeTopHeadline('doc-h-4', 'ATO III', 'CLAREZA & AUTORIDADE', 5.2, 'cinema-subtitle'),
        ],
      },
      {
        order: 5,
        effectId: 'stage-3d-world-camera',
        useEffectOverlay: false,
        startSec: 20.8,
        durationSec: 5.2,
        act: 'cta',
        title: 'Epílogo · Dirija o Próximo',
        headline: 'SEU DOCUMENTÁRIO',
        narrationText: 'O estúdio está pronto. Escreva seu roteiro e dirija seu próximo mini-documentário agora.',
        worldId: 'world-cinema-bokeh',
        cameraMove: 'dolly-out',
        characterBindings: [
          { characterId: 'char-executive-host', action: 'talk-gesture', expression: 'happy', isSpeaking: true, xPct: 50, scale: 0.96 },
        ],
        animatedTextLayers: [
          makeTopHeadline('doc-h-5', 'EPÍLOGO', 'DIRIJA COM IA HOJE', 5.2, 'cinema-subtitle'),
        ],
      },
    ],
  },

  // 9. CURTA-METRAGEM HÍBRIDO (~27s · 6 cenas intercalando Estúdio 2D aterrado + Efeitos Motion)
  {
    id: 'model-shortfilm-hybrid-ai',
    schemaVersion: '2.0.0',
    name: 'Curta-Metragem Híbrido · Estúdio, Efeitos & Narrativa',
    tagline: 'Intercala apresentador/mascote ancorados em estúdio 2D com efeitos motion de alto impacto',
    description:
      'Une narrativa 2D com personagens bem posicionados (sem flutuar) alternada com efeitos motion graphics de dados, transição e CTA final.',
    totalDurationSec: 27,
    defaultStyleId: 'anime-hd',
    defaultCaptionThemeId: 'vox-editorial',
    aspectRatio: '9:16',
    narrativeFormat: 'short-film',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '6 Cenas Híbridas',
    bgmCategory: 'cinematic-hybrid',
    tags: ['curta-metragem', 'hibrido', 'efeitos', 'personagens', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 0,
        durationSec: 5.0,
        act: 'hook',
        title: 'Cena 1 · Abertura no Estúdio',
        headline: 'CINEMA & MOTION',
        narrationText: 'E se você pudesse misturar narrativa animada com gráficos modernos no mesmo vídeo?',
        worldId: 'world-cinema-bokeh',
        cameraMove: 'dolly-in',
        characterBindings: [
          { characterId: 'char-executive-host', action: 'talk-gesture', expression: 'excited', isSpeaking: true, xPct: 50, scale: 0.96 },
        ],
        animatedTextLayers: [
          makeTopHeadline('hyb-h-1', 'CURTA HÍBRIDO', 'NARRATIVA + MOTION DESIGN', 5.0, 'vox-editorial'),
        ],
      },
      {
        order: 2,
        effectId: 'ig-08-zoom-through-cut',
        useEffectOverlay: true,
        startSec: 5.0,
        durationSec: 3.2,
        act: 'tension',
        title: 'Cena 2 · Transição Dinâmica',
        headline: 'RITMO DE CINEMA',
        caption: 'Corte fluido entre história e dados',
        narrationText: 'Transições dinâmicas conectam cenas de história direto com provas visuais de impacto.',
      },
      {
        order: 3,
        effectId: 'metric-ring-burst',
        useEffectOverlay: true,
        startSec: 8.2,
        durationSec: 4.4,
        act: 'demo',
        title: 'Cena 3 · Destaque de Dados',
        headline: 'IMPACTO VISUAL',
        caption: 'Cores da marca em destaque',
        narrationText: 'Enquanto os efeitos mostram os números, a paleta da sua marca mantém tudo coeso e limpo.',
      },
      {
        order: 4,
        effectId: 'stage-2d-character-story',
        useEffectOverlay: false,
        startSec: 12.6,
        durationSec: 5.0,
        act: 'proof',
        title: 'Cena 4 · Mascote no Palco',
        headline: 'ELENCO EM CENA',
        narrationText: 'Personagens entram limpos sobre o cenário, apoiados no piso e sincronizados com a voz.',
        worldId: 'world-infinity-cyclorama',
        cameraMove: 'pan-parallax',
        characterBindings: [
          { characterId: 'char-cat-mascot', action: 'wave-hand', expression: 'happy', isSpeaking: true, xPct: 50, yPct: 79, scale: 0.94 },
        ],
        animatedTextLayers: [
          makeTopHeadline('hyb-h-4', 'CAMADAS 2D', 'ZERO SOBREPOSIÇÃO', 5.0, 'vox-editorial'),
        ],
      },
      {
        order: 5,
        effectId: 'ig-09-chart-grow',
        useEffectOverlay: true,
        startSec: 17.6,
        durationSec: 5.6,
        act: 'climax',
        title: 'Cena 5 · Prova de Crescimento',
        headline: 'CRESCIMENTO REAL',
        caption: 'Mais retenção em menos tempo',
        narrationText: 'Cada cena reforça a história anterior e entrega valor claro para quem está assistindo.',
      },
      {
        order: 6,
        effectId: 'ig-15-follow-cta-pill',
        useEffectOverlay: true,
        startSec: 23.2,
        durationSec: 3.8,
        act: 'cta',
        title: 'Cena 6 · Fechamento',
        headline: '@visualstudio',
        caption: 'Monte seu curta no estúdio',
        narrationText: 'Combine cenas 2D e efeitos atômicos hoje mesmo e publique seu curta-metragem com IA.',
      },
    ],
  },

  // 10. EXPLICADOR TIPOGRÁFICO & CÓDIGO (~24s · 5 cenas puras de tipografia, código e checklist)
  {
    id: 'model-kinetic-code-ai-explainer',
    schemaVersion: '2.0.0',
    name: 'Explicador Código & Tipografia · Pipeline 2D com IA',
    tagline: 'Cenas 100% tipografia cinética, código typewriter e checklist sincronizado',
    description:
      'Modelo técnico super limpo focado em camadas de Texto Animado (headline, code-block, checklist-block e legenda Mono Terminal) demonstrando o pipeline 100% 2D de Geração de Vídeos com IA.',
    totalDurationSec: 24,
    defaultStyleId: 'neon-line',
    defaultCaptionThemeId: 'mono-terminal',
    aspectRatio: '9:16',
    narrativeFormat: 'explainer',
    previewTopic: 'Geração de Vídeos com IA',
    pacingLabel: '5 Cenas Tipografia/Código',
    bgmCategory: 'high-energy',
    tags: ['texto-animado', 'codigo', 'checklist', 'explicador', 'ia-video'],
    scenes: [
      {
        order: 1,
        effectId: 'kinetic-hook-text',
        useEffectOverlay: true,
        startSec: 0,
        durationSec: 4.0,
        act: 'hook',
        title: 'Gancho Tipográfico',
        headline: 'VÍDEO EM CÓDIGO',
        caption: 'Tipografia cinética + áudio separado',
        narrationText: 'Você sabia que vídeos inteiros podem nascer com precisão cirúrgica direto do código e da IA?',
      },
      {
        order: 2,
        effectId: 'code-typewriter-card',
        useEffectOverlay: false,
        startSec: 4.0,
        durationSec: 5.2,
        act: 'demo',
        title: 'Bloco de Código Animado',
        headline: 'director.ts',
        narrationText: 'Em quatro linhas você cria o palco virtual, posiciona as camadas e ativa a sincronia.',
        worldId: 'world-blueprint-grid',
        cameraMove: 'static',
        animatedTextLayers: [
          makeTopHeadline('expl-h-2', 'PIPELINE 2D', 'CÓDIGO QUE VIRA VÍDEO', 5.2, 'mono-terminal'),
          {
            id: 'expl-code-1',
            kind: 'code-block',
            badge: 'director.ts',
            language: 'TypeScript',
            text: "const stage = createStage('9:16');\nstage.applyBrand({ contrast: 'auto' });\nstage.syncVoice('pt-BR', { karaoke: true });\nrenderStudioVideo(stage, { fps: 60 });",
            position: { anchor: 'center', yPct: 48, maxWidthPx: 308, align: 'left' },
            timing: { startSec: 0.15, endSec: 5.0 },
            animation: { enterFx: 'typewriter', emphasisFx: 'line-highlight', exitFx: 'fade-out' },
            sync: { mode: 'sfx-cue', sfxAssetId: 'assets_audio_sfx_typing_mixkit_1392_fast_laptop_typing_ogg' },
            themeId: 'mono-terminal',
            fontSizePx: 10.5,
          },
        ],
      },
      {
        order: 3,
        effectId: 'topic-cascade-list',
        useEffectOverlay: false,
        startSec: 9.2,
        durationSec: 5.0,
        act: 'proof',
        title: 'Checklist Animado da Cena',
        headline: 'PIPELINE VALIDADO',
        narrationText: 'O motor valida escala proporcional, contraste da marca e áudio em faixas separadas.',
        worldId: 'world-minimal-dark-studio',
        cameraMove: 'static',
        animatedTextLayers: [
          makeTopHeadline('expl-h-3', 'VALIDAÇÃO', 'CHECKLIST DO MOTOR', 5.0, 'mono-terminal'),
          {
            id: 'expl-check-1',
            kind: 'checklist-block',
            badge: 'STUDIO ENGINE v11.6',
            text: 'Pipeline Completo',
            items: [
              { label: 'Palco Virtual Proporcional (9:16 / 16:9 / 1:1)', checked: true },
              { label: '6 Palcos Minimalistas + Cenário 2.5D IA', checked: true },
              { label: 'Chão Calibrado + Marca Prioritária', checked: true },
              { label: 'Narração PT-BR + SFX Separados', checked: true },
            ],
            position: { anchor: 'center', yPct: 48, maxWidthPx: 308, align: 'left' },
            timing: { startSec: 0.15, endSec: 4.8 },
            animation: { enterFx: 'slide-up', emphasisFx: 'line-highlight', exitFx: 'fade-out', staggerMs: 260 },
            sync: { mode: 'sfx-cue', sfxAssetId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg' },
            themeId: 'mono-terminal',
            fontSizePx: 11,
          },
        ],
      },
      {
        order: 4,
        effectId: 'ig-02-ui-world',
        useEffectOverlay: true,
        startSec: 14.2,
        durationSec: 5.8,
        act: 'climax',
        title: 'Automação na Interface',
        headline: 'PILOTO AUTOMÁTICO',
        caption: 'Roteiro vira vídeo pronto',
        narrationText: 'Enquanto o motor compõe tudo nos bastidores, você foca apenas na criatividade da história.',
      },
      {
        order: 5,
        effectId: 'topic-cascade-list',
        useEffectOverlay: true,
        startSec: 20.0,
        durationSec: 5.0,
        act: 'cta',
        title: '3 Passos para Começar',
        headline: 'COMECE AGORA',
        caption: 'Escolha · Personalize · Publique',
        narrationText: 'Escolha o modelo, personalize o texto com a IA e publique seu próximo vídeo profissional hoje.',
      },
    ],
  },
];

export const BUILTIN_VIDEO_MODELS: VideoModelRecord[] = applyNarrationFirstPacing(RAW_BUILTIN_VIDEO_MODELS);
