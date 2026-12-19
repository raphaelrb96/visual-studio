'use client';

import React, { useEffect, useState } from 'react';
import { Flag, Loader2, RefreshCw, ShieldAlert } from 'lucide-react';

const KNOWN_FLAGS = [
  {
    key: 'enableCloudAiPlan',
    label: 'Planejamento Automático via API Gemini',
    description: 'Habilita os fluxos Criar com IA e Gerar Roteiro/Blueprint via Gemini na nuvem.',
  },
  {
    key: 'enableAutoEffectExtract',
    label: 'Extração Automática de Vídeo de Referência (8-em-1)',
    description: 'Permite extrair Estilos, Efeitos, Ambientes, Personagens e Modelos de vídeos de referência.',
  },
  {
    key: 'enableAiAssetGeneration',
    label: 'Geração de Cenários 2.5D & Ativos com IA',
    description: 'Habilita a geração de imagens 2.5D, recortes e mídias via API de imagem no Studio.',
  },
  {
    key: 'enablePolymorphicSlots',
    label: 'Slots Criativos Polimórficos (HTML/GSAP/AI)',
    description: 'Permite que o motor preencha slots de mídia com imagem IA ou código animado.',
  },
  {
    key: 'enablePublicSignups',
    label: 'Permitir Novos Cadastros Públicos',
    description: 'Controla se novos usuários podem criar conta na tela de registro.',
  },
  {
    key: 'enableRenderQueueDispatch',
    label: 'Despacho para Fila de Renderização (Workers)',
    description: 'Permite que planejamentos prontos sejam enviados para os workers FFmpeg/HyperFrames.',
  },
  {
    key: 'maintenanceMode',
    label: 'Modo de Manutenção Global',
    description: 'Sinaliza manutenção programada na plataforma e bloqueia novos despachos.',
    danger: true,
  },
];

export default function AdminFlagsPage() {
  const [flags, setFlags] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadFlags = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/flags');
      if (res.ok) {
        const json = await res.json();
        setFlags(json.flags || {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFlags();
  }, []);

  const toggleFlag = async (key: string) => {
    const nextVal = !Boolean(flags[key]);
    setBusyKey(key);
    try {
      const res = await fetch('/api/admin/flags', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value: nextVal }),
      });
      if (res.ok) {
        setFlags((prev) => ({ ...prev, [key]: nextVal }));
      }
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Flag className="w-5 h-5 text-emerald-400" />
            Feature Flags & Manutenção
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Configuração oficial em <code className="text-emerald-400">platform_config/feature_flags</code> com auditoria automática no Data Ledger.
          </p>
        </div>

        <button
          type="button"
          onClick={loadFlags}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
        >
          <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
          Atualizar
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          Carregando feature flags...
        </div>
      ) : (
        <div className="space-y-3">
          {KNOWN_FLAGS.map((item) => {
            const active = Boolean(flags[item.key]);
            return (
              <div
                key={item.key}
                className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${
                  item.danger && active
                    ? 'border-rose-500/40 bg-rose-950/20'
                    : 'border-zinc-800 bg-zinc-900/70'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    {item.danger && <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />}
                    {item.label}
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5">{item.description}</p>
                  <p className="text-[10px] font-mono text-zinc-500 mt-1">{item.key}</p>
                </div>

                <button
                  type="button"
                  disabled={busyKey === item.key}
                  onClick={() => toggleFlag(item.key)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                    active
                      ? item.danger
                        ? 'bg-rose-500 justify-end'
                        : 'bg-emerald-500 justify-end'
                      : 'bg-zinc-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow block" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
