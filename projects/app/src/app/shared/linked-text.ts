import { Component, computed, input, output } from '@angular/core';
import { linkCodexTerms, type CodexEntry } from '@geosim/engine';

/**
 * Text in which names that have an encyclopedia entry become links that open it. Inline links (not
 * buttons, which wrap like blocks) keep a name and a following "'s" on the same line.
 */
@Component({
  selector: 'app-linked-text',
  template: `@for (segment of segments(); track $index) {@if (segment.entryId; as id) {<a class="term" [href]="'#codex-' + id" [attr.aria-label]="label(segment.text, id)" (click)="$event.preventDefault(); open.emit(id)">{{ segment.text }}</a>} @else {{{ segment.text }}}}`,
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
