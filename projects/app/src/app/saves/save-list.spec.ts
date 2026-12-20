import { TestBed } from '@angular/core/testing';
import type { SaveGame } from '@geosim/engine';
import { SaveList } from './save-list';
import type { SaveSummary } from './save-summary';

const save = (saveId: string, choices: number): SaveGame => ({
  format: 1, saveId, playerId: 'p', phase: 1, startMode: 'historical', contentVersion: 'test-1',
  choices: Array.from({ length: choices }, () => ({ eventId: 'e', optionId: 'o' })), createdAt: '', updatedAt: '',
});
const summaries: SaveSummary[] = [
  { save: save('a', 1), phaseName: 'The postwar settlement', date: '1945-09', finished: false, problem: null },
  { save: save('b', 2), phaseName: 'The postwar settlement', date: '1946-03', finished: true, problem: null },
  { save: save('c', 1), phaseName: 'The postwar settlement', date: '', finished: false, problem: 'This save no longer matches the game content' },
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
    expect(el.textContent).toContain('Delete this save for good?');
    expect(document.activeElement?.textContent?.trim()).toBe('Delete');
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Keep') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual([]);
    (el.querySelector('button[aria-label="Delete Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    (document.activeElement as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual(['delete a']);
  });
});
