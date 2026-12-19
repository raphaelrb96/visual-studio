'use client';

import React, { useMemo, useState } from 'react';
import { Eye, Layers, Sparkles } from 'lucide-react';
import {
  ENVIRONMENT_LOOK_PRESETS,
  ENVIRONMENT_PASS_META,
  normalizeEnvironmentPreset,
  resolveEnvironmentPipeline,
  type EnvironmentBlueprint,
  type EnvironmentColorLut,
  type EnvironmentGeometryDetail,
  type EnvironmentLightDirection,
  type EnvironmentLightingMood,
  type EnvironmentPassId,
  type EnvironmentRenderPipeline,
  type EnvironmentShadingMode,
  type EnvironmentTextureKind,
  type EnvironmentWeatherKind,
  type ParticleKind,
} from '@/lib/procedural-world/environments';

interface EnvironmentPipelineInspectorProps {
  world: EnvironmentBlueprint;
  onChangeWorld: (next: EnvironmentBlueprint) => void;
  previewStageLimit: number | null;
  onChangePreviewStageLimit: (stage: number | null) => void;
}

export default function EnvironmentPipelineInspector({
  world,
  onChangeWorld,
  previewStageLimit,
  onChangePreviewStageLimit,
}: EnvironmentPipelineInspectorProps) {
  const [selectedPass, setSelectedPass] = useState<EnvironmentPassId>('weather');

  const resolved = useMemo(
    () => resolveEnvironmentPipeline(world, normalizeEnvironmentPreset(world.preset), null),
    [world]
  );

  const updatePass = <K extends EnvironmentPassId>(
    passKey: K,
    patch: Partial<NonNullable<EnvironmentRenderPipeline[K]>>
  ) => {
    const nextPipeline: EnvironmentRenderPipeline = {
      ...resolved,
      ...(world.renderPipeline || {}),
      [passKey]: {
        ...resolved[passKey],
        ...patch,
      },
    };
    const nextWorld: EnvironmentBlueprint = {
      ...world,
      renderPipeline: nextPipeline,
    };

    // Mantém campos legados sincronizados para compatibilidade com cards e timeline
    if (passKey === 'weather' && 'kind' in patch && patch.kind) {
      const k = patch.kind as EnvironmentWeatherKind;
      nextWorld.particleKind = (k === 'heavy-rain' ? 'rain' : k) as ParticleKind;
    }
    if (passKey === 'fog') {
      if ('color' in patch && typeof patch.color === 'string') nextWorld.fogColor = patch.color;
      if ('density' in patch && typeof patch.density === 'number') nextWorld.fogDensity = patch.density;
    }
    if (passKey === 'baseColour') {
      if ('skyTop' in patch && typeof patch.skyTop === 'string') nextWorld.skyTopColor = patch.skyTop;
      if ('skyBottom' in patch && typeof patch.skyBottom === 'string') nextWorld.skyBottomColor = patch.skyBottom;
      if ('floorColor' in patch && typeof patch.floorColor === 'string') nextWorld.horizonColor = patch.floorColor;
      if ('accentColor' in patch && typeof patch.accentColor === 'string') nextWorld.accentColor = patch.accentColor;
    }

    onChangeWorld(nextWorld);
  };

  const applyLookPreset = (presetId: string) => {
    const found = ENVIRONMENT_LOOK_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    onChangePreviewStageLimit(null);
    const p = found.pipeline;
    onChangeWorld({
      ...world,
      particleKind: (p.weather.kind === 'heavy-rain' ? 'rain' : p.weather.kind) as ParticleKind,
      fogColor: p.fog.color || world.fogColor,
      fogDensity: p.fog.density,
      skyTopColor: p.baseColour.skyTop || world.skyTopColor,
      skyBottomColor: p.baseColour.skyBottom || world.skyBottomColor,
      horizonColor: p.baseColour.floorColor || world.horizonColor,
      accentColor: p.baseColour.accentColor || world.accentColor,
      renderPipeline: {
        model: { ...p.model },
        baseColour: { ...p.baseColour },
        texture: { ...p.texture },
        shading: { ...p.shading },
        lighting: { ...p.lighting },
        fog: { ...p.fog },
        weather: { ...p.weather },
        postProcessing: { ...p.postProcessing },
      },
    });
  };

  const activeMeta = ENVIRONMENT_PASS_META.find((m) => m.id === selectedPass) || ENVIRONMENT_PASS_META[0];
  const activeCount = ENVIRONMENT_PASS_META.filter((m) => resolved[m.id].enabled).length;

  return (
    <div
      data-environment-pipeline-inspector="v11.7"
      className="p-3 rounded-xl bg-zinc-950/95 border border-zinc-800 space-y-3"
    >
      {/* Cabeçalho + Toggle Preview Progressivo 1→8 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Layers className="w-3.5 h-3.5 text-gold-400 shrink-0" />
          <span className="text-[10.5px] font-black uppercase tracking-wider text-gold-300 truncate">
            Pipeline 8 Camadas ({activeCount}/8)
          </span>
        </div>
        <button
          type="button"
          onClick={() => onChangePreviewStageLimit(previewStageLimit === null ? 1 : null)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
            previewStageLimit !== null
              ? 'bg-gold-500 text-black border-gold-400'
              : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:text-white'
          }`}
          title="Compare camada por camada de 1 (model) até 8 (post-processing)"
        >
          <Eye className="w-3 h-3" />
          <span>{previewStageLimit !== null ? `Comparando ${previewStageLimit}/8` : 'Comparar 1→8'}</span>
        </button>
      </div>

      {/* Slider Progressivo 1→8 (Antes → Depois ao vivo!) */}
      {previewStageLimit !== null && (
        <div className="p-2.5 rounded-lg bg-gold-500/10 border border-gold-500/35 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-gold-200">
              Construção Progressiva: {ENVIRONMENT_PASS_META[previewStageLimit - 1]?.badge}
            </span>
            <button
              type="button"
              onClick={() => onChangePreviewStageLimit(null)}
              className="text-[10px] text-zinc-300 hover:text-white underline"
            >
              Sair da comparação
            </button>
          </div>
          <input
            type="range"
            min={1}
            max={8}
            step={1}
            value={previewStageLimit}
            onChange={(e) => {
              const step = parseInt(e.target.value, 10);
              onChangePreviewStageLimit(step);
              const meta = ENVIRONMENT_PASS_META[step - 1];
              if (meta) setSelectedPass(meta.id);
            }}
            className="w-full accent-gold-400"
          />
          <div className="flex justify-between text-[9px] font-mono text-zinc-400">
            <span>1 model</span>
            <span>4 shading</span>
            <span>7 rain</span>
            <span>8 post</span>
          </div>
        </div>
      )}

      {/* Presets Rápidos de Look Cinematográfico */}
      <div className="space-y-1">
        <span className="text-[10px] font-bold text-zinc-400 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-gold-400" />
          Presets Rápidos (8 Camadas)
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {ENVIRONMENT_LOOK_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyLookPreset(preset.id)}
              title={preset.tagline}
              className="px-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-gold-500/40 text-left transition-colors"
            >
              <span className="block text-[10px] font-bold text-zinc-100 truncate">{preset.label}</span>
              <span className="block text-[9px] text-zinc-500 truncate">{preset.tagline}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid visual 2x4 das 8 Pílulas (1 model ... 8 post-processing) */}
      <div className="grid grid-cols-2 gap-1.5" data-pipeline-pills="true">
        {ENVIRONMENT_PASS_META.map((pass) => {
          const isEnabled =
            previewStageLimit !== null ? pass.step <= previewStageLimit : resolved[pass.id].enabled;
          const isSelected = selectedPass === pass.id;
          return (
            <div
              key={pass.id}
              className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-full border transition-all ${
                isSelected
                  ? 'bg-gold-400 text-zinc-950 border-gold-300 shadow-sm'
                  : isEnabled
                    ? 'bg-zinc-900 text-zinc-100 border-zinc-700 hover:border-zinc-500'
                    : 'bg-zinc-950 text-zinc-500 border-zinc-800/80'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedPass(pass.id);
                  if (previewStageLimit !== null) onChangePreviewStageLimit(pass.step);
                }}
                className="flex-1 text-left text-[10.5px] font-black tracking-tight truncate"
              >
                {pass.badge}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangePreviewStageLimit(null);
                  updatePass(pass.id, { enabled: !resolved[pass.id].enabled } as never);
                }}
                aria-label={`Alternar ${pass.badge}`}
                className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-black uppercase ${
                  isSelected
                    ? isEnabled
                      ? 'bg-zinc-950 text-gold-300'
                      : 'bg-zinc-950/50 text-zinc-300'
                    : isEnabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-zinc-800 text-zinc-500'
                }`}
              >
                {isEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Editor Detalhado da Camada Selecionada */}
      <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-zinc-800">
          <div>
            <p className="text-[11px] font-black text-white">
              {activeMeta.step}. {activeMeta.titlePt}
            </p>
            <p className="text-[9.5px] text-zinc-400">{activeMeta.summary}</p>
          </div>
          <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-zinc-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={resolved[selectedPass].enabled}
              onChange={(e) => {
                onChangePreviewStageLimit(null);
                updatePass(selectedPass, { enabled: e.target.checked } as never);
              }}
              className="accent-gold-400"
            />
            Ativo
          </label>
        </div>

        {/* 1 MODEL */}
        {selectedPass === 'model' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Detalhe Geométrico</label>
                <select
                  value={resolved.model.geometryDetail}
                  onChange={(e) =>
                    updatePass('model', { geometryDetail: e.target.value as EnvironmentGeometryDetail })
                  }
                  className="w-full px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-white"
                >
                  <option value="minimal">Minimalista (Limpo)</option>
                  <option value="architectural">Arquitetônico (Pilares + Piso)</option>
                  <option value="scenic">Cênico (Camadas Profundas)</option>
                </select>
              </div>
              <label className="flex items-center gap-2 pt-4 text-[10.5px] text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resolved.model.floorPerspective}
                  onChange={(e) => updatePass('model', { floorPerspective: e.target.checked })}
                  className="accent-gold-400"
                />
                Lajes de Piso 3D
              </label>
            </div>
            <label className="flex items-center gap-2 text-[10.5px] text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(resolved.model.inkOutlines)}
                onChange={(e) => updatePass('model', { inkOutlines: e.target.checked })}
                className="accent-gold-400"
              />
              Contornos Ink Ameixa (#241726) nas arestas (cartoon-3d-short)
            </label>
          </div>
        )}

        {/* 2 BASE COLOUR */}
        {selectedPass === 'baseColour' && (
          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-[10.5px] text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={resolved.baseColour.useBrandAccent}
                onChange={(e) => updatePass('baseColour', { useBrandAccent: e.target.checked })}
                className="accent-gold-400"
              />
              Usar paleta da marca ativa no acento
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400">Topo / Céu</span>
                <input
                  type="color"
                  value={resolved.baseColour.skyTop || world.skyTopColor || '#121218'}
                  onChange={(e) => updatePass('baseColour', { skyTop: e.target.value })}
                  className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400">Base / Parede</span>
                <input
                  type="color"
                  value={resolved.baseColour.skyBottom || world.skyBottomColor || '#09090D'}
                  onChange={(e) => updatePass('baseColour', { skyBottom: e.target.value })}
                  className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400">Cor do Piso</span>
                <input
                  type="color"
                  value={resolved.baseColour.floorColor || world.horizonColor || '#161720'}
                  onChange={(e) => updatePass('baseColour', { floorColor: e.target.value })}
                  className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400">Acento Cena</span>
                <input
                  type="color"
                  value={resolved.baseColour.accentColor || world.accentColor || '#F59E0B'}
                  onChange={(e) => updatePass('baseColour', { accentColor: e.target.value, useBrandAccent: false })}
                  className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
            <p className="text-[9.5px] text-zinc-500">
              Dica: desligue <strong>2 base colour</strong> para ver o cenário em Clay Blockout cinza neutro.
            </p>
          </div>
        )}

        {/* 3 TEXTURE */}
        {selectedPass === 'texture' && (
          <div className="space-y-2.5">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Material / Textura Procedural</label>
              <select
                value={resolved.texture.kind}
                onChange={(e) =>
                  updatePass('texture', {
                    kind: e.target.value as EnvironmentTextureKind,
                    enabled: e.target.value !== 'none',
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-white"
              >
                <option value="none">Sem Textura (Liso)</option>
                <option value="painted-toon">Pintura Toon (Cartoon 3D · Juntas Finas)</option>
                <option value="wet-asphalt">Asfalto Molhado / Urbano</option>
                <option value="concrete">Concreto Arquitetônico</option>
                <option value="editorial-paper">Papel Editorial / Algodão</option>
                <option value="wood-floor">Piso de Madeira</option>
                <option value="brushed-metal">Metal Escovado</option>
                <option value="snow-frost">Neve & Gelo Cristalino</option>
                <option value="blueprint-grid">Grade Milimetrada</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Intensidade</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.texture.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.texture.opacity}
                  onChange={(e) => updatePass('texture', { opacity: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Escala</span>
                  <span className="font-mono text-zinc-200">{resolved.texture.scale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={resolved.texture.scale}
                  onChange={(e) => updatePass('texture', { scale: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
            </div>
          </div>
        )}

        {/* 4 SHADING */}
        {selectedPass === 'shading' && (
          <div className="space-y-2.5">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Modo de Sombreamento</label>
              <select
                value={resolved.shading.mode}
                onChange={(e) => updatePass('shading', { mode: e.target.value as EnvironmentShadingMode })}
                className="w-full px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-white"
              >
                <option value="wet-reflective">Molhado Reflexivo (Poças & Especular)</option>
                <option value="soft-pbr">Estúdio PBR Suave</option>
                <option value="dramatic-ao">Dramático + Oclusão Profunda</option>
                <option value="cel-shaded">Cel-Shaded (Cartoon/Anime)</option>
                <option value="flat">Plano (Editorial)</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <div className="flex justify-between text-[9.5px]">
                  <span className="text-zinc-400">AO Chão</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.shading.aoStrength * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.shading.aoStrength}
                  onChange={(e) => updatePass('shading', { aoStrength: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[9.5px]">
                  <span className="text-zinc-400">Reflexo</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.shading.floorReflectivity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.shading.floorReflectivity}
                  onChange={(e) => updatePass('shading', { floorReflectivity: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[9.5px]">
                  <span className="text-zinc-400">Sombras</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.shading.shadowContrast * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.shading.shadowContrast}
                  onChange={(e) => updatePass('shading', { shadowContrast: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
            </div>
          </div>
        )}

        {/* 5 LIGHTING */}
        {selectedPass === 'lighting' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Clima de Luz</label>
                <select
                  value={resolved.lighting.mood}
                  onChange={(e) =>
                    updatePass('lighting', {
                      mood: e.target.value as EnvironmentLightingMood | 'golden-hour' | 'noir',
                    })
                  }
                  className="w-full px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-white"
                >
                  <option value="auto">Automático</option>
                  <option value="golden-hour">Golden Hour (Âmbar)</option>
                  <option value="dramatic">Dramático</option>
                  <option value="neon-night">Noite Neon</option>
                  <option value="warm-studio">Estúdio Quente</option>
                  <option value="noir">Noir Alto Contraste</option>
                  <option value="daylight">Luz do Dia</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Direção do Foco</label>
                <select
                  value={resolved.lighting.direction}
                  onChange={(e) =>
                    updatePass('lighting', { direction: e.target.value as EnvironmentLightDirection })
                  }
                  className="w-full px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-white"
                >
                  <option value="top-center">Topo Central</option>
                  <option value="top-left">Topo Esquerda</option>
                  <option value="top-right">Topo Direita</option>
                  <option value="side-dramatic">Lateral Dramática</option>
                  <option value="backlight">Contra-luz (Rim)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 items-center">
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Intensidade</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.lighting.intensity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.lighting.intensity}
                  onChange={(e) => updatePass('lighting', { intensity: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="flex items-center gap-2 pt-3 text-[10.5px] text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resolved.lighting.volumetricBeams}
                  onChange={(e) => updatePass('lighting', { volumetricBeams: e.target.checked })}
                  className="accent-gold-400"
                />
                Feixes Volumétricos
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400">Luz Principal</span>
                <input
                  type="color"
                  value={resolved.lighting.keyColor || '#FDBA74'}
                  onChange={(e) => updatePass('lighting', { keyColor: e.target.value })}
                  className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400">Rim Light</span>
                <input
                  type="color"
                  value={resolved.lighting.rimColor || '#38BDF8'}
                  onChange={(e) => updatePass('lighting', { rimColor: e.target.value })}
                  className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {/* 6 FOG */}
        {selectedPass === 'fog' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Densidade</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.fog.density * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.fog.density}
                  onChange={(e) => updatePass('fog', { density: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Altura Névoa</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.fog.heightPct)}%</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={72}
                  step={2}
                  value={resolved.fog.heightPct}
                  onChange={(e) => updatePass('fog', { heightPct: parseInt(e.target.value, 10) })}
                  className="w-full accent-gold-400"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 items-center">
              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400">Cor da Neblina</span>
                <input
                  type="color"
                  value={resolved.fog.color || '#141926'}
                  onChange={(e) => updatePass('fog', { color: e.target.value })}
                  className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-2 text-[10.5px] text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resolved.fog.animatedDrift}
                  onChange={(e) => updatePass('fog', { animatedDrift: e.target.checked })}
                  className="accent-gold-400"
                />
                Névoa em Movimento
              </label>
            </div>
          </div>
        )}

        {/* 7 RAIN / WEATHER */}
        {selectedPass === 'weather' && (
          <div className="space-y-2.5">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Clima & Partículas Dinâmicas</label>
              <select
                value={resolved.weather.kind}
                onChange={(e) =>
                  updatePass('weather', {
                    kind: e.target.value as EnvironmentWeatherKind,
                    enabled: e.target.value !== 'none',
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-white"
              >
                <option value="none">Sem Clima</option>
                <option value="rain">Chuva (2 Planos)</option>
                <option value="heavy-rain">Chuva Forte / Tempestade</option>
                <option value="snow">Neve / Flocos</option>
                <option value="dust">Poeira de Luz</option>
                <option value="bokeh">Bokeh Cinematográfico</option>
                <option value="sparks">Brasas / Faíscas</option>
                <option value="stars">Estrelas / Cosmos</option>
                <option value="fireflies">Vagalumes</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Intensidade</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.weather.intensity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.weather.intensity}
                  onChange={(e) => updatePass('weather', { intensity: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Ângulo Vento</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.weather.windAngle)}°</span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  step={2}
                  value={resolved.weather.windAngle}
                  onChange={(e) => updatePass('weather', { windAngle: parseInt(e.target.value, 10) })}
                  className="w-full accent-gold-400"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-[10.5px] text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={resolved.weather.floorSplashes}
                onChange={(e) => updatePass('weather', { floorSplashes: e.target.checked })}
                className="accent-gold-400"
              />
              Respingos & Ondas Animadas no Piso (Chuva)
            </label>
          </div>
        )}

        {/* 8 POST-PROCESSING */}
        {selectedPass === 'postProcessing' && (
          <div className="space-y-2.5">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Color Grading (LUT)</label>
              <select
                value={resolved.postProcessing.lut}
                onChange={(e) =>
                  updatePass('postProcessing', { lut: e.target.value as EnvironmentColorLut })
                }
                className="w-full px-2 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-white"
              >
                <option value="none">Sem Grade</option>
                <option value="cinema-teal-orange">Cinema Teal &amp; Orange</option>
                <option value="warm-film">Filme Quente (35mm)</option>
                <option value="noir-contrast">Noir Alto Contraste</option>
                <option value="cyber-neon">Cyber Neon</option>
                <option value="bleach-bypass">Bleach Bypass (Frio)</option>
                <option value="editorial-clean">Editorial Clean</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Bloom / Brilho</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.postProcessing.bloom * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.postProcessing.bloom}
                  onChange={(e) => updatePass('postProcessing', { bloom: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Vinheta</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.postProcessing.vignette * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.postProcessing.vignette}
                  onChange={(e) => updatePass('postProcessing', { vignette: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Film Grain</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.postProcessing.filmGrain * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.postProcessing.filmGrain}
                  onChange={(e) => updatePass('postProcessing', { filmGrain: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Aberração RGB</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.postProcessing.chromaticAberration * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={resolved.postProcessing.chromaticAberration}
                  onChange={(e) =>
                    updatePass('postProcessing', { chromaticAberration: parseFloat(e.target.value) })
                  }
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Contraste</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.postProcessing.contrast * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.45}
                  step={0.05}
                  value={resolved.postProcessing.contrast}
                  onChange={(e) => updatePass('postProcessing', { contrast: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Saturação</span>
                  <span className="font-mono text-zinc-200">{Math.round(resolved.postProcessing.saturation * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.6}
                  step={0.05}
                  value={resolved.postProcessing.saturation}
                  onChange={(e) => updatePass('postProcessing', { saturation: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-zinc-400">Desfoque Fundo (DoF)</span>
                  <span className="font-mono text-zinc-200">{(resolved.postProcessing.dofBlur ?? 0).toFixed(1)}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.2}
                  value={resolved.postProcessing.dofBlur ?? 0}
                  onChange={(e) => updatePass('postProcessing', { dofBlur: parseFloat(e.target.value) })}
                  className="w-full accent-gold-400"
                />
              </label>
              <label className="flex items-center gap-2 pt-3 text-[10.5px] text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(resolved.postProcessing.warmBlackLift)}
                  onChange={(e) => updatePass('postProcessing', { warmBlackLift: e.target.checked })}
                  className="accent-gold-400"
                />
                Preto Quente (Warm Lift)
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
