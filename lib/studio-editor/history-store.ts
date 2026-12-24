import type { StudioTimelineProject } from '@/types/studio-timeline';

/**
 * CommandHistoryStore (v13.0) — Pilha de Undo/Redo de 100 níveis + Crash Recovery.
 * Garante edições granulares seguras com rastreamento de rótulo de ação (ex.: "Mover SFX", "Trocar Efeito").
 */

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  snapshot: StudioTimelineProject;
}

export interface HistoryState {
  present: StudioTimelineProject;
  past: HistoryEntry[];
  future: HistoryEntry[];
  dirty: boolean;
  lastSavedAt: number | null;
}

type HistoryListener = (state: HistoryState) => void;

const MAX_HISTORY_DEPTH = 100;

function cloneProject(project: StudioTimelineProject): StudioTimelineProject {
  if (typeof structuredClone === 'function') {
    return structuredClone(project);
  }
  return JSON.parse(JSON.stringify(project)) as StudioTimelineProject;
}

export class CommandHistoryStore {
  private state: HistoryState;
  private listeners = new Set<HistoryListener>();
  private recoveryKey: string | null;
  private transactionBaseSnapshot: StudioTimelineProject | null = null;

  constructor(initialProject: StudioTimelineProject, recoveryKey?: string | null) {
    this.recoveryKey = recoveryKey || null;
    this.state = {
      present: cloneProject(initialProject),
      past: [],
      future: [],
      dirty: false,
      lastSavedAt: null,
    };
  }

  getState(): HistoryState {
    return this.state;
  }

  getProject(): StudioTimelineProject {
    return this.state.present;
  }

  canUndo(): boolean {
    return this.state.past.length > 0;
  }

  canRedo(): boolean {
    return this.state.future.length > 0;
  }

  subscribe(listener: HistoryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const fn of this.listeners) {
      fn(this.state);
    }
    this.persistRecoveryDraft();
  }

  /**
   * Aplica uma nova versão do projeto registrando o estado anterior na pilha Undo.
   */
  commit(
    updater: (draft: StudioTimelineProject) => StudioTimelineProject,
    label = 'Edição na timeline'
  ) {
    const prevSnapshot = cloneProject(this.state.present);
    const nextProject = updater(cloneProject(this.state.present));
    const entry: HistoryEntry = {
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      timestamp: Date.now(),
      snapshot: prevSnapshot,
    };

    const nextPast = [...this.state.past, entry].slice(-MAX_HISTORY_DEPTH);
    this.state = {
      ...this.state,
      present: nextProject,
      past: nextPast,
      future: [],
      dirty: true,
    };
    this.emit();
  }

  /**
   * Inicia uma transação contínua (ex.: drag/trim na timeline ou gizmo no palco).
   * Permite atualizar frames intermediários via `replaceSilent` e consolidar tudo
   * em um único passo atômico de Undo/Redo ao chamar `commitTransaction(label)`.
   */
  beginTransaction(): void {
    if (!this.transactionBaseSnapshot) {
      this.transactionBaseSnapshot = cloneProject(this.state.present);
    }
  }

  isInTransaction(): boolean {
    return this.transactionBaseSnapshot !== null;
  }

  commitTransaction(label = 'Edição contínua'): void {
    if (!this.transactionBaseSnapshot) return;
    const base = this.transactionBaseSnapshot;
    this.transactionBaseSnapshot = null;

    // Evita empilhar no histórico se nada mudou efetivamente
    if (JSON.stringify(base) === JSON.stringify(this.state.present)) {
      return;
    }

    const entry: HistoryEntry = {
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      timestamp: Date.now(),
      snapshot: base,
    };

    const nextPast = [...this.state.past, entry].slice(-MAX_HISTORY_DEPTH);
    this.state = {
      ...this.state,
      past: nextPast,
      future: [],
      dirty: true,
    };
    this.emit();
  }

  cancelTransaction(): void {
    if (!this.transactionBaseSnapshot) return;
    const base = this.transactionBaseSnapshot;
    this.transactionBaseSnapshot = null;
    this.state = {
      ...this.state,
      present: base,
    };
    this.emit();
  }

  /**
   * Atualiza o estado presente sem empilhar no Undo (ideal para merge em tempo real de Job Cloud
   * ou frames intermediários de drag antes do mouseup).
   */
  replaceSilent(nextProject: StudioTimelineProject, markDirty = false) {
    this.state = {
      ...this.state,
      present: cloneProject(nextProject),
      dirty: markDirty ? true : this.state.dirty,
    };
    this.emit();
  }

  undo() {
    if (this.state.past.length === 0) return;
    const pastCopy = [...this.state.past];
    const last = pastCopy.pop()!;
    const redoEntry: HistoryEntry = {
      id: `redo_${Date.now()}`,
      label: last.label,
      timestamp: Date.now(),
      snapshot: cloneProject(this.state.present),
    };
    this.state = {
      ...this.state,
      present: cloneProject(last.snapshot),
      past: pastCopy,
      future: [redoEntry, ...this.state.future].slice(0, MAX_HISTORY_DEPTH),
      dirty: true,
    };
    this.emit();
  }

  redo() {
    if (this.state.future.length === 0) return;
    const [next, ...restFuture] = this.state.future;
    const undoEntry: HistoryEntry = {
      id: `undo_${Date.now()}`,
      label: next.label,
      timestamp: Date.now(),
      snapshot: cloneProject(this.state.present),
    };
    this.state = {
      ...this.state,
      present: cloneProject(next.snapshot),
      past: [...this.state.past, undoEntry].slice(-MAX_HISTORY_DEPTH),
      future: restFuture,
      dirty: true,
    };
    this.emit();
  }

  markSaved() {
    this.state = {
      ...this.state,
      dirty: false,
      lastSavedAt: Date.now(),
    };
    this.clearRecoveryDraft();
    this.emit();
  }

  private persistRecoveryDraft() {
    if (!this.recoveryKey || typeof window === 'undefined' || !this.state.dirty) return;
    try {
      window.sessionStorage.setItem(
        `vt_editor_recovery:${this.recoveryKey}`,
        JSON.stringify({
          savedAt: Date.now(),
          project: this.state.present,
        })
      );
    } catch {
      // ignora quota excedida no sessionStorage
    }
  }

  clearRecoveryDraft() {
    if (!this.recoveryKey || typeof window === 'undefined') return;
    try {
      window.sessionStorage.removeItem(`vt_editor_recovery:${this.recoveryKey}`);
    } catch {
      // ignore
    }
  }

  static readRecoveryDraft(recoveryKey: string): { savedAt: number; project: StudioTimelineProject } | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(`vt_editor_recovery:${recoveryKey}`);
      if (!raw) return null;
      return JSON.parse(raw) as { savedAt: number; project: StudioTimelineProject };
    } catch {
      return null;
    }
  }
}
