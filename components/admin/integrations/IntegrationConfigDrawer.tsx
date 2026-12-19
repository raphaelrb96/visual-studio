'use client';

import React, { useState } from 'react';
import { Loader2, Lock, Save, X } from 'lucide-react';
import type { IntegrationId } from '@/lib/admin/integrations-vault';

export interface IntegrationCardItem {
  id: IntegrationId;
  name: string;
  category: string;
  description: string;
  hasSecret: boolean;
  enabled: boolean;
  source: 'vault' | 'env' | 'none';
  maskedValue: string;
  lastTestStatus: 'ok' | 'warn' | 'error' | null;
  lastTestLatencyMs: number | null;
  lastTestMessage: string | null;
}

export function IntegrationConfigDrawer({
  item,
  onClose,
  onSaved,
}: {
  item: IntegrationCardItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [enabled, setEnabled] = useState(item?.enabled ?? true);
  const [secretKey, setSecretKey] = useState('');
  const [saving, setSaving] = useState(false);

  if (!item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/integrations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          enabled,
          ...(secretKey.trim() ? { secretKey: secretKey.trim() } : {}),
        }),
      });
      if (res.ok) {
        setSecretKey('');
        onSaved();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex justify-end">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#0a0a0a] border-l border-zinc-800 p-6 flex flex-col gap-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-gold-400" /> Configurar {item.name}
          </h2>
          <button type="button" onClick={onClose}>
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        <p className="text-zinc-400">{item.description}</p>

        {item.hasSecret && (
          <div className="space-y-1.5">
            <label className="text-zinc-300 font-semibold block">
              Chave Secreta / API Key (AES-256-GCM)
            </label>
            {item.maskedValue && (
              <p className="text-[11px] font-mono text-gold-400">
                Atual ({item.source}): {item.maskedValue}
              </p>
            )}
            <input
              type="password"
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              placeholder="Cole a nova chave para criptografar no Cofre..."
              className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100"
            />
          </div>
        )}

        <label className="flex items-center gap-2 text-zinc-200 pt-2">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Integração habilitada na plataforma
        </label>

        <button
          type="submit"
          disabled={saving}
          className="mt-auto w-full py-2.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 font-bold inline-flex items-center justify-center gap-2"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Salvar no Cofre Criptografado
        </button>
      </form>
    </div>
  );
}
