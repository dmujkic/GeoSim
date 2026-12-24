import type { MapUnit } from '@geosim/engine';
import { countryForUnit, loadBorders, mapUrlFor, unitLabel, unitName, unitsAt, type MapUnitFeature } from './map-data';

const square = (gwcode: number, name: string, from: string, to: string): MapUnitFeature => ({
  type: 'Feature',
  properties: { gwcode, name, from, to },
  geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] },
});

describe('unitsAt', () => {
  it('keeps units that exist in the given month', () => {
    const units = [square(750, 'British India', '1937-04', '1947-08'), square(750, 'India', '1947-09', '1949-01')];
    expect(unitsAt(units, '1947-08').map((u) => u.properties.name)).toEqual(['British India']);
    expect(unitsAt(units, '1947-09').map((u) => u.properties.name)).toEqual(['India']);
  });
  it('draws a unit with an earlier month\'s borders where a flagged map unit asks for it', () => {
    const units = [square(816, 'North', '1954-04', '1975-03'), square(816, 'United', '1975-04', '2019-12'), square(817, 'South', '1954-04', '1975-03')];
    const mapUnits: MapUnit[] = [
      { gwcode: 816, country: 'VNM', from: '1975-04', ifFlag: 'south_holds', shapeAt: '1975-03' },
      { gwcode: 816, country: 'VNM' },
      { gwcode: 817, country: 'RVN', from: '1975-04', ifFlag: 'south_holds', shapeAt: '1975-03' },
      { gwcode: 817, country: 'RVN' },
    ];
    expect(unitsAt(units, '1975-06', mapUnits).map((u) => u.properties.name)).toEqual(['United']);
    expect(unitsAt(units, '1975-06', mapUnits, ['south_holds']).map((u) => u.properties.name)).toEqual(['North', 'South']);
  });
});

describe('the borders of 1967', () => {
  const units = [square(666, 'before', '1948-06', '1967-06'), square(666, 'occupied', '1967-07', '1979-05'), square(666, 'after', '1979-06', '2019-12')];
  const mapUnits: MapUnit[] = [
    { gwcode: 666, country: 'ISR', to: '1967-06' },
    { gwcode: 666, country: 'ISR', from: '1967-07', to: '1979-05', ifFlag: 'occupied' },
    { gwcode: 666, country: 'ISR', from: '1979-06', ifFlag: 'peace' },
    { gwcode: 666, country: 'ISR', from: '1979-06', ifFlag: 'occupied', shapeAt: '1979-05' },
    { gwcode: 666, country: 'ISR', from: '1967-07', shapeAt: '1967-06' },
  ];
  const drawn = (date: string, flags: string[]) => unitsAt(units, date, mapUnits, flags).map((u) => u.properties.name);
  it('follow the player\'s world, not the calendar', () => {
    expect(drawn('1967-06', [])).toEqual(['before']);
    expect(drawn('1970-01', ['occupied'])).toEqual(['occupied']);
    expect(drawn('1970-01', [])).toEqual(['before']);
    expect(drawn('1985-01', ['occupied', 'peace'])).toEqual(['after']);
    expect(drawn('1985-01', ['occupied'])).toEqual(['occupied']);
    expect(drawn('2005-01', [])).toEqual(['before']);
  });
});

describe('countryForUnit', () => {
  const mapUnits: MapUnit[] = [
    { gwcode: 2, country: 'USA' },
    { gwcode: 750, country: 'GBR', to: '1947-08' },
  ];
  it('finds the country, respecting from/to', () => {
    expect(countryForUnit(2, '1948-06', mapUnits)).toBe('USA');
    expect(countryForUnit(750, '1947-08', mapUnits)).toBe('GBR');
    expect(countryForUnit(750, '1947-09', mapUnits)).toBeUndefined();
    expect(countryForUnit(999, '1947-09', mapUnits)).toBeUndefined();
  });
  it('uses an entry that depends on a flag only in worlds with that flag', () => {
    const units: MapUnit[] = [{ gwcode: 615, country: 'DZA', from: '1956-01', ifFlag: 'algeria_independent' }, { gwcode: 615, country: 'FRA' }];
    expect(countryForUnit(615, '1962-08', units)).toBe('FRA');
    expect(countryForUnit(615, '1962-08', units, ['algeria_independent'])).toBe('DZA');
    expect(countryForUnit(615, '1950-01', units, ['algeria_independent'])).toBe('FRA');
  });
  it('leaves a unit outside the game where a flagged entry has no country', () => {
    const units: MapUnit[] = [{ gwcode: 366, from: '1991-10', ifFlag: 'baltic_independent' }, { gwcode: 366, country: 'SUN', from: '1991-10' }];
    expect(countryForUnit(366, '1991-11', units)).toBe('SUN');
    expect(countryForUnit(366, '1991-11', units, ['baltic_independent'])).toBeUndefined();
  });
});

describe('unitName', () => {
  const mapUnits: MapUnit[] = [{ gwcode: 265, country: 'DDR', to: '1949-10', name: 'Soviet occupation zone' }, { gwcode: 2, country: 'USA' }];
  it('returns the display-name override while its entry applies', () => {
    expect(unitName(265, '1946-01', mapUnits)).toBe('Soviet occupation zone');
    expect(unitName(265, '1950-01', mapUnits)).toBeUndefined();
    expect(unitName(2, '1946-01', mapUnits)).toBeUndefined();
  });
});

describe('unitLabel', () => {
  it('adds the ruling country only when the names differ', () => {
    expect(unitLabel('Algeria', 'France')).toBe('Algeria (France)');
    expect(unitLabel('United States of America', 'United States')).toBe('United States of America');
    expect(unitLabel('Iceland')).toBe('Iceland');
  });
});

describe('mapUrlFor', () => {
  it('names the map file after the years of the phase', () => {
    expect(mapUrlFor({ start: '1950-01', end: '1955-12' })).toBe('map/borders-1950-1955.topo.json');
    expect(mapUrlFor({ start: '1945-09', end: '1949-12' })).toBe('map/borders-1945-1949.topo.json');
  });
});

describe('loadBorders', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('turns the TopoJSON "borders" object into features', async () => {
    const topology = {
      type: 'Topology',
      arcs: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]],
      objects: {
        borders: {
          type: 'GeometryCollection',
          geometries: [{ type: 'Polygon', arcs: [[0]], properties: { gwcode: 2, name: 'United States of America', from: '1886-01', to: '1959-01' } }],
        },
      },
    };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(topology))));
    const units = await loadBorders('map.json');
    expect(units).toHaveLength(1);
    expect(units[0]?.properties.name).toBe('United States of America');
    expect(units[0]?.geometry.type).toBe('Polygon');
  });

  it('reports a failed download', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    await expect(loadBorders('map.json')).rejects.toThrow('Could not load the map (404)');
  });
});

describe('loadBorders on damaged files', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reports a damaged map file instead of failing with a TypeError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"type":"Topology"}')));
    await expect(loadBorders('map.json')).rejects.toThrow('The map file is damaged');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not json')));
    await expect(loadBorders('map.json')).rejects.toThrow('The map file is damaged');
  });

  it('still reports HTTP failures with their status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    await expect(loadBorders('map.json')).rejects.toThrow('Could not load the map (503)');
  });
});
