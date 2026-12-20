'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2, Volume2 } from 'lucide-react';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';
import { CaptionThemePicker } from '@/components/studio/CaptionThemePicker';
import type { CaptionThemeId } from '@/lib/animated-text';
import { BUILTIN_VISUAL_STYLES } from '@/lib/visual-styles';
import { BUILTIN_PROCEDURAL_WORLDS } from '@/lib/procedural-world/environments';
import type { VideoModelRecord, VideoModelScene } from '@/lib/video-models';
import { AdminAssetWorkbenchShell } from '../AdminAssetWorkbenchShell';

const VOICES = [
  'pt-BR-AntonioNeural',
  'pt-BR-FranciscaNeural',
  'pt-BR-ThalitaNeural',
];

export function ModelAdminEditor({ id }: { id: string }) {
  const [asset, setAsset] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [forceRegenNarration, setForceRegenNarration] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/catalog?collection=video_models&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.item) setAsset(json.item);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando editor de modelo...
      </div>
    );
  }
  if (!asset) {
    return <p className="text-xs text-rose-400 p-8">Modelo de vídeo não encontrado: {id}</p>;
  }

  const model = asset as unknown as VideoModelRecord;
  const scenes = Array.isArray(model.scenes) ? model.scenes : [];
  const activeScene: VideoModelScene | undefined = scenes[selectedSceneIdx] || scenes[0];

  const updateScene = (idx: number, patch: Partial<VideoModelScene>) => {
    const nextScenes = scenes.map((sc, i) => (i === idx ? { ...sc, ...patch } : sc));
    setAsset((prev) => (prev ? { ...prev, scenes: nextScenes } : prev));
  };

  const addScene = () => {
    const last = scenes[scenes.length - 1];
    const startSec = last ? Number(last.startSec || 0) + Number(last.durationSec || 4) : 0;
    const newScene: VideoModelScene = {
      order: scenes.length + 1,
      effectId: last?.effectId || 'cover-star',
      startSec,
      durationSec: 4,
      act: 'demo',
      title: `Cena ${scenes.length + 1}`,
      headline: 'Nova Cena',
      narrationText: 'Narração da nova cena gerada na nuvem.',
      narrationVoice: 'pt-BR-AntonioNeural',
      worldId: last?.worldId || 'world-minimal-dark-studio',
    };
    setAsset((prev) => (prev ? { ...prev, scenes: [...scenes, newScene] } : prev));
    setSelectedSceneIdx(scenes.length);
  };

  const removeScene = (idx: number) => {
    if (scenes.length <= 1) return;
    const nextScenes = scenes
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, order: i + 1 }));
    setAsset((prev) => (prev ? { ...prev, scenes: nextScenes } : prev));
    setSelectedSceneIdx(Math.max(0, idx - 1));
  };

  return (
    <AdminAssetWorkbenchShell
      collection="video_models"
      backHref="/admin/catalog/models"
      collectionLabel="Modelos"
      asset={asset}
      onChangeAsset={setAsset}
      extraSavePayload={forceRegenNarration ? { forceRegenerateNarration: true } : undefined}
      renderStage={({ aspectRatio, currentTimeSec, testStyle, testBrandPalette }) => {
        const sceneAtTime =
          scenes.find(
            (s) =>
              currentTimeSec >= Number(s.startSec || 0) &&
              currentTimeSec < Number(s.startSec || 0) + Number(s.durationSec || 4)
          ) || activeScene;

        if (!sceneAtTime) return null;
        const localTime = Math.max(0, currentTimeSec - Number(sceneAtTime.startSec || 0));
        const resolvedStyle =
          testStyle ||
          BUILTIN_VISUAL_STYLES.find((st) => st.id === model.defaultStyleId) ||
          null;

        return (
          <SceneMasterCompositor
            scene={sceneAtTime}
            model={model}
            activeStyle={resolvedStyle}
            brandPalette={testBrandPalette}
            aspectRatio={aspectRatio}
            mode="controlled"
            currentTimeSec={localTime}
            wordTimings={sceneAtTime.narrationWords}
            showAutoCaption={true}
          />
        );
      }}
      tabs={[
        {
          id: 'scenes',
          label: `Cenas (${scenes.length})`,
          render: () => (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-300">Roteiro & Cenas</span>
                <button
                  type="button"
                  onClick={addScene}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gold-500/15 border border-gold-500/30 text-gold-300 font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Nova Cena
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {scenes.map((sc, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedSceneIdx(idx)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                      selectedSceneIdx === idx
                        ? 'bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black font-bold shadow-md shadow-gold-600/15 border-gold-400'
                        : 'bg-[#0a0a0a] text-zinc-300 border-zinc-800'
                    }`}
                  >
                    C{idx + 1} · {sc.act}
                  </button>
                ))}
              </div>

              {activeScene && (
                <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0a0a0a]/80 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gold-400">
                      Cena {selectedSceneIdx + 1} ({activeScene.durationSec}s)
                    </span>
                    {scenes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeScene(selectedSceneIdx)}
                        className="text-rose-400 hover:text-rose-300"
                        title="Remover cena"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-zinc-400">Headline</span>
                    <input
                      value={activeScene.headline || ''}
                      onChange={(e) => updateScene(selectedSceneIdx, { headline: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-100"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-zinc-400 flex items-center gap-1">
                      <Volume2 className="w-3 h-3 text-gold-400" />
                      Narração PT-BR (Narrativa-Primeiro na Nuvem)
                    </span>
                    <textarea
                      rows={3}
                      value={activeScene.narrationText || ''}
                      onChange={(e) =>
                        updateScene(selectedSceneIdx, { narrationText: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-100"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-zinc-400">Voz Neural</span>
                      <select
                        value={activeScene.narrationVoice || 'pt-BR-AntonioNeural'}
                        onChange={(e) =>
                          updateScene(selectedSceneIdx, { narrationVoice: e.target.value })
                        }
                        className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-100"
                      >
                        {VOICES.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-zinc-400">Ambiente 2D/2.5D</span>
                      <select
                        value={activeScene.worldId || ''}
                        onChange={(e) => updateScene(selectedSceneIdx, { worldId: e.target.value })}
                        className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-100"
                      >
                        <option value="">Nenhum</option>
                        {BUILTIN_PROCEDURAL_WORLDS.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-amber-300 pt-1">
                    <input
                      type="checkbox"
                      checked={forceRegenNarration}
                      onChange={(e) => setForceRegenNarration(e.target.checked)}
                    />
                    Forçar regeração de todas as narrações na nuvem ao salvar
                  </label>
                </div>
              )}
            </div>
          ),
        },
        {
          id: 'direction',
          label: 'Modelo & Direção',
          render: () => (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">Tagline</span>
                <input
                  value={String(asset.tagline || '')}
                  onChange={(e) => setAsset({ ...asset, tagline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">Estilo Padrão</span>
                <select
                  value={String(asset.defaultStyleId || '')}
                  onChange={(e) => setAsset({ ...asset, defaultStyleId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                >
                  {BUILTIN_VISUAL_STYLES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </label>
              <CaptionThemePicker
                value={(model.defaultCaptionThemeId || 'hormozi-pop') as CaptionThemeId}
                onChange={(themeId) => setAsset({ ...asset, defaultCaptionThemeId: themeId })}
              />
              <label className="block space-y-1">
                <span className="text-zinc-400">Descrição</span>
                <textarea
                  rows={3}
                  value={String(asset.description || '')}
                  onChange={(e) => setAsset({ ...asset, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                />
              </label>
            </div>
          ),
        },
      ]}
    />
  );
}
