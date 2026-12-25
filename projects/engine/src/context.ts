import type { Condition, ContentBundle, EventDef, Language, WorldState } from './types';
import { findEvent } from './living';
import { compareYM, type YearMonth } from './time';

/** Something that led to an event: what history did, or what was decided otherwise in the player's world. */
export interface Earlier {
  eventId: string;
  title: string;
  date: YearMonth;
  /** What history did, in short, if this world did the same. */
  inShort?: string;
  /** The decision, if it was not history's. */
  decision?: string;
}

const LIMIT = 3;

const MONTHS: Record<Language, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  hr: ['siječ[a]?nj', 'veljač', 'ožuj[a]?k', 'trav[a]?nj', 'svib[a]?nj', 'lip[a]?nj', 'srp[a]?nj', 'kolovoz', 'ruj[a]?n', 'listopad', 'studen', 'prosin[a]?c'],
};
/** In Croatian a full stop after a number does not end the sentence ("1948. godine"), so no short text may end one with a number. */
const SENTENCE: Record<Language, RegExp> = { en: /(?<=[.!?”"])\s+(?=[A-Z“"0-9])/, hr: /(?<=[^0-9][.!?”"])\s+(?=[A-ZČĆĐŠŽ„"0-9])/ };
/** The sentences of a short text. */
export function sentences(text: string, language: Language = 'en'): string[] {
  return text.split(SENTENCE[language]);
}
const names = (month: string, language: Language) => new RegExp(language === 'en' ? `\\b${month}\\b` : `(?<!\\p{L})${month}`, 'u');

/**
 * A short text as it can be told at `date`: without the sentences that name a year still to come, or this year if the text began
 * in an earlier one. They would give away what the player is about to decide.
 */
export function toldBy(text: string, from: YearMonth, date: YearMonth, language: Language = 'en'): string {
  const [then, now] = [Number(from.slice(0, 4)), Number(date.slice(0, 4))];
  const month = Number(date.slice(5, 7));
  const ahead = (s: string) => {
    const years = (s.match(/\b(?:19|20)\d\d\b/g) ?? []).map(Number);
    if (years.some((y) => y > now || (y === now && then < now))) return true;
    // A month without a year is one of the year in which it began.
    return then === now && years.every((y) => y === now) && MONTHS[language].some((m, i) => i + 1 > month && names(m, language).test(s));
  };
  return sentences(text, language)
    .filter((s, i) => i === 0 || !ahead(s))
    .join(' ');
}

/** The flags that must be set for an event to come up. */
function wanted(c: Condition | undefined): string[] {
  if (!c) return [];
  if ('flag' in c) return [c.flag];
  if ('all' in c) return c.all.flatMap(wanted);
  if ('any' in c) return c.any.flatMap(wanted);
  return [];
}

/**
 * How it came to an event in this world: the decisions that made it possible, if history never had it, and the events that the
 * content names as leading to it (`before`), or to the one of history in whose place it stands. Where one of these did not come
 * here, what led to that one stands in for it. `firstPhase` is the phase the player began with: before it, history happened.
 */
export function cameBefore(content: ContentBundle, world: WorldState, event: EventDef, firstPhase: number): Earlier[] {
  const found = new Map<string, Earlier>();
  const seen = new Set<string>([event.id]);
  const look = (id: string, further = true): void => {
    if (seen.has(id)) return;
    seen.add(id);
    const e = findEvent(content, id);
    if (!e) return;
    const entry = world.log.find((x) => x.eventId === id);
    if (entry) {
      const option = e.options.find((o) => o.id === entry.optionId);
      const history = option?.historical && e.inShort;
      found.set(id, { eventId: id, title: e.title, date: entry.date, ...(history ? { inShort: toldBy(e.inShort!, entry.date, world.date, content.language) } : { decision: option?.label ?? entry.optionId }) });
    } else if (e.phase < firstPhase && e.inShort) {
      found.set(id, { eventId: id, title: e.title, date: e.window.from, inShort: toldBy(e.inShort, e.window.from, world.date, content.language) });
    } else if (further) {
      e.before?.forEach((x) => look(x));
    }
  };
  const isHistory = event.options.some((o) => o.historical);
  if (!isHistory) {
    for (const flag of wanted(event.requires)) {
      const source = world.flags.includes(flag) ? world.flagSources[flag] : undefined;
      if (source) look(source.eventId);
    }
  }
  const sibling = event.slot === undefined ? undefined : content.events.find((e) => e.slot === event.slot && e.before);
  // Where decisions of this world explain it, what led to the event of history adds only what did happen here.
  const explained = found.size > 0;
  (event.before ?? sibling?.before)?.forEach((id) => look(id, event.before !== undefined || !explained));
  return [...found.values()]
    .filter((e) => e.eventId !== event.because?.eventId)
    .slice(0, LIMIT)
    .sort((a, b) => compareYM(a.date, b.date));
}

/** What came of an event of history later on: the events that name it as leading to them, or the three of them that weigh most. */
export function cameLater(content: ContentBundle, event: EventDef): Earlier[] {
  return content.events
    .filter((e) => e.inShort && e.before?.includes(event.id) && (event.ledTo?.includes(e.id) ?? true))
    .sort((a, b) => compareYM(a.window.from, b.window.from))
    .slice(0, LIMIT)
    .map((e) => ({ eventId: e.id, title: e.title, date: e.window.from, inShort: e.inShort! }));
}
