'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FolderOpen,
  Layers,
  Type,
  Palette,
  Globe,
  Box,
  UserRound,
  Building2,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { MediaHubProvider } from '@/components/studio/MediaHubContext';
import MediaFilesVaultPanel from '@/components/studio/MediaFilesVaultPanel';
import EffectsPage from '@/app/(dashboard)/effects/page';
import AnimatedTextsPage from '@/app/(dashboard)/animated-texts/page';
import VisualStylesPage from '@/app/(dashboard)/styles/page';
import WorldsPage from '@/app/(dashboard)/worlds/page';
import ObjectsPage from '@/app/(dashboard)/objects/page';
import CharactersPage from '@/app/(dashboard)/characters/page';

export type MediaHubTabId =
  | 'files'
  | 'effects'
  | 'animated-texts'
  | 'styles'
  | 'worlds'
  | 'objects'
  | 'characters';

interface HubTabItem {
  id: MediaHubTabId;
  label: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'pieces' | 'vault';
}

const HUB_TABS: HubTabItem[] = [
  {
    id: 'effects',
    label: 'Efeitos Visuais',
    subtitle: 'Motion + SFX sincronizado',
    badge: '50',
    icon: Layers,
    group: 'pieces',
  },
  {
    id: 'animated-texts',
    label: 'Textos Animados',
    subtitle: 'Legendas, títulos e TTS',
    badge: '14',
    icon: Type,
    group: 'pieces',
  },
  {
    id: 'styles',
    label: 'Temas & Estilos',
    subtitle: 'Acabamentos visuais v4',
    badge: '27',
    icon: Palette,
    group: 'pieces',
  },
  {
    id: 'worlds',
    label: 'Ambientes 2D',
    subtitle: 'Cenários paralaxe & IA',
    badge: '12+',
    icon: Globe,
    group: 'pieces',
  },
  {
    id: 'objects',
    label: 'Objetos 2D',
    subtitle: 'Ilustrações + 200k CC0',
    badge: '19+',
    icon: Box,
    group: 'pieces',
  },
  {
    id: 'characters',
    label: 'Personagens 2D',
    subtitle: 'Elenco + 6 visemas PT-BR',
    badge: '12+',
    icon: UserRound,
    group: 'pieces',
  },
  {
    id: 'files',
    label: 'Arquivos & Cofre',
    subtitle: 'Logos, vídeos, trilhas & SFX',
    badge: 'Cofre',
    icon: FolderOpen,
    group: 'vault',
  },
];

const VALID_TABS = new Set<MediaHubTabId>(HUB_TABS.map((t) => t.id));

function MediaHubInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeBrand, brandLogoUrl, brandPalette, brandThemeEnabled, setBrandThemeEnabled } =
    useActiveBrand();

  const initialTab = (searchParams.get('tab') as MediaHubTabId) || 'effects';
  const [activeTab, setActiveTab] = useState<MediaHubTabId>(
    VALID_TABS.has(initialTab) ? initialTab : 'effects'
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab') as MediaHubTabId | null;
    if (paramTab && VALID_TABS.has(paramTab) && paramTab !== activeTab) {
      setActiveTab(paramTab);
    }
  }, [searchParams, activeTab]);

  const handleSelectTab = (tabId: MediaHubTabId) => {
    setActiveTab(tabId);
    router.replace(`/media?tab=${tabId}`, { scroll: false });
  };

  const piecesTabs = HUB_TABS.filter((t) => t.group === 'pieces');
  const vaultTabs = HUB_TABS.filter((t) => t.group === 'vault');

  return (
    <div className="min-h-[calc(100vh-4rem)] p-4 md:p-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* CONTAINER ESQUERDO — Menu Vertical Limpo das Peças do Quebra-Cabeça */}
        <aside className="w-full lg:w-[260px] shrink-0 lg:sticky lg:top-20 rounded-2xl border border-zinc-800/90 bg-[#0a0a0c] p-3.5 space-y-4">
          <div className="px-2 pt-1 pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                <FolderOpen className="w-4 h-4 text-gold-400" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-black text-white leading-tight">
                  Biblioteca de Mídia
                </h1>
                <p className="text-[10.5px] text-zinc-400 truncate">
                  Todas as peças dos seus vídeos
                </p>
              </div>
            </div>

            {/* Card da Marca Ativa + Seletor de Paleta nas Prévias (único controle em /media) */}
            <div className="mt-3 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-zinc-900 ring-1 ring-white/15 flex items-center justify-center overflow-hidden p-0 m-0 shrink-0">
                  {brandLogoUrl ? (
                    <img
                      src={brandLogoUrl}
                      alt={activeBrand?.name || 'Logo'}
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <Building2 className="w-4 h-4 text-zinc-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-zinc-100 truncate">
                    {activeBrand ? activeBrand.name : 'Sem marca ativa'}
                  </p>
                  <p className="text-[10px] text-zinc-400 truncate">
                    {activeBrand ? 'Troque no cabeçalho' : 'Selecione no topo'}
                  </p>
                </div>
                {activeBrand && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className="w-3 h-3 rounded-full border border-white/25"
                      style={{ backgroundColor: brandPalette.primary }}
                      title={`Primária: ${brandPalette.primary}`}
                    />
                    <span
                      className="w-3 h-3 rounded-full border border-white/25"
                      style={{ backgroundColor: brandPalette.accent }}
                      title={`Destaque: ${brandPalette.accent}`}
                    />
                  </div>
                )}
              </div>

              {activeBrand && (
                <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10.5px] font-bold text-zinc-200 block leading-tight">
                      Paleta nas prévias
                    </span>
                    <span className="text-[9.5px] text-zinc-500 block truncate">
                      {brandThemeEnabled ? 'Cores + Logo da marca' : 'Neutro (prata/cinza)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={brandThemeEnabled}
                    data-media-palette-switch="true"
                    onClick={() => setBrandThemeEnabled(!brandThemeEnabled)}
                    title="Ativar ou pausar a paleta da marca nas prévias da Biblioteca de Mídia"
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                      brandThemeEnabled ? 'bg-gold-400 justify-end' : 'bg-zinc-800 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-zinc-950 shadow" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Grupo 1: Peças Visuais de Vídeo */}
          <div className="space-y-1">
            <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5 mb-1.5">
              <Sparkles className="w-3 h-3" />
              Peças de Vídeo (Globais & Marca)
            </p>
            {piecesTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-left transition-all border ${
                    isActive
                      ? 'bg-gradient-to-r from-gold-600/20 to-gold-500/10 text-white border-gold-500/40 shadow-inner'
                      : 'bg-transparent text-zinc-400 border-transparent hover:bg-zinc-900/80 hover:text-zinc-100'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-gold-500/20 text-gold-300' : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold truncate">{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold ${
                          isActive
                            ? 'bg-gold-500/25 text-gold-200'
                            : 'bg-zinc-900 text-zinc-400'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-500 block truncate">{tab.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Grupo 2: Arquivos & Cofre */}
          <div className="space-y-1 pt-2 border-t border-zinc-800/80">
            <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              Arquivos & Storage
            </p>
            {vaultTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-left transition-all border ${
                    isActive
                      ? 'bg-gradient-to-r from-gold-600/20 to-gold-500/10 text-white border-gold-500/40 shadow-inner'
                      : 'bg-transparent text-zinc-400 border-transparent hover:bg-zinc-900/80 hover:text-zinc-100'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-gold-500/20 text-gold-300' : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold truncate">{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold ${
                          isActive
                            ? 'bg-gold-500/25 text-gold-200'
                            : 'bg-zinc-900 text-zinc-400'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-500 block truncate">{tab.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* CONTAINER DIREITO — Conteúdo Renderizado da Aba Ativa */}
        <section className="flex-1 min-w-0 w-full rounded-2xl border border-zinc-800/80 bg-[#070709] p-4 md:p-6 [&>.embedded-panel>div]:!p-0 [&>.embedded-panel>div]:!max-w-none">
          <MediaHubProvider>
            {activeTab === 'files' && <MediaFilesVaultPanel />}
            {activeTab === 'effects' && (
              <div className="embedded-panel">
                <EffectsPage />
              </div>
            )}
            {activeTab === 'animated-texts' && (
              <div className="embedded-panel">
                <AnimatedTextsPage />
              </div>
            )}
            {activeTab === 'styles' && (
              <div className="embedded-panel">
                <VisualStylesPage />
              </div>
            )}
            {activeTab === 'worlds' && (
              <div className="embedded-panel">
                <WorldsPage />
              </div>
            )}
            {activeTab === 'objects' && (
              <div className="embedded-panel">
                <ObjectsPage />
              </div>
            )}
            {activeTab === 'characters' && (
              <div className="embedded-panel">
                <CharactersPage />
              </div>
            )}
          </MediaHubProvider>
        </section>
      </div>
    </div>
  );
}

export default function MediaLibraryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center gap-2 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          Carregando Biblioteca de Mídia...
        </div>
      }
    >
      <MediaHubInner />
    </Suspense>
  );
}
