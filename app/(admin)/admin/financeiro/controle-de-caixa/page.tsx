'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Minus, ArrowRight, X } from 'lucide-react';
import {
  INFLOW_CATEGORY_META,
  OUTFLOW_CATEGORY_META,
  PAYMENT_METHOD_LABELS,
  type CashControlMetrics,
} from '@/lib/cash-control/engine';
import { CashControlCharts } from '@/components/admin/cash-control/CashControlCharts';
import type { CashDirection, CashEntry, CashEntryCategory, CashPaymentMethod } from '@/types/finance';

export default function ControleDeCaixaPage() {
  const [days, setDays] = useState(30);
  const [metrics, setMetrics] = useState<CashControlMetrics | null>(null);
  const [entries, setEntries] = useState<CashEntry[]>([]);
  const [drawerDir, setDrawerDir] = useState<CashDirection | null>(null);
  const [form, setForm] = useState({
    description: '',
    amount: '',
    category: 'assinaturas_saas' as CashEntryCategory,
    paymentMethod: 'pix' as CashPaymentMethod,
    status: 'paid' as 'paid' | 'pending',
    entryDate: new Date().toISOString().slice(0, 10),
  });

  async function load() {
    const res = await fetch(`/api/admin/financeiro/cash-entries?days=${days}`);
    if (res.ok) {
      const json = await res.json();
      setMetrics(json.metrics);
      setEntries(json.entries || []);
    }
  }

  useEffect(() => {
    load();
  }, [days]);

  function openDrawer(dir: CashDirection) {
    setDrawerDir(dir);
    setForm((prev) => ({
      ...prev,
      category: dir === 'inflow' ? 'assinaturas_saas' : 'infra_ia_apis',
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!drawerDir) return;
    const res = await fetch('/api/admin/financeiro/cash-entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        direction: drawerDir,
        description: form.description,
        amount: Number(form.amount),
        category: form.category,
        paymentMethod: form.paymentMethod,
        status: form.status,
        entryDate: form.entryDate,
      }),
    });
    if (res.ok) {
      setDrawerDir(null);
      setForm((p) => ({ ...p, description: '', amount: '' }));
      load();
    }
  }

  const fmt = (v?: number) =>
    (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Controle de Caixa & Controladoria</h1>
          <p className="text-xs text-zinc-400">
            Regime de Caixa Real — entradas, saídas, investimentos em IA e saldo líquido.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                days === d
                  ? 'bg-gold-500/15 border-gold-500/30 text-gold-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              {d}d
            </button>
          ))}
          <button
            onClick={() => openDrawer('inflow')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 text-xs font-semibold hover:brightness-110"
          >
            <Plus className="w-3.5 h-3.5" /> Registrar Entrada
          </button>
          <button
            onClick={() => openDrawer('outflow')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold hover:bg-rose-500/25"
          >
            <Minus className="w-3.5 h-3.5" /> Registrar Saída
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
          <p className="text-xs text-zinc-400">Entradas Reais em Caixa</p>
          <p className="text-2xl font-bold text-gold-400 mt-1">
            {fmt(metrics?.totalCashInflows)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            Operacionais: {fmt(metrics?.operationalInflows)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
          <p className="text-xs text-zinc-400">Saídas Pagas</p>
          <p className="text-2xl font-bold text-rose-400 mt-1">
            {fmt(metrics?.totalOutflowsPaid)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            Pendentes: {fmt(metrics?.totalOutflowsPending)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
          <p className="text-xs text-zinc-400">Saldo Fluxo de Caixa Real</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">
            {fmt(metrics?.cashFlowBalance)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            Lucro Líquido (DRE): {fmt(metrics?.netProfit)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
          <p className="text-xs text-zinc-400">Investimentos (IA & Ads)</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">
            {fmt(metrics?.totalInvestments)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
          <p className="text-xs text-zinc-400">Despesas Estruturais</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">
            {fmt(metrics?.totalExpenses)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs text-zinc-400">Movimentações no Período</p>
            <p className="text-2xl font-bold text-zinc-100 mt-1">{entries.length}</p>
          </div>
          <Link
            href="/admin/financeiro/movimentacoes"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gold-400 hover:text-gold-300 mt-2"
          >
            Abrir Livro-Caixa Completo <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <CashControlCharts entries={entries} />

      {drawerDir && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/60 flex justify-end">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-[#0a0a0a] border-l border-zinc-800 p-6 space-y-4 overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-100">
                {drawerDir === 'inflow' ? 'Registrar Entrada (+ Caixa)' : 'Registrar Saída (- Caixa)'}
              </h2>
              <button type="button" onClick={() => setDrawerDir(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>

            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Descrição do lançamento"
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
            <input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="Valor (R$)"
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as CashEntryCategory })}
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            >
              {Object.entries(
                drawerDir === 'inflow' ? INFLOW_CATEGORY_META : OUTFLOW_CATEGORY_META
              ).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as CashPaymentMethod })}
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            >
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={form.entryDate}
                onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'paid' | 'pending' })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              >
                <option value="paid">Liquidado</option>
                <option value="pending">Pendente</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 text-xs font-semibold hover:brightness-110"
            >
              Salvar Lançamento
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
