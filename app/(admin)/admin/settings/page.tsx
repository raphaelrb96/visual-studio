'use client';

import React, { useEffect, useState } from 'react';
import { Check, Loader2, Save, Settings } from 'lucide-react';
import type { GlobalAdminSettings } from '@/app/api/admin/settings/route';

export default function AdminGlobalSettingsPage() {
  const [settings, setSettings] = useState<GlobalAdminSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.settings) setSettings(json.settings);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSavedMsg(false);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (res.ok) setSavedMsg(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
        Carregando configurações globais...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-gold-400" />
            Configurações Globais
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Variáveis internas da plataforma persistidas em{' '}
            <code className="text-gold-400">platform_config/global_settings</code> com auditoria no Data Ledger.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black text-xs font-black shadow-lg shadow-gold-600/20 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Salvar Configurações
        </button>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-2.5 text-xs text-gold-300 flex items-center gap-2">
          <Check className="w-4 h-4" /> Configurações globais salvas na nuvem com sucesso.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-gold-300">Economia & Câmbio (IA / Financeiro)</h2>
          <label className="block space-y-1 text-xs">
            <span className="text-zinc-400">Cotação USD → BRL</span>
            <input
              type="number"
              step="0.01"
              value={settings.usdToBrlRate}
              onChange={(e) => setSettings({ ...settings, usdToBrlRate: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-zinc-400">Margem de Variação Cambial (ex: 0.30 = ±30%)</span>
            <input
              type="number"
              step="0.05"
              value={settings.brlVarianceMargin}
              onChange={(e) =>
                setSettings({ ...settings, brlVarianceMargin: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
            />
          </label>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-gold-300">Onboarding & Limites</h2>
          <label className="block space-y-1 text-xs">
            <span className="text-zinc-400">Créditos Iniciais de Novo Usuário</span>
            <input
              type="number"
              value={settings.defaultSignupCredits}
              onChange={(e) =>
                setSettings({ ...settings, defaultSignupCredits: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-zinc-400">Máx. de Marcas (Plano Free)</span>
            <input
              type="number"
              value={settings.maxBrandsPerFreeUser}
              onChange={(e) =>
                setSettings({ ...settings, maxBrandsPerFreeUser: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
            />
          </label>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-4 md:col-span-2">
          <h2 className="text-sm font-bold text-gold-300">Motor de IA, Voz & Renderização</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="block space-y-1">
              <span className="text-zinc-400">Modelo Padrão Gemini</span>
              <select
                value={settings.defaultGeminiModel}
                onChange={(e) => setSettings({ ...settings, defaultGeminiModel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Voz Neural PT-BR Padrão (Edge TTS)</span>
              <select
                value={settings.defaultTtsVoice}
                onChange={(e) => setSettings({ ...settings, defaultTtsVoice: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
              >
                <option value="pt-BR-AntonioNeural">pt-BR-AntonioNeural</option>
                <option value="pt-BR-FranciscaNeural">pt-BR-FranciscaNeural</option>
                <option value="pt-BR-ThalitaNeural">pt-BR-ThalitaNeural</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Timeout de Renderização (segundos)</span>
              <input
                type="number"
                value={settings.renderTimeoutSec}
                onChange={(e) =>
                  setSettings({ ...settings, renderTimeoutSec: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">URL Interna do Renderizador (`STUDIO_APP_URL`)</span>
              <input
                value={settings.studioAppUrl}
                onChange={(e) => setSettings({ ...settings, studioAppUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 font-mono"
              />
            </label>
          </div>
        </div>
      </div>
    </form>
  );
}
