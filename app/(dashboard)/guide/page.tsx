'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Box,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clapperboard,
  FolderOpen,
  Globe,
  HelpCircle,
  Layers,
  Palette,
  Play,
  ShieldCheck,
  Sparkles,
  Type,
  UserRound,
  Wand2,
} from 'lucide-react';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { BUILTIN_VISUAL_STYLES } from '@/lib/visual-styles';
import { CAPTION_THEMES, type AnimatedTextLayer, type CaptionThemeId } from '@/lib/animated-text';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  BUILTIN_PROCEDURAL_OBJECTS,
  BUILTIN_PROCEDURAL_WORLDS,
  type CharacterActionKind,
} from '@/lib/procedural-world';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import AnimatedTextRuntime from '@/components/studio/runtimes/AnimatedTextRuntime';

type GuideTab = 'mapa' | 'passo-a-passo' | 'laboratorio' | 'glossario';

const CHECKLIST_STORAGE_KEY = 'vt_guide_onboarding_v9_2d';

interface OnboardingStep {
  id: string;
  stepNum: number;
  title: string;
  simpleDesc: string;
  href: string;
  cta: string;
  timeHint: string;
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'step-brand',
    stepNum: 1,
    title: 'Escolha ou cadastre sua Marca no cabeçalho',
    simpleDesc:
      'Em Minhas Marcas você sobe sua logomarca (.PNG ou .SVG) e a plataforma detecta suas cores. Depois basta escolher sua marca no único seletor lá em cima no cabeçalho — tudo no site muda na hora.',
    href: '/brands',
    cta: 'Abrir Minhas Marcas',
    timeHint: '1 min',
  },
  {
    id: 'step-media-hub',
    stepNum: 2,
    title: 'Explore a Biblioteca de Mídia Unificada',
    simpleDesc:
      'Todas as peças de um vídeo agora vivem juntas em /media (menu vertical à esquerda): Efeitos Visuais, Textos Animados, 27 Estilos, Ambientes 2D, Objetos 2D, Personagens 2D e seu Cofre de Arquivos.',
    href: '/media?tab=worlds',
    cta: 'Abrir Biblioteca de Mídia',
    timeHint: '2 min',
  },
  {
    id: 'step-dual-color',
    stepNum: 3,
    title: 'Veja o Sistema Dual-Color 2D em ação',
    simpleDesc:
      'Troque sua marca lá no topo e observe: pele, cabelo, céu e madeira mantêm cores naturais fiéis, enquanto roupas, telões, placas e telas de objetos vestem sua marca e sua logomarca!',
    href: '/media?tab=characters',
    cta: 'Ver Personagens 2D',
    timeHint: '1 min',
  },
  {
    id: 'step-templates',
    stepNum: 4,
    title: 'Assista e teste um Modelo de Vídeo completo',
    simpleDesc:
      'Os Modelos de Vídeo centralizam tudo em harmonia: ambiente 2D, personagem com lip-sync, objetos animados, efeitos com som sincronizado e legendas. Teste ao vivo e abra no Editor.',
    href: '/templates',
    cta: 'Ver Modelos de Vídeo',
    timeHint: '1 min',
  },
  {
    id: 'step-create',
    stepNum: 5,
    title: 'Gere seu vídeo com a IA ou ajuste no Editor',
    simpleDesc:
      'Escreva sua ideia em português simples no Planejador (/create) para a IA montar o roteiro e as cenas, ou ajuste cada camada na Timeline (/video-editor).',
    href: '/create',
    cta: 'Criar Meu Primeiro Vídeo',
    timeHint: '3 min',
  },
];

const STUDIO_PIECES = [
  {
    title: '1. Seletor Global de Marca (Cabeçalho)',
    analogy: 'É o controle mestre que veste a plataforma inteira.',
    whatItDoes:
      'Existe apenas UM seletor de marca — sempre visível lá em cima no cabeçalho com a logomarca oficial. Ao trocar a marca, todas as prévias, modelos, efeitos, textos e detalhes 2D se atualizam ao vivo.',
    href: '/brands',
    linkLabel: 'Gerenciar Minhas Marcas',
    icon: Building2,
    badge: 'Controle único global',
  },
  {
    title: '2. Biblioteca de Mídia Unificada (/media)',
    analogy: 'É a caixa completa com todas as peças do quebra-cabeça.',
    whatItDoes:
      'Organizada em 2 containers (menu vertical à esquerda + palco à direita) contendo: Efeitos Visuais, Textos Animados, 27 Temas & Estilos, Ambientes 2D, Objetos 2D, Personagens 2D e Arquivos & Áudios.',
    href: '/media',
    linkLabel: 'Abrir Biblioteca de Mídia',
    icon: FolderOpen,
    badge: '7 módulos em 1 lugar',
  },
  {
    title: '3. Ambientes 2D Paralaxe (Dual-Color)',
    analogy: 'São cenários ilustrados que se movem com profundidade real.',
    whatItDoes:
      '12 cenários genéricos universais (Estúdio, Podcast, Escritório, Cidade, Floresta, Espaço, Foto 2.5D, Vídeo) + criação com IA. Natureza fiel + telões, LEDs e placas exibindo sua marca e sua logo.',
    href: '/media?tab=worlds',
    linkLabel: 'Ver Ambientes 2D',
    icon: Globe,
    badge: 'Global ou da Marca',
  },
  {
    title: '4. Objetos 2D + 200.000 Vetores CC0',
    analogy: 'São itens animados (laptop, celular, gráfico, claquete, troféu).',
    whatItDoes:
      '19 objetos editoriais com micro-animações reais (engrenagens girando, gráfico subindo, claquete batendo) + buscador gratuito Iconify CC0 e suporte a PNG recortado do seu produto.',
    href: '/media?tab=objects',
    linkLabel: 'Ver Objetos 2D',
    icon: Box,
    badge: 'Micro-animações reais',
  },
  {
    title: '5. Personagens 2D com Lip-Sync PT-BR',
    analogy: 'São apresentadores e mascotes que falam e gesticulam.',
    whatItDoes:
      '12 personagens universais em Busto Editorial ou Corpo Inteiro com 6 formatos de boca (visemas PT-BR) sincronizados à voz neural real. Pele e cabelo fiéis; uniforme e crachá com a cor e logo da sua marca.',
    href: '/media?tab=characters',
    linkLabel: 'Ver Personagens 2D',
    icon: UserRound,
    badge: '6 visemas + ações',
  },
  {
    title: '6. Efeitos Visuais, Textos Animados & 27 Estilos',
    analogy: 'São o ritmo, as legendas karaoke e o acabamento artístico.',
    whatItDoes:
      '50 efeitos com sons sincronizados, 14 presets de texto (legendas, títulos, checklists, código) e 27 estilos visuais que transformam o acabamento do vídeo inteiro com 1 clique.',
    href: '/media?tab=effects',
    linkLabel: 'Ver Efeitos & Textos',
    icon: Layers,
    badge: 'Som + Karaoke + 27 Estilos',
  },
  {
    title: '7. Modelos de Vídeo (Centralizam Tudo)',
    analogy: 'É a receita completa que junta todas as peças em harmonia.',
    whatItDoes:
      'Cada Modelo combina de forma coerente Ambiente 2D, Personagem, Objetos, Efeitos, Sons, Textos Animados e Estilo conforme a narrativa (Reels, Histórias, Documentários ou Explicadores).',
    href: '/templates',
    linkLabel: 'Abrir Modelos de Vídeo',
    icon: Clapperboard,
    badge: 'Tudo encaixado',
  },
  {
    title: '8. Planejador IA & Editor de Vídeo',
    analogy: 'Onde sua ideia vira roteiro, timeline e MP4 final.',
    whatItDoes:
      'Descreva seu vídeo em /create para a IA montar tudo automaticamente, ou abra qualquer modelo no Editor (/video-editor) para ajustar textos, posições e áudio quadro a quadro.',
    href: '/create',
    linkLabel: 'Ir para Planejador IA',
    icon: Wand2,
    badge: 'Automático ou Manual',
  },
];

const SIMPLE_GLOSSARY: Array<{ term: string; meaning: string; whereUsed: string }> = [
  {
    term: 'Sistema Dual-Color 2D',
    meaning:
      'Cada Ambiente 2D, Objeto 2D e Personagem 2D divide suas cores em duas camadas: (1) Cores Fiéis que nunca mudam (pele, cabelo, céu, árvores, metal, madeira) e (2) Atributos da Marca (roupas, telões, placas, telas) que vestem sua marca e exibem sua logomarca.',
    whereUsed: 'Ambientes 2D, Objetos 2D e Personagens 2D',
  },
  {
    term: 'Seletor Global de Marca (Cabeçalho)',
    meaning:
      'É o único lugar onde você troca de marca na plataforma. Ele exibe a logomarca oficial de cada marca e atualiza instantaneamente a Biblioteca de Mídia, Modelos e Editor.',
    whereUsed: 'Topo da tela + /brands',
  },
  {
    term: 'Biblioteca de Mídia (2 Containers)',
    meaning:
      'Central única que reúne à esquerda as abas verticais de todas as peças do vídeo (Efeitos, Textos, Estilos, Ambientes 2D, Objetos 2D, Personagens 2D e Arquivos) e à direita a visualização limpa de cada catálogo.',
    whereUsed: '/media',
  },
  {
    term: 'Ativos Globais vs. Da Marca',
    meaning:
      'A plataforma já traz ambientes, objetos e personagens genéricos (Globais) que qualquer pessoa pode usar. Além disso, você pode criar os seus próprios com IA e salvá-los exclusivamente para a sua Marca Ativa.',
    whereUsed: '/media (Ambientes, Objetos, Personagens e Arquivos)',
  },
  {
    term: 'Visemas PT-BR (Lip-Sync Real)',
    meaning:
      'São os 6 desenhos de boca (silêncio, A, E, I, O, U) que mudam automaticamente conforme cada palavra falada pela voz neural Edge TTS.',
    whereUsed: 'Personagens 2D e Modelos de Vídeo',
  },
  {
    term: 'Temas & Estilos (27 Acabamentos)',
    meaning:
      'Filtros e tratamentos artísticos (Editorial, Cel-Ink HQ, Papel/Massinha, Neon Glow, Pixel Art) que mudam o clima visual de todo o vídeo sem quebrar o layout.',
    whereUsed: '/media?tab=styles e Modelos',
  },
];

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: 'Onde foram parar Efeitos Visuais, Textos Animados, Estilos, Ambientes, Objetos e Personagens da barra lateral?',
    a: 'Para deixar o menu lateral super limpo, todas essas peças do quebra-cabeça foram reunidas dentro de "Biblioteca de Mídia" (/media), organizadas em uma lista vertical no lado esquerdo! Basta clicar em Biblioteca de Mídia para acessar todas elas com 1 clique.',
  },
  {
    q: 'Por que o estúdio agora é 100% 2D de alta sofisticação?',
    a: 'Ilustrações vetoriais 2D com gradientes editoriais, paralaxe em camadas, micro-animações e 6 visemas de fala entregam um visual muito mais bonito, profissional e consistente (estilo Vox/Kurzgesagt/Apple), além de carregar instantaneamente a 60 FPS em qualquer computador.',
  },
  {
    q: 'Quando eu troco de marca, a pele do personagem ou o céu do cenário mudam de cor?',
    a: 'Não! Graças ao sistema Dual-Color, cores naturais fiéis (pele, cabelo, olhos, céu, árvores, madeira, metal) NUNCA mudam. Apenas detalhes inteligentes — como blazer, gravata, capa, telões do estúdio, placas, telas de notebook e o crachá/selo com sua logomarca — assumem a identidade da marca ativa.',
  },
  {
    q: 'Posso criar meus próprios ambientes, personagens e objetos?',
    a: 'Sim! Em Ambientes 2D, Objetos 2D e Personagens 2D dentro da Biblioteca de Mídia existe o botão "Criar com IA" (além do buscador gratuito de 200.000+ vetores CC0 em Objetos e upload de fotos/vídeos reais). Você escolhe se quer salvar como Global ou exclusivo da Marca Ativa.',
  },
  {
    q: 'Onde eu seleciono a marca que quero usar?',
    a: 'Sempre no seletor global no topo direito da tela (cabeçalho). Removemos seletores duplicados de dentro das páginas para evitar confusão: mudou lá em cima, muda na plataforma inteira.',
  },
];

const FEATURED_STYLES = [
  { id: 'cinematic-3d', label: 'Cinema Editorial' },
  { id: 'pixar-3d', label: 'Ilustração Suave' },
  { id: 'neon-line', label: 'Neon Glow' },
  { id: 'comic-book', label: 'Quadrinhos HQ' },
  { id: 'claymation', label: 'Papel / Tátil' },
  { id: 'pixel-art', label: 'Pixel Art' },
];

const LAB_ACTIONS: Array<{ id: CharacterActionKind; label: string }> = [
  { id: 'talk-gesture', label: 'Falando' },
  { id: 'wave-hand', label: 'Acenando' },
  { id: 'point-to-target', label: 'Apontando' },
  { id: 'jump-celebrate', label: 'Comemorando' },
  { id: 'walk-cycle', label: 'Andando' },
];

export default function UserGuidePage() {
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();

  const [activeTab, setActiveTab] = useState<GuideTab>('mapa');
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Estado do Laboratório Interativo 2D Ao Vivo (Ambiente 2D + Personagem 2D + Objeto 2D + Legenda + Estilo + Marca!)
  const [labStyleId, setLabStyleId] = useState<string>('cinematic-3d');
  const [labWorldId, setLabWorldId] = useState<string>('world-infinity-cyclorama');
  const [labCharId, setLabCharId] = useState<string>('char-narrator-pro');
  const [labAction, setLabAction] = useState<CharacterActionKind>('talk-gesture');
  const [labObjId, setLabObjId] = useState<string>('obj-chart-card');
  const [labCaptionTheme, setLabCaptionTheme] = useState<CaptionThemeId>('hormozi-pop');
  const [labShowCaption, setLabShowCaption] = useState<boolean>(true);
  const [labCaptionText, setLabCaptionText] = useState<string>(
    'Geração de Vídeos com IA no estilo exato da sua marca!'
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) setCompletedSteps(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  const toggleStep = (id: string) => {
    setCompletedSteps((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const completedCount = Object.values(completedSteps).filter(Boolean).length;
  const progressPct = Math.round((completedCount / ONBOARDING_STEPS.length) * 100);

  const labStyle = useMemo(
    () => BUILTIN_VISUAL_STYLES.find((s) => s.id === labStyleId) || BUILTIN_VISUAL_STYLES[0],
    [labStyleId]
  );
  const labWorld = useMemo(
    () => BUILTIN_PROCEDURAL_WORLDS.find((w) => w.id === labWorldId) || BUILTIN_PROCEDURAL_WORLDS[0],
    [labWorldId]
  );
  const labChar = useMemo(
    () =>
      BUILTIN_PROCEDURAL_CHARACTERS.find((c) => c.id === labCharId) ||
      BUILTIN_PROCEDURAL_CHARACTERS[0],
    [labCharId]
  );
  const labObj = useMemo(
    () => BUILTIN_PROCEDURAL_OBJECTS.find((o) => o.id === labObjId) || BUILTIN_PROCEDURAL_OBJECTS[0],
    [labObjId]
  );

  const labCaptionLayer = useMemo<AnimatedTextLayer>(
    () => ({
      id: 'guide-live-caption',
      kind: 'caption',
      text: labCaptionText || 'Geração de Vídeos com IA no estilo exato da sua marca!',
      position: { anchor: 'bottom', yPct: 84, maxWidthPx: 292, align: 'center' },
      timing: { startSec: 0, endSec: 6 },
      animation: { enterFx: 'pop-spring', emphasisFx: 'word-pop', exitFx: 'fade-out' },
      sync: { mode: 'speech-word' },
      themeId: labCaptionTheme,
      fontSizePx: 14,
      captionChunkSize: 4,
    }),
    [labCaptionText, labCaptionTheme]
  );

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-8">
      {/* Hero: Fluxo Geral em 4 Etapas (Ideia -> Planejamento -> Trabalho -> Vídeo Pronto) */}
      <div className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-[#0e0e11] via-[#0a0a0c] to-[#070709] p-6 md:p-8 space-y-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-2xl md:text-4xl font-black text-white tracking-tight leading-tight">
            Como funciona o sistema em 4 etapas
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Do pensamento inicial até o MP4 final, tudo segue um fluxo simples e sem retrabalho.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              num: '01',
              title: 'Ideia',
              desc: 'Você escolhe a marca, escreve o tema do vídeo em português simples e anexa referências se quiser.',
              color: 'border-zinc-700 text-zinc-200',
              badge: 'bg-zinc-800 text-zinc-200',
            },
            {
              num: '02',
              title: 'Planejamento',
              desc: 'A IA gera o texto completo da narração e, a partir dele, monta as cenas (efeitos, estilo único, personagens e objetos).',
              color: 'border-sky-500/40 text-sky-300',
              badge: 'bg-sky-500/15 text-sky-300',
            },
            {
              num: '03',
              title: 'Trabalho',
              desc: 'O sistema sintetiza a voz da narração já planejada, ajusta os tempos reais das cenas e renderiza em 30fps.',
              color: 'border-emerald-500/40 text-emerald-300',
              badge: 'bg-emerald-500/15 text-emerald-300',
            },
            {
              num: '04',
              title: 'Vídeo Pronto',
              desc: 'O sistema aplica transições, FX/SFX de polish, mixa a trilha sonora e entrega o MP4 final no painel.',
              color: 'border-gold-500/40 text-gold-300',
              badge: 'bg-gold-500/15 text-gold-300',
            },
          ].map((stage) => (
            <div
              key={stage.num}
              className={`p-4 rounded-2xl bg-zinc-950/90 border ${stage.color} flex flex-col justify-between gap-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black ${stage.badge}`}>
                  ETAPA {stage.num}
                </span>
              </div>
              <h2 className="text-base font-black text-white">{stage.title}</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">{stage.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CONTAINER 1: Como Funciona o Planejamento de Vídeo */}
      <section className="rounded-3xl border border-zinc-800 bg-[#09090B] p-6 md:p-8 space-y-5">
        <div className="space-y-1">
          <span className="text-[11px] font-black uppercase tracking-widest text-sky-400">
            02 · Fase de Planejamento
          </span>
          <h2 className="text-xl md:text-2xl font-black text-white">
            Como Funciona o Planejamento de Vídeo
          </h2>
          <p className="text-xs text-zinc-400 max-w-3xl">
            O planejamento é o <strong className="text-zinc-200">rascunho estratégico antes de gastar renderização</strong>. Veja exatamente o que entra e o que retorna em cada etapa.
          </p>
        </div>

        <div className="space-y-3">
          {[
            {
              step: 'Etapa 1 · Preenchimento do Formulário',
              usesAi: false,
              summary: 'Você define a marca, ideia central, trilha sonora e seleções iniciais de modelo, estilo, efeitos e referências.',
              inputs: ['Marca ativa com paleta oficial e mídias prioritárias', 'Ideia central do vídeo e opção de trilha sonora', 'Modelo base, tema visual e efeitos pré-selecionados', 'Anexos opcionais de imagens ou vídeos de referência'],
              outputs: ['Dados do formulário prontos para salvar rascunho ou enviar para a IA'],
            },
            {
              step: 'Etapa 2 · Salvamento do Rascunho',
              usesAi: false,
              summary: 'Antes da IA rodar, o rascunho fica salvo com suas escolhas, anexos e o prompt disponível para cópia manual ou disparo automático.',
              inputs: ['Dados preenchidos no formulário + anexos de imagem e vídeo'],
              outputs: ['Rascunho salvo na nuvem', 'Prompt pronto para copiar ou executar automaticamente'],
            },
            {
              step: 'Etapa 3 · Planejamento Geral com IA',
              usesAi: true,
              summary: 'A IA analisa sua ideia, preferências e anexos junto aos catálogos leves da marca (estilos, legendas e trilhas), devolvendo todos os atributos globais e a narração contínua — sem gerar cenas ainda.',
              inputs: [
                'Anexos de imagem e vídeo do usuário para análise quadro a quadro',
                'Ideia central, preferências (formato, tempo, objetivo, estilo) e regras da marca',
                'Catálogo leve global (Estilos, Legendas/Textos Animados, Trilhas e Mídias da Marca)',
              ],
              outputs: [
                'Texto completo e contínuo da narração (PT-BR, sem cortes)',
                '1 único estilo visual, tipografia, legenda, voz, trilha e estratégia de conteúdo travados',
              ],
            },
            {
              step: 'Etapa 4 · Plano de Cenas (Lotes Escaláveis)',
              usesAi: true,
              summary: 'Usando a narrativa e estratégia travadas na Etapa 3 + o catálogo completo de cena, a IA gera exatamente o número planejado de cenas em lotes de até 8 cenas por vez.',
              inputs: [
                'Narrativa contínua, estilo travado e estratégia de storyboard da Etapa 3',
                'Catálogo completo de cena (Efeitos, Ambientes, Personagens, Objetos, Transições e Sons)',
              ],
              outputs: [
                'Lista exata de cenas (nem uma a mais, nem uma a menos) fechando exatamente na duração total',
                'Efeitos rotacionados sem repetição consecutiva + sugestões de criação nova quando necessário',
              ],
            },
            {
              step: 'Etapa 5 · Revisão e Aprovação do Usuário',
              usesAi: false,
              summary: 'Você revisa o plano retornado pela IA, escolhe entre as opções sugeridas se houver e autoriza o início do trabalho.',
              inputs: ['Planejamento pronto + sugestões de criação nova'],
              outputs: ['Plano aprovado e enviado para a fila de produção'],
            },
          ].map((block) => (
            <details key={block.step} className="group rounded-2xl bg-zinc-950 border border-zinc-800/90 overflow-hidden">
              <summary className="p-4 cursor-pointer list-none flex items-center justify-between gap-3 hover:bg-zinc-900/40 transition-colors">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-sky-300">{block.step}</h3>
                    {block.usesAi && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/40 text-[10px] font-black text-violet-300">
                        <Sparkles className="w-2.5 h-2.5" />
                        IA
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">{block.summary}</p>
                </div>
                <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0 group-open:rotate-180 transition-transform" />
              </summary>
              <div className="px-4 pb-4 pt-2 border-t border-zinc-800/60 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#070709] border border-zinc-800/80 space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                    Entrada (Input)
                  </span>
                  <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                    {block.inputs.map((inp) => (
                      <li key={inp}>{inp}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-[#070709] border border-zinc-800/80 space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                    Retorno (Output)
                  </span>
                  <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                    {block.outputs.map((out) => (
                      <li key={out}>{out}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* CONTAINER 3: Como Funciona o Trabalho de Produção / Geração do Vídeo (Ultradetalhado) */}
      <section className="rounded-3xl border border-zinc-800 bg-[#09090B] p-6 md:p-8 space-y-5">
        <div className="space-y-1">
          <span className="text-[11px] font-black uppercase tracking-widest text-emerald-400">
            03 · Fase de Execução (Produção)
          </span>
          <h2 className="text-xl md:text-2xl font-black text-white">
            Como Funciona o Trabalho de Produção do Vídeo
          </h2>
          <p className="text-xs text-zinc-400 max-w-3xl">
            Na execução, a regra absoluta é <strong className="text-zinc-200">Narrativa-Primeiro</strong>: a locução inteira comanda o relógio do vídeo. Cenas, textos, imagens e sons se encaixam nela — nunca o contrário.
          </p>
        </div>

        <div className="space-y-3">
          {[
            {
              step: 'Passo 1 · Inicialização & Fila de Trabalho',
              usesAi: false,
              isAgent: false,
              userAction: false,
              summary: 'Transforma o plano aprovado em um trabalho na nuvem com o mapa limpo dos arquivos.',
              inputs: ['Plano aprovado com narração, estilo único, cenas e sugestões escolhidas'],
              outputs: ['Trabalho criado na fila da nuvem pronto para iniciar'],
            },
            {
              step: 'Passo 2 · Síntese de Voz + Tempos Reais',
              usesAi: false,
              isAgent: false,
              userAction: false,
              summary: 'Transforma a narração já planejada em áudio contínuo e marca o tempo exato de cada palavra para cravar a duração das cenas.',
              inputs: ['Texto integral da narração do Planejamento'],
              outputs: ['Áudio único da voz sem cortes', 'Início e duração exatos de cada cena comandados pela fala'],
            },
            {
              step: 'Passo 3 · Trilha Sonora + Modelo Temporário',
              usesAi: true,
              isAgent: false,
              userAction: false,
              summary: 'Seleciona a trilha sonora de fundo e monta o modelo temporário juntando as cenas e o estilo único do vídeo.',
              inputs: ['Cenas com tempos reais + estilo único + opção de trilha sonora'],
              outputs: ['Modelo temporário montado + trilha sonora escolhida'],
            },
            {
              step: 'Passo 4 · Checkpoint 1 · Aprovação Sonora',
              usesAi: false,
              isAgent: false,
              userAction: true,
              summary: 'Você confere e aprova a parte sonora antes da produção visual: voz, sotaque, tempos das cenas e trilha sonora.',
              inputs: ['Áudio da narração + tempos das cenas + trilha sonora'],
              outputs: ['Aprovação sonora para seguir para a geração visual'],
            },
            {
              step: 'Passo 5 · Geração de Ativos Novos',
              usesAi: true,
              isAgent: true,
              userAction: false,
              summary: 'Cria peças inéditas do zero com IA apenas se você aprovou sugestões novas no planejamento.',
              inputs: ['Sugestões de criação nova aprovadas por você no planejamento'],
              outputs: ['Ativos inéditos gerados e prontos para entrar nas cenas'],
            },
            {
              step: 'Passo 6 · Enriquecimento & Preenchimento dos Espaços',
              usesAi: true,
              isAgent: true,
              userAction: false,
              summary: 'Preenche cada cena com os textos finais, trava as cores da marca e encaixa fotos e vídeos nos espaços de mídia.',
              inputs: ['Cena individual + efeito + paleta oficial da marca + referências'],
              outputs: ['Textos finais preenchidos + mídias encaixadas em cada espaço'],
            },
            {
              step: 'Passo 7 · Validação & Coleta Seletiva',
              usesAi: false,
              isAgent: true,
              userAction: false,
              summary: 'Confere se todos os textos, cores, mídias e sons de cada cena estão íntegros antes de renderizar.',
              inputs: ['Pacote completo de cada cena'],
              outputs: ['Cena validada e pronta para renderização'],
            },
            {
              step: 'Passo 8 · Compilação & Renderização dos Blocos',
              usesAi: false,
              isAgent: true,
              userAction: false,
              summary: 'Monta o palco de cada cena com ambiente, personagem, objetos, imagens, efeitos e legendas, e renderiza quadro a quadro.',
              inputs: ['Pacote validado da cena + áudio da narração'],
              outputs: ['Bloco de vídeo renderizado por cena'],
            },
            {
              step: 'Passo 9 · Check-up Final & Polish com IA',
              usesAi: true,
              isAgent: false,
              userAction: false,
              summary: 'Analisa os blocos prontos para aplicar transições entre cenas, micro-interações de impacto e reforço de efeitos sonoros antes da aprovação final.',
              inputs: ['Blocos renderizados + narração + pontos de virada'],
              outputs: ['Transições aplicadas + impactos visuais e sonoros sincronizados'],
            },
            {
              step: 'Passo 10 · Checkpoint 2 · Prévia Final Visual + Auditiva',
              usesAi: false,
              isAgent: false,
              userAction: true,
              summary: 'Você revisa a prévia final completa já com transições, impactos visuais, voz, trilha sonora e efeitos sonoros.',
              inputs: ['Blocos com transições e polish + voz + trilha sonora + efeitos sonoros'],
              outputs: ['Aprovação final para mixagem e entrega'],
            },
            {
              step: 'Passo 11 · Mixagem Final, Capa & Entrega',
              usesAi: false,
              isAgent: false,
              userAction: false,
              summary: 'Une todos os blocos com as transições, ajusta o volume da música abaixo da voz, gera a capa e publica o vídeo pronto.',
              inputs: ['Blocos renderizados + transições + voz + trilha sonora + efeitos sonoros'],
              outputs: ['Vídeo final publicado no painel e liberado no Editor'],
            },
          ].map((block) => (
            <details key={block.step} className="group rounded-2xl bg-zinc-950 border border-zinc-800/90 overflow-hidden">
              <summary className="p-4 cursor-pointer list-none flex items-center justify-between gap-3 hover:bg-zinc-900/40 transition-colors">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-emerald-300">{block.step}</h3>
                    {block.usesAi && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/40 text-[10px] font-black text-violet-300">
                        <Sparkles className="w-2.5 h-2.5" />
                        IA
                      </span>
                    )}
                    {block.isAgent && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-[10px] font-black text-sky-300">
                        Agente
                      </span>
                    )}
                    {block.userAction && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-black text-amber-300">
                        Interação do Usuário
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">{block.summary}</p>
                </div>
                <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0 group-open:rotate-180 transition-transform" />
              </summary>
              <div className="px-4 pb-4 pt-2 border-t border-zinc-800/60 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#070709] border border-zinc-800/80 space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                    Entrada (Input)
                  </span>
                  <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                    {block.inputs.map((inp) => (
                      <li key={inp}>{inp}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-[#070709] border border-zinc-800/80 space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                    Retorno (Output)
                  </span>
                  <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                    {block.outputs.map((out) => (
                      <li key={out}>{out}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Último Container: Glossário Essencial (Expansível e recolhido por padrão) */}
      <details className="group rounded-3xl border border-zinc-800 bg-[#09090B] overflow-hidden">
        <summary className="p-6 md:p-8 cursor-pointer list-none flex items-center justify-between gap-4 hover:bg-zinc-900/30 transition-colors">
          <div className="space-y-1">
            <span className="text-[11px] font-black uppercase tracking-widest text-gold-400 block">
              Glossário Essencial
            </span>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Conceitos da Plataforma (Sem Complicação)
            </h2>
            <p className="text-xs text-zinc-400">
              Clique para expandir e ver tudo o que compõe um vídeo no Visual Studio, explicado de forma curta e direta.
            </p>
          </div>
          <ChevronDown className="w-5 h-5 text-zinc-400 shrink-0 group-open:rotate-180 transition-transform" />
        </summary>
        <div className="px-6 md:px-8 pb-6 md:pb-8 pt-2 border-t border-zinc-800/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[
            { title: 'Modelos de Vídeo', desc: 'Receitas prontas que juntam várias cenas, narração, estilo e efeitos em um vídeo completo.' },
            { title: 'Temas e Estilos', desc: 'A "capa visual" (cores, fontes, bordas, sombras e textura) aplicada por cima de qualquer efeito ou modelo.' },
            { title: 'Efeitos Visuais', desc: 'Blocos animados independentes (cards, gráficos, títulos, listas) com animação e som próprio.' },
            { title: 'Personagens 2D', desc: 'Avatares vetoriais articulados que vestem as cores da sua marca, piscam e sincronizam lábios com a voz.' },
            { title: 'Objetos 2D', desc: 'Elementos gráficos e ícones 2D transparentes que entram em cena para ilustrar o que o narrador está dizendo.' },
            { title: 'Ambientes 2D / 2.5D', desc: 'O palco de fundo com iluminação, profundidade e clima.' },
            { title: 'Sons & Efeitos Sonoros', desc: 'Efeitos sonoros curtos disparados no milissegundo exato da animação.' },
            { title: 'Transições', desc: 'Passagens suaves ou de impacto que conectam uma cena à próxima.' },
            { title: 'Imagens & Vídeos', desc: 'Fotos e clipes reais encaixados nos espaços de mídia das cenas.' },
            { title: 'Figurinhas', desc: 'Selos, badges ou ilustrações soltas com fundo transparente usadas para dar destaque rápido no quadro.' },
            { title: 'Áudios & Narração', desc: 'A locução principal contínua sem cortes e a trilha sonora de fundo com redução de volume na voz.' },
            { title: 'Textos & Legendas', desc: 'Ganchos, títulos, subtítulos e legendas dinâmicas sincronizadas palavra por palavra com a locução.' },
            { title: 'Código JSON', desc: 'O mapa técnico invisível onde a plataforma guarda tempos, variáveis, textos e rotas dos arquivos para renderizar.' },
          ].map((item) => (
            <div
              key={item.title}
              className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800/90 space-y-1.5"
            >
              <h3 className="text-sm font-black text-white">{item.title}</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </details>

    </div>
  );
}
