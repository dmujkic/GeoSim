import { TestBed } from '@angular/core/testing';
import { createWorld, replay, type Choice, type Step } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { FamilyTreeView, passage } from './family-tree';

describe('FamilyTreeView', () => {
  async function setup(choices: Choice[], until: string | null = null) {
    const steps: Step[] = [];
    replay(testContent, createWorld(testContent, 1), choices, false, (s) => steps.push(s));
    const fixture = TestBed.createComponent(FamilyTreeView);
    fixture.componentRef.setInput('content', testContent);
    fixture.componentRef.setInput('steps', steps);
    fixture.componentRef.setInput('until', until);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Drawing the family tree');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(el.textContent).not.toContain('Drawing the family tree');
    });
    return el;
  }

  it('shows under a decision what history lost by it', async () => {
    const el = await setup([{ eventId: 'occupation_policy', optionId: 'pastoralize' }]);
    expect(el.querySelector('summary')?.textContent).toMatch(/September 1945, The future of occupied Germany: “Deindustrialize Germany” \(ruled out \d+ events? of history\)/);
    expect([...el.querySelectorAll('.history p')].map((p) => p.textContent)).toEqual(['In 1945 the United States began to rebuild western Germany.', 'In 1946 Berlin was cut off, and supplied by air.']);
    expect((el.querySelector('details') as HTMLDetailsElement).open).toBe(true);
  });

  it('says that what lies beyond the phase may still change', async () => {
    const el = await setup([{ eventId: 'occupation_policy', optionId: 'pastoralize' }], '1945-12');
    expect([...el.querySelectorAll('.history p')].map((p) => p.textContent)).toEqual(['In 1945 the United States began to rebuild western Germany.']);
    const later = el.querySelector<HTMLDetailsElement>('details.more')!;
    expect(later.open).toBe(false);
    expect(later.querySelector('summary')?.textContent).toBe('What history still had in store, and will not come as things stand');
    expect(later.querySelector('p')?.textContent).toBe('In 1946 Berlin was cut off, and supplied by air.');
  });

  it('shows nothing to a player who followed history', async () => {
    const el = await setup([{ eventId: 'occupation_policy', optionId: 'rebuild' }]);
    expect(el.querySelector('.family')).toBeNull();
  });

  it('gives each event its short text, and falls back on the title', () => {
    expect(passage([{ title: 'A', date: '1950-01', inShort: 'In 1950 A came.' }, { title: 'B', date: '1951-03' }])).toEqual(['In 1950 A came.', 'B (1951).']);
  });
});
