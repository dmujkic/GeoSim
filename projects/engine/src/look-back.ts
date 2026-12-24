import type { ContentBundle, EventDef, OptionDef, WorldState } from './types';
import { isAnswerId } from './answers';
import { evaluate } from './conditions';
import { findEvent } from './living';
import { getPhase } from './content';
import { isOthers } from './others';
import type { DivergentChoice } from './baseline';
import { compareYM, type YearMonth } from './time';

export interface PhaseLookBack {
  phase: number;
  name: string;
  start: YearMonth;
  end: YearMonth;
  decisions: number;
  /** Decisions that differ from history's. */
  different: number;
  /** Decisions in events history never had (variants, echoes and systemic events). */
  onlyHere: number;
  /** The different decisions that shape the world most at the end, in order of date. */
  turningPoints: DivergentChoice[];
}

/** What became of the player's choices when the phase ends: at most one text per subject. */
export function epilogue(content: ContentBundle, world: WorldState): { title: string; text: string }[] {
  return (getPhase(content, world.phase).epilogue ?? []).flatMap(({ title, texts }) => {
    const found = texts.find((t) => evaluate(t.if, world));
    return found ? [{ title, text: found.text }] : [];
  });
}

/**
 * The whole game in short, for the report after the last phase: a line per phase the player has played in this
 * world (a world started from a later phase's history has no earlier ones). A decision still shapes the world if
 * something it set is there at the end and was not there in history (`baseline`); it weighs more if history's choice
 * would have brought about a fact that is now missing (a state, an alliance, a war).
 */
export function lookBack(content: ContentBundle, player: WorldState, baseline: WorldState, perPhase = 2, role?: string): PhaseLookBack[] {
  const lasting = new Map<string, number>();
  for (const flag of player.flags) {
    const source = player.flagSources[flag];
    if (source && !baseline.flags.includes(flag)) lasting.set(source.eventId, (lasting.get(source.eventId) ?? 0) + 1);
  }
  const missingFacts = new Set(content.flags.filter((f) => f.fact && baseline.flags.includes(f.id) && !player.flags.includes(f.id)).map((f) => f.id));
  const weight = (event: EventDef, historical: OptionDef) => {
    const undone = [historical, ...(historical.later ?? [])].flatMap((x) => x.setFlags ?? []).filter((f) => missingFacts.has(f)).length;
    return (lasting.get(event.id) ?? 0) + 3 * undone;
  };
  const weights = new Map<string, number>();
  const events = new Map(content.events.map((e) => [e.id, e]));
  const phases = new Map<number, PhaseLookBack>();
  for (const entry of player.log) {
    const event = events.get(entry.eventId) ?? findEvent(content, entry.eventId);
    // With one country the look back is about the player's own decisions; answers to others are not events of their own.
    if (!event || isAnswerId(event.id) || isOthers(event, role)) continue;
    let row = phases.get(event.phase);
    if (!row) {
      const { name, start, end } = getPhase(content, event.phase);
      phases.set(event.phase, (row = { phase: event.phase, name, start, end, decisions: 0, different: 0, onlyHere: 0, turningPoints: [] }));
    }
    row.decisions++;
    const historical = event.options.find((o) => o.historical);
    if (!historical) row.onlyHere++;
    else if (historical.id !== entry.optionId) {
      row.different++;
      const chosen = event.options.find((o) => o.id === entry.optionId);
      const w = weight(event, historical);
      if (w > 0) {
        weights.set(event.id, w);
        row.turningPoints.push({ date: entry.date, eventId: event.id, eventTitle: event.title, chosenLabel: chosen?.label ?? entry.optionId, historicalLabel: historical.label });
      }
    }
  }
  return [...phases.values()]
    .sort((a, b) => a.phase - b.phase)
    .map((row) => ({
      ...row,
      turningPoints: row.turningPoints
        .sort((a, b) => weights.get(b.eventId)! - weights.get(a.eventId)! || compareYM(a.date, b.date))
        .slice(0, perPhase)
        .sort((a, b) => compareYM(a.date, b.date)),
    }));
}
