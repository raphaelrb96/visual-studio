'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Info,
  KeyRound,
  Layers,
  Loader2,
  Radio,
  Save,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  AiFunctionCategory,
  AiFunctionCategoryMeta,
  CuratedAiModelSpec,
  GlobalAdminSettings,
  GlobalInfraEndpointsConfig,
  InfraPresetId,
} from '@/types/platform-ai-config';

type SettingsTab = 'routing' | 'infra' | 'catalog' | 'economy';

interface EndpointProbeResult {
  testing?: boolean;
  ok?: boolean;
  latencyMs?: number;
  service?: string;
  installedModels?: string[];
  cpuTempC?: number | null;
  ram?: { totalGb?: number; freeGb?: number; usedGb?: number } | null;
  detail?: string;
  error?: string;
}

const RUNTIME_STATUS_BADGE: Record<
  CuratedAiModelSpec['runtimeStatus'],
  { label: string; cls: string }
> = {
  ready_now: {
    label: 'Pronto agora',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  ready_on_ubuntu: {
    label: 'Dell Ubuntu 16GB',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  worker_setup_required: {
    label: 'Requer Worker GPU',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  api_key_required: {
    label: 'Requer API Key',
    cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
};

export default function AdminGlobalSettingsPage() {
  const [settings, setSettings] = useState<GlobalAdminSettings | null>(null);
  const [envFallbacks, setEnvFallbacks] = useState<GlobalInfraEndpointsConfig | null>(null);
  const [categories, setCategories] = useState<AiFunctionCategoryMeta[]>([]);
  const [catalog, setCatalog] = useState<CuratedAiModelSpec[]>([]);
  const [activeTab, setActiveTab] = useState<SettingsTab>('routing');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Filtros do catálogo completo
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCatFilter, setCatalogCatFilter] = useState<'all' | AiFunctionCategory>('all');
  const [catalogHostFilter, setCatalogHostFilter] = useState<'all' | 'ubuntu_selfhosted' | 'cloud_run_gpu'>('all');

  // Probes ao vivo de endpoints
  const [probes, setProbes] = useState<Record<string, EndpointProbeResult>>({});

  useEffect(() => {
    fetch('/api/admin/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.settings) setSettings(json.settings);
        if (json?.envFallbacks) setEnvFallbacks(json.envFallbacks);
        if (Array.isArray(json?.categories)) setCategories(json.categories);
        if (Array.isArray(json?.catalog)) setCatalog(json.catalog);
      })
      .finally(() => setLoading(false));
  }, []);

  const modelsByCategory = useMemo(() => {
    const map = {} as Record<AiFunctionCategory, CuratedAiModelSpec[]>;
    for (const c of categories) map[c.id] = [];
    for (const m of catalog) {
      if (!map[m.category]) map[m.category] = [];
      map[m.category].push(m);
    }
    return map;
  }, [categories, catalog]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalog.filter((m) => {
      if (catalogCatFilter !== 'all' && m.category !== catalogCatFilter) return false;
      if (catalogHostFilter !== 'all' && m.hostTarget !== catalogHostFilter) return false;
      if (!q) return true;
      return (
        m.id.toLowerCase().includes(q) ||
        m.displayName.toLowerCase().includes(q) ||
        m.recommendedFor.toLowerCase().includes(q) ||
        m.license.toLowerCase().includes(q)
      );
    });
  }, [catalog, catalogSearch, catalogCatFilter, catalogHostFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSavedMsg(false);
    setSaveError(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.settings) {
        setSettings(json.settings);
        setSavedMsg(true);
      } else {
        setSaveError(json?.error || `Erro HTTP ${res.status}`);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Falha ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  const applyInfraPreset = (preset: InfraPresetId) => {
    if (!settings) return;
    if (preset === 'ubuntu_selfhosted') {
      setSettings({
        ...settings,
        infraEndpoints: {
          ...settings.infraEndpoints,
          activePreset: 'ubuntu_selfhosted',
        },
        aiRouting: {
          ...settings.aiRouting,
          text: { defaultModelId: 'qwen3:8b', fallbackModelId: 'gemma4:12b' },
          code: { defaultModelId: 'qwen2.5-coder:7b', fallbackModelId: 'qwen3:8b-code' },
          transcription: {
            defaultModelId: 'faster-whisper-large-v3-turbo',
            fallbackModelId: 'whisper-cpp-medium',
          },
          live_realtime: {
            defaultModelId: 'local-live-gemma4',
            fallbackModelId: 'local-live-qwen3',
          },
          tts: { defaultModelId: 'kokoro-82m', fallbackModelId: 'edge-tts' },
        },
      });
    } else if (preset === 'cloud_run_gpu') {
      setSettings({
        ...settings,
        infraEndpoints: {
          ...settings.infraEndpoints,
          activePreset: 'cloud_run_gpu',
          ossLlmBaseUrl: envFallbacks?.ossLlmBaseUrl || settings.infraEndpoints.ossLlmBaseUrl,
          mediaWorkerUrl: envFallbacks?.mediaWorkerUrl || settings.infraEndpoints.mediaWorkerUrl,
          renderWorkerUrl: envFallbacks?.renderWorkerUrl || settings.infraEndpoints.renderWorkerUrl,
        },
        aiRouting: {
          ...settings.aiRouting,
          text: { defaultModelId: 'qwen2.5-7b-instruct', fallbackModelId: 'qwen3:8b' },
          image: { defaultModelId: 'dreamshaper-xl-v2-turbo', fallbackModelId: 'sdxl-turbo' },
          video: { defaultModelId: 'wan-2.1-1.3b', fallbackModelId: 'wan-2.2-5b' },
          lipsync: { defaultModelId: 'latentsync-1.6', fallbackModelId: 'musetalk-1.5' },
          faceswap: { defaultModelId: 'facefusion-3', fallbackModelId: 'inswapper-128-gfpgan' },
          tts: { defaultModelId: 'edge-tts', fallbackModelId: 'xtts-v2' },
        },
      });
    } else if (preset === 'hybrid_ubuntu_gpu') {
      setSettings({
        ...settings,
        infraEndpoints: {
          ...settings.infraEndpoints,
          activePreset: 'hybrid_ubuntu_gpu',
          mediaWorkerUrl: envFallbacks?.mediaWorkerUrl || settings.infraEndpoints.mediaWorkerUrl,
        },
        aiRouting: {
          ...settings.aiRouting,
          text: { defaultModelId: 'qwen3:8b', fallbackModelId: 'qwen2.5-7b-instruct' },
          code: { defaultModelId: 'qwen2.5-coder:7b', fallbackModelId: 'qwen3:8b-code' },
          image: { defaultModelId: 'dreamshaper-xl-v2-turbo', fallbackModelId: 'sdxl-turbo' },
          video: { defaultModelId: 'wan-2.1-1.3b', fallbackModelId: 'wan-2.2-5b' },
          transcription: {
            defaultModelId: 'faster-whisper-large-v3-turbo',
            fallbackModelId: 'whisper-cpp-medium',
          },
          tts: { defaultModelId: 'edge-tts', fallbackModelId: 'kokoro-82m' },
        },
      });
    }
  };

  const testEndpoint = async (key: string, url: string, kind: 'llm' | 'media' | 'render' | 'audio') => {
    setProbes((p) => ({ ...p, [key]: { testing: true } }));
    try {
      const res = await fetch('/api/admin/settings/test-endpoint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, kind }),
      });
      const json = (await res.json()) as EndpointProbeResult;
      setProbes((p) => ({ ...p, [key]: { ...json, testing: false } }));
    } catch (err) {
      setProbes((p) => ({
        ...p,
        [key]: {
          testing: false,
          ok: false,
          error: err instanceof Error ? err.message : 'Erro de rede',
        },
      }));
    }
  };

  const toggleModelEnabled = (modelId: string) => {
    if (!settings) return;
    const set = new Set(settings.disabledModelIds || []);
    if (set.has(modelId)) set.delete(modelId);
    else set.add(modelId);
    setSettings({ ...settings, disabledModelIds: Array.from(set) });
  };

  if (loading || !settings) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-zinc-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
        Carregando Central Global de Variáveis &amp; Motores de IA...
      </div>
    );
  }

  const ubuntuReadyCount = catalog.filter((m) => m.hostTarget === 'ubuntu_selfhosted').length;
  const disabledCount = (settings.disabledModelIds || []).length;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-6xl">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-gold-400" />
            Central Global de Variáveis &amp; Motores de IA
          </h1>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
            Fonte Única da Verdade em <code className="text-gold-400">platform_config/global_settings</code>{' '}
            (cache de 15s + invalidação instantânea no runtime e auditoria no Data Ledger). Todos os{' '}
            <strong className="text-emerald-300">{catalog.length} modelos</strong> da matriz principal são{' '}
            <strong>Open-Source / Zero API Key</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/integrations"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-gold-500/40 text-zinc-200 text-xs font-semibold"
          >
            <KeyRound className="w-3.5 h-3.5 text-gold-400" />
            Cofre de Segredos
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black text-xs font-black shadow-lg shadow-gold-600/20 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar &amp; Aplicar Agora
          </button>
        </div>
      </div>

      {/* KPIs Rápidos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-zinc-800/90 bg-[#111111]/80 p-3.5">
          <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">Funções Cobertas</p>
          <p className="text-lg font-black text-white mt-0.5">{categories.length} funções</p>
          <p className="text-[11px] text-emerald-400">5 modelos open-source cada</p>
        </div>
        <div className="rounded-2xl border border-zinc-800/90 bg-[#111111]/80 p-3.5">
          <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">Prontos no Dell 16 GB</p>
          <p className="text-lg font-black text-sky-300 mt-0.5">{ubuntuReadyCount} modelos</p>
          <p className="text-[11px] text-zinc-400">Custo R$ 0 · Zero API Key</p>
        </div>
        <div className="rounded-2xl border border-zinc-800/90 bg-[#111111]/80 p-3.5">
          <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">Preset de Infra Ativo</p>
          <p className="text-sm font-black text-gold-300 mt-1 truncate">
            {settings.infraEndpoints.activePreset === 'ubuntu_selfhosted'
              ? 'Dell Ubuntu Local (R$ 0)'
              : settings.infraEndpoints.activePreset === 'hybrid_ubuntu_gpu'
                ? 'Híbrido (Dell + GPU L4)'
                : settings.infraEndpoints.activePreset === 'cloud_run_gpu'
                  ? 'Google Cloud Run (L4)'
                  : 'Personalizado'}
          </p>
          <p className="text-[11px] text-zinc-400 truncate">
            LLM: {settings.aiRouting.text.defaultModelId}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800/90 bg-[#111111]/80 p-3.5">
          <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">Modelos Ativos na UI</p>
          <p className="text-lg font-black text-white mt-0.5">
            {catalog.length - disabledCount} / {catalog.length}
          </p>
          <p className="text-[11px] text-zinc-400">Sem modelos descontinuados</p>
        </div>
      </div>

      {/* Feedback de Salvamento */}
      {savedMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          Configurações globais salvas na nuvem e cache de roteamento invalidado instantaneamente!
        </div>
      )}
      {saveError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300 flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          {saveError}
        </div>
      )}

      {/* Abas de Navegação */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
        {(
          [
            { id: 'routing', label: 'Motores de IA (9 Funções)', icon: Cpu },
            { id: 'infra', label: 'Servidores & Endpoints', icon: Server },
            { id: 'catalog', label: `Catálogo (${catalog.length} Open-Source)`, icon: Layers },
            { id: 'economy', label: 'Economia, Voz & Limites', icon: Wallet },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                active
                  ? 'bg-gold-500/15 text-gold-300 border-gold-500/40'
                  : 'bg-zinc-950/70 text-zinc-400 border-zinc-800 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ====================================================================
          ABA 1: MATRIZ DE MOTORES DE IA (9 FUNÇÕES × 5 MODELOS OPEN-SOURCE)
         ==================================================================== */}
      {activeTab === 'routing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {categories.map((cat) => {
            const catModels = modelsByCategory[cat.id] || [];
            const route = settings.aiRouting[cat.id];
            const selectedSpec = catModels.find((m) => m.id === route?.defaultModelId);
            const badge = selectedSpec ? RUNTIME_STATUS_BADGE[selectedSpec.runtimeStatus] : null;

            return (
              <div
                key={cat.id}
                className="glass-panel rounded-2xl p-5 border border-zinc-800/90 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-black text-white">{cat.label}</h2>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{cat.description}</p>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                      {catModels.length} Open · $0 Key
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="block space-y-1">
                      <span className="text-zinc-400 font-semibold">Modelo Padrão</span>
                      <select
                        value={route?.defaultModelId || ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            aiRouting: {
                              ...settings.aiRouting,
                              [cat.id]: { ...route, defaultModelId: e.target.value },
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 text-xs"
                      >
                        {catModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.displayName}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-zinc-400 font-semibold">Fallback Automático</span>
                      <select
                        value={route?.fallbackModelId || ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            aiRouting: {
                              ...settings.aiRouting,
                              [cat.id]: { ...route, fallbackModelId: e.target.value },
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 text-xs"
                      >
                        {catModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.displayName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {selectedSpec && (
                    <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-3 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {badge && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        )}
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800">
                          {selectedSpec.license}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800">
                          RAM ≥ {selectedSpec.minRamGb}GB
                          {selectedSpec.minVramGb > 0 ? ` · VRAM ≥ ${selectedSpec.minVramGb}GB` : ' · CPU OK'}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gold-500/10 text-gold-300 border border-gold-500/20">
                          {selectedSpec.costLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-300 leading-relaxed">
                        {selectedSpec.recommendedFor}
                      </p>
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-zinc-500 flex items-start gap-1.5 pt-2 border-t border-zinc-800/60">
                  <Info className="w-3.5 h-3.5 text-gold-400/80 shrink-0 mt-0.5" />
                  <span>{cat.learningNote}</span>
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* ====================================================================
          ABA 2: INFRAESTRUTURA, PRESETS DE 1 CLIQUE & TESTE DE ENDPOINTS
         ==================================================================== */}
      {activeTab === 'infra' && (
        <div className="space-y-4">
          <div className="glass-panel rounded-2xl p-5 border border-zinc-800 space-y-3">
            <div>
              <h2 className="text-sm font-bold text-gold-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> Presets Rápidos de Infraestrutura (Switch 1-Clique)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Escolha um perfil para pré-configurar os modelos padrão sem reiniciar o servidor. Em seguida ajuste as URLs abaixo e clique em <strong>Salvar &amp; Aplicar Agora</strong>.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  id: 'ubuntu_selfhosted' as const,
                  title: 'Dell Ubuntu Local (R$ 0)',
                  desc: 'Qwen 3 8B + Coder 7B + Faster-Whisper + Kokoro no seu Dell 16 GB via Cloudflare Tunnel.',
                },
                {
                  id: 'hybrid_ubuntu_gpu' as const,
                  title: 'Híbrido (Dell LLM + GPU Mídia)',
                  desc: 'Texto/Código/Transcrição grátis no Dell 16 GB + Imagem/Vídeo/LipSync sob demanda na L4.',
                },
                {
                  id: 'cloud_run_gpu' as const,
                  title: 'Google Cloud Run (GPU L4)',
                  desc: 'Restaura endpoints do .env para ai-llm-worker + ai-media-worker + render-worker.',
                },
              ].map((p) => {
                const active = settings.infraEndpoints.activePreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyInfraPreset(p.id)}
                    className={`text-left rounded-xl p-3.5 border transition-all ${
                      active
                        ? 'bg-gold-500/15 border-gold-500/50 text-white'
                        : 'bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <p className="text-xs font-black flex items-center justify-between">
                      {p.title}
                      {active && <CheckCircle2 className="w-4 h-4 text-gold-400" />}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-1">{p.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-zinc-800 space-y-4">
            <h2 className="text-sm font-bold text-gold-300 flex items-center gap-2">
              <Globe className="w-4 h-4" /> Endpoints Dinâmicos de Workers (Sobrepõem `.env.local` sem Restart)
            </h2>

            {(
              [
                {
                  key: 'ossLlmBaseUrl' as const,
                  label: 'Motor LLM OpenAI-Compatível (OSS_LLM_BASE_URL)',
                  placeholder: 'https://sua-url.trycloudflare.com/v1',
                  hint: 'Para o Dell Ubuntu via Cloudflare Tunnel, adicione /v1 no final.',
                  kind: 'llm' as const,
                },
                {
                  key: 'mediaWorkerUrl' as const,
                  label: 'Worker de Mídia GPU (AI_MEDIA_WORKER_URL — Imagem, Vídeo, LipSync, FaceSwap, XTTS)',
                  placeholder: 'https://ai-media-worker-xxxx.us-central1.run.app',
                  hint: 'Deixe no Cloud Run L4 (scale-to-zero) ou aponte para sua futura GPU dedicada.',
                  kind: 'media' as const,
                },
                {
                  key: 'renderWorkerUrl' as const,
                  label: 'Worker de Renderização MP4 (RENDER_WORKER_URL — Playwright + FFmpeg -14 LUFS)',
                  placeholder: 'https://render-worker-xxxx.us-central1.run.app',
                  hint: 'Também pode apontar para https://sua-url-dell/render quando subir o render local.',
                  kind: 'render' as const,
                },
                {
                  key: 'localAudioWorkerUrl' as const,
                  label: 'Worker Local de Áudio / Transcrição / Live (Opcional)',
                  placeholder: 'https://audio.seudominio.com',
                  hint: 'Endpoint opcional para Faster-Whisper, Kokoro TTS e pipeline Live local.',
                  kind: 'audio' as const,
                },
              ] as const
            ).map((field) => {
              const value = settings.infraEndpoints[field.key] || '';
              const fallback = envFallbacks?.[field.key] || '';
              const probe = probes[field.key];
              return (
                <div key={field.key} className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-zinc-200">{field.label}</label>
                    <button
                      type="button"
                      disabled={!value || probe?.testing}
                      onClick={() => testEndpoint(field.key, value, field.kind)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-gold-500/40 text-[11px] font-semibold text-zinc-200 disabled:opacity-40"
                    >
                      {probe?.testing ? (
                        <Loader2 className="w-3 h-3 animate-spin text-gold-400" />
                      ) : (
                        <Radio className="w-3 h-3 text-emerald-400" />
                      )}
                      Testar Conexão
                    </button>
                  </div>
                  <input
                    value={value}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        infraEndpoints: {
                          ...settings.infraEndpoints,
                          activePreset: 'custom',
                          [field.key]: e.target.value,
                        },
                      })
                    }
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 font-mono text-xs"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                    <span>{field.hint}</span>
                    {fallback && (
                      <span className="font-mono text-[10px] text-zinc-500 truncate max-w-md">
                        Fallback .env: {fallback}
                      </span>
                    )}
                  </div>
                  {probe && !probe.testing && (
                    <div
                      className={`rounded-lg px-3 py-2 text-[11px] border ${
                        probe.ok
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-red-500/10 border-red-500/30 text-red-300'
                      }`}
                    >
                      {probe.ok ? (
                        <div className="space-y-1">
                          <p className="font-bold">
                            Online ({probe.latencyMs}ms) · {String(probe.service || '200 OK')}
                            {probe.ram?.freeGb ? ` · RAM livre: ${probe.ram.freeGb}/${probe.ram.totalGb} GB` : ''}
                            {typeof probe.cpuTempC === 'number' ? ` · CPU ${probe.cpuTempC}°C` : ''}
                          </p>
                          {Array.isArray(probe.installedModels) && probe.installedModels.length > 0 && (
                            <p className="font-mono text-[10px] text-emerald-200/90">
                              Modelos detectados: {probe.installedModels.join(', ')}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p>{probe.error || probe.detail || 'Endpoint inacessível.'}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
              <label className="block space-y-1">
                <span className="text-zinc-400">URL Interna do App (`STUDIO_APP_URL`)</span>
                <input
                  value={settings.infraEndpoints.studioAppUrl}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      studioAppUrl: e.target.value,
                      infraEndpoints: {
                        ...settings.infraEndpoints,
                        studioAppUrl: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100 font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-400">Timeout de Renderização (segundos)</span>
                <input
                  type="number"
                  value={settings.renderTimeoutSec}
                  onChange={(e) =>
                    setSettings({ ...settings, renderTimeoutSec: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 text-xs text-zinc-400 flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong>Regra de Segurança:</strong> segredos (<code>WORKER_SHARED_SECRET</code>, chaves BYOK) nunca ficam em texto puro em <code>global_settings</code> — são gerenciados criptografados no{' '}
              <Link href="/admin/integrations" className="text-gold-400 underline">
                Cofre de Integrações (AES-256-GCM)
              </Link>
              .
            </span>
          </div>
        </div>
      )}

      {/* ====================================================================
          ABA 3: CATÁLOGO COMPLETO (45 MODELOS OPEN-SOURCE · ATIVAR/DESATIVAR)
         ==================================================================== */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Buscar por modelo, licença ou uso (ex: qwen3, gemma4, whisper, rgba)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-xs text-zinc-100"
              />
            </div>
            <select
              value={catalogCatFilter}
              onChange={(e) => setCatalogCatFilter(e.target.value as 'all' | AiFunctionCategory)}
              className="px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-xs text-zinc-200"
            >
              <option value="all">Todas as 9 funções ({catalog.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortLabel} ({(modelsByCategory[c.id] || []).length})
                </option>
              ))}
            </select>
            <select
              value={catalogHostFilter}
              onChange={(e) =>
                setCatalogHostFilter(
                  e.target.value as 'all' | 'ubuntu_selfhosted' | 'cloud_run_gpu'
                )
              }
              className="px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-xs text-zinc-200"
            >
              <option value="all">Todos os hardwares</option>
              <option value="ubuntu_selfhosted">Dell Ubuntu 16 GB (CPU · R$ 0)</option>
              <option value="cloud_run_gpu">GPU Dedicada / Cloud Run L4</option>
            </select>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#0d0d10] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="py-3 px-3.5">Ativo</th>
                  <th className="py-3 px-3.5">Função</th>
                  <th className="py-3 px-3.5">Modelo &amp; Descrição</th>
                  <th className="py-3 px-3.5">Licença / API Key</th>
                  <th className="py-3 px-3.5">Hardware Mínimo</th>
                  <th className="py-3 px-3.5">Prontidão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {filteredCatalog.map((m) => {
                  const isDisabled = (settings.disabledModelIds || []).includes(m.id);
                  const badge = RUNTIME_STATUS_BADGE[m.runtimeStatus];
                  const catMeta = categories.find((c) => c.id === m.category);
                  return (
                    <tr key={`${m.category}:${m.id}`} className={isDisabled ? 'opacity-45' : ''}>
                      <td className="py-3 px-3.5">
                        <input
                          type="checkbox"
                          checked={!isDisabled}
                          onChange={() => toggleModelEnabled(m.id)}
                          className="accent-gold-500 w-4 h-4 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-gold-300 whitespace-nowrap">
                        {catMeta?.shortLabel || m.category}
                      </td>
                      <td className="py-3 px-3.5 max-w-md">
                        <p className="font-bold text-white">
                          {m.displayName}{' '}
                          <code className="text-[10px] text-zinc-400 font-normal">({m.id})</code>
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{m.recommendedFor}</p>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className="font-mono text-[11px] text-zinc-300">{m.license}</span>
                        <span className="block text-[10px] text-emerald-400 font-semibold">
                          {m.requiresApiKey ? 'Requer API Key' : 'Zero API Key'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap font-mono text-[11px] text-zinc-300">
                        <span className="inline-flex items-center gap-1">
                          <HardDrive className="w-3 h-3 text-zinc-500" />
                          RAM ≥ {m.minRamGb}G
                        </span>
                        <span className="block text-[10px] text-zinc-500">
                          {m.minVramGb > 0 ? `GPU ≥ ${m.minVramGb}GB VRAM` : 'Roda em CPU'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ====================================================================
          ABA 4: ECONOMIA, VOZ & LIMITES (PRESERVADOS + BYOK OPCIONAL)
         ==================================================================== */}
      {activeTab === 'economy' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-gold-300">Economia &amp; Câmbio (IA / Financeiro)</h2>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Cotação USD → BRL</span>
              <input
                type="number"
                step="0.01"
                value={settings.usdToBrlRate}
                onChange={(e) => setSettings({ ...settings, usdToBrlRate: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Margem de Variação Cambial (ex: 0.30 = ±30%)</span>
              <input
                type="number"
                step="0.05"
                value={settings.brlVarianceMargin}
                onChange={(e) =>
                  setSettings({ ...settings, brlVarianceMargin: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
              />
            </label>
          </div>

          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-gold-300">Onboarding &amp; Limites</h2>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Créditos Iniciais de Novo Usuário</span>
              <input
                type="number"
                value={settings.defaultSignupCredits}
                onChange={(e) =>
                  setSettings({ ...settings, defaultSignupCredits: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Máx. de Marcas (Plano Free)</span>
              <input
                type="number"
                value={settings.maxBrandsPerFreeUser}
                onChange={(e) =>
                  setSettings({ ...settings, maxBrandsPerFreeUser: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
              />
            </label>
          </div>

          <div className="glass-panel rounded-2xl p-5 space-y-4 md:col-span-2">
            <h2 className="text-sm font-bold text-gold-300">Voz Padrão &amp; Perfil BYOK Opcional</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">Voz Neural PT-BR Padrão (Edge TTS)</span>
                <select
                  value={settings.defaultTtsVoice}
                  onChange={(e) => setSettings({ ...settings, defaultTtsVoice: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                >
                  <option value="pt-BR-AntonioNeural">pt-BR-AntonioNeural</option>
                  <option value="pt-BR-FranciscaNeural">pt-BR-FranciscaNeural</option>
                  <option value="pt-BR-ThalitaMultilingualNeural">pt-BR-ThalitaMultilingualNeural</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-zinc-400">
                  Modelo Gemini Padrão (Apenas se usar perfil BYOK com API Key)
                </span>
                <select
                  value={settings.defaultGeminiModel}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultGeminiModel: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-zinc-100"
                >
                  <option value="gemma-4-26b-a4b-it">gemma-4-26b-a4b-it (BYOK · MoE)</option>
                  <option value="gemma-4-31b-it">gemma-4-31b-it (BYOK · Denso 31B)</option>
                  <option value="gemini-helium">gemini-helium (BYOK · ~530 t/s)</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (BYOK · Econômico)</option>
                  <option value="gemini-4-neon">gemini-4-neon (BYOK · Fronteira)</option>
                </select>
              </label>
            </div>
            <div className="pt-2 flex items-center justify-between text-[11px] text-zinc-500 border-t border-zinc-800/70">
              <span className="inline-flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-gold-400" />
                Para editar tarifas em USD por token, acesse também o catálogo de preços.
              </span>
              <Link
                href="/admin/ia/modelos"
                className="inline-flex items-center gap-1 text-gold-400 font-semibold hover:underline"
              >
                <Sliders className="w-3.5 h-3.5" />
                Ir para Modelos &amp; Preços
              </Link>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
