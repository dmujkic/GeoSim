import { TestBed } from '@angular/core/testing';
import type { PhaseChoice } from './phase-choices';
import { StartScreen, type StartRequest } from './start-screen';

const phases: PhaseChoice[] = [
  { id: 1, name: 'The postwar settlement', start: '1945-09', ready: true, untranslated: false, continueFrom: null },
  { id: 2, name: 'The hot edges', start: '1947-01', ready: true, untranslated: false, continueFrom: 'save-1' },
  { id: 3, name: 'Thaw and brinkmanship', start: '1956-01', ready: false, untranslated: false, continueFrom: null },
];

describe('StartScreen', () => {
  async function setup(list = phases, persistent = true) {
    const fixture = TestBed.createComponent(StartScreen);
    fixture.componentRef.setInput('phases', list);
    fixture.componentRef.setInput('persistent', persistent);
    const starts: StartRequest[] = [];
    const imported: string[] = [];
    const opened: string[] = [];
    fixture.componentInstance.start.subscribe((r) => starts.push(r));
    fixture.componentInstance.imported.subscribe((t) => imported.push(t));
    fixture.componentInstance.opened.subscribe((i) => opened.push(i));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement | undefined;
    return { fixture, el, starts, imported, opened, button };
  }

  it('offers every phase from the content, with its start date', async () => {
    const { el, button, starts } = await setup();
    expect([...el.querySelectorAll('h2')].map((h) => h.textContent)).toEqual([
      'Phase 1: The postwar settlement',
      'Phase 2: The hot edges',
      'Phase 3: Thaw and brinkmanship',
    ]);
    button('Begin in September 1945')!.click();
    button('Start from history in January 1947')!.click();
    button('Continue my world')!.click();
    expect(starts).toEqual([
      { phaseId: 1, mode: 'historical' },
      { phaseId: 2, mode: 'historical' },
      { phaseId: 2, mode: 'continue', fromSaveId: 'save-1' },
    ]);
  });

  it('cannot begin a phase without events, or continue without a finished world', async () => {
    const { el, button } = await setup([phases[0]!, { ...phases[1]!, continueFrom: null }, phases[2]!]);
    expect(button('Start from history in January 1956')?.disabled).toBe(true);
    expect(el.textContent).toContain('No events are ready for this phase yet. Check back soon.');
    const continues = [...el.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Continue my world');
    expect(continues.map((b) => b.disabled)).toEqual([true, true]);
    expect(el.textContent).toContain('Finish phase 1 to continue your own world here.');
  });

  it('warns when saves will not survive closing the page', async () => {
    expect((await setup()).el.textContent).not.toContain('not keeping saves');
    expect((await setup(phases, false)).el.textContent).toContain('This browser is not keeping saves');
  });

  it('reads an imported file and opens settings', async () => {
    const { fixture, el, imported, opened, button } = await setup();
    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['{"kind":"geosim-timeline"}'], 't.json')] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(imported).toEqual(['{"kind":"geosim-timeline"}']));
    button('Settings')!.click();
    await fixture.whenStable();
    button('About our research')!.click();
    await fixture.whenStable();
    expect(opened).toEqual(['settings', 'about']);
  });

  it('offers the playable countries, and starts as the chosen one', async () => {
    const { fixture, el, starts, button } = await setup();
    expect(el.querySelector('.role')).toBeNull();
    fixture.componentRef.setInput('countries', [{ id: 'USA', name: 'United States', playable: true }, { id: 'SUN', name: 'Soviet Union' }]);
    await fixture.whenStable();
    const radios = [...el.querySelectorAll<HTMLInputElement>('.role input')];
    expect(radios.map((r) => r.checked)).toEqual([true, false]);
    expect(el.querySelector('.role')?.textContent).toContain('The United States.');
    radios[1]!.click();
    button('Begin in September 1945')!.click();
    expect(starts).toEqual([{ phaseId: 1, mode: 'historical', role: 'USA' }]);
  });

  it('says what a player should know before choosing a country', async () => {
    const { fixture, el } = await setup();
    fixture.componentRef.setInput('countries', [{ id: 'USA', name: 'United States', playable: true }, { id: 'SUN', name: 'Soviet Union', playable: true, playNote: 'If the Union ends in your world, you go on as Russia.' }]);
    await fixture.whenStable();
    const labels = [...el.querySelectorAll('.role label')].map((l) => l.textContent);
    expect(labels).toHaveLength(3);
    expect(labels[1]).not.toContain('Russia');
    expect(labels[2]).toContain('you go on as Russia');
  });
});
