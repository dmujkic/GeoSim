import type { ContentBundle, EventDef, OptionDef, WorldState } from './types';
import { applyEffect, applyDue, scheduleLater } from './effects';
import { findNextEvent } from './scheduler';
import { getPhase } from './content';
import { clone, EngineError, parsePath } from './state';

export interface Choice {
  eventId: string;
  optionId: string;
}

/**
 * Outcome of replaying saved choices.
 * - Check `error` before `finished`: a choice past the end of the phase returns `finished: true` together with an error.
 * - `world` has not had `endPhase` applied; call `endPhase` before scoring it against `runBaseline`.
 */
export interface ReplayResult {
  world: WorldState;
  /** How many choices were applied before stopping. */
  applied: number;
  /** True when no further event can fire in this phase. */
  finished: boolean;
  error?: string;
}

/** Content may write a pair in either order; lookups always use the sorted key. */
function normalizeRelations(relations: Record<string, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(relations)) {
    const p = parsePath(`relations.${key}`);
    if (p.kind === 'relation') result[p.key] = value;
  }
  return result;
}

export function createWorld(content: ContentBundle, phaseId: number, previous?: WorldState): WorldState {
  const phase = getPhase(content, phaseId);
  if (previous) {
    if (previous.phase !== phaseId - 1) {
      throw new EngineError(`Phase ${phaseId} can only continue from phase ${phaseId - 1}`);
    }
    const world: WorldState = { ...clone(previous), date: phase.start, phase: phase.id };
    const start = phase.historicalStart;
    const added = new Set<string>();
    for (const [id, state] of Object.entries(start.countries)) {
      const existing = world.countries[id];
      if (existing) {
        existing.population = state.population; // populations follow history, whatever the player chose
      } else {
        // Countries that first exist in this phase join with their historical starting values…
        world.countries[id] = clone(state);
        added.add(id);
      }
    }
    // …and with their starting relations and wars.
    const isNew = (codes: string[]) => codes.some((c) => added.has(c));
    for (const [key, value] of Object.entries(normalizeRelations(start.relations))) {
      if (isNew(key.split(':')) && world.relations[key] === undefined) world.relations[key] = value;
    }
    for (const war of start.wars) {
      if (isNew(war.sides.flat()) && !world.wars.some((w) => w.id === war.id)) world.wars.push(clone(war));
    }
    return phase.transition ? applyEffect(world, phase.transition, { eventId: `phase${phase.id}`, optionId: 'transition' }) : world;
  }
  const init = clone(phase.historicalStart);
  return {
    date: phase.start,
    phase: phase.id,
    countries: init.countries,
    world: init.world,
    flags: [...init.flags].sort(),
    flagSources: {},
    relations: normalizeRelations(init.relations),
    wars: init.wars,
    pending: [],
    log: [],
    firedEvents: [],
    firedSlots: [],
  };
}

export function historicalOption(event: EventDef): OptionDef {
  return event.options.find((o) => o.historical) ?? (event.options[0] as OptionDef);
}

export function choose(world: WorldState, event: EventDef, optionId: string): WorldState {
  const option = event.options.find((o) => o.id === optionId);
  if (!option) throw new EngineError(`Event "${event.id}" has no option "${optionId}"`);
  const source = { eventId: event.id, optionId };
  let w = applyEffect(world, option, source);
  w = scheduleLater(w, option.later ?? [], source);
  w.log.push({ date: w.date, eventId: event.id, optionId });
  w.firedEvents.push(event.id);
  if (event.slot !== undefined) w.firedSlots.push(event.slot);
  return w;
}

export function endPhase(world: WorldState, content: ContentBundle): WorldState {
  return applyDue(world, getPhase(content, world.phase).end);
}

/**
 * Re-applies `choices` from `start`, checking each against the event the scheduler would fire next.
 * Check `result.error` before `result.finished` (a past-the-end choice gives `finished: true` with an error).
 * The returned world has not had `endPhase` applied: call `endPhase` before scoring it against `runBaseline`.
 */
export function replay(content: ContentBundle, start: WorldState, choices: Choice[]): ReplayResult {
  let w = start;
  for (let i = 0; i < choices.length; i++) {
    const choice = choices[i] as Choice;
    const next = findNextEvent(w, content);
    if (!next) {
      return { world: w, applied: i, finished: true, error: `Choice ${i + 1} (${choice.eventId}) comes after the end of the phase` };
    }
    if (next.event.id !== choice.eventId) {
      return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: expected event "${next.event.id}" but the save has "${choice.eventId}"` };
    }
    if (!next.event.options.some((o) => o.id === choice.optionId)) {
      return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: event "${choice.eventId}" has no option "${choice.optionId}"` };
    }
    w = choose(next.world, next.event, choice.optionId);
  }
  return { world: w, applied: choices.length, finished: findNextEvent(w, content) === null };
}
