'use client';

import { useEffect, useState } from 'react';
import { AiModuleNav } from '@/components/admin/ia/AiModuleNav';
import { getBrlCostRange } from '@/lib/ai-telemetry/pricing';
import type { AiAnalyticsResult } from '@/lib/ai-telemetry/queries';

export default function AiExtratoPage() {
  const [data, setData] = useState<AiAnalyticsResult | null>(null);

  useEffect(() => {
    fetch('/api/admin/ia/analytics?days=90')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => json && setData(json.analytics));
  }, []);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-bold text-zinc-100">IA & Custos — Extrato Histórico (90d)</h1>
        <p className="text-xs text-zinc-400">Conciliação diária e por tipo de geração.</p>
      </div>

      <AiModuleNav />

      <div className="space-y-3">
        {(data?.byDay || []).map((day) => {
          const range = getBrlCostRange(day.costUsd);
          return (
            <div
              key={day.date}
              className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-semibold text-zinc-100">{day.date}</p>
                <p className="text-xs text-zinc-400">
                  {day.calls} chamadas · {day.tokens.toLocaleString('pt-BR')} tokens
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-emerald-400">R$ {range.base.toFixed(2)}</p>
                <p className="text-[11px] text-zinc-500">
                  Faixa R$ {range.min.toFixed(2)} – R$ {range.max.toFixed(2)} · US${' '}
                  {day.costUsd.toFixed(4)}
                </p>
              </div>
            </div>
          );
        })}
        {(data?.byDay || []).length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-xs text-zinc-500">
            Nenhuma movimentação de IA registrada nos últimos 90 dias.
          </div>
        )}
      </div>
    </div>
  );
}
