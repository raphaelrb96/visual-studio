'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldCheck, Loader2, Lock } from 'lucide-react';

interface AdminAuthGuardProps {
  children: React.ReactNode;
}

export function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'authorized' | 'denied'>('checking');

  useEffect(() => {
    let cancelled = false;
    setStatus('checking');

    fetch('/api/admin/session', { cache: 'no-store' })
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          setStatus('authorized');
          return;
        }
        setStatus('denied');
        if (res.status === 401) {
          router.replace('/login');
        } else {
          router.replace('/dashboard');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('denied');
          router.replace('/login');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (status !== 'authorized') {
    return (
      <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950/90 p-7 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
            {status === 'denied' ? <Lock className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
          </div>
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">
              Video Turbo Admin Guard
            </p>
            <h2 className="text-base font-black text-white">
              {status === 'denied'
                ? 'Acesso restrito a Super Admin'
                : 'Verificando credenciais Super Admin...'}
            </h2>
            <p className="text-xs text-zinc-400">
              {status === 'denied'
                ? 'Redirecionando para fora do painel administrativo.'
                : 'Validando sessão autenticada e permissão exclusiva.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-zinc-500 pt-1">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            <span>Check-in de segurança</span>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
