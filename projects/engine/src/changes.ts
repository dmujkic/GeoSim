import type { Alignment, ContentBundle, CountryInfo, Language, WarInfo, WorldState } from './types';
import { countryCapital, countryName, governmentName, nameInText } from './content';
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

/** The sentences, per language. Croatian puts the country first and says the rest without a verb that would have to agree with it. */
interface Sentences {
  begins(war: string): string;
  ends(war: string): string;
  renamed(was: string, is: string): string;
  leaves(name: string, side: Alignment): string;
  joins(name: string, side: Alignment): string;
  government(name: string, how: 'freed' | 'ruled' | 'new', government: string): string;
  bomb(name: string, has: boolean): string;
  trouble(name: string): string;
  recovered(name: string): string;
}

const SAY: Record<Language, Sentences> = {
  en: {
    begins: (war) => `${war} begins.`,
    ends: (war) => `${war} ends.`,
    renamed: (was, is) => `${was} is now ${is}.`,
    leaves: (name, side) => `${name} leaves ${SIDE[side]}.`,
    joins: (name, side) => `${name} joins ${SIDE[side]}.`,
    government: (name, how, government) => `${name} ${{ freed: 'has a government of its own', ruled: 'loses its own government', new: 'has a new government' }[how]}: ${government}.`,
    bomb: (name, has) => `${name} ${has ? 'has' : 'gives up'} the atomic bomb.`,
    trouble: (name) => `${name} is close to falling apart`,
    recovered: (name) => `${name} has steadied itself.`,
  },
  hr: {
    begins: (war) => `počinje ${war}.`,
    ends: (war) => `završava ${war}.`,
    renamed: (was, is) => `${was}: novo je ime ${is}.`,
    leaves: (name, side) => `${name}: izlazak iz ${side === 'west' ? 'zapadnog' : 'istočnog'} tabora.`,
    joins: (name, side) => `${name}: prelazak u ${side === 'west' ? 'zapadni' : 'istočni'} tabor.`,
    government: (name, how, government) => `${name}: ${{ freed: 'vlastita vlast', ruled: 'gubitak vlastite vlasti', new: 'nova vlast' }[how]} (${government}).`,
    bomb: (name, has) => `${name}: ${has ? 'zemlja sada ima atomsku bombu' : 'odricanje od atomske bombe'}.`,
    trouble: (name) => `${name}: zemlja je pred raspadom`,
    recovered: (name) => `${name}: prilike su se smirile.`,
  },
};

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
  const say = SAY[content.language ?? 'en'];
  const [had, has] = [openWars(content, before), openWars(content, after)];
  for (const war of has.values()) if (!had.has(war.name)) changes.push({ kind: 'war', text: capitalized(say.begins(war.name)), point: war.point });
  for (const war of had.values()) if (!has.has(war.name)) changes.push({ kind: 'peace', text: capitalized(say.ends(war.name)), point: war.point });
  const about = (kind: ChangeKind, country: CountryInfo, text: string) => changes.push({ kind, text: capitalized(text), country: country.id, ...place(country, after) });
  for (const country of content.countries) {
    const [was, is] = [before.countries[country.id], after.countries[country.id]];
    if (!was || !is) continue;
    // A country that is now a part of another one has no side or government of its own any more.
    if (country.goneWith?.some((flag) => after.flags.includes(flag))) continue;
    const name = nameInText(country, after);
    if (countryName(country, before) !== countryName(country, after)) about('name', country, say.renamed(nameInText(country, before), name));
    // A colony that becomes a state changes more than its side.
    const [ruled, rules] = [governmentKind(was.government) !== 'none', governmentKind(is.government) !== 'none'];
    const freed = !ruled && rules;
    if (was.alignment !== is.alignment && !(freed && is.alignment === 'nonaligned')) about('side', country, is.alignment === 'nonaligned' ? say.leaves(name, was.alignment) : say.joins(name, is.alignment));
    if (was.government !== is.government) {
      about('government', country, say.government(name, freed ? 'freed' : ruled && !rules ? 'ruled' : 'new', governmentName(content, is.government)));
    }
    if (was.nuclear !== is.nuclear) about('bomb', country, say.bomb(name, is.nuclear));
    if (!isState(content, after, country.id)) continue;
    if (was.stability > TROUBLE && is.stability <= TROUBLE) about('trouble', country, `${say.trouble(name)}.`);
    if (was.stability <= TROUBLE && is.stability > TROUBLE) about('recovery', country, say.recovered(name));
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
    return [{ id: country.id, kind: 'trouble', text: capitalized(SAY[content.language ?? 'en'].trouble(nameInText(country, world))), point }];
  });
  return [...wars, ...trouble];
}
