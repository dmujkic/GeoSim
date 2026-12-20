import { afterNextRender, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import type { ContentBundle } from '@geosim/engine';
import { REPORT_ISSUE_URL } from '../config';
import type { ChoiceResult } from '../game/game.service';
import { valueChanges } from '../game/value-changes';
import { formatDelta } from '../shared/format';

@Component({
  selector: 'app-result-panel',
  template: `
    <section class="result-panel" aria-labelledby="result-title">
      <h3>You chose</h3>
      <h2 id="result-title" tabindex="-1" #heading>{{ option()?.label }}</h2>
      <p>{{ option()?.outcomeText }}</p>
      @if (changes().length) {
        <ul class="changes">
          @for (change of changes(); track change.label) {
            <li class="change">{{ change.label }} {{ delta(change.delta) }}</li>
          }
        </ul>
      }
      <div class="what-happened">
        <h3>What really happened</h3>
        <p>{{ result().event.whatHappened }}</p>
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
        <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">Report an error</a></p>
      </div>
      <button type="button" class="primary" (click)="continued.emit()">Continue</button>
    </section>
  `,
})
export class ResultPanel {
  readonly result = input.required<ChoiceResult>();
  readonly content = input.required<ContentBundle>();
  readonly continued = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected readonly option = computed(() => this.result().event.options.find((o) => o.id === this.result().optionId));
  protected readonly changes = computed(() => valueChanges(this.result().before, this.result().after, this.content()));
  protected readonly reportUrl = computed(() => {
    const event = this.result().event;
    const title = encodeURIComponent(`Content error: ${event.title}`);
    const body = encodeURIComponent(`Event: ${event.id}\nContent version: ${this.content().version}\n\nWhat is wrong:\n`);
    return `${REPORT_ISSUE_URL}?title=${title}&body=${body}`;
  });
  protected readonly delta = formatDelta;
}
