'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Zap,
  Sparkles,
  Layers,
  FolderOpen,
  Building2,
  Video,
  ArrowRight,
  Copy,
  Check,
  Trash2,
  Loader2,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import {
  PromptProjectRecord,
  deletePromptProject,
  listMediaAssets,
  listPromptProjects,
} from '@/app/lib/videoturbo-db';
import { subscribeUserBrands } from '@/lib/brands-db';
import Workflow3DMap from '@/components/studio/Workflow3DMap';

export default function DashboardPage() {
  const { user } = useAuth();
  const userId = user?.uid || 'public_workspace';

  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<PromptProjectRecord[]>([]);
  const [mediaCount, setMediaCount] = useState(0);
  const [stylesCount, setStylesCount] = useState(0);
  const [videosCount, setVideosCount] = useState(0);
  const [brandsCount, setBrandsCount] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => setBrandsCount(list.length));
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      listPromptProjects(userId).catch(() => []),
      listMediaAssets(userId).catch(() => []),
      fetch('/api/studio/styles').then((r) => r.json()).catch(() => ({ styles: [] })),
      fetch('/api/studio/videos').then((r) => r.json()).catch(() => ({ videos: [] })),
    ])
      .then(([projList, mediaList, stylesData, videosData]) => {
        setProjects(projList);
        setMediaCount(mediaList.length);
        setStylesCount(Array.isArray(stylesData?.styles) ? stylesData.styles.length : 0);
        setVideosCount(Array.isArray(videosData?.videos) ? videosData.videos.length : 0);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  const handleCopyPrompt = (proj: PromptProjectRecord) => {
    navigator.clipboard.writeText(proj.promptText);
    setCopiedId(proj.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm('Remover este prompt salvo?')) return;
    try {
      await deletePromptProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch {}
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8">
      {/* Hero Banner */}
      <div className="p-7 rounded-3xl bg-gradient-to-br from-indigo-950/70 via-[#0d1528] to-[#090d18] border border-indigo-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xl">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs font-bold">
            <Zap className="w-3.5 h-3.5 fill-cyan-400" />
            <span>VideoTurbo • Estúdio Conectado ao Firebase</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            Olá, {user?.displayName || 'Criador'} — pronto para produzir?
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Gerencie suas marcas, suba mídias na nuvem, escolha modelos em prévia 9:16 e monte prompts completos para gerar seus vídeos.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href="/create"
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-600/25"
          >
            <Sparkles className="w-4 h-4" />
            <span>Novo Prompt de Vídeo</span>
          </Link>
          <Link
            href="/media"
            className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm flex items-center gap-2"
          >
            <FolderOpen className="w-4 h-4 text-cyan-400" />
            <span>Subir Mídias</span>
          </Link>
        </div>
      </div>

      {/* Mapa Visual 3D das 10 Etapas */}
      <Workflow3DMap />

      {/* KPIs Reais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Prompts Salvos',
            value: projects.length,
            href: '/create',
            icon: Sparkles,
            color: 'text-cyan-400 bg-cyan-500/15',
          },
          {
            label: 'Mídias na Biblioteca',
            value: mediaCount,
            href: '/media',
            icon: FolderOpen,
            color: 'text-indigo-400 bg-indigo-500/15',
          },
          {
            label: 'Modelos & Estilos',
            value: stylesCount,
            href: '/templates',
            icon: Layers,
            color: 'text-amber-400 bg-amber-500/15',
          },
          {
            label: 'Vídeos Prontos',
            value: videosCount,
            href: '/videos',
            icon: Video,
            color: 'text-emerald-400 bg-emerald-500/15',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 hover:border-slate-600 transition-all flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold text-slate-400">{kpi.label}</p>
                <p className="text-2xl font-black text-white mt-1">
                  {loading ? '—' : kpi.value}
                </p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${kpi.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Atalhos Rápidos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/templates"
          className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 hover:border-cyan-500/40 transition-all group space-y-1.5"
        >
          <div className="flex items-center justify-between text-white font-extrabold text-sm group-hover:text-cyan-300">
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              Modelos em Prévia Reels
            </span>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100" />
          </div>
          <p className="text-xs text-slate-400">
            Assista aos modelos reais em 9:16 antes de começar seu roteiro.
          </p>
        </Link>

        <Link
          href="/brands"
          className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 hover:border-indigo-500/40 transition-all group space-y-1.5"
        >
          <div className="flex items-center justify-between text-white font-extrabold text-sm group-hover:text-indigo-300">
            <span className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-400" />
              Marcas ({brandsCount})
            </span>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100" />
          </div>
          <p className="text-xs text-slate-400">
            Paletas, vozes e regras prontas para aplicar em 1 clique.
          </p>
        </Link>

        <Link
          href="/media"
          className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 hover:border-emerald-500/40 transition-all group space-y-1.5"
        >
          <div className="flex items-center justify-between text-white font-extrabold text-sm group-hover:text-emerald-300">
            <span className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-emerald-400" />
              Biblioteca de Mídias
            </span>
            <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100" />
          </div>
          <p className="text-xs text-slate-400">
            Guarde fotos de produtos, logos e trilhas direto no Firebase Storage.
          </p>
        </Link>
      </div>

      {/* Prompts / Projetos Recentes do Firestore */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-white">Prompts Salvos Recentemente</h2>
          <Link
            href="/create"
            className="text-xs font-bold text-cyan-400 hover:underline inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Criar novo</span>
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-slate-400 text-sm py-8">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
            <span>Buscando projetos no banco de dados...</span>
          </div>
        ) : projects.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#0c111e] border border-slate-800 text-center space-y-3">
            <p className="text-sm font-bold text-white">Nenhum prompt salvo no banco ainda</p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Abra o Gerador de Prompt, configure seu vídeo e clique em &quot;Salvar no Banco&quot; para manter seu histórico aqui.
            </p>
            <Link
              href="/create"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Criar meu primeiro prompt</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-cyan-300 text-[10px] font-bold">
                      {proj.styleName}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {proj.durationSec}s • {proj.mode === 'auto' ? 'Automático' : 'Manual'}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-white line-clamp-1">{proj.title}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2 font-mono">
                    {proj.promptText}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-800/80">
                  <button
                    onClick={() => handleCopyPrompt(proj)}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    {copiedId === proj.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Prompt</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => handleDeleteProject(proj.id)}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-800 text-slate-400 hover:text-rose-400"
                    title="Excluir"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
