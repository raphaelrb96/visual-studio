'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  RotateCcw,
  Repeat,
  Sparkles,
  Crown,
} from 'lucide-react';
import type { LedgerEntry } from '@/types/ledger';
import { getPlanById } from '@/src/config/plans';

export default function UserBillingPage() {
  const [recurringCredits, setRecurringCredits] = useState(0);
  const [oneOffCredits, setOneOffCredits] = useState(0);
  const [creditsBalance, setCreditsBalance] = useState(0);
  const [planId, setPlanId] = useState('free');
  const [cycleEndsAt, setCycleEndsAt] = useState<string | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);

  useEffect(() => {
    fetch('/api/billing/ledger')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          setRecurringCredits(json.recurringCredits || 0);
          setOneOffCredits(json.oneOffCredits || 0);
          setCreditsBalance(json.creditsBalance || 0);
          setPlanId(json.planId || json.plan || 'free');
          setCycleEndsAt(json.recurringCycleEndsAt || null);
          setEntries(json.entries || []);
        }
      });
  }, []);

  const planSpec = getPlanById(planId);

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">Carteira de Créditos &amp; Faturamento</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Saldos segregados (recorrentes do ciclo + avulsos permanentes) e extrato imutável.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/pessoal"
            className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 transition-colors"
          >
            Comprar Pacote Avulso
          </Link>
          <Link
            href="/agencia"
            className="px-3.5 py-2 rounded-lg bg-gold-500 hover:bg-gold-400 text-black text-xs font-extrabold transition-colors"
          >
            Fazer Upgrade
          </Link>
        </div>
      </div>

      {/* Cards de Saldos Segregados */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-gold-500/40 bg-zinc-900/75 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-gold-400">
            <span>Saldo Total</span>
            <Wallet className="w-4 h-4" />
          </div>
          <p className="text-2xl font-mono font-black text-white">{creditsBalance} cr</p>
          <p className="text-[11px] text-zinc-400">Consumo: 1º recorrentes → 2º avulsos</p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Recorrentes do Ciclo</span>
            <Repeat className="w-4 h-4 text-gold-400" />
          </div>
          <p className="text-2xl font-mono font-bold text-zinc-100">{recurringCredits} cr</p>
          <p className="text-[11px] text-zinc-500">
            {cycleEndsAt ? `Renova em ${cycleEndsAt.slice(0, 10)}` : 'Renova a cada ciclo mensal'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Avulsos (One-Off)</span>
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-mono font-bold text-emerald-400">{oneOffCredits} cr</p>
          <p className="text-[11px] text-zinc-500">Nunca expiram na conta</p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Plano Ativo</span>
            <Crown className="w-4 h-4 text-gold-400" />
          </div>
          <p className="text-xl font-bold text-gold-400 uppercase truncate">
            {planSpec ? `${planSpec.category} · ${planSpec.name}` : planId}
          </p>
          <p className="text-[11px] text-zinc-500">
            {planSpec ? planSpec.tagline : 'Conta gratuita padrão'}
          </p>
        </div>
      </div>

      {/* Extrato Imutável */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="text-sm font-semibold text-zinc-200 mb-4">Extrato de Movimentações (Ledger Imutável)</h2>
        <div className="space-y-2">
          {entries.map((entry) => {
            const isRefund = entry.action === 'reversal' || entry.action === 'refund';
            const isCredit = (entry.amount || 0) >= 0;
            return (
              <div
                key={entry.id}
                className="flex items-center justify-between py-2.5 border-b border-zinc-800/70 last:border-0 text-xs"
              >
                <div className="flex items-center gap-3">
                  {isRefund ? (
                    <RotateCcw className="w-4 h-4 text-amber-400" />
                  ) : isCredit ? (
                    <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-rose-400" />
                  )}
                  <div>
                    <p className="font-medium text-zinc-200">{entry.reason || entry.action}</p>
                    <p className="text-[11px] text-zinc-500 font-mono">
                      {entry.timestampIso.slice(0, 16).replace('T', ' ')} • {entry.action.toUpperCase()}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono font-bold ${
                    isRefund
                      ? 'text-amber-400'
                      : isCredit
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                  }`}
                >
                  {isCredit ? '+' : ''}
                  {entry.amount || 0} {entry.currency || 'CREDITS'}
                </span>
              </div>
            );
          })}
          {entries.length === 0 && (
            <p className="text-xs text-zinc-500">Nenhuma movimentação registrada ainda.</p>
          )}
        </div>
      </div>
    </div>
  );
}
