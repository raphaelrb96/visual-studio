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
} from 'lucide-react';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';
import { loadUiPreferences, saveUiPreferences } from '@/lib/job-queue-db';

interface DashboardTopNavbarProps {
  uid: string;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

const ROUTE_TITLES: Array<{ match: string; title: string; subtitle: string }> = [
  { match: '/dashboard', title: 'Dashboard', subtitle: 'Visão geral do estúdio e atalhos rápidos' },
  { match: '/planning', title: 'Planejamentos', subtitle: 'Calendário editorial e planos de conteúdo' },
  { match: '/engine', title: 'Trabalhos', subtitle: 'Fila de renderização e progresso em tempo real' },
  { match: '/videos', title: 'Vídeos Gerados', subtitle: 'Galeria de vídeos renderizados e prontos' },
  { match: '/media', title: 'Biblioteca de Mídia', subtitle: 'Imagens, vídeos, áudios e ativos da marca' },
  { match: '/effects', title: 'Efeitos Visuais', subtitle: 'Componentes atômicos 9:16 com GSAP e SFX' },
  { match: '/animated-texts', title: 'Textos Animados', subtitle: 'Legendas, headlines, tópicos, código e checklists sincronizados' },
  { match: '/worlds', title: 'Mundos & Cenários', subtitle: 'Ambientes 2D paralaxe, 3D Three.js, foto 2.5D e vídeo real' },
  { match: '/objects', title: 'Objetos 2D/3D', subtitle: 'Primitivas vetoriais, malhas 3D PBR, GLTF e cutouts ultra-realistas' },
  { match: '/characters', title: 'Personagens & Rigging', subtitle: 'Bonecos 2D/3D articulados, avatares GLTF e ultra-realistas com lip-sync' },
  { match: '/styles', title: 'Temas e Estilos', subtitle: 'Design systems visuais e diretrizes de IA' },
  { match: '/templates', title: 'Modelos de Vídeo', subtitle: 'Sequências compostas de estilo e efeitos' },
  { match: '/brands', title: 'Marcas & Brand Kits', subtitle: 'Identidade visual, paleta e voz da marca' },
  { match: '/create', title: 'Criar Vídeo', subtitle: 'Estúdio de roteiro, áudio e renderização' },
  { match: '/new', title: 'Central de Criação', subtitle: 'Escolha o que deseja criar no VideoTurbo' },
  { match: '/settings', title: 'Configurações', subtitle: 'Preferências da conta e integrações' },
];

export function DashboardTopNavbar({
  uid,
  isSidebarCollapsed = false,
  onToggleSidebar,
}: DashboardTopNavbarProps) {
  const pathname = usePathname();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [activeBrandId, setActiveBrandId] = useState<string | undefined>(undefined);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const routeInfo =
    ROUTE_TITLES.find((r) => pathname === r.match || pathname.startsWith(`${r.match}/`)) || {
      title: 'Dashboard',
      subtitle: 'Estúdio VideoTurbo',
    };

  useEffect(() => {
    if (!uid) return;

    let mounted = true;
    loadUiPreferences(uid).then((prefs) => {
      if (mounted && prefs.activeBrandId) {
        setActiveBrandId(prefs.activeBrandId);
      }
    });

    const unsub = subscribeUserBrands(uid, (list) => {
      if (!mounted) return;
      setBrands(list);
      setActiveBrandId((prev) => {
        if (prev && list.some((b) => b.id === prev)) return prev;
        return list[0]?.id;
      });
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [uid]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedBrand = brands.find((b) => b.id === activeBrandId) || brands[0];

  const handleSelectBrand = (brandId: string) => {
    setActiveBrandId(brandId);
    setIsOpen(false);
    saveUiPreferences(uid, { activeBrandId: brandId });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vt:brand-changed', { detail: { brandId } }));
    }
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

      {/* Right: Brand Selector + Criar Button */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        {/* Sophisticated Brand Selector */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className={`group flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#0a0a0a] border transition-all text-left min-w-[165px] sm:min-w-[215px] max-w-[250px] ${
              isOpen
                ? 'border-gold-500/60 ring-1 ring-gold-500/25'
                : 'border-zinc-800 hover:border-zinc-700'
            }`}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
          >
            <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700/80 flex items-center justify-center shrink-0">
              {selectedBrand?.primaryColor || selectedBrand?.accentColor ? (
                <span
                  className="w-3 h-3 rounded-full ring-2 ring-gold-500/40"
                  style={{
                    backgroundColor:
                      selectedBrand.primaryColor || selectedBrand.accentColor || '#d4af37',
                  }}
                />
              ) : (
                <Building2 className="w-3.5 h-3.5 text-gold-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <span className="block text-[9px] uppercase tracking-widest font-bold text-zinc-500 leading-none mb-0.5">
                Marca ativa
              </span>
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
              className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl shadow-black/80 overflow-hidden z-50"
            >
              <div className="px-3.5 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  Seletor de Marca
                </span>
                <span className="text-[10px] font-semibold text-gold-400">
                  {brands.length} {brands.length === 1 ? 'marca' : 'marcas'}
                </span>
              </div>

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
                    return (
                      <button
                        key={brand.id}
                        type="button"
                        onClick={() => handleSelectBrand(brand.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-all ${
                          isSelected
                            ? 'bg-zinc-900 border border-gold-500/40 text-zinc-100'
                            : 'border border-transparent text-zinc-300 hover:bg-zinc-900/70 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-zinc-700"
                          style={{
                            backgroundColor:
                              brand.primaryColor || brand.accentColor || '#d4af37',
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{brand.name}</p>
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

        {/* Botão Criar (abre a página de criação estilo onboarding) */}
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
