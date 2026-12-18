'use client';

import React from 'react';
import { CAPTION_THEMES, type CaptionThemeId } from '@/lib/animated-text';

interface CaptionThemePickerProps {
  value: CaptionThemeId;
  onChange: (themeId: CaptionThemeId) => void;
}

export function CaptionThemePicker({ value, onChange }: CaptionThemePickerProps) {
  const themes = Object.values(CAPTION_THEMES);

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
        Tema da Legenda
      </label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {themes.map((theme) => {
          const active = value === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onChange(theme.id)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-zinc-200 bg-zinc-800/90 ring-1 ring-zinc-300'
                  : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
              }`}
            >
              <div className="text-xs font-bold text-zinc-100">{theme.name}</div>
              <div className="mt-1 line-clamp-2 text-[11px] text-zinc-400">
                {theme.description}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
