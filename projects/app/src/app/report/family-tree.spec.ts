import { TestBed } from '@angular/core/testing';
import { createWorld, replay, type Choice, type Step } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { FamilyTreeView } from './family-tree';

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
    expect(el.querySelector('.never')?.textContent).toMatch(/^Did not come as in history: .+ \(1946\)/);
    expect((el.querySelector('details') as HTMLDetailsElement).open).toBe(true);
  });

  it('says that what lies beyond the phase may still change', async () => {
    const el = await setup([{ eventId: 'occupation_policy', optionId: 'pastoralize' }], '1945-12');
    expect(el.querySelector('.never')?.textContent).toMatch(/^Will not come, as things stand: /);
  });

  it('shows nothing to a player who followed history', async () => {
    const el = await setup([{ eventId: 'occupation_policy', optionId: 'rebuild' }]);
    expect(el.querySelector('.family')).toBeNull();
  });
});
