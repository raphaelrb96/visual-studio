'use client';

import React from 'react';
import { CAPTION_THEMES, type CaptionThemeId } from '@/lib/animated-text';

interface CaptionThemePickerProps {
  value: CaptionThemeId;
  onChange: (themeId: CaptionThemeId) => void;
  brandAccentHex?: string;
}

const THEME_PREVIEW_STYLES: Record<
  CaptionThemeId,
  {
    bg: string;
    containerStyle: React.CSSProperties;
    baseWordStyle: React.CSSProperties;
    activeWordStyle: (accent: string) => React.CSSProperties;
    sampleWords: [string, string, string];
  }
> = {
  'hormozi-pop': {
    bg: 'radial-gradient(circle at 50% 35%, #27272a 0%, #09090b 80%)',
    containerStyle: { fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.02em' },
    baseWordStyle: { color: '#ffffff', textShadow: '0 2px 0 #000, 0 0 8px rgba(0,0,0,0.9)' },
    activeWordStyle: (accent) => ({
      color: accent,
      transform: 'scale(1.12)',
      textShadow: '0 2px 0 #000, 0 0 12px rgba(212,175,55,0.55)',
    }),
    sampleWords: ['ESCALA', 'REAL', 'AGORA'],
  },
  'vox-editorial': {
    bg: 'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
    containerStyle: { fontWeight: 800, letterSpacing: '-0.01em' },
    baseWordStyle: { color: '#f4f4f5' },
    activeWordStyle: (accent) => ({
      color: '#09090b',
      backgroundColor: accent,
      padding: '1px 6px',
      borderRadius: '4px',
    }),
    sampleWords: ['O segredo', 'visual', 'aqui'],
  },
  'neon-outline': {
    bg: 'radial-gradient(circle at 50% 50%, #1e1b4b 0%, #050508 85%)',
    containerStyle: { fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.04em' },
    baseWordStyle: { color: 'transparent', WebkitTextStroke: '1px rgba(255,255,255,0.85)' },
    activeWordStyle: (accent) => ({
      color: accent,
      textShadow: `0 0 10px ${accent}, 0 0 22px ${accent}`,
    }),
    sampleWords: ['RITMO', 'TURBO', 'PRO'],
  },
  'glass-minimal': {
    bg: 'linear-gradient(135deg, #27272a 0%, #09090b 100%)',
    containerStyle: {
      fontWeight: 600,
      backgroundColor: 'rgba(255,255,255,0.1)',
      border: '1px solid rgba(255,255,255,0.18)',
      borderRadius: '999px',
      padding: '3px 10px',
    },
    baseWordStyle: { color: '#e4e4e7' },
    activeWordStyle: (accent) => ({ color: accent, fontWeight: 800 }),
    sampleWords: ['Design', 'limpo', 'fluido'],
  },
  'kinetic-stamp': {
    bg: 'linear-gradient(135deg, #1c1917 0%, #09090b 100%)',
    containerStyle: { fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.02em' },
    baseWordStyle: {
      color: '#ffffff',
      backgroundColor: '#18181b',
      border: '1px solid #3f3f46',
      padding: '1px 5px',
      borderRadius: '3px',
    },
    activeWordStyle: (accent) => ({
      color: '#000',
      backgroundColor: accent,
      padding: '1px 6px',
      borderRadius: '3px',
      transform: 'rotate(-2deg)',
    }),
    sampleWords: ['IMPACTO', 'DIRETO', '100%'],
  },
  'mono-terminal': {
    bg: 'linear-gradient(180deg, #052e16 0%, #050505 90%)',
    containerStyle: { fontFamily: 'monospace', fontWeight: 700, fontSize: '10px' },
    baseWordStyle: { color: '#a1a1aa' },
    activeWordStyle: () => ({ color: '#34d399', textShadow: '0 0 8px rgba(52,211,153,0.6)' }),
    sampleWords: ['> run', 'video', '--hd'],
  },
  'cinema-subtitle': {
    bg: 'linear-gradient(180deg, #18181b 0%, #000000 100%)',
    containerStyle: { fontWeight: 500, letterSpacing: '0.03em' },
    baseWordStyle: { color: '#e4e4e7', textShadow: '0 1px 4px rgba(0,0,0,0.95)' },
    activeWordStyle: () => ({ color: '#ffffff', fontWeight: 700 }),
    sampleWords: ['Uma história', 'real', 'hoje.'],
  },
  'comic-burst': {
    bg: 'radial-gradient(circle at 50% 50%, #3b0764 0%, #09090b 85%)',
    containerStyle: { fontWeight: 900, textTransform: 'uppercase', fontStyle: 'italic' },
    baseWordStyle: { color: '#ffffff', textShadow: '2px 2px 0 #000' },
    activeWordStyle: (accent) => ({
      color: accent,
      textShadow: '2px 2px 0 #000',
      transform: 'scale(1.1) rotate(-3deg)',
    }),
    sampleWords: ['POW!', 'CENA', 'VIVA'],
  },
  'editorial-serif': {
    bg: 'linear-gradient(135deg, #292524 0%, #0c0a09 100%)',
    containerStyle: { fontFamily: 'Georgia, serif', fontWeight: 600, fontStyle: 'italic' },
    baseWordStyle: { color: '#e7e5e4' },
    activeWordStyle: (accent) => ({ color: accent, textDecoration: 'underline' }),
    sampleWords: ['Estilo', 'editorial', 'fino'],
  },
  'minimal-bar': {
    bg: 'linear-gradient(180deg, #18181b 0%, #09090b 100%)',
    containerStyle: {
      fontWeight: 700,
      borderLeft: '3px solid #D4AF37',
      paddingLeft: '7px',
    },
    baseWordStyle: { color: '#d4d4d8' },
    activeWordStyle: (accent) => ({ color: accent }),
    sampleWords: ['Foco', 'total', 'aqui'],
  },
  'forensic-tag': {
    bg: 'linear-gradient(135deg, #172554 0%, #050508 100%)',
    containerStyle: {
      fontFamily: 'monospace',
      fontWeight: 700,
      textTransform: 'uppercase',
      fontSize: '9.5px',
      border: '1px solid rgba(255,255,255,0.2)',
      padding: '2px 6px',
    },
    baseWordStyle: { color: '#cbd5e1' },
    activeWordStyle: (accent) => ({ color: accent }),
    sampleWords: ['[REC]', 'DADO', '#01'],
  },
  'letterpress-margin': {
    bg: 'linear-gradient(135deg, #1c1917 0%, #09090b 100%)',
    containerStyle: { fontFamily: 'Georgia, serif', letterSpacing: '0.06em', textTransform: 'uppercase', fontSize: '9.5px' },
    baseWordStyle: { color: '#d6d3d1' },
    activeWordStyle: (accent) => ({ color: accent, fontWeight: 800 }),
    sampleWords: ['CAP.', 'DOIS', 'FIM'],
  },
  'swiss-grid-type': {
    bg: 'linear-gradient(135deg, #27272a 0%, #09090b 100%)',
    containerStyle: { fontWeight: 900, letterSpacing: '-0.04em', textTransform: 'uppercase' },
    baseWordStyle: { color: '#f4f4f5' },
    activeWordStyle: (accent) => ({ color: accent }),
    sampleWords: ['GRID', '01', 'PRO'],
  },
  'handwritten-board': {
    bg: 'linear-gradient(135deg, #1e293b 0%, #09090b 100%)',
    containerStyle: { fontFamily: 'cursive', fontWeight: 700 },
    baseWordStyle: { color: '#f8fafc' },
    activeWordStyle: (accent) => ({ color: accent, textDecoration: 'underline wavy' }),
    sampleWords: ['Ideia', 'no', 'quadro'],
  },
};

export function CaptionThemePicker({
  value,
  onChange,
  brandAccentHex = '#D4AF37',
}: CaptionThemePickerProps) {
  const themes = Object.values(CAPTION_THEMES);
  const accent = /^#/.test(brandAccentHex) ? brandAccentHex : '#D4AF37';
  const activeTheme = CAPTION_THEMES[value] || themes[0];
  const activePreview = THEME_PREVIEW_STYLES[activeTheme.id] || THEME_PREVIEW_STYLES['hormozi-pop'];

  return (
    <div className="space-y-3">
      {/* Prévia Ampliada Realista do Tema Selecionado */}
      <div
        className="relative rounded-2xl border border-zinc-800 overflow-hidden px-4 py-6 flex flex-col items-center justify-center gap-2"
        style={{ background: activePreview.bg }}
      >
        <span className="absolute top-2.5 left-3 px-2 py-0.5 rounded-md bg-black/60 border border-white/10 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
          Prévia Fiel · {activeTheme.name}
        </span>
        <div
          className="inline-flex items-center gap-1.5 text-sm sm:text-base mt-3"
          style={activePreview.containerStyle}
        >
          <span style={activePreview.baseWordStyle}>{activePreview.sampleWords[0]}</span>
          <span className="inline-block transition-transform" style={activePreview.activeWordStyle(accent)}>
            {activePreview.sampleWords[1]}
          </span>
          <span style={activePreview.baseWordStyle}>{activePreview.sampleWords[2]}</span>
        </div>
        <p className="text-[10px] text-zinc-400 text-center max-w-md">{activeTheme.description}</p>
      </div>

      {/* Grade de Temas com Mini-Prévia Visual Real */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {themes.map((theme) => {
          const active = value === theme.id;
          const prev = THEME_PREVIEW_STYLES[theme.id] || THEME_PREVIEW_STYLES['hormozi-pop'];
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onChange(theme.id)}
              className={`rounded-xl border overflow-hidden text-left transition ${
                active
                  ? 'border-gold-400 bg-zinc-900 ring-1 ring-gold-400/50 shadow-lg shadow-gold-500/10'
                  : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
              }`}
            >
              <div
                className="h-14 px-2 flex items-center justify-center border-b border-zinc-800/80"
                style={{ background: prev.bg }}
              >
                <div
                  className="inline-flex items-center gap-1 text-[10.5px] leading-none"
                  style={prev.containerStyle}
                >
                  <span style={prev.baseWordStyle}>{prev.sampleWords[0]}</span>
                  <span style={prev.activeWordStyle(accent)}>{prev.sampleWords[1]}</span>
                </div>
              </div>
              <div className="p-2.5">
                <div className="text-[11px] font-extrabold text-zinc-100 truncate">{theme.name}</div>
                <div className="mt-0.5 line-clamp-1 text-[10px] text-zinc-400">
                  {theme.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
