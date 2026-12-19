'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import {
  BUILTIN_PROCEDURAL_WORLDS,
  extractSceneLightContext,
} from '@/lib/procedural-world/environments';
import type {
  CharacterActionKind,
  CharacterBlueprint,
  CharacterExpression,
  CharacterProportionPreset,
} from '@/lib/procedural-world/characters';
import { AdminAssetWorkbenchShell } from '../AdminAssetWorkbenchShell';

const ACTIONS: CharacterActionKind[] = [
  'idle-breathe',
  'talk-gesture',
  'walk-cycle',
  'wave-hand',
  'point-to-target',
  'jump-celebrate',
];

const EXPRESSIONS: CharacterExpression[] = [
  'happy',
  'neutral',
  'focused',
  'surprised',
  'excited',
];

export function CharacterAdminEditor({ id }: { id: string }) {
  const [asset, setAsset] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewAction, setPreviewAction] = useState<CharacterActionKind>('talk-gesture');
  const [isSpeaking, setIsSpeaking] = useState(true);
  const [bgWorldId, setBgWorldId] = useState(BUILTIN_PROCEDURAL_WORLDS[0]?.id || '');

  useEffect(() => {
    fetch(`/api/admin/catalog?collection=procedural_characters&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.item) setAsset(json.item);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" /> Carregando editor de personagem...
      </div>
    );
  }
  if (!asset) {
    return <p className="text-xs text-rose-400 p-8">Personagem não encontrado: {id}</p>;
  }

  const char = asset as unknown as CharacterBlueprint;
  const bgWorld = BUILTIN_PROCEDURAL_WORLDS.find((w) => w.id === bgWorldId) || BUILTIN_PROCEDURAL_WORLDS[0];

  return (
    <AdminAssetWorkbenchShell
      collection="procedural_characters"
      backHref="/admin/catalog/characters"
      collectionLabel="Personagens 2D"
      asset={asset}
      onChangeAsset={setAsset}
      renderStage={({ currentTimeSec, testStyle, testBrandPalette }) => (
        <div className="w-full h-full flex items-center justify-center bg-zinc-900/40">
          <ProceduralCharacterRuntime
            blueprint={char}
            action={previewAction}
            isSpeaking={isSpeaking}
            activeStyle={testStyle}
            brandPalette={testBrandPalette}
            sceneLight={bgWorld ? extractSceneLightContext(bgWorld) : null}
            mode="controlled"
            currentTimeSec={currentTimeSec}
            standaloneStage={true}
            className="w-full h-full"
          />
        </div>
      )}
      tabs={[
        {
          id: 'rig',
          label: 'Rig & Dual-Color',
          render: () => (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-zinc-400">Ação de Teste</span>
                  <select
                    value={previewAction}
                    onChange={(e) => setPreviewAction(e.target.value as CharacterActionKind)}
                    className="w-full px-2 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  >
                    {ACTIONS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Expressão</span>
                  <select
                    value={char.expression || 'happy'}
                    onChange={(e) => setAsset({ ...asset, expression: e.target.value })}
                    className="w-full px-2 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  >
                    {EXPRESSIONS.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={isSpeaking}
                  onChange={(e) => setIsSpeaking(e.target.checked)}
                />
                Simular fala / Lip-Sync PT-BR (6 visemas)
              </label>

              <label className="block space-y-1">
                <span className="text-zinc-400">Luz de Cena (Ambiente de Teste)</span>
                <select
                  value={bgWorldId}
                  onChange={(e) => setBgWorldId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                >
                  {BUILTIN_PROCEDURAL_WORLDS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-800">
                <label className="block space-y-1">
                  <span className="text-zinc-400">Pele (Fiel Imutável)</span>
                  <input
                    type="color"
                    value={char.skinColor || '#f2c7a5'}
                    onChange={(e) => setAsset({ ...asset, skinColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#0a0a0a] border border-zinc-800"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Cabelo (Fiel Imutável)</span>
                  <input
                    type="color"
                    value={char.hairColor || '#2b1e1a'}
                    onChange={(e) => setAsset({ ...asset, hairColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#0a0a0a] border border-zinc-800"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Uniforme (Fallback Marca)</span>
                  <input
                    type="color"
                    value={char.primaryColor || '#3f3f46'}
                    onChange={(e) => setAsset({ ...asset, primaryColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#0a0a0a] border border-zinc-800"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Destaque (Fallback Marca)</span>
                  <input
                    type="color"
                    value={char.accentColor || '#d4af37'}
                    onChange={(e) => setAsset({ ...asset, accentColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#0a0a0a] border border-zinc-800"
                  />
                </label>
              </div>
            </div>
          ),
        },
        {
          id: 'traits',
          label: 'Proporções & Traits',
          render: () => {
            const traits = char.traits || {};
            const updateTrait = (k: string, v: unknown) =>
              setAsset({ ...asset, traits: { ...traits, [k]: v } });
            return (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-zinc-400">Preset Anatômico</span>
                  <select
                    value={traits.proportionPreset || 'editorial'}
                    onChange={(e) =>
                      updateTrait('proportionPreset', e.target.value as CharacterProportionPreset)
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                  >
                    <option value="editorial">Editorial</option>
                    <option value="chibi">Chibi</option>
                    <option value="tall-anime">Tall Anime</option>
                    <option value="plush">Plush</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Escala Cabeça ({traits.headScale ?? 1})</span>
                  <input
                    type="range"
                    min={0.8}
                    max={1.35}
                    step={0.05}
                    value={traits.headScale ?? 1}
                    onChange={(e) => updateTrait('headScale', Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Espessura Traço ({traits.outlineWeight ?? 1})</span>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={traits.outlineWeight ?? 1}
                    onChange={(e) => updateTrait('outlineWeight', Number(e.target.value))}
                    className="w-full"
                  />
                </label>
              </div>
            );
          },
        },
      ]}
    />
  );
}
