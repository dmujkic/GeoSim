import { createWorld, endPhase, findNextEvent, choose, historicalOption, eligibleAt, specificity, optionAvailable, outcomeBranch, evaluate, worldNotes, type Condition, type ContentBundle, type EventDef, type WorldState } from '@geosim/engine';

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
  mentions: Map<string, string[] | undefined>;
  historyFacts: Map<string, Set<string>>;
  found: Map<string, { eventId: string; message: string }>;
  /** Notes (`eventId:index`) shown on some checked path. */
  notesSeen: Set<string>;
}

/** The text a player reads as describing their own world (not the notes about real history). */
function worldText(event: EventDef, world: WorldState): string {
  const parts = [event.title, event.summary, event.context?.whyNow ?? '', event.context?.background ?? '', ...(event.context?.actors ?? []), ...worldNotes(world, event)];
  // An outcome branch's text is only shown in the worlds where it applies.
  for (const o of event.options) {
    parts.push(o.label, o.description, o.outcomeText, o.proposedBy ?? '', o.plausibilityNote ?? '');
    if (!evaluate(o.requires, world)) parts.push(o.unavailableNote ?? '');
    parts.push(...(o.branches ?? []).filter((b) => evaluate(b.if, world)).map((b) => b.outcomeText ?? ''));
  }
  return parts.join('\n');
}

function mentions(text: string, words: string[] | undefined): boolean {
  return !words || words.some((w) => new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(text));
}

function checkPremises(event: EventDef, world: WorldState, check: PremiseCheck, cause: string): void {
  const inHistory = check.historyFacts.get(event.id);
  if (!inHistory) return; // an event history never reaches (a variant) is written for the world that reaches it
  const text = worldText(event, world);
  for (const fact of inHistory) {
    if (world.flags.includes(fact) || (event.regardless ?? []).includes(fact)) continue;
    // Handled if the event is written for the world without the fact: with the fact it would not fire.
    if (!evaluate(event.requires, { ...world, flags: [...world.flags, fact] })) continue;
    if (!mentions(text, check.mentions.get(fact))) continue;
    const key = `${event.id}:${fact}`;
    if (check.found.has(key)) continue;
    check.found.set(key, {
      eventId: event.id,
      message: `"${event.id}" can fire without the fact "${fact}" (after ${cause}), which history had when it fired, and its text takes the fact for granted. Require the fact (and add a variant for the other world), or list it under "regardless" if the event still reads true without it.`,
    });
  }
}

interface Step {
  eventId: string;
  optionIds: string[];
  historicalId: string;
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

/**
 * Play one path. `deviation` swaps the option at one step; every other step takes the historical option.
 * `start` is a world continued from the phase before; by default the phase starts from history.
 */
function runPath(
  content: ContentBundle,
  phaseId: number,
  ambiguities: Set<string>,
  deviation?: { step: number; optionId: string; eventId?: string },
  start?: WorldState,
  premises?: { check: PremiseCheck; cause: string },
  then?: { eventId: string; optionId: string; branchesSeen: Set<string> },
): { steps: Step[]; world: WorldState; facts: Map<string, Set<string>> } {
  let w = start ?? createWorld(content, phaseId);
  const steps: Step[] = [];
  const facts = new Map<string, Set<string>>();
  const factIds = new Set(content.flags.filter((f) => f.fact).map((f) => f.id));
  for (;;) {
    const next = findNextEvent(w, content);
    if (!next) break;
    checkAmbiguity(next.world, content, ambiguities);
    if (premises) {
      checkPremises(next.event, next.world, premises.check, premises.cause);
      (next.event.inYourWorld ?? []).forEach((n, i) => evaluate(n.if, next.world) && premises.check.notesSeen.add(`${next.event.id}:${i}`));
    }
    facts.set(next.event.id, new Set(next.world.flags.filter((f) => factIds.has(f))));
    const historicalId = historicalOption(next.event).id;
    // A deviation names its event when it can (each event fires at most once in a phase), because an
    // earlier choice can shift the steps. It is skipped if an earlier choice on this path closed the option.
    const deviated = next.event.options.find((o) => o.id === deviation?.optionId);
    const deviate = deviation && (deviation.eventId === undefined ? deviation.step === steps.length : deviation.eventId === next.event.id) && deviated !== undefined && optionAvailable(next.world, deviated);
    let optionId = deviate ? deviation.optionId : historicalId;
    if (then && next.event.id === then.eventId) {
      const chosen = next.event.options.find((o) => o.id === then.optionId);
      if (chosen && optionAvailable(next.world, chosen)) {
        optionId = chosen.id;
        const branch = outcomeBranch(next.world, chosen);
        if (branch !== undefined) then.branchesSeen.add(`${next.event.id}:${chosen.id}:${branch}`);
      }
    }
    // Options closed in this world are not choosable, so a deviation to one is not a path.
    const available = next.event.options.filter((o) => optionAvailable(next.world, o)).map((o) => o.id);
    steps.push({ eventId: next.event.id, optionIds: available, historicalId });
    w = choose(next.world, next.event, optionId);
  }
  return { steps, world: w, facts };
}

/**
 * Events with no counterpart in history (systemic events, echoes, variants) fire only on paths that already
 * left it, and a plain path always takes their first option. For each such event on `steps`, the other
 * options, so a path can choose them too (played with `then`).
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
const endsByContent = new WeakMap<ContentBundle, Map<number, { world: WorldState; choice?: string }[]>>();

function previousPhaseEnds(content: ContentBundle, phaseId: number, memo = endsByContent.get(content) ?? endsByContent.set(content, new Map()).get(content)!): { world: WorldState; choice?: string }[] {
  const previous = content.phases.find((p) => p.id === phaseId - 1);
  if (!previous) return [];
  const cached = memo.get(previous.id);
  if (cached) return cached;
  const ignore = new Set<string>();
  const base = runPath(content, previous.id, ignore);
  const historyIds = new Set(base.steps.map((s) => s.eventId));
  const ends: { world: WorldState; choice?: string }[] = [{ world: base.world }];
  // A path's end, and the ends of the same path with another option at each event history does not reach.
  const addEnds = (choice: string, deviation?: { step: number; optionId: string }, start?: WorldState) => {
    const run = runPath(content, previous.id, ignore, deviation, start && createWorld(content, previous.id, start));
    ends.push({ world: run.world, choice });
    for (const then of offHistoryChoices(run.steps, historyIds)) {
      const alt = runPath(content, previous.id, ignore, deviation, start && createWorld(content, previous.id, start), undefined, { ...then, branchesSeen: new Set() });
      ends.push({ world: alt.world, choice: `${choice}, then ${then.eventId}:${then.optionId}` });
    }
  };
  base.steps.forEach((step, i) => {
    for (const optionId of step.optionIds) {
      if (optionId !== step.historicalId) addEnds(`${step.eventId}:${optionId}`, { step: i, optionId });
    }
  });
  for (const earlier of previousPhaseEnds(content, previous.id, memo)) {
    if (earlier.choice === undefined) continue; // history continued is the historical path above
    addEnds(earlier.choice, undefined, earlier.world);
  }
  const result = ends.map((e) => ({ ...e, world: endPhase(e.world, content) }));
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
    check = { mentions: new Map(content.flags.filter((f) => f.fact).map((f) => [f.id, f.mentions])), historyFacts: run.facts, found: new Map(), notesSeen: new Set() };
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
  for (const s of baseline) {
    baselineFired.add(s.eventId);
    anyFired.add(s.eventId);
  }

  baseline.forEach((step, i) => {
    for (const optionId of step.optionIds) {
      if (optionId === step.historicalId) continue;
      const cause = `${step.eventId}:${optionId}`;
      try {
        const run = runPath(content, phaseId, ambiguities, { step: i, optionId }, undefined, { check, cause });
        for (const s of run.steps) anyFired.add(s.eventId);
        // Events this path reaches but history does not: choose each of their other options as well.
        for (const then of offHistoryChoices(run.steps, baselineFired)) {
          const thenCause = `${cause}, then ${then.eventId}:${then.optionId}`;
          try {
            for (const s of runPath(content, phaseId, ambiguities, { step: i, optionId }, undefined, { check, cause: thenCause }, { ...then, branchesSeen: new Set() }).steps) anyFired.add(s.eventId);
          } catch (e) {
            errors.push(`Path with ${thenCause} failed: ${(e as Error).message}`);
          }
        }
      } catch (e) {
        errors.push(`Path with ${cause} failed: ${(e as Error).message}`);
      }
    }
  });

  // Outcome branches apply in worlds that already differ from history: choose each option that has branches
  // after every single deviation (and on history), so their effects and texts are checked too.
  const branchesSeen = new Set<string>();
  const withBranches = content.events.filter((e) => e.phase === phaseId).flatMap((e) => e.options.filter((o) => o.branches).map((o) => ({ event: e, option: o })));
  const firsts: ({ step: number; optionId: string; eventId: string } | undefined)[] = [undefined];
  baseline.forEach((step, i) => step.optionIds.forEach((optionId) => optionId !== step.historicalId && firsts.push({ step: i, optionId, eventId: step.eventId })));
  for (const { event, option } of withBranches) {
    for (const first of firsts) {
      const cause = first ? `${baseline[first.step]!.eventId}:${first.optionId}, then ${event.id}:${option.id}` : `${event.id}:${option.id}`;
      try {
        runPath(content, phaseId, ambiguities, first, undefined, { check, cause }, { eventId: event.id, optionId: option.id, branchesSeen });
      } catch (e) {
        errors.push(`Path with ${cause} failed: ${(e as Error).message}`);
      }
    }
  }
  let ends: { world: WorldState; choice?: string }[] = [];
  try {
    ends = previousPhaseEnds(content, phaseId);
  } catch (e) {
    errors.push(`Exploring phase ${phaseId - 1} for continued worlds failed: ${(e as Error).message}`);
  }
  for (const { event, option } of withBranches) {
    for (const end of ends) {
      const cause = `${end.choice ? `${end.choice} (an earlier phase)` : `history in phase ${phaseId - 1}`}, then ${event.id}:${option.id}`;
      try {
        runPath(content, phaseId, ambiguities, undefined, createWorld(content, phaseId, end.world), { check, cause }, { eventId: event.id, optionId: option.id, branchesSeen });
      } catch (e) {
        errors.push(`Path with ${cause} failed: ${(e as Error).message}`);
      }
    }
  }
  const unseenBranches = withBranches.flatMap(({ event, option }) =>
    (option.branches ?? []).flatMap((_, i) => (branchesSeen.has(`${event.id}:${option.id}:${i}`) ? [] : [{ eventId: event.id, message: `Branch ${i + 1} of option "${option.id}" never applies on any explored path` }])),
  );

  // Worlds continued from the phase before reach events (such as variants) that history alone does not.
  // Choices from every earlier phase are carried forward (see previousPhaseEnds); after the start, history.
  ends.forEach((end, i) => {
    try {
      const cause = end.choice ? `${end.choice} (an earlier phase)` : `history in phase ${phaseId - 1}`;
      const run = runPath(content, phaseId, ambiguities, undefined, createWorld(content, phaseId, end.world), { check, cause });
      for (const s of run.steps) anyFired.add(s.eventId);
      for (const then of offHistoryChoices(run.steps, baselineFired)) {
        const thenCause = `${cause}, then ${then.eventId}:${then.optionId}`;
        try {
          for (const s of runPath(content, phaseId, ambiguities, undefined, createWorld(content, phaseId, end.world), { check, cause: thenCause }, { ...then, branchesSeen: new Set() }).steps) anyFired.add(s.eventId);
        } catch (e) {
          errors.push(`Path with ${thenCause} failed: ${(e as Error).message}`);
        }
      }
    } catch (e) {
      errors.push(`Continuing from phase ${phaseId - 1} (world ${i + 1}) failed: ${(e as Error).message}`);
    }
  });

  const unseenNotes = content.events
    .filter((e) => e.phase === phaseId)
    .flatMap((e) => (e.inYourWorld ?? []).flatMap((_, i) => (check.notesSeen.has(`${e.id}:${i}`) ? [] : [{ eventId: e.id, message: `"In your world" note ${i + 1} never applies on any explored path` }])));
  return { baselineFired, anyFired, ambiguities: [...ambiguities], errors, premiseGaps: [...check.found.values()], unseenBranches, unseenNotes };
}
