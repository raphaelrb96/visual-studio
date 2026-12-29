'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  poseAt,
  renderCharacter2DSvg,
  type CharacterActionKind,
  type CharacterBlueprint,
  type LipSyncViseme,
} from '@/lib/procedural-world/characters';
import { renderCharacterModularSvg } from '@/lib/procedural-world/scene-graph-renderer';
import type { CharacterModularSpec } from '@/lib/procedural-world/scene-graph-types';
import type { SceneLightContext } from '@/lib/procedural-world/environment-pipeline';
import {
  hexToRgba,
  resolveStudio2DStyleProfile,
  useStyleGoogleFont,
  type BrandColorInput,
} from '@/lib/studio-2d';
import type { VisualStyleRecord } from '@/lib/visual-styles';

export type { LipSyncViseme };

interface ProceduralCharacterRuntimeProps {
  blueprint: CharacterBlueprint;
  action?: CharacterActionKind;
  isSpeaking?: boolean;
  /** Visema fonético real vindo do Edge TTS WordBoundary (sil/aa/ee/ih/oh/ou) */
  viseme?: LipSyncViseme;
  targetPoint?: { x: number; y: number };
  /** Tema & Estilo Visual (27 Estilos -> acabamento 2D editorial/cel-ink/paper/neon/retro) */
  activeStyle?: VisualStyleRecord | null;
  /**
   * Paleta da Marca Ativa Global (Dual-Color v11.0):
   * - Pele, cabelo, olhos e boca mantêm suas cores naturais fiéis.
   * - Roupas, gravata, capa, headset e detalhes de uniforme adaptam-se automaticamente à marca (sem logo automática).
   */
  brandPalette?: BrandColorInput | null;
  /** Contexto de luz/sombra extraído do ambiente ativo (v11.10 cartoon-world-director) */
  sceneLight?: SceneLightContext | null;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  standaloneStage?: boolean;
  className?: string;
}

export default function ProceduralCharacterRuntime({
  blueprint,
  action,
  isSpeaking = false,
  viseme,
  targetPoint,
  activeStyle = null,
  brandPalette = null,
  sceneLight = null,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  className = '',
}: ProceduralCharacterRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const renderMode = blueprint.renderMode ?? '2d-vector-rig';
  const effectiveAction = action ?? blueprint.defaultAction ?? 'idle-breathe';
  const effectiveSpeaking =
    (viseme && viseme !== 'sil') || isSpeaking || effectiveAction === 'talk-gesture';
  const isStatic = blueprint.motionBehavior === 'static';

  const styleProfile = useMemo(() => resolveStudio2DStyleProfile(activeStyle), [activeStyle]);
  useStyleGoogleFont(activeStyle);

  useEffect(() => {
    if (mode === 'controlled') {
      setInView(true);
      return;
    }
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: '120px 0px' }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'loop' || !inView || isStatic) return;
    let rafId = 0;
    let startTs = 0;
    let lastTick = 0;
    const tick = (now: number) => {
      if (!startTs) startTs = now;
      if (now - lastTick >= 32) {
        lastTick = now;
        setLoopTime((now - startTs) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inView, isStatic]);

  const activeTime = isStatic
    ? 0
    : styleProfile.quantizeTime(mode === 'controlled' ? currentTimeSec : loopTime);

  useEffect(() => {
    if (renderMode !== 'ultrarealistic-video-avatar' || !blueprint.videoUrl) return;
    const vid = videoRef.current;
    if (!vid) return;
    if (mode === 'controlled') {
      const target = activeTime % (vid.duration || 10);
      if (Math.abs(vid.currentTime - target) > 0.25) {
        try {
          vid.currentTime = target;
        } catch {
          // ignore
        }
      }
    }
  }, [renderMode, blueprint.videoUrl, mode, activeTime]);

  const svg2dMarkup = useMemo(() => {
    if (renderMode === 'ultrarealistic-photo-rig' && blueprint.mediaUrl) return '';
    if (renderMode === 'ultrarealistic-video-avatar' && blueprint.videoUrl) return '';
    if (renderMode === 'cutout-puppet-25d' && (blueprint.puppetParts?.headUrl || blueprint.puppetParts?.torsoUrl)) return '';
    if (renderMode === 'rive-state-machine' && blueprint.riveConfig?.srcUrl) return '';
    const modularRig = (blueprint as unknown as { modularRig?: CharacterModularSpec }).modularRig;
    if (modularRig && modularRig.anatomy && modularRig.outfit) {
      return renderCharacterModularSvg(modularRig, activeTime, effectiveSpeaking, brandPalette);
    }
    const customSvg = (blueprint as unknown as { customSvgMarkup?: string; svgMarkup?: string })
      .customSvgMarkup || (blueprint as unknown as { svgMarkup?: string }).svgMarkup;
    if (typeof customSvg === 'string' && customSvg.includes('<svg')) {
      return customSvg;
    }
    return renderCharacter2DSvg(
      blueprint,
      activeTime,
      effectiveAction,
      effectiveSpeaking,
      targetPoint,
      brandPalette,
      null,
      activeStyle,
      viseme,
      false,
      sceneLight
    );
  }, [
    renderMode,
    blueprint,
    activeTime,
    effectiveAction,
    effectiveSpeaking,
    targetPoint,
    brandPalette,
    activeStyle,
    viseme,
    standaloneStage,
    sceneLight,
  ]);

  const livePose = useMemo(
    () => poseAt(effectiveAction, activeTime, effectiveSpeaking, targetPoint),
    [effectiveAction, activeTime, effectiveSpeaking, targetPoint]
  );

  const riveIframeRef = useRef<HTMLIFrameElement | null>(null);
  const riveSrcDoc = useMemo(() => {
    if (renderMode !== 'rive-state-machine' || !blueprint.riveConfig?.srcUrl) return '';
    const cfg = blueprint.riveConfig;
    return `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>html,body,canvas{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden;display:block;}</style><script src="https://unpkg.com/@rive-app/canvas@2.24.0"></script></head><body><canvas id="c"></canvas><script>
      var r = null;
      function boot(){
        if (typeof rive === 'undefined') { setTimeout(boot, 40); return; }
        var canvas = document.getElementById('c');
        r = new rive.Rive({
          src: ${JSON.stringify(cfg.srcUrl)},
          canvas: canvas,
          autoplay: true,
          artboard: ${cfg.artboardName ? JSON.stringify(cfg.artboardName) : 'undefined'},
          stateMachines: ${cfg.stateMachineName ? JSON.stringify(cfg.stateMachineName) : 'undefined'},
          onLoad: function(){ r.resizeDrawingSurfaceToCanvas(); }
        });
        window.addEventListener('resize', function(){ if (r) r.resizeDrawingSurfaceToCanvas(); });
      }
      window.addEventListener('message', function(ev){
        var d = ev.data;
        if (!d || d.type !== 'RIVE_STATE' || !r) return;
        try {
          var sm = ${cfg.stateMachineName ? JSON.stringify(cfg.stateMachineName) : 'null'};
          if (!sm) return;
          var inputs = r.stateMachineInputs(sm) || [];
          inputs.forEach(function(inp){
            if (inp.name === ${JSON.stringify(cfg.speakingInputName || 'isSpeaking')}) inp.value = Boolean(d.isSpeaking);
            if (inp.name === ${JSON.stringify(cfg.actionInputName || 'action')}) inp.value = d.action;
            if (inp.name === ${JSON.stringify(cfg.visemeInputName || 'viseme')}) inp.value = d.viseme;
          });
        } catch(e){}
      });
      boot();
    </script></body></html>`;
  }, [renderMode, blueprint.riveConfig]);

  useEffect(() => {
    if (renderMode !== 'rive-state-machine' || !blueprint.riveConfig?.srcUrl) return;
    riveIframeRef.current?.contentWindow?.postMessage(
      {
        type: 'RIVE_STATE',
        action: effectiveAction,
        isSpeaking: effectiveSpeaking,
        viseme: viseme || 'sil',
      },
      '*'
    );
  }, [renderMode, blueprint.riveConfig?.srcUrl, effectiveAction, effectiveSpeaking, viseme]);

  const riveElasticStyle = useMemo<React.CSSProperties>(() => {
    if (renderMode !== 'rive-state-machine' || isStatic) return {};
    const squash = 1 + Math.sin(activeTime * 4.2) * 0.024;
    const stretch = 1 - Math.sin(activeTime * 4.2) * 0.02;
    return {
      transform: `scaleX(${squash.toFixed(3)}) scaleY(${stretch.toFixed(3)})`,
      transformOrigin: 'center bottom',
    };
  }, [renderMode, isStatic, activeTime]);

  const photoRigStyle = useMemo<React.CSSProperties>(() => {
    if (isStatic) return {};
    const breatheY = Math.sin(activeTime * 2.4) * 3;
    const talkTilt = effectiveSpeaking
      ? Math.sin(activeTime * 5.2) * 1.6
      : Math.sin(activeTime * 1.1) * 0.6;
    const talkScale = effectiveSpeaking ? 1 + Math.abs(Math.sin(activeTime * 9)) * 0.015 : 1;
    return {
      transform: `translate3d(0, ${breatheY.toFixed(1)}px, 0) rotate(${talkTilt.toFixed(2)}deg) scale(${talkScale.toFixed(3)})`,
    };
  }, [isStatic, activeTime, effectiveSpeaking]);

  const filterWrapStyle: React.CSSProperties = useMemo(() => {
    const filters: string[] = [];
    if (styleProfile.cssFilter && styleProfile.cssFilter !== 'none') {
      filters.push(styleProfile.cssFilter);
    }
    if (
      sceneLight &&
      sceneLight.tintStrength > 0.02 &&
      (renderMode === 'ultrarealistic-photo-rig' || renderMode === 'ultrarealistic-video-avatar')
    ) {
      const rimX = sceneLight.lightSide === 'left' ? -3 : sceneLight.lightSide === 'right' ? 3 : 0;
      filters.push(
        `drop-shadow(${rimX}px -2px 5px ${hexToRgba(sceneLight.tintColor, Math.min(0.55, sceneLight.tintStrength * 1.6))})`
      );
    }
    return filters.length > 0 ? { filter: filters.join(' ') } : {};
  }, [styleProfile.cssFilter, sceneLight, renderMode]);

  const hasCutoutParts =
    renderMode === 'cutout-puppet-25d' &&
    Boolean(blueprint.puppetParts?.headUrl || blueprint.puppetParts?.torsoUrl);
  const activeMouthUrl =
    blueprint.puppetParts?.mouthVisemes?.[viseme || (effectiveSpeaking ? 'aa' : 'sil')] ||
    blueprint.puppetParts?.mouthVisemes?.sil;

  const innerContent =
    renderMode === 'rive-state-machine' && blueprint.riveConfig?.srcUrl ? (
      <div className="w-full h-full relative overflow-hidden" style={filterWrapStyle}>
        <iframe
          ref={riveIframeRef}
          title={`${blueprint.name} (Rive)`}
          sandbox="allow-scripts"
          srcDoc={riveSrcDoc}
          className="w-full h-full border-0 pointer-events-none bg-transparent"
        />
      </div>
    ) : hasCutoutParts && blueprint.puppetParts ? (
      <div
        className="relative w-full h-full flex items-center justify-center overflow-hidden"
        style={filterWrapStyle}
      >
        <div
          className="relative w-[220px] h-[260px]"
          style={{
            transform: `translate3d(${livePose.rootX.toFixed(1)}px, ${livePose.rootY.toFixed(1)}px, 0)`,
          }}
        >
          {blueprint.puppetParts.leftLegUrl && (
            <img
              src={blueprint.puppetParts.leftLegUrl}
              alt=""
              className="absolute left-[36%] top-[62%] w-[24%] h-[34%] object-contain pointer-events-none"
              style={{
                transformOrigin: 'top center',
                transform: `rotate(${livePose.leftThighDeg.toFixed(1)}deg)`,
              }}
            />
          )}
          {blueprint.puppetParts.rightLegUrl && (
            <img
              src={blueprint.puppetParts.rightLegUrl}
              alt=""
              className="absolute right-[36%] top-[62%] w-[24%] h-[34%] object-contain pointer-events-none"
              style={{
                transformOrigin: 'top center',
                transform: `rotate(${livePose.rightThighDeg.toFixed(1)}deg)`,
              }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              transformOrigin: '50% 68%',
              transform: `rotate(${livePose.torsoTilt.toFixed(1)}deg)`,
            }}
          >
            {blueprint.puppetParts.leftArmUrl && (
              <img
                src={blueprint.puppetParts.leftArmUrl}
                alt=""
                className="absolute left-[14%] top-[40%] w-[26%] h-[32%] object-contain pointer-events-none"
                style={{
                  transformOrigin: 'top right',
                  transform: `rotate(${livePose.leftUpperArmDeg.toFixed(1)}deg)`,
                }}
              />
            )}
            {blueprint.puppetParts.torsoUrl && (
              <img
                src={blueprint.puppetParts.torsoUrl}
                alt=""
                className="absolute left-[26%] top-[38%] w-[48%] h-[34%] object-contain pointer-events-none"
              />
            )}
            {blueprint.puppetParts.rightArmUrl && (
              <img
                src={blueprint.puppetParts.rightArmUrl}
                alt=""
                className="absolute right-[14%] top-[40%] w-[26%] h-[32%] object-contain pointer-events-none"
                style={{
                  transformOrigin: 'top left',
                  transform: `rotate(${livePose.rightUpperArmDeg.toFixed(1)}deg)`,
                }}
              />
            )}
            {blueprint.puppetParts.headUrl && (
              <div
                className="absolute left-[20%] top-[4%] w-[60%] h-[42%] pointer-events-none"
                style={{
                  transformOrigin: 'bottom center',
                  transform: `rotate(${livePose.headTilt.toFixed(1)}deg)`,
                }}
              >
                <img
                  src={
                    livePose.eyeBlink > 0.55 && blueprint.puppetParts.eyesClosedUrl
                      ? blueprint.puppetParts.eyesClosedUrl
                      : blueprint.puppetParts.headUrl
                  }
                  alt={blueprint.name}
                  className="w-full h-full object-contain"
                />
                {activeMouthUrl && (
                  <img
                    src={activeMouthUrl}
                    alt=""
                    className="absolute left-[34%] bottom-[16%] w-[32%] h-[18%] object-contain"
                  />
                )}
                {blueprint.puppetParts.accessoryUrl && (
                  <img
                    src={blueprint.puppetParts.accessoryUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    ) : renderMode === 'ultrarealistic-video-avatar' && blueprint.videoUrl ? (
      <div
        className="w-full h-full flex items-end justify-center overflow-hidden"
        style={filterWrapStyle}
      >
        <video
          ref={videoRef}
          src={blueprint.videoUrl}
          poster={blueprint.mediaUrl}
          autoPlay={mode === 'loop'}
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
        />
      </div>
    ) : renderMode === 'ultrarealistic-photo-rig' && blueprint.mediaUrl ? (
      <div
        className="relative w-full h-full flex items-end justify-center p-2"
        style={{ ...photoRigStyle, ...filterWrapStyle }}
      >
        <img
          src={blueprint.mediaUrl}
          alt={blueprint.name}
          className="max-w-full max-h-full object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.75)]"
        />
      </div>
    ) : (
      <div
        className={`w-full h-full flex flex-col items-center justify-center ${standaloneStage ? 'p-0' : 'p-2'}`}
        style={filterWrapStyle}
      >
        <div
          className={`w-full ${standaloneStage ? 'h-full' : 'h-[90%]'} flex items-center justify-center [&>svg]:w-full [&>svg]:h-full`}
          style={riveElasticStyle}
          dangerouslySetInnerHTML={{ __html: svg2dMarkup }}
        />
        {(renderMode === 'ultrarealistic-photo-rig' ||
          renderMode === 'ultrarealistic-video-avatar') && (
          <span className="px-2 py-0.5 rounded-full bg-zinc-900/90 border border-zinc-700 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
            Slot Avatar Real (PNG / Vídeo)
          </span>
        )}
      </div>
    );

  if (!standaloneStage) {
    return (
      <div ref={containerRef} className={`relative w-full h-full ${className}`}>
        {innerContent}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        backgroundColor: '#0D0E12',
        backgroundImage:
          'linear-gradient(45deg, rgba(255,255,255,0.03) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.03) 75%), linear-gradient(45deg, rgba(255,255,255,0.03) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.03) 75%)',
        backgroundSize: '20px 20px',
        backgroundPosition: '0 0, 10px 10px',
        fontFamily: styleProfile.fontDisplay,
      }}
    >
      <div className="relative z-10 w-full h-full">{innerContent}</div>
    </div>
  );
}
