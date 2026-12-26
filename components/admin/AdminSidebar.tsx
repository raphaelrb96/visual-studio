'use client';

import { BrandLogoIcon } from '@/components/BrandLogoIcon';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  BookOpen,
  Braces,
  Box,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Cpu,
  FileCode2,
  Film,
  Flag,
  FolderOpen,
  Globe,
  HeartPulse,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Network,
  Palette,
  PanelLeftClose,
  Plug,
  RefreshCw,
  Settings,
  Shield,
  Sliders,
  Tag,
  Webhook,
  ShieldCheck,
  Sparkles,
  Type,
  UserRound,
  Users,
  Video,
  Wallet,
  Zap,
} from 'lucide-react';
import type { AdminRole } from '@/lib/admin/rbac';
import { useAuth } from '@/app/lib/AuthContext';

interface AdminSidebarProps {
  adminName: string;
  adminRole: AdminRole;
}

const NAV_GROUPS = [
  {
    label: 'Visão Geral',
    items: [
      { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { href: '/admin/metrics', label: 'Métricas & Dados', icon: BarChart3, prefix: '/admin/metrics' },
    ],
  },
  {
    label: 'Produção de Vídeos',
    items: [
      { href: '/admin/planning', label: 'Planejamentos', icon: CalendarClock, prefix: '/admin/planning' },
      { href: '/admin/planning/queue', label: 'Fila de Planejamento', icon: Activity, prefix: '/admin/planning/queue' },
      { href: '/admin/jobs', label: 'Trabalhos', icon: Activity, prefix: '/admin/jobs' },
      { href: '/admin/videos', label: 'Vídeos Gerados', icon: Video, prefix: '/admin/videos' },
    ],
  },
  {
    label: 'Artefatos Digitais',
    items: [
      { href: '/admin/catalog/models', label: 'Modelos de Vídeo', icon: Film, prefix: '/admin/catalog/models' },
      { href: '/admin/catalog/effects', label: 'Efeitos Visuais', icon: Sparkles, prefix: '/admin/catalog/effects' },
      { href: '/admin/catalog/worlds', label: 'Ambientes 2D/2.5D', icon: Globe, prefix: '/admin/catalog/worlds' },
      { href: '/admin/catalog/characters', label: 'Personagens 2D', icon: UserRound, prefix: '/admin/catalog/characters' },
      { href: '/admin/catalog/objects', label: 'Objetos 2D', icon: Box, prefix: '/admin/catalog/objects' },
      { href: '/admin/catalog/styles', label: 'Temas & Estilos (41)', icon: Palette, prefix: '/admin/catalog/styles' },
      { href: '/admin/catalog/animated-texts', label: 'Textos Animados', icon: Type, prefix: '/admin/catalog/animated-texts' },
    ],
  },
  {
    label: 'Mídia & Storage',
    items: [
      { href: '/admin/media', label: 'Mídia & Storage', icon: FolderOpen, prefix: '/admin/media' },
      { href: '/admin/cache', label: 'Cache & Modelos GPU', icon: RefreshCw, prefix: '/admin/cache' },
    ],
  },
  {
    label: 'IA & Prompts',
    items: [
      { href: '/admin/prompts', label: 'Prompt Studio', icon: FileCode2, prefix: '/admin/prompts' },
      { href: '/admin/ia/playground', label: 'Playground da API', icon: Sparkles, prefix: '/admin/ia/playground' },
      { href: '/admin/ia/analise', label: 'Análise & Custos', icon: Cpu, prefix: '/admin/ia/analise' },
      { href: '/admin/ia/extrato', label: 'Extrato de IA', icon: Wallet, prefix: '/admin/ia/extrato' },
      { href: '/admin/ia/logs', label: 'Logs de IA', icon: BookOpen, prefix: '/admin/ia/logs' },
      { href: '/admin/ia/modelos', label: 'Modelos & Preços', icon: Sliders, prefix: '/admin/ia/modelos' },
    ],
  },
  {
    label: 'API & Integrações',
    items: [
      { href: '/admin/api-keys', label: 'API Keys Globais', icon: KeyRound, prefix: '/admin/api-keys' },
      { href: '/admin/integrations', label: 'Integrações & Cofre', icon: Plug, prefix: '/admin/integrations' },
      { href: '/admin/webhooks', label: 'Webhooks & Alertas', icon: Webhook, prefix: '/admin/webhooks' },
    ],
  },
  {
    label: 'Financeiro & Contas',
    items: [
      { href: '/admin/financeiro/controle-de-caixa', label: 'Controle de Caixa', icon: Wallet, prefix: '/admin/financeiro/controle-de-caixa' },
      { href: '/admin/financeiro/movimentacoes', label: 'Livro-Caixa', icon: BookOpen, prefix: '/admin/financeiro/movimentacoes' },
      { href: '/admin/users', label: 'Usuários & Contas', icon: Users, prefix: '/admin/users' },
      { href: '/admin/plans', label: 'Planos & Feature Flags', icon: Flag, prefix: '/admin/plans' },
    ],
  },
  {
    label: 'Governança & Sistema',
    items: [
      { href: '/admin/cloud', label: 'Diagnóstico Cloud', icon: Activity, prefix: '/admin/cloud' },
      { href: '/admin/health', label: 'Saúde do Sistema', icon: HeartPulse, prefix: '/admin/health' },
      { href: '/admin/ledger', label: 'Data Ledger', icon: BookOpen, prefix: '/admin/ledger' },
      { href: '/admin/schema', label: 'Estrutura de Dados', icon: Braces, prefix: '/admin/schema' },
      { href: '/admin/code-graph', label: 'Code Graph', icon: Network, prefix: '/admin/code-graph' },
      { href: '/admin/releases', label: 'Changelog & Releases', icon: Tag, prefix: '/admin/releases' },
      { href: '/admin/settings', label: 'Configurações Globais', icon: Settings, prefix: '/admin/settings' },
    ],
  },
];

export function AdminSidebar({ adminName, adminRole }: AdminSidebarProps) {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Visão Geral': true,
    'Produção de Vídeos': true,
  });

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const parts = pathname.split('/').filter(Boolean);
  const isImmersiveEditor =
    (parts[0] === 'admin' && parts[1] === 'catalog' && parts.length >= 4) ||
    (parts[0] === 'admin' && parts[1] === 'create' && parts.length >= 2) ||
    (parts[0] === 'admin' && parts[1] === 'engine' && parts.length >= 3) ||
    (parts[0] === 'admin' && parts[1] === 'code-graph');

  if (isImmersiveEditor) {
    return null;
  }

  return (
    <aside
      className={`${
        collapsed ? 'w-20' : 'w-64'
      } h-screen shrink-0 sticky top-0 z-30 bg-[#0a0a0a]/95 backdrop-blur-xl border-r border-zinc-800/80 text-zinc-100 flex flex-col overflow-hidden transition-all duration-300`}
    >
      {/* Header Fixo */}
      <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between gap-2 shrink-0">
        <Link href="/admin" className="flex items-center gap-3 min-w-0 group">
          <div className="w-10 h-10 rounded-xl bg-[#F5B800] flex items-center justify-center shadow-lg shadow-[#F5B800]/20 shrink-0 group-hover:scale-105 transition-transform">
            <BrandLogoIcon className="w-7 h-7 text-[#0D0E12]" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="font-black text-base tracking-tight text-white block leading-none truncate">
                VideoTurbo
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-gold-400 mt-1 block truncate">
                Admin Studio
              </span>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-gold-400 hover:bg-zinc-900/90 border border-transparent hover:border-gold-500/20 shrink-0 transition-colors"
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Navegação com Scroll Interno Independente (8 Grupos Expansíveis estilo Firebase) */}
      <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 space-y-2.5">
        {NAV_GROUPS.map((group) => {
          const hasActiveChild = group.items.some((item) =>
            item.exact
              ? pathname === item.href
              : pathname === item.href || (item.prefix && pathname.startsWith(item.prefix))
          );
          const isOpen = collapsed || hasActiveChild || Boolean(openGroups[group.label]);

          return (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 hover:text-gold-300 hover:bg-zinc-900/60 transition-colors"
              >
                <span>{group.label}</span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                )}
              </button>
            )}
            {isOpen && group.items.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href ||
                  (item.prefix && pathname.startsWith(item.prefix));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center ${
                    collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                  } py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-gold-600/20 to-gold-500/10 text-gold-300 border border-gold-500/30 shadow-inner'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-gold-400' : 'text-zinc-500'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
          );
        })}
      </nav>

      {/* Rodapé Fixo */}
      <div className="p-3.5 border-t border-zinc-800/80 bg-[#080808] shrink-0">
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'}`}>
          {!collapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gold-500/10 border border-gold-500/25 flex items-center justify-center text-gold-400 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-100 truncate">{adminName}</p>
                <p className="text-[10px] font-bold text-gold-400/90 uppercase tracking-wider truncate">
                  {adminRole}
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => signOut()}
            title="Sair da conta"
            className="p-2 rounded-lg text-zinc-400 hover:text-gold-400 hover:bg-zinc-900 border border-transparent hover:border-gold-500/20 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
