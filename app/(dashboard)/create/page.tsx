'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Sparkles,
  Sliders,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  FileText,
  Clock,
  Palette,
  Mic,
  Headphones,
  CheckCircle2,
  Save,
  Send,
  Layers,
  Paperclip,
  ShieldCheck,
  Clapperboard,
  Wand2,
  BookmarkCheck,
  RotateCcw,
  Play,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import type { VideoModelRecord, VideoNarrativeFormat } from '@/lib/video-models';
import type { VisualEffectRecord } from '@/app/api/studio/effects/route';
import type { AnimatedTextLayer, CaptionThemeId } from '@/lib/animated-text';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  BUILTIN_PROCEDURAL_WORLDS,
  type CharacterActionKind,
  type CharacterBlueprint,
  type EnvironmentBlueprint,
} from '@/lib/procedural-world';
import { CaptionThemePicker } from '@/components/studio/CaptionThemePicker';
import { AnimatedTextLayerEditor } from '@/components/studio/AnimatedTextLayerEditor';
import { ProceduralWorldStudio } from '@/components/studio/ProceduralWorldStudio';
import {
  ARCHIVED_PROCEDURAL_EFFECT_IDS,
  SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS,
} from '@/lib/feature-flags';
import { subscribeUserBrands, UserBrandKit } from '@/lib/brands-db';
import {
  createPlannedJob,
  getPlannedJobById,
  PlanBeat,
  PlannedJobRecord,
  PlanPreflight,
  PlanStrategy,
  updatePlannedJob,
} from '@/lib/planning-db';
import BrandVaultPlanPanel from '@/components/studio/BrandVaultPlanPanel';
import {
  BrandRichSelector,
  VideoModelPickerModal,
  VisualStylePickerModal,
  VisualEffectsPickerModal,
  VisualSummaryPickerCard,
  ImmersiveStageFullscreenModal,
  type FullscreenPreviewTarget,
} from '@/components/studio/PlanVisualSelectors';
import type { StageBrandPalette, StageSkinStyle } from '@/components/effects/EffectStageFrame';
import { buildPlanningAgentPrompt } from '@/lib/prompt-manifest';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';
import Select from '@/components/ui/Select';
import { NewPlanAiDrawer } from '@/components/studio/NewPlanAiDrawer';
import { ScenesPlanModal } from '@/components/studio/ScenesPlanModal';
import type { AiProviderProfile } from '@/types/ai';
import type { JobManifestAsset } from '@/types/job-queue';

const TRANSITION_OPTIONS = [
  'Corte seco',
  'Whip pan',
  'Zoom',
  'Inversão de cor',
  'Glitch',
  'Deslize',
];

const DURATION_OPTIONS = [15, 20, 30, 45, 60, 90];

type AccordionKey =
  | 'briefing'
  | 'format'
  | 'visual'
  | 'narration'
  | 'audio'
  | 'delivery';

const INPUT_CLS =
  'w-full bg-zinc-950/90 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500 transition-colors';

function StudioToggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
        checked
          ? 'bg-gold-500/15 border-gold-400/50 text-white'
          : 'bg-zinc-950/70 border-zinc-800/90 text-zinc-300 hover:border-zinc-700'
      }`}
    >
      <div className="min-w-0">
        <span className="text-xs font-bold text-white block">{label}</span>
        {hint && <span className="text-[10px] text-zinc-400 block mt-0.5">{hint}</span>}
      </div>
      <span
        className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
          checked ? 'bg-gold-500 justify-end' : 'bg-zinc-800 justify-start'
        }`}
      >
        <span className="w-4 h-4 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}

export default function VideoPlanningPage() {
  const router = useRouter();
  const params = useParams<{ planId?: string }>();
  const activePlanId = params?.planId;
  const searchParams = useSearchParams();
  const urlStyle = searchParams.get('style');
  const urlBrand = searchParams.get('brand') || searchParams.get('brandId');
  const urlModel = searchParams.get('model') || searchParams.get('modelId');

  // Catálogos reais v5.0
  const [models, setModels] = useState<VideoModelRecord[]>([]);
  const [styles, setStyles] = useState<VisualStyleRecord[]>([]);
  const [effects, setEffects] = useState<VisualEffectRecord[]>([]);

  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [selectedStyleId, setSelectedStyleId] = useState<string>('automatico');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [selectedEffectIds, setSelectedEffectIds] = useState<string[]>([]);

  // Modais Imersivos de Prévia Visual
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [styleModalOpen, setStyleModalOpen] = useState(false);
  const [effectsModalOpen, setEffectsModalOpen] = useState(false);
  const [fullscreenTarget, setFullscreenTarget] = useState<FullscreenPreviewTarget>(null);

  const [savingPreset, setSavingPreset] = useState(false);
  const [savedPreset, setSavedPreset] = useState(false);

  // Modo: Automático vs Manual (sempre inicia no Automático)
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [autoSummary, setAutoSummary] = useState('');

  // Accordions (todos recolhidos por padrão)
  const [openAccordions, setOpenAccordions] = useState<Record<AccordionKey, boolean>>({
    briefing: false,
    format: false,
    visual: false,
    narration: false,
    audio: false,
    delivery: false,
  });
  const [strategyOpen, setStrategyOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scenesModalOpen, setScenesModalOpen] = useState(false);
  const [promptTab, setPromptTab] = useState<'general' | 'scenes'>('general');
  const [confirmModal, setConfirmModal] = useState<null | 'generate_plan' | 'generate_scenes' | 'generate_video'>(null);
  const [createdPlanId, setCreatedPlanId] = useState<string | null>(null);

  // 1. Briefing
  const [brandOrTopic, setBrandOrTopic] = useState('');
  const [mainMessage, setMainMessage] = useState('');
  const [audience, setAudience] = useState('');
  const [region, setRegion] = useState('');
  const [objective, setObjective] = useState('Vender / gerar conversão');
  const [ctaText, setCtaText] = useState('');
  const [pronunciation, setPronunciation] = useState('');

  // 2. Formato e Tempo
  const [durationSec, setDurationSec] = useState<number>(30);
  const [sceneDurationSec, setSceneDurationSec] = useState<number>(5);
  const [aspectRatio, setAspectRatio] = useState('Vertical 9:16 (1080×1920)');
  const [platform, setPlatform] = useState('Reels, TikTok e Shorts');
  const [fps, setFps] = useState('30 fps');
  const [cutPacing, setCutPacing] = useState<'1.0s Micro-cuts' | 'Dinâmico' | 'Calmo'>('1.0s Micro-cuts');
  const [hookStyle, setHookStyle] = useState('Pergunta direta ao espectador');
  const [syncSubtitles, setSyncSubtitles] = useState(true);
  const [endCard, setEndCard] = useState(true);

  // 3. Visual, Movimento & Slots Polimórficos v5.0
  const [primaryColor, setPrimaryColor] = useState('');
  const [secondaryColor, setSecondaryColor] = useState('');
  const [sceneBg, setSceneBg] = useState('Seguir o modelo (alternar claro e escuro)');
  const [typography, setTypography] = useState('Seguir o modelo');
  const [motionIntensity, setMotionIntensity] = useState<'Sutil' | 'Média' | 'Alta'>('Média');
  const [transitions, setTransitions] = useState<string[]>(['Corte seco', 'Whip pan']);
  const [imageType, setImageType] = useState('Foto realista de estúdio');
  const [logoPath, setLogoPath] = useState('');
  const [searchArchiveOrg, setSearchArchiveOrg] = useState(true);
  const [allowPolymorphicCreativeSlots, setAllowPolymorphicCreativeSlots] = useState(true);
  const [allowDynamicEffectExtension, setAllowDynamicEffectExtension] = useState(true);

  // 3.1 Narrativa v6.1: Texto Animado, Tema de Legenda, Personagem e Ambiente
  const [narrativeFormat, setNarrativeFormat] = useState<VideoNarrativeFormat>('viral-short');
  const [captionThemeId, setCaptionThemeId] = useState<CaptionThemeId>('hormozi-pop');
  const [animatedTextLayers, setAnimatedTextLayers] = useState<AnimatedTextLayer[]>([]);
  const [heroCharacter, setHeroCharacter] = useState<CharacterBlueprint>(
    BUILTIN_PROCEDURAL_CHARACTERS[0]
  );
  const [heroAction, setHeroAction] = useState<CharacterActionKind>('talk-gesture');
  const [heroEnvironment, setHeroEnvironment] = useState<EnvironmentBlueprint>(
    BUILTIN_PROCEDURAL_WORLDS[0]
  );

  // 4. Narração
  const [ttsVoice, setTtsVoice] = useState('pt-BR-AntonioNeural (Masculina firme)');
  const [ttsSpeed, setTtsSpeed] = useState('Dinâmica (+6%)');
  const [ttsTone, setTtsTone] = useState('Confiante, direto e natural');

  // 5. Trilha e SFX
  const [includeBgm, setIncludeBgm] = useState(true);
  const [bgmStyle, setBgmStyle] = useState('Leve, moderna e comercial');
  const [bgmTracks, setBgmTracks] = useState<Array<{ id: string; title: string; url: string; category?: string }>>([]);
  const [playingBgmId, setPlayingBgmId] = useState<string | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch('/api/studio/effects')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const byId = (data?.globalAudioById || {}) as Record<string, { id?: string; filename?: string; title?: string; url?: string; category?: string; role?: string }>;
        const list = Object.entries(byId)
          .filter(([, a]) => Boolean(a?.url) && (/bgm|music|trilha|soundtrack/i.test(`${a.category || ''} ${a.role || ''} ${a.filename || ''}`)))
          .map(([id, a]) => ({
            id,
            title: a.title || a.filename || id,
            url: String(a.url),
            category: a.category || a.role,
          }));
        if (list.length > 0) setBgmTracks(list);
      })
      .catch(() => {});
    return () => {
      bgmAudioRef.current?.pause();
    };
  }, []);

  const handleTogglePlayBgm = (track: { id: string; url: string }) => {
    if (playingBgmId === track.id) {
      bgmAudioRef.current?.pause();
      setPlayingBgmId(null);
      return;
    }
    if (!bgmAudioRef.current) {
      bgmAudioRef.current = new Audio();
    }
    bgmAudioRef.current.pause();
    bgmAudioRef.current.src = track.url;
    bgmAudioRef.current.volume = 0.65;
    bgmAudioRef.current.onended = () => setPlayingBgmId(null);
    bgmAudioRef.current.play().catch(() => {});
    setPlayingBgmId(track.id);
  };
  const [sfxLevel, setSfxLevel] = useState('SFX nativo pré-definido de cada efeito (100% sincronizado)');
  const [bgmDucking, setBgmDucking] = useState('-12 dB durante a fala');

  // 6. Entrega e Qualidade
  const [renderEngine, setRenderEngine] = useState('HyperFrames (Apache 2.0)');
  const [visualQa, setVisualQa] = useState(true);
  const [extraNotes, setExtraNotes] = useState('');

  const { user } = useAuth();
  const [copied, setCopied] = useState(false);

  // Estado do Rascunho / Planejamento v5.0
  const [loadedPlan, setLoadedPlan] = useState<PlannedJobRecord | null>(null);
  const [planAssets, setPlanAssets] = useState<JobManifestAsset[]>([]);
  const [planBeats, setPlanBeats] = useState<PlanBeat[]>([]);
  const [planPreflight, setPlanPreflight] = useState<PlanPreflight | undefined>(undefined);
  const [strategy, setStrategy] = useState<PlanStrategy>({});
  const [scheduledFor, setScheduledFor] = useState('');
  const [outputFilename, setOutputFilename] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [savedDraft, setSavedDraft] = useState(false);
  const [executingJob, setExecutingJob] = useState(false);
  const [generatingWithAi, setGeneratingWithAi] = useState(false);
  const [creatingVideo, setCreatingVideo] = useState(false);

  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  useEffect(() => {
    if (!selectedBrandId && !urlBrand && brands.length > 0) {
      setSelectedBrandId(brands[0].id);
    }
  }, [selectedBrandId, urlBrand, brands]);

  // Carrega catálogos reais em paralelo
  useEffect(() => {
    fetch('/api/studio/models')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.models)) {
          const filteredModels = SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS
            ? data.models
            : data.models.filter(
                (m: VideoModelRecord) =>
                  !m.scenes.some(
                    (sc) =>
                      Boolean(sc.worldId) ||
                      (sc.characterBindings && sc.characterBindings.length > 0) ||
                      (sc.propBindings && sc.propBindings.length > 0)
                  )
              );
          setModels(filteredModels);
          if (urlModel) {
            const match = filteredModels.find((m: VideoModelRecord) => m.id === urlModel);
            if (match) handleSelectModel(match);
          }
        }
      })
      .catch(() => {});

    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.styles)) {
          setStyles(data.styles);
          if (urlStyle) {
            const match = data.styles.find((s: VisualStyleRecord) => s.id === urlStyle);
            if (match) setSelectedStyleId(match.id);
          }
        }
      })
      .catch(() => {});

    fetch('/api/studio/effects')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.effects)) {
          setEffects(
            SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS
              ? data.effects
              : data.effects.filter(
                  (e: VisualEffectRecord) => !ARCHIVED_PROCEDURAL_EFFECT_IDS.has(e.id)
                )
          );
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlStyle, urlModel]);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, setBrands);
    return () => unsub();
  }, [user?.uid]);

  const activeBrand: UserBrandKit | null = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  const activeModel: VideoModelRecord | null = useMemo(
    () => models.find((m) => m.id === selectedModelId) || null,
    [models, selectedModelId]
  );

  const activeStyle: VisualStyleRecord | null = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const effectById = useMemo(() => new Map(effects.map((e) => [e.id, e])), [effects]);

  const activeSkinStyle: StageSkinStyle | null = useMemo(
    () =>
      activeStyle
        ? {
            id: activeStyle.id,
            googleFontsUrl: activeStyle.googleFontsUrl,
            cssSkinOverride: activeStyle.cssSkinOverride,
          }
        : null,
    [activeStyle]
  );

  const brandPalette: StageBrandPalette | null = useMemo(() => {
    const p =
      primaryColor ||
      (Array.isArray(activeBrand?.colors?.brand) ? activeBrand?.colors?.brand[0]?.hex : undefined) ||
      activeBrand?.accentColor;
    const s =
      secondaryColor ||
      (Array.isArray(activeBrand?.colors?.surfaces) ? activeBrand?.colors?.surfaces[0]?.hex : undefined);
    if (!p && !s) return null;
    return { primary: p, accent: p, secondary: s };
  }, [primaryColor, secondaryColor, activeBrand]);

  // Efeitos de prévia para os cards do Resumo do Manifesto
  const sampleStyleEffect = useMemo(
    () => effectById.get('cover-star') || effectById.get('ig-01-orbit') || effects[0] || null,
    [effectById, effects]
  );

  const modelPreviewEffect = useMemo(() => {
    if (!activeModel?.scenes?.length) return null;
    return effectById.get(activeModel.scenes[0].effectId) || sampleStyleEffect;
  }, [activeModel, effectById, sampleStyleEffect]);

  const firstSelectedEffect = useMemo(() => {
    if (selectedEffectIds.length === 0) return null;
    return effectById.get(selectedEffectIds[0]) || null;
  }, [selectedEffectIds, effectById]);

  // Ao selecionar um Modelo de Vídeo, aplica automaticamente o Estilo e todos os Efeitos do modelo
  const handleSelectModel = (model: VideoModelRecord | null) => {
    if (!model) {
      setSelectedModelId('');
      return;
    }
    setSelectedModelId(model.id);
    if (model.defaultStyleId) setSelectedStyleId(model.defaultStyleId);
    if (typeof model.totalDurationSec === 'number' && model.totalDurationSec > 0) {
      setDurationSec(model.totalDurationSec);
    }
    if (model.bgmCategory) setBgmStyle(model.bgmCategory);
    if (Array.isArray(model.scenes) && model.scenes.length > 0) {
      const uniqueModelEffects = Array.from(
        new Set(model.scenes.map((s) => s.effectId).filter(Boolean))
      );
      setSelectedEffectIds(uniqueModelEffects);
      const avgDur = Math.round(
        model.scenes.reduce((acc, s) => acc + (s.durationSec || 5), 0) / model.scenes.length
      );
      if (avgDur >= 1 && avgDur <= 10) setSceneDurationSec(avgDur);
    }
  };

  // Prefill via sessionStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem('vt_create_prefill');
      if (raw) {
        const data = JSON.parse(raw) as {
          brandId?: string;
          styleId?: string;
          modelId?: string;
          title?: string;
          idea?: string;
          prompt?: string;
          cta?: string;
          voice?: string;
          durationSec?: number;
        };
        if (data.brandId) setSelectedBrandId(data.brandId);
        if (data.styleId) setSelectedStyleId(data.styleId);
        if (data.modelId) setSelectedModelId(data.modelId);
        if (data.title) setBrandOrTopic(data.title);
        if (data.idea || data.prompt) {
          const text = data.idea || data.prompt || '';
          setAutoSummary(text);
          setMainMessage(text);
        }
        if (data.cta) setCtaText(data.cta);
        if (data.voice) setTtsVoice(data.voice);
        if (typeof data.durationSec === 'number') setDurationSec(data.durationSec);
        window.sessionStorage.removeItem('vt_create_prefill');
      }
    } catch {
      // ignore invalid prefill
    }
  }, []);

  // Hidratação de planejamento existente (/create/[planId])
  useEffect(() => {
    if (!activePlanId || !user?.uid || !urlBrand) return;
    let cancelled = false;
    getPlannedJobById(user.uid, urlBrand, activePlanId).then((plan) => {
      if (cancelled || !plan) return;
      setLoadedPlan(plan);
      setSelectedBrandId(plan.brandId);
      if (plan.modelId) setSelectedModelId(plan.modelId);
      if (plan.styleId) setSelectedStyleId(plan.styleId);
      if (plan.title) setBrandOrTopic(plan.title);

      const cleanIdea = plan.idea || '';
      const beatsFallback =
        !cleanIdea && plan.beats && plan.beats.length > 0
          ? plan.beats.map((b) => b.spoken || '').filter(Boolean).join(' ')
          : '';
      const richIdea = cleanIdea || beatsFallback || plan.generatedPrompt || '';
      if (richIdea) {
        setAutoSummary(richIdea);
        setMainMessage(richIdea);
      }

      const rawBrief = (plan.rawDoc?.brief as Record<string, unknown> | undefined) || {};
      const ctaFromPlan = String(rawBrief.cta || plan.rawDoc?.cta || '');
      if (ctaFromPlan) setCtaText(ctaFromPlan);

      if (plan.production_config) {
        const pc = plan.production_config;
        if (typeof pc.duration_sec === 'number') setDurationSec(pc.duration_sec);
        if (typeof pc.scene_duration_sec === 'number') {
          setSceneDurationSec(Math.min(10, Math.max(1, pc.scene_duration_sec)));
        }
        if (pc.aspect_ratio) {
          const ar = String(pc.aspect_ratio);
          if (ar.includes('16:9')) setAspectRatio('Horizontal 16:9 (1920×1080)');
          else if (ar.includes('1:1')) setAspectRatio('Quadrado 1:1 (1080×1080)');
          else if (ar.includes('720')) setAspectRatio('Vertical 9:16 (720×1280)');
          else setAspectRatio('Vertical 9:16 (1080×1920)');
        }
        if (typeof pc.fps === 'number') setFps(`${pc.fps} fps`);
        if (pc.narration?.voice) setTtsVoice(pc.narration.voice);
        if (pc.audio?.bgm_track_id) setBgmStyle(pc.audio.bgm_track_id);
        if (pc.audio?.sfx_profile) setSfxLevel(pc.audio.sfx_profile);
        if (Array.isArray(pc.palette_lock) && pc.palette_lock.length > 0) {
          setPrimaryColor(String(pc.palette_lock[0]));
          if (pc.palette_lock[1]) setSecondaryColor(String(pc.palette_lock[1]));
        }
      }

      const rawVis = (plan.rawDoc?.visual as Record<string, unknown> | undefined) || {};
      if (!plan.production_config?.palette_lock?.length) {
        if (rawVis.color) setPrimaryColor(String(rawVis.color));
        if (rawVis.color2) setSecondaryColor(String(rawVis.color2));
      }

      if (plan.manifestAssets) setPlanAssets(plan.manifestAssets);
      if (plan.beats) setPlanBeats(plan.beats);
      if (plan.preflight) setPlanPreflight(plan.preflight);
      if (plan.strategy) setStrategy(plan.strategy);
      if (plan.scheduledFor) setScheduledFor(plan.scheduledFor);
      if (plan.outputFilename) setOutputFilename(plan.outputFilename);

      if (Array.isArray(plan.selectedEffectIds) && plan.selectedEffectIds.length > 0) {
        setSelectedEffectIds(plan.selectedEffectIds);
      } else if (Array.isArray(plan.beats) && plan.beats.length > 0) {
        const derived = Array.from(
          new Set(
            plan.beats
              .map((b) => (b.effect_id ? String(b.effect_id).replace(/^\//, '').trim() : ''))
              .filter(Boolean)
          )
        );
        if (derived.length > 0) setSelectedEffectIds(derived);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePlanId, user?.uid, urlBrand]);

  const { activeBrand: globalActiveBrand, effectiveBrandPalette } = useActiveBrand();

  // Aplica Brand Kit se vier na URL ou sincroniza automaticamente com a Marca Ativa Global
  useEffect(() => {
    if (brands.length === 0 || selectedBrandId) return;
    if (urlBrand) {
      applyBrandKit(urlBrand);
    } else if (!activePlanId && globalActiveBrand?.id) {
      applyBrandKit(globalActiveBrand.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlBrand, brands, globalActiveBrand?.id, activePlanId]);

  const applyBrandKit = async (brandId: string) => {
    setSelectedBrandId(brandId);
    setSavedPreset(false);
    if (!brandId) return;
    const b = brands.find((item) => item.id === brandId);
    if (!b) return;
    setBrandOrTopic(`${b.name}${b.segment ? ` — ${b.segment}` : ''}`);
    if (!mainMessage) setMainMessage(b.tagline || '');
    setAudience(b.communication?.audience || '');
    setRegion(b.communication?.region || '');
    setCtaText(b.communication?.defaultCta || '');
    setPronunciation(b.ttsPronunciation || '');
    setPrimaryColor(
      (Array.isArray(b.colors?.brand) ? b.colors.brand[0]?.hex : undefined) ||
        b.accentColor ||
        ''
    );
    setSecondaryColor(
      (Array.isArray(b.colors?.surfaces) ? b.colors.surfaces[0]?.hex : undefined) || ''
    );
    setTtsVoice(b.defaultVoice || 'pt-BR-AntonioNeural (Masculina firme)');
    if (b.videoPrefs?.bgm) setBgmStyle(b.videoPrefs.bgm);
    if (b.videoPrefs?.sfx) setSfxLevel(b.videoPrefs.sfx);
    setFps(`${b.defaultFps || 30} fps`);
    setExtraNotes(b.videoPrefs?.forbidden ? `Proibido nesta marca: ${b.videoPrefs.forbidden}` : '');

    try {
      const res = await fetch(`/api/studio/brands/preset?brandId=${encodeURIComponent(brandId)}`);
      const data = await res.json();
      if (data?.exists && data?.preset) {
        const p = data.preset;
        if (typeof p.selectedModelId === 'string') setSelectedModelId(p.selectedModelId);
        if (typeof p.selectedStyleId === 'string') setSelectedStyleId(p.selectedStyleId);
        if (p.mode === 'auto' || p.mode === 'manual') setMode(p.mode);
        if (Array.isArray(p.selectedEffectIds)) setSelectedEffectIds(p.selectedEffectIds);
        if (typeof p.durationSec === 'number') setDurationSec(p.durationSec);
        if (typeof p.aspectRatio === 'string') setAspectRatio(p.aspectRatio);
        if (typeof p.platform === 'string') setPlatform(p.platform);
        if (typeof p.fps === 'string') setFps(p.fps);
        if (typeof p.hookStyle === 'string') setHookStyle(p.hookStyle);
        if (typeof p.syncSubtitles === 'boolean') setSyncSubtitles(p.syncSubtitles);
        if (typeof p.endCard === 'boolean') setEndCard(p.endCard);
        if (typeof p.primaryColor === 'string') setPrimaryColor(p.primaryColor);
        if (typeof p.secondaryColor === 'string') setSecondaryColor(p.secondaryColor);
        if (typeof p.bgmStyle === 'string') setBgmStyle(p.bgmStyle);
        if (typeof p.sfxLevel === 'string') setSfxLevel(p.sfxLevel);
      }
    } catch {
      // Sem preset salvo ainda
    }
  };

  const handleSaveBrandPreset = async () => {
    if (!selectedBrandId) {
      alert('Selecione uma marca no Resumo do Manifesto antes de salvar as predefinições.');
      return;
    }
    setSavingPreset(true);
    setSavedPreset(false);
    try {
      const res = await fetch('/api/studio/brands/preset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: selectedBrandId,
          preset: {
            selectedModelId,
            selectedStyleId,
            selectedEffectIds,
            mode,
            durationSec,
            sceneDurationSec,
            aspectRatio,
            platform,
            fps,
            cutPacing,
            hookStyle,
            syncSubtitles,
            endCard,
            primaryColor,
            secondaryColor,
            sceneBg,
            typography,
            motionIntensity,
            transitions,
            imageType,
            logoPath,
            searchArchiveOrg,
            allowPolymorphicCreativeSlots,
            allowDynamicEffectExtension,
            ttsVoice,
            bgmStyle,
            sfxLevel,
            extraNotes,
          },
        }),
      });
      if (!res.ok) throw new Error('Falha ao salvar');
      setSavedPreset(true);
      setTimeout(() => setSavedPreset(false), 3000);
    } catch (err) {
      console.error('Erro ao salvar predefinições da marca:', err);
      alert('Não foi possível salvar as predefinições da marca.');
    } finally {
      setSavingPreset(false);
    }
  };

  const toggleEffect = (id: string) => {
    setSelectedEffectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleTransition = (tr: string) => {
    setTransitions((prev) =>
      prev.includes(tr) ? prev.filter((item) => item !== tr) : [...prev, tr]
    );
  };

  const toggleAccordion = (key: AccordionKey) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Monta o Prompt Unificado v5.0 completo (catálogos reais + JSON schema + endpoint /api/studio/plans)
  const generatedPrompt = useMemo(() => {
    const fallbackBrand: UserBrandKit = activeBrand || {
      id: selectedBrandId || 'sua-marca',
      name: brandOrTopic.trim() || 'Sua Marca',
      segment: 'Geral',
      accentColor: primaryColor.trim() || '#D4AF37',
      defaultVoice: ttsVoice,
      ttsPronunciation: pronunciation.trim() || undefined,
      communication: {
        tone: ttsTone,
        channels: platform,
        defaultCta: ctaText.trim() || 'Saiba mais',
        audience: audience.trim() || undefined,
        region: region.trim() || undefined,
      },
      essentialAssets: [],
    };

    const campaignTopic =
      mode === 'auto'
        ? autoSummary.trim() || brandOrTopic.trim() || undefined
        : [brandOrTopic.trim(), mainMessage.trim()].filter(Boolean).join(' — ') || undefined;

    const arShort = aspectRatio.includes('16:9')
      ? '16:9'
      : aspectRatio.includes('1:1')
        ? '1:1'
        : '9:16';
    const fpsNum = parseInt(fps, 10) || 30;

    const extraLines: string[] = [];
    if (mode === 'manual') {
      if (objective) extraLines.push(`- **Objetivo**: ${objective}`);
      if (audience.trim()) extraLines.push(`- **Público-alvo**: ${audience.trim()}`);
      if (region.trim()) extraLines.push(`- **Região / Praça**: ${region.trim()}`);
      if (ctaText.trim()) extraLines.push(`- **CTA Final**: ${ctaText.trim()}`);
      extraLines.push(`- **Gancho (0–3s)**: ${hookStyle}`);
      extraLines.push(`- **Ritmo / Movimento**: ${cutPacing} · Intensidade ${motionIntensity}`);
      if (transitions.length > 0) extraLines.push(`- **Transições**: ${transitions.join(', ')}`);
      extraLines.push(`- **Legendas Karaoke**: ${syncSubtitles ? 'Sim' : 'Não'} | **Cartela Final**: ${endCard ? 'Sim' : 'Não'}`);
      extraLines.push(`- **Voz**: ${ttsVoice} (${ttsSpeed} · ${ttsTone})`);
      if (includeBgm) extraLines.push(`- **Trilha Sonora**: ${bgmStyle} (Ducking: ${bgmDucking})`);
      extraLines.push(`- **Motor**: ${renderEngine} | **QA Visual**: ${visualQa ? 'Obrigatório' : 'Opcional'}`);
      if (strategy.pillar || strategy.persona || strategy.funnel_stage) {
        extraLines.push(`- **Estratégia**: Pilar=${strategy.pillar || 'N/A'} | Persona=${strategy.persona || 'N/A'} | Funil=${strategy.funnel_stage || 'N/A'}`);
      }
      if (outputFilename) extraLines.push(`- **Arquivo Final**: ${outputFilename}`);
      if (extraNotes.trim()) extraLines.push(`- **Observações**: ${extraNotes.trim()}`);
    }

    return buildPlanningAgentPrompt({
      uid: user?.uid || 'SEU_UID',
      brand: fallbackBrand,
      count: 1,
      durationSec,
      sceneDurationSec,
      campaignTopic,
      includeBgm,
      allowPolymorphicCreativeSlots,
      allowDynamicEffectExtension,
      preferredStyleId: selectedStyleId,
      preferredModelId: selectedModelId || undefined,
      preferredEffectIds: selectedEffectIds,
      aspectRatio: arShort,
      fps: fpsNum,
      voice: ttsVoice,
      extraBriefingBlock: extraLines.length > 0 ? extraLines.join('\n') : undefined,
    });
  }, [
    user?.uid,
    activeBrand,
    selectedBrandId,
    selectedStyleId,
    selectedModelId,
    selectedEffectIds,
    mode,
    autoSummary,
    durationSec,
    sceneDurationSec,
    includeBgm,
    allowPolymorphicCreativeSlots,
    allowDynamicEffectExtension,
    brandOrTopic,
    mainMessage,
    audience,
    region,
    objective,
    ctaText,
    pronunciation,
    aspectRatio,
    platform,
    fps,
    cutPacing,
    hookStyle,
    syncSubtitles,
    endCard,
    primaryColor,
    motionIntensity,
    transitions,
    ttsVoice,
    ttsSpeed,
    ttsTone,
    bgmStyle,
    bgmDucking,
    renderEngine,
    visualQa,
    strategy,
    outputFilename,
    extraNotes,
  ]);

  // Salvar Rascunho (preserva status 'ready' se já estiver pronto; retorna sempre o planId salvo)
  const handleSaveDraft = async (): Promise<string | null> => {
    if (!user?.uid) return null;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca no Resumo do Manifesto antes de salvar o rascunho.');
      return null;
    }

    setSavingDraft(true);
    let resolvedPlanId: string | null = activePlanId || createdPlanId || null;
    try {
      const title =
        brandOrTopic.trim() || (mode === 'manual' ? mainMessage.trim() : autoSummary.trim()).slice(0, 60) || loadedPlan?.title || 'Rascunho de Vídeo';
      const idea = mode === 'manual'
        ? (mainMessage.trim() || autoSummary.trim())
        : (autoSummary.trim() || mainMessage.trim());

      const production_config = {
        ...(loadedPlan?.production_config || {}),
        duration_sec: durationSec,
        scene_duration_sec: sceneDurationSec,
        aspect_ratio: aspectRatio.includes('16:9')
          ? '16:9'
          : aspectRatio.includes('1:1')
            ? '1:1'
            : '9:16',
        fps: parseInt(fps, 10) || 30,
        pace: cutPacing,
        palette_lock: [primaryColor, secondaryColor].filter(Boolean),
        narration: { voice: ttsVoice, rate: ttsSpeed, tone: ttsTone },
        audio: { bgm_track_id: bgmStyle, sfx_profile: sfxLevel },
        delivery: { engine: renderEngine, visual_qa: visualQa },
      };

      if (activePlanId && loadedPlan) {
        await updatePlannedJob(
          user.uid,
          loadedPlan.brandId,
          activePlanId,
          {
            title,
            idea,
            generatedPrompt,
            styleId: selectedStyleId,
            modelId: selectedModelId || undefined,
            captionThemeId,
            narrativeFormat,
            cast: [heroCharacter],
            worlds: [heroEnvironment],
            selectedEffectIds,
            status: loadedPlan.status === 'ready' ? 'ready' : 'draft',
            fullNarration: mainMessage || loadedPlan.fullNarration || '',
            strategy,
            production_config,
            scheduledFor: scheduledFor || undefined,
            outputFilename: outputFilename || undefined,
            manifestAssets: planAssets,
            beats: planBeats,
          },
          loadedPlan.sourceCollection
        );
      } else {
        const createdId = await createPlannedJob(user.uid, {
          brandId: targetBrand,
          styleId: selectedStyleId,
          modelId: selectedModelId || undefined,
          captionThemeId,
          narrativeFormat,
          cast: [heroCharacter],
          worlds: [heroEnvironment],
          selectedEffectIds,
          title,
          idea,
          generatedPrompt,
          priority: 'normal',
          order: 99,
          status: 'draft',
          fullNarration: mainMessage || '',
          strategy,
          production_config,
          scheduledFor: scheduledFor || undefined,
          outputFilename: outputFilename || undefined,
          manifestAssets: planAssets,
          preflight: planPreflight,
          beats: planBeats,
        });
        resolvedPlanId = createdId;
        setCreatedPlanId(createdId);
      }
      setSavedDraft(true);
      setTimeout(() => setSavedDraft(false), 2400);
      return resolvedPlanId;
    } catch (err) {
      console.error('Erro ao salvar planejamento:', err);
      alert('Não foi possível salvar o planejamento. Verifique sua conexão e tente novamente.');
      return null;
    } finally {
      setSavingDraft(false);
    }
  };

  // Salva o formulário como Planejamento Rascunho (status: 'draft') — só vira planejamento real após passar pelo motor de IA!
  const handleGeneratePlan = async () => {
    if (!user?.uid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca no Resumo do Manifesto antes de salvar o rascunho.');
      return;
    }

    setExecutingJob(true);
    try {
      const title =
        brandOrTopic.trim() || (mode === 'manual' ? mainMessage.trim() : autoSummary.trim()).slice(0, 60) || loadedPlan?.title || 'Rascunho de Planejamento';
      const idea = mode === 'manual'
        ? (mainMessage.trim() || autoSummary.trim())
        : (autoSummary.trim() || mainMessage.trim());

      const production_config = {
        ...(loadedPlan?.production_config || {}),
        duration_sec: durationSec,
        scene_duration_sec: sceneDurationSec,
        aspect_ratio: aspectRatio.includes('16:9')
          ? '16:9'
          : aspectRatio.includes('1:1')
            ? '1:1'
            : '9:16',
        fps: parseInt(fps, 10) || 30,
        pace: cutPacing,
        palette_lock: [primaryColor, secondaryColor].filter(Boolean),
        narration: { voice: ttsVoice, rate: ttsSpeed, tone: ttsTone },
        audio: {
          bgm_track_id: includeBgm ? bgmStyle : 'none',
          sfx_profile: sfxLevel,
        },
        delivery: { engine: renderEngine, visual_qa: visualQa },
      };

      if (activePlanId && loadedPlan) {
        await updatePlannedJob(
          user.uid,
          loadedPlan.brandId,
          activePlanId,
          {
            title,
            idea,
            generatedPrompt,
            styleId: selectedStyleId,
            modelId: selectedModelId || undefined,
            captionThemeId,
            narrativeFormat,
            cast: [heroCharacter],
            worlds: [heroEnvironment],
            selectedEffectIds,
            status: loadedPlan.status === 'ready' ? 'ready' : 'draft',
            fullNarration: mainMessage || loadedPlan.fullNarration || '',
            strategy,
            production_config,
            scheduledFor: scheduledFor || undefined,
            outputFilename: outputFilename || undefined,
            manifestAssets: planAssets,
            beats: planBeats,
          },
          loadedPlan.sourceCollection
        );
      } else {
        await createPlannedJob(user.uid, {
          brandId: targetBrand,
          styleId: selectedStyleId,
          modelId: selectedModelId || undefined,
          captionThemeId,
          narrativeFormat,
          cast: [heroCharacter],
          worlds: [heroEnvironment],
          selectedEffectIds,
          title,
          idea,
          generatedPrompt,
          priority: 'normal',
          order: 99,
          status: 'draft',
          strategy,
          production_config,
          scheduledFor: scheduledFor || undefined,
          outputFilename: outputFilename || undefined,
          manifestAssets: planAssets,
          preflight: planPreflight,
          beats: planBeats,
        });
      }

      router.push('/planning');
    } finally {
      setExecutingJob(false);
    }
  };

  // Gera o Planejamento completo (Geral + Cenas) ou apenas Plano de Cenas (onlyScenes)
  const handleCreateWithAi = async (opts?: {
    providerProfile?: AiProviderProfile;
    llmModel?: string;
    userObservations?: string;
    onlyScenes?: boolean;
  }) => {
    if (!user?.uid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca no Resumo do Manifesto antes de criar com IA.');
      return;
    }
    if (!autoSummary.trim() && !mainMessage.trim() && !brandOrTopic.trim()) {
      alert('Preencha pelo menos a ideia principal ou o assunto do vídeo antes de gerar o plano.');
      return;
    }

    setGeneratingWithAi(true);
    try {
      const savedPlanId = await handleSaveDraft();
      const title =
        brandOrTopic.trim() || autoSummary.trim().slice(0, 60) || loadedPlan?.title || 'Novo Planejamento';
      const idea = autoSummary.trim() || mainMessage.trim() || loadedPlan?.idea || '';
      const selectedAttachments = (loadedPlan?.attachments || []).concat(
        planAssets
          .filter((a) => Boolean(a.storageUrl))
          .map((a) => ({
            url: a.storageUrl,
            mimeType: /\.(mp4|mov|webm)$/i.test(a.name) ? 'video/mp4' : 'image/jpeg',
            filename: a.name,
          }))
      );
      const res = await fetch('/api/studio/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          brandId: targetBrand,
          planId: savedPlanId || activePlanId || undefined,
          sourceCollection: loadedPlan?.sourceCollection,
          promptText: opts?.userObservations
            ? `${generatedPrompt}\n\n### OBSERVAÇÕES PRINCIPAIS DO USUÁRIO\n${opts.userObservations}`
            : generatedPrompt,
          providerProfile: opts?.providerProfile || 'self_hosted_oss',
          llmModel: opts?.llmModel,
          onlyScenes: Boolean(opts?.onlyScenes),
          fullNarration: mainMessage || loadedPlan?.fullNarration || '',
          storyboardStrategy: strategy.pillar || '',
          title,
          idea: [idea, mainMessage, objective ? `Objetivo: ${objective}` : '', ctaText ? `CTA: ${ctaText}` : '']
            .filter(Boolean)
            .join('\n'),
          styleId: selectedStyleId,
          modelId: selectedModelId || undefined,
          selectedEffectIds,
          durationSec,
          sceneDurationSec,
          aspectRatio,
          fps: parseInt(fps, 10) || 30,
          includeBgm,
          attachments: selectedAttachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || 'Não foi possível gerar com IA.');
        return;
      }
      const plan = data.plan || {};
      if (typeof plan.title === 'string' && plan.title.trim()) {
        setBrandOrTopic(plan.title.trim());
      }
      if (typeof plan.fullNarration === 'string' && plan.fullNarration.trim()) {
        setMainMessage(plan.fullNarration.trim());
        setAutoSummary(plan.fullNarration.trim());
      }
      if (typeof plan.styleId === 'string' && plan.styleId.trim()) {
        setSelectedStyleId(plan.styleId.trim());
      }
      if (typeof plan.captionThemeId === 'string' && plan.captionThemeId.trim()) {
        setCaptionThemeId(plan.captionThemeId.trim());
      }
      if (typeof plan.typography === 'string' && plan.typography.trim()) {
        setTypography(plan.typography.trim());
      }
      if (Array.isArray(plan.selectedEffectIds) && plan.selectedEffectIds.length > 0) {
        setSelectedEffectIds(plan.selectedEffectIds);
      }
      if (plan.briefing && typeof plan.briefing === 'object') {
        const br = plan.briefing as Record<string, string>;
        if (br.audience) setAudience(br.audience);
        if (br.region) setRegion(br.region);
        if (br.objective) setObjective(br.objective);
        if (br.ctaText) setCtaText(br.ctaText);
      }
      if (plan.strategy && typeof plan.strategy === 'object') {
        setStrategy((prev) => ({ ...prev, ...(plan.strategy as Record<string, unknown>) }));
      }
      if (plan.production_config && typeof plan.production_config === 'object') {
        const pc = plan.production_config as Record<string, unknown>;
        if (pc.pace === 'Calmo' || pc.pace === 'Dinâmico' || pc.pace === '1.0s Micro-cuts') {
          setCutPacing(pc.pace);
        }
        if (typeof pc.hookStyle === 'string' && pc.hookStyle) setHookStyle(pc.hookStyle);
        const narr = pc.narration as Record<string, string> | undefined;
        if (narr?.voice) setTtsVoice(narr.voice);
        if (narr?.rate) setTtsSpeed(narr.rate);
        if (narr?.tone) setTtsTone(narr.tone);
        const aud = pc.audio as Record<string, unknown> | undefined;
        if (typeof aud?.includeBgm === 'boolean') setIncludeBgm(aud.includeBgm);
        if (typeof aud?.bgm_track_id === 'string' && aud.bgm_track_id) setBgmStyle(aud.bgm_track_id);
        if (typeof aud?.sfx_profile === 'string' && aud.sfx_profile) setSfxLevel(aud.sfx_profile);
      }
      const rawScenes = Array.isArray(plan.beats) && plan.beats.length > 0
        ? plan.beats
        : Array.isArray(plan.scenes)
          ? plan.scenes
          : [];
      if (rawScenes.length > 0) {
        const mappedBeats: PlanBeat[] = rawScenes.map((s: Record<string, unknown>, idx: number) => ({
          order: Number(s.order ?? idx + 1),
          title: String(s.title || s.effectId || `Cena ${idx + 1}`),
          startSec: Number(s.startSec ?? idx * sceneDurationSec),
          endSec: Number(s.endSec ?? (idx + 1) * sceneDurationSec),
          effectId: String(s.effectId || ''),
          spoken: String(s.spoken || s.narrationSegment || ''),
          onScreenText: String(s.onScreenText || s.headline || ''),
          visualIntent: String(s.visualIntent || s.visualDescription || ''),
          characterIds: Array.isArray(s.characterIds) ? (s.characterIds as string[]) : [],
          worldId: typeof s.worldId === 'string' ? s.worldId : undefined,
          propIds: Array.isArray(s.propIds) ? (s.propIds as string[]) : [],
          sfxRoles: Array.isArray(s.sfxRoles) ? (s.sfxRoles as string[]) : [],
        }));
        setPlanBeats(mappedBeats);
        setScenesModalOpen(true);
      }
      setLoadedPlan((prev) => (prev ? { ...prev, ...plan, beats: rawScenes.length > 0 ? rawScenes : prev.beats, status: 'ready' } : prev));
      setSavedDraft(true);
      setTimeout(() => setSavedDraft(false), 2500);
    } catch (err) {
      console.error('Erro ao criar com IA:', err);
      alert('Erro ao conectar com a API Gemini.');
    } finally {
      setGeneratingWithAi(false);
    }
  };

  const handleCreateVideo = async (opts?: {
    providerProfile?: AiProviderProfile;
    llmModel?: string;
    userObservations?: string;
  }) => {
    if (!user?.uid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca antes de criar o vídeo.');
      return;
    }
    if (!autoSummary.trim() && !mainMessage.trim() && !brandOrTopic.trim()) {
      alert('Preencha pelo menos a ideia principal ou o assunto do vídeo antes de criar o vídeo.');
      return;
    }
    setCreatingVideo(true);
    try {
      const savedPlanId = await handleSaveDraft();
      if (!savedPlanId) return;
      const newJobId = `job_${Date.now()}`;
      const idToken = await user.getIdToken();
      const res = await fetch('/api/studio/microjobs/step_1_init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          uid: user.uid,
          brandId: targetBrand,
          jobId: newJobId,
          taskId: 'step_1_init',
          providerProfile: opts?.providerProfile || 'self_hosted_oss',
          input: {
            planId: savedPlanId,
            title: brandOrTopic.trim() || autoSummary.trim().slice(0, 60) || loadedPlan?.title || 'Novo Vídeo',
            idea: autoSummary.trim() || mainMessage.trim() || loadedPlan?.idea || '',
            mainMessage,
            userObservations: opts?.userObservations || '',
            llmModel: opts?.llmModel,
            styleId: selectedStyleId,
            modelId: selectedModelId || undefined,
            durationSec,
          },
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData?.error || `Erro HTTP ${res.status} ao criar trabalho.`);
      }
      const isAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
      router.push(`${isAdminRoute ? '/admin/engine' : '/engine'}/${encodeURIComponent(newJobId)}?brandId=${encodeURIComponent(targetBrand)}`);
    } catch (err) {
      console.error('Erro ao criar vídeo:', err);
      alert(err instanceof Error ? err.message : 'Erro ao iniciar a geração do vídeo.');
    } finally {
      setCreatingVideo(false);
    }
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClearAll = () => {
    setSelectedModelId('');
    setSelectedStyleId('automatico');
    setSelectedEffectIds([]);
    setAutoSummary('');
    setBrandOrTopic('');
    setMainMessage('');
    setAudience('');
    setRegion('');
    setCtaText('');
    setPronunciation('');
    setPrimaryColor('');
    setSecondaryColor('');
    setLogoPath('');
    setExtraNotes('');
  };

  const estScenes = Math.max(1, Math.ceil(durationSec / sceneDurationSec));
  const essentialCount = activeBrand?.essentialAssets?.length || 0;

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col">
      {/* Immersive Sticky Top Bar (Limpa — sem seletor de marca nem botões extras) */}
      <header className="sticky top-0 z-30 bg-[#070709]/92 backdrop-blur-xl border-b border-zinc-800/80">
        <div className="max-w-[1640px] mx-auto px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Link
              href={activePlanId ? '/planning' : '/new'}
              className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
              title="Voltar"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight truncate">
                  Planejamento de Vídeo
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-400/35 text-[10px] font-black text-gold-300 shrink-0">
                  v5.0
                </span>
                {activePlanId && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300 shrink-0">
                    Editando Rascunho
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 truncate hidden sm:block">
                Configure marca, modelo, estilo e ideia central para gerar seu planejamento de vídeo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={savingDraft}
              onClick={handleSaveDraft}
              className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/45 text-xs font-extrabold text-white flex items-center gap-1.5 transition-colors"
            >
              {savingDraft ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-400" />
              ) : savedDraft ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Save className="w-3.5 h-3.5 text-gold-400" />
              )}
              <span>{savedDraft ? 'Salvo!' : 'Salvar'}</span>
            </button>

            <button
              type="button"
              disabled={generatingWithAi}
              onClick={() => setConfirmModal('generate_plan')}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black text-xs font-black flex items-center gap-1.5 shadow-lg shadow-gold-600/25 transition-all"
            >
              {generatingWithAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{generatingWithAi ? 'Gerando...' : 'Gerar Plano'}</span>
            </button>

            <button
              type="button"
              disabled={creatingVideo || generatingWithAi}
              onClick={() => setConfirmModal('generate_video')}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black text-xs font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/25 transition-all"
            >
              {creatingVideo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>{creatingVideo ? 'Criando Vídeo...' : 'Criar Vídeo'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 3-Column Immersive Workspace (Zero scroll-inside-scroll) */}
      <main className="flex-1 max-w-[1640px] w-full mx-auto px-5 sm:px-7 py-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* COLUNA 1 (Esquerda · 3 cols · Fixa na tela, apenas conteúdo interno scrollável) */}
          <aside className="xl:col-span-3 xl:sticky xl:top-[84px] xl:h-[calc(100vh-116px)] xl:max-h-[calc(100vh-116px)] xl:overflow-hidden xl:flex xl:flex-col">
            <div className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 flex flex-col gap-4 h-full min-h-0 overflow-hidden">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/70 shrink-0">
                <span className="text-[11px] font-black uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5" />
                  Resumo do Plano
                </span>
                <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300">
                  {durationSec}s · ~{estScenes}c
                </span>
              </div>

              <div className="space-y-4 xl:flex-1 xl:min-h-0 xl:overflow-y-auto xl:pr-1">
                {/* Seletor de Marca com Logomarca Real DENTRO do Resumo do Manifesto */}
                <BrandRichSelector
                  brands={brands}
                  selectedBrandId={selectedBrandId}
                  onSelectBrand={applyBrandKit}
                  manifestAssets={planAssets}
                />

                {activeBrand && essentialCount > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-[10px] font-bold text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{essentialCount} mídia(s) essencial(is) obrigatória(s) ativa(s).</span>
                  </div>
                )}

                {/* 3 Cards de Seleção Atual com Prévia Visual Real -> Abrem Modal Imersivo ou Tela Cheia */}
                <div className="space-y-2.5 pt-1">
                  <VisualSummaryPickerCard
                    label="Modelo de Vídeo"
                    title={activeModel ? activeModel.name : 'Nenhum modelo fixo'}
                    subtitle={
                      activeModel
                        ? `${activeModel.scenes.length} cenas • ${activeModel.totalDurationSec}s`
                        : 'Livre (modelo efêmero em runtime)'
                    }
                    badge={activeModel ? 'MODELO' : 'LIVRE'}
                    previewEffect={modelPreviewEffect}
                    skinStyle={activeSkinStyle}
                    brandPalette={brandPalette}
                    emptyIcon={<Clapperboard className="w-5 h-5" />}
                    onOpenModal={() => setModelModalOpen(true)}
                    onOpenFullscreen={() => setFullscreenTarget('model')}
                  />

                  <VisualSummaryPickerCard
                    label="Tema & Estilo"
                    title={activeStyle ? activeStyle.name : 'Automático (IA)'}
                    subtitle={
                      activeStyle
                        ? `${activeStyle.family} • ${activeStyle.surfaceFx?.material || 'Design System'}`
                        : 'IA escolhe o melhor tema visual'
                    }
                    badge={activeStyle ? 'ATIVO' : 'AUTO'}
                    previewEffect={activeStyle ? sampleStyleEffect : null}
                    skinStyle={activeSkinStyle}
                    brandPalette={brandPalette}
                    emptyIcon={<Palette className="w-5 h-5" />}
                    onOpenModal={() => setStyleModalOpen(true)}
                    onOpenFullscreen={() => setFullscreenTarget('style')}
                  />

                  <VisualSummaryPickerCard
                    label="Efeitos Visuais"
                    title={
                      selectedEffectIds.length > 0
                        ? `${selectedEffectIds.length} efeito(s) selecionado(s)`
                        : 'Nenhum selecionado'
                    }
                    subtitle={
                      selectedEffectIds.length > 0
                        ? selectedEffectIds.slice(0, 3).join(', ') +
                          (selectedEffectIds.length > 3 ? ` +${selectedEffectIds.length - 3}` : '')
                        : 'Seleção automática dos 45 efeitos'
                    }
                    badge={selectedEffectIds.length > 0 ? `${selectedEffectIds.length} FX` : 'AUTO'}
                    previewEffect={firstSelectedEffect}
                    skinStyle={activeSkinStyle}
                    brandPalette={brandPalette}
                    emptyIcon={<Layers className="w-5 h-5" />}
                    onOpenModal={() => setEffectsModalOpen(true)}
                    onOpenFullscreen={() => setFullscreenTarget('effects')}
                  />
                </div>

                {/* Botão Plano de Cenas (abre Modal Imersivo de Cenas) */}
                <button
                  type="button"
                  onClick={() => setScenesModalOpen(true)}
                  className="w-full p-3 rounded-xl bg-zinc-950/90 hover:bg-zinc-900 border border-gold-500/30 hover:border-gold-500/60 flex items-center justify-between gap-2 transition text-left"
                >
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-gold-400 block">
                      Plano de Cenas
                    </span>
                    <span className="text-xs font-extrabold text-white">
                      {planBeats.length > 0 ? `${planBeats.length} cenas · ${durationSec}s` : 'Abrir Storyboard'}
                    </span>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-gold-500/15 text-[10px] font-bold text-gold-300">
                    Abrir
                  </span>
                </button>

                {/* Métricas rápidas */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800/70">
                  <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80">
                    <span className="text-[9px] font-bold uppercase text-zinc-500 block">Ritmo</span>
                    <span className="text-xs font-extrabold text-white">{sceneDurationSec}s / cena</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80">
                    <span className="text-[9px] font-bold uppercase text-zinc-500 block">Anexos</span>
                    <span className="text-xs font-extrabold text-white flex items-center gap-1">
                      <Paperclip className="w-3 h-3 text-emerald-400" />
                      {planAssets.length} arquivo(s)
                    </span>
                  </div>
                </div>
              </div>

              {/* Salvar Predefinições (fixo no rodapé do Resumo do Manifesto) */}
              <button
                type="button"
                disabled={savingPreset || !selectedBrandId}
                onClick={handleSaveBrandPreset}
                className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all shrink-0 ${
                  selectedBrandId
                    ? 'bg-zinc-900 hover:bg-zinc-800 border-gold-500/40 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                {savingPreset ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-400" />
                ) : savedPreset ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <BookmarkCheck className="w-3.5 h-3.5 text-gold-400" />
                )}
                <span>
                  {savedPreset
                    ? 'Predefinições Salvas!'
                    : selectedBrandId
                      ? 'Salvar Predefinições da Marca'
                      : 'Selecione uma marca para predefinir'}
                </span>
              </button>
            </div>
          </aside>

          {/* COLUNA 2 (Centro · 5 cols): Configuração Fluida do Planejamento v5.0 */}
          <div className="xl:col-span-5 space-y-5">
            {/* Switch Automático vs Manual (Títulos brancos quando checados!) */}
            <section className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-white">Modo de Planejamento</h2>
                  <p className="text-[11px] text-zinc-400">
                    Resumo rápido com IA ou controle total de cada container.
                  </p>
                </div>

                <div className="inline-flex p-1 rounded-xl bg-zinc-950 border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setMode('auto')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                      mode === 'auto'
                        ? 'bg-gold-500/25 border border-gold-400 text-white'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                    <span>Automático</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('manual')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                      mode === 'manual'
                        ? 'bg-gold-500/25 border border-gold-400 text-white'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5 text-gold-400" />
                    <span>Manual</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('auto')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    mode === 'auto'
                      ? 'bg-gradient-to-br from-gold-500/20 via-gold-500/10 to-zinc-950 border-gold-400 text-white'
                      : 'bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                      Automático
                    </span>
                    {mode === 'auto' && (
                      <span className="px-1.5 py-0.5 rounded bg-gold-500 text-black text-[9px] font-black">
                        ATIVO
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-300/90 mt-1 leading-relaxed">
                    Descreva a ideia central e a IA resolve o resto.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('manual')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    mode === 'manual'
                      ? 'bg-gradient-to-br from-gold-500/20 via-gold-500/10 to-zinc-950 border-gold-400 text-white'
                      : 'bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-gold-400" />
                      Manual
                    </span>
                    {mode === 'manual' && (
                      <span className="px-1.5 py-0.5 rounded bg-gold-500 text-black text-[9px] font-black">
                        ATIVO
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-300/90 mt-1 leading-relaxed">
                    Controle total sobre briefing, ritmo, áudio e estratégia.
                  </p>
                </button>
              </div>
            </section>

            {/* Containers do Planejamento v5.0 */}
            {mode === 'auto' ? (
              <div className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-white block">
                    Ideia central do vídeo (marca, oferta, público e mensagem)
                  </label>
                  <textarea
                    rows={5}
                    value={autoSummary}
                    onChange={(e) => setAutoSummary(e.target.value)}
                    placeholder="Ex: Vídeo de 45 segundos destacando entrega expressa em 30 minutos, estoque local real e atendimento via WhatsApp."
                    className={INPUT_CLS}
                  />
                </div>

                {/* Checkbox de Trilha Sonora próximo da ideia central */}
                <label className="flex items-center gap-3 p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 hover:border-gold-500/40 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={includeBgm}
                    onChange={(e) => setIncludeBgm(e.target.checked)}
                    className="w-4 h-4 rounded accent-gold-500 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-white block">
                      Incluir trilha sonora de fundo (BGM)
                    </span>
                    <span className="text-[10px] text-zinc-400 block">
                      Se desmarcado, o vídeo terá apenas narração e efeitos sonoros (SFX).
                    </span>
                  </div>
                </label>

                <div className="space-y-2 pt-1">
                  <StudioToggle
                    checked={allowPolymorphicCreativeSlots}
                    onChange={setAllowPolymorphicCreativeSlots}
                    label="Liberdade visual nos espaços de mídia"
                    hint="A IA pode preencher os espaços visuais com foto, vídeo, GIF, imagem IA ou animação."
                  />
                  <StudioToggle
                    checked={allowDynamicEffectExtension}
                    onChange={setAllowDynamicEffectExtension}
                    label="Adaptar duração e quantidade de itens"
                    hint="Ajusta automaticamente listas e cards conforme o tamanho do roteiro."
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Accordion 1: Briefing */}
                <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion('briefing')}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">Briefing & Copy</p>
                        <p className="text-[11px] text-zinc-400">Tema, mensagem central, público, objetivo e CTA</p>
                      </div>
                    </div>
                    {openAccordions.briefing ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                  {openAccordions.briefing && (
                    <div className="px-5 pb-5 pt-3 space-y-3.5 border-t border-zinc-800/70">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Marca, produto ou assunto</label>
                        <input
                          type="text"
                          value={brandOrTopic}
                          onChange={(e) => setBrandOrTopic(e.target.value)}
                          placeholder="Ex: Incomtec — loja online de informática e T.I."
                          className={INPUT_CLS}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">O que deve aparecer e ser falado</label>
                        <textarea
                          rows={3}
                          value={mainMessage}
                          onChange={(e) => setMainMessage(e.target.value)}
                          placeholder="Ex: entrega em 30 minutos em Manaus, estoque real, atendimento rápido..."
                          className={INPUT_CLS}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Público-alvo</label>
                          <Select
                            value={audience || 'automatico'}
                            onChange={(val) => setAudience(val === 'automatico' ? '' : val)}
                            options={[
                              { value: 'automatico', label: 'Livre / Automático (IA decide)' },
                              { value: 'Empreendedores & Donos de Negócio', label: 'Empreendedores & Donos de Negócio' },
                              { value: 'Criadores de Conteúdo', label: 'Criadores de Conteúdo' },
                              { value: 'Profissionais Liberais', label: 'Profissionais Liberais' },
                              { value: 'Jovens 18–25', label: 'Jovens 18–25' },
                              { value: 'Público Geral (B2C)', label: 'Público Geral (B2C)' },
                              { value: 'Empresas B2B', label: 'Empresas B2B' },
                              { value: 'Infoprodutores & Agências', label: 'Infoprodutores & Agências' },
                              { value: 'Consumidores Premium', label: 'Consumidores Premium' },
                            ]}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Região / praça</label>
                          <Select
                            value={region || 'automatico'}
                            onChange={(val) => setRegion(val === 'automatico' ? '' : val)}
                            options={[
                              { value: 'automatico', label: 'Livre / Automático (IA decide)' },
                              { value: 'Brasil (Nacional)', label: 'Brasil (Nacional)' },
                              { value: 'São Paulo / Sudeste', label: 'São Paulo / Sudeste' },
                              { value: 'Sul', label: 'Sul' },
                              { value: 'Nordeste', label: 'Nordeste' },
                              { value: 'Centro-Oeste / Norte', label: 'Centro-Oeste / Norte' },
                              { value: 'Portugal / Europa', label: 'Portugal / Europa' },
                              { value: 'América Latina', label: 'América Latina' },
                              { value: 'Global (PT-BR)', label: 'Global (PT-BR)' },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Objetivo do vídeo</label>
                          <Select
                            value={objective || 'automatico'}
                            onChange={(val) => setObjective(val === 'automatico' ? '' : val)}
                            options={[
                              { value: 'automatico', label: 'Livre / Automático (IA decide)' },
                              { value: 'Vender / gerar conversão', label: 'Vender / Gerar Conversão' },
                              { value: 'Gerar autoridade e seguidores', label: 'Gerar Autoridade e Seguidores' },
                              { value: 'Educar / explicar um conceito', label: 'Educar / Tutorial Rápido' },
                              { value: 'Lançamento de produto / app', label: 'Lançamento de Produto / App' },
                              { value: 'Retenção / Viralização', label: 'Retenção / Viralização' },
                              { value: 'Captação de Leads', label: 'Captação de Leads' },
                              { value: 'Fortalecimento de Marca (Branding)', label: 'Fortalecimento de Marca (Branding)' },
                            ]}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Chamada para ação (CTA)</label>
                          <input
                            type="text"
                            value={ctaText}
                            onChange={(e) => setCtaText(e.target.value)}
                            placeholder="Ex: Peça agora no site"
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Pronúncia correta (TTS)</label>
                        <input
                          type="text"
                          value={pronunciation}
                          onChange={(e) => setPronunciation(e.target.value)}
                          placeholder="Ex: Incomtec = In-com-tec; TI = T.I.; SSD = S.S.D."
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Accordion 2: Formato e Tempo */}
                <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion('format')}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">Formato, Tempo & Ritmo</p>
                        <p className="text-[11px] text-zinc-400">
                          {durationSec}s totais • {sceneDurationSec}s/cena (~{estScenes} cenas) • {fps}
                        </p>
                      </div>
                    </div>
                    {openAccordions.format ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                  {openAccordions.format && (
                    <div className="px-5 pb-5 pt-3 space-y-4 border-t border-zinc-800/70">
                      <div className="space-y-2">
                        <label className="text-[11px] font-bold text-zinc-300 block">Duração do vídeo</label>
                        <div className="flex flex-wrap gap-2">
                          {DURATION_OPTIONS.map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setDurationSec(d)}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                                durationSec === d
                                  ? 'bg-gold-500/20 border-gold-400 text-white'
                                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {d}s
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2.5 p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-zinc-200">
                            Velocidade da Cena (1s a 10s)
                          </label>
                          <span className="text-[11px] font-mono font-bold text-gold-300">
                            {sceneDurationSec}s / cena → ~{estScenes} cenas
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          step={1}
                          value={sceneDurationSec}
                          onChange={(e) => setSceneDurationSec(Number(e.target.value))}
                          className="w-full accent-gold-500"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {[1, 2, 3, 5, 6, 8, 10].map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => setSceneDurationSec(sec)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                                sceneDurationSec === sec
                                  ? 'bg-gold-500/20 border-gold-400 text-white'
                                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {sec}s
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Proporção</label>
                          <select
                            value={aspectRatio}
                            onChange={(e) => setAspectRatio(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option>Vertical 9:16 (1080×1920)</option>
                            <option>Vertical 9:16 (720×1280)</option>
                            <option>Horizontal 16:9 (1920×1080)</option>
                            <option>Quadrado 1:1 (1080×1080)</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Canal de publicação</label>
                          <select
                            value={platform}
                            onChange={(e) => setPlatform(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option>Reels, TikTok e Shorts</option>
                            <option>Anúncio Pago (Meta / TikTok Ads)</option>
                            <option>YouTube (Horizontal)</option>
                            <option>WhatsApp / VSL</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">FPS</label>
                          <select
                            value={fps}
                            onChange={(e) => setFps(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option>24 fps</option>
                            <option>25 fps</option>
                            <option>30 fps</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300 block">Ritmo dos cortes</label>
                          <div className="flex gap-1.5">
                            {(['1.0s Micro-cuts', 'Dinâmico', 'Calmo'] as const).map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setCutPacing(r)}
                                className={`flex-1 py-2 rounded-xl text-[10px] font-bold border transition-all ${
                                  cutPacing === r
                                    ? 'bg-gold-500/20 border-gold-400 text-white'
                                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                {r}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Gancho dos 3 primeiros segundos</label>
                        <select
                          value={hookStyle}
                          onChange={(e) => setHookStyle(e.target.value)}
                          className={INPUT_CLS}
                        >
                          <option>Pergunta direta ao espectador</option>
                          <option>Afirmação contraintuitiva de impacto</option>
                          <option>Prova visual imediata do produto</option>
                          <option>Dado numérico chocante na tela</option>
                        </select>
                      </div>

                      <div className="space-y-2 pt-1">
                        <StudioToggle
                          checked={syncSubtitles}
                          onChange={setSyncSubtitles}
                          label="Legenda Karaoke Brand Lock"
                          hint="Destaque palavra-por-palavra na cor oficial da marca."
                        />
                        <StudioToggle
                          checked={endCard}
                          onChange={setEndCard}
                          label="Cartela Final (Logo + CTA)"
                          hint="Encerramento com identidade e chamada para ação."
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Accordion 3: Visual, Slots Polimórficos & Movimento */}
                <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion('visual')}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                        <Palette className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">Visual, Mídias & Movimento</p>
                        <p className="text-[11px] text-zinc-400">Cores da marca, transições, referências e liberdade visual</p>
                      </div>
                    </div>
                    {openAccordions.visual ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                  {openAccordions.visual && (
                    <div className="px-5 pb-5 pt-3 space-y-4 border-t border-zinc-800/70">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Cor principal (Brand Lock)</label>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-9 h-9 rounded-xl border border-zinc-700 shrink-0"
                              style={{ backgroundColor: /^#/.test(primaryColor) ? primaryColor : '#D4AF37' }}
                            />
                            <input
                              type="text"
                              value={primaryColor}
                              onChange={(e) => setPrimaryColor(e.target.value)}
                              placeholder="Ex: #C8102E ou seguir marca"
                              className={INPUT_CLS}
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Cor de apoio</label>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-9 h-9 rounded-xl border border-zinc-700 shrink-0"
                              style={{ backgroundColor: /^#/.test(secondaryColor) ? secondaryColor : '#18181b' }}
                            />
                            <input
                              type="text"
                              value={secondaryColor}
                              onChange={(e) => setSecondaryColor(e.target.value)}
                              placeholder="Ex: #0B0F19 ou seguir tema"
                              className={INPUT_CLS}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Fundo das cenas</label>
                          <select
                            value={sceneBg}
                            onChange={(e) => setSceneBg(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option>Seguir o modelo (alternar claro e escuro)</option>
                            <option>Escuro cinematográfico (Dark Studio)</option>
                            <option>Editorial claro (Creme / Papel)</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Tipografia</label>
                          <select
                            value={typography}
                            onChange={(e) => setTypography(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option>Seguir o modelo</option>
                            <option>Sans-serif pesada + Mono</option>
                            <option>Editorial Serif + Sans limpa</option>
                          </select>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-zinc-800/80 space-y-4">
                        {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-zinc-300">
                                Formato Narrativo
                              </label>
                              <select
                                value={narrativeFormat}
                                onChange={(e) => setNarrativeFormat(e.target.value as VideoNarrativeFormat)}
                                className={INPUT_CLS}
                              >
                                <option value="viral-short">Vídeo Curto Viral (Reels / Shorts / TikTok)</option>
                                <option value="cartoon-story">História / Desenho Animado (2D / 3D)</option>
                                <option value="documentary">Documentário / Mini-Doc</option>
                                <option value="short-film">Curta-Metragem</option>
                                <option value="feature-film">Longa-Metragem / Série</option>
                                <option value="explainer">Explicador Técnico / Código</option>
                              </select>
                            </div>
                          </div>
                        )}

                        <CaptionThemePicker
                          value={captionThemeId}
                          onChange={setCaptionThemeId}
                        />

                        {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && (
                          <ProceduralWorldStudio
                            character={heroCharacter}
                            action={heroAction}
                            environment={heroEnvironment}
                            activeStyle={activeStyle}
                            brandPalette={effectiveBrandPalette}
                            onChangeCharacter={setHeroCharacter}
                            onChangeAction={setHeroAction}
                            onChangeEnvironment={setHeroEnvironment}
                          />
                        )}

                        <AnimatedTextLayerEditor
                          layers={animatedTextLayers}
                          onChange={setAnimatedTextLayers}
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] font-bold text-zinc-300 block">Intensidade do movimento</label>
                        <div className="flex gap-2">
                          {(['Sutil', 'Média', 'Alta'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setMotionIntensity(lvl)}
                              className={`px-4 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                                motionIntensity === lvl
                                  ? 'bg-gold-500/20 border-gold-400 text-white'
                                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] font-bold text-zinc-300 block">Transições preferidas</label>
                        <div className="flex flex-wrap gap-2">
                          {TRANSITION_OPTIONS.map((tr) => {
                            const active = transitions.includes(tr);
                            return (
                              <button
                                key={tr}
                                type="button"
                                onClick={() => toggleTransition(tr)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                                  active
                                    ? 'bg-gold-500/20 border-gold-400 text-white'
                                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                                }`}
                              >
                                {tr}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Tipo de imagem / referência</label>
                          <select
                            value={imageType}
                            onChange={(e) => setImageType(e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option>Foto realista de estúdio</option>
                            <option>Recortes PNG / Colagem editorial</option>
                            <option>UI / Telas do produto em 3D</option>
                            <option>B-roll documental / Archive.org</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Logo / identidade (caminho)</label>
                          <input
                            type="text"
                            value={logoPath}
                            onChange={(e) => setLogoPath(e.target.value)}
                            placeholder="Opcional (ou Mídia Essencial)"
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <StudioToggle
                          checked={allowPolymorphicCreativeSlots}
                          onChange={setAllowPolymorphicCreativeSlots}
                          label="Liberdade visual nos espaços de mídia"
                          hint="Foto, vídeo, GIF, imagem IA ou animação em código nos espaços."
                        />
                        <StudioToggle
                          checked={allowDynamicEffectExtension}
                          onChange={setAllowDynamicEffectExtension}
                          label="Adaptar duração e quantidade de itens"
                          hint="Ajusta automaticamente listas e cards conforme o roteiro."
                        />
                        <StudioToggle
                          checked={searchArchiveOrg}
                          onChange={setSearchArchiveOrg}
                          label="Buscar referências públicas (Openverse / Wikimedia / Archive.org)"
                          hint="Coleta gratuita sem API key antes de acionar geração IA."
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Accordion 4: Narração */}
                <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion('narration')}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                        <Mic className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">Narração (TTS)</p>
                        <p className="text-[11px] text-zinc-400">{ttsVoice} • {ttsSpeed}</p>
                      </div>
                    </div>
                    {openAccordions.narration ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                  {openAccordions.narration && (
                    <div className="px-5 pb-5 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-800/70">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Voz da Narração</label>
                        <select
                          value={ttsVoice}
                          onChange={(e) => setTtsVoice(e.target.value)}
                          className={INPUT_CLS}
                        >
                          {[
                            'pt-BR-AntonioNeural (Masculina firme)',
                            'pt-BR-FranciscaNeural (Feminina natural)',
                            'pt-BR-ThalitaMultilingualNeural (Feminina moderna)',
                            'pt-BR-FabioNeural (Masculina jovem)',
                            'pt-BR-GiovannaNeural (Feminina expressiva)',
                            'pt-BR-BrendaNeural (Feminina suave)',
                            'pt-BR-DonatoNeural (Masculina grave)',
                          ].map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                          {![
                            'pt-BR-AntonioNeural (Masculina firme)',
                            'pt-BR-FranciscaNeural (Feminina natural)',
                            'pt-BR-ThalitaMultilingualNeural (Feminina moderna)',
                            'pt-BR-FabioNeural (Masculina jovem)',
                            'pt-BR-GiovannaNeural (Feminina expressiva)',
                            'pt-BR-BrendaNeural (Feminina suave)',
                            'pt-BR-DonatoNeural (Masculina grave)',
                          ].includes(ttsVoice) && (
                            <option value={ttsVoice}>{ttsVoice}</option>
                          )}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Velocidade</label>
                        <input
                          type="text"
                          value={ttsSpeed}
                          onChange={(e) => setTtsSpeed(e.target.value)}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Tom</label>
                        <input
                          type="text"
                          value={ttsTone}
                          onChange={(e) => setTtsTone(e.target.value)}
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Accordion 5: Trilha e SFX */}
                <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion('audio')}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                        <Headphones className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">Trilha Sonora & SFX Nativo</p>
                        <p className="text-[11px] text-zinc-400">BGM + Ducking (SFX sincronizado nativamente em cada efeito)</p>
                      </div>
                    </div>
                    {openAccordions.audio ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                  {openAccordions.audio && (
                    <div className="px-5 pb-5 pt-3 space-y-3 border-t border-zinc-800/70">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold text-zinc-300">
                            Trilha Sonora ({bgmTracks.length} disponíveis na nuvem)
                          </label>
                          {bgmStyle && (
                            <span className="text-[10px] font-mono text-gold-300 truncate max-w-[200px]">
                              Selecionada: {bgmStyle}
                            </span>
                          )}
                        </div>
                        {bgmTracks.length > 0 ? (
                          <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                            {bgmTracks.map((track) => {
                              const isSelected = bgmStyle === track.id || bgmStyle === track.title;
                              const isTrackPlaying = playingBgmId === track.id;
                              return (
                                <div
                                  key={track.id}
                                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all ${
                                    isSelected
                                      ? 'bg-gold-500/15 border-gold-400'
                                      : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleTogglePlayBgm(track)}
                                    className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 flex items-center justify-center text-gold-400 shrink-0"
                                    title={isTrackPlaying ? 'Pausar prévia' : 'Ouvir prévia'}
                                  >
                                    {isTrackPlaying ? (
                                      <span className="w-2.5 h-2.5 rounded-xs bg-gold-400 block" />
                                    ) : (
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setBgmStyle(track.id)}
                                    className="flex-1 min-w-0 text-left"
                                  >
                                    <div className="text-xs font-bold text-white truncate">{track.title}</div>
                                    {track.category && (
                                      <div className="text-[10px] text-zinc-400 truncate">{track.category}</div>
                                    )}
                                  </button>
                                  {isSelected && (
                                    <span className="px-2 py-0.5 rounded-full bg-gold-500 text-black text-[9px] font-black uppercase shrink-0">
                                      Ativa
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={bgmStyle}
                            onChange={(e) => setBgmStyle(e.target.value)}
                            className={INPUT_CLS}
                            placeholder="Nenhuma trilha na nuvem encontrada; digite o estilo desejado"
                          />
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Perfil de SFX</label>
                          <input
                            type="text"
                            value={sfxLevel}
                            onChange={(e) => setSfxLevel(e.target.value)}
                            className={INPUT_CLS}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Mixagem / Ducking</label>
                          <input
                            type="text"
                            value={bgmDucking}
                            onChange={(e) => setBgmDucking(e.target.value)}
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Accordion 6: Entrega e Qualidade */}
                <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion('delivery')}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">Entrega, Motor & QA Visual</p>
                        <p className="text-[11px] text-zinc-400">{renderEngine} • Contact Sheet QA</p>
                      </div>
                    </div>
                    {openAccordions.delivery ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                  {openAccordions.delivery && (
                    <div className="px-5 pb-5 pt-3 space-y-3 border-t border-zinc-800/70">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Motor de renderização</label>
                        <select
                          value={renderEngine}
                          onChange={(e) => setRenderEngine(e.target.value)}
                          className={INPUT_CLS}
                        >
                          <option>HyperFrames (Apache 2.0)</option>
                          <option>Remotion</option>
                          <option>FFmpeg Nativo</option>
                          <option>Motion Canvas (MIT)</option>
                        </select>
                      </div>
                      <StudioToggle
                        checked={visualQa}
                        onChange={setVisualQa}
                        label="Exigir revisão visual quadro a quadro (Contact Sheet QA)"
                        hint="Valida enquadramento, contraste e sincronia antes do MP4 final."
                      />
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Observações extras / regras</label>
                        <textarea
                          rows={2}
                          value={extraNotes}
                          onChange={(e) => setExtraNotes(e.target.value)}
                          placeholder="Ex: Regras específicas de compliance, termos proibidos..."
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3 Contêineres Expansíveis Separados (todos recolhidos por padrão) */}
            {mode === 'manual' && (
              <div className="space-y-3">
                {/* Contêiner 1: Estratégia de Conteúdo */}
                <div className="rounded-2xl border border-zinc-800/90 bg-[#0a0a0c] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setStrategyOpen((v) => !v)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/60 transition"
                  >
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider text-gold-400">
                        Estratégia de Conteúdo
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Pilar, persona e etapa do funil · Clique para {strategyOpen ? 'recolher' : 'expandir'}
                      </div>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${strategyOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {strategyOpen && (
                    <div className="p-4 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Pilar de Conteúdo</label>
                        <Select
                          value={strategy.pillar || 'automatico'}
                          onChange={(val) => setStrategy((prev) => ({ ...prev, pillar: val === 'automatico' ? '' : val }))}
                          options={[
                            { value: 'automatico', label: 'Livre / Automático' },
                            { value: 'Educação & Tutorial', label: 'Educação & Tutorial' },
                            { value: 'Prova Social & Cases', label: 'Prova Social & Cases' },
                            { value: 'Oferta Direta & Conversão', label: 'Oferta Direta & Conversão' },
                            { value: 'Bastidores & Cultura', label: 'Bastidores & Cultura' },
                            { value: 'Tendência & Viral', label: 'Tendência & Viral' },
                            { value: 'Quebra de Objeção', label: 'Quebra de Objeção' },
                          ]}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Persona</label>
                        <Select
                          value={strategy.persona || 'automatico'}
                          onChange={(val) => setStrategy((prev) => ({ ...prev, persona: val === 'automatico' ? '' : val }))}
                          options={[
                            { value: 'automatico', label: 'Livre / Automático' },
                            { value: 'Decisor / Empreendedor', label: 'Decisor / Empreendedor' },
                            { value: 'Iniciante Curioso', label: 'Iniciante Curioso' },
                            { value: 'Especialista / Técnico', label: 'Especialista / Técnico' },
                            { value: 'Comprador Pronto', label: 'Comprador Pronto' },
                            { value: 'Criador Digital', label: 'Criador Digital' },
                          ]}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Etapa do Funil</label>
                        <Select
                          value={strategy.funnel_stage || 'automatico'}
                          onChange={(val) => setStrategy((prev) => ({ ...prev, funnel_stage: (val === 'automatico' ? '' : val) as typeof prev.funnel_stage }))}
                          options={[
                            { value: 'automatico', label: 'Livre / Automático' },
                            { value: 'Topo (Atração)', label: 'Topo · Atração' },
                            { value: 'Meio (Consideração)', label: 'Meio · Consideração' },
                            { value: 'Fundo (Conversão)', label: 'Fundo · Conversão' },
                            { value: 'Pós-Venda (Retenção)', label: 'Pós-Venda · Retenção' },
                          ]}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Contêiner 2: Agendamento & Arquivo de Saída */}
                <div className="rounded-2xl border border-zinc-800/90 bg-[#0a0a0c] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setScheduleOpen((v) => !v)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/60 transition"
                  >
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider text-gold-400">
                        Agendamento & Arquivo de Saída
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {scheduledFor ? `Agendado: ${scheduledFor}` : 'Sem agendamento'} · Clique para {scheduleOpen ? 'recolher' : 'expandir'}
                      </div>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${scheduleOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {scheduleOpen && (
                    <div className="p-4 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Data e Hora Agendada</label>
                        <input
                          type="datetime-local"
                          value={scheduledFor}
                          onChange={(e) => setScheduledFor(e.target.value)}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-zinc-300">Nome do Arquivo MP4</label>
                        <input
                          type="text"
                          value={outputFilename}
                          onChange={(e) => setOutputFilename(e.target.value)}
                          placeholder="Ex: campanha-vendas-01.mp4"
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Gaveta Lateral Universal de IA (Gerar Plano / Gerar Cenas / Criar Vídeo) */}
            <NewPlanAiDrawer
              open={Boolean(confirmModal)}
              onClose={() => setConfirmModal(null)}
              uid={user?.uid || ''}
              brandId={selectedBrandId || urlBrand || loadedPlan?.brandId || brands[0]?.id || ''}
              brandName={activeBrand?.name}
              title={
                confirmModal === 'generate_video'
                  ? 'Criar Vídeo com IA'
                  : confirmModal === 'generate_scenes'
                    ? 'Gerar Plano de Cenas'
                    : 'Gerar Plano com IA'
              }
              actionLabel={
                confirmModal === 'generate_video'
                  ? 'Iniciar Vídeo'
                  : confirmModal === 'generate_scenes'
                    ? 'Gerar Cenas'
                    : 'Gerar Plano'
              }
              onConfirmExecute={(opts) => {
                const action = confirmModal;
                setConfirmModal(null);
                if (action === 'generate_video') return handleCreateVideo(opts);
                if (action === 'generate_scenes') return handleCreateWithAi({ ...opts, onlyScenes: true });
                return handleCreateWithAi(opts);
              }}
            />
          </div>

          {/* COLUNA 3 (Direita · 4 cols · 2 Abas de Prompt com Prévia Limpa + Botão Principal de Ação + Ícone Copiar) */}
          <aside className="xl:col-span-4 xl:sticky xl:top-[84px] xl:h-[calc(100vh-116px)] xl:max-h-[calc(100vh-116px)] xl:overflow-hidden xl:flex xl:flex-col">
            <div className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 flex flex-col gap-3 h-full min-h-0 overflow-hidden">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800/70 shrink-0">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-gold-400 block">
                    PROMPT PARA IA
                  </span>
                  <h3 className="text-xs font-extrabold text-white mt-0.5">
                    {promptTab === 'general' ? 'Etapa 1 · Planejamento Geral' : 'Etapa 2 · Plano de Cenas'}
                  </h3>
                </div>
                <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-lg border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setPromptTab('general')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${
                      promptTab === 'general' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    1. Geral
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptTab('scenes')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${
                      promptTab === 'scenes' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    2. Cenas
                  </button>
                </div>
              </div>

              <div className="w-full xl:flex-1 xl:min-h-0 max-h-[540px] xl:max-h-none rounded-xl bg-black/80 border border-zinc-800 p-4 overflow-y-auto">
                <RichMarkdownPrompt
                  content={
                    promptTab === 'general'
                      ? generatedPrompt.replace(/###\s*CALLBACK HTTP[\s\S]*$/i, '').trim()
                      : `### ETAPA 2 · PLANO DE CENAS (LOTES ESCALÁVEIS)\n- Vídeo: **${brandOrTopic || 'Novo Vídeo'}**\n- Duração: **${durationSec}s** (~${Math.max(1, Math.round(durationSec / Math.max(1, sceneDurationSec)))} cenas de ${sceneDurationSec}s)\n- Estilo travado: **${selectedStyleId}**\n- Regra de Efeitos: mínimo **${Math.max(1, Math.round(durationSec / Math.max(1, sceneDurationSec)))} efeitos** (sem repetição consecutiva)\n\n**Narrativa base:**\n${mainMessage || autoSummary || '(Preencha o briefing ou gere a Etapa 1)'}`
                  }
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={generatingWithAi}
                  onClick={() => setConfirmModal(promptTab === 'general' ? 'generate_plan' : 'generate_scenes')}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 disabled:opacity-50 text-black text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-gold-600/25 transition-all"
                >
                  {generatingWithAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>{promptTab === 'general' ? 'Gerar Plano' : 'Gerar Cenas'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  title={copied ? 'Copiado!' : 'Copiar prompt completo (com instruções manuais)'}
                  className="p-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-gold-400 transition shrink-0"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Modal Imersivo de Plano de Cenas */}
      <ScenesPlanModal
        open={scenesModalOpen}
        onClose={() => setScenesModalOpen(false)}
        beats={planBeats}
        onBeatsChange={setPlanBeats}
        durationSec={durationSec}
        sceneDurationSec={sceneDurationSec}
        generating={generatingWithAi}
        onGenerateScenesWithAi={() => {
          setScenesModalOpen(false);
          setConfirmModal('generate_scenes');
        }}
      />

      {/* Modais Imersivos com Prévias Visuais Reais (Portal document.body) */}
      <VideoModelPickerModal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        models={models}
        styles={styles}
        effects={effects}
        selectedModelId={selectedModelId}
        brandPalette={brandPalette}
        onSelectModel={handleSelectModel}
      />

      <VisualStylePickerModal
        open={styleModalOpen}
        onClose={() => setStyleModalOpen(false)}
        styles={styles}
        sampleEffect={sampleStyleEffect}
        selectedStyleId={selectedStyleId}
        brandPalette={brandPalette}
        onSelectStyle={setSelectedStyleId}
      />

      <VisualEffectsPickerModal
        open={effectsModalOpen}
        onClose={() => setEffectsModalOpen(false)}
        effects={effects}
        selectedEffectIds={selectedEffectIds}
        activeStyle={activeStyle}
        brandPalette={brandPalette}
        activeModel={activeModel}
        onToggleEffect={toggleEffect}
        onClearEffects={() => setSelectedEffectIds([])}
        onRestoreModelEffects={() => {
          if (!activeModel) return;
          const uniqueModelEffects = Array.from(
            new Set(activeModel.scenes.map((s) => s.effectId).filter(Boolean))
          );
          setSelectedEffectIds(uniqueModelEffects);
        }}
      />

      <ImmersiveStageFullscreenModal
        target={fullscreenTarget}
        onClose={() => setFullscreenTarget(null)}
        title={
          fullscreenTarget === 'model'
            ? activeModel?.name || 'Modelo Livre (Runtime)'
            : fullscreenTarget === 'style'
              ? activeStyle?.name || 'Tema Automático'
              : firstSelectedEffect?.name || 'Efeito Visual'
        }
        subtitle={
          fullscreenTarget === 'model'
            ? `${activeModel?.scenes.length || 0} cenas • ${durationSec}s`
            : fullscreenTarget === 'style'
              ? activeStyle?.family || 'Design System v4.0'
              : `${selectedEffectIds.length} efeito(s) selecionado(s)`
        }
        previewEffect={
          fullscreenTarget === 'model'
            ? modelPreviewEffect || sampleStyleEffect
            : fullscreenTarget === 'style'
              ? sampleStyleEffect
              : firstSelectedEffect || sampleStyleEffect
        }
        skinStyle={activeSkinStyle}
        brandPalette={brandPalette}
        aspectRatio={aspectRatio}
        onChangeAspectRatio={setAspectRatio}
      />
    </div>
  );
}
