import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: `<app-dialog [heading]="heading()" (closed)="closed.set(closed() + 1)"><p>Body text</p><button type="button" class="last">Last</button></app-dialog>`,
})
class Host {
  readonly closed = signal(0);
  readonly heading = signal('Encyclopedia');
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

  it('keeps Tab inside the dialog, in both directions', async () => {
    const { el } = await setup();
    const close = el.querySelector<HTMLElement>('button[aria-label="Close"]')!;
    const last = el.querySelector<HTMLElement>('button.last')!;
    const tab = (shiftKey: boolean) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }));
    tab(true); // from the heading, back past the first control
    expect(document.activeElement).toBe(last);
    tab(false);
    expect(document.activeElement).toBe(close);
    tab(true);
    expect(document.activeElement).toBe(last);
    last.blur();
    tab(false);
    expect(document.activeElement).toBe(close);
  });

  it('focuses its heading again when another dialog takes its place', async () => {
    const { fixture, el } = await setup();
    el.querySelector<HTMLElement>('button.last')!.focus();
    fixture.componentInstance.heading.set('Another');
    await fixture.whenStable();
    expect(document.activeElement).toBe(el.querySelector('h2'));
  });

  it('leaves Escape to an input method that is composing text', async () => {
    const { fixture } = await setup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true, cancelable: true }));
    expect(fixture.componentInstance.closed()).toBe(0);
  });
});
