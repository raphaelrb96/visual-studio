'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Palette,
  Video,
  MessageSquare,
  Sparkles,
  Globe,
  Mic,
  Film,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import {
  createUserBrand,
  deleteUserBrand,
  subscribeUserBrands,
  UserBrandKit,
} from '@/lib/brands-db';

export default function BrandsPage() {
  const { user } = useAuth();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);

  const [newName, setNewName] = useState('');
  const [newSegment, setNewSegment] = useState('');
  const [newTagline, setNewTagline] = useState('');
  const [newAccentColor, setNewAccentColor] = useState('#1C75BC');
  const [newWebsite, setNewWebsite] = useState('');
  const [newVoice, setNewVoice] = useState('pt-BR-AntonioNeural');

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      if (list.length > 0 && !list.some((b) => b.id === selectedId)) {
        setSelectedId(list[0].id);
      }
    });
    return () => unsub();
  }, [user?.uid, selectedId]);

  const brand = brands.find((b) => b.id === selectedId) || brands[0] || null;

  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !newName.trim()) return;

    const slug = newName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

    const id = await createUserBrand(user.uid, {
      name: newName.trim(),
      dirPath: `brands/${slug}`,
      accentColor: newAccentColor,
      tagline: newTagline.trim() || 'Brand Kit configurado no VideoTurbo.',
      segment: newSegment.trim() || 'Geral',
      ttsPronunciation: newName.trim(),
      website: newWebsite.trim() || undefined,
      defaultVoice: newVoice,
      defaultFormat: '1080x1920 (9:16)',
      defaultFps: 30,
      colors: {
        brand: [{ hex: newAccentColor, label: 'Primária' }],
        semantic: [
          { hex: '#10B981', label: 'Sucesso' },
          { hex: '#F59E0B', label: 'Alerta' },
        ],
        surfaces: [
          { hex: '#090D18', label: 'Fundo Escuro' },
          { hex: '#FFFFFF', label: 'Fundo Claro' },
        ],
      },
      typography: {
        display: 'Inter / Black',
        editorial: 'Inter / Bold',
        body: 'Inter / Regular',
        mono: 'JetBrains Mono',
      },
      videoPrefs: {
        pacing: 'Dinâmico (cortes a cada 2-3s)',
        approvedStyle: 'Kinetic Typography + B-Roll',
        subtitles: 'Legendas dinâmicas centralizadas',
        bgm: 'Lo-fi / Corporativo moderno',
        sfx: 'Whoosh e pop sutis',
        forbidden: 'Evitar texto pequeno ou baixo contraste',
      },
      valueProp: {
        pillars: [],
        steps: [],
        differentials: [],
      },
      communication: {
        tone: 'Direto, claro e persuasivo',
        channels: 'Reels, TikTok, Shorts',
        defaultCta: 'Saiba mais no link da bio',
      },
    });

    setSelectedId(id);
    setNewName('');
    setNewSegment('');
    setNewTagline('');
    setNewWebsite('');
    setIsCreating(false);
  };

  const handleDeleteBrand = async (brandId: string) => {
    await deleteUserBrand(brandId);
    if (selectedId === brandId) {
      setSelectedId('');
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-2.5">
            <Building2 className="w-7 h-7 text-cyan-400" />
            Marcas & Brand Kits
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Gerencie suas marcas isoladas na sua conta (paleta, voz, tipografia e assets).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCreating(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/20 hover:opacity-95 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Nova Marca
          </button>
        </div>
      </div>

      {/* Modal / Form Criar Marca */}
      {isCreating && (
        <form
          onSubmit={handleCreateBrand}
          className="p-5 rounded-2xl bg-[#0b101d] border border-cyan-500/40 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Criar Novo Brand Kit
            </h2>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Nome da Marca (ex: Minha Loja)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
            />
            <input
              type="text"
              placeholder="Segmento (ex: E-commerce, SaaS)"
              value={newSegment}
              onChange={(e) => setNewSegment(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
            />
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={newAccentColor}
                onChange={(e) => setNewAccentColor(e.target.value)}
                className="w-11 h-10 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer"
              />
              <input
                type="text"
                placeholder="Voz TTS padrão"
                value={newVoice}
                onChange={(e) => setNewVoice(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Tagline / Proposta de Valor"
              value={newTagline}
              onChange={(e) => setNewTagline(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
            />
            <input
              type="text"
              placeholder="Website (opcional)"
              value={newWebsite}
              onChange={(e) => setNewWebsite(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400"
            >
              Salvar Marca no DB
            </button>
          </div>
        </form>
      )}

      {/* Lista de Marcas do Usuário */}
      {brands.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0b101d] border border-slate-800/80 text-center space-y-3">
          <Building2 className="w-10 h-10 text-slate-600 mx-auto" />
          <h2 className="text-lg font-bold text-white">Nenhuma marca cadastrada ainda</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Suas marcas são privadas e vinculadas exclusivamente à sua conta. Clique em{' '}
            <strong className="text-cyan-400">+ Nova Marca</strong> para criar seu primeiro Brand Kit.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {brands.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedId(b.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all flex items-center gap-2 ${
                  brand?.id === b.id
                    ? 'bg-slate-800 text-white border-cyan-500/50 shadow-lg'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: b.accentColor }}
                />
                {b.name}
              </button>
            ))}
          </div>

          {brand && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Visão Geral */}
              <div className="lg:col-span-2 space-y-6">
                <div className="p-6 rounded-2xl bg-[#0b101d] border border-slate-800 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                        {brand.segment}
                      </span>
                      <h2 className="text-2xl font-black text-white mt-1">{brand.name}</h2>
                      <p className="text-sm text-slate-300 mt-2">{brand.tagline}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-slate-800 text-xs font-mono text-slate-300">
                        {brand.dirPath}
                      </span>
                      <button
                        onClick={() => handleDeleteBrand(brand.id)}
                        title="Excluir marca"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Mic className="w-4 h-4 text-cyan-400" />
                      <span>Voz: {brand.defaultVoice}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300">
                      <Film className="w-4 h-4 text-cyan-400" />
                      <span>
                        {brand.defaultFormat} • {brand.defaultFps}fps
                      </span>
                    </div>
                    {brand.website && (
                      <div className="flex items-center gap-2 text-slate-300 truncate">
                        <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="truncate">{brand.website}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Preferências de Vídeo */}
                <div className="p-6 rounded-2xl bg-[#0b101d] border border-slate-800 space-y-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                    <Video className="w-4 h-4 text-cyan-400" />
                    Diretrizes de Vídeo
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-slate-500 block">Ritmo / Pacing</span>
                      <span className="text-slate-200 font-medium">{brand.videoPrefs.pacing}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Estilo Aprovado</span>
                      <span className="text-slate-200 font-medium">
                        {brand.videoPrefs.approvedStyle}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Legendas</span>
                      <span className="text-slate-200 font-medium">{brand.videoPrefs.subtitles}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">BGM / SFX</span>
                      <span className="text-slate-200 font-medium">
                        {brand.videoPrefs.bgm} • {brand.videoPrefs.sfx}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Paleta & Comunicação */}
              <div className="space-y-6">
                <div className="p-6 rounded-2xl bg-[#0b101d] border border-slate-800 space-y-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                    <Palette className="w-4 h-4 text-cyan-400" />
                    Paleta Oficial
                  </h3>
                  <div className="space-y-2">
                    {brand.colors.brand.map((c) => (
                      <div key={c.hex + c.label} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-5 h-5 rounded-md border border-white/10"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span className="text-slate-200">{c.label}</span>
                        </div>
                        <span className="font-mono text-slate-400">{c.hex}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-[#0b101d] border border-slate-800 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                    <MessageSquare className="w-4 h-4 text-cyan-400" />
                    Comunicação
                  </h3>
                  <div>
                    <span className="text-slate-500 block">Tom de Voz</span>
                    <span className="text-slate-200">{brand.communication.tone}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Canais</span>
                    <span className="text-slate-200">{brand.communication.channels}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">CTA Padrão</span>
                    <span className="text-cyan-300 font-semibold flex items-center gap-1 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      {brand.communication.defaultCta}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
