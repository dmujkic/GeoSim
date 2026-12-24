import { describe, expect, it } from 'vitest';
import type { ContentBundle, EventDef } from '../src/types';
import { answerKind, answerTo } from '../src/answers';
import { choose, createWorld, replay } from '../src/game';
import { findEvent } from '../src/living';
import { isOthers, othersDecide, othersOption, situationDrift } from '../src/others';
import { runBaseline } from '../src/baseline';
import { clone } from '../src/state';
import { findNextEvent } from '../src/scheduler';
import { fixtureContent, makeEvent } from './fixture-content';

const event: EventDef = makeEvent({
  id: 'moscow_decides',
  window: { from: '1946-01', to: '1946-01' },
  decider: 'SUN',
  options: [
    { id: 'pressure', label: 'Pressure', description: '', plausibility: 'real', historical: true, outcomeText: '', effects: { 'relations.SUN:USA': -20, 'SUN.military': 4 } },
    { id: 'trade', label: 'Trade', description: '', plausibility: 'real', outcomeText: '', effects: { 'relations.SUN:USA': 10, 'SUN.economy': 6 } },
  ],
});
const content: ContentBundle = { ...fixtureContent, events: [event] };
const start = createWorld(content, 1);

describe('what others decide', () => {
  it('is history as long as the world is like history', () => {
    let w = start;
    for (let next = findNextEvent(w, content); next; next = findNextEvent(w, content)) w = othersDecide(content, next.world, next.event)!.after;
    expect(w.log).toEqual(runBaseline(content, 1).log);
  });

  it('changes when the reasons for it are gone, and is always the same in the same world', () => {
    const poor = clone(start);
    poor.date = '1946-01';
    poor.countries['SUN']!.economy = 2;
    poor.countries['SUN']!.stability = 20;
    poor.relations['SUN:USA'] = 90;
    expect(othersOption(content, poor, event)?.id).toBe('trade');
    expect(othersOption(content, clone(poor), event)?.id).toBe('trade');
  });

  it('takes what is open, and nothing if nothing is', () => {
    const closed = (ids: string[]): EventDef => ({ ...event, options: event.options.map((o) => (ids.includes(o.id) ? { ...o, requires: { flag: 'never' } } : o)) });
    expect(othersOption(content, start, closed(['pressure']))?.id).toBe('trade');
    expect(othersOption(content, start, closed(['pressure', 'trade']))).toBeUndefined();
  });

  it('measures how far a country is from its history', () => {
    expect(situationDrift(start, start, 'SUN')).toBe(0);
    const other = clone(start);
    other.countries['SUN']!.alignment = 'west';
    expect(situationDrift(other, start, 'SUN')).toBeCloseTo(0.4);
    expect(situationDrift(other, start, 'DEU')).toBe(0);
  });

  it('knows whose event it is', () => {
    expect(isOthers(event, 'USA')).toBe(true);
    expect(isOthers(event, 'SUN')).toBe(false);
    expect(isOthers(event, undefined)).toBe(false);
    expect(isOthers({ ...event, decider: undefined }, 'USA')).toBe(false);
  });
});

describe('answers', () => {
  const next = findNextEvent(start, content)!;
  const pressed = choose(next.world, event, 'pressure');

  it('are offered only where a decision touches the player', () => {
    expect(answerKind(next.world, pressed, 'SUN', 'USA')).toBe('unfriendly');
    expect(answerKind(next.world, choose(next.world, event, 'trade'), 'SUN', 'USA')).toBe('friendly');
    expect(answerKind(next.world, pressed, 'SUN', 'DEU')).toBeUndefined();
    expect(answerKind(next.world, pressed, 'USA', 'USA')).toBeUndefined();
    const war = clone(pressed);
    war.relations = next.world.relations;
    war.wars = [{ id: 'w', sides: [['SUN'], ['DEU']], start: '1946-01', casualties: 0 }];
    expect(answerKind(next.world, war, 'SUN', 'USA')).toBe('unfriendly');
  });

  it('stand in the save and can be replayed', () => {
    const answer = answerTo(content, event, 'unfriendly', 'USA', pressed);
    const after = choose(pressed, answer, 'press');
    expect(after.relations['SUN:USA']).toBe(pressed.relations['SUN:USA']! - 12);
    expect(findEvent(content, answer.id)?.options.map((o) => o.id)).toEqual(answer.options.map((o) => o.id));
    const choices = after.log.map(({ eventId, optionId }) => ({ eventId, optionId }));
    const again = replay(content, start, choices);
    expect(again.error).toBeUndefined();
    expect(again.world).toEqual(after);
    expect(replay(content, start, [...choices.slice(0, 1), { eventId: answer.id, optionId: 'nonsense' }]).error).toMatch('no such answer');
  });
});
