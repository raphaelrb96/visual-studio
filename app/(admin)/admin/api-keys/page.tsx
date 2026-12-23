'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, Loader2, RefreshCw, ShieldOff } from 'lucide-react';

interface AdminApiKeyRow {
  id: string;
  ownerUid: string;
  label: string;
  prefix: string;
  tier: string;
  isActive: boolean;
  createdAtIso: string;
}

export default function AdminApiKeysPage() {
  const [keys, setKeys] = useState<AdminApiKeyRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadKeys = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/api-keys', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setKeys(json.keys || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKeys();
  }, []);

  const revokeKey = async (id: string) => {
    const res = await fetch(`/api/admin/api-keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) loadKeys();
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 flex items-center justify-between gap-4 border border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5 text-gold-400" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">Gestão Global de API Keys</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Monitore e revogue chaves <code>vt_live_...</code> de todos os tenants e parceiros.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadKeys}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-gold-400 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-gold-400" />
        </div>
      ) : (
        <div className="space-y-2">
          {keys.map((k) => (
            <div
              key={k.id}
              className="glass-panel rounded-xl p-4 border border-zinc-800/80 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">{k.label}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 text-gold-300 border border-zinc-800">
                    {k.tier}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      k.isActive
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {k.isActive ? 'Ativa' : 'Revogada'}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {k.prefix} · uid: {k.ownerUid}
                </p>
              </div>
              {k.isActive && (
                <button
                  type="button"
                  onClick={() => revokeKey(k.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 border border-zinc-800 text-xs font-semibold"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  Revogar
                </button>
              )}
            </div>
          ))}
          {keys.length === 0 && (
            <p className="text-center py-12 text-xs text-zinc-500">Nenhuma chave de API emitida ainda.</p>
          )}
        </div>
      )}
    </div>
  );
}
