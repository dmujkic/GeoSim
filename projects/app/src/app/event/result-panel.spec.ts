import { TestBed } from '@angular/core/testing';
import { choose, createWorld } from '@geosim/engine';
import { occupationEvent, testContent } from '../../testing/test-content';
import { ResultPanel } from './result-panel';

describe('ResultPanel', () => {
  async function setup(event = occupationEvent) {
    const before = createWorld(testContent, 1);
    const fixture = TestBed.createComponent(ResultPanel);
    fixture.componentRef.setInput('result', { event, optionId: 'pastoralize', before, after: choose(before, occupationEvent, 'pastoralize') });
    fixture.componentRef.setInput('content', testContent);
    let continued = 0;
    fixture.componentInstance.continued.subscribe(() => continued++);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, count: () => continued, fixture };
  }

  it('shows the choice, its outcome and the value changes', async () => {
    const { el } = await setup();
    expect(el.textContent).toContain('Deindustrialize Germany');
    expect(el.textContent).toContain('Industry is dismantled.');
    expect(el.textContent).toContain('How far Washington planned ahead.');
    expect([...el.querySelectorAll('.change')].map((c) => c.textContent?.trim())).toEqual([
      'Tension -5',
      'Germany economy -20',
      'Soviet Union–United States relations +10',
    ]);
  });

  it('names the events of history that the choice has closed off', async () => {
    const { el } = await setup();
    expect(el.querySelector('.closed')?.textContent).toMatch(/As things stand, (one event|\d+ events) of history will not come\./);
    expect(el.querySelector('.closed details p')?.textContent).toContain('In 1946 Berlin was cut off, and supplied by air.');
    const before = createWorld(testContent, 1);
    const fixture = TestBed.createComponent(ResultPanel);
    fixture.componentRef.setInput('result', { event: occupationEvent, optionId: 'rebuild', before, after: choose(before, occupationEvent, 'rebuild') });
    fixture.componentRef.setInput('content', testContent);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.closed')).toBeNull();
  });

  it('shows the outcome as it played out in the player\'s world', async () => {
    const event = {
      ...occupationEvent,
      options: occupationEvent.options.map((o) => (o.id === 'pastoralize' ? { ...o, branches: [{ if: { var: 'world.tension', gte: 0 }, outcomeText: 'Riots follow.' }] } : o)),
    };
    const before = createWorld(testContent, 1);
    const fixture = TestBed.createComponent(ResultPanel);
    fixture.componentRef.setInput('result', { event, optionId: 'pastoralize', before, after: choose(before, event, 'pastoralize') });
    fixture.componentRef.setInput('content', testContent);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Riots follow.');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Industry is dismantled.');
  });

  it('reveals what really happened, with sources and an error report link', async () => {
    const { el } = await setup();
    expect(el.querySelector('.what-happened')?.textContent).toContain('The United States moved toward rebuilding the western zones.');
    expect(el.textContent).toContain('Test source A');
    const url = new URL(el.querySelector('a.report-error')?.getAttribute('href') ?? '');
    expect(url.searchParams.get('template')).toBe('content-error.yml');
    expect(url.searchParams.get('title')).toBe('Content error: The future of occupied Germany');
    expect(url.searchParams.get('event')).toBe('occupation_policy');
    expect(url.searchParams.get('content-version')).toBe('test-1');
  });

  it('links names in what really happened to the encyclopedia', async () => {
    const { el, fixture } = await setup({ ...occupationEvent, whatHappened: 'Harry Truman chose to rebuild.' });
    const opened: string[] = [];
    fixture.componentInstance.openCodex.subscribe((id) => opened.push(id));
    (el.querySelector('.what-happened a.term') as HTMLAnchorElement).click();
    expect(opened).toEqual(['harry_truman']);
  });

  it('puts its heading first', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('h2, h3')].map((h) => h.tagName)).toEqual(['H2', 'H3', 'H3']);
    expect(el.querySelector('.kicker')?.textContent).toBe('You chose');
  });

  it('moves focus to its heading when it opens', async () => {
    const { el } = await setup();
    const heading = el.querySelector('#result-title');
    expect(heading?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(heading);
  });

  it('continues', async () => {
    const { el, count, fixture } = await setup();
    (el.querySelector('button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(count()).toBe(1);
  });

  it('tells what came of the event later in history, unless the choice has ruled it out', async () => {
    const later = { ...testContent.events.find((e) => e.id === 'aid_question')!, inShort: 'In 1947 Congress paid for the recovery.', before: ['occupation_policy'] };
    const content = { ...testContent, events: [...testContent.events.filter((e) => e.id !== 'aid_question'), later] };
    const { el, fixture } = await setup();
    expect(el.querySelector('.earlier')).toBeNull();
    fixture.componentRef.setInput('content', content);
    await fixture.whenStable();
    expect(el.querySelector('.earlier summary')?.textContent).toBe('What came of it later in history');
    expect(el.querySelector('.earlier p')?.textContent?.trim()).toBe('In 1947 Congress paid for the recovery.');
  });
});
