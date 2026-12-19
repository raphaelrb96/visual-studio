'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Loader2, Lock } from 'lucide-react';
import { auth } from '@/app/lib/firebase';

interface AdminAuthGuardProps {
  children: React.ReactNode;
}

export function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'authorized' | 'denied'>('authorized');
  const checkedRef = useRef(false);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    let cancelled = false;

    const verifyAndRefresh = async () => {
      try {
        let res = await fetch('/api/admin/session', { cache: 'no-store' });
        if (!res.ok && res.status === 401 && auth.currentUser) {
          const freshToken = await auth.currentUser.getIdToken(true);
          if (freshToken) {
            await fetch('/api/auth/token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: freshToken }),
            });
            res = await fetch('/api/admin/session', { cache: 'no-store' });
          }
        }
        if (cancelled) return;
        if (res.ok) {
          setStatus('authorized');
          return;
        }
        setStatus('denied');
        if (res.status === 401) {
          await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
          router.replace('/login');
        } else {
          router.replace('/dashboard');
        }
      } catch {
        // Erro de rede transitório: mantém sessão já validada no server layout
      }
    };

    verifyAndRefresh();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (status !== 'authorized') {
    return (
      <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm rounded-2xl border border-gold-500/25 bg-[#111111]/90 backdrop-blur-xl p-7 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-gold-600/25 to-gold-400/15 border border-gold-500/35 flex items-center justify-center text-gold-400">
            {status === 'denied' ? <Lock className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
          </div>
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gold-400">
              VideoTurbo Admin Guard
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
            <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
            <span>Check-in de segurança</span>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
