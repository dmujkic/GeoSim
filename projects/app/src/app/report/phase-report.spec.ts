import { TestBed } from '@angular/core/testing';
import type { PhaseReport } from '../game/game.service';
import { PhaseReportView } from './phase-report';

const report: PhaseReport = {
  phaseName: 'The postwar settlement',
  divergence: 31,
  indicators: [
    { key: 'peace', player: 71, history: 62, verdict: 'better' },
    { key: 'prosperity', player: 51, history: 55, verdict: 'worse' },
    { key: 'stability', player: 48, history: 48, verdict: 'same' },
    { key: 'freedom', player: 44, history: 44, verdict: 'same' },
    { key: 'nuclearRisk', player: 41, history: 30, verdict: 'worse' },
  ],
  diff: {
    choices: [{ date: '1945-09', eventId: 'occupation_policy', eventTitle: 'The future of occupied Germany', chosenLabel: 'Deindustrialize Germany', historicalLabel: 'Rebuild Germany' }],
    flags: [
      { flag: 'germany_neutral', description: 'Germany is neutral', kind: 'gained', cause: { eventId: 'occupation_policy', eventTitle: 'The future of occupied Germany', optionId: 'pastoralize', optionLabel: 'Deindustrialize Germany', setAt: '1945-09' } },
      { flag: 'germany_divided', description: 'Germany is divided', kind: 'lost' },
    ],
  },
  countries: [{ name: 'Germany', values: [{ key: 'economy', player: 12, history: 40 }, { key: 'freedom', player: 55, history: 45 }] }],
};

describe('PhaseReportView', () => {
  async function setup(input: Partial<{ report: PhaseReport; nextPhaseName: string | null; persistent: boolean; lastPhase: boolean }> = {}) {
    const fixture = TestBed.createComponent(PhaseReportView);
    fixture.componentRef.setInput('report', input.report ?? report);
    fixture.componentRef.setInput('nextPhaseName', input.nextPhaseName ?? null);
    fixture.componentRef.setInput('lastPhase', input.lastPhase ?? false);
    fixture.componentRef.setInput('persistent', input.persistent ?? true);
    const events: string[] = [];
    fixture.componentInstance.continueNext.subscribe(() => events.push('continue'));
    fixture.componentInstance.replay.subscribe(() => events.push('replay'));
    fixture.componentInstance.exported.subscribe(() => events.push('export'));
    fixture.componentInstance.leave.subscribe(() => events.push('leave'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement | undefined;
    return { el, events, fixture, button };
  }

  it('compares the five indicators with history', async () => {
    const { el } = await setup();
    const rows = [...el.querySelectorAll('.indicators tbody tr')].map((r) => [...r.querySelectorAll('td')].map((td) => td.textContent?.trim()));
    expect(rows).toEqual([
      ['Peace', '71', '62', '▲ better'],
      ['Prosperity', '51', '55', '▼ worse'],
      ['Stability', '48', '48', '= same'],
      ['Freedom', '44', '44', '= same'],
      ['Nuclear risk (lower is better)', '41', '30', '▼ worse'],
    ]);
    expect(el.querySelector('.verdict-better')).not.toBeNull();
  });

  it('shows divergence, the choices that differed and what changed because of them', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')?.textContent).toContain('The postwar settlement');
    expect(el.textContent).toContain('Divergence from history: 31%');
    expect(el.textContent).toContain('September 1945: you chose “Deindustrialize Germany”; history chose “Rebuild Germany”');
    expect(el.textContent).toContain('New in your world: Germany is neutral, because of “Deindustrialize Germany” (September 1945)');
    expect(el.textContent).toContain('Missing from your world: Germany is divided');
  });

  it('moves focus to its heading when it opens', async () => {
    const { el } = await setup();
    const heading = el.querySelector('#report-title');
    expect(heading?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(heading);
  });

  it('offers the next phase, a replay, an export and the start screen', async () => {
    const { fixture, events, button } = await setup({ nextPhaseName: 'The hot edges' });
    expect(button('Continue to The hot edges with my world')?.classList.contains('primary')).toBe(true);
    for (const text of ['Continue to The hot edges with my world', 'Replay this phase', 'Export my timeline', 'Start screen']) button(text)!.click();
    await fixture.whenStable();
    expect(events).toEqual(['continue', 'replay', 'export', 'leave']);
  });

  it('makes replay the main action when there is no next phase', async () => {
    const { el, button } = await setup();
    expect(el.textContent).not.toContain('Continue to');
    expect(button('Replay this phase')?.classList.contains('primary')).toBe(true);
    expect(el.textContent).not.toContain('the game ends here');
  });

  it('tells what became of the world after the last phase, and only then', async () => {
    const told = { ...report, lookBack: [{ phase: 7, name: 'After the Cold War', start: '1992-01', end: '2001-12', decisions: 1, different: 1, onlyHere: 0, turningPoints: [] }], epilogue: [{ title: 'Moscow', text: 'The general still rules.' }] };
    const shown = (await setup({ lastPhase: true, report: told })).el.querySelector('.epilogue')?.textContent;
    expect(shown).toContain('Your world in December 2001');
    expect(shown).toContain('The general still rules.');
    expect((await setup({ lastPhase: false, report: told })).el.querySelector('.epilogue')).toBeNull();
    expect((await setup({ lastPhase: true, report: { ...told, epilogue: [] } })).el.querySelector('.epilogue')).toBeNull();
  });

  it('looks back over every phase after the last one', async () => {
    const turn = { date: '1945-09', eventId: 'occupation_policy', eventTitle: 'The future of occupied Germany', chosenLabel: 'Deindustrialize Germany', historicalLabel: 'Rebuild Germany' };
    const lookBack = [
      { phase: 1, name: 'The postwar settlement', start: '1945-09', end: '1949-12', decisions: 24, different: 3, onlyHere: 1, turningPoints: [turn] },
      { phase: 2, name: 'The hot edges', start: '1950-01', end: '1955-12', decisions: 22, different: 0, onlyHere: 0, turningPoints: [] },
    ];
    const text = async (lastPhase: boolean, rows = lookBack) => (await setup({ lastPhase, report: { ...report, lookBack: rows } })).el.querySelector('.look-back')?.textContent?.replace(/\s+/g, ' ');
    const shown = await text(true);
    expect(shown).toContain('Looking back: 1945–1955');
    expect(shown).toContain('You made 46 decisions. 3 differed from history. One was in events that history never had.');
    expect(shown).toContain('“Deindustrialize Germany” instead of “Rebuild Germany”');
    expect(shown).toContain('22 decisions, all as in history.');
    expect(await text(false)).toBeUndefined();
    expect(await text(true, [lookBack[1]!])).toContain('followed history every time');
  });

  it('says the game ends only after the last phase', async () => {
    const { el } = await setup({ lastPhase: true });
    expect(el.textContent).toContain('This was the last phase: the game ends here.');
  });

  it('reminds the player to export when saves do not survive the page', async () => {
    expect((await setup()).el.textContent).not.toContain('not keeping saves');
    expect((await setup({ persistent: false })).el.textContent).toContain('This browser is not keeping saves. Export your timeline to keep this world.');
  });

  it('uses a heading outline and labelled columns', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('h1, h2, h3')].map((h) => h.tagName)).toEqual(['H1', 'H2', 'H2']);
    expect([...el.querySelectorAll('thead th')].map((th) => [th.textContent?.trim(), th.getAttribute('scope')])).toEqual([
      ['Indicator', 'col'],
      ['Your world', 'col'],
      ['History', 'col'],
      ['Compared with history', 'col'],
    ]);
  });

  it('says so when the player followed history exactly', async () => {
    const { el } = await setup({ report: { ...report, divergence: 0, diff: { choices: [], flags: [] }, countries: [] } });
    expect(el.textContent).toContain('Divergence from history: 0%');
    expect(el.textContent).toContain('You followed history exactly.');
    expect(el.querySelector('h2')).toBeNull();
  });

  it('says whose lives changed most, unless nobody\'s did', async () => {
    const { el } = await setup();
    expect(el.querySelector('.country-differences')?.textContent?.replace(/\s+/g, ' ')).toContain('Germany: economy 12 ▼ (history 40), freedom 55 ▲ (history 45)');
    expect((await setup({ report: { ...report, countries: [] } })).el.querySelector('.country-differences')).toBeNull();
  });
});
