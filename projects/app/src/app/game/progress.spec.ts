import { choose, createWorld } from '@geosim/engine';
import { berlinEvent, occupationEvent, testContent } from '../../testing/test-content';
import { phaseProgress } from './progress';

describe('phaseProgress', () => {
  it('starts with nothing decided and counts what can still come up', () => {
    const w = createWorld(testContent, 1);
    expect(phaseProgress(w, testContent)).toEqual({ decided: 0, withHistory: 0, followedHistory: 0, remaining: 1, monthsDone: 0, monthsTotal: 15 });
  });

  it('counts decisions, how many followed history, and events unlocked by them', () => {
    let w = createWorld(testContent, 1);
    w = choose(w, occupationEvent, 'rebuild');
    w = { ...w, date: '1946-04' };
    expect(phaseProgress(w, testContent)).toMatchObject({ decided: 1, withHistory: 1, followedHistory: 1, remaining: 1, monthsDone: 7 });
    w = choose(w, berlinEvent, 'convoy');
    expect(phaseProgress(w, testContent)).toMatchObject({ decided: 2, withHistory: 2, followedHistory: 1, remaining: 0 });
  });

  it('ignores decisions from earlier phases in a continued world', () => {
    let w = createWorld(testContent, 1);
    w = choose(w, occupationEvent, 'rebuild');
    const next = createWorld(testContent, 2, { ...w });
    expect(phaseProgress(next, testContent).decided).toBe(0);
  });
});
