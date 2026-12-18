'use client';

import { useEffect } from 'react';
import type { VisualStyleRecord } from '@/lib/visual-styles';

const loadedFontUrls = new Set<string>();

/**
 * Carrega dinamicamente a Google Font real do Tema & Estilo Visual ativo
 * (ex.: Bangers, Press Start 2P, Patrick Hand, Fraunces, Fredoka, JetBrains Mono)
 * diretamente no <head> com deduplicação, garantindo que SVGs 2D, Textos Animados e Cards
 * exibam a tipografia autêntica do estilo escolhido.
 */
export function useStyleGoogleFont(style?: Pick<VisualStyleRecord, 'googleFontsUrl'> | null) {
  const url = style?.googleFontsUrl?.trim() || '';

  useEffect(() => {
    if (!url || typeof document === 'undefined') return;
    if (loadedFontUrls.has(url)) return;

    const existing = document.querySelector(`link[data-vt-style-font="${CSS.escape(url)}"]`);
    if (existing) {
      loadedFontUrls.add(url);
      return;
    }

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.setAttribute('data-vt-style-font', url);
    document.head.appendChild(link);
    loadedFontUrls.add(url);
  }, [url]);
}
