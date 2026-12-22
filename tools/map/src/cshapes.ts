import type { Feature, Geometry } from 'geojson';
import { compareYM, fromIndex, toIndex, type YearMonth } from '@geosim/engine';

/** The CShapes 2.0 properties this tool uses. */
export interface CShapesProperties {
  cntry_name: string;
  gwcode: number;
  gwsyear: number;
  gwsmonth: number;
  gwsday: number;
  gweyear: number;
  gwemonth: number;
  gweday: number;
}

export interface UnitProperties {
  gwcode: number;
  name: string;
  from: YearMonth;
  to: YearMonth;
}

const ym = (year: number, month: number): YearMonth => `${year}-${String(month).padStart(2, '0')}`;

/** First month in which the unit exists on the 1st of the month. */
export function firstMonth(year: number, month: number, day: number): YearMonth {
  const i = toIndex(ym(year, month));
  return fromIndex(day === 1 ? i : i + 1);
}

/** Last month in which the unit exists on the 1st of the month (an end date is always on or after the 1st). */
export function lastMonth(year: number, month: number): YearMonth {
  return ym(year, month);
}

export function toUnit(p: CShapesProperties): UnitProperties | null {
  const from = firstMonth(p.gwsyear, p.gwsmonth, p.gwsday);
  const to = lastMonth(p.gweyear, p.gwemonth);
  return compareYM(from, to) <= 0 ? { gwcode: p.gwcode, name: p.cntry_name, from, to } : null;
}

/** A unit drawn with the borders of an earlier month (a content map unit's `shapeAt`). */
export interface ShapeAt {
  gwcode: number;
  month: YearMonth;
}

/**
 * The units overlapping `from`..`to`, plus those live at each `shapes` month, so that a state that outlives the
 * date the map data ends it in the player's world can still be drawn.
 */
export function selectUnits<G extends Geometry>(
  features: Feature<G, CShapesProperties>[],
  from: YearMonth,
  to: YearMonth,
  shapes: ShapeAt[] = [],
): Feature<G, UnitProperties>[] {
  const out: Feature<G, UnitProperties>[] = [];
  for (const f of features) {
    const unit = toUnit(f.properties);
    const live = (a: YearMonth, b: YearMonth) => unit !== null && compareYM(unit.from, b) <= 0 && compareYM(a, unit.to) <= 0;
    if (unit && (live(from, to) || shapes.some((s) => s.gwcode === unit.gwcode && live(s.month, s.month)))) {
      out.push({ type: 'Feature', geometry: f.geometry, properties: unit });
    }
  }
  return out.sort((a, b) => a.properties.gwcode - b.properties.gwcode || compareYM(a.properties.from, b.properties.from));
}
