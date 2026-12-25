import { describe, it, expect } from 'vitest';
import { indicators, compareIndicators, INDICATOR_KEYS, LOWER_IS_BETTER } from '../src/scoring';
import { makeWorld } from './fixtures';

describe('indicators', () => {
  it('computes all five indicators for a peaceful world', () => {
    // population 375: economy (85*140+40*170+20*65)/375 = 53.3, stability 68.5, freedom 39.6
    expect(indicators(makeWorld())).toEqual({ peace: 85, prosperity: 53, stability: 69, freedom: 40, nuclearRisk: 20 });
  });

  it('lowers peace and stability during wars', () => {
    const w = makeWorld({ wars: [{ id: 'x', sides: [['USA'], ['SUN']], start: '1945-09', casualties: 4_000_000 }] });
    const i = indicators(w);
    expect(i.peace).toBe(76); // 100 - 15 - 4 - 5
    expect(i.stability).toBe(66); // 68.5 - 3
  });

  it('keeps counting casualties of ended wars, but not their active-war penalty', () => {
    const w = makeWorld({ wars: [{ id: 'x', sides: [['USA'], ['SUN']], start: '1945-09', end: '1946-01', casualties: 4_000_000 }] });
    expect(indicators(w).peace).toBe(81); // 100 - 15 - 4
  });
});

describe('compareIndicators', () => {
  it('marks each indicator better, worse or the same, inverting nuclear risk', () => {
    const history = { peace: 62, prosperity: 55, stability: 48, freedom: 44, nuclearRisk: 30 };
    const player = { peace: 71, prosperity: 51, stability: 48, freedom: 44, nuclearRisk: 41 };
    expect(compareIndicators(player, history)).toEqual([
      { key: 'peace', player: 71, history: 62, verdict: 'better' },
      { key: 'prosperity', player: 51, history: 55, verdict: 'worse' },
      { key: 'stability', player: 48, history: 48, verdict: 'same' },
      { key: 'freedom', player: 44, history: 44, verdict: 'same' },
      { key: 'nuclearRisk', player: 41, history: 30, verdict: 'worse' },
    ]);
  });
});

describe('indicator key lists', () => {
  it('are read-only', () => {
    // Type-level check (npm run typecheck): mutating the shared lists must not compile.
    const mutate = () => {
      // @ts-expect-error INDICATOR_KEYS is readonly
      INDICATOR_KEYS.push('peace');
      // @ts-expect-error LOWER_IS_BETTER is readonly
      LOWER_IS_BETTER.push('peace');
    };
    expect(typeof mutate).toBe('function');
    expect(INDICATOR_KEYS).toEqual(['peace', 'prosperity', 'stability', 'freedom', 'nuclearRisk']);
    expect(LOWER_IS_BETTER).toEqual(['nuclearRisk']);
  });
});
