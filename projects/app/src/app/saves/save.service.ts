import { Injectable, inject, signal } from '@angular/core';
import { exportTimeline, importTimeline, SAVE_FORMAT, WORLD_RULES, type SaveGame, type Timeline } from '@geosim/engine';
import { MemorySaveRepository } from './memory-save-repository';
import { SAVE_REPOSITORY, sortSaves, type AppSaveRepository } from './save-repository';
import { timelineOf } from './save-summary';

const PLAYER_KEY = 'geosim.playerId';

function loadPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(PLAYER_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export interface TimelineFile {
  filename: string;
  text: string;
}

/** A timeline read from a file, and the local saves that storing it as it is would overwrite. */
export interface TimelineImport {
  timeline: Timeline;
  conflicts: SaveGame[];
}

/** Whether replacing `mine` by `theirs` would lose decisions: it does unless `theirs` only plays on from `mine`. */
function losesDecisions(mine: SaveGame, theirs: SaveGame): boolean {
  return mine.choices.some((c, i) => c.eventId !== theirs.choices[i]?.eventId || c.optionId !== theirs.choices[i]?.optionId);
}

@Injectable({ providedIn: 'root' })
export class SaveService {
  private repo: AppSaveRepository = inject(SAVE_REPOSITORY);
  private readonly _saves = signal<SaveGame[]>([]);
  private readonly _persistent = signal(this.repo.persistent);

  /** Every save, most recently updated first, as of the last refresh. */
  readonly saves = this._saves.asReadonly();
  /** False when saves only last until the page is closed (no usable browser storage). */
  readonly persistent = this._persistent.asReadonly();
  /** Anonymous id kept in this browser; linked to an account once a backend exists (spec §9). */
  readonly playerId = loadPlayerId();

  /** Counts writes, so a list read before a write never replaces what that write put in `saves`. */
  private writes = 0;

  async refresh(): Promise<void> {
    const writes = this.writes;
    let list: SaveGame[];
    try {
      list = await this.repo.list();
    } catch {
      await this.fallBack();
      list = await this.repo.list();
    }
    if (writes === this.writes) this._saves.set(list);
  }

  /** Writes a save and refreshes the list. If browser storage fails, carries on in memory. */
  async persist(save: SaveGame): Promise<void> {
    await this.write([save]);
  }

  async remove(saveId: string): Promise<void> {
    this.writes++;
    this._saves.update((saves) => saves.filter((s) => s.saveId !== saveId));
    try {
      await this.repo.delete(saveId);
    } catch {
      await this.fallBack();
    }
    await this.refresh();
  }

  create(phase: number, startMode: 'historical' | 'continue', contentVersion: string, previousSaveId?: string, role?: string): SaveGame {
    const now = new Date().toISOString();
    return {
      format: SAVE_FORMAT,
      rules: WORLD_RULES,
      saveId: crypto.randomUUID(),
      playerId: this.playerId,
      phase,
      startMode,
      ...(previousSaveId ? { previousSaveId } : {}),
      ...(role ? { role } : {}),
      contentVersion,
      choices: [],
      createdAt: now,
      updatedAt: now,
    };
  }

  /** The save and the earlier saves it continues, oldest first (from the last refreshed list). */
  timeline(saveId: string): Timeline {
    return timelineOf(this.saves(), saveId);
  }

  exportTimeline(saveId: string): TimelineFile {
    const timeline = this.timeline(saveId);
    const last = timeline[timeline.length - 1] as SaveGame;
    return { filename: `geosim-phase${last.phase}-${last.updatedAt.slice(0, 10)}.json`, text: exportTimeline(timeline) };
  }

  /** Reads a timeline file and finds the local saves that storing it would overwrite. Stores nothing. Throws SaveFormatError. */
  async readImport(text: string): Promise<TimelineImport> {
    const timeline = importTimeline(text);
    await this.refresh();
    const local = new Map(this.saves().map((s) => [s.saveId, s]));
    const conflicts = timeline.map((s) => local.get(s.saveId)).filter((mine, i): mine is SaveGame => mine !== undefined && losesDecisions(mine, timeline[i] as SaveGame));
    return { timeline, conflicts };
  }

  /**
   * Stores an imported timeline and returns its last save. 'copy' leaves the local saves it conflicts with
   * alone: those saves, and the ones continuing them, are stored under new ids.
   */
  async storeImport({ timeline, conflicts }: TimelineImport, mode: 'replace' | 'copy'): Promise<SaveGame> {
    const ids = new Map<string, string>();
    const stored = timeline.map((save): SaveGame => {
      const previous = save.previousSaveId === undefined ? undefined : ids.get(save.previousSaveId);
      if (mode === 'replace' || (previous === undefined && !conflicts.some((c) => c.saveId === save.saveId))) return save;
      const saveId = crypto.randomUUID();
      ids.set(save.saveId, saveId);
      return { ...save, saveId, ...(previous === undefined ? {} : { previousSaveId: previous }) };
    });
    await this.write(stored);
    return stored[stored.length - 1] as SaveGame;
  }

  private async write(saves: SaveGame[]): Promise<void> {
    this.writes++;
    const written = new Set(saves.map((s) => s.saveId));
    this._saves.update((all) => sortSaves([...saves, ...all.filter((s) => !written.has(s.saveId))]));
    try {
      for (const save of saves) await this.repo.save(save);
    } catch {
      await this.fallBack(); // takes over everything in the list, these saves included
    }
    await this.refresh();
  }

  /** Browser storage failed: carry on in memory with every save known so far. */
  private async fallBack(): Promise<void> {
    if (!this.repo.persistent) return;
    const memory = new MemorySaveRepository();
    this.repo = memory;
    this._persistent.set(false);
    for (const save of this.saves()) await memory.save(save);
  }
}
