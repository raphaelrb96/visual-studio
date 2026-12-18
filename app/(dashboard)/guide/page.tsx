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
  const { activeBrand, brandLogoUrl, effectiveBrandPalette, brandThemeEnabled, setBrandThemeEnabled } =
    useActiveBrand();

  const [activeTab, setActiveTab] = useState<GuideTab>('mapa');
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Estado do Laboratório Interativo 2D Ao Vivo (Ambiente 2D + Personagem 2D + Objeto 2D + Legenda + Estilo + Marca!)
  const [labStyleId, setLabStyleId] = useState<string>('cinematic-3d');
  const [labWorldId, setLabWorldId] = useState<string>('world-studio-editorial');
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
      {/* Hero */}
      <div className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-[#0e0e11] via-[#0a0a0c] to-[#070709] p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold">
            <BookOpen className="w-3.5 h-3.5 text-gold-400" />
            <span>Guia Prático v9.0 • Estúdio 2D de Alta Sofisticação</span>
          </div>
          <h1 className="text-2xl md:text-4xl font-black text-white tracking-tight leading-tight">
            Como usar o VideoTurbo de um jeito super simples
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Reunimos todas as peças dos seus vídeos em um só lugar (<strong className="text-zinc-200">Biblioteca de Mídia</strong>), deixamos a barra lateral limpa e criamos o <strong className="text-zinc-200">Sistema Dual-Color 2D</strong> para que cada cenário, objeto e personagem vista automaticamente sua marca sem distorcer cores naturais.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 shrink-0 min-w-[230px]">
          <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400 font-semibold">Seu progresso inicial</span>
              <span className="font-black text-white">{progressPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-gold-500 to-gold-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-zinc-500">
              {completedCount} de {ONBOARDING_STEPS.length} passos concluídos
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('laboratorio')}
            className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-black flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Testar Estúdio 2D Ao Vivo Aqui
          </button>
        </div>
      </div>

      {/* Navegação por Abas do Guia */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
        {(
          [
            { id: 'mapa', label: 'Mapa da Plataforma', icon: Sparkles },
            { id: 'passo-a-passo', label: 'Passo a Passo (5 Etapas)', icon: CheckCircle2 },
            { id: 'laboratorio', label: 'Laboratório 2D Ao Vivo', icon: Play },
            { id: 'glossario', label: 'Glossário & Dúvidas', icon: HelpCircle },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all ${
                isActive
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: MAPA DA PLATAFORMA */}
      {activeTab === 'mapa' && (
        <div className="space-y-6">
          {/* Caixa Visual do Sistema Dual-Color */}
          <div className="rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Canal 1 · Cores Fiéis (Nunca mudam)
              </span>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Tom de pele, cabelo, olhos, boca, céu, árvores, madeira, metal e papel preservam sempre suas cores reais e naturais.
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                <Palette className="w-3.5 h-3.5 text-gold-400" />
                Canal 2 · Atributos da Sua Marca
              </span>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Blazers, camisetas, gravatas, headsets, telões de estúdio, LEDs, placas e gráficos vestem automaticamente as cores da Marca Ativa no cabeçalho.
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                <Building2 className="w-3.5 h-3.5 text-zinc-200" />
                Canal 3 · Sua Logomarca Oficial
              </span>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sua logo aparece automaticamente no cabeçalho, nos telões dos cenários, nos notebooks/troféus e no crachá do apresentador!
              </p>
            </div>
          </div>

          {/* Grid das 8 Peças */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STUDIO_PIECES.map((piece) => {
              const Icon = piece.icon;
              return (
                <div
                  key={piece.title}
                  className="rounded-2xl border border-zinc-800 bg-[#0a0a0c] p-5 flex flex-col justify-between gap-4 hover:border-zinc-700 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-200 shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-white">{piece.title}</h3>
                          <p className="text-[11px] text-gold-300/90 font-semibold">{piece.analogy}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-400 shrink-0">
                        {piece.badge}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{piece.whatItDoes}</p>
                  </div>

                  <Link
                    href={piece.href}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-100 hover:text-gold-300 transition-colors"
                  >
                    <span>{piece.linkLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ABA 2: PASSO A PASSO */}
      {activeTab === 'passo-a-passo' && (
        <div className="space-y-3">
          {ONBOARDING_STEPS.map((step) => {
            const done = Boolean(completedSteps[step.id]);
            return (
              <div
                key={step.id}
                className={`rounded-2xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                  done ? 'border-emerald-500/40 bg-emerald-950/10' : 'border-zinc-800 bg-[#0a0a0c]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="mt-0.5 text-zinc-400 hover:text-emerald-400 transition-colors shrink-0"
                    title="Marcar passo como concluído"
                  >
                    {done ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                    ) : (
                      <Circle className="w-6 h-6" />
                    )}
                  </button>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-mono font-bold text-zinc-300">
                        PASSO {step.stepNum}
                      </span>
                      <span className="text-[10px] text-zinc-500 font-semibold">~{step.timeHint}</span>
                    </div>
                    <h3 className={`text-sm font-black ${done ? 'text-emerald-200 line-through' : 'text-white'}`}>
                      {step.title}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">{step.simpleDesc}</p>
                  </div>
                </div>

                <Link
                  href={step.href}
                  className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 self-start md:self-center"
                >
                  {step.cta}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* ABA 3: LABORATÓRIO INTERATIVO 2D AO VIVO */}
      {activeTab === 'laboratorio' && (
        <div className="rounded-3xl border border-zinc-800 bg-[#0a0a0c] p-5 md:p-6 grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
          {/* Palco 9:16 100% 2D Ao Vivo (ZERO WebGL!) */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative aspect-[9/16] w-full max-w-[270px] rounded-2xl overflow-hidden border border-zinc-700 bg-[#09090B] shadow-2xl">
              {/* L0: Ambiente 2D Paralaxe */}
              <div className="absolute inset-0 z-0">
                <ProceduralWorldRuntime
                  blueprint={labWorld}
                  activeStyle={labStyle}
                  brandPalette={effectiveBrandPalette}
                  brandLogoUrl={brandLogoUrl}
                  mode="loop"
                  aspectRatio="9:16"
                />
              </div>
              {/* L2: Objeto 2D */}
              <div
                className="absolute z-10 pointer-events-none"
                style={{ left: '75%', top: '26%', width: '40%', height: '24%', transform: 'translate(-50%, -50%)' }}
              >
                <ProceduralObjectRuntime
                  blueprint={labObj}
                  activeStyle={labStyle}
                  brandPalette={effectiveBrandPalette}
                  brandLogoUrl={brandLogoUrl}
                  mode="loop"
                />
              </div>
              {/* L3: Personagem 2D */}
              <div
                className="absolute z-20 pointer-events-none"
                style={{ left: '42%', top: '55%', width: '58%', height: '54%', transform: 'translate(-50%, -50%)' }}
              >
                <ProceduralCharacterRuntime
                  blueprint={labChar}
                  action={labAction}
                  isSpeaking={labAction === 'talk-gesture'}
                  activeStyle={labStyle}
                  brandPalette={effectiveBrandPalette}
                  brandLogoUrl={brandLogoUrl}
                  mode="loop"
                />
              </div>
              {/* L4: Legenda Karaoke */}
              {labShowCaption && (
                <AnimatedTextRuntime
                  layer={labCaptionLayer}
                  mode="loop"
                  loopDurationSec={6}
                  activeStyle={labStyle}
                  brandPalette={effectiveBrandPalette}
                />
              )}
            </div>
            <p className="text-[11px] text-zinc-500 text-center">
              Palco 100% 2D ao vivo · 0% WebGL · Dual-Color + Logo
            </p>
          </div>

          {/* Controles Simples do Laboratório */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800">
              <div>
                <h2 className="text-base font-black text-white">
                  Misture Ambiente + Personagem + Objeto + Estilo + Marca
                </h2>
                <p className="text-xs text-zinc-400">
                  Teste ao vivo como as 4 camadas 2D conversam sob o mesmo estilo e marca ativa.
                </p>
              </div>
              {activeBrand && (
                <button
                  type="button"
                  onClick={() => setBrandThemeEnabled(!brandThemeEnabled)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    brandThemeEnabled
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-700'
                  }`}
                >
                  {brandThemeEnabled ? `Marca ${activeBrand.name}: LIGADA` : 'Modo Neutro (Prata/Cinza)'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-zinc-400 font-semibold block">1. Ambiente 2D</span>
                <select
                  value={labWorldId}
                  onChange={(e) => setLabWorldId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                >
                  {BUILTIN_PROCEDURAL_WORLDS.slice(0, 10).map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-zinc-400 font-semibold block">2. Personagem 2D</span>
                <select
                  value={labCharId}
                  onChange={(e) => setLabCharId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                >
                  {BUILTIN_PROCEDURAL_CHARACTERS.slice(0, 11).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-zinc-400 font-semibold block">3. Objeto 2D Animado</span>
                <select
                  value={labObjId}
                  onChange={(e) => setLabObjId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                >
                  {BUILTIN_PROCEDURAL_OBJECTS.slice(0, 18).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name || o.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-zinc-400 font-semibold block">4. Tema da Legenda Karaoke</span>
                <select
                  value={labCaptionTheme}
                  onChange={(e) => setLabCaptionTheme(e.target.value as CaptionThemeId)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                >
                  {Object.values(CAPTION_THEMES).map((th) => (
                    <option key={th.id} value={th.id}>
                      {th.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Ação do Personagem */}
            <div className="space-y-1.5">
              <span className="text-xs text-zinc-400 font-semibold block">Ação do Personagem:</span>
              <div className="flex flex-wrap gap-1.5">
                {LAB_ACTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setLabAction(a.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      labAction === a.id
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Estilo Visual */}
            <div className="space-y-1.5">
              <span className="text-xs text-zinc-400 font-semibold block">Acabamento / Estilo Visual:</span>
              <div className="flex flex-wrap gap-1.5">
                {FEATURED_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setLabStyleId(st.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      labStyleId === st.id
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Texto da Legenda */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 font-semibold">Texto da Legenda na Tela:</span>
                <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={labShowCaption}
                    onChange={(e) => setLabShowCaption(e.target.checked)}
                  />
                  Mostrar legenda
                </label>
              </div>
              <input
                value={labCaptionText}
                onChange={(e) => setLabCaptionText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* ABA 4: GLOSSÁRIO & FAQ */}
      {activeTab === 'glossario' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SIMPLE_GLOSSARY.map((item) => (
              <div key={item.term} className="rounded-2xl border border-zinc-800 bg-[#0a0a0c] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-white">{item.term}</h3>
                  <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded">
                    {item.whereUsed}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">{item.meaning}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <h2 className="text-base font-black text-white">Perguntas Frequentes</h2>
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={faq.q} className="rounded-2xl border border-zinc-800 bg-[#0a0a0c] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left"
                  >
                    <span className="text-xs md:text-sm font-bold text-white">{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs text-zinc-400 leading-relaxed border-t border-zinc-800/70 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
