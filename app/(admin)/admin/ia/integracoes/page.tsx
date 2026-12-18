'use client';

import { useEffect, useState } from 'react';
import { KeyRound, CheckCircle2, AlertTriangle, Loader2, Save, PlugZap } from 'lucide-react';
import { AiModuleNav } from '@/components/admin/ia/AiModuleNav';

interface IntegrationStatus {
  geminiEnabled: boolean;
  hasDbKey: boolean;
  hasEnvKey: boolean;
  source: 'admin_vault' | 'env' | 'none';
  maskedKey: string;
  lastTestStatus: 'ok' | 'error' | null;
  lastTestMessage: string | null;
  lastTestedAt: string | null;
  updatedBy: string | null;
}

export default function AiIntegrationsPage() {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  async function loadStatus() {
    const res = await fetch('/api/admin/ia/integracoes');
    if (res.ok) {
      const json = await res.json();
      setStatus(json.status);
      setEnabled(json.status?.geminiEnabled !== false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/ia/integracoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          geminiApiKey: apiKeyInput.trim() || undefined,
          geminiEnabled: enabled,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: json.error || 'Falha ao salvar.' });
      } else {
        setStatus(json.status);
        setApiKeyInput('');
        setFeedback({ type: 'ok', text: 'Configuração de chave salva com sucesso.' });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/ia/integracoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          geminiApiKey: apiKeyInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json.status) setStatus(json.status);
      if (!res.ok) {
        setFeedback({ type: 'error', text: json.error || 'Falha ao testar chave.' });
      } else {
        setFeedback({ type: 'ok', text: json.message || 'Conexão validada!' });
      }
    } finally {
      setTesting(false);
    }
  }

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-bold text-zinc-100">IA & Custos — Integrações e Chaves</h1>
        <p className="text-xs text-zinc-400">
          Gerencie a chave GEMINI_API_KEY usada pelos fluxos automáticos do Visual Studio.
        </p>
      </div>

      <AiModuleNav />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Google Gemini API</h2>
                <p className="text-xs text-zinc-400">
                  Fonte ativa: <strong className="text-zinc-200">{status?.source || 'carregando...'}</strong>
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              Ativa
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300 block">
              Nova GEMINI_API_KEY {status?.maskedKey ? `(atual: ${status.maskedKey})` : ''}
            </label>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Chave
            </button>
            <button
              type="button"
              disabled={testing}
              onClick={handleTest}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 text-xs font-bold disabled:opacity-50"
            >
              {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlugZap className="w-4 h-4 text-emerald-400" />}
              Testar Conexão
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-white">Último Diagnóstico</h3>
          <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
            <p className="text-zinc-400">
              Status:{' '}
              <span className={status?.lastTestStatus === 'ok' ? 'text-emerald-400 font-bold' : 'text-zinc-200 font-bold'}>
                {status?.lastTestStatus || 'Nunca testado'}
              </span>
            </p>
            {status?.lastTestMessage && (
              <p className="text-zinc-300 break-words">{status.lastTestMessage}</p>
            )}
            {status?.lastTestedAt && (
              <p className="text-[11px] text-zinc-500">Em: {status.lastTestedAt}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
