import { TestBed } from '@angular/core/testing';
import type { SaveGame } from '@geosim/engine';
import { MemorySaveRepository } from './memory-save-repository';
import { SAVE_REPOSITORY, type AppSaveRepository } from './save-repository';
import { SaveService } from './save.service';

class FailingRepository implements AppSaveRepository {
  readonly persistent = true;
  list = (): Promise<SaveGame[]> => Promise.reject(new Error('denied'));
  load = (): Promise<SaveGame | undefined> => Promise.reject(new Error('denied'));
  save = (): Promise<void> => Promise.reject(new Error('denied'));
  delete = (): Promise<void> => Promise.reject(new Error('denied'));
}

function setup(repo: AppSaveRepository = new MemorySaveRepository()): SaveService {
  TestBed.configureTestingModule({ providers: [{ provide: SAVE_REPOSITORY, useValue: repo }] });
  return TestBed.inject(SaveService);
}

describe('SaveService', () => {
  beforeEach(() => localStorage.clear());

  it('keeps one anonymous player id per browser', () => {
    const first = setup().playerId;
    TestBed.resetTestingModule();
    expect(setup().playerId).toBe(first);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('creates new saves for this player', () => {
    const saves = setup();
    const save = saves.create(2, 'continue', 'test-1', 'prev');
    expect(save).toMatchObject({ format: 1, phase: 2, startMode: 'continue', previousSaveId: 'prev', contentVersion: 'test-1', choices: [], playerId: saves.playerId });
    expect(save.createdAt).toBe(save.updatedAt);
    expect(saves.create(1, 'historical', 'test-1')).not.toHaveProperty('previousSaveId');
    expect(saves.create(1, 'historical', 'test-1').saveId).not.toBe(save.saveId);
  });

  it('persists, lists and removes saves', async () => {
    const saves = setup();
    const save = saves.create(1, 'historical', 'test-1');
    await saves.persist(save);
    expect(saves.saves().map((s) => s.saveId)).toEqual([save.saveId]);
    expect(saves.persistent()).toBe(false); // memory repository in this test
    await saves.remove(save.saveId);
    expect(saves.saves()).toEqual([]);
  });

  it('falls back to memory when browser storage fails, and keeps playing', async () => {
    const saves = setup(new FailingRepository());
    expect(saves.persistent()).toBe(true);
    await saves.refresh();
    expect(saves.persistent()).toBe(false);
    const save = saves.create(1, 'historical', 'test-1');
    await saves.persist(save);
    expect(saves.saves().map((s) => s.saveId)).toEqual([save.saveId]);
  });

  it('exports a timeline and imports it again', async () => {
    const saves = setup();
    const first = { ...saves.create(1, 'historical', 'test-1'), saveId: 'a', updatedAt: '2026-12-20T10:00:00.000Z' };
    const second = { ...saves.create(2, 'continue', 'test-1', 'a'), saveId: 'b', updatedAt: '2026-12-21T09:00:00.000Z' };
    await saves.persist(first);
    await saves.persist(second);
    const file = saves.exportTimeline('b');
    expect(file.filename).toBe('geosim-phase2-2026-12-21.json');
    expect(JSON.parse(file.text).saves.map((s: SaveGame) => s.saveId)).toEqual(['a', 'b']);

    await saves.remove('a');
    await saves.remove('b');
    const pending = await saves.readImport(file.text);
    expect(pending.conflicts).toEqual([]);
    const imported = await saves.storeImport(pending, 'replace');
    expect(imported.saveId).toBe('b');
    expect(saves.saves().map((s) => s.saveId)).toEqual(['b', 'a']);
  });

  it('rejects files that are not timelines without storing anything', async () => {
    const saves = setup();
    await expect(saves.readImport('{"hello": 1}')).rejects.toThrow('This file is not a GeoSim timeline');
    expect(saves.saves()).toEqual([]);
  });

  const at = (time: string) => `2026-12-20T${time}:00.000Z`;
  const pick = (...ids: string[]) => ids.map((optionId) => ({ eventId: `e_${optionId}`, optionId }));

  async function withConflict() {
    const saves = setup();
    const first = { ...saves.create(1, 'historical', 'test-1'), saveId: 'a', choices: pick('x'), updatedAt: at('10:00') };
    const second = { ...saves.create(2, 'continue', 'test-1', 'a'), saveId: 'b', choices: pick('y'), updatedAt: at('11:00') };
    await saves.persist(first);
    await saves.persist(second);
    const { text } = saves.exportTimeline('b');
    // The player goes on another way after exporting.
    await saves.persist({ ...second, choices: pick('z', 'w'), updatedAt: at('12:00') });
    return { saves, text };
  }

  it('finds the local saves an import would overwrite, without storing anything', async () => {
    const { saves, text } = await withConflict();
    const pending = await saves.readImport(text);
    expect(pending.conflicts.map((s) => s.saveId)).toEqual(['b']);
    expect(saves.saves().find((s) => s.saveId === 'b')?.choices).toEqual(pick('z', 'w'));
  });

  it('keeps both timelines when asked, sharing the earlier phase they have in common', async () => {
    const { saves, text } = await withConflict();
    const copy = await saves.storeImport(await saves.readImport(text), 'copy');
    expect(copy.saveId).not.toBe('b');
    expect(saves.saves().length).toBe(3);
    expect(saves.saves().find((s) => s.saveId === 'b')?.choices).toEqual(pick('z', 'w'));
    expect(saves.timeline(copy.saveId).map((s) => s.choices)).toEqual([pick('x'), pick('y')]);
  });

  it('gives saves that continue a copied save new ids too', async () => {
    const { saves, text } = await withConflict();
    const first = saves.saves().find((s) => s.saveId === 'a')!;
    await saves.persist({ ...first, choices: pick('other') });
    const copy = await saves.storeImport(await saves.readImport(text), 'copy');
    expect(saves.timeline(copy.saveId).map((s) => s.choices)).toEqual([pick('x'), pick('y')]);
    expect(saves.timeline('b').map((s) => s.choices)).toEqual([pick('other'), pick('z', 'w')]);
  });

  it('replaces the local saves when asked', async () => {
    const { saves, text } = await withConflict();
    await saves.storeImport(await saves.readImport(text), 'replace');
    expect(saves.saves().length).toBe(2);
    expect(saves.saves().find((s) => s.saveId === 'b')?.choices).toEqual(pick('y'));
  });

  it('does not call an import that only plays on from the local save a conflict', async () => {
    const saves = setup();
    const save = { ...saves.create(1, 'historical', 'test-1'), saveId: 'a', choices: pick('x', 'y') };
    await saves.persist(save);
    const { text } = saves.exportTimeline('a');
    await saves.persist({ ...save, choices: pick('x') });
    expect((await saves.readImport(text)).conflicts).toEqual([]);
  });

  it('keeps earlier saves in the list when browser storage fails later on', async () => {
    const stored = new MemorySaveRepository();
    let broken = false;
    const guard = <T>(run: () => Promise<T>) => (broken ? Promise.reject(new Error('denied')) : run());
    const saves = setup({
      persistent: true,
      list: () => guard(() => stored.list()),
      load: (id) => guard(() => stored.load(id)),
      save: (s) => guard(() => stored.save(s)),
      delete: (id) => guard(() => stored.delete(id)),
    });
    const save = (saveId: string, time: string) => ({ ...saves.create(1, 'historical', 'test-1'), saveId, updatedAt: at(time) });
    await saves.persist(save('a', '10:00'));
    await saves.persist(save('b', '11:00'));
    broken = true;
    await saves.persist(save('c', '12:00'));
    expect(saves.persistent()).toBe(false);
    expect(saves.saves().map((s) => s.saveId)).toEqual(['c', 'b', 'a']);
    await saves.remove('a');
    expect(saves.saves().map((s) => s.saveId)).toEqual(['c', 'b']);
  });

  it('lists a save at once, and an older read finishing late does not undo it', async () => {
    const stored = new MemorySaveRepository();
    let release!: () => void;
    const slow = new Promise<void>((resolve) => (release = resolve));
    let reads = 0;
    const saves = setup({
      persistent: true,
      list: async () => {
        const list = await stored.list();
        if (++reads === 1) await slow;
        return list;
      },
      load: (id) => stored.load(id),
      save: (s) => stored.save(s),
      delete: (id) => stored.delete(id),
    });
    const early = saves.refresh();
    const save = saves.create(1, 'historical', 'test-1');
    const writing = saves.persist(save);
    expect(saves.saves().map((s) => s.saveId)).toEqual([save.saveId]);
    await writing;
    release();
    await early;
    expect(saves.saves().map((s) => s.saveId)).toEqual([save.saveId]);
  });
});
