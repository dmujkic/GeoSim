import { Component, computed, input, output } from '@angular/core';
import { linkCodexTerms, type CodexEntry } from '@geosim/engine';

/** Text in which names that have an encyclopedia entry become buttons that open it. */
@Component({
  selector: 'app-linked-text',
  template: `@for (segment of segments(); track $index) {@if (segment.entryId; as id) {<button type="button" class="link-btn term" [attr.aria-label]="label(segment.text, id)" (click)="open.emit(id)">{{ segment.text }}</button>} @else {{{ segment.text }}}}`,
})
export class LinkedText {
  readonly text = input.required<string>();
  readonly entries = input<CodexEntry[]>([]);
  readonly open = output<string>();

  protected readonly segments = computed(() => linkCodexTerms(this.text(), this.entries()));

  protected label(text: string, id: string): string {
    const title = this.entries().find((e) => e.id === id)?.title ?? text;
    return `${text}: open “${title}” in the encyclopedia`;
  }
}
