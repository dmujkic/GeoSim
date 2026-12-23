import { IDBFactory } from 'fake-indexeddb';
import type { SaveGame } from '@geosim/engine';
import { LocalSaveRepository } from './local-save-repository';
import { MemorySaveRepository } from './memory-save-repository';
import { sortSaves, type AppSaveRepository } from './save-repository';

const save = (saveId: string, updatedAt: string, choices = 0): SaveGame => ({
  format: 1,
  saveId,
  playerId: 'p1',
  phase: 1,
  startMode: 'historical',
  contentVersion: 'test-1',
  choices: Array.from({ length: choices }, (_, i) => ({ eventId: `e${i}`, optionId: 'o' })),
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt,
});

describe('sortSaves', () => {
  it('puts the most recently updated save first, then orders by id', () => {
    const a = save('a', '2026-12-20T10:00:00.000Z');
    const b = save('b', '2026-12-20T11:00:00.000Z');
    const c = save('c', '2026-12-20T10:00:00.000Z');
    expect(sortSaves([a, c, b]).map((s) => s.saveId)).toEqual(['b', 'a', 'c']);
  });
});

describe.each([
  ['MemorySaveRepository', () => new MemorySaveRepository(), false],
  ['LocalSaveRepository', () => new LocalSaveRepository(new IDBFactory()), true],
] as const)('%s', (_name, make, persistent) => {
  let repo: AppSaveRepository;
  beforeEach(() => {
    repo = make();
  });

  it('says whether it survives a reload', () => {
    expect(repo.persistent).toBe(persistent);
  });

  it('saves, loads, overwrites and deletes', async () => {
    expect(await repo.list()).toEqual([]);
    expect(await repo.load('a')).toBeUndefined();
    await repo.save(save('a', '2026-12-20T10:00:00.000Z'));
    await repo.save(save('b', '2026-12-20T11:00:00.000Z'));
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['b', 'a']);
    await repo.save(save('a', '2026-12-20T12:00:00.000Z', 2));
    expect((await repo.load('a'))?.choices.length).toBe(2);
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['a', 'b']);
    await repo.delete('a');
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['b']);
  });

  it('hands out copies, so callers cannot change stored saves', async () => {
    const original = save('a', '2026-12-20T10:00:00.000Z', 1);
    await repo.save(original);
    original.choices.push({ eventId: 'x', optionId: 'y' });
    const loaded = await repo.load('a');
    loaded!.choices.push({ eventId: 'z', optionId: 'z' });
    expect((await repo.load('a'))?.choices.length).toBe(1);
  });
});

describe('LocalSaveRepository', () => {
  it('keeps saves across instances on the same database', async () => {
    const factory = new IDBFactory();
    await new LocalSaveRepository(factory).save(save('a', '2026-12-20T10:00:00.000Z'));
    expect((await new LocalSaveRepository(factory).list()).map((s) => s.saveId)).toEqual(['a']);
  });

  it('skips stored records that are not valid saves', async () => {
    const factory = new IDBFactory();
    const repo = new LocalSaveRepository(factory);
    await repo.save(save('a', '2026-12-20T10:00:00.000Z'));
    await repo.save({ ...save('broken', '2026-12-20T11:00:00.000Z'), phase: 0 });
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['a']);
    expect(await repo.load('broken')).toBeUndefined();
  });

  it('rejects when storage cannot be opened, and tries again next time', async () => {
    let attempts = 0;
    const real = new IDBFactory();
    const factory = {
      open: (name: string, version?: number) => {
        attempts++;
        if (attempts === 1) throw new DOMException('denied', 'SecurityError');
        return real.open(name, version);
      },
    } as unknown as IDBFactory;
    const repo = new LocalSaveRepository(factory);
    await expect(repo.list()).rejects.toThrow('denied');
    expect(await repo.list()).toEqual([]);
    expect(attempts).toBe(2);
  });

  it('lets another tab upgrade the database, and reopens when next used', async () => {
    const factory = new IDBFactory();
    const repo = new LocalSaveRepository(factory);
    await repo.save(save('a', '2026-12-20T10:00:00.000Z'));
    await new Promise<void>((resolve, reject) => {
      const req = factory.deleteDatabase('geosim'); // asks open connections to close, as an upgrade does
      req.onsuccess = () => resolve();
      req.onblocked = () => reject(new Error('blocked by the open connection'));
    });
    expect(await repo.list()).toEqual([]);
  });
});
