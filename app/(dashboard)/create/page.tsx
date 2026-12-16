'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  Sparkles,
  Sliders,
  RotateCcw,
  Copy,
  Check,
  Download,
  ChevronDown,
  ChevronUp,
  Loader2,
  Building2,
  FileText,
  Clock,
  Palette,
  Mic,
  Headphones,
  CheckCircle2,
  Package,
  Save,
  Send,
  Layers,
  Paperclip,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { savePromptProject } from '@/app/lib/videoturbo-db';
import type { RegistryStyleEntry } from '@/lib/style-registry';
import {
  STUDIO_EFFECT_PRESETS,
  EffectPresetCategory,
} from '@/lib/effect-presets';
import { BrandKit } from '@/lib/brands-catalog';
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
import { createRenderJob, updateJobPromptText } from '@/lib/job-queue-db';
import { buildLocalExecutionPrompt } from '@/lib/prompt-manifest';
import type { JobManifestAsset } from '@/types/job-queue';

const SKILL_PILLS = [
  '/motion-style-replicator',
  '/archive-org-visual-db',
  '/roto-cutout-compositor',
  '/video-script-architect',
  '/humanizer-copy',
  '/impeccable-visual-qa',
  '/design-system-extractor',
];

const TRANSITION_OPTIONS = [
  'Corte seco',
  'Whip pan',
  'Zoom',
  'Inversão de cor',
  'Glitch',
  'Deslize',
];

const DURATION_OPTIONS = [15, 20, 30, 45, 60, 90];

const PRESET_CATEGORIES: EffectPresetCategory[] = [
  'Atrás de você',
  'Movimento',
  'Na tela',
  'Visual',
];

type AccordionKey =
  | 'briefing'
  | 'format'
  | 'visual'
  | 'narration'
  | 'audio'
  | 'delivery';

export default function PromptGeneratorPage() {
  const router = useRouter();
  const params = useParams<{ planId?: string }>();
  const activePlanId = params?.planId;
  const searchParams = useSearchParams();
  const urlStyle = searchParams.get('style');
  const urlBrand = searchParams.get('brand') || searchParams.get('brandId');

  const [styles, setStyles] = useState<RegistryStyleEntry[]>([]);
  const [loadingStyles, setLoadingStyles] = useState(true);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('automatico');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [styleTokens, setStyleTokens] = useState<Record<string, unknown> | null>(null);
  const [savingPreset, setSavingPreset] = useState(false);
  const [savedPreset, setSavedPreset] = useState(false);

  // Modo: Automático vs Manual
  const [mode, setMode] = useState<'auto' | 'manual'>('manual');

  // Modo Automático
  const [autoSummary, setAutoSummary] = useState('');

  // Presets de Efeitos selecionados
  const [selectedPresets, setSelectedPresets] = useState<string[]>([]);

  // Accordions abertos
  const [openAccordions, setOpenAccordions] = useState<Record<AccordionKey, boolean>>({
    briefing: true,
    format: false,
    visual: false,
    narration: false,
    audio: false,
    delivery: false,
  });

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

  // 3. Visual e Movimento
  const [primaryColor, setPrimaryColor] = useState('');
  const [secondaryColor, setSecondaryColor] = useState('');
  const [sceneBg, setSceneBg] = useState('Seguir o modelo (alternar claro e escuro)');
  const [typography, setTypography] = useState('Seguir o modelo');
  const [motionIntensity, setMotionIntensity] = useState<'Sutil' | 'Média' | 'Alta'>('Média');
  const [transitions, setTransitions] = useState<string[]>(['Corte seco', 'Whip pan']);
  const [imageType, setImageType] = useState('Foto realista de estúdio');
  const [logoPath, setLogoPath] = useState('');
  const [searchArchiveOrg, setSearchArchiveOrg] = useState(true);

  // 4. Narração
  const [ttsVoice, setTtsVoice] = useState('pt-BR-AntonioNeural (Masculina firme)');
  const [ttsSpeed, setTtsSpeed] = useState('Dinâmica (+6%)');
  const [ttsTone, setTtsTone] = useState('Confiante, direto e natural');

  // 5. Trilha e SFX
  const [bgmStyle, setBgmStyle] = useState('Leve, moderna e comercial');
  const [sfxLevel, setSfxLevel] = useState('Tátil e limpo (whooshes, pops, impactos sutis)');
  const [bgmDucking, setBgmDucking] = useState('-12 dB durante a fala');

  // 6. Entrega e Qualidade
  const [renderEngine, setRenderEngine] = useState('HyperFrames (Apache 2.0)');
  const [visualQa, setVisualQa] = useState(true);
  const [extraNotes, setExtraNotes] = useState('');

  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const [savingDb, setSavingDb] = useState(false);
  const [savedDb, setSavedDb] = useState(false);

  // Estado do Planejamento (v2.0.0) quando aberto em /create/[planId]
  const [loadedPlan, setLoadedPlan] = useState<PlannedJobRecord | null>(null);
  const [planAssets, setPlanAssets] = useState<JobManifestAsset[]>([]);
  const [planBeats, setPlanBeats] = useState<PlanBeat[]>([]);
  const [planPreflight, setPlanPreflight] = useState<PlanPreflight | undefined>(undefined);
  const [strategy, setStrategy] = useState<PlanStrategy>({});
  const [scheduledFor, setScheduledFor] = useState('');
  const [outputFilename, setOutputFilename] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [savedPlan, setSavedPlan] = useState(false);
  const [executingJob, setExecutingJob] = useState(false);

  // Pre-preenche o formulário a partir do sessionStorage ou do Firestore (/create/[planId])
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem('vt_create_prefill');
        if (raw) {
          const data = JSON.parse(raw) as {
            brandId?: string;
            styleId?: string;
            title?: string;
            idea?: string;
            prompt?: string;
            cta?: string;
            voice?: string;
            durationSec?: number;
          };
          if (data.brandId) setSelectedBrandId(data.brandId);
          if (data.styleId) setSelectedStyleId(data.styleId);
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
    }
  }, []);

  useEffect(() => {
    if (!activePlanId || !user?.uid || !urlBrand) return;
    let cancelled = false;
    getPlannedJobById(user.uid, urlBrand, activePlanId).then((plan) => {
      if (cancelled || !plan) return;
      setLoadedPlan(plan);
      setSelectedBrandId(plan.brandId);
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

      const rawPresets = (plan.vault_refs as { presets?: unknown } | undefined)?.presets;
      const ARCHETYPE_TO_PRESET: Record<string, string> = {
        orbit_ecosystem: 'orbit',
        phone_fan_carousel: 'phone-fan',
        bento_grid_reveal: 'place-in-grid',
        progressive_checklist: 'todo',
        chat_bubble_dialogue: 'comment-box',
        hook_punch: 'split-headline',
        spatial_3d_device: 'glass-widgets',
        sticker_cutout_hero: 'cover-star',
        growth_chart_confetti: 'spotlight',
      };
      const validPresetIds = new Set(STUDIO_EFFECT_PRESETS.map((p) => p.id));

      if (Array.isArray(rawPresets) && rawPresets.length > 0) {
        const cleaned = rawPresets
          .map((p) => String(p).replace(/^\//, '').trim())
          .filter((p) => validPresetIds.has(p));
        setSelectedPresets(cleaned.length > 0 ? cleaned : ['glass-widgets', 'todo', 'split-headline']);
      } else if (Array.isArray(plan.beats) && plan.beats.length > 0) {
        const derived = Array.from(
          new Set(
            plan.beats
              .flatMap((b) => [
                b.effect_id ? String(b.effect_id).replace(/^\//, '') : '',
                b.visual_archetype ? ARCHETYPE_TO_PRESET[b.visual_archetype] || '' : '',
              ])
              .filter((id) => validPresetIds.has(id))
          )
        );
        setSelectedPresets(
          derived.length > 0 ? derived : ['glass-widgets', 'todo', 'split-headline', 'orbit']
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePlanId, user?.uid, urlBrand]);

  const handleSavePlanning = async () => {
    if (!user?.uid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca antes de salvar o planejamento.');
      return;
    }

    setSavingPlan(true);
    try {
      const title =
        brandOrTopic.trim() || autoSummary.trim().slice(0, 60) || loadedPlan?.title || 'Novo Plano';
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
        pace: 'dynamic_1s_microcuts',
      };

      if (activePlanId && loadedPlan) {
        await updatePlannedJob(
          user.uid,
          loadedPlan.brandId,
          activePlanId,
          {
            title,
            idea,
            generatedPrompt: generatedPrompt,
            styleId: selectedStyleId,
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
          title,
          idea,
          generatedPrompt,
          priority: 'normal',
          order: 99,
          status: 'ready',
          strategy,
          production_config,
          scheduledFor: scheduledFor || undefined,
          outputFilename: outputFilename || undefined,
          manifestAssets: planAssets,
          preflight: planPreflight,
          beats: planBeats,
        });
      }
      setSavedPlan(true);
      setTimeout(() => setSavedPlan(false), 2200);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleExecuteJob = async () => {
    if (!user?.uid) return;
    const targetBrand = selectedBrandId || urlBrand || loadedPlan?.brandId;
    if (!targetBrand) {
      alert('Selecione uma marca para iniciar o trabalho.');
      return;
    }

    setExecutingJob(true);
    try {
      const title =
        brandOrTopic.trim() || autoSummary.trim().slice(0, 60) || loadedPlan?.title || 'Novo Vídeo';
      let favoriteAudios: Array<{
        rawId: string;
        cleanId: string;
        filename: string;
        category: string;
        role: 'bgm' | 'whoosh' | 'pop' | 'click' | 'camera' | 'money' | 'notification' | 'paper' | 'confirm' | 'swipe' | 'maximize';
        storageUrl: string;
        localPath: string;
        recommendedVolume: number;
      }> = [];
      if ((activeBrand?.favoriteAudioIds?.length || 0) > 0) {
        try {
          const res = await fetch(
            `/api/studio/brands/${encodeURIComponent(targetBrand)}/favorites?uid=${encodeURIComponent(user.uid)}`
          );
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.favoriteAudios)) favoriteAudios = data.favoriteAudios;
          }
        } catch {
          // ignore
        }
      }

      const favoriteAssets = activeBrand?.favoriteAssets || [];
      const favManifest = favoriteAssets
        .filter((f) => f.url && /^https?:\/\//i.test(f.url))
        .map((f) => ({
          name: f.filename,
          storageUrl: f.url!,
          localPath: f.relative_path || `brands/${targetBrand}/assets/${f.filename}`,
          required: true,
        }));
      const favAudioManifest = favoriteAudios.map((a) => ({
        name: a.filename,
        storageUrl: a.storageUrl,
        localPath: a.localPath,
        required: true,
      }));
      const seenLocal = new Set(planAssets.map((m) => m.localPath));
      const mergedAssets = [
        ...planAssets,
        ...[...favManifest, ...favAudioManifest].filter((f) => !seenLocal.has(f.localPath)),
      ];

      const { id: jobId, jobToken } = await createRenderJob({
        uid: user.uid,
        brandId: targetBrand,
        styleId: selectedStyleId,
        title,
        priority: loadedPlan?.priority || 'normal',
        manifestAssets: mergedAssets,
      });

      const localPrompt = buildLocalExecutionPrompt({
        jobId,
        jobToken,
        uid: user.uid,
        brandId: targetBrand,
        styleId: selectedStyleId,
        projectId: activePlanId ? `plan_${activePlanId}` : `create_${jobId}`,
        title,
        briefing: generatedPrompt,
        manifestAssets: mergedAssets,
        favoriteAssets,
        favoriteAudios,
        preflight: planPreflight,
      });

      await updateJobPromptText(user.uid, targetBrand, jobId, localPrompt);

      if (activePlanId && loadedPlan) {
        await updatePlannedJob(
          user.uid,
          loadedPlan.brandId,
          activePlanId,
          { status: 'dispatched', renderJobId: jobId },
          loadedPlan.sourceCollection
        );
      }

      router.push('/engine');
    } finally {
      setExecutingJob(false);
    }
  };

  const handleSaveToDb = async () => {
    setSavingDb(true);
    try {
      await savePromptProject({
        userId: user?.uid || 'public_workspace',
        title: brandOrTopic.trim() || autoSummary.trim().slice(0, 60) || activeStyle?.name || 'Novo Vídeo',
        styleId: activeStyle?.id || selectedStyleId,
        styleName: activeStyle?.name || 'Modelo VideoTurbo',
        brandId: selectedBrandId || undefined,
        mode,
        durationSec,
        promptText: generatedPrompt,
        selectedPresets,
      });
      setSavedDb(true);
      setTimeout(() => setSavedDb(false), 2200);
    } catch (err) {
      console.error('Erro ao salvar prompt no Firebase:', err);
      alert('Não foi possível salvar no banco. Verifique as regras do Firestore.');
    } finally {
      setSavingDb(false);
    }
  };

  // Carrega estilos reais do registry
  useEffect(() => {
    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.styles) && data.styles.length > 0) {
          setStyles(data.styles);
          if (urlStyle) {
            const match = data.styles.find((s: RegistryStyleEntry) => s.id === urlStyle);
            if (match) {
              setSelectedStyleId(match.id);
              if (match.attributes?.fps) setFps(`${match.attributes.fps} fps`);
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingStyles(false));
  }, [urlStyle]);

  // Aplica Brand Kit se vier na URL
  useEffect(() => {
    if (urlBrand) {
      applyBrandKit(urlBrand);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlBrand]);

  // Carrega tokens do estilo selecionado
  useEffect(() => {
    if (!selectedStyleId || selectedStyleId === 'automatico') {
      setStyleTokens(null);
      return;
    }
    fetch(`/api/studio/styles?id=${encodeURIComponent(selectedStyleId)}`)
      .then((r) => r.json())
      .then((data) => setStyleTokens(data?.tokens || null))
      .catch(() => setStyleTokens(null));
  }, [selectedStyleId]);

  const activeStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const [brands, setBrands] = useState<UserBrandKit[]>([]);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, setBrands);
    return () => unsub();
  }, [user?.uid]);

  const activeBrand: UserBrandKit | null = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  const applyBrandKit = async (brandId: string) => {
    setSelectedBrandId(brandId);
    setSavedPreset(false);
    const b = brands.find((item) => item.id === brandId);
    if (!b) return;
    setBrandOrTopic(`${b.name}${b.segment ? ` — ${b.segment}` : ''}`);
    setMainMessage(b.tagline || '');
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
    setTtsVoice(b.defaultVoice || '');
    setBgmStyle(b.videoPrefs?.bgm || '');
    setSfxLevel(b.videoPrefs?.sfx || '');
    setFps(`${b.defaultFps || 30} fps`);
    setExtraNotes(b.videoPrefs?.forbidden ? `Proibido nesta marca: ${b.videoPrefs.forbidden}` : '');

    try {
      const res = await fetch(`/api/studio/brands/preset?brandId=${encodeURIComponent(brandId)}`);
      const data = await res.json();
      if (data?.exists && data?.preset) {
        const p = data.preset;
        if (typeof p.selectedStyleId === 'string') setSelectedStyleId(p.selectedStyleId);
        if (p.mode === 'auto' || p.mode === 'manual') setMode(p.mode);
        if (typeof p.autoSummary === 'string') setAutoSummary(p.autoSummary);
        if (Array.isArray(p.selectedPresets)) setSelectedPresets(p.selectedPresets);
        if (typeof p.brandOrTopic === 'string') setBrandOrTopic(p.brandOrTopic);
        if (typeof p.mainMessage === 'string') setMainMessage(p.mainMessage);
        if (typeof p.audience === 'string') setAudience(p.audience);
        if (typeof p.region === 'string') setRegion(p.region);
        if (typeof p.objective === 'string') setObjective(p.objective);
        if (typeof p.ctaText === 'string') setCtaText(p.ctaText);
        if (typeof p.pronunciation === 'string') setPronunciation(p.pronunciation);
        if (typeof p.durationSec === 'number') setDurationSec(p.durationSec);
        if (typeof p.aspectRatio === 'string') setAspectRatio(p.aspectRatio);
        if (typeof p.platform === 'string') setPlatform(p.platform);
        if (typeof p.fps === 'string') setFps(p.fps);
        if (p.cutPacing === 'Calmo' || p.cutPacing === 'Dinâmico' || p.cutPacing === 'Frenético') setCutPacing(p.cutPacing);
        if (typeof p.hookStyle === 'string') setHookStyle(p.hookStyle);
        if (typeof p.syncSubtitles === 'boolean') setSyncSubtitles(p.syncSubtitles);
        if (typeof p.endCard === 'boolean') setEndCard(p.endCard);
        if (typeof p.primaryColor === 'string') setPrimaryColor(p.primaryColor);
        if (typeof p.secondaryColor === 'string') setSecondaryColor(p.secondaryColor);
        if (typeof p.sceneBg === 'string') setSceneBg(p.sceneBg);
        if (typeof p.typography === 'string') setTypography(p.typography);
        if (typeof p.motionIntensity === 'string') setMotionIntensity(p.motionIntensity);
        if (Array.isArray(p.transitions)) setTransitions(p.transitions);
        if (typeof p.imageType === 'string') setImageType(p.imageType);
        if (typeof p.logoPath === 'string') setLogoPath(p.logoPath);
        if (typeof p.searchArchiveOrg === 'boolean') setSearchArchiveOrg(p.searchArchiveOrg);
        if (typeof p.bgmStyle === 'string') setBgmStyle(p.bgmStyle);
        if (typeof p.sfxLevel === 'string') setSfxLevel(p.sfxLevel);
        if (typeof p.extraNotes === 'string') setExtraNotes(p.extraNotes);
      }
    } catch {
      // Sem preset salvo ainda; mantém os defaults do BrandKit
    }
  };

  const handleSaveBrandPreset = async () => {
    if (!selectedBrandId) {
      alert('Selecione uma marca no topo antes de salvar a predefinição.');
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
            selectedStyleId,
            mode,
            autoSummary,
            selectedPresets,
            brandOrTopic,
            mainMessage,
            audience,
            region,
            objective,
            ctaText,
            pronunciation,
            durationSec,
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
      console.error('Erro ao salvar predefinição da marca:', err);
      alert('Não foi possível salvar a predefinição no diretório da marca.');
    } finally {
      setSavingPreset(false);
    }
  };

  const handleClear = () => {
    setSelectedBrandId('');
    setAutoSummary('');
    setSelectedPresets([]);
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

  const togglePreset = (id: string) => {
    setSelectedPresets((prev) =>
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

  // Monta o Prompt Completo pronto para colar no Antigravity
  const generatedPrompt = useMemo(() => {
    const isAutoStyle = selectedStyleId === 'automatico';
    const styleName = isAutoStyle
      ? 'Automático (Mix Inteligente de Estilos)'
      : activeStyle?.name || 'Style Pack';
    const styleId = isAutoStyle
      ? 'automatico'
      : activeStyle?.id || selectedStyleId || 'industrial-kinetic-collage';
    const skillsHeader = SKILL_PILLS.join(' ');
    const chosenPresetObjs = STUDIO_EFFECT_PRESETS.filter((p) =>
      selectedPresets.includes(p.id)
    );

    const brandEnrichmentBlock = activeBrand
      ? `\n## BRAND KIT ATIVO: ${activeBrand.name} (${activeBrand.dirPath || activeBrand.brandKey || activeBrand.id})
- Paleta da Marca: ${(Array.isArray(activeBrand.colors?.brand) ? activeBrand.colors.brand : []).map((c) => `${c.label} (${c.hex})`).join(', ') || activeBrand.accentColor || 'N/A'}
- Cores Semânticas: ${(Array.isArray(activeBrand.colors?.semantic) ? activeBrand.colors.semantic : []).map((c) => `${c.label} (${c.hex})`).join(', ') || 'N/A'}
- Superfícies: ${(Array.isArray(activeBrand.colors?.surfaces) ? activeBrand.colors.surfaces : []).map((c) => `${c.label} (${c.hex})`).join(', ') || 'N/A'}
- Tipografia: Display: ${activeBrand.typography?.display || 'Inter'} | Editorial: ${activeBrand.typography?.editorial || 'Inter'} | Body: ${activeBrand.typography?.body || 'Inter'} | Mono: ${activeBrand.typography?.mono || 'JetBrains Mono'}
- Ativos & Mídia da Marca: Consultar diretório ${activeBrand.dirPath || activeBrand.brandKey || activeBrand.id}/ (logos, B-rolls, referências visuais e presets salvos)
- Pronúncia TTS: ${activeBrand.ttsPronunciation || activeBrand.name}
- CTA Padrão: ${activeBrand.communication?.defaultCta || 'N/A'}
- Regras da Marca: ${activeBrand.videoPrefs?.approvedStyle || 'N/A'} | Proibido: ${activeBrand.videoPrefs?.forbidden || 'N/A'}`
      : '';

    const styleInstruction = isAutoStyle
      ? `Modo de Estilo AUTOMÁTICO: Escolha, crie ou faça um mix inteligente dos melhores estilos de styles/registry.json com base no tema do vídeo, usando o máximo da sua capacidade criativa com todas as referências, transições e ativos disponíveis.`
      : `Use o modelo "${styleName}" (${styleId}) como base e mantenha tema, texto e ativos nas variáveis do projeto (nunca dentro do estilo).`;

    const estBlocks = Math.max(1, Math.ceil(durationSec / sceneDurationSec));
    const scalableSection = `
## FLUXO ESCALÁVEL POR CENAS DE ${sceneDurationSec}s (MOTOR LOCAL v3.1)
- **Velocidade da Cena (\`scene_duration_sec\`)**: **${sceneDurationSec}s** (configurável de 1s a 10s) → **${estBlocks} cena(s)** para \`${durationSec}s\` (\`node scripts/partition_video_scenes.js <projectDir> ${sceneDurationSec}\`).
- **Scene Composer + 3 Camadas Pós-Narração**:
  1. Roteiro + Narração Base TTS (\`saveSubtitles: true\`) → gera \`narration_timeline.json\` com timestamps reais.
  2. Loop por Cena \`1..${estBlocks}\` (${sceneDurationSec}s/cena): Análise Semântica → Coleta Seletiva via Mapa de Rotas (1–2 mídias/cena) → **Scene Composer** (Camera Rig 3D + Iluminação + Atores 2D/3D + Efeitos de \`GET /api/studio/effects\` ou gerados em runtime via \`custom_html/css/gsap\`).
  3. Encaixe Final (\`concat_rendered_scenes.js\`) + Trilha Principal + SFX de Transição nas emendas de ${sceneDurationSec}s + Thumbnail IA/Código.`;

    if (mode === 'auto') {
      return `${skillsHeader}

# PEDIDO DE VÍDEO (MODO AUTOMÁTICO) — ${styleName}
Crie um vídeo profissional em português do Brasil. ${styleInstruction} Eu só descrevi a ideia geral; você decide os detalhes técnicos e criativos com base no meu resumo.

## 1. RESUMO DO QUE EU QUERO
${autoSummary.trim() || '[escreva aqui um resumo do que você quer no vídeo]'}
${brandEnrichmentBlock}
${scalableSection}

## 2. DECISÕES QUE EU DELEGO A VOCÊ
Para cada item abaixo, escolha a melhor opção para o tema:
- Duração-alvo (${durationSec}s / ${estBlocks} blocos de 10s), legenda karaoke ancorada na paleta da marca, voz TTS natural (+0%), trilha sonora e SFX 1:1 alinhados aos eventos visuais.
- Mantenha conteúdo, texto e ativos exclusivamente em projects/<projeto>/variables.json (nunca altere o Style Pack).
- Rode revisão visual quadro a quadro (impeccable-visual-qa) antes de entregar o MP4 final.`;
    }

    const estScenes = Math.max(1, durationSec);
    const estWords = Math.round(durationSec * 2.5);

    const presetsSection =
      chosenPresetObjs.length > 0
        ? `\n## PRESETS DE EFEITOS SELECIONADOS (${chosenPresetObjs.length})\n${chosenPresetObjs
            .map((p) => `- ${p.promptBlock}`)
            .join('\n')}\n`
        : '';

    return `${skillsHeader}

# PEDIDO DE VÍDEO — ${styleName}
Crie um vídeo profissional em português do Brasil, seguindo exatamente as especificações abaixo. ${styleInstruction}
${brandEnrichmentBlock}
${scalableSection}

## 1. BRIEFING
- Marca / produto / assunto: ${brandOrTopic.trim() || '[escreva aqui o produto ou tema do vídeo]'}
- Mensagem principal (o que aparece e é falado): ${mainMessage.trim() || '[escreva os pontos principais]'}
- Público-alvo: ${audience.trim() || 'Público geral interessado no tema'}
- Região / praça: ${region.trim() || 'Brasil'}
- Objetivo: ${objective}
- Chamada para ação (CTA): ${ctaText.trim() || 'Definir CTA direto e claro'}
- Pronúncia correta (TTS): ${pronunciation.trim() || 'Padrão português do Brasil'}

## 2. FORMATO, TEMPO E RITMO
- Duração-alvo: ${durationSec}s (${estBlocks} blocos de 10s · ~${estScenes} cenas de 1s · ~${estWords} palavras)
- Proporção: ${aspectRatio}
- Canal de publicação: ${platform}
- FPS: ${fps}
- Ritmo dos cortes: ${cutPacing} (1.0s micro-cuts com legenda karaoke ancorada)
- Gancho (3 primeiros segundos): ${hookStyle}
- Legendas sincronizadas na tela: ${syncSubtitles ? 'Sim' : 'Não'}
- Cartela final (logo + CTA): ${endCard ? 'Sim' : 'Não'}
${presetsSection}
## 3. VISUAL E MOVIMENTO
- Cor principal: ${primaryColor.trim() || 'Seguir paleta do Style Pack'}
- Cor de apoio: ${secondaryColor.trim() || 'Seguir paleta do Style Pack'}
- Fundo das cenas: ${sceneBg}
- Tipografia: ${typography}
- Intensidade do movimento: ${motionIntensity}
- Transições preferidas: ${transitions.length > 0 ? transitions.join(', ') : 'Seguir o modelo'}
- Tipo de imagem / B-roll: ${imageType}
- Logo / identidade: ${logoPath.trim() || 'Opcional'}
- Buscar referências no Archive.org antes de gerar imagens: ${searchArchiveOrg ? 'Sim' : 'Não'}

## 4. NARRAÇÃO (TTS)
- Voz: ${ttsVoice}
- Velocidade: ${ttsSpeed}
- Tom de voz: ${ttsTone}

## 5. TRILHA E EFEITOS SONOROS
- Trilha sonora (BGM): ${bgmStyle}
- Efeitos sonoros (SFX): ${sfxLevel}
- Mixagem / Ducking: ${bgmDucking}

## 6. ENTREGA E QUALIDADE
- Motor prioritário: ${renderEngine}
- Revisão Visual QA (Contact Sheet): ${visualQa ? 'Obrigatória antes da entrega final' : 'Opcional'}
${extraNotes.trim() ? `- Observações extras: ${extraNotes.trim()}` : ''}`.trim();
  }, [
    activeStyle,
    selectedStyleId,
    selectedPresets,
    mode,
    autoSummary,
    activeBrand,
    durationSec,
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
    secondaryColor,
    sceneBg,
    typography,
    motionIntensity,
    transitions,
    imageType,
    logoPath,
    searchArchiveOrg,
    ttsVoice,
    ttsSpeed,
    ttsTone,
    bgmStyle,
    sfxLevel,
    bgmDucking,
    renderEngine,
    visualQa,
    extraNotes,
  ]);

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // Exporta Pacote Completo (.json) para anexar direto no chat do Antigravity
  const handleDownloadPackage = () => {
    const fpsNum = parseInt(fps, 10) || 30;
    const pkg = {
      schema_version: 'visual-studio-bundle-v1',
      created_at: new Date().toISOString(),
      prompt_markdown: generatedPrompt,
      skills: SKILL_PILLS,
      style: activeStyle
        ? {
            id: activeStyle.id,
            name: activeStyle.name,
            path: `render-engine/${activeStyle.path}`,
            tokens: styleTokens,
          }
        : null,
      brand_kit: activeBrand || null,
      effect_presets: STUDIO_EFFECT_PRESETS.filter((p) => selectedPresets.includes(p.id)).map(
        ({ id, name, category, promptBlock }) => ({ id, name, category, promptBlock })
      ),
      production_config: {
        mode,
        fps: fpsNum,
        duration_sec: durationSec,
        aspect_ratio: aspectRatio,
        platform,
        cut_pacing: cutPacing,
        hook_style: hookStyle,
        sync_subtitles: syncSubtitles,
        end_card: endCard,
        transitions,
        motion_intensity: motionIntensity,
        search_archive_org: searchArchiveOrg,
        narration: { voice: ttsVoice, speed: ttsSpeed, tone: ttsTone, pronunciation },
        audio: { bgm: bgmStyle, sfx: sfxLevel, ducking: bgmDucking },
        delivery: { engine: renderEngine, visual_qa: visualQa, extra_notes: extraNotes },
      },
    };

    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `antigravity_bundle_${selectedStyleId || 'video'}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1400px] mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Gerador de Prompt
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Configure o Brand Kit, a velocidade de cena (1s–10s), os efeitos visuais e o storyboard para salvar no planejamento ou disparar no motor local.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start">
          {/* Quick Brand Kit selector */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0a0a0a] border border-zinc-800">
            <Building2 className="w-3.5 h-3.5 text-gold-400" />
            <select
              value={selectedBrandId}
              onChange={(e) => applyBrandKit(e.target.value)}
              className="bg-transparent text-xs font-bold text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-zinc-900">
                Brand Kit: Nenhum
              </option>
              {brands.map((b) => (
                <option key={b.id} value={b.id} className="bg-zinc-900">
                  Marca: {b.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleClear}
            className="px-3.5 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-300 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar campos</span>
          </button>
        </div>
      </div>

      {/* Step 1: Tipo de Prompt (Automático vs Manual) — Modelos de estilo aposentados em favor da Biblioteca de Efeitos */}
      <section className="space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="w-5 h-5 rounded-full bg-gold-600 text-black text-[11px] font-black flex items-center justify-center">
            1
          </span>
          <h2 className="text-sm font-extrabold text-white">Tipo de prompt</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
          <button
            type="button"
            onClick={() => setMode('auto')}
            className={`p-4 rounded-2xl border text-left transition-all ${
              mode === 'auto'
                ? 'bg-gold-600/20 border-gold-400 text-black'
                : 'bg-[#0a0a0a] border-zinc-800 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <Sparkles className="w-4 h-4 text-gold-400" />
              <span>Automático</span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              Você resume o que quer e a IA sugere o resto
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`p-4 rounded-2xl border text-left transition-all ${
              mode === 'manual'
                ? 'bg-gold-600/20 border-gold-400 text-black'
                : 'bg-[#0a0a0a] border-zinc-800 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <Sliders className="w-4 h-4 text-gold-400" />
              <span>Manual</span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              Você controla cada detalhe do vídeo
            </p>
          </button>
        </div>
      </section>

      {/* Presets de Efeitos (20 presets em 4 colunas) — visível no modo Manual */}
      {mode === 'manual' && (
        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-full bg-gold-500/20 border border-gold-400/40 text-gold-300 text-[11px] font-black flex items-center justify-center">
              +
            </span>
            <h2 className="text-sm font-extrabold text-white">Presets de Efeitos</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-gold-300">
              {selectedPresets.length} selecionados
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-[#0a0a0a] border border-zinc-800 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PRESET_CATEGORIES.map((cat) => {
              const items = STUDIO_EFFECT_PRESETS.filter((p) => p.category === cat);
              return (
                <div key={cat} className="space-y-2.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                    {cat} ({items.length})
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {items.map((preset) => {
                      const active = selectedPresets.includes(preset.id);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.summary}
                          onClick={() => togglePreset(preset.id)}
                          className={`p-2 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                            active
                              ? 'bg-gold-600/25 border-gold-400 shadow-[0_0_15px_rgba(212,175,55,0.2)]'
                              : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-600'
                          }`}
                        >
                          <div
                            className="w-full aspect-[14/9] rounded-md overflow-hidden"
                            dangerouslySetInnerHTML={{ __html: preset.thumbSvg }}
                          />
                          <div className="text-[10px] font-mono truncate">
                            <span className="text-zinc-500 mr-1">{preset.num}</span>
                            <span className={active ? 'text-gold-300 font-bold' : 'text-zinc-200'}>
                              {preset.name}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Step 3 + Right Sticky Prompt Box */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Form / Accordions (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-2.5 mb-2">
            <span className="w-5 h-5 rounded-full bg-gold-600 text-black text-[11px] font-black flex items-center justify-center">
              3
            </span>
            <h2 className="text-sm font-extrabold text-white">
              {mode === 'auto' ? 'Descreva o que você quer' : 'Personalize o vídeo'}
            </h2>
          </div>

          {mode === 'auto' ? (
            <div className="p-5 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-3">
              <label className="text-xs font-bold text-zinc-300 block">
                Resumo do vídeo (marca, assunto, o que quer comunicar)
              </label>
              <textarea
                rows={5}
                value={autoSummary}
                onChange={(e) => setAutoSummary(e.target.value)}
                placeholder="Ex: Quero um vídeo para a Incomtec, minha loja de informática em Manaus, destacando a entrega em 30 minutos."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-gold-500"
              />
              <p className="text-[11px] text-zinc-500">
                Todo o resto (duração, ritmo, cores, voz, trilha, efeitos, formato) será sugerido pela própria IA, que escolhe a melhor opção para o seu tema.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Accordion 1: Briefing */}
              <div className="rounded-2xl bg-[#0a0a0a] border border-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleAccordion('briefing')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-zinc-400" />
                    <div>
                      <p className="text-sm font-extrabold text-white">Briefing</p>
                      <p className="text-[11px] text-zinc-400">O quê, para quem e com qual objetivo</p>
                    </div>
                  </div>
                  {openAccordions.briefing ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                </button>
                {openAccordions.briefing && (
                  <div className="px-5 pb-5 pt-1 space-y-3 border-t border-zinc-800/70">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Marca, produto ou assunto</label>
                      <input
                        type="text"
                        value={brandOrTopic}
                        onChange={(e) => setBrandOrTopic(e.target.value)}
                        placeholder="Ex: Incomtec — loja online de informática e T.I."
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">O que deve aparecer e ser falado</label>
                      <textarea
                        rows={3}
                        value={mainMessage}
                        onChange={(e) => setMainMessage(e.target.value)}
                        placeholder="Ex: entrega em 30 minutos em Manaus, estoque real, atendimento rápido..."
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Público-alvo</label>
                        <input
                          type="text"
                          value={audience}
                          onChange={(e) => setAudience(e.target.value)}
                          placeholder="Ex: gamers, empresas, estudantes"
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Região / praça</label>
                        <input
                          type="text"
                          value={region}
                          onChange={(e) => setRegion(e.target.value)}
                          placeholder="Ex: Manaus — AM"
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Objetivo do vídeo</label>
                        <select
                          value={objective}
                          onChange={(e) => setObjective(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                        >
                          <option>Vender / gerar conversão</option>
                          <option>Educar / explicar um conceito</option>
                          <option>Gerar autoridade e seguidores</option>
                          <option>Lançamento de produto / app</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Chamada para ação (final)</label>
                        <input
                          type="text"
                          value={ctaText}
                          onChange={(e) => setCtaText(e.target.value)}
                          placeholder="Ex: Peça agora no site"
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Nomes e siglas com pronúncia correta</label>
                      <input
                        type="text"
                        value={pronunciation}
                        onChange={(e) => setPronunciation(e.target.value)}
                        placeholder="Ex: Incomtec = In-com-tec; TI = T.I.; SSD = S.S.D."
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Accordion 2: Formato e Tempo */}
              <div className="rounded-2xl bg-[#0a0a0a] border border-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleAccordion('format')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50"
                >
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-gold-400" />
                    <div>
                      <p className="text-sm font-extrabold text-white">Formato e Tempo</p>
                      <p className="text-[11px] text-zinc-400">Duração, proporção, ritmo e gancho</p>
                    </div>
                  </div>
                  {openAccordions.format ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                </button>
                {openAccordions.format && (
                  <div className="px-5 pb-5 pt-2 space-y-4 border-t border-zinc-800/70">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-zinc-300 block">Duração do vídeo</label>
                      <div className="flex flex-wrap gap-2">
                        {DURATION_OPTIONS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDurationSec(d)}
                            className={`px-3 py-1 rounded-full text-xs font-bold ${
                              durationSec === d
                                ? 'bg-gold-600 text-black'
                                : 'bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {d}s
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Velocidade da Cena (1s a 10s) */}
                    <div className="space-y-2 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/90">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-bold text-zinc-300">
                          Velocidade da Cena (1s a 10s)
                        </label>
                        <span className="text-[11px] font-mono font-bold text-gold-400">
                          {sceneDurationSec}s / cena → ~{Math.max(1, Math.ceil(durationSec / sceneDurationSec))} cenas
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
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              sceneDurationSec === sec
                                ? 'bg-gold-600 text-black'
                                : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Proporção</label>
                        <select
                          value={aspectRatio}
                          onChange={(e) => setAspectRatio(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Vertical 9:16 (1080×1920)</option>
                          <option>Vertical 9:16 (720×1280)</option>
                          <option>Horizontal 16:9 (1920×1080)</option>
                          <option>Quadrado 1:1 (1080×1080)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Onde vai ser publicado</label>
                        <select
                          value={platform}
                          onChange={(e) => setPlatform(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Reels, TikTok e Shorts</option>
                          <option>Anúncio Pago (Meta / TikTok Ads)</option>
                          <option>YouTube (Horizontal)</option>
                          <option>WhatsApp / VSL</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Quadros por segundo</label>
                        <select
                          value={fps}
                          onChange={(e) => setFps(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>24 fps</option>
                          <option>25 fps</option>
                          <option>30 fps</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300 block">Ritmo dos cortes</label>
                        <div className="flex gap-2">
                          {(['1.0s Micro-cuts', 'Dinâmico', 'Calmo'] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setCutPacing(r)}
                              className={`flex-1 py-1.5 rounded-full text-xs font-bold ${
                                cutPacing === r
                                  ? 'bg-gold-600 text-black'
                                  : 'bg-zinc-950 border border-zinc-800 text-zinc-400'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Abertura (gancho dos 3 primeiros segundos)</label>
                      <select
                        value={hookStyle}
                        onChange={(e) => setHookStyle(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        <option>Pergunta direta ao espectador</option>
                        <option>Afirmação contraintuitiva de impacto</option>
                        <option>Prova visual imediata do produto</option>
                        <option>Dado numérico chocante na tela</option>
                      </select>
                    </div>

                    <div className="space-y-2 pt-1">
                      <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={syncSubtitles}
                          onChange={(e) => setSyncSubtitles(e.target.checked)}
                          className="rounded accent-gold-500"
                        />
                        <span>Legendas word-focus karaoke sincronizadas na paleta da marca</span>
                      </label>
                      {activeBrand && (
                        <p className="text-[11px] text-gold-300 font-semibold">
                          ★ {activeBrand.favoriteAudioIds?.length || 0} áudio(s)/SFX favoritos serão sincronizados em 1.0s
                        </p>
                      )}
                      <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={endCard}
                          onChange={(e) => setEndCard(e.target.checked)}
                          className="rounded accent-gold-500"
                        />
                        <span>Terminar com cartela final (logo + chamada)</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Accordion 3: Visual e Movimento */}
              <div className="rounded-2xl bg-[#0a0a0a] border border-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleAccordion('visual')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50"
                >
                  <div className="flex items-center gap-3">
                    <Palette className="w-4 h-4 text-gold-400" />
                    <div>
                      <p className="text-sm font-extrabold text-white">Visual e Movimento</p>
                      <p className="text-[11px] text-zinc-400">Cores, tipografia, transições e imagens</p>
                    </div>
                  </div>
                  {openAccordions.visual ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                </button>
                {openAccordions.visual && (
                  <div className="px-5 pb-5 pt-2 space-y-4 border-t border-zinc-800/70">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Cor principal</label>
                        <input
                          type="text"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          placeholder="Ex: Vermelho Rubi (#C8102E) ou manter original"
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Cor de apoio</label>
                        <input
                          type="text"
                          value={secondaryColor}
                          onChange={(e) => setSecondaryColor(e.target.value)}
                          placeholder="Ex: Preto e creme"
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Fundo das cenas</label>
                        <select
                          value={sceneBg}
                          onChange={(e) => setSceneBg(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Seguir o modelo (alternar claro e escuro)</option>
                          <option>Escuro cinematográfico (Dark Studio)</option>
                          <option>Editorial claro (Creme / Papel)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Tipografia</label>
                        <select
                          value={typography}
                          onChange={(e) => setTypography(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Seguir o modelo</option>
                          <option>Sans-serif pesada + Mono</option>
                          <option>Editorial Serif + Sans limpa</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-zinc-300 block">Intensidade do movimento</label>
                      <div className="flex gap-2">
                        {(['Sutil', 'Média', 'Alta'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setMotionIntensity(lvl)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                              motionIntensity === lvl
                                ? 'bg-gold-600 text-black'
                                : 'bg-zinc-950 border border-zinc-800 text-zinc-400'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-zinc-300 block">Transições preferidas</label>
                      <div className="flex flex-wrap gap-2">
                        {TRANSITION_OPTIONS.map((tr) => {
                          const active = transitions.includes(tr);
                          return (
                            <button
                              key={tr}
                              type="button"
                              onClick={() => toggleTransition(tr)}
                              className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                                active
                                  ? 'bg-gold-600 text-black'
                                  : 'bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {tr}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Tipo de imagem</label>
                        <select
                          value={imageType}
                          onChange={(e) => setImageType(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Foto realista de estúdio</option>
                          <option>Recortes PNG / Colagem editorial</option>
                          <option>UI / Telas do produto em 3D</option>
                          <option>B-roll documental / Archive.org</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Logo / identidade (caminho ou link)</label>
                        <input
                          type="text"
                          value={logoPath}
                          onChange={(e) => setLogoPath(e.target.value)}
                          placeholder="Opcional"
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={searchArchiveOrg}
                        onChange={(e) => setSearchArchiveOrg(e.target.checked)}
                        className="rounded accent-gold-500"
                      />
                      <span>Buscar referências no Archive.org antes de gerar imagens</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Accordion 4: Narração */}
              <div className="rounded-2xl bg-[#0a0a0a] border border-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleAccordion('narration')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50"
                >
                  <div className="flex items-center gap-3">
                    <Mic className="w-4 h-4 text-gold-400" />
                    <div>
                      <p className="text-sm font-extrabold text-white">Narração</p>
                      <p className="text-[11px] text-zinc-400">Voz, velocidade, tom e pronúncia</p>
                    </div>
                  </div>
                  {openAccordions.narration ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                </button>
                {openAccordions.narration && (
                  <div className="px-5 pb-5 pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-800/70">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Voz TTS</label>
                      <input
                        type="text"
                        value={ttsVoice}
                        onChange={(e) => setTtsVoice(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Velocidade</label>
                      <input
                        type="text"
                        value={ttsSpeed}
                        onChange={(e) => setTtsSpeed(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Tom</label>
                      <input
                        type="text"
                        value={ttsTone}
                        onChange={(e) => setTtsTone(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Accordion 5: Trilha e Efeitos Sonoros */}
              <div className="rounded-2xl bg-[#0a0a0a] border border-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleAccordion('audio')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50"
                >
                  <div className="flex items-center gap-3">
                    <Headphones className="w-4 h-4 text-zinc-400" />
                    <div>
                      <p className="text-sm font-extrabold text-white">Trilha e Efeitos Sonoros</p>
                      <p className="text-[11px] text-zinc-400">Música, SFX e mixagem</p>
                    </div>
                  </div>
                  {openAccordions.audio ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                </button>
                {openAccordions.audio && (
                  <div className="px-5 pb-5 pt-2 space-y-3 border-t border-zinc-800/70">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Trilha sonora (BGM)</label>
                      <input
                        type="text"
                        value={bgmStyle}
                        onChange={(e) => setBgmStyle(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Efeitos sonoros (SFX)</label>
                        <input
                          type="text"
                          value={sfxLevel}
                          onChange={(e) => setSfxLevel(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-300">Mixagem / Ducking</label>
                        <input
                          type="text"
                          value={bgmDucking}
                          onChange={(e) => setBgmDucking(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Accordion 6: Entrega e Qualidade */}
              <div className="rounded-2xl bg-[#0a0a0a] border border-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleAccordion('delivery')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-900/50"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-gold-400" />
                    <div>
                      <p className="text-sm font-extrabold text-white">Entrega e Qualidade</p>
                      <p className="text-[11px] text-zinc-400">Motor, revisão e extras</p>
                    </div>
                  </div>
                  {openAccordions.delivery ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                </button>
                {openAccordions.delivery && (
                  <div className="px-5 pb-5 pt-2 space-y-3 border-t border-zinc-800/70">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Motor de renderização</label>
                      <select
                        value={renderEngine}
                        onChange={(e) => setRenderEngine(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        <option>HyperFrames (Apache 2.0)</option>
                        <option>Remotion</option>
                        <option>FFmpeg Nativo</option>
                        <option>Motion Canvas (MIT)</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={visualQa}
                        onChange={(e) => setVisualQa(e.target.checked)}
                        className="rounded accent-gold-500"
                      />
                      <span>Exigir revisão visual quadro a quadro (Contact Sheet QA)</span>
                    </label>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-300">Observações extras / mídias anexas</label>
                      <textarea
                        rows={2}
                        value={extraNotes}
                        onChange={(e) => setExtraNotes(e.target.value)}
                        placeholder="Ex: Regras de marca, assets locais em render-engine/assets/..."
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Painel Orientado ao Brand Kit & Vault (DOP, Anexos, Beats) */}
          <BrandVaultPlanPanel
            uid={user?.uid}
            activeBrand={activeBrand}
            topicTitle={brandOrTopic}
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

        {/* Right Sticky Panel: Estilo Escolhido + Pedido Pronto para Copiar (5 cols) */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          {/* Card Estilo Escolhido */}
          {activeStyle && (
            <div className="p-4 rounded-2xl bg-[#0a0a0a] border border-zinc-800 flex items-center gap-4">
              <div className="w-16 h-28 rounded-xl overflow-hidden bg-black border border-zinc-700 shrink-0">
                {activeStyle.preview_video && (
                  <video
                    key={activeStyle.preview_video}
                    src={activeStyle.preview_video}
                    muted
                    loop
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-gold-400 block">
                  ESTILO ESCOLHIDO
                </span>
                <h3 className="text-sm font-black text-white leading-tight">{activeStyle.name}</h3>
                <p className="text-[11px] text-zinc-400 line-clamp-1">
                  {activeStyle.category} • {activeStyle.video_type}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-300">
                    {mode === 'auto' ? 'Automático' : `${durationSec}s`}
                  </span>
                  {mode === 'manual' && (
                    <>
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-300">
                        {fps}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-300">
                        {cutPacing}
                      </span>
                    </>
                  )}
                  {activeBrand && (
                    <span className="px-2 py-0.5 rounded-md bg-gold-500/20 border border-gold-400/30 text-[10px] font-bold text-gold-300">
                      {activeBrand.name}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Card Pedido Pronto para Copiar */}
          <div className="p-5 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gold-400 block">
                  PEDIDO PRONTO PARA COPIAR
                </span>
                <h3 className="text-sm font-extrabold text-white">
                  Cole este texto no chat do Antigravity
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400">
                {generatedPrompt.length} letras
              </span>
            </div>

            {/* Skill slash-command pills */}
            <div className="flex flex-wrap gap-1.5">
              {SKILL_PILLS.map((pill) => (
                <span
                  key={pill}
                  className="px-2 py-0.5 rounded-md bg-gold-500/15 border border-gold-500/25 text-[10px] font-mono text-gold-300"
                >
                  {pill}
                </span>
              ))}
            </div>

            <textarea
              readOnly
              value={generatedPrompt}
              rows={13}
              className="w-full rounded-xl bg-black/70 border border-zinc-800 p-3.5 text-[11px] font-mono text-zinc-200 leading-relaxed focus:outline-none resize-y"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-gold-600/25"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copiado!' : 'Copiar'}</span>
              </button>

              <button
                type="button"
                disabled={savingDb}
                onClick={handleSaveToDb}
                className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 text-gold-300 text-xs font-black flex items-center justify-center gap-1.5"
              >
                {savingDb ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : savedDb ? (
                  <Check className="w-3.5 h-3.5 text-gold-400" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{savedDb ? 'Salvo!' : 'Salvar'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPackage}
                className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-gold-300 text-xs font-black flex items-center justify-center gap-1.5"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Pacote</span>
              </button>
            </div>

            {/* Ações Principais: Salvar Planejamento & Executar Trabalho */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={savingPlan}
                onClick={handleSavePlanning}
                className="py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-gold-500/40 text-gold-300 text-xs font-black flex items-center justify-center gap-2 transition-colors"
              >
                {savingPlan ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : savedPlan ? (
                  <CheckCircle2 className="w-4 h-4 text-gold-400" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{savedPlan ? 'Planejamento Salvo!' : 'Salvar Planejamento'}</span>
              </button>

              <button
                type="button"
                disabled={executingJob}
                onClick={handleExecuteJob}
                className="py-3 px-4 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-gold-600/25 transition-all"
              >
                {executingJob ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>{executingJob ? 'Iniciando...' : 'Executar Trabalho'}</span>
              </button>
            </div>

            {(planBeats.length > 0 || planAssets.length > 0) && (
              <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2 text-xs">
                {planBeats.length > 0 && (
                  <div className="flex items-center gap-2 text-gold-300 font-semibold">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Roteiro decupado: {planBeats.length} cenas carregadas</span>
                  </div>
                )}
                {planAssets.length > 0 && (
                  <div className="flex items-center gap-2 text-gold-300 font-semibold">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Anexos vinculados: {planAssets.length} arquivo(s) no manifest</span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={savingPreset || !selectedBrandId}
              onClick={handleSaveBrandPreset}
              title={
                selectedBrandId
                  ? `Salvar predefinições em brands/${selectedBrandId}/preset.json`
                  : 'Selecione uma marca no topo para salvar a predefinição'
              }
              className={`w-full py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 transition-colors ${
                selectedBrandId
                  ? 'bg-[#0a0a0a] hover:bg-zinc-900 border-gold-500/40 text-gold-300'
                  : 'bg-zinc-900/50 border-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              {savingPreset ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : savedPreset ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-gold-400" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {savedPreset
                  ? `Predefinição salva em brands/${selectedBrandId}/preset.json!`
                  : selectedBrandId
                    ? `Salvar Predefinição da Marca (${activeBrand?.name || selectedBrandId})`
                    : 'Selecione uma marca para salvar predefinições'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
