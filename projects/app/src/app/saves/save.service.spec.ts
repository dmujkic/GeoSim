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
    const imported = await saves.importText(file.text);
    expect(imported.saveId).toBe('b');
    expect(saves.saves().map((s) => s.saveId)).toEqual(['b', 'a']);
  });

  it('rejects files that are not timelines without storing anything', async () => {
    const saves = setup();
    await expect(saves.importText('{"hello": 1}')).rejects.toThrow('This file is not a GeoSim timeline');
    expect(saves.saves()).toEqual([]);
  });
});
