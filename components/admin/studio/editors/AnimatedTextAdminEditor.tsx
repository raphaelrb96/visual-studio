'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import AnimatedTextRuntime from '@/components/studio/runtimes/AnimatedTextRuntime';
import {
  CAPTION_THEMES,
  type AnimatedTextLayer,
  type AnimatedTextPresetRecord,
  type CaptionThemeId,
  type TextEnterFx,
} from '@/lib/animated-text';
import { AdminAssetWorkbenchShell } from '../AdminAssetWorkbenchShell';

const ENTER_FX: TextEnterFx[] = [
  'pop-spring',
  'slide-up',
  'slide-left',
  'blur-in',
  'typewriter',
  'stamp-hit',
  'word-cascade',
  'mask-reveal',
];

export function AnimatedTextAdminEditor({ id }: { id: string }) {
  const [asset, setAsset] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/catalog?collection=animated_texts&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.item) setAsset(json.item);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando editor de texto animado...
      </div>
    );
  }
  if (!asset) {
    return <p className="text-xs text-rose-400 p-8">Texto animado não encontrado: {id}</p>;
  }

  const preset = asset as unknown as AnimatedTextPresetRecord;
  const layer = preset.layer || ({ id: preset.id, kind: 'caption', text: 'Texto Animado' } as AnimatedTextLayer);

  const updateLayer = (patch: Partial<AnimatedTextLayer>) =>
    setAsset({ ...asset, layer: { ...layer, ...patch } });

  return (
    <AdminAssetWorkbenchShell
      collection="animated_texts"
      backHref="/admin/catalog/animated-texts"
      collectionLabel="Textos Animados"
      asset={asset}
      onChangeAsset={setAsset}
      renderStage={({ currentTimeSec, testStyle, testBrandPalette }) => (
        <div className="w-full h-full bg-[#0a0a0a] relative">
          <AnimatedTextRuntime
            layer={layer}
            mode="controlled"
            currentTimeSec={currentTimeSec}
            activeStyle={testStyle}
            brandPalette={testBrandPalette}
          />
        </div>
      )}
      tabs={[
        {
          id: 'content',
          label: 'Conteúdo & Tema',
          render: () => (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">Texto Principal</span>
                <textarea
                  rows={3}
                  value={layer.text || ''}
                  onChange={(e) => updateLayer({ text: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">Badge / Kicker</span>
                <input
                  value={layer.badge || ''}
                  onChange={(e) => updateLayer({ badge: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-zinc-400">Tema de Legenda (10)</span>
                  <select
                    value={layer.themeId || 'hormozi-pop'}
                    onChange={(e) => updateLayer({ themeId: e.target.value as CaptionThemeId })}
                    className="w-full px-2 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  >
                    {Object.keys(CAPTION_THEMES).map((tid) => (
                      <option key={tid} value={tid}>
                        {tid}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Animação de Entrada</span>
                  <select
                    value={layer.animation?.enterFx || 'pop-spring'}
                    onChange={(e) =>
                      updateLayer({
                        animation: {
                          ...(layer.animation || {
                            enterFx: 'pop-spring',
                            emphasisFx: 'none',
                            exitFx: 'fade-out',
                          }),
                          enterFx: e.target.value as TextEnterFx,
                        },
                      })
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  >
                    {ENTER_FX.map((fx) => (
                      <option key={fx} value={fx}>
                        {fx}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-zinc-400">Posição Vertical Y ({layer.position?.yPct ?? 50}%)</span>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={layer.position?.yPct ?? 50}
                  onChange={(e) =>
                    updateLayer({
                      position: {
                        ...(layer.position || { anchor: 'center' }),
                        yPct: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full"
                />
              </label>
            </div>
          ),
        },
      ]}
    />
  );
}
