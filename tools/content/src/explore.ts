import { createWorld, findNextEvent, choose, historicalOption, eligibleAt, specificity, type ContentBundle, type WorldState } from '@geosim/engine';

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

/** Play one path. `deviation` swaps the option at one step; every other step takes the historical option. */
function runPath(content: ContentBundle, phaseId: number, ambiguities: Set<string>, deviation?: { step: number; optionId: string }) {
  let w = createWorld(content, phaseId);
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
  return steps;
}

export function explorePhase(content: ContentBundle, phaseId: number): Exploration {
  const ambiguities = new Set<string>();
  const errors: string[] = [];
  const baselineFired = new Set<string>();
  const anyFired = new Set<string>();

  let baseline: Step[];
  try {
    baseline = runPath(content, phaseId, ambiguities);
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
        for (const s of runPath(content, phaseId, ambiguities, { step: i, optionId })) anyFired.add(s.eventId);
      } catch (e) {
        errors.push(`Path with ${step.eventId}:${optionId} failed: ${(e as Error).message}`);
      }
    }
  });

  return { baselineFired, anyFired, ambiguities: [...ambiguities], errors };
}
