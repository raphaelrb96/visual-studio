'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  resolveBrandLogoAsync,
  resolveBrandLogoUrl,
  resolveBrandPalette,
  subscribeUserBrands,
  type ResolvedBrandPalette,
  type UserBrandKit,
} from '@/lib/brands-db';
import { loadUiPreferences, saveUiPreferences } from '@/lib/job-queue-db';

interface ActiveBrandContextValue {
  brands: UserBrandKit[];
  activeBrand: UserBrandKit | null;
  activeBrandId: string | undefined;
  /** URL HTTPS real resolvida (inclui assets/logo/* da subcoleção + conversão gs:// via getDownloadURL) */
  brandLogoUrl: string | null;
  /** Mapa brandId -> URL HTTPS oficial da logomarca para exibir no dropdown e listas */
  brandLogosMap: Record<string, string | null>;
  brandPalette: ResolvedBrandPalette;
  brandThemeEnabled: boolean;
  setBrandThemeEnabled: (enabled: boolean) => void;
  selectBrand: (brandId: string) => void;
  /** Retorna a paleta da marca somente se ativa e habilitada; caso contrário retorna null (usa fallback neutro prata/cinza) */
  effectiveBrandPalette: { primary: string; accent: string; secondary: string; surface: string; text: string } | null;
}

const DEFAULT_PALETTE = resolveBrandPalette(null);

const ActiveBrandContext = createContext<ActiveBrandContextValue>({
  brands: [],
  activeBrand: null,
  activeBrandId: undefined,
  brandLogoUrl: null,
  brandLogosMap: {},
  brandPalette: DEFAULT_PALETTE,
  brandThemeEnabled: true,
  setBrandThemeEnabled: () => {},
  selectBrand: () => {},
  effectiveBrandPalette: null,
});

export function ActiveBrandProvider({
  uid,
  children,
}: {
  uid?: string;
  children: React.ReactNode;
}) {
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [activeBrandId, setActiveBrandId] = useState<string | undefined>(undefined);
  // Regra v11.0: paleta da marca ativa SEMPRE habilitada por padrão (switch ocultado na UI)
  const brandThemeEnabled = true;
  const setBrandThemeEnabled = useCallback((_enabled: boolean) => {
    // Mantido por compatibilidade de tipo; na v11.0 a paleta da marca ativa permanece sempre ativa
  }, []);
  const [brandLogosMap, setBrandLogosMap] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!uid) return;
    let mounted = true;

    loadUiPreferences(uid)
      .then((prefs) => {
        if (mounted && prefs.activeBrandId) {
          setActiveBrandId(prefs.activeBrandId);
        }
      })
      .catch(() => {});

    const unsub = subscribeUserBrands(uid, (list) => {
      if (!mounted) return;
      setBrands(list);
      setActiveBrandId((prev) => {
        if (prev && list.some((b) => b.id === prev)) return prev;
        return list[0]?.id;
      });
    });

    const onBrandEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ brandId?: string }>).detail;
      if (detail?.brandId) setActiveBrandId(detail.brandId);
    };
    window.addEventListener('vt:brand-changed', onBrandEvent);

    return () => {
      mounted = false;
      unsub();
      window.removeEventListener('vt:brand-changed', onBrandEvent);
    };
  }, [uid]);

  // Resolve automaticamente as URLs HTTPS reais das logomarcas de TODAS as marcas (incluindo subcoleção assets/logo/* + gs://)
  useEffect(() => {
    if (!uid || brands.length === 0) return;
    let cancelled = false;

    Promise.all(
      brands.map(async (b) => {
        const url = await resolveBrandLogoAsync(uid, b);
        return [b.id, url] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, string | null> = {};
      for (const [id, url] of entries) {
        next[id] = url;
      }
      setBrandLogosMap(next);
    });

    return () => {
      cancelled = true;
    };
  }, [uid, brands]);

  const selectBrand = useCallback(
    (brandId: string) => {
      setActiveBrandId(brandId);
      if (uid) {
        saveUiPreferences(uid, { activeBrandId: brandId });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('vt:brand-changed', { detail: { brandId } }));
      }
    },
    [uid]
  );

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === activeBrandId) || brands[0] || null,
    [brands, activeBrandId]
  );

  const brandLogoUrl = useMemo(() => {
    if (!activeBrand) return null;
    if (activeBrand.id in brandLogosMap) {
      return brandLogosMap[activeBrand.id] || resolveBrandLogoUrl(activeBrand);
    }
    return resolveBrandLogoUrl(activeBrand);
  }, [activeBrand, brandLogosMap]);

  const brandPalette = useMemo(() => resolveBrandPalette(activeBrand), [activeBrand]);

  const effectiveBrandPalette = useMemo(() => {
    if (!activeBrand || !brandThemeEnabled) return null;
    return {
      primary: brandPalette.primary,
      accent: brandPalette.accent,
      secondary: brandPalette.secondary,
      surface: brandPalette.surface,
      text: brandPalette.text,
    };
  }, [activeBrand, brandThemeEnabled, brandPalette]);

  // Injeta variáveis CSS globais da marca ativa no documento
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (effectiveBrandPalette) {
      root.style.setProperty('--vt-brand-primary', effectiveBrandPalette.primary);
      root.style.setProperty('--vt-brand-accent', effectiveBrandPalette.accent);
      root.style.setProperty('--vt-brand-secondary', effectiveBrandPalette.secondary);
    } else {
      root.style.setProperty('--vt-brand-primary', '#D4D4D8');
      root.style.setProperty('--vt-brand-accent', '#E4E4E7');
      root.style.setProperty('--vt-brand-secondary', '#52525B');
    }
  }, [effectiveBrandPalette]);

  const value = useMemo<ActiveBrandContextValue>(
    () => ({
      brands,
      activeBrand,
      activeBrandId: activeBrand?.id,
      brandLogoUrl,
      brandLogosMap,
      brandPalette,
      brandThemeEnabled,
      setBrandThemeEnabled,
      selectBrand,
      effectiveBrandPalette,
    }),
    [
      brands,
      activeBrand,
      brandLogoUrl,
      brandLogosMap,
      brandPalette,
      brandThemeEnabled,
      setBrandThemeEnabled,
      selectBrand,
      effectiveBrandPalette,
    ]
  );

  return <ActiveBrandContext.Provider value={value}>{children}</ActiveBrandContext.Provider>;
}

export function useActiveBrand() {
  return useContext(ActiveBrandContext);
}
