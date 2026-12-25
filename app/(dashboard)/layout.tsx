'use client';

import { BrandLogoIcon } from '@/components/BrandLogoIcon';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Zap,
  LayoutDashboard,
  Building2,
  Video,
  Clapperboard,
  Star,
  Activity,
  FolderOpen,
  CalendarClock,
  Settings,
  Menu,
  X,
  LogOut,
  Loader2,
  BookOpen,
  Palette,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { ActiveBrandProvider } from '@/app/lib/ActiveBrandContext';
import {
  loadUiPreferences,
  saveUiPreferences,
  subscribeActiveJob,
} from '@/lib/job-queue-db';
import { RenderJobRecord } from '@/types/job-queue';
import { DashboardTopNavbar } from '@/components/studio/DashboardTopNavbar';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Guia de Instruções', href: '/guide', icon: BookOpen },
  { label: 'Planejamentos', href: '/planning', icon: CalendarClock },
  { label: 'Trabalhos', href: '/engine', icon: Activity },
  { label: 'Vídeos Gerados', href: '/videos', icon: Video },
  { label: 'Modelos de Vídeo', href: '/templates', icon: Clapperboard },
  { label: 'Temas & Estilos', href: '/styles', icon: Palette },
  { label: 'Biblioteca de Mídia', href: '/media', icon: FolderOpen },
  { label: 'Minhas Marcas', href: '/brands', icon: Building2 },
  { label: 'Agentes e Skills', href: '/skills', icon: Star },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeJob, setActiveJob] = useState<RenderJobRecord | null>(null);
  const [roleStatus, setRoleStatus] = useState<'checking' | 'user' | 'superadmin'>('checking');

  useEffect(() => {
    if (!loading && !user) {
      fetch('/api/auth/logout', { method: 'POST' })
        .catch(() => {})
        .finally(() => {
          router.replace('/login');
        });
    }
  }, [loading, user, router]);

  // Isolamento estrito: superadmin nunca acessa páginas do modelo de usuário
  useEffect(() => {
    if (loading || !user) return;
    let cancelled = false;
    setRoleStatus('checking');

    (async () => {
      try {
        // Garante que o cookie `auth-token` do servidor esteja sincronizado com o token vivo do Firebase
        const freshToken = await user.getIdToken();
        if (freshToken) {
          await fetch('/api/auth/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: freshToken }),
          });
        }

        // Só redireciona para /admin quando o servidor confirmar a sessão superadmin (impede loop infinito)
        const res = await fetch('/api/admin/session', { cache: 'no-store' });
        if (res.ok) {
          if (!cancelled) {
            setRoleStatus('superadmin');
            router.replace('/admin');
          }
          return;
        }
      } catch {
        // segue como usuário comum
      }
      if (!cancelled) setRoleStatus('user');
    })();

    return () => {
      cancelled = true;
    };
  }, [loading, user, router]);

  useEffect(() => {
    if (!user?.uid) return;
    loadUiPreferences(user.uid).then((prefs) => {
      setIsCollapsed(Boolean(prefs.sidebarCollapsed));
    });

    const unsub = subscribeActiveJob(user.uid, (job) => {
      setActiveJob(job);
    });
    return () => unsub();
  }, [user?.uid]);

  const toggleCollapse = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    saveUiPreferences(user?.uid, { sidebarCollapsed: next });
  };

  const isImmersiveEditor =
    pathname === '/editor' ||
    pathname.startsWith('/editor/') ||
    pathname === '/video-editor' ||
    pathname.startsWith('/video-editor/') ||
    pathname.startsWith('/planning/editor') ||
    pathname.startsWith('/engine/');

  if (loading || !user || roleStatus !== 'user') {
    return (
      <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
        <p className="text-xs font-semibold text-zinc-400">
          {roleStatus === 'superadmin'
            ? 'Redirecionando Super Admin para o painel administrativo...'
            : 'Verificando sessão no VideoTurbo...'}
        </p>
      </div>
    );
  }

  if (isImmersiveEditor) {
    return (
      <ActiveBrandProvider uid={user.uid}>
        <div className="min-h-screen h-screen w-screen overflow-hidden bg-[#050505] text-zinc-100 flex flex-col">
          {children}
        </div>
      </ActiveBrandProvider>
    );
  }

  // Layout imersivo para Planejamento de Vídeo (/create e /create/[planId]) — sem sidebar nem navbar global
  if (pathname?.startsWith('/create')) {
    return (
      <ActiveBrandProvider uid={user.uid}>
        <div className="min-h-screen bg-[#050505] text-zinc-100">{children}</div>
      </ActiveBrandProvider>
    );
  }

  return (
    <ActiveBrandProvider uid={user.uid}>
      <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 border-b border-zinc-800 bg-[#0a0a0a]">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#F5B800] flex items-center justify-center shadow-lg shadow-[#F5B800]/20">
            <BrandLogoIcon className="w-7 h-7 text-[#0D0E12]" />
          </div>
          <span className="font-black text-lg tracking-tight text-white">VideoTurbo</span>
        </Link>
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 rounded-lg bg-zinc-800 text-zinc-300"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Fixed & Collapsible Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-screen z-40 bg-[#0a0a0a]/95 backdrop-blur-xl border-r border-zinc-800/80 flex flex-col justify-between transition-all duration-300 shrink-0 ${
          isCollapsed ? 'w-20 p-3' : 'w-64 p-5'
        } ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="overflow-y-auto overflow-x-hidden pr-0.5">
          {/* Logo */}
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} mb-7`}>
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F5B800] flex items-center justify-center shadow-lg shadow-[#F5B800]/20 shrink-0">
                <BrandLogoIcon className="w-7 h-7 text-[#0D0E12]" />
              </div>
              {!isCollapsed && (
                <div>
                  <span className="font-black text-lg tracking-tight text-white block leading-none">
                    VideoTurbo
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-gold-400 mt-1 block">
                    Motion Studio AI
                  </span>
                </div>
              )}
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== '/dashboard' && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center ${
                    isCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                  } py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-gold-600/20 to-gold-500/10 text-gold-300 border border-gold-500/30 shadow-inner'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-gold-400' : 'text-zinc-400'}`} />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer: Mini-Monitor + User */}
        <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
          {/* Mini-Monitor de Job Ativo */}
          <Link
            href="/engine"
            className={`block rounded-xl border transition-all ${
              activeJob
                ? 'bg-[#0a0a0a] border-gold-500/40 hover:border-gold-400/70'
                : 'bg-zinc-900/50 border-zinc-800/80 hover:border-zinc-700'
            } ${isCollapsed ? 'p-2 text-center' : 'p-3'}`}
            title={
              activeJob
                ? `Motor em Execução: ${activeJob.title} (${activeJob.progress}%) - ${activeJob.currentStep}`
                : 'Motor Parado'
            }
          >
            {isCollapsed ? (
              <div className="flex flex-col items-center gap-1">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    activeJob ? 'bg-gold-400 animate-pulse' : 'bg-zinc-600'
                  }`}
                />
                <span className="text-[10px] font-bold text-zinc-300">
                  {activeJob ? `${activeJob.progress}%` : 'PARADO'}
                </span>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="flex items-center gap-1.5 text-zinc-200 truncate">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        activeJob ? 'bg-gold-400 animate-pulse' : 'bg-zinc-600'
                      }`}
                    />
                    {activeJob ? 'Motor em Execução' : 'Motor Parado'}
                  </span>
                  {activeJob && (
                    <span className="text-gold-400 shrink-0 ml-2">{activeJob.progress}%</span>
                  )}
                </div>
                {activeJob ? (
                  <>
                    <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden mb-1">
                      <div
                        className="h-full bg-gradient-to-r from-gold-500 to-gold-400 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, activeJob.progress))}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-zinc-400 truncate">
                      {activeJob.title} • {activeJob.currentStep}
                    </p>
                  </>
                ) : (
                  <p className="text-[10px] text-zinc-500">Nenhum job em execução</p>
                )}
              </div>
            )}
          </Link>

          {/* User + SignOut */}
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between px-1'}`}>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-200 truncate">
                  {user.displayName || user.email || 'Usuário'}
                </p>
                <p className="text-[10px] text-zinc-500 truncate">UID: {user.uid.slice(0, 8)}...</p>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Link
                href="/settings"
                title="Configurações"
                className="p-2 rounded-lg text-zinc-400 hover:text-gold-400 hover:bg-zinc-800/70 transition-colors"
              >
                <Settings className="w-4 h-4" />
              </Link>
              <button
                onClick={() => signOut()}
                title="Sair"
                className="p-2 rounded-lg text-zinc-400 hover:text-zinc-400 hover:bg-zinc-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <DashboardTopNavbar
          uid={user.uid}
          isSidebarCollapsed={isCollapsed}
          onToggleSidebar={toggleCollapse}
        />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
    </ActiveBrandProvider>
  );
}
