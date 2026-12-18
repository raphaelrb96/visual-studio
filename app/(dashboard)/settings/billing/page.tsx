'use client';

import { useEffect, useState } from 'react';
import { Wallet, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import type { LedgerEntry } from '@/types/ledger';

export default function UserBillingPage() {
  const [creditsBalance, setCreditsBalance] = useState(0);
  const [plan, setPlan] = useState('free');
  const [entries, setEntries] = useState<LedgerEntry[]>([]);

  useEffect(() => {
    fetch('/api/billing/ledger')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          setCreditsBalance(json.creditsBalance || 0);
          setPlan(json.plan || 'free');
          setEntries(json.entries || []);
        }
      });
  }, []);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Carteira de Créditos & Faturamento</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Acompanhe seu saldo de créditos, plano ativo e extrato imutável de consumo.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-zinc-400">Saldo Disponível</p>
            <p className="text-2xl font-bold text-zinc-100">{creditsBalance} créditos</p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
          <p className="text-xs text-zinc-400">Plano Atual</p>
          <p className="text-2xl font-bold text-emerald-400 uppercase mt-1">{plan}</p>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="text-sm font-semibold text-zinc-200 mb-4">Extrato de Movimentações</h2>
        <div className="space-y-2">
          {entries.map((entry) => {
            const isCredit = (entry.amount || 0) >= 0;
            return (
              <div
                key={entry.id}
                className="flex items-center justify-between py-2.5 border-b border-zinc-800/70 last:border-0 text-xs"
              >
                <div className="flex items-center gap-3">
                  {isCredit ? (
                    <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-rose-400" />
                  )}
                  <div>
                    <p className="font-medium text-zinc-200">{entry.reason || entry.action}</p>
                    <p className="text-[11px] text-zinc-500">
                      {entry.timestampIso.slice(0, 16).replace('T', ' ')}
                    </p>
                  </div>
                </div>
                <span className={`font-bold ${isCredit ? 'text-emerald-400' : 'text-rose-400'}`}>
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
