'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  renderCharacter2DSvg,
  type CharacterBlueprint,
} from '@/lib/procedural-world/characters';
import {
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
  useStyleGoogleFont,
  type BrandColorInput,
} from '@/lib/studio-2d';

interface AnimatedStyleShowcaseProps {
  styleRecord: VisualStyleRecord;
  /** Personagem global da biblioteca que estrela a cena animada (padrão: Gato Curioso 2D) */
  character?: CharacterBlueprint | null;
  brandPalette?: BrandColorInput | null;
  mode?: 'loop' | 'controlled';
  currentTimeSec?: number;
  className?: string;
}

/**
 * Renderiza a mesa 2D + xícara de café com vapor animado em 100% alinhamento semântico com o estilo ativo
 * (inspirado diretamente na cena do gato + mesa + xícara do vídeo de referência!).
 */
function renderStyleDeskAndMugSvg(
  uid: string,
  t: number,
  styleProfile: ReturnType<typeof resolveStudio2DStyleProfile>,
  brand: ReturnType<typeof resolveDualBrandTokens>
): string {
  const matWood = styleProfile.resolveMaterial('wood', '#9B6B43', uid, brand);
  const matMug = styleProfile.resolveMaterial('outfit-accent', '#E05244', uid, brand);
  const matSteam = styleProfile.resolveMaterial('emissive', '#FFFDF5', uid, brand);
  const matWindow = styleProfile.resolveMaterial('glass', '#93C5FD', uid, brand);
  const partShadow = styleProfile.getPartShadowAttr(uid);
  const isPixel =
    styleProfile.geometryMode === 'pixel-grid' || styleProfile.geometryMode === 'lcd-gameboy';
  const isWire = matWood.isWireframe;
  const isThermal = styleProfile.geometryMode === 'thermal-ir';
  const isComic = styleProfile.geometryMode === 'comic-cel';

  // Leve empurrão rítmico da xícara (loop contínuo divertido!)
  const pushPhase = (t * 0.75) % 2.4;
  const mugSlideX =
    pushPhase < 1.1
      ? Math.sin((pushPhase / 1.1) * Math.PI) * 14
      : pushPhase < 1.5
        ? Math.sin(((pushPhase - 1.1) / 0.4) * Math.PI * 2) * 3
        : 0;
  const mugTilt = pushPhase > 0.75 && pushPhase < 1.25 ? Math.sin((pushPhase - 0.75) * 6.2) * 12 : 0;
  const steamWave = Math.sin(t * 4.2) * 3;

  // Janela de fundo no ambiente 2D
  const windowSvg = isPixel
    ? `<rect x="148" y="42" width="68" height="72" fill="${matWindow.fill}" stroke="${matWindow.stroke}" stroke-width="3"/>
       <line x1="182" y1="42" x2="182" y2="114" stroke="${matWindow.stroke}" stroke-width="3"/>
       <line x1="148" y1="78" x2="216" y2="78" stroke="${matWindow.stroke}" stroke-width="3"/>`
    : `<g opacity="${isWire ? '0.68' : '0.82'}" ${partShadow}>
         <rect x="150" y="40" width="66" height="74" rx="${styleProfile.geometryMode === 'clay-sculpt' ? '10' : '4'}" ${matWindow.attrs}/>
         <line x1="183" y1="40" x2="183" y2="114" stroke="${matWindow.stroke !== 'none' ? matWindow.stroke : '#FFFDF8'}" stroke-width="2.2"/>
         <line x1="150" y1="77" x2="216" y2="77" stroke="${matWindow.stroke !== 'none' ? matWindow.stroke : '#FFFDF8'}" stroke-width="2.2"/>
       </g>`;

  // Mesa de apoio frontal (z-layer na frente da cintura do personagem)
  const deskSvg = isPixel
    ? `<rect x="18" y="218" width="204" height="16" fill="${matWood.fill}" stroke="${matWood.stroke}" stroke-width="2"/>
       <rect x="34" y="234" width="14" height="62" fill="${matWood.shadow}" stroke="${matWood.stroke}" stroke-width="2"/>
       <rect x="192" y="234" width="14" height="62" fill="${matWood.shadow}" stroke="${matWood.stroke}" stroke-width="2"/>`
    : `<g ${partShadow}>
         <rect x="16" y="218" width="208" height="16" rx="${styleProfile.geometryMode === 'clay-sculpt' ? '7' : '4'}" ${matWood.attrs}/>
         <rect x="32" y="234" width="12" height="62" rx="3" fill="${isWire ? matWood.fill : matWood.shadow}" stroke="${matWood.stroke}" stroke-width="${matWood.strokeWidth}"/>
         <rect x="196" y="234" width="12" height="62" rx="3" fill="${isWire ? matWood.fill : matWood.shadow}" stroke="${matWood.stroke}" stroke-width="${matWood.strokeWidth}"/>
       </g>`;

  // Xícara de café animada (quente na Câmera Térmica, neon no Cyberpunk, pixelada no Pixel Art!)
  const mugFill = isThermal ? `url(#${uid}-thermal-hot)` : matMug.fill;
  const mugSvg = `
    <g transform="translate(${(168 + mugSlideX).toFixed(1)}, 206) rotate(${mugTilt.toFixed(1)} 0 12)" ${partShadow}>
      <!-- Vapor animado -->
      <path d="M -4 -8 Q ${( -8 + steamWave).toFixed(1)} -18 -2 -26" fill="none" stroke="${matSteam.stroke !== 'none' ? matSteam.stroke : '#FFFDF5'}" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>
      <path d="M 5 -10 Q ${( 9 - steamWave).toFixed(1)} -20 4 -28" fill="none" stroke="${matSteam.stroke !== 'none' ? matSteam.stroke : '#FFFDF5'}" stroke-width="1.6" stroke-linecap="round" opacity="0.58"/>
      <!-- Alça da xícara -->
      <path d="M 12 -2 C 21 -2 21 10 12 10" fill="none" stroke="${matMug.stroke !== 'none' ? matMug.stroke : mugFill}" stroke-width="3.4" stroke-linecap="round"/>
      <!-- Corpo da xícara -->
      <rect x="-12" y="-6" width="24" height="20" rx="${isPixel ? '0' : '4'}" fill="${mugFill}" fill-opacity="${matMug.fillOpacity}" stroke="${matMug.stroke}" stroke-width="${matMug.strokeWidth}"/>
      ${!isWire && !isPixel ? `<rect x="-8" y="-3" width="4" height="12" rx="2" fill="rgba(255,255,255,0.34)"/>` : ''}
    </g>
  `;

  // Onomatopeia animada em Comic HQ / Anime quando a xícara desliza!
  const comicPop =
    isComic && pushPhase > 0.7 && pushPhase < 1.35
      ? `<g transform="translate(178, 174) rotate(-8)">
           <rect x="-24" y="-12" width="48" height="20" rx="4" fill="#FDE047" stroke="#09090B" stroke-width="2.2"/>
           <text x="0" y="2" text-anchor="middle" font-family="Bangers, sans-serif" font-size="12" font-weight="900" fill="#09090B" letter-spacing="1">ZAP!</text>
         </g>`
      : '';

  return `${windowSvg}<!--DESK_SPLIT-->${deskSvg}${mugSvg}${comicPop}`;
}

/**
 * AnimatedStyleShowcase v11.1 — Prévia Viva e Animada de Temas & Estilos (inspirada no vídeo do gato!)
 * Renderiza o mesmo personagem global + mesa 2D + xícara animada transformados estruturalmente
 * pelo motor semântico de cada um dos 33 estilos em tempo real.
 */
export default function AnimatedStyleShowcase({
  styleRecord,
  character,
  brandPalette = null,
  mode = 'loop',
  currentTimeSec = 0,
  className = '',
}: AnimatedStyleShowcaseProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0.4);

  const activeChar = useMemo<CharacterBlueprint>(() => {
    if (character) return character;
    return (
      BUILTIN_PROCEDURAL_CHARACTERS.find((c) => c.id === 'char-cat-mascot') ||
      BUILTIN_PROCEDURAL_CHARACTERS[0]
    );
  }, [character]);

  const styleProfile = useMemo(() => resolveStudio2DStyleProfile(styleRecord), [styleRecord]);
  useStyleGoogleFont(styleRecord);

  const brand = useMemo(
    () =>
      resolveDualBrandTokens(
        brandPalette,
        styleRecord.tokens.primary,
        styleRecord.tokens.accent,
        null
      ),
    [brandPalette, styleRecord.tokens.primary, styleRecord.tokens.accent]
  );

  // Anima apenas quando visível no viewport (performance lisa mesmo com 33 cards!)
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
      { rootMargin: '160px 0px' }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'loop' || !inView) return;
    let rafId = 0;
    let startTs = 0;
    let lastTick = 0;
    const tick = (now: number) => {
      if (!startTs) startTs = now;
      if (now - lastTick >= 48) {
        lastTick = now;
        setLoopTime((now - startTs) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inView]);

  const activeTime = styleProfile.quantizeTime(mode === 'controlled' ? currentTimeSec : loopTime);
  const uid = useMemo(
    () => sanitizeSvgId(`shw-${styleRecord.id}-${activeChar.id}`),
    [styleRecord.id, activeChar.id]
  );

  const composedScene = useMemo(() => {
    const backdrop = styleProfile.buildStageBackdropMarkup(uid, 240, 300, activeTime);
    const deskParts = renderStyleDeskAndMugSvg(uid, activeTime, styleProfile, brand).split(
      '<!--DESK_SPLIT-->'
    );
    const backWindow = deskParts[0] || '';
    const frontDeskAndMug = deskParts[1] || '';

    // Personagem animado (sem fundo próprio, pois o palco unificado já renderiza backdrop + overlay!)
    const charSvg = renderCharacter2DSvg(
      { ...activeChar, framing: 'full-body-rig' },
      activeTime,
      'wave-hand',
      true,
      { x: 35, y: 12 },
      brandPalette,
      null,
      styleRecord,
      undefined,
      false
    );

    const defs = styleProfile.buildSvgDefs(uid, brand.accent, activeTime);
    const overlay = styleProfile.buildOverlayMarkup(uid, 240, 300, activeTime);

    return {
      backSvg: `<svg viewBox="0 0 240 300" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" shape-rendering="${styleProfile.shapeRendering}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${backdrop}${backWindow}</svg>`,
      charSvg,
      frontSvg: `<svg viewBox="0 0 240 300" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" shape-rendering="${styleProfile.shapeRendering}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${frontDeskAndMug}${overlay}</svg>`,
    };
  }, [uid, activeTime, styleProfile, brand, activeChar, brandPalette, styleRecord]);

  const filterStyle =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? { filter: styleProfile.cssFilter }
      : undefined;

  return (
    <div
      ref={containerRef}
      data-animated-style-showcase="v11"
      data-style-id={styleRecord.id}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        background: styleProfile.stageBackground,
        fontFamily: styleProfile.fontDisplay,
        ...filterStyle,
      }}
    >
      {/* L0: Fundo Nativo do Estilo + Janela 2D */}
      <div
        className="absolute inset-0 z-0 [&>svg]:w-full [&>svg]:h-full"
        dangerouslySetInnerHTML={{ __html: composedScene.backSvg }}
      />

      {/* L1: Personagem Global Animado (Gato / Raposa / Humano / Robô) */}
      <div
        className="absolute z-10 pointer-events-none"
        style={{
          left: '44%',
          top: '56%',
          width: '72%',
          height: '72%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        <div
          className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: composedScene.charSvg }}
        />
      </div>

      {/* L2: Mesa 2D + Xícara Animada + Camada Atmosférica Unificadora do Estilo */}
      <div
        className="absolute inset-0 z-20 pointer-events-none [&>svg]:w-full [&>svg]:h-full"
        dangerouslySetInnerHTML={{ __html: composedScene.frontSvg }}
      />

      {/* Badge discreta do modo de animação / FPS no canto superior esquerdo */}
      <div className="absolute top-2 left-2 z-30 pointer-events-none">
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[8.5px] font-black uppercase tracking-wider shadow"
          style={{
            background: styleProfile.cardSurfaceBg,
            color: styleProfile.cardSurfaceText,
            border: `1px ${styleProfile.cardBorderStyle} ${styleProfile.cardBorderColor}`,
            fontFamily: styleProfile.fontDisplay,
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: styleProfile.styleAccent }}
          />
          {styleRecord.surfaceFx.motionFeel === 'stop-motion-12fps'
            ? '12 FPS'
            : styleRecord.surfaceFx.motionFeel === 'stepped-8bit'
              ? '8-BIT'
              : styleRecord.surfaceFx.motionFeel === 'organic-boil'
                ? 'BOIL'
                : 'LIVE 2D'}
        </span>
      </div>
    </div>
  );
}
