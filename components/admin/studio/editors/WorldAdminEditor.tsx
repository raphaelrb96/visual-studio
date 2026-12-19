'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import EnvironmentPipelineInspector from '@/components/studio/EnvironmentPipelineInspector';
import {
  extractSceneLightContext,
  type EnvironmentBlueprint,
} from '@/lib/procedural-world/environments';
import { BUILTIN_PROCEDURAL_CHARACTERS } from '@/lib/procedural-world/characters';
import { AdminAssetWorkbenchShell } from '../AdminAssetWorkbenchShell';

export function WorldAdminEditor({ id }: { id: string }) {
  const [asset, setAsset] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFloorGuide, setShowFloorGuide] = useState(true);
  const [showTestAvatar, setShowTestAvatar] = useState(true);
  const [previewStageLimit, setPreviewStageLimit] = useState<number | null>(null);

  useEffect(() => {
    fetch(`/api/admin/catalog?collection=procedural_worlds&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.item) setAsset(json.item);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" /> Carregando editor de ambiente...
      </div>
    );
  }
  if (!asset) {
    return <p className="text-xs text-rose-400 p-8">Ambiente não encontrado: {id}</p>;
  }

  const world = asset as unknown as EnvironmentBlueprint;
  const testChar = BUILTIN_PROCEDURAL_CHARACTERS[0];
  const groundY = world.groundPlane?.groundY ?? 78;

  return (
    <AdminAssetWorkbenchShell
      collection="procedural_worlds"
      backHref="/admin/catalog/worlds"
      collectionLabel="Ambientes 2D/2.5D"
      asset={asset}
      onChangeAsset={setAsset}
      renderStage={({ aspectRatio, currentTimeSec, testStyle, testBrandPalette }) => {
        const sceneLight = extractSceneLightContext(world);
        return (
          <div className="relative w-full h-full">
            <ProceduralWorldRuntime
              blueprint={world}
              mode="controlled"
              currentTimeSec={currentTimeSec}
              aspectRatio={aspectRatio}
              activeStyle={testStyle}
              brandPalette={testBrandPalette}
              showFloorGuide={showFloorGuide}
              previewStageLimit={previewStageLimit}
              className="w-full h-full"
            />
            {showTestAvatar && testChar && (
              <div
                className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
                style={{
                  bottom: `${Math.max(4, 100 - groundY)}%`,
                  width: '44%',
                  height: '52%',
                }}
              >
                <ProceduralCharacterRuntime
                  blueprint={testChar}
                  mode="controlled"
                  currentTimeSec={currentTimeSec}
                  activeStyle={testStyle}
                  brandPalette={testBrandPalette}
                  sceneLight={sceneLight}
                  className="w-full h-full"
                />
              </div>
            )}
          </div>
        );
      }}
      tabs={[
        {
          id: 'pipeline',
          label: 'Pipeline 8 Camadas',
          render: () => (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-3 text-xs pb-2 border-b border-zinc-800">
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={showFloorGuide}
                    onChange={(e) => setShowFloorGuide(e.target.checked)}
                  />
                  Linha de Chão
                </label>
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={showTestAvatar}
                    onChange={(e) => setShowTestAvatar(e.target.checked)}
                  />
                  Avatar de Teste (SceneLightContext)
                </label>
              </div>
              <EnvironmentPipelineInspector
                world={world}
                onChangeWorld={(nextWorld) =>
                  setAsset(nextWorld as unknown as Record<string, unknown>)
                }
                previewStageLimit={previewStageLimit}
                onChangePreviewStageLimit={setPreviewStageLimit}
              />
            </div>
          ),
        },
        {
          id: 'ground',
          label: 'Chão & 2.5D',
          render: () => (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">Altura do Chão groundY ({groundY}%)</span>
                <input
                  type="range"
                  min={55}
                  max={88}
                  step={1}
                  value={groundY}
                  onChange={(e) =>
                    setAsset({
                      ...asset,
                      groundPlane: {
                        ...(world.groundPlane || {}),
                        groundY: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">URL de Cenário 2.5D (mediaUrl)</span>
                <input
                  value={String(asset.mediaUrl || '')}
                  onChange={(e) => setAsset({ ...asset, mediaUrl: e.target.value })}
                  placeholder="https://... ou /api/admin/storage/stream?path=..."
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">Prompt de IA (aiPrompt)</span>
                <textarea
                  rows={3}
                  value={String(asset.aiPrompt || '')}
                  onChange={(e) => setAsset({ ...asset, aiPrompt: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100"
                />
              </label>
            </div>
          ),
        },
      ]}
    />
  );
}
