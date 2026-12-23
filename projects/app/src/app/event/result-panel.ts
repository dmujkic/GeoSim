import { afterNextRender, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { outcomeText, type ContentBundle } from '@geosim/engine';
import type { ChoiceResult } from '../game/game.service';
import { valueChanges } from '../game/value-changes';
import { focusFromTop } from '../shared/focus';
import { formatDelta } from '../shared/format';
import { LinkedText } from '../shared/linked-text';
import { reportErrorUrl } from '../shared/report-url';

@Component({
  selector: 'app-result-panel',
  imports: [LinkedText],
  template: `
    <section class="result-panel" aria-labelledby="result-title">
      <p class="kicker">You chose</p>
      <h2 id="result-title" tabindex="-1" #heading>{{ option()?.label }}</h2>
      <p>{{ outcome() }}</p>
      @if (changes().length) {
        <ul class="changes">
          @for (change of changes(); track change.label) {
            <li class="change">{{ change.label }} {{ delta(change.delta) }}</li>
          }
        </ul>
      }
      <div class="what-happened">
        <h3>What really happened</h3>
        @if (result().event.whatHappened; as whatHappened) {
          <p><app-linked-text [text]="whatHappened" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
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
  protected readonly changes = computed(() => valueChanges(this.result().before, this.result().after, this.content()));
  protected readonly reportUrl = computed(() => reportErrorUrl(this.content().version, this.result().event));
  protected readonly delta = formatDelta;
}
