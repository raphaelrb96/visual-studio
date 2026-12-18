'use client';

import React from 'react';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  BUILTIN_PROCEDURAL_WORLDS,
  type CameraMoveKind,
  type CharacterActionKind,
  type CharacterBlueprint,
  type CharacterFraming,
  type CharacterRenderMode,
  type EnvironmentBlueprint,
  type EnvironmentPresetId,
  type WorldRenderMode,
} from '@/lib/procedural-world';
import type { BrandColorInput } from '@/lib/studio-2d';
import ProceduralWorldRuntime from './runtimes/ProceduralWorldRuntime';
import ProceduralCharacterRuntime from './runtimes/ProceduralCharacterRuntime';
import type { VisualStyleRecord } from '@/lib/visual-styles';

interface ProceduralWorldStudioProps {
  character: CharacterBlueprint;
  action: CharacterActionKind;
  environment: EnvironmentBlueprint;
  activeStyle?: VisualStyleRecord | null;
  brandPalette?: BrandColorInput | null;
  brandLogoUrl?: string | null;
  onChangeCharacter: (next: CharacterBlueprint) => void;
  onChangeAction: (next: CharacterActionKind) => void;
  onChangeEnvironment: (next: EnvironmentBlueprint) => void;
}

export function ProceduralWorldStudio({
  character,
  action,
  environment,
  activeStyle = null,
  brandPalette = null,
  brandLogoUrl = null,
  onChangeCharacter,
  onChangeAction,
  onChangeEnvironment,
}: ProceduralWorldStudioProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
      <div className="grid gap-4 md:grid-cols-[190px_1fr]">
        {/* Palco Vivo Composto 2D Dual-Color: Ambiente 2D Paralaxe + Personagem 2D Contínuo */}
        <div className="relative aspect-[9/14] w-full rounded-xl overflow-hidden border border-zinc-700 bg-[#09090B]">
          <div className="absolute inset-0 z-0">
            <ProceduralWorldRuntime
              blueprint={environment}
              activeStyle={activeStyle}
              brandPalette={brandPalette}
              brandLogoUrl={brandLogoUrl}
              mode="loop"
              aspectRatio="9:16"
            />
          </div>
          <div
            className="absolute z-10 pointer-events-none"
            style={{
              left: '50%',
              top: '58%',
              width: '68%',
              height: '62%',
              transform: 'translate(-50%, -50%)',
            }}
          >
            <ProceduralCharacterRuntime
              blueprint={character}
              action={action}
              isSpeaking={action === 'talk-gesture' || action === 'present-board'}
              activeStyle={activeStyle}
              brandPalette={brandPalette}
              brandLogoUrl={brandLogoUrl}
              mode="loop"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-300">
            Estúdio 2D de Personagem & Ambiente (Dual-Color + Logo da Marca)
          </div>

          {/* Seletor Rápido de Elenco 2D */}
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
              Escolher Personagem 2D ({BUILTIN_PROCEDURAL_CHARACTERS.length})
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {BUILTIN_PROCEDURAL_CHARACTERS.map((ch) => {
                const selected = character.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      onChangeCharacter({ ...ch });
                      if (ch.defaultAction) onChangeAction(ch.defaultAction);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap transition shrink-0 ${
                      selected
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {ch.name.replace(/ \(.*\)$/, '')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seletor Rápido de Ambientes 2D */}
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
              Escolher Ambiente 2D ({BUILTIN_PROCEDURAL_WORLDS.length})
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {BUILTIN_PROCEDURAL_WORLDS.map((w) => {
                const selected = environment.id === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onChangeEnvironment({ ...w })}
                    className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap transition shrink-0 ${
                      selected
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {w.name.replace(/ \(.*\)$/, '')}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] text-zinc-400">
              Modalidade do Personagem
              <select
                value={character.renderMode || '2d-vector-rig'}
                onChange={(e) =>
                  onChangeCharacter({
                    ...character,
                    renderMode: e.target.value as CharacterRenderMode,
                  })
                }
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="2d-vector-rig">Personagem 2D Editorial (Dual-Color)</option>
                <option value="ultrarealistic-photo-rig">Foto Cutout Real 2.5D</option>
                <option value="ultrarealistic-video-avatar">Avatar Vídeo Real (.MP4)</option>
              </select>
            </label>

            <label className="text-[11px] text-zinc-400">
              Enquadramento 2D
              <select
                value={character.framing || 'full-body-rig'}
                onChange={(e) =>
                  onChangeCharacter({
                    ...character,
                    framing: e.target.value as CharacterFraming,
                  })
                }
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="full-body-rig">Corpo Inteiro (Rig Bézier)</option>
                <option value="editorial-bust">Busto Editorial (Close-Up)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] text-zinc-400">
              Ação na Timeline (IK/FK)
              <select
                value={action}
                onChange={(e) => onChangeAction(e.target.value as CharacterActionKind)}
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="talk-gesture">Falando (Lip-Sync PT-BR)</option>
                <option value="walk-cycle">Andando (Walk)</option>
                <option value="run-cycle">Correndo (Run)</option>
                <option value="wave-hand">Acenando</option>
                <option value="point-to-target">Apontando (IK 2 Ossos)</option>
                <option value="present-board">Apresentando</option>
                <option value="sit-typing">Digitando</option>
                <option value="think-chin">Pensando</option>
                <option value="jump-celebrate">Comemorando</option>
                <option value="idle-breathe">Respiração (Idle)</option>
              </select>
            </label>

            <label className="text-[11px] text-zinc-400">
              Modalidade do Ambiente
              <select
                value={environment.renderMode || '2d-parallax'}
                onChange={(e) =>
                  onChangeEnvironment({
                    ...environment,
                    renderMode: e.target.value as WorldRenderMode,
                    mode: '2d',
                  })
                }
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="2d-parallax">Ilustração 2D Paralaxe</option>
                <option value="fictional-stylized">Cenário Fictício 2D</option>
                <option value="ultrarealistic-photo-2.5d">Foto Real 2.5D (Ken Burns)</option>
                <option value="ultrarealistic-video-bg">Vídeo Real B-Roll (.MP4)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] text-zinc-400">
              Cenário 2D Base
              <select
                value={environment.preset}
                onChange={(e) =>
                  onChangeEnvironment({
                    ...environment,
                    preset: e.target.value as EnvironmentPresetId,
                  })
                }
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="studio-editorial">Estúdio Editorial + Telão</option>
                <option value="podcast-stage">Palco Podcast</option>
                <option value="modern-office">Escritório & Sala Criativa</option>
                <option value="night-city-parallax">Metrópole Noturna</option>
                <option value="cartoon-forest">Floresta Cartoon</option>
                <option value="low-poly-mountains">Montanhas & Natureza</option>
                <option value="cyber-grid-lab">Laboratório Tech</option>
                <option value="deep-space-nebula">Espaço & Nebulosa</option>
                <option value="noir-rain-alley">Cena Noir & Chuva</option>
                <option value="documentary-desert">Deserto Documentário</option>
              </select>
            </label>

            <label className="text-[11px] text-zinc-400">
              Câmera 2D Paralaxe
              <select
                value={environment.cameraMove || 'dolly-in'}
                onChange={(e) =>
                  onChangeEnvironment({
                    ...environment,
                    cameraMove: e.target.value as CameraMoveKind,
                  })
                }
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="dolly-in">Dolly-In Suave</option>
                <option value="pan-right">Pan Direita</option>
                <option value="pan-left">Pan Esquerda</option>
                <option value="orbit">Órbita Paralaxe</option>
                <option value="ken-burns">Ken Burns Editorial</option>
                <option value="static">Estático</option>
              </select>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
