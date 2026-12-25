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
  Image as ImageIcon,
  Save,
  Check,
  Upload,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { uploadBrandLogoFile } from '@/lib/client-asset-upload';
import {
  createUserBrand,
  deleteUserBrand,
  resolveBrandLogoUrl,
  subscribeUserBrands,
  updateUserBrand,
  UserBrandKit,
} from '@/lib/brands-db';

export default function BrandsPage() {
  const { user } = useAuth();
  const { brandLogosMap } = useActiveBrand();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);

  const [newName, setNewName] = useState('');
  const [newLogoUrl, setNewLogoUrl] = useState('');
  const [newSegment, setNewSegment] = useState('');
  const [newTagline, setNewTagline] = useState('');
  const [newAccentColor, setNewAccentColor] = useState('#1C75BC');
  const [newWebsite, setNewWebsite] = useState('');
  const [newVoice, setNewVoice] = useState('pt-BR-AntonioNeural');
  const [editingLogoUrl, setEditingLogoUrl] = useState('');
  const [savingLogo, setSavingLogo] = useState(false);
  const [savedLogoOk, setSavedLogoOk] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [extractedPalette, setExtractedPalette] = useState<string[]>([]);
  const [logoUploadError, setLogoUploadError] = useState('');
  const [enrichingBrand, setEnrichingBrand] = useState(false);
  const [aiSchemaDraft, setAiSchemaDraft] = useState<Partial<UserBrandKit> | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      setSelectedId((prev) =>
        list.length > 0 && !list.some((b) => b.id === prev) ? list[0].id : prev
      );
    });
    return () => unsub();
  }, [user?.uid]);

  const brand = brands.find((b) => b.id === selectedId) || brands[0] || null;

  const resolvedCurrentLogo = brand ? brandLogosMap[brand.id] || resolveBrandLogoUrl(brand) : null;

  useEffect(() => {
    setEditingLogoUrl(resolvedCurrentLogo || '');
  }, [brand?.id, brand?.logoUrl, resolvedCurrentLogo]);

  const handleSaveLogo = async () => {
    if (!user?.uid || !brand) return;
    setSavingLogo(true);
    try {
      await updateUserBrand(user.uid, brand.id, {
        logoUrl: editingLogoUrl.trim() || undefined,
      });
      setSavedLogoOk(true);
      setTimeout(() => setSavedLogoOk(false), 2000);
    } finally {
      setSavingLogo(false);
    }
  };

  const handleUploadBrandLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user?.uid || !brand) return;
    setUploadingLogo(true);
    setLogoUploadError('');
    try {
      const { downloadUrl, extractedColors } = await uploadBrandLogoFile(user.uid, brand.id, file);
      setEditingLogoUrl(downloadUrl);
      setExtractedPalette(extractedColors);
      await updateUserBrand(user.uid, brand.id, { logoUrl: downloadUrl });
      setSavedLogoOk(true);
      setTimeout(() => setSavedLogoOk(false), 2500);
    } catch (err) {
      setLogoUploadError(err instanceof Error ? err.message : 'Erro ao enviar logomarca.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleApplyExtractedPalette = async () => {
    if (!user?.uid || !brand || extractedPalette.length === 0) return;
    setSavingLogo(true);
    try {
      const primary = extractedPalette[0];
      const accent = extractedPalette[1] || primary;
      const secondary = extractedPalette[2] || accent;
      await updateUserBrand(user.uid, brand.id, {
        accentColor: primary,
        primaryColor: primary,
        secondaryColor: secondary,
        palette: {
          ...(brand.palette || {}),
          primary,
          accent,
          secondary,
        },
        colors: {
          semantic: brand.colors?.semantic || [],
          surfaces: brand.colors?.surfaces || [],
          brand: extractedPalette.map((hex, i) => ({
            label: i === 0 ? 'Primária (Logo)' : i === 1 ? 'Destaque (Logo)' : 'Apoio (Logo)',
            hex,
          })),
        },
      });
      setExtractedPalette([]);
      setSavedLogoOk(true);
      setTimeout(() => setSavedLogoOk(false), 2500);
    } finally {
      setSavingLogo(false);
    }
  };

  const handleEnrichNewBrandWithAi = async () => {
    if (!newName.trim()) return;
    setEnrichingBrand(true);
    try {
      const res = await fetch('/api/studio/brands/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          segment: newSegment.trim(),
          tagline: newTagline.trim(),
          website: newWebsite.trim(),
          accentColor: newAccentColor,
          extractedColors: extractedPalette,
        }),
      });
      const data = await res.json();
      if (data?.schema) {
        const s = data.schema;
        setAiSchemaDraft(s);
        if (s.segment) setNewSegment(s.segment);
        if (s.tagline) setNewTagline(s.tagline);
        if (s.accentColor) setNewAccentColor(s.accentColor);
        if (s.defaultVoice) setNewVoice(s.defaultVoice);
      }
    } finally {
      setEnrichingBrand(false);
    }
  };

  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !newName.trim()) return;

    const slug = newName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

    const id = await createUserBrand(user.uid, {
      ...(aiSchemaDraft || {}),
      name: newName.trim(),
      logoUrl: newLogoUrl.trim() || undefined,
      dirPath: `brands/${slug}`,
      accentColor: newAccentColor,
      tagline: newTagline.trim() || aiSchemaDraft?.tagline || 'Brand Kit configurado no VideoTurbo.',
      segment: newSegment.trim() || aiSchemaDraft?.segment || 'Geral',
      ttsPronunciation: aiSchemaDraft?.ttsPronunciation || newName.trim(),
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
          { hex: '#0a0a0a', label: 'Fundo Escuro' },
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
      brandDossier: {
        summary: `${newName.trim()} atua no segmento ${newSegment.trim() || 'Geral'} com foco em comunicação clara e conversão.`,
        targetAudience: 'Público digital interessado em soluções práticas e diretas',
        toneOfVoice: 'Direto, claro e persuasivo',
        keyDifferentials: newTagline.trim() || `Identidade visual consistente em ${newAccentColor}`,
        visualGuidelines: 'Kinetic Typography + B-Roll com alto contraste',
        ctaDefault: 'Saiba mais no link da bio',
      },
    });

    setSelectedId(id);
    setNewName('');
    setNewLogoUrl('');
    setNewSegment('');
    setNewTagline('');
    setNewWebsite('');
    setAiSchemaDraft(null);
    setIsCreating(false);
  };

  const handleDeleteBrand = async (brandId: string) => {
    if (!user?.uid) return;
    await deleteUserBrand(user.uid, brandId);
    if (selectedId === brandId) {
      setSelectedId('');
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-2.5">
            <Building2 className="w-7 h-7 text-gold-400" />
            Marcas & Brand Kits
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Gerencie suas marcas isoladas na sua conta (paleta, voz, tipografia e assets).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCreating(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-sm font-bold shadow-lg shadow-gold-600/20 hover:opacity-95 transition-opacity"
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
          className="p-5 rounded-2xl bg-[#0a0a0a] border border-gold-500/40 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Criar Novo Brand Kit
            </h2>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="p-1 text-zinc-400 hover:text-white"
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
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-gold-500"
            />
            <input
              type="text"
              placeholder="Segmento (ex: E-commerce, SaaS)"
              value={newSegment}
              onChange={(e) => setNewSegment(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-gold-500"
            />
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={newAccentColor}
                onChange={(e) => setNewAccentColor(e.target.value)}
                className="w-11 h-10 rounded-lg bg-zinc-900 border border-zinc-800 cursor-pointer"
              />
              <input
                type="text"
                placeholder="Voz TTS padrão"
                value={newVoice}
                onChange={(e) => setNewVoice(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-gold-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="URL da Logomarca Oficial (.png / .svg / .webp)"
              value={newLogoUrl}
              onChange={(e) => setNewLogoUrl(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-gold-500"
            />
            <input
              type="text"
              placeholder="Tagline / Proposta de Valor"
              value={newTagline}
              onChange={(e) => setNewTagline(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-gold-500"
            />
            <input
              type="text"
              placeholder="Website (opcional)"
              value={newWebsite}
              onChange={(e) => setNewWebsite(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-gold-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleEnrichNewBrandWithAi}
              disabled={enrichingBrand || !newName.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 text-xs font-bold text-gold-400 disabled:opacity-40"
            >
              {enrichingBrand ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {enrichingBrand
                  ? 'Preenchendo Schema com IA...'
                  : aiSchemaDraft
                    ? 'Schema Preenchido pela IA ✓'
                    : 'Preencher Schema com IA'}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 rounded-xl bg-zinc-800 text-xs font-bold text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gold-500 text-zinc-950 text-xs font-bold hover:bg-gold-400"
              >
                Salvar Marca no DB
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista de Marcas do Usuário */}
      {brands.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0a0a0a] border border-zinc-800/80 text-center space-y-3">
          <Building2 className="w-10 h-10 text-zinc-600 mx-auto" />
          <h2 className="text-lg font-bold text-white">Nenhuma marca cadastrada ainda</h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Suas marcas são privadas e vinculadas exclusivamente à sua conta. Clique em{' '}
            <strong className="text-gold-400">+ Nova Marca</strong> para criar seu primeiro Brand Kit.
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
                    ? 'bg-zinc-800 text-white border-gold-500/50 shadow-lg'
                    : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-white'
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
                <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-16 h-16 rounded-2xl bg-zinc-950 ring-1 ring-white/15 flex items-center justify-center overflow-hidden p-0 shrink-0">
                        {resolvedCurrentLogo ? (
                          <img
                            src={resolvedCurrentLogo}
                            alt={brand.name}
                            className="w-full h-full object-cover block"
                          />
                        ) : (
                          <Building2 className="w-7 h-7 text-zinc-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold uppercase tracking-wider text-gold-400">
                          {brand.segment}
                        </span>
                        <h2 className="text-2xl font-black text-white mt-1">{brand.name}</h2>
                        <p className="text-sm text-zinc-300 mt-2">{brand.tagline}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-zinc-800 text-xs font-mono text-zinc-300">
                        {brand.dirPath}
                      </span>
                      <button
                        onClick={() => handleDeleteBrand(brand.id)}
                        title="Excluir marca"
                        className="p-2 rounded-lg text-zinc-400 hover:text-zinc-400 hover:bg-zinc-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-zinc-800/80 text-xs">
                    <div className="flex items-center gap-2 text-zinc-300">
                      <Mic className="w-4 h-4 text-gold-400" />
                      <span>Voz: {brand.defaultVoice}</span>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-300">
                      <Film className="w-4 h-4 text-gold-400" />
                      <span>
                        {brand.defaultFormat} • {brand.defaultFps}fps
                      </span>
                    </div>
                    {brand.website && (
                      <div className="flex items-center gap-2 text-zinc-300 truncate">
                        <Globe className="w-4 h-4 text-gold-400 shrink-0" />
                        <span className="truncate">{brand.website}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-gold-300">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {brand.favoriteAudioIds?.length || 0} áudio(s)/SFX favorito(s)
                      </span>
                    </div>
                  </div>

                  {/* Editor Rápido da Logomarca Oficial (exibida no cabeçalho global) */}
                  <div className="pt-3 border-t border-zinc-800/80 space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-zinc-300" />
                      Logomarca Oficial da Marca (exibida no seletor global do cabeçalho)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={editingLogoUrl}
                        onChange={(e) => setEditingLogoUrl(e.target.value)}
                        placeholder="https://... ou envie PNG/SVG direto do computador"
                        className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold cursor-pointer">
                        {uploadingLogo ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>{uploadingLogo ? 'Enviando...' : 'Enviar Logo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/svg+xml,image/webp,image/jpeg"
                          onChange={handleUploadBrandLogo}
                          disabled={uploadingLogo}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleSaveLogo}
                        disabled={savingLogo}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold disabled:opacity-50"
                      >
                        {savedLogoOk ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{savedLogoOk ? 'Logo Salva!' : savingLogo ? 'Salvando...' : 'Salvar Logo'}</span>
                      </button>
                    </div>
                    {logoUploadError && (
                      <p className="text-[11px] text-red-400">{logoUploadError}</p>
                    )}
                    {extractedPalette.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-zinc-200">
                            Cores detectadas na logo:
                          </span>
                          <div className="flex items-center gap-1.5">
                            {extractedPalette.map((hex) => (
                              <span
                                key={hex}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-700 text-[10px] font-mono text-zinc-200"
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-white/20"
                                  style={{ backgroundColor: hex }}
                                />
                                {hex}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyExtractedPalette}
                          className="px-3 py-1 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-bold"
                        >
                          Aplicar Paleta na Marca
                        </button>
                      </div>
                    )}
                    {((brand.essentialAssets || []).concat(brand.favoriteAssets || [])).filter(
                      (a) => a.fileType === 'image' && Boolean(a.url)
                    ).length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] text-zinc-500">Usar imagem do cofre:</span>
                        {((brand.essentialAssets || []).concat(brand.favoriteAssets || []))
                          .filter((a) => a.fileType === 'image' && Boolean(a.url))
                          .slice(0, 6)
                          .map((img) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => setEditingLogoUrl(img.url || '')}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] text-zinc-300"
                            >
                              <img src={img.url} alt={img.filename} className="w-4 h-4 object-contain rounded" />
                              <span className="truncate max-w-[100px]">{img.filename}</span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Preferências de Vídeo & Tipografia */}
                <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                    <Video className="w-4 h-4 text-gold-400" />
                    Diretrizes de Vídeo
                  </h3>
                  {(() => {
                    const vp = (brand.videoPrefs || {}) as Record<string, unknown>;
                    const transitions = (vp.transitions as { preferred?: string[] } | undefined)?.preferred;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <span className="text-zinc-500 block">Duração Mínima de Cena</span>
                          <span className="text-zinc-200 font-medium">
                            {vp.min_scene_duration_sec ? `${vp.min_scene_duration_sec}s` : String(vp.pacing || '—')}
                          </span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Duração Ideal de Cena</span>
                          <span className="text-zinc-200 font-medium">
                            {vp.ideal_scene_duration_sec ? String(vp.ideal_scene_duration_sec) : String(vp.approvedStyle || '—')}
                          </span>
                        </div>
                        {Array.isArray(transitions) && transitions.length > 0 && (
                          <div className="sm:col-span-2">
                            <span className="text-zinc-500 block mb-1">Transições Preferidas</span>
                            <div className="flex flex-wrap gap-1.5">
                              {transitions.map((t) => (
                                <span
                                  key={t}
                                  className="px-2 py-0.5 rounded-md bg-zinc-800 text-gold-300 font-mono text-[11px]"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {brand.typography && typeof brand.typography === 'object' && (
                  <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                      Tipografia
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {Object.entries(brand.typography as unknown as Record<string, unknown>).map(
                        ([role, val]) => {
                          if (typeof val === 'string') {
                            return (
                              <div key={role} className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800">
                                <span className="text-zinc-400 uppercase text-[10px] font-bold">{role}</span>
                                <p className="text-white font-semibold mt-0.5">{val}</p>
                              </div>
                            );
                          }
                          const t = (val || {}) as { family?: string; weights?: number[]; tracking?: string; usage?: string };
                          return (
                            <div key={role} className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
                              <span className="text-gold-400 uppercase text-[10px] font-bold">{role}</span>
                              <p className="text-white font-semibold">{t.family || '—'}</p>
                              {(t.weights || t.tracking) && (
                                <p className="text-[11px] text-zinc-400 font-mono">
                                  {t.weights ? `Weights: ${t.weights.join(', ')}` : ''}
                                  {t.tracking ? ` • Tracking: ${t.tracking}` : ''}
                                </p>
                              )}
                              {t.usage && <p className="text-[11px] text-zinc-500">{t.usage}</p>}
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Paleta & Comunicação */}
              <div className="space-y-6">
                <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                    <Palette className="w-4 h-4 text-gold-400" />
                    Paleta Oficial
                  </h3>
                  {(['brand', 'accents', 'surfaces'] as const).map((groupKey) => {
                    const rawGroup = (brand.colors as Record<string, unknown> | undefined)?.[groupKey];
                    const items: Array<{ label: string; hex: string; usage?: string }> = Array.isArray(rawGroup)
                      ? rawGroup.map((c: { label?: string; hex?: string }) => ({
                          label: c.label || '',
                          hex: c.hex || '#000000',
                        }))
                      : rawGroup && typeof rawGroup === 'object'
                      ? Object.entries(rawGroup as Record<string, unknown>).map(([token, val]) => {
                          if (typeof val === 'string') return { label: token, hex: val };
                          const obj = (val || {}) as { hex?: string; usage?: string };
                          return { label: token, hex: obj.hex || '#000000', usage: obj.usage };
                        })
                      : [];
                    if (items.length === 0) return null;
                    return (
                      <div key={groupKey} className="space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                          {groupKey}
                        </span>
                        {items.map((c) => (
                          <div key={groupKey + c.label + c.hex} className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-5 h-5 rounded-md border border-white/10 shrink-0"
                                style={{ backgroundColor: c.hex }}
                              />
                              <div className="min-w-0">
                                <span className="text-zinc-200 block truncate">{c.label}</span>
                                {c.usage && <span className="text-[10px] text-zinc-500 block truncate">{c.usage}</span>}
                              </div>
                            </div>
                            <span className="font-mono text-zinc-400 shrink-0">{c.hex}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                    <MessageSquare className="w-4 h-4 text-gold-400" />
                    Comunicação
                  </h3>
                  {(() => {
                    const comm = (brand.communication || {}) as Record<string, unknown>;
                    const toneObj = comm.toneOfVoice as { personality?: string[]; avoid?: string[] } | undefined;
                    const channels = Array.isArray(comm.marketingChannels)
                      ? comm.marketingChannels.join(', ')
                      : String(comm.channels || '—');
                    return (
                      <>
                        <div>
                          <span className="text-zinc-500 block">Tom de Voz</span>
                          {toneObj?.personality ? (
                            <span className="text-zinc-200">{toneObj.personality.join(' • ')}</span>
                          ) : (
                            <span className="text-zinc-200">{String(comm.tone || '—')}</span>
                          )}
                        </div>
                        {toneObj?.avoid && toneObj.avoid.length > 0 && (
                          <div>
                            <span className="text-zinc-500 block">Evitar</span>
                            <span className="text-zinc-300">{toneObj.avoid.join(' • ')}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-zinc-500 block">Canais</span>
                          <span className="text-zinc-200">{channels}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">CTA Padrão</span>
                          <span className="text-gold-300 font-semibold flex items-center gap-1 mt-0.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            {String(comm.defaultCta || '—')}
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Dossiê da Marca (Auto-enriquecido para Planejamentos) */}
              <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-gold-400" />
                      Mini-Dossiê da Marca (Enviado nos Planejamentos)
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Estrutura automática salva no documento da marca e enviada em cada solicitação de planejamento.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={enrichingBrand}
                    onClick={async () => {
                      if (!user?.uid || !brand) return;
                      setEnrichingBrand(true);
                      try {
                        const res = await fetch('/api/studio/brands/enrich', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            name: brand.name,
                            segment: brand.segment,
                            tagline: brand.tagline,
                            website: brand.website,
                            accentColor: brand.primaryColor || brand.accentColor,
                            extractedColors: extractedPalette,
                          }),
                        });
                        const data = await res.json();
                        if (data?.schema) {
                          await updateUserBrand(user.uid, brand.id, data.schema);
                        }
                      } finally {
                        setEnrichingBrand(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black text-xs font-extrabold hover:brightness-110 transition-all disabled:opacity-50"
                  >
                    {enrichingBrand ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{enrichingBrand ? 'Enriquecendo...' : 'Enriquecer Schema com IA'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#050505] border border-zinc-800/80">
                    <span className="text-[10px] font-bold uppercase text-zinc-500 block mb-1">Resumo</span>
                    <p className="text-zinc-200 leading-relaxed">
                      {brand.brandDossier?.summary || `${brand.name} (${brand.segment || 'Geral'})`}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#050505] border border-zinc-800/80">
                    <span className="text-[10px] font-bold uppercase text-zinc-500 block mb-1">Público &amp; Tom</span>
                    <p className="text-zinc-200 leading-relaxed">
                      {brand.brandDossier?.targetAudience || brand.communication?.audience || 'Público digital'} •{' '}
                      {brand.brandDossier?.toneOfVoice || brand.communication?.tone || 'Direto'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#050505] border border-zinc-800/80">
                    <span className="text-[10px] font-bold uppercase text-zinc-500 block mb-1">Diretriz &amp; CTA</span>
                    <p className="text-zinc-200 leading-relaxed">
                      {brand.brandDossier?.visualGuidelines || brand.videoPrefs?.approvedStyle || 'Padrão da marca'} •{' '}
                      <span className="text-gold-400">
                        {brand.brandDossier?.ctaDefault || brand.communication?.defaultCta || 'Saiba mais'}
                      </span>
                    </p>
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
