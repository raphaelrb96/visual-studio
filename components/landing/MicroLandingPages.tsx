'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Gift,
  HelpCircle,
  Layers,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';

export type LandingTarget = 'agency' | 'saas' | 'personal';

interface PricingTier {
  name: string;
  price: string;
  period: string;
  badge?: string;
  description: string;
  features: string[];
  highlighted?: boolean;
  cta: string;
}

interface LandingConfig {
  badge: string;
  icon: 'crown' | 'layers' | 'gift';
  headline: string;
  headlineHighlight: string;
  subheadline: string;
  videoTitle: string;
  videoSubtitle: string;
  anchoringTitle: string;
  anchoringLeft: { label: string; value: string; note: string };
  anchoringRight: { label: string; value: string; note: string };
  benefits: { title: string; desc: string }[];
  pricingTitle: string;
  pricingSubtitle: string;
  tiers: PricingTier[];
  faqs: { q: string; a: string }[];
}

const LANDING_CONFIGS: Record<LandingTarget, LandingConfig> = {
  agency: {
    badge: 'Agência Vídeo Turbo • Recorrência Mensal',
    icon: 'crown',
    headline: 'Vídeos prontos todo mês para sua empresa',
    headlineHighlight: 'vender todos os dias.',
    subheadline:
      'Você preenche suas preferências, agenda a data de entrega e recebe vídeos com qualidade de estúdio prontos para anúncios e redes sociais — sem equipe fixa.',
    videoTitle: 'Veja na prática como entregamos seus vídeos',
    videoSubtitle: 'Exemplo real de produção corporativa com locução, legendas dinâmicas e ritmo de alta retenção.',
    anchoringTitle: 'Por que empresários escolhem a recorrência Vídeo Turbo?',
    anchoringLeft: {
      label: 'Editor CLT + Encargos + Gestão',
      value: 'R$ 4.500+/mês',
      note: 'Salário, impostos, equipamentos, férias e tempo perdido gerenciando.',
    },
    anchoringRight: {
      label: 'Agência Vídeo Turbo (Recorrente)',
      value: 'A partir de R$ 997/mês',
      note: 'Vídeos prontos no prazo agendado, qualidade de estúdio e zero dor de cabeça.',
    },
    benefits: [
      {
        title: 'Entrega Agendada no Prazo',
        desc: 'Defina as datas do mês e receba seus vídeos prontos no calendário combinado.',
      },
      {
        title: 'Foco Total em Conversão',
        desc: 'Roteiros estruturados para anúncios, Reels e campanhas que geram vendas.',
      },
      {
        title: 'Identidade da Sua Marca',
        desc: 'Cores, fontes, tom de voz e posicionamento aplicados em cada produção.',
      },
      {
        title: 'Sem Fidelidade Engessada',
        desc: 'Cancele ou ajuste seu pacote mensal quando quiser, com total transparência.',
      },
    ],
    pricingTitle: 'Planos Mensais para Empresas',
    pricingSubtitle: 'Escolha o volume ideal de vídeos prontos para o seu negócio.',
    tiers: [
      {
        name: 'Empresa Essencial',
        price: 'R$ 997',
        period: '/mês',
        description: 'Ideal para manter presença constante e anúncios ativos.',
        features: [
          '4 vídeos prontos por mês',
          'Formulário de preferências + agendamento',
          'Locução neural e legendas dinâmicas',
          'Entrega em 9:16 e 16:9',
        ],
        cta: 'Contratar Essencial',
      },
      {
        name: 'Empresa Growth',
        price: 'R$ 1.897',
        period: '/mês',
        badge: 'Mais Escolhido',
        highlighted: true,
        description: 'Para empresas que escalam tráfego pago e conteúdo semanal.',
        features: [
          '10 vídeos prontos por mês',
          'Prioridade na agenda de entregas',
          'Variações de gancho para testes A/B',
          'Suporte dedicado via WhatsApp',
        ],
        cta: 'Contratar Growth',
      },
    ],
    faqs: [
      {
        q: 'Como funciona o envio das minhas preferências?',
        a: 'Logo após assinar, você preenche um formulário rápido com o objetivo do vídeo, público e referências, e já escolhe a data de entrega.',
      },
      {
        q: 'Posso solicitar ajustes se precisar?',
        a: 'Sim! Cada vídeo conta com rodada de revisão para garantir que saia exatamente como você deseja.',
      },
      {
        q: 'Tem multa de cancelamento?',
        a: 'Não. A recorrência é mensal e você pode pausar ou cancelar quando quiser.',
      },
    ],
  },
  saas: {
    badge: 'Plataforma Vídeo Turbo • Assinatura do Estúdio',
    icon: 'layers',
    headline: 'Controle total para criar vídeos',
    headlineHighlight: 'em tempo real.',
    subheadline:
      'Acesse o estúdio completo: edite modelos, fontes, personagens, cenários e efeitos manualmente na plataforma e receba o resultado na hora.',
    videoTitle: 'Conheça o Estúdio Vídeo Turbo por dentro',
    videoSubtitle: 'Veja como personalizar cenas, textos animados e exportar em segundos.',
    anchoringTitle: 'Tudo o que você precisa em um único estúdio',
    anchoringLeft: {
      label: 'Várias ferramentas separadas',
      value: 'R$ 600+/mês',
      note: 'Assinatura de editor + banco de áudio + gerador de voz + legendas.',
    },
    anchoringRight: {
      label: 'Assinatura Vídeo Turbo',
      value: 'A partir de R$ 97/mês',
      note: 'Estúdio completo unificado com renderização rápida e biblioteca liberada.',
    },
    benefits: [
      {
        title: 'Edição em Tempo Real',
        desc: 'Altere textos, fontes, cores e posições com prévia instantânea na tela.',
      },
      {
        title: 'Modelos & Personagens 2D/2.5D',
        desc: 'Biblioteca completa pronta para adaptar ao seu nicho ou cliente.',
      },
      {
        title: 'Voz Neural + Efeitos Sonoros',
        desc: 'Narração natural em português sincronizada automaticamente com as legendas.',
      },
      {
        title: 'Multi-Formato Nativo',
        desc: 'Exporte em 9:16 (Reels/TikTok), 16:9 (YouTube) ou 1:1 sem perder enquadramento.',
      },
    ],
    pricingTitle: 'Planos de Assinatura da Plataforma',
    pricingSubtitle: 'Comece hoje e tenha liberdade total para produzir.',
    tiers: [
      {
        name: 'Criador Pro',
        price: 'R$ 97',
        period: '/mês',
        description: 'Para criadores e empreendedores que produzem semanalmente.',
        features: [
          'Acesso completo ao Estúdio',
          'Até 15 exportações em HD/mês',
          'Todos os modelos e fontes liberados',
          'Sem marca d’água',
        ],
        cta: 'Assinar Criador Pro',
      },
      {
        name: 'Estúdio Ilimitado',
        price: 'R$ 197',
        period: '/mês',
        badge: 'Melhor Custo-Benefício',
        highlighted: true,
        description: 'Para agências, social medias e quem produz em alta escala.',
        features: [
          'Exportações ilimitadas em Full HD',
          'Múltiplas marcas e paletas salvas',
          'Renderização prioritária na nuvem',
          'Acesso antecipado a novos estilos',
        ],
        cta: 'Assinar Estúdio Ilimitado',
      },
    ],
    faqs: [
      {
        q: 'Preciso instalar algum programa pesado?',
        a: 'Não. Tudo roda direto no navegador, com renderização em nuvem.',
      },
      {
        q: 'Posso usar os vídeos para clientes?',
        a: 'Sim! Especialmente no plano Estúdio Ilimitado, você pode gerenciar múltiplas marcas.',
      },
      {
        q: 'Posso cancelar quando quiser?',
        a: 'Sim, assinatura mensal sem fidelidade.',
      },
    ],
  },
  personal: {
    badge: 'Vídeo Turbo Pessoal • Pagamento Único',
    icon: 'gift',
    headline: 'Surpreenda quem você ama com um',
    headlineHighlight: 'vídeo inesquecível.',
    subheadline:
      'Pacote único para família, amigos, aniversários e personagens mandando homenagens especiais — pronto em minutos para enviar no WhatsApp.',
    videoTitle: 'Veja a reação que um vídeo especial causa',
    videoSubtitle: 'Homenagens personalizadas com nome, música, personagens e mensagem exclusiva.',
    anchoringTitle: 'Um presente único que fica guardado para sempre',
    anchoringLeft: {
      label: 'Presente comum que se esquece',
      value: 'R$ 120+',
      note: 'Flores ou lembranças genéricas sem personalização emocional.',
    },
    anchoringRight: {
      label: 'Pacote Vídeo Turbo Pessoal',
      value: 'A partir de R$ 39 (único)',
      note: 'Pagamento único, sem mensalidade, pronto para emocionar no WhatsApp.',
    },
    benefits: [
      {
        title: 'Pagamento Único (Sem Mensalidade)',
        desc: 'Você paga apenas pelo pacote que escolher, sem nenhuma cobrança recorrente.',
      },
      {
        title: 'Personagens & Homenagens',
        desc: 'Escolha personagens animados e mensagens emocionantes para qualquer ocasião.',
      },
      {
        title: 'Personalizado com Nome',
        desc: 'O vídeo chama a pessoa pelo nome e traz a sua mensagem especial.',
      },
      {
        title: 'Pronto para WhatsApp',
        desc: 'Baixe direto no celular em alta qualidade e compartilhe no grupo da família.',
      },
    ],
    pricingTitle: 'Pacotes Únicos — Sem Mensalidade',
    pricingSubtitle: 'Escolha seu pacote, personalize e receba em minutos.',
    tiers: [
      {
        name: 'Pacote 1 Vídeo Especial',
        price: 'R$ 39',
        period: 'pagamento único',
        description: 'Perfeito para uma homenagem ou aniversário especial.',
        features: [
          '1 vídeo personalizado completo',
          'Escolha de personagem e tema',
          'Música e voz em português',
          'Download em HD para WhatsApp',
        ],
        cta: 'Comprar 1 Vídeo',
      },
      {
        name: 'Combo Família (3 Vídeos)',
        price: 'R$ 79',
        period: 'pagamento único',
        badge: 'Mais Vantajoso',
        highlighted: true,
        description: 'Economize garantindo vídeos para várias datas e pessoas.',
        features: [
          '3 vídeos personalizados completos',
          'Use quando quiser (não expira)',
          'Todos os personagens liberados',
          'Entrega prioritária em HD',
        ],
        cta: 'Comprar Combo 3 Vídeos',
      },
    ],
    faqs: [
      {
        q: 'Vou pagar alguma mensalidade depois?',
        a: 'Nunca! Esta opção é 100% pagamento único. Você paga uma vez pelo seu pacote e pronto.',
      },
      {
        q: 'Em quanto tempo o vídeo fica pronto?',
        a: 'Em poucos minutos após preencher o nome e a mensagem, seu vídeo já fica disponível para baixar.',
      },
      {
        q: 'Consigo fazer pelo celular?',
        a: 'Sim, todo o processo funciona perfeitamente no celular e você baixa direto para o WhatsApp.',
      },
    ],
  },
};

export function MicroLandingPage({
  target,
  registerHref,
  onBack,
}: {
  target: LandingTarget;
  registerHref: string;
  onBack: () => void;
}) {
  const cfg = LANDING_CONFIGS[target];

  const IconComponent =
    cfg.icon === 'crown' ? Crown : cfg.icon === 'layers' ? Layers : Gift;

  return (
    <div className="w-full max-w-5xl mx-auto animate-in fade-in zoom-in-95 duration-300 space-y-14 pb-8">
      {/* Botão Voltar */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-gold-300 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para opções
        </button>
      </div>

      {/* 1. HERO IMERSIVO (Dourado + Prata) */}
      <section className="text-center p-8 sm:p-12 rounded-3xl bg-gradient-to-b from-zinc-900/95 via-[#0c0c0c] to-[#070707] border border-gold-500/35 shadow-2xl shadow-gold-500/10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-gold-500/15 via-zinc-300/10 to-gold-500/15 border border-gold-500/35 text-gold-300 text-xs font-bold mb-6">
          <IconComponent className="w-4 h-4 text-gold-400" />
          <span>{cfg.badge}</span>
        </div>

        <h2 className="text-3xl sm:text-5xl font-black text-white leading-[1.12] max-w-3xl mx-auto">
          {cfg.headline}{' '}
          <span className="bg-gradient-to-r from-gold-400 via-zinc-200 to-gold-400 bg-clip-text text-transparent">
            {cfg.headlineHighlight}
          </span>
        </h2>

        <p className="mt-5 text-base sm:text-lg text-zinc-300 max-w-2xl mx-auto leading-relaxed">
          {cfg.subheadline}
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href={registerHref}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-9 py-4 rounded-2xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:from-gold-500 hover:to-gold-300 text-black font-extrabold text-base shadow-xl shadow-gold-600/30 transition-all hover:scale-[1.02]"
          >
            <Wand2 className="w-5 h-5" />
            <span>Quero Começar Agora</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 2. SEÇÃO DE VÍDEO */}
      <section className="p-6 sm:p-10 rounded-3xl bg-zinc-900/70 border border-zinc-700/60">
        <div className="text-center max-w-2xl mx-auto mb-6">
          <span className="text-[11px] font-bold uppercase tracking-widest text-gold-400">
            Demonstração
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-white mt-1">
            {cfg.videoTitle}
          </h3>
          <p className="text-sm text-zinc-400 mt-2">{cfg.videoSubtitle}</p>
        </div>

        <div className="relative aspect-video max-w-3xl mx-auto rounded-2xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-black border border-gold-500/30 flex flex-col items-center justify-center overflow-hidden group">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.12),transparent_65%)]" />
          <div className="relative z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-r from-gold-500 to-gold-300 text-black flex items-center justify-center shadow-2xl shadow-gold-500/40 group-hover:scale-110 transition-transform">
            <Play className="w-7 h-7 fill-black ml-1" />
          </div>
          <span className="relative z-10 mt-4 text-xs font-semibold text-zinc-300">
            Prévia oficial • Qualidade de Estúdio Vídeo Turbo
          </span>
        </div>
      </section>

      {/* 3. SEÇÃO DE ANCORAGEM */}
      <section className="p-6 sm:p-10 rounded-3xl bg-gradient-to-b from-zinc-900/80 to-zinc-950 border border-zinc-800">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Comparativo de Valor
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-white mt-1">
            {cfg.anchoringTitle}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-6 rounded-2xl bg-zinc-950/80 border border-zinc-800 text-left">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Modelo Tradicional
            </span>
            <h4 className="text-lg font-bold text-zinc-300 mt-1">
              {cfg.anchoringLeft.label}
            </h4>
            <p className="text-2xl font-black text-zinc-400 line-through mt-2">
              {cfg.anchoringLeft.value}
            </p>
            <p className="text-xs sm:text-sm text-zinc-500 mt-3 leading-relaxed">
              {cfg.anchoringLeft.note}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-gradient-to-b from-gold-500/15 to-zinc-900 border border-gold-500/50 text-left shadow-lg shadow-gold-500/10">
            <span className="text-xs font-bold uppercase tracking-wider text-gold-400">
              Com Vídeo Turbo
            </span>
            <h4 className="text-lg font-bold text-white mt-1">
              {cfg.anchoringRight.label}
            </h4>
            <p className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-gold-300 to-zinc-100 bg-clip-text text-transparent mt-2">
              {cfg.anchoringRight.value}
            </p>
            <p className="text-xs sm:text-sm text-zinc-300 mt-3 leading-relaxed">
              {cfg.anchoringRight.note}
            </p>
          </div>
        </div>
      </section>

      {/* 4. SEÇÃO DE BENEFÍCIOS E VANTAGENS */}
      <section>
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-[11px] font-bold uppercase tracking-widest text-gold-400">
            Vantagens Exclusivas
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-white mt-1">
            Tudo pensado para você ter resultado rápido
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {cfg.benefits.map((b) => (
            <div
              key={b.title}
              className="p-6 rounded-2xl bg-zinc-900/75 border border-zinc-800 hover:border-gold-500/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 mb-2">
                <CheckCircle2 className="w-5 h-5 text-gold-400 shrink-0" />
                <h4 className="text-base font-bold text-white">{b.title}</h4>
              </div>
              <p className="text-sm text-zinc-400 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. SEÇÃO DE PREÇO */}
      <section className="p-6 sm:p-10 rounded-3xl bg-zinc-900/60 border border-zinc-800">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-[11px] font-bold uppercase tracking-widest text-gold-400">
            Investimento
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-white mt-1">
            {cfg.pricingTitle}
          </h3>
          <p className="text-sm text-zinc-400 mt-2">{cfg.pricingSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cfg.tiers.map((tier) => (
            <div
              key={tier.name}
              className={`p-7 rounded-3xl flex flex-col justify-between ${
                tier.highlighted
                  ? 'bg-gradient-to-b from-gold-500/15 via-zinc-900 to-zinc-950 border-2 border-gold-500/60 shadow-xl shadow-gold-500/10'
                  : 'bg-zinc-950/90 border border-zinc-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-xl font-extrabold text-white">{tier.name}</h4>
                  {tier.badge && (
                    <span className="text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-gradient-to-r from-gold-500 to-gold-300 text-black">
                      {tier.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-zinc-400 mb-5">{tier.description}</p>

                <div className="flex items-baseline gap-1.5 mb-6">
                  <span className="text-3xl sm:text-4xl font-black text-white">
                    {tier.price}
                  </span>
                  <span className="text-xs font-semibold text-zinc-400">{tier.period}</span>
                </div>

                <ul className="space-y-3 mb-8">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2.5 text-sm text-zinc-300">
                      <Check className="w-4 h-4 text-gold-400 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={registerHref}
                className={`w-full py-3.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                  tier.highlighted
                    ? 'bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:from-gold-500 hover:to-gold-300 text-black shadow-lg shadow-gold-500/25'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700'
                }`}
              >
                <span>{tier.cta}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* 6. SEÇÃO DE DÚVIDAS (FAQ) */}
      <section className="p-6 sm:p-10 rounded-3xl bg-zinc-950/80 border border-zinc-800">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Tire suas dúvidas
          </span>
          <h3 className="text-2xl sm:text-3xl font-black text-white mt-1">
            Perguntas Frequentes
          </h3>
        </div>

        <div className="space-y-4 max-w-3xl mx-auto">
          {cfg.faqs.map((faq) => (
            <div
              key={faq.q}
              className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800"
            >
              <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-gold-400 shrink-0" />
                <span>{faq.q}</span>
              </h4>
              <p className="text-xs sm:text-sm text-zinc-400 mt-2 leading-relaxed pl-6">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
