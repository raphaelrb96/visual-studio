'use client';

import React, { useEffect, useRef } from 'react';
import { Canvas2DEffectMode } from '@/types/generative-motion';

interface DynamicCanvas2DRuntimeProps {
  config: {
    mode: Canvas2DEffectMode;
    primaryColor: string;
    accentColor: string;
    density: number;
    speed: number;
    lineWidth: number;
  };
  localTimeSec: number;
  durationSec: number;
  opacity: number;
  virtualWidth: number;
  virtualHeight: number;
}

/**
 * DynamicCanvas2DRuntime V2 — Executor procedural HTML5 Canvas 2D em resolução real 1080p.
 * Inclui efeitos específicos para Anime Speedlines, Pixel Particles, Halftone Pulse, Chalk Dust e Blueprint Scan.
 */
export default function DynamicCanvas2DRuntime({
  config,
  localTimeSec,
  opacity,
  virtualWidth,
  virtualHeight,
}: DynamicCanvas2DRuntimeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = virtualWidth;
    const h = virtualHeight;
    ctx.clearRect(0, 0, w, h);

    const t = localTimeSec * (config.speed || 1);
    const primary = config.primaryColor || '#6366f1';
    const accent = config.accentColor || '#06b6d4';

    if (config.mode === 'anime-speedlines') {
      const cx = w * 0.5;
      const cy = h * 0.45;
      const lines = 48;
      for (let i = 0; i < lines; i++) {
        const angle = (i / lines) * Math.PI * 2 + Math.sin(t * 3 + i) * 0.02;
        const innerR = 320 + ((i * 37 + t * 400) % 240);
        const outerR = Math.max(w, h);
        ctx.strokeStyle = i % 3 === 0 ? accent : primary;
        ctx.lineWidth = (i % 4) + 1.5;
        ctx.globalAlpha = 0.25 + (i % 3) * 0.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
        ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
        ctx.stroke();
      }
    } else if (config.mode === 'pixel-particles') {
      const count = Math.min(config.density || 45, 90);
      const size = 18;
      for (let i = 0; i < count; i++) {
        const px = Math.floor(((i * 197.3) % w) / size) * size;
        const py =
          Math.floor((((i * 311.7 - t * 90) % h + h) % h) / size) * size;
        ctx.fillStyle = i % 2 === 0 ? primary : accent;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(px, py, size - 2, size - 2);
      }
    } else if (config.mode === 'halftone-pulse') {
      const step = 64;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const dist = Math.hypot(x - w / 2, y - h / 2);
          const r = 4 + Math.abs(Math.sin(dist * 0.01 - t * 3)) * 10;
          ctx.fillStyle = (x + y) % (step * 2) === 0 ? primary : accent;
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (config.mode === 'blueprint-scan') {
      const scanY = (t * 260) % h;
      const grad = ctx.createLinearGradient(0, scanY - 80, 0, scanY + 20);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, accent);
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(0, scanY - 80, w, 100);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, scanY);
      ctx.lineTo(w, scanY);
      ctx.stroke();
    } else if (config.mode === 'chalk-dust') {
      const count = 65;
      for (let i = 0; i < count; i++) {
        const x = (i * 151.7 + Math.sin(t + i) * 20) % w;
        const y = ((i * 271.3 + t * 25) % h);
        ctx.fillStyle = i % 3 === 0 ? accent : '#ffffff';
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(x, y, 2.5 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (config.mode === 'aurora-waves') {
      const waveCount = 5;
      for (let i = 0; i < waveCount; i++) {
        ctx.beginPath();
        ctx.lineWidth = (config.lineWidth || 3) + i * 1.2;
        ctx.strokeStyle = i % 2 === 0 ? primary : accent;
        ctx.globalAlpha = 0.3 + (i / waveCount) * 0.35;

        for (let x = 0; x <= w; x += 18) {
          const y =
            h * 0.48 +
            Math.sin(x * 0.005 + t * 2.2 + i * 0.9) * (95 + i * 24) +
            Math.cos(x * 0.003 - t * 1.4) * 45;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (config.mode === 'audio-spectrum') {
      const bars = Math.min(Math.max(config.density || 36, 16), 64);
      const spacing = (w * 0.82) / bars;
      const startX = w * 0.09;
      const centerY = h * 0.88;

      for (let i = 0; i < bars; i++) {
        const wave =
          Math.abs(Math.sin(i * 0.35 + t * 6.5) * Math.cos(i * 0.18 - t * 4.2)) * 140 + 14;
        const grad = ctx.createLinearGradient(0, centerY - wave, 0, centerY + wave * 0.3);
        grad.addColorStop(0, accent);
        grad.addColorStop(1, primary);

        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.roundRect(startX + i * spacing, centerY - wave * 0.6, spacing * 0.62, wave, 8);
        ctx.fill();
      }
    } else if (config.mode === 'radar-sweep') {
      const cx = w * 0.5;
      const cy = h * 0.45;
      const maxR = Math.min(w, h) * 0.38;

      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.5;
      for (let r = 1; r <= 4; r++) {
        ctx.globalAlpha = 0.2;
        ctx.beginPath();
        ctx.arc(cx, cy, (maxR / 4) * r, 0, Math.PI * 2);
        ctx.stroke();
      }

      const angle = (t * 1.8) % (Math.PI * 2);
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
      ctx.stroke();
    } else if (config.mode === 'energy-beams') {
      const beamCount = Math.min(config.density || 16, 30);
      for (let i = 0; i < beamCount; i++) {
        const yPos = ((i * 140 + t * 180) % h);
        const len = 180 + (i % 5) * 90;
        const xPos = ((i * 230 + t * 340 * (1 + (i % 3) * 0.3)) % (w + len)) - len;

        const grad = ctx.createLinearGradient(xPos, yPos, xPos + len, yPos);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(0.5, i % 2 === 0 ? primary : accent);
        grad.addColorStop(1, 'transparent');

        ctx.strokeStyle = grad;
        ctx.lineWidth = (config.lineWidth || 3) * 1.5;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(xPos, yPos);
        ctx.lineTo(xPos + len, yPos);
        ctx.stroke();
      }
    } else {
      const count = Math.min(config.density || 60, 120);
      for (let i = 0; i < count; i++) {
        const seedX = (i * 177.5) % w;
        const seedY = ((i * 393.1 - t * (45 + (i % 5) * 18)) % h + h) % h;
        const radius = 2.5 + (i % 4) * 1.8;

        ctx.fillStyle = i % 3 === 0 ? accent : primary;
        ctx.globalAlpha = 0.3 + ((Math.sin(t * 2 + i) + 1) * 0.3);
        ctx.beginPath();
        ctx.arc(seedX, seedY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [config, localTimeSec, virtualWidth, virtualHeight]);

  return (
    <canvas
      ref={canvasRef}
      width={virtualWidth}
      height={virtualHeight}
      style={{ opacity }}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}
