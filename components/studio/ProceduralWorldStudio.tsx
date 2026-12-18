'use client';

import React from 'react';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  BUILTIN_PROCEDURAL_WORLDS,
  type CameraMoveKind,
  type CharacterActionKind,
  type CharacterArchetype,
  type CharacterBlueprint,
  type CharacterRenderMode,
  type EnvironmentBlueprint,
  type EnvironmentPresetId,
  type WorldRenderMode,
} from '@/lib/procedural-world';
import ProceduralWorldRuntime from './runtimes/ProceduralWorldRuntime';
import ProceduralCharacterRuntime from './runtimes/ProceduralCharacterRuntime';
import type { VisualStyleRecord } from '@/lib/visual-styles';

interface ProceduralWorldStudioProps {
  character: CharacterBlueprint;
  action: CharacterActionKind;
  environment: EnvironmentBlueprint;
  activeStyle?: VisualStyleRecord | null;
  onChangeCharacter: (next: CharacterBlueprint) => void;
  onChangeAction: (next: CharacterActionKind) => void;
  onChangeEnvironment: (next: EnvironmentBlueprint) => void;
}

export function ProceduralWorldStudio({
  character,
  action,
  environment,
  activeStyle = null,
  onChangeCharacter,
  onChangeAction,
  onChangeEnvironment,
}: ProceduralWorldStudioProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
      <div className="grid gap-4 md:grid-cols-[190px_1fr]">
        {/* Palco Vivo Composto: Mundo 2D/3D/HDRI/Real + Personagem Rigado ao vivo (cores próprias preservadas) */}
        <div className="relative aspect-[9/14] w-full rounded-xl overflow-hidden border border-zinc-700 bg-[#09090B]">
          <div className="absolute inset-0 z-0">
            <ProceduralWorldRuntime
              blueprint={environment}
              activeStyle={activeStyle}
              mode="loop"
              aspectRatio="9:16"
            />
          </div>
          <div
            className="absolute z-10 pointer-events-none"
            style={{ left: '50%', top: '58%', width: '68%', height: '62%', transform: 'translate(-50%, -50%)' }}
          >
            <ProceduralCharacterRuntime
              blueprint={character}
              action={action}
              isSpeaking={action === 'talk-gesture' || action === 'present-board'}
              activeStyle={activeStyle}
              mode="loop"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-300">
            Estúdio de Personagem & Ambiente (GLB · VRM · HDRI 360° · 2D · Ultra-Realista)
          </div>

          {/* Seletor Rápido Visual de Elenco (Personagens v7.0) */}
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
              Escolher Personagem do Catálogo ({BUILTIN_PROCEDURAL_CHARACTERS.length})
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

          {/* Seletor Rápido Visual de Mundos (HDRI 360° + 2D/3D) */}
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
              Escolher Cenário / Mundo ({BUILTIN_PROCEDURAL_WORLDS.length})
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
                    {w.name}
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
                <option value="3d-avatar-gltf">Personagem 3D Rigado (.GLB/.GLTF)</option>
                <option value="3d-vrm-avatar">Avatar Anime / VTuber (.VRM)</option>
                <option value="3d-procedural-rig">Boneco 3D PBR (Three.js)</option>
                <option value="2d-vector-rig">Ilustração 2D Editorial (Rig 14 Juntas)</option>
                <option value="ultrarealistic-photo-rig">Personagem Ultra-Realista</option>
                <option value="ultrarealistic-video-avatar">Avatar Vídeo Real</option>
              </select>
            </label>

            <label className="text-[11px] text-zinc-400">
              Arquétipo
              <select
                value={character.archetype}
                onChange={(e) =>
                  onChangeCharacter({ ...character, archetype: e.target.value as CharacterArchetype })
                }
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="narrator-pro">Narrador Editorial</option>
                <option value="robot-ai-assistant">Robô Assistente IA</option>
                <option value="cartoon-creator">Criador Cartoon</option>
                <option value="detective-noir">Detetive Noir</option>
                <option value="astronaut-explorer">Astronauta</option>
                <option value="teacher-mentor">Mentor / Professor</option>
                <option value="cyber-hacker">Dev / Cyber Hacker</option>
                <option value="minimal-mascot">Mascote Minimalista</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] text-zinc-400">
              Ação na Timeline (IK/FK/GLB)
              <select
                value={action}
                onChange={(e) => onChangeAction(e.target.value as CharacterActionKind)}
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="talk-gesture">Falando (Lip-Sync)</option>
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
                value={environment.renderMode || (environment.mode === '3d' ? '3d-procedural' : '2d-parallax')}
                onChange={(e) => {
                  const rm = e.target.value as WorldRenderMode;
                  onChangeEnvironment({
                    ...environment,
                    renderMode: rm,
                    mode: rm === '3d-procedural' ? '3d' : '2d',
                  });
                }}
                className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100"
              >
                <option value="3d-procedural">3D Three.js + HDRI 360° + PBR</option>
                <option value="2d-parallax">2D Paralaxe + Partículas</option>
                <option value="fictional-stylized">Fictício Estilizado</option>
                <option value="ultrarealistic-photo-2.5d">Foto Ultra-Realista 2.5D</option>
                <option value="ultrarealistic-video-bg">Vídeo Real (B-Roll)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] text-zinc-400">
              Cenário / Preset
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
                <option value="studio-editorial">Estúdio Editorial</option>
                <option value="night-city-parallax">Cidade Noturna</option>
                <option value="cartoon-forest">Floresta Cartoon</option>
                <option value="deep-space-nebula">Espaço & Nebulosa</option>
                <option value="low-poly-mountains">Montanhas Low-Poly</option>
                <option value="cyber-grid-lab">Cyber Grid Lab</option>
                <option value="noir-rain-alley">Beco Noir Chuva</option>
                <option value="documentary-desert">Deserto Documentário</option>
                <option value="modern-office">Escritório Moderno</option>
                <option value="podcast-stage">Palco Podcast</option>
              </select>
            </label>

            <label className="text-[11px] text-zinc-400">
              Câmera Virtual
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
                <option value="dolly-in">Dolly-In</option>
                <option value="orbit">Órbita 360°</option>
                <option value="tracking-shot">Tracking Lateral</option>
                <option value="crane-up">Crane Up</option>
                <option value="pan-parallax">Pan Paralaxe</option>
                <option value="static">Estático</option>
              </select>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
