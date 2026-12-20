import { Injectable, inject, signal } from '@angular/core';
import { exportTimeline, importTimeline, SAVE_FORMAT, type SaveGame, type Timeline } from '@geosim/engine';
import { MemorySaveRepository } from './memory-save-repository';
import { SAVE_REPOSITORY, type AppSaveRepository } from './save-repository';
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

  async refresh(): Promise<void> {
    try {
      this._saves.set(await this.repo.list());
    } catch {
      this.fallBack();
      this._saves.set(await this.repo.list());
    }
  }

  /** Writes a save and refreshes the list. If browser storage fails, carries on in memory. */
  async persist(save: SaveGame): Promise<void> {
    try {
      await this.repo.save(save);
    } catch {
      this.fallBack();
      await this.repo.save(save);
    }
    await this.refresh();
  }

  async remove(saveId: string): Promise<void> {
    try {
      await this.repo.delete(saveId);
    } catch {
      this.fallBack();
    }
    await this.refresh();
  }

  create(phase: number, startMode: 'historical' | 'continue', contentVersion: string, previousSaveId?: string): SaveGame {
    const now = new Date().toISOString();
    return {
      format: SAVE_FORMAT,
      saveId: crypto.randomUUID(),
      playerId: this.playerId,
      phase,
      startMode,
      ...(previousSaveId ? { previousSaveId } : {}),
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

  /** Checks a timeline file, stores all of its saves and returns the last one. Throws SaveFormatError. */
  async importText(text: string): Promise<SaveGame> {
    const timeline = importTimeline(text);
    for (const save of timeline) {
      try {
        await this.repo.save(save);
      } catch {
        this.fallBack();
        await this.repo.save(save);
      }
    }
    await this.refresh();
    return timeline[timeline.length - 1] as SaveGame;
  }

  private fallBack(): void {
    if (!this.repo.persistent) return;
    this.repo = new MemorySaveRepository();
    this._persistent.set(false);
  }
}
