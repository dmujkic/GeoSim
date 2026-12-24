import { findEvent, getPhase, isAnswerId, isOthers, toIndex, type ContentBundle, type WorldState } from '@geosim/engine';
import { upcomingEvents } from './upcoming';

export interface PhaseProgress {
  /** Decisions made in this phase by the player. */
  decided: number;
  /** Of those, decisions on events that have a historical option… */
  withHistory: number;
  /** …and how many of them took it. */
  followedHistory: number;
  /** Events that can still come up given the world as it is now. Later choices can add or remove some. */
  remaining: number;
  monthsDone: number;
  monthsTotal: number;
}

export function phaseProgress(world: WorldState, content: ContentBundle, role?: string): PhaseProgress {
  const phase = getPhase(content, world.phase);
  let decided = 0;
  let withHistory = 0;
  let followedHistory = 0;
  for (const entry of world.log) {
    const event = findEvent(content, entry.eventId);
    if (!event || event.phase !== world.phase || isAnswerId(event.id) || isOthers(event, role)) continue;
    decided++;
    const historical = event.options.find((o) => o.historical);
    if (!historical) continue;
    withHistory++;
    if (historical.id === entry.optionId) followedHistory++;
  }
  return {
    decided,
    withHistory,
    followedHistory,
    remaining: upcomingEvents(world, content, null, role, Number.POSITIVE_INFINITY).length,
    monthsDone: toIndex(world.date) - toIndex(phase.start),
    monthsTotal: toIndex(phase.end) - toIndex(phase.start),
  };
}
