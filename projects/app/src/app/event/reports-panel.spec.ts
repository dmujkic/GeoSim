import { TestBed } from '@angular/core/testing';
import { answerTo, choose, createWorld, findNextEvent } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { ReportsPanel } from './reports-panel';

describe('ReportsPanel', () => {
  async function setup() {
    const { event, world } = findNextEvent(createWorld(testContent, 1), testContent)!;
    const after = choose(world, event, 'rebuild');
    const fixture = TestBed.createComponent(ReportsPanel);
    fixture.componentRef.setInput('reports', [{ event, optionId: 'rebuild', before: world, after, answer: answerTo(testContent, event, 'unfriendly', 'SUN', after) }]);
    fixture.componentRef.setInput('content', testContent);
    const given: Record<string, string>[] = [];
    fixture.componentInstance.continued.subscribe((a) => given.push(a));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const go = () => (el.querySelector('button.primary') as HTMLButtonElement).click();
    return { fixture, el, given, go };
  }

  it('says who decided what, with the other options, what really happened and the sources', async () => {
    const { el } = await setup();
    expect(el.querySelector('.kicker')?.textContent).toBe('September 1945 · The United States');
    expect(el.querySelector('.decided')?.textContent).toBe('Rebuild Germany. Recovery begins.');
    const more = el.querySelector('details')!.textContent!;
    expect(more).toContain('Deindustrialize Germany');
    expect(more).toContain('The United States moved toward rebuilding the western zones.');
    expect(el.querySelectorAll('.sources li')).toHaveLength(2);
  });

  it('lets a decision pass unless the player answers it', async () => {
    const { fixture, el, given, go } = await setup();
    go();
    const radios = [...el.querySelectorAll<HTMLInputElement>('.answer input')];
    expect(radios.map((r) => r.checked)).toEqual([true, false, false, false]);
    radios[2]!.click();
    await fixture.whenStable();
    go();
    radios[0]!.click();
    await fixture.whenStable();
    go();
    expect(given).toEqual([{}, { occupation_policy: 'protest' }, {}]);
  });
});
