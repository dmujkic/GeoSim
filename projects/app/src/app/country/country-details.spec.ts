import { choose, createWorld } from '@geosim/engine';
import { berlinEvent, occupationEvent, testContent } from '../../testing/test-content';
import { countryDetails } from './country-details';

describe('countryDetails', () => {
  it('gives the country values and the decided events that involve it, newest first', () => {
    let world = choose(createWorld(testContent, 1), occupationEvent, 'rebuild');
    world = choose({ ...world, date: '1946-03' }, berlinEvent, 'airlift');
    const deu = countryDetails(testContent, world, 'DEU');
    expect(deu.name).toBe('Germany');
    expect(deu.state?.economy).toBe(30);
    expect(deu.events).toEqual([
      { date: '1946-03', title: 'Berlin is cut off', choice: 'Organize an airlift' },
      { date: '1945-09', title: 'The future of occupied Germany', choice: 'Rebuild Germany' },
    ]);
    expect(countryDetails(testContent, world, 'SUN').events).toEqual([]);
  });

  it('handles countries the world does not track', () => {
    const details = countryDetails(testContent, createWorld(testContent, 1), 'XYZ');
    expect(details).toEqual({ id: 'XYZ', name: 'XYZ', state: null, government: '', events: [] });
  });

  it('keeps only the five most recent events', () => {
    let world = createWorld(testContent, 1);
    for (let i = 0; i < 7; i++) world = { ...world, log: [...world.log, { date: `1945-0${i + 1}`, eventId: 'occupation_policy', optionId: 'rebuild' }] };
    expect(countryDetails(testContent, world, 'USA').events.map((e) => e.date)).toEqual(['1945-07', '1945-06', '1945-05', '1945-04', '1945-03']);
  });
});
