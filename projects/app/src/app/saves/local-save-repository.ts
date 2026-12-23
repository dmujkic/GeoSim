import { parseSave, type SaveGame } from '@geosim/engine';
import { sortSaves, type AppSaveRepository } from './save-order';

const DB_VERSION = 1;
const STORE = 'saves';

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Browser storage request failed'));
  });
}

/** A stored record that no longer parses (edited by hand, or written by a broken build) is ignored. */
function valid(record: unknown): SaveGame | undefined {
  try {
    return parseSave(record);
  } catch {
    return undefined;
  }
}

/** Saves in the browser's IndexedDB, one record per save keyed by saveId. */
export class LocalSaveRepository implements AppSaveRepository {
  readonly persistent = true;
  private db: Promise<IDBDatabase> | null = null;

  constructor(
    private readonly factory: IDBFactory,
    private readonly name = 'geosim',
  ) {}

  async list(): Promise<SaveGame[]> {
    const records = await this.run('readonly', (store) => store.getAll());
    return sortSaves(records.map(valid).filter((s): s is SaveGame => s !== undefined));
  }

  async load(saveId: string): Promise<SaveGame | undefined> {
    return valid(await this.run('readonly', (store) => store.get(saveId)));
  }

  async save(game: SaveGame): Promise<void> {
    await this.run('readwrite', (store) => store.put(game));
  }

  async delete(saveId: string): Promise<void> {
    await this.run('readwrite', (store) => store.delete(saveId));
  }

  private open(): Promise<IDBDatabase> {
    if (!this.db) {
      const opening = new Promise<IDBDatabase>((resolve, reject) => {
        const req = this.factory.open(this.name, DB_VERSION);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'saveId' });
        req.onsuccess = () => {
          const db = req.result;
          const forget = () => {
            if (this.db === opening) this.db = null;
          };
          // Another tab needs a newer database version, or the browser closed the connection: reopen when next needed.
          db.onversionchange = () => {
            db.close();
            forget();
          };
          db.onclose = forget;
          resolve(db);
        };
        req.onerror = () => reject(req.error ?? new Error('Could not open browser storage'));
        req.onblocked = () => reject(new Error('Browser storage is blocked by another GeoSim tab'));
      });
      // Forget a failed attempt so the next call tries again.
      opening.catch(() => {
        if (this.db === opening) this.db = null;
      });
      this.db = opening;
    }
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.open();
    const tx = db.transaction(STORE, mode);
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Browser storage failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Browser storage was interrupted'));
    });
    const [result] = await Promise.all([done(request(tx.objectStore(STORE))), finished]);
    return result;
  }
}
