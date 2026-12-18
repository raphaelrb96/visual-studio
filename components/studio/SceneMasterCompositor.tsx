'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import EffectStageFrame, {
  type EffectStageFrameHandle,
  type StageBrandPalette,
  type StageSkinStyle,
} from '@/components/effects/EffectStageFrame';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import type { AnimatedTextLayer, CaptionThemeId } from '@/lib/animated-text';
import { resolveActiveSpeechAt, type SyncedWordTiming } from '@/lib/tts-viseme-sync';
import {
  getProceduralCharacterById,
  getProceduralObjectById,
  getProceduralWorldById,
  type CharacterBlueprint,
  type EnvironmentBlueprint,
  type ProceduralObjectBlueprint,
  type WorldAspectRatio,
} from '@/lib/procedural-world';
import { getVisualStyleById, type VisualStyleRecord } from '@/lib/visual-styles';
import {
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  useStyleGoogleFont,
} from '@/lib/studio-2d';
import type { VideoModelRecord, VideoModelScene } from '@/lib/video-models';
import ProceduralWorldRuntime from './runtimes/ProceduralWorldRuntime';
import ProceduralObjectRuntime from './runtimes/ProceduralObjectRuntime';
import ProceduralCharacterRuntime from './runtimes/ProceduralCharacterRuntime';
import AnimatedTextRuntime from './runtimes/AnimatedTextRuntime';

export interface SceneMasterCompositorProps {
  scene: VideoModelScene;
  model?: VideoModelRecord | null;
  effect?: VideoEffectItem | null;
  injectedEffectHtml?: string;
  activeStyle?: VisualStyleRecord | StageSkinStyle | null;
  brandPalette?: StageBrandPalette | null;
  /** Logomarca oficial da Marca Ativa Global para telões 2D, notebooks, troféus e crachás */
  brandLogoUrl?: string | null;
  mediaOverrides?: Record<string, string> | null;
  captionThemeId?: CaptionThemeId;
  aspectRatio?: WorldAspectRatio;
  /** Timestamps reais de fala (Edge TTS WordBoundary) para Karaoke + Visemas Lip-Sync (Etapa 17) */
  wordTimings?: SyncedWordTiming[];
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  playKey?: number;
  showAutoCaption?: boolean;
  onReady?: (info: { timelineDuration: number }) => void;
  onTriggerSfx?: (sfxAssetId: string, label?: string) => void;
  className?: string;
}

/**
 * SceneMasterCompositor v9.0 — Compositor Multi-Camada 100% 2D Determinístico (Dual-Color + Logo)
 * Empilha sob o mesmo clock t:
 *  L0: Ambiente 2D Paralaxe / Foto 2.5D / Vídeo B-Roll (ProceduralWorldRuntime) → Natureza Fiel + Telões/LEDs/Logo da Marca ✅
 *  L1: Efeito Visual Atômico (EffectStageFrame, opcional) → Estilo + Paleta da Marca ✅
 *  L2: Objetos 2D Editoriais / Iconify CC0 / Cutout PNG (ProceduralObjectRuntime) → Materiais Fiéis + Telas/Logo da Marca ✅
 *  L3: Personagens 2D Contínuos + 6 Visemas PT-BR (ProceduralCharacterRuntime) → Pele/Cabelo Fiéis + Uniforme/Logo da Marca ✅
 *  L4: Camadas de Texto Animado + Legenda Karaoke Edge TTS (AnimatedTextRuntime) → Estilo + Paleta da Marca ✅
 */
const SceneMasterCompositor = forwardRef<EffectStageFrameHandle, SceneMasterCompositorProps>(
  function SceneMasterCompositor(
    {
      scene,
      model,
      effect,
      injectedEffectHtml,
      activeStyle,
      brandPalette,
      brandLogoUrl,
      mediaOverrides,
      captionThemeId,
      aspectRatio,
      wordTimings,
      mode,
      currentTimeSec = 0,
      playKey = 0,
      showAutoCaption = true,
      onReady,
      onTriggerSfx,
      className = '',
    },
    ref
  ) {
    const effectStageRef = useRef<EffectStageFrameHandle | null>(null);
    const dur = Math.max(1, scene.durationSec || effect?.durationSec || 5);
    const effectiveAspect: WorldAspectRatio = aspectRatio || model?.aspectRatio || '9:16';

    // Resolve o VisualStyleRecord completo (tokens + surfaceFx) mesmo se o caller passar StageSkinStyle parcial
    const fullVisualStyle = useMemo<VisualStyleRecord | null>(() => {
      if (!activeStyle) return null;
      if ('surfaceFx' in activeStyle && activeStyle.surfaceFx) {
        return activeStyle as VisualStyleRecord;
      }
      return getVisualStyleById(activeStyle.id) || null;
    }, [activeStyle]);

    const styleProfile = useMemo(
      () => resolveStudio2DStyleProfile(fullVisualStyle),
      [fullVisualStyle]
    );
    useStyleGoogleFont(fullVisualStyle);
    const sceneOverlayUid = useMemo(
      () => sanitizeSvgId(`sc-${scene.order}-${fullVisualStyle?.id || 'def'}`),
      [scene.order, fullVisualStyle?.id]
    );

    useImperativeHandle(ref, () => ({
      seek(timeSec: number) {
        effectStageRef.current?.seek(timeSec);
      },
    }));

    // Resolver Mundo (prioriza override em model.worlds, depois catálogo builtin)
    const resolvedWorld = useMemo<EnvironmentBlueprint | null>(() => {
      if (!scene.worldId) return null;
      const fromModel = model?.worlds?.find((w) => w.id === scene.worldId);
      const base = fromModel || getProceduralWorldById(scene.worldId) || null;
      if (!base) return null;
      return scene.cameraMove ? { ...base, cameraMove: scene.cameraMove } : base;
    }, [scene.worldId, scene.cameraMove, model?.worlds]);

    // Decidir se o EffectStageFrame deve renderizar nesta cena
    const shouldRenderEffect = Boolean(
      effect && (!resolvedWorld || scene.useEffectOverlay === true)
    );

    // Em cenas procedurais puras (sem iframe EffectStageFrame), sinaliza pronto imediatamente
    useEffect(() => {
      if (mode === 'controlled' && !shouldRenderEffect && onReady) {
        onReady({ timelineDuration: dur });
      }
    }, [mode, shouldRenderEffect, onReady, dur, playKey]);

    // Resolver Objetos posicionados
    const resolvedProps = useMemo(() => {
      return (scene.propBindings || [])
        .map((binding, idx) => {
          const fromModel = model?.props?.find((p) => p.id === binding.propId);
          const bp: ProceduralObjectBlueprint | undefined =
            fromModel || getProceduralObjectById(binding.propId);
          if (!bp) return null;
          return {
            key: `${binding.propId}-${idx}`,
            binding,
            blueprint: binding.motionPreset
              ? { ...bp, motionPreset: binding.motionPreset }
              : bp,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
    }, [scene.propBindings, model?.props]);

    // Resolver Personagens posicionados
    const resolvedCharacters = useMemo(() => {
      return (scene.characterBindings || [])
        .map((binding, idx) => {
          const fromModel = model?.cast?.find((c) => c.id === binding.characterId);
          const bp: CharacterBlueprint | undefined =
            fromModel || getProceduralCharacterById(binding.characterId);
          if (!bp) return null;
          return {
            key: `${binding.characterId}-${idx}`,
            binding,
            blueprint: binding.expression
              ? { ...bp, expression: binding.expression }
              : bp,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
    }, [scene.characterBindings, model?.cast]);

    // Resolver Camadas de Texto Animado + Legenda Automática com tema escolhido
    const effectiveTheme: CaptionThemeId =
      captionThemeId || model?.defaultCaptionThemeId || 'hormozi-pop';

    const resolvedTextLayers = useMemo<AnimatedTextLayer[]>(() => {
      const explicit = (scene.animatedTextLayers || []).map((layer) =>
        layer.kind === 'caption' && captionThemeId
          ? { ...layer, themeId: captionThemeId }
          : layer
      );
      const hasCaption = explicit.some((l) => l.kind === 'caption');
      if (showAutoCaption && !hasCaption && scene.narrationText?.trim()) {
        explicit.push({
          id: `auto-cap-${scene.order}`,
          kind: 'caption',
          text: scene.narrationText.trim(),
          position: { anchor: 'bottom', yPct: 83, maxWidthPx: 306, align: 'center' },
          timing: { startSec: 0.08, endSec: Math.max(1.2, dur - 0.12) },
          animation: {
            enterFx: 'pop-spring',
            emphasisFx: 'word-pop',
            exitFx: 'fade-out',
          },
          sync: { mode: 'speech-word' },
          themeId: effectiveTheme,
          fontSizePx: effectiveTheme === 'cinema-subtitle' ? 12.5 : 14.5,
          captionChunkSize: effectiveTheme === 'cinema-subtitle' ? 8 : 4,
        });
      }
      return explicit;
    }, [
      scene.animatedTextLayers,
      scene.narrationText,
      scene.order,
      dur,
      showAutoCaption,
      captionThemeId,
      effectiveTheme,
    ]);

    const speechAtNow = useMemo(
      () => (wordTimings && wordTimings.length > 0 ? resolveActiveSpeechAt(wordTimings, currentTimeSec) : null),
      [wordTimings, currentTimeSec]
    );

    const isVisibleAtTime = (start?: number, end?: number) => {
      if (mode === 'loop') return true;
      const s = start ?? 0;
      const e = end ?? dur;
      return currentTimeSec >= s && currentTimeSec <= e;
    };

    return (
      <div className={`relative w-full h-full overflow-hidden bg-[#09090B] select-none ${className}`}>
        {/* L0: Ambiente 2D Paralaxe Dual-Color (Natureza fiel + Telões/LEDs e Logo da Marca) */}
        {resolvedWorld && (
          <div className="absolute inset-0 z-0">
            <ProceduralWorldRuntime
              blueprint={resolvedWorld}
              activeStyle={fullVisualStyle}
              brandPalette={brandPalette}
              brandLogoUrl={brandLogoUrl}
              mode={mode}
              currentTimeSec={currentTimeSec}
              durationSec={dur}
              aspectRatio={effectiveAspect}
            />
          </div>
        )}

        {/* L1: Efeito Visual Atômico (COM estilo + paleta da marca) */}
        {shouldRenderEffect && effect && (
          <div className="absolute inset-0 z-10">
            <EffectStageFrame
              ref={effectStageRef}
              effectId={effect.id}
              name={effect.name}
              durationSec={dur}
              htmlTemplate={injectedEffectHtml ?? effect.htmlTemplate}
              cssTemplate={effect.cssTemplate}
              gsapTimeline={effect.gsapTimeline}
              activeStyle={activeStyle}
              brandPalette={brandPalette}
              mediaOverrides={mediaOverrides}
              mode={mode}
              playKey={playKey}
              onReady={onReady}
            />
          </div>
        )}

        {/* L2: Objetos 2D / 3D / Poly Haven / Cutout (COM estilo + paleta da marca) */}
        {resolvedProps.map(({ key, binding, blueprint }) => {
          if (!isVisibleAtTime(binding.startSec, binding.endSec)) return null;
          const x = binding.xPct ?? 50;
          const y = binding.yPct ?? 36;
          const s = binding.scale ?? 0.72;
          return (
            <div
              key={key}
              className="absolute pointer-events-none z-20"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                width: `${Math.round(52 * s)}%`,
                height: `${Math.round(34 * s)}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <ProceduralObjectRuntime
                blueprint={blueprint}
                activeStyle={fullVisualStyle}
                brandPalette={brandPalette}
                brandLogoUrl={brandLogoUrl}
                mode={mode}
                currentTimeSec={Math.max(0, currentTimeSec - (binding.startSec ?? 0))}
              />
            </div>
          );
        })}

        {/* L3: Personagens Rigados GLB / VRM / 2D / 3D (SEM tint da marca — cores próprias preservadas) */}
        {resolvedCharacters.map(({ key, binding, blueprint }) => {
          if (!isVisibleAtTime(binding.startSec, binding.endSec)) return null;
          const x = binding.xPct ?? 50;
          const y = binding.yPct ?? 56;
          const s = binding.scale ?? 1;
          return (
            <div
              key={key}
              className="absolute pointer-events-none z-20"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                width: `${Math.round(58 * s)}%`,
                height: `${Math.round(56 * s)}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <ProceduralCharacterRuntime
                blueprint={blueprint}
                action={binding.action}
                isSpeaking={
                  speechAtNow
                    ? Boolean(binding.isSpeaking && speechAtNow.isSpeaking)
                    : binding.isSpeaking
                }
                viseme={speechAtNow && binding.isSpeaking ? speechAtNow.viseme : undefined}
                targetPoint={binding.targetPoint}
                activeStyle={fullVisualStyle}
                brandPalette={brandPalette}
                brandLogoUrl={brandLogoUrl}
                mode={mode}
                currentTimeSec={Math.max(0, currentTimeSec - (binding.startSec ?? 0))}
              />
            </div>
          );
        })}

        {/* L4: Camadas de Texto Animado + Legenda Karaoke Sincronizada (COM estilo + paleta da marca) */}
        {resolvedTextLayers.map((layer) => (
          <AnimatedTextRuntime
            key={layer.id}
            layer={layer}
            mode={mode}
            currentTimeSec={currentTimeSec}
            loopDurationSec={dur}
            wordTimings={layer.kind === 'caption' ? wordTimings : undefined}
            activeStyle={fullVisualStyle}
            brandPalette={brandPalette}
            onTriggerSfx={onTriggerSfx}
          />
        ))}

        {/* L5: Camada Atmosférica Unificadora da Cena v10.0 (funde todas as camadas na estética do estilo ativo) */}
        {styleProfile.isStyled && !shouldRenderEffect && (
          <div
            className="absolute inset-0 pointer-events-none z-40 [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{
              __html: `<svg viewBox="0 0 360 640" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs>${styleProfile.buildSvgDefs(sceneOverlayUid, brandPalette?.accent || styleProfile.styleAccent, currentTimeSec)}</defs>${styleProfile.buildOverlayMarkup(sceneOverlayUid, 360, 640, currentTimeSec)}</svg>`,
            }}
          />
        )}
      </div>
    );
  }
);

export default SceneMasterCompositor;
