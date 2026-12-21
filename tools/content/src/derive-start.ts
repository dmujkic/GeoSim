import { runBaseline, type ContentBundle, type PhaseDef } from '@geosim/engine';

/**
 * The historical starting world of `phaseId`, derived from where the historical baseline of the
 * phase before ends: values, flags, relations and wars still running. Countries that first appear in
 * `phaseId`, and the real changes between the phases, are then added by hand to the phase file.
 */
export function deriveStart(content: ContentBundle, phaseId: number): PhaseDef['historicalStart'] {
  const end = runBaseline(content, phaseId - 1);
  return {
    world: { ...end.world },
    flags: [...end.flags],
    relations: { ...end.relations },
    wars: end.wars.filter((w) => w.end === undefined).map((w) => ({ id: w.id, sides: w.sides, start: w.start, casualties: w.casualties })),
    countries: structuredClone(end.countries),
  };
}
