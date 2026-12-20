import { describe, it, expect } from 'vitest';
import { evaluate, specificity } from '../src/conditions';
import { makeWorld } from './fixtures';

const w = makeWorld({ flags: ['germany_divided'] });

describe('evaluate', () => {
  it('treats a missing condition as true', () => {
    expect(evaluate(undefined, w)).toBe(true);
  });
  it('checks flags', () => {
    expect(evaluate({ flag: 'germany_divided' }, w)).toBe(true);
    expect(evaluate({ flag: 'marshall_plan' }, w)).toBe(false);
  });
  it('compares numbers', () => {
    expect(evaluate({ var: 'world.tension', gte: 30 }, w)).toBe(true);
    expect(evaluate({ var: 'world.tension', gte: 31 }, w)).toBe(false);
    expect(evaluate({ var: 'DEU.stability', lte: 40 }, w)).toBe(true);
    expect(evaluate({ var: 'DEU.stability', gte: 10, lte: 39 }, w)).toBe(false);
  });
  it('compares with eq, including strings', () => {
    expect(evaluate({ var: 'USA.alignment', eq: 'west' }, w)).toBe(true);
    expect(evaluate({ var: 'SUN.alignment', eq: 'west' }, w)).toBe(false);
    expect(evaluate({ var: 'USA.nuclear', eq: true }, w)).toBe(true);
  });
  it('combines with all, any and not', () => {
    expect(evaluate({ all: [{ flag: 'germany_divided' }, { var: 'world.tension', gte: 20 }] }, w)).toBe(true);
    expect(evaluate({ all: [{ flag: 'germany_divided' }, { flag: 'x' }] }, w)).toBe(false);
    expect(evaluate({ any: [{ flag: 'x' }, { flag: 'germany_divided' }] }, w)).toBe(true);
    expect(evaluate({ not: { flag: 'germany_divided' } }, w)).toBe(false);
  });
  it('throws on invalid paths', () => {
    expect(() => evaluate({ var: 'world.prestige', gte: 1 }, w)).toThrow('Invalid value path "world.prestige"');
  });
});

describe('specificity', () => {
  it('counts leaf conditions', () => {
    expect(specificity(undefined)).toBe(0);
    expect(specificity({ flag: 'a' })).toBe(1);
    expect(specificity({ all: [{ flag: 'a' }, { flag: 'b' }, { var: 'world.tension', gte: 1 }] })).toBe(3);
  });
  it('uses the least specific branch of any', () => {
    expect(specificity({ any: [{ flag: 'a' }, { all: [{ flag: 'b' }, { flag: 'c' }] }] })).toBe(1);
  });
  it('counts inside not', () => {
    expect(specificity({ not: { all: [{ flag: 'a' }, { flag: 'b' }] } })).toBe(2);
  });
});
