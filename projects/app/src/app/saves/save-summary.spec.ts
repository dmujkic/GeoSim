import type { SaveGame } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { summarizeSaves, timelineOf } from './save-summary';

const base: SaveGame = {
  format: 1,
  saveId: 'p1',
  playerId: 'player',
  phase: 1,
  startMode: 'historical',
  contentVersion: 'test-1',
  choices: [],
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
};
const finished1: SaveGame = { ...base, choices: [{ eventId: 'occupation_policy', optionId: 'rebuild' }, { eventId: 'berlin_crisis', optionId: 'airlift' }] };
const continued2: SaveGame = { ...base, saveId: 'p2', phase: 2, startMode: 'continue', previousSaveId: 'p1' };

describe('timelineOf', () => {
  it('walks back to the first save, oldest first', () => {
    expect(timelineOf([continued2, finished1], 'p2').map((s) => s.saveId)).toEqual(['p1', 'p2']);
  });
  it('explains missing and looping saves', () => {
    expect(() => timelineOf([], 'p1')).toThrow('This save no longer exists');
    expect(() => timelineOf([continued2], 'p2')).toThrow('The earlier phase this save continues from has been deleted');
    expect(() => timelineOf([{ ...base, previousSaveId: 'p1' }], 'p1')).toThrow('This save continues itself');
  });
});

describe('summarizeSaves', () => {
  it('describes saves in progress and finished ones', () => {
    const [inProgress, done] = summarizeSaves(testContent, [{ ...base, choices: finished1.choices.slice(0, 1) }, { ...finished1, saveId: 'p9' }]);
    expect(inProgress).toMatchObject({ phaseName: 'The postwar settlement', date: '1945-09', finished: false, problem: null });
    expect(done).toMatchObject({ finished: true, problem: null });
  });

  it('describes a continued phase through the save it continues', () => {
    const summaries = summarizeSaves(testContent, [continued2, finished1]);
    expect(summaries[0]).toMatchObject({ phaseName: 'The hot edges', date: '1947-01', finished: false, problem: null });
  });

  it('counts the saves that continue each save', () => {
    const summaries = summarizeSaves(testContent, [continued2, finished1]);
    expect(summaries.map((s) => s.continuedBy)).toEqual([0, 1]);
  });

  it('flags saves that no longer fit the content', () => {
    const broken = { ...base, choices: [{ eventId: 'occupation_policy', optionId: 'gone' }] };
    expect(summarizeSaves(testContent, [broken])[0]).toMatchObject({ finished: false, problem: 'This save no longer matches the game content' });
    expect(summarizeSaves(testContent, [continued2])[0]?.problem).toBe('The earlier phase this save continues from has been deleted');
    expect(summarizeSaves(testContent, [{ ...base, phase: 9 }])[0]).toMatchObject({ phaseName: 'Phase 9', problem: 'Unknown phase 9' });
  });

  it('says when a save was made with another content version', () => {
    expect(summarizeSaves(testContent, [base, { ...base, saveId: 'old', contentVersion: 'old' }]).map((s) => s.otherVersion)).toEqual([false, true]);
  });
});
