import { Component, ElementRef, inject, afterRenderEffect, input, output, signal, viewChild } from '@angular/core';
import { formatYearMonth } from '../shared/format';
import type { SaveSummary } from './save-summary';

@Component({
  selector: 'app-save-list',
  template: `
    @if (saves().length) {
      <section class="save-list" aria-labelledby="saves-title">
        <h2 id="saves-title" tabindex="-1">Your saves</h2>
        <ul>
          @for (summary of saves(); track summary.save.saveId) {
            <li class="save">
              <div>
                <span class="save-name">{{ title(summary) }}</span>
                <span class="save-state">{{ state(summary) }}</span>
              </div>
              @if (confirming() === summary.save.saveId) {
                <div class="save-actions">
                  <span>{{ confirmText(summary) }}</span>
                  <button type="button" class="primary" #confirmDelete (click)="remove(summary)">Delete</button>
                  <button type="button" class="secondary" (click)="keep(summary)">Keep</button>
                </div>
              } @else {
                <div class="save-actions">
                  <button type="button" class="primary" [attr.aria-label]="(summary.finished ? 'View the report of ' : 'Resume ') + title(summary)" (click)="resume.emit(summary.save.saveId)">
                    {{ summary.finished ? 'View report' : 'Resume' }}
                  </button>
                  <button type="button" class="secondary" [attr.aria-label]="'Export ' + title(summary)" (click)="exported.emit(summary.save.saveId)">Export</button>
                  <button type="button" class="secondary" [attr.aria-label]="'Delete ' + title(summary)" [attr.data-save]="summary.save.saveId" (click)="confirming.set(summary.save.saveId)">Delete</button>
                </div>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class SaveList {
  readonly saves = input<SaveSummary[]>([]);
  readonly resume = output<string>();
  readonly exported = output<string>();
  readonly deleted = output<string>();

  protected readonly confirming = signal<string | null>(null);
  private readonly confirmBtn = viewChild<ElementRef<HTMLElement>>('confirmDelete');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Where focus goes once the next render has put the row back: a row's Delete button, or the heading. */
  private readonly refocus = signal<{ saveId: string } | 'heading' | null>(null);

  constructor() {
    afterRenderEffect(() => this.confirmBtn()?.nativeElement.focus());
    afterRenderEffect(() => {
      const target = this.refocus();
      if (!target) return;
      const root = this.host.nativeElement;
      const el = target === 'heading' ? root.querySelector<HTMLElement>('#saves-title') : [...root.querySelectorAll<HTMLElement>('button[data-save]')].find((b) => b.dataset['save'] === target.saveId);
      el?.focus();
      this.refocus.set(null);
    });
  }

  protected confirmText(summary: SaveSummary): string {
    const n = summary.continuedBy;
    if (n === 0) return 'Delete this save for good?';
    return `Delete this save for good? ${n} later-phase save${n === 1 ? '' : 's'} continue${n === 1 ? 's' : ''} from it and will no longer open.`;
  }

  protected keep(summary: SaveSummary): void {
    this.confirming.set(null);
    this.refocus.set({ saveId: summary.save.saveId });
  }

  protected title(summary: SaveSummary): string {
    return `Phase ${summary.save.phase}: ${summary.phaseName}${summary.roleName ? `, as ${summary.roleName}` : ''}`;
  }

  protected state(summary: SaveSummary): string {
    if (summary.problem) return summary.problem;
    const n = summary.decisions;
    const decisions = `${n} decision${n === 1 ? '' : 's'}`;
    const version = summary.otherVersion ? ` · made with content version ${summary.save.contentVersion}` : '';
    return (summary.finished ? `Finished · ${decisions}` : `${formatYearMonth(summary.date)} · ${decisions}`) + version;
  }

  protected remove(summary: SaveSummary): void {
    this.confirming.set(null);
    this.refocus.set('heading');
    this.deleted.emit(summary.save.saveId);
  }
}
