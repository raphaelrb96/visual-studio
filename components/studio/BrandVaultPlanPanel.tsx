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
import type { PlanBeat, PlanStrategy } from '@/lib/planning-db';
import type { JobManifestAsset } from '@/types/job-queue';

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
}: BrandVaultPlanPanelProps) {
  const [vaultAssets, setVaultAssets] = useState<VaultAssetItem[]>([]);
  const [vaultOpen, setVaultOpen] = useState(false);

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
      <div className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
            <Target className="w-4 h-4" />
            Estratégia DOP & Agendamento
          </h3>
          {activeBrand && (
            <span className="text-[10px] font-mono text-slate-400">
              Cena mín: {minSceneSec}s
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Pilar DOP
            </label>
            <select
              value={strategy.pillar || ''}
              onChange={(e) => onStrategyChange({ ...strategy, pillar: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="">Selecionar pilar...</option>
              {PILLARS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Persona
            </label>
            <select
              value={strategy.persona || ''}
              onChange={(e) => onStrategyChange({ ...strategy, persona: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="">Selecionar persona...</option>
              {PERSONAS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Etapa do Funil
            </label>
            <select
              value={strategy.funnel_stage || ''}
              onChange={(e) => onStrategyChange({ ...strategy, funnel_stage: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="">Selecionar funil...</option>
              {FUNNEL_STAGES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1 mb-1">
              <Calendar className="w-3 h-3 text-cyan-400" />
              Agendado para
            </label>
            <input
              type="datetime-local"
              value={scheduledFor ? scheduledFor.slice(0, 16) : ''}
              onChange={(e) => onScheduledForChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1 mb-1">
              <FileVideo className="w-3 h-3 text-cyan-400" />
              Arquivo Final (The Vault)
            </label>
            <input
              type="text"
              value={outputFilename}
              onChange={(e) => onOutputFilenameChange(e.target.value)}
              placeholder="YYYY-MM-DD_IG_REELS_TEMA_v01.mp4"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>
      </div>

      {/* 2. Seletor Visual de Anexos do Vault */}
      <div className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
            <Paperclip className="w-4 h-4" />
            Anexos do Vault ({manifestAssets.length} selecionado(s))
          </h3>
          <button
            type="button"
            onClick={() => setVaultOpen(!vaultOpen)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200"
          >
            {vaultOpen ? 'Ocultar Vault' : `Selecionar do Vault (${vaultAssets.length})`}
          </button>
        </div>

        {vaultOpen && (
          <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {vaultAssets.length === 0 ? (
              <p className="text-xs text-slate-500 col-span-2 py-4 text-center">
                Nenhum asset encontrado para a marca selecionada.
              </p>
            ) : (
              vaultAssets.map((item) => {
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
                        ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-semibold block truncate">
                        {item.filename}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 block truncate">
                        {item.relative_path || item.category}
                      </span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* 3. Mini-Storyboard / Editor de Beats */}
      <div className="p-5 rounded-2xl bg-[#0c111e] border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-indigo-300 flex items-center gap-2">
            <Layers className="w-4 h-4" />
            Storyboard de Beats ({beats.length} cenas)
          </h3>
          <button
            type="button"
            onClick={handleAddBeat}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-[11px] font-bold text-indigo-300"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar Cena
          </button>
        </div>

        {beats.length === 0 ? (
          <p className="text-xs text-slate-500">
            Nenhuma cena decupada ainda. Clique em <strong>Adicionar Cena</strong> para montar o storyboard com trava de ritmo ({minSceneSec}s+).
          </p>
        ) : (
          <div className="space-y-2.5">
            {beats.map((beat, idx) => {
              const dur = Number(beat.duration_hint_sec || 0);
              const tooFast = dur > 0 && dur < minSceneSec;
              return (
                <div
                  key={beat.id || idx}
                  className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">#{idx + 1}</span>
                      <input
                        type="text"
                        value={beat.act || ''}
                        onChange={(e) => handleUpdateBeat(idx, { act: e.target.value })}
                        placeholder="Ato (ex: Hook)"
                        className="w-28 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-cyan-300 font-bold"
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
                        className="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                      />
                      <span className="text-[11px] text-slate-500">seg</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {tooFast && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-300 font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          &lt; {minSceneSec}s
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveBeat(idx)}
                        className="p-1 text-slate-400 hover:text-rose-400"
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
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={beat.caption || ''}
                      onChange={(e) => handleUpdateBeat(idx, { caption: e.target.value })}
                      placeholder="Legenda na tela..."
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-indigo-200"
                    />
                    <input
                      type="text"
                      value={beat.visual_archetype || ''}
                      onChange={(e) =>
                        handleUpdateBeat(idx, { visual_archetype: e.target.value })
                      }
                      placeholder="Visual (ex: kinetic-type, ui-card)"
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 font-mono"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
