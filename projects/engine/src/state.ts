import type { WorldState, CountryState, WorldValues } from './types';

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineError';
  }
}

export const COUNTRY_NUMERIC_KEYS = ['stability', 'economy', 'military', 'freedom', 'alignmentStrength'] as const;
export type NumericCountryKey = (typeof COUNTRY_NUMERIC_KEYS)[number];
const COUNTRY_OTHER_KEYS = ['alignment', 'government', 'nuclear', 'kind', 'code', 'atWar'] as const;
type CountryKey = NumericCountryKey | (typeof COUNTRY_OTHER_KEYS)[number];
export const WORLD_KEYS = ['tension', 'nuclearRisk', 'decolonization'] as const;
type WorldKey = (typeof WORLD_KEYS)[number] & keyof WorldValues;

const CODE = /^[A-Z]{3}$/;

export type ParsedPath =
  | { kind: 'world'; key: WorldKey }
  | { kind: 'country'; country: string; key: CountryKey }
  | { kind: 'relation'; key: string };

/** Locale-independent id order (UTF-16 code units), so sorting is identical on every machine. */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function relationKey(a: string, b: string): string {
  return [a, b].sort().join(':');
}

export function parsePath(path: string): ParsedPath {
  const dot = path.indexOf('.');
  if (dot > 0) {
    const head = path.slice(0, dot);
    const key = path.slice(dot + 1);
    if (head === 'world' && (WORLD_KEYS as readonly string[]).includes(key)) {
      return { kind: 'world', key: key as WorldKey };
    }
    if (head === 'relations') {
      const parts = key.split(':');
      if (parts.length === 2 && parts.every((p) => CODE.test(p)) && parts[0] !== parts[1]) {
        return { kind: 'relation', key: relationKey(parts[0] as string, parts[1] as string) };
      }
    }
    if (CODE.test(head) && ([...COUNTRY_NUMERIC_KEYS, ...COUNTRY_OTHER_KEYS] as readonly string[]).includes(key)) {
      return { kind: 'country', country: head, key: key as CountryKey };
    }
  }
  throw new EngineError(`Invalid value path "${path}"`);
}

export function isNumericPath(p: ParsedPath): boolean {
  return p.kind !== 'country' || (COUNTRY_NUMERIC_KEYS as readonly string[]).includes(p.key);
}

export type GovernmentKind = 'elected' | 'one_party' | 'army' | 'crown' | 'other' | 'none';

/** What sort of government a description stands for (`XXX.kind` in conditions); 'none' where others rule. */
export function governmentKind(government: string): GovernmentKind {
  if (/colony|mandate|occupied|occupation|part of|departments|associated state|Union republic|East Bengal|seeking independence|contested|divided between|civil war/.test(government)) return 'none';
  if (/military|junta|army|general/i.test(government)) return 'army';
  if (/communis|one-party|single party|Ba'ath|revolutionary|Gaddafi|authoritarian|emergency|Taliban/i.test(government)) return 'one_party';
  if (/monarchy|shah/i.test(government)) return 'crown';
  if (/democra|elected|parliament|civilian|coalition|dominion|shared government|three-party|seven republics|Russian Federation|Solidarity/i.test(government)) return 'elected';
  return 'other';
}

export function getValue(world: WorldState, path: string): number | string | boolean {
  const p = parsePath(path);
  switch (p.kind) {
    case 'world':
      return world.world[p.key];
    case 'relation':
      return world.relations[p.key] ?? 0;
    case 'country': {
      const c = world.countries[p.country];
      if (!c) throw new EngineError(`Unknown country "${p.country}"`);
      if (p.key === 'code') return p.country;
      if (p.key === 'atWar') return world.wars.some((w) => w.end === undefined && w.sides.flat().includes(p.country));
      return p.key === 'kind' ? governmentKind(c.government) : c[p.key];
    }
  }
}

export function hasFlag(world: WorldState, flag: string): boolean {
  return world.flags.includes(flag);
}

/** Deep copy of plain JSON data (world state and content), leaving out undefined properties as JSON does. */
export function clone<T>(v: T): T {
  if (typeof v !== 'object' || v === null) return v;
  if (Array.isArray(v)) return v.map(clone) as T;
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(v)) if (value !== undefined) copy[key] = clone(value);
  return copy as T;
}

/**
 * A copy of the world whose lists and tables can be changed without touching the original. The countries, log
 * entries and pending effects in them are still shared: replace one, never change it in place. (A deep copy per
 * effect made exploring the content several times slower.)
 */
export function fork(w: WorldState): WorldState {
  return {
    ...w,
    countries: { ...w.countries },
    world: { ...w.world },
    flags: [...w.flags],
    flagSources: { ...w.flagSources },
    relations: { ...w.relations },
    wars: w.wars.map((war) => ({ ...war })),
    pending: [...w.pending],
    log: [...w.log],
    firedEvents: [...w.firedEvents],
    firedSlots: [...w.firedSlots],
  };
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
