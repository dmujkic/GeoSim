import { TestBed } from '@angular/core/testing';
import { berlinEvent, occupationEvent, testContent } from '../testing/test-content';
import { App } from './app';
import { FileDownloader } from './shared/file-downloader';
import { SaveService } from './saves/save.service';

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

const byText = (root: ParentNode, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;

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

    (el.querySelector('app-event-window .read-more') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(behind().every((e) => e?.hasAttribute('inert'))).toBe(true);

    (el.querySelector('app-event-window .icon-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(behind().some((e) => e?.hasAttribute('inert'))).toBe(false);
  });

  it('opens the encyclopedia from an event link and from the menu', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    const link = byText(el.querySelector('.codex-links')!, 'Harry S. Truman');
    link.focus();
    link.click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] .codex-entry h3')?.textContent).toBe('Harry S. Truman');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(document.activeElement).toBe(link);

    byText(el.querySelector('.top-bar nav')!, 'Encyclopedia').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Encyclopedia');
    expect(el.querySelectorAll('[role="dialog"] .codex-list button').length).toBe(2);
  });

  it('opens the encyclopedia entry named in the address, then clears it', async () => {
    history.replaceState(null, '', '#codex-harry_truman');
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] .codex-entry h3')?.textContent).toBe('Harry S. Truman');
    expect(location.hash).toBe('');
  });

  it('shows the About page from the start screen and the menu', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'About our research').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('About');
    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('content version test-1');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    byText(el.querySelector('.top-bar nav')!, 'About').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('About');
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

  it('loads the map file of the phase being played', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
    expect(urls.filter((u) => u.startsWith('map/'))).toEqual(['map/borders-1945-1946.topo.json']);
  });

  it('still shows the map after leaving while it was loading', async () => {
    let release!: () => void;
    const firstMap = new Promise<void>((resolve) => (release = resolve));
    let mapRequests = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('content/')) return new Response(JSON.stringify(testContent));
        if (url.includes('map/') && ++mapRequests === 1) await firstMap;
        return url.includes('map/') ? new Response(JSON.stringify(topology)) : new Response('', { status: 404 });
      }),
    );
    const { fixture, el } = await render();
    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    const tick = async () => {
      await new Promise((r) => setTimeout(r, 0));
      fixture.detectChanges();
    };
    await tick();
    byText(el.querySelector('.top-bar nav')!, 'Start screen').click(); // leave while the map is still loading
    await tick();
    release();
    await fixture.whenStable();
    (el.querySelector('button[aria-label="Resume Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelectorAll('path.unit').length).toBe(1);
    expect(el.querySelector('.banner')).toBeNull();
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

  it('saves as the player goes and resumes from the start screen', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    (el.querySelector('.option') as HTMLButtonElement).click();
    await fixture.whenStable();
    byText(el, 'Confirm').click();
    await fixture.whenStable();

    byText(el.querySelector('.top-bar nav')!, 'Start screen').click();
    await fixture.whenStable();
    expect(el.querySelector('.save-state')?.textContent?.trim()).toBe('September 1945 · 1 decision');
    (el.querySelector('button[aria-label="Resume Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('Berlin is cut off');
  });

  it('asks how to recover a save that no longer fits the content', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const saves = TestBed.inject(SaveService);
    await saves.persist({ ...saves.create(1, 'historical', 'old'), choices: [{ eventId: 'occupation_policy', optionId: 'gone' }] });
    const { fixture, el } = await render();
    expect(el.querySelector('.save-state')?.textContent).toContain('This save no longer matches the game content');

    (el.querySelector('button[aria-label="Resume Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('This save was made with content version old, and the game now uses test-1. 0 of 1 decisions still fit.');
    expect(dialog.textContent).toContain('Replay from the last valid point, or start fresh?');
    expect(el.querySelector('.app-body')?.hasAttribute('inert')).toBe(true);

    byText(dialog, 'Start fresh').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('The future of occupied Germany');
    expect(saves.saves()[0]?.choices).toEqual([]);
  });

  it('exports a timeline, and explains a file it cannot import', async () => {
    const downloads: [string, string][] = [];
    TestBed.configureTestingModule({ providers: [{ provide: FileDownloader, useValue: { save: (name: string, text: string) => downloads.push([name, text]) } }] });
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const saves = TestBed.inject(SaveService);
    await saves.persist(saves.create(1, 'historical', 'test-1'));
    const { fixture, el } = await render();

    (el.querySelector('button[aria-label="Export Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(downloads.length).toBe(1);
    expect(downloads[0]![0]).toMatch(/^geosim-phase1-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(downloads[0]![1]).kind).toBe('geosim-timeline');

    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['not json'], 'bad.json')] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(el.querySelector('[role="dialog"]')).not.toBeNull());
    await fixture.whenStable();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('This file could not be imported');
    expect(dialog.textContent).toContain('This file is not valid JSON');
  });

  it('continues into the next phase from the report, and exports from it', async () => {
    const downloads: string[] = [];
    TestBed.configureTestingModule({ providers: [{ provide: FileDownloader, useValue: { save: (name: string) => downloads.push(name) } }] });
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    for (const option of ['Deindustrialize Germany']) {
      ([...el.querySelectorAll('.option')].find((b) => b.textContent?.includes(option)) as HTMLButtonElement).click();
      await fixture.whenStable();
      byText(el, 'Confirm').click();
      await fixture.whenStable();
      byText(el, 'Continue').click();
      await fixture.whenStable();
    }
    expect(el.querySelector('#report-title')?.textContent).toContain('The postwar settlement');
    byText(el, 'Export my timeline').click();
    expect(downloads.length).toBe(1);

    byText(el, 'Continue to The hot edges with my world').click();
    await fixture.whenStable();
    expect(el.querySelector('.top-bar .phase')?.textContent).toContain('The hot edges');
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('Aid for Europe');
  });

  it('reaches the country panel from the country list, with the keyboard route', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    const menuBtn = byText(el.querySelector('.top-bar nav')!, 'Countries');
    menuBtn.focus();
    menuBtn.click();
    await fixture.whenStable();
    byText(el.querySelector('[role="dialog"]')!, 'Germany').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Germany');
    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('Bloc');
    byText(el.querySelector('[role="dialog"]')!, 'All countries').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Countries');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(document.activeElement).toBe(menuBtn);
  });

  it('opens the country panel when a map unit is clicked', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    el.querySelector('path.unit')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Germany');
  });

  const routes = { 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) };
  const chooseFile = (el: HTMLElement, text: string) => {
    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File([text], 'timeline.json')], configurable: true });
    input.dispatchEvent(new Event('change'));
  };

  it('asks before an import replaces a save with other decisions, and can keep both', async () => {
    stubFetch(routes);
    const saves = TestBed.inject(SaveService);
    const save = { ...saves.create(1, 'historical', 'test-1'), choices: [{ eventId: 'occupation_policy', optionId: 'rebuild' }] };
    await saves.persist(save);
    const { text } = saves.exportTimeline(save.saveId);
    const mine = [{ eventId: 'occupation_policy', optionId: 'deindustrialize' }];
    await saves.persist({ ...save, choices: mine });

    const { fixture, el } = await render();
    chooseFile(el, text);
    await vi.waitFor(() => expect(el.querySelector('[role="dialog"]')?.textContent).toContain('You already have this timeline'));
    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('Your own save of phase 1 holds other decisions than the file.');
    byText(el, 'Cancel').click();
    await fixture.whenStable();
    expect(saves.saves().map((s) => s.choices)).toEqual([mine]);

    chooseFile(el, text);
    await vi.waitFor(() => expect(byText(el, 'Keep both')).toBeDefined());
    byText(el, 'Keep both').click();
    await vi.waitFor(() => expect(saves.saves().length).toBe(2));
    await fixture.whenStable();
    expect(saves.saves().find((s) => s.saveId === save.saveId)?.choices).toEqual(mine);
    expect(el.querySelector('app-event-window')).not.toBeNull(); // the imported timeline is open
  });

  it('replays from the last valid point, or leaves the save alone on Cancel', async () => {
    stubFetch(routes);
    const saves = TestBed.inject(SaveService);
    const choices = [{ eventId: 'occupation_policy', optionId: 'rebuild' }, { eventId: 'berlin_crisis', optionId: 'gone' }];
    await saves.persist({ ...saves.create(1, 'historical', 'old'), choices });
    const { fixture, el } = await render();
    const resume = () => (el.querySelector('button[aria-label="Resume Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    resume();
    await fixture.whenStable();
    byText(el.querySelector('[role="dialog"]')!, 'Cancel').click();
    await fixture.whenStable();
    expect(el.querySelector('.start-screen')).not.toBeNull();
    expect(saves.saves()[0]?.choices).toEqual(choices);

    resume();
    await fixture.whenStable();
    byText(el.querySelector('[role="dialog"]')!, 'Replay from the last valid point').click();
    await fixture.whenStable();
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('Berlin is cut off');
    expect(saves.saves()[0]?.choices).toEqual(choices.slice(0, 1));
  });

  it('moves focus to the page heading when the last save is deleted', async () => {
    stubFetch(routes);
    const saves = TestBed.inject(SaveService);
    await saves.persist(saves.create(1, 'historical', 'test-1'));
    const { fixture, el } = await render();
    (el.querySelector('button[aria-label="Delete Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    byText(el, 'Delete').click();
    await fixture.whenStable();
    expect(el.querySelector('.save-list')).toBeNull();
    expect(document.activeElement).toBe(el.querySelector('h1'));
  });

  it('calls a country by the name it has in the player\'s world', async () => {
    const countries = testContent.countries.map((c) => (c.id === 'USA' ? { ...c, renamed: [{ ifFlag: 'germany_divided', name: 'America' }] } : c));
    stubFetch({ ...routes, 'content/': () => new Response(JSON.stringify({ ...testContent, countries })) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    expect(el.querySelector('.decider')?.textContent).not.toContain('America');
    (el.querySelector('.option') as HTMLButtonElement).click(); // sets germany_divided
    await fixture.whenStable();
    byText(el, 'Confirm').click();
    await fixture.whenStable();
    byText(el, 'Continue').click();
    await fixture.whenStable();
    expect(el.querySelector('.decider')?.textContent).toContain('America');
  });
});
