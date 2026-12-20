import { Component, ElementRef, afterRenderEffect, input, output, signal, viewChild } from '@angular/core';
import { formatYearMonth } from '../shared/format';
import type { SaveSummary } from './save-summary';

@Component({
  selector: 'app-save-list',
  template: `
    @if (saves().length) {
      <section class="save-list" aria-labelledby="saves-title">
        <h2 id="saves-title">Your saves</h2>
        <ul>
          @for (summary of saves(); track summary.save.saveId) {
            <li class="save">
              <div>
                <span class="save-name">{{ title(summary) }}</span>
                <span class="save-state">{{ state(summary) }}</span>
              </div>
              @if (confirming() === summary.save.saveId) {
                <div class="save-actions">
                  <span>Delete this save for good?</span>
                  <button type="button" class="primary" #confirmDelete (click)="remove(summary)">Delete</button>
                  <button type="button" class="secondary" (click)="confirming.set(null)">Keep</button>
                </div>
              } @else {
                <div class="save-actions">
                  <button type="button" class="primary" [attr.aria-label]="(summary.finished ? 'View the report of ' : 'Resume ') + title(summary)" (click)="resume.emit(summary.save.saveId)">
                    {{ summary.finished ? 'View report' : 'Resume' }}
                  </button>
                  <button type="button" class="secondary" [attr.aria-label]="'Export ' + title(summary)" (click)="exported.emit(summary.save.saveId)">Export</button>
                  <button type="button" class="secondary" [attr.aria-label]="'Delete ' + title(summary)" (click)="confirming.set(summary.save.saveId)">Delete</button>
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

  constructor() {
    afterRenderEffect(() => this.confirmBtn()?.nativeElement.focus());
  }

  protected title(summary: SaveSummary): string {
    return `Phase ${summary.save.phase}: ${summary.phaseName}`;
  }

  protected state(summary: SaveSummary): string {
    if (summary.problem) return summary.problem;
    const n = summary.save.choices.length;
    const decisions = `${n} decision${n === 1 ? '' : 's'}`;
    return summary.finished ? `Finished · ${decisions}` : `${formatYearMonth(summary.date)} · ${decisions}`;
  }

  protected remove(summary: SaveSummary): void {
    this.confirming.set(null);
    this.deleted.emit(summary.save.saveId);
  }
}
