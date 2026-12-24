'use client';

import React, { useEffect, useRef, useState } from 'react';
import { buildPlaceholderWaveform, getCachedWaveform } from '@/lib/studio-audio/waveform-extractor';

interface NarrationInterval {
  startSec: number;
  endSec: number;
}

interface WaveformClipCanvasProps {
  clipId: string;
  audioUrl?: string | null;
  peaks?: number[];
  widthPx: number;
  heightPx?: number;
  barColor: string;
  clipStartSec: number;
  clipDurationSec: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  /** Quando true (BGM), desenha a curva visual de Auto-Ducking sobre os trechos de fala */
  showAutoDuckingCurve?: boolean;
  narrationIntervals?: NarrationInterval[];
}

export default function WaveformClipCanvas({
  clipId,
  audioUrl,
  peaks,
  widthPx,
  heightPx = 30,
  barColor,
  clipStartSec,
  clipDurationSec,
  fadeInSec = 0,
  fadeOutSec = 0,
  showAutoDuckingCurve = false,
  narrationIntervals = [],
}: WaveformClipCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [waveRev, setWaveRev] = useState(0);

  useEffect(() => {
    if (!audioUrl || typeof window === 'undefined') return;
    const onReady = (ev: Event) => {
      const detail = (ev as CustomEvent<{ url?: string }>).detail;
      if (detail?.url === audioUrl) {
        setWaveRev((r) => r + 1);
      }
    };
    window.addEventListener('vt:waveform-ready', onReady);
    return () => window.removeEventListener('vt:waveform-ready', onReady);
  }, [audioUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const safeW = Math.max(24, Math.min(4096, Math.round(widthPx)));
    const safeH = Math.max(18, Math.round(heightPx));
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;

    canvas.width = Math.round(safeW * dpr);
    canvas.height = Math.round(safeH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, safeW, safeH);

    const resolvedPeaks =
      (peaks && peaks.length > 0 ? peaks : null) ||
      (audioUrl ? getCachedWaveform(audioUrl) : null) ||
      buildPlaceholderWaveform(clipId, Math.max(20, Math.min(180, Math.floor(safeW / 3))));

    const barWidth = 2;
    const gap = 1;
    const stride = barWidth + gap;
    const barCount = Math.max(4, Math.floor(safeW / stride));
    const midY = safeH / 2;

    ctx.fillStyle = barColor;
    for (let i = 0; i < barCount; i++) {
      const ratio = i / Math.max(1, barCount - 1);
      const peakIdx = Math.min(
        resolvedPeaks.length - 1,
        Math.floor(ratio * resolvedPeaks.length)
      );
      const amp = Math.max(0.08, Math.min(1, resolvedPeaks[peakIdx] ?? 0.2));
      const barH = Math.max(2, amp * (safeH - 6));
      const x = i * stride;
      ctx.fillRect(x, midY - barH / 2, barWidth, barH);
    }

    // Rampas de Fade-In / Fade-Out
    const safeDur = Math.max(0.05, clipDurationSec);
    if (fadeInSec > 0) {
      const fadeW = Math.min(safeW * 0.5, (fadeInSec / safeDur) * safeW);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(fadeW, 0);
      ctx.lineTo(0, safeH);
      ctx.closePath();
      ctx.fill();
    }
    if (fadeOutSec > 0) {
      const fadeW = Math.min(safeW * 0.5, (fadeOutSec / safeDur) * safeW);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.moveTo(safeW, 0);
      ctx.lineTo(safeW - fadeW, 0);
      ctx.lineTo(safeW, safeH);
      ctx.closePath();
      ctx.fill();
    }

    // Curva visual de Auto-Ducking (-20 LUFS durante fala) em trilhas BGM
    if (showAutoDuckingCurve && narrationIntervals.length > 0) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const topY = 4;
      const duckY = safeH - 6;
      const steps = Math.max(16, Math.min(240, Math.floor(safeW / 4)));
      for (let i = 0; i <= steps; i++) {
        const px = (i / steps) * safeW;
        const absSec = clipStartSec + (i / steps) * safeDur;
        const isDucked = narrationIntervals.some(
          (iv) => absSec >= iv.startSec - 0.12 && absSec <= iv.endSec + 0.18
        );
        const y = isDucked ? duckY : topY;
        if (i === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
    }
  }, [
    clipId,
    audioUrl,
    peaks,
    widthPx,
    heightPx,
    barColor,
    clipStartSec,
    clipDurationSec,
    fadeInSec,
    fadeOutSec,
    showAutoDuckingCurve,
    narrationIntervals,
    waveRev,
  ]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${Math.max(24, Math.round(widthPx))}px`, height: `${heightPx}px` }}
      className="block pointer-events-none select-none opacity-85"
    />
  );
}
