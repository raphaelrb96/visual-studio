'use client';

import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Footprints,
  GripHorizontal,
  Navigation,
  RotateCcw,
  Shield,
  Sliders,
  Wind,
} from 'lucide-react';
import {
  DEFAULT_NAVIGATION_CONFIG,
  type NavigationConfig,
} from '@/lib/studio-3d/cyber-city/types';

export interface NavigationFloatingPanelProps {
  config: NavigationConfig;
  isPointerLocked: boolean;
  onChangeConfig: (patch: Partial<NavigationConfig>) => void;
  onRequestPointerLock: () => void;
  onRespawnAtCore: () => void;
}

/**
 * CONTAINER FLUTUANTE DE NAVEGAÇÃO (MODO VIRTUAL · JOGO EM 1ª PESSOA)
 *
 * - Permite arrastar livremente pela tela, recolher/expandir e calibrar em tempo real:
 *   velocidade de caminhada, sensibilidade do mouse, altura dos olhos, campo de visão (FOV),
 *   colisão inteligente de portas/paredes e voo vertical livre.
 */
export function NavigationFloatingPanel({
  config,
  isPointerLocked,
  onChangeConfig,
  onRequestPointerLock,
  onRespawnAtCore,
}: NavigationFloatingPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setOffset({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleResetDefaults = () => {
    onChangeConfig({
      walkSpeed: DEFAULT_NAVIGATION_CONFIG.walkSpeed,
      lookSensitivity: DEFAULT_NAVIGATION_CONFIG.lookSensitivity,
      eyeHeight: DEFAULT_NAVIGATION_CONFIG.eyeHeight,
      fov: DEFAULT_NAVIGATION_CONFIG.fov,
      collisionsEnabled: DEFAULT_NAVIGATION_CONFIG.collisionsEnabled,
      freeFlyVertical: DEFAULT_NAVIGATION_CONFIG.freeFlyVertical,
    });
  };

  return (
    <div
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute top-28 left-4 z-30 w-72 rounded-2xl border border-amber-500/40 bg-[#090d16]/92 backdrop-blur-xl shadow-[0_18px_50px_rgba(0,0,0,0.75)] overflow-hidden text-xs select-none"
    >
      {/* Cabeçalho Arrastável */}
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        className="px-3 py-2.5 border-b border-zinc-800/90 bg-gradient-to-r from-amber-500/15 via-zinc-900/80 to-zinc-900/90 flex items-center justify-between gap-2 cursor-move"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <Footprints className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="font-black text-white uppercase tracking-wider text-[11px] truncate">
            Navegação Virtual
          </span>
        </div>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setCollapsed((v) => !v)}
          className="p-1 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-white transition"
          title={collapsed ? 'Expandir controles' : 'Recolher controles'}
        >
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-3 space-y-3">
          {/* Guia Rápido de Teclas */}
          <div className="p-2 rounded-xl bg-zinc-950/85 border border-zinc-800/90 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono text-zinc-300">
            <span>
              <strong className="text-amber-300">WASD / Setas</strong> Andar
            </span>
            <span>
              <strong className="text-amber-300">Shift</strong> Correr
            </span>
            <span>
              <strong className="text-sky-300">Mouse</strong> Olhar 360°
            </span>
          </div>

          {/* Botão Travar Mira Estilo Jogo FPS */}
          <button
            type="button"
            onClick={onRequestPointerLock}
            className={`w-full py-2 px-3 rounded-xl font-black text-[11px] flex items-center justify-center gap-1.5 border transition ${
              isPointerLocked
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                : 'bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 text-zinc-950 border-amber-300 shadow-[0_0_18px_rgba(245,184,0,0.28)]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>
              {isPointerLocked ? 'Mira FPS Ativa (ESC p/ soltar)' : 'Travar Mira Livre (Modo FPS)'}
            </span>
          </button>

          {/* Sliders de Ajuste Fino */}
          <div className="space-y-2.5">
            <div>
              <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                <span className="text-zinc-400 flex items-center gap-1">
                  <Sliders className="w-3 h-3 text-amber-400" />
                  Velocidade de Caminhada
                </span>
                <strong className="text-amber-300">{config.walkSpeed.toFixed(0)} m/s</strong>
              </div>
              <input
                type="range"
                min={4}
                max={45}
                step={1}
                value={config.walkSpeed}
                onChange={(e) => onChangeConfig({ walkSpeed: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                <span className="text-zinc-400">Sensibilidade do Mouse</span>
                <strong className="text-zinc-200">{config.lookSensitivity.toFixed(2)}x</strong>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.5}
                step={0.05}
                value={config.lookSensitivity}
                onChange={(e) => onChangeConfig({ lookSensitivity: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                <span className="text-zinc-400">Altura dos Olhos</span>
                <strong className="text-zinc-200">{config.eyeHeight.toFixed(2)} m</strong>
              </div>
              <input
                type="range"
                min={1.6}
                max={10.0}
                step={0.1}
                value={config.eyeHeight}
                onChange={(e) => onChangeConfig({ eyeHeight: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                <span className="text-zinc-400">Campo de Visão (FOV)</span>
                <strong className="text-zinc-200">{config.fov.toFixed(0)}°</strong>
              </div>
              <input
                type="range"
                min={42}
                max={85}
                step={1}
                value={config.fov}
                onChange={(e) => onChangeConfig({ fov: Number(e.target.value) })}
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
              />
            </div>
          </div>

          {/* Toggles Físicos */}
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => onChangeConfig({ collisionsEnabled: !config.collisionsEnabled })}
              className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 transition ${
                config.collisionsEnabled
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
              title="Quando desativada, permite atravessar livremente qualquer parede de vidro"
            >
              <Shield className="w-3 h-3" />
              <span>{config.collisionsEnabled ? 'Colisão: Ativa' : 'Livre (Fantasma)'}</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeConfig({ freeFlyVertical: !config.freeFlyVertical })}
              className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 transition ${
                config.freeFlyVertical
                  ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
              title="Permite subir com Espaço/E e descer com Q/C"
            >
              <Wind className="w-3 h-3" />
              <span>{config.freeFlyVertical ? 'Voo: Ativo' : 'No Piso'}</span>
            </button>
          </div>

          {config.freeFlyVertical && (
            <div className="text-[10px] font-mono text-violet-300 text-center bg-violet-950/35 border border-violet-500/30 rounded-lg py-1">
              Espaço / E = Subir · Q / C = Descer
            </div>
          )}

          {/* Ações Rápidas */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-zinc-800/80">
            <button
              type="button"
              onClick={onRespawnAtCore}
              className="flex-1 py-1.5 px-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 text-[10px] font-bold inline-flex items-center justify-center gap-1 transition"
            >
              <Navigation className="w-3 h-3 text-amber-400" />
              Ir ao Núcleo
            </button>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white text-[10px] font-bold inline-flex items-center gap-1 transition"
              title="Restaurar velocidade e câmera padrão"
            >
              <RotateCcw className="w-3 h-3" />
              Padrão
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
