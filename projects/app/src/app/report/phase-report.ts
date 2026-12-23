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
          <tr>
            <th scope="col">Indicator</th>
            <th scope="col">Your world</th>
            <th scope="col">History</th>
            <th scope="col">Compared with history</th>
          </tr>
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
        <h2>Where your world went its own way</h2>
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

      @if (report().countries.length) {
        <h2>Whose lives changed most</h2>
        <ul class="country-differences">
          @for (c of report().countries; track c.name) {
            <li>
              <strong>{{ c.name }}</strong>:
              @for (v of c.values; track v.key; let last = $last) {
                <span [class]="v.player > v.history ? 'verdict-better' : 'verdict-worse'">{{ v.key }} {{ v.player }} {{ v.player > v.history ? '▲' : '▼' }}</span> (history {{ v.history }}){{ last ? '' : ', ' }}
              }
            </li>
          }
        </ul>
      }

      @if (!persistent()) {
        <p class="banner">This browser is not keeping saves. Export your timeline to keep this world.</p>
      }

      @if (lastPhase()) {
        <p class="game-end banner">This was the last phase: the game ends here. Replay it, or start again from any phase to try another path.</p>
      }

      <div class="report-actions">
        @if (nextPhaseName(); as next) {
          <button type="button" class="primary" (click)="continueNext.emit()">Continue to {{ next }} with my world</button>
        }
        <button type="button" [class]="nextPhaseName() ? 'secondary' : 'primary'" (click)="replay.emit()">Replay this phase</button>
        <button type="button" class="secondary" (click)="exported.emit()">Export my timeline</button>
        <button type="button" class="secondary" (click)="leave.emit()">Start screen</button>
      </div>
    </section>
  `,
})
export class PhaseReportView {
  readonly report = input.required<PhaseReport>();
  readonly nextPhaseName = input<string | null>(null);
  /** The game ends after this phase (no later phase exists, not merely none with playable events yet). */
  readonly lastPhase = input(false);
  readonly persistent = input(true);
  readonly continueNext = output<void>();
  readonly replay = output<void>();
  readonly exported = output<void>();
  readonly leave = output<void>();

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
