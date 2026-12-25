'use client';

import React, { useState } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { AGENCY_PLANS, formatCentsBRL } from '@/src/config/plans';
import { SpotlightGlassCard } from './SpotlightGlassCard';
import { HardwareButton } from './HardwareUI';

const CLT_COST_CENTS = 450000; // R$ 4.500,00/mês

export function AgencyScaleSelector() {
  const [selectedIdx, setSelectedIdx] = useState(1); // Default: Pro (10 vídeos)
  const active = AGENCY_PLANS[selectedIdx];
  const savingsVsClt = Math.max(0, CLT_COST_CENTS - active.priceCents);

  const topRow = AGENCY_PLANS.slice(0, 3);
  const volumeRow = AGENCY_PLANS.slice(3, 5);

  return (
    <div className="space-y-8">
      {/* Simulador Interativo de Escala Mensal */}
      <SpotlightGlassCard accent="gold" className="p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-gold-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>SIMULADOR DE ESCALA // OPERAÇÃO DE VOLUME</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-white">
              Selecione quantos vídeos sua empresa precisa por mês:
            </h3>

            {/* Tabs Interativas dos 5 Volumes */}
            <div className="flex flex-wrap gap-2 pt-1">
              {AGENCY_PLANS.map((plan, idx) => {
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`px-3.5 py-2 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#f0c75e] to-[#b58118] text-black border-gold-300 shadow-[0_0_20px_rgba(212,175,55,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-300 border-white/10'
                    }`}
                  >
                    {plan.name} · {plan.videosIncluded}/mês
                  </button>
                );
              })}
            </div>
          </div>

          {/* Painel de Telemetria em Tempo Real */}
          <div className="lg:w-[340px] rounded-xl bg-black/55 border border-gold-500/30 p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                PLANO {active.name.toUpperCase()}
              </span>
              {active.unitPriceCents && (
                <span className="font-mono text-xs font-bold text-gold-400">
                  {formatCentsBRL(active.unitPriceCents, true)}/vídeo
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-mono font-black text-white">
                {formatCentsBRL(active.priceCents)}
              </span>
              <span className="text-xs font-mono text-zinc-400">/mês</span>
            </div>

            <div className="text-xs text-zinc-300 pt-2 border-t border-white/10">
              {savingsVsClt > 0 ? (
                <>
                  Economia de{' '}
                  <strong className="text-gold-300">
                    {formatCentsBRL(savingsVsClt)}/mês
                  </strong>{' '}
                  vs. Editor CLT (R$ 4.500).
                </>
              ) : (
                <>
                  Escala equivalente a <strong className="text-gold-300">2 a 3 editores CLT</strong> com custo unitário de{' '}
                  <strong className="text-gold-300">
                    {formatCentsBRL(active.unitPriceCents || 0, true)}/vídeo
                  </strong>
                  .
                </>
              )}
            </div>

            <HardwareButton href={active.registerQuery} variant="gold" className="w-full cta-shimmer !py-2.5 !text-xs">
              <span>{active.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </HardwareButton>
          </div>
        </div>
      </SpotlightGlassCard>

      {/* Grid Equilibrado: 3 Planos Base + 2 Planos de Alta Escala */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {topRow.map((plan) => (
          <SpotlightGlassCard
            key={plan.id}
            beam={Boolean(plan.highlighted)}
            accent={plan.highlighted ? 'gold' : 'silver'}
            className="p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 min-h-[22px]">
                <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                  {plan.videosIncluded} VÍDEOS/MÊS
                </span>
                {plan.badge && (
                  <span className="font-mono text-[9px] uppercase font-bold px-2.5 py-0.5 rounded-md bg-gold-500 text-black">
                    {plan.badge}
                  </span>
                )}
              </div>

              <h3 className="text-xl font-bold text-white mt-2">Agência {plan.name}</h3>
              <p className="text-xs text-zinc-400 mt-1">{plan.tagline}</p>

              <div className="mt-5 pt-4 border-t border-white/10">
                <div className="flex items-baseline gap-1">
                  <span
                    className={`text-3xl font-mono font-black ${
                      plan.highlighted ? 'text-gold-400' : 'text-white'
                    }`}
                  >
                    {formatCentsBRL(plan.priceCents)}
                  </span>
                  <span className="text-xs font-mono text-zinc-500">/mês</span>
                </div>
                {plan.unitPriceCents && (
                  <p className="font-mono text-[11px] text-zinc-400 mt-1">
                    {formatCentsBRL(plan.unitPriceCents, true)} por vídeo
                  </p>
                )}
              </div>

              <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-zinc-300">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7 pt-4 border-t border-white/10">
              <HardwareButton
                href={plan.registerQuery}
                variant={plan.highlighted ? 'gold' : 'silver'}
                className={`w-full !py-3 !text-xs ${plan.highlighted ? 'cta-shimmer' : ''}`}
              >
                {plan.ctaLabel}
              </HardwareButton>
            </div>
          </SpotlightGlassCard>
        ))}
      </div>

      {/* Linha Enterprise / Volume (Max 60 e Ultra 120) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {volumeRow.map((plan) => (
          <SpotlightGlassCard
            key={plan.id}
            accent="gold"
            className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
          >
            <div className="space-y-3 flex-1">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[10px] uppercase tracking-widest text-gold-400">
                  {plan.videosIncluded} VÍDEOS/MÊS
                </span>
                {plan.badge && (
                  <span className="font-mono text-[9px] uppercase font-bold px-2 py-0.5 rounded bg-gold-500/20 text-gold-300 border border-gold-500/40">
                    {plan.badge}
                  </span>
                )}
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Agência {plan.name}</h3>
                <p className="text-xs text-zinc-400 mt-0.5">{plan.tagline}</p>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-300 pt-1">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-gold-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sm:w-48 shrink-0 flex flex-col justify-between gap-4 sm:border-l sm:border-white/10 sm:pl-5">
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl sm:text-3xl font-mono font-black text-gold-400">
                    {formatCentsBRL(plan.priceCents)}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">/mês</span>
                </div>
                {plan.unitPriceCents && (
                  <p className="font-mono text-[11px] text-gold-300/90 mt-1">
                    {formatCentsBRL(plan.unitPriceCents, true)} / vídeo
                  </p>
                )}
              </div>
              <HardwareButton href={plan.registerQuery} variant="gold" className="w-full !py-2.5 !text-xs">
                {plan.ctaLabel}
              </HardwareButton>
            </div>
          </SpotlightGlassCard>
        ))}
      </div>
    </div>
  );
}
