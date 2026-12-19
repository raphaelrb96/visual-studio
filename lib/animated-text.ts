/**
 * Visual Studio v6.1 — Engine Completa de Texto Animado (AnimatedTextLayer) & 10 Temas de Legenda
 *
 * Suporta:
 * - 7 tipos de bloco: caption, headline, description, text, topic, code-block, checklist-block
 * - 10 temas de legenda/texto compatíveis com Brand Palette Lock (--st-*) e fallback prata/cinza/branco/preto
 * - 9 animações de entrada, 6 de ênfase, 4 de saída
 * - 4 modos de sincronia: speech-word, speech-phrase, sfx-cue, fixed
 * - 14 presets catalogados com prévia viva + função matemática determinística computeAnimatedTextFrame()
 */

export type AnimatedTextKind =
  | 'caption'
  | 'headline'
  | 'description'
  | 'text'
  | 'topic'
  | 'code-block'
  | 'checklist-block';

export type TextAnchor = 'top' | 'center' | 'bottom' | 'custom';
export type TextAlign = 'left' | 'center' | 'right';

export type TextEnterFx =
  | 'pop-spring'
  | 'slide-up'
  | 'slide-left'
  | 'slide-right'
  | 'blur-in'
  | 'typewriter'
  | 'stamp-hit'
  | 'clip-reveal'
  | 'word-cascade'
  | 'mask-reveal'
  | 'split-blur';

export type TextEmphasisFx =
  | 'none'
  | 'karaoke-fill'
  | 'word-pop'
  | 'pulse'
  | 'glow-sweep'
  | 'line-highlight';

export type TextExitFx = 'fade-out' | 'slide-down' | 'shrink' | 'blur-out';

export type TextSyncMode = 'speech-word' | 'speech-phrase' | 'sfx-cue' | 'fixed';

export type CaptionThemeId =
  | 'hormozi-pop'
  | 'vox-editorial'
  | 'neon-outline'
  | 'glass-minimal'
  | 'kinetic-stamp'
  | 'mono-terminal'
  | 'cinema-subtitle'
  | 'comic-burst'
  | 'editorial-serif'
  | 'minimal-bar'
  | 'forensic-tag'
  | 'letterpress-margin'
  | 'swiss-grid-type'
  | 'handwritten-board';

export interface ChecklistTextItem {
  label: string;
  checked?: boolean;
}

export interface AnimatedTextWordTiming {
  word: string;
  startSec: number;
  endSec: number;
  emphasis?: boolean;
}

export interface AnimatedTextLayer {
  id: string;
  kind: AnimatedTextKind;
  /** Texto principal (caption, headline, description, text, topic) ou código-fonte (code-block) */
  text: string;
  /** Rótulo/badge superior opcional (ex.: número do tópico, arquivo de código, kicker) */
  badge?: string;
  /** Linguagem exibida no cabeçalho quando kind === 'code-block' */
  language?: string;
  /** Itens estruturados quando kind === 'checklist-block' */
  items?: ChecklistTextItem[];
  position: {
    anchor: TextAnchor;
    xPct?: number;
    yPct?: number;
    maxWidthPx?: number;
    align?: TextAlign;
  };
  timing: {
    startSec: number;
    endSec: number;
  };
  animation: {
    enterFx: TextEnterFx;
    emphasisFx: TextEmphasisFx;
    exitFx: TextExitFx;
    staggerMs?: number;
  };
  sync: {
    mode: TextSyncMode;
    sfxCueId?: string;
    sfxAssetId?: string;
    /** Offset opcional de sincronia (s) */
    offsetSec?: number;
  };
  themeId: CaptionThemeId;
  /** Override opcional de tamanho de fonte em px no palco virtual 360x640 */
  fontSizePx?: number;
  /** Quantidade máxima de palavras simultâneas no modo caption karaoke (default: 4) */
  captionChunkSize?: number;
  /** Timestamps reais de fala (quando sincronizado com TTS) */
  wordTimings?: AnimatedTextWordTiming[];
}

export interface CaptionThemeSpec {
  id: CaptionThemeId;
  name: string;
  category: 'viral' | 'editorial' | 'cinema' | 'tech' | 'cartoon';
  description: string;
  recommendedFor: AnimatedTextKind[];
  containerCss: string;
  activeWordCss: string;
  containerStyle: {
    background: string;
    color: string;
    border?: string;
    borderLeft?: string;
    borderRadius: string;
    padding: string;
    fontWeight: number;
    fontFamily?: string;
    textTransform?: 'uppercase' | 'none';
    boxShadow?: string;
    textShadow?: string;
    backdropFilter?: string;
    letterSpacing?: string;
  };
  activeWordStyle: {
    color: string;
    background?: string;
    padding?: string;
    borderRadius?: string;
    textDecoration?: string;
    textShadow?: string;
    boxShadow?: string;
    border?: string;
  };
}

export const CAPTION_THEMES: Record<CaptionThemeId, CaptionThemeSpec> = {
  'hormozi-pop': {
    id: 'hormozi-pop',
    name: 'Hormozi Pop',
    category: 'viral',
    description: 'Caixa sólida de alto contraste com palavra ativa em destaque da marca.',
    recommendedFor: ['caption', 'headline'],
    containerCss:
      'background:var(--st-surface, rgba(24,24,27,0.92));color:var(--st-surface-text, #FAFAFA);border:1.5px solid var(--st-border, rgba(212,212,216,0.35));border-radius:14px;padding:10px 14px;font-weight:900;text-transform:uppercase;box-shadow:0 12px 28px rgba(0,0,0,0.48);',
    activeWordCss:
      'color:var(--st-on-primary, #09090B);background:var(--st-primary, #E4E4E7);padding:2px 8px;border-radius:7px;display:inline-block;',
    containerStyle: {
      background: 'var(--st-surface, rgba(24,24,27,0.92))',
      color: 'var(--st-surface-text, #FAFAFA)',
      border: '1.5px solid var(--st-border, rgba(212,212,216,0.35))',
      borderRadius: '14px',
      padding: '10px 14px',
      fontWeight: 900,
      textTransform: 'uppercase',
      boxShadow: '0 12px 28px rgba(0,0,0,0.48)',
      letterSpacing: '-0.02em',
    },
    activeWordStyle: {
      color: 'var(--st-on-primary, #09090B)',
      background: 'var(--st-primary, #E4E4E7)',
      padding: '2px 8px',
      borderRadius: '7px',
    },
  },
  'vox-editorial': {
    id: 'vox-editorial',
    name: 'Vox Editorial',
    category: 'editorial',
    description: 'Cartão editorial limpo com barra lateral de acento e leitura jornalística.',
    recommendedFor: ['caption', 'description', 'topic'],
    containerCss:
      'background:var(--st-surface, rgba(24,24,27,0.94));color:var(--st-surface-text, #FAFAFA);border-left:4px solid var(--st-accent, #E4E4E7);border-radius:8px;padding:10px 14px;font-weight:700;',
    activeWordCss:
      'color:var(--st-accent, #FFFFFF);text-decoration:underline;text-underline-offset:4px;',
    containerStyle: {
      background: 'var(--st-surface, rgba(24,24,27,0.94))',
      color: 'var(--st-surface-text, #FAFAFA)',
      borderLeft: '4px solid var(--st-accent, #E4E4E7)',
      borderRadius: '8px',
      padding: '10px 14px',
      fontWeight: 700,
      boxShadow: '0 10px 24px rgba(0,0,0,0.4)',
    },
    activeWordStyle: {
      color: 'var(--st-accent, #FFFFFF)',
      textDecoration: 'underline',
    },
  },
  'neon-outline': {
    id: 'neon-outline',
    name: 'Prata Outline',
    category: 'viral',
    description: 'Borda fina luminosa sobre vidro escuro com brilho suave na palavra ativa.',
    recommendedFor: ['caption', 'headline', 'text'],
    containerCss:
      'background:rgba(9,9,11,0.74);color:#FAFAFA;border:1.5px solid var(--st-accent, #E4E4E7);border-radius:14px;padding:10px 14px;font-weight:800;box-shadow:0 0 18px rgba(228,228,231,0.16);',
    activeWordCss:
      'color:var(--st-accent, #FFFFFF);text-shadow:0 0 14px rgba(255,255,255,0.65);',
    containerStyle: {
      background: 'rgba(9,9,11,0.74)',
      color: '#FAFAFA',
      border: '1.5px solid var(--st-accent, #E4E4E7)',
      borderRadius: '14px',
      padding: '10px 14px',
      fontWeight: 800,
      boxShadow: '0 0 20px rgba(228,228,231,0.16)',
    },
    activeWordStyle: {
      color: 'var(--st-accent, #FFFFFF)',
      textShadow: '0 0 14px rgba(255,255,255,0.7)',
    },
  },
  'glass-minimal': {
    id: 'glass-minimal',
    name: 'Glass Minimal',
    category: 'editorial',
    description: 'Vidro fosco discreto com desfoque de fundo ideal para documentários e UI.',
    recommendedFor: ['caption', 'description', 'text'],
    containerCss:
      'background:rgba(24,24,27,0.58);backdrop-filter:blur(12px);color:#FAFAFA;border:1px solid rgba(255,255,255,0.18);border-radius:14px;padding:10px 14px;font-weight:700;',
    activeWordCss: 'color:var(--st-accent, #FFFFFF);font-weight:900;',
    containerStyle: {
      background: 'rgba(24,24,27,0.58)',
      backdropFilter: 'blur(12px)',
      color: '#FAFAFA',
      border: '1px solid rgba(255,255,255,0.18)',
      borderRadius: '14px',
      padding: '10px 14px',
      fontWeight: 700,
      boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
    },
    activeWordStyle: {
      color: 'var(--st-accent, #FFFFFF)',
      background: 'rgba(255,255,255,0.14)',
      padding: '1px 6px',
      borderRadius: '6px',
    },
  },
  'kinetic-stamp': {
    id: 'kinetic-stamp',
    name: 'Kinetic Stamp',
    category: 'viral',
    description: 'Tipografia pesada sem caixa, com contorno e sombra profunda sobre o vídeo.',
    recommendedFor: ['headline', 'caption'],
    containerCss:
      'background:transparent;color:#FAFAFA;padding:6px 10px;font-weight:900;text-transform:uppercase;text-shadow:0 4px 16px rgba(0,0,0,0.92);letter-spacing:-0.03em;',
    activeWordCss:
      'color:var(--st-primary, #E4E4E7);transform:scale(1.08);display:inline-block;',
    containerStyle: {
      background: 'transparent',
      color: '#FAFAFA',
      borderRadius: '0px',
      padding: '6px 10px',
      fontWeight: 900,
      textTransform: 'uppercase',
      textShadow: '0 4px 16px rgba(0,0,0,0.95), 0 1px 3px #000',
      letterSpacing: '-0.03em',
    },
    activeWordStyle: {
      color: 'var(--st-primary, #E4E4E7)',
      textShadow: '0 0 18px rgba(255,255,255,0.35), 0 4px 14px #000',
    },
  },
  'mono-terminal': {
    id: 'mono-terminal',
    name: 'Mono Terminal',
    category: 'tech',
    description: 'Estilo técnico monoespaçado perfeito para código, comandos, tópicos e checklists.',
    recommendedFor: ['code-block', 'checklist-block', 'topic'],
    containerCss:
      'background:#09090B;color:#E4E4E7;border:1px solid #3F3F46;border-radius:12px;padding:12px 14px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;',
    activeWordCss:
      'background:rgba(255,255,255,0.14);color:#FFFFFF;border-radius:4px;padding:1px 5px;',
    containerStyle: {
      background: 'rgba(9,9,11,0.94)',
      color: '#E4E4E7',
      border: '1px solid #3F3F46',
      borderRadius: '12px',
      padding: '12px 14px',
      fontWeight: 600,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      boxShadow: '0 14px 32px rgba(0,0,0,0.55)',
    },
    activeWordStyle: {
      background: 'rgba(255,255,255,0.16)',
      color: '#FFFFFF',
      padding: '1px 5px',
      borderRadius: '4px',
    },
  },
  'cinema-subtitle': {
    id: 'cinema-subtitle',
    name: 'Cinema Letterbox',
    category: 'cinema',
    description: 'Legenda cinematográfica discreta para curtas, longas e documentários.',
    recommendedFor: ['caption', 'description'],
    containerCss:
      'background:rgba(9,9,11,0.78);color:#F4F4F5;border-radius:6px;padding:8px 16px;font-weight:600;letter-spacing:0.01em;',
    activeWordCss: 'color:#FFFFFF;font-weight:800;',
    containerStyle: {
      background: 'rgba(9,9,11,0.78)',
      color: '#F4F4F5',
      borderRadius: '6px',
      padding: '8px 16px',
      fontWeight: 600,
      letterSpacing: '0.01em',
      textShadow: '0 2px 8px rgba(0,0,0,0.9)',
    },
    activeWordStyle: {
      color: '#FFFFFF',
    },
  },
  'comic-burst': {
    id: 'comic-burst',
    name: 'Comic Sticker',
    category: 'cartoon',
    description: 'Borda dura e sombra sólida estilo desenho animado / HQ.',
    recommendedFor: ['caption', 'headline', 'topic'],
    containerCss:
      'background:#F4F4F5;color:#09090B;border:3px solid #09090B;border-radius:14px;padding:9px 14px;font-weight:900;text-transform:uppercase;box-shadow:5px 5px 0px #09090B;',
    activeWordCss:
      'background:#09090B;color:#FAFAFA;padding:2px 7px;border-radius:6px;display:inline-block;',
    containerStyle: {
      background: '#F4F4F5',
      color: '#09090B',
      border: '3px solid #09090B',
      borderRadius: '14px',
      padding: '9px 14px',
      fontWeight: 900,
      textTransform: 'uppercase',
      boxShadow: '5px 5px 0px #09090B',
    },
    activeWordStyle: {
      background: '#09090B',
      color: '#FAFAFA',
      padding: '2px 7px',
      borderRadius: '6px',
    },
  },
  'editorial-serif': {
    id: 'editorial-serif',
    name: 'Documentário Serif',
    category: 'cinema',
    description: 'Tipografia serifada clássica para narrativas, biografias e ensaios visuais.',
    recommendedFor: ['headline', 'description', 'text'],
    containerCss:
      'background:rgba(9,9,11,0.68);color:#FAFAFA;border-top:1px solid rgba(255,255,255,0.28);border-bottom:1px solid rgba(255,255,255,0.28);padding:12px 16px;font-family:Georgia,serif;font-weight:700;',
    activeWordCss: 'color:var(--st-accent, #E4E4E7);font-style:italic;',
    containerStyle: {
      background: 'rgba(9,9,11,0.68)',
      color: '#FAFAFA',
      border: '1px solid rgba(255,255,255,0.22)',
      borderRadius: '4px',
      padding: '12px 16px',
      fontWeight: 700,
      fontFamily: 'Georgia, Cambria, "Times New Roman", serif',
      letterSpacing: '0.01em',
    },
    activeWordStyle: {
      color: 'var(--st-accent, #FFFFFF)',
      textDecoration: 'underline',
    },
  },
  'minimal-bar': {
    id: 'minimal-bar',
    name: 'Tarja Minimal',
    category: 'editorial',
    description: 'Faixa compacta em alto contraste prata/preto para créditos, tópicos e legendas.',
    recommendedFor: ['topic', 'caption', 'description'],
    containerCss:
      'background:#18181B;color:#FAFAFA;border:1px solid #52525B;border-radius:999px;padding:8px 18px;font-weight:800;',
    activeWordCss: 'color:#09090B;background:#E4E4E7;padding:1px 7px;border-radius:999px;',
    containerStyle: {
      background: 'rgba(24,24,27,0.94)',
      color: '#FAFAFA',
      border: '1px solid #52525B',
      borderRadius: '999px',
      padding: '8px 18px',
      fontWeight: 800,
      boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
    },
    activeWordStyle: {
      color: '#09090B',
      background: '#E4E4E7',
      padding: '1px 7px',
      borderRadius: '999px',
    },
  },
  'forensic-tag': {
    id: 'forensic-tag',
    name: 'Forensic Tag · Investigação',
    category: 'editorial',
    description: 'Etiqueta investigativa com barra lateral de destaque e metadado técnico mono (inspirado em visual-investigation).',
    recommendedFor: ['caption', 'headline', 'description', 'topic'],
    containerCss:
      'background:rgba(11,12,14,0.92);color:#ECEAE4;border:1px solid #2E3238;border-left:4px solid var(--st-primary, #FF4A2E);border-radius:4px;padding:9px 14px;font-weight:700;',
    activeWordCss:
      'color:#FFFFFF;background:var(--st-primary, #FF4A2E);padding:1px 6px;border-radius:3px;font-weight:900;',
    containerStyle: {
      background: 'rgba(11,12,14,0.92)',
      color: '#ECEAE4',
      border: '1px solid #2E3238',
      borderLeft: '4px solid var(--st-primary, #FF4A2E)',
      borderRadius: '4px',
      padding: '9px 14px',
      fontWeight: 700,
      letterSpacing: '0.01em',
      boxShadow: '0 10px 26px rgba(0,0,0,0.6)',
    },
    activeWordStyle: {
      color: '#FFFFFF',
      background: 'var(--st-primary, #FF4A2E)',
      padding: '1px 6px',
      borderRadius: '3px',
    },
  },
  'letterpress-margin': {
    id: 'letterpress-margin',
    name: 'Letterpress · Margem Xilogravura',
    category: 'cinema',
    description: 'Tipografia serifada clássica de prensa tipográfica com alto contraste editorial para histórias e fábulas.',
    recommendedFor: ['caption', 'headline', 'description'],
    containerCss:
      'background:rgba(244,238,225,0.96);color:#171412;border-top:2px solid #171412;border-bottom:1px solid rgba(23,20,18,0.45);border-radius:2px;padding:10px 16px;font-family:Georgia,serif;font-weight:700;',
    activeWordCss:
      'color:var(--st-primary, #C2410C);font-style:italic;text-decoration:underline;',
    containerStyle: {
      background: 'rgba(244,238,225,0.96)',
      color: '#171412',
      border: '1px solid rgba(23,20,18,0.45)',
      borderRadius: '2px',
      padding: '10px 16px',
      fontWeight: 700,
      fontFamily: 'Georgia, Cambria, "Times New Roman", serif',
      letterSpacing: '0.01em',
      boxShadow: '0 8px 22px rgba(0,0,0,0.38)',
    },
    activeWordStyle: {
      color: 'var(--st-primary, #C2410C)',
      textDecoration: 'underline',
    },
  },
  'swiss-grid-type': {
    id: 'swiss-grid-type',
    name: 'Swiss Grid · Modernista',
    category: 'editorial',
    description: 'Grade tipográfica suíça de contraste extremo sem sombras moles, travada no grid e na batida.',
    recommendedFor: ['headline', 'topic', 'caption'],
    containerCss:
      'background:#F7F6F2;color:#0A0A0A;border:2px solid #0A0A0A;border-radius:0px;padding:10px 14px;font-weight:900;text-transform:uppercase;letter-spacing:-0.03em;',
    activeWordCss:
      'background:var(--st-primary, #E11D48);color:#FFFFFF;padding:1px 6px;',
    containerStyle: {
      background: '#F7F6F2',
      color: '#0A0A0A',
      border: '2px solid #0A0A0A',
      borderRadius: '0px',
      padding: '10px 14px',
      fontWeight: 900,
      textTransform: 'uppercase',
      letterSpacing: '-0.03em',
    },
    activeWordStyle: {
      background: 'var(--st-primary, #E11D48)',
      color: '#FFFFFF',
      padding: '1px 6px',
      borderRadius: '0px',
    },
  },
  'handwritten-board': {
    id: 'handwritten-board',
    name: 'Whiteboard · Traço Marcador',
    category: 'editorial',
    description: 'Etiqueta clara translúcida estilo quadro branco com traço marcador e sublinhado de destaque.',
    recommendedFor: ['caption', 'headline', 'topic'],
    containerCss:
      'background:rgba(252,251,247,0.94);color:#1E242B;border:1.5px solid rgba(30,36,43,0.22);border-radius:10px;padding:9px 14px;font-weight:800;',
    activeWordCss:
      'color:var(--st-primary, #2563EB);border-bottom:3px solid var(--st-primary, #2563EB);',
    containerStyle: {
      background: 'rgba(252,251,247,0.94)',
      color: '#1E242B',
      border: '1.5px solid rgba(30,36,43,0.22)',
      borderRadius: '10px',
      padding: '9px 14px',
      fontWeight: 800,
      boxShadow: '0 6px 18px rgba(0,0,0,0.14)',
    },
    activeWordStyle: {
      color: 'var(--st-primary, #2563EB)',
      textDecoration: 'underline',
    },
  },
};

export const TEXT_ANIMATION_PRESETS: {
  enter: Record<TextEnterFx, { label: string; durationSec: number }>;
  emphasis: Record<TextEmphasisFx, { label: string }>;
  exit: Record<TextExitFx, { label: string; durationSec: number }>;
} = {
  enter: {
    'pop-spring': { label: 'Pop Elástico', durationSec: 0.34 },
    'slide-up': { label: 'Subida Suave', durationSec: 0.36 },
    'slide-left': { label: 'Deslize Esquerda', durationSec: 0.32 },
    'slide-right': { label: 'Deslize Direita', durationSec: 0.32 },
    'blur-in': { label: 'Foco Cinematográfico', durationSec: 0.42 },
    typewriter: { label: 'Máquina de Escrever', durationSec: 1.2 },
    'stamp-hit': { label: 'Carimbo de Impacto', durationSec: 0.24 },
    'clip-reveal': { label: 'Cortina / Mask Reveal', durationSec: 0.40 },
    'word-cascade': { label: 'Cascata por Palavra', durationSec: 0.55 },
    'mask-reveal': { label: 'Mask Reveal (Linha Invisível)', durationSec: 0.44 },
    'split-blur': { label: 'Split Text (Palavra + Blur)', durationSec: 0.52 },
  },
  emphasis: {
    none: { label: 'Sem Ênfase' },
    'karaoke-fill': { label: 'Karaoke Palavra-a-Palavra' },
    'word-pop': { label: 'Pop na Palavra Ativa' },
    pulse: { label: 'Pulso Contínuo' },
    'glow-sweep': { label: 'Brilho Especular' },
    'line-highlight': { label: 'Destaque de Linha (Código/Lista)' },
  },
  exit: {
    'fade-out': { label: 'Fade Out', durationSec: 0.26 },
    'slide-down': { label: 'Descida Suave', durationSec: 0.28 },
    shrink: { label: 'Encolher', durationSec: 0.24 },
    'blur-out': { label: 'Desfoque Saída', durationSec: 0.30 },
  },
};

export interface AnimatedTextPresetRecord {
  id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  defaultDurationSec: number;
  suggestedSfxAssetId: string;
  layer: AnimatedTextLayer;
  /** Cues de SFX sincronizados editáveis na Super Timeline do ADM (v12.0) */
  audioCues?: Array<{
    sfxAssetId: string;
    sfxRole?: string;
    offsetSec: number;
    maxDurationSec?: number;
    vol?: number;
    label?: string;
  }>;
}

const SFX_IDS = {
  POP: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg',
  WHOOSH: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg',
  IMPACT: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_fs-177242-cinematic-impact_ogg',
  TYPING: 'assets_audio_sfx_typing_mixkit_1392_fast_laptop_typing_ogg',
  CONFIRM: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg',
  PAPER: 'assets_audio_sfx_paper_mixkit_1530_paper_slide_ogg',
  TICK: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_tick_fs384187_ogg',
};

export const BUILTIN_ANIMATED_TEXT_PRESETS: AnimatedTextPresetRecord[] = [
  {
    id: 'txt-caption-hormozi-karaoke',
    name: 'Legenda Karaoke Pop (2–3 Palavras)',
    category: 'Legenda',
    description: 'Sincronização palavra-a-palavra de alta retenção com destaque de bloco na palavra falada.',
    tags: ['legenda', 'karaoke', 'viral', 'fala'],
    defaultDurationSec: 4.5,
    suggestedSfxAssetId: SFX_IDS.POP,
    layer: {
      id: 'preset-cap-hormozi',
      kind: 'caption',
      text: 'Cada palavra acompanha sua voz em tempo real no vídeo',
      position: { anchor: 'bottom', yPct: 78, maxWidthPx: 320, align: 'center' },
      timing: { startSec: 0.1, endSec: 4.4 },
      animation: { enterFx: 'pop-spring', emphasisFx: 'word-pop', exitFx: 'fade-out', staggerMs: 70 },
      sync: { mode: 'speech-word', sfxAssetId: SFX_IDS.POP },
      themeId: 'hormozi-pop',
      fontSizePx: 20,
      captionChunkSize: 3,
    },
  },
  {
    id: 'txt-caption-vox-editorial',
    name: 'Legenda Editorial Vox',
    category: 'Legenda',
    description: 'Legenda limpa com barra lateral e sublinhado progressivo ideal para explicadores e documentários.',
    tags: ['legenda', 'editorial', 'documentario'],
    defaultDurationSec: 4.5,
    suggestedSfxAssetId: SFX_IDS.PAPER,
    layer: {
      id: 'preset-cap-vox',
      kind: 'caption',
      text: 'A inteligência artificial monta cenas sincronizadas em segundos',
      position: { anchor: 'bottom', yPct: 80, maxWidthPx: 320, align: 'left' },
      timing: { startSec: 0.15, endSec: 4.4 },
      animation: { enterFx: 'slide-up', emphasisFx: 'karaoke-fill', exitFx: 'fade-out' },
      sync: { mode: 'speech-word', sfxAssetId: SFX_IDS.PAPER },
      themeId: 'vox-editorial',
      fontSizePx: 15,
      captionChunkSize: 6,
    },
  },
  {
    id: 'txt-caption-cinema-letterbox',
    name: 'Legenda Cinema (Curtas & Longas)',
    category: 'Legenda',
    description: 'Legenda cinematográfica discreta pensada para histórias, documentários e filmes 16:9 ou 9:16.',
    tags: ['legenda', 'cinema', 'curta', 'longa'],
    defaultDurationSec: 4.5,
    suggestedSfxAssetId: SFX_IDS.WHOOSH,
    layer: {
      id: 'preset-cap-cinema',
      kind: 'caption',
      text: '“Toda grande história começa com uma única cena bem dirigida.”',
      position: { anchor: 'bottom', yPct: 84, maxWidthPx: 324, align: 'center' },
      timing: { startSec: 0.2, endSec: 4.3 },
      animation: { enterFx: 'blur-in', emphasisFx: 'karaoke-fill', exitFx: 'blur-out' },
      sync: { mode: 'speech-phrase' },
      themeId: 'cinema-subtitle',
      fontSizePx: 14,
      captionChunkSize: 12,
    },
  },
  {
    id: 'txt-caption-comic-cartoon',
    name: 'Legenda Comic / Desenho Animado',
    category: 'Legenda',
    description: 'Balão estilo HQ com borda grossa e salto elástico para animações e desenhos.',
    tags: ['legenda', 'cartoon', 'desenho', 'hq'],
    defaultDurationSec: 4.5,
    suggestedSfxAssetId: SFX_IDS.POP,
    layer: {
      id: 'preset-cap-comic',
      kind: 'caption',
      text: 'Olha só o que aconteceu quando o robô apertou o botão!',
      position: { anchor: 'bottom', yPct: 77, maxWidthPx: 316, align: 'center' },
      timing: { startSec: 0.15, endSec: 4.3 },
      animation: { enterFx: 'pop-spring', emphasisFx: 'word-pop', exitFx: 'shrink' },
      sync: { mode: 'speech-word', sfxAssetId: SFX_IDS.POP },
      themeId: 'comic-burst',
      fontSizePx: 17,
      captionChunkSize: 4,
    },
  },
  {
    id: 'txt-headline-stamp-impact',
    name: 'Headline Carimbo de Impacto',
    category: 'Headline',
    description: 'Título pesado que crava na tela no milissegundo exato de um impacto cinematográfico.',
    tags: ['headline', 'impacto', 'gancho', 'sfx'],
    defaultDurationSec: 4.0,
    suggestedSfxAssetId: SFX_IDS.IMPACT,
    layer: {
      id: 'preset-hl-stamp',
      kind: 'headline',
      badge: 'CAPÍTULO 01',
      text: 'O FUTURO DO VÍDEO',
      position: { anchor: 'center', yPct: 45, maxWidthPx: 316, align: 'center' },
      timing: { startSec: 0.25, endSec: 3.8 },
      animation: { enterFx: 'stamp-hit', emphasisFx: 'glow-sweep', exitFx: 'fade-out' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.IMPACT },
      themeId: 'kinetic-stamp',
      fontSizePx: 32,
    },
  },
  {
    id: 'txt-headline-word-cascade',
    name: 'Headline Cascata por Palavra',
    category: 'Headline',
    description: 'Cada palavra do título entra em cascata sincronizada com ritmo rápido.',
    tags: ['headline', 'cascata', 'tipografia'],
    defaultDurationSec: 4.2,
    suggestedSfxAssetId: SFX_IDS.POP,
    layer: {
      id: 'preset-hl-cascade',
      kind: 'headline',
      badge: 'DESTAQUE',
      text: 'CRIE CENAS EM SEGUNDOS',
      position: { anchor: 'center', yPct: 44, maxWidthPx: 316, align: 'center' },
      timing: { startSec: 0.15, endSec: 4.0 },
      animation: { enterFx: 'word-cascade', emphasisFx: 'word-pop', exitFx: 'slide-down', staggerMs: 110 },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.POP },
      themeId: 'hormozi-pop',
      fontSizePx: 26,
    },
  },
  {
    id: 'txt-headline-doc-serif',
    name: 'Título Documentário Clássico',
    category: 'Headline',
    description: 'Abertura serifada com foco cinematográfico para documentários e ensaios.',
    tags: ['headline', 'documentario', 'serif', 'cinema'],
    defaultDurationSec: 4.5,
    suggestedSfxAssetId: SFX_IDS.WHOOSH,
    layer: {
      id: 'preset-hl-serif',
      kind: 'headline',
      badge: 'DOCUMENTÁRIO · 2026',
      text: 'A Nova Era da Narrativa Visual',
      position: { anchor: 'center', yPct: 48, maxWidthPx: 316, align: 'center' },
      timing: { startSec: 0.2, endSec: 4.3 },
      animation: { enterFx: 'blur-in', emphasisFx: 'none', exitFx: 'blur-out' },
      sync: { mode: 'fixed' },
      themeId: 'editorial-serif',
      fontSizePx: 24,
    },
  },
  {
    id: 'txt-description-glass-card',
    name: 'Descrição em Vidro Fosco',
    category: 'Descrição',
    description: 'Bloco explicativo translúcido com revelação em cortina sobre cenários e fotos.',
    tags: ['descricao', 'glass', 'explicador'],
    defaultDurationSec: 4.5,
    suggestedSfxAssetId: SFX_IDS.PAPER,
    layer: {
      id: 'preset-desc-glass',
      kind: 'description',
      badge: 'CONTEXTO',
      text: 'Combine ambientes 2D/3D, personagens articulados e legendas sincronizadas na mesma timeline.',
      position: { anchor: 'bottom', yPct: 72, maxWidthPx: 316, align: 'left' },
      timing: { startSec: 0.2, endSec: 4.3 },
      animation: { enterFx: 'clip-reveal', emphasisFx: 'none', exitFx: 'fade-out' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.PAPER },
      themeId: 'glass-minimal',
      fontSizePx: 13.5,
    },
  },
  {
    id: 'txt-description-lower-third',
    name: 'Lower Third / Crédito de Cena',
    category: 'Descrição',
    description: 'Barra editorial lateral para apresentar personagens, entrevistados ou locais.',
    tags: ['descricao', 'lower-third', 'documentario'],
    defaultDurationSec: 4.2,
    suggestedSfxAssetId: SFX_IDS.WHOOSH,
    layer: {
      id: 'preset-desc-lower',
      kind: 'description',
      badge: 'DIREÇÃO DE ARTE',
      text: 'Estúdio Narrativo · Cena 04 — Laboratório Procedural',
      position: { anchor: 'bottom', yPct: 78, maxWidthPx: 316, align: 'left' },
      timing: { startSec: 0.2, endSec: 4.0 },
      animation: { enterFx: 'slide-left', emphasisFx: 'none', exitFx: 'slide-down' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.WHOOSH },
      themeId: 'vox-editorial',
      fontSizePx: 13,
    },
  },
  {
    id: 'txt-free-minimal-quote',
    name: 'Texto Livre · Citação Minimal',
    category: 'Texto',
    description: 'Citação limpa com destaque luminoso ideal para cenas puramente tipográficas.',
    tags: ['texto', 'citacao', 'minimal'],
    defaultDurationSec: 4.5,
    suggestedSfxAssetId: SFX_IDS.TICK,
    layer: {
      id: 'preset-txt-quote',
      kind: 'text',
      text: 'Menos ruído visual. Mais história, ritmo e emoção em cada segundo.',
      position: { anchor: 'center', yPct: 50, maxWidthPx: 308, align: 'center' },
      timing: { startSec: 0.2, endSec: 4.3 },
      animation: { enterFx: 'slide-up', emphasisFx: 'pulse', exitFx: 'fade-out' },
      sync: { mode: 'fixed' },
      themeId: 'neon-outline',
      fontSizePx: 17,
    },
  },
  {
    id: 'txt-topic-pill-chapter',
    name: 'Tópico · Pílula de Capítulo',
    category: 'Tópico',
    description: 'Badge numerado compacto no topo da cena para organizar passos e capítulos.',
    tags: ['topico', 'capitulo', 'pill'],
    defaultDurationSec: 4.0,
    suggestedSfxAssetId: SFX_IDS.POP,
    layer: {
      id: 'preset-topic-pill',
      kind: 'topic',
      badge: '02',
      text: 'Sincronia de Voz & Câmera',
      position: { anchor: 'top', yPct: 16, maxWidthPx: 310, align: 'center' },
      timing: { startSec: 0.15, endSec: 3.85 },
      animation: { enterFx: 'pop-spring', emphasisFx: 'glow-sweep', exitFx: 'fade-out' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.POP },
      themeId: 'minimal-bar',
      fontSizePx: 13,
    },
  },
  {
    id: 'txt-code-typewriter',
    name: 'Bloco de Código · Typewriter',
    category: 'Código',
    description: 'Terminal animado digitando linhas de código com destaque de linha ativa e som de teclado.',
    tags: ['codigo', 'code-block', 'terminal', 'tech'],
    defaultDurationSec: 5.0,
    suggestedSfxAssetId: SFX_IDS.TYPING,
    layer: {
      id: 'preset-code-type',
      kind: 'code-block',
      badge: 'director.ts',
      language: 'TypeScript',
      text: "const world = createWorld('3d-procedural');\nconst hero = spawnCharacter('robot-ai');\nhero.act('talk-gesture', { lipSync: true });\nexportTimeline(world, { fps: 60 });",
      position: { anchor: 'center', yPct: 50, maxWidthPx: 320, align: 'left' },
      timing: { startSec: 0.15, endSec: 4.85 },
      animation: { enterFx: 'typewriter', emphasisFx: 'line-highlight', exitFx: 'fade-out' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.TYPING },
      themeId: 'mono-terminal',
      fontSizePx: 11.5,
    },
  },
  {
    id: 'txt-code-spotlight-diff',
    name: 'Bloco de Código · Destaque Progressivo',
    category: 'Código',
    description: 'Exibe o bloco inteiro imediatamente e percorre cada linha com foco progressivo.',
    tags: ['codigo', 'code-block', 'highlight'],
    defaultDurationSec: 4.8,
    suggestedSfxAssetId: SFX_IDS.TICK,
    layer: {
      id: 'preset-code-spot',
      kind: 'code-block',
      badge: 'scene.json',
      language: 'JSON',
      text: '{\n  "world": "night-city-parallax",\n  "character": "detective-noir",\n  "captionTheme": "cinema-subtitle"\n}',
      position: { anchor: 'center', yPct: 50, maxWidthPx: 316, align: 'left' },
      timing: { startSec: 0.15, endSec: 4.65 },
      animation: { enterFx: 'slide-up', emphasisFx: 'line-highlight', exitFx: 'fade-out' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.TICK },
      themeId: 'mono-terminal',
      fontSizePx: 12,
    },
  },
  {
    id: 'txt-checklist-animated',
    name: 'Bloco de Checklist Animado',
    category: 'Checklist',
    description: 'Lista de itens que entram e recebem check progressivo sincronizado com POP e confirmação.',
    tags: ['checklist', 'lista', 'passos', 'sfx'],
    defaultDurationSec: 5.0,
    suggestedSfxAssetId: SFX_IDS.CONFIRM,
    layer: {
      id: 'preset-check-list',
      kind: 'checklist-block',
      badge: 'CHECKLIST DA CENA',
      text: 'Checklist de Produção',
      items: [
        { label: 'Cenário 2D/3D ou Real configurado', checked: true },
        { label: 'Personagem com ação + lip-sync', checked: true },
        { label: 'Legenda sincronizada com a fala', checked: true },
        { label: 'SFX cravados no milissegundo', checked: true },
      ],
      position: { anchor: 'center', yPct: 50, maxWidthPx: 316, align: 'left' },
      timing: { startSec: 0.15, endSec: 4.85 },
      animation: { enterFx: 'slide-up', emphasisFx: 'line-highlight', exitFx: 'fade-out', staggerMs: 280 },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.CONFIRM },
      themeId: 'mono-terminal',
      fontSizePx: 12.5,
    },
  },
  {
    id: 'txt-mask-reveal-editorial',
    name: 'Mask Reveal · Sobe da Linha',
    category: 'Headline',
    description: 'Headline limpa subindo de trás de uma linha invisível com curva expo.out (padrão Motion Craft).',
    tags: ['headline', 'mask-reveal', 'swiss', 'editorial'],
    defaultDurationSec: 4.0,
    suggestedSfxAssetId: SFX_IDS.WHOOSH,
    layer: {
      id: 'preset-mask-reveal-editorial',
      kind: 'headline',
      badge: 'MOTION CRAFT',
      text: 'CADA FRAME COM INTENÇÃO',
      position: { anchor: 'center', yPct: 48, maxWidthPx: 316, align: 'center' },
      timing: { startSec: 0.14, endSec: 3.85 },
      animation: { enterFx: 'mask-reveal', emphasisFx: 'none', exitFx: 'fade-out' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.WHOOSH },
      themeId: 'swiss-grid-type',
      fontSizePx: 20,
    },
  },
  {
    id: 'txt-split-blur-caption',
    name: 'Split Text · Ritmo da Voz + Blur',
    category: 'Legendas',
    description: 'Cada palavra entra escalonada no ritmo da narração com micro-desfoque de aterrissagem.',
    tags: ['caption', 'split-text', 'blur', 'voz'],
    defaultDurationSec: 4.4,
    suggestedSfxAssetId: SFX_IDS.POP,
    layer: {
      id: 'preset-split-blur-caption',
      kind: 'caption',
      text: 'Cada palavra entra no ritmo exato da voz com acabamento cinematográfico',
      position: { anchor: 'bottom', yPct: 84, maxWidthPx: 320, align: 'center' },
      timing: { startSec: 0.08, endSec: 4.25 },
      animation: { enterFx: 'split-blur', emphasisFx: 'word-pop', exitFx: 'blur-out', staggerMs: 110 },
      sync: { mode: 'speech-word' },
      themeId: 'glass-minimal',
      fontSizePx: 15,
      captionChunkSize: 4,
    },
  },
  {
    id: 'txt-evidence-lower-third',
    name: 'Lower-Third · Investigação Forense',
    category: 'Documentário',
    description: 'Etiqueta de evidência com barra lateral de acento e código de fonte mono.',
    tags: ['documentary', 'forensic', 'lower-third', 'news'],
    defaultDurationSec: 4.6,
    suggestedSfxAssetId: SFX_IDS.WHOOSH,
    layer: {
      id: 'preset-evidence-lower-third',
      kind: 'description',
      badge: 'EVIDÊNCIA · 01',
      text: 'Análise quadro a quadro da retenção nos primeiros 3 segundos',
      position: { anchor: 'bottom', yPct: 78, maxWidthPx: 322, align: 'left' },
      timing: { startSec: 0.12, endSec: 4.4 },
      animation: { enterFx: 'mask-reveal', emphasisFx: 'none', exitFx: 'fade-out' },
      sync: { mode: 'sfx-cue', sfxAssetId: SFX_IDS.WHOOSH },
      themeId: 'forensic-tag',
      fontSizePx: 13.5,
    },
  },
  {
    id: 'txt-silent-intertitle',
    name: 'Cartela Editorial · Prensa Tipográfica',
    category: 'Cinema',
    description: 'Cartela serifada estilo prensa/cinema mudo para abertura de capítulo ou fábula.',
    tags: ['cinema', 'letterpress', 'woodcut', 'chapter'],
    defaultDurationSec: 4.2,
    suggestedSfxAssetId: SFX_IDS.WHOOSH,
    layer: {
      id: 'preset-silent-intertitle',
      kind: 'headline',
      badge: 'CAPÍTULO I',
      text: 'Do papel prensado à direção de vídeos com IA',
      position: { anchor: 'center', yPct: 50, maxWidthPx: 306, align: 'center' },
      timing: { startSec: 0.15, endSec: 4.0 },
      animation: { enterFx: 'blur-in', emphasisFx: 'none', exitFx: 'fade-out' },
      sync: { mode: 'fixed' },
      themeId: 'letterpress-margin',
      fontSizePx: 18,
    },
  },
];

/**
 * Validador determinístico de tempo mínimo de leitura (`readcheck`, inspirado em lemo-opuscar):
 * garante que nenhum texto/headline fique em tela por menos que `max(1.8s, chars / 15 + 1.5s)`.
 */
export function computeMinimumReadingSec(text: string, minFloorSec = 1.8): number {
  const nonSpaceChars = String(text || '').replace(/\s+/g, '').length;
  return Number(Math.max(minFloorSec, nonSpaceChars / 15 + 1.5).toFixed(2));
}

export function validateTextReadingDuration(
  text: string,
  actualDurationSec: number
): { ok: boolean; minRequiredSec: number; actualDurationSec: number; deficitSec: number } {
  const minRequiredSec = computeMinimumReadingSec(text);
  const deficitSec = Number(Math.max(0, minRequiredSec - actualDurationSec).toFixed(2));
  return {
    ok: deficitSec === 0,
    minRequiredSec,
    actualDurationSec: Number(actualDurationSec.toFixed(2)),
    deficitSec,
  };
}

export function getAnimatedTextPresetById(id: string): AnimatedTextPresetRecord | undefined {
  return BUILTIN_ANIMATED_TEXT_PRESETS.find((p) => p.id === id);
}

/**
 * Gera timestamps sintéticos proporcionais ao tamanho de cada palavra quando
 * não há wordTimings vindos do TTS — garante karaoke fluido em prévias e modelos.
 */
export function generateSyntheticWordTimestamps(
  text: string,
  startSec: number,
  endSec: number
): AnimatedTextWordTiming[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const totalDur = Math.max(0.4, endSec - startSec);
  const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-Z0-9À-ÿ]/g, '').length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = startSec;
  return words.map((word, idx) => {
    const dur = (weights[idx] / totalWeight) * totalDur;
    const item: AnimatedTextWordTiming = {
      word,
      startSec: Number(cursor.toFixed(3)),
      endSec: Number((cursor + dur).toFixed(3)),
      emphasis: word.length >= 7 || /[!?0-9%]/.test(word),
    };
    cursor += dur;
    return item;
  });
}

function easeOutCubic(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export interface AnimatedTextFrameState {
  visible: boolean;
  localTimeSec: number;
  progress01: number;
  opacity: number;
  translateX: number;
  translateY: number;
  scale: number;
  blurPx: number;
  clipRightPct: number;
  activeWordIndex: number;
  revealedWordCount: number;
  revealedCharCount: number;
  activeLineIndex: number;
  checkedCount: number;
  pulseScale: number;
  sheenPct: number;
}

/**
 * Motor matemático determinístico para qualquer AnimatedTextLayer no instante currentTimeSec.
 * Usado por AnimatedTextRuntime (React), SceneMasterCompositor e exportadores.
 */
export function computeAnimatedTextFrame(
  layer: AnimatedTextLayer,
  currentTimeSec: number,
  externalWords?: AnimatedTextWordTiming[]
): AnimatedTextFrameState {
  const start = Math.max(0, layer.timing.startSec);
  const end = Math.max(start + 0.4, layer.timing.endSec);
  const dur = end - start;
  const localTimeSec = currentTimeSec - start;

  if (currentTimeSec < start || currentTimeSec > end) {
    return {
      visible: false,
      localTimeSec: Math.max(0, localTimeSec),
      progress01: currentTimeSec > end ? 1 : 0,
      opacity: 0,
      translateX: 0,
      translateY: 0,
      scale: 1,
      blurPx: 0,
      clipRightPct: 0,
      activeWordIndex: -1,
      revealedWordCount: 0,
      revealedCharCount: 0,
      activeLineIndex: -1,
      checkedCount: 0,
      pulseScale: 1,
      sheenPct: -120,
    };
  }

  const progress01 = Math.min(1, Math.max(0, localTimeSec / dur));
  const enterDur = Math.min(
    dur * 0.45,
    TEXT_ANIMATION_PRESETS.enter[layer.animation.enterFx]?.durationSec ?? 0.34
  );
  const exitDur = Math.min(
    dur * 0.3,
    TEXT_ANIMATION_PRESETS.exit[layer.animation.exitFx]?.durationSec ?? 0.26
  );

  const enterP = enterDur > 0 ? Math.min(1, localTimeSec / enterDur) : 1;
  const timeLeft = end - currentTimeSec;
  const exitP = exitDur > 0 && timeLeft < exitDur ? 1 - Math.max(0, timeLeft / exitDur) : 0;

  let opacity = 1;
  let translateX = 0;
  let translateY = 0;
  let scale = 1;
  let blurPx = 0;
  let clipRightPct = 0;

  switch (layer.animation.enterFx) {
    case 'pop-spring':
      opacity = Math.min(1, enterP * 1.8);
      scale = 0.72 + 0.28 * easeOutBack(enterP);
      break;
    case 'slide-up': {
      const e = easeOutCubic(enterP);
      opacity = e;
      translateY = (1 - e) * 26;
      break;
    }
    case 'slide-left': {
      const e = easeOutCubic(enterP);
      opacity = e;
      translateX = (1 - e) * 34;
      break;
    }
    case 'slide-right': {
      const e = easeOutCubic(enterP);
      opacity = e;
      translateX = -(1 - e) * 34;
      break;
    }
    case 'blur-in': {
      const e = easeOutCubic(enterP);
      opacity = e;
      blurPx = (1 - e) * 10;
      break;
    }
    case 'stamp-hit': {
      const e = Math.pow(enterP, 2.2);
      opacity = Math.min(1, enterP * 2.5);
      scale = 1.55 - 0.55 * e;
      break;
    }
    case 'clip-reveal': {
      const e = easeOutCubic(enterP);
      opacity = Math.min(1, enterP * 3);
      clipRightPct = (1 - e) * 100;
      break;
    }
    case 'typewriter':
    case 'word-cascade':
      opacity = Math.min(1, enterP * 3);
      translateY = (1 - easeOutCubic(Math.min(1, enterP * 2))) * 10;
      break;
    case 'mask-reveal': {
      const e = easeOutCubic(enterP);
      opacity = Math.min(1, enterP * 2.4);
      translateY = (1 - e) * 28;
      clipRightPct = 0;
      break;
    }
    case 'split-blur': {
      const e = easeOutCubic(enterP);
      opacity = Math.min(1, enterP * 2.6);
      blurPx = (1 - e) * 6;
      translateY = (1 - e) * 8;
      break;
    }
  }

  // Exit transform
  if (exitP > 0) {
    const ee = exitP * exitP;
    switch (layer.animation.exitFx) {
      case 'fade-out':
        opacity *= 1 - ee;
        break;
      case 'slide-down':
        opacity *= 1 - ee;
        translateY += ee * 22;
        break;
      case 'shrink':
        opacity *= 1 - ee;
        scale *= 1 - ee * 0.22;
        break;
      case 'blur-out':
        opacity *= 1 - ee;
        blurPx += ee * 8;
        break;
    }
  }

  const words = layer.text.trim().split(/\s+/).filter(Boolean);
  const timings =
    externalWords && externalWords.length > 0
      ? externalWords
      : layer.wordTimings && layer.wordTimings.length > 0
        ? layer.wordTimings
        : generateSyntheticWordTimestamps(layer.text, start, end - exitDur * 0.5);

  let activeWordIndex = 0;
  for (let i = 0; i < timings.length; i++) {
    if (currentTimeSec >= timings[i].startSec) {
      activeWordIndex = i;
    }
  }

  const staggerSec = (layer.animation.staggerMs ?? 90) / 1000;
  const revealedWordCount =
    layer.animation.enterFx === 'word-cascade' || layer.animation.enterFx === 'split-blur'
      ? Math.min(words.length, Math.max(1, Math.floor(localTimeSec / Math.max(0.04, staggerSec)) + 1))
      : words.length;

  const typeSpan = Math.max(0.6, dur * 0.72);
  const revealedCharCount =
    layer.animation.enterFx === 'typewriter'
      ? Math.min(layer.text.length, Math.max(1, Math.floor((localTimeSec / typeSpan) * layer.text.length)))
      : layer.text.length;

  const codeLines = layer.text.split('\n');
  const lineCount = layer.kind === 'checklist-block' ? (layer.items?.length || 1) : codeLines.length;
  const activeLineIndex = Math.min(
    lineCount - 1,
    Math.max(0, Math.floor(progress01 * lineCount * 1.15))
  );

  const checkCountTotal = layer.items?.length || 0;
  const checkedCount =
    layer.kind === 'checklist-block' && checkCountTotal > 0
      ? Math.min(checkCountTotal, Math.floor((localTimeSec / Math.max(0.5, dur * 0.75)) * (checkCountTotal + 0.5)))
      : 0;

  const pulseScale =
    layer.animation.emphasisFx === 'pulse' ? 1 + Math.sin(localTimeSec * 4.5) * 0.035 : 1;

  const sheenPct =
    layer.animation.emphasisFx === 'glow-sweep'
      ? -120 + ((localTimeSec % 2.2) / 2.2) * 260
      : -120;

  return {
    visible: opacity > 0.01,
    localTimeSec,
    progress01,
    opacity: Math.max(0, Math.min(1, opacity)),
    translateX,
    translateY,
    scale,
    blurPx,
    clipRightPct,
    activeWordIndex,
    revealedWordCount,
    revealedCharCount,
    activeLineIndex,
    checkedCount,
    pulseScale,
    sheenPct,
  };
}

/**
 * Gera os tweens GSAP determinísticos (compatíveis com tl.time(t))
 * para uma camada AnimatedTextLayer dentro do palco 360x640 / exportação HyperFrames.
 */
export function buildTextLayerGsapCode(layer: AnimatedTextLayer): string {
  const sel = `.atl-layer[data-atl-id="${layer.id}"]`;
  const start = Math.max(0, layer.timing.startSec);
  const end = Math.max(start + 0.4, layer.timing.endSec);
  const enterDur = TEXT_ANIMATION_PRESETS.enter[layer.animation.enterFx]?.durationSec ?? 0.34;
  const exitDur = TEXT_ANIMATION_PRESETS.exit[layer.animation.exitFx]?.durationSec ?? 0.24;
  const exitStart = Math.max(start + enterDur, end - exitDur);

  const lines: string[] = [];

  switch (layer.animation.enterFx) {
    case 'pop-spring':
      lines.push(`tl.fromTo('${sel}',{scale:0.72,opacity:0},{scale:1,opacity:1,duration:${enterDur},ease:'back.out(1.7)'},${start.toFixed(3)});`);
      break;
    case 'slide-up':
      lines.push(`tl.fromTo('${sel}',{y:28,opacity:0},{y:0,opacity:1,duration:${enterDur},ease:'power3.out'},${start.toFixed(3)});`);
      break;
    case 'slide-left':
      lines.push(`tl.fromTo('${sel}',{x:36,opacity:0},{x:0,opacity:1,duration:${enterDur},ease:'power3.out'},${start.toFixed(3)});`);
      break;
    case 'slide-right':
      lines.push(`tl.fromTo('${sel}',{x:-36,opacity:0},{x:0,opacity:1,duration:${enterDur},ease:'power3.out'},${start.toFixed(3)});`);
      break;
    case 'blur-in':
      lines.push(`tl.fromTo('${sel}',{opacity:0,filter:'blur(10px)'},{opacity:1,filter:'blur(0px)',duration:${enterDur},ease:'power2.out'},${start.toFixed(3)});`);
      break;
    case 'stamp-hit':
      lines.push(`tl.fromTo('${sel}',{scale:1.55,opacity:0},{scale:1,opacity:1,duration:${enterDur},ease:'power4.in'},${start.toFixed(3)});`);
      break;
    case 'clip-reveal':
      lines.push(`tl.fromTo('${sel}',{clipPath:'inset(0 100% 0 0)',opacity:1},{clipPath:'inset(0 0% 0 0)',duration:${enterDur},ease:'power3.out'},${start.toFixed(3)});`);
      break;
    case 'word-cascade':
    case 'typewriter':
    case 'split-blur':
      lines.push(`tl.fromTo('${sel}',{opacity:0,y:10},{opacity:1,y:0,duration:0.20,ease:'power2.out'},${start.toFixed(3)});`);
      lines.push(`tl.from('${sel} .atl-word',{opacity:0,y:8,stagger:${((layer.animation.staggerMs ?? 60) / 1000).toFixed(3)},duration:0.22,ease:'back.out(1.5)'},${start.toFixed(3)});`);
      break;
    case 'mask-reveal':
      lines.push(`tl.fromTo('${sel}',{clipPath:'inset(0 0 100% 0)',y:24,opacity:0},{clipPath:'inset(0 0 0% 0)',y:0,opacity:1,duration:${enterDur},ease:'expo.out'},${start.toFixed(3)});`);
      break;
  }

  switch (layer.animation.exitFx) {
    case 'fade-out':
      lines.push(`tl.to('${sel}',{opacity:0,duration:${exitDur},ease:'power2.in'},${exitStart.toFixed(3)});`);
      break;
    case 'slide-down':
      lines.push(`tl.to('${sel}',{y:20,opacity:0,duration:${exitDur},ease:'power2.in'},${exitStart.toFixed(3)});`);
      break;
    case 'shrink':
      lines.push(`tl.to('${sel}',{scale:0.82,opacity:0,duration:${exitDur},ease:'power2.in'},${exitStart.toFixed(3)});`);
      break;
    case 'blur-out':
      lines.push(`tl.to('${sel}',{opacity:0,filter:'blur(8px)',duration:${exitDur},ease:'power2.in'},${exitStart.toFixed(3)});`);
      break;
  }

  return lines.join('');
}

/**
 * Índice compacto de textos animados e temas para injeção nos prompts da IA (~400 tokens).
 */
export function formatCompactAnimatedTextsForPrompt(): string {
  const themeIds = Object.keys(CAPTION_THEMES).join(', ');
  const presetLines = BUILTIN_ANIMATED_TEXT_PRESETS.map(
    (p) => `- \`${p.id}\` [${p.layer.kind} · tema:${p.layer.themeId} · enter:${p.layer.animation.enterFx} · sync:${p.layer.sync.mode}] — ${p.description}`
  ).join('\n');
  return `TEMAS DE LEGENDA/TEXTO (${Object.keys(CAPTION_THEMES).length}): ${themeIds}\nPRESETS DE TEXTO ANIMADO (${BUILTIN_ANIMATED_TEXT_PRESETS.length}):\n${presetLines}`;
}
