'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';

interface WorkflowStage {
  id: number;
  title: string;
  short: string;
  desc: string;
  href: string;
  linkLabel: string;
  color: string;
  zone: 'front' | 'back';
}

const STAGES: WorkflowStage[] = [
  {
    id: 1,
    title: '1. Preparar Máquina',
    short: 'Conectar estúdio',
    desc: 'Você conecta o seu computador ao estúdio uma única vez para que ele consiga criar vídeos usando a sua própria máquina.',
    href: '/settings',
    linkLabel: 'Ir para Configurações',
    color: '#38BDF8',
    zone: 'front',
  },
  {
    id: 2,
    title: '2. Identidade da Marca',
    short: 'Cores e voz',
    desc: 'Cadastre sua marca com as cores oficiais, o tom de voz e a locução certa para cada vídeo sair com a sua cara.',
    href: '/brands',
    linkLabel: 'Ver Marcas',
    color: '#60A5FA',
    zone: 'front',
  },
  {
    id: 3,
    title: '3. Mídias & Favoritos',
    short: 'Fotos e sons',
    desc: 'Todas as mídias exclusivas da marca entram automaticamente; nas globais, só entram as trilhas e efeitos marcados com estrela.',
    href: '/media',
    linkLabel: 'Abrir Biblioteca',
    color: '#FBBF24',
    zone: 'front',
  },
  {
    id: 4,
    title: '4. Planejamento',
    short: 'Turbo ou Manual',
    desc: 'Revise as ideias de vídeos futuros e escolha se quer rodar tudo direto (Turbo) ou aprovar cada etapa com calma (Manual).',
    href: '/planning',
    linkLabel: 'Abrir Planejamento',
    color: '#A5B4FC',
    zone: 'front',
  },
  {
    id: 5,
    title: '5. Iniciar Trabalho',
    short: 'Enviar para fila',
    desc: 'Com um clique, os vídeos escolhidos entram na fila de produção e você copia o cartão leve para colar na sua IA local.',
    href: '/engine',
    linkLabel: 'Ver Trabalhos',
    color: '#38BDF8',
    zone: 'front',
  },
  {
    id: 6,
    title: '6. Roteiro & Gancho',
    short: 'Melhorar história',
    desc: 'A IA melhora o texto para prender a atenção logo nos primeiros segundos e planeja onde cada animação e som vão entrar.',
    href: '/engine',
    linkLabel: 'Acompanhar',
    color: '#C084FC',
    zone: 'back',
  },
  {
    id: 7,
    title: '7. Visuais & Cenas',
    short: 'Fotos e vídeos',
    desc: 'O motor cria imagens inéditas na paleta da marca, usa suas mídias exclusivas e busca vídeos de apoio que combinam com a fala.',
    href: '/engine',
    linkLabel: 'Acompanhar',
    color: '#3B82F6',
    zone: 'back',
  },
  {
    id: 8,
    title: '8. Trilha & Efeitos',
    short: 'Música e sons',
    desc: 'Encaixa uma trilha sonora contínua no fundo com voz em ritmo natural e dispara os efeitos sonoros favoritos no tempo certo.',
    href: '/media',
    linkLabel: 'Ver Sons',
    color: '#F472B6',
    zone: 'back',
  },
  {
    id: 9,
    title: '9. Camadas & Legendas',
    short: 'Animação viva',
    desc: 'Monta cenários em movimento com cards, destaques e elementos animados a cada segundo + legendas interativas na paleta da marca.',
    href: '/engine',
    linkLabel: 'Ver Progresso',
    color: '#38BDF8',
    zone: 'back',
  },
  {
    id: 10,
    title: '10. Vídeo Pronto',
    short: 'Assistir e baixar',
    desc: 'O vídeo final aparece pronto na sua galeria para assistir, baixar e postar — e a fila já puxa o próximo sozinha.',
    href: '/videos',
    linkLabel: 'Ver Vídeos Prontos',
    color: '#34D399',
    zone: 'back',
  },
];

export default function Workflow3DMap() {
  const [activeId, setActiveId] = useState<number>(1);
  const activeStage = STAGES.find((s) => s.id === activeId) || STAGES[0];

  const renderStageNode = (stage: WorkflowStage, x: number, y: number) => {
    const isActive = stage.id === activeId;
    return (
      <g
        key={stage.id}
        onClick={() => setActiveId(stage.id)}
        transform={`translate(${x}, ${y})`}
        className="cursor-pointer"
      >
        {/* Base 3D Isométrica */}
        <polygon
          points="90,96 168,58 90,20 12,58"
          fill={isActive ? '#172554' : '#0F172A'}
          stroke={stage.color}
          strokeWidth={isActive ? '2.2' : '1.2'}
        />
        <polygon
          points="12,58 90,96 90,112 12,74"
          fill="#090E1A"
          stroke="#1E293B"
        />
        <polygon
          points="90,96 168,58 168,74 90,112"
          fill="#111C33"
          stroke="#1E293B"
        />

        {/* Cubo 3D flutuante */}
        <polygon
          points="90,10 120,25 90,40 60,25"
          fill={stage.color}
          opacity={isActive ? '0.96' : '0.78'}
        />
        <polygon
          points="60,25 90,40 90,66 60,51"
          fill={stage.color}
          opacity="0.45"
        />
        <polygon
          points="90,40 120,25 120,51 90,66"
          fill={stage.color}
          opacity="0.68"
        />
        <text
          x="90"
          y="30"
          textAnchor="middle"
          fill="#070B14"
          fontSize="13"
          fontWeight="900"
        >
          {stage.id}
        </text>

        {/* Rótulo */}
        <rect
          x="8"
          y="120"
          width="164"
          height="42"
          rx="10"
          fill={isActive ? '#111C33' : '#0B101D'}
          stroke={isActive ? stage.color : '#1E293B'}
          strokeWidth={isActive ? '1.5' : '1'}
        />
        <text
          x="90"
          y="138"
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="12"
          fontWeight="700"
        >
          {stage.title}
        </text>
        <text
          x="90"
          y="154"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="11"
        >
          {stage.short}
        </text>
      </g>
    );
  };

  // Linha 1: 1 -> 2 -> 3 -> 4 -> 5 (esquerda para direita)
  const topRow = STAGES.slice(0, 5);
  // Linha 2 (Ziguezague real): 10 <- 9 <- 8 <- 7 <- 6 (direita para esquerda, continuando direto do 5 para o 6!)
  const bottomRowZigzag = [...STAGES.slice(5, 10)].reverse();

  return (
    <div className="p-6 rounded-3xl bg-[#0b101d] border border-slate-800/90 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Como Funciona o Estúdio
          </span>
          <h2 className="text-lg font-black text-white mt-0.5">
            As 10 Etapas do Workflow &amp; Camada de Bastidores
          </h2>
        </div>
        <span className="text-xs text-slate-400">
          Clique em qualquer etapa para ver os detalhes
        </span>
      </div>

      {/* Ilustração 2D com Elementos 3D: Parte Superior (Workflow Ziguezague) + Parte Inferior (Camada Background Front ↔ Nuvem ↔ Back-End) */}
      <div className="overflow-x-auto rounded-2xl bg-[#070B14] border border-slate-800/80 p-3">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 1160 660"
          className="w-full min-w-[820px] h-auto select-none"
        >
          <defs>
            <pattern id="dashGrid" width="36" height="36" patternUnits="userSpaceOnUse">
              <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#1E293B" strokeWidth="0.5" opacity="0.4" />
            </pattern>
            <linearGradient id="bgStripGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#082F49" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#1E1B4B" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#064E3B" stopOpacity="0.32" />
            </linearGradient>
          </defs>

          <rect width="1160" height="660" rx="16" fill="#070B14" />
          <rect width="1160" height="660" rx="16" fill="url(#dashGrid)" />

          {/* ==================== PARTE SUPERIOR: WORKFLOW (10 ETAPAS EM ZIGUEZAGUE) ==================== */}
          <text x="36" y="28" fill="#38BDF8" fontSize="12" fontWeight="800" letterSpacing="1.2">
            PARTE SUPERIOR • WORKFLOW DE PRODUÇÃO (1 → 5 → 6 → 10)
          </text>

          {/* Trilha Ziguezague Real: 1 -> 5 (topo), curva suave à direita de 5 -> 6, e volta 6 -> 10 (direita para esquerda) */}
          <path
            d="M 125 98 L 1025 98 C 1110 98, 1110 296, 1025 296 L 125 296"
            fill="none"
            stroke="#1E293B"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M 125 98 L 1025 98 C 1110 98, 1110 296, 1025 296 L 125 296"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeDasharray="8 8"
            strokeLinecap="round"
          />

          {/* Linha 1: Etapas 1 a 5 (Esq -> Dir) */}
          {topRow.map((st, idx) => renderStageNode(st, 35 + idx * 225, 42))}

          {/* Linha 2: Etapas 10 a 6 (Ziguezague: 6 fica à direita abaixo do 5, terminando no 10 à esquerda) */}
          {bottomRowZigzag.map((st, idx) => renderStageNode(st, 35 + idx * 225, 240))}

          {/* Divisor Visual entre Workflow (Superior) e Background (Inferior) */}
          <line x1="36" y1="432" x2="1124" y2="432" stroke="#1E293B" strokeWidth="1.5" strokeDasharray="6 6" />

          {/* ==================== PARTE INFERIOR: CAMADA BACKGROUND (FRONT-END ↔ NUVEM ↔ BACK-END) ==================== */}
          <rect x="30" y="452" width="1100" height="186" rx="18" fill="url(#bgStripGrad)" stroke="#1E293B" strokeWidth="1.5" />
          <text x="54" y="480" fill="#94A3B8" fontSize="12" fontWeight="800" letterSpacing="1.2">
            PARTE INFERIOR • BASTIDORES (COMO O NAVEGADOR E SUA MÁQUINA TRABALHAM JUNTOS)
          </text>

          {/* Conectores entre os 3 pilares do Background */}
          <path
            d="M 355 562 L 435 562 M 725 562 L 805 562"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="3"
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
          <polygon points="435,556 447,562 435,568" fill="#38BDF8" />
          <polygon points="805,556 817,562 805,568" fill="#34D399" />

          {/* Pilar 1 (Front-End no Navegador) */}
          <g transform="translate(54, 498)">
            <rect width="300" height="122" rx="14" fill="#0B1221" stroke="#38BDF8" strokeOpacity="0.45" />
            {/* Mini Monitor 3D Isométrico */}
            <polygon points="44,34 78,18 78,56 44,72" fill="#0E294B" stroke="#38BDF8" strokeWidth="1.5" />
            <polygon points="22,62 56,46 88,62 54,78" fill="#1E293B" stroke="#3B82F6" strokeWidth="1" />
            <text x="102" y="34" fill="#38BDF8" fontSize="13" fontWeight="800">Front-End (Navegador)</text>
            <text x="102" y="54" fill="#CBD5E1" fontSize="11.5">• Configura marca e favoritos</text>
            <text x="102" y="72" fill="#CBD5E1" fontSize="11.5">• Escolhe Turbo ou Manual</text>
            <text x="102" y="90" fill="#CBD5E1" fontSize="11.5">• Aprova etapas e baixa MP4</text>
          </g>

          {/* Pilar 2 (Nuvem & Fila Viva) */}
          <g transform="translate(448, 498)">
            <rect width="276" height="122" rx="14" fill="#0B1221" stroke="#818CF8" strokeOpacity="0.5" />
            {/* Mini Servidor/Banco 3D */}
            <polygon points="50,24 78,37 50,50 22,37" fill="#6366F1" opacity="0.9" />
            <polygon points="22,37 50,50 50,78 22,65" fill="#312E81" />
            <polygon points="50,50 78,37 78,65 50,78" fill="#4338CA" />
            <text x="94" y="34" fill="#A5B4FC" fontSize="13" fontWeight="800">Nuvem &amp; Fila Viva</text>
            <text x="94" y="54" fill="#CBD5E1" fontSize="11.5">• Guarda mídias da marca</text>
            <text x="94" y="72" fill="#CBD5E1" fontSize="11.5">• Organiza a fila de vídeos</text>
            <text x="94" y="90" fill="#CBD5E1" fontSize="11.5">• Transmite logs ao vivo</text>
          </g>

          {/* Pilar 3 (Back-End na Sua Máquina) */}
          <g transform="translate(818, 498)">
            <rect width="290" height="122" rx="14" fill="#0B1221" stroke="#34D399" strokeOpacity="0.45" />
            {/* Mini Cubo Motor Local 3D */}
            <polygon points="48,22 76,36 48,50 20,36" fill="#34D399" opacity="0.9" />
            <polygon points="20,36 48,50 48,78 20,64" fill="#065F46" />
            <polygon points="48,50 76,36 76,64 48,78" fill="#059669" />
            <text x="92" y="34" fill="#34D399" fontSize="13" fontWeight="800">Back-End (Sua Máquina)</text>
            <text x="92" y="54" fill="#CBD5E1" fontSize="11.5">• Cria roteiro e imagens IA</text>
            <text x="92" y="72" fill="#CBD5E1" fontSize="11.5">• Anima camadas + legendas</text>
            <text x="92" y="90" fill="#CBD5E1" fontSize="11.5">• Renderiza e puxa o próximo</text>
          </g>
        </svg>
      </div>

      {/* Painel de Explicação Simples da Etapa Selecionada */}
      <div className="p-4 rounded-2xl bg-[#0e1526] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeStage.color }}
            />
            <h3 className="text-sm font-bold text-white">{activeStage.title}</h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-bold text-slate-300">
              {activeStage.zone === 'front' ? 'No Navegador' : 'Na Sua Máquina'}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{activeStage.desc}</p>
        </div>

        <Link
          href={activeStage.href}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 border border-slate-700 shrink-0 transition-colors"
        >
          {activeStage.linkLabel}
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
