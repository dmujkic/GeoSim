import { Component, ElementRef, afterRenderEffect, computed, inject, input, linkedSignal, untracked } from '@angular/core';
import type { CodexEntry } from '@geosim/engine';

const KINDS: { kind: CodexEntry['kind']; label: string; singular: string }[] = [
  { kind: 'person', label: 'People', singular: 'Person' },
  { kind: 'term', label: 'Terms', singular: 'Term' },
  { kind: 'organization', label: 'Organizations', singular: 'Organization' },
  { kind: 'place', label: 'Places', singular: 'Place' },
];

@Component({
  selector: 'app-codex-panel',
  template: `
    @if (selected(); as entry) {
      <button type="button" class="link-btn" (click)="selectedId.set(null)">← All entries</button>
      <article class="codex-entry">
        <h3 tabindex="-1">{{ entry.title }}</h3>
        <p class="codex-kind">{{ kindLabel(entry.kind) }}</p>
        <p>{{ entry.body }}</p>
        @if (entry.sources?.length) {
          <ul class="sources">
            @for (source of entry.sources; track source.citation) {
              <li>
                @if (source.url) {
                  <a [href]="source.url" target="_blank" rel="noopener">{{ source.citation }}</a>
                } @else {
                  {{ source.citation }}
                }
              </li>
            }
          </ul>
        }
      </article>
    } @else {
      @if (!entries().length) {
        <p>No encyclopedia entries yet.</p>
      }
      @for (group of groups(); track group.kind) {
        <h3>{{ group.label }}</h3>
        <ul class="codex-list">
          @for (entry of group.entries; track entry.id) {
            <li><button type="button" class="link-btn" [attr.data-entry]="entry.id" (click)="selectedId.set(entry.id)">{{ entry.title }}</button></li>
          }
        </ul>
      }
    }
  `,
})
export class CodexPanel {
  readonly entries = input.required<CodexEntry[]>();
  readonly entryId = input<string | null>(null);

  protected readonly selectedId = linkedSignal(() => this.entryId());
  protected readonly selected = computed(() => this.entries().find((e) => e.id === this.selectedId()) ?? null);
  protected readonly groups = computed(() =>
    KINDS.map((k) => ({
      ...k,
      entries: this.entries()
        .filter((e) => e.kind === k.kind)
        .sort((a, b) => a.title.localeCompare(b.title, 'en')),
    })).filter((g) => g.entries.length > 0),
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private lastOpened: string | null = null;
  private firstRender = true;

  constructor() {
    // Opening an entry focuses its title; going back focuses the entry's button in the list.
    afterRenderEffect(() => {
      const entry = this.selected();
      untracked(() => {
        const first = this.firstRender;
        this.firstRender = false;
        if (entry) {
          this.lastOpened = entry.id;
          if (!first) this.host.nativeElement.querySelector<HTMLElement>('.codex-entry h3')?.focus();
        } else if (this.lastOpened) {
          this.host.nativeElement.querySelector<HTMLElement>(`button[data-entry="${this.lastOpened}"]`)?.focus();
        }
      });
    });
  }

  protected kindLabel(kind: CodexEntry['kind']): string {
    return KINDS.find((k) => k.kind === kind)?.singular ?? kind;
  }
}
