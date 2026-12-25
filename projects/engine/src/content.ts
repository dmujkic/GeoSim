import type { CountryInfo, NameForms, WorldState, ContentBundle, EventDef, PhaseDef } from './types';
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

/** The country's name as it stands within a sentence: "the Soviet Union", but "France". */
export function nameInText(country: CountryInfo, world: Pick<WorldState, 'flags'>): string {
  const name = countryName(country, world);
  return /^(Czech Rep|Union of|United|Soviet Union|Netherlands|Philippines|Democratic Rep)/.test(name) ? `the ${name}` : name;
}

/** The country's name in one of the cases of a language that has them; as it stands where there are none. */
export function nameInCase(country: CountryInfo, world: Pick<WorldState, 'flags'>, form: keyof NameForms): string {
  const renamed = country.renamed?.find((r) => world.flags.includes(r.ifFlag));
  return (renamed ? renamed.forms : country.forms)?.[form] ?? nameInText(country, world);
}

/** What the world calls a government, in the language of the content. */
export function governmentName(content: Pick<ContentBundle, 'governments'>, government: string): string {
  return content.governments?.[government] ?? government;
}

/** A country's seat of government in this world: a united Germany is governed from Berlin. */
export function countryCapital(country: CountryInfo, world: Pick<WorldState, 'flags'>): CountryInfo['capital'] {
  return country.renamed?.find((r) => world.flags.includes(r.ifFlag))?.capital ?? country.capital;
}
