import { createWorld, endPhase, findNextEvent, choose, historicalOption, eligibleAt, specificity, type ContentBundle, type WorldState } from '@geosim/engine';

export interface Exploration {
  baselineFired: Set<string>;
  anyFired: Set<string>;
  ambiguities: string[];
  errors: string[];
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
  deviation?: { step: number; optionId: string },
  start?: WorldState,
): { steps: Step[]; world: WorldState } {
  let w = start ?? createWorld(content, phaseId);
  const steps: Step[] = [];
  for (;;) {
    const next = findNextEvent(w, content);
    if (!next) break;
    checkAmbiguity(next.world, content, ambiguities);
    const historicalId = historicalOption(next.event).id;
    const optionId = deviation && deviation.step === steps.length ? deviation.optionId : historicalId;
    steps.push({ eventId: next.event.id, optionIds: next.event.options.map((o) => o.id), historicalId });
    w = choose(next.world, next.event, optionId);
  }
  return { steps, world: w };
}

/** End worlds of the phase before `phaseId`: its historical path and every single-choice deviation from it. */
function previousPhaseEnds(content: ContentBundle, phaseId: number): WorldState[] {
  const previous = content.phases.find((p) => p.id === phaseId - 1);
  if (!previous) return [];
  const ignore = new Set<string>();
  const base = runPath(content, previous.id, ignore);
  const ends = [base.world];
  base.steps.forEach((step, i) => {
    for (const optionId of step.optionIds) {
      if (optionId !== step.historicalId) ends.push(runPath(content, previous.id, ignore, { step: i, optionId }).world);
    }
  });
  return ends.map((w) => endPhase(w, content));
}

export function explorePhase(content: ContentBundle, phaseId: number): Exploration {
  const ambiguities = new Set<string>();
  const errors: string[] = [];
  const baselineFired = new Set<string>();
  const anyFired = new Set<string>();

  let baseline: Step[];
  try {
    baseline = runPath(content, phaseId, ambiguities).steps;
  } catch (e) {
    errors.push(`Historical baseline failed: ${(e as Error).message}`);
    return { baselineFired, anyFired, ambiguities: [...ambiguities], errors };
  }
  for (const s of baseline) {
    baselineFired.add(s.eventId);
    anyFired.add(s.eventId);
  }

  baseline.forEach((step, i) => {
    for (const optionId of step.optionIds) {
      if (optionId === step.historicalId) continue;
      try {
        for (const s of runPath(content, phaseId, ambiguities, { step: i, optionId }).steps) anyFired.add(s.eventId);
      } catch (e) {
        errors.push(`Path with ${step.eventId}:${optionId} failed: ${(e as Error).message}`);
      }
    }
  });

  // Worlds continued from the phase before reach events (such as variants) that history alone does not.
  // Only one phase back, and only history after the start: see follow-ups for deeper chains.
  let ends: WorldState[] = [];
  try {
    ends = previousPhaseEnds(content, phaseId);
  } catch (e) {
    errors.push(`Exploring phase ${phaseId - 1} for continued worlds failed: ${(e as Error).message}`);
  }
  ends.forEach((end, i) => {
    try {
      for (const s of runPath(content, phaseId, ambiguities, undefined, createWorld(content, phaseId, end)).steps) anyFired.add(s.eventId);
    } catch (e) {
      errors.push(`Continuing from phase ${phaseId - 1} (world ${i + 1}) failed: ${(e as Error).message}`);
    }
  });

  return { baselineFired, anyFired, ambiguities: [...ambiguities], errors };
}
