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
  extractSceneLightContext,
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
  hexToRgba,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  useStyleGoogleFont,
} from '@/lib/studio-2d';
import { injectSceneCopyIntoEffectHtml } from '@/lib/studio-2d/inject-effect-copy';
import type { VideoModelRecord, VideoModelScene } from '@/lib/video-models';
import ProceduralWorldRuntime from './runtimes/ProceduralWorldRuntime';
import ProceduralObjectRuntime from './runtimes/ProceduralObjectRuntime';
import ProceduralCharacterRuntime from './runtimes/ProceduralCharacterRuntime';
import AnimatedTextRuntime from './runtimes/AnimatedTextRuntime';
import VirtualStageCanvas, { getVirtualStageDimensions } from './VirtualStageCanvas';

export interface SceneMasterCompositorProps {
  scene: VideoModelScene;
  model?: VideoModelRecord | null;
  effect?: VideoEffectItem | null;
  injectedEffectHtml?: string;
  activeStyle?: VisualStyleRecord | StageSkinStyle | null;
  brandPalette?: StageBrandPalette | null;
  /** Campo opcional mantido apenas por compatibilidade — não injeta logo em elementos globais */
  brandLogoUrl?: string | null;
  mediaOverrides?: Record<string, string> | null;
  mediaCodeOverrides?: Record<
    string,
    { kind: 'code_image' | 'code_animation'; html: string; css?: string; gsapJs?: string }
  > | null;
  captionThemeId?: CaptionThemeId;
  aspectRatio?: WorldAspectRatio;
  /** Timestamps reais de fala (Edge TTS WordBoundary) para Karaoke + Visemas Lip-Sync */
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
 * SceneMasterCompositor v11.5 — Compositor Multi-Camada 100% 2D sobre Palco Virtual Proporcional
 *
 * Correções estruturais v11.5:
 * 1. Toda a cena (L0–L5) roda dentro de `VirtualStageCanvas` (360×640 | 640×360 | 480×480):
 *    ao redimensionar a timeline ou janela, TODAS as legendas, headlines, personagens, objetos
 *    e efeitos escalam proporcionalmente em 100% de sincronia (nunca gera texto gigante!).
 * 2. Personagens ancorados fisicamente:
 *    - `full-body-rig`: pés apoiados no plano de chão do ambiente (`horizonPct + 8%`) com sombra de contato.
 *    - `editorial-bust`: ancorado na base inferior do quadro (nunca tronco cortado flutuando no ar).
 * 3. Objetos 2D com proporção quadrada 1:1 preservada em 9:16, 16:9 e 1:1.
 * 4. Separação matemática entre Efeito Visual (zona superior) e Legenda Karaoke (faixa inferior dedicada).
 * 5. Zero overlay duplo em ambientes (`includeOverlay={false}` no L0).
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
      mediaOverrides,
      mediaCodeOverrides,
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
    const { width: virtualW, height: virtualH } = getVirtualStageDimensions(effectiveAspect);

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

    const resolvedWorld = useMemo<EnvironmentBlueprint | null>(() => {
      if (!scene.worldId) return null;
      const fromModel = model?.worlds?.find((w) => w.id === scene.worldId);
      const base = fromModel || getProceduralWorldById(scene.worldId) || null;
      if (!base) return null;
      return scene.cameraMove ? { ...base, cameraMove: scene.cameraMove } : base;
    }, [scene.worldId, scene.cameraMove, model?.worlds]);

    const sceneLight = useMemo(
      () => extractSceneLightContext(resolvedWorld, brandPalette?.primary, brandPalette?.accent),
      [resolvedWorld, brandPalette?.primary, brandPalette?.accent]
    );

    const shouldRenderEffect = Boolean(
      effect && (!resolvedWorld || scene.useEffectOverlay === true)
    );

    useEffect(() => {
      if (mode === 'controlled' && !shouldRenderEffect && onReady) {
        onReady({ timelineDuration: dur });
      }
    }, [mode, shouldRenderEffect, onReady, dur, playKey]);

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

    const effectiveTheme: CaptionThemeId =
      captionThemeId || model?.defaultCaptionThemeId || 'hormozi-pop';

    const captionBandPx = effectiveAspect === '16:9' ? 54 : 84;
    const isLandscapeSplit =
      effectiveAspect === '16:9' &&
      (resolvedCharacters.length > 0 || resolvedProps.length > 0) &&
      (scene.animatedTextLayers || []).some((l) => l.kind !== 'caption');

    const resolvedTextLayers = useMemo<AnimatedTextLayer[]>(() => {
      const explicit = (scene.animatedTextLayers || []).map((layer) => {
        if (effectiveAspect === '16:9' && layer.kind !== 'caption') {
          // Realocação responsiva horizontal em 16:9:
          // - Se há personagem/objeto, aloca texto à direita (66%) e sujeito à esquerda (28%);
          // - Se é cena só de texto (código/checklist), expande largura para ocupar o palco horizontal!
          return {
            ...layer,
            timing: {
              ...layer.timing,
              endSec: Math.min(dur, Math.max(layer.timing.endSec, dur - 0.15)),
            },
            position: isLandscapeSplit
              ? {
                  ...layer.position,
                  anchor: 'center' as const,
                  xPct: 66,
                  yPct: layer.kind === 'headline' ? 42 : 50,
                  maxWidthPx: 332,
                  align: 'left' as const,
                }
              : {
                  ...layer.position,
                  yPct: layer.kind === 'headline' ? 14 : 50,
                  maxWidthPx: Math.min(568, Math.max(layer.position.maxWidthPx ?? 310, 500)),
                },
          };
        }
        return {
          ...layer,
          themeId: layer.kind === 'caption' && captionThemeId ? captionThemeId : layer.themeId,
          timing: {
            ...layer.timing,
            endSec: Math.min(dur, Math.max(layer.timing.endSec, dur - 0.15)),
          },
          position: {
            ...layer.position,
            maxWidthPx:
              effectiveAspect === '1:1'
                ? Math.min(436, Math.max(layer.position.maxWidthPx ?? 310, 396))
                : Math.min(virtualW - 22, layer.position.maxWidthPx ?? 312),
          },
        };
      });
      const hasCaption = explicit.some((l) => l.kind === 'caption');
      if (showAutoCaption && !hasCaption && scene.narrationText?.trim()) {
        explicit.push({
          id: `auto-cap-${scene.order}`,
          kind: 'caption',
          text: scene.narrationText.trim(),
          position: {
            anchor: 'bottom',
            yPct: effectiveAspect === '16:9' ? 91 : 91.5,
            maxWidthPx: virtualW - 24,
            align: 'center',
          },
          timing: { startSec: 0.04, endSec: Math.max(1.2, dur - 0.08) },
          animation: {
            enterFx: 'pop-spring',
            emphasisFx: 'word-pop',
            exitFx: 'fade-out',
          },
          sync: { mode: 'speech-word' },
          themeId: effectiveTheme,
          fontSizePx:
            effectiveAspect === '16:9'
              ? 12.5
              : effectiveTheme === 'cinema-subtitle'
                ? 11.5
                : 13.5,
          captionChunkSize: effectiveAspect === '16:9' ? 7 : effectiveTheme === 'cinema-subtitle' ? 6 : 4,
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
      effectiveAspect,
      virtualW,
      isLandscapeSplit,
    ]);

    const hasCaptionLayer = resolvedTextLayers.some((l) => l.kind === 'caption');

    // Em 16:9, reserva corredor lateral limpo para personagem 2D nunca colidir com o efeito visual
    const hasRightCharacterInLandscape =
      effectiveAspect === '16:9' &&
      !isLandscapeSplit &&
      resolvedCharacters.some(({ binding }) => (binding.xPct ?? 50) >= 65);
    const hasLeftCharacterInLandscape =
      effectiveAspect === '16:9' &&
      !isLandscapeSplit &&
      resolvedCharacters.some(({ binding }) => (binding.xPct ?? 50) <= 35);

    const effectiveEffectHtml = useMemo(() => {
      if (injectedEffectHtml !== undefined) return injectedEffectHtml;
      if (!effect?.htmlTemplate) return undefined;
      return injectSceneCopyIntoEffectHtml(effect.htmlTemplate, scene);
    }, [injectedEffectHtml, effect?.htmlTemplate, scene]);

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

    // Linha de chão calibrada do ambiente v11.6 (`groundPlane.groundY`) para ancorar pés de personagens full-body
    const calibratedFloorPct = resolvedWorld?.groundPlane?.groundY;
    const worldHorizonPct = resolvedWorld?.sceneConfig?.horizonPct ?? 73;
    const groundedFloorPct = hasCaptionLayer
      ? Math.min(82, Math.max(70, calibratedFloorPct ?? worldHorizonPct + 7))
      : Math.min(88, Math.max(72, calibratedFloorPct ?? worldHorizonPct + 10));
    const contactShadowOpacity = Math.max(
      0,
      Math.min(1, resolvedWorld?.groundPlane?.contactShadowOpacity ?? 0.54)
    );
    const perspectiveScale = Math.max(
      0.7,
      Math.min(1.3, resolvedWorld?.groundPlane?.perspectiveScale ?? 1.0)
    );

    return (
      <VirtualStageCanvas aspectRatio={effectiveAspect} className={className}>
        <div className="relative w-full h-full overflow-hidden bg-[#09090B]">
          {/* L0: Ambiente 2D Paralaxe (sem overlay interno duplicado) */}
          {resolvedWorld && (
            <div className="absolute inset-0 z-0">
              <ProceduralWorldRuntime
                blueprint={resolvedWorld}
                activeStyle={fullVisualStyle}
                brandPalette={brandPalette}
                includeOverlay={false}
                mode={mode}
                currentTimeSec={currentTimeSec}
                durationSec={dur}
                aspectRatio={effectiveAspect}
              />
            </div>
          )}

          {/* L1: Efeito Visual Atômico (em 16:9 ocupa 100% full-bleed com zona segura para legenda + personagem; em 9:16 separa a faixa inferior) */}
          {shouldRenderEffect && effect && (
            <div
              className="absolute inset-x-0 top-0 z-10 overflow-hidden"
              style={{
                bottom:
                  effectiveAspect === '16:9'
                    ? '0px'
                    : hasCaptionLayer
                      ? `${captionBandPx}px`
                      : '0px',
              }}
            >
              <EffectStageFrame
                ref={effectStageRef}
                effectId={effect.id}
                name={effect.name}
                durationSec={dur}
                htmlTemplate={effectiveEffectHtml ?? effect.htmlTemplate}
                cssTemplate={effect.cssTemplate}
                gsapTimeline={effect.gsapTimeline}
                activeStyle={activeStyle}
                brandPalette={brandPalette}
                brandPriorityMode={true}
                reserveCaptionFooter={effectiveAspect === '16:9' && hasCaptionLayer}
                contentReserveRightPx={hasRightCharacterInLandscape ? 166 : 0}
                contentReserveLeftPx={hasLeftCharacterInLandscape ? 166 : 0}
                blankMediaSlots={
                  (!mediaOverrides || Object.keys(mediaOverrides).length === 0) &&
                  !mediaCodeOverrides &&
                  !((scene as unknown as { mediaCodeOverrides?: Record<string, unknown> })?.mediaCodeOverrides &&
                    Object.keys(
                      (scene as unknown as { mediaCodeOverrides?: Record<string, unknown> }).mediaCodeOverrides || {}
                    ).length > 0)
                }
                aspectRatio={effectiveAspect}
                mediaOverrides={mediaOverrides}
                mediaCodeOverrides={
                  mediaCodeOverrides ??
                  ((scene as unknown as {
                    mediaCodeOverrides?: Record<
                      string,
                      { kind: 'code_image' | 'code_animation'; html: string; css?: string; gsapJs?: string }
                    >;
                  })?.mediaCodeOverrides || null)
                }
                mode={mode}
                posterTimeSec={mode === 'controlled' ? currentTimeSec : undefined}
                playKey={playKey}
                onReady={onReady}
              />
            </div>
          )}

          {/* Faixa inferior limpa para legenda quando efeito ocupa a zona superior */}
          {shouldRenderEffect && hasCaptionLayer && (
            <div
              className="absolute inset-x-0 bottom-0 z-[15] pointer-events-none"
              style={{
                height: `${captionBandPx + 18}px`,
                background:
                  'linear-gradient(180deg, rgba(9,9,11,0) 0%, rgba(9,9,11,0.92) 26%, #09090B 100%)',
              }}
            />
          )}

          {/* L2: Objetos 2D 100% Transparentes com proporção 1:1 fiel + realocação horizontal em 16:9 */}
          {resolvedProps.map(({ key, binding, blueprint }) => {
            if (!isVisibleAtTime(binding.startSec, binding.endSec)) return null;
            const x = isLandscapeSplit ? 28 : (binding.xPct ?? 50);
            const y = isLandscapeSplit ? 46 : (binding.yPct ?? 46);
            const s = binding.scale ?? 0.68;
            const basePx = effectiveAspect === '16:9' ? 168 : 176;
            const boxPx = Math.round(basePx * s);
            return (
              <div
                key={key}
                className="absolute pointer-events-none z-20"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  width: `${boxPx}px`,
                  height: `${boxPx}px`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <ProceduralObjectRuntime
                  blueprint={blueprint}
                  activeStyle={fullVisualStyle}
                  brandPalette={brandPalette}
                  sceneLight={sceneLight}
                  standaloneStage={false}
                  mode={mode}
                  currentTimeSec={Math.max(0, currentTimeSec - (binding.startSec ?? 0))}
                />
              </div>
            );
          })}

          {/* L3: Personagens 2D 100% Transparentes e ANCORADOS FISICAMENTE + realocação horizontal em 16:9 */}
          {resolvedCharacters.map(({ key, binding, blueprint }) => {
            if (!isVisibleAtTime(binding.startSec, binding.endSec)) return null;
            const x = isLandscapeSplit ? 27 : (binding.xPct ?? 50);
            const s = binding.scale ?? 0.85;
            const isBust = blueprint.framing === 'editorial-bust';

            if (isBust) {
              // Busto Editorial ancorado rente à borda inferior (estilo apresentador de estúdio / TV)
              const bustW = Math.round((effectiveAspect === '16:9' ? 190 : 230) * s);
              const bustH = Math.round(bustW * 0.94);
              return (
                <div
                  key={key}
                  data-character-anchor="bottom-bust"
                  className="absolute pointer-events-none z-20"
                  style={{
                    left: `${x}%`,
                    bottom: 0,
                    width: `${bustW}px`,
                    height: `${bustH}px`,
                    transform: 'translateX(-50%)',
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
                    sceneLight={sceneLight}
                    standaloneStage={false}
                    mode={mode}
                    currentTimeSec={Math.max(0, currentTimeSec - (binding.startSec ?? 0))}
                  />
                </div>
              );
            }

            // Corpo Inteiro (full-body-rig): pés apoiados diretamente na linha de chão calibrada (`groundPlane.groundY`) + sombra de contato
            const charW = Math.round((effectiveAspect === '16:9' ? 168 : 206) * s * perspectiveScale);
            const charH = Math.round(charW * 1.2);
            const feetY =
              calibratedFloorPct !== undefined
                ? groundedFloorPct
                : binding.yPct !== undefined && binding.yPct >= 70
                  ? binding.yPct
                  : groundedFloorPct;
            return (
              <div
                key={key}
                data-character-anchor="floor"
                data-floor-y={String(feetY)}
                className="absolute pointer-events-none z-20"
                style={{
                  left: `${x}%`,
                  top: `${feetY}%`,
                  width: `${charW}px`,
                  height: `${charH}px`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                {/* Sombra de contato realista calibrada no piso (direção e matiz da luz do ambiente) */}
                <div
                  className="absolute left-1/2 pointer-events-none"
                  style={{
                    bottom: '2%',
                    width: '56%',
                    height: '13px',
                    borderRadius: '9999px',
                    transform: `translateX(calc(-50% + ${(sceneLight.shadowOffsetX * 0.6).toFixed(1)}px))`,
                    background: `radial-gradient(ellipse at center, ${hexToRgba(sceneLight.shadowColor, contactShadowOpacity)} 0%, ${hexToRgba(sceneLight.shadowColor, 0)} 74%)`,
                  }}
                />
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
                  sceneLight={sceneLight}
                  standaloneStage={false}
                  mode={mode}
                  currentTimeSec={Math.max(0, currentTimeSec - (binding.startSec ?? 0))}
                />
              </div>
            );
          })}

          {/* Gradiente de legibilidade inferior quando há cenário + legenda (evita poluição visual sob o texto) */}
          {!shouldRenderEffect && hasCaptionLayer && (
            <div
              className="absolute inset-x-0 bottom-0 z-[24] pointer-events-none"
              style={{
                height: `${captionBandPx + 30}px`,
                background:
                  'linear-gradient(180deg, rgba(9,9,11,0) 0%, rgba(9,9,11,0.78) 48%, rgba(9,9,11,0.96) 100%)',
              }}
            />
          )}

          {/* L5: Camada Atmosférica Unificadora sutil (aplicada 1 única vez, abaixo do texto z-30) */}
          {styleProfile.isStyled && !shouldRenderEffect && (
            <div
              className="absolute inset-0 pointer-events-none z-[25] opacity-70 [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{
                __html: `<svg viewBox="0 0 ${virtualW} ${virtualH}" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs>${styleProfile.buildSvgDefs(sceneOverlayUid, brandPalette?.accent || styleProfile.styleAccent, currentTimeSec)}</defs>${styleProfile.buildOverlayMarkup(sceneOverlayUid, virtualW, virtualH, currentTimeSec)}</svg>`,
              }}
            />
          )}

          {/* L4: Camadas de Texto Animado + Legenda Karaoke (escaladas 100% proporcionalmente via VirtualStageCanvas!) */}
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
              brandPriorityMode={true}
              onTriggerSfx={onTriggerSfx}
            />
          ))}
        </div>
      </VirtualStageCanvas>
    );
  }
);

export default SceneMasterCompositor;
