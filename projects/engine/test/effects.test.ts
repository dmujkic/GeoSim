import { describe, it, expect } from 'vitest';
import { applyEffect, scheduleLater, applyDue } from '../src/effects';
import { clone } from '../src/state';
import { makeWorld } from './fixtures';

const src = { eventId: 'e1', optionId: 'o1' };

describe('applyEffect', () => {
  it('applies deltas and clamps them', () => {
    const w = applyEffect(makeWorld(), { effects: { 'world.tension': 80, 'DEU.economy': -50, 'relations.USA:DEU': -150 } }, src);
    expect(w.world.tension).toBe(100);
    expect(w.countries.DEU.economy).toBe(0);
    expect(w.relations['DEU:USA']).toBe(-100);
  });

  it('rejects deltas on non-numeric values', () => {
    expect(() => applyEffect(makeWorld(), { effects: { 'DEU.alignment': 1 } }, src)).toThrow('"DEU.alignment" is not a numeric value');
  });

  it('rejects unknown countries', () => {
    expect(() => applyEffect(makeWorld(), { effects: { 'FRA.economy': 1 } }, src)).toThrow('Unknown country "FRA"');
  });

  it('sets flags once, sorted, and records their source', () => {
    const w1 = applyEffect(makeWorld({ date: '1948-06' }), { setFlags: ['b', 'a'] }, src);
    expect(w1.flags).toEqual(['a', 'b']);
    expect(w1.flagSources.a).toEqual({ eventId: 'e1', optionId: 'o1', setAt: '1948-06' });
    const w2 = applyEffect({ ...w1, date: '1949-01' }, { setFlags: ['a'] }, { eventId: 'e2', optionId: 'o2' });
    expect(w2.flags).toEqual(['a', 'b']);
    expect(w2.flagSources.a?.eventId).toBe('e1');
  });

  it('clears flags and their source', () => {
    const w = applyEffect(applyEffect(makeWorld(), { setFlags: ['a'] }, src), { clearFlags: ['a'] }, src);
    expect(w.flags).toEqual([]);
    expect(w.flagSources.a).toBeUndefined();
  });

  it('patches countries', () => {
    const w = applyEffect(makeWorld(), { setCountry: { DEU: { alignment: 'west', alignmentStrength: 60 } } }, src);
    expect(w.countries.DEU.alignment).toBe('west');
    expect(w.countries.DEU.alignmentStrength).toBe(60);
  });

  it('never changes the world it is given', () => {
    const before = applyEffect(makeWorld(), { startWar: { id: 'korea', sides: [['USA'], ['SUN']] }, setFlags: ['a'] }, src);
    const copy = clone(before);
    const after = applyEffect(
      before,
      {
        effects: { 'world.tension': 5, 'DEU.economy': 5, 'relations.SUN:USA': -5 },
        setFlags: ['b'], clearFlags: ['a'], setCountry: { DEU: { government: 'democracy' } }, addCasualties: { korea: 5 }, endWar: 'korea',
      },
      src,
    );
    scheduleLater(after, [{ in: '1m', setFlags: ['c'] }], src);
    expect(before).toEqual(copy);
    expect(after.pending).toEqual([]);
  });

  it('starts, escalates and ends wars', () => {
    let w = applyEffect(makeWorld({ date: '1950-06' }), { startWar: { id: 'korea', sides: [['USA'], ['SUN']] } }, src);
    expect(w.wars).toEqual([{ id: 'korea', sides: [['USA'], ['SUN']], start: '1950-06', casualties: 0 }]);
    w = applyEffect(w, { addCasualties: { korea: 1000 } }, src);
    expect(w.wars[0]?.casualties).toBe(1000);
    w = applyEffect({ ...w, date: '1953-07' }, { endWar: 'korea' }, src);
    expect(w.wars[0]?.end).toBe('1953-07');
    expect(() => applyEffect(w, { startWar: { id: 'korea', sides: [['USA'], ['SUN']] } }, src)).toThrow('War "korea" already exists');
  });

  it('copies war sides so the world does not share arrays with content', () => {
    const effect = { startWar: { id: 'korea', sides: [['USA'], ['SUN']] as [string[], string[]] } };
    const w = applyEffect(makeWorld(), effect, src);
    w.wars[0]!.sides[0].push('DEU');
    expect(effect.startWar.sides[0]).toEqual(['USA']);
  });

  it('does not mutate its input', () => {
    const before = makeWorld();
    applyEffect(before, { effects: { 'world.tension': 10 }, setFlags: ['x'] }, src);
    expect(before.world.tension).toBe(30);
    expect(before.flags).toEqual([]);
  });
});

describe('delayed effects', () => {
  it('schedules later effects relative to the current date', () => {
    const w = scheduleLater(makeWorld({ date: '1948-06' }), [{ in: '12m', setFlags: ['nato_early'] }], src);
    expect(w.pending).toEqual([{ due: '1949-06', effect: { setFlags: ['nato_early'] }, eventId: 'e1', optionId: 'o1' }]);
  });

  it('applies due effects in date order and advances the date', () => {
    let w = makeWorld({ date: '1948-06' });
    w = scheduleLater(w, [{ in: '6m', effects: { 'world.tension': 10 } }, { in: '2m', setFlags: ['a'] }, { in: '2y', setFlags: ['far'] }], src);
    const after = applyDue(w, '1948-12');
    expect(after.date).toBe('1948-12');
    expect(after.world.tension).toBe(40);
    expect(after.flagSources.a?.setAt).toBe('1948-08');
    expect(after.pending.map((p) => p.due)).toEqual(['1950-06']);
  });

  it('only moves the clock when nothing is due, leaving the input world as it was', () => {
    const w = scheduleLater(makeWorld({ date: '1948-06' }), [{ in: '2y', setFlags: ['far'] }], src);
    const before = JSON.parse(JSON.stringify(w)) as typeof w;
    const after = applyDue(w, '1948-12');
    expect(after.date).toBe('1948-12');
    expect(after.pending).toEqual(w.pending);
    expect(w).toEqual(before);
    expect(applyDue(w, '1948-01')).toBe(w);
    expect(scheduleLater(w, [], src)).toBe(w);
  });
});
