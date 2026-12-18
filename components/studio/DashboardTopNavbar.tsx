'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  Check,
  ChevronDown,
  Plus,
  Sparkles,
  Settings2,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  BookOpen,
} from 'lucide-react';
import { resolveBrandLogoUrl, resolveBrandPalette, type UserBrandKit } from '@/lib/brands-db';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';

interface DashboardTopNavbarProps {
  uid: string;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

const ROUTE_TITLES: Array<{ match: string; title: string; subtitle: string }> = [
  { match: '/dashboard', title: 'Dashboard', subtitle: 'Visão geral do estúdio e atalhos rápidos' },
  { match: '/guide', title: 'Guia de Instruções', subtitle: 'Aprenda passo a passo como usar todas as ferramentas da plataforma' },
  { match: '/planning', title: 'Planejamentos', subtitle: 'Calendário editorial e planos de conteúdo' },
  { match: '/engine', title: 'Trabalhos', subtitle: 'Fila de renderização e progresso em tempo real' },
  { match: '/videos', title: 'Vídeos Gerados', subtitle: 'Galeria de vídeos renderizados e prontos' },
  { match: '/media', title: 'Biblioteca de Mídia', subtitle: 'Imagens, vídeos, áudios e ativos da marca' },
  { match: '/effects', title: 'Efeitos Visuais', subtitle: 'Componentes atômicos 9:16 com GSAP e SFX' },
  { match: '/animated-texts', title: 'Textos Animados', subtitle: 'Legendas, headlines, tópicos, código e checklists sincronizados' },
  { match: '/worlds', title: 'Ambientes 2D', subtitle: 'Cenários 2D paralaxe Dual-Color, foto 2.5D e vídeo real' },
  { match: '/objects', title: 'Objetos 2D', subtitle: 'Ilustrações editoriais 2D, 200k vetores Iconify CC0 e cutouts' },
  { match: '/characters', title: 'Personagens 2D', subtitle: 'Elenco 2D contínuo Dual-Color com 6 visemas PT-BR e avatares reais' },
  { match: '/styles', title: 'Temas e Estilos', subtitle: 'Design systems visuais e diretrizes de IA' },
  { match: '/templates', title: 'Modelos de Vídeo', subtitle: 'Sequências compostas de estilo, efeitos visuais e textos animados' },
  { match: '/brands', title: 'Marcas & Brand Kits', subtitle: 'Logomarca oficial, paleta, voz e identidade da marca' },
  { match: '/create', title: 'Criar Vídeo', subtitle: 'Estúdio de roteiro, áudio e renderização' },
  { match: '/new', title: 'Central de Criação', subtitle: 'Escolha o que deseja criar no VideoTurbo' },
  { match: '/settings', title: 'Configurações', subtitle: 'Preferências da conta e integrações' },
];

function BrandLogoAvatar({
  brand,
  resolvedLogoUrl,
  size = 'md',
}: {
  brand?: UserBrandKit | null;
  resolvedLogoUrl?: string | null;
  size?: 'sm' | 'md';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoUrl = resolvedLogoUrl || resolveBrandLogoUrl(brand);
  const pal = resolveBrandPalette(brand);
  const boxCls = size === 'sm' ? 'w-7 h-7 rounded-lg' : 'w-8 h-8 rounded-xl';

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imgFailed) {
    return (
      <div
        className={`${boxCls} bg-zinc-950 overflow-hidden p-0 m-0 shrink-0 shadow-sm ring-1 ring-white/15`}
      >
        <img
          src={logoUrl}
          alt={brand?.name || 'Logo'}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block"
        />
      </div>
    );
  }

  if (brand?.name) {
    const initials = brand.name
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    return (
      <div
        className={`${boxCls} border flex items-center justify-center shrink-0 font-black text-[11px] tracking-tight shadow-inner`}
        style={{
          background: `linear-gradient(135deg, ${pal.primary}28, #18181B)`,
          borderColor: `${pal.primary}66`,
          color: '#FAFAFA',
        }}
      >
        {initials}
      </div>
    );
  }

  return (
    <div className={`${boxCls} bg-zinc-900 border border-zinc-700/80 flex items-center justify-center shrink-0`}>
      <Building2 className="w-3.5 h-3.5 text-zinc-400" />
    </div>
  );
}

export function DashboardTopNavbar({
  isSidebarCollapsed = false,
  onToggleSidebar,
}: DashboardTopNavbarProps) {
  const pathname = usePathname();
  const {
    brands,
    activeBrand: selectedBrand,
    brandLogoUrl,
    brandLogosMap,
    brandPalette,
    brandThemeEnabled,
    setBrandThemeEnabled,
    selectBrand,
  } = useActiveBrand();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const routeInfo =
    ROUTE_TITLES.find((r) => pathname === r.match || pathname.startsWith(`${r.match}/`)) || {
      title: 'Dashboard',
      subtitle: 'Estúdio VideoTurbo',
    };

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectBrand = (brandId: string) => {
    selectBrand(brandId);
    setIsOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-[#050505]/90 backdrop-blur-xl border-b border-zinc-800/80 flex items-center justify-between gap-4">
      {/* Left: Sidebar Toggle + Current Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={isSidebarCollapsed ? 'Expandir sidebar' : 'Recolher sidebar'}
            className="hidden md:flex items-center justify-center w-9 h-9 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-400 hover:text-gold-400 hover:border-gold-500/40 transition-colors shrink-0"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-zinc-100 tracking-tight truncate">
            {routeInfo.title}
          </h2>
          <p className="hidden sm:block text-[11px] text-zinc-500 truncate">
            {routeInfo.subtitle}
          </p>
        </div>
      </div>

      {/* Right: Atalho Guia + Brand Selector (com Logomarca Oficial + Mini Swatches) + Criar Button */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <Link
          href="/guide"
          title="Abrir Guia de Instruções da Plataforma"
          className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
            pathname === '/guide'
              ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
              : 'bg-[#0a0a0a] border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Guia</span>
        </Link>
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className={`group flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-[#0a0a0a] border transition-all text-left min-w-[180px] sm:min-w-[235px] max-w-[275px] ${
              isOpen
                ? 'border-gold-500/60 ring-1 ring-gold-500/25'
                : 'border-zinc-800 hover:border-zinc-700'
            }`}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
          >
            <BrandLogoAvatar brand={selectedBrand} resolvedLogoUrl={brandLogoUrl} size="md" />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[9px] uppercase tracking-widest font-bold text-zinc-500 leading-none">
                  Marca ativa
                </span>
                {selectedBrand && brandThemeEnabled && (
                  <span className="inline-flex items-center gap-0.5">
                    <span
                      className="w-2 h-2 rounded-full border border-white/20"
                      style={{ backgroundColor: brandPalette.primary }}
                    />
                    <span
                      className="w-2 h-2 rounded-full border border-white/20"
                      style={{ backgroundColor: brandPalette.accent }}
                    />
                  </span>
                )}
              </div>
              <span className="block text-xs font-semibold text-zinc-100 truncate">
                {selectedBrand ? selectedBrand.name : 'Nenhuma marca'}
              </span>
            </div>

            <ChevronDown
              className={`w-4 h-4 text-zinc-500 group-hover:text-gold-400 transition-transform shrink-0 ${
                isOpen ? 'rotate-180 text-gold-400' : ''
              }`}
            />
          </button>

          {isOpen && (
            <div
              role="listbox"
              className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl shadow-black/80 overflow-hidden z-50"
            >
              <div className="px-3.5 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  Seletor Global de Marca
                </span>
                <span className="text-[10px] font-semibold text-gold-400">
                  {brands.length} {brands.length === 1 ? 'marca' : 'marcas'}
                </span>
              </div>

              {/* Toggle Global de Tema da Marca nas Prévias */}
              {selectedBrand && (
                <div className="px-3.5 py-2.5 border-b border-zinc-800/60 bg-zinc-950/70 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-zinc-200 flex items-center gap-1.5">
                      <Palette className="w-3 h-3 text-zinc-400" />
                      Paleta Global nas Prévias
                    </span>
                    <p className="text-[9.5px] text-zinc-500 leading-tight mt-0.5">
                      Aplica em Efeitos, Textos, Estilos, Modelos e nos atributos adaptáveis de Ambientes, Objetos e Personagens 2D.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={brandThemeEnabled}
                    onClick={() => setBrandThemeEnabled(!brandThemeEnabled)}
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      brandThemeEnabled ? 'bg-zinc-200 justify-end' : 'bg-zinc-800 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-zinc-950 shadow" />
                  </button>
                </div>
              )}

              <div className="max-h-64 overflow-y-auto p-1.5 space-y-1">
                {brands.length === 0 ? (
                  <div className="px-3 py-5 text-center space-y-2">
                    <p className="text-xs text-zinc-400">Você ainda não cadastrou nenhuma marca.</p>
                    <Link
                      href="/brands"
                      onClick={() => setIsOpen(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-gold-500/40 text-gold-400 text-xs font-semibold hover:bg-zinc-800 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Criar primeira marca</span>
                    </Link>
                  </div>
                ) : (
                  brands.map((brand) => {
                    const isSelected = selectedBrand?.id === brand.id;
                    const bPal = resolveBrandPalette(brand);
                    return (
                      <button
                        key={brand.id}
                        type="button"
                        onClick={() => handleSelectBrand(brand.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all ${
                          isSelected
                            ? 'bg-zinc-900 border border-gold-500/40 text-zinc-100'
                            : 'border border-transparent text-zinc-300 hover:bg-zinc-900/70 hover:text-white'
                        }`}
                      >
                        <BrandLogoAvatar
                          brand={brand}
                          resolvedLogoUrl={brandLogosMap[brand.id]}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold truncate">{brand.name}</p>
                            <span
                              className="w-2 h-2 rounded-full shrink-0 border border-white/15"
                              style={{ backgroundColor: bPal.primary }}
                            />
                            <span
                              className="w-2 h-2 rounded-full shrink-0 border border-white/15"
                              style={{ backgroundColor: bPal.accent }}
                            />
                          </div>
                          {brand.segment && (
                            <p className="text-[10px] text-zinc-500 truncate">{brand.segment}</p>
                          )}
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-gold-400 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="p-1.5 border-t border-zinc-800/80 bg-[#070707] flex items-center justify-between gap-1">
                <Link
                  href="/brands"
                  onClick={() => setIsOpen(false)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors"
                >
                  <Settings2 className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Gerenciar Marcas</span>
                </Link>
                <Link
                  href="/brands"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold text-gold-400 hover:bg-gold-500/10 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Botão Criar */}
        <Link
          href="/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-500 hover:brightness-110 text-black font-extrabold text-xs sm:text-sm shadow-lg shadow-gold-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Sparkles className="w-4 h-4 text-black" />
          <span>Criar</span>
        </Link>
      </div>
    </header>
  );
}
