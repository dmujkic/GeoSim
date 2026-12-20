import { Component, computed, input, linkedSignal, output } from '@angular/core';
import type { CountryInfo, EventDef, OptionDef } from '@geosim/engine';

const INTERACTIVE = new Set(['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT']);

@Component({
  selector: 'app-event-window',
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <section class="event-window" [class.expanded]="expanded()" role="region" aria-labelledby="event-title">
      <header class="ew-head">
        <div>
          @if (isDraft()) {
            <span class="badge-draft">Draft</span>
          }
          <h2 id="event-title">{{ event().title }}</h2>
          @if (deciderName(); as name) {
            <p class="decider">You decide as: <strong>{{ name }}</strong></p>
          }
        </div>
        <button type="button" class="icon-btn" (click)="toggle()" [attr.aria-label]="expanded() ? 'Back to the map' : 'Read the full context'">
          {{ expanded() ? '⤡' : '⤢' }}
        </button>
      </header>

      <p class="summary">{{ event().summary }}</p>

      @if (expanded()) {
        @if (event().context; as context) {
          <h3>Why now?</h3>
          <p>{{ context.whyNow }}</p>
          <h3>Key people</h3>
          <p>{{ context.actors.join(' · ') }}</p>
          @if (context.background) {
            <h3>Background</h3>
            <p>{{ context.background }}</p>
          }
        }
        @if (event().historiansDebate; as debate) {
          <h3>Historians debate</h3>
          <p>{{ debate }}</p>
        }
        <h3>Your options</h3>
      }

      <ol class="options">
        @for (option of event().options; track option.id; let i = $index) {
          <li>
            <button type="button" class="option" (click)="ask(option)">
              <span class="key">{{ i + 1 }}</span>
              <span class="label">{{ option.label }}</span>
              @if (showHistorical() && option.historical) {
                <span class="historical">Historical</span>
              } @else if (option.plausibility === 'speculative') {
                <span class="speculative">What if</span>
              }
            </button>
            @if (expanded()) {
              <p class="option-desc">{{ option.description }}</p>
              @if (option.proposedBy) {
                <p class="proposed">Proposed by {{ option.proposedBy }}</p>
              }
              @if (option.plausibilityNote) {
                <p class="note">{{ option.plausibilityNote }}</p>
              }
            }
          </li>
        }
      </ol>

      @if (expanded()) {
        @if (event().sources.length) {
          <h3>Sources</h3>
          <ul class="sources">
            @for (source of event().sources; track source.citation) {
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
      } @else {
        <button type="button" class="link-btn" (click)="toggle()">Read the full context ⤢</button>
      }

      @if (pending(); as option) {
        <div class="confirm" role="alertdialog" aria-labelledby="confirm-title">
          <p id="confirm-title">Decide: <strong>{{ option.label }}</strong>?</p>
          <p class="hint">This choice can't be undone.</p>
          <div class="confirm-actions">
            <button type="button" class="primary" (click)="confirm()">Confirm</button>
            <button type="button" class="secondary" (click)="cancel()">Cancel</button>
          </div>
        </div>
      }
    </section>
  `,
})
export class EventWindow {
  readonly event = input.required<EventDef>();
  readonly countries = input<CountryInfo[]>([]);
  readonly showHistorical = input(false);
  readonly chose = output<string>();

  protected readonly expanded = linkedSignal<EventDef, boolean>({ source: this.event, computation: () => false });
  protected readonly pending = linkedSignal<EventDef, OptionDef | null>({ source: this.event, computation: () => null });

  protected readonly deciderName = computed(() => {
    const id = this.event().decider;
    return id ? (this.countries().find((c) => c.id === id)?.name ?? id) : null;
  });
  protected readonly isDraft = computed(() => this.event().review.status === 'draft');

  protected toggle(): void {
    this.expanded.update((v) => !v);
  }

  protected ask(option: OptionDef): void {
    this.pending.set(option);
  }

  protected cancel(): void {
    this.pending.set(null);
  }

  protected confirm(): void {
    const option = this.pending();
    if (!option) return;
    this.pending.set(null);
    this.chose.emit(option.id);
  }

  protected onKey(e: KeyboardEvent): void {
    const target = e.target instanceof HTMLElement ? e.target : null;
    const onControl = target !== null && INTERACTIVE.has(target.tagName);
    if (e.key === 'Escape') {
      if (this.pending()) this.cancel();
      else if (this.expanded()) this.expanded.set(false);
      return;
    }
    if (onControl) return;
    if (this.pending()) {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.confirm();
      }
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      this.toggle();
      return;
    }
    const n = Number(e.key);
    const option = Number.isInteger(n) && n >= 1 ? this.event().options[n - 1] : undefined;
    if (option) this.ask(option);
  }
}
