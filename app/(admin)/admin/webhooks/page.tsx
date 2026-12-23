'use client';

import React, { useState } from 'react';
import { Check, Plus, Send, Trash2, Webhook } from 'lucide-react';

interface WebhookEndpoint {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  lastStatus?: number;
}

export default function AdminWebhooksPage() {
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([
    {
      id: 'wh-1',
      url: 'https://hooks.videoturbo.internal/render-events',
      events: ['video.completed', 'render.failed'],
      active: true,
      lastStatus: 200,
    },
  ]);
  const [newUrl, setNewUrl] = useState('');
  const [testedId, setTestedId] = useState<string | null>(null);

  const addEndpoint = () => {
    if (!newUrl.trim()) return;
    setEndpoints((prev) => [
      ...prev,
      {
        id: `wh-${Date.now()}`,
        url: newUrl.trim(),
        events: ['video.completed', 'render.failed', 'ai.budget_alert'],
        active: true,
      },
    ]);
    setNewUrl('');
  };

  const [testFeedback, setTestFeedback] = useState<Record<string, string>>({});

  const testWebhook = async (ep: WebhookEndpoint) => {
    setTestedId(ep.id);
    try {
      const res = await fetch('/api/admin/webhooks/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: ep.url, event: ep.events[0] || 'video.completed' }),
      });
      const json = await res.json().catch(() => ({}));
      setTestFeedback((prev) => ({
        ...prev,
        [ep.id]: json.httpStatus
          ? `HTTP ${json.httpStatus} (${json.latencyMs}ms)`
          : json.error || 'Erro ao disparar',
      }));
    } finally {
      setTimeout(() => setTestedId(null), 1500);
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 flex items-center gap-3 border border-zinc-800/80">
        <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
          <Webhook className="w-5 h-5 text-gold-400" />
        </div>
        <div>
          <h1 className="text-lg font-black text-white tracking-tight">Central de Webhooks & Alertas</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Gerencie endpoints de saída para eventos de renderização, falhas e alertas de orçamento de IA.
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80 flex flex-col sm:flex-row gap-2">
        <input
          value={newUrl}
          onChange={(e) => setNewUrl(e.target.value)}
          placeholder="https://seu-endpoint.com/webhook"
          className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2 text-xs text-white focus:outline-none focus:border-gold-500/50"
        />
        <button
          onClick={addEndpoint}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black"
        >
          <Plus className="w-3.5 h-3.5" />
          Adicionar Endpoint
        </button>
      </div>

      <div className="space-y-3">
        {endpoints.map((ep) => (
          <div key={ep.id} className="glass-panel rounded-2xl p-4 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-mono font-bold text-white">{ep.url}</p>
              <div className="flex flex-wrap gap-1.5">
                {ep.events.map((ev) => (
                  <span key={ev} className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800">
                    {ev}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => testWebhook(ep)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
              >
                {testedId === ep.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Send className="w-3.5 h-3.5 text-gold-400" />}
                {testFeedback[ep.id] || (testedId === ep.id ? 'Disparando...' : 'Testar')}
              </button>
              <button
                onClick={() => setEndpoints((prev) => prev.filter((x) => x.id !== ep.id))}
                className="p-2 rounded-xl bg-zinc-900 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 border border-zinc-800"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
