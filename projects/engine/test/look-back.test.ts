import { describe, it, expect } from 'vitest';
import { runBaseline } from '../src/baseline';
import { createWorld, endPhase, replay } from '../src/game';
import { epilogue, lookBack } from '../src/look-back';
import { fixtureContent } from './fixture-content';

describe('lookBack', () => {
  const history = runBaseline(fixtureContent, 1);

  it('counts history\'s decisions and finds no turning points in them', () => {
    expect(lookBack(fixtureContent, history, history)).toEqual([
      { phase: 1, name: fixtureContent.phases[0]!.name, start: '1945-09', end: '1946-12', decisions: 3, different: 0, onlyHere: 0, turningPoints: [] },
    ]);
  });

  it('names the different decisions that still shape the world, and counts events history never had', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [
      { eventId: 'occupation_policy', optionId: 'pastoralize' },
      { eventId: 'stability_crisis_deu', optionId: 'send_aid' },
      { eventId: 'neutrality_talks', optionId: 'accept_neutrality' },
    ]);
    const world = endPhase(r.world, fixtureContent);
    const [row] = lookBack(fixtureContent, world, history);
    expect(row).toMatchObject({ decisions: 3, different: 1, onlyHere: 2 });
    expect(row!.turningPoints.map((t) => t.eventId)).toEqual(['occupation_policy']);
    // Once nothing it set is left, the decision is still counted but no longer named.
    const faded = { ...world, flags: [] };
    expect(lookBack(fixtureContent, faded, history)[0]).toMatchObject({ different: 1, turningPoints: [] });
  });

  it('puts first the choices that undid a fact of history', () => {
    const content = { ...fixtureContent, flags: fixtureContent.flags.map((f) => ({ ...f, fact: true })) };
    const r = replay(content, createWorld(content, 1), [{ eventId: 'occupation_policy', optionId: 'pastoralize' }]);
    const world = { ...endPhase(r.world, content), flags: [] };
    expect(lookBack(content, world, history)[0]!.turningPoints.map((t) => t.eventId)).toEqual(['occupation_policy']);
  });

  it('leaves out phases that were not played in this world', () => {
    expect(lookBack(fixtureContent, createWorld(fixtureContent, 1), history)).toEqual([]);
  });
});

describe('epilogue', () => {
  it('shows the first text that fits for each subject, and nothing where none does', () => {
    const topics = [
      { title: 'Germany', texts: [{ if: { flag: 'x' }, text: 'first' }, { if: { any: [{ flag: 'x' }, { flag: 'y' }] }, text: 'second' }] },
      { title: 'Asia', texts: [{ if: { flag: 'z' }, text: 'third' }] },
    ];
    const content = { ...fixtureContent, phases: fixtureContent.phases.map((p) => ({ ...p, epilogue: topics })) };
    const world = createWorld(content, 1);
    expect(epilogue(content, { ...world, flags: ['x', 'y'] })).toEqual([{ title: 'Germany', text: 'first' }]);
    expect(epilogue(content, { ...world, flags: ['y', 'z'] })).toEqual([{ title: 'Germany', text: 'second' }, { title: 'Asia', text: 'third' }]);
    expect(epilogue(content, world)).toEqual([]);
    expect(epilogue(fixtureContent, world)).toEqual([]);
  });
});
