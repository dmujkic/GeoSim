import { TestBed } from '@angular/core/testing';
import { berlinEvent, occupationEvent, testContent } from '../testing/test-content';
import { App } from './app';

const topology = {
  type: 'Topology',
  arcs: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]],
  objects: {
    borders: {
      type: 'GeometryCollection',
      geometries: [{ type: 'Polygon', arcs: [[0]], properties: { gwcode: 260, name: 'German Federal Republic', from: '1945-05', to: '1949-09' } }],
    },
  },
};

function stubFetch(routes: Record<string, () => Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const route = Object.keys(routes).find((r) => url.includes(r));
      return route ? routes[route]!() : new Response('', { status: 404 });
    }),
  );
}

async function render() {
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('App', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('loads content and the map, then plays an event through to the result', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    expect(el.querySelector('.start-screen')).not.toBeNull();
    expect(el.querySelector('.credits')?.textContent).toContain('Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0');

    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.top-bar .date')?.textContent).toBe('September 1945');
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('The future of occupied Germany');
    expect(el.querySelectorAll('path.unit').length).toBe(1);
    expect(el.querySelector('circle.crisis-marker')).not.toBeNull();

    (el.querySelector('.option') as HTMLButtonElement).click();
    await fixture.whenStable();
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Confirm')) as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('app-result-panel')?.textContent).toContain('Rebuild Germany');
    expect(el.querySelector('.coming-up')?.textContent).toContain('Berlin is cut off');
  });

  it('makes the page behind a full-screen event inert', async () => {
    // Berlin without its requirement, so "Coming up" is shown during the first event.
    const content = { ...testContent, events: [occupationEvent, { ...berlinEvent, requires: undefined }] };
    stubFetch({ 'content/': () => new Response(JSON.stringify(content)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    const behind = () => [el.querySelector('app-top-bar'), el.querySelector('.map-area'), el.querySelector('.coming-up')];
    expect(behind().every((e) => e !== null && !e.hasAttribute('inert'))).toBe(true);

    (el.querySelector('app-event-window .link-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(behind().every((e) => e?.hasAttribute('inert'))).toBe(true);

    (el.querySelector('app-event-window .icon-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(behind().some((e) => e?.hasAttribute('inert'))).toBe(false);
  });

  it('does not let the player begin a phase without events', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify({ ...testContent, events: [] })), 'map/': () => new Response(JSON.stringify(topology)) });
    const { el } = await render();
    expect(el.querySelector('.start-screen')?.textContent).toContain('No events are ready for this phase yet. Check back soon.');
    expect((el.querySelector('.start-screen button.primary') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows a fatal message when the content cannot load', async () => {
    stubFetch({});
    const { el } = await render();
    expect(el.querySelector('.fatal')?.textContent).toContain('GeoSim could not start');
    expect(el.querySelector('.fatal')?.textContent).toContain('Could not load the game content (404)');
  });

  it('stays playable when the map cannot load, and can retry', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)) });
    const { fixture, el } = await render();
    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.banner')?.textContent).toContain('The map could not be loaded');
    expect(el.querySelector('app-event-window')).not.toBeNull();

    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    (el.querySelector('.banner button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.banner')).toBeNull();
    expect(el.querySelectorAll('path.unit').length).toBe(1);
  });

  it('opens settings over an inert page, applies them, and gives focus back on close', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.historical')).toBeNull();

    const settingsBtn = [...el.querySelectorAll('.top-bar nav button')].find((b) => b.textContent?.trim() === 'Settings') as HTMLButtonElement;
    settingsBtn.focus();
    settingsBtn.click();
    await fixture.whenStable();
    expect(el.querySelector('.app-body')?.hasAttribute('inert')).toBe(true);
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.closest('.app-body')).toBeNull();
    expect(document.activeElement?.tagName).toBe('H2');

    (dialog.querySelector('input[type="checkbox"]') as HTMLInputElement).click();
    await fixture.whenStable();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('.app-body')?.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(settingsBtn);
    expect(el.querySelector('.historical')?.textContent).toContain('Historical');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
  });
});
