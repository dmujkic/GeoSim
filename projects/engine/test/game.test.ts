import { describe, it, expect } from 'vitest';
import { createWorld, choose, historicalOption, endPhase, replay, optionAvailable, outcomeText, worldNotes, shownOptions } from '../src/game';
import type { EventDef } from '../src/types';
import { findNextEvent } from '../src/scheduler';
import { getEvent } from '../src/content';
import { clone } from '../src/state';
import type { ContentBundle } from '../src/types';
import { fixtureContent } from './fixture-content';

const HISTORICAL = [
  { eventId: 'occupation_policy', optionId: 'rebuild' },
  { eventId: 'berlin_crisis', optionId: 'airlift' },
  { eventId: 'marshall_echo', optionId: 'accept' },
];

describe('createWorld', () => {
  it('builds the historical starting world', () => {
    const w = createWorld(fixtureContent, 1);
    expect(w.date).toBe('1945-09');
    expect(w.phase).toBe(1);
    expect(w.countries.DEU.economy).toBe(20);
    expect(w.log).toEqual([]);
  });

  it('continues from a previous phase', () => {
    const content: ContentBundle = {
      ...fixtureContent,
      phases: [...fixtureContent.phases, { ...fixtureContent.phases[0]!, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12' }],
    };
    const prev = { ...createWorld(content, 1), flags: ['germany_divided'], date: '1946-12' };
    const w = createWorld(content, 2, prev);
    expect(w.phase).toBe(2);
    expect(w.date).toBe('1947-01');
    expect(w.flags).toEqual(['germany_divided']);
    expect(() => createWorld(content, 2, { ...prev, phase: 2 })).toThrow('Phase 2 can only continue from phase 1');
  });

  it('adds countries that are new in the phase when continuing', () => {
    const phase1 = fixtureContent.phases[0]!;
    const twn = { ...phase1.historicalStart.countries.DEU!, government: 'nationalist', population: 8 };
    const content: ContentBundle = {
      ...fixtureContent,
      countries: [...fixtureContent.countries, { id: 'TWN', name: 'Taiwan', fromPhase: 2 }],
      phases: [
        phase1,
        { ...phase1, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12', historicalStart: { ...phase1.historicalStart, countries: { ...phase1.historicalStart.countries, TWN: twn } } },
      ],
    };
    const prev = { ...createWorld(content, 1), date: '1946-12' };
    prev.countries.DEU = { ...prev.countries.DEU!, economy: 77 };
    const w = createWorld(content, 2, prev);
    expect(w.countries.TWN).toEqual(twn);
    expect(w.countries.DEU!.economy).toBe(77);
    expect(createWorld(content, 1).countries.TWN).toBeUndefined();
  });

  it('applies the phase transition, the new populations and new countries\' relations when continuing', () => {
    const phase1 = fixtureContent.phases[0]!;
    const start2 = clone(phase1.historicalStart);
    start2.countries.TWN = { ...start2.countries.DEU!, population: 8 };
    start2.countries.USA = { ...start2.countries.USA!, population: 150 };
    start2.relations = { ...start2.relations, 'TWN:USA': 60 };
    const content: ContentBundle = {
      ...fixtureContent,
      countries: [...fixtureContent.countries, { id: 'TWN', name: 'Taiwan', fromPhase: 2 }],
      phases: [
        phase1,
        {
          ...phase1, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12', historicalStart: start2,
          transition: { effects: { 'DEU.military': 30 }, setCountry: { DEU: { government: 'democracy' } } },
        },
      ],
    };
    const prev = { ...createWorld(content, 1), date: '1946-12' };
    const w = createWorld(content, 2, prev);
    expect(w.countries.DEU!.military).toBe(prev.countries.DEU!.military + 30);
    expect(w.countries.DEU!.government).toBe('democracy');
    expect(w.countries.USA!.population).toBe(150);
    expect(w.relations['TWN:USA']).toBe(60);
    // A historical start does not apply the transition: its values already include the changes.
    expect(createWorld(content, 2).countries.DEU!.military).toBe(start2.countries.DEU!.military);
  });

  it('applies conditional parts of a transition only where their condition holds before it', () => {
    const phase1 = fixtureContent.phases[0]!;
    const content: ContentBundle = {
      ...fixtureContent,
      phases: [
        phase1,
        {
          ...phase1, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12', historicalStart: clone(phase1.historicalStart),
          transition: {
            effects: { 'DEU.military': 5 },
            conditional: [
              { if: { not: { flag: 'germany_neutral' } }, setCountry: { DEU: { government: 'democracy' } } },
              // Judged on the world before the transition, so a flag the base sets does not count.
              { if: { flag: 'transition_flag' }, effects: { 'DEU.economy': 50 } },
            ],
            setFlags: ['transition_flag'],
          },
        },
      ],
    };
    const prev = { ...createWorld(content, 1), date: '1946-12' };
    const w = createWorld(content, 2, prev);
    expect(w.countries.DEU!.military).toBe(prev.countries.DEU!.military + 5);
    expect(w.countries.DEU!.government).toBe('democracy');
    expect(w.countries.DEU!.economy).toBe(prev.countries.DEU!.economy);
    const neutral = { ...prev, flags: [...prev.flags, 'germany_neutral'].sort() };
    const n = createWorld(content, 2, neutral);
    expect(n.countries.DEU!.government).toBe(prev.countries.DEU!.government);
    expect(n.countries.DEU!.military).toBe(prev.countries.DEU!.military + 5);
  });

  it('lets a transition set the population of a state whose borders differ in the player\'s world', () => {
    const phase1 = fixtureContent.phases[0]!;
    const start2 = clone(phase1.historicalStart);
    start2.countries.SUN = { ...start2.countries.SUN!, population: 148 }; // history: the union has broken up
    const content: ContentBundle = {
      ...fixtureContent,
      phases: [
        phase1,
        {
          ...phase1, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12', historicalStart: start2,
          transition: { conditional: [{ if: { not: { flag: 'union_dissolved' } }, setCountry: { SUN: { population: 238 } } }] },
        },
      ],
    };
    const prev = { ...createWorld(content, 1), date: '1946-12' };
    expect(createWorld(content, 2, prev).countries.SUN!.population).toBe(238);
    expect(createWorld(content, 2, { ...prev, flags: ['union_dissolved'] }).countries.SUN!.population).toBe(148);
    expect(createWorld(content, 2).countries.SUN!.population).toBe(148);
  });

  it('normalizes relation keys from the historical start', () => {
    const phase = fixtureContent.phases[0]!;
    const content: ContentBundle = {
      ...fixtureContent,
      phases: [{ ...phase, historicalStart: { ...phase.historicalStart, relations: { 'USA:SUN': -50 } } }],
    };
    expect(createWorld(content, 1).relations).toEqual({ 'SUN:USA': -50 });
  });

  it('throws on unknown phases', () => {
    expect(() => createWorld(fixtureContent, 7)).toThrow('Unknown phase 7');
  });
});

describe('choose', () => {
  it('applies the option, logs it and marks the event and slot as fired', () => {
    const w0 = { ...createWorld(fixtureContent, 1), date: '1946-03', flags: ['germany_divided'] };
    const w = choose(w0, getEvent(fixtureContent, 'berlin_crisis'), 'convoy');
    expect(w.world.tension).toBe(45);
    expect(w.flags).toContain('berlin_convoy');
    expect(w.pending).toHaveLength(1);
    expect(w.log).toEqual([{ date: '1946-03', eventId: 'berlin_crisis', optionId: 'convoy' }]);
    expect(w.firedEvents).toEqual(['berlin_crisis']);
    expect(w.firedSlots).toEqual(['berlin']);
  });

  it('rejects unknown options', () => {
    expect(() => choose(createWorld(fixtureContent, 1), getEvent(fixtureContent, 'berlin_crisis'), 'nuke')).toThrow(
      'Event "berlin_crisis" has no option "nuke"',
    );
  });
});

describe('"In your world" notes', () => {
  it('shows the notes whose condition holds, in order', () => {
    const event: EventDef = {
      ...getEvent(fixtureContent, 'berlin_crisis'),
      inYourWorld: [
        { if: { flag: 'a' }, text: 'A happened.' },
        { if: { flag: 'b' }, text: 'B happened.' },
        { if: { var: 'world.tension', gte: 0 }, text: 'Always.' },
      ],
    };
    const world = { ...createWorld(fixtureContent, 1), flags: ['b'] };
    expect(worldNotes(world, event)).toEqual(['B happened.', 'Always.']);
    expect(worldNotes(world, getEvent(fixtureContent, 'berlin_crisis'))).toEqual([]);
  });
});

describe('options that depend on the world', () => {
  const event: EventDef = {
    ...getEvent(fixtureContent, 'berlin_crisis'),
    options: [
      { id: 'airlift', label: 'Airlift', description: '.', plausibility: 'real', historical: true, outcomeText: 'Planes fly.', effects: { 'world.tension': 1 } },
      {
        id: 'convoy',
        label: 'Convoy',
        description: '.',
        plausibility: 'real',
        outcomeText: 'Trucks roll.',
        effects: { 'world.tension': 5 },
        requires: { var: 'USA.military', gte: 50 },
        unavailableNote: 'The army is too weak.',
        branches: [
          { if: { var: 'world.tension', gte: 60 }, outcomeText: 'Shots are fired.', effects: { 'world.nuclearRisk': 10 }, setFlags: ['berlin_shots'] },
          { if: { var: 'world.tension', gte: 0 }, effects: { 'world.nuclearRisk': 1 } },
        ],
      },
    ],
  };
  const at = (tension: number, military: number) => {
    const w = { ...createWorld(fixtureContent, 1), date: '1946-03', flags: ['germany_divided'] };
    w.world.tension = tension;
    w.countries['USA']!.military = military;
    return w;
  };

  it('refuses an option whose condition does not hold', () => {
    expect(optionAvailable(at(40, 10), event.options[1]!)).toBe(false);
    expect(() => choose(at(40, 10), event, 'convoy')).toThrow('Option "convoy" of event "berlin_crisis" is not available in this world');
    expect(optionAvailable(at(40, 80), event.options[1]!)).toBe(true);
  });

  it('applies the first matching outcome branch on top of the option, judged before its effects', () => {
    const before = at(58, 80); // the option's +5 would reach 63, but branches are judged on the world as it was
    const w = choose(before, event, 'convoy');
    expect(w.world.tension).toBe(63);
    expect(w.world.nuclearRisk).toBe(before.world.nuclearRisk + 1);
    expect(w.log.at(-1)).toEqual({ date: '1946-03', eventId: 'berlin_crisis', optionId: 'convoy', branch: 1 });
    expect(outcomeText(event.options[1]!, 1)).toBe('Trucks roll.');

    const tense = choose(at(65, 80), event, 'convoy');
    expect(tense.flags).toContain('berlin_shots');
    expect(tense.log.at(-1)?.branch).toBe(0);
    expect(outcomeText(event.options[1]!, 0)).toBe('Shots are fired.');
    expect(outcomeText(event.options[1]!)).toBe('Trucks roll.');
  });

  it('rejects a saved choice that is not available in the replayed world', () => {
    const content: ContentBundle = { ...fixtureContent, events: fixtureContent.events.map((e) => (e.id === 'occupation_policy' ? { ...e, options: e.options.map((o) => (o.id === 'occupation_policy' || o.historical ? o : { ...o, requires: { flag: 'never' }, unavailableNote: '.' })) } : e)) };
    const other = getEvent(content, 'occupation_policy').options.find((o) => !o.historical)!;
    const r = replay(content, createWorld(content, 1), [{ eventId: 'occupation_policy', optionId: other.id }]);
    expect(r.applied).toBe(0);
    expect(r.error).toBe(`Choice 1: option "${other.id}" of event "occupation_policy" is not available in this world`);
  });
});

describe('historicalOption', () => {
  it('returns the historical option, else the first', () => {
    expect(historicalOption(getEvent(fixtureContent, 'berlin_crisis')).id).toBe('airlift');
    expect(historicalOption(getEvent(fixtureContent, 'neutrality_talks')).id).toBe('accept_neutrality');
  });
});

describe('endPhase', () => {
  it('applies remaining due effects and moves to the phase end', () => {
    const w = endPhase(
      { ...createWorld(fixtureContent, 1), pending: [{ due: '1946-06', effect: { setFlags: ['nato_early'] }, eventId: 'x', optionId: 'y' }] },
      fixtureContent,
    );
    expect(w.date).toBe('1946-12');
    expect(w.flags).toContain('nato_early');
  });
});

describe('replay', () => {
  it('replays the historical path to the end of the phase', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), HISTORICAL);
    expect(r.error).toBeUndefined();
    expect(r.applied).toBe(3);
    expect(r.finished).toBe(true);
    expect(r.world.log.map((l) => `${l.date} ${l.eventId}:${l.optionId}`)).toEqual([
      '1945-09 occupation_policy:rebuild',
      '1946-03 berlin_crisis:airlift',
      '1946-03 marshall_echo:accept',
    ]);
  });

  it('is deterministic', () => {
    const a = replay(fixtureContent, createWorld(fixtureContent, 1), HISTORICAL);
    const b = replay(fixtureContent, createWorld(fixtureContent, 1), HISTORICAL);
    expect(a).toEqual(b);
  });

  it('stops at the last valid choice when the save does not match the content', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [HISTORICAL[0]!, { eventId: 'marshall_echo', optionId: 'accept' }]);
    expect(r.applied).toBe(1);
    expect(r.error).toBe('Choice 2: expected event "berlin_crisis" but the save has "marshall_echo"');
    expect(r.world.log).toHaveLength(1);
  });

  it('reports unknown options', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [{ eventId: 'occupation_policy', optionId: 'annex' }]);
    expect(r.applied).toBe(0);
    expect(r.error).toBe('Choice 1: event "occupation_policy" has no option "annex"');
  });

  it('reports choices after the end of the phase', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [...HISTORICAL, { eventId: 'extra', optionId: 'x' }]);
    expect(r.applied).toBe(3);
    expect(r.error).toBe('Choice 4 (extra) comes after the end of the phase');
  });
});

describe('worlds are never changed in place', () => {
  const freeze = <T>(value: T): T => {
    if (typeof value === 'object' && value !== null) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  };

  it('every option leaves the world before it untouched, so that a path can be resumed from there', () => {
    let world = freeze(createWorld(fixtureContent, 1));
    for (;;) {
      const next = findNextEvent(world, fixtureContent);
      if (!next) break;
      const before = freeze(next.world);
      const ends = next.event.options.filter((o) => optionAvailable(before, o)).map((o) => choose(before, next.event, o.id));
      for (const end of ends) expect(end.log).toHaveLength(before.log.length + 1);
      world = freeze(choose(before, next.event, historicalOption(next.event).id));
    }
    expect(world.log.map((x) => x.eventId)).toEqual(HISTORICAL.map((x) => x.eventId));
  });
});

describe('shownOptions', () => {
  const event = (id: string) => ({ ...fixtureContent.events[0]!, id, options: ['a', 'b', 'c'].map((o, i) => ({ ...fixtureContent.events[0]!.options[0]!, id: o, historical: i === 0 })) });

  it('mixes the options, so that their place does not tell what history chose', () => {
    const places = [0, 0, 0];
    for (let i = 0; i < 300; i++) places[shownOptions(event(`event_${i}`)).findIndex((o) => o.historical)]!++;
    for (const n of places) expect(n).toBeGreaterThan(70);
  });

  it('keeps every option, in the same order every time', () => {
    const first = shownOptions(event('berlin')).map((o) => o.id);
    expect(shownOptions(event('berlin')).map((o) => o.id)).toEqual(first);
    expect([...first].sort()).toEqual(['a', 'b', 'c']);
  });
});
