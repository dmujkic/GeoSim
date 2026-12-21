import { TestBed } from '@angular/core/testing';
import { createWorld } from '@geosim/engine';
import { zoomIdentity, type ZoomTransform } from 'd3-zoom';
import { testContent } from '../../testing/test-content';
import type { MapUnitFeature } from './map-data';
import { WorldMap } from './world-map';

const square = (gwcode: number, name: string, from: string, to: string, x: number): MapUnitFeature => ({
  type: 'Feature',
  properties: { gwcode, name, from, to },
  geometry: { type: 'Polygon', coordinates: [[[x, 0], [x + 10, 0], [x + 10, 10], [x, 10], [x, 0]]] },
});

const units = [
  square(2, 'United States of America', '1886-01', '1959-01', -100),
  square(365, 'Russia (Soviet Union)', '1945-08', '1991-08', 60),
  square(265, 'German Democratic Republic', '1949-10', '1990-10', 12),
  square(999, 'Elsewhere', '1886-01', '2019-12', 20),
];

async function render(marker: [number, number] | null = null) {
  const fixture = TestBed.createComponent(WorldMap);
  fixture.componentRef.setInput('units', units);
  fixture.componentRef.setInput('world', createWorld(testContent, 1));
  fixture.componentRef.setInput('mapUnits', testContent.mapUnits);
  fixture.componentRef.setInput('countries', testContent.countries);
  fixture.componentRef.setInput('marker', marker);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('WorldMap', () => {
  it('draws the units that exist on the world date, coloured by bloc', async () => {
    const { el } = await render();
    const paths = [...el.querySelectorAll('path.unit')];
    expect(paths.map((p) => p.getAttribute('class'))).toEqual(['unit bloc-west has-country', 'unit bloc-east has-country', 'unit bloc-none']);
    expect(paths.every((p) => (p.getAttribute('d') ?? '').startsWith('M'))).toBe(true);
    expect(paths.map((p) => p.querySelector('title')?.textContent)).toEqual([
      'United States of America',
      'Russia (Soviet Union)',
      'Elsewhere',
    ]);
  });

  it('reports clicks on units that belong to a game country', async () => {
    const { fixture, el } = await render();
    const picked: string[] = [];
    fixture.componentInstance.countrySelected.subscribe((id) => picked.push(id));
    const paths = [...el.querySelectorAll('path.unit')];
    expect(paths.map((p) => p.classList.contains('has-country'))).toEqual([true, true, false]);
    paths[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    paths[2]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toEqual(['SUN']);
  });

  it('marks the current crisis', async () => {
    expect((await render()).el.querySelector('circle.crisis-marker')).toBeNull();
    expect((await render([13.4, 52.5])).el.querySelector('circle.crisis-marker')).not.toBeNull();
  });

  it('shows the hovered unit', async () => {
    const { fixture, el } = await render();
    el.querySelector('path.unit')?.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();
    expect(el.querySelector('.hover-name')?.textContent?.trim()).toBe('United States of America');
  });

  it('has a legend for every bloc', async () => {
    const { el } = await render();
    expect(el.querySelector('.legend')?.textContent).toContain('West');
    expect(el.querySelector('.legend')?.textContent).toContain('East');
    expect(el.querySelector('.legend')?.textContent).toContain('Neutral / unaligned');
  });
  it('draws smaller markers for upcoming events', async () => {
    const { fixture, el } = await render([13.4, 52.5]);
    fixture.componentRef.setInput('upcoming', [[0, 10], [20, 40]]);
    await fixture.whenStable();
    const upcoming = [...el.querySelectorAll('circle.upcoming-marker')];
    expect(upcoming.length).toBe(2);
    expect(upcoming.map((c) => c.getAttribute('r'))).toEqual(['3.5', '3.5']);
    expect(el.querySelector('circle.crisis-marker')?.getAttribute('r')).toBe('6');
  });

  it('keeps markers the same size on screen when zoomed in', async () => {
    const { fixture, el } = await render([13.4, 52.5]);
    fixture.componentRef.setInput('upcoming', [[0, 10]]);
    (fixture.componentInstance as unknown as { onZoom(t: ZoomTransform): void }).onZoom(zoomIdentity.scale(4));
    await fixture.whenStable();
    expect(el.querySelector('svg > g')?.getAttribute('transform')).toBe('translate(0,0) scale(4)');
    expect(el.querySelector('circle.crisis-marker')?.getAttribute('r')).toBe('1.5');
    expect(el.querySelector('circle.upcoming-marker')?.getAttribute('r')).toBe('0.875');
  });

  it('computes each unit outline once, however often the world changes', async () => {
    const spy = vi.spyOn(WorldMap.prototype as unknown as { computePath(unit: MapUnitFeature): string }, 'computePath');
    const { fixture } = await render();
    expect(spy).toHaveBeenCalledTimes(3);
    fixture.componentRef.setInput('world', { ...createWorld(testContent, 1), world: { tension: 50, nuclearRisk: 20, decolonization: 10 } });
    await fixture.whenStable();
    expect(spy).toHaveBeenCalledTimes(3);
    spy.mockRestore();
  });
});
