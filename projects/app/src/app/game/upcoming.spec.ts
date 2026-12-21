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

describe('upcomingEvents with slot variants', () => {
  const base = testContent.events.find((e) => e.id === 'berlin_crisis')!;
  const anchor = { ...base, id: 'slot_anchor', slot: 'test_slot', requires: undefined };
  const variant = { ...base, id: 'slot_variant', slot: 'test_slot', type: 'variant' as const, requires: { flag: 'germany_divided' } };
  const content = { ...testContent, events: [anchor, variant] };

  it('lists only the variant that would win the slot', () => {
    const w = { ...createWorld(content, 1), date: '1945-10', flags: ['germany_divided'] };
    expect(upcomingEvents(w, content, null).map((e) => e.id)).toEqual(['slot_variant']);
    const plain = { ...createWorld(content, 1), date: '1945-10', flags: [] };
    expect(upcomingEvents(plain, content, null).map((e) => e.id)).toEqual(['slot_anchor']);
  });
});
