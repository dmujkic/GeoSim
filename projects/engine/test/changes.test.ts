import { describe, expect, it } from 'vitest';
import { mapSigns, worldChanges } from '../src/changes';
import { createWorld } from '../src/game';
import type { ContentBundle, CountryState, WorldState } from '../src/types';
import { fixtureContent } from './fixture-content';

const content: ContentBundle = {
  ...fixtureContent,
  countries: [
    { id: 'USA', name: 'United States', capital: { name: 'Washington', point: [-77, 39] } },
    { id: 'SUN', name: 'Soviet Union', capital: { name: 'Moscow', point: [37, 55] }, renamed: [{ ifFlag: 'ended', name: 'Russia' }] },
    { id: 'DEU', name: 'Germany', capital: { name: 'Berlin', point: [13, 52] }, goneWith: ['swallowed'] },
  ],
  wars: [
    { id: 'war_a', name: 'the war in Korea', point: [127, 38] },
    { id: 'war_b', name: 'the war in Korea', point: [127, 38] },
    { id: 'war_c', name: 'the war in the hills', point: [66, 34], flag: 'hill_war' },
  ],
};
const start = createWorld(fixtureContent, 1);
const base: WorldState = { ...start, flags: [], wars: [], countries: { ...start.countries, DEU: { ...start.countries['DEU']!, government: 'democracy', stability: 50, alignment: 'west' } } };
const germany = (change: Partial<CountryState>): WorldState => ({ ...base, countries: { ...base.countries, DEU: { ...base.countries['DEU']!, ...change } } });
const war = (id: string) => ({ id, sides: [['USA'], ['DEU']] as [string[], string[]], start: '1946-01', casualties: 0 });
const texts = (before: WorldState, after: WorldState) => worldChanges(content, before, after).map((c) => c.text);

describe('worldChanges', () => {
  it('says nothing where nothing changed that a map can show', () => {
    expect(texts(base, germany({ economy: 1, stability: 40 }))).toEqual([]);
  });

  it('tells of sides, governments, the bomb and collapse, with a place', () => {
    const changes = worldChanges(content, base, germany({ alignment: 'east', government: 'communist', nuclear: true, stability: 8 }));
    expect(changes.map((c) => c.text)).toEqual(['Germany joins the Eastern side.', 'Germany has a new government: communist.', 'Germany has the atomic bomb.', 'Germany is close to falling apart.']);
    expect(changes.every((c) => c.country === 'DEU' && c.point?.[0] === 13)).toBe(true);
    expect(texts(germany({ stability: 8 }), base)).toEqual(['Germany has steadied itself.']);
  });

  it('calls independence what it is, and the loss of it', () => {
    const colony = germany({ government: 'colony' });
    expect(texts(colony, germany({ alignment: 'nonaligned' }))).toEqual(['Germany has a government of its own: democracy.']);
    expect(texts(base, colony)).toEqual(['Germany loses its own government: colony.']);
  });

  it('knows wars by their name, so that one that goes on under other rules neither ends nor begins', () => {
    const [a, b] = [{ ...base, wars: [war('war_a')] }, { ...base, wars: [{ ...war('war_a'), end: '1946-05' }, war('war_b')] }];
    expect(texts(base, a)).toEqual(['The war in Korea begins.']);
    expect(texts(a, b)).toEqual([]);
    expect(texts(b, base)).toEqual(['The war in Korea ends.']);
    expect(texts(base, { ...base, flags: ['hill_war'] })).toEqual(['The war in the hills begins.']);
  });

  it('uses the names of the world, and is silent about a country that is part of another one', () => {
    expect(texts(base, { ...base, flags: ['ended'] })).toEqual(['The Soviet Union is now Russia.']);
    expect(texts(base, { ...germany({ alignment: 'east' }), flags: ['swallowed'] })).toEqual([]);
  });
});

describe('mapSigns', () => {
  it('marks open wars and countries close to falling apart', () => {
    const world = { ...germany({ stability: 10 }), wars: [war('war_a')] };
    expect(mapSigns(content, world)).toEqual([
      { id: 'war_a', kind: 'war', text: 'The war in Korea', point: [127, 38] },
      { id: 'DEU', kind: 'trouble', text: 'Germany is close to falling apart', point: [13, 52] },
    ]);
    expect(mapSigns(content, base)).toEqual([]);
  });
});

describe('worldChanges in Croatian', () => {
  it('says the same without a verb that would have to agree with the country', () => {
    const hr: ContentBundle = { ...content, language: 'hr', governments: { 'military junta': 'vojna hunta' }, countries: content.countries.map((c) => (c.id === 'DEU' ? { ...c, name: 'Njemačka' } : c)), wars: [{ id: 'war_a', name: 'rat u Koreji', point: [127, 38] }] };
    const after = { ...germany({ government: 'military junta', alignment: 'east', stability: 5 }), wars: [war('war_a')] };
    expect(worldChanges(hr, base, after).map((c) => c.text)).toEqual(['Počinje rat u Koreji.', 'Njemačka: prelazak u istočni tabor.', 'Njemačka: nova vlast (vojna hunta).', 'Njemačka: zemlja je pred raspadom.']);
  });
});
