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

export function selectUnits<G extends Geometry>(
  features: Feature<G, CShapesProperties>[],
  from: YearMonth,
  to: YearMonth,
): Feature<G, UnitProperties>[] {
  const out: Feature<G, UnitProperties>[] = [];
  for (const f of features) {
    const unit = toUnit(f.properties);
    if (unit && compareYM(unit.from, to) <= 0 && compareYM(from, unit.to) <= 0) {
      out.push({ type: 'Feature', geometry: f.geometry, properties: unit });
    }
  }
  return out.sort((a, b) => a.properties.gwcode - b.properties.gwcode || compareYM(a.properties.from, b.properties.from));
}
