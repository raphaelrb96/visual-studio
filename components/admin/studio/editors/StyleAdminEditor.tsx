'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import AnimatedStyleShowcase from '@/components/studio/AnimatedStyleShowcase';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import { AdminAssetWorkbenchShell } from '../AdminAssetWorkbenchShell';

export function StyleAdminEditor({ id }: { id: string }) {
  const [asset, setAsset] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/catalog?collection=styles&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.item) setAsset(json.item);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando editor de estilo...
      </div>
    );
  }
  if (!asset) {
    return <p className="text-xs text-rose-400 p-8">Estilo não encontrado: {id}</p>;
  }

  const styleRec = asset as unknown as VisualStyleRecord;
  const tokens = styleRec.tokens || ({} as VisualStyleRecord['tokens']);
  const surfaceFx = styleRec.surfaceFx || ({} as VisualStyleRecord['surfaceFx']);

  const updateToken = (k: string, v: unknown) =>
    setAsset({ ...asset, tokens: { ...tokens, [k]: v } });

  const updateSurface = (k: string, v: unknown) =>
    setAsset({ ...asset, surfaceFx: { ...surfaceFx, [k]: v } });

  return (
    <AdminAssetWorkbenchShell
      collection="styles"
      backHref="/admin/catalog/styles"
      collectionLabel="Estilos (33)"
      asset={asset}
      onChangeAsset={setAsset}
      renderStage={({ currentTimeSec, testBrandPalette }) => (
        <AnimatedStyleShowcase
          styleRecord={styleRec}
          brandPalette={testBrandPalette}
          mode="controlled"
          currentTimeSec={currentTimeSec}
          className="w-full h-full"
        />
      )}
      tabs={[
        {
          id: 'tokens',
          label: 'Design Tokens',
          render: () => (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                {(['canvasBg', 'surfaceBg', 'primary', 'secondary', 'accent', 'textPrimary'] as const).map(
                  (tk) => (
                    <label key={tk} className="block space-y-1">
                      <span className="text-zinc-400">{tk}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={tokens[tk] || '#18181b'}
                          onChange={(e) => updateToken(tk, e.target.value)}
                          className="w-8 h-8 rounded bg-[#0a0a0a] border border-zinc-800 shrink-0"
                        />
                        <input
                          value={tokens[tk] || ''}
                          onChange={(e) => updateToken(tk, e.target.value)}
                          className="w-full px-2 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 font-mono text-[11px] text-zinc-100"
                        />
                      </div>
                    </label>
                  )
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-400">Fonte Display</span>
                  <input
                    value={tokens.fontDisplay || ''}
                    onChange={(e) => updateToken('fontDisplay', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Raio Borda (px)</span>
                  <input
                    type="number"
                    value={tokens.radiusPx ?? 12}
                    onChange={(e) => updateToken('radiusPx', Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  />
                </label>
              </div>
            </div>
          ),
        },
        {
          id: 'surface',
          label: 'Superfície & CSS',
          render: () => (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">Motion Feel</span>
                <select
                  value={surfaceFx.motionFeel || 'smooth-cinema'}
                  onChange={(e) => updateSurface('motionFeel', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                >
                  <option value="smooth-cinema">Smooth Cinema</option>
                  <option value="snappy-pop">Snappy Pop</option>
                  <option value="stop-motion-12fps">Stop-Motion 12fps</option>
                  <option value="stepped-8bit">Stepped 8-bit</option>
                  <option value="organic-boil">Organic Boil</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">CSS Skin Override</span>
                <textarea
                  rows={8}
                  value={String(asset.cssSkinOverride || '')}
                  onChange={(e) => setAsset({ ...asset, cssSkinOverride: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-[#0a0a0a] border border-zinc-800 font-mono text-[11px] text-zinc-200"
                />
              </label>
            </div>
          ),
        },
      ]}
    />
  );
}
