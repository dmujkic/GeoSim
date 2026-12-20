import type { SaveGame } from '@geosim/engine';
import { sortSaves, type AppSaveRepository } from './save-order';

/** Keeps saves in memory: the fallback when browser storage is unavailable, and handy in tests. */
export class MemorySaveRepository implements AppSaveRepository {
  readonly persistent = false;
  private readonly saves = new Map<string, SaveGame>();

  async list(): Promise<SaveGame[]> {
    return sortSaves([...this.saves.values()].map((s) => structuredClone(s)));
  }

  async load(saveId: string): Promise<SaveGame | undefined> {
    const save = this.saves.get(saveId);
    return save ? structuredClone(save) : undefined;
  }

  async save(game: SaveGame): Promise<void> {
    this.saves.set(game.saveId, structuredClone(game));
  }

  async delete(saveId: string): Promise<void> {
    this.saves.delete(saveId);
  }
}
