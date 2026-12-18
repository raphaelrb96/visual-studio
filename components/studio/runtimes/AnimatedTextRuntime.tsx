'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CAPTION_THEMES,
  computeAnimatedTextFrame,
  generateSyntheticWordTimestamps,
  type AnimatedTextLayer,
  type AnimatedTextWordTiming,
} from '@/lib/animated-text';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  useStyleGoogleFont,
} from '@/lib/studio-2d';

export interface AnimatedTextBrandPalette {
  primary?: string;
  accent?: string;
  surface?: string;
  text?: string;
}

interface AnimatedTextRuntimeProps {
  layer: AnimatedTextLayer;
  /** 'loop' para prévias vivas em cards; 'controlled' para timeline/player sincronizado */
  mode: 'loop' | 'controlled';
  /** Tempo atual em segundos (usado quando mode === 'controlled') */
  currentTimeSec?: number;
  /** Duração do loop em segundos (usado quando mode === 'loop') */
  loopDurationSec?: number;
  /** Timestamps reais de fala (quando sincronizado com TTS) */
  wordTimings?: AnimatedTextWordTiming[];
  /** Brand Palette Lock opcional */
  brandPalette?: AnimatedTextBrandPalette | null;
  /** Tema & Estilo Visual opcional (27 estilos) */
  activeStyle?: VisualStyleRecord | null;
  /** Renderiza dentro de um palco 9:16 completo (para cards de catálogo) ou como overlay transparente */
  standaloneStage?: boolean;
  /** Callback disparado no frame exato de um evento SFX (ex.: entrada stamp-hit ou check) */
  onTriggerSfx?: (sfxAssetId: string, label?: string) => void;
  className?: string;
}

function contrastOnHex(hex?: string): string {
  if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim())) return '#09090B';
  let h = hex.trim().slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#09090B' : '#FAFAFA';
}

function highlightCodeLine(line: string): React.ReactNode {
  const tokens = line.split(/(\b(?:const|let|var|return|export|import|from|function|async|await|true|false|null)\b|'[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b)/g);
  return tokens.map((tok, i) => {
    if (/^(const|let|var|return|export|import|from|function|async|await|true|false|null)$/.test(tok)) {
      return (
        <span key={i} style={{ color: '#FAFAFA', fontWeight: 800 }}>
          {tok}
        </span>
      );
    }
    if (/^['"].*['"]$/.test(tok)) {
      return (
        <span key={i} style={{ color: '#D4D4D8', fontStyle: 'italic' }}>
          {tok}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      return (
        <span key={i} style={{ color: '#FFFFFF', textDecoration: 'underline' }}>
          {tok}
        </span>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

export default function AnimatedTextRuntime({
  layer,
  mode,
  currentTimeSec = 0,
  loopDurationSec,
  wordTimings,
  brandPalette,
  activeStyle,
  standaloneStage = false,
  onTriggerSfx,
  className = '',
}: AnimatedTextRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(layer.timing.startSec || 0);
  const lastFiredTriggerRef = useRef<string>('');

  const effectiveLoopDuration = useMemo(() => {
    const end = Math.max(layer.timing.startSec + 1.5, layer.timing.endSec + 0.45);
    return Math.max(2.4, loopDurationSec || end);
  }, [layer.timing.startSec, layer.timing.endSec, loopDurationSec]);

  // IntersectionObserver para previews leves em grade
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
      { rootMargin: '180px 0px' }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [mode]);

  // Relógio contínuo em modo 'loop'
  useEffect(() => {
    if (mode !== 'loop' || !inView) return;
    let rafId = 0;
    let startTs = 0;

    const tick = (now: number) => {
      if (!startTs) startTs = now;
      const elapsedSec = ((now - startTs) / 1000) % effectiveLoopDuration;
      setLoopTime(elapsedSec);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inView, effectiveLoopDuration]);

  const styleProfile = useMemo(() => resolveStudio2DStyleProfile(activeStyle), [activeStyle]);
  useStyleGoogleFont(activeStyle);
  const rawTime = mode === 'controlled' ? currentTimeSec : loopTime;
  const activeTime = styleProfile.quantizeTime(rawTime);
  const stageUid = useMemo(() => sanitizeSvgId(`txt-${layer.id}`), [layer.id]);

  const resolvedTimings = useMemo(() => {
    if (wordTimings && wordTimings.length > 0) return wordTimings;
    if (layer.wordTimings && layer.wordTimings.length > 0) return layer.wordTimings;
    return generateSyntheticWordTimestamps(layer.text, layer.timing.startSec, layer.timing.endSec);
  }, [wordTimings, layer.wordTimings, layer.text, layer.timing.startSec, layer.timing.endSec]);

  const frame = useMemo(
    () => computeAnimatedTextFrame(layer, activeTime, resolvedTimings),
    [layer, activeTime, resolvedTimings]
  );

  // Disparo sincronizado de SFX no modo controlado
  useEffect(() => {
    if (mode !== 'controlled' || !onTriggerSfx || !layer.sync.sfxAssetId) return;
    if (activeTime < layer.timing.startSec) {
      lastFiredTriggerRef.current = '';
      return;
    }
    if (layer.sync.mode === 'sfx-cue' && frame.visible) {
      const enterKey = `${layer.id}:enter`;
      if (lastFiredTriggerRef.current !== enterKey && frame.localTimeSec <= 0.18) {
        lastFiredTriggerRef.current = enterKey;
        onTriggerSfx(layer.sync.sfxAssetId, layer.badge || layer.kind);
      }
    }
  }, [mode, activeTime, frame.visible, frame.localTimeSec, layer, onTriggerSfx]);

  const theme = CAPTION_THEMES[layer.themeId] || CAPTION_THEMES['hormozi-pop'];

  // Posicionamento no quadro
  const topPct =
    layer.position.anchor === 'top'
      ? layer.position.yPct ?? 16
      : layer.position.anchor === 'bottom'
        ? layer.position.yPct ?? 78
        : layer.position.anchor === 'center'
          ? layer.position.yPct ?? 50
          : layer.position.yPct ?? 50;

  const leftPct = layer.position.anchor === 'custom' ? (layer.position.xPct ?? 50) : 50;
  const textAlign = layer.position.align ?? 'center';
  const maxWidthPx = layer.position.maxWidthPx ?? 316;

  // Brand Palette Lock + Style Visual Tokens (Marca sempre vence em primary/accent quando ativa)
  const resolvedPrimary = brandPalette?.primary || activeStyle?.tokens.primary || '#E4E4E7';
  const resolvedAccent = brandPalette?.accent || activeStyle?.tokens.accent || '#FAFAFA';
  const resolvedSurface = activeStyle?.tokens.surfaceBg || brandPalette?.surface || 'rgba(24,24,27,0.92)';
  const resolvedSurfaceText = activeStyle?.tokens.surfaceText || brandPalette?.text || '#FAFAFA';
  const resolvedBorder = activeStyle?.tokens.borderColor || 'rgba(212,212,216,0.35)';

  const cssVars: React.CSSProperties = {
    ['--st-primary' as string]: resolvedPrimary,
    ['--st-on-primary' as string]: contrastOnHex(resolvedPrimary),
    ['--st-accent' as string]: resolvedAccent,
    ['--st-surface' as string]: resolvedSurface,
    ['--st-surface-text' as string]: resolvedSurfaceText,
    ['--st-border' as string]: resolvedBorder,
    fontFamily: styleProfile.isStyled ? styleProfile.fontDisplay : undefined,
    letterSpacing: styleProfile.isStyled ? styleProfile.letterSpacing : undefined,
  };

  // Sobreposição estrutural v11.1 quando um dos 33 Temas & Estilos está selecionado
  const extraArchetypeStyle: React.CSSProperties = !styleProfile.isStyled
    ? {}
    : styleProfile.archetype === 'neon-cyber'
      ? {
          background: 'rgba(10, 4, 24, 0.88)',
          border: '2px solid #FF2A9D',
          boxShadow: '0 0 18px rgba(255,42,157,0.52), inset 0 0 12px rgba(0,240,255,0.22)',
          textShadow: '0 0 10px #00F0FF, 0 0 22px #FF2A9D',
        }
      : styleProfile.archetype === 'hologram-scifi'
        ? {
            background: 'rgba(4, 28, 44, 0.72)',
            border: '1.5px solid #22F3FF',
            boxShadow: '0 0 22px rgba(34,243,255,0.42), inset 0 0 16px rgba(34,243,255,0.18)',
            textShadow: '0 0 12px rgba(34,243,255,0.85)',
          }
        : styleProfile.archetype === 'blueprint-cad'
          ? {
              background: 'rgba(11, 59, 130, 0.88)',
              border: '1.5px dashed #E8F4FF',
              borderRadius: '4px',
              boxShadow: 'none',
            }
          : styleProfile.archetype === 'thermal-ir'
            ? {
                background: 'linear-gradient(135deg, #3A0A68, #170436)',
                border: '1.5px solid #FF8C00',
                boxShadow: '0 0 22px rgba(255,140,0,0.42)',
                color: '#FFF799',
                textShadow: '0 0 14px rgba(255,122,0,0.75)',
              }
            : styleProfile.archetype === 'matrix-ascii'
              ? {
                  background: 'rgba(2, 14, 6, 0.92)',
                  border: '1.5px solid #00FF41',
                  borderRadius: '3px',
                  color: '#00FF41',
                  boxShadow: '0 0 18px rgba(0,255,65,0.34)',
                  textShadow: '0 0 10px rgba(0,255,65,0.75)',
                }
              : styleProfile.archetype === 'paper-cutout'
                ? {
                    border: 'none',
                    boxShadow:
                      '0 5px 0 rgba(120,86,52,0.24), 0 14px 24px rgba(68,42,18,0.28), inset 0 1.5px 0 rgba(255,255,255,0.7)',
                  }
                : styleProfile.archetype === 'clay-sculpt'
                  ? {
                      border: 'none',
                      borderRadius: '24px',
                      boxShadow:
                        'inset 4px 5px 10px rgba(255,255,255,0.42), inset -4px -5px 10px rgba(80,40,10,0.26), 0 14px 26px rgba(36,18,6,0.36)',
                    }
                  : {};

  const styleContainerOverride: React.CSSProperties = styleProfile.isStyled
    ? {
        fontFamily:
          layer.kind === 'code-block' ? "'JetBrains Mono', monospace" : styleProfile.fontDisplay,
        letterSpacing: styleProfile.letterSpacing,
        textShadow: styleProfile.textShadow,
        borderRadius: `${styleProfile.cardRadiusPx}px`,
        border: `${styleProfile.cardBorderWidth}px ${styleProfile.cardBorderStyle} ${styleProfile.cardBorderColor}`,
        boxShadow: styleProfile.cardShadowStyle,
        ...(layer.kind !== 'caption' || theme.id !== 'hormozi-pop'
          ? {
              background: styleProfile.cardSurfaceBg,
              color: styleProfile.cardSurfaceText,
            }
          : {
              color: styleProfile.textPrimary,
            }),
        ...extraArchetypeStyle,
      }
    : {};

  const renderContent = () => {
    const baseSize = layer.fontSizePx ?? (layer.kind === 'headline' ? 26 : layer.kind === 'code-block' ? 11.5 : 16);

    // 1. CODE-BLOCK
    if (layer.kind === 'code-block') {
      const visibleText =
        layer.animation.enterFx === 'typewriter'
          ? layer.text.slice(0, frame.revealedCharCount)
          : layer.text;
      const lines = visibleText.split('\n');
      return (
        <div className="w-full text-left">
          <div className="flex items-center justify-between border-b border-zinc-700/70 pb-1.5 mb-2 text-[10px] font-bold tracking-wider text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-zinc-500" />
              <span className="inline-block w-2 h-2 rounded-full bg-zinc-600" />
              <span className="inline-block w-2 h-2 rounded-full bg-zinc-700" />
              <span className="ml-1 text-zinc-200">{layer.badge || 'script.ts'}</span>
            </span>
            <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[9px] uppercase">
              {layer.language || 'CODE'}
            </span>
          </div>
          <div
            className="space-y-1 font-mono"
            style={{ fontSize: `${baseSize}px`, lineHeight: 1.45 }}
          >
            {lines.map((ln, idx) => {
              const isHighlighted =
                layer.animation.emphasisFx === 'line-highlight' && idx === frame.activeLineIndex;
              return (
                <div
                  key={idx}
                  className="px-2 py-0.5 rounded transition-all duration-150 flex items-start gap-2"
                  style={{
                    background: isHighlighted ? 'rgba(255,255,255,0.12)' : 'transparent',
                    borderLeft: isHighlighted
                      ? '2.5px solid var(--st-accent, #FAFAFA)'
                      : '2.5px solid transparent',
                  }}
                >
                  <span className="text-zinc-500 select-none text-[10px] w-3.5 shrink-0">
                    {idx + 1}
                  </span>
                  <span className="break-all whitespace-pre-wrap flex-1">
                    {highlightCodeLine(ln)}
                    {layer.animation.enterFx === 'typewriter' && idx === lines.length - 1 && (
                      <span className="inline-block w-1.5 h-3.5 bg-zinc-200 ml-0.5 align-middle animate-pulse" />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 2. CHECKLIST-BLOCK
    if (layer.kind === 'checklist-block') {
      const items =
        layer.items && layer.items.length > 0
          ? layer.items
          : layer.text
              .split('\n')
              .filter(Boolean)
              .map((label) => ({ label, checked: true }));
      return (
        <div className="w-full text-left space-y-2">
          {layer.badge && (
            <div className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
              {layer.badge}
            </div>
          )}
          <div className="space-y-1.5" style={{ fontSize: `${baseSize}px` }}>
            {items.map((item, idx) => {
              const isChecked = idx < frame.checkedCount;
              const isCurrent = idx === frame.checkedCount - 1;
              return (
                <div
                  key={idx}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition-all duration-200"
                  style={{
                    background: isCurrent
                      ? 'rgba(255,255,255,0.12)'
                      : 'rgba(255,255,255,0.04)',
                    opacity: idx <= frame.checkedCount ? 1 : 0.42,
                    transform: isCurrent ? 'translateX(3px)' : 'translateX(0)',
                  }}
                >
                  <span
                    className="w-4 h-4 rounded flex items-center justify-center text-[10px] font-black shrink-0 transition-all"
                    style={{
                      background: isChecked ? 'var(--st-primary, #E4E4E7)' : 'transparent',
                      color: isChecked ? 'var(--st-on-primary, #09090B)' : '#71717A',
                      border: '1.5px solid var(--st-border, rgba(212,212,216,0.5))',
                    }}
                  >
                    {isChecked ? '✓' : ''}
                  </span>
                  <span className="font-semibold leading-snug">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 3. TOPIC (Badge + Título curto)
    if (layer.kind === 'topic') {
      return (
        <div className="inline-flex items-center gap-2.5" style={{ fontSize: `${baseSize}px` }}>
          {layer.badge && (
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-black tracking-wider shrink-0"
              style={{
                background: 'var(--st-primary, #E4E4E7)',
                color: 'var(--st-on-primary, #09090B)',
              }}
            >
              {layer.badge}
            </span>
          )}
          <span className="leading-tight">{layer.text}</span>
        </div>
      );
    }

    // 4. CAPTION (Karaoke por janela de palavras) / HEADLINE / DESCRIPTION / TEXT
    const words = layer.text.trim().split(/\s+/).filter(Boolean);
    const isKaraokeCaption =
      layer.kind === 'caption' &&
      (layer.sync.mode === 'speech-word' ||
        layer.animation.emphasisFx === 'karaoke-fill' ||
        layer.animation.emphasisFx === 'word-pop');

    if (isKaraokeCaption && words.length > 0) {
      const chunkSize = Math.max(2, layer.captionChunkSize ?? 3);
      const safeIdx = Math.max(0, Math.min(words.length - 1, frame.activeWordIndex));
      const chunkIdx = Math.floor(safeIdx / chunkSize);
      const startWord = chunkIdx * chunkSize;
      const chunkWords = words.slice(startWord, startWord + chunkSize);

      return (
        <div
          className="flex flex-wrap items-center gap-x-1.5 gap-y-1"
          style={{
            justifyContent:
              textAlign === 'left' ? 'flex-start' : textAlign === 'right' ? 'flex-end' : 'center',
            fontSize: `${baseSize}px`,
            lineHeight: 1.2,
          }}
        >
          {chunkWords.map((w, localIdx) => {
            const globalIdx = startWord + localIdx;
            const isActive = globalIdx === safeIdx;
            const isPast = globalIdx < safeIdx;
            return (
              <span
                key={`${w}-${globalIdx}`}
                className="inline-block transition-all duration-100"
                style={{
                  ...(isActive ? theme.activeWordStyle : {}),
                  opacity:
                    layer.animation.emphasisFx === 'karaoke-fill'
                      ? isActive || isPast
                        ? 1
                        : 0.48
                      : 1,
                  transform:
                    isActive && layer.animation.emphasisFx === 'word-pop'
                      ? 'scale(1.12) translateY(-1px)'
                      : 'scale(1)',
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
      );
    }

    // Headline / Description / Text (com suporte a word-cascade ou typewriter)
    const displayWords =
      layer.animation.enterFx === 'word-cascade'
        ? words.slice(0, frame.revealedWordCount)
        : words;
    const displayText =
      layer.animation.enterFx === 'typewriter'
        ? layer.text.slice(0, frame.revealedCharCount)
        : null;

    return (
      <div className="space-y-1.5" style={{ textAlign }}>
        {layer.badge && (
          <div className="text-[10px] font-black uppercase tracking-[0.18em] opacity-75">
            {layer.badge}
          </div>
        )}
        <div style={{ fontSize: `${baseSize}px`, lineHeight: 1.18 }}>
          {displayText !== null ? (
            <>
              {displayText}
              <span className="inline-block w-1 h-4 bg-zinc-200 ml-0.5 align-middle animate-pulse" />
            </>
          ) : (
            <span className="inline-flex flex-wrap gap-x-1.5 gap-y-0.5" style={{ justifyContent: textAlign === 'left' ? 'flex-start' : textAlign === 'right' ? 'flex-end' : 'center' }}>
              {displayWords.map((w, idx) => {
                const isLastNew =
                  layer.animation.enterFx === 'word-cascade' && idx === displayWords.length - 1;
                return (
                  <span
                    key={`${w}-${idx}`}
                    className="inline-block transition-all duration-150"
                    style={isLastNew ? theme.activeWordStyle : undefined}
                  >
                    {w}
                  </span>
                );
              })}
            </span>
          )}
        </div>
      </div>
    );
  };

  const layerNode = frame.visible ? (
    <div
      style={{
        ...cssVars,
        position: 'absolute',
        top: `${topPct}%`,
        left: `${leftPct}%`,
        width: 'calc(100% - 28px)',
        maxWidth: `${maxWidthPx}px`,
        transform: `translate(-50%, -50%) translate3d(${frame.translateX.toFixed(1)}px, ${frame.translateY.toFixed(1)}px, 0) scale(${(frame.scale * frame.pulseScale).toFixed(3)})`,
        opacity: frame.opacity,
        filter: frame.blurPx > 0.1 ? `blur(${frame.blurPx.toFixed(1)}px)` : undefined,
        clipPath: frame.clipRightPct > 0.1 ? `inset(0 ${frame.clipRightPct.toFixed(1)}% 0 0)` : undefined,
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      <div
        className="relative overflow-hidden"
        style={{
          ...theme.containerStyle,
          ...styleContainerOverride,
          textAlign,
        }}
      >
        {layer.animation.emphasisFx === 'glow-sweep' && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(110deg, transparent 28%, rgba(255,255,255,0.22) 50%, transparent 72%)',
              transform: `translateX(${frame.sheenPct.toFixed(0)}%)`,
            }}
          />
        )}
        <div className="relative z-10">{renderContent()}</div>
      </div>
    </div>
  ) : null;

  if (!standaloneStage) {
    return (
      <div ref={containerRef} className={`absolute inset-0 pointer-events-none ${className}`}>
        {layerNode}
      </div>
    );
  }

  // Palco standalone ultra-imersivo v10.0 (usa canvasBg, textura, moldura e vinheta do estilo)
  const stageBg = styleProfile.stageBackground;
  const stageFilter =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? styleProfile.cssFilter
      : undefined;

  const stageBackdropSvg = styleProfile.isStyled
    ? `<svg viewBox="0 0 360 640" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>${styleProfile.buildSvgDefs(stageUid, resolvedAccent, activeTime)}</defs>${styleProfile.buildStageBackdropMarkup(stageUid, 360, 640, activeTime)}</svg>`
    : '';

  const stageOverlaySvg = styleProfile.isStyled
    ? `<svg viewBox="0 0 360 640" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs>${styleProfile.buildSvgDefs(stageUid + '-ov', resolvedAccent, activeTime)}</defs>${styleProfile.buildOverlayMarkup(stageUid + '-ov', 360, 640, activeTime)}</svg>`
    : '';

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        background: stageBg,
        filter: stageFilter,
        fontFamily: styleProfile.fontDisplay,
      }}
    >
      {!styleProfile.isStyled && (
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(212, 212, 216, 0.35) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />
      )}
      {stageBackdropSvg && (
        <div
          className="absolute inset-0 pointer-events-none z-0 [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: stageBackdropSvg }}
        />
      )}
      {stageOverlaySvg && (
        <div
          className="absolute inset-0 pointer-events-none z-20 [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: stageOverlaySvg }}
        />
      )}
      {layerNode}
      {/* Barra de progresso discreta da timeline na prévia */}
      <div className="absolute bottom-2 inset-x-3 h-1 rounded-full bg-zinc-800/80 overflow-hidden pointer-events-none z-40">
        <div
          className="h-full transition-[width] duration-75"
          style={{
            background: resolvedPrimary,
            width: `${Math.min(100, (activeTime / effectiveLoopDuration) * 100).toFixed(1)}%`,
          }}
        />
      </div>
    </div>
  );
}
