'use client';

import React, { useMemo, useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Check,
  ChevronDown,
  Clapperboard,
  Clock,
  Flame,
  Image as ImageIcon,
  Layers,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Volume2,
  Wand2,
  X,
  Maximize2,
} from 'lucide-react';
import type { UserBrandKit } from '@/lib/brands-db';
import type { VideoModelRecord } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import type { VisualEffectRecord } from '@/app/api/studio/effects/route';
import type { JobManifestAsset } from '@/types/job-queue';
import EffectStageFrame, {
  type StageBrandPalette,
  type StageSkinStyle,
} from '@/components/effects/EffectStageFrame';

/* ──────────────────────────────────────────────────────────────────────────
 * Helper: Resolve Real Brand Logo URL
 * ────────────────────────────────────────────────────────────────────────── */
export function resolveBrandLogoUrl(
  brand: UserBrandKit | null,
  manifestAssets?: JobManifestAsset[]
): string | null {
  if (!brand) return null;
  const raw = brand as unknown as Record<string, unknown>;
  const directCandidates = [raw.logoUrl, raw.logo_url, raw.logo, raw.avatarUrl];
  for (const c of directCandidates) {
    if (typeof c === 'string' && /^https?:\/\//i.test(c.trim())) {
      return c.trim();
    }
  }

  const isLogoLike = (name?: string, group?: string, usage?: string) =>
    /logo|marca|identidade|brand|icon|simbolo/i.test(`${name || ''} ${group || ''} ${usage || ''}`);

  const ess = brand.essentialAssets || [];
  const essLogo = ess.find(
    (a) => a.url && /^https?:\/\//i.test(a.url) && isLogoLike(a.filename, a.groupLabel, a.usageDescription)
  );
  if (essLogo?.url) return essLogo.url;

  const fav = brand.favoriteAssets || [];
  const favLogo = fav.find(
    (a) => a.url && /^https?:\/\//i.test(a.url) && isLogoLike(a.filename, a.groupLabel, a.usageDescription)
  );
  if (favLogo?.url) return favLogo.url;

  if (Array.isArray(manifestAssets)) {
    const manLogo = manifestAssets.find(
      (a) =>
        a.storageUrl &&
        /^https?:\/\//i.test(a.storageUrl) &&
        isLogoLike(a.name, a.localPath)
    );
    if (manLogo?.storageUrl) return manLogo.storageUrl;
  }

  const firstEssImg = ess.find((a) => a.fileType === 'image' && a.url && /^https?:\/\//i.test(a.url));
  if (firstEssImg?.url) return firstEssImg.url;

  return null;
}

function BrandLogoAvatar({
  brand,
  manifestAssets,
  size = 'md',
}: {
  brand: UserBrandKit | null;
  manifestAssets?: JobManifestAsset[];
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoUrl = useMemo(
    () => resolveBrandLogoUrl(brand, manifestAssets),
    [brand, manifestAssets]
  );

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl, brand?.id]);

  const primaryHex =
    (Array.isArray(brand?.colors?.brand) ? brand?.colors?.brand[0]?.hex : undefined) ||
    brand?.accentColor ||
    '#D4AF37';

  const dims =
    size === 'lg'
      ? 'w-11 h-11 rounded-xl text-sm'
      : size === 'sm'
        ? 'w-8 h-8 rounded-lg text-[11px]'
        : 'w-10 h-10 rounded-xl text-xs';

  if (logoUrl && !imgFailed) {
    return (
      <div
        className={`${dims} shrink-0 border border-white/15 bg-zinc-950 flex items-center justify-center overflow-hidden p-1 shadow-inner`}
      >
        <img
          src={logoUrl}
          alt={brand?.name || 'Logo da marca'}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 border border-white/15 flex items-center justify-center font-black text-white shadow-inner`}
      style={{
        background: brand
          ? `linear-gradient(135deg, ${primaryHex}, #111113)`
          : '#18181b',
      }}
    >
      {brand ? brand.name.slice(0, 2).toUpperCase() : <Building2 className="w-4 h-4 text-zinc-400" />}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 1. Rich Brand Selector (Embedded inside Resumo do Manifesto v5.0)
 * ────────────────────────────────────────────────────────────────────────── */
interface BrandRichSelectorProps {
  brands: UserBrandKit[];
  selectedBrandId: string;
  onSelectBrand: (brandId: string) => void;
  manifestAssets?: JobManifestAsset[];
}

export function BrandRichSelector({
  brands,
  selectedBrandId,
  onSelectBrand,
  manifestAssets,
}: BrandRichSelectorProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const essentialCount = activeBrand?.essentialAssets?.length || 0;
  const favCount = activeBrand?.favoriteAssets?.length || 0;
  const brandSwatches = (Array.isArray(activeBrand?.colors?.brand) ? activeBrand.colors.brand : [])
    .slice(0, 3)
    .map((c) => c.hex);

  return (
    <div ref={wrapRef} className="relative w-full">
      <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block mb-1.5">
        Marca Ativa (Brand Lock)
      </label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full group flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
          activeBrand
            ? 'bg-zinc-950 border-gold-500/45 hover:border-gold-400 shadow-[0_0_20px_rgba(212,175,55,0.08)]'
            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
        }`}
      >
        <BrandLogoAvatar brand={activeBrand} manifestAssets={manifestAssets} size="md" />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold text-white truncate">
              {activeBrand ? activeBrand.name : 'Selecionar Marca'}
            </span>
            {activeBrand && essentialCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-black text-emerald-300 shrink-0">
                {essentialCount} ESS
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            {brandSwatches.length > 0 && (
              <div className="flex items-center gap-0.5 shrink-0">
                {brandSwatches.map((hex, idx) => (
                  <span
                    key={`${hex}-${idx}`}
                    className="w-2.5 h-2.5 rounded-full border border-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
            <p className="text-[10px] text-zinc-400 truncate">
              {activeBrand
                ? `${activeBrand.segment || 'Brand Kit'} • ${favCount} fav`
                : 'Logomarca, paleta e mídias essenciais'}
            </p>
          </div>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-gold-400' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-[#0c0c0e] border border-zinc-800 shadow-2xl shadow-black/90 z-50 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Suas Marcas ({brands.length})
            </span>
            {selectedBrandId && (
              <button
                type="button"
                onClick={() => {
                  onSelectBrand('');
                  setOpen(false);
                }}
                className="text-[10px] font-bold text-zinc-500 hover:text-zinc-200"
              >
                Remover
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto p-2 space-y-1">
            {brands.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-6">
                Nenhuma marca cadastrada ainda.
              </p>
            ) : (
              brands.map((b) => {
                const isSelected = b.id === selectedBrandId;
                const ess = b.essentialAssets?.length || 0;
                const fav = b.favoriteAssets?.length || 0;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSelectBrand(b.id);
                      setOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center gap-3 transition-all ${
                      isSelected
                        ? 'bg-gold-500/15 border-gold-400/60 text-white'
                        : 'bg-zinc-950/60 border-transparent hover:border-zinc-800 hover:bg-zinc-900/70 text-zinc-200'
                    }`}
                  >
                    <BrandLogoAvatar brand={b} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-white truncate">{b.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-gold-400 shrink-0" />}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-zinc-400">
                        <span className="truncate">{b.segment || 'Marca'}</span>
                        {ess > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-300 font-bold shrink-0">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            {ess}
                          </span>
                        )}
                        {fav > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-gold-300 font-bold shrink-0">
                            <Star className="w-2.5 h-2.5" />
                            {fav}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 2. Immersive Modal Shell (Portal to document.body, fixed inset-0 !m-0)
 * ────────────────────────────────────────────────────────────────────────── */
function ImmersivePickerModal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  headerRight,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 !m-0 z-[100] bg-black/85 backdrop-blur-xl flex flex-col">
      {/* Top Bar */}
      <div className="px-6 py-4 border-b border-zinc-800/90 bg-[#08080a]/95 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/35 flex items-center justify-center text-gold-400 shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-white tracking-tight truncate">
              {title}
            </h2>
            <p className="text-xs text-zinc-400 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {headerRight}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-gold-500 hover:brightness-110 text-black text-xs font-black flex items-center gap-1.5 transition-all"
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
            <span>Concluir</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Gallery Body */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-[1440px] mx-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 3. Visual Model Picker Modal (Live EffectStageFrame Preview per Model)
 * ────────────────────────────────────────────────────────────────────────── */
export function VideoModelPickerModal({
  open,
  onClose,
  models,
  styles,
  effects,
  selectedModelId,
  brandPalette,
  onSelectModel,
}: {
  open: boolean;
  onClose: () => void;
  models: VideoModelRecord[];
  styles: VisualStyleRecord[];
  effects: VisualEffectRecord[];
  selectedModelId: string;
  brandPalette: StageBrandPalette | null;
  onSelectModel: (model: VideoModelRecord | null) => void;
}) {
  const effectById = useMemo(() => new Map(effects.map((e) => [e.id, e])), [effects]);
  const styleById = useMemo(() => new Map(styles.map((s) => [s.id, s])), [styles]);

  return (
    <ImmersivePickerModal
      open={open}
      onClose={onClose}
      title="Galeria de Modelos de Vídeo"
      subtitle="Prévia visual animada em tempo real. Selecionar um modelo aplica automaticamente o Tema & Estilo e todos os Efeitos."
      icon={<Clapperboard className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {/* Opção Livre */}
        <button
          type="button"
          onClick={() => {
            onSelectModel(null);
            onClose();
          }}
          className={`group rounded-2xl border p-5 text-left transition-all flex flex-col justify-between min-h-[340px] ${
            !selectedModelId
              ? 'bg-gradient-to-br from-gold-500/20 via-zinc-950 to-zinc-950 border-gold-400 shadow-[0_0_28px_rgba(212,175,55,0.16)]'
              : 'bg-[#0b0b0e] border-zinc-800 hover:border-zinc-600'
          }`}
        >
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-gold-500/15 border border-gold-400/35 flex items-center justify-center text-gold-400">
              <Wand2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Livre (Sob Medida)</h3>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                Sem modelo fixo. A IA monta um modelo efêmero em tempo de execução combinando o Tema & Estilo e os Efeitos que você escolher.
              </p>
            </div>
          </div>
          <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-between">
            <span className="text-xs font-bold text-gold-300">Runtime v5.0</span>
            {!selectedModelId && (
              <span className="px-2.5 py-1 rounded-full bg-gold-500 text-black text-[10px] font-black">
                SELECIONADO
              </span>
            )}
          </div>
        </button>

        {models.map((model) => {
          const active = selectedModelId === model.id;
          const firstEffectId = model.scenes?.[0]?.effectId;
          const previewEffect = (firstEffectId && effectById.get(firstEffectId)) || effects[0];
          const modelStyle = styleById.get(model.defaultStyleId);
          const skinStyle: StageSkinStyle | null = modelStyle
            ? {
                id: modelStyle.id,
                googleFontsUrl: modelStyle.googleFontsUrl,
                cssSkinOverride: modelStyle.cssSkinOverride,
              }
            : null;
          const uniqueEffects = Array.from(new Set((model.scenes || []).map((s) => s.effectId)));

          return (
            <div
              key={model.id}
              onClick={() => {
                onSelectModel(model);
                onClose();
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  onSelectModel(model);
                  onClose();
                }
              }}
              className={`group cursor-pointer rounded-2xl border overflow-hidden transition-all flex flex-col ${
                active
                  ? 'bg-[#0e0d0a] border-gold-400 shadow-[0_0_28px_rgba(212,175,55,0.18)]'
                  : 'bg-[#0b0b0e] border-zinc-800 hover:border-zinc-600'
              }`}
            >
              {/* Live 9:16 Stage Preview */}
              <div className="relative h-56 bg-black flex items-center justify-center overflow-hidden border-b border-zinc-800/80">
                {previewEffect ? (
                  <div className="h-full aspect-[9/16] relative">
                    <EffectStageFrame
                      effectId={previewEffect.id}
                      name={previewEffect.name}
                      durationSec={previewEffect.durationSec || 5}
                      htmlTemplate={previewEffect.htmlTemplate}
                      cssTemplate={previewEffect.cssTemplate}
                      gsapTimeline={previewEffect.gsapTimeline}
                      activeStyle={skinStyle}
                      brandPalette={brandPalette}
                      mode="loop"
                      className="w-full h-full"
                    />
                  </div>
                ) : (
                  <Clapperboard className="w-8 h-8 text-zinc-700" />
                )}

                <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-mono font-bold text-white">
                  {model.totalDurationSec}s • {model.scenes.length} cenas
                </div>
                {active && (
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-gold-500 text-black text-[10px] font-black">
                    ATIVO
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-white leading-snug">{model.name}</h3>
                  <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                    {model.tagline || model.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-800/70">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-200">
                    {uniqueEffects.length} efeitos
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-gold-500/15 border border-gold-500/30 text-[10px] font-bold text-gold-300">
                    {model.defaultStyleId}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ImmersivePickerModal>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 4. Visual Style Picker Modal (Live EffectStageFrame Preview per Style)
 * ────────────────────────────────────────────────────────────────────────── */
export function VisualStylePickerModal({
  open,
  onClose,
  styles,
  sampleEffect,
  selectedStyleId,
  brandPalette,
  onSelectStyle,
}: {
  open: boolean;
  onClose: () => void;
  styles: VisualStyleRecord[];
  sampleEffect: VisualEffectRecord | null;
  selectedStyleId: string;
  brandPalette: StageBrandPalette | null;
  onSelectStyle: (styleId: string) => void;
}) {
  const [family, setFamily] = useState('Todos');
  const [query, setQuery] = useState('');

  const families = useMemo(() => {
    const s = new Set<string>();
    styles.forEach((st) => st.family && s.add(st.family));
    return ['Todos', ...Array.from(s)];
  }, [styles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return styles.filter((st) => {
      if (family !== 'Todos' && st.family !== family) return false;
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.id.toLowerCase().includes(q) ||
        (st.surfaceFx?.material || '').toLowerCase().includes(q)
      );
    });
  }, [styles, family, query]);

  return (
    <ImmersivePickerModal
      open={open}
      onClose={onClose}
      title="Galeria de Temas & Estilos Visuais"
      subtitle="Prévia visual real aplicada sobre palco 360×640 — Design System sem deformar os efeitos."
      icon={<Palette className="w-5 h-5" />}
      headerRight={
        <div className="relative w-56 hidden sm:block">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar estilo..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500"
          />
        </div>
      }
    >
      {/* Family Filters */}
      <div className="flex flex-wrap gap-2 mb-5">
        {families.map((fam) => (
          <button
            key={fam}
            type="button"
            onClick={() => setFamily(fam)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
              family === fam
                ? 'bg-gold-500/20 border-gold-400 text-white'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {fam}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {/* Automático */}
        <button
          type="button"
          onClick={() => {
            onSelectStyle('automatico');
            onClose();
          }}
          className={`rounded-2xl border p-5 text-left transition-all flex flex-col justify-between min-h-[300px] ${
            selectedStyleId === 'automatico'
              ? 'bg-gradient-to-br from-gold-500/20 via-zinc-950 to-zinc-950 border-gold-400 shadow-[0_0_24px_rgba(212,175,55,0.16)]'
              : 'bg-[#0b0b0e] border-zinc-800 hover:border-zinc-600'
          }`}
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-gold-500/15 border border-gold-400/35 flex items-center justify-center text-gold-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-base font-black text-white">Automático</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              A IA escolhe o Design System ideal combinando a paleta da marca e o tema da narrativa.
            </p>
          </div>
          {selectedStyleId === 'automatico' && (
            <span className="self-start px-2.5 py-1 rounded-full bg-gold-500 text-black text-[10px] font-black">
              ATIVO
            </span>
          )}
        </button>

        {filtered.map((st) => {
          const active = selectedStyleId === st.id;
          const swatches = [
            st.tokens?.canvasBg,
            st.tokens?.surfaceBg,
            st.tokens?.primary,
            st.tokens?.accent,
          ].filter(Boolean);

          return (
            <div
              key={st.id}
              onClick={() => {
                onSelectStyle(st.id);
                onClose();
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  onSelectStyle(st.id);
                  onClose();
                }
              }}
              className={`cursor-pointer rounded-2xl border overflow-hidden transition-all flex flex-col ${
                active
                  ? 'bg-[#0e0d0a] border-gold-400 shadow-[0_0_26px_rgba(212,175,55,0.18)]'
                  : 'bg-[#0b0b0e] border-zinc-800 hover:border-zinc-600'
              }`}
            >
              {/* Live Visual Preview */}
              <div
                className="relative h-52 flex items-center justify-center overflow-hidden border-b border-zinc-800/80"
                style={{ backgroundColor: st.tokens?.canvasBg || '#09090b' }}
              >
                {sampleEffect ? (
                  <div className="h-full aspect-[9/16] relative">
                    <EffectStageFrame
                      effectId={sampleEffect.id}
                      name={st.name}
                      durationSec={sampleEffect.durationSec || 5}
                      htmlTemplate={sampleEffect.htmlTemplate}
                      cssTemplate={sampleEffect.cssTemplate}
                      gsapTimeline={sampleEffect.gsapTimeline}
                      activeStyle={{
                        id: st.id,
                        googleFontsUrl: st.googleFontsUrl,
                        cssSkinOverride: st.cssSkinOverride,
                      }}
                      brandPalette={brandPalette}
                      mode="loop"
                      className="w-full h-full"
                    />
                  </div>
                ) : (
                  <div className="p-4 text-center">
                    <span className="text-sm font-black" style={{ color: st.tokens?.textPrimary || '#fff' }}>
                      {st.name}
                    </span>
                  </div>
                )}

                {active && (
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-gold-500 text-black text-[10px] font-black">
                    ATIVO
                  </div>
                )}
              </div>

              <div className="p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-black text-white truncate">{st.name}</h3>
                    <p className="text-[10px] text-zinc-400 truncate">
                      {st.family} • {st.surfaceFx?.material || 'Design System'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/70">
                  <div className="flex items-center gap-1">
                    {swatches.map((hex, i) => (
                      <span
                        key={`${st.id}-c-${i}`}
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 truncate">{st.id}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ImmersivePickerModal>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 5. Visual Effects Picker Modal (Live Animated Previews of 45 Effects)
 * ────────────────────────────────────────────────────────────────────────── */
export function VisualEffectsPickerModal({
  open,
  onClose,
  effects,
  selectedEffectIds,
  activeStyle,
  brandPalette,
  activeModel,
  onToggleEffect,
  onClearEffects,
  onRestoreModelEffects,
}: {
  open: boolean;
  onClose: () => void;
  effects: VisualEffectRecord[];
  selectedEffectIds: string[];
  activeStyle: VisualStyleRecord | null;
  brandPalette: StageBrandPalette | null;
  activeModel: VideoModelRecord | null;
  onToggleEffect: (effectId: string) => void;
  onClearEffects: () => void;
  onRestoreModelEffects: () => void;
}) {
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');

  const categories = useMemo(() => {
    const s = new Set<string>();
    effects.forEach((e) => e.category && s.add(e.category));
    return ['Todos', ...Array.from(s)];
  }, [effects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return effects.filter((e) => {
      if (category !== 'Todos' && e.category !== category) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        (e.description || '').toLowerCase().includes(q)
      );
    });
  }, [effects, category, search]);

  const selectedSet = useMemo(() => new Set(selectedEffectIds), [selectedEffectIds]);
  const skinStyle: StageSkinStyle | null = activeStyle
    ? {
        id: activeStyle.id,
        googleFontsUrl: activeStyle.googleFontsUrl,
        cssSkinOverride: activeStyle.cssSkinOverride,
      }
    : null;

  return (
    <ImmersivePickerModal
      open={open}
      onClose={onClose}
      title={`Galeria de Efeitos Visuais (${selectedEffectIds.length} selecionado(s))`}
      subtitle="Prévias animadas reais em palco 360×640 vestidas com o Tema & Estilo e a paleta da sua marca."
      icon={<Layers className="w-5 h-5" />}
      headerRight={
        <div className="flex items-center gap-2">
          {activeModel && (
            <button
              type="button"
              onClick={onRestoreModelEffects}
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/35 text-xs font-bold text-gold-300 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Restaurar do Modelo</span>
            </button>
          )}
          {selectedEffectIds.length > 0 && (
            <button
              type="button"
              onClick={onClearEffects}
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-300"
            >
              Limpar
            </button>
          )}
          <div className="relative w-48 hidden md:block">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar efeito..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500"
            />
          </div>
        </div>
      }
    >
      {/* Category Filters */}
      <div className="flex flex-wrap gap-2 mb-5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
              category === cat
                ? 'bg-gold-500/20 border-gold-400 text-white'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filtered.map((ef) => {
          const active = selectedSet.has(ef.id);
          const orderIdx = active ? selectedEffectIds.indexOf(ef.id) + 1 : 0;
          const sfxCount = ef.audio?.sfxCues?.length || 1;

          return (
            <div
              key={ef.id}
              onClick={() => onToggleEffect(ef.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onToggleEffect(ef.id);
              }}
              className={`cursor-pointer rounded-2xl border overflow-hidden transition-all flex flex-col ${
                active
                  ? 'bg-[#0e0d0a] border-gold-400 shadow-[0_0_24px_rgba(212,175,55,0.18)]'
                  : 'bg-[#0b0b0e] border-zinc-800 hover:border-zinc-600'
              }`}
            >
              {/* Live Animated Stage Preview */}
              <div className="relative h-56 bg-black flex items-center justify-center overflow-hidden border-b border-zinc-800/80">
                <div className="h-full aspect-[9/16] relative">
                  <EffectStageFrame
                    effectId={ef.id}
                    name={ef.name}
                    durationSec={ef.durationSec || 5}
                    htmlTemplate={ef.htmlTemplate}
                    cssTemplate={ef.cssTemplate}
                    gsapTimeline={ef.gsapTimeline}
                    activeStyle={skinStyle}
                    brandPalette={brandPalette}
                    mode="loop"
                    className="w-full h-full"
                  />
                </div>

                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-200">
                  {ef.category}
                </span>

                {active && (
                  <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-gold-500 text-black text-xs font-black flex items-center justify-center shadow-lg">
                    {orderIdx}
                  </span>
                )}
              </div>

              <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-xs font-black text-white truncate">{ef.name}</h3>
                  <p className="text-[10px] font-mono text-zinc-500 truncate">{ef.id}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/70 text-[10px] text-zinc-400">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3 text-zinc-500" />
                    {ef.durationSec}s
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-amber-300 font-bold">
                    <Flame className="w-3 h-3" />
                    {ef.energyLevel}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-zinc-300">
                    <Volume2 className="w-3 h-3 text-gold-400" />
                    {sfxCount}
                  </span>
                  {ef.supportsMedia && (
                    <span className="inline-flex items-center gap-0.5 text-emerald-300 font-bold">
                      <ImageIcon className="w-3 h-3" />
                      Slot
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ImmersivePickerModal>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 6. Compact Visual Summary Card (Used in Left Column Resumo do Manifesto)
 * ────────────────────────────────────────────────────────────────────────── */
export function VisualSummaryPickerCard({
  label,
  title,
  subtitle,
  badge,
  previewEffect,
  skinStyle,
  brandPalette,
  emptyIcon,
  onOpenModal,
  onOpenFullscreen,
}: {
  label: string;
  title: string;
  subtitle: string;
  badge?: string;
  previewEffect?: VisualEffectRecord | null;
  skinStyle?: StageSkinStyle | null;
  brandPalette?: StageBrandPalette | null;
  emptyIcon: React.ReactNode;
  onOpenModal: () => void;
  onOpenFullscreen?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpenModal}
      className="w-full group p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 hover:border-gold-400/70 transition-all text-left flex items-center gap-3"
    >
      {/* Live Mini 9:16 Preview */}
      <div className="w-12 h-20 rounded-lg bg-black border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center relative">
        {previewEffect ? (
          <EffectStageFrame
            effectId={previewEffect.id}
            name={previewEffect.name}
            durationSec={previewEffect.durationSec || 5}
            htmlTemplate={previewEffect.htmlTemplate}
            cssTemplate={previewEffect.cssTemplate}
            gsapTimeline={previewEffect.gsapTimeline}
            activeStyle={skinStyle || null}
            brandPalette={brandPalette || null}
            mode="loop"
            className="w-full h-full"
          />
        ) : (
          <div className="text-zinc-600 group-hover:text-gold-400 transition-colors">{emptyIcon}</div>
        )}
      </div>

      {/* Actions */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
            {label}
          </span>
          {badge && (
            <span className="px-1.5 py-0.5 rounded bg-gold-500/15 border border-gold-500/30 text-[9px] font-black text-gold-300 shrink-0">
              {badge}
            </span>
          )}
        </div>
        <p className="text-xs font-extrabold text-white truncate group-hover:text-gold-200 transition-colors">
          {title}
        </p>
        <p className="text-[10px] text-zinc-400 truncate">{subtitle}</p>
        <div className="flex items-center gap-3 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gold-400">
            <Layers className="w-2.5 h-2.5" />
            <span>Trocar</span>
          </span>
          {onOpenFullscreen && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onOpenFullscreen();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onOpenFullscreen();
                }
              }}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-300 hover:text-white px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 hover:border-gold-500/50 transition-colors"
              title="Estender em tela cheia com seletor de formato"
            >
              <Maximize2 className="w-2.5 h-2.5 text-gold-400" />
              <span>Estender</span>
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 7. Fullscreen Immersive Stage Previewer (Model / Style / Effects + Format)
 * ────────────────────────────────────────────────────────────────────────── */
export type FullscreenPreviewTarget = 'model' | 'style' | 'effects' | null;

export function ImmersiveStageFullscreenModal({
  target,
  onClose,
  title,
  subtitle,
  previewEffect,
  skinStyle,
  brandPalette,
  aspectRatio,
  onChangeAspectRatio,
}: {
  target: FullscreenPreviewTarget;
  onClose: () => void;
  title: string;
  subtitle: string;
  previewEffect: VisualEffectRecord | null;
  skinStyle: StageSkinStyle | null;
  brandPalette: StageBrandPalette | null;
  aspectRatio: string;
  onChangeAspectRatio: (next: string) => void;
}) {
  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [target, onClose]);

  if (!target || typeof document === 'undefined') return null;

  const isHorizontal = aspectRatio.includes('16:9');
  const isSquare = aspectRatio.includes('1:1');
  const stageBoxClass = isHorizontal
    ? 'w-full max-w-[920px] aspect-video'
    : isSquare
      ? 'h-[min(74vh,640px)] aspect-square'
      : 'h-[min(78vh,740px)] aspect-[9/16]';

  const FORMAT_OPTIONS = [
    { label: '9:16 Vertical', value: 'Vertical 9:16 (1080×1920)' },
    { label: '16:9 Horizontal', value: 'Horizontal 16:9 (1920×1080)' },
    { label: '1:1 Quadrado', value: 'Quadrado 1:1 (1080×1080)' },
  ];

  return createPortal(
    <div className="fixed inset-0 !m-0 z-[110] bg-black/95 backdrop-blur-2xl flex flex-col">
      {/* Top Bar */}
      <div className="px-6 py-4 border-b border-zinc-800/90 bg-[#08080a]/95 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-400/40 text-[10px] font-black uppercase text-gold-300">
              {target === 'model' ? 'Modelo' : target === 'style' ? 'Tema & Estilo' : 'Efeito Visual'}
            </span>
            <h2 className="text-base sm:text-lg font-black text-white truncate">{title}</h2>
          </div>
          <p className="text-xs text-zinc-400 truncate mt-0.5">{subtitle}</p>
        </div>

        {/* Format Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-zinc-950 border border-zinc-800">
            {FORMAT_OPTIONS.map((fmt) => {
              const active = aspectRatio.includes(fmt.label.split(' ')[0]);
              return (
                <button
                  key={fmt.value}
                  type="button"
                  onClick={() => onChangeAspectRatio(fmt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                    active
                      ? 'bg-gold-500/25 border border-gold-400 text-white'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  {fmt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white"
            aria-label="Fechar tela cheia"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Centered Large Stage */}
      <div className="flex-1 flex items-center justify-center p-6 overflow-hidden">
        <div
          className={`${stageBoxClass} rounded-2xl overflow-hidden border border-gold-500/35 bg-black shadow-[0_0_80px_rgba(212,175,55,0.12)] relative flex items-center justify-center transition-all duration-300`}
        >
          {previewEffect ? (
            <EffectStageFrame
              effectId={previewEffect.id}
              name={previewEffect.name}
              durationSec={previewEffect.durationSec || 5}
              htmlTemplate={previewEffect.htmlTemplate}
              cssTemplate={previewEffect.cssTemplate}
              gsapTimeline={previewEffect.gsapTimeline}
              activeStyle={skinStyle}
              brandPalette={brandPalette}
              mode="loop"
              className="w-full h-full"
            />
          ) : (
            <div className="text-center space-y-2 p-6">
              <Sparkles className="w-10 h-10 text-gold-400 mx-auto" />
              <p className="text-sm font-bold text-white">Prévia em modo Automático</p>
              <p className="text-xs text-zinc-400">
                Selecione um modelo, estilo ou efeito específico para visualizar a animação em tela cheia.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
