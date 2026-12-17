'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Terminal, Trash2 } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';

export interface EditorLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'success';
  source: string;
  message: string;
}

interface JobLogsPanelProps {
  jobId?: string | null;
  localLogs: EditorLogEntry[];
  onClearLocalLogs?: () => void;
}

export default function JobLogsPanel({
  jobId,
  localLogs,
  onClearLocalLogs,
}: JobLogsPanelProps) {
  const [remoteLogs, setRemoteLogs] = useState<EditorLogEntry[]>([]);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!jobId) {
      setRemoteLogs([]);
      setJobStatus(null);
      setJobProgress(null);
      return;
    }

    const unsub = onSnapshot(
      doc(db, 'render_jobs', jobId),
      (snap: { exists: () => boolean; data: () => unknown }) => {
        if (!snap.exists()) return;
        const data = snap.data() as {
          status?: string;
          progress?: number;
          currentStep?: string;
          logs?: Array<string | { message?: string; timestamp?: string; level?: string }>;
          errorMessage?: string;
        };
        setJobStatus(data.status || null);
        setJobProgress(typeof data.progress === 'number' ? data.progress : null);

        const parsed: EditorLogEntry[] = Array.isArray(data.logs)
          ? data.logs.map((entry, i) => {
              if (typeof entry === 'string') {
                return {
                  id: `rem_${i}`,
                  timestamp: '--:--:--',
                  level: 'info',
                  source: 'Worker',
                  message: entry,
                };
              }
              return {
                id: `rem_${i}`,
                timestamp: entry.timestamp || '--:--:--',
                level: (entry.level as EditorLogEntry['level']) || 'info',
                source: 'Worker',
                message: entry.message || JSON.stringify(entry),
              };
            })
          : [];

        if (data.currentStep) {
          parsed.push({
            id: 'rem_step',
            timestamp: 'AGORA',
            level: data.status === 'failed' ? 'error' : 'success',
            source: 'Pipeline',
            message: `${data.currentStep}${data.errorMessage ? ` — ${data.errorMessage}` : ''}`,
          });
        }
        setRemoteLogs(parsed);
      },
      () => {}
    );

    return () => unsub();
  }, [jobId]);

  const allLogs = [...remoteLogs, ...localLogs];

  const handleCopy = () => {
    const text = allLogs
      .map((l) => `[${l.timestamp}] [${l.source}] ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text || 'Sem logs.');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3 py-2.5 border-b border-zinc-800 bg-[#050505] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-200 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-gold-400 shrink-0" />
          <span className="truncate">Logs de Trabalho</span>
          {jobStatus && (
            <span className="px-1.5 py-0.5 rounded bg-gold-500/15 border border-gold-500/30 text-[9px] font-mono text-gold-400 uppercase shrink-0">
              {jobStatus} {jobProgress !== null ? `${jobProgress}%` : ''}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            title="Copiar logs"
            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white"
          >
            {copied ? <Check className="w-3 h-3 text-gold-400" /> : <Copy className="w-3 h-3" />}
          </button>
          {onClearLocalLogs && (
            <button
              type="button"
              onClick={onClearLocalLogs}
              title="Limpar logs locais"
              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px] space-y-1.5 bg-[#040404]">
        {allLogs.length === 0 ? (
          <div className="text-zinc-600 text-center py-8">
            Nenhum evento registrado ainda. As ações do editor e do motor aparecerão aqui.
          </div>
        ) : (
          allLogs.map((log) => (
            <div
              key={log.id}
              className="p-2 rounded-lg bg-[#0a0a0a] border border-zinc-900 leading-relaxed"
            >
              <div className="flex items-center justify-between text-[9px] text-zinc-500 mb-0.5">
                <span className="font-bold text-gold-400">{log.source}</span>
                <span>{log.timestamp}</span>
              </div>
              <p
                className={
                  log.level === 'error'
                    ? 'text-gold-300 font-semibold'
                    : log.level === 'success'
                      ? 'text-zinc-100'
                      : 'text-zinc-400'
                }
              >
                {log.message}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
