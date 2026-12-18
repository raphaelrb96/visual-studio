'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { UserRound, Check, Loader2, Wand2, X, Save, Sparkles, Mic, Box, Upload } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { uploadStudio3DAssetFile } from '@/lib/client-asset-upload';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  VERIFIED_GLB_CHARACTER_PRESETS,
  type CharacterAccessory,
  type CharacterActionKind,
  type CharacterArchetype,
  type CharacterBlueprint,
  type CharacterExpression,
  type CharacterRenderMode,
} from '@/lib/procedural-world/characters';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import StylePreviewToolbar from '@/components/studio/StylePreviewToolbar';

const ACTIONS: Array<{ id: CharacterActionKind; label: string }> = [
  { id: 'idle-breathe', label: 'Respiração (Idle)' },
  { id: 'walk-cycle', label: 'Andando (Walk)' },
  { id: 'run-cycle', label: 'Correndo (Run)' },
  { id: 'talk-gesture', label: 'Falando (Lip-Sync)' },
  { id: 'wave-hand', label: 'Acenando' },
  { id: 'point-to-target', label: 'Apontando (IK 2 Ossos)' },
  { id: 'present-board', label: 'Apresentando' },
  { id: 'sit-typing', label: 'Digitando' },
  { id: 'think-chin', label: 'Pensando' },
  { id: 'jump-celebrate', label: 'Comemorando' },
];

export default function CharactersPage() {
  const { user } = useAuth();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [characters, setCharacters] = useState<CharacterBlueprint[]>(BUILTIN_PROCEDURAL_CHARACTERS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [activeChar, setActiveChar] = useState<CharacterBlueprint | null>(null);
  const [previewAction, setPreviewAction] = useState<CharacterActionKind>('talk-gesture');
  const [simulateSpeech, setSimulateSpeech] = useState(true);
  const [detectedClips, setDetectedClips] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Seletor dos 27 Temas & Estilos (Regra v7.0: Personagens preservam cores próprias!)
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const selectedStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  const loadCharacters = () => {
    setLoading(true);
    fetch('/api/studio/characters')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.characters) && data.characters.length > 0) {
          // Mescla builtin atualizados com customizados salvos no Firestore
          const byId = new Map<string, CharacterBlueprint>();
          for (const b of BUILTIN_PROCEDURAL_CHARACTERS) byId.set(b.id, b);
          for (const remote of data.characters as CharacterBlueprint[]) {
            const builtin = byId.get(remote.id);
            // Garante que upgrades v7.0 (model3dUrl/hdriUrl/sourceCredit) prevaleçam sobre versões antigas vazias
            if (builtin && builtin.model3dUrl && !remote.model3dUrl) {
              byId.set(remote.id, { ...remote, ...builtin });
            } else {
              byId.set(remote.id, remote);
            }
          }
          setCharacters(Array.from(byId.values()));
        }
      })
      .catch((err) => console.error('Erro ao carregar personagens:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCharacters();
  }, []);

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
      const res = await fetch('/api/studio/characters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ character: { ...activeChar, defaultAction: previewAction } }),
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
        body: JSON.stringify({ assetType: 'character', prompt: aiPrompt.trim() }),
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
    () => ['Todos', ...Array.from(new Set(characters.map((c) => c.category || 'Personagem')))],
    [characters]
  );

  const filtered = useMemo(
    () =>
      selectedCategory === 'Todos'
        ? characters
        : characters.filter((c) => (c.category || 'Personagem') === selectedCategory),
    [characters, selectedCategory]
  );

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <UserRound className="w-3.5 h-3.5 text-zinc-300" />
            <span>Personagens & Rigging v7.0 • GLB Rigado Real · VRM · PBR 3D · 2D Editorial</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Elenco & Personagens
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Personagens 3D reais rigados (.GLB CC0/Mixamo), avatares .VRM, ilustrações editoriais 2D e apresentadores ultra-realistas prontos para atuar na timeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <button
            type="button"
            onClick={handleSeed}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-zinc-300" />}
            <span>Sincronizar</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-bold text-xs shadow-lg"
          >
            <Wand2 className="w-4 h-4" />
            <span>Criar Personagem com IA</span>
          </button>
        </div>
      </div>

      {/* Seletor dos 27 Temas & Estilos (Cores próprias dos personagens SEMPRE preservadas) */}
      <StylePreviewToolbar
        selectedStyleId={selectedStyleId}
        onChangeStyleId={setSelectedStyleId}
        inheritsBrandPalette={false}
        stylesList={styles}
        onStylesLoaded={setStyles}
      />

      {/* Categorias */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
              selectedCategory === cat
                ? 'bg-zinc-200 text-zinc-950'
                : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid de Personagens */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Carregando elenco...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((ch) => (
            <div
              key={ch.id}
              onClick={() => {
                setActiveChar({ ...ch });
                setPreviewAction(ch.defaultAction || 'talk-gesture');
                setSimulateSpeech(true);
                setDetectedClips([]);
              }}
              className="group cursor-pointer rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden hover:border-zinc-500 transition-all flex flex-col"
            >
              <div className="relative aspect-[4/5] w-full bg-[#09090B] overflow-hidden border-b border-zinc-800">
                <ProceduralCharacterRuntime
                  blueprint={ch}
                  action={ch.defaultAction || 'idle-breathe'}
                  isSpeaking={ch.defaultAction === 'talk-gesture'}
                  activeStyle={selectedStyle}
                  mode="loop"
                  standaloneStage
                />
                <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-1 z-20 pointer-events-none">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-[10px] font-extrabold uppercase text-zinc-200">
                    {ch.renderMode === '3d-avatar-gltf'
                      ? 'GLB 3D RIGADO'
                      : ch.renderMode === '3d-vrm-avatar'
                        ? 'VRM ANIME'
                        : ch.renderMode === '3d-procedural-rig'
                          ? '3D PBR'
                          : ch.renderMode === '2d-vector-rig'
                            ? '2D EDITORIAL'
                            : 'ULTRA-REAL'}
                  </span>
                  {selectedStyle && (
                    <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-[9.5px] font-bold text-zinc-300 truncate max-w-[120px]">
                      {selectedStyle.name}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-zinc-100 group-hover:text-white truncate">
                    {ch.name}
                  </h3>
                  <p className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">{ch.description}</p>
                </div>
                {ch.sourceCredit && (
                  <p className="text-[10px] font-mono text-zinc-500 truncate pt-1 border-t border-zinc-900">
                    {ch.sourceCredit}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Estúdio de Personagem */}
      {activeChar && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-white">{activeChar.name}</h2>
                <p className="text-[11px] text-zinc-400">
                  Teste as 10 ações de rigging, lip-sync, expressões, 27 estilos (cores próprias preservadas) e avatares .GLB / .VRM ao vivo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveChar(null)}
                className="p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[340px_1fr] gap-5 p-5">
              <div className="flex flex-col gap-3">
                <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-zinc-700 bg-[#09090B]">
                  <ProceduralCharacterRuntime
                    blueprint={activeChar}
                    action={previewAction}
                    isSpeaking={simulateSpeech}
                    activeStyle={selectedStyle}
                    mode="loop"
                    standaloneStage
                    onClipsDetected={setDetectedClips}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSimulateSpeech((s) => !s)}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition ${
                    simulateSpeech
                      ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>{simulateSpeech ? 'Lip-Sync Ativo (Falando)' : 'Testar Lip-Sync (Fala)'}</span>
                </button>

                {detectedClips.length > 0 && (
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                      Animações Nativas no Arquivo 3D ({detectedClips.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {detectedClips.map((clipName) => (
                        <span
                          key={clipName}
                          className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300"
                        >
                          {clipName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {/* Botões de Ações */}
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                    Ações da Timeline (Clips .GLB Nativos + Rigging FK/IK)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ACTIONS.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => setPreviewAction(act.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                          previewAction === act.id
                            ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
                            : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
                        }`}
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Presets Rápidos de Modelos .GLB CC0 Verificados */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-300">
                    <Box className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Carregar Personagem 3D Rigado Gratuito (.GLB CC0 / Khronos / Mixamo)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {VERIFIED_GLB_CHARACTER_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() =>
                          setActiveChar({
                            ...activeChar,
                            renderMode: '3d-avatar-gltf',
                            model3dUrl: preset.url,
                            sourceCredit: preset.credit,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          activeChar.model3dUrl === preset.url
                            ? 'bg-zinc-200 text-zinc-950 border-zinc-200'
                            : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                        }`}
                        title={preset.clips}
                      >
                        {preset.label.split(' (')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Modalidade Visual
                    <select
                      value={activeChar.renderMode || '2d-vector-rig'}
                      onChange={(e) =>
                        setActiveChar({ ...activeChar, renderMode: e.target.value as CharacterRenderMode })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="3d-avatar-gltf">Personagem 3D Rigado (.GLB/.GLTF)</option>
                      <option value="3d-vrm-avatar">Avatar Anime / VTuber (.VRM)</option>
                      <option value="3d-procedural-rig">Boneco 3D PBR Procedural (Three.js)</option>
                      <option value="2d-vector-rig">Ilustração 2D Editorial (Rig 14 Juntas)</option>
                      <option value="ultrarealistic-photo-rig">Personagem Ultra-Realista (Foto 2.5D)</option>
                      <option value="ultrarealistic-video-avatar">Avatar Vídeo Ultra-Realista</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Arquétipo (2D / 3D Procedural)
                    <select
                      value={activeChar.archetype}
                      onChange={(e) =>
                        setActiveChar({ ...activeChar, archetype: e.target.value as CharacterArchetype })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="narrator-pro">Narrador Editorial</option>
                      <option value="robot-ai-assistant">Robô Assistente IA</option>
                      <option value="cartoon-creator">Criador Cartoon</option>
                      <option value="detective-noir">Detetive Noir</option>
                      <option value="astronaut-explorer">Astronauta</option>
                      <option value="teacher-mentor">Mentor / Professor</option>
                      <option value="cyber-hacker">Dev / Cyber Hacker</option>
                      <option value="minimal-mascot">Mascote Minimalista</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Expressão Facial (Morphs / VRM / 2D)
                    <select
                      value={activeChar.expression || 'neutral'}
                      onChange={(e) =>
                        setActiveChar({ ...activeChar, expression: e.target.value as CharacterExpression })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="neutral">Neutro</option>
                      <option value="happy">Feliz</option>
                      <option value="excited">Animado</option>
                      <option value="focused">Focado</option>
                      <option value="surprised">Surpreso</option>
                      <option value="serious">Sério / Documentário</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Acessório
                    <select
                      value={activeChar.accessory || 'none'}
                      onChange={(e) =>
                        setActiveChar({ ...activeChar, accessory: e.target.value as CharacterAccessory })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="none">Nenhum</option>
                      <option value="glasses">Óculos</option>
                      <option value="headphones">Headphones</option>
                      <option value="hat">Chapéu</option>
                      <option value="cape">Capa</option>
                      <option value="microphone">Microfone de Mão</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  <label className="text-[11px] text-zinc-400">
                    Roupa
                    <input
                      type="color"
                      value={activeChar.primaryColor || '#2E3A4D'}
                      onChange={(e) => setActiveChar({ ...activeChar, primaryColor: e.target.value })}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-400">
                    Detalhes
                    <input
                      type="color"
                      value={activeChar.accentColor || '#E4E4E7'}
                      onChange={(e) => setActiveChar({ ...activeChar, accentColor: e.target.value })}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-400">
                    Pele / Cabeça
                    <input
                      type="color"
                      value={activeChar.skinColor || '#ECC09E'}
                      onChange={(e) => setActiveChar({ ...activeChar, skinColor: e.target.value })}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-400">
                    Cabelo
                    <input
                      type="color"
                      value={activeChar.hairColor || '#261C18'}
                      onChange={(e) => setActiveChar({ ...activeChar, hairColor: e.target.value })}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-zinc-400">
                    URL ou Upload Privado de Avatar 3D (.glb/.vrm), Foto Cutout (.png) ou Vídeo (.mp4)
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={
                        activeChar.renderMode === '3d-avatar-gltf' ||
                        activeChar.renderMode === '3d-vrm-avatar'
                          ? activeChar.model3dUrl || ''
                          : activeChar.renderMode === 'ultrarealistic-video-avatar'
                            ? activeChar.videoUrl || ''
                            : activeChar.mediaUrl || ''
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        setActiveChar({
                          ...activeChar,
                          ...(activeChar.renderMode === '3d-avatar-gltf' ||
                          activeChar.renderMode === '3d-vrm-avatar'
                            ? { model3dUrl: v }
                            : activeChar.renderMode === 'ultrarealistic-video-avatar'
                              ? { videoUrl: v }
                              : { mediaUrl: v }),
                        });
                      }}
                      placeholder="https://... (.glb, .vrm, .png ou .mp4)"
                      className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 cursor-pointer shrink-0">
                      {uploadingAvatar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      <span>{uploadingAvatar ? 'Enviando...' : 'Enviar .GLB/.VRM'}</span>
                      <input
                        type="file"
                        accept=".glb,.gltf,.vrm,.png,.webp,.jpg,.jpeg,.mp4"
                        disabled={uploadingAvatar || !user?.uid}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file || !user?.uid) return;
                          setUploadingAvatar(true);
                          try {
                            const res = await uploadStudio3DAssetFile(user.uid, 'characters', file);
                            if (res.ext === 'vrm') {
                              setActiveChar({ ...activeChar, renderMode: '3d-vrm-avatar', model3dUrl: res.downloadUrl });
                            } else if (res.ext === 'glb' || res.ext === 'gltf') {
                              setActiveChar({ ...activeChar, renderMode: '3d-avatar-gltf', model3dUrl: res.downloadUrl });
                            } else if (res.ext === 'mp4') {
                              setActiveChar({ ...activeChar, renderMode: 'ultrarealistic-video-avatar', videoUrl: res.downloadUrl });
                            } else {
                              setActiveChar({ ...activeChar, renderMode: 'ultrarealistic-photo-rig', mediaUrl: res.downloadUrl });
                            }
                          } finally {
                            setUploadingAvatar(false);
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Salvar Personagem no Catálogo</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar Personagem com IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-400" />
                <h3 className="text-sm font-black text-white">Criar Personagem com IA</h3>
              </div>
              <button type="button" onClick={() => setShowAiModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex.: Crie um robô 3D professor de óculos para apresentar tutoriais ou um detetive noir para documentário..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generatingAi || !aiPrompt.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-500 text-black text-xs font-bold disabled:opacity-50"
              >
                {generatingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>Gerar Agora</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
