import { InjectionToken } from '@angular/core';
import { LocalSaveRepository } from './local-save-repository';
import { MemorySaveRepository } from './memory-save-repository';
import type { AppSaveRepository } from './save-order';

export { sortSaves, type AppSaveRepository } from './save-order';

/** Where saves live. Defaults to IndexedDB, or to memory when the browser has no IndexedDB. */
export const SAVE_REPOSITORY = new InjectionToken<AppSaveRepository>('SAVE_REPOSITORY', {
  providedIn: 'root',
  factory: () => (typeof indexedDB === 'undefined' ? new MemorySaveRepository() : new LocalSaveRepository(indexedDB)),
});
