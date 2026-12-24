import type { ContentBundle, EventDef, OptionDef, WorldState } from './types';
import { applyEffect, scheduleLater } from './effects';
import { findEvent, isLivingId, passMonths } from './living';
import { compareYM } from './time';
import { asHere, findNextEvent } from './scheduler';
import { isAnswerId } from './answers';
import { getPhase } from './content';
import { evaluate } from './conditions';
import { clone, EngineError, parsePath } from './state';

export interface Choice {
  eventId: string;
  optionId: string;
}

/** A decision with the world before it, at the date of the event, and the world after it. */
export interface Step {
  before: WorldState;
  event: EventDef;
  optionId: string;
  after: WorldState;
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
        existing.population = state.population; // history's; the transition may correct it below for a state with other borders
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
    if (!phase.transition) return world;
    const { conditional = [], ...base } = phase.transition;
    const source = { eventId: `phase${phase.id}`, optionId: 'transition' };
    const applies = conditional.filter((part) => evaluate(part.if, world));
    let w = applyEffect(world, base, source);
    for (const { if: _if, ...part } of applies) w = applyEffect(w, part, source);
    return w;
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

/** FNV-1a, for an order that looks like chance and is always the same. */
export function textHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  // Texts that differ only at the end would otherwise stay close together.
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return (h ^ (h >>> 12)) >>> 0;
}

/**
 * The options in the order in which a player should see them. The content writes history's choice first, and that must not show;
 * the order depends only on the event, so that it is the same every time the event is played.
 */
export function shownOptions(event: EventDef): OptionDef[] {
  return event.options
    .map((option) => ({ option, key: textHash(`${event.id}/${option.id}`) }))
    .sort((a, b) => a.key - b.key)
    .map(({ option }) => option);
}

/** Whether the option can be chosen in this world. */
export function optionAvailable(world: WorldState, option: OptionDef): boolean {
  return evaluate(option.requires, world);
}

/** The index of the option's outcome branch that applies in this world, if any. */
export function outcomeBranch(world: WorldState, option: OptionDef): number | undefined {
  const i = (option.branches ?? []).findIndex((b) => evaluate(b.if, world));
  return i === -1 ? undefined : i;
}

/** The notes of an event that apply in this world, in order. */
export function worldNotes(world: WorldState, event: EventDef): string[] {
  return (event.inYourWorld ?? []).filter((n) => evaluate(n.if, world)).map((n) => n.text);
}

/** The outcome text the player sees, given the branch that applied. */
export function outcomeText(option: OptionDef, branch?: number): string {
  return (branch === undefined ? undefined : option.branches?.[branch]?.outcomeText) ?? option.outcomeText;
}

export function choose(world: WorldState, event: EventDef, optionId: string): WorldState {
  const option = event.options.find((o) => o.id === optionId);
  if (!option) throw new EngineError(`Event "${event.id}" has no option "${optionId}"`);
  if (!optionAvailable(world, option)) throw new EngineError(`Option "${optionId}" of event "${event.id}" is not available in this world`);
  const source = { eventId: event.id, optionId };
  const branchIndex = outcomeBranch(world, option);
  let w = applyEffect(world, option, source);
  w = scheduleLater(w, option.later ?? [], source);
  if (branchIndex !== undefined) {
    const branch = option.branches![branchIndex]!;
    w = applyEffect(w, branch, source);
    w = scheduleLater(w, branch.later ?? [], source);
  }
  // New lists, not longer ones: the world before the choice may still be in use, and shares its lists with this one.
  return {
    ...w,
    log: [...w.log, { date: w.date, eventId: event.id, optionId, ...(branchIndex === undefined ? {} : { branch: branchIndex }) }],
    firedEvents: [...w.firedEvents, event.id],
    firedSlots: event.slot === undefined ? w.firedSlots : [...w.firedSlots, event.slot],
  };
}

export function endPhase(world: WorldState, content: ContentBundle): WorldState {
  return passMonths(world, content, getPhase(content, world.phase).end);
}

/**
 * Re-applies `choices` from `start`, checking each against the event the scheduler would fire next.
 * With `trust`, for a save made with other content, the save is believed: if the scheduler would bring another event now, the saved
 * one is decided all the same, because that is how the player's world went. Only an event or option that no longer exists stops it.
 * Check `result.error` before `result.finished` (a past-the-end choice gives `finished: true` with an error).
 * `onStep` is told of every decision on the way.
 * The returned world has not had `endPhase` applied: call `endPhase` before scoring it against `runBaseline`.
 */
export function replay(content: ContentBundle, start: WorldState, choices: Choice[], trust = false, onStep?: (step: Step) => void): ReplayResult {
  let w = start;
  for (let i = 0; i < choices.length; i++) {
    const choice = choices[i] as Choice;
    if (isAnswerId(choice.eventId)) {
      // The player's answer to another country comes between two events, when the player gives it.
      const answer = findEvent(content, choice.eventId);
      if (!answer?.options.some((o) => o.id === choice.optionId)) return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: there is no such answer to a decision any more` };
      const before = w;
      w = choose(w, answer, choice.optionId);
      onStep?.({ before, event: answer, optionId: choice.optionId, after: w });
      continue;
    }
    const next = findNextEvent(w, content);
    if (trust && next?.event.id !== choice.eventId) {
      const known = findEvent(content, choice.eventId);
      const event = known && asHere(known, w, content);
      const option = event?.options.find((o) => o.id === choice.optionId);
      if (event && option && event.phase === w.phase && !w.firedEvents.includes(event.id)) {
        // An event is decided when its time comes; one that is late already is decided now.
        const world = !isLivingId(event.id) && compareYM(event.window.from, w.date) > 0 ? passMonths(w, content, event.window.from) : w;
        try {
          w = choose(world, { ...event, options: event.options.map(({ requires: _requires, ...o }) => o) }, option.id);
          onStep?.({ before: world, event, optionId: option.id, after: w });
        } catch (e) {
          return { world: w, applied: i, finished: false, error: `Choice ${i + 1} (${choice.eventId}) no longer fits this world: ${(e as Error).message}` };
        }
        continue;
      }
    }
    if (!next) {
      return { world: w, applied: i, finished: true, error: `Choice ${i + 1} (${choice.eventId}) comes after the end of the phase` };
    }
    if (next.event.id !== choice.eventId) {
      return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: expected event "${next.event.id}" but the save has "${choice.eventId}"` };
    }
    const option = next.event.options.find((o) => o.id === choice.optionId);
    if (!option) {
      return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: event "${choice.eventId}" has no option "${choice.optionId}"` };
    }
    if (!trust && !optionAvailable(next.world, option)) {
      return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: option "${choice.optionId}" of event "${choice.eventId}" is not available in this world` };
    }
    w = choose(next.world, trust ? { ...next.event, options: next.event.options.map(({ requires: _requires, ...o }) => o) } : next.event, choice.optionId);
    onStep?.({ before: next.world, event: next.event, optionId: choice.optionId, after: w });
  }
  return { world: w, applied: choices.length, finished: findNextEvent(w, content) === null };
}
