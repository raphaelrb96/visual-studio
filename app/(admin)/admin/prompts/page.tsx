'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Braces,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Eye,
  Loader2,
  Pencil,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  PromptKindMeta,
  PromptTemplateOverride,
  UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';

interface PromptEntry extends PromptKindMeta {
  defaultTopicContents: Record<string, string>;
  override: PromptTemplateOverride | null;
}

const VARIABLE_REGEX = /(\{\{[A-Z0-9_]+\}\})/g;

const TOPIC_CLOUD_VAR: Record<string, string> = {
  video_models: '{{CLOUD_MODELS}}',
  effects: '{{CLOUD_EFFECTS}}',
  styles: '{{CLOUD_STYLES}}',
  worlds: '{{CLOUD_WORLDS}}',
  characters: '{{CLOUD_CHARACTERS}}',
  objects: '{{CLOUD_OBJECTS}}',
  animated_texts: '{{CLOUD_TEXTS}}',
  transitions: '{{CLOUD_TRANSITIONS}}',
  sound_design: '{{CLOUD_AUDIO}}',
  reference_analysis: '{{CLOUD_REFERENCE}}',
  external_media: '{{CLOUD_BRAND_MEDIA}}',
};

function extractVariables(text: string): string[] {
  const matches = text.match(VARIABLE_REGEX) || [];
  return Array.from(new Set(matches));
}

export default function AdminPromptStudioPage() {
  const [prompts, setPrompts] = useState<PromptEntry[]>([]);
  const [topics, setTopics] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedKind, setSelectedKind] = useState<UniversalPromptKind>('planning');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [promptMenuOpen, setPromptMenuOpen] = useState(false);
  const [promptSearch, setPromptSearch] = useState('');
  const promptMenuRef = useRef<HTMLDivElement | null>(null);

  // Editable fields
  const [systemPreamble, setSystemPreamble] = useState('');
  const [extraInstructions, setExtraInstructions] = useState('');
  const [negativeRules, setNegativeRules] = useState('');
  const [enabledTopics, setEnabledTopics] = useState<string[]>([]);
  const [topicOverrides, setTopicOverrides] = useState<Record<string, string>>({});

  // Center tabs
  const [centerTab, setCenterTab] = useState<'topics' | 'instructions'>('topics');

  // Topic Drawer Editor
  const [editingTopic, setEditingTopic] = useState<{ id: string; label: string } | null>(null);
  const [topicDraft, setTopicDraft] = useState('');
  const topicTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Right column: Interactive Markdown Editor / Smart Preview
  const [rightMode, setRightMode] = useState<'preview' | 'markdown'>('preview');
  const [markdownDraft, setMarkdownDraft] = useState('');
  const [isMarkdownDirty, setIsMarkdownDirty] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const markdownTextareaRef = useRef<HTMLTextAreaElement | null>(null);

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

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (promptMenuRef.current && !promptMenuRef.current.contains(e.target as Node)) {
        setPromptMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const current = prompts.find((p) => p.kind === selectedKind) || null;

  useEffect(() => {
    if (!current) return;
    setSystemPreamble(current.override?.systemPreamble || '');
    setExtraInstructions(current.override?.extraInstructions || '');
    setNegativeRules(current.override?.negativeRules || '');
    setEnabledTopics(current.override?.enabledTopics || current.defaultTopics);
    setTopicOverrides(current.override?.topicOverrides || {});
    setIsMarkdownDirty(false);
  }, [current]);

  const assembledMarkdown = useMemo(() => {
    if (!current) return '';
    const parts: string[] = [];
    if (systemPreamble.trim()) {
      parts.push(`# SYSTEM PREAMBLE\n${systemPreamble.trim()}`);
    }
    topics.forEach((t, idx) => {
      if (!enabledTopics.includes(t.id)) return;
      const content = topicOverrides[t.id] ?? current.defaultTopicContents?.[t.id] ?? '';
      if (content.trim()) {
        parts.push(`## ${idx + 1}. ${t.label}\n${content.trim()}`);
      }
    });
    if (extraInstructions.trim()) {
      parts.push(`## INSTRUÇÕES EXTRAS\n${extraInstructions.trim()}`);
    }
    if (negativeRules.trim()) {
      parts.push(`## REGRAS NEGATIVAS\n${negativeRules.trim()}`);
    }
    return parts.join('\n\n');
  }, [current, topics, enabledTopics, topicOverrides, systemPreamble, extraInstructions, negativeRules]);

  useEffect(() => {
    if (!isMarkdownDirty) {
      setMarkdownDraft(assembledMarkdown);
    }
  }, [assembledMarkdown, isMarkdownDirty]);

  const activeVariables = useMemo(() => extractVariables(markdownDraft), [markdownDraft]);

  const toggleTopic = (id: string) => {
    if (id === 'response_schema') return;
    setEnabledTopics((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setIsMarkdownDirty(false);
  };

  const openTopicEditor = (topic: { id: string; label: string }) => {
    if (!current) return;
    const existing = topicOverrides[topic.id];
    const fallback = current.defaultTopicContents?.[topic.id] || '';
    setTopicDraft(existing ?? fallback);
    setEditingTopic(topic);
  };

  const applyTopicDraft = () => {
    if (!editingTopic || !current) return;
    const defaultVal = current.defaultTopicContents?.[editingTopic.id] || '';
    const next = { ...topicOverrides };
    if (topicDraft.trim() === defaultVal.trim() || !topicDraft.trim()) {
      delete next[editingTopic.id];
    } else {
      next[editingTopic.id] = topicDraft;
    }
    setTopicOverrides(next);
    setIsMarkdownDirty(false);
    setEditingTopic(null);
  };

  const resetSingleTopic = () => {
    if (!editingTopic || !current) return;
    setTopicDraft(current.defaultTopicContents?.[editingTopic.id] || '');
  };

  const insertVariableInTopic = (variable: string) => {
    const el = topicTextareaRef.current;
    if (!el) {
      setTopicDraft((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${variable}`);
      return;
    }
    const start = el.selectionStart ?? topicDraft.length;
    const end = el.selectionEnd ?? topicDraft.length;
    const next = topicDraft.slice(0, start) + variable + topicDraft.slice(end);
    setTopicDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + variable.length, start + variable.length);
    });
  };

  const handleVariableClick = (variable: string) => {
    if (current) {
      const matchingTopic = topics.find((t) => {
        if (!enabledTopics.includes(t.id)) return false;
        const content = topicOverrides[t.id] ?? current.defaultTopicContents?.[t.id] ?? '';
        return content.includes(variable);
      });
      if (matchingTopic) {
        openTopicEditor(matchingTopic);
        return;
      }
    }
    setRightMode('markdown');
    requestAnimationFrame(() => {
      const el = markdownTextareaRef.current;
      if (!el) return;
      const idx = markdownDraft.indexOf(variable);
      if (idx >= 0) {
        el.focus();
        el.setSelectionRange(idx, idx + variable.length);
      }
    });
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
          topicOverrides,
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

  const handleSimulateCloud = async () => {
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
        setMarkdownDraft(json.prompt || '');
        setIsMarkdownDirty(true);
        setRightMode('preview');
        setToast('Simulação compilada com dados vivos do Firestore!');
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Clean Studio Header with Sophisticated Prompt Selector on the Right */}
      <div className="glass-panel relative z-30 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-gold-400" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">
              Prompt Studio
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Engenharia modular de prompts globais com editor Markdown ao vivo.
            </p>
          </div>
        </div>

        {/* Sophisticated Custom Prompt Selector Dropdown */}
        <div ref={promptMenuRef} className="relative min-w-[280px] sm:w-[360px]">
          <button
            type="button"
            onClick={() => setPromptMenuOpen((o) => !o)}
            className="w-full flex items-center justify-between gap-3 rounded-xl bg-zinc-950 border border-gold-500/35 hover:border-gold-400/70 px-4 py-2.5 text-left transition-all shadow-[0_0_20px_rgba(212,175,55,0.06)]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white truncate">
                  {current?.label || 'Selecionar Prompt'}
                </span>
                {current?.override && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30 shrink-0">
                    Customizado
                  </span>
                )}
              </div>
              <p className="text-[10px] font-mono text-zinc-500 truncate mt-0.5">
                {current?.kind} · {current?.defaultTopics.length || 0} tópicos
              </p>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-gold-400 shrink-0 transition-transform duration-200 ${
                promptMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {promptMenuOpen && (
            <div className="absolute right-0 mt-2 w-full sm:w-[440px] rounded-2xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl z-[100] overflow-hidden">
              <div className="p-2.5 border-b border-zinc-800/80 bg-zinc-950/80">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={promptSearch}
                    onChange={(e) => setPromptSearch(e.target.value)}
                    placeholder="Filtrar prompts por nome, tipo ou descrição..."
                    autoFocus
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/50"
                  />
                </div>
              </div>

              <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
                {prompts
                  .filter((p) => {
                    const q = promptSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      p.label.toLowerCase().includes(q) ||
                      p.kind.toLowerCase().includes(q) ||
                      p.description.toLowerCase().includes(q)
                    );
                  })
                  .map((p) => {
                    const active = p.kind === selectedKind;
                    return (
                      <button
                        key={p.kind}
                        type="button"
                        onClick={() => {
                          setSelectedKind(p.kind);
                          setPromptMenuOpen(false);
                          setPromptSearch('');
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all ${
                          active
                            ? 'bg-gold-500/15 border-gold-500/40'
                            : 'bg-zinc-950/40 border-transparent hover:bg-zinc-900/80 hover:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{p.label}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {p.override && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30">
                                Customizado
                              </span>
                            )}
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                              {p.kind}
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                          {p.description}
                        </p>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-emerald-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2-Column Balanced Workstation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Left Column: Topic Engineering & Instructions */}
        {current && (
          <div className="glass-panel rounded-2xl p-4 space-y-4 border border-zinc-800/80 min-w-0">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <div className="flex items-center gap-1.5 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                <button
                  onClick={() => setCenterTab('topics')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    centerTab === 'topics'
                      ? 'bg-gold-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Tópicos ({enabledTopics.length}/{topics.length})
                </button>
                <button
                  onClick={() => setCenterTab('instructions')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    centerTab === 'instructions'
                      ? 'bg-gold-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Instruções & Schema
                </button>
              </div>
              <span className="text-[11px] text-zinc-500 hidden sm:inline">
                Clique no lápis para editar
              </span>
            </div>

            {centerTab === 'topics' ? (
              <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
                {topics.map((t, idx) => {
                  const enabled = enabledTopics.includes(t.id);
                  const isCustom = Boolean(topicOverrides[t.id]);
                  const previewText =
                    topicOverrides[t.id] ?? current.defaultTopicContents?.[t.id] ?? '';
                  const vars = extractVariables(previewText);

                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl border p-3 transition-all ${
                        enabled
                          ? 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                          : 'bg-zinc-950/20 border-zinc-900 opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-zinc-900 text-gold-400 border border-zinc-800 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-bold text-white truncate">{t.label}</span>
                          {isCustom && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30 shrink-0">
                              Customizado
                            </span>
                          )}
                          {vars.map((v) => (
                            <span
                              key={v}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 hidden xl:inline shrink-0"
                            >
                              {v}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => openTopicEditor(t)}
                            title="Editar conteúdo do tópico"
                            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500/20 text-zinc-400 hover:text-gold-300 border border-zinc-800 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => toggleTopic(t.id)}
                            disabled={t.id === 'response_schema'}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                              enabled
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                            }`}
                          >
                            {enabled ? 'Ativo' : 'Off'}
                          </button>
                        </div>
                      </div>
                      {previewText && (
                        <p className="text-[11px] text-zinc-400 mt-2 line-clamp-2 font-mono leading-relaxed">
                          {previewText}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-zinc-300">System Preamble</span>
                  <textarea
                    value={systemPreamble}
                    onChange={(e) => {
                      setSystemPreamble(e.target.value);
                      setIsMarkdownDirty(false);
                    }}
                    rows={4}
                    placeholder="Instrução de sistema aplicada no topo do prompt..."
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3 text-xs font-mono text-zinc-200 focus:outline-none focus:border-gold-500/50"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-zinc-300">Instruções Extras</span>
                  <textarea
                    value={extraInstructions}
                    onChange={(e) => {
                      setExtraInstructions(e.target.value);
                      setIsMarkdownDirty(false);
                    }}
                    rows={4}
                    placeholder="Diretrizes adicionais globais..."
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3 text-xs font-mono text-zinc-200 focus:outline-none focus:border-gold-500/50"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-zinc-300">Regras Negativas</span>
                  <textarea
                    value={negativeRules}
                    onChange={(e) => {
                      setNegativeRules(e.target.value);
                      setIsMarkdownDirty(false);
                    }}
                    rows={4}
                    placeholder="O que o modelo NUNCA deve fazer..."
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3 text-xs font-mono text-zinc-200 focus:outline-none focus:border-gold-500/50"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {/* Right Column: Interactive Markdown Editor & Smart Variables + Save */}
        <div className="glass-panel rounded-2xl p-4 space-y-3 border border-zinc-800/80 flex flex-col min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
            <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              <button
                onClick={() => setRightMode('preview')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  rightMode === 'preview'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Preview
              </button>
              <button
                onClick={() => setRightMode('markdown')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  rightMode === 'markdown'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                Editor Markdown
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleSimulateCloud}
                disabled={previewLoading}
                title="Simular com dados reais da nuvem"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
              >
                {previewLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-gold-400" />}
                Simular
              </button>

              <button
                onClick={() => {
                  navigator.clipboard.writeText(markdownDraft);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black transition-colors disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Salvar
              </button>
            </div>
          </div>

          {/* Smart Variables Bar */}
          {activeVariables.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap bg-zinc-950/70 p-2 rounded-xl border border-zinc-800/80">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1 mr-1">
                <Braces className="w-3 h-3 text-emerald-400" />
                Variáveis:
              </span>
              {activeVariables.map((v) => (
                <button
                  key={v}
                  onClick={() => handleVariableClick(v)}
                  title={`Ir para o tópico ou definição de ${v}`}
                  className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors"
                >
                  {v}
                </button>
              ))}
            </div>
          )}

          {rightMode === 'markdown' ? (
            <div className="space-y-2">
              <textarea
                ref={markdownTextareaRef}
                value={markdownDraft}
                onChange={(e) => {
                  setMarkdownDraft(e.target.value);
                  setIsMarkdownDirty(true);
                }}
                rows={22}
                spellCheck={false}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 text-xs font-mono text-zinc-200 leading-relaxed focus:outline-none focus:border-gold-500/50 resize-y"
              />
              {isMarkdownDirty && (
                <button
                  onClick={() => setIsMarkdownDirty(false)}
                  className="text-[11px] text-gold-400 hover:underline"
                >
                  Sincronizar buffer com os tópicos estruturados
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 max-h-[62vh] overflow-y-auto">
              <RichMarkdownPrompt content={markdownDraft} />
            </div>
          )}
        </div>
      </div>

      {/* Topic Drawer Editor */}
      {editingTopic && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-xl bg-[#0a0a0a] border-l border-zinc-800 p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gold-400">
                  Editar Conteúdo do Tópico
                </p>
                <h2 className="text-base font-black text-white mt-0.5">{editingTopic.label}</h2>
              </div>
              <button
                onClick={() => setEditingTopic(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 bg-zinc-950 border border-zinc-800 rounded-xl p-2.5">
              <span className="text-[11px] text-zinc-400">
                Inserir placeholder dinâmico na posição do cursor:
              </span>
              <button
                onClick={() => insertVariableInTopic(TOPIC_CLOUD_VAR[editingTopic.id] || '{{CLOUD_DATA}}')}
                className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30"
              >
                + {TOPIC_CLOUD_VAR[editingTopic.id] || '{{CLOUD_DATA}}'}
              </button>
            </div>

            <textarea
              ref={topicTextareaRef}
              value={topicDraft}
              onChange={(e) => setTopicDraft(e.target.value)}
              rows={16}
              className="flex-1 w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 text-xs font-mono text-zinc-200 leading-relaxed focus:outline-none focus:border-gold-500/50"
            />

            <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
              <button
                onClick={resetSingleTopic}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-900"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar padrão
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setEditingTopic(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 bg-zinc-900 hover:bg-zinc-800"
                >
                  Cancelar
                </button>
                <button
                  onClick={applyTopicDraft}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black"
                >
                  Aplicar Tópico
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
