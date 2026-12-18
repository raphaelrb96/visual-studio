'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Cpu,
  Wallet,
  BookOpen,
  Users,
  Activity,
  Layers,
  Flag,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import type { AdminRole } from '@/lib/admin/rbac';

interface AdminSidebarProps {
  adminName: string;
  adminRole: AdminRole;
}

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/ia/analise', label: 'IA & Custos', icon: Cpu, prefix: '/admin/ia' },
  {
    href: '/admin/financeiro/controle-de-caixa',
    label: 'Controle de Caixa',
    icon: Wallet,
    prefix: '/admin/financeiro',
  },
  { href: '/admin/ledger', label: 'Data Ledger', icon: BookOpen, prefix: '/admin/ledger' },
  { href: '/admin/users', label: 'Usuários & Planos', icon: Users, prefix: '/admin/users' },
  { href: '/admin/jobs', label: 'Jobs & Workers', icon: Activity, prefix: '/admin/jobs' },
  { href: '/admin/catalog/effects', label: 'Catálogo v8.0', icon: Layers, prefix: '/admin/catalog' },
  { href: '/admin/flags', label: 'Feature Flags', icon: Flag, prefix: '/admin/flags' },
];

export function AdminSidebar({ adminName, adminRole }: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="w-64 shrink-0 border-r border-zinc-800 bg-zinc-950 text-zinc-100 flex flex-col min-h-screen">
      <div className="p-5 border-b border-zinc-800 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold tracking-tight truncate">Video Turbo</p>
          <p className="text-[11px] text-emerald-400 font-medium uppercase tracking-wider">
            Admin Manager
          </p>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || (item.prefix && pathname.startsWith(item.prefix));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-zinc-800 space-y-3">
        <div className="px-2">
          <p className="text-xs font-medium text-zinc-200 truncate">{adminName}</p>
          <p className="text-[11px] text-zinc-500 uppercase tracking-wider">{adminRole}</p>
        </div>
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar ao Studio
        </Link>
      </div>
    </aside>
  );
}
