import { describe, it, expect } from 'vitest';
import { runBaseline, baselineAt, divergence, keyDivergences, countryDifferences } from '../src/baseline';
import { createWorld, replay, endPhase } from '../src/game';
import { findNextEvent } from '../src/scheduler';
import { countryCapital, countryName } from '../src/content';
import { clone } from '../src/state';
import { makeWorld } from './fixtures';
import { fixtureContent } from './fixture-content';

const DIVERGED = [
  { eventId: 'occupation_policy', optionId: 'pastoralize' },
  { eventId: 'stability_crisis_deu', optionId: 'send_aid' },
  { eventId: 'neutrality_talks', optionId: 'accept_neutrality' },
];

function playDiverged() {
  const r = replay(fixtureContent, createWorld(fixtureContent, 1), DIVERGED);
  expect(r.error).toBeUndefined();
  return endPhase(r.world, fixtureContent);
}

describe('runBaseline', () => {
  it('plays the whole phase with historical choices', () => {
    const w = runBaseline(fixtureContent, 1);
    expect(w.log.map((l) => `${l.eventId}:${l.optionId}`)).toEqual(['occupation_policy:rebuild', 'berlin_crisis:airlift', 'marshall_echo:accept']);
    expect(w.date).toBe('1946-12');
  });

  it('can stop at a date', () => {
    const w = runBaseline(fixtureContent, 1, '1945-12');
    expect(w.log.map((l) => l.eventId)).toEqual(['occupation_policy']);
    expect(w.date).toBe('1945-12');
  });
});

describe('divergence', () => {
  it('is 0 for identical worlds', () => {
    expect(divergence(makeWorld(), makeWorld())).toBe(0);
  });
  it('weights flags at 60%', () => {
    expect(divergence(makeWorld({ flags: ['a'] }), makeWorld({ flags: ['b'] }))).toBe(60);
  });
  it('weights values at 40%', () => {
    const player = makeWorld();
    player.world.tension = 80; // one of 18 compared values differs by 0.5
    expect(divergence(player, makeWorld())).toBe(1);
  });
  it('is above 0 for the diverged fixture path', () => {
    const d = divergence(playDiverged(), runBaseline(fixtureContent, 1));
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThanOrEqual(100);
  });
});

describe('keyDivergences', () => {
  it('lists non-historical choices and the flags they changed', () => {
    const diff = keyDivergences(fixtureContent, playDiverged(), runBaseline(fixtureContent, 1));
    expect(diff.choices).toEqual([
      { date: '1945-09', eventId: 'occupation_policy', eventTitle: 'occupation_policy', decider: 'USA', chosenLabel: 'Deindustrialize Germany', historicalLabel: 'Rebuild Germany' },
    ]);
    const gained = diff.flags.find((f) => f.flag === 'germany_neutral');
    expect(gained).toMatchObject({ kind: 'gained', description: 'germany neutral', cause: { eventId: 'occupation_policy', optionLabel: 'Deindustrialize Germany', setAt: '1945-09' } });
    const lost = diff.flags.find((f) => f.flag === 'germany_divided');
    expect(lost).toMatchObject({ kind: 'lost', cause: { eventId: 'occupation_policy', optionLabel: 'Rebuild Germany' } });
    expect(diff.flags.map((f) => f.flag).sort()).toEqual(
      ['berlin_airlift', 'germany_divided', 'germany_neutral', 'marshall_aid', 'marshall_plan', 'neutral_germany_treaty'].sort(),
    );
  });
});

describe('baselineAt', () => {
  const pending = (choices: { eventId: string; optionId: string }[]) => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), choices);
    expect(r.error).toBeUndefined();
    return findNextEvent(r.world, fixtureContent)!.world;
  };

  it('is empty history at the phase start, with the first event pending', () => {
    const player = pending([]);
    const base = baselineAt(fixtureContent, player);
    expect(base.log).toEqual([]);
    expect(divergence(player, base)).toBe(0);
  });

  it('excludes undecided events in the player month but applies delayed effects up to it', () => {
    const player = pending([{ eventId: 'occupation_policy', optionId: 'rebuild' }]);
    expect(player.date).toBe('1946-03');
    const base = baselineAt(fixtureContent, player);
    expect(base.log.map((l) => l.eventId)).toEqual(['occupation_policy']);
    expect(base.flags).toContain('marshall_aid');
    expect(divergence(player, base)).toBe(0);
  });

  it('includes events in the player month once the player has decided them', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [
      { eventId: 'occupation_policy', optionId: 'rebuild' },
      { eventId: 'berlin_crisis', optionId: 'airlift' },
    ]);
    expect(r.error).toBeUndefined();
    const base = baselineAt(fixtureContent, r.world);
    expect(base.log.map((l) => l.eventId)).toEqual(['occupation_policy', 'berlin_crisis']);
    expect(divergence(r.world, base)).toBe(0);
  });

  it('on a diverged path, keeps only the history before the player month', () => {
    const player = pending([
      { eventId: 'occupation_policy', optionId: 'pastoralize' },
      { eventId: 'stability_crisis_deu', optionId: 'send_aid' },
    ]);
    expect(player.date).toBe('1946-03');
    const base = baselineAt(fixtureContent, player);
    expect(base.log).toEqual([{ date: '1945-09', eventId: 'occupation_policy', optionId: 'rebuild' }]);
    expect(divergence(player, base)).toBeGreaterThan(0);
  });

  it('shows divergence on a diverged path', () => {
    const player = pending([{ eventId: 'occupation_policy', optionId: 'pastoralize' }]);
    expect(player.date).toBe('1945-09');
    expect(divergence(player, baselineAt(fixtureContent, player))).toBeGreaterThan(0);
  });
});

describe('countryDifferences', () => {
  it('lists the countries that differ clearly from history, most different first, with only the values that do', () => {
    const history = makeWorld();
    const player = clone(history);
    const [a, b, c] = Object.keys(history.countries) as [string, string, string];
    player.countries[a]!.economy -= 6;
    player.countries[b]!.stability -= 20;
    player.countries[b]!.freedom += 4; // too small to mention
    player.countries[c]!.freedom += 3;
    expect(countryDifferences(player, history)).toEqual([
      { country: b, values: [{ key: 'stability', player: player.countries[b]!.stability, history: history.countries[b]!.stability }] },
      { country: a, values: [{ key: 'economy', player: player.countries[a]!.economy, history: history.countries[a]!.economy }] },
    ]);
    expect(countryDifferences(player, history, 1).map((d) => d.country)).toEqual([b]);
    expect(countryDifferences(history, history)).toEqual([]);
  });
});

describe('countryName', () => {
  it('follows the world: the first name whose flag it has, or else the usual one', () => {
    const country = { id: 'DEU', name: 'West Germany', renamed: [{ ifFlag: 'neutral', name: 'Germany' }, { ifFlag: 'unified', name: 'United Germany' }] };
    expect(countryName(country, { flags: [] })).toBe('West Germany');
    expect(countryName(country, { flags: ['unified'] })).toBe('United Germany');
    expect(countryName(country, { flags: ['neutral', 'unified'] })).toBe('Germany');
  });
});

describe('countryCapital', () => {
  it('moves with the name where the content says so, and stays otherwise', () => {
    const berlin = { name: 'Berlin', point: [13.41, 52.52] as [number, number] };
    const bonn = { name: 'Bonn', point: [7.1, 50.73] as [number, number] };
    const country = { id: 'DEU', name: 'West Germany', capital: bonn, renamed: [{ ifFlag: 'unified', name: 'Germany', capital: berlin }, { ifFlag: 'other', name: 'Other' }] };
    expect(countryCapital(country, { flags: [] })).toEqual(bonn);
    expect(countryCapital(country, { flags: ['unified'] })).toEqual(berlin);
    expect(countryCapital(country, { flags: ['other'] })).toEqual(bonn);
  });
});
