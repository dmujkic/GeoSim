import { describe, expect, it } from 'vitest';
import { choose, createWorld, endPhase, historicalOption } from '../src/game';
import { loadSaveWorld, parseSave, WORLD_RULES } from '../src/save';
import { findEvent, historyAt, yearPasses } from '../src/living';
import { findNextEvent } from '../src/scheduler';
import { runBaseline } from '../src/baseline';
import { governmentKind } from '../src/state';
import type { ContentBundle, TemplateDef, WorldState } from '../src/types';
import { fixtureContent } from './fixture-content';

const crisis: TemplateDef = {
  id: 'trouble',
  phases: [1, 1],
  countries: ['DEU'],
  because: [{ var: '{c}.stability', lte: 40, off: 10 }],
  title: 'Trouble in {capital}',
  summary: '{country} is in trouble.',
  sources: [{ citation: 'A real case' }],
  review: { status: 'draft' },
  options: [
    { id: 'calm', label: 'Calm {capital}', description: 'Talk.', plausibility: 'speculative', outcomeText: 'It is calm.', effects: { '{c}.stability': 20 } },
    { id: 'wait', label: 'Wait', description: 'Wait.', plausibility: 'speculative', outcomeText: 'It goes on.', setCountry: { '{c}': { government: 'military rule' } } },
  ],
};
// Without the systemic event of the fixture, which would answer the same crisis first; a government of its own for Germany.
const content: ContentBundle = {
  ...fixtureContent,
  events: fixtureContent.events.filter((e) => e.type !== 'systemic'),
  countries: fixtureContent.countries.map((c) => (c.id === 'DEU' ? { ...c, capital: { name: 'Bonn', point: [7, 50] as [number, number] } } : c)),
  phases: fixtureContent.phases.map((p) => ({ ...p, historicalStart: { ...p.historicalStart, countries: { ...p.historicalStart.countries, DEU: { ...p.historicalStart.countries['DEU']!, government: 'democracy', stability: 50 } } } })),
  templates: [crisis],
};

function play(start: WorldState, pick: (id: string) => string | undefined, bundle = content): { ids: string[]; world: WorldState } {
  const ids: string[] = [];
  let world = start;
  for (;;) {
    const next = findNextEvent(world, bundle);
    if (!next) return { ids, world: endPhase(world, bundle) };
    ids.push(next.event.id);
    world = choose(next.world, next.event, pick(next.event.id) ?? historicalOption(next.event).id);
  }
}

describe('living events', () => {
  it('leaves a world that follows history exactly as it was', () => {
    const { ids, world } = play(createWorld(content, 1), () => undefined);
    expect(ids.some((id) => id.includes('~'))).toBe(false);
    expect(world).toEqual(runBaseline(content, 1));
  });

  it('comes up where the player has made a country worse off than history, and names the decision', () => {
    const { ids } = play(createWorld(content, 1), (id) => (id === 'occupation_policy' ? 'pastoralize' : undefined));
    expect(ids).toContain('trouble~DEU~1');
    let w = createWorld(content, 1);
    const first = findNextEvent(w, content)!;
    w = choose(first.world, first.event, 'pastoralize');
    const event = findNextEvent(w, content)!.event;
    expect(event).toMatchObject({ id: 'trouble~DEU~1', title: 'Trouble in Bonn', summary: 'Germany is in trouble.', because: { eventId: 'occupation_policy', optionLabel: 'Deindustrialize Germany', date: '1945-09' } });
    expect(event.location?.point).toEqual([7, 50]);
    const after = choose(findNextEvent(w, content)!.world, event, 'wait');
    expect(after.countries['DEU']!.government).toBe('military rule');
  });

  it('fills in codes and sides as they are, and capitalizes only words', () => {
    const sided: TemplateDef = { ...crisis, title: 'Trouble', options: crisis.options.map((o) => ({ ...o, setCountry: { '{c}': { alignment: '{side}' as 'west' } } })) };
    const leaning: ContentBundle = {
      ...content,
      templates: [sided],
      // A list of its own, because real history is remembered per list of events.
      events: [...content.events],
      phases: content.phases.map((p) => ({ ...p, historicalStart: { ...p.historicalStart, countries: { ...p.historicalStart.countries, DEU: { ...p.historicalStart.countries['DEU']!, alignment: 'west' } } } })),
    };
    const { ids, world } = play(createWorld(leaning, 1), (id) => (id === 'occupation_policy' ? 'pastoralize' : undefined), leaning);
    expect(ids).toContain('trouble~DEU~1');
    expect(world.countries['DEU']!.alignment).toBe('west');
  });

  it('is found again by the id it is logged under', () => {
    expect(findEvent(content, 'trouble~DEU~1')?.title).toBe('Trouble in Bonn');
    expect(findEvent(content, 'berlin_crisis')?.id).toBe('berlin_crisis');
    expect(findEvent(content, 'gone~DEU~1')).toBeUndefined();
  });

  it('is told as of the time when history had the country with a great power, not as of the start of the phase', () => {
    const sided: TemplateDef = { ...crisis, title: 'Trouble', options: crisis.options.map((o) => ({ ...o, setCountry: { '{c}': { alignment: '{side}' as 'west' } } })) };
    const joins: ContentBundle = {
      ...content,
      templates: [sided],
      events: content.events.map((e) => (e.id === 'occupation_policy' ? { ...e, options: e.options.map((o) => ({ ...o, setCountry: { DEU: { alignment: 'east' as const } } })) } : e)),
      phases: content.phases.map((p) => ({ ...p, historicalStart: { ...p.historicalStart, countries: { ...p.historicalStart.countries, DEU: { ...p.historicalStart.countries['DEU']!, alignment: 'nonaligned' } } } })),
    };
    expect(findEvent(joins, 'trouble~DEU~1')?.options[0]?.setCountry).toEqual({ DEU: { alignment: 'east' } });
  });

  it('stays out of a save that was begun before the world lived by itself', () => {
    const save = { format: 1, saveId: 'a', playerId: 'p', phase: 1, startMode: 'historical' as const, contentVersion: 'old', createdAt: 'x', updatedAt: 'x' };
    const choices = [{ eventId: 'occupation_policy', optionId: 'pastoralize' }, { eventId: 'neutrality_talks', optionId: 'refuse' }];
    const old = loadSaveWorld(content, { ...save, choices });
    expect(old).toMatchObject({ applied: 2, finished: true });
    expect(old.error).toBeUndefined();
    expect(loadSaveWorld(content, { ...save, contentVersion: content.version, rules: WORLD_RULES, choices }).error).toContain('trouble~DEU~1');
    expect(parseSave({ ...save, choices, rules: 1 }).rules).toBe(1);
    expect(() => parseSave({ ...save, choices, rules: 'x' })).toThrow('rules');
  });
});

describe('a year in a world that has left history', () => {
  const january = (change: (w: WorldState) => WorldState) => change({ ...historyAt(content, 1, '1946-01')!.before });

  it('changes nothing where nothing differs', () => {
    const w = january((x) => x);
    expect(yearPasses(w, content)).toEqual(w);
  });

  it('lets fear wear off, never below history', () => {
    const history = historyAt(content, 1, '1946-01')!.before.world.tension;
    const at = (tension: number) => yearPasses(january((w) => ({ ...w, world: { ...w.world, tension } })), content).world.tension;
    expect(at(history + 30)).toBe(history + 28);
    expect(at(history + 7)).toBe(history + 6);
    expect(at(history - 20)).toBe(history - 20);
  });

  it('unsettles a ruined country', () => {
    const w = january((x) => ({ ...x, countries: { ...x.countries, DEU: { ...x.countries['DEU']!, economy: 5 } } }));
    expect(yearPasses(w, content).countries['DEU']!.stability).toBe(w.countries['DEU']!.stability - 2);
  });
});

describe('governmentKind', () => {
  it.each([
    ['democracy', 'elected'],
    ['communist', 'one_party'],
    ['military junta', 'army'],
    ['monarchy', 'crown'],
    ['British colony', 'none'],
    ['part of united Vietnam', 'none'],
    ['Islamic republic', 'other'],
  ])('%s is %s', (government, kind) => expect(governmentKind(government)).toBe(kind));
});
