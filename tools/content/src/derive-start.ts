import { createWorld, endPhase, runBaseline, type ContentBundle, type PhaseDef } from '@geosim/engine';

/**
 * The historical starting world of `phaseId`: the end of the historical baseline of the phase before,
 * continued into `phaseId` exactly as a player's world is (new countries, populations and the phase's
 * `transition` come from the phase file). Writing this into the phase file keeps "start from history" and
 * "continue a world that followed history" the same.
 */
export function deriveStart(content: ContentBundle, phaseId: number): PhaseDef['historicalStart'] {
  const continued = createWorld(content, phaseId, endPhase(runBaseline(content, phaseId - 1), content));
  return {
    world: { ...continued.world },
    flags: [...continued.flags],
    relations: { ...continued.relations },
    wars: continued.wars.filter((w) => w.end === undefined).map((w) => ({ id: w.id, sides: w.sides, start: w.start, casualties: w.casualties })),
    countries: structuredClone(continued.countries),
  };
}
