import type { ContentBundle, EventDef, WorldState } from './types';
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

/** Walk month by month from the world's date to the phase end and return the first event to fire. */
export function findNextEvent(world: WorldState, content: ContentBundle, living = isLiving(content)): NextEvent | null {
  const phase = getPhase(content, world.phase);
  let w = world;
  for (let m = toIndex(world.date); m <= toIndex(phase.end); m++) {
    const date = fromIndex(m);
    w = living && m > toIndex(world.date) ? nextMonth(w, content, m) : applyDue(w, date);
    const ready = resolveSlots(eligibleAt(w, content, date)).sort(byPriority);
    const first = ready[0];
    if (first) return { event: first, world: w };
    // A month in which history has nothing to ask is one in which the player's own world may.
    const own = living ? livingEvent(w, content) : undefined;
    if (own) return { event: own, world: w };
  }
  return null;
}
