'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function PlatformMetricsCharts({
  databaseCounts,
  ledgerByEntity,
}: {
  databaseCounts: Record<string, number>;
  ledgerByEntity: Record<string, number>;
}) {
  const dbSeries = Object.entries(databaseCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const ledgerSeries = Object.entries(ledgerByEntity)
    .map(([entity, events]) => ({ entity, events }))
    .sort((a, b) => b.events - a.events)
    .slice(0, 10);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-bold text-white mb-4">Volumetria do Banco (Top Coleções)</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dbSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="name" stroke="#71717a" fontSize={10} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0a0a0a', borderColor: '#38260b', fontSize: '12px', borderRadius: '10px' }}
              />
              <Bar dataKey="count" name="Documentos" fill="#d4af37" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <h2 className="text-sm font-bold text-white mb-4">Eventos do Data Ledger por Entidade</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ledgerSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="entity" stroke="#71717a" fontSize={10} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0a0a0a', borderColor: '#38260b', fontSize: '12px', borderRadius: '10px' }}
              />
              <Bar dataKey="events" name="Eventos" fill="#f4e1a3" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
