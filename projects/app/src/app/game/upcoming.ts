import { compareIds, compareYM, evaluate, type ContentBundle, type EventDef, type WorldState } from '@geosim/engine';

/** Events that could still come up in this phase, given the world as it is now. */
export function upcomingEvents(world: WorldState, content: ContentBundle, excludeId: string | null, limit = 3): EventDef[] {
  return content.events
    .filter(
      (e) =>
        e.phase === world.phase &&
        e.id !== excludeId &&
        !world.firedEvents.includes(e.id) &&
        !(e.slot !== undefined && world.firedSlots.includes(e.slot)) &&
        compareYM(e.window.to, world.date) >= 0 &&
        evaluate(e.requires, world),
    )
    .sort((a, b) => compareYM(a.window.from, b.window.from) || (b.priority ?? 0) - (a.priority ?? 0) || compareIds(a.id, b.id))
    .slice(0, limit);
}
