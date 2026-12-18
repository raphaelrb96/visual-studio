'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { AiAnalyticsResult } from '@/lib/ai-telemetry/queries';

export function AiAnalyticsCharts({ data }: { data: AiAnalyticsResult | null }) {
  if (!data) return null;

  const categoryData = Object.entries(data.byCategory).map(([name, val]) => ({
    name: name.toUpperCase(),
    costBrl: Number((val?.costBrl || 0).toFixed(4)),
    calls: val?.calls || 0,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="text-sm font-semibold text-zinc-200 mb-4">Evolução Diária de Custo (R$)</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.byDay}>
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
              <Area
                type="monotone"
                dataKey="costBrl"
                name="Custo (R$)"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="text-sm font-semibold text-zinc-200 mb-4">Custo por Atividade (R$)</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#09090b',
                  borderColor: '#27272a',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="costBrl" name="Custo (R$)" fill="#34d399" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
