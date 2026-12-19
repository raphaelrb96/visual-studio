'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, X } from 'lucide-react';

export function StorageSyncAuditModal({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<{
    totalStorageFiles: number;
    totalIndexedDocs: number;
    orphanCount: number;
    brokenCount: number;
    orphans: string[];
    broken: Array<{ id: string; storagePath: string }>;
  } | null>(null);

  const runAction = async (action: 'scan' | 'index_orphans' | 'clean_broken') => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/media/sync-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        const json = await res.json();
        setReport(json);
        if (action !== 'scan') onDone();
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) runAction('scan');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-gold-400" /> Auditoria Storage ↔ Firestore
          </h3>
          <button type="button" onClick={onClose}>
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        {loading && !report ? (
          <div className="py-10 flex items-center justify-center gap-2 text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Auditando bucket...
          </div>
        ) : report ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                <p className="text-zinc-400">Órfãos no Storage</p>
                <p className="text-xl font-bold text-amber-400">{report.orphanCount}</p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                <p className="text-zinc-400">Docs Quebrados no Firestore</p>
                <p className="text-xl font-bold text-rose-400">{report.brokenCount}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading || report.orphanCount === 0}
                onClick={() => runAction('index_orphans')}
                className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 font-bold disabled:opacity-40"
              >
                Indexar Órfãos ({report.orphanCount})
              </button>
              <button
                type="button"
                disabled={loading || report.brokenCount === 0}
                onClick={() => runAction('clean_broken')}
                className="px-3.5 py-2 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold disabled:opacity-40"
              >
                Limpar Quebrados ({report.brokenCount})
              </button>
            </div>

            {report.orphanCount === 0 && report.brokenCount === 0 && (
              <p className="flex items-center gap-2 text-gold-400">
                <CheckCircle2 className="w-4 h-4" /> 100% sincronizado entre Storage e Firestore.
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
