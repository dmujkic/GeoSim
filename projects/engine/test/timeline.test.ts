import { describe, it, expect } from 'vitest';
import { checkTimeline, exportTimeline, importTimeline, loadTimeline, TimelineError, TIMELINE_FORMAT } from '../src/timeline';
import { SaveFormatError, type SaveGame } from '../src/save';
import type { ContentBundle } from '../src/types';
import { fixtureContent } from './fixture-content';

const twoPhases: ContentBundle = {
  ...fixtureContent,
  phases: [...fixtureContent.phases, { ...fixtureContent.phases[0]!, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12' }],
};

const phase1: SaveGame = {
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
const phase2: SaveGame = { ...phase1, saveId: 's2', phase: 2, startMode: 'continue', previousSaveId: 's1', choices: [] };

describe('checkTimeline', () => {
  it('accepts a historical save, and a save that continues the one before it', () => {
    expect(() => checkTimeline([phase1])).not.toThrow();
    expect(() => checkTimeline([phase1, phase2])).not.toThrow();
    expect(() => checkTimeline([{ ...phase1, phase: 3 }])).not.toThrow();
  });
  it.each([
    [[], 'A timeline needs at least one save'],
    [[phase2], 'Save "s2" continues a save that is missing from the timeline'],
    [[{ ...phase1, previousSaveId: 'x' }], 'Save "s1" continues a save that is missing from the timeline'],
    [[phase1, { ...phase2, previousSaveId: 'other' }], 'Save "s2" does not continue save "s1"'],
    [[phase1, { ...phase2, phase: 3 }], 'Save "s2" does not continue save "s1"'],
    [[phase1, { ...phase2, startMode: 'historical' as const }], 'Save "s2" does not continue save "s1"'],
  ])('rejects broken chains (%#)', (timeline, message) => {
    expect(() => checkTimeline(timeline)).toThrow(SaveFormatError);
    expect(() => checkTimeline(timeline)).toThrow(message);
  });
});

describe('export and import', () => {
  it('round-trips a timeline', () => {
    const text = exportTimeline([phase1, phase2]);
    expect(JSON.parse(text)).toMatchObject({ kind: 'geosim-timeline', format: TIMELINE_FORMAT });
    expect(importTimeline(text)).toEqual([phase1, phase2]);
  });
  it('refuses to export a broken chain', () => {
    expect(() => exportTimeline([phase2])).toThrow(SaveFormatError);
  });
  it.each([
    ['not json', 'This file is not valid JSON'],
    ['[]', 'This file is not a GeoSim timeline'],
    [JSON.stringify(phase1), 'This file is not a GeoSim timeline'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 2, saves: [] }), 'Unsupported timeline format 2; this version reads format 1'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 1, saves: 'x' }), '"saves" must be a list'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 1, saves: [phase1, { ...phase2, phase: 0 }] }), 'Save 2: "phase" must be a positive integer'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 1, saves: [phase2] }), 'Save "s2" continues a save that is missing from the timeline'],
  ])('rejects bad files (%#)', (text, message) => {
    expect(() => importTimeline(text)).toThrow(SaveFormatError);
    expect(() => importTimeline(text)).toThrow(message);
  });
});

describe('loadTimeline', () => {
  it('rebuilds a phase-1 save like loadSaveWorld', () => {
    const loaded = loadTimeline(fixtureContent, [phase1]);
    expect(loaded.finished).toBe(true);
    expect(loaded.error).toBeUndefined();
    expect(loaded.previous).toBeUndefined();
    expect(loaded.world.flags).toContain('marshall_plan');
  });

  it('carries the final world of the previous phase into a continued phase', () => {
    const loaded = loadTimeline(twoPhases, [phase1, phase2]);
    expect(loaded.previous?.phase).toBe(1);
    expect(loaded.previous?.date).toBe('1946-12');
    expect(loaded.world.phase).toBe(2);
    expect(loaded.world.date).toBe('1947-01');
    expect(loaded.world.flags).toContain('marshall_plan');
    expect(loaded.finished).toBe(true);
  });

  it('reports where the last save stops matching the content', () => {
    const broken = { ...phase1, choices: [phase1.choices[0]!, { eventId: 'berlin_crisis', optionId: 'gone' }] };
    const loaded = loadTimeline(fixtureContent, [broken]);
    expect(loaded.applied).toBe(1);
    expect(loaded.error).toContain('has no option "gone"');
  });

  it('throws when an earlier phase no longer replays to its end', () => {
    const unfinished = { ...phase1, choices: phase1.choices.slice(0, 1) };
    expect(() => loadTimeline(twoPhases, [unfinished, phase2])).toThrow(TimelineError);
    expect(() => loadTimeline(twoPhases, [unfinished, phase2])).toThrow('Phase 1 of this timeline no longer matches the game content');
  });

  it('flags a version mismatch in any save of the timeline', () => {
    expect(loadTimeline(twoPhases, [phase1, phase2]).versionMismatch).toBe(false);
    expect(loadTimeline(twoPhases, [{ ...phase1, contentVersion: 'old' }, phase2]).versionMismatch).toBe(true);
  });
});
