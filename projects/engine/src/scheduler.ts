import type { ContentBundle, Effect, EventDef, LaterEffect, WorldState } from './types';
import { evaluate, specificity } from './conditions';
import { applyDue } from './effects';
import { compareIds } from './state';
import { getPhase } from './content';
import { isLiving, livingEvent, nextMonth } from './living';
import { fromIndex, toIndex, type YearMonth } from './time';

export interface NextEvent {
  event: EventDef;
  world: WorldState;
}

/** Each phase's events, worked out once per bundle: the scheduler looks through them for every month it passes. */
const byPhase = new WeakMap<EventDef[], Map<number, EventDef[]>>();

function phaseEvents(content: ContentBundle, phase: number): EventDef[] {
  const phases = byPhase.get(content.events) ?? byPhase.set(content.events, new Map()).get(content.events)!;
  return phases.get(phase) ?? phases.set(phase, content.events.filter((e) => e.phase === phase)).get(phase)!;
}

/** Events that could fire on `date` in this world, before slots are resolved. */
export function eligibleAt(world: WorldState, content: ContentBundle, date: YearMonth): EventDef[] {
  return phaseEvents(content, world.phase).filter(
    (e) =>
      // Dates are written as YYYY-MM, so their order as text is their order in time.
      e.window.from <= date &&
      date <= e.window.to &&
      !world.firedEvents.includes(e.id) &&
      !(e.slot !== undefined && world.firedSlots.includes(e.slot)) &&
      evaluate(e.requires, world),
  );
}

/** Keep all unslotted events, and for each slot only its most specific event (ties: lowest id). */
export function resolveSlots(events: EventDef[]): EventDef[] {
  const result: EventDef[] = [];
  const bySlot = new Map<string, EventDef[]>();
  for (const e of events) {
    if (e.slot === undefined) result.push(e);
    else bySlot.set(e.slot, [...(bySlot.get(e.slot) ?? []), e]);
  }
  for (const group of bySlot.values()) {
    const sorted = [...group].sort((a, b) => specificity(b.requires) - specificity(a.requires) || compareIds(a.id, b.id));
    result.push(sorted[0] as EventDef);
  }
  return result;
}

function byPriority(a: EventDef, b: EventDef): number {
  return (b.priority ?? 0) - (a.priority ?? 0) || compareIds(a.id, b.id);
}

/**
 * An event as it is in this world: it cannot raise a value that has lost its cause here, such as the risk of nuclear war where
 * nobody has the bomb (see `mutes` of a flag), unless it is written for such a world, that is, requires the flag.
 */
export function asHere(event: EventDef, world: WorldState, content: Pick<ContentBundle, 'flags'>): EventDef {
  const muting = content.flags.filter((f) => f.mutes && world.flags.includes(f.id));
  if (muting.length === 0) return event;
  const asked = JSON.stringify(event.requires ?? null);
  const muted = new Set<string>(muting.filter((f) => !asked.includes(`"${f.id}"`)).map((f) => f.mutes!));
  const quiet = <T extends Effect>(e: T): T =>
    e.effects && Object.entries(e.effects).some(([key, v]) => v > 0 && muted.has(key)) ? { ...e, effects: Object.fromEntries(Object.entries(e.effects).filter(([key, v]) => v <= 0 || !muted.has(key))) } : e;
  const all = <T extends Effect & { later?: LaterEffect[] }>(e: T): T => ({ ...quiet(e), ...(e.later ? { later: e.later.map(quiet) } : {}) });
  return { ...event, options: event.options.map((o) => ({ ...all(o), ...(o.branches ? { branches: o.branches.map(all) } : {}) })) };
}

/** Walk month by month from the world's date to the phase end and return the first event to fire. */
export function findNextEvent(world: WorldState, content: ContentBundle, living = isLiving(content)): NextEvent | null {
  const phase = getPhase(content, world.phase);
  let w = world;
  for (let m = toIndex(world.date); m <= toIndex(phase.end); m++) {
    const date = fromIndex(m);
    w = living && m > toIndex(world.date) ? nextMonth(w, content, m) : applyDue(w, date);
    const ready = resolveSlots(eligibleAt(w, content, date)).sort(byPriority);
    const first = ready[0];
    if (first) return { event: asHere(first, w, content), world: w };
    // A month in which history has nothing to ask is one in which the player's own world may.
    const own = living ? livingEvent(w, content) : undefined;
    if (own) return { event: asHere(own, w, content), world: w };
  }
  return null;
}
