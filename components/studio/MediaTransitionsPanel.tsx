'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Check,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  Wind,
} from 'lucide-react';
import {
  SCENE_TRANSITION_LIST,
  type SceneTransitionId,
  type SceneTransitionSpec,
} from '@/lib/studio-2d/motion-transitions';
import SceneTransitionStage from '@/components/studio/SceneTransitionStage';
import StudioFullscreenPreviewModal, {
  type StudioPreviewAspectRatio,
} from '@/components/studio/StudioFullscreenPreviewModal';
import PreviewSuperTimeline from '@/components/studio/timeline/PreviewSuperTimeline';
import type { StudioTimelineProject } from '@/types/studio-timeline';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';

const CATEGORY_LABELS: Record<string, string> = {
  all: 'Todas',
  momentum: 'Momentum',
  geometric: 'Geométricas',
  physical: 'Físicas de Mídia',
  impact: 'Impacto',
  editorial: 'Editorial',
};

const CATEGORY_COLORS: Record<string, string> = {
  momentum: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  geometric: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  physical: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  impact: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  editorial: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

function DemoSceneA({ accent }: { accent: string }) {
  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center p-5 text-center select-none relative overflow-hidden"
      style={{
        background: `radial-gradient(circle at 30% 25%, ${accent}33 0%, #0D0E12 72%)`,
      }}
    >
      <div
        className="w-16 h-16 rounded-2xl border flex items-center justify-center mb-3 shadow-lg"
        style={{ borderColor: `${accent}66`, background: `${accent}22` }}
      >
        <span className="text-xl font-black text-white">01</span>
      </div>
      <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-zinc-400">
        Cena A · Saída
      </span>
      <div className="text-sm font-black text-white mt-1 tracking-tight">
        Roteiro & Gancho
      </div>
      <div className="mt-3 flex gap-1.5">
        <span className="w-8 h-1.5 rounded-full bg-zinc-700" />
        <span className="w-4 h-1.5 rounded-full" style={{ background: accent }} />
        <span className="w-6 h-1.5 rounded-full bg-zinc-800" />
      </div>
    </div>
  );
}

function DemoSceneB({ accent }: { accent: string }) {
  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center p-5 text-center select-none relative overflow-hidden"
      style={{
        background: `linear-gradient(150deg, #16181F 0%, #09090B 60%, ${accent}2E 100%)`,
      }}
    >
      <div
        className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest mb-2.5"
        style={{ background: accent, color: '#09090B' }}
      >
        Cena B · Entrada
      </div>
      <div className="text-base font-black text-white tracking-tight leading-tight">
        Vídeos com IA
      </div>
      <div className="mt-3 w-full max-w-[140px] h-12 rounded-xl border border-zinc-700/80 bg-zinc-900/90 p-2 flex items-end gap-1.5 justify-center">
        <span className="w-3 h-4 rounded-sm bg-zinc-700" />
        <span className="w-3 h-6 rounded-sm bg-zinc-500" />
        <span className="w-3 h-8 rounded-sm" style={{ background: accent }} />
        <span className="w-3 h-9 rounded-sm bg-white" />
      </div>
    </div>
  );
}

function TransitionPreviewCard({
  spec,
  accentColor,
  sharedClockSec,
  isHovered,
  onMouseEnter,
  onMouseLeave,
  onOpen,
}: {
  spec: SceneTransitionSpec;
  accentColor: string;
  sharedClockSec: number;
  isHovered: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onOpen: () => void;
}) {
  // Ciclo de 2.8s rodando APENAS no hover (quando parado, exibe Cena A estática)
  const cycleDur = 2.8;
  const phase = isHovered ? sharedClockSec % cycleDur : 0;
  const trDur = Math.max(0.35, spec.defaultDurationSec || 0.45);
  const trStart = 0.7;
  const trEnd = trStart + trDur;

  const isBefore = !isHovered || phase < trStart;
  const localTimeSec = isBefore ? -1 : phase - trStart;
  const showSwap = isHovered && (spec.id === 'cut' ? phase >= trStart : !isBefore);

  return (
    <div
      onClick={onOpen}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="group cursor-pointer rounded-2xl border border-zinc-800/90 bg-[#0b0b0e] hover:border-gold-400/70 transition-all overflow-hidden flex flex-col"
    >
      {/* Palco 9:16 compacto com transição real rodando ao vivo */}
      <div className="relative aspect-[16/10] w-full bg-[#09090B] overflow-hidden border-b border-zinc-800/80">
        {isBefore ? (
          <DemoSceneA accent={accentColor} />
        ) : (
          <SceneTransitionStage
            transitionId={spec.id}
            transitionDurationSec={trDur}
            localTimeSec={localTimeSec}
            aspectRatio="16:9"
            accentColor={accentColor}
            accentWord="MOTION"
            uid={`card-${spec.id}`}
            enableGrain={false}
            renderOutgoing={() => <DemoSceneA accent={accentColor} />}
            renderIncoming={() => <DemoSceneB accent={accentColor} />}
          />
        )}

        <div className="absolute top-2 left-2 z-50 flex items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border backdrop-blur-md ${
              CATEGORY_COLORS[spec.category] || 'bg-zinc-900/90 text-zinc-300 border-zinc-700'
            }`}
          >
            {CATEGORY_LABELS[spec.category] || spec.category}
          </span>
        </div>

        <div className="absolute top-2 right-2 z-50 px-2 py-0.5 rounded-full bg-black/75 border border-zinc-700/80 text-[9.5px] font-mono font-bold text-zinc-200 backdrop-blur-md">
          {spec.defaultDurationSec > 0 ? `${spec.defaultDurationSec.toFixed(2)}s` : '0.00s'}
        </div>

        {/* Barra de progresso do ciclo */}
        <div className="absolute bottom-0 inset-x-0 h-0.5 bg-zinc-900 z-50">
          <div
            className="h-full transition-none"
            style={{
              width: `${((phase / cycleDur) * 100).toFixed(1)}%`,
              background: showSwap && phase <= trEnd ? accentColor : '#52525B',
            }}
          />
        </div>

        <div className="absolute bottom-2 right-2 z-50 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 rounded-lg bg-gold-500 text-black text-[10px] font-black flex items-center gap-1 shadow-lg">
          <Maximize2 className="w-3 h-3" />
          Inspecionar
        </div>
      </div>

      {/* Metadados */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black text-white truncate">{spec.shortLabel}</h3>
            <code className="text-[9.5px] font-mono text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800 shrink-0">
              {spec.id}
            </code>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed mt-1 line-clamp-2">
            {spec.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/70">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 text-[9.5px] font-mono text-zinc-300 border border-zinc-800">
            <Volume2 className="w-2.5 h-2.5 text-emerald-400" />
            SFX: {spec.sfxRole}
          </span>
          {spec.usesDirectionalBlur !== 'none' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 text-[9.5px] font-mono text-sky-300 border border-zinc-800">
              <Wind className="w-2.5 h-2.5" />
              Blur: {spec.usesDirectionalBlur}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MediaTransitionsPanel() {
  const { effectiveBrandPalette } = useActiveBrand();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [sharedClockSec, setSharedClockSec] = useState(0);
  const [selected, setSelected] = useState<SceneTransitionSpec | null>(null);
  const [hoveredTransitionId, setHoveredTransitionId] = useState<string | null>(null);
  const [modalAspect, setModalAspect] = useState<StudioPreviewAspectRatio>('9:16');
  const [modalProgress, setModalProgress] = useState(0);
  const [modalPlaying, setModalPlaying] = useState(true);
  const [accentWord, setAccentWord] = useState('MOTION');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const accentColor = effectiveBrandPalette?.primary || '#F97316';

  const modalTimelineProject = useMemo<StudioTimelineProject | null>(() => {
    if (!selected) return null;
    const trDur = Math.max(0.34, selected.defaultDurationSec || 0.45);
    const totalDur = Number(Math.max(1.8, trDur + 1.5).toFixed(2));
    return {
      id: `tr-preview-${selected.id}`,
      title: selected.name,
      totalDurationSec: totalDur,
      tracks: [
        { id: 'tr-v1', code: 'FX1', name: 'Cenas & Transição', kind: 'effect', order: 0, visible: true, locked: true, muted: false },
        { id: 'tr-a1', code: 'A1', name: 'SFX Transição', kind: 'audio', order: 1, visible: true, locked: true, muted: false },
      ],
      clips: [
        { id: 'c-a', trackId: 'tr-v1', kind: 'effect', label: 'Cena A (Saída)', startSec: 0, durationSec: 0.5, variables: {} },
        { id: 'c-tr', trackId: 'tr-v1', kind: 'effect', label: `Transição · ${selected.shortLabel}`, startSec: 0.5, durationSec: trDur, variables: {} },
        { id: 'c-b', trackId: 'tr-v1', kind: 'effect', label: 'Cena B (Entrada)', startSec: Number((0.5 + trDur).toFixed(2)), durationSec: Math.max(0.4, totalDur - (0.5 + trDur)), variables: {} },
        { id: 'c-sfx', trackId: 'tr-a1', kind: 'audio', label: `SFX · ${selected.sfxRole}`, sfxRole: selected.sfxRole, startSec: 0.5, durationSec: Math.max(0.35, trDur), variables: {} },
      ],
    };
  }, [selected]);

  // Relógio de hover (só roda quando o mouse está sobre um card da listagem)
  useEffect(() => {
    if (!hoveredTransitionId) {
      setSharedClockSec(0);
      return;
    }
    let rafId = 0;
    let startTs = 0;
    const tick = (now: number) => {
      if (!startTs) startTs = now;
      setSharedClockSec((now - startTs) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hoveredTransitionId]);

  // Relógio do modal fullscreen
  useEffect(() => {
    if (!selected || !modalPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const totalCycle = Math.max(1.8, (selected.defaultDurationSec || 0.45) + 1.5);
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      setModalProgress((prev) => (prev + dt) % totalCycle);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [selected, modalPlaying]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SCENE_TRANSITION_LIST.filter((tr) => {
      if (category !== 'all' && tr.category !== category) return false;
      if (!q) return true;
      return (
        tr.id.toLowerCase().includes(q) ||
        tr.name.toLowerCase().includes(q) ||
        tr.description.toLowerCase().includes(q) ||
        tr.motionTerm.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  const handleCopySnippet = (tr: SceneTransitionSpec) => {
    const snippet = JSON.stringify(
      {
        transitionIn: tr.id,
        transitionDurationSec: tr.defaultDurationSec,
        ...(tr.id === 'track-matte-zoom' ? { transitionAccentWord: accentWord } : {}),
      },
      null,
      2
    );
    navigator.clipboard?.writeText(snippet);
    setCopiedId(tr.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/30 text-[10px] font-black uppercase tracking-wider text-gold-300">
              <ArrowLeftRight className="w-3 h-3" />
              Motor v12.0 · {SCENE_TRANSITION_LIST.length} Transições
            </span>
          </div>
          <h2 className="text-xl font-black text-white mt-1.5">
            Transições Cinematográficas entre Cenas
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-2xl">
            Curvas <code className="text-zinc-200">expo/quart</code>, Motion Blur direcional SVG,
            transições físicas de mídia (Paper Peel, Ink Bloom, CRT Shutoff, Board Whip) e SFX sincronizados — idênticas na prévia e no MP4 final.
          </p>
        </div>

        {/* Busca */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar transição (ex: peel, whip, matte)..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-400"
          />
        </div>
      </div>

      {/* Filtros de categoria */}
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
          const count =
            key === 'all'
              ? SCENE_TRANSITION_LIST.length
              : SCENE_TRANSITION_LIST.filter((t) => t.category === key).length;
          const active = category === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                active
                  ? 'bg-gold-500/15 text-gold-200 border-gold-400/50'
                  : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-700'
              }`}
            >
              {label} <span className="font-mono text-[10px] opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Grade de Transições */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((spec) => (
          <TransitionPreviewCard
            key={spec.id}
            spec={spec}
            accentColor={accentColor}
            sharedClockSec={sharedClockSec}
            isHovered={hoveredTransitionId === spec.id}
            onMouseEnter={() => setHoveredTransitionId(spec.id)}
            onMouseLeave={() =>
              setHoveredTransitionId((prev) => (prev === spec.id ? null : prev))
            }
            onOpen={() => {
              setSelected(spec);
              setModalProgress(0);
              setModalPlaying(true);
            }}
          />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-10 text-center text-xs text-zinc-500">
          Nenhuma transição encontrada para &ldquo;{search}&rdquo;.
        </div>
      )}

      {/* Modal Fullscreen Interativo */}
      {selected && (
        <StudioFullscreenPreviewModal
          modalId={`transition-preview-${selected.id}`}
          title={selected.name}
          subtitle={`${selected.motionTerm} · ${selected.defaultDurationSec.toFixed(2)}s`}
          aspectRatio={modalAspect}
          onChangeAspectRatio={setModalAspect}
          onClose={() => setSelected(null)}
          headerBadges={
            <>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  CATEGORY_COLORS[selected.category] || 'bg-zinc-800 text-zinc-300 border-zinc-700'
                }`}
              >
                {CATEGORY_LABELS[selected.category] || selected.category}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-mono text-zinc-300">
                ID: {selected.id}
              </span>
            </>
          }
          headerActions={
            <>
              <button
                type="button"
                onClick={() => setModalPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white"
              >
                {modalPlaying ? (
                  <Pause className="w-3.5 h-3.5 text-gold-400" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-gold-400" />
                )}
                <span>{modalPlaying ? 'Pausar' : 'Reproduzir'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalProgress(0.45);
                  setModalPlaying(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 text-black text-xs font-black"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay</span>
              </button>
            </>
          }
          renderStage={({ aspectRatio }) => {
            const trDur = Math.max(0.34, selected.defaultDurationSec || 0.45);
            const trStart = 0.5;
            const before = modalProgress < trStart;
            return before ? (
              <DemoSceneA accent={accentColor} />
            ) : (
              <SceneTransitionStage
                transitionId={selected.id}
                transitionDurationSec={trDur}
                localTimeSec={modalProgress - trStart}
                aspectRatio={aspectRatio}
                accentColor={accentColor}
                accentWord={accentWord}
                uid={`modal-${selected.id}`}
                enableGrain
                renderOutgoing={() => <DemoSceneA accent={accentColor} />}
                renderIncoming={() => <DemoSceneB accent={accentColor} />}
              />
            );
          }}
          inspector={
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Inspeção Frame a Frame
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">{selected.description}</p>

                <label className="block pt-2">
                  <div className="flex justify-between text-[10px] font-mono text-zinc-400 mb-1">
                    <span>Progresso Manual</span>
                    <span>
                      {Math.round(
                        Math.max(
                          0,
                          Math.min(
                            100,
                            ((modalProgress - 0.5) / Math.max(0.34, selected.defaultDurationSec || 0.45)) * 100
                          )
                        )
                      )}
                      %
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1.8, (selected.defaultDurationSec || 0.45) + 1.5)}
                    step={0.01}
                    value={modalProgress}
                    onChange={(e) => {
                      setModalPlaying(false);
                      setModalProgress(Number(e.target.value));
                    }}
                    className="w-full accent-gold-400"
                  />
                </label>

                {selected.id === 'track-matte-zoom' && (
                  <label className="block pt-2">
                    <span className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                      Palavra da Janela (Track Matte)
                    </span>
                    <input
                      type="text"
                      value={accentWord}
                      onChange={(e) => setAccentWord(e.target.value.slice(0, 12))}
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-black uppercase text-white"
                    />
                  </label>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Duração Padrão</span>
                  <span className="font-mono text-white font-bold">
                    {selected.defaultDurationSec.toFixed(2)}s
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">SFX Sincronizado</span>
                  <span className="font-mono text-emerald-300 font-bold">{selected.sfxRole}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Motion Blur</span>
                  <span className="font-mono text-sky-300 font-bold">
                    {selected.usesDirectionalBlur}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Atos Recomendados</span>
                  <span className="font-mono text-zinc-200 text-right">
                    {selected.recommendedActs.join(', ') || 'qualquer'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCopySnippet(selected)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white"
              >
                {copiedId === selected.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>JSON Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-gold-400" />
                    <span>Copiar Config JSON da Cena</span>
                  </>
                )}
              </button>
            </div>
          }
          timeline={
            modalTimelineProject ? (
              <PreviewSuperTimeline
                project={modalTimelineProject}
                currentTimeSec={modalProgress}
                isPlaying={modalPlaying}
                defaultZoomPxPerSec={180}
                fillHeight={true}
                subtitle={`Cena A → ${selected.shortLabel} (${selected.defaultDurationSec.toFixed(2)}s) → Cena B`}
                onSeek={(t) => {
                  setModalPlaying(false);
                  setModalProgress(t);
                }}
                onTogglePlay={() => setModalPlaying((p) => !p)}
              />
            ) : null
          }
        />
      )}
    </div>
  );
}
