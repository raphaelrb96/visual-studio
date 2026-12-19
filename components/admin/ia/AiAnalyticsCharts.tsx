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
      <div className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-bold text-white mb-4">Evolução Diária de Custo (R$)</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.byDay}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0a0a0a',
                  borderColor: '#38260b',
                  fontSize: '12px',
                  borderRadius: '10px',
                }}
              />
              <Area
                type="monotone"
                dataKey="costBrl"
                name="Custo (R$)"
                stroke="#d4af37"
                fill="#d4af37"
                fillOpacity={0.22}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-bold text-white mb-4">Custo por Atividade (R$)</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0a0a0a',
                  borderColor: '#38260b',
                  fontSize: '12px',
                  borderRadius: '10px',
                }}
              />
              <Bar dataKey="costBrl" name="Custo (R$)" fill="#e5be45" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
