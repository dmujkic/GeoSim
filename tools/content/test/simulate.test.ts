import { describe, it, expect, beforeAll } from 'vitest';
import type { ContentBundle } from '@geosim/engine';
import { loadContent } from '../src/loader';
import { failedParts, formatSimulation, simulate } from '../src/simulate';
import { VALID_FILES, writeContent } from './helpers';

let content: ContentBundle;

beforeAll(async () => {
  const { bundle } = await loadContent(await writeContent(VALID_FILES));
  if (!bundle) throw new Error('fixture content failed to load');
  content = structuredClone(bundle);
  // An anchor only history's choice leads to.
  const policy = content.events.find((e) => e.id === 'occupation_policy')!;
  content.events.push({ ...structuredClone(policy), id: 'divided_later', slot: undefined, window: { from: '1946-12', to: '1946-12' }, requires: { flag: 'germany_divided' } });
});

describe('simulate', () => {
  it('plays history when every choice follows it', () => {
    const [phase] = simulate(content, { games: 3, history: 1 });
    expect(phase!.events).toEqual(Array(3).fill(phase!.historyEvents));
    expect(phase!.skipped).toEqual([]);
  });

  it('is repeatable, and says which anchors diverged games miss and why', () => {
    const opts = { games: 40, history: 0, seed: 5, flags: ['germany_divided'] };
    const results = simulate(content, opts);
    expect(simulate(content, opts)).toEqual(results);
    const [phase] = results;
    const missed = phase!.skipped.find((s) => s.eventId === 'divided_later')!;
    expect(missed.games).toBeGreaterThan(0);
    expect(missed.games).toBeLessThan(40);
    expect(missed.reasons).toEqual([{ reason: 'nothing instead; needs germany_divided', games: missed.games }]);
    expect(phase!.ends.find((e) => e.flag === 'germany_divided')).toEqual({ flag: 'germany_divided', inHistory: true, games: 40 - missed.games });
    // No game starts the phase divided, so they are all counted as "without".
    expect(phase!.split).toEqual([{ flag: 'germany_divided', with: [], without: phase!.events }]);
    expect(formatSimulation(results, opts)).toContain('divided_later');
  });

  it('counts only the months asked for', () => {
    const [phase] = simulate(content, { games: 1, history: 1, from: '1946-12', to: '1946-12' });
    expect(phase!.historyEvents).toBe(1);
    expect(phase!.events).toEqual([1]);
  });

  it('names the smallest parts of a condition that fail', () => {
    const world = { flags: ['a'], countries: {}, relations: {}, world: { tension: 10, nuclearRisk: 0, decolonization: 0 } } as never;
    const condition = { all: [{ flag: 'a' }, { not: { flag: 'a' } }, { any: [{ flag: 'b' }, { flag: 'c' }] }, { var: 'world.tension', gte: 20 }] };
    expect(failedParts(condition, world)).toEqual(['not a', '(b or c)', 'world.tension gte 20']);
  });
});
