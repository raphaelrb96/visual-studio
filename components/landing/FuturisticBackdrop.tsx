'use client';

import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  isGold: boolean;
  alpha: number;
}

/**
 * Fundo Futurista Full-Screen 60fps:
 * - Canvas com partículas douradas e prateadas conectadas e reativas ao cursor
 * - 3 orbes aurorais em movimento contínuo (Dourado Champanhe + Prata + Obsidiana)
 * - Grade perspectiva 3D sutil no horizonte
 */
export function FuturisticBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = width < 768 ? 26 : 52;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1.1 + (i % 3) * 0.6,
      isGold: i % 3 !== 0,
      alpha: 0.25 + Math.random() * 0.45,
    }));

    const mouse = { x: -9999, y: -9999 };
    const onMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onMouseLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        // Conexão suave com o cursor
        const mdx = p.x - mouse.x;
        const mdy = p.y - mouse.y;
        const mDist = Math.hypot(mdx, mdy);
        if (mDist < 170) {
          const a = (1 - mDist / 170) * 0.28;
          ctx.strokeStyle = `rgba(212, 175, 55, ${a.toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }

        // Conexões entre partículas próximas
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dist = Math.hypot(p.x - q.x, p.y - q.y);
          if (dist < 130) {
            const a = (1 - dist / 130) * 0.11;
            ctx.strokeStyle = p.isGold
              ? `rgba(229, 190, 69, ${a.toFixed(3)})`
              : `rgba(212, 212, 216, ${a.toFixed(3)})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        // Ponto da partícula
        ctx.fillStyle = p.isGold
          ? `rgba(244, 225, 163, ${p.alpha.toFixed(2)})`
          : `rgba(212, 212, 216, ${(p.alpha * 0.75).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {/* Orbes Aurorais em Movimento */}
      <div
        className="animate-aurora absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(212,175,55,0.18) 0%, rgba(184,142,35,0.06) 45%, transparent 72%)',
        }}
      />
      <div
        className="animate-aurora-slow absolute top-[35%] -left-44 w-[520px] h-[520px] rounded-full blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(228,228,231,0.09) 0%, transparent 70%)',
        }}
      />
      <div
        className="animate-aurora absolute bottom-[-160px] -right-32 w-[620px] h-[520px] rounded-full blur-[150px]"
        style={{
          background:
            'radial-gradient(circle, rgba(212,175,55,0.12) 0%, rgba(161,161,170,0.04) 50%, transparent 72%)',
        }}
      />

      {/* Grade técnica sutil */}
      <div
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.028) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.028) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 25%, #000 55%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 75% at 50% 25%, #000 55%, transparent 100%)',
        }}
      />

      {/* Canvas interativo de partículas 60fps */}
      <canvas ref={canvasRef} className="absolute inset-0 opacity-85" />
    </div>
  );
}
