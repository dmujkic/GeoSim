import { compareYM, type MapUnit } from '@geosim/engine';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { t } from '../i18n/language';

export interface UnitProperties {
  gwcode: number;
  name: string;
  from: string;
  to: string;
}

export type MapUnitFeature = Feature<Polygon | MultiPolygon, UnitProperties>;

/** Each phase has its own map file, named after the years it covers. */
export function mapUrlFor(phase: { start: string; end: string }): string {
  return `map/borders-${phase.start.slice(0, 4)}-${phase.end.slice(0, 4)}.topo.json`;
}

export async function loadBorders(url: string): Promise<MapUnitFeature[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(t().app.mapStatus(res.status));
  try {
    const topology = (await res.json()) as Topology<{ borders: GeometryCollection<UnitProperties> }>;
    const collection = feature(topology, topology.objects.borders) as FeatureCollection<Polygon | MultiPolygon, UnitProperties>;
    if (!Array.isArray(collection.features)) throw new Error('no features');
    return collection.features;
  } catch {
    throw new Error(t().app.mapDamaged);
  }
}

/**
 * The map's features for a month. A content map unit with `shapeAt` (in a world where it applies) draws its
 * unit with the borders of that month instead, even after the map data has ended the unit.
 */
export function unitsAt(units: MapUnitFeature[], date: string, mapUnits: MapUnit[] = [], flags: readonly string[] = []): MapUnitFeature[] {
  const live = (u: MapUnitFeature, month: string) => compareYM(u.properties.from, month) <= 0 && compareYM(month, u.properties.to) <= 0;
  const months = new Map<number, string>();
  for (const gwcode of new Set(units.map((u) => u.properties.gwcode))) months.set(gwcode, findMapUnit(gwcode, date, mapUnits, flags)?.shapeAt ?? date);
  return units.filter((u) => live(u, months.get(u.properties.gwcode)!));
}

function findMapUnit(gwcode: number, date: string, mapUnits: MapUnit[], flags: readonly string[]): MapUnit | undefined {
  return mapUnits.find(
    (u) =>
      u.gwcode === gwcode &&
      (u.from === undefined || compareYM(u.from, date) <= 0) &&
      (u.to === undefined || compareYM(date, u.to) <= 0) &&
      (u.ifFlag === undefined || flags.includes(u.ifFlag)),
  );
}

/** The game country a map unit belongs to at a date, in a world with these flags. */
export function countryForUnit(gwcode: number, date: string, mapUnits: MapUnit[], flags: readonly string[] = []): string | undefined {
  return findMapUnit(gwcode, date, mapUnits, flags)?.country;
}

/** The content's display name for a unit, when it overrides the map data's name. */
export function unitName(gwcode: number, date: string, mapUnits: MapUnit[], flags: readonly string[] = []): string | undefined {
  return findMapUnit(gwcode, date, mapUnits, flags)?.name;
}

export function unitLabel(unitName: string, countryName?: string): string {
  if (!countryName) return unitName;
  const a = unitName.toLowerCase();
  const b = countryName.toLowerCase();
  return a.includes(b) || b.includes(a) ? unitName : `${unitName} (${countryName})`;
}
