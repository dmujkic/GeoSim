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
};

describe('PhaseReportView', () => {
  async function setup() {
    const fixture = TestBed.createComponent(PhaseReportView);
    fixture.componentRef.setInput('report', report);
    let restarts = 0;
    fixture.componentInstance.restart.subscribe(() => restarts++);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, restarts: () => restarts, fixture };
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

  it('can play the phase again', async () => {
    const { el, restarts, fixture } = await setup();
    (el.querySelector('button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(restarts()).toBe(1);
  });
});
