import { afterNextRender, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { cameLater, outcomeText, ruledOut, worldChanges, type ContentBundle } from '@geosim/engine';
import type { ChoiceResult } from '../game/game.service';
import { valueChanges } from '../game/value-changes';
import { focusFromTop } from '../shared/focus';
import { passage } from '../report/family-tree';
import { formatDelta } from '../shared/format';
import { LinkedText } from '../shared/linked-text';
import { reportErrorUrl } from '../shared/report-url';
import { t } from '../i18n/language';

@Component({
  selector: 'app-result-panel',
  imports: [LinkedText],
  template: `
    <section class="result-panel" aria-labelledby="result-title">
      <p class="kicker">{{ t().result.chose }}</p>
      <h2 id="result-title" tabindex="-1" #heading>{{ option()?.label }}</h2>
      <p>{{ outcome() }}</p>
      @if (news().length) {
        <ul class="news" [attr.aria-label]="t().result.news">
          @for (change of news(); track change.text) {
            <li [attr.class]="'news-' + change.kind">{{ change.text }}</li>
          }
        </ul>
      }
      @if (changes().length) {
        <ul class="changes">
          @for (change of changes(); track change.label) {
            <li class="change">{{ change.label }} {{ delta(change.delta) }}</li>
          }
        </ul>
      }
      @if (closed().length) {
        <div class="closed">
          <p>{{ t().result.closed(closed().length) }}</p>
          <details>
            <summary>{{ t().result.wentOn }}</summary>
            @for (text of passage(closed().slice(0, shown)); track $index) {
              <p>{{ text }}</p>
            }
            @if (closed().length > shown) {
              <details>
                <summary>{{ t().result.readOn(closed()[shown]!.date.slice(0, 4)) }}</summary>
                @for (text of passage(closed().slice(shown)); track $index) {
                  <p>{{ text }}</p>
                }
              </details>
            }
          </details>
        </div>
      }
      <div class="what-happened">
        <h3>{{ t().common.whatHappened }}</h3>
        @if (result().event.whatHappened; as whatHappened) {
          <p><app-linked-text [text]="whatHappened" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
        }
        @if (later().length) {
          <details class="earlier">
            <summary>{{ t().result.later }}</summary>
            @for (e of later(); track e.eventId) {
              <p><app-linked-text [text]="e.inShort ?? ''" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
            }
          </details>
        }
        @if (result().event.historiansDebate; as debate) {
          <h3>{{ t().common.debate }}</h3>
          <p><app-linked-text [text]="debate" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
        }
        @if (result().event.sources.length) {
          <ul class="sources">
            @for (source of result().event.sources; track source.citation) {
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
        <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">{{ t().common.reportError }}</a></p>
      </div>
      <button type="button" class="primary" (click)="continued.emit()">{{ t().common.continue }}</button>
    </section>
  `,
})
export class ResultPanel {
  protected readonly t = t;
  readonly result = input.required<ChoiceResult>();
  readonly content = input.required<ContentBundle>();
  readonly continued = output<void>();
  readonly openCodex = output<string>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => focusFromTop(this.heading().nativeElement));
  }

  protected readonly option = computed(() => this.result().event.options.find((o) => o.id === this.result().optionId));
  /** The outcome as it played out in the player's world (an option can turn out differently there). */
  protected readonly outcome = computed(() => {
    const option = this.option();
    return option ? outcomeText(option, this.result().after.log.at(-1)?.branch) : '';
  });
  /** What the map shows as well, in words. */
  protected readonly news = computed(() => worldChanges(this.content(), this.result().before, this.result().after));
  protected readonly changes = computed(() => valueChanges(this.result().before, this.result().after, this.content()));
  /** Events of history that this choice has ruled out, if everything else goes as it did. */
  protected readonly closed = computed(() => ruledOut(this.content(), this.result()));
  /** What the event led to in history, unless the choice has just ruled it out: then it is told above. */
  protected readonly later = computed(() => {
    const gone = new Set(this.closed().map((e) => e.eventId));
    return cameLater(this.content(), this.result().event).filter((e) => !gone.has(e.eventId));
  });
  protected readonly shown = 4;
  protected readonly passage = passage;
  protected readonly reportUrl = computed(() => reportErrorUrl(this.content().version, this.result().event));
  protected readonly delta = formatDelta;
}
