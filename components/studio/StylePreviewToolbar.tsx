'use client';

import React, { useEffect, useState } from 'react';
import { Palette, Building2, ShieldCheck, RotateCcw } from 'lucide-react';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { useIsInsideMediaHub } from '@/components/studio/MediaHubContext';

interface StylePreviewToolbarProps {
  selectedStyleId: string;
  onChangeStyleId: (styleId: string) => void;
  /**
   * Regra v9.0:
   * - true em todos os módulos visuais (Dual-Color 2D em Ambientes, Objetos e Personagens + Efeitos, Textos, Estilos e Modelos)
   * - false apenas se explicitamente bloqueado
   */
  inheritsBrandPalette: boolean;
  /** Rótulo opcional explicando o modo Dual-Color (ex.: "Cores fiéis + Detalhes e Logo da Marca") */
  hybridLabel?: string;
  /** Lista opcional já carregada; se omitida, busca /api/studio/styles com fallback BUILTIN_VISUAL_STYLES */
  stylesList?: VisualStyleRecord[];
  onStylesLoaded?: (styles: VisualStyleRecord[]) => void;
}

export default function StylePreviewToolbar({
  selectedStyleId,
  onChangeStyleId,
  inheritsBrandPalette,
  hybridLabel,
  stylesList,
  onStylesLoaded,
}: StylePreviewToolbarProps) {
  const [internalStyles, setInternalStyles] = useState<VisualStyleRecord[]>(
    stylesList && stylesList.length > 0 ? stylesList : BUILTIN_VISUAL_STYLES
  );
  const isInsideMediaHub = useIsInsideMediaHub();
  const {
    activeBrand,
    brandLogoUrl,
    brandPalette,
    brandThemeEnabled,
    setBrandThemeEnabled,
  } = useActiveBrand();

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
  const activeStyleObj = styles.find((s) => s.id === selectedStyleId) || null;

  return (
    <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
      {/* Esquerda: Seletor dos 27 Temas & Estilos */}
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300 shrink-0">
          <Palette className="w-3.5 h-3.5 text-zinc-400" />
          <span>Estilo nas Prévias ({styles.length}):</span>
        </div>

        <select
          value={selectedStyleId}
          onChange={(e) => onChangeStyleId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-bold text-white focus:outline-none focus:border-zinc-400 min-w-[230px]"
        >
          <option value="">Estilo Padrão (Estúdio Neutro)</option>
          {styles.map((st) => (
            <option key={st.id} value={st.id}>
              {st.name} · {st.family}
            </option>
          ))}
        </select>

        {selectedStyleId && (
          <button
            type="button"
            onClick={() => onChangeStyleId('')}
            title="Voltar ao estilo padrão"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-300"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Limpar</span>
          </button>
        )}

        {activeStyleObj && (
          <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400">
            <span>{activeStyleObj.surfaceFx.material}</span>
            <span className="text-zinc-600">·</span>
            <span>{activeStyleObj.surfaceFx.motionFeel}</span>
            <span className="text-zinc-600">·</span>
            <span>{activeStyleObj.tokens.fontDisplay.replace(/['"]/g, '')}</span>
          </div>
        )}
      </div>

      {/* Direita: dentro da Biblioteca de Mídia (/media) o switch da paleta já fica na sub-sidebar esquerda */}
      {!isInsideMediaHub && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {inheritsBrandPalette ? (
            activeBrand ? (
              <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="w-7 h-7 rounded-lg bg-zinc-900 ring-1 ring-white/15 flex items-center justify-center overflow-hidden p-0 m-0 shrink-0">
                  {brandLogoUrl ? (
                    <img src={brandLogoUrl} alt={activeBrand.name} className="w-full h-full object-cover block" />
                  ) : (
                    <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                  )}
                </div>
                <div className="text-[11px] leading-tight">
                  <span className="font-bold text-zinc-100 block">{activeBrand.name}</span>
                  <span className="text-[9.5px] text-zinc-400">
                    {brandThemeEnabled
                      ? hybridLabel || 'Paleta da marca ativa nas prévias'
                      : 'Usando paleta neutra (prata/cinza)'}
                  </span>
                </div>
                <div className="flex items-center gap-1 px-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/20"
                    style={{ backgroundColor: brandPalette.primary }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/20"
                    style={{ backgroundColor: brandPalette.accent }}
                  />
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={brandThemeEnabled}
                  onClick={() => setBrandThemeEnabled(!brandThemeEnabled)}
                  className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                    brandThemeEnabled ? 'bg-zinc-200 justify-end' : 'bg-zinc-800 justify-start'
                  }`}
                  title="Ativar ou pausar personalização de cores pela marca ativa"
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-zinc-950 shadow" />
                </button>
              </div>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-400">
                Nenhuma marca selecionada · Paleta neutra prata/cinza ativa
              </span>
            )
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>
                <strong className="text-zinc-100">Cores próprias preservadas</strong> · Apenas o acabamento do estilo é aplicado
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
