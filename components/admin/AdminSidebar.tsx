'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Box,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Film,
  Flag,
  FolderOpen,
  Globe,
  LayoutDashboard,
  Palette,
  PanelLeftClose,
  Plug,
  ShieldCheck,
  Sparkles,
  Type,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import type { AdminRole } from '@/lib/admin/rbac';

interface AdminSidebarProps {
  adminName: string;
  adminRole: AdminRole;
}

const NAV_GROUPS = [
  {
    label: 'Operação',
    items: [
      { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { href: '/admin/metrics', label: 'Métricas & Dados', icon: BarChart3, prefix: '/admin/metrics' },
      { href: '/admin/jobs', label: 'Trabalhos & Workers', icon: Activity, prefix: '/admin/jobs' },
    ],
  },
  {
    label: 'Estúdio & Catálogo (v12)',
    items: [
      { href: '/admin/catalog/models', label: 'Modelos de Vídeo', icon: Film, prefix: '/admin/catalog/models' },
      { href: '/admin/catalog/effects', label: 'Efeitos Visuais', icon: Sparkles, prefix: '/admin/catalog/effects' },
      { href: '/admin/catalog/worlds', label: 'Ambientes 2D/2.5D', icon: Globe, prefix: '/admin/catalog/worlds' },
      { href: '/admin/catalog/characters', label: 'Personagens 2D', icon: UserRound, prefix: '/admin/catalog/characters' },
      { href: '/admin/catalog/objects', label: 'Objetos 2D', icon: Box, prefix: '/admin/catalog/objects' },
      { href: '/admin/catalog/styles', label: 'Temas & Estilos (33)', icon: Palette, prefix: '/admin/catalog/styles' },
      { href: '/admin/catalog/animated-texts', label: 'Textos Animados', icon: Type, prefix: '/admin/catalog/animated-texts' },
    ],
  },
  {
    label: 'Mídia & Contas',
    items: [
      { href: '/admin/media', label: 'Mídia & Storage', icon: FolderOpen, prefix: '/admin/media' },
      { href: '/admin/users', label: 'Usuários & Planos', icon: Users, prefix: '/admin/users' },
    ],
  },
  {
    label: 'Governança & Infra',
    items: [
      { href: '/admin/integrations', label: 'Integrações & APIs', icon: Plug, prefix: '/admin/integrations' },
      { href: '/admin/ia/analise', label: 'IA & Custos', icon: Cpu, prefix: '/admin/ia' },
      { href: '/admin/financeiro/controle-de-caixa', label: 'Financeiro & Caixa', icon: Wallet, prefix: '/admin/financeiro' },
      { href: '/admin/ledger', label: 'Data Ledger', icon: BookOpen, prefix: '/admin/ledger' },
      { href: '/admin/flags', label: 'Feature Flags', icon: Flag, prefix: '/admin/flags' },
    ],
  },
];

export function AdminSidebar({ adminName, adminRole }: AdminSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`${
        collapsed ? 'w-16' : 'w-64'
      } shrink-0 border-r border-zinc-800 bg-zinc-950 text-zinc-100 flex flex-col min-h-screen transition-all duration-200`}
    >
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight truncate">Video Turbo</p>
              <p className="text-[10px] text-emerald-400 font-semibold uppercase tracking-wider">
                Admin Studio v12
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 shrink-0"
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 p-2.5 space-y-4 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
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
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-zinc-800 space-y-2">
        {!collapsed && (
          <div className="px-2">
            <p className="text-xs font-medium text-zinc-200 truncate">{adminName}</p>
            <p className="text-[10px] text-zinc-500 uppercase tracking-wider">{adminRole}</p>
          </div>
        )}
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors"
          title="Voltar ao Studio"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>Voltar ao Studio</span>}
        </Link>
      </div>
    </aside>
  );
}
