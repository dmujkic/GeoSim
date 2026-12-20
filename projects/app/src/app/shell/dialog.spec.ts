import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: `<app-dialog heading="Encyclopedia" (closed)="closed.set(closed() + 1)"><p>Body text</p></app-dialog>`,
})
class Host {
  readonly closed = signal(0);
}

describe('Dialog', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('is a modal dialog labelled by its heading, which gets focus', async () => {
    const { el } = await setup();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const heading = el.querySelector(`#${dialog.getAttribute('aria-labelledby')}`);
    expect(heading?.textContent).toBe('Encyclopedia');
    expect(document.activeElement).toBe(heading);
    expect(dialog.textContent).toContain('Body text');
  });

  it('asks to close on Escape, the close button or the backdrop', async () => {
    const { fixture, el } = await setup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    (el.querySelector('button[aria-label="Close"]') as HTMLButtonElement).click();
    (el.querySelector('.dialog-backdrop') as HTMLElement).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.closed()).toBe(3);
  });

  it('gives every dialog its own title id', async () => {
    const a = (await setup()).el.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby');
    const b = (await setup()).el.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby');
    expect(a).not.toBe(b);
  });
});
