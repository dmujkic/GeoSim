import { findEvent, governmentName, type ContentBundle, type CountryState, type WorldState } from '@geosim/engine';

export interface CountryEventLine {
  date: string;
  title: string;
  choice: string;
}

export interface CountryDetails {
  id: string;
  name: string;
  /** Null for countries the world has no values for. */
  state: CountryState | null;
  /** What its government is called. */
  government: string;
  /** Decided events this country decided or that happened there, newest first (at most 5). */
  events: CountryEventLine[];
}

export function countryDetails(content: ContentBundle, world: WorldState, countryId: string): CountryDetails {
  const events: CountryEventLine[] = [];
  for (const entry of [...world.log].reverse()) {
    const event = findEvent(content, entry.eventId);
    if (!event || (event.decider !== countryId && event.location?.country !== countryId)) continue;
    events.push({ date: entry.date, title: event.title, choice: event.options.find((o) => o.id === entry.optionId)?.label ?? entry.optionId });
    if (events.length === 5) break;
  }
  return {
    id: countryId,
    name: content.countries.find((c) => c.id === countryId)?.name ?? countryId,
    state: world.countries[countryId] ?? null,
    government: governmentName(content, world.countries[countryId]?.government ?? ''),
    events,
  };
}
