import type { Alignment, Cause, Condition, ContentBundle, CountryInfo, CountryState, Effect, EventDef, NameForms, OptionDef, TemplateDef, TemplateTrigger, WorldState } from './types';
import { findAnswer, isAnswerId } from './answers';
import { evaluate } from './conditions';
import { countryCapital, getPhase, nameInCase, nameInText } from './content';
import { applyDue } from './effects';
import { clamp, compareIds, EngineError, getValue, governmentKind, relationKey } from './state';
import { fromIndex, toIndex, type YearMonth } from './time';

/**
 * The part of the world that no event of history knows: yearly rules and events that can happen to any country
 * (`ContentBundle.templates`). Both look only at what differs from real history at the same date. So a player who
 * follows history meets neither, and history stays exactly as it was. Nothing here is random.
 */

/** Months between two living events, so that they stay a part of the story and do not take it over; fewer where history has fallen silent. */
const PAUSE_MONTHS = 15;
const SHORT_PAUSE_MONTHS = 8;
/** Living events in one phase, over all templates, in a world where all of history's events still come up… */
const PER_PHASE = 2;
/** …and one more for this many of history's events that have not, up to a limit. */
const SILENT_EVENTS = 3;
const MOST_PER_PHASE = 6;
/** How often one template can come up in a whole game, each time for another country. */
const PER_GAME = 3;

/** A decision counts half as much as the cause of something after this many months. */
const FADES_MONTHS = 180;

/** Real history in one month: before that month's events and after them. */
interface HistoryMonth {
  before: WorldState;
  after: WorldState;
}

type HistoryPlayer = (content: ContentBundle, phaseId: number, month: (index: number, w: WorldState, isAfter: boolean) => void) => void;
let playHistory: HistoryPlayer | undefined;
/** `baseline.ts` hands in how history is played, because it needs the scheduler, which needs this file. */
export function useHistory(player: HistoryPlayer): void {
  playHistory = player;
}

const histories = new WeakMap<EventDef[], Map<number, Map<number, HistoryMonth>>>();

export function historyAt(content: ContentBundle, phaseId: number, date: YearMonth): HistoryMonth | undefined {
  const phases = histories.get(content.events) ?? histories.set(content.events, new Map()).get(content.events)!;
  let months = phases.get(phaseId);
  if (!months) {
    months = new Map();
    phases.set(phaseId, months);
    const into = months;
    playHistory?.(content, phaseId, (index, w, isAfter) => {
      const known = into.get(index);
      if (!known) into.set(index, { before: w, after: w });
      else if (isAfter) known.after = w;
    });
  }
  return months.get(toIndex(date));
}

export function isLiving(content: ContentBundle): boolean {
  return (content.templates?.length ?? 0) > 0;
}

/** A country that decides for itself: not a colony, not occupied, not a part of another state. */
export function isState(content: ContentBundle, world: WorldState, id: string): boolean {
  const c: CountryState | undefined = world.countries[id];
  if (!c || governmentKind(c.government) === 'none') return false;
  return !content.countries.find((x) => x.id === id)?.goneWith?.some((flag) => world.flags.includes(flag));
}

/**
 * What a year does to a world that has left history. Fear that nothing feeds wears off, ruined economies unsettle a
 * country, and quiet, solvent countries recover. Only the difference to history moves, never beyond it.
 */
export function yearPasses(world: WorldState, content: ContentBundle): WorldState {
  const history = historyAt(content, world.phase, world.date)?.before;
  if (!history) return world;
  const values = { ...world.world };
  const fade = (key: 'tension' | 'nuclearRisk', slack: number, step: number) => {
    const over = values[key] - history.world[key] - slack;
    if (over > 0) values[key] = clamp(values[key] - Math.min(over, step), 0, 100);
  };
  fade('tension', 6, 2);
  fade('nuclearRisk', 6, 1);
  const countries = { ...world.countries };
  const atWar = new Set(world.wars.filter((w) => w.end === undefined).flatMap((w) => w.sides.flat()));
  for (const [id, c] of Object.entries(world.countries)) {
    const h = history.countries[id];
    if (!h || !isState(content, world, id)) continue;
    let { stability, economy } = c;
    if (c.economy <= 12 && c.economy <= h.economy - 6) stability -= 2;
    else if (c.stability < h.stability - 6 && c.economy >= 15 && !atWar.has(id)) stability += 1;
    if (c.stability <= 12 && c.stability <= h.stability - 8) economy -= 1;
    else if (c.economy < h.economy - 4 && c.stability >= 30) economy += 1;
    if (stability !== c.stability || economy !== c.economy) countries[id] = { ...c, stability: clamp(stability, 0, 100), economy: clamp(economy, 0, 100) };
  }
  return { ...world, world: values, countries };
}

/** What a template is filled in with: the country it happens to, and the other one where there are two. */
export interface Binding {
  c: string;
  d?: string;
}

const LEADER: Record<Alignment, string | undefined> = { west: 'USA', east: 'SUN', nonaligned: undefined };

const bindingLists = new WeakMap<TemplateDef, Binding[]>();
/** Every country, or pair, that a template can happen to. */
export function bindingsOf(template: TemplateDef): Binding[] {
  const known = bindingLists.get(template);
  if (known) return known;
  const list = template.pairs ? template.pairs.map(([c, d]) => ({ c, d })) : (template.countries ?? []).map((c) => ({ c }));
  bindingLists.set(template, list);
  return list;
}

export function livingId(template: TemplateDef, binding: Binding, phase: number): string {
  return `${template.id}~${binding.d ? `${binding.c}-${binding.d}` : binding.c}~${phase}`;
}

export function parseLivingId(id: string): { template: string; binding: Binding; phase: number } | undefined {
  const m = /^([a-z0-9_]+)~([A-Z]{3})(?:-([A-Z]{3}))?~(\d+)$/.exec(id);
  return m ? { template: m[1]!, binding: { c: m[2]!, ...(m[3] ? { d: m[3] } : {}) }, phase: Number(m[4]) } : undefined;
}

/** Whether an id is that of a living event rather than one of the content's own. */
export function isLivingId(id: string): boolean {
  return id.includes('~');
}

type Fill = (text: string) => string;

function filler(content: ContentBundle, binding: Binding, world: WorldState | undefined, history: WorldState | undefined): Fill {
  const info = (id: string | undefined): CountryInfo | undefined => content.countries.find((c) => c.id === id);
  const place = world ?? history ?? { flags: [] };
  const seat = (id: string | undefined): string | undefined => {
    const c = info(id);
    return c && countryCapital(c, place)?.name;
  };
  const name = (id: string | undefined): string => {
    const c = info(id);
    return c ? nameInText(c, place) : (id ?? '');
  };
  // The power it leaned on in real history at this date, and the one that is the first power of the other side.
  const old = LEADER[history?.countries[binding.c]?.alignment ?? 'nonaligned'];
  const values: Record<string, string> = {
    c: binding.c,
    d: binding.d ?? '',
    o: old ?? '',
    r: old === 'USA' ? 'SUN' : 'USA',
    side: old === 'USA' ? 'west' : old === 'SUN' ? 'east' : '',
    country: name(binding.c),
    capital: seat(binding.c) ?? name(binding.c),
    other: name(binding.d),
    otherCapital: seat(binding.d) ?? name(binding.d),
    oldCapital: seat(old) ?? '',
    rivalCapital: seat(old === 'USA' ? 'SUN' : 'USA') ?? '',
  };
  // In a translation a name can be asked for in a case: {country:g}, {capital:d}.
  const ids: Record<string, string | undefined> = { country: binding.c, other: binding.d, capital: binding.c, otherCapital: binding.d, oldCapital: old, rivalCapital: old === 'USA' ? 'SUN' : 'USA' };
  const inCase = (key: string, form: keyof NameForms): string | undefined => {
    const c = info(ids[key]);
    if (!c) return values[key];
    return /apital$/.test(key) ? (countryCapital(c, place)?.forms?.[form] ?? values[key]) : nameInCase(c, place, form);
  };
  return (text) =>
    text.replace(/\{(\w+)(?::([gdai]))?\}/g, (whole, key: string, form: keyof NameForms | undefined, at: number) => {
      const value = form ? inCase(key, form) : values[key];
      if (value === undefined) throw new EngineError(`Unknown placeholder ${whole}`);
      // "the Czech Republic" begins a sentence with a capital letter.
      // Codes and sides are no words of a sentence.
      if (key.length === 1 || key === 'side') return value;
      return at === 0 || /[.?!:] $/.test(text.slice(0, at)) ? value.charAt(0).toUpperCase() + value.slice(1) : value;
    });
}

/** Fills in every text and key of a piece of content. */
function fillAll<T>(value: T, fill: Fill): T {
  if (typeof value === 'string') return fill(value) as T;
  if (Array.isArray(value)) return value.map((v) => fillAll(v, fill)) as T;
  if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([k, v]) => [fill(k), fillAll(v, fill)])) as T;
  return value;
}

const paths = new WeakMap<TemplateTrigger, Map<string, string>>();
/** The value a trigger is about, for one country or pair; asked every month, so worked out once. */
function pathFor(trigger: TemplateTrigger, { c, d = '' }: Binding): string {
  const known = paths.get(trigger) ?? paths.set(trigger, new Map()).get(trigger)!;
  return known.get(c + d) ?? known.set(c + d, trigger.var.replaceAll('{c}', c).replaceAll('{d}', d)).get(c + d)!;
}

/** By how much a value is further off than history's, on both sides of this month's events; undefined if the trigger does not hold. */
function off(trigger: TemplateTrigger, world: WorldState, history: HistoryMonth, binding: Binding): number | undefined {
  const path = pathFor(trigger, binding);
  const value = getValue(world, path);
  const past = [getValue(history.before, path), getValue(history.after, path)];
  if (trigger.differs) return past.every((p) => p !== value) ? 20 : undefined;
  if (typeof value !== 'number') return undefined;
  const lower = trigger.lte !== undefined;
  if (lower ? value > trigger.lte! : value < trigger.gte!) return undefined;
  const gap = Math.min(...past.map((p) => (lower ? (p as number) - value : value - (p as number))));
  return gap >= (trigger.off ?? 1) ? gap : undefined;
}

/** What an option does to a value, its branch and its later effects included, up to `until`. */
function changeOf(option: OptionDef | undefined, branch: number | undefined, path: string, months: number): { sum: number; sets: boolean } {
  let sum = 0;
  let sets = false;
  const [country, key] = path.split('.') as [string, string];
  const pair = country === 'relations' ? key.split(':') : undefined;
  const add = (e: Effect) => {
    for (const [p, delta] of Object.entries(e.effects ?? {})) {
      const same = pair && p.startsWith('relations.') ? relationKey(...(p.slice(10).split(':') as [string, string])) === relationKey(pair[0]!, pair[1]!) : p === path;
      if (same) sum += delta;
    }
    if (key in (e.setCountry?.[country] ?? {})) sets = true;
  };
  for (const part of option ? [option, ...(branch === undefined ? [] : [option.branches?.[branch]])] : []) {
    if (!part) continue;
    add(part);
    for (const l of part.later ?? []) if (months >= (l.in.endsWith('y') ? 12 : 1) * parseInt(l.in, 10)) add(l);
  }
  return { sum, sets };
}

/** The player's decision that did most to bring a value where it is, judged against what history's choice would have done. */
export function causeOf(content: ContentBundle, world: WorldState, path: string, direction: 'down' | 'up' | 'differs'): Cause | undefined {
  let best: { cause: Cause; weight: number } | undefined;
  for (const entry of world.log) {
    const event = findEvent(content, entry.eventId);
    const option = event?.options.find((o) => o.id === entry.optionId);
    const historical = event?.options.find((o) => o.historical);
    if (!event || !option || option === historical) continue;
    const months = toIndex(world.date) - toIndex(entry.date);
    const did = changeOf(option, entry.branch, path, months);
    const would = changeOf(historical, undefined, path, months);
    const weight = direction === 'differs' ? (did.sets || would.sets ? toIndex(entry.date) : 0) : (did.sum - would.sum) * (direction === 'down' ? -1 : 1) * 0.5 ** (months / FADES_MONTHS);
    if (weight > 0 && (!best || weight > best.weight)) {
      best = { weight, cause: { eventId: event.id, eventTitle: event.title, optionLabel: option.label, date: entry.date } };
    }
  }
  return best?.cause;
}

/** Templates about a country that left a great power make no sense where history had it with none. */
const oldPower = new WeakMap<TemplateDef, boolean>();
function needsOldPower(template: TemplateDef): boolean {
  const known = oldPower.get(template);
  if (known !== undefined) return known;
  const needs = /\{(o|r|side|oldCapital|rivalCapital)(:\w)?\}/.test(JSON.stringify(template));
  oldPower.set(template, needs);
  return needs;
}

function build(content: ContentBundle, template: TemplateDef, binding: Binding, phase: number, date: YearMonth, world?: WorldState, history?: WorldState, cause?: Cause): EventDef {
  const fill = filler(content, binding, world, history);
  const version = world && template.versions?.find((v) => evaluate(fillAll(v.if, fill), world));
  const { phases: _p, countries: _c, pairs: _pairs, because: _b, limit: _l, versions: _v, inPeace: _q, id: _id, ...rest } = template;
  const event = fillAll({ ...rest, ...(version ? { ...(version.title ? { title: version.title } : {}), ...(version.summary ? { summary: version.summary } : {}) } : {}) }, fill);
  const country = content.countries.find((c) => c.id === binding.c);
  const place = country && countryCapital(country, world ?? history ?? { flags: [] })?.point;
  return {
    ...event,
    id: livingId(template, binding, phase),
    phase,
    type: 'systemic',
    window: { from: date, to: date },
    location: { country: binding.c, ...(place ? { point: place } : {}) },
    ...(cause ? { because: cause } : {}),
  };
}

/** A template filled in for a country, as it would look in this world. */
export function instantiate(content: ContentBundle, template: TemplateDef, binding: Binding, world: WorldState, history: WorldState): EventDef {
  return build(content, template, binding, world.phase, world.date, world, history);
}

const byId = new WeakMap<EventDef[], Map<string, EventDef>>();

/** An event of the content, or a living one by the id it is logged under. */
export function findEvent(content: ContentBundle, id: string): EventDef | undefined {
  if (isAnswerId(id)) return findAnswer(content, id);
  const parsed = id.includes('~') ? parseLivingId(id) : undefined;
  if (!parsed) {
    const known = byId.get(content.events) ?? byId.set(content.events, new Map(content.events.map((e) => [e.id, e]))).get(content.events)!;
    return known.get(id);
  }
  const template = content.templates?.find((t) => t.id === parsed.template);
  if (!template) return undefined;
  const phase = getPhase(content, parsed.phase);
  const before = (date: YearMonth) => historyAt(content, parsed.phase, date)?.before;
  // An event about a country and its great power is told as of the first month in which history had it with one.
  const told = (history: WorldState | undefined) => !history || !needsOldPower(template) || LEADER[history.countries[parsed.binding.c]?.alignment ?? 'nonaligned'] !== undefined;
  let date = phase.start;
  if (!told(before(date))) for (let i = toIndex(phase.start) + 1; i <= toIndex(phase.end); i++) if (told(before(fromIndex(i)))) { date = fromIndex(i); break; }
  return build(content, template, parsed.binding, parsed.phase, date, undefined, before(date));
}

/** Whether history has its own say about the country just now: an event there that is close, or has just been. */
function isBusy(content: ContentBundle, world: WorldState, country: string): boolean {
  const now = toIndex(world.date);
  return content.events.some(
    (e) =>
      e.phase === world.phase &&
      (e.location?.country === country || e.decider === country) &&
      toIndex(e.window.from) - now <= 8 &&
      now - toIndex(e.window.to) <= 4 &&
      (world.firedEvents.includes(e.id) || evaluate(e.requires, world)),
  );
}

/** The living event of this month, if the world has made one: the kind that has been seen least, then what is furthest from history. */
export function livingEvent(world: WorldState, content: ContentBundle): EventDef | undefined {
  const seen = world.log.filter((e) => e.eventId.includes('~'));
  const now = toIndex(world.date);
  const last = seen.at(-1);
  if (last && now - toIndex(last.date) < SHORT_PAUSE_MONTHS) return undefined;
  const history = historyAt(content, world.phase, world.date);
  if (!history) return undefined;
  const silent = history.before.firedEvents.filter((id) => !world.firedEvents.includes(id)).length;
  const room = Math.min(MOST_PER_PHASE, PER_PHASE + Math.floor(silent / SILENT_EVENTS));
  if (seen.filter((e) => e.eventId.endsWith(`~${world.phase}`)).length >= room) return undefined;
  if (last && room === PER_PHASE && now - toIndex(last.date) < PAUSE_MONTHS) return undefined;

  const found: { template: TemplateDef; binding: Binding; times: number; gap: number; cause: Cause }[] = [];
  for (const template of content.templates ?? []) {
    if (world.phase < template.phases[0] || world.phase > template.phases[1]) continue;
    const before = seen.filter((e) => e.eventId.startsWith(`${template.id}~`));
    if (before.length >= PER_GAME) continue;
    if (before.filter((e) => e.eventId.endsWith(`~${world.phase}`)).length >= (template.limit ?? 1)) continue;
    for (const binding of bindingsOf(template)) {
      if (!history.before.countries[binding.c] || !world.countries[binding.c]) continue;
      const gaps = template.because.map((t) => off(t, world, history, binding));
      if (gaps.some((g) => g === undefined)) continue;
      const ids = [binding.c, ...(binding.d ? [binding.d] : [])];
      if (ids.some((id) => !history.before.countries[id] || !isState(content, world, id))) continue;
      if (world.firedEvents.includes(livingId(template, binding, world.phase)) || before.some((e) => parseLivingId(e.eventId)?.binding.c === binding.c)) continue;
      if (template.inPeace && world.wars.some((w) => w.end === undefined && ids.every((id) => w.sides.flat().includes(id)))) continue;
      if (needsOldPower(template) && !LEADER[history.before.countries[binding.c]!.alignment]) continue;
      if (isBusy(content, world, binding.c)) continue;
      const fill = filler(content, binding, world, history.before);
      if (template.requires && !evaluate(fillAll<Condition>(template.requires, fill), world)) continue;
      const main = template.because[0]!;
      const cause = causeOf(content, world, pathFor(main, binding), main.differs ? 'differs' : main.lte !== undefined ? 'down' : 'up');
      if (!cause) continue;
      found.push({ template, binding, times: before.length, gap: gaps[0]!, cause });
    }
  }
  const [first] = found.sort((a, b) => a.times - b.times || b.gap - a.gap || compareIds(livingId(a.template, a.binding, 0), livingId(b.template, b.binding, 0)));
  return first && build(content, first.template, first.binding, world.phase, world.date, world, history.before, first.cause);
}

/** Moves the clock on by whole months, with everything that falls due and every new year on the way. */
export function passMonths(world: WorldState, content: ContentBundle, to: YearMonth, living = isLiving(content)): WorldState {
  if (!living) return applyDue(world, to);
  let w = world;
  for (let m = toIndex(world.date) + 1; m <= toIndex(to); m++) w = nextMonth(w, content, m);
  return applyDue(w, to);
}

export function nextMonth(world: WorldState, content: ContentBundle, index: number): WorldState {
  const w = applyDue(world, fromIndex(index));
  return index % 12 === 0 ? yearPasses(w, content) : w;
}
