'use client';

import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { AiModuleNav } from '@/components/admin/ia/AiModuleNav';
import type { AiModelPricing } from '@/types/ai';

export default function AiModelsPage() {
  const [models, setModels] = useState<AiModelPricing[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({
    provider: 'gemini',
    model: 'gemma-4-26b-a4b-it',
    displayName: 'Gemma 4 26B A4B MoE (Grátis)',
    inputPer1MUsd: 0,
    outputPer1MUsd: 0,
  });

  async function load() {
    const res = await fetch('/api/admin/ia/models');
    if (res.ok) {
      const json = await res.json();
      setModels(json.models || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/ia/models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: form.provider,
        model: form.model,
        displayName: form.displayName,
        description: 'Cadastrado via Admin',
        speedRating: 'fast',
        qualityRating: 'high',
        contextWindowTokens: 1_000_000,
        pricing: {
          inputPer1MUsd: Number(form.inputPer1MUsd),
          outputPer1MUsd: Number(form.outputPer1MUsd),
        },
        isActive: true,
      }),
    });
    if (res.ok) {
      setDrawerOpen(false);
      load();
    }
  }

  async function handleSeedGemini() {
    const res = await fetch('/api/admin/ia/models/seed', { method: 'POST' });
    if (res.ok) load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">IA & Custos — Catálogo de Modelos</h1>
          <p className="text-xs text-zinc-400">Tarifas dinâmicas em USD por provedor e modelo.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSeedGemini}
            className="px-3.5 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs font-medium hover:bg-zinc-800"
          >
            Carregar Padrões Gemini
          </button>
          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 text-xs font-semibold hover:brightness-110"
          >
            <Plus className="w-4 h-4" /> Novo Modelo
          </button>
        </div>
      </div>

      <AiModuleNav />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {models.map((m) => (
          <div key={m.id} className="rounded-xl border border-zinc-800 bg-[#111111]/85 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-gold-400">{m.provider}</span>
              <span className="text-[11px] text-zinc-500">{m.model}</span>
            </div>
            <p className="text-sm font-bold text-zinc-100 mt-1">{m.displayName}</p>
            <p className="text-xs text-zinc-400 mt-2">
              In: ${m.pricing?.inputPer1MUsd}/1M · Out: ${m.pricing?.outputPer1MUsd}/1M
            </p>
          </div>
        ))}
        {models.length === 0 && (
          <div className="col-span-full rounded-xl border border-zinc-800 bg-[#111111]/60 p-8 text-center text-xs text-zinc-500">
            Nenhum modelo cadastrado em aiPricingCatalog.
          </div>
        )}
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/60 flex justify-end">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-[#0a0a0a] border-l border-zinc-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-100">Cadastrar / Editar Modelo</h2>
              <button type="button" onClick={() => setDrawerOpen(false)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            <input
              value={form.provider}
              onChange={(e) => setForm({ ...form, provider: e.target.value })}
              placeholder="Provedor (ex: gemini)"
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
            <input
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="ID do Modelo"
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
            <input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              placeholder="Nome de Exibição"
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="0.0001"
                value={form.inputPer1MUsd}
                onChange={(e) => setForm({ ...form, inputPer1MUsd: Number(e.target.value) })}
                placeholder="Input / 1M USD"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
              <input
                type="number"
                step="0.0001"
                value={form.outputPer1MUsd}
                onChange={(e) => setForm({ ...form, outputPer1MUsd: Number(e.target.value) })}
                placeholder="Output / 1M USD"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 text-xs font-semibold hover:brightness-110"
            >
              Salvar no Catálogo
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
