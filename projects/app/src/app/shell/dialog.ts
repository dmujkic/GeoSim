import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';

let nextId = 0;

/**
 * The shared modal dialog. The parent decides when it exists (usually DialogOutlet) and removes it
 * on `closed`. The page behind is made inert by App, and DialogService returns focus on close.
 */
@Component({
  selector: 'app-dialog',
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <div class="dialog-backdrop" (click)="closed.emit()"></div>
    <section class="dialog" role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId">
      <header class="dialog-head">
        <h2 [id]="titleId" tabindex="-1" #titleEl>{{ heading() }}</h2>
        <button type="button" class="icon-btn" aria-label="Close" (click)="closed.emit()">×</button>
      </header>
      <div class="dialog-body"><ng-content /></div>
    </section>
  `,
})
export class Dialog {
  readonly heading = input.required<string>();
  readonly closed = output<void>();

  protected readonly titleId = `dialog-title-${++nextId}`;
  private readonly headingEl = viewChild.required<ElementRef<HTMLElement>>('titleEl');

  constructor() {
    afterNextRender(() => this.headingEl().nativeElement.focus());
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    this.closed.emit();
  }
}
