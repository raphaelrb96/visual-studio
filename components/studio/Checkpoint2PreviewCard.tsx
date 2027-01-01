'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clapperboard,
  Film,
  Headphones,
  Maximize2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MicrojobGraphState, TempModelArtifact } from '@/lib/microjobs/types';

export interface Checkpoint2SceneBlock {
  sceneIndex: number;
  taskId: string;
  label: string;
  videoUrl: string;
  thumbnailUrl?: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  effectId: string;
}

interface Checkpoint2PreviewCardProps {
  graph: MicrojobGraphState;
  aspectRatio: '9:16' | '16:9' | '1:1';
  narrationAudioUrl?: string | null;
  bgmAudioUrl?: string | null;
  bgmVolume?: number;
  tempModel?: TempModelArtifact | null;
  onOpenTempModelPreview?: () => void;
}

function fmtSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function extractCheckpoint2Blocks(graph: MicrojobGraphState): {
  blocks: Checkpoint2SceneBlock[];
  expectedTotalBlocks: number;
  finalVideoUrl: string | null;
  finalThumbUrl: string | null;
  polishSummary: string | null;
  polishNotes: string[];
} {
  const renderNodes = graph.nodes
    .filter((n) => n.stepCode === 'step_8_render_scene')
    .sort(
      (a, b) =>
        Number(a.sceneIndex ?? a.input?.sceneIndex ?? 0) -
        Number(b.sceneIndex ?? b.input?.sceneIndex ?? 0)
    );

  let cursor = 0;
  const blocks: Checkpoint2SceneBlock[] = [];
  for (let i = 0; i < renderNodes.length; i++) {
    const n = renderNodes[i];
    const pData = (n.previewData || {}) as Record<string, unknown>;
    const out = (n.output || {}) as Record<string, unknown>;
    const artVideo = n.artifacts?.find((a) => a.videoUrl)?.videoUrl;
    const videoUrl = String(pData.videoUrl || out.sceneVideoUrl || artVideo || '').trim();
    if (!videoUrl) continue;
    const dur = Math.max(0.5, Number(pData.durationSec || out.durationSec || 4));
    const idx = Number(n.sceneIndex ?? n.input?.sceneIndex ?? i);
    blocks.push({
      sceneIndex: idx,
      taskId: n.taskId,
      label: n.label || `Cena ${idx + 1}`,
      videoUrl,
      thumbnailUrl:
        typeof pData.thumbnailUrl === 'string'
          ? pData.thumbnailUrl
          : typeof out.thumbnailUrl === 'string'
            ? out.thumbnailUrl
            : undefined,
      durationSec: dur,
      startSec: Number(cursor.toFixed(2)),
      endSec: Number((cursor + dur).toFixed(2)),
      effectId: String(pData.effectId || out.effectId || 'efeito'),
    });
    cursor += dur;
  }

  // Checa se já existe MP4 final masterizado (Etapa 11.3 ou Etapa 11 monolítica)
  const publishNode =
    graph.nodes.find((n) => n.stepCode === 'step_11_publish' && n.status === 'done') ||
    graph.nodes.find((n) => n.stepCode === 'step_11_mix_deliver' && n.status === 'done');
  const pubPrev = (publishNode?.previewData || {}) as Record<string, unknown>;
  const pubOut = (publishNode?.output || {}) as Record<string, unknown>;
  const pubArt = publishNode?.artifacts?.find((a) => a.videoUrl);
  const finalVideoUrl =
    String(pubArt?.videoUrl || pubPrev.videoUrl || pubOut.videoUrl || '').trim() || null;
  const finalThumbUrl =
    String(pubPrev.thumbnailUrl || pubOut.thumbnailUrl || blocks[0]?.thumbnailUrl || '').trim() ||
    null;

  // Resumo da Etapa 9 (Polish IA)
  const polishNode = graph.nodes.find((n) => n.stepCode === 'step_9_polish');
  const polishOut = (polishNode?.output || {}) as Record<string, unknown>;
  const polishSummary = polishNode?.summaryLog || null;
  const polishNotes: string[] = [];
  if (typeof polishOut.pacingReview === 'string' && polishOut.pacingReview.trim()) {
    polishNotes.push(polishOut.pacingReview.trim());
  }
  if (Array.isArray(polishOut.recommendations)) {
    for (const r of polishOut.recommendations.slice(0, 3)) {
      if (typeof r === 'string' && r.trim()) polishNotes.push(r.trim());
    }
  }

  return {
    blocks,
    expectedTotalBlocks: renderNodes.length,
    finalVideoUrl,
    finalThumbUrl,
    polishSummary,
    polishNotes,
  };
}

export function Checkpoint2PreviewCard({
  graph,
  aspectRatio,
  narrationAudioUrl,
  bgmAudioUrl,
  bgmVolume = 0.18,
  tempModel,
  onOpenTempModelPreview,
}: Checkpoint2PreviewCardProps) {
  const {
    blocks,
    expectedTotalBlocks,
    finalVideoUrl,
    finalThumbUrl,
    polishSummary,
    polishNotes,
  } = useMemo(() => extractCheckpoint2Blocks(graph), [graph]);

  const totalDurationSec = useMemo(
    () => (blocks.length > 0 ? blocks[blocks.length - 1].endSec : 0),
    [blocks]
  );

  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [bgmMuted, setBgmMuted] = useState<boolean>(false);
  const [narrationMuted, setNarrationMuted] = useState<boolean>(false);
  const [fullscreenOpen, setFullscreenOpen] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const narAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const shouldResumeVideoRef = useRef<boolean>(false);

  // Garante índice válido se blocos mudarem
  useEffect(() => {
    if (activeIdx >= blocks.length && blocks.length > 0) {
      setActiveIdx(0);
    }
  }, [activeIdx, blocks.length]);

  const activeBlock = blocks[activeIdx] || null;

  const stopAll = useCallback(() => {
    setIsPlaying(false);
    shouldResumeVideoRef.current = false;
    videoRef.current?.pause();
    narAudioRef.current?.pause();
    bgmAudioRef.current?.pause();
  }, []);

  // Para mídia ao desmontar ou alternar fullscreen
  useEffect(() => {
    return () => {
      videoRef.current?.pause();
      narAudioRef.current?.pause();
      bgmAudioRef.current?.pause();
    };
  }, []);

  // Sincroniza mute/volume dos áudios
  useEffect(() => {
    if (narAudioRef.current) {
      narAudioRef.current.muted = narrationMuted;
      narAudioRef.current.volume = 0.96;
    }
    if (bgmAudioRef.current) {
      bgmAudioRef.current.muted = bgmMuted;
      bgmAudioRef.current.volume = Math.max(0.05, Math.min(0.6, bgmVolume));
    }
  }, [bgmMuted, narrationMuted, bgmVolume]);

  const seekToBlock = useCallback(
    (idx: number, autoPlay: boolean) => {
      const target = blocks[idx];
      if (!target) return;
      setActiveIdx(idx);
      setCurrentTimeSec(target.startSec);
      shouldResumeVideoRef.current = autoPlay;

      if (narAudioRef.current) {
        try {
          narAudioRef.current.currentTime = Math.min(
            target.startSec,
            Math.max(0, (narAudioRef.current.duration || target.startSec + 1) - 0.1)
          );
        } catch {
          // audio metadata ainda carregando
        }
      }
      if (bgmAudioRef.current) {
        try {
          const bgmDur = bgmAudioRef.current.duration;
          bgmAudioRef.current.currentTime =
            bgmDur && Number.isFinite(bgmDur) && bgmDur > 0 ? target.startSec % bgmDur : 0;
        } catch {
          // ignore
        }
      }

      if (autoPlay) {
        setIsPlaying(true);
        narAudioRef.current?.play().catch(() => {});
        bgmAudioRef.current?.play().catch(() => {});
      } else {
        setIsPlaying(false);
        videoRef.current?.pause();
        narAudioRef.current?.pause();
        bgmAudioRef.current?.pause();
      }
    },
    [blocks]
  );

  const togglePlayPause = useCallback(() => {
    if (blocks.length === 0) return;
    if (isPlaying) {
      stopAll();
      return;
    }
    // Se estava no final, reinicia do bloco 0
    if (totalDurationSec > 0 && currentTimeSec >= totalDurationSec - 0.15) {
      seekToBlock(0, true);
      return;
    }
    setIsPlaying(true);
    shouldResumeVideoRef.current = true;
    videoRef.current?.play().catch(() => {});
    if (narAudioRef.current) {
      try {
        const diff = Math.abs(narAudioRef.current.currentTime - currentTimeSec);
        if (diff > 0.35) narAudioRef.current.currentTime = currentTimeSec;
      } catch {
        // ignore
      }
      narAudioRef.current.play().catch(() => {});
    }
    if (bgmAudioRef.current) {
      bgmAudioRef.current.loop = true;
      bgmAudioRef.current.play().catch(() => {});
    }
  }, [blocks.length, currentTimeSec, isPlaying, seekToBlock, stopAll, totalDurationSec]);

  const handleVideoLoadedData = useCallback(() => {
    if (shouldResumeVideoRef.current && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, []);

  const handleVideoTimeUpdate = useCallback(() => {
    if (!videoRef.current || !activeBlock) return;
    const localT = videoRef.current.currentTime || 0;
    setCurrentTimeSec(Math.min(totalDurationSec, activeBlock.startSec + localT));
  }, [activeBlock, totalDurationSec]);

  const handleVideoEnded = useCallback(() => {
    if (activeIdx + 1 < blocks.length) {
      const nextIdx = activeIdx + 1;
      const nextBlock = blocks[nextIdx];
      setActiveIdx(nextIdx);
      setCurrentTimeSec(nextBlock.startSec);
      shouldResumeVideoRef.current = true;
      // Mantém narração e BGM fluindo continuamente sem cortes!
      if (narAudioRef.current && isPlaying && narAudioRef.current.paused) {
        narAudioRef.current.play().catch(() => {});
      }
    } else {
      // Chegou ao fim do último bloco
      setCurrentTimeSec(totalDurationSec);
      stopAll();
    }
  }, [activeIdx, blocks, isPlaying, stopAll, totalDurationSec]);

  const handleTimelineScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetSec = Number(e.target.value);
    const foundIdx = Math.max(
      0,
      blocks.findIndex((b) => targetSec >= b.startSec && targetSec <= b.endSec)
    );
    const blk = blocks[foundIdx];
    if (!blk) return;
    const localOffset = Math.max(0, targetSec - blk.startSec);
    setActiveIdx(foundIdx);
    setCurrentTimeSec(targetSec);
    shouldResumeVideoRef.current = isPlaying;

    if (videoRef.current && blk.videoUrl === activeBlock?.videoUrl) {
      try {
        videoRef.current.currentTime = localOffset;
      } catch {
        // ignore
      }
    }
    if (narAudioRef.current) {
      try {
        narAudioRef.current.currentTime = targetSec;
      } catch {
        // ignore
      }
    }
  };

  const stageAspectClass =
    aspectRatio === '16:9'
      ? 'aspect-video w-full'
      : aspectRatio === '1:1'
        ? 'aspect-square w-full max-w-[260px] mx-auto'
        : 'aspect-[9/16] w-full max-w-[210px] mx-auto';

  const fullscreenAspectClass =
    aspectRatio === '16:9'
      ? 'aspect-video w-full max-w-4xl'
      : aspectRatio === '1:1'
        ? 'aspect-square h-[72vh] max-w-[72vh]'
        : 'aspect-[9/16] h-[76vh] max-h-[76vh]';

  // Se já existe MP4 Final masterizado da Etapa 11, mostra direto!
  if (finalVideoUrl) {
    return (
      <div className="p-4 rounded-xl bg-[#0c0c10] border border-emerald-500/40 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black text-emerald-300 inline-flex items-center gap-1.5">
            <Clapperboard className="w-4 h-4" />
            Prévia Final (MP4 Masterizado)
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-bold text-emerald-300">
            Áudio + Vídeo Integrados
          </span>
        </div>
        <div className={`${stageAspectClass} rounded-xl overflow-hidden bg-black border border-zinc-800`}>
          <video
            controls
            playsInline
            poster={finalThumbUrl || undefined}
            src={finalVideoUrl}
            className="w-full h-full object-contain bg-black"
          />
        </div>
        {polishSummary && (
          <div className="px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-[10.5px] text-zinc-300">
            <span className="text-amber-300 font-bold">Polish Etapa 9:</span> {polishSummary}
          </div>
        )}
      </div>
    );
  }

  const renderPlayerStage = (isModal: boolean) => (
    <div className="space-y-3">
      {/* Palco do Vídeo Real (Blocos MP4 da Etapa 8 em Sequência Contínua) */}
      <div
        className={`relative rounded-xl overflow-hidden bg-black border border-amber-500/35 shadow-[0_0_28px_rgba(245,184,0,0.12)] ${
          isModal ? `${fullscreenAspectClass} mx-auto` : stageAspectClass
        }`}
      >
        {activeBlock ? (
          <video
            key={`${isModal ? 'fs' : 'inline'}_${activeBlock.videoUrl}`}
            ref={videoRef}
            src={activeBlock.videoUrl}
            poster={activeBlock.thumbnailUrl}
            playsInline
            muted
            preload="auto"
            onLoadedData={handleVideoLoadedData}
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={handleVideoEnded}
            onClick={togglePlayPause}
            className="w-full h-full object-contain bg-black cursor-pointer"
          />
        ) : null}

        {/* Overlay superior: cena atual + botão tela cheia */}
        {activeBlock && (
          <div className="pointer-events-none absolute top-2 inset-x-2 flex items-center justify-between gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-black/75 border border-amber-500/40 text-[10px] font-mono font-bold text-amber-300 backdrop-blur-sm truncate">
              Cena {activeIdx + 1}/{blocks.length} · {activeBlock.effectId}
            </span>
            {!isModal && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stopAll();
                  setFullscreenOpen(true);
                }}
                className="pointer-events-auto p-1.5 rounded-md bg-black/75 hover:bg-zinc-900 border border-zinc-700 text-zinc-200 hover:text-amber-300 transition"
                title="Assistir Prévia Final em Tela Cheia"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Botão central de Play quando pausado */}
        {activeBlock && !isPlaying && (
          <button
            type="button"
            onClick={togglePlayPause}
            className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/15 transition group"
            title="Reproduzir Prévia Visual + Áudio Sincronizado"
          >
            <span className="w-12 h-12 rounded-full bg-[#F5B800]/95 group-hover:scale-105 text-zinc-950 flex items-center justify-center shadow-[0_0_24px_rgba(245,184,0,0.55)] transition">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </span>
          </button>
        )}
      </div>

      {/* Controles de Transporte Unificados (Vídeo Sequencial + Narração + Trilha) */}
      <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => seekToBlock(Math.max(0, activeIdx - 1), isPlaying)}
            disabled={activeIdx === 0}
            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 transition"
            title="Cena anterior"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#F5B800] to-amber-400 hover:brightness-105 text-zinc-950 text-[11px] font-black inline-flex items-center gap-1.5 transition shrink-0"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                Pausar
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Assistir
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => seekToBlock(Math.min(blocks.length - 1, activeIdx + 1), isPlaying)}
            disabled={activeIdx >= blocks.length - 1}
            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 transition"
            title="Próxima cena"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <span className="text-[10.5px] font-mono text-zinc-300 ml-auto shrink-0">
            {fmtSec(currentTimeSec)} / {fmtSec(totalDurationSec)}
          </span>

          {narrationAudioUrl && (
            <button
              type="button"
              onClick={() => setNarrationMuted((v) => !v)}
              className={`p-1.5 rounded-lg border text-[10px] transition ${
                narrationMuted
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-500'
                  : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              }`}
              title={narrationMuted ? 'Ativar Narração' : 'Silenciar Narração'}
            >
              {narrationMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}
          {bgmAudioUrl && (
            <button
              type="button"
              onClick={() => setBgmMuted((v) => !v)}
              className={`p-1.5 rounded-lg border text-[10px] transition ${
                bgmMuted
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-500'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
              }`}
              title={bgmMuted ? 'Ativar Trilha BGM' : 'Silenciar Trilha BGM'}
            >
              <Music className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Barra de Scrubber Contínua */}
        <input
          type="range"
          min={0}
          max={Math.max(0.5, totalDurationSec)}
          step={0.1}
          value={Math.min(totalDurationSec, currentTimeSec)}
          onChange={handleTimelineScrub}
          className="w-full accent-[#F5B800] cursor-pointer h-1.5"
        />

        {/* Tira de Cenas Clicável (1..N) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {blocks.map((blk, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={blk.taskId}
                type="button"
                onClick={() => seekToBlock(idx, true)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-mono shrink-0 transition ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-black'
                    : 'bg-zinc-900/90 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
                title={`${blk.label} (${blk.effectId} · ${blk.durationSec.toFixed(1)}s)`}
              >
                C{idx + 1} · {blk.durationSec.toFixed(1)}s
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-4 rounded-xl bg-[#0c0c10] border border-amber-500/40 space-y-3">
      {/* Áudios ocultos sincronizados (Narração Oficial + Trilha BGM) */}
      {narrationAudioUrl && (
        <audio ref={narAudioRef} src={narrationAudioUrl} preload="auto" className="hidden" />
      )}
      {bgmAudioUrl && (
        <audio ref={bgmAudioRef} src={bgmAudioUrl} preload="auto" loop className="hidden" />
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black text-amber-300 inline-flex items-center gap-1.5">
          <Film className="w-4 h-4" />
          Prévia Visual Final (Etapa 8 + 9)
        </span>
        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9.5px] font-mono font-bold text-emerald-300">
          {blocks.length}/{Math.max(blocks.length, expectedTotalBlocks)} blocos MP4
        </span>
      </div>

      {blocks.length > 0 ? (
        <>
          {!fullscreenOpen && renderPlayerStage(false)}

          {/* Status de Sincronia de Áudio */}
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center gap-1.5 truncate">
              <Headphones className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-zinc-400 truncate">
                Voz: <strong className="text-emerald-300">{narrationAudioUrl ? 'Sincronizada' : 'Sem voz'}</strong>
              </span>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center gap-1.5 truncate">
              <Music className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="text-zinc-400 truncate">
                BGM: <strong className="text-amber-300">{bgmAudioUrl ? 'Sincronizada' : 'Sem BGM'}</strong>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopAll();
              setFullscreenOpen(true);
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-amber-300 text-xs font-bold transition"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Assistir Prévia Final em Tela Cheia
          </button>
        </>
      ) : (
        <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/35 space-y-2.5">
          <div className="flex items-start gap-2 text-[11px] text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="block">Nenhum bloco MP4 renderizado encontrado na Etapa 8.</strong>
              <span className="text-zinc-400 text-[10.5px]">
                Conclua os blocos da Etapa 8 (Renderização dos Blocos) para visualizar a prévia real aqui antes de aprovar.
              </span>
            </div>
          </div>
          {tempModel && onOpenTempModelPreview && (
            <button
              type="button"
              onClick={onOpenTempModelPreview}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-amber-300 transition"
            >
              <Clapperboard className="w-3.5 h-3.5" />
              Abrir Rascunho do Modelo Temporário
            </button>
          )}
        </div>
      )}

      {/* Resumo do Polish IA (Etapa 9) */}
      {(polishSummary || polishNotes.length > 0) && (
        <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300 inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            Revisão de Polish (Etapa 9)
          </div>
          {polishSummary && <p className="text-[10.5px] text-zinc-300 leading-snug">{polishSummary}</p>}
          {polishNotes.map((note, idx) => (
            <div key={idx} className="text-[10px] text-zinc-400 flex items-start gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
              <span>{note}</span>
            </div>
          ))}
        </div>
      )}

      {/* Modal Fullscreen da Prévia Final */}
      {fullscreenOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6"
            onClick={() => {
              stopAll();
              setFullscreenOpen(false);
            }}
          >
            <div
              className="w-full max-w-4xl bg-[#09090d] border border-amber-500/40 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800">
                <div className="flex items-center gap-2 min-w-0">
                  <Film className="w-4 h-4 text-amber-400 shrink-0" />
                  <h3 className="text-sm font-black text-white truncate">
                    Checkpoint 2 · Prévia Visual Final ({blocks.length} cenas · {fmtSec(totalDurationSec)})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopAll();
                    setFullscreenOpen(false);
                  }}
                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white transition"
                  title="Fechar Tela Cheia"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderPlayerStage(true)}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
