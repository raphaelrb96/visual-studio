'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import {
  buildPlanningGeneralSchemaJson,
  type PlannedGlobalAssetsBlock,
  type SceneEnrichmentPlanBlock,
  type SocialPublicationCopySchema,
} from '@/types/prompt-schemas';
import {
  buildUnifiedPlanGeneratePayload,
  type ScaleMatrixRow,
  type UserLockedPlanSpecs,
} from '@/lib/studio/plan-generation-client';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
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
  Layers,
  Paperclip,
  Clapperboard,
  Wand2,
  BookmarkCheck,
  RotateCcw,
  Play,
  Plus,
  Trash2,
  Box,
  Lock,
  CopyPlus,
  Share2,
  ExternalLink,
  FolderOpen,
  Zap,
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
import Select from '@/components/ui/Select';
import { ScenesPlanModal } from '@/components/studio/ScenesPlanModal';
import {
  PlanLiveProgressQueue,
  type LiveP0MicroItem,
  type LiveP1MicroItem,
  type LiveP2BatchItem,
} from '@/components/studio/PlanLiveProgressQueue';
import { PlanScaleMatrixPanel } from '@/components/studio/PlanScaleMatrixPanel';
import { PlanDraftExecutionPanel } from '@/components/studio/PlanDraftExecutionPanel';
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

const DURATION_OPTIONS = [15, 20, 30, 45, 60, 90, 120, 180, 300];

type AccordionKey =
  | 'briefing'
  | 'format'
  | 'visual'
  | 'vault'
  | 'media'
  | 'globalAssets'
  | 'captions'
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
  const pathname = usePathname();
  const isAdminRoute = Boolean(pathname?.startsWith('/admin'));
  const params = useParams<{ planId?: string }>();
  const activePlanId = params?.planId;
  const searchParams = useSearchParams();
  const urlStyle = searchParams.get('style');
  const urlBrand = searchParams.get('brand') || searchParams.get('brandId');
  const urlModel = searchParams.get('model') || searchParams.get('modelId');
  const urlMode = searchParams.get('mode');
  const urlScaleBlueprint = searchParams.get('scaleBlueprint');
  const urlUid = searchParams.get('uid');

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

  // Escopo do Rascunho (Unitário vs Escala em Massa Reutilizável) + Controles Inline de IA (zero modal!)
  const [draftScope, setDraftScope] = useState<'single' | 'scale'>(() =>
    urlMode === 'scale' || Boolean(urlScaleBlueprint) ? 'scale' : 'single'
  );
  const [providerProfile, setProviderProfile] = useState<AiProviderProfile>('self_hosted_oss');
  const [llmModel, setLlmModel] = useState<string>('vturbo-core-1.0');
  const [visualGenerationMode, setVisualGenerationMode] = useState<'code' | 'generative'>('code');
  const [userObservations, setUserObservations] = useState<string>('');
  const [lockManualNarration, setLockManualNarration] = useState<boolean>(false);
  const [motionExplicitlyTouched, setMotionExplicitlyTouched] = useState<boolean>(false);
  const [globalAssetsLocked, setGlobalAssetsLocked] = useState<boolean>(false);
  const [socialPublication, setSocialPublication] = useState<SocialPublicationCopySchema | null>(null);
  const [copiedSocialKey, setCopiedSocialKey] = useState<string | null>(null);
  const [launchingScale, setLaunchingScale] = useState<boolean>(false);
  const [duplicatingDraft, setDuplicatingDraft] = useState<boolean>(false);

  // Estado ao vivo da Fila Linear durante geração (P0 / P1 / P2)
  const [genStartedAtMs, setGenStartedAtMs] = useState<number>(0);
  const [liveP0Items, setLiveP0Items] = useState<LiveP0MicroItem[]>([]);
  const [liveP1Items, setLiveP1Items] = useState<LiveP1MicroItem[]>([]);
  const [liveP2Items, setLiveP2Items] = useState<LiveP2BatchItem[]>([]);
  const [genErrorMessage, setGenErrorMessage] = useState<string | null>(null);

  const [autoSummary, setAutoSummary] = useState('');

  // Accordions (todos recolhidos por padrão)
  const [openAccordions, setOpenAccordions] = useState<Record<AccordionKey, boolean>>({
    briefing: false,
    format: false,
    visual: false,
    vault: false,
    media: false,
    globalAssets: false,
    captions: false,
    narration: false,
    audio: false,
    delivery: false,
  });
  const [bgmType, setBgmType] = useState<string>('automatico');
  const [voiceLib, setVoiceLib] = useState<string>('edge-tts');
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);

  const handlePlayVoicePreview = async () => {
    if (voicePreviewAudioRef.current) {
      voicePreviewAudioRef.current.pause();
      voicePreviewAudioRef.current = null;
    }
    setPreviewingVoice(true);
    try {
      const res = await fetch('/api/studio/tts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceLib, voice: ttsVoice }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.audioDataUrl) {
        alert(json?.error || 'Não foi possível gerar a prévia da voz agora.');
        return;
      }
      const audio = new Audio(json.audioDataUrl);
      voicePreviewAudioRef.current = audio;
      await audio.play();
    } finally {
      setPreviewingVoice(false);
    }
  };
  const [strategyOpen, setStrategyOpen] = useState(false);
  const [scenesModalOpen, setScenesModalOpen] = useState(false);
  const [promptTab, setPromptTab] = useState<'general' | 'scenes'>('general');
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
  const effectiveUid = (isAdminRoute && urlUid) || user?.uid || '';
  const [copied, setCopied] = useState(false);

  // Estado do Rascunho / Planejamento v5.0
  const [loadedPlan, setLoadedPlan] = useState<PlannedJobRecord | null>(null);
  const isReadOnlyPlan = loadedPlan?.status === 'dispatched' || loadedPlan?.status === 'done';
  const editorStage: 'draft' | 'planned' =
    loadedPlan && loadedPlan.status !== 'draft' ? 'planned' : 'draft';
  const [planAssets, setPlanAssets] = useState<JobManifestAsset[]>([]);
  const [planBeats, setPlanBeats] = useState<PlanBeat[]>([]);
  const [plannedGlobalAssets, setPlannedGlobalAssets] = useState<PlannedGlobalAssetsBlock>({
    colorPaletteApplied: 'auto',
    reusedAssets: [],
    assets: [],
  });
  const [planPreflight, setPlanPreflight] = useState<PlanPreflight | undefined>(undefined);
  const [strategy, setStrategy] = useState<PlanStrategy>({});
  const [scheduledFor, setScheduledFor] = useState('');
  const [outputFilename, setOutputFilename] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [savedDraft, setSavedDraft] = useState(false);
  const [executingJob, setExecutingJob] = useState(false);
  const [generatingWithAi, setGeneratingWithAi] = useState(false);
  const [creatingVideo, setCreatingVideo] = useState(false);
  const [streamingPlanId, setStreamingPlanId] = useState<string | null>(null);
  const [processLogs, setProcessLogs] = useState<Array<{ id: string; time: string; level: 'info' | 'success' | 'error'; message: string }>>([]);

  const pushProcessLog = (level: 'info' | 'success' | 'error', message: string) => {
    setProcessLogs((prev) => [
      ...prev,
      {
        id: `plog_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        time: new Date().toLocaleTimeString(),
        level,
        message,
      },
    ]);
  };
  const isProcessing = generatingWithAi || creatingVideo;

  useEffect(() => {
    const targetPlanId = streamingPlanId || activePlanId;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!isProcessing || !user?.uid || !targetBrand || !targetPlanId) return;
    const colName = loadedPlan?.sourceCollection === 'scheduled_jobs' ? 'scheduled_jobs' : 'plans';
    const planDocRef = doc(db, 'users', user.uid, 'brands', targetBrand, colName, targetPlanId);
    const unsub = onSnapshot(planDocRef, (snap: { exists: () => boolean; data: () => unknown }) => {
      if (!snap.exists()) return;
      const data = snap.data() as {
        generationLogs?: Array<{ seq?: number; atIso?: string; elapsedSec?: number; message?: string }>;
      };
      if (Array.isArray(data.generationLogs) && data.generationLogs.length > 0) {
        const orderedLogs = data.generationLogs
          .map((entry, idx) => ({ entry, idx }))
          .sort((a, b) => (a.entry.seq ?? a.idx) - (b.entry.seq ?? b.idx));
        setProcessLogs(
          orderedLogs.map(({ entry }, idx) => ({
            id: `fslog_${entry.seq ?? idx}`,
            time: entry.atIso ? new Date(entry.atIso).toLocaleTimeString() : `${entry.elapsedSec ?? 0}s`,
            level: (entry.message || '').toLowerCase().includes('concluíd') ? 'success' : 'info',
            message: `${entry.message || ''}${entry.elapsedSec !== undefined ? ` (${entry.elapsedSec}s)` : ''}`,
          }))
        );
      }
    });
    return () => unsub();
  }, [isProcessing, streamingPlanId, activePlanId, selectedBrandId, urlBrand, loadedPlan?.brandId, loadedPlan?.sourceCollection, user?.uid]);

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
    if (!activePlanId || !effectiveUid || !urlBrand) return;
    let cancelled = false;
    getPlannedJobById(effectiveUid, urlBrand, activePlanId).then((plan) => {
      if (cancelled || !plan) return;
      setLoadedPlan(plan);
      setSelectedBrandId(plan.brandId);
      if (plan.modelId) setSelectedModelId(plan.modelId);
      if (plan.styleId) setSelectedStyleId(plan.styleId);
      if (plan.visualGenerationMode === 'code' || plan.visualGenerationMode === 'generative') {
        setVisualGenerationMode(plan.visualGenerationMode);
      }
      if (plan.captionThemeId) setCaptionThemeId(plan.captionThemeId);
      if (plan.narrativeFormat) setNarrativeFormat(plan.narrativeFormat);
      if (plan.typography) setTypography(String(plan.typography));
      if (plan.socialPublication) setSocialPublication(plan.socialPublication);
      if (plan.title && plan.title !== 'Novo Rascunho de Vídeo' && plan.title !== 'Nova Escala em Massa') {
        setBrandOrTopic(plan.title);
      }

      const fullNarrationText = (plan.fullNarration || '').trim();
      const cleanIdea = (plan.idea || '').trim();
      const beatsFallback =
        plan.beats && plan.beats.length > 0
          ? plan.beats.map((b) => b.spoken || '').filter(Boolean).join(' ').trim()
          : '';
      const preferredNarration =
        fullNarrationText || beatsFallback || cleanIdea || '';
      if (cleanIdea) setAutoSummary(cleanIdea);
      else if (preferredNarration) setAutoSummary(preferredNarration);
      if (preferredNarration) {
        setMainMessage(preferredNarration);
      }

      const rawBrief = (plan.briefing || (plan.rawDoc?.brief as Record<string, unknown> | undefined) || {}) as Record<string, unknown>;
      if (rawBrief.audience) setAudience(String(rawBrief.audience));
      if (rawBrief.region) setRegion(String(rawBrief.region));
      if (rawBrief.objective) setObjective(String(rawBrief.objective));
      if (rawBrief.pronunciation) setPronunciation(String(rawBrief.pronunciation));
      const ctaFromPlan = String(rawBrief.ctaText || rawBrief.cta || plan.rawDoc?.cta || '');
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
        if (pc.narration?.voice) setTtsVoice(String(pc.narration.voice));
        if (pc.narration?.rate !== undefined && pc.narration?.rate !== null) {
          setTtsSpeed(String(pc.narration.rate));
        }
        if (pc.narration?.tone) setTtsTone(String(pc.narration.tone));
        if (pc.audio?.bgm_track_id) setBgmStyle(String(pc.audio.bgm_track_id));
        if (pc.audio?.sfx_profile) setSfxLevel(String(pc.audio.sfx_profile));
        if (Array.isArray(pc.palette_lock) && pc.palette_lock.length > 0) {
          setPrimaryColor(String(pc.palette_lock[0]));
          if (pc.palette_lock[1]) setSecondaryColor(String(pc.palette_lock[1]));
        }
      } else {
        if (typeof plan.durationSec === 'number') setDurationSec(plan.durationSec);
        if (typeof plan.sceneDurationSec === 'number') setSceneDurationSec(plan.sceneDurationSec);
      }

      const rawVis = (plan.rawDoc?.visual as Record<string, unknown> | undefined) || {};
      if (!plan.production_config?.palette_lock?.length) {
        if (rawVis.color) setPrimaryColor(String(rawVis.color));
        if (rawVis.color2) setSecondaryColor(String(rawVis.color2));
      }

      if (plan.manifestAssets) setPlanAssets(plan.manifestAssets);
      if (plan.beats) setPlanBeats(plan.beats);
      if (plan.plannedGlobalAssets) {
        setPlannedGlobalAssets({
          colorPaletteApplied: plan.plannedGlobalAssets.colorPaletteApplied || 'auto',
          reusedAssets: Array.isArray(plan.plannedGlobalAssets.reusedAssets) ? plan.plannedGlobalAssets.reusedAssets : [],
          assets: Array.isArray(plan.plannedGlobalAssets.assets) ? plan.plannedGlobalAssets.assets : [],
        });
      }
      if (plan.preflight) setPlanPreflight(plan.preflight);
      if (plan.strategy) setStrategy(plan.strategy);
      if (plan.scheduledFor) setScheduledFor(String(plan.scheduledFor));
      if (plan.outputFilename) setOutputFilename(String(plan.outputFilename));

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
  }, [activePlanId, effectiveUid, urlBrand]);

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
    if (!mainMessage && b.tagline) setMainMessage(String(b.tagline));
    setAudience(b.communication?.audience ? String(b.communication.audience) : '');
    setRegion(b.communication?.region ? String(b.communication.region) : '');
    setCtaText(b.communication?.defaultCta ? String(b.communication.defaultCta) : '');
    setPronunciation(b.ttsPronunciation ? String(b.ttsPronunciation) : '');
    setPrimaryColor(
      String(
        (Array.isArray(b.colors?.brand) ? b.colors.brand[0]?.hex : undefined) ||
          b.accentColor ||
          ''
      )
    );
    setSecondaryColor(
      String((Array.isArray(b.colors?.surfaces) ? b.colors.surfaces[0]?.hex : undefined) || '')
    );
    setTtsVoice(b.defaultVoice ? String(b.defaultVoice) : 'pt-BR-AntonioNeural (Masculina firme)');
    if (b.videoPrefs?.bgm) setBgmStyle(String(b.videoPrefs.bgm));
    if (b.videoPrefs?.sfx) setSfxLevel(String(b.videoPrefs.sfx));
    setFps(`${b.defaultFps || 30} fps`);
    setExtraNotes(b.videoPrefs?.forbidden ? `Proibido nesta marca: ${b.videoPrefs.forbidden}` : '');

    try {
      const res = await fetch(`/api/studio/brands/preset?brandId=${encodeURIComponent(brandId)}`);
      const data = await res.json();
      if (data?.exists && data?.preset) {
        const p = data.preset;
        if (typeof p.selectedModelId === 'string') setSelectedModelId(p.selectedModelId);
        if (typeof p.selectedStyleId === 'string') setSelectedStyleId(p.selectedStyleId);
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
            visualGenerationMode,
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
    setMotionExplicitlyTouched(true);
    setTransitions((prev) =>
      prev.includes(tr) ? prev.filter((item) => item !== tr) : [...prev, tr]
    );
  };

  const toggleAccordion = (key: AccordionKey) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Especificações explicitamente travadas/pré-definidas no Rascunho (ativa short-circuit 0ms na IA!)
  const userLockedSpecs = useMemo<UserLockedPlanSpecs>(() => {
    const arShort: '9:16' | '16:9' | '1:1' = aspectRatio.includes('16:9')
      ? '16:9'
      : aspectRatio.includes('1:1')
        ? '1:1'
        : '9:16';
    const isRealBgmTrack = bgmTracks.some((t) => t.id === bgmStyle);
    return {
      ...(selectedModelId ? { modelId: selectedModelId } : {}),
      ...(selectedStyleId && selectedStyleId !== 'automatico' ? { styleId: selectedStyleId } : {}),
      ...(selectedEffectIds.length > 0 ? { selectedEffectIds } : {}),
      ...(primaryColor.trim() ? { primaryColor: primaryColor.trim() } : {}),
      ...(secondaryColor.trim() ? { secondaryColor: secondaryColor.trim() } : {}),
      ...(sceneBg ? { sceneBg } : {}),
      ...(typography && typography !== 'Seguir o modelo' ? { typography } : {}),
      captionThemeId,
      narrativeFormat,
      formatLocked: true,
      aspectRatio: arShort,
      durationSec,
      sceneDurationSec,
      fps: parseInt(fps, 10) || 30,
      platform,
      hookStyle,
      cutPacing,
      motionLocked: motionExplicitlyTouched,
      motionIntensity,
      transitions,
      imageType,
      syncSubtitles,
      endCard,
      allowPolymorphicCreativeSlots,
      allowDynamicEffectExtension,
      fullNarrationLocked: lockManualNarration && mainMessage.trim().length > 0,
      ...(lockManualNarration && mainMessage.trim() ? { fullNarration: mainMessage.trim() } : {}),
      voiceLib,
      ...(ttsVoice && ttsVoice !== 'automatico' ? { ttsVoice } : {}),
      ...(ttsSpeed && ttsSpeed !== 'automatico' ? { ttsSpeed } : {}),
      ...(ttsTone && ttsTone !== 'automatico' ? { ttsTone } : {}),
      ...(pronunciation.trim() ? { pronunciation: pronunciation.trim() } : {}),
      includeBgm,
      ...(isRealBgmTrack ? { bgmTrackId: bgmStyle } : {}),
      ...(bgmType && bgmType !== 'automatico' ? { bgmType } : {}),
      ...(bgmStyle ? { bgmStyle } : {}),
      ...(sfxLevel && sfxLevel !== 'automatico' ? { sfxLevel } : {}),
      ...(bgmDucking && bgmDucking !== 'automatico' ? { bgmDucking } : {}),
      ...(audience ? { audience } : {}),
      ...(region ? { region } : {}),
      ...(objective && objective !== 'automatico' ? { objective } : {}),
      ...(ctaText.trim() ? { ctaText: ctaText.trim() } : {}),
      ...(strategy.pillar || strategy.persona || strategy.funnel_stage ? { strategy } : {}),
      ...(planAssets.length > 0 ? { manifestAssets: planAssets } : {}),
      globalAssetsLocked:
        globalAssetsLocked &&
        (plannedGlobalAssets.assets.length > 0 || plannedGlobalAssets.reusedAssets.length > 0),
      ...(plannedGlobalAssets.assets.length > 0 || plannedGlobalAssets.reusedAssets.length > 0
        ? { plannedGlobalAssets }
        : {}),
      visualGenerationMode,
      renderEngine,
      visualQa,
      ...(extraNotes.trim() ? { extraNotes: extraNotes.trim() } : {}),
    };
  }, [
    aspectRatio,
    bgmTracks,
    bgmStyle,
    selectedModelId,
    selectedStyleId,
    selectedEffectIds,
    primaryColor,
    secondaryColor,
    sceneBg,
    typography,
    captionThemeId,
    narrativeFormat,
    durationSec,
    sceneDurationSec,
    fps,
    platform,
    hookStyle,
    cutPacing,
    motionExplicitlyTouched,
    motionIntensity,
    transitions,
    imageType,
    syncSubtitles,
    endCard,
    allowPolymorphicCreativeSlots,
    allowDynamicEffectExtension,
    lockManualNarration,
    mainMessage,
    voiceLib,
    ttsVoice,
    ttsSpeed,
    ttsTone,
    pronunciation,
    includeBgm,
    bgmType,
    sfxLevel,
    bgmDucking,
    audience,
    region,
    objective,
    ctaText,
    strategy,
    planAssets,
    globalAssetsLocked,
    plannedGlobalAssets,
    visualGenerationMode,
    renderEngine,
    visualQa,
    extraNotes,
  ]);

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
      [brandOrTopic.trim(), autoSummary.trim() || mainMessage.trim()].filter(Boolean).join(' — ') ||
      undefined;

    const arShort = aspectRatio.includes('16:9')
      ? '16:9'
      : aspectRatio.includes('1:1')
        ? '1:1'
        : '9:16';
    const fpsNum = parseInt(fps, 10) || 30;

    const extraLines: string[] = [];
    if (objective && objective !== 'automatico') extraLines.push(`- **Objetivo**: ${objective}`);
    if (audience.trim()) extraLines.push(`- **Público-alvo**: ${audience.trim()}`);
    if (region.trim()) extraLines.push(`- **Região / Praça**: ${region.trim()}`);
    if (ctaText.trim()) extraLines.push(`- **CTA Final**: ${ctaText.trim()}`);
    extraLines.push(`- **Gancho (0–3s)**: ${hookStyle}`);
    extraLines.push(`- **Ritmo / Movimento**: ${cutPacing} · Intensidade ${motionIntensity}`);
    if (transitions.length > 0) extraLines.push(`- **Transições**: ${transitions.join(', ')}`);
    extraLines.push(`- **Legendas Karaoke**: ${syncSubtitles ? 'Sim' : 'Não'} | **Cartela Final**: ${endCard ? 'Sim' : 'Não'}`);
    extraLines.push(`- **Voz**: ${ttsVoice} (${ttsSpeed} · ${ttsTone})`);
    if (includeBgm) extraLines.push(`- **Trilha Sonora**: ${bgmStyle} (Ducking: ${bgmDucking})`);
    extraLines.push(`- **Geração Visual**: ${visualGenerationMode === 'code' ? 'Visual em Código (HTML/SVG+GSAP)' : 'Visual Generativa (GPU)'}`);
    extraLines.push(`- **Motor**: ${renderEngine} | **QA Visual**: ${visualQa ? 'Obrigatório' : 'Opcional'}`);
    if (strategy.pillar || strategy.persona || strategy.funnel_stage) {
      extraLines.push(`- **Estratégia**: Pilar=${strategy.pillar || 'N/A'} | Persona=${strategy.persona || 'N/A'} | Funil=${strategy.funnel_stage || 'N/A'}`);
    }
    if (outputFilename) extraLines.push(`- **Arquivo Final**: ${outputFilename}`);
    if (extraNotes.trim()) extraLines.push(`- **Observações**: ${extraNotes.trim()}`);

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
    visualGenerationMode,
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

  // Salvar Rascunho / Planejamento (preserva status 'ready' se já estiver pronto; nunca sobrescreve dispatched/done)
  const handleSaveDraft = async (): Promise<string | null> => {
    if (!effectiveUid) return null;
    if (isReadOnlyPlan) return activePlanId || createdPlanId || null;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca no Resumo do Plano antes de salvar.');
      return null;
    }

    setSavingDraft(true);
    let resolvedPlanId: string | null = activePlanId || createdPlanId || null;
    try {
      const title =
        brandOrTopic.trim() ||
        (autoSummary.trim() || mainMessage.trim()).slice(0, 60) ||
        loadedPlan?.title ||
        'Rascunho de Vídeo';
      const idea = autoSummary.trim() || mainMessage.trim() || loadedPlan?.idea || '';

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
        audio: { bgm_track_id: includeBgm ? bgmStyle : 'none', sfx_profile: sfxLevel },
        delivery: { engine: renderEngine, visual_qa: visualQa },
      };

      const targetDocId = activePlanId || createdPlanId;
      if (targetDocId && (loadedPlan || createdPlanId)) {
        await updatePlannedJob(
          effectiveUid,
          loadedPlan?.brandId || targetBrand,
          targetDocId,
          {
            title,
            idea,
            generatedPrompt,
            styleId: selectedStyleId,
            modelId: selectedModelId || undefined,
            visualGenerationMode,
            captionThemeId,
            narrativeFormat,
            typography,
            cast: [heroCharacter],
            worlds: [heroEnvironment],
            selectedEffectIds,
            status: loadedPlan?.status === 'ready' ? 'ready' : 'draft',
            fullNarration: mainMessage || loadedPlan?.fullNarration || '',
            briefing: {
              brandOrTopic: title,
              mainMessage,
              audience,
              region,
              objective,
              ctaText,
              pronunciation,
            },
            ...(socialPublication ? { socialPublication } : {}),
            strategy,
            production_config,
            scheduledFor: scheduledFor || undefined,
            outputFilename: outputFilename || undefined,
            manifestAssets: planAssets,
            beats: planBeats,
            scenes: planBeats,
            plannedGlobalAssets,
          },
          loadedPlan?.sourceCollection || 'plans'
        );
        resolvedPlanId = targetDocId;
      } else {
        const createdId = await createPlannedJob(effectiveUid, {
          brandId: targetBrand,
          styleId: selectedStyleId,
          modelId: selectedModelId || undefined,
          visualGenerationMode,
          captionThemeId,
          narrativeFormat,
          typography,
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
          briefing: {
            brandOrTopic: title,
            mainMessage,
            audience,
            region,
            objective,
            ctaText,
            pronunciation,
          },
          strategy,
          production_config,
          scheduledFor: scheduledFor || undefined,
          outputFilename: outputFilename || undefined,
          manifestAssets: planAssets,
          preflight: planPreflight,
          beats: planBeats,
          scenes: planBeats,
          plannedGlobalAssets,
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

  // Duplicar plano pronto como Novo Rascunho editável (novo planId em status 'draft')
  const handleDuplicateAsDraft = async () => {
    if (!effectiveUid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) return;
    setDuplicatingDraft(true);
    try {
      const baseTitle = brandOrTopic.trim() || loadedPlan?.title || 'Planejamento';
      const copyId = await createPlannedJob(effectiveUid, {
        brandId: targetBrand,
        styleId: selectedStyleId,
        modelId: selectedModelId || undefined,
        visualGenerationMode,
        captionThemeId,
        narrativeFormat,
        typography,
        selectedEffectIds,
        title: `${baseTitle} (Cópia)`,
        idea: autoSummary.trim() || loadedPlan?.idea || mainMessage.trim(),
        fullNarration: '',
        generatedPrompt: '',
        priority: 'normal',
        order: 99,
        status: 'draft',
        durationSec,
        sceneDurationSec,
        aspectRatio: aspectRatio.includes('16:9')
          ? '16:9'
          : aspectRatio.includes('1:1')
            ? '1:1'
            : '9:16',
        fps: parseInt(fps, 10) || 30,
        strategy,
        manifestAssets: planAssets,
      });
      const basePath = isAdminRoute ? '/admin/create' : '/create';
      router.push(`${basePath}/${encodeURIComponent(copyId)}?brand=${encodeURIComponent(targetBrand)}`);
    } catch (err) {
      console.error('Erro ao duplicar rascunho:', err);
      alert('Não foi possível duplicar o planejamento agora.');
    } finally {
      setDuplicatingDraft(false);
    }
  };

  // Dispara Escala Reutilizável em Massa -> POST /api/studio/plans/queue
  const handleLaunchScale = async (scalePayload: {
    title: string;
    macroTheme: string;
    combinationMode: 'zip_cycle' | 'cartesian';
    matrixItems: ScaleMatrixRow[];
    scaleBlueprintId?: string;
    scaleBlueprintName?: string;
    autoDispatchVideos: boolean;
    videoExecutionMode: 'auto' | 'manual';
  }) => {
    if (!effectiveUid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca antes de disparar a escala.');
      return;
    }
    setLaunchingScale(true);
    try {
      const selectedAttachments = (loadedPlan?.attachments || []).concat(
        planAssets
          .filter((a) => Boolean(a.storageUrl))
          .map((a) => ({
            url: a.storageUrl,
            mimeType: /\.(mp4|mov|webm)$/i.test(a.name) ? 'video/mp4' : 'image/jpeg',
            filename: a.name,
          }))
      );
      const res = await fetch('/api/studio/plans/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: effectiveUid,
          brandId: targetBrand,
          brandName: activeBrand?.name || targetBrand,
          mode: 'scale',
          title: scalePayload.title,
          idea: scalePayload.macroTheme,
          matrixItems: scalePayload.matrixItems,
          scaleBlueprintId: scalePayload.scaleBlueprintId,
          scaleBlueprintName: scalePayload.scaleBlueprintName,
          autoDispatchVideos: scalePayload.autoDispatchVideos,
          videoExecutionMode: scalePayload.videoExecutionMode,
          baseDraftSnapshot: userLockedSpecs,
          basePayload: {
            providerProfile,
            llmModel,
            isAdmin: isAdminRoute,
            aspectRatio: userLockedSpecs.aspectRatio || '9:16',
            fps: parseInt(fps, 10) || 30,
            includeBgm,
            attachments: selectedAttachments,
            promptText: userObservations.trim()
              ? `### OBSERVAÇÕES DO LOTE\n${userObservations.trim()}`
              : undefined,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.batchId) {
        alert(json?.error || 'Não foi possível iniciar a fila de escala.');
        return;
      }
      const queuePath = isAdminRoute ? '/admin/planning/queue' : '/planning/queue';
      router.push(`${queuePath}?batch=${encodeURIComponent(json.batchId)}`);
    } finally {
      setLaunchingScale(false);
    }
  };

  // Gera o Planejamento completo (Geral + Cenas) ou apenas Plano de Cenas (onlyScenes) — DIRETO NA PÁGINA (sem modal)
  const handleCreateWithAi = async (opts?: {
    onlyScenes?: boolean;
  }) => {
    if (!effectiveUid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca no Resumo do Plano antes de gerar.');
      return;
    }
    if (!autoSummary.trim() && !mainMessage.trim() && !brandOrTopic.trim()) {
      alert('Preencha pelo menos a ideia central ou o assunto do vídeo antes de gerar o plano.');
      return;
    }

    const startNow = Date.now();
    setGeneratingWithAi(true);
    setGenStartedAtMs(startNow);
    setGenErrorMessage(null);
    setProcessLogs([]);
    setLiveP0Items([
      { id: 'p0_catalog', code: 'P0.1', agentCode: 'Soren', label: 'Catálogo Vivo (Estilos, Efeitos, Áudios)', status: 'running', startedAtMs: startNow },
      { id: 'p0_brand', code: 'P0.2', agentCode: 'Nyx', label: 'Identidade da Marca, Paleta & Favoritos', status: 'running', startedAtMs: startNow },
      { id: 'p0_cache', code: 'P0.3', agentCode: 'Vex', label: 'Cache do Motor de IA & Prompt Studio', status: 'running', startedAtMs: startNow },
      { id: 'p0_llm_ready', code: 'P0.4', agentCode: 'Vex', label: 'Conexão & Aquecimento Motor LLM', status: 'running', startedAtMs: startNow },
    ]);
    setLiveP1Items([]);
    setLiveP2Items([]);
    pushProcessLog('info', 'Salvando rascunho na nuvem antes de acionar a IA...');
    try {
      const savedPlanId = await handleSaveDraft();
      if (savedPlanId) setStreamingPlanId(savedPlanId);
      pushProcessLog('success', 'Rascunho salvo. Iniciando P0 (Paralelo) → P1 (8 Especialistas) → P2 (Cenas)...');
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
        body: JSON.stringify(
          buildUnifiedPlanGeneratePayload({
            uid: effectiveUid,
            brandId: targetBrand,
            planId: savedPlanId || activePlanId || undefined,
            sourceCollection: loadedPlan?.sourceCollection,
            promptText: userObservations.trim()
              ? `${generatedPrompt}\n\n### OBSERVAÇÕES PRINCIPAIS DO USUÁRIO\n${userObservations.trim()}`
              : generatedPrompt,
            providerProfile,
            llmModel,
            isAdmin: isAdminRoute,
            onlyScenes: Boolean(opts?.onlyScenes),
            fullNarration: mainMessage || loadedPlan?.fullNarration || '',
            storyboardStrategy: strategy.pillar || '',
            title,
            idea: [idea, objective && objective !== 'automatico' ? `Objetivo: ${objective}` : '', ctaText ? `CTA: ${ctaText}` : '']
              .filter(Boolean)
              .join('\n'),
            styleId: selectedStyleId,
            modelId: selectedModelId || undefined,
            selectedEffectIds,
            visualGenerationMode,
            durationSec,
            sceneDurationSec,
            aspectRatio,
            fps: parseInt(fps, 10) || 30,
            includeBgm,
            narrationTone: ttsTone,
            bgmType,
            useMicroGroups: true,
            userLockedSpecs,
            streamProgress: true,
            attachments: selectedAttachments,
          })
        ),
      });
      let data: { plan?: Record<string, unknown>; planId?: string; error?: string } = {};
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/x-ndjson') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const evt = JSON.parse(trimmed) as {
                type?: string;
                id?: string;
                code?: string;
                detail?: string;
                stage?: string;
                seq?: number;
                elapsedSec?: number;
                text?: string;
                microIndex?: number;
                microTotal?: number;
                waveIndex?: number;
                agentCode?: string;
                agentDisplayName?: string;
                label?: string;
                status?: string;
                batchIndex?: number;
                batchTotal?: number;
                sceneRange?: string;
                plan?: Record<string, unknown>;
                planId?: string;
                error?: string;
              };
              const nowTick = Date.now();
              if (evt.type === 'p0_micro_update' && evt.id) {
                setLiveP0Items((prev) => {
                  const exists = prev.some((p) => p.id === evt.id);
                  const nextItem: LiveP0MicroItem = {
                    id: String(evt.id),
                    code: String(evt.code || 'P0'),
                    agentCode: String(evt.agentCode || 'Vex'),
                    label: String(evt.label || evt.code || 'Pré-voo'),
                    status: evt.status === 'done' ? 'done' : 'running',
                    detail: String(evt.detail || ''),
                    startedAtMs: prev.find((p) => p.id === evt.id)?.startedAtMs || nowTick,
                    finishedAtMs: evt.status === 'done' ? nowTick : undefined,
                  };
                  return exists
                    ? prev.map((p) => (p.id === evt.id ? nextItem : p))
                    : [...prev, nextItem];
                });
              } else if (evt.type === 'stage1_micro_update' && typeof evt.microIndex === 'number') {
                const mIdx = evt.microIndex;
                const mStatus = (
                  evt.status === 'done' ||
                  evt.status === 'fallback' ||
                  evt.status === 'skipped_user_locked'
                    ? evt.status
                    : 'running'
                ) as LiveP1MicroItem['status'];
                setLiveP1Items((prev) => {
                  const existing = prev.find((m) => m.microIndex === mIdx);
                  const updated: LiveP1MicroItem = {
                    microIndex: mIdx,
                    microTotal: typeof evt.microTotal === 'number' ? evt.microTotal : 8,
                    waveIndex: typeof evt.waveIndex === 'number' ? evt.waveIndex : 1,
                    agentCode: String(evt.agentCode || `M${mIdx}`),
                    agentDisplayName: String(evt.agentDisplayName || evt.agentCode || ''),
                    label: String(evt.label || `P1.${mIdx}`),
                    status: mStatus,
                    startedAtMs: existing?.startedAtMs || nowTick,
                    finishedAtMs: mStatus !== 'running' ? nowTick : undefined,
                  };
                  const filtered = prev.filter((m) => m.microIndex !== mIdx);
                  return [...filtered, updated].sort((a, b) => a.microIndex - b.microIndex);
                });
              } else if (evt.type === 'batch_update' && typeof evt.batchIndex === 'number') {
                const bIdx = evt.batchIndex;
                const bTotal = typeof evt.batchTotal === 'number' ? evt.batchTotal : 1;
                setLiveP2Items((prev) => {
                  const byIdx = new Map<number, LiveP2BatchItem>();
                  if (prev.length === bTotal) {
                    prev.forEach((b) => byIdx.set(b.batchIndex, b));
                  } else {
                    for (let i = 1; i <= bTotal; i++) {
                      byIdx.set(i, {
                        batchIndex: i,
                        batchTotal: bTotal,
                        sceneRange: String(i),
                        status: 'queued',
                      });
                    }
                    prev.forEach((b) => byIdx.set(b.batchIndex, b));
                  }
                  const cur = byIdx.get(bIdx);
                  const nextStatus = evt.status === 'done' ? 'done' : 'running';
                  byIdx.set(bIdx, {
                    batchIndex: bIdx,
                    batchTotal: bTotal,
                    sceneRange: evt.sceneRange || cur?.sceneRange || String(bIdx),
                    status: cur?.status === 'done' ? 'done' : nextStatus,
                    startedAtMs: cur?.startedAtMs || nowTick,
                    finishedAtMs: nextStatus === 'done' ? nowTick : cur?.finishedAtMs,
                  });
                  return Array.from(byIdx.values()).sort((a, b) => a.batchIndex - b.batchIndex);
                });
              } else if (evt.type === 'progress' && evt.text) {
                const level =
                  evt.text.toLowerCase().includes('concluíd') || evt.text.includes('⚡ 0ms')
                    ? 'success'
                    : 'info';
                pushProcessLog(
                  level,
                  `${evt.text}${typeof evt.elapsedSec === 'number' ? ` (${evt.elapsedSec}s)` : ''}`
                );
              } else if (evt.type === 'done') {
                data = { plan: evt.plan, planId: evt.planId };
              } else if (evt.type === 'error') {
                data = { error: evt.error };
              }
            } catch {
              // ignora linha malformada
            }
          }
        }
      } else {
        data = await res.json();
      }
      if (!res.ok || data.error) {
        const errMsg = data?.error || 'Não foi possível gerar o planejamento com IA.';
        setGenErrorMessage(errMsg);
        pushProcessLog('error', errMsg);
        alert(errMsg);
        return;
      }
      const plan = data.plan || {};
      const finalPlanId = String(data.planId || savedPlanId || activePlanId || '');
      if (typeof plan.title === 'string' && plan.title.trim()) {
        setBrandOrTopic(plan.title.trim());
      }
      if (typeof plan.fullNarration === 'string' && plan.fullNarration.trim()) {
        setMainMessage(plan.fullNarration.trim());
      }
      if (typeof plan.idea === 'string' && plan.idea.trim()) {
        setAutoSummary(plan.idea.trim());
      }
      if (typeof plan.styleId === 'string' && plan.styleId.trim()) {
        setSelectedStyleId(plan.styleId.trim());
      }
      if (typeof plan.modelId === 'string' && plan.modelId.trim()) {
        setSelectedModelId(plan.modelId.trim());
      }
      if (typeof plan.captionThemeId === 'string' && plan.captionThemeId.trim()) {
        setCaptionThemeId(plan.captionThemeId.trim() as CaptionThemeId);
      }
      if (typeof plan.narrativeFormat === 'string' && plan.narrativeFormat.trim()) {
        setNarrativeFormat(plan.narrativeFormat.trim() as VideoNarrativeFormat);
      }
      if (typeof plan.typography === 'string' && plan.typography.trim()) {
        setTypography(plan.typography.trim());
      }
      if (Array.isArray(plan.selectedEffectIds) && plan.selectedEffectIds.length > 0) {
        setSelectedEffectIds(plan.selectedEffectIds.map(String));
      }
      if (plan.briefing && typeof plan.briefing === 'object') {
        const br = plan.briefing as Record<string, string>;
        if (br.audience) setAudience(br.audience);
        if (br.region) setRegion(br.region);
        if (br.objective) setObjective(br.objective);
        if (br.ctaText) setCtaText(br.ctaText);
        if (br.pronunciation) setPronunciation(br.pronunciation);
      }
      if (plan.socialPublication && typeof plan.socialPublication === 'object') {
        setSocialPublication(plan.socialPublication as SocialPublicationCopySchema);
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
      const rawGlobalAssets = plan.plannedGlobalAssets as PlannedGlobalAssetsBlock | undefined;
      if (rawGlobalAssets && typeof rawGlobalAssets === 'object') {
        setPlannedGlobalAssets({
          colorPaletteApplied: rawGlobalAssets.colorPaletteApplied || 'auto',
          reusedAssets: Array.isArray(rawGlobalAssets.reusedAssets) ? rawGlobalAssets.reusedAssets : [],
          assets: Array.isArray(rawGlobalAssets.assets) ? rawGlobalAssets.assets : [],
        });
      }
      const rawScenes = Array.isArray(plan.beats) && plan.beats.length > 0
        ? plan.beats
        : Array.isArray(plan.scenes)
          ? plan.scenes
          : [];
      const mappedBeats: PlanBeat[] = rawScenes.map((s: Record<string, unknown>, idx: number) => ({
        order: Number(s.order ?? idx + 1),
        title: String(s.title || s.effectId || `Cena ${idx + 1}`),
        startSec: Number(s.startSec ?? idx * sceneDurationSec),
        endSec: Number(s.endSec ?? (idx + 1) * sceneDurationSec),
        effectId: String(s.effectId || ''),
        spoken: String(s.spoken || s.narrationSegment || ''),
        onScreenText: String(s.onScreenText || s.headline || ''),
        headline: String(s.onScreenText || s.headline || s.title || ''),
        caption: String(s.caption || s.onScreenText || ''),
        visualIntent: String(s.visualIntent || s.visualDescription || ''),
        characterIds: Array.isArray(s.characterIds) ? (s.characterIds as string[]) : [],
        worldId: typeof s.worldId === 'string' ? s.worldId : undefined,
        propIds: Array.isArray(s.propIds) ? (s.propIds as string[]) : [],
        sfxRoles: Array.isArray(s.sfxRoles) ? (s.sfxRoles as string[]) : [],
        enrichmentPlan:
          s.enrichmentPlan && typeof s.enrichmentPlan === 'object'
            ? (s.enrichmentPlan as SceneEnrichmentPlanBlock)
            : undefined,
      }));
      if (mappedBeats.length > 0) {
        setPlanBeats(mappedBeats);
      }

      // Transiciona o documento para status 'ready' -> desbloqueia automaticamente o Estágio 2 (Planejamento Pronto) com o switch travado!
      setLoadedPlan((prev) => ({
        id: finalPlanId || prev?.id || '',
        uid: effectiveUid,
        brandId: targetBrand,
        styleId: String(plan.styleId || selectedStyleId || 'automatico'),
        modelId: (typeof plan.modelId === 'string' ? plan.modelId : selectedModelId) || undefined,
        visualGenerationMode,
        title: String(plan.title || title),
        idea: String(plan.idea || idea),
        fullNarration: String(plan.fullNarration || mainMessage),
        generatedPrompt: String(plan.generatedPrompt || generatedPrompt),
        priority: prev?.priority || 'normal',
        order: prev?.order ?? 99,
        ...(prev || {}),
        ...(plan as Partial<PlannedJobRecord>),
        beats: mappedBeats.length > 0 ? mappedBeats : prev?.beats,
        scenes: mappedBeats.length > 0 ? mappedBeats : prev?.scenes,
        plannedGlobalAssets: rawGlobalAssets || prev?.plannedGlobalAssets,
        socialPublication: (plan.socialPublication as SocialPublicationCopySchema | undefined) || prev?.socialPublication,
        status: 'ready',
      }));
      setDraftScope('single');
      setSavedDraft(true);
      setTimeout(() => setSavedDraft(false), 2500);

      // Se entrou em /create (sem planId na URL), sincroniza a URL real do documento sem perder estado
      if (!activePlanId && finalPlanId) {
        const basePath = isAdminRoute ? '/admin/create' : '/create';
        router.replace(`${basePath}/${encodeURIComponent(finalPlanId)}?brand=${encodeURIComponent(targetBrand)}`);
      }
    } catch (err) {
      console.error('Erro ao criar com IA:', err);
      const errMsg = err instanceof Error ? err.message : 'Erro de conexão com a API de planejamento.';
      setGenErrorMessage(errMsg);
      alert(errMsg);
    } finally {
      setGeneratingWithAi(false);
      setStreamingPlanId(null);
    }
  };

  const handleCreateVideo = async () => {
    if (!effectiveUid || !user) return;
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
    setGenStartedAtMs(Date.now());
    setGenErrorMessage(null);
    setLiveP0Items([]);
    setLiveP1Items([]);
    setLiveP2Items([]);
    setProcessLogs([]);
    pushProcessLog('info', 'Salvando planejamento e inicializando trabalho de vídeo na nuvem...');
    try {
      const savedPlanId = await handleSaveDraft();
      if (!savedPlanId) return;
      pushProcessLog('success', 'Planejamento salvo. Disparando step_1_init...');
      const newJobId = `job_${Date.now()}`;
      const idToken = await user.getIdToken();
      const res = await fetch('/api/studio/microjobs/step_1_init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          uid: effectiveUid,
          brandId: targetBrand,
          jobId: newJobId,
          taskId: 'step_1_init',
          providerProfile,
          input: {
            planId: savedPlanId,
            title: brandOrTopic.trim() || autoSummary.trim().slice(0, 60) || loadedPlan?.title || 'Novo Vídeo',
            idea: autoSummary.trim() || mainMessage.trim() || loadedPlan?.idea || '',
            mainMessage,
            userObservations: userObservations.trim(),
            llmModel,
            styleId: selectedStyleId,
            modelId: selectedModelId || undefined,
            visualGenerationMode,
            durationSec,
            ...(plannedGlobalAssets.assets.length > 0 || plannedGlobalAssets.reusedAssets.length > 0
              ? { plannedGlobalAssets }
              : {}),
          },
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData?.error || `Erro HTTP ${res.status} ao criar trabalho.`);
      }
      router.push(`${isAdminRoute ? '/admin/engine' : '/engine'}/${encodeURIComponent(newJobId)}?brandId=${encodeURIComponent(targetBrand)}`);
    } catch (err) {
      console.error('Erro ao criar vídeo:', err);
      alert(err instanceof Error ? err.message : 'Erro ao iniciar a geração do vídeo.');
    } finally {
      setCreatingVideo(false);
    }
  };

  // Prompt Etapa 1 (Aba "1. Geral" · Enxuto, sem catálogo de cenas e sem array scenes[])
  const generalPromptPreview = useMemo(() => {
    const arShort = aspectRatio.includes('16:9')
      ? '16:9'
      : aspectRatio.includes('1:1')
        ? '1:1'
        : '9:16';
    const minScenes = Math.max(1, Math.round(durationSec / Math.max(1, sceneDurationSec)));
    const stylesList = styles.slice(0, 24).map((s) => `\`${s.id}\``).join(', ');
    const ideaText =
      [brandOrTopic.trim(), autoSummary.trim() || mainMessage.trim()].filter(Boolean).join(' — ') ||
      '(descreva a ideia central)';

    return `### ETAPA 1 · PLANEJAMENTO GERAL (SEM CENAS)
Você é o Diretor Criativo do Visual Studio. Preencha 100% dos campos globais do planejamento em PT-BR natural (sem clichês de IA) e **NÃO gere o array "scenes"** nesta etapa.

#### 1. Marca & Briefing
- **Marca**: ${activeBrand?.name || brandOrTopic || 'Sua Marca'} (\`${selectedBrandId || 'padrao'}\`)
- **Ideia / Assunto**: ${ideaText}
- **Público-alvo**: ${audience || 'Livre / Automático (IA decide)'}
- **Região / Praça**: ${region || 'Livre / Automático (IA decide)'}
- **Objetivo**: ${objective || 'Livre / Automático (IA decide)'}
- **CTA Final**: ${ctaText || 'Livre / Automático (IA decide)'}
${pronunciation.trim() ? `- **Pronúncia TTS**: ${pronunciation.trim()}\n` : ''}
#### 2. Formato, Tempo Mínimo & Ritmo
- **Proporção**: ${arShort} · **FPS**: ${fps} · **Canal**: ${platform}
- **Duração Mínima**: ${durationSec}s (cadência fixa de **${sceneDurationSec}s por cena**, mínimo **${minScenes} cenas**)
- **Regra de Fala Longa**: se a narração natural exigir mais tempo, cenas extras serão adicionadas no final mantendo ${sceneDurationSec}s fixos por cena.
- **Gancho (0–3s)**: ${hookStyle} · **Ritmo**: ${cutPacing} · **Movimento**: ${motionIntensity}

#### 3. Direção Visual, Áudio & Estratégia
- **Estilo Visual**: ${selectedStyleId === 'automatico' ? 'Livre / Automático (PROIBIDO cinematic-3d por padrão — escolha um estilo criativo coerente)' : `\`${selectedStyleId}\``}
- **Estilos Disponíveis (${styles.length})**: ${stylesList || 'flat-vector, cartoon, anime-hd, editorial-magazine, dark-luxury'}
- **Legenda**: \`${captionThemeId}\` · **Tipografia**: ${typography} · **Formato Narrativo**: \`${narrativeFormat}\`
- **Narração**: ${ttsVoice} · Velocidade: ${ttsSpeed} · Tom: ${ttsTone}
- **Trilha Sonora**: ${includeBgm ? `${bgmStyle || 'Automática'} (SFX: ${sfxLevel} · Ducking: ${bgmDucking})` : 'Sem BGM (apenas Voz + SFX)'}
- **Estratégia**: Pilar=${strategy.pillar || 'Automático'} · Persona=${strategy.persona || 'Automática'} · Funil=${strategy.funnel_stage || 'Automático'}
- **Ativos Globais (Etapa 5 — Combo Único)**: ${plannedGlobalAssets.assets.length} novo(s) + ${plannedGlobalAssets.reusedAssets.length} reutilizado(s) da biblioteca (apenas Favoritos/Essenciais, separados por tipo e NUNCA por cena)
${extraNotes.trim() ? `- **Observações Extras**: ${extraNotes.trim()}\n` : ''}
#### 4. Schema JSON Estrito de Retorno (OBRIGATÓRIO · SEM "scenes" · INCLUI "plannedGlobalAssets")
\`\`\`json
${buildPlanningGeneralSchemaJson({
  typography,
  brandOrTopic,
  mainMessage,
  audience,
  region,
  objective,
  ctaText,
  pronunciation,
  aspectRatio: arShort,
  platform,
  fps: parseInt(fps, 10) || 30,
  durationSec,
  sceneDurationSec,
  hookStyle,
  cutPacing,
  motionIntensity,
  transitions,
  syncSubtitles,
  endCard,
  primaryColor,
  secondaryColor,
  sceneBg,
  imageType,
  logoPath,
  heroCharacterId: heroCharacter?.id || null,
  heroAction,
  heroEnvironmentId: heroEnvironment?.id || null,
  searchArchiveOrg,
  allowPolymorphicCreativeSlots,
  allowDynamicEffectExtension,
  ttsVoice,
  ttsSpeed,
  ttsTone,
  includeBgm,
  bgmType,
  bgmStyle,
  sfxLevel,
  bgmDucking,
  pillar: strategy.pillar,
  persona: strategy.persona,
  funnelStage: strategy.funnel_stage,
  renderEngine,
  visualQa,
  extraNotes,
  outputFilename,
  scheduledFor,
})}
\`\`\``;
  }, [
    activeBrand?.name,
    selectedBrandId,
    brandOrTopic,
    mainMessage,
    autoSummary,
    audience,
    region,
    objective,
    ctaText,
    pronunciation,
    aspectRatio,
    fps,
    platform,
    durationSec,
    sceneDurationSec,
    hookStyle,
    cutPacing,
    motionIntensity,
    selectedStyleId,
    styles,
    captionThemeId,
    typography,
    narrativeFormat,
    ttsVoice,
    ttsSpeed,
    ttsTone,
    includeBgm,
    bgmStyle,
    sfxLevel,
    bgmDucking,
    strategy,
    extraNotes,
  ]);

  // Prompt Etapa 2 (Aba "2. Cenas" · Biblioteca Completa de Artefatos Digitais + Schema JSON SOMENTE scenes[])
  const scenesPromptPreview = useMemo(() => {
    const fixedStep = Math.max(1, sceneDurationSec || 2);
    const minScenes = Math.max(1, Math.round(durationSec / fixedStep));
    const narrationBase = (mainMessage || autoSummary || loadedPlan?.fullNarration || '').trim();
    const wordsCount = narrationBase ? narrationBase.split(/\s+/).filter(Boolean).length : 0;
    const neededScenes = wordsCount > 0 ? Math.ceil(wordsCount / Math.max(2.5, fixedStep * 2.5)) : minScenes;
    const targetScenes = Math.min(120, Math.max(minScenes, neededScenes));
    const totalSec = targetScenes * fixedStep;

    const effectsCatalogLines = effects
      .slice(0, 48)
      .map((e) => `- \`${e.id}\`: ${e.name}${e.category ? ` (${e.category})` : ''}`)
      .join('\n');
    const worldsCatalog = BUILTIN_PROCEDURAL_WORLDS.map((w) => `\`${w.id}\` (${w.name})`).join(', ');
    const charsCatalog = BUILTIN_PROCEDURAL_CHARACTERS.map((c) => `\`${c.id}\` (${c.name})`).join(', ');
    const transitionsCatalog = (transitions.length > 0 ? transitions : TRANSITION_OPTIONS).join(', ');

    return `### ETAPA 2 · PLANO DE CENAS (LOTES ESCALÁVEIS + BIBLIOTECA DE ARTEFATOS)
Você é o Diretor de Cenas do Visual Studio. Gere **exclusivamente** o array \`scenes[]\` cobrindo 100% da narrativa abaixo com cadência fixa de **${fixedStep}s por cena**.

#### 1. Parâmetros Travados da Etapa 1
- **Vídeo**: ${brandOrTopic || loadedPlan?.title || 'Novo Vídeo'}
- **Estilo Travado**: \`${selectedStyleId}\`
- **Total de Cenas**: **${targetScenes} cenas** (${totalSec}s totais · mínimo ${durationSec}s · ${fixedStep}s/cena${targetScenes > minScenes ? ` · +${targetScenes - minScenes} cena(s) extra(s) no final para não cortar a fala` : ''})
- **Regra de Efeitos (>= Cenas)**: mínimo **${targetScenes} efeitos** (toda cena DEVE ter um \`effectId\` válido da biblioteca abaixo, **PROIBIDO repetir efeito consecutivo**).
- **Regra de Fala**: distribua no máximo ~${Math.ceil(fixedStep * 2.5)} palavras por cena de ${fixedStep}s.
${selectedEffectIds.length > 0 ? `- **Efeitos Priorizados pelo Usuário**: ${selectedEffectIds.map((id) => `\`${id}\``).join(', ')}\n` : ''}
**Narrativa Completa Travada:**
${narrationBase || '(Preencha o briefing ou gere a Etapa 1 primeiro)'}

#### 2. Biblioteca Viva de Artefatos Digitais
**Efeitos Visuais Ativos (${effects.length}):**
${effectsCatalogLines || '- (carregando catálogo de efeitos da nuvem)'}

**Ambientes 2D/2.5D:** ${worldsCatalog}
**Personagens 2D:** ${charsCatalog}
**Transições Permitidas:** ${transitionsCatalog}
**Design Sonoro (SFX):** inclua \`sfxRoles\` em toda cena (ex.: \`whoosh\`, \`pop\`, \`hit\`, \`riser\`, \`chime\`), sem repetir o mesmo SFX consecutivamente.
**Enriquecimento por Cena (Etapa 6 — Combo Único):** inclua \`enrichmentPlan\` em toda cena com \`variablesOverride\`, \`mediaBindings\` (mapa por slot com \`type\`, \`source: "generate" | "library"\`, \`prompt\`/\`assetUrl\`) e \`colorContrast\` (\`{ contrastBoost, brightness, overlayOpacity }\`).

#### 3. Comando Final · Schema JSON Estrito (OBRIGATORIAMENTE APENAS "scenes" + "enrichmentPlan")
Retorne **APENAS JSON válido** contendo somente a chave \`"scenes"\` (sem campos globais de briefing/estratégia):
\`\`\`json
{
  "scenes": [
    {
      "order": 1,
      "title": "Título curto da cena",
      "act": "hook | tension | demo | proof | climax | cta",
      "startSec": 0,
      "endSec": ${fixedStep},
      "sceneSpeed": "normal | fast | slow",
      "effectId": "id_valido_da_biblioteca_acima",
      "worldId": "id_ambiente_opcional",
      "characterIds": [],
      "propIds": [],
      "sfxRoles": ["whoosh", "pop"],
      "cameraMove": "dolly-in | pan-right | ken-burns | static",
      "transitionIn": "cross-zoom | whip-pan | fade-black",
      "spoken": "trecho exato falado nesta cena",
      "onScreenText": "TEXTO CURTO NA TELA",
      "visualIntent": "Descrição visual clara da cena",
      "enrichmentPlan": {
        "variablesOverride": { "headline": "TEXTO CURTO" },
        "mediaBindings": {
          "bg": {
            "type": "image",
            "source": "generate",
            "prompt": "Prompt contextualizado para o slot bg"
          }
        },
        "colorContrast": { "contrastBoost": 1.05, "brightness": 1.0, "overlayOpacity": 0.25 }
      }
    }
  ]
}
\`\`\``;
  }, [
    sceneDurationSec,
    durationSec,
    mainMessage,
    autoSummary,
    loadedPlan?.fullNarration,
    loadedPlan?.title,
    brandOrTopic,
    selectedStyleId,
    selectedEffectIds,
    effects,
    transitions,
  ]);

  const handleCopyPrompt = () => {
    const activePreview = promptTab === 'general' ? generalPromptPreview : scenesPromptPreview;
    const callbackBlock = `\n\n### CALLBACK HTTP (USO MANUAL VIA AGENTE EXTERNO)\nEnvie o JSON resultante para \`POST /api/studio/plans\` (uid=\`${user?.uid || 'SEU_UID'}\`, brandId=\`${selectedBrandId || 'SUA_MARCA'}\`${activePlanId ? `, planId=\`${activePlanId}\`` : ''}).`;
    navigator.clipboard.writeText(`${activePreview}${callbackBlock}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopySocial = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedSocialKey(key);
    setTimeout(() => setCopiedSocialKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const estScenes = Math.max(1, Math.ceil(durationSec / sceneDurationSec));
  const narrationText = (mainMessage || loadedPlan?.fullNarration || '').trim();
  const narrationWordCount = narrationText ? narrationText.split(/\s+/).filter(Boolean).length : 0;
  const estimatedNarrationSec = Math.round(narrationWordCount / 2.5);
  const resolvedBrandForLinks = selectedBrandId || urlBrand || loadedPlan?.brandId || '';
  const renderJobHref = loadedPlan?.renderJobId
    ? `${isAdminRoute ? '/admin/engine' : '/engine'}/${encodeURIComponent(loadedPlan.renderJobId)}?brandId=${encodeURIComponent(resolvedBrandForLinks)}`
    : null;
  const canGeneratePlan = Boolean(
    resolvedBrandForLinks && (autoSummary.trim() || mainMessage.trim() || brandOrTopic.trim())
  );
  const backHref = isAdminRoute
    ? '/admin/planning'
    : activePlanId
      ? '/planning'
      : '/new';

  const statusPill =
    loadedPlan?.status === 'done'
      ? { label: 'Vídeo Concluído', cls: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' }
      : loadedPlan?.status === 'dispatched'
        ? { label: 'Enviado p/ Vídeo', cls: 'bg-sky-500/15 border-sky-400/40 text-sky-300' }
        : editorStage === 'planned'
          ? { label: 'Planejamento Pronto', cls: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300' }
          : draftScope === 'scale'
            ? { label: 'Rascunho · Escala em Massa', cls: 'bg-gold-500/15 border-gold-400/40 text-gold-300' }
            : { label: 'Modo Rascunho', cls: 'bg-amber-500/15 border-amber-400/40 text-amber-300' };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col">
      {/* Immersive Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#070709]/92 backdrop-blur-xl border-b border-zinc-800/80">
        <div className="max-w-[1640px] mx-auto px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Link
              href={backHref}
              className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
              title="Voltar"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight truncate">
                  {brandOrTopic.trim() || loadedPlan?.title || 'Planejamento de Vídeo'}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${statusPill.cls}`}>
                  {statusPill.label}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate hidden sm:block">
                {editorStage === 'draft'
                  ? 'Pré-defina marca, modelo, estilo, efeitos e mídias (economia 0ms na IA) ou dispare uma Escala em Massa.'
                  : 'Planejamento pronto para revisão fina — dispare o vídeo ou duplique como novo rascunho.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activePlanId && (
              <Link
                href={`${isAdminRoute ? '/admin/planning' : '/planning'}/${encodeURIComponent(activePlanId)}/log?brand=${encodeURIComponent(resolvedBrandForLinks)}`}
                className="px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-gold-400" />
                <span>Log</span>
              </Link>
            )}

            {editorStage === 'planned' && (
              <button
                type="button"
                disabled={duplicatingDraft || isProcessing}
                onClick={() => void handleDuplicateAsDraft()}
                className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 hover:text-white flex items-center gap-1.5 transition-colors disabled:opacity-50"
                title="Cria um novo documento em Modo Rascunho copiando marca, estilo, modelo e configurações base"
              >
                {duplicatingDraft ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-400" />
                ) : (
                  <CopyPlus className="w-3.5 h-3.5 text-gold-400" />
                )}
                <span>Duplicar como Rascunho</span>
              </button>
            )}

            {!isReadOnlyPlan && (
              <button
                type="button"
                disabled={savingDraft || isProcessing}
                onClick={() => void handleSaveDraft()}
                className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/45 text-xs font-extrabold text-white flex items-center gap-1.5 transition-colors disabled:opacity-50"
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
            )}

            {isReadOnlyPlan && renderJobHref ? (
              <Link
                href={renderJobHref}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/25 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir Trabalho de Vídeo</span>
              </Link>
            ) : editorStage === 'draft' && draftScope === 'single' ? (
              <button
                type="button"
                disabled={isProcessing || !canGeneratePlan}
                onClick={() => void handleCreateWithAi()}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 disabled:opacity-50 text-black text-xs font-black flex items-center gap-1.5 shadow-lg shadow-gold-600/25 transition-all"
              >
                {generatingWithAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{generatingWithAi ? 'Gerando...' : 'Gerar Planejamento'}</span>
              </button>
            ) : editorStage === 'planned' && !isReadOnlyPlan ? (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void handleCreateVideo()}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black text-xs font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/25 transition-all"
              >
                {creatingVideo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{creatingVideo ? 'Criando Vídeo...' : 'Criar Vídeo Agora'}</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* 3-Column Immersive Workspace */}
      <main className="flex-1 max-w-[1640px] w-full mx-auto px-5 sm:px-7 py-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* COLUNA 1 (Esquerda · 3 cols · Resumo & Seletores Visuais) */}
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

              <div className={`space-y-4 xl:flex-1 xl:min-h-0 xl:overflow-y-auto xl:pr-1 transition-opacity ${isProcessing ? 'pointer-events-none opacity-55 select-none' : ''}`}>
                {/* Seletor de Marca (travado após geração do planejamento) */}
                <div className="space-y-1.5">
                  {editorStage === 'planned' && (
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-300/90 px-1">
                      <Lock className="w-3 h-3" />
                      <span>Marca travada neste planejamento</span>
                    </div>
                  )}
                  <div className={editorStage === 'planned' ? 'pointer-events-none opacity-75' : ''}>
                    <BrandRichSelector
                      brands={brands}
                      selectedBrandId={selectedBrandId}
                      onSelectBrand={applyBrandKit}
                      manifestAssets={planAssets}
                    />
                  </div>
                </div>

                {/* Cards de Pré-definição / Seleção Visual */}
                <div className={`space-y-2.5 pt-1 ${isReadOnlyPlan ? 'pointer-events-none opacity-75' : ''}`}>
                  <VisualSummaryPickerCard
                    label="Modelo de Vídeo"
                    title={activeModel ? activeModel.name : 'Nenhum modelo fixo'}
                    subtitle={
                      activeModel
                        ? `${activeModel.scenes.length} cenas • ${activeModel.totalDurationSec}s (trava efeitos)`
                        : 'Livre (IA escolhe efeitos por cena)'
                    }
                    badge={activeModel ? 'TRAVADO' : 'AUTO'}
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
                        ? `${activeStyle.family} • pula M3 Prism em 0ms`
                        : 'IA escolhe o melhor tema visual'
                    }
                    badge={activeStyle ? 'TRAVADO' : 'AUTO'}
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
                        ? `${selectedEffectIds.length} efeito(s) priorizado(s)`
                        : 'Nenhum selecionado'
                    }
                    subtitle={
                      selectedEffectIds.length > 0
                        ? selectedEffectIds.slice(0, 3).join(', ') +
                          (selectedEffectIds.length > 3 ? ` +${selectedEffectIds.length - 3}` : '')
                        : 'Seleção automática do catálogo'
                    }
                    badge={selectedEffectIds.length > 0 ? `${selectedEffectIds.length} FX` : 'AUTO'}
                    previewEffect={firstSelectedEffect}
                    skinStyle={activeSkinStyle}
                    brandPalette={brandPalette}
                    emptyIcon={<Layers className="w-5 h-5" />}
                    onOpenModal={() => setEffectsModalOpen(true)}
                    onOpenFullscreen={() => setFullscreenTarget('effects')}
                  />

                  <VisualSummaryPickerCard
                    label="Plano de Cenas"
                    title={
                      planBeats.length > 0
                        ? `${planBeats.length} cena(s) planejada(s)`
                        : 'Abrir Storyboard'
                    }
                    subtitle={
                      planBeats.length > 0
                        ? `${Number((planBeats.length * Math.max(1, sceneDurationSec)).toFixed(1))}s totais • ${planBeats.reduce((acc, b) => acc + Object.keys(b.enrichmentPlan?.mediaBindings || {}).length, 0)} especialistas Etapa 6`
                        : `Cadência de ${sceneDurationSec}s/cena (~${estScenes} cenas)`
                    }
                    badge={planBeats.length > 0 ? `${planBeats.length} CENAS` : 'VAZIO'}
                    previewEffect={
                      (planBeats[0]?.effectId
                        ? effects.find((e) => e.id === planBeats[0].effectId)
                        : null) || firstSelectedEffect
                    }
                    skinStyle={activeSkinStyle}
                    brandPalette={brandPalette}
                    emptyIcon={<Clapperboard className="w-5 h-5" />}
                    onOpenModal={() => setScenesModalOpen(true)}
                  />

                  <VisualSummaryPickerCard
                    label="Ativos Globais (Etapa 5)"
                    title={
                      plannedGlobalAssets.assets.length + plannedGlobalAssets.reusedAssets.length > 0
                        ? `${plannedGlobalAssets.assets.length} gerado(s) · ${plannedGlobalAssets.reusedAssets.length} biblioteca`
                        : 'Sem ativos globais ainda'
                    }
                    subtitle={
                      plannedGlobalAssets.assets.length + plannedGlobalAssets.reusedAssets.length > 0
                        ? `Paleta: ${plannedGlobalAssets.colorPaletteApplied || 'auto'} · Clique para editar`
                        : 'Gerados na Etapa 1 ou pré-definidos no Rascunho'
                    }
                    badge={
                      plannedGlobalAssets.assets.length + plannedGlobalAssets.reusedAssets.length > 0
                        ? `${plannedGlobalAssets.assets.length + plannedGlobalAssets.reusedAssets.length} ATIVOS`
                        : 'AUTO'
                    }
                    skinStyle={activeSkinStyle}
                    brandPalette={brandPalette}
                    emptyIcon={<Box className="w-5 h-5" />}
                    onOpenModal={() => {
                      setOpenAccordions((prev) => ({ ...prev, globalAssets: true }));
                    }}
                  />
                </div>

                {/* Métricas rápidas */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800/70">
                  <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80">
                    <span className="text-[9px] font-bold uppercase text-zinc-500 block">Ritmo</span>
                    <span className="text-xs font-extrabold text-white">{sceneDurationSec}s / cena</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80">
                    <span className="text-[9px] font-bold uppercase text-zinc-500 block">Mídias Marca</span>
                    <span className="text-xs font-extrabold text-white flex items-center gap-1">
                      <Paperclip className="w-3 h-3 text-emerald-400" />
                      {planAssets.length} item(ns)
                    </span>
                  </div>
                </div>
              </div>

              {/* Salvar Predefinições da Marca */}
              <button
                type="button"
                disabled={savingPreset || !selectedBrandId || isReadOnlyPlan}
                onClick={handleSaveBrandPreset}
                className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all shrink-0 ${
                  selectedBrandId && !isReadOnlyPlan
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

          {/* COLUNA 2 (Centro · 5 cols): Fila Linear Ao Vivo OU Ciclo 2 Estágios (Rascunho -> Planejamento Pronto) */}
          <div className="xl:col-span-5 space-y-5">
            {isProcessing ? (
              <PlanLiveProgressQueue
                title={creatingVideo ? 'Inicializando Trabalho de Vídeo' : 'Gerando Planejamento com IA'}
                subtitle={
                  creatingVideo
                    ? 'Salvando o planejamento e iniciando a fila do motor de vídeo...'
                    : 'Executando P0 (Paralelo) → P1 (8 Especialistas com economia 0ms) → P2 (Plano de Cenas).'
                }
                startedAtMs={genStartedAtMs}
                p0Items={liveP0Items}
                p1Items={liveP1Items}
                p2Items={liveP2Items}
                logs={processLogs}
                errorMessage={genErrorMessage}
              />
            ) : (
              <>
                {/* Indicador de Ciclo em 2 Estágios (Switch Travado após Geração!) */}
                <section className="p-4 sm:p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                        <span>Estágio do Documento</span>
                        {editorStage === 'planned' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-zinc-300">
                            <Lock className="w-2.5 h-2.5 text-gold-400" />
                            Switch Travado
                          </span>
                        )}
                      </h2>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {editorStage === 'draft'
                          ? 'Fase 1: configure pré-definições no Rascunho e acione a IA na coluna direita.'
                          : 'Fase 2: planejamento gerado pela IA. Revise narração, cenas e ativos ou dispare o vídeo.'}
                      </p>
                    </div>

                    <div className="inline-flex p-1 rounded-xl bg-zinc-950 border border-zinc-800">
                      <button
                        type="button"
                        disabled={editorStage === 'planned'}
                        title={
                          editorStage === 'planned'
                            ? 'Bloqueado após geração — clique em "Duplicar como Rascunho" no topo para recomeçar'
                            : 'Modo Rascunho ativo'
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                          editorStage === 'draft'
                            ? 'bg-gold-500/20 border border-gold-400 text-white'
                            : 'text-zinc-500 border border-transparent cursor-not-allowed'
                        }`}
                      >
                        {editorStage === 'planned' ? (
                          <Lock className="w-3 h-3 text-zinc-500" />
                        ) : (
                          <Sliders className="w-3.5 h-3.5 text-gold-400" />
                        )}
                        <span>1. Rascunho</span>
                      </button>
                      <button
                        type="button"
                        disabled={editorStage === 'draft'}
                        title={
                          editorStage === 'draft'
                            ? 'Disponível automaticamente assim que você gerar o planejamento'
                            : 'Planejamento Pronto ativo'
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                          editorStage === 'planned'
                            ? 'bg-emerald-500/20 border border-emerald-400/70 text-emerald-200'
                            : 'text-zinc-500 border border-transparent cursor-not-allowed'
                        }`}
                      >
                        {editorStage === 'draft' ? (
                          <Lock className="w-3 h-3 text-zinc-500" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>2. Planejamento Pronto</span>
                      </button>
                    </div>
                  </div>

                  {isReadOnlyPlan && (
                    <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/35 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-sky-200">
                        <Lock className="w-4 h-4 text-sky-400 shrink-0" />
                        <span>
                          Este planejamento já foi enviado para geração de vídeo (modo somente leitura).
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {renderJobHref && (
                          <Link
                            href={renderJobHref}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-500 text-black text-[11px] font-black inline-flex items-center gap-1 hover:brightness-110"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Abrir Trabalho
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDuplicateAsDraft()}
                          disabled={duplicatingDraft}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-white hover:bg-zinc-800"
                        >
                          Duplicar Rascunho
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* CONTEÚDO PRINCIPAL DO ESTÁGIO ATUAL */}
                {editorStage === 'draft' && draftScope === 'scale' ? (
                  <PlanScaleMatrixPanel
                    uid={effectiveUid}
                    brandId={resolvedBrandForLinks}
                    brandName={activeBrand?.name}
                    styles={styles}
                    models={models}
                    baseDraftSnapshot={userLockedSpecs}
                    defaultMacroTheme={autoSummary || brandOrTopic || ''}
                    defaultDurationSec={durationSec}
                    defaultSceneDurationSec={sceneDurationSec}
                    defaultVisualGenerationMode={visualGenerationMode}
                    defaultStyleId={selectedStyleId}
                    defaultModelId={selectedModelId}
                    defaultSelectedEffectIds={selectedEffectIds}
                    providerProfile={providerProfile}
                    llmModel={llmModel}
                    initialBlueprintId={urlScaleBlueprint}
                    launching={launchingScale}
                    onLaunchScale={handleLaunchScale}
                  />
                ) : editorStage === 'draft' ? (
                  /* MODO RASCUNHO UNITÁRIO — Ideia Central & Pré-definições Rápidas */
                  <section className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-zinc-300 block">
                        Título / Assunto curto (opcional)
                      </label>
                      <input
                        type="text"
                        value={brandOrTopic}
                        onChange={(e) => setBrandOrTopic(e.target.value)}
                        placeholder="Ex: Comercial de R$ 50 mil feito em 5 minutos no Video Turbo"
                        className={INPUT_CLS}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-white block">
                        Ideia central do vídeo (tema, oferta, público e mensagem)
                      </label>
                      <textarea
                        rows={5}
                        value={autoSummary}
                        onChange={(e) => setAutoSummary(e.target.value)}
                        placeholder="Descreva o que o vídeo deve comunicar, qual dor resolve e qual ação final o espectador deve tomar..."
                        className={INPUT_CLS}
                      />
                    </div>

                    {/* Pré-definições rápidas de Duração, Proporção e Ritmo */}
                    <div className="space-y-2.5 p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/90">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-zinc-200">Duração alvo</span>
                        <span className="text-[10px] font-mono text-gold-300">
                          {durationSec}s · {sceneDurationSec}s/cena (~{estScenes} cenas)
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {DURATION_OPTIONS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDurationSec(d)}
                            className={`px-3 py-1 rounded-lg text-[11px] font-extrabold border transition-all ${
                              durationSec === d
                                ? 'bg-gold-500/20 border-gold-400 text-white'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {d}s
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <Select
                          value={aspectRatio}
                          onChange={setAspectRatio}
                          className="w-full"
                          options={[
                            { value: 'Vertical 9:16 (1080×1920)', label: 'Vertical 9:16 (Reels/TikTok)' },
                            { value: 'Horizontal 16:9 (1920×1080)', label: 'Horizontal 16:9 (YouTube)' },
                            { value: 'Quadrado 1:1 (1080×1080)', label: 'Quadrado 1:1 (Feed)' },
                          ]}
                        />
                        <Select
                          value={objective || 'automatico'}
                          onChange={(val) => setObjective(val === 'automatico' ? '' : val)}
                          className="w-full"
                          options={[
                            { value: 'automatico', label: 'Objetivo: Automático (IA)' },
                            { value: 'Vender / gerar conversão', label: 'Objetivo: Conversão / Vendas' },
                            { value: 'Gerar autoridade e seguidores', label: 'Objetivo: Autoridade' },
                            { value: 'Educar / explicar um conceito', label: 'Objetivo: Educar / Tutorial' },
                            { value: 'Lançamento de produto / app', label: 'Objetivo: Lançamento' },
                            { value: 'Retenção / Viralização', label: 'Objetivo: Retenção / Viral' },
                          ]}
                        />
                      </div>
                    </div>

                    {/* Trilha Sonora + Liberdade Visual */}
                    <label className="flex items-center gap-3 p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 hover:border-gold-500/40 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={includeBgm}
                        onChange={(e) => setIncludeBgm(e.target.checked)}
                        className="w-4 h-4 rounded accent-gold-500 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-white block">
                          Incluir trilha sonora de fundo (BGM)
                        </span>
                        <span className="text-[10px] text-zinc-400 block">
                          Se desmarcado, pula o especialista de trilha (M6 Sonic) em 0ms e usa apenas voz + SFX.
                        </span>
                      </div>
                    </label>

                    <div className="space-y-2">
                      <StudioToggle
                        checked={allowPolymorphicCreativeSlots}
                        onChange={setAllowPolymorphicCreativeSlots}
                        label="Liberdade visual nos espaços de mídia"
                        hint="Permite preencher slots com mídia da marca, visual em código ou geração IA."
                      />
                      <StudioToggle
                        checked={allowDynamicEffectExtension}
                        onChange={setAllowDynamicEffectExtension}
                        label="Adaptar duração e quantidade de itens"
                        hint="Ajusta automaticamente listas e cards conforme o tamanho do roteiro."
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/25 flex items-start gap-2.5">
                      <Zap className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-emerald-200/90 leading-relaxed">
                        <strong>Economia inteligente 0ms:</strong> tudo o que você pré-definir na esquerda ou nos painéis abaixo é travado e pulado em <code className="font-mono text-emerald-300">0ms</code> pela IA. O que ficar em <strong>Automático</strong> a IA gera para você.
                      </p>
                    </div>
                  </section>
                ) : (
                  /* MODO PLANEJAMENTO PRONTO — Exibição Imediata do Conteúdo Gerado */
                  <div className="space-y-4">
                    {/* 1. Narração Oficial Completa */}
                    <section className="p-5 rounded-2xl bg-[#0a0a0c] border border-emerald-500/35 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
                            <Mic className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-white">Narração Oficial Completa</h3>
                            <p className="text-[11px] text-zinc-400">
                              {narrationWordCount} palavras • ~{estimatedNarrationSec}s estimados • {voiceLib}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={previewingVoice}
                          onClick={() => void handlePlayVoicePreview()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/40 text-[11px] font-bold text-gold-300 disabled:opacity-50 transition"
                        >
                          {previewingVoice ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                          <span>{previewingVoice ? 'Gerando...' : 'Ouvir Voz (6s)'}</span>
                        </button>
                      </div>
                      <textarea
                        rows={6}
                        readOnly={isReadOnlyPlan}
                        value={mainMessage}
                        onChange={(e) => setMainMessage(e.target.value)}
                        placeholder="Narração completa do vídeo..."
                        className={`${INPUT_CLS} leading-relaxed ${isReadOnlyPlan ? 'opacity-75 cursor-default' : ''}`}
                      />
                    </section>

                    {/* 2. Plano de Cenas / Storyboard */}
                    <section className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-400/35 flex items-center justify-center text-gold-400">
                            <Clapperboard className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-white">
                              Plano de Cenas ({planBeats.length})
                            </h3>
                            <p className="text-[11px] text-zinc-400">
                              {Number((planBeats.length * Math.max(1, sceneDurationSec)).toFixed(1))}s •{' '}
                              {planBeats.reduce(
                                (acc, b) => acc + Object.keys(b.enrichmentPlan?.mediaBindings || {}).length,
                                0
                              )}{' '}
                              bindings de mídia Etapa 6
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {!isReadOnlyPlan && (
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => void handleCreateWithAi({ onlyScenes: true })}
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 inline-flex items-center gap-1 transition"
                            >
                              <RotateCcw className="w-3 h-3 text-gold-400" />
                              <span>Regerar Cenas</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setScenesModalOpen(true)}
                            className="px-3 py-1.5 rounded-lg bg-gold-500/15 hover:bg-gold-500/25 border border-gold-400/40 text-[11px] font-extrabold text-gold-300 transition"
                          >
                            Editor Completo
                          </button>
                        </div>
                      </div>

                      {planBeats.length === 0 ? (
                        <p className="text-xs text-zinc-500 italic">
                          Nenhuma cena gerada ainda. Clique em &quot;Regerar Cenas&quot; para gerar o storyboard.
                        </p>
                      ) : (
                        <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                          {planBeats.map((beat, idx) => {
                            const bindingsCount = Object.keys(beat.enrichmentPlan?.mediaBindings || {}).length;
                            const headline =
                              String(beat.enrichmentPlan?.variablesOverride?.headline || '') ||
                              beat.onScreenText ||
                              beat.visualIntent ||
                              'Sem headline';
                            return (
                              <div
                                key={`${beat.order ?? idx}-${idx}`}
                                className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800/80 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="px-1.5 py-0.5 rounded bg-gold-500/20 text-gold-300 font-mono text-[10px] font-black shrink-0">
                                      #{idx + 1}
                                    </span>
                                    <span className="text-xs font-extrabold text-white truncate">
                                      {headline}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300">
                                      {beat.effectId || 'auto'}
                                    </span>
                                    <span className="text-[10px] font-mono text-zinc-500">
                                      {beat.duration_hint_sec ||
                                        (beat.startSec != null && beat.endSec != null
                                          ? Number((beat.endSec - beat.startSec).toFixed(1))
                                          : sceneDurationSec)}
                                      s
                                    </span>
                                  </div>
                                </div>
                                {beat.spoken && (
                                  <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                                    &ldquo;{beat.spoken}&rdquo;
                                  </p>
                                )}
                                {bindingsCount > 0 && (
                                  <div className="flex items-center gap-1.5 pt-0.5">
                                    <span className="text-[10px] text-emerald-400 font-semibold">
                                      {bindingsCount} slot(s) visual(is) planejado(s)
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* 3. Ativos Globais (Etapa 5) */}
                    {(plannedGlobalAssets.assets.length > 0 || plannedGlobalAssets.reusedAssets.length > 0) && (
                      <section className="p-4 rounded-2xl bg-[#0a0a0c] border border-gold-500/30 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Box className="w-4 h-4 text-gold-400" />
                            <h3 className="text-xs font-extrabold text-white">
                              Ativos Globais (Etapa 5)
                            </h3>
                          </div>
                          {!isReadOnlyPlan && (
                            <button
                              type="button"
                              onClick={() =>
                                setOpenAccordions((prev) => ({ ...prev, globalAssets: true }))
                              }
                              className="text-[11px] font-bold text-gold-400 hover:text-gold-300 underline"
                            >
                              Editar ({plannedGlobalAssets.assets.length} novos · {plannedGlobalAssets.reusedAssets.length} lib)
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {plannedGlobalAssets.assets.map((asset, i) => (
                            <span
                              key={`${asset.kind}-${i}`}
                              className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-200"
                            >
                              <strong className="text-gold-400 uppercase text-[10px]">{asset.kind}</strong>: {asset.label}
                            </span>
                          ))}
                          {plannedGlobalAssets.reusedAssets.map((reused, i) => (
                            <span
                              key={`${reused.assetId}-${i}`}
                              className="px-2 py-1 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-[11px] text-emerald-300"
                            >
                              ♻ {reused.kind}: {reused.label}
                            </span>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* 4. Publicação Social (Títulos, Legendas & Hashtags) */}
                    {socialPublication && (
                      <section className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 space-y-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                            <Share2 className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-white">Copy de Publicação Social</h3>
                            <p className="text-[11px] text-zinc-400">
                              Títulos, descrições e hashtags gerados para publicação nas redes
                            </p>
                          </div>
                        </div>

                        {Array.isArray(socialPublication.titleSuggestions) && socialPublication.titleSuggestions.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase text-zinc-400 block">
                              Sugestões de Título
                            </span>
                            <div className="space-y-1.5">
                              {socialPublication.titleSuggestions.map((t, i) => {
                                const k = `title_${i}`;
                                return (
                                  <div
                                    key={k}
                                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs"
                                  >
                                    <span className="text-zinc-100 font-semibold">{t}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopySocial(k, t)}
                                      className="p-1 text-zinc-400 hover:text-gold-400 shrink-0"
                                      title="Copiar título"
                                    >
                                      {copiedSocialKey === k ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {Array.isArray(socialPublication.shortDescriptionSuggestions) &&
                          socialPublication.shortDescriptionSuggestions.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase text-zinc-400 block">
                                Legenda Curta (Reels / TikTok)
                              </span>
                              {socialPublication.shortDescriptionSuggestions.slice(0, 2).map((desc, i) => {
                                const k = `short_${i}`;
                                return (
                                  <div
                                    key={k}
                                    className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300"
                                  >
                                    <p className="leading-relaxed">{desc}</p>
                                    <button
                                      type="button"
                                      onClick={() => handleCopySocial(k, desc)}
                                      className="p-1 text-zinc-400 hover:text-gold-400 shrink-0"
                                      title="Copiar legenda"
                                    >
                                      {copiedSocialKey === k ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                        {Array.isArray(socialPublication.hashtags) && socialPublication.hashtags.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase text-zinc-400">Hashtags</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopySocial('hashtags', (socialPublication.hashtags || []).join(' '))
                                }
                                className="text-[10px] font-bold text-gold-400 hover:text-gold-300 inline-flex items-center gap-1"
                              >
                                {copiedSocialKey === 'hashtags' ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-400" />
                                    <span>Copiadas</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copiar todas</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {socialPublication.hashtags.map((tag, i) => (
                                <span
                                  key={`${tag}-${i}`}
                                  className="px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-gold-300"
                                >
                                  {tag.startsWith('#') ? tag : `#${tag}`}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                )}

                {/* ACCORDIONS DE PRÉ-DEFINIÇÕES (RASCUNHO) & AJUSTE FINO (PLANEJAMENTO PRONTO) */}
                <div className={`space-y-3 ${isReadOnlyPlan ? 'pointer-events-none opacity-75' : ''}`}>
                  <div className="flex items-center justify-between px-1 pt-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                      {editorStage === 'draft'
                        ? draftScope === 'scale'
                          ? 'Configurações Base Herdadas por Todos os Vídeos da Escala'
                          : 'Pré-definições Opcionais do Rascunho (Recolhidas)'
                        : 'Ajuste Fino do Planejamento'}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Clique para expandir
                    </span>
                  </div>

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
                          <p className="text-[11px] text-zinc-400">Tema, público, praça, objetivo, CTA e pronúncia TTS</p>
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
                            placeholder="Ex: Video Turbo — criação de vídeos profissionais com IA"
                            className={INPUT_CLS}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Mensagem central / roteiro</label>
                          <textarea
                            rows={3}
                            value={mainMessage}
                            onChange={(e) => setMainMessage(e.target.value)}
                            placeholder="Detalhes específicos que precisam aparecer ou serem falados..."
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
                              placeholder="Ex: Teste grátis agora no link"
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
                            placeholder="Ex: SaaS = Sás; IA = I.A.; SSD = S.S.D."
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion 2: Biblioteca & Mídias da Marca (BrandVaultPlanPanel) */}
                  <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion('vault')}
                      className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
                          <FolderOpen className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-white">Biblioteca & Mídias da Marca</p>
                          <p className="text-[11px] text-zinc-400">
                            {planAssets.length > 0
                              ? `${planAssets.length} mídia(s) vinculada(s) ao plano`
                              : 'Selecione fotos, vídeos, logos ou agendamento da marca'}
                          </p>
                        </div>
                      </div>
                      {openAccordions.vault ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" />
                      )}
                    </button>
                    {openAccordions.vault && (
                      <div className="px-5 pb-5 pt-3 border-t border-zinc-800/70">
                        <BrandVaultPlanPanel
                          uid={effectiveUid}
                          activeBrand={activeBrand}
                          topicTitle={brandOrTopic || autoSummary.slice(0, 60) || loadedPlan?.title || 'Novo Vídeo'}
                          strategy={strategy}
                          onStrategyChange={setStrategy}
                          scheduledFor={scheduledFor}
                          onScheduledForChange={setScheduledFor}
                          outputFilename={outputFilename}
                          onOutputFilenameChange={setOutputFilename}
                          manifestAssets={planAssets}
                          onManifestAssetsChange={setPlanAssets}
                          beats={planBeats}
                          onBeatsChange={setPlanBeats}
                          sceneDurationSec={sceneDurationSec}
                        />
                      </div>
                    )}
                  </div>

                  {/* Accordion 3: Formato e Tempo */}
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
                            <Select
                              value={aspectRatio}
                              onChange={setAspectRatio}
                              className="w-full"
                              options={[
                                { value: 'Vertical 9:16 (1080×1920)', label: 'Vertical 9:16 (1080×1920)' },
                                { value: 'Vertical 9:16 (720×1280)', label: 'Vertical 9:16 (720×1280)' },
                                { value: 'Horizontal 16:9 (1920×1080)', label: 'Horizontal 16:9 (1920×1080)' },
                                { value: 'Quadrado 1:1 (1080×1080)', label: 'Quadrado 1:1 (1080×1080)' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Canal de publicação</label>
                            <Select
                              value={platform}
                              onChange={setPlatform}
                              className="w-full"
                              options={[
                                { value: 'Reels, TikTok e Shorts', label: 'Reels, TikTok e Shorts' },
                                { value: 'Anúncio Pago (Meta / TikTok Ads)', label: 'Anúncio Pago (Meta / TikTok Ads)' },
                                { value: 'YouTube (Horizontal)', label: 'YouTube (Horizontal)' },
                                { value: 'WhatsApp / VSL', label: 'WhatsApp / VSL' },
                              ]}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">FPS</label>
                            <Select
                              value={fps}
                              onChange={setFps}
                              className="w-full"
                              options={[
                                { value: '24 fps', label: '24 fps · Cinema' },
                                { value: '25 fps', label: '25 fps · Broadcast' },
                                { value: '30 fps', label: '30 fps · Padrão Social' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300 block">Ritmo dos cortes</label>
                            <Select
                              value={cutPacing}
                              onChange={(val) => setCutPacing(val as '1.0s Micro-cuts' | 'Dinâmico' | 'Calmo')}
                              className="w-full"
                              options={[
                                { value: '1.0s Micro-cuts', label: '1.0s Micro-cuts (Ultra Rápido)' },
                                { value: 'Dinâmico', label: 'Dinâmico (Reels / TikTok)' },
                                { value: 'Calmo', label: 'Calmo (Editorial / Documental)' },
                              ]}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Gancho dos 3 primeiros segundos</label>
                          <Select
                            value={hookStyle}
                            onChange={setHookStyle}
                            className="w-full"
                            options={[
                              { value: 'Pergunta direta ao espectador', label: 'Pergunta direta ao espectador' },
                              { value: 'Afirmação contraintuitiva de impacto', label: 'Afirmação contraintuitiva de impacto' },
                              { value: 'Prova visual imediata do produto', label: 'Prova visual imediata do produto' },
                              { value: 'Dado numérico chocante na tela', label: 'Dado numérico chocante na tela' },
                              { value: 'Dor latente + promessa direta', label: 'Dor latente + promessa direta' },
                            ]}
                          />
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

                  {/* Accordion 4: Visual & Direção de Arte */}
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
                          <p className="text-sm font-extrabold text-white">Visual & Direção de Arte</p>
                          <p className="text-[11px] text-zinc-400">Cores da marca, fundo, tipografia, movimento e transições</p>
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
                                placeholder="Ex: #D4AF37 ou seguir marca"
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
                            <Select
                              value={sceneBg}
                              onChange={setSceneBg}
                              className="w-full"
                              options={[
                                { value: 'Seguir o modelo (alternar claro e escuro)', label: 'Seguir o modelo (alternar claro/escuro)' },
                                { value: 'Escuro cinematográfico (Dark Studio)', label: 'Escuro cinematográfico (Dark Studio)' },
                                { value: 'Editorial claro (Creme / Papel)', label: 'Editorial claro (Creme / Papel)' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Tipografia</label>
                            <Select
                              value={typography}
                              onChange={setTypography}
                              className="w-full"
                              options={[
                                { value: 'Seguir o modelo', label: 'Livre / Seguir o modelo' },
                                { value: 'Sans-serif pesada + Mono', label: 'Sans-serif pesada + Mono' },
                                { value: 'Editorial Serif + Sans limpa', label: 'Editorial Serif + Sans limpa' },
                                { value: 'Geométrica Moderna (Tech)', label: 'Geométrica Moderna (Tech)' },
                              ]}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Formato Narrativo</label>
                            <Select
                              value={narrativeFormat}
                              onChange={(val) => setNarrativeFormat(val as VideoNarrativeFormat)}
                              className="w-full"
                              options={[
                                { value: 'viral-short', label: 'Vídeo Curto Viral (Reels / TikTok)' },
                                { value: 'cartoon-story', label: 'História / Desenho Animado (2D/3D)' },
                                { value: 'documentary', label: 'Documentário / Mini-Doc' },
                                { value: 'short-film', label: 'Curta-Metragem' },
                                { value: 'feature-film', label: 'Longa-Metragem / Série' },
                                { value: 'explainer', label: 'Explicador Técnico / Código' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Intensidade do movimento</label>
                            <Select
                              value={motionIntensity}
                              onChange={(val) => {
                                setMotionExplicitlyTouched(true);
                                setMotionIntensity(val as 'Sutil' | 'Média' | 'Alta');
                              }}
                              className="w-full"
                              options={[
                                { value: 'Sutil', label: 'Sutil (Elegante / Editorial)' },
                                { value: 'Média', label: 'Média (Equilibrada)' },
                                { value: 'Alta', label: 'Alta (Dinâmica / Viral)' },
                              ]}
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-[11px] font-bold text-zinc-300 block">
                            Transições preferidas {motionExplicitlyTouched && <span className="text-emerald-400">(trava M5 em 0ms)</span>}
                          </label>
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
                      </div>
                    )}
                  </div>

                  {/* Accordion 5: Mídias, Referências & Elenco */}
                  <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion('media')}
                      className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-white">Mídias, Referências & Elenco</p>
                          <p className="text-[11px] text-zinc-400">Tipo de referência visual, logo e fontes públicas</p>
                        </div>
                      </div>
                      {openAccordions.media ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" />
                      )}
                    </button>
                    {openAccordions.media && (
                      <div className="px-5 pb-5 pt-3 space-y-4 border-t border-zinc-800/70">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Tipo de imagem / referência</label>
                            <Select
                              value={imageType}
                              onChange={setImageType}
                              className="w-full"
                              options={[
                                { value: 'Foto realista de estúdio', label: 'Foto realista de estúdio' },
                                { value: 'Recortes PNG / Colagem editorial', label: 'Recortes PNG / Colagem editorial' },
                                { value: 'UI / Telas do produto em 3D', label: 'UI / Telas do produto em 3D' },
                                { value: 'B-roll documental / Archive.org', label: 'B-roll documental / Archive.org' },
                              ]}
                            />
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

                        {SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-zinc-300">Personagem Principal</label>
                              <Select
                                value={heroCharacter.id}
                                onChange={(id) => {
                                  const found = BUILTIN_PROCEDURAL_CHARACTERS.find((c) => c.id === id);
                                  if (found) setHeroCharacter({ ...found });
                                }}
                                className="w-full"
                                options={BUILTIN_PROCEDURAL_CHARACTERS.map((c) => ({
                                  value: c.id,
                                  label: c.name,
                                }))}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-zinc-300">Cenário / Ambiente Base</label>
                              <Select
                                value={heroEnvironment.id}
                                onChange={(id) => {
                                  const found = BUILTIN_PROCEDURAL_WORLDS.find((w) => w.id === id);
                                  if (found) setHeroEnvironment({ ...found });
                                }}
                                className="w-full"
                                options={BUILTIN_PROCEDURAL_WORLDS.map((w) => ({
                                  value: w.id,
                                  label: w.name,
                                }))}
                              />
                            </div>
                          </div>
                        )}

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

                  {/* Accordion 6: Legendas & Texto Animado */}
                  <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion('captions')}
                      className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-white">Legendas & Texto Animado</p>
                          <p className="text-[11px] text-zinc-400">Tema visual da legenda com prévia realista + camadas de texto</p>
                        </div>
                      </div>
                      {openAccordions.captions ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" />
                      )}
                    </button>
                    {openAccordions.captions && (
                      <div className="px-5 pb-5 pt-3 space-y-4 border-t border-zinc-800/70">
                        <CaptionThemePicker
                          value={captionThemeId}
                          onChange={setCaptionThemeId}
                          brandAccentHex={primaryColor || '#D4AF37'}
                        />
                        <AnimatedTextLayerEditor
                          layers={animatedTextLayers}
                          onChange={setAnimatedTextLayers}
                        />
                      </div>
                    )}
                  </div>

                  {/* Accordion 7: Narração (TTS) */}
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
                      <div className="px-5 pb-5 pt-3 space-y-3 border-t border-zinc-800/70">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Motor / Lib de Voz</label>
                            <Select
                              value={voiceLib}
                              onChange={setVoiceLib}
                              className="w-full"
                              options={[
                                { value: 'edge-tts', label: 'Edge TTS Neural (PT-BR · Estúdio · Grátis)' },
                                { value: 'xtts-v2', label: 'Coqui XTTS-v2 GPU (Clonagem + Vozes PT-BR)' },
                                { value: 'gemini-tts', label: 'Gemini TTS (Sua Chave)' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-[11px] font-bold text-zinc-300">Voz da Narração</label>
                              <button
                                type="button"
                                disabled={previewingVoice}
                                onClick={() => void handlePlayVoicePreview()}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/40 text-[10px] font-bold text-gold-300 disabled:opacity-50 transition"
                              >
                                {previewingVoice ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Play className="w-3 h-3 fill-current" />
                                )}
                                <span>{previewingVoice ? 'Gerando...' : 'Ouvir Prévia (6s)'}</span>
                              </button>
                            </div>
                            <Select
                              value={ttsVoice}
                              onChange={setTtsVoice}
                              className="w-full"
                              options={
                                voiceLib === 'xtts-v2'
                                  ? [
                                      { value: 'xtts-damien', label: 'Damien Black (Masculina grave · XTTS-v2)' },
                                      { value: 'xtts-claribel', label: 'Claribel Dervla (Feminina natural · XTTS-v2)' },
                                      { value: 'xtts-andrew', label: 'Andrew Chipper (Masculina dinâmica · XTTS-v2)' },
                                      { value: 'xtts-gracie', label: 'Gracie Wise (Feminina expressiva · XTTS-v2)' },
                                    ]
                                  : [
                                      { value: 'automatico', label: 'Livre / Automático' },
                                      { value: 'pt-BR-AntonioNeural (Masculina firme)', label: 'Antonio (Masculina firme)' },
                                      { value: 'pt-BR-FranciscaNeural (Feminina natural)', label: 'Francisca (Feminina natural)' },
                                      { value: 'pt-BR-ThalitaMultilingualNeural (Feminina moderna)', label: 'Thalita (Feminina moderna)' },
                                      { value: 'pt-BR-FabioNeural (Masculina jovem)', label: 'Fabio (Masculina jovem)' },
                                      { value: 'pt-BR-GiovannaNeural (Feminina expressiva)', label: 'Giovanna (Feminina expressiva)' },
                                      { value: 'pt-BR-BrendaNeural (Feminina suave)', label: 'Brenda (Feminina suave)' },
                                      { value: 'pt-BR-DonatoNeural (Masculina grave)', label: 'Donato (Masculina grave)' },
                                    ]
                              }
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Velocidade</label>
                            <Select
                              value={ttsSpeed}
                              onChange={setTtsSpeed}
                              className="w-full"
                              options={[
                                { value: 'automatico', label: 'Livre / Automático' },
                                { value: '0.85x', label: '0.85x · Calma' },
                                { value: '0.95x', label: '0.95x · Pausada' },
                                { value: '1.0x', label: '1.0x · Natural' },
                                { value: '1.1x', label: '1.1x · Dinâmica' },
                                { value: '1.2x', label: '1.2x · Ágil (Reels)' },
                                { value: '1.3x', label: '1.3x · Frenética' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Tom da Narrativa</label>
                            <Select
                              value={ttsTone}
                              onChange={setTtsTone}
                              className="w-full"
                              options={[
                                { value: 'automatico', label: 'Livre / Automático' },
                                { value: 'Energético & Viral', label: 'Energético & Viral' },
                                { value: 'Persuasivo & Vendas', label: 'Persuasivo & Vendas' },
                                { value: 'Didático & Claro', label: 'Didático & Claro' },
                                { value: 'Cinematográfico & Épico', label: 'Cinematográfico & Épico' },
                                { value: 'Conversacional & Próximo', label: 'Conversacional & Próximo' },
                                { value: 'Autoridade & Executivo', label: 'Autoridade & Executivo' },
                                { value: 'Storytelling Emocional', label: 'Storytelling Emocional' },
                              ]}
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">
                            Texto da Narração (Roteiro Completo)
                          </label>
                          <textarea
                            rows={4}
                            value={mainMessage}
                            onChange={(e) => setMainMessage(e.target.value)}
                            placeholder="Escreva o roteiro pronto aqui ou deixe vazio para a IA criar..."
                            className={INPUT_CLS}
                          />
                        </div>
                        {editorStage === 'draft' && (
                          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={lockManualNarration}
                              onChange={(e) => setLockManualNarration(e.target.checked)}
                              className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                            />
                            <span className="text-[11px] text-emerald-200 font-semibold">
                              Travar esta narração manual (pula o especialista M2 Lyra em 0ms)
                            </span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Accordion 8: Trilha e SFX */}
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
                          <p className="text-[11px] text-zinc-400">
                            {includeBgm ? 'BGM ativo + Ducking + SFX nativo' : 'Sem trilha sonora (pula M6 em 0ms)'}
                          </p>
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
                        <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={includeBgm}
                            onChange={(e) => setIncludeBgm(e.target.checked)}
                            className="w-4 h-4 rounded accent-gold-500 cursor-pointer"
                          />
                          <span className="text-xs font-bold text-white">
                            Incluir trilha sonora de fundo (BGM)
                          </span>
                        </label>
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
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Tipo de Trilha Sonora</label>
                            <Select
                              value={bgmType}
                              onChange={setBgmType}
                              className="w-full"
                              options={[
                                { value: 'automatico', label: 'Livre / Automático' },
                                { value: 'Sem Trilha (Apenas Voz + SFX)', label: 'Sem Trilha (Voz + SFX)' },
                                { value: 'Épica / Cinematográfica', label: 'Épica / Cinematográfica' },
                                { value: 'Corporate / Tech Moderno', label: 'Corporate / Tech Moderno' },
                                { value: 'Lo-Fi / Editorial Calmo', label: 'Lo-Fi / Editorial Calmo' },
                                { value: 'Trap / Phonk / Alta Energia', label: 'Trap / Phonk / Alta Energia' },
                                { value: 'Pop / Upbeat Comercial', label: 'Pop / Upbeat Comercial' },
                                { value: 'Suspense / Documentário', label: 'Suspense / Documentário' },
                                { value: 'Acústica / Orgânica', label: 'Acústica / Orgânica' },
                                { value: 'Eletrônica / Futurista', label: 'Eletrônica / Futurista' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Perfil de SFX</label>
                            <Select
                              value={sfxLevel}
                              onChange={setSfxLevel}
                              className="w-full"
                              options={[
                                { value: 'automatico', label: 'Livre / Automático' },
                                { value: 'Sutil (Editorial)', label: 'Sutil (Editorial)' },
                                { value: 'Equilibrado (Padrão)', label: 'Equilibrado (Padrão)' },
                                { value: 'Impacto Viral (Reels/TikTok)', label: 'Impacto Viral (Reels/TikTok)' },
                                { value: 'Cinematográfico (Whooshes + Hits)', label: 'Cinematográfico (Whooshes + Hits)' },
                                { value: 'Sem SFX', label: 'Sem SFX' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Mixagem / Ducking</label>
                            <Select
                              value={bgmDucking}
                              onChange={setBgmDucking}
                              className="w-full"
                              options={[
                                { value: 'automatico', label: 'Livre / Automático' },
                                { value: 'Ducking Forte (-18 dB na fala)', label: 'Ducking Forte (-18 dB)' },
                                { value: 'Ducking Equilibrado (-12 dB na fala)', label: 'Ducking Equilibrado (-12 dB)' },
                                { value: 'Ducking Suave (-6 dB na fala)', label: 'Ducking Suave (-6 dB)' },
                                { value: 'Sem Ducking (Volume Fixo)', label: 'Sem Ducking (Volume Fixo)' },
                              ]}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion 9: Entrega e Qualidade */}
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
                          <Select
                            value={renderEngine}
                            onChange={setRenderEngine}
                            className="w-full"
                            options={[
                              { value: 'HyperFrames (Apache 2.0)', label: 'HyperFrames (Apache 2.0)' },
                              { value: 'Remotion', label: 'Remotion' },
                              { value: 'FFmpeg Nativo', label: 'FFmpeg Nativo' },
                              { value: 'Motion Canvas (MIT)', label: 'Motion Canvas (MIT)' },
                            ]}
                          />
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

                  {/* Accordion 10: Ativos Globais do Vídeo (Etapa 5) */}
                  <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion('globalAssets')}
                      className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                          <Box className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-white">
                            Ativos Globais do Vídeo (Etapa 5)
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            {plannedGlobalAssets.assets.length} geração(ões) + {plannedGlobalAssets.reusedAssets.length} biblioteca (Favoritos/Essenciais)
                          </p>
                        </div>
                      </div>
                      {openAccordions.globalAssets ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" />
                      )}
                    </button>
                    {openAccordions.globalAssets && (
                      <div className="px-5 pb-5 pt-3 border-t border-zinc-800/70 space-y-3">
                        {editorStage === 'draft' && (
                          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={globalAssetsLocked}
                              onChange={(e) => setGlobalAssetsLocked(e.target.checked)}
                              className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                            />
                            <span className="text-[11px] text-emerald-200 font-semibold">
                              Travar ativos globais manuais (pula o especialista M7 Nova em 0ms)
                            </span>
                          </label>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-zinc-300">Paleta Aplicada na Etapa 5</label>
                            <Select
                              value={plannedGlobalAssets.colorPaletteApplied || 'auto'}
                              onChange={(val) =>
                                setPlannedGlobalAssets((prev) => ({
                                  ...prev,
                                  colorPaletteApplied: val as PlannedGlobalAssetsBlock['colorPaletteApplied'],
                                }))
                              }
                              className="w-full"
                              options={[
                                { value: 'auto', label: 'Automática (IA)' },
                                { value: 'brand', label: 'Paleta da Marca' },
                                { value: 'style', label: 'Paleta do Estilo' },
                                { value: 'neutral', label: 'Neutra / Sugerida' },
                              ]}
                            />
                          </div>
                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() =>
                                setPlannedGlobalAssets((prev) => ({
                                  ...prev,
                                  assets: [
                                    ...prev.assets,
                                    { kind: 'image', label: `Ativo Global ${prev.assets.length + 1}`, prompt: '' },
                                  ],
                                }))
                              }
                              className="w-full py-2.5 px-3 rounded-xl bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/40 text-gold-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Adicionar Ativo Global
                            </button>
                          </div>
                        </div>

                        {plannedGlobalAssets.reusedAssets.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase text-emerald-400 block">
                              Reutilizados da Biblioteca (Favoritos/Essenciais)
                            </span>
                            <div className="space-y-1.5">
                              {plannedGlobalAssets.reusedAssets.map((reused, idx) => (
                                <div
                                  key={`${reused.assetId}-${idx}`}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-950/25 border border-emerald-500/30 text-xs"
                                >
                                  <div className="min-w-0">
                                    <span className="font-bold text-emerald-300 uppercase text-[10px] mr-1.5">
                                      {reused.kind}
                                    </span>
                                    <span className="text-white font-semibold">{reused.label}</span>
                                    <span className="text-zinc-500 text-[10px] ml-2">({reused.assetId})</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPlannedGlobalAssets((prev) => ({
                                        ...prev,
                                        reusedAssets: prev.reusedAssets.filter((_, i) => i !== idx),
                                      }))
                                    }
                                    className="p-1 text-zinc-400 hover:text-red-400 transition-colors"
                                    title="Remover reutilização"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          {plannedGlobalAssets.assets.length === 0 ? (
                            <p className="text-[11px] text-zinc-500 italic">
                              Nenhum ativo global novo planejado. Gere o plano com IA ou clique em &quot;Adicionar Ativo Global&quot;.
                            </p>
                          ) : (
                            plannedGlobalAssets.assets.map((asset, idx) => (
                              <div
                                key={idx}
                                className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                                  <div className="sm:col-span-4">
                                    <Select
                                      value={asset.kind}
                                      onChange={(val) =>
                                        setPlannedGlobalAssets((prev) => ({
                                          ...prev,
                                          assets: prev.assets.map((a, i) =>
                                            i === idx ? { ...a, kind: val as PlannedGlobalAssetsBlock['assets'][number]['kind'] } : a
                                          ),
                                        }))
                                      }
                                      className="w-full"
                                      options={[
                                        { value: 'environment', label: 'Ambiente 2D/2.5D' },
                                        { value: 'character', label: 'Personagem 2D' },
                                        { value: 'object', label: 'Objeto 2D/3D' },
                                        { value: 'image', label: 'Imagem' },
                                        { value: 'video', label: 'Vídeo' },
                                        { value: 'overlay', label: 'Overlay' },
                                      ]}
                                    />
                                  </div>
                                  <div className="sm:col-span-7">
                                    <input
                                      type="text"
                                      value={asset.label}
                                      onChange={(e) =>
                                        setPlannedGlobalAssets((prev) => ({
                                          ...prev,
                                          assets: prev.assets.map((a, i) =>
                                            i === idx ? { ...a, label: e.target.value } : a
                                          ),
                                        }))
                                      }
                                      placeholder="Nome / Rótulo do ativo"
                                      className={INPUT_CLS}
                                    />
                                  </div>
                                  <div className="sm:col-span-1 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPlannedGlobalAssets((prev) => ({
                                          ...prev,
                                          assets: prev.assets.filter((_, i) => i !== idx),
                                        }))
                                      }
                                      className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                      title="Remover ativo"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                <textarea
                                  rows={2}
                                  value={asset.prompt}
                                  onChange={(e) =>
                                    setPlannedGlobalAssets((prev) => ({
                                      ...prev,
                                      assets: prev.assets.map((a, i) =>
                                        i === idx ? { ...a, prompt: e.target.value } : a
                                      ),
                                    }))
                                  }
                                  placeholder="Conceito / Prompt visual para geração do ativo global..."
                                  className={INPUT_CLS}
                                />
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion 11: Estratégia de Conteúdo */}
                  <div className="rounded-2xl border border-zinc-800/90 bg-[#0a0a0c] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setStrategyOpen((v) => !v)}
                      className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400">
                          <Sliders className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-white">Estratégia de Conteúdo</p>
                          <p className="text-[11px] text-zinc-400">Pilar, persona e etapa do funil</p>
                        </div>
                      </div>
                      {strategyOpen ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" />
                      )}
                    </button>
                    {strategyOpen && (
                      <div className="p-4 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-zinc-300">Pilar de Conteúdo</label>
                          <Select
                            value={strategy.pillar || 'automatico'}
                            onChange={(val) => setStrategy((prev) => ({ ...prev, pillar: val === 'automatico' ? '' : val }))}
                            className="w-full"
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
                            className="w-full"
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
                            className="w-full"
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
                </div>
              </>
            )}
          </div>

          {/* COLUNA 3 (Direita · 4 cols · Painel Permanente de Execução IA + Escala + Prompt — ZERO MODAL!) */}
          <aside className="xl:col-span-4 xl:sticky xl:top-[84px] xl:h-[calc(100vh-116px)] xl:max-h-[calc(100vh-116px)] xl:overflow-hidden xl:flex xl:flex-col">
            <PlanDraftExecutionPanel
              editorStage={editorStage}
              isReadOnlyPlan={isReadOnlyPlan}
              draftScope={draftScope}
              onDraftScopeChange={setDraftScope}
              providerProfile={providerProfile}
              onProviderProfileChange={setProviderProfile}
              llmModel={llmModel}
              onLlmModelChange={setLlmModel}
              visualGenerationMode={visualGenerationMode}
              onVisualGenerationModeChange={setVisualGenerationMode}
              userObservations={userObservations}
              onUserObservationsChange={setUserObservations}
              userLockedSpecs={userLockedSpecs}
              scenesCount={planBeats.length}
              narrationWordCount={narrationWordCount}
              estimatedNarrationSec={estimatedNarrationSec}
              styleLabel={activeStyle ? activeStyle.name : selectedStyleId || 'Automático'}
              renderJobHref={renderJobHref}
              promptTab={promptTab}
              onPromptTabChange={setPromptTab}
              generalPromptPreview={generalPromptPreview}
              scenesPromptPreview={scenesPromptPreview}
              copiedPrompt={copied}
              onCopyPrompt={handleCopyPrompt}
              isProcessing={isProcessing}
              generatingWithAi={generatingWithAi}
              creatingVideo={creatingVideo}
              canGeneratePlan={canGeneratePlan}
              onGeneratePlan={() => void handleCreateWithAi()}
              onRegenerateScenes={() => void handleCreateWithAi({ onlyScenes: true })}
              onCreateVideo={() => void handleCreateVideo()}
            />
          </aside>
        </div>
      </main>

      {/* Modal Imersivo Full-Screen de Plano de Cenas */}
      <ScenesPlanModal
        open={scenesModalOpen}
        onClose={() => setScenesModalOpen(false)}
        beats={planBeats}
        onBeatsChange={setPlanBeats}
        durationSec={durationSec}
        sceneDurationSec={sceneDurationSec}
        effects={effects}
        generating={generatingWithAi}
        onGenerateScenesWithAi={() => {
          setScenesModalOpen(false);
          void handleCreateWithAi({ onlyScenes: true });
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
