'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  FileCode2,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import type {
  PromptKindMeta,
  PromptTemplateOverride,
  UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';

interface PromptEntry extends PromptKindMeta {
  override: PromptTemplateOverride | null;
}

export default function AdminPromptStudioPage() {
  const [prompts, setPrompts] = useState<PromptEntry[]>([]);
  const [topics, setTopics] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedKind, setSelectedKind] = useState<UniversalPromptKind>('planning');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Editable fields
  const [systemPreamble, setSystemPreamble] = useState('');
  const [extraInstructions, setExtraInstructions] = useState('');
  const [negativeRules, setNegativeRules] = useState('');
  const [enabledTopics, setEnabledTopics] = useState<string[]>([]);

  // Live preview
  const [previewPrompt, setPreviewPrompt] = useState('');
  const [estimatedTokens, setEstimatedTokens] = useState(0);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/prompts');
      if (res.ok) {
        const json = await res.json();
        setPrompts(json.prompts || []);
        setTopics(json.topics || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const current = prompts.find((p) => p.kind === selectedKind) || null;

  useEffect(() => {
    if (!current) return;
    setSystemPreamble(current.override?.systemPreamble || '');
    setExtraInstructions(current.override?.extraInstructions || '');
    setNegativeRules(current.override?.negativeRules || '');
    setEnabledTopics(current.override?.enabledTopics || current.defaultTopics);
    setPreviewPrompt('');
    setEstimatedTokens(0);
  }, [current]);

  const toggleTopic = (id: string) => {
    if (id === 'response_schema') return; // Schema JSON é sempre obrigatório
    setEnabledTopics((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/prompts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: selectedKind,
          systemPreamble,
          extraInstructions,
          negativeRules,
          enabledTopics,
        }),
      });
      if (res.ok) {
        setToast('Prompt global salvo na nuvem com efeito imediato!');
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Restaurar este prompt para o padrão de fábrica?')) return;
    const res = await fetch(`/api/admin/prompts?kind=${encodeURIComponent(selectedKind)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setToast('Prompt restaurado para o padrão.');
      await loadAll();
    }
  };

  const handlePreview = async () => {
    setPreviewLoading(true);
    try {
      const res = await fetch('/api/studio/prompts/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: selectedKind,
          forceRefresh: true,
          params: {
            brandName: 'VideoTurbo Demo',
            title: 'Preview do Prompt Universal',
            idea: 'Exemplo de geração 100% Cloud-First',
            durationSec: 30,
          },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setPreviewPrompt(json.prompt || '');
        setEstimatedTokens(json.estimatedTokens || 0);
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
        Carregando Prompt Studio...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-300 text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>11 Prompts Universais • 100% Cloud-First (API Gemini + Colagem Manual)</span>
          </div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <FileCode2 className="w-6 h-6 text-gold-400" />
            Prompt Studio (Orquestrador Global)
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Aprimore manualmente qualquer prompt do orquestrador. Salvar aqui aplica o ajuste globalmente em tempo real.
          </p>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-2.5 text-xs text-gold-300 flex items-center gap-2">
          <Check className="w-4 h-4" /> {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5">
        {/* Lista dos 11 tipos de prompt */}
        <div className="glass-panel rounded-2xl p-3 space-y-1.5 h-fit">
          {prompts.map((p) => {
            const active = p.kind === selectedKind;
            return (
              <button
                key={p.kind}
                type="button"
                onClick={() => setSelectedKind(p.kind)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-all ${
                  active
                    ? 'bg-gradient-to-r from-gold-600/20 to-gold-500/10 text-gold-300 border border-gold-500/30 font-bold'
                    : 'text-zinc-300 hover:bg-zinc-900 border border-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{p.label}</span>
                  {p.override && (
                    <span className="w-2 h-2 rounded-full bg-gold-400 shrink-0" title="Customizado pelo ADM" />
                  )}
                </div>
                <p className="text-[10px] font-mono text-zinc-500 truncate mt-0.5">{p.kind}</p>
              </button>
            );
          })}
        </div>

        {/* Editor do prompt selecionado */}
        {current && (
          <div className="space-y-5">
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                <div>
                  <h2 className="text-base font-black text-white">{current.label}</h2>
                  <p className="text-xs text-zinc-400">{current.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Padrão
                  </button>
                  <button
                    type="button"
                    onClick={handlePreview}
                    disabled={previewLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gold-500/15 border border-gold-500/30 text-gold-300 text-xs font-bold"
                  >
                    {previewLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                    Preview ao Vivo
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black text-xs font-black shadow-lg shadow-gold-600/20"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Salvar Globalmente
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-zinc-300 font-semibold">System Preamble / Persona (opcional — deixe vazio para padrão)</span>
                  <textarea
                    rows={3}
                    value={systemPreamble}
                    onChange={(e) => setSystemPreamble(e.target.value)}
                    placeholder="Ex: Você é o Diretor Criativo Sênior do VideoTurbo..."
                    className="w-full p-3 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 focus:outline-none focus:border-gold-500/50"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-gold-300 font-semibold">Diretrizes Extras do ADM (injetadas globalmente neste prompt)</span>
                  <textarea
                    rows={4}
                    value={extraInstructions}
                    onChange={(e) => setExtraInstructions(e.target.value)}
                    placeholder="Digite aqui regras adicionais de copywriting, ritmo, composição ou uso de ativos..."
                    className="w-full p-3 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 focus:outline-none focus:border-gold-500/50"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-rose-300 font-semibold">Regras Negativas / Proibições</span>
                  <textarea
                    rows={2}
                    value={negativeRules}
                    onChange={(e) => setNegativeRules(e.target.value)}
                    placeholder="Ex: Nunca usar frases clichês como 'no mundo atual'; nunca repetir o mesmo efeito em cenas seguidas..."
                    className="w-full p-3 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 focus:outline-none focus:border-rose-500/40"
                  />
                </label>

                <div className="pt-2">
                  <p className="text-zinc-300 font-semibold mb-2">
                    Tópicos Ativos do Snapshot Cloud ({enabledTopics.length}/15)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {topics.map((t) => {
                      const checked = enabledTopics.includes(t.id);
                      const locked = t.id === 'response_schema';
                      return (
                        <label
                          key={t.id}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                            checked
                              ? 'border-gold-500/30 bg-gold-500/10 text-zinc-100'
                              : 'border-zinc-800 bg-[#0a0a0a] text-zinc-500'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={locked}
                            onChange={() => toggleTopic(t.id)}
                          />
                          <span className="truncate">{t.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Preview ao Vivo do Prompt Compilado */}
            {previewPrompt && (
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gold-300">
                    Prompt Final Compilado (~{estimatedTokens.toLocaleString('pt-BR')} tokens)
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(previewPrompt);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-zinc-200"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copiado!' : 'Copiar Prompt'}
                  </button>
                </div>
                <pre className="max-h-96 overflow-auto rounded-xl bg-[#050505] border border-zinc-800 p-4 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap">
                  {previewPrompt}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
