import { describe, it, expect } from 'vitest';
import { parseSave, exportSave, importSave, loadSaveWorld, SaveFormatError, SAVE_FORMAT, type SaveGame } from '../src/save';
import { fixtureContent } from './fixture-content';

const valid: SaveGame = {
  format: 1,
  saveId: 's1',
  playerId: 'p1',
  phase: 1,
  startMode: 'historical',
  contentVersion: 'test-1',
  choices: [
    { eventId: 'occupation_policy', optionId: 'rebuild' },
    { eventId: 'berlin_crisis', optionId: 'airlift' },
    { eventId: 'marshall_echo', optionId: 'accept' },
  ],
  createdAt: '2026-12-20T10:00:00Z',
  updatedAt: '2026-12-20T10:05:00Z',
};

describe('parseSave', () => {
  it('accepts a valid save', () => {
    expect(parseSave(JSON.parse(JSON.stringify(valid)))).toEqual(valid);
  });
  it('treats a save without a format as format 1', () => {
    const { format: _format, ...old } = valid;
    expect(parseSave(JSON.parse(JSON.stringify(old)))).toEqual({ ...valid, format: SAVE_FORMAT });
  });
  it.each([
    [{ ...valid, saveId: '' }, '"saveId" must be a non-empty string'],
    [{ ...valid, phase: 0 }, '"phase" must be a positive integer'],
    [{ ...valid, startMode: 'random' }, '"startMode" must be "continue" or "historical"'],
    [{ ...valid, choices: [{ eventId: 'x' }] }, 'Choice 1 is invalid'],
    [{ ...valid, phase: 2, startMode: 'continue' }, '"previousSaveId" is required when startMode is "continue"'],
    [{ ...valid, startMode: 'continue', previousSaveId: 's0' }, 'Phase 1 must start from history'],
    ['hello', 'A save must be a JSON object'],
    [{ ...valid, format: 2 }, 'Unsupported save format 2; this version reads format 1'],
    [{ ...valid, format: '1' }, '"format" must be a number'],
    [{ ...valid, format: null }, '"format" must be a number'],
  ])('rejects invalid saves (%#)', (input, message) => {
    expect(() => parseSave(input)).toThrow(SaveFormatError);
    expect(() => parseSave(input)).toThrow(message);
  });
});

describe('import and export', () => {
  it('round-trips', () => {
    expect(JSON.parse(exportSave(valid)).format).toBe(1);
    expect(importSave(exportSave(valid))).toEqual(valid);
  });
  it('rejects text that is not JSON', () => {
    expect(() => importSave('not json')).toThrow('This file is not valid JSON');
  });
});

describe('loadSaveWorld', () => {
  it('rebuilds the world by replaying choices', () => {
    const loaded = loadSaveWorld(fixtureContent, valid);
    expect(loaded.finished).toBe(true);
    expect(loaded.versionMismatch).toBe(false);
    expect(loaded.world.flags).toContain('marshall_plan');
  });
  it('flags saves made with other content versions', () => {
    expect(loadSaveWorld(fixtureContent, { ...valid, contentVersion: 'old' }).versionMismatch).toBe(true);
  });
  it('needs the previous world to continue a phase', () => {
    expect(() => loadSaveWorld(fixtureContent, { ...valid, phase: 2, startMode: 'continue', previousSaveId: 's0' })).toThrow(
      'Save "s1" continues an earlier phase; pass that phase\'s final world',
    );
  });
});

describe('a save made with other content', () => {
  const base = { format: 1, saveId: 'a', playerId: 'p', phase: 1, startMode: 'historical' as const, createdAt: 'x', updatedAt: 'x' };
  const choices = [
    { eventId: 'occupation_policy', optionId: 'pastoralize' },
    // Needs a divided Germany now, which this world does not have.
    { eventId: 'berlin_crisis', optionId: 'airlift' },
  ];

  it('is believed: what the player decided has happened', () => {
    const loaded = loadSaveWorld(fixtureContent, { ...base, contentVersion: 'older', choices });
    expect(loaded.error).toBeUndefined();
    expect(loaded.world.log.map((e) => e.eventId)).toEqual(['occupation_policy', 'berlin_crisis']);
    expect(loaded.world.date).toBe('1946-03');
  });

  it('stays believed after it has been played on with this content', () => {
    expect(loadSaveWorld(fixtureContent, { ...base, contentVersion: fixtureContent.version, mixed: true, choices }).error).toBeUndefined();
    expect(loadSaveWorld(fixtureContent, { ...base, contentVersion: fixtureContent.version, choices }).error).toContain('berlin_crisis');
  });

  it('stops at a decision that no longer exists', () => {
    const loaded = loadSaveWorld(fixtureContent, { ...base, contentVersion: 'older', choices: [choices[0]!, { eventId: 'gone', optionId: 'x' }] });
    expect(loaded).toMatchObject({ applied: 1 });
    expect(loaded.error).toContain('gone');
  });
});
