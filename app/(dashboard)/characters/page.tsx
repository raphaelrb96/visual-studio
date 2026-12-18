'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  UserRound,
  Check,
  Loader2,
  Wand2,
  X,
  Save,
  Sparkles,
  Mic,
  Upload,
  Volume2,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { uploadStudio3DAssetFile } from '@/lib/client-asset-upload';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  type CharacterAccessory,
  type CharacterActionKind,
  type CharacterArchetype,
  type CharacterBlueprint,
  type CharacterExpression,
  type CharacterFraming,
  type CharacterProportionPreset,
  type CharacterRenderMode,
  type LipSyncViseme,
} from '@/lib/procedural-world/characters';
import { resolveActiveSpeechAt, type SyncedWordTiming } from '@/lib/tts-viseme-sync';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import StylePreviewToolbar from '@/components/studio/StylePreviewToolbar';
import PreviewSuperTimeline, {
  buildCharacterPreviewTimeline,
  usePreviewPlaybackClock,
} from '@/components/studio/timeline/PreviewSuperTimeline';

const ACTIONS: Array<{ id: CharacterActionKind; label: string }> = [
  { id: 'talk-gesture', label: 'Falando (Lip-Sync)' },
  { id: 'idle-breathe', label: 'Respiração (Idle)' },
  { id: 'wave-hand', label: 'Acenando' },
  { id: 'walk-cycle', label: 'Andando (Walk)' },
  { id: 'run-cycle', label: 'Correndo (Run)' },
  { id: 'point-to-target', label: 'Apontando (IK 2 Ossos)' },
  { id: 'present-board', label: 'Apresentando' },
  { id: 'sit-typing', label: 'Digitando' },
  { id: 'think-chin', label: 'Pensando' },
  { id: 'jump-celebrate', label: 'Comemorando' },
];

export default function CharactersPage() {
  const { user } = useAuth();
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [characters, setCharacters] = useState<CharacterBlueprint[]>(BUILTIN_PROCEDURAL_CHARACTERS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'brand'>('all');
  const [activeChar, setActiveChar] = useState<CharacterBlueprint | null>(null);
  const [previewAction, setPreviewAction] = useState<CharacterActionKind>('talk-gesture');
  const [simulateSpeech, setSimulateSpeech] = useState(true);
  const [saving, setSaving] = useState(false);

  // Teste real de Lip-Sync via Edge TTS WordBoundary
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsSpeaking, setTtsSpeaking] = useState(false);
  const [liveViseme, setLiveViseme] = useState<LipSyncViseme | undefined>(undefined);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsRafRef = useRef<number>(0);

  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const selectedStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const charClock = usePreviewPlaybackClock(6, activeChar?.id || null, true);
  const charTimelineProject = useMemo(
    () =>
      activeChar
        ? buildCharacterPreviewTimeline(
            activeChar,
            previewAction,
            ttsSpeaking || simulateSpeech,
            6
          )
        : null,
    [activeChar, previewAction, ttsSpeaking, simulateSpeech]
  );

  // IA Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiScope, setAiScope] = useState<'global' | 'brand'>('brand');
  const [generatingAi, setGeneratingAi] = useState(false);

  const stopTtsTest = () => {
    if (ttsRafRef.current) cancelAnimationFrame(ttsRafRef.current);
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current.src = '';
      ttsAudioRef.current = null;
    }
    setTtsSpeaking(false);
    setLiveViseme(undefined);
  };

  useEffect(() => {
    return () => stopTtsTest();
  }, []);

  const loadCharacters = () => {
    setLoading(true);
    fetch('/api/studio/characters')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.characters) && data.characters.length > 0) {
          setCharacters(data.characters);
        }
      })
      .catch((err) => console.error('Erro ao carregar personagens 2D:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCharacters();
  }, []);

  const handleTestRealLipSync = async () => {
    stopTtsTest();
    setTtsLoading(true);
    try {
      const sampleText =
        'Olá! A geração de vídeos com inteligência artificial agora sincroniza minha voz com perfeição!';
      const res = await fetch('/api/studio/tts-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sampleText, voice: 'pt-BR-FranciscaNeural' }),
      });
      const data = await res.json();
      const words: SyncedWordTiming[] = Array.isArray(data?.words) ? data.words : [];
      if (!data?.audioBase64) return;

      const audio = new Audio(`data:audio/mp3;base64,${data.audioBase64}`);
      ttsAudioRef.current = audio;
      setPreviewAction('talk-gesture');
      setTtsSpeaking(true);

      const pump = () => {
        if (!ttsAudioRef.current || ttsAudioRef.current.paused || ttsAudioRef.current.ended) {
          setTtsSpeaking(false);
          setLiveViseme(undefined);
          return;
        }
        const v = resolveActiveSpeechAt(words, ttsAudioRef.current.currentTime).viseme;
        setLiveViseme(v);
        charClock.setCurrentTimeSec(ttsAudioRef.current.currentTime % 6);
        ttsRafRef.current = requestAnimationFrame(pump);
      };

      audio.addEventListener('ended', () => {
        setTtsSpeaking(false);
        setLiveViseme(undefined);
      });
      await audio.play();
      ttsRafRef.current = requestAnimationFrame(pump);
    } catch (err) {
      console.error('Erro no teste TTS Lip-Sync:', err);
    } finally {
      setTtsLoading(false);
    }
  };

  const handleSeed = async () => {
    setSyncing(true);
    try {
      await fetch('/api/studio/characters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_builtin' }),
      });
      loadCharacters();
    } finally {
      setSyncing(false);
    }
  };

  const handleSave = async () => {
    if (!activeChar) return;
    setSaving(true);
    try {
      const payload: CharacterBlueprint = {
        ...activeChar,
        defaultAction: previewAction,
        scope: activeChar.scope || 'global',
        brandId: activeChar.scope === 'brand' ? activeChar.brandId || activeBrand?.id || null : null,
      };
      const res = await fetch('/api/studio/characters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ character: payload }),
      });
      if (res.ok) loadCharacters();
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) return;
    setGeneratingAi(true);
    try {
      const res = await fetch('/api/studio/procedural/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'character',
          prompt: aiPrompt.trim(),
          scope: aiScope === 'brand' && activeBrand ? 'brand' : 'global',
          brandId: aiScope === 'brand' && activeBrand ? activeBrand.id : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.asset) {
        const ch = data.asset as CharacterBlueprint;
        setShowAiModal(false);
        setAiPrompt('');
        loadCharacters();
        setActiveChar(ch);
        setPreviewAction(ch.defaultAction || 'talk-gesture');
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(characters.map((c) => c.category || 'Personagem 2D')))],
    [characters]
  );

  const filtered = useMemo(() => {
    return characters.filter((c) => {
      if (selectedCategory !== 'Todos' && (c.category || 'Personagem 2D') !== selectedCategory) {
        return false;
      }
      if (scopeFilter === 'global' && c.scope === 'brand') return false;
      if (scopeFilter === 'brand') {
        if (!activeBrand) return c.scope === 'brand';
        return c.scope === 'brand' && (!c.brandId || c.brandId === activeBrand.id);
      }
      if (c.scope === 'brand' && activeBrand && c.brandId && c.brandId !== activeBrand.id) {
        return false;
      }
      return true;
    });
  }, [characters, selectedCategory, scopeFilter, activeBrand]);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <UserRound className="w-3.5 h-3.5 text-zinc-300" />
            <span>Personagens 2D Editoriais • Pele & Cabelo Fiéis + Roupas na Paleta da Marca + 6 Visemas PT-BR</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Personagens & Avatares 2D
          </h1>
          <p className="text-zinc-400 text-xs md:text-sm mt-1 max-w-2xl">
            Elenco universal em ilustração vetorial 2D contínua (Busto Editorial ou Corpo Inteiro): pele, cabelo e olhos nunca distorcem, enquanto roupas, gravatas, capas e headsets vestem automaticamente a paleta da marca ativa.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Criar Personagem com IA
          </button>
          <button
            type="button"
            onClick={handleSeed}
            disabled={syncing}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Sincronizar ({BUILTIN_PROCEDURAL_CHARACTERS.length})
          </button>
        </div>
      </div>

      {/* Toolbar 27 Estilos + Marca Ativa Global */}
      <StylePreviewToolbar
        selectedStyleId={selectedStyleId}
        onChangeStyleId={setSelectedStyleId}
        inheritsBrandPalette={true}
        hybridLabel="Pele/cabelo fiéis + Uniforme na paleta da marca"
        stylesList={styles}
        onStylesLoaded={setStyles}
      />

      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                selectedCategory === cat
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-zinc-900/70 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-800 p-1 text-[11px] font-bold">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'global', label: 'Plataforma (Globais)' },
              { id: 'brand', label: activeBrand ? `Da Marca (${activeBrand.name})` : 'Customizados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                scopeFilter === tab.id ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid de Personagens 2D */}
      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          Carregando personagens 2D...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((ch) => (
            <div
              key={ch.id}
              onClick={() => {
                stopTtsTest();
                setActiveChar({ ...ch });
                setPreviewAction(ch.defaultAction || 'talk-gesture');
              }}
              className="group cursor-pointer rounded-2xl border border-zinc-800 hover:border-zinc-500 bg-[#0a0a0a] overflow-hidden flex flex-col transition-all"
            >
              <div className="relative aspect-[4/5] overflow-hidden bg-zinc-950">
                <ProceduralCharacterRuntime
                  blueprint={ch}
                  action={ch.defaultAction || 'talk-gesture'}
                  isSpeaking={ch.defaultAction === 'talk-gesture'}
                  activeStyle={selectedStyle}
                  brandPalette={effectiveBrandPalette}
                  mode="loop"
                  standaloneStage
                />
                <div className="absolute top-2 left-2 flex flex-wrap gap-1 z-10">
                  <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-200">
                    {ch.framing === 'editorial-bust' ? 'Busto 2D' : 'Corpo Inteiro 2D'}
                  </span>
                  {ch.scope === 'brand' && (
                    <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-300">
                      Marca
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-white group-hover:text-zinc-200 truncate">
                    {ch.name}
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{ch.description}</p>
                </div>
                <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-2 border-t border-zinc-800/80">
                  <span className="font-mono truncate max-w-[65%]">{ch.id}</span>
                  <span className="text-zinc-300 font-semibold">Testar →</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Inspector de Personagem 2D */}
      {activeChar && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 md:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-white">{activeChar.name}</h2>
                <p className="text-xs text-zinc-400">
                  Teste enquadramento, ações, expressões, 6 visemas PT-BR reais com voz Edge TTS e pele/cabelo fiéis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopTtsTest();
                  setActiveChar(null);
                }}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-zinc-800 bg-black relative">
                  <ProceduralCharacterRuntime
                    blueprint={activeChar}
                    action={previewAction}
                    isSpeaking={ttsSpeaking || simulateSpeech}
                    viseme={liveViseme}
                    activeStyle={selectedStyle}
                    brandPalette={effectiveBrandPalette}
                    mode="controlled"
                    currentTimeSec={charClock.currentTimeSec}
                    standaloneStage
                  />
                  {liveViseme && (
                    <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/80 border border-zinc-700 text-[10px] font-mono font-bold text-zinc-200">
                      Visema ao vivo: {liveViseme.toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={ttsSpeaking ? stopTtsTest : handleTestRealLipSync}
                    disabled={ttsLoading}
                    className="flex-1 py-2 px-3 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    {ttsLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    {ttsSpeaking ? 'Parar Fala Real' : 'Testar Fala Real (Edge TTS Lip-Sync)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulateSpeech(!simulateSpeech)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                      simulateSpeech
                        ? 'bg-zinc-800 border-zinc-600 text-white'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    {simulateSpeech ? 'Boca Ativa' : 'Silêncio'}
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">Nome do Personagem</label>
                  <input
                    value={activeChar.name}
                    onChange={(e) => setActiveChar({ ...activeChar, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Enquadramento 2D</label>
                    <select
                      value={activeChar.framing || 'full-body-rig'}
                      onChange={(e) =>
                        setActiveChar({ ...activeChar, framing: e.target.value as CharacterFraming })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="full-body-rig">Corpo Inteiro (Rig Bézier)</option>
                      <option value="editorial-bust">Busto Editorial (Close-Up)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Ação / Animação</label>
                    <select
                      value={previewAction}
                      onChange={(e) => setPreviewAction(e.target.value as CharacterActionKind)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      {ACTIONS.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Expressão</label>
                    <select
                      value={activeChar.expression || 'happy'}
                      onChange={(e) =>
                        setActiveChar({
                          ...activeChar,
                          expression: e.target.value as CharacterExpression,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="happy">Sorriso / Feliz</option>
                      <option value="excited">Empolgado</option>
                      <option value="focused">Focado</option>
                      <option value="neutral">Neutro</option>
                      <option value="surprised">Surpreso</option>
                      <option value="serious">Sério / Documentário</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Acessório</label>
                    <select
                      value={activeChar.accessory || 'none'}
                      onChange={(e) =>
                        setActiveChar({
                          ...activeChar,
                          accessory: e.target.value as CharacterAccessory,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="none">Nenhum</option>
                      <option value="microphone">Microfone Headset</option>
                      <option value="glasses">Óculos Editoriais</option>
                      <option value="headphones">Headphones (cor da marca)</option>
                      <option value="hat">Chapéu Fedora</option>
                      <option value="cape">Capa Fluida (cor da marca)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">
                      Tom de Pele / Base (Cor Fiel)
                    </label>
                    <input
                      type="color"
                      value={activeChar.skinColor || '#E5B897'}
                      onChange={(e) => setActiveChar({ ...activeChar, skinColor: e.target.value })}
                      className="w-full h-9 rounded-xl bg-zinc-950 border border-zinc-800 p-1 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">
                      Cor do Cabelo (Cor Fiel)
                    </label>
                    <input
                      type="color"
                      value={activeChar.hairColor || '#261D18'}
                      onChange={(e) => setActiveChar({ ...activeChar, hairColor: e.target.value })}
                      className="w-full h-9 rounded-xl bg-zinc-950 border border-zinc-800 p-1 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Micro-Atributos Numéricos & Anatômicos (v11.1) */}
                <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-gold-300">
                      Micro-Atributos Anatômicos (Numéricos)
                    </span>
                    <select
                      value={activeChar.traits?.proportionPreset || 'editorial'}
                      onChange={(e) =>
                        setActiveChar({
                          ...activeChar,
                          traits: {
                            ...(activeChar.traits || {}),
                            proportionPreset: e.target.value as CharacterProportionPreset,
                          },
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[10.5px] font-bold text-white"
                    >
                      <option value="editorial">Proporção Editorial</option>
                      <option value="chibi">Chibi / Cabeção</option>
                      <option value="tall-anime">Alto / Anime</option>
                      <option value="plush">Plush / Fofinho</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="text-zinc-400">Escala da Cabeça</span>
                        <span className="font-mono text-zinc-200">
                          {Math.round((activeChar.traits?.headScale ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={1.35}
                        step={0.02}
                        value={activeChar.traits?.headScale ?? 1}
                        onChange={(e) =>
                          setActiveChar({
                            ...activeChar,
                            traits: {
                              ...(activeChar.traits || {}),
                              headScale: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-gold-400"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="text-zinc-400">Largura dos Ombros</span>
                        <span className="font-mono text-zinc-200">
                          {Math.round((activeChar.traits?.shoulderWidth ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={1.3}
                        step={0.02}
                        value={activeChar.traits?.shoulderWidth ?? 1}
                        onChange={(e) =>
                          setActiveChar({
                            ...activeChar,
                            traits: {
                              ...(activeChar.traits || {}),
                              shoulderWidth: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-gold-400"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="text-zinc-400">Tamanho dos Olhos</span>
                        <span className="font-mono text-zinc-200">
                          {Math.round((activeChar.traits?.eyeScale ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={1.45}
                        step={0.05}
                        value={activeChar.traits?.eyeScale ?? 1}
                        onChange={(e) =>
                          setActiveChar({
                            ...activeChar,
                            traits: {
                              ...(activeChar.traits || {}),
                              eyeScale: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-gold-400"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="text-zinc-400">Espessura do Contorno</span>
                        <span className="font-mono text-zinc-200">
                          {(activeChar.traits?.outlineWeight ?? 1).toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        value={activeChar.traits?.outlineWeight ?? 1}
                        onChange={(e) =>
                          setActiveChar({
                            ...activeChar,
                            traits: {
                              ...(activeChar.traits || {}),
                              outlineWeight: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-gold-400"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Modalidade</label>
                    <select
                      value={activeChar.renderMode || '2d-vector-rig'}
                      onChange={(e) =>
                        setActiveChar({
                          ...activeChar,
                          renderMode: e.target.value as CharacterRenderMode,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="2d-vector-rig">Personagem 2D Vetorial</option>
                      <option value="ultrarealistic-photo-rig">Foto Cutout Real 2.5D</option>
                      <option value="ultrarealistic-video-avatar">Avatar Vídeo Real (.MP4)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Escopo</label>
                    <select
                      value={activeChar.scope || 'global'}
                      onChange={(e) =>
                        setActiveChar({
                          ...activeChar,
                          scope: e.target.value as 'global' | 'brand',
                          brandId: e.target.value === 'brand' ? activeBrand?.id || null : null,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="global">Global da Plataforma</option>
                      <option value="brand">
                        Marca Ativa {activeBrand ? `(${activeBrand.name})` : ''}
                      </option>
                    </select>
                  </div>
                </div>

                {(activeChar.renderMode === 'ultrarealistic-photo-rig' ||
                  activeChar.renderMode === 'ultrarealistic-video-avatar') && (
                  <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950 space-y-2">
                    <label className="text-zinc-300 font-semibold block">
                      Upload de Foto PNG Recortada ou Vídeo MP4
                    </label>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold">
                      {uploadingAvatar ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Enviar Mídia Real
                      <input
                        type="file"
                        accept={
                          activeChar.renderMode === 'ultrarealistic-video-avatar'
                            ? 'video/mp4,video/webm'
                            : 'image/png,image/webp'
                        }
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f || !user?.uid) return;
                          setUploadingAvatar(true);
                          try {
                            const uploaded = await uploadStudio3DAssetFile(user.uid, 'characters', f);
                            if (activeChar.renderMode === 'ultrarealistic-video-avatar') {
                              setActiveChar({ ...activeChar, videoUrl: uploaded.downloadUrl });
                            } else {
                              setActiveChar({ ...activeChar, mediaUrl: uploaded.downloadUrl });
                            }
                          } finally {
                            setUploadingAvatar(false);
                          }
                        }}
                      />
                    </label>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopTtsTest();
                      setActiveChar(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold"
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-bold flex items-center gap-1.5"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Salvar Personagem
                  </button>
                </div>
              </div>
            </div>

            {/* Super Timeline Padronizada (Modo Visualização) acoplada abaixo da prévia */}
            {charTimelineProject && (
              <PreviewSuperTimeline
                project={charTimelineProject}
                currentTimeSec={charClock.currentTimeSec}
                isPlaying={ttsSpeaking || charClock.isPlaying}
                defaultZoomPxPerSec={110}
                heightClassName="h-[220px]"
                subtitle={`${activeChar.name} · Ação ${previewAction} · 6 Visemas PT-BR`}
                onSeek={(t) => {
                  charClock.setIsPlaying(false);
                  charClock.seek(t);
                }}
                onTogglePlay={charClock.togglePlay}
              />
            )}
          </div>
        </div>
      )}

      {/* Modal Criar Personagem com IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-zinc-200" />
                Criar Personagem 2D com IA
              </h3>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Descreva o personagem (profissão, estilo, acessório e expressão). Pele e cabelo ficam fiéis e o uniforme/crachá se adapta à marca ativa.
            </p>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex.: Consultora financeira carismática de óculos em busto editorial explicando gráficos..."
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
            />
            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="text-zinc-400 font-semibold">Salvar em:</label>
              <select
                value={aiScope}
                onChange={(e) => setAiScope(e.target.value as 'global' | 'brand')}
                className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
              >
                {activeBrand && <option value="brand">Exclusivo de {activeBrand.name}</option>}
                <option value="global">Global da Plataforma</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generatingAi || !aiPrompt.trim()}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {generatingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Gerar Personagem 2D
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
