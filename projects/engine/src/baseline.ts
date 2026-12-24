import type { ContentBundle, FlagSource, WorldState } from './types';
import { createWorld, choose, historicalOption } from './game';
import { getPhase } from './content';
import { findNextEvent } from './scheduler';
import { applyDue } from './effects';
import { findEvent, useHistory } from './living';
import { compareIds } from './state';
import { compareYM, fromIndex, toIndex, type YearMonth } from './time';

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
  /** The country that decided. */
  decider?: string;
}

export interface PhaseDiff {
  choices: DivergentChoice[];
  flags: FlagDivergence[];
}

// History as the living world compares itself with it: every month of the phase, before and after its events.
useHistory((content, phaseId, month) => {
  const end = toIndex(getPhase(content, phaseId).end);
  let w = createWorld(content, phaseId);
  let index = toIndex(w.date);
  for (;;) {
    const next = findNextEvent(w, content, false);
    const until = next ? toIndex(next.world.date) : end;
    for (; index <= until; index++) month(index, applyDue(w, fromIndex(index)), false);
    if (!next) return;
    w = choose(next.world, next.event, historicalOption(next.event).id);
    month(until, w, true);
  }
});

/** Play a phase from its historical start, always taking the historical option. */
export function runBaseline(content: ContentBundle, phaseId: number, until?: YearMonth): WorldState {
  let w = createWorld(content, phaseId);
  for (;;) {
    const next = findNextEvent(w, content, false);
    if (!next || (until !== undefined && compareYM(next.world.date, until) > 0)) break;
    w = choose(next.world, next.event, historicalOption(next.event).id);
  }
  return until !== undefined ? applyDue(w, until) : applyDue(w, getPhase(content, phaseId).end);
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
    const next = findNextEvent(w, content, false);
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

/** The country values a reader feels as living conditions, in the order they are shown. */
export const LIFE_KEYS = ['economy', 'stability', 'freedom'] as const;

export interface CountryDifference {
  country: string;
  /** Only the values that differ clearly. */
  values: { key: (typeof LIFE_KEYS)[number]; player: number; history: number }[];
}

/**
 * The countries whose economy, stability or freedom differ most from history, most different first. World
 * averages over some fifty countries hardly move with one country's fate; this shows whose life a choice changed.
 */
export function countryDifferences(player: WorldState, baseline: WorldState, limit = 6, threshold = 5): CountryDifference[] {
  return Object.entries(player.countries)
    .flatMap(([country, p]) => {
      const h = baseline.countries[country];
      const values = h ? LIFE_KEYS.map((key) => ({ key, player: Math.round(p[key]), history: Math.round(h[key]) })).filter((v) => Math.abs(v.player - v.history) >= threshold) : [];
      return values.length ? [{ country, values }] : [];
    })
    .map((d) => ({ d, size: d.values.reduce((sum, v) => sum + Math.abs(v.player - v.history), 0) }))
    .sort((a, b) => b.size - a.size || compareIds(a.d.country, b.d.country))
    .slice(0, limit)
    .map(({ d }) => d);
}

export function keyDivergences(content: ContentBundle, player: WorldState, baseline: WorldState): PhaseDiff {
  const choices: DivergentChoice[] = [];
  for (const entry of player.log) {
    const event = findEvent(content, entry.eventId);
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
      ...(event.decider ? { decider: event.decider } : {}),
    });
  }

  const describe = (flag: string) => content.flags.find((f) => f.id === flag)?.description ?? flag;
  const cause = (src: FlagSource | undefined): FlagCause | undefined => {
    if (!src) return undefined;
    const event = findEvent(content, src.eventId);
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
