'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clapperboard,
  Film,
  HelpCircle,
  Layers,
  Palette,
  Play,
  ShieldCheck,
  Sparkles,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { BUILTIN_VISUAL_STYLES } from '@/lib/visual-styles';
import { CAPTION_THEMES, type AnimatedTextLayer, type CaptionThemeId } from '@/lib/animated-text';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import EffectStageFrame from '@/components/effects/EffectStageFrame';
import AnimatedTextRuntime from '@/components/studio/runtimes/AnimatedTextRuntime';

type GuideTab = 'mapa' | 'passo-a-passo' | 'laboratorio' | 'glossario';

const CHECKLIST_STORAGE_KEY = 'vt_guide_onboarding_v8_clean';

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
    title: 'Cadastre sua Marca e envie sua Logomarca',
    simpleDesc:
      'Suba o arquivo da sua logo (.PNG ou .SVG). A plataforma detecta automaticamente as 3 cores principais dela e coloca sua marca no seletor lá em cima no cabeçalho.',
    href: '/brands',
    cta: 'Abrir Minhas Marcas',
    timeHint: '1 min',
  },
  {
    id: 'step-styles',
    stepNum: 2,
    title: 'Explore os 27 Temas & Estilos Visuais',
    simpleDesc:
      'Veja como o mesmo vídeo muda completamente entre Cinema 3D, Pixar 3D, Neon Line, Quadrinhos HQ, Claymation ou Pixel Art com apenas 1 clique.',
    href: '/styles',
    cta: 'Ver 27 Estilos',
    timeHint: '1 min',
  },
  {
    id: 'step-effects-texts',
    stepNum: 3,
    title: 'Conheça os Efeitos Visuais e os Textos Animados',
    simpleDesc:
      'Veja os efeitos prontos (com sons sincronizados) e teste os 10 estilos de Legenda Karaoke, listas de checklist, títulos e blocos de código com voz neural real.',
    href: '/effects',
    cta: 'Explorar Efeitos',
    timeHint: '2 min',
  },
  {
    id: 'step-templates',
    stepNum: 4,
    title: 'Assista e teste um Modelo de Vídeo Pronto',
    simpleDesc:
      'Os Modelos já vêm com várias cenas encadeadas (30s, 45s, 60s ou 90s). Escolha um, teste trocar de estilo na hora e clique em "Abrir no Editor".',
    href: '/templates',
    cta: 'Ver Modelos Prontos',
    timeHint: '1 min',
  },
  {
    id: 'step-create',
    stepNum: 5,
    title: 'Crie seu primeiro vídeo com a IA ou no Editor',
    simpleDesc:
      'Escreva sua ideia em português simples no Planejador (/create) para a IA montar o roteiro e as cenas, ou ajuste cada segundo na Timeline (/video-editor).',
    href: '/create',
    cta: 'Criar Meu Primeiro Vídeo',
    timeHint: '3 min',
  },
];

const STUDIO_PIECES = [
  {
    title: '1. Minhas Marcas (Identidade Global)',
    analogy: 'É a assinatura da sua empresa em toda a plataforma.',
    whatItDoes:
      'Você escolhe sua marca no seletor lá no topo da tela. Assim que seleciona, a logomarca oficial aparece no cabeçalho e as cores da marca vestem automaticamente efeitos, textos, estilos e modelos.',
    href: '/brands',
    linkLabel: 'Ir para Minhas Marcas',
    icon: Building2,
    badge: 'Define a paleta global',
  },
  {
    title: '2. Efeitos Visuais (Cenas Prontas)',
    analogy: 'São cartões animados, gráficos e transições com som já sincronizado.',
    whatItDoes:
      'Cada efeito já vem animado no formato vertical 9:16 e com efeitos sonoros (cliques, impactos, transições) cravados no milissegundo exato. Você não precisa procurar sons manualmente.',
    href: '/effects',
    linkLabel: 'Abrir Efeitos Visuais',
    icon: Layers,
    badge: 'Som + Animação prontos',
  },
  {
    title: '3. Textos Animados & Legendas',
    analogy: 'É tudo o que aparece escrito na tela com movimento.',
    whatItDoes:
      'Legendas estilo karaoke palavra por palavra sincronizadas com a voz neural real (Edge TTS), títulos chamativos, descrições, tópicos, checklists e blocos de código. São 10 temas de legenda prontos.',
    href: '/animated-texts',
    linkLabel: 'Abrir Textos Animados',
    icon: Type,
    badge: '7 tipos + 10 temas',
  },
  {
    title: '4. Temas & Estilos Visuais (27 Estilos)',
    analogy: 'É a "roupa artística" que dá a cara final do vídeo.',
    whatItDoes:
      'Ao trocar de estilo (ex.: Cinema 3D, Pixar 3D, Neon Line, Quadrinhos HQ, Massinha, Pixel Art), fontes, bordas, sombras e acabamento de todas as cenas mudam instantaneamente sem quebrar o layout.',
    href: '/styles',
    linkLabel: 'Abrir 27 Estilos',
    icon: Palette,
    badge: 'Troca visual em 1 clique',
  },
  {
    title: '5. Modelos de Vídeo (Receitas Completas)',
    analogy: 'É um vídeo inteiro já estruturado para você só adaptar.',
    whatItDoes:
      'Combina um Tema & Estilo Visual com uma sequência pronta de Efeitos Visuais e Legendas (30s, 45s, 60s e 90s). Ideal para começar rápido sem montar do zero.',
    href: '/templates',
    linkLabel: 'Abrir Modelos de Vídeo',
    icon: Clapperboard,
    badge: 'Pronto para editar',
  },
  {
    title: '6. Planejador IA & Editor de Vídeo',
    analogy: 'Onde sua ideia vira roteiro, timeline e vídeo final.',
    whatItDoes:
      'No Planejador (/create) você descreve sua ideia e a IA monta o plano completo. No Editor (/video-editor) você ajusta textos, duração, mídias e áudio na linha do tempo e manda renderizar.',
    href: '/create',
    linkLabel: 'Ir para Planejador IA',
    icon: Wand2,
    badge: 'Automático ou Manual',
  },
];

const SIMPLE_GLOSSARY: Array<{ term: string; meaning: string; whereUsed: string }> = [
  {
    term: 'Marca Ativa (Brand Lock)',
    meaning:
      'É a trava que aplica automaticamente as cores oficiais da marca escolhida no topo da tela em efeitos, legendas, textos, estilos e modelos, mantendo tudo sempre com a cara da sua empresa.',
    whereUsed: 'Seletor do cabeçalho + /brands',
  },
  {
    term: 'Auto-Paleta da Logomarca',
    meaning:
      'Quando você sobe a imagem da sua logo (.PNG ou .SVG) em Minhas Marcas, a plataforma lê automaticamente as 3 cores principais dela para você aplicar com 1 clique.',
    whereUsed: '/brands (Minhas Marcas)',
  },
  {
    term: 'Efeitos Visuais Atômicos (9:16)',
    meaning:
      'Pequenos blocos visuais prontos (como checklists, gráficos, celulares, notificações e títulos animados) desenhados no formato de Reels/TikTok/Shorts com som sincronizado.',
    whereUsed: '/effects e /video-editor',
  },
  {
    term: 'SFX Sincronizado',
    meaning:
      'Sigla para "Sound Effects" (efeitos sonoros). São os cliques, impactos, pops e transições sonoras que já vêm cravados no tempo exato de cada efeito visual.',
    whereUsed: 'Automático em todos os efeitos',
  },
  {
    term: 'Temas & Estilos (27 Design Systems)',
    meaning:
      'Conjuntos completos de tipografia, acabamento, sombras e filtros que transformam a estética do vídeo inteiro (de Cinema 3D para Quadrinhos HQ, Neon ou Pixel Art) sem precisar refazer nada.',
    whereUsed: '/styles, /effects, /templates e /video-editor',
  },
  {
    term: 'Legenda Karaoke & Edge TTS',
    meaning:
      'A narração neural gera o tempo exato de cada palavra falada (WordBoundary), destacando cada palavra na tela no milissegundo certo em 10 visuais diferentes (Hormozi Pop, Vox, Cinema, HQ, etc.).',
    whereUsed: '/animated-texts e /templates',
  },
  {
    term: 'Modelos de Vídeo',
    meaning:
      'Sequências completas já organizadas com abertura (gancho), desenvolvimento, prova visual e chamada para ação (CTA), prontas para testar ao vivo e abrir no editor.',
    whereUsed: '/templates',
  },
  {
    term: 'Editor de Vídeo (Timeline)',
    meaning:
      'A mesa de montagem onde você vê cada cena, texto, mídia e áudio em faixas horizontais, podendo arrastar, cortar, editar variáveis e disparar a renderização final.',
    whereUsed: '/video-editor',
  },
  {
    term: 'Manifesto Offline v8.0 (.JSON)',
    meaning:
      'Arquivo de receita baixado na aba "Saída" do Editor que permite gerar o arquivo MP4 Full HD final quadro a quadro, idêntico ao que você vê na prévia.',
    whereUsed: 'Aba Saída do /video-editor',
  },
];

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: 'O que acontece quando eu escolho uma Marca lá em cima no cabeçalho?',
    a: 'Automaticamente todas as prévias animadas da plataforma (Efeitos Visuais, Textos Animados, Legendas, Temas & Estilos, Modelos de Vídeo e o Editor) passam a usar as cores oficiais da sua marca. Se você desligar a chave de cores ou não tiver nenhuma marca selecionada, tudo fica numa paleta neutra elegante em prata, cinza, branco e preto.',
  },
  {
    q: 'Preciso saber editar vídeo ou programar para usar a plataforma?',
    a: 'Não! Tudo é visual e clicável. Você pode escolher um Modelo de Vídeo pronto, trocar o Estilo com 1 clique, editar os textos diretamente nos campos simples ou escrever sua ideia no Planejador (/create) para a IA montar o roteiro e escolher as melhores cenas.',
  },
  {
    q: 'Posso enviar minha própria logomarca e minhas fotos/vídeos?',
    a: 'Sim! Em "Minhas Marcas" (/brands) você envia o arquivo da sua logomarca direto do computador (e a plataforma ainda sugere as cores dela automaticamente). E em "Biblioteca de Mídia" (/media) você sobe suas fotos, vídeos e áudios para usar nas cenas.',
  },
  {
    q: 'Qual é a diferença entre "/create" (Planejar) e "/video-editor" (Editor)?',
    a: 'Pense assim: "/create" é onde você explica sua ideia e deixa a IA montar o plano completo, o roteiro e a seleção de efeitos. Já o "/video-editor" é a linha do tempo onde você tem controle manual para trocar textos, reposicionar cenas, adicionar legendas ou mídias e exportar o vídeo.',
  },
  {
    q: 'Como a Inteligência Artificial trabalha quando eu peço um vídeo?',
    a: 'Em 4 passos automáticos: (1) Ela lê sua Marca (logomarca, cores e voz) e o Estilo escolhido; (2) Escreve o roteiro em português natural e calcula o tempo exato das falas; (3) Seleciona a melhor sequência de Efeitos Visuais e Textos Animados sem repetir em sequência; (4) Entrega tudo sincronizado com narração, trilha sonora e efeitos sonoros prontos para virar MP4.',
  },
];

const FEATURED_STYLES = [
  { id: 'cinematic-3d', label: 'Cinema 3D' },
  { id: 'pixar-3d', label: 'Pixar 3D' },
  { id: 'neon-line', label: 'Neon Line' },
  { id: 'comic-book', label: 'Quadrinhos HQ' },
  { id: 'claymation', label: 'Massinha (Clay)' },
  { id: 'pixel-art', label: 'Pixel Art' },
];

const FEATURED_EFFECT_IDS = [
  'cover-star',
  'live-notification-stack',
  'metric-ring-burst',
  'growth-chart-confetti',
  'phone-fan',
  'spotlight',
];

export default function UserGuidePage() {
  const { activeBrand, brandLogoUrl, effectiveBrandPalette, brandThemeEnabled, setBrandThemeEnabled } =
    useActiveBrand();

  const [activeTab, setActiveTab] = useState<GuideTab>('mapa');
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Estado do Laboratório Interativo Ao Vivo (Aba 3: Efeito Real + 27 Estilos + Marca + Legenda Karaoke)
  const [effectsCatalog, setEffectsCatalog] = useState<VideoEffectItem[]>(
    BUILTIN_EFFECTS as unknown as VideoEffectItem[]
  );
  const [labStyleId, setLabStyleId] = useState<string>('cinematic-3d');
  const [labEffectId, setLabEffectId] = useState<string>('cover-star');
  const [labCaptionTheme, setLabCaptionTheme] = useState<CaptionThemeId>('hormozi-pop');
  const [labShowCaption, setLabShowCaption] = useState<boolean>(true);
  const [labCaptionText, setLabCaptionText] = useState<string>(
    'Crie vídeos profissionais com IA em poucos minutos!'
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) setCompletedSteps(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetch('/api/studio/effects')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.effects) && data.effects.length > 0) {
          setEffectsCatalog(data.effects);
        }
      })
      .catch(() => {});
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

  const featuredEffects = useMemo(() => {
    const found = FEATURED_EFFECT_IDS.map((id) => effectsCatalog.find((e) => e.id === id)).filter(
      (x): x is VideoEffectItem => Boolean(x)
    );
    return found.length > 0 ? found : effectsCatalog.slice(0, 6);
  }, [effectsCatalog]);

  const labEffect = useMemo(
    () =>
      effectsCatalog.find((e) => e.id === labEffectId) ||
      featuredEffects[0] ||
      effectsCatalog[0] ||
      null,
    [effectsCatalog, labEffectId, featuredEffects]
  );

  const labTextLayer = useMemo<AnimatedTextLayer>(
    () => ({
      id: 'guide-lab-caption',
      kind: 'caption',
      text: labCaptionText || 'Crie vídeos profissionais com IA!',
      position: { anchor: 'bottom', yPct: 84, maxWidthPx: 270, align: 'center' },
      timing: { startSec: 0.1, endSec: 4.6 },
      animation: { enterFx: 'pop-spring', emphasisFx: 'word-pop', exitFx: 'fade-out' },
      sync: { mode: 'speech-word' },
      themeId: labCaptionTheme,
      fontSizePx: 14,
      captionChunkSize: 4,
    }),
    [labCaptionText, labCaptionTheme]
  );

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8">
      {/* HERO BOAS-VINDAS */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-[#0a0a0a] to-zinc-950 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800/90 border border-zinc-700 text-zinc-200 text-xs font-bold">
              <BookOpen className="w-3.5 h-3.5 text-gold-400" />
              <span>Guia Prático da Plataforma • Linguagem Simples & Direta</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Aprenda a usar o Visual Studio em poucos minutos
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Aqui você entende sem complicação como cada ferramenta funciona, como as cores da sua
              marca e os 27 estilos transformam tudo em 1 clique, e como criar seus vídeos passo a
              passo com a ajuda da IA ou no Editor de Vídeo.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('laboratorio')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-extrabold text-xs shadow-lg hover:brightness-110 transition"
              >
                <Play className="w-3.5 h-3.5 fill-black" />
                <span>Testar Tudo Ao Vivo Agora</span>
              </button>
              <Link
                href="/create"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 font-bold text-xs transition"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Ir Criar um Vídeo</span>
              </Link>
            </div>
          </div>

          {/* Card de Progresso do Iniciante */}
          <div className="w-full lg:w-[330px] rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-200">Seu Progresso no Guia</span>
              <span className="text-xs font-mono font-bold text-gold-400">
                {completedCount}/{ONBOARDING_STEPS.length} passos ({progressPct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
              <div
                className="h-full bg-gradient-to-r from-gold-600 to-gold-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {completedCount === ONBOARDING_STEPS.length
                ? 'Parabéns! Você concluiu todos os passos básicos e já domina o estúdio!'
                : 'Marque os passos na aba "Passo a Passo" conforme for testando cada tela.'}
            </p>
            <div className="pt-2 border-t border-zinc-800/80 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center overflow-hidden p-1 shrink-0">
                {brandLogoUrl ? (
                  <img src={brandLogoUrl} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <Building2 className="w-4 h-4 text-zinc-400" />
                )}
              </div>
              <div className="min-w-0 text-[11px]">
                <span className="text-zinc-400 block">Marca selecionada agora:</span>
                <span className="font-bold text-zinc-100 truncate block">
                  {activeBrand ? activeBrand.name : 'Nenhuma (usando tema neutro prata/cinza)'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABAS PRINCIPAIS DO GUIA */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
        {[
          { id: 'mapa' as const, label: '1. O Mapa da Plataforma', icon: Layers },
          { id: 'passo-a-passo' as const, label: '2. Passo a Passo Prático', icon: CheckCircle2 },
          { id: 'laboratorio' as const, label: '3. Testador Ao Vivo (Interativo)', icon: Sparkles },
          { id: 'glossario' as const, label: '4. Glossário Simples & Dúvidas', icon: HelpCircle },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                active
                  ? 'bg-zinc-100 text-zinc-950 shadow'
                  : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white hover:border-zinc-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* ABA 1: O MAPA DA PLATAFORMA (CONCEITOS EM LINGUAGEM SUPER SIMPLES) */}
      {/* ================================================================= */}
      {activeTab === 'mapa' && (
        <div className="space-y-8">
          {/* Como a Marca Global funciona */}
          <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-gold-400" />
              <h2 className="text-lg font-black text-white">
                Como funciona a Marca Global no cabeçalho (1 clique muda tudo!)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              No canto superior direito você sempre vê a <strong>Marca ativa</strong> com a
              logomarca oficial dela. Ao trocar de marca lá em cima, a plataforma personaliza
              automaticamente as cores em tempo real em todas as prévias:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 p-4 space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-950 text-[10px] font-extrabold uppercase">
                  Com uma Marca selecionada
                </div>
                <ul className="text-xs text-zinc-200 space-y-1.5 pt-1">
                  <li>• <strong>Efeitos Visuais</strong> recebem as cores oficiais da marca</li>
                  <li>• <strong>Textos Animados & Legendas</strong> destacam palavras na cor da marca</li>
                  <li>• <strong>Temas, Estilos & Modelos de Vídeo</strong> já mostram tudo vestido na sua identidade</li>
                </ul>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-200 border border-zinc-700 text-[10px] font-extrabold uppercase">
                  Sem marca ou com paleta pausada
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed pt-1">
                  Se você pausar a chave de cores no menu da marca (ou ainda não cadastrou nenhuma
                  marca), toda a plataforma usa automaticamente a <strong>paleta neutra limpa</strong>{' '}
                  em prata, cinza, branco e preto — para você avaliar o movimento puro sem distrações.
                </p>
              </div>
            </div>
          </div>

          {/* As 6 Peças do Estúdio */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-black text-white">
                As 6 peças principais do estúdio (tudo que você precisa conhecer)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Cada item no menu lateral cuida de uma parte do vídeo. Tudo se encaixa junto sem
                você precisar configurar nada complicado.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {STUDIO_PIECES.map((piece) => {
                const Icon = piece.icon;
                return (
                  <div
                    key={piece.title}
                    className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-4 flex flex-col justify-between gap-4 hover:border-zinc-600 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center">
                          <Icon className="w-4 h-4 text-zinc-200" />
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[9.5px] font-bold text-zinc-300">
                          {piece.badge}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-white">{piece.title}</h3>
                      <p className="text-[11px] font-semibold text-gold-400">{piece.analogy}</p>
                      <p className="text-xs text-zinc-400 leading-relaxed">{piece.whatItDoes}</p>
                    </div>

                    <Link
                      href={piece.href}
                      className="inline-flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-bold text-zinc-200 transition"
                    >
                      <span>{piece.linkLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Como a IA Junta Tudo */}
          <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-6 space-y-4">
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-gold-400" />
              <span>Como a IA monta seu vídeo automaticamente em 4 passos</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  n: 'Passo 1',
                  t: 'Lê sua Marca e Estilo',
                  d: 'A IA pega sua logomarca, paleta de cores, tom de voz e o acabamento visual escolhido.',
                },
                {
                  n: 'Passo 2',
                  t: 'Escreve Roteiro e Voz',
                  d: 'Cria a fala em português natural e gera a narração neural com o tempo exato de cada palavra.',
                },
                {
                  n: 'Passo 3',
                  t: 'Escolhe Efeitos e Textos',
                  d: 'Monta a sequência de efeitos visuais e textos animados sem repetir o mesmo efeito seguido.',
                },
                {
                  n: 'Passo 4',
                  t: 'Sincroniza Áudio e Vídeo',
                  d: 'Trava legenda karaoke, trilha sonora e efeitos sonoros até gerar seu MP4 finalizado.',
                },
              ].map((item) => (
                <div
                  key={item.n}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-1.5"
                >
                  <span className="text-[10px] font-mono font-bold uppercase text-gold-400">
                    {item.n}
                  </span>
                  <h3 className="text-sm font-bold text-white">{item.t}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{item.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ABA 2: PASSO A PASSO PRÁTICO + CHECKLIST INTERATIVO               */}
      {/* ================================================================= */}
      {activeTab === 'passo-a-passo' && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-6 space-y-4">
            <div>
              <h2 className="text-lg font-black text-white">
                Checklist Prático: Do Zero ao Primeiro Vídeo (5 passos)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Clique na bolinha à esquerda para ir marcando cada passo que você já experimentou.
              </p>
            </div>

            <div className="space-y-3">
              {ONBOARDING_STEPS.map((st) => {
                const done = Boolean(completedSteps[st.id]);
                return (
                  <div
                    key={st.id}
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                      done
                        ? 'bg-zinc-900/50 border-zinc-700'
                        : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <button
                        type="button"
                        onClick={() => toggleStep(st.id)}
                        className="mt-0.5 shrink-0 text-zinc-400 hover:text-gold-400 transition"
                        title={done ? 'Desmarcar passo' : 'Marcar passo como concluído'}
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-gold-400" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] font-mono font-bold text-zinc-300">
                            PASSO {st.stepNum}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-semibold">
                            ~{st.timeHint}
                          </span>
                        </div>
                        <h3
                          className={`text-sm font-bold ${
                            done ? 'line-through text-zinc-400' : 'text-white'
                          }`}
                        >
                          {st.title}
                        </h3>
                        <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">
                          {st.simpleDesc}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={st.href}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-extrabold shrink-0 transition"
                    >
                      <span>{st.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Os 3 Caminhos de Criação */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-zinc-200">
                <Clapperboard className="w-3.5 h-3.5 text-gold-400" />
                <span>Caminho 1 · Mais Rápido</span>
              </div>
              <h3 className="text-base font-black text-white">Usar um Modelo Pronto</h3>
              <ol className="text-xs text-zinc-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Selecione sua marca no menu do topo.</li>
                <li>Entre em <strong>Modelos de Vídeo</strong> e escolha a duração (30s, 45s, 60s ou 90s).</li>
                <li>Teste trocar o Estilo Visual na hora na janela de prévia.</li>
                <li>Clique em <strong>Abrir no Editor</strong> para trocar os textos e renderizar.</li>
              </ol>
              <Link
                href="/templates"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-400 hover:underline pt-1"
              >
                <span>Abrir Modelos de Vídeo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-zinc-200">
                <Wand2 className="w-3.5 h-3.5 text-gold-400" />
                <span>Caminho 2 · Com IA</span>
              </div>
              <h3 className="text-base font-black text-white">Deixar a IA Planejar</h3>
              <ol className="text-xs text-zinc-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Clique no botão <strong>Criar</strong> no topo da tela.</li>
                <li>Escreva sua ideia em português normal (ex.: &quot;Explique em 45s os diferenciais do nosso produto&quot;).</li>
                <li>Escolha duração, estilo visual e o tema de legenda karaoke.</li>
                <li>Salve ou dispare o trabalho para a IA montar o roteiro e as cenas automaticamente.</li>
              </ol>
              <Link
                href="/create"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-400 hover:underline pt-1"
              >
                <span>Ir para Planejador /create</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-zinc-200">
                <Film className="w-3.5 h-3.5 text-gold-400" />
                <span>Caminho 3 · Controle Total</span>
              </div>
              <h3 className="text-base font-black text-white">Montar no Editor de Vídeo</h3>
              <ol className="text-xs text-zinc-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Abra o <strong>Editor de Vídeo</strong> (a partir de um modelo ou planejamento).</li>
                <li>Arraste clipes na Timeline e clique em qualquer bloco para editar títulos, textos animados e duração.</li>
                <li>Troque de marca ou estilo no topo do editor e veja a tela atualizar ao vivo.</li>
                <li>Clique em <strong>Renderizar</strong> ou baixe o <strong>Manifesto Offline v8.0</strong> na aba Saída.</li>
              </ol>
              <Link
                href="/video-editor"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-400 hover:underline pt-1"
              >
                <span>Abrir Editor de Vídeo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Dica rápida sobre Upload de Logomarca */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Upload className="w-5 h-5 text-zinc-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">
                  Dica prática: suba sua Logomarca e extraia as cores em 1 clique
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Em <strong>Minhas Marcas</strong> (<code>/brands</code>), clique em{' '}
                  <strong>Enviar Logo</strong> para subir seu arquivo PNG ou SVG direto do
                  computador. A plataforma detecta as 3 cores dominantes na hora e permite aplicar na
                  marca inteira em 1 clique!
                </p>
              </div>
            </div>
            <Link
              href="/brands"
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 shrink-0 text-center"
            >
              Enviar Minha Logo
            </Link>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ABA 3: TESTADOR INTERATIVO AO VIVO (EFEITO + ESTILO + LEGENDA)    */}
      {/* ================================================================= */}
      {activeTab === 'laboratorio' && (
        <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-black text-white">
              Testador Interativo: veja na prática Efeito + Estilo + Marca + Legenda!
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Mude o Estilo, o Efeito Visual, o Tema da Legenda e as Cores da Marca abaixo para ver
              ao vivo no palco 9:16 como tudo se combina instantaneamente.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-6 items-start">
            {/* Palco 9:16 Vivo */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative w-[290px] aspect-[9/16] rounded-2xl overflow-hidden border border-zinc-700 bg-[#09090B] shadow-2xl">
                {labEffect && (
                  <div className="absolute inset-0 z-0">
                    <EffectStageFrame
                      effectId={labEffect.id}
                      name={labEffect.name}
                      durationSec={labEffect.durationSec || 4.5}
                      htmlTemplate={labEffect.htmlTemplate}
                      cssTemplate={labEffect.cssTemplate}
                      gsapTimeline={labEffect.gsapTimeline}
                      activeStyle={labStyle}
                      brandPalette={effectiveBrandPalette}
                      mode="loop"
                    />
                  </div>
                )}

                {labShowCaption && (
                  <div className="absolute inset-0 z-20 pointer-events-none">
                    <AnimatedTextRuntime
                      layer={labTextLayer}
                      mode="loop"
                      loopDurationSec={4.8}
                      activeStyle={labStyle}
                      brandPalette={effectiveBrandPalette}
                    />
                  </div>
                )}
              </div>

              <div className="w-[290px] rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-[11px] text-zinc-400 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-200">Estilo ativo:</span>
                  <span className="text-gold-400 font-bold">{labStyle.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-200">Cores da Marca:</span>
                  <button
                    type="button"
                    onClick={() => setBrandThemeEnabled(!brandThemeEnabled)}
                    className="underline text-zinc-200 hover:text-white"
                  >
                    {activeBrand
                      ? brandThemeEnabled
                        ? `Ligada (${activeBrand.name})`
                        : 'Desligada (Neutro)'
                      : 'Sem marca (Neutro)'}
                  </button>
                </div>
              </div>
            </div>

            {/* Controles Simples do Laboratório */}
            <div className="space-y-5">
              {/* 1. Trocar Estilo */}
              <div className="space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-gold-400" />
                  1. Experimente trocar o Estilo Visual
                </span>
                <div className="flex flex-wrap gap-2">
                  {FEATURED_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setLabStyleId(st.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        labStyleId === st.id
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Trocar Efeito Visual */}
              <div className="space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-zinc-400" />
                  2. Escolha um Efeito Visual para testar
                </span>
                <div className="flex flex-wrap gap-2">
                  {featuredEffects.map((fx) => (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => setLabEffectId(fx.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        labEffect?.id === fx.id
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      {fx.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Tema da Legenda */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-zinc-400" />
                    3. Estilo da Legenda Karaoke (10 temas)
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={labShowCaption}
                      onChange={(e) => setLabShowCaption(e.target.checked)}
                      className="accent-zinc-200"
                    />
                    Mostrar legenda
                  </label>
                </div>
                <select
                  value={labCaptionTheme}
                  onChange={(e) => setLabCaptionTheme(e.target.value as CaptionThemeId)}
                  disabled={!labShowCaption}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white disabled:opacity-40"
                >
                  {Object.values(CAPTION_THEMES).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Frase da Legenda */}
              <label className="block space-y-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-300">
                  4. Digite sua própria frase para testar na legenda:
                </span>
                <input
                  type="text"
                  value={labCaptionText}
                  onChange={(e) => setLabCaptionText(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-zinc-500"
                />
              </label>

              <div className="pt-1 flex flex-wrap gap-2">
                <Link
                  href="/animated-texts"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200"
                >
                  <span>Testar com Voz Neural Real (Edge TTS)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/templates"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-extrabold"
                >
                  <span>Ver Modelos Prontos</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ABA 4: GLOSSÁRIO SEM COMPLICAÇÃO & PERGUNTAS FREQUENTES           */}
      {/* ================================================================= */}
      {activeTab === 'glossario' && (
        <div className="space-y-8">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-black text-white">
                Glossário Sem Complicação (o que significa cada nome na tela)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Explicações diretas em português claro para qualquer termo que aparecer no estúdio.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {SIMPLE_GLOSSARY.map((item) => (
                <div
                  key={item.term}
                  className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-4 space-y-2"
                >
                  <h3 className="text-sm font-black text-white">{item.term}</h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">{item.meaning}</p>
                  <p className="text-[10px] font-mono text-zinc-500 pt-1 border-t border-zinc-900">
                    Onde aparece: {item.whereUsed}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-6 space-y-3">
            <h2 className="text-lg font-black text-white mb-2">Perguntas Frequentes</h2>
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-zinc-900/60 transition"
                  >
                    <span className="text-xs sm:text-sm font-bold text-white">{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs text-zinc-300 leading-relaxed border-t border-zinc-900 pt-3">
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
