import { afterNextRender, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { nameInText, type ContentBundle, type DivergentChoice, type FlagDivergence, type IndicatorKey, type PhaseLookBack, type Step } from '@geosim/engine';
import type { PhaseReport } from '../game/game.service';
import { formatYearMonth } from '../shared/format';
import { FamilyTreeView } from './family-tree';
import { t } from '../i18n/language';

@Component({
  selector: 'app-phase-report',
  imports: [FamilyTreeView],
  template: `
    <section class="phase-report" aria-labelledby="report-title">
      <h1 id="report-title" tabindex="-1" #heading>{{ t().report.title(report().phaseName) }}</h1>
      <p>{{ t().report.divergence(report().divergence) }}</p>

      <table class="indicators">
        <thead>
          <tr>
            <th scope="col">{{ t().report.columns.indicator }}</th>
            <th scope="col">{{ t().report.columns.yours }}</th>
            <th scope="col">{{ t().report.columns.history }}</th>
            <th scope="col">{{ t().report.columns.compared }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of report().indicators; track row.key) {
            <tr>
              <td>{{ t().report.indicators[row.key] }}</td>
              <td>{{ row.player }}</td>
              <td>{{ row.history }}</td>
              <td [class]="'verdict-' + row.verdict">{{ t().report.verdicts[row.verdict] }}</td>
            </tr>
          }
        </tbody>
      </table>

      @if (report().countries.length) {
        <h2>{{ t().report.lives }}</h2>
        <ul class="country-differences">
          @for (c of report().countries; track c.name) {
            <li>
              <strong>{{ c.name }}</strong>:
              @for (v of c.values; track v.key; let last = $last) {
                <span [class]="v.player > v.history ? 'verdict-better' : 'verdict-worse'">{{ t().report.values[v.key] ?? v.key }} {{ v.player }} {{ v.player > v.history ? '▲' : '▼' }}</span> {{ t().report.historyHad(v.history) }}{{ last ? '' : ', ' }}
              }
            </li>
          }
        </ul>
      }

      @if (report().diff.choices.length || report().diff.flags.length) {
        <h2>{{ t().report.ownWay }}</h2>
        <ul class="divergences">
          @for (c of own(); track c.eventId) {
            <li>{{ t().report.youChose(month(c.date), c.chosenLabel, c.historicalLabel) }}</li>
          }
          @for (c of others(); track c.eventId) {
            <li>{{ t().report.otherChose(month(c.date), nameOf(c.decider), c.chosenLabel, c.historicalLabel) }}</li>
          }
          @for (f of report().diff.flags; track f.flag) {
            <li>{{ flagText(f) }}</li>
          }
        </ul>
      } @else {
        <p>{{ t().report.exactly(role() !== undefined) }}</p>
      }

      @if (!persistent()) {
        <p class="banner">{{ t().report.exportToKeep }}</p>
      }

      @if (report().epilogue?.length) {
        <section class="epilogue" aria-labelledby="epilogue-title">
          <h2 id="epilogue-title">{{ t().report.worldIn(endsIn()) }}</h2>
          <dl>
            @for (topic of report().epilogue; track topic.title) {
              <dt>{{ topic.title }}</dt>
              <dd>{{ topic.text }}</dd>
            }
          </dl>
        </section>
      }

      @if (content(); as content) {
        <app-family-tree [content]="content" [steps]="steps()" [until]="lastPhase() ? null : (report().phaseEnd ?? null)" />
      }

      @if (lastPhase() && report().lookBack?.length) {
        <section class="look-back" aria-labelledby="look-back-title">
          <h2 id="look-back-title">{{ t().report.lookBack(years()) }}</h2>
          <p>{{ summary() }}</p>
          @if (turned()) {
            <p>{{ t().report.marks }}</p>
          }
          <ol>
            @for (p of report().lookBack; track p.phase) {
              <li>
                <strong>{{ p.name }}</strong> ({{ p.start.slice(0, 4) }}–{{ p.end.slice(0, 4) }}): {{ phaseText(p) }}
                @if (p.turningPoints.length) {
                  <ul>
                    @for (turn of p.turningPoints; track turn.eventId) {
                      <li>{{ t().report.turning(month(turn.date), turn.eventTitle, turn.chosenLabel, turn.historicalLabel) }}</li>
                    }
                  </ul>
                }
              </li>
            }
          </ol>
          <p>{{ t().report.nobodyKnew }}</p>
        </section>
      }

      @if (lastPhase()) {
        <p class="game-end banner">{{ t().report.gameEnd }}</p>
      }

      <div class="report-actions">
        @if (nextPhaseName(); as next) {
          <button type="button" class="primary" (click)="continueNext.emit()">{{ t().report.continueTo(next) }}</button>
        }
        <button type="button" [class]="nextPhaseName() ? 'secondary' : 'primary'" (click)="replay.emit()">{{ t().report.replay }}</button>
        <button type="button" class="secondary" (click)="exported.emit()">{{ t().report.export }}</button>
        <button type="button" class="secondary" (click)="leave.emit()">{{ t().report.start }}</button>
      </div>
    </section>
  `,
})
export class PhaseReportView {
  protected readonly t = t;
  readonly report = input.required<PhaseReport>();
  readonly nextPhaseName = input<string | null>(null);
  /** The game ends after this phase (no later phase exists, not merely none with playable events yet). */
  readonly lastPhase = input(false);
  readonly persistent = input(true);
  /** For the family tree; without the content there is none. */
  readonly content = input<ContentBundle | null>(null);
  readonly steps = input<Step[]>([]);
  /** The one country played, if not every one. */
  readonly role = input<string | undefined>(undefined);
  readonly continueNext = output<void>();
  readonly replay = output<void>();
  readonly exported = output<void>();
  readonly leave = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected readonly month = formatYearMonth;

  private readonly byOthers = (c: DivergentChoice) => this.role() !== undefined && c.decider !== undefined && c.decider !== this.role();
  protected readonly own = computed(() => this.report().diff.choices.filter((c) => !this.byOthers(c)));
  /** What the other countries did otherwise than in history. */
  protected readonly others = computed(() => this.report().diff.choices.filter(this.byOthers));
  protected nameOf(id: string | undefined): string {
    const country = this.content()?.countries.find((c) => c.id === id);
    return country ? nameInText(country, { flags: [] }) : (id ?? '');
  }

  protected readonly years = computed(() => {
    const phases = this.report().lookBack ?? [];
    return phases.length ? `${phases[0]!.start.slice(0, 4)}–${phases.at(-1)!.end.slice(0, 4)}` : '';
  });

  protected readonly endsIn = computed(() => {
    const end = this.report().phaseEnd;
    return end ? formatYearMonth(end) : null;
  });

  protected readonly summary = computed(() => {
    const phases = this.report().lookBack ?? [];
    const total = (key: 'decisions' | 'different' | 'onlyHere') => phases.reduce((sum, p) => sum + p[key], 0);
    return t().report.summary(total('decisions'), total('different'), total('onlyHere'));
  });

  protected readonly turned = computed(() => (this.report().lookBack ?? []).some((p) => p.turningPoints.length > 0));

  protected phaseText(p: PhaseLookBack): string {
    return t().report.phase(p.decisions, p.different, p.onlyHere);
  }

  /** One sentence per changed fact, e.g. "New in your world: X, because of “Y” (June 1948)". */
  protected flagText(f: FlagDivergence): string {
    if (f.kind === 'lost') return t().report.missing(f.description);
    return t().report.gained(f.description, f.cause ? { option: f.cause.optionLabel, month: formatYearMonth(f.cause.setAt) } : null);
  }
}
