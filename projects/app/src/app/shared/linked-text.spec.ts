import { TestBed } from '@angular/core/testing';
import type { CodexEntry } from '@geosim/engine';
import { LinkedText } from './linked-text';

const entries: CodexEntry[] = [{ id: 'harry_truman', title: 'Harry S. Truman', kind: 'person', body: '.', aliases: ['Truman'] }];

describe('LinkedText', () => {
  it('renders encyclopedia names as links that open the entry', async () => {
    const fixture = TestBed.createComponent(LinkedText);
    fixture.componentRef.setInput('text', 'In 1947 Truman spoke to Congress.');
    fixture.componentRef.setInput('entries', entries);
    const opened: string[] = [];
    fixture.componentInstance.open.subscribe((id) => opened.push(id));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toBe('In 1947 Truman spoke to Congress.');
    const button = el.querySelector('a.term') as HTMLAnchorElement;
    expect(button.textContent).toBe('Truman');
    expect(button.getAttribute('aria-label')).toBe('Truman: open “Harry S. Truman” in the encyclopedia');
    button.click();
    expect(opened).toEqual(['harry_truman']);

    // A click meant for a new tab is left to the browser.
    const newTab = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
    button.dispatchEvent(newTab);
    expect(newTab.defaultPrevented).toBe(false);
    expect(opened).toEqual(['harry_truman']);
  });
});
