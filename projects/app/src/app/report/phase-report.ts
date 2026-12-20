import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';
import type { FlagDivergence, IndicatorKey } from '@geosim/engine';
import type { PhaseReport } from '../game/game.service';
import { formatYearMonth } from '../shared/format';

const LABELS: Record<IndicatorKey, string> = {
  peace: 'Peace',
  prosperity: 'Prosperity',
  stability: 'Stability',
  freedom: 'Freedom',
  nuclearRisk: 'Nuclear risk (lower is better)',
};
const VERDICTS = { better: '▲ better', worse: '▼ worse', same: '= same' } as const;

@Component({
  selector: 'app-phase-report',
  template: `
    <section class="phase-report" aria-labelledby="report-title">
      <h1 id="report-title" tabindex="-1" #heading>{{ report().phaseName }}: your world vs. history</h1>
      <p>Divergence from history: {{ report().divergence }}%</p>

      <table class="indicators">
        <thead>
          <tr><th>Indicator</th><th>Your world</th><th>History</th><th></th></tr>
        </thead>
        <tbody>
          @for (row of report().indicators; track row.key) {
            <tr>
              <td>{{ labels[row.key] }}</td>
              <td>{{ row.player }}</td>
              <td>{{ row.history }}</td>
              <td [class]="'verdict-' + row.verdict">{{ verdicts[row.verdict] }}</td>
            </tr>
          }
        </tbody>
      </table>

      @if (report().diff.choices.length || report().diff.flags.length) {
        <h3>Where your world went its own way</h3>
        <ul class="divergences">
          @for (c of report().diff.choices; track c.eventId) {
            <li>{{ month(c.date) }}: you chose “{{ c.chosenLabel }}”; history chose “{{ c.historicalLabel }}”</li>
          }
          @for (f of report().diff.flags; track f.flag) {
            <li>{{ flagText(f) }}</li>
          }
        </ul>
      } @else {
        <p>You followed history exactly.</p>
      }

      <button type="button" class="primary" (click)="restart.emit()">Play this phase again</button>
    </section>
  `,
})
export class PhaseReportView {
  readonly report = input.required<PhaseReport>();
  readonly restart = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected readonly labels = LABELS;
  protected readonly verdicts = VERDICTS;
  protected readonly month = formatYearMonth;

  /** One sentence per changed fact, e.g. "New in your world: X, because of “Y” (June 1948)". */
  protected flagText(f: FlagDivergence): string {
    if (f.kind === 'lost') return `Missing from your world: ${f.description}`;
    const cause = f.cause ? `, because of “${f.cause.optionLabel}” (${formatYearMonth(f.cause.setAt)})` : '';
    return `New in your world: ${f.description}${cause}`;
  }
}
