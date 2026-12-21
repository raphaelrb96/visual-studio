'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FolderOpen,
  Layers,
  ArrowLeftRight,
  Type,
  Globe,
  Box,
  UserRound,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { MediaHubProvider } from '@/components/studio/MediaHubContext';
import MediaFilesVaultPanel from '@/components/studio/MediaFilesVaultPanel';
import MediaTransitionsPanel from '@/components/studio/MediaTransitionsPanel';
import EffectsPage from '@/app/(dashboard)/effects/page';
import AnimatedTextsPage from '@/app/(dashboard)/animated-texts/page';
import WorldsPage from '@/app/(dashboard)/worlds/page';
import ObjectsPage from '@/app/(dashboard)/objects/page';
import CharactersPage from '@/app/(dashboard)/characters/page';

export type MediaHubTabId =
  | 'files'
  | 'effects'
  | 'transitions'
  | 'animated-texts'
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
    badge: '64',
    icon: Layers,
    group: 'pieces',
  },
  {
    id: 'transitions',
    label: 'Transições',
    subtitle: 'Whip, Peel, Matte, Wipe & Blur',
    badge: '16',
    icon: ArrowLeftRight,
    group: 'pieces',
  },
  {
    id: 'animated-texts',
    label: 'Textos Animados',
    subtitle: 'Legendas, títulos e TTS',
    badge: '18',
    icon: Type,
    group: 'pieces',
  },
  {
    id: 'worlds',
    label: 'Ambientes',
    subtitle: 'Cenários paralaxe & IA',
    badge: '12',
    icon: Globe,
    group: 'pieces',
  },
  {
    id: 'objects',
    label: 'Objetos',
    subtitle: 'Ilustrações + 200k CC0',
    badge: '25+',
    icon: Box,
    group: 'pieces',
  },
  {
    id: 'characters',
    label: 'Personagens',
    subtitle: 'Elenco + 6 visemas PT-BR',
    badge: '16+',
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
          <div className="px-2 pt-1 pb-2.5 border-b border-zinc-800/80">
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
            <div className="mt-3 p-2.5 rounded-xl bg-gold-500/10 border border-gold-500/25 text-[10.5px] text-gold-200 leading-relaxed">
              <strong className="text-gold-300">Favoritos & Essenciais:</strong> Apenas os arquivos de{' '}
              <strong>Áudio/SFX, Trilhas, Imagens e Vídeos</strong> marcados como favoritos são enviados para o Planejamento e Trabalho (com substituição automática por tipo de SFX).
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
            {activeTab === 'transitions' && <MediaTransitionsPanel />}
            {activeTab === 'animated-texts' && (
              <div className="embedded-panel">
                <AnimatedTextsPage />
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
