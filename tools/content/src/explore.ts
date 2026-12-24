import { createWorld, endPhase, epilogue, findNextEvent, choose, historicalOption, eligibleAt, specificity, optionAvailable, outcomeBranch, evaluate, getValue, worldNotes, type Condition, type ContentBundle, type EventDef, type WorldState } from '@geosim/engine';

export interface Exploration {
  baselineFired: Set<string>;
  anyFired: Set<string>;
  ambiguities: string[];
  errors: string[];
  /** Events that fired in a world where a choice had undone a fact they do not handle. */
  premiseGaps: { eventId: string; message: string }[];
  /** Outcome branches no explored path (history, one deviation, or one deviation then that option) applies. */
  unseenBranches: { eventId: string; message: string }[];
  /** "In your world" notes no explored path shows. */
  unseenNotes: { eventId: string; message: string }[];
}

/** What a path is checked against: the fact flags present when each event fired in history. */
interface PremiseCheck {
  mentions: Map<string, RegExp[] | undefined>;
  /** `eventMentions` results, by `eventId:fact`. */
  eventMentions: Map<string, boolean>;
  historyFacts: Map<string, Set<string>>;
  found: Map<string, { eventId: string; message: string }>;
  /** Notes (`eventId:index`) shown on some checked path. */
  notesSeen: Set<string>;
}

/** The text a player reads as describing their own world (not the notes about real history), whatever that world is. */
function eventText(event: EventDef): string {
  const parts = [event.title, event.summary, event.context?.whyNow ?? '', event.context?.background ?? '', ...(event.context?.actors ?? [])];
  for (const o of event.options) parts.push(o.label, o.description, o.outcomeText, o.proposedBy ?? '', o.plausibilityNote ?? '');
  return parts.join('\n');
}

/** The text shown only in some worlds: notes, closed options and outcome branches that apply in this one. */
function conditionalText(event: EventDef, world: WorldState): string {
  const parts = worldNotes(world, event);
  for (const o of event.options) {
    if (!evaluate(o.requires, world)) parts.push(o.unavailableNote ?? '');
    parts.push(...(o.branches ?? []).filter((b) => evaluate(b.if, world)).map((b) => b.outcomeText ?? ''));
  }
  return parts.join('\n');
}

function mentions(text: string, words: RegExp[] | undefined): boolean {
  return !words || words.some((w) => w.test(text));
}

const wholeWord = (w: string) => new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u');

/** Whether the event's own text mentions the fact; the same on every path, so it is worked out once. */
function eventMentions(event: EventDef, fact: string, check: PremiseCheck): boolean {
  const key = `${event.id}:${fact}`;
  let known = check.eventMentions.get(key);
  if (known === undefined) check.eventMentions.set(key, (known = mentions(eventText(event), check.mentions.get(fact))));
  return known;
}

function checkPremises(event: EventDef, world: WorldState, check: PremiseCheck, cause: string): void {
  const inHistory = check.historyFacts.get(event.id);
  if (!inHistory) return; // an event history never reaches (a variant) is written for the world that reaches it
  let shownHere: string | undefined;
  for (const fact of inHistory) {
    if (world.flags.includes(fact) || (event.regardless ?? []).includes(fact)) continue;
    // Handled if the event is written for the world without the fact: with the fact it would not fire.
    if (!evaluate(event.requires, { ...world, flags: [...world.flags, fact] })) continue;
    const key = `${event.id}:${fact}`;
    if (check.found.has(key)) continue;
    if (!eventMentions(event, fact, check) && !mentions((shownHere ??= conditionalText(event, world)), check.mentions.get(fact))) continue;
    check.found.set(key, {
      eventId: event.id,
      message: `"${event.id}" can fire without the fact "${fact}" (after ${cause}), which history had when it fired, and its text takes the fact for granted. Require the fact (and add a variant for the other world), or list it under "regardless" if the event still reads true without it.`,
    });
  }
}

/** Another option than history's at one event. */
interface Deviation {
  eventId: string;
  optionId: string;
}

interface Step {
  eventId: string;
  optionIds: string[];
  historicalId: string;
  /** The option this path took. */
  chosenId: string;
  event: EventDef;
  /** The world as the decision was made. Worlds are never changed in place, so a path can be resumed from here. */
  world: WorldState;
}

function checkAmbiguity(world: WorldState, content: ContentBundle, found: Set<string>): void {
  const bySlot = new Map<string, { id: string; spec: number }[]>();
  for (const e of eligibleAt(world, content, world.date)) {
    if (e.slot === undefined) continue;
    bySlot.set(e.slot, [...(bySlot.get(e.slot) ?? []), { id: e.id, spec: specificity(e.requires) }]);
  }
  for (const [slot, group] of bySlot) {
    const top = Math.max(...group.map((g) => g.spec));
    const tied = group.filter((g) => g.spec === top).map((g) => g.id).sort();
    if (tied.length > 1) found.add(`Slot "${slot}" is ambiguous on ${world.date}: ${tied.join(' and ')} match equally`);
  }
}

/** An end of a phase that stands for others like it. */
interface PhaseEnd {
  world: WorldState;
  choice?: string;
  /** Flags of worlds that were dropped because nothing but a note tells them from this one. */
  also?: Set<string>;
}

/** Marks the notes that this world would show at the events still open to it: the path from here is not played again for their sake. */
function noteWorld(content: ContentBundle, phaseId: number, world: WorldState, seen: Set<string>): void {
  for (const e of content.events) {
    if (e.phase !== phaseId || !e.inYourWorld || e.window.to < world.date || !evaluate(e.requires, world)) continue;
    e.inYourWorld.forEach((n, i) => evaluate(n.if, world) && seen.add(`${e.id}:${i}`));
  }
}

/** The same for a path already played: which notes would its events have shown, had these flags been set as well? */
function noteSteps(steps: Step[], flags: Iterable<string>, seen: Set<string>): void {
  const extra = new Set(flags);
  for (const { event, world } of steps) {
    (event.inYourWorld ?? []).forEach((n, i) => {
      const id = `${event.id}:${i}`;
      if (seen.has(id)) return;
      const asked = new Set<string>();
      reads(n.if, asked, new Set());
      if ([...asked].some((flag) => extra.has(flag) && evaluate(n.if, { ...world, flags: [...world.flags, flag] }))) seen.add(id);
    });
  }
}

/**
 * How far a value is from what later conditions ask about, in steps of 15 on either side, and no further than two steps. Worlds
 * at the end of a phase that agree in this go on as one. That is a simplification: a few points can tip a condition later on. But
 * thousands of worlds differ in nothing else, and those that go on are only a sample of all the worlds a player can make.
 */
function distance(value: number, limits: Set<number> | undefined): string {
  return [...(limits ?? [])].sort((a, b) => a - b).map((limit) => Math.max(-2, Math.min(2, value >= limit ? Math.floor((value - limit) / 15) + 1 : -Math.floor((limit - value) / 15) - 1))).join('/');
}

/** What the flags and values in a condition are. */
function reads(cond: Condition | undefined, flags: Set<string>, vars: Set<string>, limits?: Map<string, Set<number>>): void {
  if (!cond) return;
  if ('all' in cond) cond.all.forEach((c) => reads(c, flags, vars, limits));
  else if ('any' in cond) cond.any.forEach((c) => reads(c, flags, vars, limits));
  else if ('not' in cond) reads(cond.not, flags, vars, limits);
  else if ('flag' in cond) flags.add(cond.flag);
  else {
    vars.add(cond.var);
    for (const limit of [cond.gte, cond.lte]) if (limit !== undefined) (limits?.get(cond.var) ?? limits?.set(cond.var, new Set()).get(cond.var))?.add(limit);
  }
}

/**
 * Tells worlds apart by what can still matter in the phase: the flags and values that the events to come ask about, the
 * facts that premises are checked against, what has fired, what is still pending, and the wars. Two worlds with the same key
 * play out alike when the same options are taken (the same events, branches, premises and errors), because the same choices
 * change the same values by the same amounts. So a path from the second one shows nothing new. What only an "In your world"
 * note asks about is left out: it changes a sentence and nothing else, and there are hundreds of them (see `noteWorld`).
 */
function worldKeys(content: ContentBundle, phaseId: number, facts: Iterable<string>, later = false): (world: WorldState) => string {
  const events = content.events.filter((e) => e.phase === phaseId || (later && e.phase > phaseId));
  const ids = new Set(events.map((e) => e.id));
  const slots = new Set(events.flatMap((e) => (e.slot === undefined ? [] : [e.slot])));
  const byDate = new Map<string, { flags: string[]; vars: string[]; limits: Map<string, Set<number>> }>();
  const toCome = (date: string) => {
    let known = byDate.get(date);
    if (!known) {
      const flags = new Set(facts);
      const vars = new Set<string>();
      const limits = new Map<string, Set<number>>();
      for (const e of events) {
        if (e.window.to < date) continue;
        reads(e.requires, flags, vars, limits);
        for (const o of e.options) {
          reads(o.requires, flags, vars, limits);
          (o.branches ?? []).forEach((b) => reads(b.if, flags, vars, limits));
        }
      }
      // What the transitions into later phases ask about.
      if (later) for (const p of content.phases) if (p.id > phaseId) (p.transition?.conditional ?? []).forEach((part) => reads(part.if, flags, vars, limits));
      byDate.set(date, (known = { flags: [...flags].sort(), vars: [...vars].sort(), limits }));
    }
    return known;
  };
  return (world) => {
    const { flags, vars, limits } = toCome(world.date);
    const present = new Set(world.flags);
    return JSON.stringify([
      world.date,
      flags.map((f) => (present.has(f) ? 1 : 0)).join(''),
      vars.map((v) => {
        if (!later) return getValue(world, v);
        if (!world.countries[v.split('.')[0]!] && /^[A-Z]{3}\./.test(v)) return null; // a later phase may bring countries that are not there yet
        const value = getValue(world, v);
        return typeof value === 'number' ? distance(value, limits.get(v)) : value;
      }),
      world.firedEvents.filter((id) => ids.has(id)).sort(),
      world.firedSlots.filter((slot) => slots.has(slot)).sort(),
      world.pending.map((p) => [p.due, p.effect]),
      world.wars.map((war) => war.id).sort(),
    ]);
  };
}

/**
 * Play one path. `deviation` swaps the option at one event; every other event takes the historical option.
 * `start` is a world continued from the phase before; by default the phase starts from history.
 */
function runPath(
  content: ContentBundle,
  phaseId: number,
  ambiguities: Set<string>,
  deviation?: Deviation,
  start?: WorldState,
  premises?: { check: PremiseCheck; cause: string },
  /** Stops the path at a world from which it has been played before. */
  playedBefore?: (world: WorldState) => boolean,
): { steps: Step[]; world: WorldState } {
  let w = start ?? createWorld(content, phaseId);
  const steps: Step[] = [];
  for (;;) {
    if (playedBefore?.(w)) break;
    const next = findNextEvent(w, content);
    if (!next) break;
    checkAmbiguity(next.world, content, ambiguities);
    if (premises) {
      checkPremises(next.event, next.world, premises.check, premises.cause);
      (next.event.inYourWorld ?? []).forEach((n, i) => evaluate(n.if, next.world) && premises.check.notesSeen.add(`${next.event.id}:${i}`));
    }
    const historicalId = historicalOption(next.event).id;
    // A deviation names its event (each event fires at most once in a phase), because an earlier choice can
    // shift the steps. It is skipped if an earlier choice on this path closed the option.
    const deviated = next.event.options.find((o) => o.id === deviation?.optionId);
    const deviate = deviation && deviation.eventId === next.event.id && deviated !== undefined && optionAvailable(next.world, deviated);
    const optionId = deviate ? deviation.optionId : historicalId;
    // Options closed in this world are not choosable, so a deviation to one is not a path.
    const available = next.event.options.filter((o) => optionAvailable(next.world, o)).map((o) => o.id);
    steps.push({ eventId: next.event.id, optionIds: available, historicalId, chosenId: optionId, event: next.event, world: next.world });
    w = choose(next.world, next.event, optionId);
  }
  return { steps, world: w };
}

/**
 * The path `run` (played with `deviation`), but taking `then.optionId` when `then.eventId` comes up. Up to that
 * event the two paths are the same, so it resumes from there; null when they are the same all the way (the event
 * never comes up, or the option is closed or already taken). The steps returned are those after the event.
 */
function resumePath(
  content: ContentBundle,
  phaseId: number,
  ambiguities: Set<string>,
  run: { steps: Step[] },
  then: { eventId: string; optionId: string },
  deviation?: Deviation,
  premises?: { check: PremiseCheck; cause: string },
  branchesSeen?: Set<string>,
  playedBefore?: (world: WorldState) => boolean,
): { steps: Step[]; world: WorldState } | null {
  const step = run.steps.find((s) => s.eventId === then.eventId);
  const option = step?.event.options.find((o) => o.id === then.optionId);
  if (!step || !option || !optionAvailable(step.world, option)) return null;
  const branch = outcomeBranch(step.world, option);
  if (branch !== undefined) branchesSeen?.add(`${then.eventId}:${option.id}:${branch}`);
  if (step.chosenId === option.id) return null;
  return runPath(content, phaseId, ambiguities, deviation, choose(step.world, step.event, option.id), premises, playedBefore);
}

/**
 * Events with no counterpart in history (systemic events, echoes, variants) fire only on paths that already
 * left it, and a plain path always takes their first option. For each such event on `steps`, the other
 * options, so a path can choose them too (played with `resumePath`).
 */
function offHistoryChoices(steps: Step[], historyIds: Set<string>): { eventId: string; optionId: string }[] {
  return steps.flatMap((s) => (historyIds.has(s.eventId) ? [] : s.optionIds.filter((o) => o !== s.historicalId).map((optionId) => ({ eventId: s.eventId, optionId }))));
}

/**
 * End worlds of the phase before `phaseId`: its historical path and every single-choice deviation from it,
 * played from history and from every end world of the phases before it (followed by history). So a choice
 * two or more phases back is carried forward too.
 */
/** End worlds per phase, kept for each bundle so validating phase N does not replay phases 1..N-1 again. */
const endsByContent = new WeakMap<ContentBundle, Map<number, PhaseEnd[]>>();

function previousPhaseEnds(content: ContentBundle, phaseId: number, memo = endsByContent.get(content) ?? endsByContent.set(content, new Map()).get(content)!): PhaseEnd[] {
  const previous = content.phases.find((p) => p.id === phaseId - 1);
  if (!previous) return [];
  const cached = memo.get(previous.id);
  if (cached) return cached;
  const ignore = new Set<string>();
  const base = runPath(content, previous.id, ignore);
  const historyIds = new Set(base.steps.map((s) => s.eventId));
  const ends: PhaseEnd[] = [{ world: base.world }];
  // A path's end, and the ends of the same path with another option at each event history does not reach.
  const addEnds = (choice: string, deviation?: Deviation, start?: WorldState, also?: Set<string>) => {
    const run = runPath(content, previous.id, ignore, deviation, start && createWorld(content, previous.id, start));
    ends.push({ world: run.world, choice, ...(also ? { also } : {}) });
    for (const then of offHistoryChoices(run.steps, historyIds)) {
      const alt = resumePath(content, previous.id, ignore, run, then, deviation) ?? run;
      ends.push({ world: alt.world, choice: `${choice}, then ${then.eventId}:${then.optionId}`, ...(also ? { also } : {}) });
    }
  };
  base.steps.forEach((step) => {
    for (const optionId of step.optionIds) {
      if (optionId !== step.historicalId) addEnds(`${step.eventId}:${optionId}`, { eventId: step.eventId, optionId });
    }
  });
  for (const earlier of previousPhaseEnds(content, previous.id, memo)) {
    if (earlier.choice === undefined) continue; // history continued is the historical path above
    addEnds(earlier.choice, undefined, earlier.world, earlier.also);
  }
  // Many ends differ in nothing that any later event or transition asks about: one of them goes on for all.
  const keyOf = worldKeys(content, previous.id, content.flags.filter((f) => f.fact).map((f) => f.id), true);
  const result: PhaseEnd[] = [];
  const known = new Map<string, PhaseEnd>();
  for (const e of ends) {
    const end = { ...e, world: endPhase(e.world, content) };
    const key = `${e.choice === undefined}${keyOf(end.world)}`;
    const same = known.get(key);
    if (!same) {
      known.set(key, end);
      result.push(end);
      continue;
    }
    const have = new Set(same.world.flags);
    same.also = new Set([...(same.also ?? []), ...(end.also ?? []), ...end.world.flags.filter((f) => !have.has(f))]);
  }
  memo.set(previous.id, result);
  return result;
}

export function explorePhase(content: ContentBundle, phaseId: number): Exploration {
  const ambiguities = new Set<string>();
  const errors: string[] = [];
  const baselineFired = new Set<string>();
  const anyFired = new Set<string>();

  let baseline: Step[];
  let check: PremiseCheck;
  try {
    const run = runPath(content, phaseId, ambiguities);
    baseline = run.steps;
    const factIds = new Set(content.flags.filter((f) => f.fact).map((f) => f.id));
    const historyFacts = new Map(baseline.map((s) => [s.eventId, new Set(s.world.flags.filter((f) => factIds.has(f)))]));
    check = { mentions: new Map(content.flags.filter((f) => f.fact).map((f) => [f.id, f.mentions?.map(wholeWord)])), eventMentions: new Map(), historyFacts, found: new Map(), notesSeen: new Set() };
  } catch (e) {
    errors.push(`Historical baseline failed: ${(e as Error).message}`);
    return { baselineFired, anyFired, ambiguities: [...ambiguities], errors, premiseGaps: [], unseenBranches: [], unseenNotes: [] };
  }
  // History must play as written: a branch of a historical option may not fire on the historical path.
  let hw = createWorld(content, phaseId);
  for (;;) {
    const next = findNextEvent(hw, content);
    if (!next) break;
    const option = historicalOption(next.event);
    for (const o of next.event.options) {
      if (!optionAvailable(next.world, o)) errors.push(`Historical path: option "${next.event.id}:${o.id}" is closed, but every option should be open in history`);
    }
    const branch = outcomeBranch(next.world, option);
    if (branch !== undefined) errors.push(`Historical path: branch ${branch + 1} of "${next.event.id}:${option.id}" applies, so history would not play as written`);
    (next.event.inYourWorld ?? []).forEach((n, i) => {
      if (evaluate(n.if, next.world)) errors.push(`Historical path: note ${i + 1} of "${next.event.id}" ("In your world") applies, but notes are for worlds that differ from history`);
    });
    hw = choose(next.world, next.event, option.id);
  }
  for (const t of epilogue(content, endPhase(hw, content))) errors.push(`Historical path: the epilogue's text on "${t.title}" applies, but it is for worlds that differ from history`);
  for (const s of baseline) {
    baselineFired.add(s.eventId);
    anyFired.add(s.eventId);
  }

  // Outcome branches apply in worlds that already differ from history: choose each option that has branches on
  // history, after every single deviation and in every continued world, so their effects and texts are checked too.
  const branchesSeen = new Set<string>();
  const withBranches = content.events.filter((e) => e.phase === phaseId).flatMap((e) => e.options.filter((o) => o.branches).map((o) => ({ eventId: e.id, optionId: o.id })));

  // Hundreds of earlier worlds meet the same phase, and most differ in things that nothing in it asks about.
  const keyOf = worldKeys(content, phaseId, check.mentions.keys());
  const started = new Map<string, Step[]>();
  const played = new Set<string>();

  /** Plays one path, then again with each other option of the events only it reaches, and with each option that has branches. */
  const explore = (cause: string | undefined, deviation?: Deviation, start?: () => WorldState, what = `Path with ${cause ?? 'history'}`, also?: Set<string>): void => {
    let run: ReturnType<typeof runPath>;
    let startKey: string | undefined;
    // A path with a deviation still ahead of it goes on differently from one without.
    const suffix = deviation ? `${deviation.eventId}:${deviation.optionId}` : '';
    const playedBefore = (world: WorldState) => {
      const key = `${suffix}${keyOf(world)}`;
      if (played.has(key)) {
        noteWorld(content, phaseId, world, check.notesSeen);
        return true;
      }
      played.add(key);
      return false;
    };
    try {
      const from = start?.();
      if (from) {
        const key = keyOf(from);
        const steps = started.get(key);
        if (steps) {
          noteSteps(steps, [...from.flags, ...(also ?? [])], check.notesSeen);
          return;
        }
        startKey = key;
      }
      run = runPath(content, phaseId, ambiguities, deviation, from, cause === undefined ? undefined : { check, cause });
    } catch (e) {
      errors.push(`${what} failed: ${(e as Error).message}`);
      return;
    }
    const reached = [...run.steps];
    if (startKey !== undefined) started.set(startKey, reached);
    if (also) noteSteps(run.steps, also, check.notesSeen);
    for (const s of run.steps) anyFired.add(s.eventId);
    const resume = (then: { eventId: string; optionId: string }): Step[] => {
      const thenCause = `${cause === undefined ? '' : `${cause}, then `}${then.eventId}:${then.optionId}`;
      try {
        const steps = resumePath(content, phaseId, ambiguities, run, then, deviation, { check, cause: thenCause }, branchesSeen, playedBefore)?.steps ?? [];
        if (also) noteSteps(steps, also, check.notesSeen);
        reached.push(...steps);
        return steps;
      } catch (e) {
        errors.push(`Path with ${thenCause} failed: ${(e as Error).message}`);
        return [];
      }
    };
    // Events this path reaches but history does not: choose each of their other options as well.
    for (const then of offHistoryChoices(run.steps, baselineFired)) for (const s of resume(then)) anyFired.add(s.eventId);
    for (const then of withBranches) resume(then);
  };

  explore(undefined);
  for (const step of baseline) {
    for (const optionId of step.optionIds) {
      if (optionId !== step.historicalId) explore(`${step.eventId}:${optionId}`, { eventId: step.eventId, optionId });
    }
  }
  let ends: PhaseEnd[] = [];
  try {
    ends = previousPhaseEnds(content, phaseId);
  } catch (e) {
    errors.push(`Exploring phase ${phaseId - 1} for continued worlds failed: ${(e as Error).message}`);
  }
  // Worlds continued from the phase before reach events (such as variants) that history alone does not.
  // Choices from every earlier phase are carried forward (see previousPhaseEnds); after the start, history.
  ends.forEach((end, i) => {
    const cause = end.choice ? `${end.choice} (an earlier phase)` : `history in phase ${phaseId - 1}`;
    explore(cause, undefined, () => createWorld(content, phaseId, end.world), `Continuing from phase ${phaseId - 1} (world ${i + 1})`, end.also);
  });

  const unseenBranches = withBranches.flatMap(({ eventId, optionId }) => {
    const branches = content.events.find((e) => e.id === eventId)?.options.find((o) => o.id === optionId)?.branches ?? [];
    return branches.flatMap((_, i) => (branchesSeen.has(`${eventId}:${optionId}:${i}`) ? [] : [{ eventId, message: `Branch ${i + 1} of option "${optionId}" never applies on any explored path` }]));
  });
  const unseenNotes = content.events
    .filter((e) => e.phase === phaseId)
    .flatMap((e) => (e.inYourWorld ?? []).flatMap((_, i) => (check.notesSeen.has(`${e.id}:${i}`) ? [] : [{ eventId: e.id, message: `"In your world" note ${i + 1} never applies on any explored path` }])));
  return { baselineFired, anyFired, ambiguities: [...ambiguities], errors, premiseGaps: [...check.found.values()], unseenBranches, unseenNotes };
}
