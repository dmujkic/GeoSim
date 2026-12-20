import { compareIds, type SaveGame, type SaveRepository } from '@geosim/engine';

export interface AppSaveRepository extends SaveRepository {
  /** False when saves only last until the page is closed. */
  readonly persistent: boolean;
}

/** Most recently updated first; ties ordered by id so the list never jumps around. */
export function sortSaves(saves: SaveGame[]): SaveGame[] {
  return [...saves].sort((a, b) => (a.updatedAt === b.updatedAt ? compareIds(a.saveId, b.saveId) : a.updatedAt < b.updatedAt ? 1 : -1));
}
