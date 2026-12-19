'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import type {
  ObjectMotionPreset,
  ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';
import { AdminAssetWorkbenchShell } from '../AdminAssetWorkbenchShell';

const MOTION_PRESETS: ObjectMotionPreset[] = [
  'float',
  'bounce-pop',
  'spin-3d',
  'orbit-pulse',
  'pendulum',
  'draw-stroke',
  'none',
];

export function ObjectAdminEditor({ id }: { id: string }) {
  const [asset, setAsset] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/catalog?collection=procedural_objects&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.item) setAsset(json.item);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando editor de objeto...
      </div>
    );
  }
  if (!asset) {
    return <p className="text-xs text-rose-400 p-8">Objeto 2D não encontrado: {id}</p>;
  }

  const obj = asset as unknown as ProceduralObjectBlueprint;
  const propCfg = obj.propConfig || {};

  const updatePropCfg = (k: string, v: number) =>
    setAsset({ ...asset, propConfig: { ...propCfg, [k]: v } });

  return (
    <AdminAssetWorkbenchShell
      collection="procedural_objects"
      backHref="/admin/catalog/objects"
      collectionLabel="Objetos 2D"
      asset={asset}
      onChangeAsset={setAsset}
      renderStage={({ currentTimeSec, testStyle, testBrandPalette }) => (
        <div className="w-full h-full flex items-center justify-center bg-zinc-900/40">
          <ProceduralObjectRuntime
            blueprint={obj}
            mode="controlled"
            currentTimeSec={currentTimeSec}
            standaloneStage={true}
            activeStyle={testStyle}
            brandPalette={testBrandPalette}
            className="w-full h-full"
          />
        </div>
      )}
      tabs={[
        {
          id: 'motion',
          label: 'Movimento & Cores',
          render: () => (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">Motion Preset</span>
                <select
                  value={obj.motionPreset || 'float'}
                  onChange={(e) => setAsset({ ...asset, motionPreset: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                >
                  {MOTION_PRESETS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="block space-y-1">
                  <span className="text-zinc-400">Primária</span>
                  <input
                    type="color"
                    value={obj.primaryColor || '#3f3f46'}
                    onChange={(e) => setAsset({ ...asset, primaryColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#0a0a0a] border border-zinc-800"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Destaque</span>
                  <input
                    type="color"
                    value={obj.accentColor || '#d4af37'}
                    onChange={(e) => setAsset({ ...asset, accentColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#0a0a0a] border border-zinc-800"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Superfície</span>
                  <input
                    type="color"
                    value={obj.surfaceColor || '#f4f4f5'}
                    onChange={(e) => setAsset({ ...asset, surfaceColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#0a0a0a] border border-zinc-800"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-zinc-400">Stroke Scale ({propCfg.strokeScale ?? 1})</span>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={propCfg.strokeScale ?? 1}
                  onChange={(e) => updatePropCfg('strokeScale', Number(e.target.value))}
                  className="w-full"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">Velocidade ({propCfg.motionSpeed ?? 1}x)</span>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.1}
                  value={propCfg.motionSpeed ?? 1}
                  onChange={(e) => updatePropCfg('motionSpeed', Number(e.target.value))}
                  className="w-full"
                />
              </label>
            </div>
          ),
        },
        {
          id: 'svg',
          label: 'SVG / Cutout',
          render: () => (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">URL PNG Cutout (mediaUrl)</span>
                <input
                  value={String(asset.mediaUrl || '')}
                  onChange={(e) => setAsset({ ...asset, mediaUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">SVG Inline (customSvgMarkup)</span>
                <textarea
                  rows={8}
                  value={String(asset.customSvgMarkup || '')}
                  onChange={(e) => setAsset({ ...asset, customSvgMarkup: e.target.value })}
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
