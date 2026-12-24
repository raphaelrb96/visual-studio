'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';
import SceneTransitionStage from '@/components/studio/SceneTransitionStage';
import TimelineStageCompositor from '@/components/studio/editor/TimelineStageCompositor';
import { pickSmartSceneTransition } from '@/lib/studio-2d/motion-transitions';
import type { EffectStageFrameHandle, StageBrandPalette } from '@/components/effects/EffectStageFrame';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord, type VideoModelScene } from '@/lib/video-models';
import { BUILTIN_VISUAL_STYLES, getVisualStyleById, type VisualStyleRecord } from '@/lib/visual-styles';
import type { CaptionThemeId } from '@/lib/animated-text';
import type { SyncedWordTiming } from '@/lib/tts-viseme-sync';
import type { WorldAspectRatio } from '@/lib/procedural-world';
import type { StudioTimelineProject } from '@/types/studio-timeline';

export interface DeterministicStagePayload {
  scene: VideoModelScene;
  prevScene?: VideoModelScene | null;
  prevEffect?: VideoEffectItem | null;
  model?: VideoModelRecord | null;
  effect?: VideoEffectItem | null;
  styleId?: string;
  activeStyle?: VisualStyleRecord | null;
  brandPalette?: StageBrandPalette | null;
  brandLogoUrl?: string | null;
  captionThemeId?: CaptionThemeId;
  aspectRatio?: WorldAspectRatio;
  mediaOverrides?: Record<string, string> | null;
  wordTimings?: SyncedWordTiming[];
}

declare global {
  interface Window {
    __VT_PENDING_3D_ASSETS?: number;
    __VT_STAGE_READY?: boolean;
    __VT_TIMELINE_PROJECT?: StudioTimelineProject | null;
    __VT_LOAD_SCENE?: (payload: DeterministicStagePayload) => Promise<void>;
    __VT_LOAD_TIMELINE_PROJECT?: (project: StudioTimelineProject) => Promise<void>;
    __VT_SEEK?: (timeSec: number) => Promise<void>;
    __VT_WAIT_READY?: (timeoutMs?: number) => Promise<{ ok: boolean; pending3d: number }>;
  }
}

function StageRenderInner() {
  const searchParams = useSearchParams();
  const modelIdParam = searchParams.get('model') || 'model-doc-3d-ai-cinema';
  const sceneIdxParam = Math.max(0, Number(searchParams.get('scene') || '1') - 1);
  const styleIdParam = searchParams.get('style') || '';
  const aspectParam = (searchParams.get('aspect') as WorldAspectRatio) || '9:16';
  const initialTimeParam = Number(searchParams.get('t') || '0');
  const brandPrimary = searchParams.get('brandPrimary') || '';
  const brandAccent = searchParams.get('brandAccent') || '';
  const brandLogo = searchParams.get('brandLogo') || '';

  const [effectsMap, setEffectsMap] = useState<Map<string, VideoEffectItem>>(new Map());
  const [stylesMap, setStylesMap] = useState<Map<string, VisualStyleRecord>>(
    () => new Map(BUILTIN_VISUAL_STYLES.map((s) => [s.id, s]))
  );
  const [catalogLoaded, setCatalogLoaded] = useState<boolean>(false);
  const [payload, setPayload] = useState<DeterministicStagePayload | null>(null);
  const [timelineProject, setTimelineProject] = useState<StudioTimelineProject | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(initialTimeParam);
  const [effectReady, setEffectReady] = useState<boolean>(false);

  const compositorRef = useRef<EffectStageFrameHandle | null>(null);
  const effectReadyRef = useRef<boolean>(false);

  // Carrega catálogos completos de efeitos e estilos
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/studio/effects')
        .then((r) => r.json())
        .catch(() => ({ effects: [] })),
      fetch('/api/studio/styles')
        .then((r) => r.json())
        .catch(() => ({ styles: BUILTIN_VISUAL_STYLES })),
    ]).then(([eData, sData]) => {
      if (cancelled) return;
      const fxList: VideoEffectItem[] = Array.isArray(eData?.effects) ? eData.effects : [];
      const stList: VisualStyleRecord[] =
        Array.isArray(sData?.styles) && sData.styles.length > 0
          ? sData.styles
          : BUILTIN_VISUAL_STYLES;
      const fxM = new Map(fxList.map((e) => [e.id, e]));
      const stM = new Map(stList.map((s) => [s.id, s]));
      setEffectsMap(fxM);
      setStylesMap(stM);
      setCatalogLoaded(true);

      // Inicializa cena via query params se ainda não houver payload injetado por Playwright
      setPayload((prev) => {
        if (prev) return prev;
        const model =
          BUILTIN_VIDEO_MODELS.find((m) => m.id === modelIdParam) || BUILTIN_VIDEO_MODELS[0];
        const scene = model.scenes[sceneIdxParam] || model.scenes[0];
        const resolvedStyleId = styleIdParam || model.defaultStyleId;
        return {
          scene,
          model,
          effect: fxM.get(scene.effectId) || null,
          styleId: resolvedStyleId,
          activeStyle: stM.get(resolvedStyleId) || getVisualStyleById(resolvedStyleId) || null,
          brandPalette:
            brandPrimary || brandAccent
              ? {
                  primary: brandPrimary || undefined,
                  accent: brandAccent || brandPrimary || undefined,
                }
              : null,
          brandLogoUrl: brandLogo || null,
          captionThemeId: model.defaultCaptionThemeId,
          aspectRatio: aspectParam || model.aspectRatio || '9:16',
        };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [modelIdParam, sceneIdxParam, styleIdParam, aspectParam, brandPrimary, brandAccent]);

  const waitFrames = useCallback(async (count = 2) => {
    for (let i = 0; i < count; i++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
  }, []);

  const waitReady = useCallback(
    async (timeoutMs = 15000): Promise<{ ok: boolean; pending3d: number }> => {
      const start = Date.now();
      try {
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        // ignore
      }
      while (Date.now() - start < timeoutMs) {
        const pending = window.__VT_PENDING_3D_ASSETS || 0;
        if (pending === 0 && effectReadyRef.current) {
          await waitFrames(2);
          return { ok: true, pending3d: 0 };
        }
        await new Promise((r) => setTimeout(r, 40));
      }
      await waitFrames(2);
      return { ok: false, pending3d: window.__VT_PENDING_3D_ASSETS || 0 };
    },
    [waitFrames]
  );

  // Expõe API determinística global para o renderizador Playwright / Chromium v8.0
  useEffect(() => {
    window.__VT_LOAD_SCENE = async (nextPayload: DeterministicStagePayload) => {
      effectReadyRef.current = false;
      setEffectReady(false);
      const resolvedStyle =
        nextPayload.activeStyle ||
        (nextPayload.styleId
          ? stylesMap.get(nextPayload.styleId) || getVisualStyleById(nextPayload.styleId)
          : null);
      const resolvedEffect =
        nextPayload.effect || effectsMap.get(nextPayload.scene.effectId) || null;
      const resolvedPrevEffect =
        nextPayload.prevEffect ||
        (nextPayload.prevScene ? effectsMap.get(nextPayload.prevScene.effectId) || null : null);
      setPayload({
        ...nextPayload,
        activeStyle: resolvedStyle,
        effect: resolvedEffect,
        prevEffect: resolvedPrevEffect,
      });
      setCurrentTimeSec(0);
      await waitFrames(3);
      await waitReady(15000);
    };

    window.__VT_LOAD_TIMELINE_PROJECT = async (project: StudioTimelineProject) => {
      window.__VT_TIMELINE_PROJECT = project;
      setTimelineProject(project);
      setCurrentTimeSec(0);
      effectReadyRef.current = true;
      setEffectReady(true);
      await waitFrames(3);
    };

    window.__VT_SEEK = async (timeSec: number) => {
      const clamped = Math.max(0, Number(timeSec) || 0);
      setCurrentTimeSec(clamped);
      compositorRef.current?.seek(clamped);
      await waitFrames(2);
    };

    window.__VT_WAIT_READY = waitReady;
    if (catalogLoaded) {
      window.__VT_STAGE_READY = true;
    }

    return () => {
      window.__VT_STAGE_READY = false;
    };
  }, [catalogLoaded, effectsMap, stylesMap, waitFrames, waitReady]);

  const aspect = timelineProject?.aspectRatio || payload?.aspectRatio || '9:16';
  const stageDimensions = useMemo(() => {
    if (aspect === '16:9') return { w: 640, h: 360 };
    if (aspect === '1:1') return { w: 480, h: 480 };
    return { w: 360, h: 640 };
  }, [aspect]);

  // Escala responsiva para preencher 100% do viewport headless (ex.: 1080×1920 = exatamente 3x de 360×640)
  const [viewportScale, setViewportScale] = useState(1);
  useEffect(() => {
    const updateScale = () => {
      const vw = window.innerWidth || stageDimensions.w;
      const vh = window.innerHeight || stageDimensions.h;
      setViewportScale(Math.min(vw / stageDimensions.w, vh / stageDimensions.h));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [stageDimensions]);

  if (timelineProject) {
    return (
      <div
        data-stage-ready="1"
        data-stage-mode="timeline-project"
        className="w-screen h-screen overflow-hidden bg-[#09090B] flex items-center justify-center m-0 p-0"
      >
        <div
          id="vt-deterministic-stage"
          style={{
            width: stageDimensions.w,
            height: stageDimensions.h,
            transform: `scale(${viewportScale})`,
            transformOrigin: 'center center',
          }}
          className="relative overflow-hidden bg-[#09090B]"
        >
          <TimelineStageCompositor
            project={timelineProject}
            currentTimeSec={currentTimeSec}
            isPlaying={false}
            aspectRatio={aspect}
          />
        </div>
      </div>
    );
  }

  if (!payload) {
    return <div className="w-screen h-screen bg-[#09090B]" />;
  }

  return (
    <div
      data-stage-ready={effectReady ? '1' : '0'}
      className="w-screen h-screen overflow-hidden bg-[#09090B] flex items-center justify-center m-0 p-0"
    >
      <div
        id="vt-deterministic-stage"
        style={{
          width: stageDimensions.w,
          height: stageDimensions.h,
          transform: `scale(${viewportScale})`,
          transformOrigin: 'center center',
        }}
        className="relative overflow-hidden bg-[#09090B]"
      >
        <SceneTransitionStage
          transitionId={
            payload.prevScene
              ? pickSmartSceneTransition({
                  sceneIndex: Math.max(1, (payload.scene.order || 2) - 1),
                  act: payload.scene.act,
                  prevAct: payload.prevScene.act,
                  narrativeFormat: payload.model?.narrativeFormat,
                  explicitTransition: payload.scene.transitionIn,
                  prevTransition: payload.prevScene.transitionIn || null,
                }).id
              : 'cut'
          }
          transitionDurationSec={payload.scene.transitionDurationSec ?? 0.46}
          localTimeSec={currentTimeSec}
          aspectRatio={aspect}
          accentColor={payload.brandPalette?.primary || '#F97316'}
          accentWord={
            payload.scene.transitionAccentWord ||
            payload.scene.headline?.split(/\s+/)[0] ||
            'MOTION'
          }
          uid={`sr-${payload.scene.order || 1}`}
          renderOutgoing={
            payload.prevScene
              ? () => (
                  <SceneMasterCompositor
                    scene={payload.prevScene!}
                    model={payload.model}
                    effect={payload.prevEffect}
                    activeStyle={payload.activeStyle}
                    brandPalette={payload.brandPalette}
                    mediaOverrides={payload.mediaOverrides}
                    captionThemeId={payload.captionThemeId}
                    aspectRatio={aspect}
                    wordTimings={payload.prevScene!.narrationWords}
                    mode="controlled"
                    currentTimeSec={Math.max(0, (payload.prevScene!.durationSec || 4) - 0.12)}
                    showAutoCaption={false}
                  />
                )
              : null
          }
          renderIncoming={() => (
            <SceneMasterCompositor
              key={`in-${payload.scene.order}-${payload.scene.effectId}`}
              ref={compositorRef}
              scene={payload.scene}
              model={payload.model}
              effect={payload.effect}
              activeStyle={payload.activeStyle}
              brandPalette={payload.brandPalette}
              mediaOverrides={payload.mediaOverrides}
              captionThemeId={payload.captionThemeId}
              aspectRatio={aspect}
              wordTimings={payload.wordTimings}
              mode="controlled"
              currentTimeSec={currentTimeSec}
              onReady={() => {
                effectReadyRef.current = true;
                setEffectReady(true);
              }}
            />
          )}
        />
      </div>
    </div>
  );
}

export default function StageRenderPage() {
  return (
    <Suspense fallback={<div className="w-screen h-screen bg-[#09090B]" />}>
      <StageRenderInner />
    </Suspense>
  );
}
