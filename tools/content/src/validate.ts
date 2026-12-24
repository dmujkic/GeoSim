import { parsePath, isNumericPath, compareYM, relationKey, codexLinkNames, type ContentBundle, type Condition, type Effect, type OptionDef } from '@geosim/engine';
import type { Issue } from './issues';
import { explorePhase } from './explore';
import { choicesWithoutConsequence } from './impact';
import { playLiving, validateTemplates, withoutTemplates } from './templates';

/** How many decisions of its own a playable country needs in every phase. */
const OWN_DECISIONS = 5;

/** All checks, one phase after another. The command line explores the phases on several threads (`exploreAll`). */
export function validateContent(b: ContentBundle): Issue[] {
  const issues = validateStructure(b);
  if (issues.some((i) => i.level === 'error')) return issues;
  return [...issues, ...validateExplorations(b, new Map(b.phases.map((p) => [p.id, explorePhase(withoutTemplates(b), p.id)])))];
}

/** Whole games in the living world: the paths that are explored one by one leave it out. */
export function validateLiving(b: ContentBundle, games = 30): Issue[] {
  if (!b.templates?.length) return [];
  const { fired, issues } = playLiving(b, games);
  for (const t of b.templates) if (!fired.get(t.id)) issues.push({ level: 'warning', eventId: t.id, message: `Did not happen in ${games} simulated games` });
  return issues;
}

/** What can be checked without playing. */
export function validateStructure(b: ContentBundle): Issue[] {
  const issues: Issue[] = [];
  const error = (message: string, eventId?: string) => issues.push({ level: 'error', message, ...(eventId ? { eventId } : {}) });

  const flagIds = new Set(b.flags.map((f) => f.id));
  const factIds = new Set(b.flags.filter((f) => f.fact).map((f) => f.id));
  for (const f of b.flags) if (f.mentions && !f.fact) error(`Flag "${f.id}" has "mentions" but is not a fact`);
  const countryIds = new Set(b.countries.map((c) => c.id));
  const codexIds = new Set(b.codex.map((c) => c.id));

  const dupes = (ids: string[], kind: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) error(`Duplicate ${kind} id "${id}"`);
      seen.add(id);
    }
  };
  dupes(b.events.map((e) => e.id), 'event');
  dupes(b.flags.map((f) => f.id), 'flag');
  dupes(b.countries.map((c) => c.id), 'country');
  dupes(b.codex.map((c) => c.id), 'codex entry');
  const codexNames = new Map<string, string>();
  for (const entry of b.codex) {
    for (const name of new Set(codexLinkNames(entry))) {
      const other = codexNames.get(name);
      if (other !== undefined && other !== entry.id) error(`Encyclopedia name "${name}" is used by both "${other}" and "${entry.id}"`);
      else codexNames.set(name, entry.id);
    }
  }

  const effectsOf = (o: OptionDef): Effect[] => [o, ...(o.later ?? [])];
  // Each start is tagged with what makes it exclusive: options of one event, or events of one slot, never both fire.
  const warStarts = b.events.flatMap((e) =>
    e.options.flatMap(effectsOf).flatMap((x) => (x.startWar ? [{ id: x.startWar.id, group: e.slot ? `slot:${e.slot}` : `event:${e.id}` }] : [])),
  );
  const startedWars = warStarts.map((w) => w.id);
  const warIds = new Set([...b.phases.flatMap((p) => p.historicalStart.wars.map((w) => w.id)), ...startedWars]);
  for (const id of new Set(startedWars)) {
    if (new Set(warStarts.filter((w) => w.id === id).map((w) => w.group)).size > 1) {
      issues.push({ level: 'warning', message: `War id "${id}" is started by more than one option` });
    }
  }

  if (b.wars) {
    const known = new Set(b.wars.map((w) => w.id));
    if (known.size !== b.wars.length) error('wars.yaml: a war stands there twice');
    for (const id of warIds) if (!known.has(id)) error(`War "${id}" has no name and place in wars.yaml`);
    for (const { id, flag } of b.wars) {
      if (flag !== undefined ? !flagIds.has(flag) : !warIds.has(id)) error(`wars.yaml: ${flag !== undefined ? `unknown flag "${flag}"` : `no event or phase starts the war "${id}"`}`);
    }
  }

  const checkFlag = (flag: string, where: string, eventId?: string) => {
    if (!flagIds.has(flag)) error(`${where}: unknown flag "${flag}"`, eventId);
  };
  for (const c of b.countries) for (const r of c.renamed ?? []) checkFlag(r.ifFlag, `Country "${c.id}"`);
  const firstPhase = new Map(b.countries.map((c) => [c.id, c.fromPhase ?? 1]));
  /** The phase of the event or phase start being checked, so that countries of later phases are rejected. */
  let currentPhase: number | undefined;
  const checkCountry = (code: string, where: string, eventId?: string) => {
    if (!countryIds.has(code)) error(`${where}: unknown country "${code}"`, eventId);
    else if (currentPhase !== undefined && (firstPhase.get(code) ?? 1) > currentPhase) {
      error(`${where}: country "${code}" does not exist in phase ${currentPhase}`, eventId);
    }
  };
  /** Checks the path and returns whether it is numeric (undefined if invalid). */
  const checkPath = (path: string, where: string, eventId: string, numeric: boolean): boolean | undefined => {
    try {
      const p = parsePath(path);
      if (p.kind === 'country') checkCountry(p.country, where, eventId);
      if (p.kind === 'relation') p.key.split(':').forEach((c) => checkCountry(c, where, eventId));
      if (numeric && !isNumericPath(p)) error(`${where}: "${path}" is not a numeric value`, eventId);
      return isNumericPath(p);
    } catch (e) {
      error(`${where}: ${(e as Error).message}`, eventId);
      return undefined;
    }
  };
  const checkCondition = (c: Condition, where: string, eventId: string): void => {
    if ('all' in c) c.all.forEach((x) => checkCondition(x, where, eventId));
    else if ('any' in c) c.any.forEach((x) => checkCondition(x, where, eventId));
    else if ('not' in c) checkCondition(c.not, where, eventId);
    else if ('flag' in c) checkFlag(c.flag, where, eventId);
    else if (checkPath(c.var, where, eventId, false) === false && (c.gte !== undefined || c.lte !== undefined)) {
      error(`${where}: "${c.var}" is not numeric, so gte/lte cannot apply`, eventId);
    }
  };
  const checkEffect = (e: Effect, where: string, eventId: string) => {
    Object.keys(e.effects ?? {}).forEach((p) => checkPath(p, where, eventId, true));
    [...(e.setFlags ?? []), ...(e.clearFlags ?? [])].forEach((f) => checkFlag(f, where, eventId));
    Object.keys(e.setCountry ?? {}).forEach((c) => checkCountry(c, where, eventId));
    e.startWar?.sides.flat().forEach((c) => checkCountry(c, where, eventId));
    [...(e.endWar ? [e.endWar] : []), ...Object.keys(e.addCasualties ?? {})].forEach((id) => {
      if (!warIds.has(id)) error(`${where}: unknown war "${id}"`, eventId);
    });
  };

  issues.push(...(b.phases.length ? validateTemplates(b) : []));
  if (b.phases.length === 0) error('No phases found (expected files in phases/)');
  for (const phase of b.phases) {
    const where = `Phase ${phase.id}`;
    if (compareYM(phase.start, phase.end) > 0) error(`${where}: start ${phase.start} is after end ${phase.end}`);
    const start = phase.historicalStart;
    for (const id of countryIds) {
      const from = firstPhase.get(id) ?? 1;
      if (from <= phase.id && !start.countries[id]) error(`${where}: historicalStart is missing country "${id}"`);
      if (from > phase.id && start.countries[id]) error(`${where}: historicalStart has country "${id}", which starts in phase ${from}`);
    }
    for (const id of Object.keys(start.countries)) checkCountry(id, `${where} historicalStart`);
    currentPhase = phase.id;
    start.flags.forEach((f) => checkFlag(f, `${where} historicalStart`));
    for (const key of Object.keys(start.relations)) {
      const [a = '', b = ''] = key.split(':'); // the schema guarantees "XXX:YYY"
      [a, b].forEach((c) => checkCountry(c, `${where} relations`));
      if (a === b) error(`${where} relations: "${key}" relates a country to itself`);
      else if (key !== relationKey(a, b)) error(`${where} relations: key "${key}" must be written in sorted order as "${relationKey(a, b)}"`);
    }
    start.wars.forEach((w) => w.sides.flat().forEach((c) => checkCountry(c, `${where} wars`)));
    const warSeen = new Set<string>();
    for (const w of start.wars) {
      if (warSeen.has(w.id)) error(`${where} wars: duplicate war id "${w.id}"`);
      warSeen.add(w.id);
    }
    (phase.epilogue ?? []).forEach((topic) => topic.texts.forEach((t, i) => checkCondition(t.if, `${where} epilogue "${topic.title}", text ${i + 1}`, '')));
    if (phase.transition) {
      const { conditional = [], ...base } = phase.transition;
      checkEffect(base, `${where} transition`, '');
      conditional.forEach((part, i) => {
        checkCondition(part.if, `${where} transition, conditional part ${i + 1}`, '');
        const { if: _if, ...effect } = part;
        checkEffect(effect, `${where} transition, conditional part ${i + 1}`, '');
      });
    }
    currentPhase = undefined;
  }
  for (const c of b.countries) {
    if (c.fromPhase !== undefined && !b.phases.some((p) => p.id === c.fromPhase)) {
      error(`Country "${c.id}" starts in phase ${c.fromPhase}, which does not exist`);
    }
  }

  for (const e of b.events) {
    const followers = b.events.filter((x) => x.inShort && x.before?.includes(e.id)).map((x) => x.id);
    for (const id of e.ledTo ?? []) if (!followers.includes(id)) error(`"ledTo" names "${id}", which does not name this event in "before"`, e.id);
    if (e.inShort && !e.ledTo && followers.length > 3) error(`${followers.length} events of history name this one in "before": choose three of them in "ledTo"`, e.id);
  }

  // Whoever plays one country must have something to decide in every phase, also on history's path.
  for (const c of b.countries.filter((x) => x.playable)) {
    for (const p of b.phases) {
      const own = b.events.filter((e) => e.phase === p.id && e.decider === c.id && e.options.some((o) => o.historical)).length;
      if (own < OWN_DECISIONS) error(`Country "${c.id}" is playable but has only ${own} decisions of history in phase ${p.id} (at least ${OWN_DECISIONS})`);
    }
  }

  for (const e of b.events) {
    for (const id of e.before ?? []) {
      const earlier = b.events.find((x) => x.id === id);
      if (!earlier) error(`"before" names an unknown event "${id}"`, e.id);
      else if (e.inShort && !earlier.inShort) error(`"before" of an event of history may name only events of history, not "${id}"`, e.id);
      else if (id === e.id || compareYM(earlier.window.from, e.window.from) > 0) error(`"before" names "${id}", which is not earlier`, e.id);
    }
  }
  for (const e of b.events) {
    currentPhase = e.phase;
    const phase = b.phases.find((p) => p.id === e.phase);
    if (!phase) error(`Phase ${e.phase} does not exist`, e.id);
    if (compareYM(e.window.from, e.window.to) > 0) error(`Window starts after it ends (${e.window.from}..${e.window.to})`, e.id);
    else if (phase && (compareYM(e.window.from, phase.start) < 0 || compareYM(e.window.to, phase.end) > 0)) {
      error(`Window ${e.window.from}..${e.window.to} is outside phase ${phase.id} (${phase.start}..${phase.end})`, e.id);
    }
    if (e.type === 'variant' && e.slot === undefined) error('A variant needs a slot', e.id);

    const historical = e.options.filter((o) => o.historical).length;
    if (e.type === 'anchor') {
      if (historical !== 1) error(`An anchor needs exactly one historical option (found ${historical})`, e.id);
      if (e.sources.length < 2) error(`An anchor needs at least 2 sources (found ${e.sources.length})`, e.id);
    } else if (historical > 1) {
      error(`At most one option can be historical (found ${historical})`, e.id);
    }
    if (e.type === 'variant' && e.sources.length < 1) error('A variant needs at least 1 source', e.id);
    if (e.type === 'anchor' || e.type === 'variant') {
      if (!e.context) error('Needs "context"', e.id);
      if (!e.whatHappened) error('Needs "whatHappened"', e.id);
      // Told on its own in the family tree, so it must say when it was.
      if (e.options.some((o) => o.historical)) {
        if (!e.inShort) error('An event of history needs "inShort"', e.id);
        else if (!/\b(19|20)\d\d\b/.test(e.inShort)) error('"inShort" must name the year', e.id);
      } else if (e.inShort) error('"inShort" tells history, but history never had this event', e.id);
    }

    const optionIds = new Set<string>();
    for (const o of e.options) {
      if (optionIds.has(o.id)) error(`Duplicate option id "${o.id}"`, e.id);
      optionIds.add(o.id);
      checkEffect(o, `Option "${o.id}"`, e.id);
      (o.later ?? []).forEach((l) => checkEffect(l, `Option "${o.id}" later`, e.id));
      if (o.requires) {
        checkCondition(o.requires, `Option "${o.id}" requires`, e.id);
        if (o.historical) error(`Option "${o.id}" is historical, so it must always be available (no "requires")`, e.id);
        if (!o.unavailableNote) error(`Option "${o.id}" has "requires" but no "unavailableNote" telling the player why it is closed`, e.id);
      } else if (o.unavailableNote) {
        error(`Option "${o.id}" has an "unavailableNote" but no "requires"`, e.id);
      }
      (o.branches ?? []).forEach((br, i) => {
        checkCondition(br.if, `Option "${o.id}" branch ${i + 1}`, e.id);
        checkEffect(br, `Option "${o.id}" branch ${i + 1}`, e.id);
        (br.later ?? []).forEach((l) => checkEffect(l, `Option "${o.id}" branch ${i + 1} later`, e.id));
      });
    }
    (e.inYourWorld ?? []).forEach((n, i) => checkCondition(n.if, `"In your world" note ${i + 1}`, e.id));
    if (!e.options.some((o) => !o.requires)) error('Every option has "requires": at least one must always be available', e.id);
    for (const f of e.regardless ?? []) {
      if (!factIds.has(f)) error(`"regardless" names "${f}", which is not a fact flag`, e.id);
    }
    if (e.decider) checkCountry(e.decider, 'Decider', e.id);
    if (e.location?.country) checkCountry(e.location.country, 'Location', e.id);
    if (e.requires) checkCondition(e.requires, 'Requires', e.id);
    for (const link of e.codexLinks ?? []) if (!codexIds.has(link)) error(`Unknown codex entry "${link}"`, e.id);
  }

  currentPhase = undefined;
  for (const { event, option } of choicesWithoutConsequence(b)) {
    issues.push({ level: 'warning', eventId: event.id, message: `Choosing "${option.id}" changes no later event: no flag it sets or clears differently from history is read elsewhere` });
  }

  const units = b.mapUnits ?? [];
  const lo = (u: { from?: string }) => u.from ?? '0000-01';
  const hi = (u: { to?: string }) => u.to ?? '9999-12';
  units.forEach((u, i) => {
    if (u.country === undefined) {
      if (!u.ifFlag && !u.shapeAt) error(`Map unit ${u.gwcode}: an entry without a country needs "ifFlag" or "shapeAt" (units the game does not model are left out)`);
    } else if (!countryIds.has(u.country)) error(`Map unit ${u.gwcode}: unknown country "${u.country}"`);
    const startPhase = u.country === undefined ? undefined : b.phases.find((p) => p.id === (firstPhase.get(u.country!) ?? 1));
    if (startPhase && startPhase.id > 1 && compareYM(lo(u), startPhase.start) < 0) {
      error(`Map unit ${u.gwcode}: country "${u.country}" exists only from phase ${startPhase.id} (${startPhase.start})`);
    }
    if (u.from && u.to && compareYM(u.from, u.to) > 0) error(`Map unit ${u.gwcode}: from ${u.from} is after to ${u.to}`);
    if (u.ifFlag) checkFlag(u.ifFlag, `Map unit ${u.gwcode}`);
    if (u.shapeAt && (!u.from || compareYM(u.shapeAt, u.from) >= 0)) error(`Map unit ${u.gwcode}: "shapeAt" must be a month before the entry's "from"`);
    // An entry that depends on a flag may overlap its fallback, which must come after it.
    const overlaps = units.some(
      (o, j) => j > i && o.gwcode === u.gwcode && !u.ifFlag && !o.ifFlag && compareYM(lo(u), hi(o)) <= 0 && compareYM(lo(o), hi(u)) <= 0,
    );
    const shadowed = !u.ifFlag && units.some((o, j) => j > i && o.gwcode === u.gwcode && o.ifFlag && compareYM(lo(u), hi(o)) <= 0 && compareYM(lo(o), hi(u)) <= 0);
    if (shadowed) error(`Map unit ${u.gwcode}: the entry with ifFlag must come before the entry it overrides`);
    if (overlaps) error(`Map unit ${u.gwcode} has overlapping entries`);
  });
  if (units.length > 0) {
    const mapped = new Set(units.map((u) => u.country));
    for (const id of countryIds) if (!mapped.has(id)) error(`Country "${id}" has no map unit`);
  }

  return issues;
}

/** What playing the content shows: `explorations` holds the exploration of every phase. */
export function validateExplorations(b: ContentBundle, explorations: ReadonlyMap<number, ReturnType<typeof explorePhase>>): Issue[] {
  const issues: Issue[] = [];
  const error = (message: string, eventId?: string) => issues.push({ level: 'error', message, ...(eventId ? { eventId } : {}) });
  for (const phase of b.phases) {
    const result = explorations.get(phase.id)!;
    result.errors.forEach((m) => error(`Phase ${phase.id}: ${m}`));
    result.ambiguities.forEach((m) => error(m));
    result.premiseGaps.forEach((g) => error(g.message, g.eventId));
    result.unseenBranches.forEach((g) => issues.push({ level: 'warning', ...g }));
    result.unseenNotes.forEach((g) => issues.push({ level: 'warning', ...g }));
    for (const e of b.events.filter((x) => x.phase === phase.id)) {
      if (e.type === 'anchor' && !result.baselineFired.has(e.id)) {
        error(`Anchor "${e.id}" is never reached by the historical baseline`, e.id);
      }
      if (!result.anyFired.has(e.id)) {
        issues.push({ level: 'warning', eventId: e.id, message: 'Not reached by the historical path or any single-choice deviation' });
      }
    }
  }

  return issues;
}
