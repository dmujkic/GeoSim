import type { ContentBundle, FlagSource, WorldState } from './types';
import { createWorld, choose, historicalOption, endPhase } from './game';
import { findNextEvent } from './scheduler';
import { applyDue } from './effects';
import { compareYM, type YearMonth } from './time';

export interface FlagCause {
  eventId: string;
  eventTitle: string;
  optionId: string;
  optionLabel: string;
  setAt: YearMonth;
}

export interface FlagDivergence {
  flag: string;
  description: string;
  kind: 'gained' | 'lost';
  cause?: FlagCause;
}

export interface DivergentChoice {
  date: YearMonth;
  eventId: string;
  eventTitle: string;
  chosenLabel: string;
  historicalLabel: string;
}

export interface PhaseDiff {
  choices: DivergentChoice[];
  flags: FlagDivergence[];
}

/** Play a phase from its historical start, always taking the historical option. */
export function runBaseline(content: ContentBundle, phaseId: number, until?: YearMonth): WorldState {
  let w = createWorld(content, phaseId);
  for (;;) {
    const next = findNextEvent(w, content);
    if (!next || (until !== undefined && compareYM(next.world.date, until) > 0)) break;
    w = choose(next.world, next.event, historicalOption(next.event).id);
  }
  return until !== undefined ? applyDue(w, until) : endPhase(w, content);
}

/**
 * History at the point the player has reached: every historical event before the player's month,
 * plus the events in the player's month that the player has already decided. Delayed effects are
 * applied up to the player's date. On diverged paths this is an approximation: a historical event in
 * the player's month that the player never saw is left out, while the end-of-phase report uses the
 * full runBaseline.
 */
export function baselineAt(content: ContentBundle, player: WorldState): WorldState {
  let w = createWorld(content, player.phase);
  for (;;) {
    const next = findNextEvent(w, content);
    if (!next) break;
    const order = compareYM(next.world.date, player.date);
    if (order > 0 || (order === 0 && !player.firedEvents.includes(next.event.id))) break;
    w = choose(next.world, next.event, historicalOption(next.event).id);
  }
  return applyDue(w, player.date);
}

export function divergence(player: WorldState, baseline: WorldState): number {
  const a = new Set(player.flags);
  const b = new Set(baseline.flags);
  const union = new Set([...a, ...b]);
  const flagDiff = union.size === 0 ? 0 : [...union].filter((f) => a.has(f) !== b.has(f)).length / union.size;

  const diffs: number[] = [];
  for (const k of ['tension', 'nuclearRisk', 'decolonization'] as const) {
    diffs.push(Math.abs(player.world[k] - baseline.world[k]) / 100);
  }
  for (const [id, base] of Object.entries(baseline.countries)) {
    const p = player.countries[id];
    if (!p) {
      diffs.push(1);
      continue;
    }
    for (const k of ['stability', 'economy', 'military', 'freedom'] as const) {
      diffs.push(Math.abs(p[k] - base[k]) / 100);
    }
    diffs.push(p.alignment === base.alignment ? 0 : 1);
  }
  const valueDiff = diffs.length ? diffs.reduce((s, x) => s + x, 0) / diffs.length : 0;
  return Math.round(100 * (0.6 * flagDiff + 0.4 * valueDiff));
}

export function keyDivergences(content: ContentBundle, player: WorldState, baseline: WorldState): PhaseDiff {
  const choices: DivergentChoice[] = [];
  for (const entry of player.log) {
    const event = content.events.find((e) => e.id === entry.eventId);
    if (!event || event.phase !== player.phase) continue;
    const historical = event.options.find((o) => o.historical);
    if (!historical || historical.id === entry.optionId) continue;
    const chosen = event.options.find((o) => o.id === entry.optionId);
    choices.push({
      date: entry.date,
      eventId: event.id,
      eventTitle: event.title,
      chosenLabel: chosen?.label ?? entry.optionId,
      historicalLabel: historical.label,
    });
  }

  const describe = (flag: string) => content.flags.find((f) => f.id === flag)?.description ?? flag;
  const cause = (src: FlagSource | undefined): FlagCause | undefined => {
    if (!src) return undefined;
    const event = content.events.find((e) => e.id === src.eventId);
    const option = event?.options.find((o) => o.id === src.optionId);
    return {
      eventId: src.eventId,
      eventTitle: event?.title ?? src.eventId,
      optionId: src.optionId,
      optionLabel: option?.label ?? src.optionId,
      setAt: src.setAt,
    };
  };

  const inPlayer = new Set(player.flags);
  const inBaseline = new Set(baseline.flags);
  const flags: FlagDivergence[] = [
    ...player.flags
      .filter((f) => !inBaseline.has(f))
      .map((f) => ({ flag: f, description: describe(f), kind: 'gained' as const, cause: cause(player.flagSources[f]) })),
    ...baseline.flags
      .filter((f) => !inPlayer.has(f))
      .map((f) => ({ flag: f, description: describe(f), kind: 'lost' as const, cause: cause(baseline.flagSources[f]) })),
  ];

  return { choices, flags };
}
