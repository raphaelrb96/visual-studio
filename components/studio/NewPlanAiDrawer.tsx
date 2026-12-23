'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Send, Sparkles, X, Bot, User } from 'lucide-react';

import type { AiProviderProfile } from '@/types/ai';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
}

interface NewPlanAiDrawerProps {
  open: boolean;
  onClose: () => void;
  uid: string;
  brandId: string;
  brandName?: string;
  isAdmin?: boolean;
  title?: string;
  actionLabel?: string;
  onConfirmExecute?: (opts: {
    providerProfile: AiProviderProfile;
    llmModel: string;
    userObservations: string;
  }) => Promise<void> | void;
}

export function NewPlanAiDrawer({
  open,
  onClose,
  uid,
  brandId,
  brandName,
  isAdmin = false,
  title = 'Assistente IA',
  actionLabel = 'Executar com IA',
  onConfirmExecute,
}: NewPlanAiDrawerProps) {
  const router = useRouter();
  const [drawerMode, setDrawerMode] = useState<'chat' | 'quick'>('chat');
  const [input, setInput] = useState('');
  const [providerProfile, setProviderProfile] = useState<AiProviderProfile>(
    isAdmin ? 'gemini_platform' : 'self_hosted_oss'
  );
  const [llmModel, setLlmModel] = useState<string>(isAdmin ? 'gemini-2.5-flash' : 'qwen3-coder');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Olá! Me conte sua ideia para o novo vídeo${brandName ? ` da marca ${brandName}` : ''}. Vou estruturar a narrativa completa, escolher o estilo visual e montar todas as cenas automaticamente para você.`,
    },
  ]);

  if (!open) return null;

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const idea = input.trim();
    if (!idea && !onConfirmExecute) return;
    if (loading) return;

    if (onConfirmExecute) {
      setLoading(true);
      setMessages((prev) => [
        ...prev,
        ...(idea ? [{ id: `u_${Date.now()}`, role: 'user' as const, text: idea }] : []),
        {
          id: `s_${Date.now()}`,
          role: 'assistant',
          text: `Iniciando execução com ${llmModel}... Aplicando suas observações principais ao final do prompt.`,
        },
      ]);
      try {
        await onConfirmExecute({ providerProfile, llmModel, userObservations: idea });
        setInput('');
        onClose();
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!uid || !brandId) {
      setMessages((prev) => [
        ...prev,
        { id: `err_${Date.now()}`, role: 'assistant', text: 'Selecione uma marca antes de iniciar o planejamento.' },
      ]);
      return;
    }

    setInput('');
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: idea },
      {
        id: `s1_${Date.now()}`,
        role: 'assistant',
        text: 'Perfeito! Estou analisando sua ideia, consultando o catálogo da marca e escrevendo a narrativa completa sem cortes...',
      },
    ]);

    const t1 = setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `s2_${Date.now()}`,
          role: 'assistant',
          text: 'Estruturando o storyboard cena por cena, escolhendo estilo visual, efeitos e efeitos sonoros sincronizados...',
        },
      ]);
    }, 3200);

    try {
      const res = await fetch('/api/studio/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid,
          brandId,
          promptText: `Crie um planejamento completo de vídeo em português (PT-BR) baseado na ideia do usuário: "${idea}". Preencha título, narrativa completa contínua, estilo visual coerente e lista detalhada de cenas.`,
          title: idea.slice(0, 60),
          idea,
          durationSec: 30,
          sceneDurationSec: 5,
          aspectRatio: '9:16',
          fps: 30,
          includeBgm: true,
          providerProfile,
          llmModel,
          isAdmin,
        }),
      });
      clearTimeout(t1);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.planId) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            text: data?.error || 'Não foi possível gerar o planejamento agora. Tente novamente.',
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ok_${Date.now()}`,
          role: 'assistant',
          text: 'Planejamento pronto e salvo! Abrindo o editor completo já preenchido para você revisar...',
        },
      ]);

      const basePath = isAdmin ? '/admin/create' : '/create';
      setTimeout(() => {
        onClose();
        router.push(`${basePath}/${encodeURIComponent(data.planId)}?brand=${encodeURIComponent(brandId)}`);
      }, 650);
    } catch {
      clearTimeout(t1);
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: 'Falha de conexão com a API de planejamento. Tente novamente.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-lg h-full bg-[#09090b] border-l border-zinc-800 flex flex-col shadow-2xl">
        {/* Cabeçalho Fixo */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gold-500/15 border border-gold-500/35 flex items-center justify-center text-gold-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">{title}</h3>
              <p className="text-[11px] text-zinc-400">
                Escolha o motor, envie sua ideia e aguarde o redirecionamento
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerMode('chat')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                drawerMode === 'chat' ? 'bg-gold-500 text-black' : 'bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              Chat Livre
            </button>
            <button
              type="button"
              onClick={() => setDrawerMode('quick')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                drawerMode === 'quick' ? 'bg-gold-500 text-black' : 'bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              Ação Rápida
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Seletor de Motor & Modelo de IA */}
        <div className="px-5 py-2.5 border-b border-zinc-800/80 bg-zinc-950/70 flex flex-wrap items-center gap-2">
          <select
            value={providerProfile}
            onChange={(e) => {
              const p = e.target.value as AiProviderProfile;
              setProviderProfile(p);
              setLlmModel(p === 'self_hosted_oss' ? 'qwen3-coder' : 'gemini-2.5-flash');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-200 focus:outline-none focus:border-gold-500/60"
          >
            <option value="self_hosted_oss">API Interna GPU (Open-Source)</option>
            <option value="gemini_byok">Gemini (Chave Própria)</option>
            {isAdmin && <option value="gemini_platform">Gemini Plataforma (ADM)</option>}
          </select>

          <select
            value={llmModel}
            onChange={(e) => setLlmModel(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-amber-300 focus:outline-none focus:border-gold-500/60"
          >
            {providerProfile === 'self_hosted_oss' ? (
              <>
                <option value="qwen3-coder">qwen3-coder</option>
                <option value="qwen3-14b">qwen3-14b</option>
                <option value="deepseek-v4">deepseek-v4</option>
                <option value="llama-3.1-8b-instruct">llama-3.1-8b-instruct</option>
                <option value="mistral-nemo-12b">mistral-nemo-12b</option>
              </>
            ) : (
              <>
                <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
              </>
            )}
          </select>
        </div>

        {/* Corpo: Modo Chat Livre ou Modo Ação Rápida */}
        {drawerMode === 'chat' ? (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.map((m) => (
                <div key={m.id} className={`flex items-start gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && (
                    <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-gold-500 text-black font-semibold rounded-br-sm'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-7 h-7 rounded-lg bg-gold-500/20 border border-gold-500/40 flex items-center justify-center text-gold-300 shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2 text-xs text-gold-400 pl-9">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Processando com {llmModel}...</span>
                </div>
              )}
            </div>

            {/* Input Fixo no Rodapé (mais alto para prompt livre) */}
            <form onSubmit={handleSend} className="p-4 border-t border-zinc-800 bg-zinc-950/95 shrink-0">
              <div className="flex items-end gap-2">
                <textarea
                  rows={4}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  disabled={loading}
                  placeholder="Descreva sua ideia de vídeo ou instrução livre para a IA..."
                  className="flex-1 resize-none rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/60"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="px-4 py-3 rounded-xl bg-gold-500 hover:bg-gold-400 disabled:opacity-40 text-black font-black text-xs flex items-center gap-1.5 transition shrink-0"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Enviar</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2">
                <div className="text-xs font-bold text-white">Modo Ação Rápida</div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Dispare a criação do planejamento diretamente usando o motor <span className="text-amber-300 font-semibold">{llmModel}</span> sem precisar digitar no chat.
                </p>
              </div>
            </div>
            {/* Footer Fixo com Botões de Ação */}
            <div className="p-4 border-t border-zinc-800 bg-zinc-950/95 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSend()}
                className="px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{actionLabel}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
