import { Component, ElementRef, afterRenderEffect, input, output, viewChild } from '@angular/core';
import { trapTab } from '../shared/focus';
import { t } from '../i18n/language';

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
    <section #panel class="dialog" role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId">
      <header class="dialog-head">
        <h2 [id]="titleId" tabindex="-1" #titleEl>{{ heading() }}</h2>
        <button type="button" class="icon-btn" [attr.aria-label]="t().dialogs.close" (click)="closed.emit()">×</button>
      </header>
      <div class="dialog-body"><ng-content /></div>
    </section>
  `,
})
export class Dialog {
  protected readonly t = t;
  readonly heading = input.required<string>();
  readonly closed = output<void>();

  protected readonly titleId = `dialog-title-${++nextId}`;
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly headingEl = viewChild.required<ElementRef<HTMLElement>>('titleEl');

  constructor() {
    // Also when a dialog replaces another of the same kind: the component stays and only its heading changes.
    afterRenderEffect(() => {
      this.heading();
      this.headingEl().nativeElement.focus();
    });
  }

  protected onKey(e: KeyboardEvent): void {
    trapTab(this.panel().nativeElement, e);
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    e.preventDefault();
    this.closed.emit();
  }
}
