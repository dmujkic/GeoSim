import type { Effect, LaterEffect, WorldState } from './types';
import { parsePath, isNumericPath, fork, clamp, EngineError, type NumericCountryKey } from './state';
import { addMonths, compareYM, parseDuration, type YearMonth } from './time';

export interface EffectSource {
  eventId: string;
  optionId: string;
}

export function applyEffect(world: WorldState, effect: Effect, source: EffectSource): WorldState {
  // Worlds are never changed in place, so only the parts that this effect touches are copied; the rest is shared.
  const w: WorldState = { ...world, world: { ...world.world }, countries: { ...world.countries } };
  if (effect.effects) w.relations = { ...world.relations };
  if (effect.setFlags || effect.clearFlags) {
    w.flags = [...world.flags];
    w.flagSources = { ...world.flagSources };
  }
  if (effect.startWar || effect.addCasualties || effect.endWar) w.wars = world.wars.map((war) => ({ ...war }));

  for (const [path, delta] of Object.entries(effect.effects ?? {})) {
    const p = parsePath(path);
    if (!isNumericPath(p)) throw new EngineError(`"${path}" is not a numeric value`);
    if (p.kind === 'world') {
      w.world[p.key] = clamp(w.world[p.key] + delta, 0, 100);
    } else if (p.kind === 'relation') {
      w.relations[p.key] = clamp((w.relations[p.key] ?? 0) + delta, -100, 100);
    } else {
      const c = w.countries[p.country];
      if (!c) throw new EngineError(`Unknown country "${p.country}"`);
      const key = p.key as NumericCountryKey;
      w.countries[p.country] = { ...c, [key]: clamp(c[key] + delta, 0, 100) };
    }
  }

  for (const flag of effect.setFlags ?? []) {
    if (!w.flags.includes(flag)) {
      w.flags.push(flag);
      w.flags.sort();
      w.flagSources[flag] = { ...source, setAt: w.date };
    }
  }

  for (const flag of effect.clearFlags ?? []) {
    w.flags = w.flags.filter((f) => f !== flag);
    delete w.flagSources[flag];
  }

  for (const [id, patch] of Object.entries(effect.setCountry ?? {})) {
    const c = w.countries[id];
    if (!c) throw new EngineError(`Unknown country "${id}"`);
    w.countries[id] = { ...c, ...patch };
  }

  if (effect.startWar) {
    const { id, sides, casualties } = effect.startWar;
    if (w.wars.some((war) => war.id === id)) throw new EngineError(`War "${id}" already exists`);
    w.wars.push({ id, sides: [[...sides[0]], [...sides[1]]], start: w.date, casualties: casualties ?? 0 });
  }

  for (const [id, amount] of Object.entries(effect.addCasualties ?? {})) {
    const war = w.wars.find((x) => x.id === id);
    if (!war) throw new EngineError(`Unknown war "${id}"`);
    war.casualties += amount;
  }

  if (effect.endWar) {
    const war = w.wars.find((x) => x.id === effect.endWar);
    if (!war) throw new EngineError(`Unknown war "${effect.endWar}"`);
    war.end = w.date;
  }

  return w;
}

export function scheduleLater(world: WorldState, later: LaterEffect[], source: EffectSource): WorldState {
  if (later.length === 0) return world;
  const w = fork(world);
  for (const item of later) {
    const { in: delay, ...effect } = item;
    w.pending.push({ due: addMonths(w.date, parseDuration(delay)), effect, ...source });
  }
  return w;
}

/** Apply every pending effect due on or before `upTo`, in date order, then move the clock to `upTo`. */
export function applyDue(world: WorldState, upTo: YearMonth): WorldState {
  const due = world.pending.filter((p) => compareYM(p.due, upTo) <= 0).sort((a, b) => compareYM(a.due, b.due));
  // Nothing due (the common case, called once a month by the scheduler): only the clock moves. Worlds are
  // never changed in place (every change starts from a copy), so the new world can share the rest.
  if (due.length === 0) return compareYM(upTo, world.date) > 0 ? { ...world, date: upTo } : world;
  let w = fork(world);
  w.pending = w.pending.filter((p) => compareYM(p.due, upTo) > 0);
  for (const p of due) {
    if (compareYM(p.due, w.date) > 0) w.date = p.due;
    w = applyEffect(w, p.effect, { eventId: p.eventId, optionId: p.optionId });
  }
  if (compareYM(upTo, w.date) > 0) w.date = upTo;
  return w;
}
