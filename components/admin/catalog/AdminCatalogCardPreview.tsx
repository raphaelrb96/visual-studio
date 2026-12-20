'use client';

import React, { useEffect, useRef, useState } from 'react';
import EffectStageFrame from '@/components/effects/EffectStageFrame';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import AnimatedStyleShowcase from '@/components/studio/AnimatedStyleShowcase';
import AnimatedTextRuntime from '@/components/studio/runtimes/AnimatedTextRuntime';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import type { VideoModelRecord, VideoModelScene } from '@/lib/video-models';
import type { EnvironmentBlueprint } from '@/lib/procedural-world/environments';
import type { CharacterBlueprint } from '@/lib/procedural-world/characters';
import type { ProceduralObjectBlueprint } from '@/lib/procedural-world/objects';
import type { AnimatedTextLayer, AnimatedTextPresetRecord } from '@/lib/animated-text';

export interface AdminCatalogCardPreviewProps {
  collection: string;
  previewData?: Record<string, unknown>;
  isHovered: boolean;
  activeStyle?: VisualStyleRecord | null;
  effectsMap?: Map<string, Record<string, unknown>>;
}

export function AdminCatalogCardPreview({
  collection,
  previewData,
  isHovered,
  activeStyle,
  effectsMap,
}: AdminCatalogCardPreviewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: '240px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const mode = isHovered ? 'loop' : 'controlled';

  if (!inView || !previewData) {
    return (
      <div
        ref={hostRef}
        className="w-full h-full bg-[#09090B] flex items-center justify-center text-[10px] text-zinc-600 font-mono"
      >
        {previewData ? 'Carregando prévia...' : 'Sem prévia'}
      </div>
    );
  }

  if (collection === 'video_models') {
    const model = previewData as unknown as VideoModelRecord;
    const firstScene = (Array.isArray(model.scenes) ? model.scenes[0] : null) as VideoModelScene | null;
    const firstFx = firstScene && effectsMap ? (effectsMap.get(firstScene.effectId) as never) || null : null;
    const defStyle =
      activeStyle ||
      BUILTIN_VISUAL_STYLES.find((s) => s.id === model.defaultStyleId) ||
      BUILTIN_VISUAL_STYLES[0] ||
      null;
    const heroSec = Number(((firstScene?.durationSec || 5) * 0.55).toFixed(2));

    return (
      <div ref={hostRef} className="w-full h-full bg-[#09090B] overflow-hidden relative">
        {firstScene ? (
          <SceneMasterCompositor
            scene={firstScene}
            model={model}
            effect={firstFx}
            activeStyle={defStyle}
            captionThemeId={model.defaultCaptionThemeId}
            mode={mode}
            currentTimeSec={heroSec}
            showAutoCaption={false}
          />
        ) : null}
      </div>
    );
  }

  if (collection === 'effects') {
    const dur = Number(previewData.durationSec || 5);
    return (
      <div ref={hostRef} className="w-full h-full bg-[#09090B] overflow-hidden">
        <EffectStageFrame
          effectId={String(previewData.id)}
          name={String(previewData.name || previewData.id)}
          durationSec={dur}
          htmlTemplate={typeof previewData.htmlTemplate === 'string' ? previewData.htmlTemplate : undefined}
          cssTemplate={typeof previewData.cssTemplate === 'string' ? previewData.cssTemplate : undefined}
          gsapTimeline={typeof previewData.gsapTimeline === 'string' ? previewData.gsapTimeline : undefined}
          activeStyle={activeStyle || null}
          mode={mode}
          posterTimeSec={Number((dur * 0.55).toFixed(2))}
        />
      </div>
    );
  }

  if (collection === 'procedural_worlds') {
    return (
      <div ref={hostRef} className="w-full h-full bg-[#09090B] overflow-hidden">
        <ProceduralWorldRuntime
          blueprint={previewData as unknown as EnvironmentBlueprint}
          mode={mode}
          currentTimeSec={3.2}
          activeStyle={activeStyle || null}
          className="w-full h-full"
        />
      </div>
    );
  }

  if (collection === 'procedural_characters') {
    return (
      <div ref={hostRef} className="w-full h-full bg-[#09090B] overflow-hidden">
        <ProceduralCharacterRuntime
          blueprint={previewData as unknown as CharacterBlueprint}
          action="talk-gesture"
          isSpeaking={isHovered}
          mode={mode}
          currentTimeSec={1.6}
          standaloneStage={true}
          activeStyle={activeStyle || null}
          className="w-full h-full"
        />
      </div>
    );
  }

  if (collection === 'procedural_objects') {
    return (
      <div ref={hostRef} className="w-full h-full bg-[#09090B] overflow-hidden">
        <ProceduralObjectRuntime
          blueprint={previewData as unknown as ProceduralObjectBlueprint}
          mode={mode}
          currentTimeSec={1.6}
          standaloneStage={true}
          activeStyle={activeStyle || null}
          className="w-full h-full"
        />
      </div>
    );
  }

  if (collection === 'styles') {
    return (
      <div ref={hostRef} className="w-full h-full bg-[#09090B] overflow-hidden">
        <AnimatedStyleShowcase
          styleRecord={previewData as unknown as VisualStyleRecord}
          mode={mode}
          currentTimeSec={1.8}
          className="w-full h-full"
        />
      </div>
    );
  }

  if (collection === 'animated_texts') {
    const preset = previewData as unknown as AnimatedTextPresetRecord;
    const layer =
      preset.layer ||
      ({ id: String(previewData.id), kind: 'caption', text: String(previewData.name || 'Texto') } as AnimatedTextLayer);
    const dur = Number(preset.defaultDurationSec || 4);
    return (
      <div ref={hostRef} className="w-full h-full bg-[#09090B] overflow-hidden relative">
        <AnimatedTextRuntime
          layer={layer}
          mode={mode}
          currentTimeSec={Number((dur * 0.55).toFixed(2))}
          loopDurationSec={dur}
          activeStyle={activeStyle || null}
        />
      </div>
    );
  }

  return <div ref={hostRef} className="w-full h-full bg-[#09090B]" />;
}
