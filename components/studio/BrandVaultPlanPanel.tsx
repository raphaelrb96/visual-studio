'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Paperclip,
  Target,
  Layers,
  Plus,
  Trash2,
  AlertTriangle,
  Check,
  Calendar,
  FileVideo,
} from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import { db, storage } from '@/app/lib/firebase';
import type { UserBrandKit } from '@/lib/brands-db';
import type { EffectStrategy, PlanBeat, PlanStrategy } from '@/lib/planning-db';
import type { JobManifestAsset } from '@/types/job-queue';
import Select from '@/components/ui/Select';
import SceneEffectOptionsCard from '@/components/studio/SceneEffectOptionsCard';

interface VaultAssetItem {
  id: string;
  filename: string;
  relative_path: string;
  storage_path: string;
  url?: string;
  category?: string;
}

interface BrandVaultPlanPanelProps {
  uid?: string;
  activeBrand: UserBrandKit | null;
  topicTitle: string;
  strategy: PlanStrategy;
  onStrategyChange: (next: PlanStrategy) => void;
  scheduledFor: string;
  onScheduledForChange: (val: string) => void;
  outputFilename: string;
  onOutputFilenameChange: (val: string) => void;
  manifestAssets: JobManifestAsset[];
  onManifestAssetsChange: (next: JobManifestAsset[]) => void;
  beats: PlanBeat[];
  onBeatsChange: (next: PlanBeat[]) => void;
  sceneDurationSec?: number;
}

const PILLARS = [
  { id: 'fintech_open_wallet', label: 'Fintech (Open Wallet/Split)' },
  { id: 'logistica', label: 'Logística' },
  { id: 'growth_ia', label: 'Growth (Torres de IA)' },
  { id: 'educacao_merito', label: 'Educação & Mérito' },
];

const PERSONAS = [
  'Revendedor Iniciante',
  'Revendedor Profissional',
  'Lojista',
];

const FUNNEL_STAGES = ['Topo', 'Meio', 'Fundo'];

const VISUAL_ARCHETYPE_OPTIONS = [
  { value: '', label: 'Automático (Multi-Layout)' },
  { value: 'hook_punch', label: 'Hook Impacto (Abertura)' },
  { value: 'progressive_checklist', label: 'Checklist Progressivo' },
  { value: 'growth_chart_confetti', label: 'Gráfico + Confetes' },
  { value: 'sticker_cutout_hero', label: 'Figurinha 3D Transparente' },
  { value: 'spatial_3d_device', label: 'Smartphone / Card 3D' },
  { value: 'metric_ring_burst', label: 'Anel de Métrica SVG' },
  { value: 'comparison_split', label: 'Comparação Dividida' },
  { value: 'live_notification_stack', label: 'Pilha de Notificações' },
  { value: 'chat_bubble_dialogue', label: 'Conversa Chat / DM' },
  { value: 'map_route_pin', label: 'Mapa + Rota Animada' },
  { value: 'search_bar_typing', label: 'Barra de Busca + Chips' },
  { value: 'bento_grid_reveal', label: 'Grade Bento 2x2' },
  { value: 'phone_fan_carousel', label: 'Leque 3D de Cards' },
  { value: 'orbit_ecosystem', label: 'Órbita / Ecossistema' },
  { value: 'timeline_roadmap', label: 'Linha do Tempo' },
  { value: 'countdown_urgency', label: 'Contador / Urgência' },
  { value: 'custom_html_block', label: 'HTML / CSS Customizado' },
];

const ARCHETYPES_WITH_ITEMS = new Set([
  'progressive_checklist',
  'live_notification_stack',
  'chat_bubble_dialogue',
  'search_bar_typing',
  'bento_grid_reveal',
  'phone_fan_carousel',
  'orbit_ecosystem',
  'timeline_roadmap',
]);

const ARCHETYPES_WITH_METRIC = new Set([
  'growth_chart_confetti',
  'metric_ring_burst',
  'countdown_urgency',
]);

const ARCHETYPES_WITH_COMPARE = new Set(['comparison_split', 'map_route_pin']);

function isHttpUrl(u?: string): boolean {
  return Boolean(u && /^https?:\/\//i.test(u));
}

function buildVaultFilename(
  scheduledFor: string,
  pillar: string | undefined,
  topic: string
): string {
  const datePart = (scheduledFor || new Date().toISOString()).slice(0, 10);
  const pillarPart = (pillar || 'GERAL').toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const topicPart =
    (topic || 'Video')
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28) || 'Video';
  return `${datePart}_IG_REELS_${pillarPart}_${topicPart}_v01.mp4`;
}

export default function BrandVaultPlanPanel({
  uid,
  activeBrand,
  topicTitle,
  strategy,
  onStrategyChange,
  scheduledFor,
  onScheduledForChange,
  outputFilename,
  onOutputFilenameChange,
  manifestAssets,
  onManifestAssetsChange,
  beats,
  onBeatsChange,
  sceneDurationSec = 5,
}: BrandVaultPlanPanelProps) {
  const [vaultAssets, setVaultAssets] = useState<VaultAssetItem[]>([]);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const essentialIdsSet = useMemo(() => {
    const ess = activeBrand?.essentialAssets || [];
    return new Set(ess.flatMap((f) => [f.id, f.filename, f.relative_path].filter(Boolean) as string[]));
  }, [activeBrand?.essentialAssets]);

  const favoriteIdsSet = useMemo(() => {
    const favs = activeBrand?.favoriteAssets || [];
    return new Set(favs.flatMap((f) => [f.id, f.filename].filter(Boolean)));
  }, [activeBrand?.favoriteAssets]);

  const sortedVaultAssets = useMemo(() => {
    const withFlag = vaultAssets.map((item) => ({
      ...item,
      isEssential:
        essentialIdsSet.has(item.id) ||
        essentialIdsSet.has(item.filename) ||
        (item.relative_path ? essentialIdsSet.has(item.relative_path) : false),
      isFavorite: favoriteIdsSet.has(item.id) || favoriteIdsSet.has(item.filename),
    }));
    withFlag.sort((a, b) => {
      if (a.isEssential !== b.isEssential) return Number(b.isEssential) - Number(a.isEssential);
      return Number(b.isFavorite) - Number(a.isFavorite);
    });
    return onlyFavorites ? withFlag.filter((item) => item.isFavorite || item.isEssential) : withFlag;
  }, [vaultAssets, favoriteIdsSet, essentialIdsSet, onlyFavorites]);

  const minSceneSec = useMemo(() => {
    const vp = activeBrand?.videoPrefs as Record<string, unknown> | undefined;
    return typeof vp?.min_scene_duration_sec === 'number'
      ? vp.min_scene_duration_sec
      : 4.2;
  }, [activeBrand]);

  useEffect(() => {
    if (!uid || !activeBrand?.id) {
      setVaultAssets([]);
      return;
    }

    const colRef = collection(db, 'users', uid, 'brands', activeBrand.id, 'assets');
    const unsub = onSnapshot(
      colRef,
      (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            filename: String(data.filename || d.id),
            relative_path: String(data.relative_path || ''),
            storage_path: String(data.storage_path || ''),
            url: data.url ? String(data.url) : undefined,
            category: data.category ? String(data.category) : undefined,
          };
        });
        setVaultAssets(list);
      },
      () => setVaultAssets([])
    );

    return () => unsub();
  }, [uid, activeBrand?.id]);

  // Auto-injeta todos os ativos Essenciais da Marca como obrigatórios no planejamento
  useEffect(() => {
    const essList = activeBrand?.essentialAssets || [];
    if (!activeBrand?.id || essList.length === 0) return;

    const existingLocals = new Set(manifestAssets.map((a) => a.localPath));
    const missing: JobManifestAsset[] = [];

    for (const ess of essList) {
      const localPath = ess.relative_path || `brands/${activeBrand.id}/assets/${ess.filename}`;
      if (!existingLocals.has(localPath)) {
        existingLocals.add(localPath);
        missing.push({
          name: ess.filename,
          storageUrl: ess.url || ess.storage_path || '',
          localPath,
          required: true,
        });
      }
    }

    if (missing.length > 0) {
      onManifestAssetsChange([...missing, ...manifestAssets]);
    }
  }, [activeBrand?.id, activeBrand?.essentialAssets, manifestAssets, onManifestAssetsChange]);

  // Auto-gera nome padrão do Vault quando ainda não foi editado manualmente
  useEffect(() => {
    if (!outputFilename) {
      onOutputFilenameChange(
        buildVaultFilename(scheduledFor, strategy.pillar, topicTitle)
      );
    }
  }, [scheduledFor, strategy.pillar, topicTitle, outputFilename, onOutputFilenameChange]);

  const toggleVaultAsset = async (item: VaultAssetItem) => {
    const localPath = item.relative_path || `brands/${activeBrand?.id}/assets/${item.filename}`;
    const exists = manifestAssets.some((a) => a.localPath === localPath);
    if (exists) {
      onManifestAssetsChange(manifestAssets.filter((a) => a.localPath !== localPath));
      return;
    }

    let resolvedUrl = isHttpUrl(item.url) ? item.url! : '';
    if (!resolvedUrl && (item.storage_path || item.url)) {
      try {
        const target = item.storage_path || item.url || '';
        resolvedUrl = await getDownloadURL(ref(storage, target));
      } catch {
        resolvedUrl = item.url || item.storage_path;
      }
    }

    onManifestAssetsChange([
      ...manifestAssets,
      {
        name: item.filename,
        storageUrl: resolvedUrl,
        localPath,
        required: true,
      },
    ]);
  };

  const handleAddBeat = () => {
    onBeatsChange([
      ...beats,
      {
        id: `beat-${beats.length + 1}`,
        act: beats.length === 0 ? 'Hook' : `Cena ${beats.length + 1}`,
        spoken: '',
        caption: '',
        visual_archetype: 'kinetic-type',
        sfx: 'whoosh',
        duration_hint_sec: minSceneSec,
      },
    ]);
  };

  const handleUpdateBeat = (idx: number, patch: Partial<PlanBeat>) => {
    const next = [...beats];
    next[idx] = { ...next[idx], ...patch };
    onBeatsChange(next);
  };

  const handleRemoveBeat = (idx: number) => {
    onBeatsChange(beats.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      {/* 1. Estratégia DOP & Agendamento */}
      <div className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">Estratégia & Agendamento</h3>
              <p className="text-[11px] text-zinc-400">
                Tema, público, etapa do funil, data de publicação e nome do arquivo final.
              </p>
            </div>
          </div>
          {activeBrand && (
            <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-gold-300">
              Cena alvo: {minSceneSec}s
            </span>
          )}
        </div>

        {/* Tema / Pilar — Pills Visuais */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
            Tema / Pilar
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {PILLARS.map((p) => {
              const active = strategy.pillar === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onStrategyChange({ ...strategy, pillar: active ? '' : p.id })}
                  className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold transition-all ${
                    active
                      ? 'bg-gold-500/20 border-gold-400 text-white shadow-[0_0_16px_rgba(212,175,55,0.12)]'
                      : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Persona */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
              Persona
            </label>
            <Select
              value={strategy.persona || ''}
              onChange={(val) => onStrategyChange({ ...strategy, persona: val })}
              options={[
                { value: '', label: 'Selecionar persona...' },
                ...PERSONAS.map((p) => ({ value: p, label: p })),
              ]}
              className="w-full"
            />
          </div>

          {/* Etapa do Funil — Pills Visuais */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
              Etapa do Funil
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FUNNEL_STAGES.map((f) => {
                const active = strategy.funnel_stage === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onStrategyChange({ ...strategy, funnel_stage: active ? '' : f })}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                      active
                        ? 'bg-gold-500/20 border-gold-400 text-white shadow-[0_0_14px_rgba(212,175,55,0.12)]'
                        : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    {f}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-800/70">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-gold-400" />
              Agendamento da Publicação
            </label>
            <input
              type="datetime-local"
              value={scheduledFor ? scheduledFor.slice(0, 16) : ''}
              onChange={(e) => onScheduledForChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <FileVideo className="w-3.5 h-3.5 text-gold-400" />
              Nome do Arquivo Final
            </label>
            <input
              type="text"
              value={outputFilename}
              onChange={(e) => onOutputFilenameChange(e.target.value)}
              placeholder="YYYY-MM-DD_IG_REELS_TEMA_v01.mp4"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-gold-300 focus:outline-none focus:border-gold-500 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* 2. Seletor Visual de Anexos do Vault */}
      <div className="p-5 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-gold-300 flex items-center gap-2">
            <Paperclip className="w-4 h-4" />
            Mídias da Marca ({manifestAssets.length} selecionada(s))
          </h3>
          <div className="flex items-center gap-2">
            {vaultOpen && favoriteIdsSet.size > 0 && (
              <button
                type="button"
                onClick={() => setOnlyFavorites(!onlyFavorites)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  onlyFavorites
                    ? 'bg-gold-500/20 border-gold-400/50 text-gold-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                ★ Só Favoritos
              </button>
            )}
            <button
              type="button"
              onClick={() => setVaultOpen(!vaultOpen)}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-zinc-200"
            >
              {vaultOpen ? 'Ocultar Vault' : `Selecionar do Vault (${vaultAssets.length})`}
            </button>
          </div>
        </div>

        {vaultOpen && (
          <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {sortedVaultAssets.length === 0 ? (
              <p className="text-xs text-zinc-500 col-span-2 py-4 text-center">
                {onlyFavorites
                  ? 'Nenhum asset favorito encontrado para esta marca.'
                  : 'Nenhum asset encontrado para a marca selecionada.'}
              </p>
            ) : (
              sortedVaultAssets.map((item) => {
                const localPath =
                  item.relative_path || `brands/${activeBrand?.id}/assets/${item.filename}`;
                const selected = manifestAssets.some((a) => a.localPath === localPath);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleVaultAsset(item)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'bg-gold-500/15 border-gold-400/50 text-gold-200'
                        : 'bg-zinc-900/60 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-semibold flex items-center gap-1.5 truncate">
                        {item.isEssential && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-black text-emerald-300 shrink-0">
                            ESSENCIAL · OBRIGATÓRIO
                          </span>
                        )}
                        {item.isFavorite && !item.isEssential && (
                          <span className="text-[10px] text-gold-400 shrink-0">★</span>
                        )}
                        <span className="truncate">{item.filename}</span>
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500 block truncate">
                        {item.relative_path || item.category}
                      </span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-gold-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* 3. Mini-Storyboard / Editor de Beats */}
      <div className="p-5 rounded-2xl bg-[#0a0a0a] border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-gold-300 flex items-center gap-2">
              <Layers className="w-4 h-4" />
              Storyboard por Cenas de {sceneDurationSec}s ({beats.length} cenas)
            </h3>
            {beats.length > 0 && (() => {
              const totalDur = beats.reduce((acc, b) => acc + (Number(b.duration_hint_sec) || sceneDurationSec), 0);
              const blocksCount = Math.max(1, Math.ceil(totalDur / sceneDurationSec));
              return (
                <p className="text-[10px] text-zinc-400 font-mono mt-0.5">
                  Total: {totalDur.toFixed(1)}s → {blocksCount} cena(s) de {sceneDurationSec}s
                </p>
              );
            })()}
          </div>
          <button
            type="button"
            onClick={handleAddBeat}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gold-600/20 hover:bg-gold-600/30 border border-gold-500/30 text-[11px] font-bold text-gold-300"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar Cena
          </button>
        </div>

        {beats.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Nenhuma cena decupada ainda. Clique em <strong>Adicionar Cena</strong> para montar o storyboard em blocos de 10s.
          </p>
        ) : (
          <div className="space-y-2.5">
            {beats.map((beat, idx) => {
              const dur = Number(beat.duration_hint_sec || 0);
              const tooFast = dur > 0 && dur < minSceneSec;
              const startSec = beats
                .slice(0, idx)
                .reduce((acc, b) => acc + (Number(b.duration_hint_sec) || sceneDurationSec), 0);
              const blockNum = Math.floor(startSec / sceneDurationSec) + 1;
              const prevBlockNum =
                idx === 0
                  ? 0
                  : Math.floor(
                      beats
                        .slice(0, idx - 1)
                        .reduce((acc, b) => acc + (Number(b.duration_hint_sec) || sceneDurationSec), 0) / sceneDurationSec
                    ) + 1;
              const showBlockHeader = blockNum !== prevBlockNum;

              return (
                <React.Fragment key={beat.id || idx}>
                  {showBlockHeader && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-gold-500/10 border border-gold-500/30 text-[10px] font-bold text-gold-300 uppercase tracking-wider">
                      <span>Cena {blockNum} ({(blockNum - 1) * sceneDurationSec}s – {blockNum * sceneDurationSec}s)</span>
                      <span className="font-mono text-zinc-400">Velocidade: {sceneDurationSec}s</span>
                    </div>
                  )}
                  <div
                    className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2"
                  >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-zinc-500">#{idx + 1}</span>
                      <input
                        type="text"
                        value={beat.act || ''}
                        onChange={(e) => handleUpdateBeat(idx, { act: e.target.value })}
                        placeholder="Ato (ex: Hook)"
                        className="w-28 px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-gold-300 font-bold"
                      />
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        value={beat.duration_hint_sec ?? minSceneSec}
                        onChange={(e) =>
                          handleUpdateBeat(idx, {
                            duration_hint_sec: parseFloat(e.target.value) || minSceneSec,
                          })
                        }
                        className="w-16 px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white font-mono"
                      />
                      <span className="text-[11px] text-zinc-500">seg</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {tooFast && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-gold-300 font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          &lt; {minSceneSec}s
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveBeat(idx)}
                        className="p-1 text-zinc-400 hover:text-zinc-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={beat.spoken || ''}
                    onChange={(e) => handleUpdateBeat(idx, { spoken: e.target.value })}
                    placeholder="Fala / Narração da cena..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                    <Select
                      value={beat.visual_archetype || ''}
                      onChange={(val) => handleUpdateBeat(idx, { visual_archetype: val })}
                      options={VISUAL_ARCHETYPE_OPTIONS}
                      placeholder="Arquétipo visual..."
                    />
                    <input
                      type="text"
                      value={beat.headline || beat.caption || ''}
                      onChange={(e) =>
                        handleUpdateBeat(idx, { headline: e.target.value, caption: e.target.value })
                      }
                      placeholder="Headline / Rótulo curto na tela..."
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-gold-200"
                    />
                  </div>

                  {/* Decisão Manual de Efeito (Catálogo vs Estendido vs Efeito Novo) + Janela startSec -> endSec */}
                  <div className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: 'catalog', label: 'Catálogo' },
                            { id: 'extend_catalog', label: 'Estender Efeito' },
                            { id: 'custom_new', label: 'Efeito Novo' },
                          ] as Array<{ id: EffectStrategy; label: string }>
                        ).map((st) => {
                          const active = (beat.effectStrategy || 'catalog') === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => handleUpdateBeat(idx, { effectStrategy: st.id })}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                                active
                                  ? 'bg-gold-500/20 border-gold-400 text-white'
                                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-400">
                        <span>Início (s):</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={beat.startSec ?? ''}
                          onChange={(e) =>
                            handleUpdateBeat(idx, {
                              startSec: e.target.value === '' ? undefined : parseFloat(e.target.value),
                            })
                          }
                          placeholder="0"
                          className="w-14 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-white text-center"
                        />
                        <span>Fim (s):</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={beat.endSec ?? ''}
                          onChange={(e) => {
                            const endVal =
                              e.target.value === '' ? undefined : parseFloat(e.target.value);
                            const startVal = beat.startSec ?? 0;
                            handleUpdateBeat(idx, {
                              endSec: endVal,
                              ...(typeof endVal === 'number' && endVal > startVal
                                ? { duration_hint_sec: Number((endVal - startVal).toFixed(1)) }
                                : {}),
                            });
                          }}
                          placeholder="5"
                          className="w-14 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-white text-center"
                        />
                      </div>
                    </div>

                    {Array.isArray(beat.customEffectOptions) && beat.customEffectOptions.length > 0 && (
                      <SceneEffectOptionsCard
                        options={beat.customEffectOptions}
                        selectedOptionId={beat.selectedCustomOptionId}
                        startSec={beat.startSec}
                        endSec={beat.endSec}
                        durationSec={beat.duration_hint_sec}
                        onSelectOption={(optId) =>
                          handleUpdateBeat(idx, { selectedCustomOptionId: optId })
                        }
                      />
                    )}

                    {(beat.effectStrategy === 'extend_catalog' || beat.effectStrategy === 'custom_new') && (
                      <div className="space-y-1.5 pt-1 border-t border-zinc-800/70">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gold-300 block">
                          Especificação Manual do Efeito ({beat.effectStrategy === 'custom_new' ? 'Novo' : 'Estendido'})
                        </span>
                        <input
                          type="text"
                          value={beat.customEffectSpec?.title || ''}
                          onChange={(e) =>
                            handleUpdateBeat(idx, {
                              customEffectSpec: {
                                title: e.target.value,
                                summary: beat.customEffectSpec?.summary || '',
                                layoutText: beat.customEffectSpec?.layoutText || '',
                                motionText: beat.customEffectSpec?.motionText || '',
                                sfxText: beat.customEffectSpec?.sfxText || '',
                              },
                            })
                          }
                          placeholder="Título do efeito personalizado (ex: Vitrine de 20 Produtos em Carrossel)"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                        />
                        <textarea
                          rows={2}
                          value={beat.customEffectSpec?.layoutText || ''}
                          onChange={(e) =>
                            handleUpdateBeat(idx, {
                              customEffectSpec: {
                                title: beat.customEffectSpec?.title || 'Efeito Personalizado',
                                summary: beat.customEffectSpec?.summary || '',
                                layoutText: e.target.value,
                                motionText: beat.customEffectSpec?.motionText || '',
                                sfxText: beat.customEffectSpec?.sfxText || '',
                              },
                            })
                          }
                          placeholder="Descreva em texto: o que aparece na tela, movimento/câmera e SFX desejados..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
                        />
                      </div>
                    )}
                  </div>

                  {ARCHETYPES_WITH_ITEMS.has(beat.visual_archetype || '') && (
                    <textarea
                      rows={2}
                      value={(beat.items || beat.checklist_items || []).join('\n')}
                      onChange={(e) => {
                        const list = e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        handleUpdateBeat(idx, { items: list, checklist_items: list });
                      }}
                      placeholder="Itens progressivos (1 por linha, máx. 4 palavras cada)..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-gold-200"
                    />
                  )}

                  {ARCHETYPES_WITH_METRIC.has(beat.visual_archetype || '') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={beat.metric_value || ''}
                        onChange={(e) => handleUpdateBeat(idx, { metric_value: e.target.value })}
                        placeholder="Valor da métrica (ex: +340%, R$ 4.850)"
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-gold-300 font-semibold"
                      />
                      <input
                        type="text"
                        value={beat.metric_caption || ''}
                        onChange={(e) => handleUpdateBeat(idx, { metric_caption: e.target.value })}
                        placeholder="Legenda da métrica (2-4 palavras)"
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
                      />
                    </div>
                  )}

                  {ARCHETYPES_WITH_COMPARE.has(beat.visual_archetype || '') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={beat.compare_before || ''}
                        onChange={(e) => handleUpdateBeat(idx, { compare_before: e.target.value })}
                        placeholder={beat.visual_archetype === 'map_route_pin' ? 'Ponto A (Origem)' : 'Antes / Sem'}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
                      />
                      <input
                        type="text"
                        value={beat.compare_after || ''}
                        onChange={(e) => handleUpdateBeat(idx, { compare_after: e.target.value })}
                        placeholder={beat.visual_archetype === 'map_route_pin' ? 'Ponto B (Destino)' : 'Depois / Com'}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-gold-200"
                      />
                    </div>
                  )}

                  {beat.visual_archetype === 'sticker_cutout_hero' && (
                    <input
                      type="text"
                      value={beat.sticker_path || ''}
                      onChange={(e) => handleUpdateBeat(idx, { sticker_path: e.target.value })}
                      placeholder="Caminho da figurinha PNG transparente (ex: projects/.../sticker.png)"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-gold-200 font-mono"
                    />
                  )}

                  {(beat.visual_archetype === 'spatial_3d_device' || beat.visual_archetype === 'hook_punch') && (
                    <input
                      type="text"
                      value={beat.media_path || ''}
                      onChange={(e) => handleUpdateBeat(idx, { media_path: e.target.value })}
                      placeholder="Caminho da mídia / UI na tela (opcional)"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 font-mono"
                    />
                  )}

                  {beat.visual_archetype === 'custom_html_block' && (
                    <div className="grid grid-cols-1 gap-2">
                      <textarea
                        rows={3}
                        value={beat.custom_html || ''}
                        onChange={(e) => handleUpdateBeat(idx, { custom_html: e.target.value })}
                        placeholder="HTML/SVG customizado da cena..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-gold-200 font-mono"
                      />
                      <textarea
                        rows={2}
                        value={beat.custom_css || ''}
                        onChange={(e) => handleUpdateBeat(idx, { custom_css: e.target.value })}
                        placeholder="CSS customizado (opcional)..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 font-mono"
                      />
                    </div>
                  )}
                </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
