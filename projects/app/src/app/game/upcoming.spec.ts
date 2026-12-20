import { createWorld } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { upcomingEvents } from './upcoming';

describe('upcomingEvents', () => {
  it('lists events whose conditions hold now, excluding the current one', () => {
    const w = createWorld(testContent, 1);
    expect(upcomingEvents(w, testContent, 'occupation_policy')).toEqual([]);
    expect(upcomingEvents(w, testContent, null).map((e) => e.id)).toEqual(['occupation_policy']);
  });

  it('includes events unlocked by earlier choices, in date order', () => {
    const w = { ...createWorld(testContent, 1), date: '1945-10', flags: ['germany_divided'], firedEvents: ['occupation_policy'] };
    expect(upcomingEvents(w, testContent, null).map((e) => e.id)).toEqual(['berlin_crisis']);
  });

  it('leaves out events whose window has passed', () => {
    const w = { ...createWorld(testContent, 1), date: '1946-10', flags: ['germany_divided'], firedEvents: ['occupation_policy'] };
    expect(upcomingEvents(w, testContent, null)).toEqual([]);
  });
});
