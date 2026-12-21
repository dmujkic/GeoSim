import { TestBed } from '@angular/core/testing';
import { testContent } from '../../testing/test-content';
import { CodexPanel } from './codex-panel';

describe('CodexPanel', () => {
  async function setup(entryId: string | null = null, entries = testContent.codex) {
    const fixture = TestBed.createComponent(CodexPanel);
    fixture.componentRef.setInput('entries', entries);
    fixture.componentRef.setInput('entryId', entryId);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;
    return { fixture, el, button };
  }

  it('lists every entry grouped by kind', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['People', 'Terms']);
    expect([...el.querySelectorAll('.codex-list button')].map((b) => b.textContent?.trim())).toEqual(['Harry S. Truman', 'Morgenthau Plan']);
  });

  it('opens an entry and goes back to the list, keeping focus in place', async () => {
    const { fixture, el, button } = await setup();
    button('Morgenthau Plan').click();
    await fixture.whenStable();
    expect(el.querySelector('.codex-entry h3')?.textContent).toBe('Morgenthau Plan');
    expect(document.activeElement).toBe(el.querySelector('.codex-entry h3'));
    expect(el.textContent).toContain('A 1944 proposal');
    expect(el.textContent).toContain('Test source A');
    button('← All entries').click();
    await fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Morgenthau Plan');
  });

  it('can open straight at an entry', async () => {
    const { el } = await setup('harry_truman');
    expect(el.querySelector('.codex-entry h3')?.textContent).toBe('Harry S. Truman');
    expect(el.textContent).toContain('Person');
  });

  it('says when there are no entries yet', async () => {
    expect((await setup(null, [])).el.textContent).toContain('No encyclopedia entries yet.');
  });
});
