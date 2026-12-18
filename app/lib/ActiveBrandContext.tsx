'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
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
  brandLogoUrl: string | null;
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
  const [brandThemeEnabled, setBrandThemeEnabled] = useState<boolean>(true);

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

  const brandLogoUrl = useMemo(() => resolveBrandLogoUrl(activeBrand), [activeBrand]);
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

  // Injeta variáveis CSS globais da marca ativa no documento (útil para badges e componentes adaptativos)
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
      brandPalette,
      brandThemeEnabled,
      selectBrand,
      effectiveBrandPalette,
    ]
  );

  return <ActiveBrandContext.Provider value={value}>{children}</ActiveBrandContext.Provider>;
}

export function useActiveBrand() {
  return useContext(ActiveBrandContext);
}
