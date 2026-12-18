'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Trash2 } from 'lucide-react';
import type { CashEntry } from '@/types/finance';

export default function MovimentacoesPage() {
  const [entries, setEntries] = useState<CashEntry[]>([]);
  const [search, setSearch] = useState('');

  async function load() {
    const res = await fetch('/api/admin/financeiro/cash-entries?days=90');
    if (res.ok) {
      const json = await res.json();
      setEntries(json.entries || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleStatus(entry: CashEntry) {
    const nextStatus = entry.status === 'paid' ? 'pending' : 'paid';
    const res = await fetch('/api/admin/financeiro/cash-entries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: entry.id, status: nextStatus }),
    });
    if (res.ok) load();
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/admin/financeiro/cash-entries?id=${id}`, { method: 'DELETE' });
    if (res.ok) load();
  }

  const filtered = entries.filter((e) =>
    !search
      ? true
      : e.description.toLowerCase().includes(search.toLowerCase()) ||
        e.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/financeiro/controle-de-caixa"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao Controle de Caixa
          </Link>
          <h1 className="text-xl font-bold text-zinc-100">Livro-Caixa: Entradas e Saídas</h1>
        </div>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por descrição ou categoria..."
        className="w-full max-w-md px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
      />

      <div className="space-y-2">
        {filtered.map((entry) => (
          <div
            key={entry.id}
            className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase ${
                    entry.direction === 'inflow'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  {entry.direction === 'inflow' ? 'Entrada' : 'Saída'}
                </span>
                <span className="text-xs font-semibold text-zinc-100">{entry.description}</span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                {entry.entryDateIso.slice(0, 10)} · {entry.category} · {entry.paymentMethod}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-sm font-bold ${
                  entry.direction === 'inflow' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {entry.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
              <button
                onClick={() => toggleStatus(entry)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                  entry.status === 'paid'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                {entry.status === 'paid' ? 'Liquidado' : 'Pendente'}
              </button>
              <button
                onClick={() => handleDelete(entry.id)}
                className="p-1.5 text-zinc-500 hover:text-rose-400"
                title="Excluir"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-xs text-zinc-500">
            Nenhuma movimentação encontrada.
          </div>
        )}
      </div>
    </div>
  );
}
