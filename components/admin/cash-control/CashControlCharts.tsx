'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import type { CashEntry } from '@/types/finance';

export function CashControlCharts({ entries }: { entries: CashEntry[] }) {
  const byDay = new Map<string, { date: string; inflows: number; outflows: number }>();

  for (const e of entries) {
    const date = (e.entryDateIso || '').slice(0, 10);
    if (!date) continue;
    const row = byDay.get(date) || { date, inflows: 0, outflows: 0 };
    if (e.direction === 'inflow') row.inflows += Number(e.amount || 0);
    else row.outflows += Number(e.amount || 0);
    byDay.set(date, row);
  }

  const series = Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
      <h2 className="text-sm font-semibold text-zinc-200 mb-4">
        Fluxo Diário: Entradas vs. Saídas (R$)
      </h2>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={series}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
            <YAxis stroke="#71717a" fontSize={11} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#09090b',
                borderColor: '#27272a',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="inflows" name="Entradas (R$)" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="outflows" name="Saídas (R$)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
