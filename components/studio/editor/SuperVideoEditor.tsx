'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { doc, getDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  Film,
  Loader2,
  PanelRight,
  Save,
  Shield,
  Sparkles,
} from 'lucide-react';
import { db } from '@/app/lib/firebase';
import {
  LAYER_KIND_META,
  type ExportVariantRecord,
  type KeyframeProperty,
  type LayerTransform,
  type StudioLayerKind,
  type StudioTimelineClip,
  type StudioTimelineProject,
} from '@/types/studio-timeline';
import { EditorClockStore } from '@/lib/studio-editor/clock-store';
import { CommandHistoryStore } from '@/lib/studio-editor/history-store';
import { upsertClipKeyframe } from '@/lib/studio-editor/keyframe-math';
import {
  buildDefaultSuperTracks,
  buildTimelineFromJobData,
  mergeCloudJobIntoTimeline,
} from '@/lib/studio-editor/job-timeline-adapter';
import {
  deserializeEditorAsset,
  type DraggableEditorAsset,
} from '@/lib/studio-editor/dnd-protocol';
import type { StageProxyQuality } from '@/lib/studio-3d/webgl-pool';
import { useAdminTimelineAudioPlayer } from '@/components/admin/studio/useAdminTimelineAudioPlayer';
import SuperEditorShell, { type EditorWorkspacePreset } from './SuperEditorShell';
import type { EditorRailTabId } from './LeftIconRail';
import SuperEditorDrawerHost from './drawers/SuperEditorDrawerHost';
import UniversalStageEngine from './UniversalStageEngine';
import type { SafeZonePreset } from './InteractiveStageOverlay';
import GranularInspectorPanel from './GranularInspectorPanel';
import SuperVideoTimeline from '../timeline/SuperVideoTimeline';
import type { EditorLogEntry } from './panels/JobLogsPanel';

interface SuperVideoEditorProps {
  mode: 'admin' | 'user';
  uid: string;
  brandId: string;
  jobId?: string;
  backHref: string;
  initialProject?: StudioTimelineProject;
}

export default function SuperVideoEditor({
  mode,
  uid,
  brandId,
  jobId,
  backHref,
  initialProject,
}: SuperVideoEditorProps) {
  const seedProject = useMemo<StudioTimelineProject>(
    () =>
      initialProject || {
        id: jobId || `proj_${Date.now()}`,
        title: jobId ? `Trabalho ${jobId}` : 'Novo Projeto de Vídeo',
        totalDurationSec: 24,
        tracks: buildDefaultSuperTracks(),
        clips: [],
        schemaVersion: 2,
        aspectRatio: '9:16',
        fps: 30,
        revisionNumber: 1,
        exportVariants: [],
      },
    [initialProject, jobId]
  );

  const historyRef = useRef<CommandHistoryStore | null>(null);
  if (!historyRef.current) {
    historyRef.current = new CommandHistoryStore(seedProject, jobId || seedProject.id);
  }

  const clockRef = useRef<EditorClockStore | null>(null);
  if (!clockRef.current) {
    clockRef.current = new EditorClockStore({
      durationSec: seedProject.totalDurationSec,
      fps: seedProject.fps || 30,
    });
  }

  const [historyState, setHistoryState] = useState(() => historyRef.current!.getState());
  const [clockState, setClockState] = useState(() => clockRef.current!.getState());
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  const [activeRailTab, setActiveRailTab] = useState<EditorRailTabId | null>('scenes');
  const [showRightInspector, setShowRightInspector] = useState(true);
  const [workspacePreset, setWorkspacePreset] = useState<EditorWorkspacePreset>('editing');
  const [proxyQuality, setProxyQuality] = useState<StageProxyQuality>('half');
  const [safeZone, setSafeZone] = useState<SafeZonePreset>('off');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);

  const [jobStatus, setJobStatus] = useState<string>('ready');
  const [jobProgress, setJobProgress] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [localLogs, setLocalLogs] = useState<EditorLogEntry[]>([]);

  const project = historyState.present;
  const aspectRatio = project.aspectRatio || '9:16';

  const appendLocalLog = useCallback(
    (level: EditorLogEntry['level'], source: string, message: string) => {
      setLocalLogs((prev) => [
        {
          id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: new Date().toLocaleTimeString(),
          level,
          source,
          message,
        },
        ...prev.slice(0, 80),
      ]);
    },
    []
  );

  // Assina HistoryStore e ClockStore
  useEffect(() => {
    const unsubHist = historyRef.current!.subscribe(setHistoryState);
    const unsubState = clockRef.current!.subscribeState(setClockState);
    const unsubTime = clockRef.current!.subscribeTime((t) => setCurrentTimeSec(t));
    return () => {
      unsubHist();
      unsubState();
      unsubTime();
      clockRef.current?.dispose();
    };
  }, []);

  // Mantém duração do clock sincronizada com o projeto
  useEffect(() => {
    clockRef.current?.setDuration(project.totalDurationSec || 24);
  }, [project.totalDurationSec]);

  // Motor Web Audio Multi-Bus (Auto-Ducking + Seek instantâneo + VU Meter)
  const { testSingleClip, getMeterLevels } = useAdminTimelineAudioPlayer({
    project,
    currentTimeSec,
    isPlaying: clockState.isPlaying,
    playbackRate: clockState.playbackRate,
  });

  // Sync Ao Vivo com o Job Cloud no Firestore (Montagem Progressiva + Escudo userLocked)
  useEffect(() => {
    if (!uid || !brandId || !jobId) return;
    const jobRef = doc(db, 'users', uid, 'brands', brandId, 'jobs', jobId);
    const unsub = onSnapshot(jobRef, async (snap: { exists: () => boolean; data: () => unknown }) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      setJobStatus(String(data.status || 'queued'));
      setJobProgress(Number(data.progress || 0));

      if (data.timelineProject && typeof data.timelineProject === 'object') {
        const incoming = data.timelineProject as StudioTimelineProject;
        const merged = mergeCloudJobIntoTimeline(historyRef.current!.getProject(), incoming);
        historyRef.current!.replaceSilent(merged, false);
        return;
      }

      let rawScenes =
        (data.scenes as Array<Record<string, unknown>>) ||
        (data.plannedScenes as Array<Record<string, unknown>>) ||
        [];

      if (rawScenes.length === 0 && (data.planId || data.plannedJobId)) {
        const pid = String(data.planId || data.plannedJobId);
        const planSnap = await getDoc(doc(db, 'users', uid, 'brands', brandId, 'plans', pid)).catch(() => null);
        if (planSnap?.exists()) {
          const pData = planSnap.data() as Record<string, unknown>;
          rawScenes =
            (pData.scenes as Array<Record<string, unknown>>) ||
            (pData.blocks as Array<Record<string, unknown>>) ||
            [];
        }
      }

      if (rawScenes.length > 0) {
        const built = buildTimelineFromJobData({
          id: jobId,
          title: String(data.title || `Trabalho ${jobId}`),
          aspectRatio:
            data.aspectRatio === '16:9' || data.aspectRatio === '1:1' || data.aspectRatio === '9:16'
              ? data.aspectRatio
              : '9:16',
          scenes: rawScenes,
          narrationAudioUrl:
            typeof data.narrationAudioUrl === 'string' ? data.narrationAudioUrl : undefined,
          bgmAudioUrl: typeof data.bgmAudioUrl === 'string' ? data.bgmAudioUrl : undefined,
        });
        const merged = mergeCloudJobIntoTimeline(historyRef.current!.getProject(), built);
        historyRef.current!.replaceSilent(merged, false);
      }
    });
    return () => unsub();
  }, [uid, brandId, jobId]);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  // Inserção de ativo (Drag-and-Drop ou clique no +)
  const insertEditorAsset = useCallback(
    (asset: DraggableEditorAsset, targetTrackId?: string, atSec?: number) => {
      const timeSec = atSec ?? currentTimeSec;

      if (asset.kind === 'transition') {
        if (!selectedClipId) {
          appendLocalLog('warn', 'Transição', 'Selecione um clipe na timeline para aplicar a transição.');
          return;
        }
        historyRef.current!.commit(
          (draft) => ({
            ...draft,
            clips: draft.clips.map((c) =>
              c.id === selectedClipId
                ? {
                    ...c,
                    inTransition: {
                      transitionId: asset.transitionId || asset.id,
                      durationSec: asset.durationSec || 0.46,
                      autoSfx: true,
                    },
                  }
                : c
            ),
          }),
          `Aplicar transição ${asset.label}`
        );
        return;
      }

      historyRef.current!.commit((draft) => {
        const track =
          draft.tracks.find((t) => t.id === targetTrackId) ||
          draft.tracks.find((t) => t.kind === asset.kind) ||
          draft.tracks[0];

        const dur = Math.max(0.5, asset.durationSec || 4);
        const newClip: StudioTimelineClip = {
          id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          trackId: track.id,
          kind: asset.kind as StudioLayerKind,
          label: asset.label,
          startSec: Number(Math.max(0, timeSec).toFixed(3)),
          durationSec: dur,
          effectId: asset.effectId,
          worldId: asset.worldId,
          characterId: asset.characterId,
          propId: asset.propId,
          assetId: asset.assetId,
          mediaUrl: asset.mediaUrl,
          audioUrl: asset.audioUrl,
          model3dUrl: asset.model3dUrl,
          sfxRole: asset.sfxRole,
          variables: asset.variables || {},
          generation: { status: 'ready', userLocked: true },
        };

        const endSec = newClip.startSec + newClip.durationSec;
        return {
          ...draft,
          totalDurationSec: Math.max(draft.totalDurationSec, Number((endSec + 1).toFixed(2))),
          clips: [...draft.clips, newClip],
        };
      }, `Adicionar ${asset.label}`);
    },
    [currentTimeSec, selectedClipId, appendLocalLog]
  );

  const handleSaveCloud = async () => {
    if (!uid || !brandId || !jobId) return;
    setSaving(true);
    try {
      const current = historyRef.current!.getProject();
      const nextRev = (current.revisionNumber || 1) + 1;
      const toSave: StudioTimelineProject = { ...current, revisionNumber: nextRev };
      await updateDoc(doc(db, 'users', uid, 'brands', brandId, 'jobs', jobId), {
        timelineProject: toSave,
        aspectRatio: toSave.aspectRatio || '9:16',
      });
      historyRef.current!.replaceSilent(toSave, false);
      historyRef.current!.markSaved();
      setSavedToast(true);
      appendLocalLog('success', 'Nuvem', `Timeline salva na nuvem (revisão #${nextRev}).`);
      setTimeout(() => setSavedToast(false), 2000);
    } catch (err) {
      appendLocalLog('error', 'Nuvem', err instanceof Error ? err.message : 'Erro ao salvar timeline.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportVariant = async () => {
    setExporting(true);
    try {
      const current = historyRef.current!.getProject();
      const variantNum = (current.exportVariants?.length || 0) + 1;
      const newVariant: ExportVariantRecord = {
        id: `var_${Date.now()}`,
        label: `Variante #${variantNum} (${aspectRatio})`,
        aspectRatio,
        fps: current.fps || 30,
        revisionNumber: current.revisionNumber || 1,
        status: 'queued',
        progressPct: 0,
        createdAt: new Date().toISOString(),
      };

      historyRef.current!.commit(
        (draft) => ({
          ...draft,
          exportVariants: [newVariant, ...(draft.exportVariants || [])],
        }),
        `Criar ${newVariant.label}`
      );

      if (uid && brandId && jobId) {
        await updateDoc(doc(db, 'users', uid, 'brands', brandId, 'jobs', jobId), {
          timelineProject: historyRef.current!.getProject(),
        });
      }

      appendLocalLog(
        'info',
        'Exportar MP4',
        `${newVariant.label} enfileirada sob comando explícito do usuário.`
      );
      setShowRightInspector(true);
      setSelectedClipId(null);
    } finally {
      setExporting(false);
    }
  };

  const handleTriggerGranularAi = async (
    clip: StudioTimelineClip | null,
    actionId: string,
    label: string
  ) => {
    if (!clip) {
      appendLocalLog('warn', 'IA Granular', 'Selecione um clipe na timeline primeiro.');
      return;
    }
    appendLocalLog('info', 'IA Granular', `Disparando "${label}" no clipe "${clip.label}"...`);
    try {
      const res = await fetch('/api/studio/editor/granular-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid,
          brandId,
          jobId,
          clipId: clip.id,
          actionId,
          prompt: label,
          currentVariables: clip.variables,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        appendLocalLog('success', 'IA Granular', data.message || `Concluído: ${label}`);
      } else {
        appendLocalLog('error', 'IA Granular', data.error || 'Falha na ação cirúrgica.');
      }
    } catch {
      appendLocalLog('error', 'IA Granular', 'Erro de rede ao acionar cirurgia IA.');
    }
  };

  const topBar = (
    <header className="h-12 px-3 border-b border-zinc-800/90 bg-[#08080b] flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href={backHref}
          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xs font-black text-white truncate">{project.title}</h1>
            <span className="px-1.5 py-0.5 rounded bg-gold-500/15 border border-gold-500/35 text-[9px] font-mono text-gold-300 shrink-0">
              {mode === 'admin' ? 'ADM' : 'STUDIO'} · {jobStatus} {jobProgress}%
            </span>
          </div>
        </div>
      </div>

      {/* Centro: Formato, Proxy, Safe Zones, Workspace */}
      <div className="hidden md:flex items-center gap-1.5">
        <div className="flex items-center gap-0.5 bg-zinc-950 p-0.5 rounded-lg border border-zinc-800">
          {(['9:16', '16:9', '1:1'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() =>
                historyRef.current!.commit((d) => ({ ...d, aspectRatio: r }), `Formato ${r}`)
              }
              className={`px-2 py-1 rounded text-[10px] font-bold transition ${
                aspectRatio === r ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <select
          aria-label="Qualidade Proxy"
          value={proxyQuality}
          onChange={(e) => setProxyQuality(e.target.value as StageProxyQuality)}
          className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300"
        >
          <option value="quarter">Proxy 1/4</option>
          <option value="half">Proxy 1/2</option>
          <option value="full">Full 1:1</option>
        </select>

        <button
          type="button"
          onClick={() =>
            setSafeZone((p) => (p === 'off' ? 'tiktok_reels' : p === 'tiktok_reels' ? 'youtube_16_9' : 'off'))
          }
          title="Alternar Zonas Seguras"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold transition ${
            safeZone !== 'off'
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
          }`}
        >
          <Shield className="w-3 h-3" />
          <span>{safeZone === 'off' ? 'Safe' : safeZone === 'tiktok_reels' ? 'Reels' : 'YT'}</span>
        </button>

        <select
          aria-label="Preset de Workspace"
          value={workspacePreset}
          onChange={(e) => setWorkspacePreset(e.target.value as EditorWorkspacePreset)}
          className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-300"
        >
          <option value="editing">Edição</option>
          <option value="audio">Áudio & Mix</option>
          <option value="3d">3D & Cenário</option>
          <option value="review">Revisão</option>
        </select>
      </div>

      {/* Direita: Salvar + Inspetor + Exportar Variante MP4 */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setShowRightInspector((p) => !p)}
          title="Alternar Inspetor Direito"
          className={`p-1.5 rounded-lg border transition ${
            showRightInspector
              ? 'bg-zinc-800 border-zinc-700 text-gold-300'
              : 'bg-zinc-900 border-zinc-800 text-zinc-400'
          }`}
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>

        {jobId && (
          <button
            type="button"
            onClick={() => void handleSaveCloud()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-100 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : savedToast ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Save className="w-3.5 h-3.5 text-gold-400" />
            )}
            <span>{savedToast ? 'Salvo' : historyState.dirty ? 'Salvar*' : 'Salvo'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleExportVariant()}
          disabled={exporting}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-black text-[11px] font-black shadow shadow-gold-500/20 disabled:opacity-50 transition"
        >
          {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
          <span>Exportar MP4</span>
        </button>
      </div>
    </header>
  );

  return (
    <SuperEditorShell
      topBar={topBar}
      activeRailTab={activeRailTab}
      onSelectRailTab={setActiveRailTab}
      logsAlertCount={localLogs.filter((l) => l.level === 'error').length}
      showRightInspector={showRightInspector}
      workspacePreset={workspacePreset}
      leftDrawer={
        activeRailTab ? (
          <SuperEditorDrawerHost
            activeTab={activeRailTab}
            project={project}
            currentTimeSec={currentTimeSec}
            selectedClipId={selectedClipId}
            uid={uid}
            jobId={jobId}
            localLogs={localLogs}
            onClearLocalLogs={() => setLocalLogs([])}
            onSeek={(t) => clockRef.current!.seek(t)}
            onJumpToScene={(clip) => {
              setSelectedClipId(clip.id);
              clockRef.current!.seek(clip.startSec);
            }}
            onAddAssetAtPlayhead={(asset) => insertEditorAsset(asset)}
            onTriggerGranularAi={(actId, label) => void handleTriggerGranularAi(selectedClip, actId, label)}
          />
        ) : null
      }
      centerStage={
        <UniversalStageEngine
          project={project}
          currentTimeSec={currentTimeSec}
          isPlaying={clockState.isPlaying}
          playbackRate={clockState.playbackRate}
          loopEnabled={clockState.loopEnabled}
          selectedClipId={selectedClipId}
          aspectRatio={aspectRatio}
          proxyQuality={proxyQuality}
          safeZone={safeZone}
          getMeterLevels={getMeterLevels}
          onSelectClip={setSelectedClipId}
          onChangeClipTransform={(clipId, next: LayerTransform) =>
            historyRef.current!.commit(
              (draft) => ({
                ...draft,
                clips: draft.clips.map((c) =>
                  c.id === clipId
                    ? { ...c, transform: next, generation: { ...(c.generation || { status: 'ready' }), userLocked: true } }
                    : c
                ),
              }),
              'Mover / Escalar no Palco'
            )
          }
          onTogglePlay={() => clockRef.current!.togglePlay()}
          onSeek={(t) => clockRef.current!.seek(t)}
          onStepFrames={(d) => clockRef.current!.stepFrames(d)}
          onChangePlaybackRate={(r) => clockRef.current!.setPlaybackRate(r)}
          onToggleLoop={() => clockRef.current!.setLoopEnabled(!clockState.loopEnabled)}
        />
      }
      rightInspector={
        <GranularInspectorPanel
          project={project}
          selectedClip={selectedClip}
          currentTimeSec={currentTimeSec}
          onUpdateClip={(clipId, updater, label) =>
            historyRef.current!.commit(
              (draft) => ({
                ...draft,
                clips: draft.clips.map((c) => (c.id === clipId ? updater(c) : c)),
              }),
              label || 'Editar Clipe'
            )
          }
          onDeleteClip={(clipId) => {
            historyRef.current!.commit(
              (draft) => ({ ...draft, clips: draft.clips.filter((c) => c.id !== clipId) }),
              'Excluir Clipe'
            );
            setSelectedClipId(null);
          }}
          onDuplicateClip={(clipId) =>
            historyRef.current!.commit((draft) => {
              const src = draft.clips.find((c) => c.id === clipId);
              if (!src) return draft;
              const copy: StudioTimelineClip = {
                ...src,
                id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                startSec: Number((src.startSec + src.durationSec + 0.1).toFixed(3)),
              };
              return { ...draft, clips: [...draft.clips, copy] };
            }, 'Duplicar Clipe')
          }
          onAddKeyframeAtPlayhead={(clipId, prop: KeyframeProperty) =>
            historyRef.current!.commit(
              (draft) => ({
                ...draft,
                clips: draft.clips.map((c) => {
                  if (c.id !== clipId) return c;
                  const offset = Math.max(0, currentTimeSec - c.startSec);
                  const val =
                    prop === 'opacity'
                      ? c.transform?.opacity ?? 1
                      : prop === 'scaleX'
                        ? c.transform?.scaleX ?? 1
                        : prop === 'x'
                          ? c.transform?.x ?? 0
                          : prop === 'y'
                            ? c.transform?.y ?? 0
                            : prop === 'rotationDeg'
                              ? c.transform?.rotationDeg ?? 0
                              : c.volume ?? 1;
                  return upsertClipKeyframe(c, prop, offset, val);
                }),
              }),
              `Keyframe ${prop}`
            )
          }
          onTestAudioClip={testSingleClip}
          onUpdateBrandPaletteLock={(lock) =>
            historyRef.current!.commit((d) => ({ ...d, brandPaletteLock: lock }), 'Brand Palette Lock')
          }
          onTriggerGranularAi={(clip, actId, label) => void handleTriggerGranularAi(clip, actId, label)}
          onTriggerExportVariant={() => void handleExportVariant()}
        />
      }
      bottomTimeline={
        <SuperVideoTimeline
          project={project}
          currentTimeSec={currentTimeSec}
          isPlaying={clockState.isPlaying}
          selectedClipId={selectedClipId}
          canUndo={historyRef.current!.canUndo()}
          canRedo={historyRef.current!.canRedo()}
          onSeek={(t) => clockRef.current!.seek(t)}
          onTogglePlay={() => clockRef.current!.togglePlay()}
          onSelectClip={(id) => setSelectedClipId(id)}
          onUndo={() => historyRef.current!.undo()}
          onRedo={() => historyRef.current!.redo()}
          onUpdateClipTiming={(clipId, startSec, durationSec) =>
            historyRef.current!.replaceSilent(
              {
                ...historyRef.current!.getProject(),
                clips: historyRef.current!.getProject().clips.map((c) =>
                  c.id === clipId
                    ? {
                        ...c,
                        startSec,
                        durationSec,
                        generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
                      }
                    : c
                ),
              },
              true
            )
          }
          onSplitClipAtPlayhead={(clipId, splitSec) =>
            historyRef.current!.commit((draft) => {
              const target = draft.clips.find((c) => c.id === clipId);
              if (!target || splitSec <= target.startSec + 0.1 || splitSec >= target.startSec + target.durationSec - 0.1) {
                return draft;
              }
              const leftDur = Number((splitSec - target.startSec).toFixed(3));
              const rightDur = Number((target.durationSec - leftDur).toFixed(3));
              const rightClip: StudioTimelineClip = {
                ...target,
                id: `clip_${Date.now()}_b`,
                startSec: splitSec,
                durationSec: rightDur,
              };
              return {
                ...draft,
                clips: [
                  ...draft.clips.map((c) => (c.id === clipId ? { ...c, durationSec: leftDur } : c)),
                  rightClip,
                ],
              };
            }, 'Cortar Clipe')
          }
          onDuplicateClip={(clipId) =>
            historyRef.current!.commit((draft) => {
              const src = draft.clips.find((c) => c.id === clipId);
              if (!src) return draft;
              return {
                ...draft,
                clips: [
                  ...draft.clips,
                  { ...src, id: `clip_${Date.now()}_dup`, startSec: Number((src.startSec + 0.5).toFixed(3)) },
                ],
              };
            }, 'Duplicar Clipe')
          }
          onDeleteClip={(clipId) => {
            historyRef.current!.commit(
              (draft) => ({ ...draft, clips: draft.clips.filter((c) => c.id !== clipId) }),
              'Excluir Clipe'
            );
            setSelectedClipId(null);
          }}
          onToggleTrackVisibility={(trackId) =>
            historyRef.current!.commit(
              (d) => ({
                ...d,
                tracks: d.tracks.map((t) => (t.id === trackId ? { ...t, visible: !t.visible } : t)),
              }),
              'Visibilidade da Pista'
            )
          }
          onToggleTrackLock={(trackId) =>
            historyRef.current!.commit(
              (d) => ({
                ...d,
                tracks: d.tracks.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)),
              }),
              'Travar Pista'
            )
          }
          onToggleTrackMute={(trackId) =>
            historyRef.current!.commit(
              (d) => ({
                ...d,
                tracks: d.tracks.map((t) => (t.id === trackId ? { ...t, muted: !t.muted } : t)),
              }),
              'Mutar Pista'
            )
          }
          onToggleTrackSolo={(trackId) =>
            historyRef.current!.commit(
              (d) => ({
                ...d,
                tracks: d.tracks.map((t) => (t.id === trackId ? { ...t, solo: !t.solo } : t)),
              }),
              'Solo Pista'
            )
          }
          onAddTrack={(kind) =>
            historyRef.current!.commit((d) => {
              const meta = LAYER_KIND_META[kind];
              const count = d.tracks.filter((t) => t.kind === kind).length + 1;
              return {
                ...d,
                tracks: [
                  ...d.tracks,
                  {
                    id: `tr_${kind}_${Date.now()}`,
                    code: `${meta.prefix}${count}`,
                    name: `${meta.defaultTrackName} ${count}`,
                    kind,
                    order: d.tracks.length,
                    visible: true,
                    locked: false,
                    muted: false,
                  },
                ],
              };
            }, `Nova pista ${kind}`)
          }
          onRemoveTransition={(clipId) =>
            historyRef.current!.commit(
              (d) => ({
                ...d,
                clips: d.clips.map((c) => (c.id === clipId ? { ...c, inTransition: undefined } : c)),
              }),
              'Remover Transição'
            )
          }
          onDropAsset={(raw, trackId, timeSec) => {
            const parsed = deserializeEditorAsset(raw);
            if (parsed) insertEditorAsset(parsed, trackId, timeSec);
          }}
          onTestAudioClip={testSingleClip}
        />
      }
    />
  );
}
