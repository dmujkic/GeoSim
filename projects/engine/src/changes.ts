import type { Alignment, ContentBundle, CountryInfo, WarInfo, WorldState } from './types';
import { countryCapital, countryName, nameInText } from './content';
import { isState } from './living';
import { governmentKind } from './state';

export type ChangeKind = 'war' | 'peace' | 'side' | 'government' | 'bomb' | 'name' | 'trouble' | 'recovery';

/** Something that is different on the map after a while, in one sentence. */
export interface WorldChange {
  kind: ChangeKind;
  text: string;
  /** The country it is about; a war has a place instead. */
  country?: string;
  point?: [number, number];
}

/** From here down a country is close to falling apart. */
export const TROUBLE = 10;

const SIDE: Record<Alignment, string> = { west: 'the Western side', east: 'the Eastern side', nonaligned: 'no side' };
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function place(country: CountryInfo, world: WorldState): { point?: [number, number] } {
  const point = countryCapital(country, world)?.point;
  return point ? { point } : {};
}

/** The wars that are going on, one per name: a war may go on under other rules (the North and the South after America left Vietnam). */
function openWars(content: ContentBundle, world: WorldState): Map<string, WarInfo> {
  const open = new Set(world.wars.filter((w) => w.end === undefined).map((w) => w.id));
  return new Map((content.wars ?? []).filter((w) => (w.flag === undefined ? open.has(w.id) : world.flags.includes(w.flag))).map((w) => [w.name, w]));
}

/** What a player should see on the map between two moments: wars, sides, governments, the bomb, and countries close to collapse. */
export function worldChanges(content: ContentBundle, before: WorldState, after: WorldState): WorldChange[] {
  const changes: WorldChange[] = [];
  const [had, has] = [openWars(content, before), openWars(content, after)];
  for (const war of has.values()) if (!had.has(war.name)) changes.push({ kind: 'war', text: `${capitalized(war.name)} begins.`, point: war.point });
  for (const war of had.values()) if (!has.has(war.name)) changes.push({ kind: 'peace', text: `${capitalized(war.name)} ends.`, point: war.point });
  const about = (kind: ChangeKind, country: CountryInfo, text: string) => changes.push({ kind, text: capitalized(text), country: country.id, ...place(country, after) });
  for (const country of content.countries) {
    const [was, is] = [before.countries[country.id], after.countries[country.id]];
    if (!was || !is) continue;
    // A country that is now a part of another one has no side or government of its own any more.
    if (country.goneWith?.some((flag) => after.flags.includes(flag))) continue;
    const name = nameInText(country, after);
    if (countryName(country, before) !== countryName(country, after)) about('name', country, `${nameInText(country, before)} is now ${name}.`);
    // A colony that becomes a state changes more than its side.
    const [ruled, rules] = [governmentKind(was.government) !== 'none', governmentKind(is.government) !== 'none'];
    const freed = !ruled && rules;
    if (was.alignment !== is.alignment && !(freed && is.alignment === 'nonaligned')) about('side', country, is.alignment === 'nonaligned' ? `${name} leaves ${SIDE[was.alignment]}.` : `${name} joins ${SIDE[is.alignment]}.`);
    if (was.government !== is.government) {
      const what = freed ? 'has a government of its own' : ruled && !rules ? 'loses its own government' : 'has a new government';
      about('government', country, `${name} ${what}: ${is.government}.`);
    }
    if (was.nuclear !== is.nuclear) about('bomb', country, `${name} ${is.nuclear ? 'has' : 'gives up'} the atomic bomb.`);
    if (!isState(content, after, country.id)) continue;
    if (was.stability > TROUBLE && is.stability <= TROUBLE) about('trouble', country, `${name} is close to falling apart.`);
    if (was.stability <= TROUBLE && is.stability > TROUBLE) about('recovery', country, `${name} has steadied itself.`);
  }
  const order: ChangeKind[] = ['war', 'peace', 'name', 'side', 'government', 'bomb', 'trouble', 'recovery'];
  return changes.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

export interface MapSign {
  id: string;
  kind: 'war' | 'trouble';
  text: string;
  point: [number, number];
}

/** The signs that stand on the map as long as they are true: wars, and countries close to falling apart. */
export function mapSigns(content: ContentBundle, world: WorldState): MapSign[] {
  const wars = [...openWars(content, world).values()].map((w): MapSign => ({ id: w.id, kind: 'war', text: capitalized(w.name), point: w.point }));
  const trouble = content.countries.flatMap((country): MapSign[] => {
    const point = countryCapital(country, world)?.point;
    const state = world.countries[country.id];
    if (!point || !state || state.stability > TROUBLE || !isState(content, world, country.id)) return [];
    return [{ id: country.id, kind: 'trouble', text: `${capitalized(nameInText(country, world))} is close to falling apart`, point }];
  });
  return [...wars, ...trouble];
}
