'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Lock, Mail, User, ArrowRight, CheckCircle2, ShieldCheck, Zap, Check } from 'lucide-react';
import { useAuth } from '../../lib/AuthContext';
import { BrandLogoIcon } from '@/components/BrandLogoIcon';
import { FuturisticBackdrop } from '@/components/landing/FuturisticBackdrop';
import { SpotlightGlassCard } from '@/components/landing/SpotlightGlassCard';
import { GoldMetallicText } from '@/components/landing/HardwareShell';
import { formatCentsBRL, getPlanById } from '@/src/config/plans';

function RegisterContent() {
  const searchParams = useSearchParams();
  const planId = searchParams.get('plan') || '';
  const selectedPlan = planId ? getPlanById(planId) : undefined;

  const { signUp, signInWithGoogle, loading } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('A senha deve ter no mínimo 8 caracteres.');
      return;
    }
    try {
      await signUp(email, password, name);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('email-already-in-use')) {
        setError('Este e-mail já está cadastrado em outra conta.');
      } else if (msg.includes('weak-password')) {
        setError('Senha muito fraca. Utilize números, letras e símbolos.');
      } else if (msg.includes('invalid-email')) {
        setError('E-mail inválido.');
      } else {
        setError('Erro ao criar conta. Tente novamente ou use o login social.');
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Falha ao conectar com o Google. Tente novamente.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-[#040406] relative overflow-hidden selection:bg-gold-500 selection:text-black">
      <FuturisticBackdrop />

      <div className="w-full max-w-5xl z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Lado Esquerdo: Marca Vídeo Turbo + Resumo do Plano Selecionado */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between space-y-6 pr-2">
          <div>
            <Link href="/" className="inline-flex items-center gap-3 group mb-8">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-white/10 via-zinc-900 to-black border border-white/15 group-hover:border-gold-400/70 flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.2)] transition-all">
                <BrandLogoIcon className="w-5 h-5 text-gold-400" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">Vídeo Turbo</span>
            </Link>

            <h1 className="text-3xl font-bold text-white tracking-tight leading-snug">
              Comece a produzir{' '}
              <GoldMetallicText>vídeos com qualidade de estúdio</GoldMetallicText> hoje mesmo.
            </h1>
            <p className="mt-3 text-zinc-400 text-sm leading-relaxed">
              Crie sua conta em segundos para acessar seu estúdio, acompanhar créditos e gerenciar suas entregas.
            </p>
          </div>

          {selectedPlan ? (
            <SpotlightGlassCard beam accent="gold" className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-400">
                  PLANO SELECIONADO
                </span>
                <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-gold-500 text-black font-bold">
                  {selectedPlan.billing === 'monthly' ? 'Mensal' : 'Pagamento Único'}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-bold text-white">{selectedPlan.name}</h2>
                <span className="text-xl font-mono font-black text-gold-400">
                  {formatCentsBRL(selectedPlan.priceCents)}
                  {selectedPlan.billing === 'monthly' ? '/mês' : ''}
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-300 pt-2 border-t border-white/10">
                {selectedPlan.features.slice(0, 3).map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </SpotlightGlassCard>
          ) : (
            <div className="space-y-4 pt-4 border-t border-white/10">
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-gold-500/15 text-gold-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-200">Acesso Imediato</p>
                  <p className="text-[11px] text-zinc-400">Crie sua conta em menos de 30 segundos.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-gold-500/15 text-gold-400 shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-200">Estúdio 100% em Nuvem</p>
                  <p className="text-[11px] text-zinc-400">Pronto para Reels, TikTok, Shorts e YouTube.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Lado Direito: Formulário Glassmórfico */}
        <div className="lg:col-span-7 w-full max-w-md mx-auto">
          <div className="lg:hidden text-center mb-6">
            <Link href="/" className="inline-flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-white/15 flex items-center justify-center">
                <BrandLogoIcon className="w-5 h-5 text-gold-400" />
              </div>
              <span className="text-xl font-bold text-white">Vídeo Turbo</span>
            </Link>
          </div>

          <SpotlightGlassCard accent="gold" className="p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white tracking-tight">Criar Conta</h2>
              <p className="text-xs text-zinc-400 mt-1">
                {selectedPlan
                  ? `Cadastre-se para ativar o plano ${selectedPlan.name}`
                  : 'Leva menos de 30 segundos'}
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading}
              className="w-full py-3 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/15 text-white font-medium text-sm flex items-center justify-center gap-3 transition-all disabled:opacity-50 mb-5 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{googleLoading ? 'Conectando...' : 'Continuar com Google'}</span>
            </button>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center text-[10px] font-mono uppercase tracking-widest">
                <span className="bg-[#0c0c10] px-3 text-zinc-500">ou com e-mail</span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Nome completo</label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/50 border border-white/10 focus:border-gold-400/70 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">E-mail</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@empresa.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/50 border border-white/10 focus:border-gold-400/70 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/50 border border-white/10 focus:border-gold-400/70 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="cta-shimmer w-full py-3.5 rounded-xl bg-gradient-to-b from-[#e5b84b] via-[#d49e2a] to-[#b58118] text-black font-mono text-xs uppercase tracking-[0.16em] font-extrabold flex items-center justify-center gap-2 shadow-[0_6px_24px_rgba(212,175,55,0.3)] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? 'Criando conta...' : 'Criar Minha Conta'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-between text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-gold-400" />
                Dados protegidos
              </span>
              <Link href="/login" className="text-gold-400 hover:text-gold-300 font-semibold">
                Já tenho conta →
              </Link>
            </div>
          </SpotlightGlassCard>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#040406]" />}>
      <RegisterContent />
    </Suspense>
  );
}
