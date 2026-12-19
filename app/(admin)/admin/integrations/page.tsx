'use client';

import React, { useEffect, useState } from 'react';
import { Activity, Loader2, Lock, Plug, Settings2 } from 'lucide-react';
import {
  IntegrationConfigDrawer,
  type IntegrationCardItem,
} from '@/components/admin/integrations/IntegrationConfigDrawer';
import type { IntegrationId } from '@/lib/admin/integrations-vault';

const CATALOG_META: Array<{
  id: IntegrationId;
  name: string;
  category: string;
  description: string;
  hasSecret: boolean;
}> = [
  { id: 'gemini', name: 'Google Gemini API', category: 'Inteligência Artificial', description: 'Roteiros, Blueprint 8-em-1, Assistente IA de Catálogo e Visão.', hasSecret: true },
  { id: 'openai', name: 'OpenAI API', category: 'Inteligência Artificial', description: 'Provedor LLM/Imagem opcional para rotas multi-modelo.', hasSecret: true },
  { id: 'anthropic', name: 'Anthropic Claude API', category: 'Inteligência Artificial', description: 'Provedor LLM opcional para roteiros longos.', hasSecret: true },
  { id: 'media_ai', name: 'Provedor Imagem/Vídeo IA', category: 'Inteligência Artificial', description: 'Fal.ai / Replicate / ElevenLabs configurável.', hasSecret: true },
  { id: 'firebase_firestore', name: 'Firebase Auth & Firestore', category: 'Infraestrutura Cloud', description: 'Banco principal Cloud-First + RBAC Custom Claims.', hasSecret: false },
  { id: 'firebase_storage', name: 'Firebase Storage Bucket', category: 'Infraestrutura Cloud', description: 'Armazenamento de narrações, SFX, mídias globais e renders.', hasSecret: false },
  { id: 'edge_tts', name: 'Edge Neural TTS (PT-BR)', category: 'Áudio, Voz & Renderização', description: 'Síntese neural PT-BR (Antonio, Francisca, Thalita).', hasSecret: false },
  { id: 'ffmpeg_runtime', name: 'FFmpeg / FFprobe Runtime', category: 'Áudio, Voz & Renderização', description: 'Encoder de vídeo e análise de duração no worker.', hasSecret: false },
  { id: 'render_engine', name: 'Render Engine & Workers', category: 'Áudio, Voz & Renderização', description: 'HyperFrames + motor determinístico v8.0.', hasSecret: false },
  { id: 'iconify_cc0', name: 'Iconify CC0 Vector API', category: 'Bibliotecas CC0 & Mídia', description: 'Busca de vetores SVG livres para Objetos 2D.', hasSecret: false },
  { id: 'archive_org', name: 'Internet Archive Visual DB', category: 'Bibliotecas CC0 & Mídia', description: 'Referências visuais, B-roll e texturas públicas.', hasSecret: false },
  { id: 'stock_media', name: 'Stock Media (Pexels/Pixabay)', category: 'Bibliotecas CC0 & Mídia', description: 'Chave opcional para busca de fotos/vídeos stock.', hasSecret: true },
  { id: 'payment_gateway', name: 'Gateway de Pagamentos', category: 'Pagamentos & Webhooks', description: 'Stripe / Asaas / Mercado Pago para assinaturas e créditos.', hasSecret: true },
  { id: 'outbound_webhooks', name: 'Webhooks de Saída (HMAC)', category: 'Pagamentos & Webhooks', description: 'Notificações HTTP em job.done, job.failed e user.created.', hasSecret: true },
];

export default function AdminIntegrationsPage() {
  const [items, setItems] = useState<IntegrationCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingAll, setTestingAll] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<IntegrationCardItem | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/integrations');
      if (res.ok) {
        const json = await res.json();
        const byId = new Map<string, Record<string, unknown>>(
          (json.integrations || []).map((i: Record<string, unknown>) => [String(i.id), i])
        );
        setItems(
          CATALOG_META.map((meta) => {
            const live = byId.get(meta.id) || {};
            return {
              ...meta,
              enabled: live.enabled !== false,
              source: (live.source as 'vault' | 'env' | 'none') || 'none',
              maskedValue: String(live.maskedValue || ''),
              lastTestStatus: (live.lastTestStatus as 'ok' | 'warn' | 'error' | null) || null,
              lastTestLatencyMs: typeof live.lastTestLatencyMs === 'number' ? live.lastTestLatencyMs : null,
              lastTestMessage: typeof live.lastTestMessage === 'string' ? live.lastTestMessage : null,
            };
          })
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runHealth = async (id?: IntegrationId) => {
    if (id) setTestingId(id);
    else setTestingAll(true);
    try {
      await fetch('/api/admin/integrations/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : {}),
      });
      await load();
    } finally {
      setTestingId(null);
      setTestingAll(false);
    }
  };

  const categories = Array.from(new Set(CATALOG_META.map((c) => c.category)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Plug className="w-5 h-5 text-gold-400" />
            Central de Integrações & Cofre de APIs
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Segredos criptografados com AES-256-GCM em <code className="text-gold-400">platform_config/integrations_vault</code> + diagnóstico ao vivo.
          </p>
        </div>

        <button
          type="button"
          disabled={testingAll}
          onClick={() => runHealth()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-xs font-bold disabled:opacity-50"
        >
          {testingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
          Testar Todas as Integrações
        </button>
      </div>

      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando cofre de integrações...
        </div>
      ) : (
        categories.map((cat) => (
          <div key={cat} className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">{cat}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {items
                .filter((i) => i.category === cat)
                .map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-zinc-800 bg-[#111111]/85 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-zinc-100">{item.name}</p>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            item.lastTestStatus === 'ok'
                              ? 'bg-gold-500/15 text-gold-300'
                              : item.lastTestStatus === 'error'
                                ? 'bg-rose-500/15 text-rose-300'
                                : item.source !== 'none'
                                  ? 'bg-sky-500/15 text-sky-300'
                                  : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {item.lastTestStatus === 'ok'
                            ? `OK${item.lastTestLatencyMs !== null ? ` · ${item.lastTestLatencyMs}ms` : ''}`
                            : item.lastTestStatus === 'error'
                              ? 'Erro'
                              : item.source === 'vault'
                                ? 'Cofre'
                                : item.source === 'env'
                                  ? 'Fallback ENV'
                                  : 'Não Configurado'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{item.description}</p>
                      {item.maskedValue && (
                        <p className="text-[10px] font-mono text-gold-400 flex items-center gap-1">
                          <Lock className="w-3 h-3" /> {item.maskedValue}
                        </p>
                      )}
                      {item.lastTestMessage && (
                        <p className="text-[11px] text-zinc-500 truncate">{item.lastTestMessage}</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold"
                      >
                        <Settings2 className="w-3.5 h-3.5" /> Configurar
                      </button>
                      <button
                        type="button"
                        disabled={testingId === item.id}
                        onClick={() => runHealth(item.id)}
                        className="px-3 py-1.5 rounded-lg bg-gold-500/15 border border-gold-500/30 text-gold-300 text-xs font-semibold"
                      >
                        {testingId === item.id ? 'Testando...' : 'Testar Conexão'}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))
      )}

      <IntegrationConfigDrawer
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={load}
      />
    </div>
  );
}
