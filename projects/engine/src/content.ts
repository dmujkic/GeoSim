import type { CountryInfo, WorldState, ContentBundle, EventDef, PhaseDef } from './types';
import { EngineError } from './state';

export function getPhase(content: ContentBundle, id: number): PhaseDef {
  const phase = content.phases.find((p) => p.id === id);
  if (!phase) throw new EngineError(`Unknown phase ${id}`);
  return phase;
}

export function getEvent(content: ContentBundle, id: string): EventDef {
  const event = content.events.find((e) => e.id === id);
  if (!event) throw new EngineError(`Unknown event "${id}"`);
  return event;
}

/** What the country is called in this world. */
export function countryName(country: CountryInfo, world: Pick<WorldState, 'flags'>): string {
  return country.renamed?.find((r) => world.flags.includes(r.ifFlag))?.name ?? country.name;
}

/** A country's seat of government in this world: a united Germany is governed from Berlin. */
export function countryCapital(country: CountryInfo, world: Pick<WorldState, 'flags'>): CountryInfo['capital'] {
  return country.renamed?.find((r) => world.flags.includes(r.ifFlag))?.capital ?? country.capital;
}
