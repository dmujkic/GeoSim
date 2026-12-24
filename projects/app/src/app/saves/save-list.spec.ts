import { TestBed } from '@angular/core/testing';
import type { SaveGame } from '@geosim/engine';
import { SaveList } from './save-list';
import type { SaveSummary } from './save-summary';

const save = (saveId: string, choices: number): SaveGame => ({
  format: 1, saveId, playerId: 'p', phase: 1, startMode: 'historical', contentVersion: 'test-1',
  choices: Array.from({ length: choices }, () => ({ eventId: 'e', optionId: 'o' })), createdAt: '', updatedAt: '',
});
const summaries: SaveSummary[] = [
  { save: save('a', 1), decisions: 1, phaseName: 'The postwar settlement', date: '1945-09', finished: false, problem: null, continuedBy: 2, otherVersion: false },
  { save: save('b', 2), decisions: 2, phaseName: 'The postwar settlement', date: '1946-03', finished: true, problem: null, continuedBy: 0, otherVersion: false },
  { save: save('c', 1), decisions: 1, phaseName: 'The postwar settlement', date: '', finished: false, problem: 'This save no longer matches the game content', continuedBy: 0, otherVersion: false },
];

describe('SaveList', () => {
  async function setup(list = summaries) {
    const fixture = TestBed.createComponent(SaveList);
    fixture.componentRef.setInput('saves', list);
    const events: string[] = [];
    fixture.componentInstance.resume.subscribe((id) => events.push(`resume ${id}`));
    fixture.componentInstance.exported.subscribe((id) => events.push(`export ${id}`));
    fixture.componentInstance.deleted.subscribe((id) => events.push(`delete ${id}`));
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement, events };
  }

  it('shows nothing when there are no saves', async () => {
    expect((await setup([])).el.querySelector('.save-list')).toBeNull();
  });

  it('describes each save', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('.save-state')].map((s) => s.textContent?.trim())).toEqual([
      'September 1945 · 1 decision',
      'Finished · 2 decisions',
      'This save no longer matches the game content',
    ]);
    expect([...el.querySelectorAll('.save-actions .primary')].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Resume Phase 1: The postwar settlement',
      'View the report of Phase 1: The postwar settlement',
      'Resume Phase 1: The postwar settlement',
    ]);
  });

  it('resumes and exports', async () => {
    const { fixture, el, events } = await setup();
    (el.querySelector('.save-actions .primary') as HTMLButtonElement).click();
    (el.querySelector('button[aria-label="Export Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual(['resume a', 'export a']);
  });

  it('asks before deleting', async () => {
    const { fixture, el, events } = await setup();
    (el.querySelector('button[aria-label="Delete Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.textContent).toContain('Delete this save for good? 2 later-phase saves continue from it and will no longer open.');
    expect(document.activeElement?.textContent?.trim()).toBe('Delete');
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Keep') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual([]);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Delete Phase 1: The postwar settlement');
    (el.querySelector('button[aria-label="Delete Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    (document.activeElement as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual(['delete a']);
  });

  it('uses the singular for one continuing save, and no warning for none', async () => {
    const { fixture, el } = await setup([{ ...summaries[0]!, continuedBy: 1 }, summaries[1]!]);
    (el.querySelectorAll('button[aria-label^="Delete"]')[0] as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.textContent).toContain('Delete this save for good? 1 later-phase save continues from it and will no longer open.');
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Keep') as HTMLButtonElement).click();
    await fixture.whenStable();
    (el.querySelectorAll('button[aria-label^="Delete"]')[1] as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.textContent).not.toContain('later-phase');
  });

  it('moves focus to the heading after a delete', async () => {
    const { fixture, el } = await setup();
    (el.querySelector('button[aria-label="Delete Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    (document.activeElement as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(el.querySelector('#saves-title'));
  });
});
