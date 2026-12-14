'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { GenerativeTimelineClip } from '@/types/generative-motion';

interface DynamicSvgDomRuntimeProps {
  clip: GenerativeTimelineClip;
  localTimeSec: number;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * DynamicSvgDomRuntime V2 — Calibrado para o Virtual Canvas 1080p!
 * Os elementos ficam estritamente contidos na Zona Segura Central (top 14% até 66%),
 * evitando qualquer sobreposição com a barra superior ou com as legendas inferiores.
 */
export default function DynamicSvgDomRuntime({
  clip,
  localTimeSec,
  isSelected,
  onSelect,
}: DynamicSvgDomRuntimeProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const kf = clip.keyframes;
    const enterDur = Math.min(kf.to?.duration || 0.65, clip.durationSec * 0.45);
    const exitDur = Math.min(kf.exit?.duration || 0.4, clip.durationSec * 0.3);

    const easeFn = gsap.parseEase(kf.to?.ease || 'back.out(1.4)');
    const exitEaseFn = gsap.parseEase(kf.exit?.ease || 'power2.in');

    const progressEnter = enterDur > 0 ? Math.min(1, Math.max(0, localTimeSec / enterDur)) : 1;
    const easedEnter = easeFn(progressEnter);

    const fromX = kf.from?.x ?? 0;
    const fromY = kf.from?.y ?? 65;
    const fromScale = kf.from?.scale ?? 0.85;
    const fromRot = kf.from?.rotation ?? 0;
    const fromOpacity = kf.from?.opacity ?? 0;

    const toX = kf.to?.x ?? 0;
    const toY = kf.to?.y ?? 0;
    const toScale = kf.to?.scale ?? 1;
    const toRot = kf.to?.rotation ?? 0;
    const toOpacity = kf.to?.opacity ?? 1;

    let curX = fromX + (toX - fromX) * easedEnter;
    let curY = fromY + (toY - fromY) * easedEnter;
    let curScale = fromScale + (toScale - fromScale) * easedEnter;
    let curRot = fromRot + (toRot - fromRot) * easedEnter;
    let curOpacity = fromOpacity + (toOpacity - fromOpacity) * easedEnter;

    // Flutuação orgânica sutil
    curY += Math.sin(localTimeSec * 2.2) * 5;

    const timeRemaining = clip.durationSec - localTimeSec;
    if (timeRemaining < exitDur && exitDur > 0) {
      const exitProg = 1 - Math.max(0, timeRemaining / exitDur);
      const easedExit = exitEaseFn(exitProg);
      curOpacity = curOpacity * (1 - easedExit);
      curScale = curScale * (1 - easedExit * 0.12);
      curY += easedExit * 35;
    }

    el.style.transform = `translate3d(${clip.transform.x}%, ${clip.transform.y}%, 0) translate3d(${curX}px, ${curY}px, 0) scale(${
      curScale * (clip.transform.scale || 1)
    }) rotate(${curRot + (clip.transform.rotation || 0)}deg)`;
    el.style.opacity = String(Math.max(0, Math.min(1, curOpacity * clip.opacity)));

    if (clip.kind === 'svg-vector' && clip.codePayload.animateStroke) {
      const paths = el.querySelectorAll('path, polyline, line, circle, rect, polygon');
      const drawProgress = Math.min(1, Math.max(0, localTimeSec / (clip.durationSec * 0.6)));
      paths.forEach((p) => {
        const svgEl = p as SVGGeometryElement;
        if (typeof svgEl.getTotalLength === 'function') {
          try {
            const len = svgEl.getTotalLength();
            svgEl.style.strokeDasharray = `${len}`;
            svgEl.style.strokeDashoffset = `${len * (1 - drawProgress)}`;
          } catch {
            // Ignora elementos sem path length
          }
        }
      });
    }
  }, [clip, localTimeSec]);

  if (clip.kind === 'svg-vector') {
    return (
      <div
        ref={wrapperRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        style={{ zIndex: clip.zIndex }}
        className={`absolute inset-x-[60px] top-[14%] bottom-[32%] flex items-center justify-center cursor-pointer transition-shadow ${
          isSelected ? 'ring-4 ring-cyan-400/90 rounded-3xl bg-cyan-500/5' : ''
        }`}
      >
        <svg
          viewBox={clip.codePayload.svgViewBox || '0 0 800 800'}
          className="w-full h-full overflow-visible drop-shadow-[0_18px_36px_rgba(0,0,0,0.75)]"
          dangerouslySetInnerHTML={{ __html: clip.codePayload.svgMarkup || '' }}
        />
      </div>
    );
  }

  // tailwind-dom posicionado com precisão dentro da Zona Segura Central (1080p)
  return (
    <div
      ref={wrapperRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{ zIndex: clip.zIndex }}
      className={`absolute inset-x-[60px] top-[14%] max-h-[52%] flex flex-col items-center justify-center cursor-pointer select-none pointer-events-auto overflow-visible ${
        isSelected
          ? 'ring-4 ring-indigo-400 shadow-[0_0_50px_rgba(99,102,241,0.45)] rounded-[36px] p-3'
          : ''
      }`}
    >
      <div
        className="w-full max-w-[960px] flex items-center justify-center"
        dangerouslySetInnerHTML={{ __html: clip.codePayload.tailwindHtml || '' }}
      />
    </div>
  );
}
