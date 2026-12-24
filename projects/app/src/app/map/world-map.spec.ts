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

  it('as a locator shows only the area around the marker, still and without legend or clicks', async () => {
    const { fixture, el } = await render([13.4, 52.5]);
    const picked: string[] = [];
    fixture.componentInstance.countrySelected.subscribe((id) => picked.push(id));
    fixture.componentRef.setInput('locator', true);
    await fixture.whenStable();
    const [x, y, w, h] = el.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number, number];
    const marker = el.querySelector('circle.crisis-marker')!;
    expect([w, h]).toEqual([240, 125]);
    expect(Number(marker.getAttribute('cx'))).toBeCloseTo(x + w / 2, 0);
    expect(Number(marker.getAttribute('cy'))).toBeGreaterThan(y);
    expect(el.querySelector('svg')?.getAttribute('aria-label')).toBe('Where this happens');
    expect(el.querySelector('.legend')).toBeNull();
    expect(el.querySelector('pattern')).toBeNull();
    el.querySelector('path.unit')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toEqual([]);
    // Near the edge the area stays inside the map.
    fixture.componentRef.setInput('marker', [179, -80]);
    await fixture.whenStable();
    const edge = el.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number);
    expect(edge[0]! + 240).toBeLessThanOrEqual(960);
    expect(edge[1]! + 125).toBeLessThanOrEqual(500);
  });

  it('shows wars and countries in trouble, in the picture, in the legend and in words', async () => {
    const { fixture, el } = await render();
    expect(el.querySelectorAll('.sign').length).toBe(0);
    fixture.componentRef.setInput('signs', [
      { id: 'w', kind: 'war', text: 'The war in Korea', point: [127, 38] },
      { id: 'DEU', kind: 'trouble', text: 'Germany is close to falling apart', point: [127, 38] },
    ]);
    await fixture.whenStable();
    const signs = [...el.querySelectorAll('svg[role="img"] .sign')];
    expect(signs.map((g) => g.querySelector('title')?.textContent)).toEqual(['The war in Korea', 'Germany is close to falling apart']);
    expect(new Set(signs.map((g) => g.getAttribute('transform'))).size).toBe(2);
    expect(el.querySelector('.legend')?.textContent).toMatch(/War\s+Close to falling apart/);
    expect(el.querySelector('svg[role="img"]')?.getAttribute('aria-label')).toBe('World map. The war in Korea. Germany is close to falling apart');
  });

  it('outlines what has changed and fades from the old side to the new one', async () => {
    const { fixture, el } = await render();
    const world = createWorld(testContent, 1);
    fixture.componentRef.setInput('previous', { ...world, countries: { ...world.countries, USA: { ...world.countries['USA']!, alignment: 'nonaligned' } } });
    fixture.componentRef.setInput('changed', ['USA']);
    await fixture.whenStable();
    expect([...el.querySelectorAll('.unit.changed')].map((p) => p.querySelector('title')?.textContent)).toEqual(['United States of America']);
    expect([...el.querySelectorAll('.was')].map((p) => p.getAttribute('class'))).toEqual(['was bloc-nonaligned']);
  });

  it('moves to what it should show, and back again', async () => {
    const { fixture, el } = await render();
    const scale = () => Number(/scale\(([\d.]+)\)/.exec(el.querySelector('svg[role="img"] > g')?.getAttribute('transform') ?? '')?.[1] ?? 1);
    fixture.componentRef.setInput('show', [[15, 50]]);
    await vi.waitFor(() => { fixture.detectChanges(); expect(scale()).toBe(2.7); }, { timeout: 3000 });
    fixture.componentRef.setInput('show', []);
    await vi.waitFor(() => { fixture.detectChanges(); expect(scale()).toBe(1); }, { timeout: 3000 });
    // Places at both ends of the world: nothing to come closer to.
    fixture.componentRef.setInput('show', [[-100, 40], [140, 35]]);
    await fixture.whenStable();
    expect(scale()).toBe(1);
  });
});
