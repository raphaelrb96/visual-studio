'use client';

import React, { useCallback, useEffect, useState } from 'react';
import UnifiedStudioTimeline from './UnifiedStudioTimeline';
import { useStudioTimelineDock } from '@/components/studio/StudioFullscreenPreviewModal';
import type {
  StudioTimelineClip,
  StudioTimelineProject,
  StudioTimelineTrack,
} from '@/types/studio-timeline';
import { resolveSceneSfxCues, type VideoModelRecord } from '@/lib/video-models';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import type { AnimatedTextLayer } from '@/lib/animated-text';
import {
  normalizeEnvironmentPreset,
  resolveEnvironmentPipeline,
  type EnvironmentBlueprint,
} from '@/lib/procedural-world/environments';
import type { ProceduralObjectBlueprint } from '@/lib/procedural-world/objects';
import type { CharacterActionKind, CharacterBlueprint } from '@/lib/procedural-world/characters';
import type { GlobalAudioAssetInfo, VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import type { SyncedWordTiming } from '@/lib/tts-viseme-sync';

export interface PreviewSuperTimelineProps {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
  selectedClipId?: string | null;
  defaultZoomPxPerSec?: number;
  heightClassName?: string;
  /** Quando acoplada no rodapé redimensionável do StudioFullscreenPreviewModal, ocupa 100% da altura disponível */
  fillHeight?: boolean;
  subtitle?: string;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onSelectClip?: (clipId: string | null) => void;
  onTestAudioClip?: (clip: StudioTimelineClip) => void;
}

/**
 * Super Timeline Padronizada em Modo Visualização (v11.2)
 * Réplica fiel da UnifiedStudioTimeline do Editor NLE, acoplada sempre ABAIXO
 * do palco/celular de prévia em TODOS os modais de detalhe animados da plataforma.
 */
export default function PreviewSuperTimeline({
  project,
  currentTimeSec,
  isPlaying,
  selectedClipId = null,
  defaultZoomPxPerSec = 90,
  heightClassName = 'h-[245px]',
  fillHeight = false,
  subtitle,
  onSeek,
  onTogglePlay,
  onSelectClip,
  onTestAudioClip,
}: PreviewSuperTimelineProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(selectedClipId);
  const [zoom, setZoom] = useState<number>(defaultZoomPxPerSec);
  const dock = useStudioTimelineDock();

  useEffect(() => {
    setInternalSelectedId(selectedClipId);
  }, [selectedClipId]);

  useEffect(() => {
    setZoom(defaultZoomPxPerSec);
  }, [defaultZoomPxPerSec, project.id]);

  const handleSelect = (clipId: string | null) => {
    setInternalSelectedId(clipId);
    onSelectClip?.(clipId);
  };

  return (
    <div
      data-super-timeline-preview="v11.4"
      data-timeline-project-id={project.id}
      className={
        fillHeight
          ? 'w-full h-full min-h-0 bg-[#050505] overflow-hidden flex flex-col'
          : 'w-full rounded-2xl border border-zinc-800 bg-[#050505] overflow-hidden shadow-xl flex flex-col'
      }
    >
      <div className={fillHeight ? 'flex-1 min-h-0 w-full' : `${heightClassName} w-full`}>
        <UnifiedStudioTimeline
          project={project}
          currentTimeSec={currentTimeSec}
          isPlaying={isPlaying}
          selectedClipId={internalSelectedId}
          zoomPxPerSec={zoom}
          viewOnly={true}
          collapsed={dock?.collapsed}
          onToggleCollapse={dock?.toggleCollapse}
          onSeek={onSeek}
          onTogglePlay={onTogglePlay}
          onSelectClip={handleSelect}
          onChangeZoom={setZoom}
          onTestAudioClip={onTestAudioClip}
        />
      </div>
    </div>
  );
}

/**
 * Clock reutilizável (60fps) para dirigir prévias controladas + Super Timeline sincronizada.
 */
export function usePreviewPlaybackClock(
  durationSec: number,
  activeKey: string | null,
  loop = true
) {
  const safeDur = Math.max(1, durationSec);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    setCurrentTimeSec(0);
    setIsPlaying(Boolean(activeKey));
  }, [activeKey]);

  useEffect(() => {
    if (!activeKey || !isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      setCurrentTimeSec((prev) => {
        const next = prev + dt;
        if (next >= safeDur) {
          if (loop) return next % safeDur;
          setIsPlaying(false);
          return safeDur;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeKey, isPlaying, safeDur, loop]);

  const seek = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(safeDur, timeSec));
      setCurrentTimeSec(clamped);
    },
    [safeDur]
  );

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && currentTimeSec >= safeDur - 0.03) {
        setCurrentTimeSec(0);
      }
      return !prev;
    });
  }, [currentTimeSec, safeDur]);

  return {
    currentTimeSec,
    isPlaying,
    setCurrentTimeSec,
    setIsPlaying,
    seek,
    togglePlay,
  };
}

// ============================================================================
// BUILDERS PADRONIZADOS PARA CADA MÓDULO DO STUDIO
// ============================================================================

export function buildModelPreviewTimeline(
  model: VideoModelRecord,
  effectsMap: Map<string, VideoEffectItem> = new Map(),
  globalAudioById: Record<string, GlobalAudioAssetInfo> = {},
  globalAudioByRole: Record<string, GlobalAudioAssetInfo> = {}
): StudioTimelineProject {
  const tracks: StudioTimelineTrack[] = [];
  const clips: StudioTimelineClip[] = [];

  const hasWorlds = model.scenes.some((s) => Boolean(s.worldId));
  const hasChars = model.scenes.some((s) => (s.characterBindings?.length || 0) > 0);
  const hasProps = model.scenes.some((s) => (s.propBindings?.length || 0) > 0);
  const hasNarration = model.scenes.some((s) => Boolean(s.narrationText && s.narrationText.trim()));

  let order = 0;
  const addTrack = (id: string, code: string, name: string, kind: StudioTimelineTrack['kind']) => {
    tracks.push({
      id,
      code,
      name,
      kind,
      order: order++,
      visible: true,
      locked: true,
      muted: false,
    });
  };

  const snap30 = (sec: number) => Math.max(0, Math.round(sec * 30) / 30);

  // Empacota qualquer tipo de clip em múltiplas camadas (lanes) sem sobreposição
  const packClipsIntoLanes = (
    items: Array<Omit<StudioTimelineClip, 'trackId'>>,
    baseId: string,
    codePrefix: string,
    baseName: string,
    kind: StudioTimelineTrack['kind'],
    startCodeNum = 1
  ) => {
    if (items.length === 0) return;
    const sorted = [...items].sort((a, b) => a.startSec - b.startSec);
    const laneEndTimes: number[] = [];
    const laneTrackIds: string[] = [];

    for (const item of sorted) {
      let laneIdx = laneEndTimes.findIndex((endSec) => item.startSec >= endSec - 0.015);
      if (laneIdx === -1) {
        laneIdx = laneEndTimes.length;
        const codeNum = startCodeNum + laneIdx;
        const tid = laneIdx === 0 ? baseId : `${baseId}_${laneIdx + 1}`;
        const label = laneIdx === 0 ? baseName : `${baseName} (Camada ${laneIdx + 1})`;
        addTrack(tid, `${codePrefix}${codeNum}`, label, kind);
        laneTrackIds.push(tid);
        laneEndTimes.push(0);
      }
      laneEndTimes[laneIdx] = item.startSec + item.durationSec;
      clips.push({
        ...item,
        trackId: laneTrackIds[laneIdx],
      });
    }
  };

  // Extrai sub-elementos visuais granulados (30fps) separando Mídia/Imagem, Textos simultâneos (Gancho, Título, Subtítulo) e Efeitos
  const decomposeSceneVisualClips = (
    sc: VideoModelRecord['scenes'][number],
    idx: number,
    fx: VideoEffectItem | undefined,
    sceneStart: number,
    sceneDur: number
  ) => {
    const html = fx?.htmlTemplate || '';
    const gsapCode = fx?.gsapTimeline || '';

    // Helper para estimar o instante de entrada (at) de um seletor no gsapTimeline
    const findEnterSec = (selectors: string[], fallbackAt: number): number => {
      for (const sel of selectors) {
        const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rx = new RegExp(`tl\\.(?:fromTo|from|to)\\([^)]*${esc}[^)]*\\)\\s*(?:,\\s*([0-9.]+))?`, 'i');
        const m = gsapCode.match(rx);
        if (m && m[1] !== undefined) {
          const val = Number(m[1]);
          if (Number.isFinite(val)) return Math.max(0, Math.min(sceneDur - 0.25, val));
        }
      }
      return Math.max(0, Math.min(sceneDur - 0.25, fallbackAt));
    };

    const fxAny = fx as (VideoEffectItem & {
      timelineLayers?: Array<{ label?: string; name?: string; startSec?: number; endSec?: number; durationSec?: number; role?: string; kind?: string }>;
    }) | undefined;

    // 1) Imagens / Capa Hero / Mídia de Fundo no DOM do efeito (camadas M1, M2...)
    const mediaSlotRegex = /data-media-slot=["']([^"']+)["']/gi;
    const foundSlots = new Set<string>();
    let slotMatch: RegExpExecArray | null;
    while ((slotMatch = mediaSlotRegex.exec(html)) !== null) {
      foundSlots.add(slotMatch[1]);
    }
    if (foundSlots.size === 0 && /fx-media-box|fx-bg-media|<img/i.test(html)) {
      foundSlots.add('hero');
    }
    let mOffset = 0;
    foundSlots.forEach((slotName) => {
      const enterAt = slotName === 'bg' ? 0 : findEnterSec([`[data-media-slot="${slotName}"]`, '.fx-media-box', '.fx-sticker'], 0.08 + mOffset * 0.08);
      pendingMediaClips.push({
        id: `mdl_med_${idx}_${slotName}`,
        kind: 'media',
        label: slotName === 'bg' ? `Fundo (${sc.order})` : `Imagem ${slotName} (${sc.order})`,
        startSec: snap30(sceneStart + enterAt),
        durationSec: snap30(Math.max(0.3, sceneDur - enterAt)),
        sceneIndex: idx,
        effectId: sc.effectId,
        variables: { slot: slotName },
      });
      mOffset++;
    });

    // 2) Elementos de texto simultâneos no DOM do efeito (Gancho/Pill, Título, Subtítulo, CTA) -> camadas T1..Tn
    if (/<[^>]*class=["'][^"']*(?:fx-pill|fx-badge)[^"']*["']|<small/i.test(html)) {
      const enterAt = findEnterSec(['.fx-pill', '.fx-badge', 'small'], 0.05);
      pendingTextClips.push({
        id: `mdl_el_hook_${idx}`,
        kind: 'text',
        label: `Gancho · ${(sc.act || 'HOOK').toUpperCase()}`,
        startSec: snap30(sceneStart + enterAt),
        durationSec: snap30(Math.max(0.3, sceneDur - enterAt)),
        sceneIndex: idx,
        variables: { role: 'hook' },
      });
    }

    if (/<h1|<h2|class=["'][^"']*fx-title[^"']*["']/i.test(html) || sc.headline) {
      const enterAt = findEnterSec(['.fx-title', 'h1', 'h2'], 0.12);
      pendingTextClips.push({
        id: `mdl_el_title_${idx}`,
        kind: 'text',
        label: `Título · ${(sc.headline || sc.title || 'Headline').slice(0, 32)}`,
        startSec: snap30(sceneStart + enterAt),
        durationSec: snap30(Math.max(0.3, sceneDur - enterAt)),
        sceneIndex: idx,
        variables: { role: 'title' },
      });
    }

    if (/<p[\s>]|class=["'][^"']*fx-muted[^"']*["']/i.test(html) || sc.caption) {
      const enterAt = findEnterSec(['.fx-muted', 'p'], 0.22);
      pendingTextClips.push({
        id: `mdl_el_sub_${idx}`,
        kind: 'text',
        label: `Subtítulo · ${(sc.caption || sc.title || 'Texto').slice(0, 32)}`,
        startSec: snap30(sceneStart + enterAt),
        durationSec: snap30(Math.max(0.3, sceneDur - enterAt)),
        sceneIndex: idx,
        variables: { role: 'subtitle' },
      });
    }

    if (/class=["'][^"']*(?:fx-cta|fx-btn)[^"']*["']/i.test(html)) {
      const enterAt = findEnterSec(['.fx-cta', '.fx-btn'], 0.34);
      pendingTextClips.push({
        id: `mdl_el_cta_${idx}`,
        kind: 'text',
        label: `CTA · Botão Ação (${sc.order})`,
        startSec: snap30(sceneStart + enterAt),
        durationSec: snap30(Math.max(0.3, sceneDur - enterAt)),
        sceneIndex: idx,
        variables: { role: 'cta' },
      });
    }

    // 3) Camadas de Efeito / Animação: prioriza decomposição granular real do gsapTimeline (com split de seletores e stagger)
    // quando houver mais elementos animados que o resumo de timelineLayers
    const parsedTweens: Array<{ sel: string; at: number; end: number }> = [];
    const tweenRegex = /tl\.(?:fromTo|from|to)\(\s*(['"`][^'"`]+['"`])\s*,([\s\S]*?)\)\s*(?:,\s*([0-9.]+))?/g;
    let match: RegExpExecArray | null;
    let mIdx = 0;
    while ((match = tweenRegex.exec(gsapCode)) !== null && mIdx < 24) {
      const rawSel = match[1].replace(/['"`]/g, '').trim();
      const body = match[2] || '';
      const baseAt = Math.max(0, Math.min(sceneDur - 0.15, Number(match[3] ?? mIdx * 0.18)));
      const staggerMatch = body.match(/stagger\s*:\s*([0-9.]+)/);
      const staggerSec = staggerMatch ? Number(staggerMatch[1]) : 0.08;
      const isExit = /opacity\s*:\s*0\b/.test(body) && !/from/.test(match[0].slice(0, 8));
      const durMatch = body.match(/duration\s*:\s*([0-9.]+)/);
      const tweenDur = durMatch ? Number(durMatch[1]) : 0.45;

      const subSelectors = rawSel
        .split(',')
        .map((s) => s.replace(/^#fx-root\s*/, '').trim())
        .filter(Boolean);

      subSelectors.forEach((sel, sIdx) => {
        const enterAt = Math.max(0, Math.min(sceneDur - 0.15, baseAt + sIdx * staggerSec));
        const endAt = isExit ? Math.min(sceneDur, enterAt + tweenDur) : sceneDur;
        parsedTweens.push({ sel, at: enterAt, end: endAt });
      });
      mIdx++;
    }

    const timelineLayersCount = fxAny?.timelineLayers?.length || 0;
    if (parsedTweens.length >= Math.max(1, timelineLayersCount)) {
      parsedTweens.forEach((tw, tIdx) => {
        const lowerSel = tw.sel.toLowerCase();
        const clipStart = snap30(sceneStart + tw.at);
        const clipDur = snap30(Math.max(0.25, tw.end - tw.at));

        if (/media|img|bg|photo|frame/.test(lowerSel) && !/card|col/.test(lowerSel)) {
          pendingMediaClips.push({
            id: `mdl_tw_m_${idx}_${tIdx}`,
            kind: 'media',
            label: `${sc.order}.${tIdx + 1} ${tw.sel}`,
            startSec: clipStart,
            durationSec: clipDur,
            sceneIndex: idx,
            effectId: sc.effectId,
            variables: { selector: tw.sel },
          });
        } else if (/title|sub|pill|badge|head|txt|text|label|loupe|chip|word/.test(lowerSel)) {
          pendingTextClips.push({
            id: `mdl_tw_t_${idx}_${tIdx}`,
            kind: 'text',
            label: `${sc.order}.${tIdx + 1} ${tw.sel}`,
            startSec: clipStart,
            durationSec: clipDur,
            sceneIndex: idx,
            effectId: sc.effectId,
            variables: { selector: tw.sel },
          });
        } else {
          pendingFxClips.push({
            id: `mdl_fx_${idx}_g${tIdx}`,
            kind: 'effect',
            label: `${sc.order}.${tIdx + 1} ${tw.sel}`,
            startSec: clipStart,
            durationSec: clipDur,
            sceneIndex: idx,
            effectId: sc.effectId,
            detail: sc.act,
            variables: { headline: sc.headline || sc.title, selector: tw.sel },
          });
        }
      });
      return;
    }

    if (fxAny?.timelineLayers && Array.isArray(fxAny.timelineLayers) && fxAny.timelineLayers.length > 0) {
      fxAny.timelineLayers.forEach((layer, lIdx) => {
        const lRec = layer as { label?: string; name?: string; startSec?: number; endSec?: number; durationSec?: number; role?: string; kind?: string };
        const relStart = Math.max(0, Number(lRec.startSec ?? 0));
        const rawDur =
          typeof lRec.durationSec === 'number'
            ? lRec.durationSec
            : typeof lRec.endSec === 'number'
              ? lRec.endSec - relStart
              : Math.max(0.35, sceneDur - relStart);
        const clampedDur = Math.max(1 / 30, Math.min(sceneDur - relStart, rawDur));
        if (relStart < sceneDur - 0.03) {
          pendingFxClips.push({
            id: `mdl_fx_${idx}_l${lIdx}`,
            kind: 'effect',
            label: `${sc.order}.${lIdx + 1} ${lRec.label || lRec.name || sc.title}`,
            startSec: snap30(sceneStart + relStart),
            durationSec: snap30(clampedDur),
            sceneIndex: idx,
            effectId: sc.effectId,
            detail: lRec.role || lRec.kind || sc.act,
            variables: { headline: sc.headline || sc.title },
          });
        }
      });
      return;
    }

    pendingFxClips.push({
      id: `mdl_fx_${idx}`,
      kind: 'effect',
      label: `${sc.order}. ${sc.title} (${sc.effectId})`,
      startSec: snap30(sceneStart),
      durationSec: snap30(sceneDur),
      sceneIndex: idx,
      effectId: sc.effectId,
      detail: sc.act,
      variables: { headline: sc.headline || sc.title },
    });
  };

  if (hasWorlds) addTrack('trk_world', 'W1', 'Ambientes 2D', 'world');

  const pendingMediaClips: Array<Omit<StudioTimelineClip, 'trackId'>> = [];
  const pendingFxClips: Array<Omit<StudioTimelineClip, 'trackId'>> = [];
  const pendingObjClips: Array<Omit<StudioTimelineClip, 'trackId'>> = [];
  const pendingCharClips: Array<Omit<StudioTimelineClip, 'trackId'>> = [];
  const pendingTextClips: Array<Omit<StudioTimelineClip, 'trackId'>> = [];

  if (hasNarration) {
    addTrack('trk_voice', 'A1', 'Narração PT-BR (Voz)', 'audio');
  }

  type PendingSfxClip = {
    clip: Omit<StudioTimelineClip, 'trackId'>;
    category: 'impact' | 'ui';
  };
  const pendingSfx: PendingSfxClip[] = [];

  const classifySfxCategory = (role?: string, label?: string): 'impact' | 'ui' => {
    const raw = `${role || ''} ${label || ''}`.toLowerCase();
    if (
      /whoosh|swoosh|swipe|sweep|impact|punch|slam|hit|boom|bass|riser|zoom|transition|stamp|thud|drop|cinematic|cut/.test(
        raw
      )
    ) {
      return 'impact';
    }
    return 'ui';
  };

  model.scenes.forEach((sc, idx) => {
    const start = Number(sc.startSec || 0);
    const dur = Math.max(0.5, Number(sc.durationSec || 5));

    if (hasWorlds && sc.worldId) {
      clips.push({
        id: `mdl_w_${idx}`,
        trackId: 'trk_world',
        kind: 'world',
        label: sc.worldId,
        startSec: start,
        durationSec: dur,
        sceneIndex: idx,
        worldId: sc.worldId,
        variables: { worldId: sc.worldId },
      });
    }

    const fx = effectsMap.get(sc.effectId);
    decomposeSceneVisualClips(sc, idx, fx, start, dur);

    if (hasProps && sc.propBindings?.length) {
      sc.propBindings.forEach((pb, pIdx) => {
        pendingObjClips.push({
          id: `mdl_ob_${idx}_${pIdx}`,
          kind: 'object',
          label: pb.propId,
          startSec: snap30(start),
          durationSec: snap30(dur),
          sceneIndex: idx,
          propId: pb.propId,
          variables: { propId: pb.propId, motionPreset: pb.motionPreset || 'float', transparentBackground: true },
        });
      });
    }

    if (hasChars && sc.characterBindings?.length) {
      sc.characterBindings.forEach((cb, cIdx) => {
        pendingCharClips.push({
          id: `mdl_ch_${idx}_${cIdx}`,
          kind: 'character',
          label: `${cb.characterId} · ${cb.action}`,
          startSec: snap30(start),
          durationSec: snap30(dur),
          sceneIndex: idx,
          characterId: cb.characterId,
          variables: { characterId: cb.characterId, action: cb.action, transparentBackground: true },
        });
      });
    }

    const customTexts = sc.animatedTextLayers || [];
    if (customTexts.length > 0) {
      customTexts.forEach((tl, tIdx) => {
        const tStart = start + Math.max(0, tl.timing?.startSec || 0);
        const tDur = Math.max(0.3, (tl.timing?.endSec || dur) - (tl.timing?.startSec || 0));
        pendingTextClips.push({
          id: `mdl_txt_${idx}_${tIdx}`,
          kind: 'text',
          label: tl.text.slice(0, 36),
          startSec: snap30(tStart),
          durationSec: snap30(Math.min(dur, tDur)),
          sceneIndex: idx,
          variables: { text: tl.text, themeId: tl.themeId },
        });
      });
    } else if (sc.narrationWords && sc.narrationWords.length > 0) {
      // Granulariza legendas em blocos reais de 3 palavras sincronizados à fala (30fps)
      const words = sc.narrationWords;
      for (let w = 0; w < words.length; w += 3) {
        const chunk = words.slice(w, w + 3);
        const wStart = start + Math.max(0, chunk[0].startSec || 0);
        const wEnd = start + Math.min(dur, chunk[chunk.length - 1].endSec || (chunk[0].startSec + 0.6));
        const wDur = Math.max(0.2, wEnd - wStart);
        pendingTextClips.push({
          id: `mdl_txt_${idx}_w${w}`,
          kind: 'text',
          label: chunk.map((c) => c.word).join(' '),
          startSec: snap30(wStart),
          durationSec: snap30(wDur),
          sceneIndex: idx,
          variables: { text: chunk.map((c) => c.word).join(' ') },
        });
      }
    } else if (sc.narrationText || sc.headline) {
      pendingTextClips.push({
        id: `mdl_txt_${idx}`,
        kind: 'text',
        label: (sc.narrationText || sc.headline || sc.title).slice(0, 40),
        startSec: snap30(start + 0.1),
        durationSec: snap30(Math.max(0.5, dur - 0.2)),
        sceneIndex: idx,
        variables: { text: sc.narrationText || sc.headline || sc.title },
      });
    }

    if (hasNarration && sc.narrationText && sc.narrationText.trim()) {
      const voiceDur = sc.narrationDurationSec
        ? Math.min(dur - 0.05, sc.narrationDurationSec)
        : Math.max(0.6, dur - 0.1);
      clips.push({
        id: `mdl_voice_${idx}`,
        trackId: 'trk_voice',
        kind: 'audio',
        label: `🎙️ Cena ${sc.order}: ${sc.narrationText.slice(0, 38)}`,
        startSec: snap30(start),
        durationSec: snap30(Math.max(0.6, voiceDur)),
        sceneIndex: idx,
        sfxRole: 'narration-pt-br',
        audioUrl: sc.narrationAudioUrl,
        volume: 0.96,
        variables: {
          narrationText: sc.narrationText,
          voice: sc.narrationVoice || 'pt-BR-FranciscaNeural',
          modelId: model.id,
          sceneOrder: sc.order,
        },
      });
    }

    const cues = resolveSceneSfxCues(sc, fx);
    cues.forEach((cue, qIdx) => {
      const asset =
        (cue.sfxAssetId && globalAudioById[cue.sfxAssetId]) ||
        globalAudioByRole[(cue.sfxRole || '').toLowerCase()] ||
        null;
      const cueLabel = asset?.filename || cue.label || cue.sfxRole || 'sfx';
      pendingSfx.push({
        category: classifySfxCategory(cue.sfxRole, cueLabel),
        clip: {
          id: `mdl_sfx_${idx}_${qIdx}`,
          kind: 'audio',
          label: cueLabel,
          startSec: Number((start + (cue.offsetSec || 0)).toFixed(3)),
          durationSec: Math.max(0.26, Number(cue.maxDurationSec || 0.5)),
          sceneIndex: idx,
          assetId: cue.sfxAssetId || asset?.id,
          audioUrl: asset?.url,
          sfxRole: cue.sfxRole,
          volume: cue.vol ?? 0.36,
          variables: { sfxRole: cue.sfxRole },
        },
      });
    });
  });

  // Empacota todas as camadas visuais granuladas sem sobreposição (30fps · camadas infinitas)
  packClipsIntoLanes(pendingMediaClips, 'trk_media', 'M', 'Imagens & Mídia', 'media', 1);
  packClipsIntoLanes(pendingFxClips, 'trk_fx', 'FX', 'Efeitos Visuais', 'effect', 1);
  if (hasProps) packClipsIntoLanes(pendingObjClips, 'trk_obj', 'OB', 'Objetos 2D', 'object', 1);
  if (hasChars) packClipsIntoLanes(pendingCharClips, 'trk_char', 'CH', 'Personagens 2D', 'character', 1);
  packClipsIntoLanes(pendingTextClips, 'trk_txt', 'T', 'Textos & Legendas', 'text', 1);

  // Distribui os SFX por categoria e empacota automaticamente sem jamais sobrepor dois áudios na mesma camada
  const packCategoryIntoLanes = (
    items: PendingSfxClip[],
    baseId: string,
    baseName: string,
    nextCodeNum: () => number
  ) => {
    if (items.length === 0) return;
    const sorted = [...items].sort((a, b) => a.clip.startSec - b.clip.startSec);
    const laneEndTimes: number[] = [];
    const laneTrackIds: string[] = [];

    for (const item of sorted) {
      let laneIdx = laneEndTimes.findIndex((endSec) => item.clip.startSec >= endSec - 0.015);
      if (laneIdx === -1) {
        laneIdx = laneEndTimes.length;
        const codeNum = nextCodeNum();
        const tid = laneIdx === 0 ? baseId : `${baseId}_${laneIdx + 1}`;
        const label = laneIdx === 0 ? baseName : `${baseName} (Camada ${laneIdx + 1})`;
        addTrack(tid, `A${codeNum}`, label, 'audio');
        laneTrackIds.push(tid);
        laneEndTimes.push(0);
      }
      laneEndTimes[laneIdx] = item.clip.startSec + item.clip.durationSec;
      clips.push({
        ...item.clip,
        trackId: laneTrackIds[laneIdx],
      });
    }
  };

  let audioCodeCursor = hasNarration ? 2 : 1;
  const allocAudioCode = () => audioCodeCursor++;

  const impactSfx = pendingSfx.filter((p) => p.category === 'impact');
  const uiSfx = pendingSfx.filter((p) => p.category === 'ui');

  packCategoryIntoLanes(impactSfx, 'trk_sfx_impact', 'SFX Transição & Impacto', allocAudioCode);
  packCategoryIntoLanes(uiSfx, 'trk_sfx_ui', 'SFX Interface & Destaque', allocAudioCode);

  // Garante pelo menos duas faixas de áudio no mínimo quando o modelo possui SFX sem divisão natural
  if (!hasNarration && impactSfx.length === 0 && uiSfx.length === 0) {
    addTrack('trk_sfx_impact', 'A1', 'SFX Transição & Impacto', 'audio');
  }

  return {
    id: `preview-model-${model.id}`,
    title: model.name,
    totalDurationSec: Math.max(5, model.totalDurationSec || 60),
    tracks,
    clips,
  };
}

export function buildStylePreviewTimeline(
  style: VisualStyleRecord,
  characterName: string,
  previewMode: 'scene2d' | 'effect',
  effectName?: string,
  durationSec = 6
): StudioTimelineProject {
  const dur = Math.max(2, durationSec);
  if (previewMode === 'effect') {
    return {
      id: `preview-style-fx-${style.id}`,
      title: `${style.name} + ${effectName || 'Efeito'}`,
      totalDurationSec: dur,
      tracks: [
        { id: 'st_skin', code: 'W1', name: `Skin CSS · ${style.name}`, kind: 'world', order: 0, visible: true, locked: true, muted: false },
        { id: 'st_fx', code: 'FX1', name: `Efeito · ${effectName || 'Ativo'}`, kind: 'effect', order: 1, visible: true, locked: true, muted: false },
        { id: 'st_l5', code: 'M1', name: `Atmosfera L5 · ${style.surfaceFx.material}`, kind: 'media', order: 2, visible: true, locked: true, muted: false },
      ],
      clips: [
        { id: 'st_c1', trackId: 'st_skin', kind: 'world', label: `Design System (${style.family})`, startSec: 0, durationSec: dur, variables: {} },
        { id: 'st_c2', trackId: 'st_fx', kind: 'effect', label: effectName || 'Efeito Visual', startSec: 0.1, durationSec: Math.max(0.5, dur - 0.1), variables: {} },
        { id: 'st_c3', trackId: 'st_l5', kind: 'media', label: `${style.surfaceFx.textureOverlay} · ${style.surfaceFx.motionFeel}`, startSec: 0, durationSec: dur, variables: {} },
      ],
    };
  }

  return {
    id: `preview-style-2d-${style.id}`,
    title: `${style.name} · Cena 2D Viva`,
    totalDurationSec: dur,
    tracks: [
      { id: 'st_bg', code: 'W1', name: `Cenário & Janela (${style.name})`, kind: 'world', order: 0, visible: true, locked: true, muted: false },
      { id: 'st_ch', code: 'CH1', name: `Protagonista · ${characterName}`, kind: 'character', order: 1, visible: true, locked: true, muted: false },
      { id: 'st_ob', code: 'OB1', name: 'Mesa 2D + Xícara + Vapor', kind: 'object', order: 2, visible: true, locked: true, muted: false },
      { id: 'st_l5', code: 'FX1', name: `Shader & Atmosfera (${style.surfaceFx.motionFeel})`, kind: 'effect', order: 3, visible: true, locked: true, muted: false },
    ],
    clips: [
      { id: 'st_bg_c', trackId: 'st_bg', kind: 'world', label: `Backdrop ${style.surfaceFx.material}`, startSec: 0, durationSec: dur, variables: {} },
      { id: 'st_ch_c', trackId: 'st_ch', kind: 'character', label: `${characterName} (wave-hand)`, startSec: 0, durationSec: dur, variables: {} },
      { id: 'st_ob_c1', trackId: 'st_ob', kind: 'object', label: 'Empurrão Xícara #1', startSec: 0.2, durationSec: 2.2, variables: {} },
      { id: 'st_ob_c2', trackId: 'st_ob', kind: 'object', label: 'Empurrão Xícara #2', startSec: 3.1, durationSec: 2.2, variables: {} },
      { id: 'st_l5_c', trackId: 'st_l5', kind: 'effect', label: `${style.surfaceFx.textureOverlay} · ${style.tokens.borderStyle}`, startSec: 0, durationSec: dur, variables: {} },
    ],
  };
}

export function buildAnimatedTextPreviewTimeline(
  layer: AnimatedTextLayer,
  title: string,
  durationSec: number,
  syncedWords?: SyncedWordTiming[]
): StudioTimelineProject {
  const dur = Math.max(2.5, durationSec || layer.timing.endSec || 4.5);
  const start = Math.max(0, layer.timing.startSec || 0);
  const end = Math.min(dur, Math.max(start + 0.6, layer.timing.endSec || dur - 0.15));
  const enterDur = Math.min(0.65, (end - start) * 0.22);
  const exitDur = Math.min(0.5, (end - start) * 0.18);
  const emphasisStart = start + enterDur;
  const emphasisDur = Math.max(0.3, end - start - enterDur - exitDur);

  const tracks: StudioTimelineTrack[] = [
    { id: 'txt_main', code: 'T1', name: `Camada (${layer.kind})`, kind: 'text', order: 0, visible: true, locked: true, muted: false },
    { id: 'txt_phases', code: 'FX1', name: 'Fases (Entrada / Ênfase / Saída)', kind: 'effect', order: 1, visible: true, locked: true, muted: false },
  ];

  const clips: StudioTimelineClip[] = [
    {
      id: 'txt_main_clip',
      trackId: 'txt_main',
      kind: 'text',
      label: (layer.text || title).slice(0, 48),
      startSec: start,
      durationSec: Math.max(0.4, end - start),
      variables: { themeId: layer.themeId, syncMode: layer.sync.mode },
    },
    {
      id: 'txt_phase_in',
      trackId: 'txt_phases',
      kind: 'effect',
      label: `Entrada: ${layer.animation.enterFx}`,
      startSec: start,
      durationSec: enterDur,
      variables: {},
    },
    {
      id: 'txt_phase_mid',
      trackId: 'txt_phases',
      kind: 'effect',
      label: `Ênfase: ${layer.animation.emphasisFx}`,
      startSec: emphasisStart,
      durationSec: emphasisDur,
      variables: {},
    },
    {
      id: 'txt_phase_out',
      trackId: 'txt_phases',
      kind: 'effect',
      label: `Saída: ${layer.animation.exitFx}`,
      startSec: Math.max(emphasisStart + emphasisDur, end - exitDur),
      durationSec: exitDur,
      variables: {},
    },
  ];

  if (syncedWords && syncedWords.length > 0) {
    tracks.push({
      id: 'txt_words',
      code: 'A1',
      name: `Voz / Palavras (${syncedWords.length})`,
      kind: 'audio',
      order: 2,
      visible: true,
      locked: true,
      muted: false,
    });
    syncedWords.slice(0, 24).forEach((w, idx) => {
      clips.push({
        id: `txt_w_${idx}`,
        trackId: 'txt_words',
        kind: 'audio',
        label: w.word,
        startSec: Number(w.startSec.toFixed(3)),
        durationSec: Math.max(0.18, Number((w.endSec - w.startSec).toFixed(3))),
        variables: {},
      });
    });
  } else if (layer.sync.sfxAssetId || layer.sync.mode === 'sfx-cue') {
    tracks.push({
      id: 'txt_sfx',
      code: 'A1',
      name: 'Gatilho SFX Sincronizado',
      kind: 'audio',
      order: 2,
      visible: true,
      locked: true,
      muted: false,
    });
    clips.push({
      id: 'txt_sfx_cue',
      trackId: 'txt_sfx',
      kind: 'audio',
      label: layer.sync.sfxAssetId || 'sfx-cue',
      startSec: start + (layer.sync.offsetSec || 0),
      durationSec: 0.45,
      assetId: layer.sync.sfxAssetId,
      variables: {},
    });
  }

  return {
    id: `preview-text-${layer.id}`,
    title,
    totalDurationSec: dur,
    tracks,
    clips,
  };
}

export function buildWorldPreviewTimeline(
  world: EnvironmentBlueprint,
  durationSec = 8
): StudioTimelineProject {
  const dur = Math.max(3, durationSec);
  const pipe = resolveEnvironmentPipeline(world, normalizeEnvironmentPreset(world.preset));
  const weatherLabel = pipe.weather.enabled && pipe.weather.kind !== 'none' ? pipe.weather.kind : 'desligado';
  const postLabel = pipe.postProcessing.enabled ? `${pipe.postProcessing.lut} · bloom ${Math.round(pipe.postProcessing.bloom * 100)}%` : 'desligado';
  return {
    id: `preview-world-${world.id}`,
    title: world.name,
    totalDurationSec: dur,
    tracks: [
      { id: 'w_bg', code: 'W1', name: `1–4 Model · Cor · Textura (${pipe.texture.kind}) · Shading`, kind: 'world', order: 0, visible: true, locked: true, muted: false },
      { id: 'w_light', code: 'FX1', name: `5–6 Lighting (${pipe.lighting.mood}) + Fog`, kind: 'effect', order: 1, visible: true, locked: true, muted: false },
      { id: 'w_pt', code: 'OB1', name: `7 Rain / Clima (${weatherLabel})`, kind: 'object', order: 2, visible: true, locked: true, muted: false },
      { id: 'w_post', code: 'FX2', name: `8 Post-Processing (${pipe.postProcessing.lut})`, kind: 'effect', order: 3, visible: true, locked: true, muted: false },
    ],
    clips: [
      {
        id: 'w_c1',
        trackId: 'w_bg',
        kind: 'world',
        label: `${world.name} · ${pipe.shading.mode} · ${world.cameraMove || 'dolly-in'}`,
        startSec: 0,
        durationSec: dur,
        worldId: world.id,
        variables: {},
      },
      {
        id: 'w_c2',
        trackId: 'w_light',
        kind: 'effect',
        label: `Luz ${pipe.lighting.enabled ? pipe.lighting.direction : 'OFF'} · Fog ${pipe.fog.enabled ? `${Math.round(pipe.fog.density * 100)}%` : 'OFF'}`,
        startSec: 0,
        durationSec: dur,
        variables: { endPosX: 52, endScale: 1.08 },
      },
      {
        id: 'w_c3',
        trackId: 'w_pt',
        kind: 'object',
        label: `Clima: ${weatherLabel}${pipe.weather.floorSplashes && (pipe.weather.kind === 'rain' || pipe.weather.kind === 'heavy-rain') ? ' + respingos no piso' : ''}`,
        startSec: 0.1,
        durationSec: Math.max(0.5, dur - 0.1),
        variables: {},
      },
      {
        id: 'w_c4',
        trackId: 'w_post',
        kind: 'effect',
        label: `Post: ${postLabel}`,
        startSec: 0,
        durationSec: dur,
        variables: {},
      },
    ],
  };
}

export function buildObjectPreviewTimeline(
  obj: ProceduralObjectBlueprint,
  durationSec = 6
): StudioTimelineProject {
  const dur = Math.max(2, durationSec);
  const isStatic = obj.motionBehavior === 'static';
  return {
    id: `preview-obj-${obj.id}`,
    title: obj.name || obj.label,
    totalDurationSec: dur,
    tracks: [
      { id: 'ob_main', code: 'OB1', name: `Objeto 2D (${obj.kind})`, kind: 'object', order: 0, visible: true, locked: true, muted: false },
      { id: 'ob_fx', code: 'FX1', name: `Movimento (${isStatic ? 'static' : obj.motionPreset || 'float'})`, kind: 'effect', order: 1, visible: true, locked: true, muted: false },
    ],
    clips: [
      { id: 'ob_c1', trackId: 'ob_main', kind: 'object', label: obj.name || obj.label, startSec: 0, durationSec: dur, propId: obj.id, variables: {} },
      {
        id: 'ob_c2',
        trackId: 'ob_fx',
        kind: 'effect',
        label: isStatic ? 'Objeto Estático (0 movimento)' : `Preset: ${obj.motionPreset || 'float'} + micro-animação SVG`,
        startSec: 0,
        durationSec: dur,
        variables: isStatic ? {} : { endScale: 1.04 },
      },
    ],
  };
}

export function buildCharacterPreviewTimeline(
  char: CharacterBlueprint,
  action: CharacterActionKind,
  isSpeaking: boolean,
  durationSec = 6
): StudioTimelineProject {
  const dur = Math.max(2, durationSec);
  return {
    id: `preview-char-${char.id}`,
    title: char.name,
    totalDurationSec: dur,
    tracks: [
      { id: 'ch_rig', code: 'CH1', name: `Personagem 2D (${char.framing || 'full-body-rig'})`, kind: 'character', order: 0, visible: true, locked: true, muted: false },
      { id: 'ch_act', code: 'FX1', name: `Ação IK/FK (${action})`, kind: 'effect', order: 1, visible: true, locked: true, muted: false },
      { id: 'ch_lip', code: 'A1', name: 'Lip-Sync (6 Visemas PT-BR)', kind: 'audio', order: 2, visible: true, locked: true, muted: false },
    ],
    clips: [
      { id: 'ch_c1', trackId: 'ch_rig', kind: 'character', label: `${char.name} · ${char.expression || 'happy'}`, startSec: 0, durationSec: dur, characterId: char.id, variables: {} },
      { id: 'ch_c2', trackId: 'ch_act', kind: 'effect', label: `Ciclo: ${action}`, startSec: 0, durationSec: dur, variables: { endPosY: 54 } },
      {
        id: 'ch_c3',
        trackId: 'ch_lip',
        kind: 'audio',
        label: isSpeaking ? 'Visemas Ativos (AA · EE · IH · OH · OU)' : 'Silêncio (SIL)',
        startSec: 0.15,
        durationSec: Math.max(0.5, dur - 0.3),
        variables: {},
      },
    ],
  };
}
