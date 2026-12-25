import { Component, ElementRef, inject, afterRenderEffect, input, output, signal, viewChild } from '@angular/core';
import { formatYearMonth } from '../shared/format';
import type { SaveSummary } from './save-summary';
import { t } from '../i18n/language';

@Component({
  selector: 'app-save-list',
  template: `
    @if (saves().length) {
      <section class="save-list" aria-labelledby="saves-title">
        <h2 id="saves-title" tabindex="-1">{{ t().saves.title }}</h2>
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
                  <button type="button" class="primary" #confirmDelete (click)="remove(summary)">{{ t().saves.delete }}</button>
                  <button type="button" class="secondary" (click)="keep(summary)">{{ t().saves.keep }}</button>
                </div>
              } @else {
                <div class="save-actions">
                  <button type="button" class="primary" [attr.aria-label]="t().saves.resumeNamed(summary.finished, title(summary))" (click)="resume.emit(summary.save.saveId)">
                    {{ summary.finished ? t().saves.view : t().saves.resume }}
                  </button>
                  <button type="button" class="secondary" [attr.aria-label]="t().saves.exportNamed(title(summary))" (click)="exported.emit(summary.save.saveId)">{{ t().saves.export }}</button>
                  <button type="button" class="secondary" [attr.aria-label]="t().saves.deleteNamed(title(summary))" [attr.data-save]="summary.save.saveId" (click)="confirming.set(summary.save.saveId)">{{ t().saves.delete }}</button>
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
  protected readonly t = t;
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
    return t().saves.confirm(summary.continuedBy);
  }

  protected keep(summary: SaveSummary): void {
    this.confirming.set(null);
    this.refocus.set({ saveId: summary.save.saveId });
  }

  protected title(summary: SaveSummary): string {
    return t().saves.name(summary.save.phase, summary.phaseName, summary.roleName);
  }

  protected state(summary: SaveSummary): string {
    if (summary.problem) return summary.problem;
    const version = summary.otherVersion ? t().saves.version(summary.save.contentVersion) : '';
    return t().saves.state(summary.finished ? null : formatYearMonth(summary.date), summary.decisions) + version;
  }

  protected remove(summary: SaveSummary): void {
    this.confirming.set(null);
    this.refocus.set('heading');
    this.deleted.emit(summary.save.saveId);
  }
}
