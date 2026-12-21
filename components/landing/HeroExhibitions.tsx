'use client';

import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Film,
  Layers,
  Mic,
  Play,
  Send,
  Sliders,
  Sparkles,
  Volume2,
} from 'lucide-react';

const WAVE_BARS = [
  24, 52, 36, 78, 92, 48, 30, 68, 86, 60, 34, 72, 95, 58, 28, 62, 80, 44, 26, 56, 74, 40,
];

/**
 * EXIBIÇÃO 1 (/agencia): Painel Executivo de Entregas Agendadas + Monitor Cinema B2B
 * Paleta: Dourado Metálico + Preto Obsidiana + Prata Escovado
 */
export function AgencyHeroExhibition() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 140);
    return () => clearInterval(id);
  }, []);

  const activeRow = Math.floor(tick / 18) % 3;
  const progress = ((tick % 54) / 54) * 100;
  const frames = String((tick * 3) % 24).padStart(2, '0');
  const secs = String(Math.floor((tick * 3) / 24) % 60).padStart(2, '0');

  const deliveries = [
    { day: 'SEG 04', title: 'Criativo Tráfego Pago #01', format: '9:16 HD' },
    { day: 'QUA 06', title: 'Vídeo Institucional Vendas', format: '16:9 4K' },
    { day: 'SEX 08', title: 'Reels Prova Social & Oferta', format: '9:16 HD' },
  ];

  return (
    <div className="rounded-xl bg-[#0b0b0e] border border-zinc-700/80 p-4 space-y-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
      {/* Placa Prata Escovado + Timecode */}
      <div className="rounded-lg p-3 bg-gradient-to-b from-[#d4d4d8] via-[#a1a1aa] to-[#71717a] border border-white/50 flex items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-900 block">
            AGÊNCIA // AGENDA DE ENTREGAS
          </span>
          <span className="font-mono text-[11px] font-extrabold text-zinc-950">
            MÊS ATUAL • 100% NO PRAZO
          </span>
        </div>
        <div className="px-2.5 py-1.5 rounded bg-[#08080a] border border-zinc-700">
          <span className="font-mono text-xs font-bold tracking-widest text-gold-400">
            00:{secs}:{frames}
          </span>
        </div>
      </div>

      {/* Lista de Entregas Animando em Loop */}
      <div className="space-y-2">
        {deliveries.map((item, idx) => {
          const isCurrent = idx === activeRow;
          const isDone = idx < activeRow;
          return (
            <div
              key={item.day}
              className={`p-3 rounded-lg border transition-all duration-300 flex items-center justify-between gap-3 ${
                isCurrent
                  ? 'bg-[#17130a] border-gold-500/70 shadow-[0_0_20px_rgba(212,175,55,0.12)]'
                  : 'bg-[#08080b] border-zinc-800/90'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`px-2 py-1 rounded font-mono text-[10px] font-bold ${
                    isCurrent ? 'bg-gold-500 text-black' : 'bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {item.day}
                </div>
                <div className="truncate">
                  <p className="text-xs font-bold text-white truncate">{item.title}</p>
                  <p className="font-mono text-[10px] text-zinc-500">{item.format}</p>
                </div>
              </div>

              <div className="shrink-0 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                {isDone ? (
                  <span className="text-zinc-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-gold-400" />
                    PRONTO
                  </span>
                ) : isCurrent ? (
                  <span className="text-gold-400 font-bold flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse" />
                    ENTREGANDO
                  </span>
                ) : (
                  <span className="text-zinc-600 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    AGENDADO
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Barra de Progresso Dourada */}
      <div className="pt-1 space-y-1.5">
        <div className="flex justify-between font-mono text-[9px] uppercase tracking-widest text-zinc-500">
          <span>PIPELINE DE PRODUÇÃO</span>
          <span className="text-gold-400">{Math.round(progress)}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-200 transition-all duration-150"
            style={{ width: `${Math.max(8, progress)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * EXIBIÇÃO 2 (/plataforma): Super Timeline Interativa + Seletor Multi-Formato + Waveform Ao Vivo
 * Paleta: Prata Titânio + Dourado Cirúrgico + Preto Carbono
 */
export function PlatformHeroExhibition() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 110);
    return () => clearInterval(id);
  }, []);

  const playhead = (tick * 2.2) % 100;
  const formats = ['9:16 REELS', '16:9 YOUTUBE', '1:1 FEED'];
  const activeFormat = Math.floor(tick / 25) % formats.length;

  return (
    <div className="rounded-xl bg-[#0b0b0e] border border-zinc-700/80 p-4 space-y-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
      {/* Header do Estúdio */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-300">
          <Sliders className="w-3.5 h-3.5 text-gold-400" />
          <span>STUDIO.OS // TIMELINE AO VIVO</span>
        </div>
        <div className="flex items-center gap-1">
          {formats.map((fmt, idx) => (
            <span
              key={fmt}
              className={`font-mono text-[9px] px-2 py-0.5 rounded transition-colors ${
                activeFormat === idx
                  ? 'bg-zinc-200 text-black font-bold'
                  : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
              }`}
            >
              {fmt.split(' ')[0]}
            </span>
          ))}
        </div>
      </div>

      {/* Trilhas da Super Timeline com Playhead Deslizante */}
      <div className="relative rounded-lg bg-[#060608] border border-zinc-800 p-3 space-y-2 overflow-hidden">
        {/* Linha do Playhead Dourado */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-gold-400 shadow-[0_0_10px_rgba(234,179,8,0.9)] z-20 transition-all duration-100"
          style={{ left: `${playhead}%` }}
        />

        {[
          { icon: Film, label: 'CENA 2.5D', blocks: ['w-5/12 bg-zinc-700/70 border-zinc-500', 'w-6/12 bg-zinc-800/90 border-zinc-600'] },
          { icon: Layers, label: 'LEGENDAS', blocks: ['w-3/12 bg-gold-500/25 border-gold-500/60', 'w-4/12 bg-gold-500/25 border-gold-500/60', 'w-3/12 bg-gold-500/25 border-gold-500/60'] },
          { icon: Mic, label: 'VOZ NEURAL', blocks: ['w-10/12 bg-zinc-300/15 border-zinc-400/50'] },
        ].map((track) => (
          <div key={track.label} className="flex items-center gap-2.5">
            <div className="w-20 shrink-0 flex items-center gap-1.5 font-mono text-[9px] text-zinc-400">
              <track.icon className="w-3 h-3 text-gold-400" />
              <span className="truncate">{track.label}</span>
            </div>
            <div className="flex-1 flex items-center gap-1.5 h-6">
              {track.blocks.map((cls, i) => (
                <div key={i} className={`h-full rounded border ${cls}`} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Osciloscópio de Áudio */}
      <div className="rounded-lg px-3 py-2.5 bg-[#08080b] border border-zinc-800 flex items-center gap-3">
        <Volume2 className="w-4 h-4 text-zinc-400 shrink-0" />
        <div className="flex-1 h-8 flex items-center justify-between gap-[3px]">
          {WAVE_BARS.map((base, idx) => {
            const h = Math.max(18, Math.min(96, base + Math.sin((tick + idx) * 0.7) * 28));
            return (
              <span
                key={idx}
                className="w-[3px] rounded-full bg-gradient-to-t from-zinc-500 via-zinc-300 to-gold-300 transition-all duration-100"
                style={{ height: `${h}%` }}
              />
            );
          })}
        </div>
        <span className="font-mono text-[10px] text-gold-400 font-bold shrink-0">
          {formats[activeFormat]}
        </span>
      </div>
    </div>
  );
}

/**
 * EXIBIÇÃO 3 (/pessoal): Preview Vertical 9:16 de Homenagem no Celular pronto para WhatsApp
 * Paleta: Dourado Champanhe + Prata Quente + Preto Fosco
 */
export function PersonalHeroExhibition() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 160);
    return () => clearInterval(id);
  }, []);

  const scenes = [
    { badge: 'ANIVERSÁRIO', title: 'Parabéns, Maria!', sub: 'Um abraço especial da família inteira.' },
    { badge: 'PERSONAGEM', title: 'Recado Animado!', sub: 'Personagem falando o nome de quem você ama.' },
    { badge: 'WHATSAPP HD', title: 'Pronto em 2 min', sub: 'Baixe direto no celular e emocione a todos.' },
  ];
  const active = Math.floor(tick / 20) % scenes.length;

  return (
    <div className="flex justify-center">
      {/* Moldura Metálica de Smartphone 9:16 */}
      <div className="w-full max-w-[300px] rounded-[28px] p-[2px] bg-gradient-to-b from-[#f3ce72] via-zinc-500 to-zinc-800 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        <div className="rounded-[26px] bg-[#08080b] p-3.5 space-y-3">
          {/* Topo do aparelho */}
          <div className="flex items-center justify-between px-1 font-mono text-[9px] text-zinc-400">
            <span>9:16 VERTICAL</span>
            <span className="w-10 h-1 rounded-full bg-zinc-700" />
            <span className="text-gold-400">HD</span>
          </div>

          {/* Tela do Vídeo Homenagem Deslizante */}
          <div className="relative h-56 rounded-2xl bg-gradient-to-b from-[#1a150b] via-[#0c0a08] to-[#060608] border border-gold-500/35 overflow-hidden flex flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-widest px-2 py-0.5 rounded bg-gold-500/20 text-gold-300 border border-gold-500/30">
                {scenes[active].badge}
              </span>
              <Sparkles className="w-4 h-4 text-gold-400" />
            </div>

            {/* Conteúdo Animado */}
            <div className="text-center space-y-2 my-auto">
              <div className="w-12 h-12 mx-auto rounded-full bg-gold-500/15 border border-gold-400/60 flex items-center justify-center">
                <Play className="w-5 h-5 text-gold-300 fill-gold-300 ml-0.5" />
              </div>
              <h3 className="text-lg font-extrabold text-white leading-tight">
                {scenes[active].title}
              </h3>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {scenes[active].sub}
              </p>
            </div>

            {/* Indicador de Cenas */}
            <div className="flex items-center justify-center gap-1.5">
              {scenes.map((_, i) => (
                <span
                  key={i}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    i === active ? 'w-6 bg-gold-400' : 'w-2 bg-zinc-700'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Barra Inferior Estilo Envio WhatsApp */}
          <div className="rounded-xl px-3 py-2.5 bg-zinc-900/90 border border-zinc-800 flex items-center justify-between">
            <div className="font-mono text-[10px] text-zinc-300">
              PRONTO PARA ENVIAR
            </div>
            <div className="w-7 h-7 rounded-lg bg-gradient-to-b from-[#e5b84b] to-[#b58118] text-black flex items-center justify-center">
              <Send className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
