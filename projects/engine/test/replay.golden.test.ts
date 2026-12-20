import { describe, it, expect } from 'vitest';
import { createWorld, replay, endPhase, runBaseline, divergence, keyDivergences, indicators, compareIndicators, type Choice } from '../src/index';
import { fixtureContent } from './fixture-content';

const PATHS: Record<string, Choice[]> = {
  historical: [
    { eventId: 'occupation_policy', optionId: 'rebuild' },
    { eventId: 'berlin_crisis', optionId: 'airlift' },
    { eventId: 'marshall_echo', optionId: 'accept' },
  ],
  convoy: [
    { eventId: 'occupation_policy', optionId: 'rebuild' },
    { eventId: 'berlin_crisis', optionId: 'convoy' },
    { eventId: 'marshall_echo', optionId: 'accept' },
  ],
  neutral: [
    { eventId: 'occupation_policy', optionId: 'pastoralize' },
    { eventId: 'stability_crisis_deu', optionId: 'ignore' },
    { eventId: 'neutrality_talks', optionId: 'refuse' },
  ],
};

describe.each(Object.entries(PATHS))('golden path: %s', (name, choices) => {
  const run = () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), choices);
    expect(r.error).toBeUndefined();
    expect(r.finished).toBe(true);
    return endPhase(r.world, fixtureContent);
  };

  it('produces the recorded end-of-phase world and report', () => {
    const world = run();
    const baseline = runBaseline(fixtureContent, 1);
    expect({
      world,
      indicators: compareIndicators(indicators(world), indicators(baseline)),
      divergence: divergence(world, baseline),
      diff: keyDivergences(fixtureContent, world, baseline),
    }).toMatchSnapshot();
  });

  it('is identical on every run', () => {
    expect(run()).toEqual(run());
  });

  if (name === 'historical') {
    it('matches the baseline exactly', () => {
      expect(divergence(run(), runBaseline(fixtureContent, 1))).toBe(0);
    });
  }
});
