import { describe, expect, it } from 'vitest';
import type { ContentBundle, EventDef } from '../src/types';
import { cameBefore, cameLater, toldBy } from '../src/context';
import { choose, createWorld } from '../src/game';
import { fixtureContent, makeEvent } from './fixture-content';

const options = (flag: string): EventDef['options'] => [
  { id: 'real', label: 'As in history', description: '', historical: true, plausibility: 'real', outcomeText: '', setFlags: [flag] },
  { id: 'other', label: 'Something else', description: '', plausibility: 'real', outcomeText: '', setFlags: ['germany_neutral'] },
];
const first = makeEvent({ id: 'first', inShort: 'In 1945 the first came.', options: options('germany_divided') });
const second = makeEvent({ id: 'second', inShort: 'In 1946 the second came.', before: ['first'], window: { from: '1946-02', to: '1946-02' }, options: options('marshall_aid') });
const third = makeEvent({ id: 'third', slot: 'end', inShort: 'In 1946 the third came.', before: ['second'], window: { from: '1946-06', to: '1946-06' } });
const instead = makeEvent({ id: 'instead', slot: 'end', type: 'variant', requires: { flag: 'germany_neutral' }, window: { from: '1946-06', to: '1946-06' }, options: options('nato_early').map(({ historical: _h, ...o }) => o) });
const content: ContentBundle = { ...fixtureContent, events: [first, second, third, instead] };
const start = createWorld(content, 1);
const ids = (list: { eventId: string }[]) => list.map((e) => e.eventId);

describe('cameBefore', () => {
  it('tells what history did, where this world did the same', () => {
    const w = choose(choose(start, first, 'real'), second, 'real');
    expect(cameBefore(content, w, third, 1)).toEqual([{ eventId: 'second', title: 'second', date: w.log[1]!.date, inShort: 'In 1946 the second came.' }]);
  });

  it('tells the decision where it was another one', () => {
    const w = choose(start, first, 'other');
    expect(cameBefore(content, w, second, 1)).toEqual([{ eventId: 'first', title: 'first', date: w.log[0]!.date, decision: 'Something else' }]);
  });

  it('goes back to what led to an event that did not come here', () => {
    expect(ids(cameBefore(content, choose(start, first, 'other'), third, 1))).toEqual(['first']);
    expect(cameBefore(content, start, third, 1)).toEqual([]);
  });

  it('takes for granted what happened before the first phase played', () => {
    expect(cameBefore(content, start, third, 2)).toEqual([{ eventId: 'second', title: 'second', date: '1946-02', inShort: 'In 1946 the second came.' }]);
  });

  it('names for an event of this world alone the decision that made it possible', () => {
    expect(cameBefore(content, choose(start, first, 'other'), instead, 1)).toMatchObject([{ eventId: 'first', decision: 'Something else' }]);
  });
});

describe('cameLater', () => {
  it('is the same link the other way round', () => {
    expect(ids(cameLater(content, first))).toEqual(['second']);
    expect(cameLater(content, third)).toEqual([]);
    expect(cameLater(content, { ...first, ledTo: ['nothing', 'of', 'it'] })).toEqual([]);
  });
});

describe('toldBy', () => {
  const war = 'In June 1950 the war began. Many countries sent soldiers. It lasted until 1953. In October 1950 the front moved.';
  it('leaves out what is still to come', () => {
    expect(toldBy(war, '1950-06', '1950-09')).toBe('In June 1950 the war began. Many countries sent soldiers.');
    expect(toldBy(war, '1950-06', '1953-07')).toBe('In June 1950 the war began. Many countries sent soldiers. In October 1950 the front moved.');
    expect(toldBy(war, '1950-06', '1954-01')).toBe(war);
  });
  it('knows months of the same year', () => {
    const text = 'In March 2011 it began. It went on until October. Then it was over.';
    expect(toldBy(text, '2011-03', '2011-08')).toBe('In March 2011 it began. Then it was over.');
    expect(toldBy(text, '2011-03', '2012-01')).toBe(text);
  });
  it('always keeps the beginning', () => {
    expect(toldBy('In 1960 it came.', '1959-12', '1959-12')).toBe('In 1960 it came.');
  });
});

describe('toldBy in Croatian', () => {
  it('knows the months in every case, and that a full stop after a number ends no sentence', () => {
    const war = 'U lipnju 1950. počeo je rat. Mnoge su zemlje poslale vojnike. U listopadu se bojišnica pomaknula. Rat je 1953. završio bez pobjednika.';
    expect(toldBy(war, '1950-06', '1950-09', 'hr')).toBe('U lipnju 1950. počeo je rat. Mnoge su zemlje poslale vojnike.');
    expect(toldBy(war, '1950-06', '1950-11', 'hr')).toBe('U lipnju 1950. počeo je rat. Mnoge su zemlje poslale vojnike. U listopadu se bojišnica pomaknula.');
  });
});
