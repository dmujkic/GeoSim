import { afterRenderEffect, Component, computed, ElementRef, input, output, signal, untracked, viewChild } from '@angular/core';
import { nameInText, outcomeText, type ContentBundle } from '@geosim/engine';
import type { OthersReport } from '../game/game.service';
import { focusFromTop } from '../shared/focus';
import { formatYearMonth } from '../shared/format';
import { LinkedText } from '../shared/linked-text';
import { reportErrorUrl } from '../shared/report-url';

/** What other countries have decided while the player's had nothing to decide, with everything their events teach. */
@Component({
  selector: 'app-reports-panel',
  imports: [LinkedText],
  template: `
    <section class="reports-panel" aria-labelledby="reports-title">
      <h2 id="reports-title" tabindex="-1" #heading>Meanwhile in the world</h2>
      @for (item of items(); track item.id) {
        <article class="report" [attr.aria-labelledby]="'report-' + $index">
          <p class="kicker">{{ month(item.date) }} · {{ item.country }}</p>
          <h3 [id]="'report-' + $index">{{ item.event.title }}</h3>
          <p class="decided"><strong>{{ item.label }}.</strong> {{ item.outcome }}</p>
          <details>
            <summary>Read more about it</summary>
            <p>{{ item.event.summary }}</p>
            @if (item.event.context; as context) {
              <h4>Why now?</h4>
              <p><app-linked-text [text]="context.whyNow" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
              @if (context.background; as background) {
                <h4>Background</h4>
                <p><app-linked-text [text]="background" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
              }
            }
            <h4>What else could have been done</h4>
            <ul>
              @for (option of item.others; track option.id) {
                <li><strong>{{ option.label }}</strong>: {{ option.description }}</li>
              }
            </ul>
            @if (item.event.whatHappened; as whatHappened) {
              <h4>What really happened</h4>
              <p><app-linked-text [text]="whatHappened" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
            }
            @if (item.event.historiansDebate; as debate) {
              <h4>Historians debate</h4>
              <p><app-linked-text [text]="debate" [entries]="content().codex" (open)="openCodex.emit($event)" /></p>
            }
            @if (item.event.sources.length) {
              <h4>Sources</h4>
              <ul class="sources">
                @for (source of item.event.sources; track source.citation) {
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
            <p><a class="report-error" [href]="item.errorUrl" target="_blank" rel="noopener">Report an error</a></p>
          </details>
          @if (item.answer; as answer) {
            <fieldset class="answer">
              <legend>This touches your country. Your answer:</legend>
              <label><input type="radio" [name]="'answer-' + $index" [checked]="!answers()[item.id]" (change)="setAnswer(item.id, null)" /> Let it pass</label>
              @for (option of answer.options; track option.id) {
                <label><input type="radio" [name]="'answer-' + $index" [checked]="answers()[item.id] === option.id" (change)="setAnswer(item.id, option.id)" /> <strong>{{ option.label }}.</strong> {{ option.description }}</label>
              }
            </fieldset>
          }
        </article>
      }
      <button type="button" class="primary" (click)="continued.emit(answers())">Continue</button>
    </section>
  `,
})
export class ReportsPanel {
  readonly reports = input.required<OthersReport[]>();
  readonly content = input.required<ContentBundle>();
  /** The answers given, by the id of the answered event. */
  readonly continued = output<Record<string, string>>();
  readonly openCodex = output<string>();

  protected readonly answers = signal<Record<string, string>>({});
  protected readonly month = formatYearMonth;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterRenderEffect(() => {
      this.reports();
      untracked(() => {
        this.answers.set({});
        focusFromTop(this.heading().nativeElement);
      });
    });
  }

  protected readonly items = computed(() =>
    this.reports().map(({ event, optionId, before, after, answer }) => {
      const option = event.options.find((o) => o.id === optionId)!;
      const country = this.content().countries.find((c) => c.id === event.decider);
      const name = country ? nameInText(country, after) : (event.decider ?? '');
      return {
        id: event.id,
        event,
        answer,
        date: before.date,
        country: name.charAt(0).toUpperCase() + name.slice(1),
        label: option.label.replace(/[.]$/, ''),
        outcome: outcomeText(option, after.log.at(-1)?.branch),
        others: event.options.filter((o) => o !== option),
        errorUrl: reportErrorUrl(this.content().version, event),
      };
    }),
  );

  protected setAnswer(eventId: string, optionId: string | null): void {
    this.answers.update(({ [eventId]: _old, ...rest }) => (optionId === null ? rest : { ...rest, [eventId]: optionId }));
  }
}
