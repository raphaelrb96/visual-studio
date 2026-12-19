'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import EffectStageFrame, {
  type EffectStageFrameHandle,
} from '@/components/effects/EffectStageFrame';
import { AdminAssetWorkbenchShell } from '../AdminAssetWorkbenchShell';

export function EffectAdminEditor({ id }: { id: string }) {
  const [asset, setAsset] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [playKey, setPlayKey] = useState(0);
  const [blankMediaSlots, setBlankMediaSlots] = useState(false);
  const frameRef = useRef<EffectStageFrameHandle | null>(null);

  useEffect(() => {
    fetch(`/api/admin/catalog?collection=effects&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.item) setAsset(json.item);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" /> Carregando editor de efeito...
      </div>
    );
  }
  if (!asset) {
    return <p className="text-xs text-rose-400 p-8">Efeito não encontrado: {id}</p>;
  }

  const updateField = (key: string, value: unknown) => {
    setAsset((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  return (
    <AdminAssetWorkbenchShell
      collection="effects"
      backHref="/admin/catalog/effects"
      collectionLabel="Efeitos"
      asset={asset}
      onChangeAsset={setAsset}
      renderStage={({ asset: a, aspectRatio, currentTimeSec, testStyle, testBrandPalette }) => {
        frameRef.current?.seek(currentTimeSec);
        return (
          <EffectStageFrame
            ref={frameRef}
            effectId={String(a.id)}
            name={String(a.name || a.id)}
            durationSec={Number(a.durationSec || 4)}
            htmlTemplate={typeof a.htmlTemplate === 'string' ? a.htmlTemplate : undefined}
            cssTemplate={typeof a.cssTemplate === 'string' ? a.cssTemplate : undefined}
            gsapTimeline={typeof a.gsapTimeline === 'string' ? a.gsapTimeline : undefined}
            activeStyle={testStyle}
            brandPalette={testBrandPalette}
            blankMediaSlots={blankMediaSlots}
            aspectRatio={aspectRatio}
            mode="controlled"
            playKey={playKey}
            className="w-full h-full"
          />
        );
      }}
      tabs={[
        {
          id: 'general',
          label: 'Geral',
          render: () => (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">Nome</span>
                <input
                  value={String(asset.name || '')}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-400">Categoria</span>
                  <input
                    value={String(asset.category || '')}
                    onChange={(e) => updateField('category', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Duração (s)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    value={Number(asset.durationSec || 4)}
                    onChange={(e) => updateField('durationSec', Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-zinc-400">Descrição</span>
                <textarea
                  rows={3}
                  value={String(asset.description || '')}
                  onChange={(e) => updateField('description', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100"
                />
              </label>
              <label className="flex items-center gap-2 text-zinc-300 pt-1">
                <input
                  type="checkbox"
                  checked={blankMediaSlots}
                  onChange={(e) => setBlankMediaSlots(e.target.checked)}
                />
                Testar slots de mídia em branco (wireframe)
              </label>
            </div>
          ),
        },
        {
          id: 'code',
          label: 'HTML / CSS / GSAP',
          render: () => (
            <div className="space-y-3 text-xs">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setPlayKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Recarregar Palco
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-zinc-400">htmlTemplate</span>
                <textarea
                  rows={6}
                  value={String(asset.htmlTemplate || '')}
                  onChange={(e) => updateField('htmlTemplate', e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-zinc-200"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">cssTemplate</span>
                <textarea
                  rows={6}
                  value={String(asset.cssTemplate || '')}
                  onChange={(e) => updateField('cssTemplate', e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-zinc-200"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">gsapTimeline</span>
                <textarea
                  rows={6}
                  value={String(asset.gsapTimeline || '')}
                  onChange={(e) => updateField('gsapTimeline', e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-zinc-200"
                />
              </label>
            </div>
          ),
        },
      ]}
    />
  );
}
