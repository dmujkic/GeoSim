import type { ContentBundle, Effect, EventDef, OptionDef, WorldState } from './types';
import { historyAt } from './living';
import { choose, optionAvailable, outcomeBranch, textHash, type Step } from './game';
import { clamp, parsePath } from './state';

/**
 * How countries decide that the player does not play. They do what they did in history as long as the reasons for it are still
 * there. The rule knows no good and no bad countries and no wanted outcome: it asks only what a decision means for the country
 * itself, here and at the same moment of history, and takes another one if that has become clearly more attractive. The same
 * world always gives the same answer. Whoever plays one country and follows history gets history.
 */

/** By how much another option must have gained on history's before a country turns to it. */
const RELUCTANCE = 3;
/** How much a country that has moved far from its history can be of another mind, for reasons that no number shows. */
const OTHER_MINDS = 14;
/** The same for a decision that history never had. */
const OPEN_MIND = 10;

type Values = 'stability' | 'economy' | 'military';
const need = (value: number) => clamp(1 + (50 - value) / 50, 0.5, 2);

/** What an option means for the country that decides, in this world. `warCost` is what a war costs even against an equal. */
export function appeal(world: WorldState, country: string, option: OptionDef, warCost = 6): number {
  const own = world.countries[country];
  if (!own) return 0;
  const branch = outcomeBranch(world, option);
  const parts: [Effect, number][] = [[option, 1], ...(option.later ?? []).map((l): [Effect, number] => [l, 0.7])];
  if (branch !== undefined) {
    const b = option.branches![branch]!;
    parts.push([b, 1], ...(b.later ?? []).map((l): [Effect, number] => [l, 0.7]));
  }
  let sum = 0;
  for (const [effect, weight] of parts) {
    for (const [path, change] of Object.entries(effect.effects ?? {})) {
      const p = parsePath(path);
      if (p.kind === 'relation') {
        const pair = p.key.split(':');
        if (!pair.includes(country)) continue;
        // Losing a friend hurts; that an enemy is angry costs nothing more.
        sum += weight * change * 0.25 * (1 + (world.relations[p.key] ?? 0) / 100);
      } else if (path.startsWith(`${country}.`)) {
        const key = path.slice(country.length + 1) as Values;
        if (key === 'stability' || key === 'economy') sum += weight * change * need(own[key]);
        else if (key === 'military') sum += weight * change * 0.5 * (1 + world.world.tension / 100);
      }
    }
    const war = effect.startWar;
    const side = war?.sides.find((s) => s.includes(country));
    if (war && side) {
      const strength = (codes: string[]) => Math.max(0, ...codes.map((c) => world.countries[c]?.military ?? 0));
      const enemies = war.sides.flat().filter((c) => !side.includes(c));
      sum += weight * (-warCost + (strength(side) - strength(enemies)) / 10);
    }
  }
  return sum;
}

/** How far a country's situation is from history's at the same date: 0 as in history, 1 beyond recognition. */
export function situationDrift(world: WorldState, history: WorldState, country: string): number {
  const [own, then] = [world.countries[country], history.countries[country]];
  if (!own || !then) return 1;
  const values = (['stability', 'economy', 'military', 'freedom'] as const).reduce((sum, k) => sum + Math.abs(own[k] - then[k]), 0) / 60;
  const keys = [...new Set([...Object.keys(world.relations), ...Object.keys(history.relations)])].filter((k) => k.split(':').includes(country));
  const relations = keys.reduce((sum, k) => sum + Math.abs((world.relations[k] ?? 0) - (history.relations[k] ?? 0)), 0) / 120;
  const side = own.alignment === then.alignment ? 0 : 0.4;
  const tension = Math.abs(world.world.tension - history.world.tension) / 80;
  // In a world that has gone another way altogether, nobody can count on what they knew.
  const [here, there] = [new Set(world.flags), new Set(history.flags)];
  const facts = world.flags.filter((f) => !there.has(f)).length + history.flags.filter((f) => !here.has(f)).length;
  return clamp(values + relations + side + tension + Math.min(0.35, facts / 30), 0, 1);
}

/** What the country does. `undefined` only if nothing is open. */
export function othersOption(content: ContentBundle, world: WorldState, event: EventDef): OptionDef | undefined {
  const open = event.options.filter((o) => optionAvailable(world, o));
  if (open.length < 2) return open[0];
  const country = event.decider ?? '';
  // What has happened so far decides about the rest, so that two worlds differ, and one world is always the same.
  const past = world.log.map((e) => e.optionId).join();
  const mind = (o: OptionDef) => textHash(`${event.id}/${o.id}/${past}`) / 0xffffffff;
  const best = (score: (o: OptionDef) => number) => open.map((o) => ({ o, s: score(o) })).reduce((a, b) => (b.s > a.s ? b : a));
  const historical = open.find((o) => o.historical);
  const history = historyAt(content, world.phase, world.date)?.before;
  if (!historical || !history) {
    // Nothing shows what the country would prefer, so its interest only tips the scales: a costly option stays possible.
    const interest = (o: OptionDef) => {
      const a = appeal(world, country, o, 0);
      return a / (10 + Math.abs(a));
    };
    return best((o) => interest(o) + OPEN_MIND * mind(o)).o;
  }
  const drift = situationDrift(world, history, country);
  const gain = (o: OptionDef) => appeal(world, country, o) - appeal(history, country, o) + OTHER_MINDS * drift * mind(o);
  const [first, asInHistory] = [best((o) => gain(o)), gain(historical)];
  return first.s - asInHistory > RELUCTANCE ? first.o : historical;
}

/** Whether the player does not decide this event because it is another country's. */
export function isOthers(event: EventDef, role: string | undefined): boolean {
  return role !== undefined && event.decider !== undefined && event.decider !== role;
}

/** Another country decides. */
export function othersDecide(content: ContentBundle, world: WorldState, event: EventDef): Step | undefined {
  const option = othersOption(content, world, event);
  return option && { before: world, event, optionId: option.id, after: choose(world, event, option.id) };
}

