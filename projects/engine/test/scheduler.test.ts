import { describe, it, expect } from 'vitest';
import { eligibleAt, resolveSlots, findNextEvent } from '../src/scheduler';
import { getPhase, getEvent } from '../src/content';
import { makeWorld } from './fixtures';
import { fixtureContent, makeEvent } from './fixture-content';

describe('content lookups', () => {
  it('finds phases and events or throws', () => {
    expect(getPhase(fixtureContent, 1).name).toBe('Test phase');
    expect(() => getPhase(fixtureContent, 9)).toThrow('Unknown phase 9');
    expect(getEvent(fixtureContent, 'berlin_crisis').slot).toBe('berlin');
    expect(() => getEvent(fixtureContent, 'nope')).toThrow('Unknown event "nope"');
  });
});

describe('resolveSlots', () => {
  it('keeps the most specific event per slot and all unslotted events', () => {
    const a = makeEvent({ id: 'a', slot: 's', requires: { flag: 'x' } });
    const b = makeEvent({ id: 'b', slot: 's', requires: { all: [{ flag: 'x' }, { flag: 'y' }] } });
    const c = makeEvent({ id: 'c' });
    expect(resolveSlots([a, b, c]).map((e) => e.id).sort()).toEqual(['b', 'c']);
  });
  it('breaks specificity ties by id', () => {
    const a = makeEvent({ id: 'a', slot: 's' });
    const b = makeEvent({ id: 'b', slot: 's' });
    expect(resolveSlots([b, a]).map((e) => e.id)).toEqual(['a']);
  });
});

describe('eligibleAt', () => {
  it('returns every matching event before slot resolution', () => {
    const w = makeWorld({ date: '1946-03', flags: ['germany_divided', 'germany_neutral'], firedEvents: ['occupation_policy'] });
    expect(eligibleAt(w, fixtureContent, '1946-03').map((e) => e.id).sort()).toEqual(['berlin_crisis', 'neutrality_talks']);
  });
});

describe('findNextEvent', () => {
  it('starts with the first event of the phase', () => {
    const next = findNextEvent(makeWorld(), fixtureContent);
    expect(next?.event.id).toBe('occupation_policy');
    expect(next?.world.date).toBe('1945-09');
  });

  it('skips ahead to the next eligible month and applies due effects first', () => {
    const w = makeWorld({
      date: '1945-10',
      flags: ['germany_divided'],
      firedEvents: ['occupation_policy'],
      pending: [{ due: '1946-03', effect: { setFlags: ['marshall_aid'] }, eventId: 'occupation_policy', optionId: 'rebuild' }],
    });
    const next = findNextEvent(w, fixtureContent);
    expect(next?.event.id).toBe('berlin_crisis'); // priority 10 beats marshall_echo
    expect(next?.world.date).toBe('1946-03');
    expect(next?.world.flags).toContain('marshall_aid');
    expect(next?.world.pending).toEqual([]);
  });

  it('picks the variant that matches the world', () => {
    const w = makeWorld({ date: '1945-10', flags: ['germany_neutral'], firedEvents: ['occupation_policy'] });
    expect(findNextEvent(w, fixtureContent)?.event.id).toBe('neutrality_talks');
  });

  it('does not fire a second event from a slot that already fired', () => {
    const w = makeWorld({ date: '1946-03', flags: ['germany_divided', 'germany_neutral'], firedEvents: ['occupation_policy', 'berlin_crisis'], firedSlots: ['berlin'] });
    expect(findNextEvent(w, fixtureContent)).toBeNull();
  });

  it('lets windows expire', () => {
    const w = makeWorld({ date: '1946-10', flags: ['germany_divided'], firedEvents: ['occupation_policy'] });
    expect(findNextEvent(w, fixtureContent)).toBeNull();
  });

  it('breaks same-priority ties by code-unit id order', () => {
    const window = { from: '1945-09', to: '1945-09' } as const;
    const content = {
      ...fixtureContent,
      events: [makeEvent({ id: 'b_second', window }), makeEvent({ id: 'aa_first', window })],
    };
    expect(findNextEvent(makeWorld(), content)?.event.id).toBe('aa_first');
  });

  it('fires systemic events when a threshold is crossed', () => {
    const w = makeWorld({ firedEvents: ['occupation_policy'] });
    w.countries.DEU.stability = 10;
    expect(findNextEvent(w, fixtureContent)?.event.id).toBe('stability_crisis_deu');
  });
});
