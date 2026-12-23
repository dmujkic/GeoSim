import type { ContentBundle, WorldState } from './types';
import { getPhase } from './content';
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
  /** The different decisions that still shape the world at the end, most lasting first, then oldest. */
  turningPoints: DivergentChoice[];
}

/**
 * The whole game in short, for the report after the last phase: a line per phase the player has played in this
 * world (a world started from a later phase's history has no earlier ones). A decision still shapes the world if
 * something it set is there at the end and was not there in history (`baseline`).
 */
export function lookBack(content: ContentBundle, player: WorldState, baseline: WorldState, perPhase = 2): PhaseLookBack[] {
  const lasting = new Map<string, number>();
  for (const flag of player.flags) {
    const source = player.flagSources[flag];
    if (source && !baseline.flags.includes(flag)) lasting.set(source.eventId, (lasting.get(source.eventId) ?? 0) + 1);
  }
  const events = new Map(content.events.map((e) => [e.id, e]));
  const phases = new Map<number, PhaseLookBack>();
  for (const entry of player.log) {
    const event = events.get(entry.eventId);
    if (!event) continue;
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
      if (lasting.has(event.id)) {
        row.turningPoints.push({ date: entry.date, eventId: event.id, eventTitle: event.title, chosenLabel: chosen?.label ?? entry.optionId, historicalLabel: historical.label });
      }
    }
  }
  return [...phases.values()]
    .sort((a, b) => a.phase - b.phase)
    .map((row) => ({
      ...row,
      turningPoints: row.turningPoints.sort((a, b) => lasting.get(b.eventId)! - lasting.get(a.eventId)! || compareYM(a.date, b.date)).slice(0, perPhase),
    }));
}
