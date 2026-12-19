'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Palette,
  RotateCcw,
  ChevronDown,
  Check,
  Search,
  Sparkles,
  Layers,
  X,
} from 'lucide-react';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import { useMediaHub } from '@/components/studio/MediaHubContext';

const STYLE_FAMILIES = [
  'Todos',
  '3D & Cinema',
  'Artesanal & Tátil',
  'Ilustração & Anime',
  'Games & Retrô',
] as const;

interface StyleSwatchTileProps {
  styleObj: VisualStyleRecord | null;
  size?: 'sm' | 'md';
}

function StyleSwatchTile({ styleObj, size = 'md' }: StyleSwatchTileProps) {
  const dim = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  if (!styleObj) {
    return (
      <div
        className={`${dim} shrink-0 border border-zinc-700 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black flex flex-col items-center justify-center gap-1 shadow-inner`}
      >
        <div className="flex items-center gap-0.5">
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-200" />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-700" />
        </div>
        <span className="w-4 h-1 rounded-full bg-zinc-600/80" />
      </div>
    );
  }

  return (
    <div
      className={`${dim} shrink-0 relative overflow-hidden flex flex-col items-center justify-center gap-1 shadow-inner`}
      style={{
        background: styleObj.tokens.canvasBg,
        border: `1.5px solid ${styleObj.tokens.accent}`,
      }}
    >
      <div
        className="w-5 h-2 rounded-sm opacity-90"
        style={{
          background: styleObj.tokens.surfaceBg,
          border: `1px solid ${styleObj.tokens.primary}`,
        }}
      />
      <div className="flex items-center gap-0.5">
        <span
          className="w-1.5 h-1.5 rounded-full border border-black/30"
          style={{ backgroundColor: styleObj.tokens.primary }}
        />
        <span
          className="w-1.5 h-1.5 rounded-full border border-black/30"
          style={{ backgroundColor: styleObj.tokens.secondary }}
        />
        <span
          className="w-1.5 h-1.5 rounded-full border border-black/30"
          style={{ backgroundColor: styleObj.tokens.accent }}
        />
      </div>
    </div>
  );
}

interface StyleSelectorPopoverProps {
  styles: VisualStyleRecord[];
  selectedStyleId: string;
  onSelect: (styleId: string) => void;
  allowNeutral?: boolean;
  compact?: boolean;
  /** Alinhamento do popover no desktop (use 'right' quando posicionado no canto direito do cabeçalho) */
  align?: 'left' | 'right';
}

export function StyleSelectorDropdown({
  styles,
  selectedStyleId,
  onSelect,
  allowNeutral = true,
  compact = false,
  align = 'left',
}: StyleSelectorPopoverProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [familyFilter, setFamilyFilter] = useState<string>('Todos');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number; width: number }>({
    top: 80,
    left: 16,
    width: 520,
  });

  const activeStyleObj = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const popW = Math.min(Math.round(vw * 0.92), 540);
      const popH = 440;
      let left = align === 'right' ? rect.right - popW : rect.left;
      left = Math.max(12, Math.min(vw - popW - 12, left));
      let top = rect.bottom + 8;
      if (top + popH > vh - 12 && rect.top - popH - 8 > 12) {
        top = rect.top - popH - 8;
      } else if (top + popH > vh - 12) {
        top = Math.max(12, vh - popH - 12);
      }
      setPopoverPos({ top, left, width: popW });
    };

    updatePosition();

    const onOutside = (ev: MouseEvent) => {
      const target = ev.target as Node;
      const inRoot = rootRef.current?.contains(target);
      const inPop = popoverRef.current?.contains(target);
      if (!inRoot && !inPop) {
        setOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const timer = setTimeout(() => searchInputRef.current?.focus(), 20);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, align]);

  const filteredStyles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return styles.filter((st) => {
      if (familyFilter !== 'Todos' && st.family !== familyFilter) return false;
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.family.toLowerCase().includes(q) ||
        st.id.toLowerCase().includes(q) ||
        st.surfaceFx.material.toLowerCase().includes(q) ||
        st.tagline.toLowerCase().includes(q)
      );
    });
  }, [styles, familyFilter, search]);

  const handleChoose = (id: string) => {
    onSelect(id);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative" data-style-selector="v11">
      {/* Botão Principal Sofisticado com Indicação Clara do Estilo Ativo */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`group w-full text-left flex items-center gap-3 rounded-xl border transition-all ${
          compact ? 'px-2.5 py-2' : 'px-3 py-2.5 min-w-[280px] sm:min-w-[330px]'
        } ${
          open
            ? 'bg-zinc-950 border-gold-400/70 ring-2 ring-gold-400/20 shadow-lg shadow-black/60'
            : activeStyleObj
              ? 'bg-zinc-950 border-gold-500/45 hover:border-gold-400/80 shadow-md shadow-black/40'
              : 'bg-zinc-950 border-zinc-700/90 hover:border-zinc-500'
        }`}
      >
        <StyleSwatchTile styleObj={activeStyleObj} size={compact ? 'sm' : 'md'} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {activeStyleObj ? (
              <span
                data-active-style-badge="true"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-gold-500/20 border border-gold-400/50 text-[9px] font-black uppercase tracking-wider text-gold-300"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse" />
                ATIVO
              </span>
            ) : (
              <span
                data-active-style-badge="true"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 text-[9px] font-black uppercase tracking-wider text-zinc-300"
              >
                PADRÃO
              </span>
            )}
            <span className="text-[10px] font-semibold text-zinc-400 truncate">
              {activeStyleObj ? activeStyleObj.family : 'Estúdio Neutro'}
            </span>
          </div>

          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs sm:text-[13px] font-black text-white truncate">
              {activeStyleObj ? activeStyleObj.name : 'Estilo Padrão (Sem Filtro)'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeStyleObj && (
            <div className="hidden sm:flex items-center gap-1 mr-1">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: activeStyleObj.tokens.primary }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: activeStyleObj.tokens.accent }}
              />
            </div>
          )}
          <ChevronDown
            className={`w-4 h-4 text-zinc-400 group-hover:text-gold-300 transition-transform ${
              open ? 'rotate-180 text-gold-400' : ''
            }`}
          />
        </div>
      </button>

      {/* Popover Sofisticado via Portal (z-[250] — nunca fica atrás da timeline ou do palco) */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: popoverPos.top,
              left: popoverPos.left,
              width: popoverPos.width,
            }}
            className="rounded-2xl border border-zinc-700/90 bg-[#09090c] shadow-[0_24px_70px_rgba(0,0,0,0.92)] overflow-hidden z-[250]"
          >
          {/* Topo: Busca + Contador */}
          <div className="p-3 border-b border-zinc-800 bg-[#0c0c10] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-gold-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Implantar Tema & Estilo nas Prévias</span>
              </div>
              <span className="text-[10px] font-mono text-zinc-400">
                {filteredStyles.length} / {styles.length} estilos
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar estilo (ex.: Claymation, Neon Line, Pixel Art, Comic...)"
                className="w-full pl-8 pr-8 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-gold-400/70 focus:outline-none text-xs text-white placeholder:text-zinc-500"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Pílulas de Família */}
            <div className="flex flex-wrap gap-1.5">
              {STYLE_FAMILIES.map((fam) => {
                const isFam = familyFilter === fam;
                return (
                  <button
                    key={fam}
                    type="button"
                    onClick={() => setFamilyFilter(fam)}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition-all border ${
                      isFam
                        ? 'bg-gold-500/20 text-gold-200 border-gold-400/50'
                        : 'bg-zinc-900/70 text-zinc-400 border-zinc-800 hover:text-zinc-100'
                    }`}
                  >
                    {fam}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lista Visual de Estilos */}
          <div className="max-h-[360px] overflow-y-auto p-2.5 space-y-2">
            {allowNeutral && (
              <button
                type="button"
                role="option"
                aria-selected={selectedStyleId === ''}
                onClick={() => handleChoose('')}
                className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-all text-left ${
                  selectedStyleId === ''
                    ? 'bg-zinc-800/70 border-gold-400/60 ring-1 ring-gold-400/25'
                    : 'bg-zinc-950/80 border-zinc-800/80 hover:border-zinc-600 hover:bg-zinc-900/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <StyleSwatchTile styleObj={null} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-white truncate">
                        Estilo Padrão (Estúdio Neutro)
                      </span>
                      {selectedStyleId === '' && (
                        <span className="px-1.5 py-0.5 rounded bg-gold-500/20 border border-gold-400/40 text-[9px] font-black text-gold-300">
                          ATIVO
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-zinc-400 block truncate">
                      Renderização limpa original sem filtro de acabamento artístico
                    </span>
                  </div>
                </div>
                {selectedStyleId === '' && (
                  <span className="w-5 h-5 rounded-full bg-gold-400 text-black flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}
              </button>
            )}

            {filteredStyles.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                Nenhum estilo encontrado para &ldquo;{search}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredStyles.map((st) => {
                  const isSelected = st.id === selectedStyleId;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleChoose(st.id)}
                      className={`group flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'bg-gradient-to-r from-gold-500/15 to-gold-600/5 border-gold-400 ring-1 ring-gold-400/30 shadow-lg'
                          : 'bg-zinc-950/90 border-zinc-800/90 hover:border-zinc-600 hover:bg-zinc-900/90'
                      }`}
                    >
                      <StyleSwatchTile styleObj={st} size="sm" />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-xs font-black truncate ${
                              isSelected ? 'text-gold-200' : 'text-zinc-100 group-hover:text-white'
                            }`}
                          >
                            {st.name}
                          </span>
                          {isSelected && (
                            <span className="px-1.5 py-0.5 rounded bg-gold-400 text-black text-[8.5px] font-black uppercase tracking-wider shrink-0">
                              ATIVO
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-zinc-400 block truncate">
                          {st.family} · {st.surfaceFx.material}
                        </span>
                        <span className="text-[9.5px] font-mono text-zinc-500 block truncate">
                          {st.surfaceFx.motionFeel} · {st.tokens.fontDisplay.replace(/['"]/g, '')}
                        </span>
                      </div>

                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-gold-400 text-black flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

interface StylePreviewToolbarProps {
  selectedStyleId: string;
  onChangeStyleId: (styleId: string) => void;
  /** Mantido por compatibilidade de assinatura; na v11.0 a paleta da marca ativa é sempre habilitada por padrão */
  inheritsBrandPalette?: boolean;
  /** Rótulo opcional informativo */
  hybridLabel?: string;
  /** Lista opcional já carregada; se omitida, busca /api/studio/styles com fallback BUILTIN_VISUAL_STYLES */
  stylesList?: VisualStyleRecord[];
  onStylesLoaded?: (styles: VisualStyleRecord[]) => void;
}

export default function StylePreviewToolbar({
  selectedStyleId,
  onChangeStyleId,
  stylesList,
  onStylesLoaded,
}: StylePreviewToolbarProps) {
  const [internalStyles, setInternalStyles] = useState<VisualStyleRecord[]>(
    stylesList && stylesList.length > 0 ? stylesList : BUILTIN_VISUAL_STYLES
  );
  const { isInsideMediaHub, sharedStyleId, setSharedStyleId } = useMediaHub();
  const syncedOnMountRef = useRef(false);

  // Sincroniza estilo compartilhado entre todas as abas de /media ao trocar de aba
  useEffect(() => {
    if (!isInsideMediaHub) return;
    if (!syncedOnMountRef.current) {
      syncedOnMountRef.current = true;
      if (sharedStyleId && sharedStyleId !== selectedStyleId) {
        onChangeStyleId(sharedStyleId);
      }
    }
  }, [isInsideMediaHub, sharedStyleId, selectedStyleId, onChangeStyleId]);

  useEffect(() => {
    if (stylesList && stylesList.length > 0) {
      setInternalStyles(stylesList);
      return;
    }
    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.styles) && data.styles.length > 0) {
          setInternalStyles(data.styles);
          onStylesLoaded?.(data.styles);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stylesList]);

  const styles = stylesList && stylesList.length > 0 ? stylesList : internalStyles;
  const effectiveStyleId = isInsideMediaHub && sharedStyleId !== selectedStyleId && !selectedStyleId
    ? sharedStyleId
    : selectedStyleId;
  const activeStyleObj = styles.find((s) => s.id === effectiveStyleId) || null;

  const handleSelectStyle = (nextId: string) => {
    onChangeStyleId(nextId);
    if (isInsideMediaHub) {
      setSharedStyleId(nextId);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-800/90 bg-gradient-to-r from-[#0b0b0e] via-[#09090b] to-[#0b0b0e] p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shadow-inner">
      {/* Esquerda: Seletor Sofisticado dos 27 Temas & Estilos */}
      <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
            <Palette className="w-4 h-4 text-gold-400" />
          </div>
          <div className="leading-tight">
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
              Estilo nas Prévias
            </span>
            <span className="text-[11px] font-bold text-zinc-200">
              {styles.length} estilos disponíveis
            </span>
          </div>
        </div>

        <StyleSelectorDropdown
          styles={styles}
          selectedStyleId={effectiveStyleId}
          onSelect={handleSelectStyle}
        />

        {effectiveStyleId && (
          <button
            type="button"
            onClick={() => handleSelectStyle('')}
            title="Restaurar estilo padrão neutro"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-bold text-zinc-300 hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar Padrão</span>
          </button>
        )}
      </div>

      {/* Direita: Ficha Técnica do Estilo Implantado (zero switch de paleta na v11.0) */}
      {activeStyleObj ? (
        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 text-[10px] font-mono text-zinc-300">
            <Layers className="w-3 h-3 text-gold-400" />
            {activeStyleObj.surfaceFx.material}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 text-[10px] font-mono text-zinc-300">
            {activeStyleObj.surfaceFx.motionFeel}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 text-[10px] font-mono text-zinc-400">
            {activeStyleObj.tokens.fontDisplay.replace(/['"]/g, '')}
          </span>
        </div>
      ) : (
        <div className="hidden xl:flex items-center gap-2 text-[11px] text-zinc-500 shrink-0">
          <span>Selecione um estilo para transformar traço, textura, fonte e câmera em tempo real.</span>
        </div>
      )}
    </div>
  );
}

export interface HeaderStyleSelectorProps {
  selectedStyleId: string;
  onChangeStyleId: (styleId: string) => void;
  stylesList?: VisualStyleRecord[];
  onStylesLoaded?: (styles: VisualStyleRecord[]) => void;
}

/**
 * Seletor de Estilo de Cabeçalho (v11.4):
 * Substitui os botões de ação no canto direito do cabeçalho no desktop (`md:ml-auto md:shrink-0`)
 * e fica abaixo de título e subtítulo no mobile. Sincroniza com MediaHubContext.
 */
export function HeaderStyleSelector({
  selectedStyleId,
  onChangeStyleId,
  stylesList,
  onStylesLoaded,
}: HeaderStyleSelectorProps) {
  const [internalStyles, setInternalStyles] = useState<VisualStyleRecord[]>(
    stylesList && stylesList.length > 0 ? stylesList : BUILTIN_VISUAL_STYLES
  );
  const { isInsideMediaHub, sharedStyleId, setSharedStyleId } = useMediaHub();
  const syncedOnMountRef = useRef(false);

  useEffect(() => {
    if (!isInsideMediaHub) return;
    if (!syncedOnMountRef.current) {
      syncedOnMountRef.current = true;
      if (sharedStyleId && sharedStyleId !== selectedStyleId) {
        onChangeStyleId(sharedStyleId);
      }
    }
  }, [isInsideMediaHub, sharedStyleId, selectedStyleId, onChangeStyleId]);

  useEffect(() => {
    if (stylesList && stylesList.length > 0) {
      setInternalStyles(stylesList);
      return;
    }
    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.styles) && data.styles.length > 0) {
          setInternalStyles(data.styles);
          onStylesLoaded?.(data.styles);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stylesList]);

  const styles = stylesList && stylesList.length > 0 ? stylesList : internalStyles;
  const effectiveStyleId =
    isInsideMediaHub && sharedStyleId !== selectedStyleId && !selectedStyleId
      ? sharedStyleId
      : selectedStyleId;

  const handleSelectStyle = (nextId: string) => {
    onChangeStyleId(nextId);
    if (isInsideMediaHub) {
      setSharedStyleId(nextId);
    }
  };

  return (
    <div
      data-header-style-selector="v11.4"
      className="w-full md:w-auto md:ml-auto md:shrink-0 flex items-center gap-2"
    >
      <div className="flex-1 md:flex-initial">
        <StyleSelectorDropdown
          styles={styles}
          selectedStyleId={effectiveStyleId}
          onSelect={handleSelectStyle}
          align="right"
        />
      </div>
      {effectiveStyleId && (
        <button
          type="button"
          onClick={() => handleSelectStyle('')}
          title="Restaurar estilo padrão neutro"
          className="inline-flex items-center justify-center p-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
