import { choose, createWorld } from '@geosim/engine';
import { testContent, occupationEvent } from '../../testing/test-content';
import { valueChanges } from './value-changes';

describe('valueChanges', () => {
  it('lists world, country and relation changes with readable labels', () => {
    const before = createWorld(testContent, 1);
    const after = choose(before, occupationEvent, 'pastoralize');
    expect(valueChanges(before, after, testContent)).toEqual([
      { label: 'Tension', delta: -5 },
      { label: 'Germany economy', delta: -20 },
      { label: 'Soviet Union–United States relations', delta: 10 },
    ]);
  });

  it('is empty when nothing changed', () => {
    const w = createWorld(testContent, 1);
    expect(valueChanges(w, w, testContent)).toEqual([]);
  });
});
