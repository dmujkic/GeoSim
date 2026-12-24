import { describe, it, expect, beforeAll } from 'vitest';
import type { ContentBundle, EventDef, TemplateDef } from '@geosim/engine';
import { loadContent } from '../src/loader';
import { validateContent } from '../src/validate';
import { VALID_FILES, writeContent } from './helpers';

let base: ContentBundle;

beforeAll(async () => {
  const { bundle } = await loadContent(await writeContent(VALID_FILES));
  if (!bundle) throw new Error('fixture content failed to load');
  base = bundle;
});

const edit = (fn: (b: ContentBundle) => void): ContentBundle => {
  const b = structuredClone(base);
  fn(b);
  return b;
};
const event = (b: ContentBundle, id: string): EventDef => {
  const e = b.events.find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};
const errors = (b: ContentBundle) => validateContent(b).filter((i) => i.level === 'error').map((i) => i.message);

/** The fixture's last choices have no later event to change; that warning is tested on its own below. */
const consequential = (issues: ReturnType<typeof validateContent>) => issues.filter((i) => !i.message.includes('changes no later event'));

describe('validateContent', () => {
  it('accepts valid content', () => {
    expect(consequential(validateContent(base))).toEqual([]);
  });

  it('wants a name and a place for every war, and no others', () => {
    const wars = (names: { id: string; flag?: string }[]) =>
      errors(
        edit((b) => {
          b.wars = names.map((w) => ({ ...w, name: 'the war', point: [0, 0] }));
          event(b, 'occupation_policy').options[0]!.startWar = { id: 'known_war', sides: [['USA'], ['SUN']], casualties: 0 };
        }),
      ).filter((m) => /wars\.yaml/.test(m));
    expect(wars([{ id: 'known_war' }])).toEqual([]);
    expect(wars([])).toEqual([expect.stringContaining('War "known_war" has no name and place')]);
    expect(wars([{ id: 'known_war' }, { id: 'other' }])).toEqual([expect.stringContaining('starts the war "other"')]);
    expect(wars([{ id: 'known_war' }, { id: 'other', flag: 'nope' }])).toEqual([expect.stringContaining('unknown flag "nope"')]);
  });

  it('wants every event of history told in short, with its year, and no other', () => {
    const told = (inShort: string | undefined, id = 'occupation_policy', historical = true) =>
      errors(edit((b) => {
        const e = event(b, id);
        if (inShort === undefined) delete e.inShort;
        else e.inShort = inShort;
        if (!historical) for (const o of e.options) delete o.historical;
      })).filter((m) => m.includes('inShort'));
    expect(told('In 1945 it was so.')).toEqual([]);
    expect(told(undefined)).toEqual(['An event of history needs "inShort"']);
    expect(told('It was so.')).toEqual(['"inShort" must name the year']);
    expect(told('In 1945 it was so.', 'occupation_policy', false)).toEqual(['"inShort" tells history, but history never had this event']);
  });

  it('rejects duplicate ids', () => {
    const b = edit((b) => b.events.push(structuredClone(event(b, 'occupation_policy'))));
    expect(errors(b)).toContain('Duplicate event id "occupation_policy"');
  });

  it('rejects unknown flags', () => {
    const b = edit((b) => event(b, 'berlin_crisis').options[0]!.setFlags!.push('nope'));
    expect(errors(b)).toContain('Option "airlift": unknown flag "nope"');
  });

  it('rejects unknown countries and non-numeric effect paths', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').options[0]!.effects = { 'FRA.economy': 1, 'DEU.alignment': 1 };
    });
    expect(errors(b)).toEqual(expect.arrayContaining(['Option "airlift": unknown country "FRA"', 'Option "airlift": "DEU.alignment" is not a numeric value']));
  });

  it('rejects invalid condition paths', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').requires = { var: 'world.prestige', gte: 1 };
    });
    expect(errors(b)).toContain('Requires: Invalid value path "world.prestige"');
  });

  it('requires countries in every phase start', () => {
    const b = edit((b) => b.countries.push({ id: 'FRA', name: 'France' }));
    expect(errors(b)).toContain('Phase 1: historicalStart is missing country "FRA"');
  });

  it('rejects unsorted and self relation keys', () => {
    const b = edit((b) => {
      b.phases[0]!.historicalStart.relations = { 'USA:SUN': -50, 'USA:USA': 10 };
    });
    expect(errors(b)).toEqual(
      expect.arrayContaining([
        'Phase 1 relations: key "USA:SUN" must be written in sorted order as "SUN:USA"',
        'Phase 1 relations: "USA:USA" relates a country to itself',
      ]),
    );
  });

  it('rejects effects on undeclared wars', () => {
    const b = edit((b) => {
      const airlift = event(b, 'berlin_crisis').options[0]!;
      airlift.endWar = 'korea';
      airlift.later = [{ in: '6m', addCasualties: { korea: 10 } }];
    });
    expect(errors(b)).toEqual(expect.arrayContaining(['Option "airlift": unknown war "korea"', 'Option "airlift" later: unknown war "korea"']));
  });

  it('accepts effects on wars declared in a phase start or by startWar', () => {
    const b = edit((b) => {
      b.phases[0]!.historicalStart.wars = [{ id: 'civil', sides: [['USA'], ['SUN']], start: '1945-09', casualties: 0 }];
      event(b, 'berlin_crisis').options[0]!.addCasualties = { civil: 5 };
      const convoy = event(b, 'berlin_crisis').options[1]!;
      convoy.startWar = { id: 'berlin_war', sides: [['USA'], ['SUN']] };
      convoy.later = [{ in: '3m', endWar: 'berlin_war' }];
    });
    expect(consequential(validateContent(b))).toEqual([]);
  });

  it('rejects duplicate war ids in a phase start', () => {
    const b = edit((b) => {
      const war = { id: 'civil', sides: [['USA'], ['SUN']] as [string[], string[]], start: '1945-09', casualties: 0 };
      b.phases[0]!.historicalStart.wars = [war, structuredClone(war)];
    });
    expect(errors(b)).toContain('Phase 1 wars: duplicate war id "civil"');
  });

  it('does not warn when only one of the events starting a war can fire', () => {
    const b = edit((b) => {
      const startWar = { id: 'berlin_war', sides: [['USA'], ['SUN']] as [string[], string[]] };
      event(b, 'berlin_crisis').options[0]!.startWar = startWar;
      event(b, 'berlin_crisis').options[1]!.startWar = structuredClone(startWar);
    });
    expect(validateContent(b).some((i) => i.message.includes('started by more than one'))).toBe(false);
  });

  it('warns when more than one option starts the same war', () => {
    const b = edit((b) => {
      const startWar = { id: 'berlin_war', sides: [['USA'], ['SUN']] as [string[], string[]] };
      event(b, 'berlin_crisis').options[1]!.startWar = startWar;
      event(b, 'occupation_policy').options[1]!.startWar = structuredClone(startWar);
    });
    const issues = validateContent(b);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(issues).toContainEqual({ level: 'warning', message: 'War id "berlin_war" is started by more than one option' });
  });

  it('checks windows against the phase', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').window = { from: '1946-03', to: '1947-06' };
    });
    expect(errors(b)).toContain('Window 1946-03..1947-06 is outside phase 1 (1945-09..1946-12)');
  });

  it('requires a slot on variants', () => {
    const b = edit((b) => {
      delete event(b, 'neutrality_talks').slot;
    });
    expect(errors(b)).toContain('A variant needs a slot');
  });

  it('requires exactly one historical option and two sources on anchors', () => {
    const b = edit((b) => {
      const e = event(b, 'berlin_crisis');
      e.options[1]!.historical = true;
      e.sources = e.sources.slice(0, 1);
    });
    expect(errors(b)).toEqual(expect.arrayContaining(['An anchor needs exactly one historical option (found 2)', 'An anchor needs at least 2 sources (found 1)']));
  });

  it('allows at most one historical option on any event, without double-reporting anchors', () => {
    const b = edit((b) => {
      event(b, 'neutrality_talks').options.forEach((o) => (o.historical = true));
      event(b, 'berlin_crisis').options[1]!.historical = true;
    });
    const messages = validateContent(b).map((i) => `${i.eventId}: ${i.message}`);
    expect(messages).toContain('neutrality_talks: At most one option can be historical (found 2)');
    expect(messages).toContain('berlin_crisis: An anchor needs exactly one historical option (found 2)');
    expect(messages).not.toContain('berlin_crisis: At most one option can be historical (found 2)');
  });

  it('rejects gte/lte on non-numeric condition paths', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').requires = { all: [{ flag: 'germany_divided' }, { var: 'DEU.alignment', gte: 1 }] };
    });
    expect(errors(b)).toContain('Requires: "DEU.alignment" is not numeric, so gte/lte cannot apply');
  });

  it('accepts eq on non-numeric condition paths', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').requires = { all: [{ flag: 'germany_divided' }, { var: 'DEU.alignment', eq: 'nonaligned' }] };
    });
    expect(consequential(validateContent(b))).toEqual([]);
  });

  it('requires at least one phase', () => {
    const b = edit((b) => {
      b.phases = [];
    });
    expect(errors(b)).toContain('No phases found (expected files in phases/)');
  });

  it('requires context and whatHappened on anchors and variants', () => {
    const b = edit((b) => {
      delete event(b, 'neutrality_talks').whatHappened;
    });
    expect(errors(b)).toContain('Needs "whatHappened"');
  });

  it('rejects anchors the historical baseline never reaches', () => {
    const b = edit((b) => {
      const ghost = structuredClone(event(b, 'occupation_policy'));
      ghost.id = 'ghost';
      ghost.window = { from: '1946-03', to: '1946-12' };
      ghost.requires = { flag: 'berlin_convoy' };
      b.events.push(ghost);
    });
    expect(errors(b)).toContain('Anchor "ghost" is never reached by the historical baseline');
  });

  it('rejects ambiguous slots', () => {
    const b = edit((b) => {
      const alt = structuredClone(event(b, 'neutrality_talks'));
      alt.id = 'berlin_alt';
      alt.requires = { flag: 'germany_divided' };
      b.events.push(alt);
    });
    expect(errors(b)).toContain('Slot "berlin" is ambiguous on 1946-03: berlin_alt and berlin_crisis match equally');
  });

  it('checks option conditions, unavailable notes and outcome branches', () => {
    const b = edit((b) => {
      const [rebuild, pastoralize] = event(b, 'occupation_policy').options as [EventDef['options'][number], EventDef['options'][number]];
      rebuild.requires = { flag: 'berlin_airlift' };
      pastoralize.unavailableNote = 'Closed.';
      pastoralize.branches = [{ if: { flag: 'no_such_flag' }, effects: { 'XXX.economy': 1 } }];
    });
    expect(errors(b)).toEqual(
      expect.arrayContaining([
        'Option "rebuild" is historical, so it must always be available (no "requires")',
        'Option "rebuild" has "requires" but no "unavailableNote" telling the player why it is closed',
        'Option "pastoralize" has an "unavailableNote" but no "requires"',
        'Option "pastoralize" branch 1: unknown flag "no_such_flag"',
      ]),
    );
    const allClosed = edit((b) => {
      for (const o of event(b, 'neutrality_talks').options) Object.assign(o, { requires: { flag: 'berlin_airlift' }, unavailableNote: 'Closed.' });
    });
    expect(errors(allClosed)).toContain('Every option has "requires": at least one must always be available');
    const closedInHistory = edit((b) => {
      Object.assign(event(b, 'occupation_policy').options.find((o) => !o.historical)!, { requires: { flag: 'never_set' }, unavailableNote: 'Closed.' });
    });
    expect(errors(closedInHistory)).toContain('Phase 1: Historical path: option "occupation_policy:pastoralize" is closed, but every option should be open in history');
  });

  it('rejects a branch of a historical option that fires on the historical path', () => {
    const b = edit((b) => {
      const rebuild = event(b, 'occupation_policy').options.find((o) => o.historical)!;
      rebuild.branches = [{ if: { var: 'world.tension', gte: 0 }, outcomeText: 'Different.' }];
    });
    expect(errors(b)).toContain('Phase 1: Historical path: branch 1 of "occupation_policy:rebuild" applies, so history would not play as written');
  });

  it('checks "In your world" notes: known flags, never on the historical path, warned when unseen', () => {
    const unknown = edit((b) => {
      event(b, 'berlin_crisis').inYourWorld = [{ if: { flag: 'no_such_flag' }, text: 'Unknown.' }];
    });
    expect(errors(unknown)).toContain('"In your world" note 1: unknown flag "no_such_flag"');
    const b = edit((b) => {
      event(b, 'berlin_crisis').inYourWorld = [
        { if: { var: 'world.tension', gte: 0 }, text: 'Always, even in history.' },
        { if: { all: [{ flag: 'germany_divided' }, { not: { flag: 'germany_divided' } }] }, text: 'Never.' },
      ];
    });
    expect(errors(b)).toContain('Phase 1: Historical path: note 1 of "berlin_crisis" ("In your world") applies, but notes are for worlds that differ from history');
    const quiet = edit((b) => {
      event(b, 'berlin_crisis').inYourWorld = [{ if: { all: [{ flag: 'germany_divided' }, { not: { flag: 'germany_divided' } }] }, text: 'Never.' }];
    });
    expect(validateContent(quiet)).toContainEqual(expect.objectContaining({ level: 'warning', eventId: 'berlin_crisis', message: '"In your world" note 1 never applies on any explored path' }));
  });

  it('plays every option of events that fire only off history, so their notes are seen', () => {
    const b = edit((b) => {
      b.flags.push({ id: 'talks_refused', description: 'Talks on a neutral Germany were refused' });
      const refuse = event(b, 'neutrality_talks').options.find((o) => o.id === 'refuse')!;
      refuse.setFlags = ['talks_refused'];
      const later = structuredClone(event(b, 'berlin_crisis'));
      Object.assign(later, { id: 'after_talks', slot: undefined, priority: undefined, requires: undefined, window: { from: '1946-10', to: '1946-12' } });
      later.inYourWorld = [{ if: { flag: 'talks_refused' }, text: 'Moscow remembers the refusal.' }];
      b.events.push(later);
    });
    const issues = validateContent(b);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(issues).not.toContainEqual(expect.objectContaining({ eventId: 'after_talks', message: '"In your world" note 1 never applies on any explored path' }));
  });

  it('warns when choosing an alternative changes no later event', () => {
    const messages = validateContent(edit(() => {})).map((i) => i.message);
    expect(messages).toContain('Choosing "convoy" changes no later event: no flag it sets or clears differently from history is read elsewhere');
    const read = edit((b) => {
      event(b, 'neutrality_talks').inYourWorld = [{ if: { flag: 'berlin_convoy' }, text: 'The convoy is remembered.' }];
    });
    expect(validateContent(read).map((i) => i.message)).not.toContain('Choosing "convoy" changes no later event: no flag it sets or clears differently from history is read elsewhere');
  });

  it('requires later events to handle a fact that a choice undid', () => {
    const withLateEcho = (regardless?: string[]) =>
      edit((b) => {
        b.flags.find((f) => f.id === 'germany_divided')!.fact = true;
        const late = structuredClone(event(b, 'occupation_policy'));
        late.id = 'late_echo';
        late.type = 'echo';
        late.window = { from: '1946-10', to: '1946-12' };
        if (regardless) late.regardless = regardless;
        b.events.push(late);
      });
    const gap = validateContent(withLateEcho()).find((i) => i.eventId === 'late_echo' && i.level === 'error');
    expect(gap?.message).toContain('"late_echo" can fire without the fact "germany_divided" (after occupation_policy:pastoralize)');
    // berlin_crisis requires the fact, so it is handled; "regardless" accepts the gap.
    expect(errors(withLateEcho(['germany_divided']))).toEqual([]);
    expect(errors(withLateEcho(['berlin_airlift']))).toContain('"regardless" names "berlin_airlift", which is not a fact flag');
    // Naming the fact in a condition the event can meet without it does not handle it.
    const loose = withLateEcho();
    event(loose, 'late_echo').requires = { any: [{ flag: 'germany_divided' }, { var: 'world.tension', gte: 0 }] };
    expect(validateContent(loose).some((i) => i.eventId === 'late_echo' && i.message.includes('"germany_divided"'))).toBe(true);
    // An event written for the world without the fact handles it.
    const written = withLateEcho();
    event(written, 'late_echo').requires = { not: { flag: 'germany_divided' } };
    expect(validateContent(written).some((i) => i.eventId === 'late_echo' && i.level === 'error')).toBe(false);
  });

  it('only flags a fact when the event text uses one of its mention words', () => {
    const b = edit((b) => {
      Object.assign(b.flags.find((f) => f.id === 'germany_divided')!, { fact: true, mentions: ['Soviet zone'] });
      const late = structuredClone(event(b, 'occupation_policy'));
      Object.assign(late, { id: 'late_echo', type: 'echo', window: { from: '1946-10', to: '1946-12' } });
      b.events.push(late);
    });
    expect(errors(b)).toEqual([]);
    event(b, 'late_echo').summary = 'Trouble in the Soviet zone.';
    expect(validateContent(b).some((i) => i.eventId === 'late_echo' && i.level === 'error')).toBe(true);
  });

  it('catches a fact\'s mention word inside an "In your world" note', () => {
    const b = edit((b) => {
      Object.assign(b.flags.find((f) => f.id === 'germany_divided')!, { fact: true, mentions: ['Soviet zone'] });
      const late = structuredClone(event(b, 'occupation_policy'));
      Object.assign(late, { id: 'late_echo', type: 'echo', window: { from: '1946-10', to: '1946-12' } });
      b.events.push(late);
    });
    expect(errors(b)).toEqual([]);
    event(b, 'late_echo').inYourWorld = [{ if: { flag: 'germany_neutral' }, text: 'Trouble in the Soviet zone.' }];
    expect(validateContent(b)).toContainEqual(
      expect.objectContaining({ level: 'error', eventId: 'late_echo', message: expect.stringContaining('can fire without the fact "germany_divided" (after occupation_policy:pastoralize)') }),
    );
  });

  it('warns about an outcome branch no explored path applies', () => {
    const b = edit((b) => {
      event(b, 'occupation_policy').options.find((o) => !o.historical)!.branches = [{ if: { flag: 'never_set' }, outcomeText: 'Never.' }];
    });
    expect(validateContent(b)).toContainEqual({ level: 'warning', eventId: 'occupation_policy', message: 'Branch 1 of option "pastoralize" never applies on any explored path' });
  });

  it('warns about events no explored path reaches', () => {
    const b = edit((b) => {
      const echo = structuredClone(event(b, 'neutrality_talks'));
      echo.id = 'lonely_echo';
      echo.type = 'echo';
      delete echo.slot;
      echo.requires = { flag: 'never_set' };
      b.events.push(echo);
    });
    const issues = validateContent(b);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(issues).toContainEqual({
      level: 'warning',
      eventId: 'lonely_echo',
      message: 'Not reached by the historical path or any single-choice deviation',
    });
  });
  it('checks map units', () => {
    const b = edit((b) => {
      b.mapUnits = [
        { gwcode: 2, country: 'USA' },
        { gwcode: 220, country: 'FRA' },
        { gwcode: 750, country: 'USA', from: '1947-09', to: '1947-08' },
        { gwcode: 365, country: 'SUN', to: '1946-01' },
        { gwcode: 365, country: 'SUN', from: '1945-12' },
      ];
    });
    expect(errors(b)).toEqual(
      expect.arrayContaining([
        'Map unit 220: unknown country "FRA"',
        'Map unit 750: from 1947-09 is after to 1947-08',
        'Map unit 365 has overlapping entries',
      ]),
    );
  });

  it('requires "shapeAt" to be a month before the entry\'s "from"', () => {
    const b = edit((b) => {
      b.mapUnits = [
        { gwcode: 2, country: 'USA', shapeAt: '1945-01' },
        { gwcode: 365, country: 'SUN', from: '1946-01', shapeAt: '1946-01' },
        { gwcode: 255, country: 'DEU', from: '1946-01', shapeAt: '1945-06' },
      ];
    });
    expect(errors(b)).toEqual(
      expect.arrayContaining([
        'Map unit 2: "shapeAt" must be a month before the entry\'s "from"',
        'Map unit 365: "shapeAt" must be a month before the entry\'s "from"',
      ]),
    );
    expect(errors(b).filter((m) => m.startsWith('Map unit 255'))).toEqual([]);
  });

  it('lets a map entry that depends on a flag overlap its fallback, if it comes first', () => {
    const units = (first: object, second: object) =>
      edit((b) => {
        b.mapUnits = [...(b.mapUnits ?? []).filter((u) => u.gwcode !== 999), { gwcode: 999, ...first } as never, { gwcode: 999, ...second } as never];
      });
    const flagged = { country: 'DEU', ifFlag: 'germany_neutral' };
    const fallback = { country: 'DEU' };
    expect(errors(units(flagged, fallback)).filter((e) => e.startsWith('Map unit 999'))).toEqual([]);
    expect(errors(units(fallback, flagged))).toContain('Map unit 999: the entry with ifFlag must come before the entry it overrides');
    expect(errors(units({ country: 'DEU', ifFlag: 'no_such_flag' }, fallback))).toContain('Map unit 999: unknown flag "no_such_flag"');
  });

  it('lets an entry with ifFlag leave out the country (the unit is drawn outside the game), but not one without', () => {
    const units = (...entries: object[]) =>
      edit((b) => {
        b.mapUnits = [...(b.mapUnits ?? []).filter((u) => u.gwcode !== 999), ...entries.map((e) => ({ gwcode: 999, ...e }) as never)];
      });
    expect(errors(units({ ifFlag: 'germany_neutral' }, { country: 'DEU' })).filter((e) => e.startsWith('Map unit 999'))).toEqual([]);
    expect(errors(units({}))).toContain('Map unit 999: an entry without a country needs "ifFlag" or "shapeAt" (units the game does not model are left out)');
  });

  it('lets "before" name only earlier events, and for history only those of history', () => {
    const named = (id: string, ...before: string[]) => errors(edit((b) => { event(b, id).before = before; })).filter((m) => m.includes('"before"'));
    expect(named('berlin_crisis', 'occupation_policy')).toEqual([]);
    expect(named('neutrality_talks', 'occupation_policy')).toEqual([]);
    expect(named('berlin_crisis', 'nope')).toEqual(['"before" names an unknown event "nope"']);
    expect(named('occupation_policy', 'berlin_crisis')).toEqual(['"before" names "berlin_crisis", which is not earlier']);
    expect(named('berlin_crisis', 'neutrality_talks')).toEqual(['"before" of an event of history may name only events of history, not "neutrality_talks"']);
  });

  it('wants a choice of three where more events follow from one, and only from those that do', () => {
    const with4 = (ledTo?: string[]) => errors(edit((b) => {
      const berlin = event(b, 'berlin_crisis');
      for (const i of [1, 2, 3, 4]) b.events.push({ ...structuredClone(berlin), id: `follower_${i}`, slot: `follower_${i}`, before: ['occupation_policy'] });
      if (ledTo) event(b, 'occupation_policy').ledTo = ledTo;
    })).filter((m) => m.includes('"ledTo"'));
    expect(with4()).toEqual(['4 events of history name this one in "before": choose three of them in "ledTo"']);
    expect(with4(['follower_1', 'follower_2', 'follower_4'])).toEqual([]);
    expect(with4(['follower_1', 'follower_2', 'berlin_crisis'])).toEqual(['"ledTo" names "berlin_crisis", which does not name this event in "before"']);
  });

  it('lets a country be playable only with enough decisions of history in every phase', () => {
    const found = errors(edit((b) => { b.countries[0]!.playable = true; })).filter((e) => e.includes('is playable'));
    expect(found[0]).toMatch(/^Country "[A-Z]{3}" is playable but has only \d+ decisions of history in phase 1 \(at least 5\)$/);
  });

  it('accepts non-overlapping map unit periods', () => {
    const b = edit((b) => {
      b.mapUnits = [
        { gwcode: 365, country: 'SUN', to: '1945-12' },
        { gwcode: 365, country: 'USA', from: '1946-01' },
        { gwcode: 260, country: 'DEU', name: 'Western occupation zones' },
      ];
    });
    expect(consequential(validateContent(b))).toEqual([]);
  });

  it('rejects a name or alias shared by two encyclopedia entries', () => {
    const b = edit((b) => {
      b.codex.push({ id: 'harry_truman', title: 'Harry S. Truman', kind: 'person', body: 'President.', aliases: ['Truman'] });
      b.codex.push({ id: 'truman_doctrine', title: 'Truman Doctrine', kind: 'term', body: 'A policy.', aliases: ['Truman'] });
    });
    expect(errors(b)).toContain('Encyclopedia name "Truman" is used by both "harry_truman" and "truman_doctrine"');
  });

  it('lets a country start in a later phase', () => {
    const b = edit((b) => {
      b.countries.push({ id: 'TWN', name: 'Taiwan', fromPhase: 2 });
      b.phases[0]!.historicalStart.countries.TWN = { ...b.phases[0]!.historicalStart.countries.USA! };
      event(b, 'berlin_crisis').options[0]!.effects = { 'TWN.economy': 1 };
      b.phases.push({ ...structuredClone(b.phases[0]!), id: 2, start: '1947-01', end: '1947-12' });
      delete b.phases[1]!.historicalStart.countries.TWN;
    });
    expect(errors(b)).toEqual(
      expect.arrayContaining([
        'Phase 1: historicalStart has country "TWN", which starts in phase 2',
        'Phase 2: historicalStart is missing country "TWN"',
        'Option "airlift": country "TWN" does not exist in phase 1',
      ]),
    );
  });

  it('rejects a map unit that belongs to a country before the country exists', () => {
    const b = edit((b) => {
      b.countries.push({ id: 'TWN', name: 'Taiwan', fromPhase: 2 });
      b.phases.push({ ...structuredClone(b.phases[0]!), id: 2, start: '1947-01', end: '1947-12' });
      b.phases[1]!.historicalStart.countries.TWN = { ...b.phases[0]!.historicalStart.countries.USA! };
      b.mapUnits = [
        { gwcode: 2, country: 'USA' },
        { gwcode: 365, country: 'SUN' },
        { gwcode: 260, country: 'DEU' },
        { gwcode: 713, country: 'TWN' },
        { gwcode: 714, country: 'TWN', from: '1947-01' },
      ];
    });
    expect(errors(b)).toContain('Map unit 713: country "TWN" exists only from phase 2 (1947-01)');
    expect(errors(b).filter((m) => m.startsWith('Map unit 714'))).toEqual([]);
  });

  it('counts an event as reachable when a world continued from the phase before reaches it', () => {
    const b = edit((b) => {
      b.phases.push({ ...structuredClone(b.phases[0]!), id: 2, start: '1947-01', end: '1947-12' });
      const echo = structuredClone(event(b, 'occupation_policy'));
      Object.assign(echo, { id: 'after_convoy', phase: 2, type: 'echo', slot: undefined, window: { from: '1947-03', to: '1947-03' }, requires: { flag: 'berlin_convoy' } });
      for (const o of echo.options) delete o.historical;
      b.events.push(echo);
    });
    expect(consequential(validateContent(b)).filter((i) => i.eventId === 'after_convoy')).toEqual([]);
  });

  it('carries a choice from two phases back forward', () => {
    const b = edit((b) => {
      b.phases.push({ ...structuredClone(b.phases[0]!), id: 2, start: '1947-01', end: '1947-12' });
      b.phases.push({ ...structuredClone(b.phases[0]!), id: 3, start: '1948-01', end: '1948-12' });
      const echo = structuredClone(event(b, 'occupation_policy'));
      Object.assign(echo, { id: 'long_after_convoy', phase: 3, type: 'echo', slot: undefined, window: { from: '1948-03', to: '1948-03' }, requires: { flag: 'berlin_convoy' } });
      for (const o of echo.options) delete o.historical;
      b.events.push(echo);
    });
    expect(consequential(validateContent(b)).filter((i) => i.eventId === 'long_after_convoy')).toEqual([]);
  });

  it('explores an option with branches after a deviation even when that option removes later events', () => {
    // The pastoralize deviation skips berlin_crisis (it needs germany_divided); a branch on a later echo
    // is then still reached after it.
    const b = edit((b) => {
      const late = structuredClone(event(b, 'occupation_policy'));
      Object.assign(late, { id: 'late_echo', type: 'echo', window: { from: '1946-10', to: '1946-12' } });
      const option = late.options.find((o) => !o.historical)!;
      option.branches = [{ if: { flag: 'germany_neutral' }, outcomeText: 'Only after pastoralize.' }];
      b.events.push(late);
    });
    expect(consequential(validateContent(b)).filter((i) => i.eventId === 'late_echo')).toEqual([]);
  });

  it('checks later-phase countries in a phase start, a fromPhase without a phase, and phase transitions', () => {
    const b = edit((b) => {
      b.countries.push({ id: 'TWN', name: 'Taiwan', fromPhase: 2 }, { id: 'GTM', name: 'Guatemala', fromPhase: 3 });
      b.phases[0]!.historicalStart.relations['TWN:USA'] = 60;
      b.phases.push({ ...structuredClone(b.phases[0]!), id: 2, start: '1947-01', end: '1947-12' });
      b.phases[1]!.historicalStart.relations = { 'SUN:USA': 20 };
      b.phases[1]!.historicalStart.countries.TWN = { ...b.phases[0]!.historicalStart.countries.USA! };
      b.phases[1]!.transition = {
        effects: { 'XYZ.economy': 1 },
        setFlags: ['nope'],
        conditional: [{ if: { flag: 'nope_either' }, setCountry: { QQQ: { government: 'democracy' } } }],
      };
    });
    expect(errors(b)).toEqual(
      expect.arrayContaining([
        'Phase 1 relations: country "TWN" does not exist in phase 1',
        'Country "GTM" starts in phase 3, which does not exist',
        'Phase 2 transition: unknown country "XYZ"',
        'Phase 2 transition: unknown flag "nope"',
        'Phase 2 transition, conditional part 1: unknown flag "nope_either"',
        'Phase 2 transition, conditional part 1: unknown country "QQQ"',
      ]),
    );
  });

  it('requires a map unit for every country once map units exist', () => {
    const b = edit((b) => {
      b.mapUnits = [{ gwcode: 2, country: 'USA' }];
    });
    expect(errors(b)).toEqual(expect.arrayContaining(['Country "SUN" has no map unit', 'Country "DEU" has no map unit']));
    expect(errors(b)).not.toContain('Country "USA" has no map unit');
  });

  it('does not require map units when there are none', () => {
    expect(errors(base).filter((m) => m.includes('has no map unit'))).toEqual([]);
  });
});

describe('templates', () => {
  const template: TemplateDef = {
    id: 'trouble',
    phases: [1, 1],
    countries: ['DEU'],
    because: [{ var: '{c}.stability', lte: 10, off: 5 }],
    title: 'Trouble in {capital}',
    summary: '{country} is in trouble.',
    sources: [{ citation: 'A real case' }],
    review: { status: 'draft' },
    options: [
      { id: 'a', label: 'A', description: 'A', plausibility: 'speculative', outcomeText: 'A' },
      { id: 'b', label: 'B', description: 'B', plausibility: 'speculative', outcomeText: 'B' },
    ],
  };
  const withTemplate = (change: Partial<TemplateDef>, capital = true) =>
    errors(
      edit((b) => {
        b.templates = [{ ...template, ...change }];
        if (capital) b.countries.find((c) => c.id === 'DEU')!.capital = { name: 'Bonn', point: [7, 50] };
      }),
    );

  it('accepts one that can be filled in for every country', () => expect(withTemplate({})).toEqual([]));
  it('needs the seat of government of every country', () => expect(withTemplate({}, false)).toEqual([expect.stringContaining('DEU needs a capital')]));
  it('needs sources for the real cases', () => expect(withTemplate({ sources: [] })).toEqual([expect.stringContaining('needs sources')]));
  it('rejects placeholders nobody knows', () => expect(withTemplate({ summary: '{nobody} is in trouble.' })[0]).toContain('Unknown placeholder {nobody}'));
  it('rejects unknown flags', () => expect(withTemplate({ options: [{ ...template.options[0]!, setFlags: ['nope'] }, template.options[1]!] })[0]).toContain('unknown flag "nope"'));
});
