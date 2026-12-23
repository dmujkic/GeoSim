import { applyDue, choose, compareYM, createWorld, endPhase, evaluate, findNextEvent, historicalOption, optionAvailable, runBaseline, type Condition, type ContentBundle, type EventDef, type WorldState, type YearMonth } from '@geosim/engine';

export interface SimulationOptions {
  games: number;
  /** The chance that a decision follows history; otherwise any open option is picked. */
  history: number;
  seed?: number;
  /** Count only events decided in these months (default: every phase, whole). */
  from?: YearMonth;
  to?: YearMonth;
  /** Flags to split the games by, each judged at the start of the phase. */
  flags?: string[];
}

export interface PhaseSimulation {
  phase: number;
  /** Events history has in this phase (within `from`..`to`). */
  historyEvents: number;
  /** Events per game, in game order. */
  events: number[];
  /** Anchors some games never saw, with why, most often skipped first. */
  skipped: { eventId: string; games: number; reasons: { reason: string; games: number }[] }[];
  /** Games that end the phase with each flag: the facts history ends it with, and the flags asked for. */
  ends: { flag: string; inHistory: boolean; games: number }[];
  /** For each flag asked for: the events per game in worlds that start the phase with it and without it. */
  split: { flag: string; with: number[]; without: number[] }[];
}

/** A small repeatable generator (mulberry32), so the same seed plays the same games on every machine. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function describe(c: Condition): string {
  if ('all' in c) return c.all.map(describe).join(' and ');
  if ('any' in c) return `(${c.any.map(describe).join(' or ')})`;
  if ('not' in c) return `not ${'flag' in c.not ? c.not.flag : `(${describe(c.not)})`}`;
  if ('flag' in c) return c.flag;
  return [c.var, ...(['gte', 'lte', 'eq'] as const).flatMap((k) => (c[k] === undefined ? [] : [`${k} ${c[k]}`]))].join(' ');
}

/** The parts of a condition that do not hold, down to the smallest ones. */
export function failedParts(c: Condition | undefined, world: WorldState): string[] {
  if (!c || evaluate(c, world)) return [];
  if ('all' in c) return c.all.flatMap((x) => failedParts(x, world));
  return [describe(c)];
}

/** Why an anchor did not come up, judged on the world in the last month it could have. `worlds` are the phase's worlds in order. */
function whySkipped(event: EventDef, worlds: WorldState[], content: ContentBundle): string {
  let last = worlds[0]!;
  for (const w of worlds) if (compareYM(w.date, event.window.to) <= 0) last = w;
  const replacedBy = event.slot === undefined ? undefined : content.events.find((e) => e.slot === event.slot && worlds.at(-1)!.firedEvents.includes(e.id));
  const failed = failedParts(event.requires, applyDue(last, event.window.to));
  return `${replacedBy ? `${replacedBy.id} instead` : 'nothing instead'}${failed.length ? `; needs ${failed.join(' and ')}` : ''}`;
}

const count = <T>(items: T[]): Map<T, number> => items.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<T, number>());

/** Plays whole games from the first phase to the last, each world continuing into the next phase. */
export function simulate(content: ContentBundle, opts: SimulationOptions): PhaseSimulation[] {
  const next = random(opts.seed ?? 1);
  const inRange = (date: YearMonth) => (!opts.from || compareYM(opts.from, date) <= 0) && (!opts.to || compareYM(date, opts.to) <= 0);
  const flags = opts.flags ?? [];
  const facts = content.flags.filter((f) => f.fact).map((f) => f.id);
  const phases = [...content.phases].sort((a, b) => a.id - b.id);

  const history = new Map(phases.map((p) => [p.id, runBaseline(content, p.id)]));
  const played = phases.map((p) => ({ phase: p.id, events: [] as number[], start: [] as WorldState[], end: [] as WorldState[], skips: [] as { eventId: string; reason: string }[] }));

  for (let game = 0; game < opts.games; game++) {
    let previous: WorldState | undefined;
    phases.forEach((phase, i) => {
      const result = played[i]!;
      let w = createWorld(content, phase.id, previous);
      result.start.push(w);
      const worlds = [w];
      const before = w.log.length;
      for (let n = findNextEvent(w, content); n; n = findNextEvent(w, content)) {
        const open = n.event.options.filter((o) => optionAvailable(n!.world, o));
        const past = historicalOption(n.event);
        const option = next() < opts.history && open.includes(past) ? past : open[Math.floor(next() * open.length)]!;
        w = choose(n.world, n.event, option.id);
        worlds.push(w);
      }
      result.events.push(w.log.slice(before).filter((l) => inRange(l.date)).length);
      for (const e of content.events) {
        if (e.phase !== phase.id || e.type !== 'anchor' || w.firedEvents.includes(e.id) || !inRange(e.window.from)) continue;
        result.skips.push({ eventId: e.id, reason: whySkipped(e, worlds, content) });
      }
      previous = endPhase(w, content);
      result.end.push(previous);
    });
  }

  return played.map((p) => {
    const baseline = history.get(p.phase)!;
    const reported = [...new Set([...flags, ...facts.filter((f) => baseline.flags.includes(f))])];
    const bySkip = [...count(p.skips.map((s) => s.eventId))].sort((a, b) => b[1] - a[1]);
    return {
      phase: p.phase,
      historyEvents: baseline.log.filter((l) => inRange(l.date)).length,
      events: p.events,
      skipped: bySkip.map(([eventId, games]) => ({
        eventId,
        games,
        reasons: [...count(p.skips.filter((s) => s.eventId === eventId).map((s) => s.reason))].sort((a, b) => b[1] - a[1]).map(([reason, n]) => ({ reason, games: n })),
      })),
      ends: reported.map((flag) => ({ flag, inHistory: baseline.flags.includes(flag), games: p.end.filter((w) => w.flags.includes(flag)).length })),
      split: flags.map((flag) => {
        const has = p.start.map((w) => w.flags.includes(flag));
        return { flag, with: p.events.filter((_, i) => has[i]), without: p.events.filter((_, i) => !has[i]) };
      }),
    };
  });
}

/** The report the command prints. `details` limits the skipped events, worlds and flags to one phase. */
export function formatSimulation(results: PhaseSimulation[], opts: SimulationOptions, details?: number): string {
  const share = (n: number, of = opts.games) => `${Math.round((100 * n) / of)}%`;
  const spread = (xs: number[]) => (xs.length ? `${(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(1)} on average, at least ${Math.min(...xs)}` : 'no games');
  const lines = [`${opts.games} games, ${Math.round(opts.history * 100)}% historical choices, seed ${opts.seed ?? 1}${opts.from || opts.to ? `, events of ${opts.from ?? 'the start'} to ${opts.to ?? 'the end'}` : ''}`, ''];
  for (const r of results) lines.push(`Phase ${r.phase}: ${spread(r.events)} (history ${r.historyEvents})`);
  for (const r of results.filter((x) => details === undefined || x.phase === details)) {
    if (r.split.length) lines.push('', `Phase ${r.phase}, events by the world it starts in:`);
    for (const s of r.split) lines.push(`  with ${s.flag} (${share(s.with.length)}): ${spread(s.with)}`, `  without: ${spread(s.without)}`);
    if (r.skipped.length) lines.push('', `Phase ${r.phase}, anchors that did not come up:`);
    for (const s of r.skipped) {
      lines.push(`  ${s.eventId}: ${share(s.games)}`);
      for (const reason of s.reasons.slice(0, 3)) lines.push(`    ${share(reason.games)} ${reason.reason}`);
    }
    const ends = r.ends.filter((e) => !e.inHistory || e.games < opts.games || opts.flags?.includes(e.flag));
    if (ends.length) lines.push('', `Phase ${r.phase}, worlds at its end:`);
    for (const e of ends.sort((a, b) => a.games - b.games)) lines.push(`  ${e.flag}: ${share(e.games)}${e.inHistory ? '' : ' (not in history)'}`);
  }
  return lines.join('\n');
}
