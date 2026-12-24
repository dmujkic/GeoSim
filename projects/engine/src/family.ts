import type { ContentBundle, EventDef, WorldState } from './types';
import { choose, createWorld, endPhase, historicalOption, optionAvailable, type Step } from './game';
import { isAnswerId } from './answers';
import { isLivingId } from './living';
import { findNextEvent } from './scheduler';
import { compareYM, type YearMonth } from './time';

/** An event of history that a decision has ruled out. */
export interface Prevented {
  eventId: string;
  title: string;
  /** When it would have come. */
  date: YearMonth;
  /** What history did, in short. */
  inShort?: string;
}

/** A decision, with what followed from it: events that history never had, and events of history that did not come. */
export interface FamilyNode {
  date: YearMonth;
  eventId: string;
  title: string;
  optionLabel: string;
  /** Whether history never had this event. */
  own: boolean;
  /** What history did here, if the player decided otherwise. */
  inShort?: string;
  prevented: Prevented[];
  children: FamilyNode[];
}

/** The content without the living world, whose events depend on more than one decision. */
const plain = new WeakMap<ContentBundle, ContentBundle>();
function withoutLiving(content: ContentBundle): ContentBundle {
  if (!content.templates) return content;
  const known = plain.get(content);
  if (known) return known;
  const { templates: _templates, ...rest } = content;
  plain.set(content, rest);
  return rest;
}

/** What is decided if the player follows history: its option, or the first that is open where history's is closed. */
function defaultOption(world: WorldState, event: EventDef): string | undefined {
  const option = historicalOption(event);
  return (optionAvailable(world, option) ? option : event.options.find((o) => optionAvailable(world, o)))?.id;
}

/**
 * The events still to come, to the end of the game, if everything from here is decided as in history, with the date of each.
 * Systemic events are left out: they hang on many small values, not on a decision.
 */
export function eventsAhead(content: ContentBundle, world: WorldState): Map<string, YearMonth> {
  const c = withoutLiving(content);
  const last = Math.max(...c.phases.map((p) => p.id));
  const ahead = new Map<string, YearMonth>();
  let w = world;
  for (;;) {
    const next = findNextEvent(w, c);
    if (next) {
      const option = defaultOption(next.world, next.event);
      if (option === undefined) return ahead;
      if (next.event.type !== 'systemic') ahead.set(next.event.id, next.world.date);
      w = choose(next.world, next.event, option);
    } else {
      if (w.phase >= last) return ahead;
      const done = endPhase(w, c);
      w = createWorld(c, done.phase + 1, done);
    }
  }
}

interface Consequences {
  /** Events of history that this decision has ruled out. */
  closed: Map<string, YearMonth>;
  /** Events that would not come without this decision. */
  opened: Map<string, YearMonth>;
}

/** Compares the road ahead after a decision with the one ahead if it had been taken as in history. */
function consequences(content: ContentBundle, { before, event, optionId, after }: Step): Consequences {
  const none = { closed: new Map<string, YearMonth>(), opened: new Map<string, YearMonth>() };
  // History has no answer for an event of the living world: there the comparison is with a world in which it never came.
  const living = isLivingId(event.id) || isAnswerId(event.id);
  const expected = living ? undefined : defaultOption(before, event);
  if (!living && (expected === undefined || expected === optionId)) return none;
  const would = eventsAhead(content, living ? before : choose(before, event, expected!));
  const will = eventsAhead(content, after);
  const minus = (a: Map<string, YearMonth>, b: Map<string, YearMonth>) => new Map([...a].filter(([id]) => !b.has(id)));
  return { closed: minus(would, will), opened: minus(will, would) };
}

const isHistory = (event: EventDef | undefined) => event?.options.some((o) => o.historical) ?? false;

function preventedList(content: ContentBundle, events: Map<string, YearMonth>): Prevented[] {
  const byId = new Map(content.events.map((e) => [e.id, e]));
  return [...events]
    .flatMap(([eventId, date]) => {
      const event = byId.get(eventId);
      return event && isHistory(event) ? [{ eventId, title: event.title, date, ...(event.inShort ? { inShort: event.inShort } : {}) }] : [];
    })
    .sort((a, b) => compareYM(a.date, b.date));
}

/** The events of history that will not come after this decision, as things stand; none if it was history's own. */
export function ruledOut(content: ContentBundle, step: Step): Prevented[] {
  return preventedList(content, consequences(content, step).closed);
}

/**
 * Which decision led to which, over a whole game: the decisions that had consequences, in order of date. An event that history
 * never had stands under the decision that brought it about, with its own consequences below it.
 * Pauses after every decision, so that a caller can spread the work.
 */
export function* traceFamily(content: ContentBundle, steps: Step[]): Generator<undefined, FamilyNode[]> {
  const closedBy = new Map<string, { step: number; date: YearMonth }>();
  const openedBy = new Map<string, number>();
  const parents = new Map<number, number>();
  const stepOf = new Map<string, number>();
  for (const [i, step] of steps.entries()) {
    const { event } = step;
    const parent = event.because ? stepOf.get(event.because.eventId) : openedBy.get(event.id);
    if (parent !== undefined && !isHistory(event)) parents.set(i, parent);
    stepOf.set(event.id, i);
    const { closed, opened } = consequences(content, step);
    // The last decision counts: what one closes another may open again.
    for (const [id, date] of closed) {
      openedBy.delete(id);
      closedBy.set(id, { step: i, date });
    }
    for (const id of opened.keys()) {
      closedBy.delete(id);
      openedBy.set(id, i);
    }
    yield undefined;
  }
  const prevented = steps.map(() => new Map<string, YearMonth>());
  for (const [id, { step, date }] of closedBy) if (!stepOf.has(id)) prevented[step]!.set(id, date);

  const nodes = steps.map(({ before, event, optionId }, i): FamilyNode => ({
    date: before.date,
    eventId: event.id,
    title: event.title,
    optionLabel: event.options.find((o) => o.id === optionId)?.label ?? optionId,
    own: !isHistory(event),
    ...(event.inShort && !event.options.find((o) => o.id === optionId)?.historical ? { inShort: event.inShort } : {}),
    prevented: preventedList(content, prevented[i]!),
    children: [],
  }));
  for (const [child, parent] of parents) nodes[parent]!.children.push(nodes[child]!);
  return nodes.filter((n, i) => !parents.has(i) && (n.prevented.length > 0 || n.children.length > 0));
}

/** The whole family tree at once (see `traceFamily`). */
export function familyTree(content: ContentBundle, steps: Step[]): FamilyNode[] {
  const work = traceFamily(content, steps);
  for (;;) {
    const next = work.next();
    if (next.done) return next.value;
  }
}

/** How much followed from a decision: everything below it in the tree. */
export function familySize(node: FamilyNode): number {
  return node.prevented.length + node.children.reduce((sum, c) => sum + 1 + familySize(c), 0);
}
