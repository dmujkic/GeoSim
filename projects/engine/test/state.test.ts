import { describe, it, expect } from 'vitest';
import { parsePath, getValue, relationKey, hasFlag, clone, clamp, isNumericPath, compareIds, EngineError } from '../src/state';
import { makeWorld } from './fixtures';

describe('relationKey', () => {
  it('sorts the pair', () => {
    expect(relationKey('USA', 'SUN')).toBe('SUN:USA');
    expect(relationKey('SUN', 'USA')).toBe('SUN:USA');
  });
});

describe('compareIds', () => {
  it('orders by code unit, independent of locale', () => {
    const sorted = ['z', 't_x', 'y1', 'b', 's1', 'i2', 'aa_x'].sort(compareIds);
    expect(sorted).toEqual(['aa_x', 'b', 'i2', 's1', 't_x', 'y1', 'z']);
    expect(compareIds('aa_x', 'b')).toBe(-1);
    expect(compareIds('i2', 'y1')).toBe(-1);
    expect(compareIds('s1', 't_x')).toBe(-1);
    expect(compareIds('t_x', 'z')).toBe(-1);
    expect(compareIds('b', 'aa_x')).toBe(1);
    expect(compareIds('b', 'b')).toBe(0);
  });
});

describe('parsePath', () => {
  it('parses world paths', () => {
    expect(parsePath('world.tension')).toEqual({ kind: 'world', key: 'tension' });
  });
  it('parses country paths', () => {
    expect(parsePath('DEU.stability')).toEqual({ kind: 'country', country: 'DEU', key: 'stability' });
  });
  it('parses and normalizes relation paths', () => {
    expect(parsePath('relations.USA:SUN')).toEqual({ kind: 'relation', key: 'SUN:USA' });
  });
  it.each(['tension', 'world.prestige', 'DEU.prestige', 'deu.stability', 'relations.USA', 'relations.USA:SU'])(
    'rejects "%s"',
    (p) => {
      expect(() => parsePath(p)).toThrow(EngineError);
    },
  );
  it('rejects a relation from a country to itself', () => {
    expect(() => parsePath('relations.USA:USA')).toThrow(new EngineError('Invalid value path "relations.USA:USA"'));
  });
  it('knows which paths are numeric', () => {
    expect(isNumericPath(parsePath('DEU.economy'))).toBe(true);
    expect(isNumericPath(parsePath('DEU.alignment'))).toBe(false);
    expect(isNumericPath(parsePath('world.tension'))).toBe(true);
    expect(isNumericPath(parsePath('relations.USA:SUN'))).toBe(true);
  });
});

describe('getValue', () => {
  const w = makeWorld();
  it('reads world values', () => {
    expect(getValue(w, 'world.tension')).toBe(30);
  });
  it('reads country values', () => {
    expect(getValue(w, 'DEU.economy')).toBe(20);
    expect(getValue(w, 'USA.alignment')).toBe('west');
  });
  it('reads relations, defaulting to 0', () => {
    expect(getValue(w, 'relations.USA:SUN')).toBe(20);
    expect(getValue(w, 'relations.USA:DEU')).toBe(0);
  });
  it('throws on unknown countries', () => {
    expect(() => getValue(w, 'FRA.economy')).toThrow('Unknown country "FRA"');
  });
});

describe('helpers', () => {
  it('hasFlag', () => {
    expect(hasFlag(makeWorld({ flags: ['a'] }), 'a')).toBe(true);
    expect(hasFlag(makeWorld(), 'a')).toBe(false);
  });
  it('clone is deep', () => {
    const w = makeWorld();
    const c = clone(w);
    c.countries.DEU.economy = 99;
    expect(w.countries.DEU.economy).toBe(20);
  });
  it('clamp', () => {
    expect(clamp(120, 0, 100)).toBe(100);
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(clamp(50, 0, 100)).toBe(50);
  });
});
