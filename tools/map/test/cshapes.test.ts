import { describe, it, expect } from 'vitest';
import type { Feature, MultiPolygon } from 'geojson';
import { firstMonth, lastMonth, toUnit, selectUnits, type CShapesProperties } from '../src/cshapes';

function props(name: string, gwcode: number, start: [number, number, number], end: [number, number, number]): CShapesProperties {
  return { cntry_name: name, gwcode, gwsyear: start[0], gwsmonth: start[1], gwsday: start[2], gweyear: end[0], gwemonth: end[1], gweday: end[2] };
}

const geometry: MultiPolygon = { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]] };
const feature = (p: CShapesProperties): Feature<MultiPolygon, CShapesProperties> => ({ type: 'Feature', geometry, properties: p });

describe('month rule', () => {
  it('starts in the month a unit exists on the 1st', () => {
    expect(firstMonth(1947, 8, 1)).toBe('1947-08');
    expect(firstMonth(1947, 8, 15)).toBe('1947-09');
    expect(firstMonth(1947, 12, 2)).toBe('1948-01');
  });
  it('ends in its last month', () => {
    expect(lastMonth(1947, 8)).toBe('1947-08');
  });
});

describe('toUnit', () => {
  it('converts dates to months and keeps code and name', () => {
    expect(toUnit(props('India', 750, [1947, 8, 15], [1949, 1, 4]))).toEqual({ gwcode: 750, name: 'India', from: '1947-09', to: '1949-01' });
  });
  it('drops units that never exist on the 1st of a month', () => {
    expect(toUnit(props('Brief', 1, [1946, 3, 5], [1946, 3, 20]))).toBeNull();
  });
});

describe('selectUnits', () => {
  it('keeps units overlapping the range, sorted by code then start', () => {
    const units = selectUnits(
      [
        feature(props('Later', 9, [1950, 1, 1], [1960, 1, 1])),
        feature(props('India', 750, [1947, 8, 15], [1949, 1, 4])),
        feature(props('British India', 750, [1937, 4, 1], [1947, 8, 14])),
        feature(props('Earlier', 8, [1930, 1, 1], [1945, 8, 31])),
        feature(props('USA', 2, [1886, 1, 1], [1959, 1, 2])),
      ],
      '1945-09',
      '1949-12',
    );
    expect(units.map((u) => `${u.properties.gwcode} ${u.properties.name} ${u.properties.from}..${u.properties.to}`)).toEqual([
      '2 USA 1886-01..1959-01',
      '750 British India 1937-04..1947-08',
      '750 India 1947-09..1949-01',
    ]);
    expect(units[0]?.geometry).toBe(geometry);
  });

  it('also keeps units live at a month a content map unit draws them with', () => {
    const units = selectUnits(
      [
        feature(props('South', 817, [1954, 5, 1], [1975, 4, 30])),
        feature(props('North', 816, [1954, 5, 1], [1975, 4, 30])),
        feature(props('Other', 818, [1954, 5, 1], [1975, 4, 30])),
      ],
      '1980-01',
      '1991-12',
      [{ gwcode: 817, month: '1975-03' }, { gwcode: 816, month: '1975-03' }],
    );
    expect(units.map((u) => u.properties.name)).toEqual(['North', 'South']);
  });
});
