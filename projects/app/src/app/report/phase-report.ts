import { afterNextRender, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { nameInText, type ContentBundle, type DivergentChoice, type FlagDivergence, type IndicatorKey, type PhaseLookBack, type Step } from '@geosim/engine';
import type { PhaseReport } from '../game/game.service';
import { formatYearMonth } from '../shared/format';
import { FamilyTreeView } from './family-tree';

const LABELS: Record<IndicatorKey, string> = {
  peace: 'Peace',
  prosperity: 'Prosperity',
  stability: 'Stability',
  freedom: 'Freedom',
  nuclearRisk: 'Nuclear risk (lower is better)',
};
const VERDICTS = { better: '▲ better', worse: '▼ worse', same: '= same' } as const;

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

@Component({
  selector: 'app-phase-report',
  imports: [FamilyTreeView],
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

      @if (report().diff.choices.length || report().diff.flags.length) {
        <h2>Where your world went its own way</h2>
        <ul class="divergences">
          @for (c of own(); track c.eventId) {
            <li>{{ month(c.date) }}: you chose “{{ c.chosenLabel }}”; history chose “{{ c.historicalLabel }}”</li>
          }
          @for (c of others(); track c.eventId) {
            <li>{{ month(c.date) }}: {{ nameOf(c.decider) }} chose “{{ c.chosenLabel }}”; in history it was “{{ c.historicalLabel }}”</li>
          }
          @for (f of report().diff.flags; track f.flag) {
            <li>{{ flagText(f) }}</li>
          }
        </ul>
      } @else {
        <p>{{ role() ? 'Your world followed history exactly.' : 'You followed history exactly.' }}</p>
      }

      @if (!persistent()) {
        <p class="banner">This browser is not keeping saves. Export your timeline to keep this world.</p>
      }

      @if (report().epilogue?.length) {
        <section class="epilogue" aria-labelledby="epilogue-title">
          <h2 id="epilogue-title">Your world in {{ endsIn() }}</h2>
          <dl>
            @for (t of report().epilogue; track t.title) {
              <dt>{{ t.title }}</dt>
              <dd>{{ t.text }}</dd>
            }
          </dl>
        </section>
      }

      @if (content(); as content) {
        <app-family-tree [content]="content" [steps]="steps()" [until]="lastPhase() ? null : (report().phaseEnd ?? null)" />
      }

      @if (lastPhase() && report().lookBack?.length) {
        <section class="look-back" aria-labelledby="look-back-title">
          <h2 id="look-back-title">Looking back: {{ years() }}</h2>
          <p>{{ summary() }}</p>
          @if (turned()) {
            <p>Under each phase stand the choices that left the deepest marks on your world.</p>
          }
          <ol>
            @for (p of report().lookBack; track p.phase) {
              <li>
                <strong>{{ p.name }}</strong> ({{ p.start.slice(0, 4) }}–{{ p.end.slice(0, 4) }}): {{ phaseText(p) }}
                @if (p.turningPoints.length) {
                  <ul>
                    @for (t of p.turningPoints; track t.eventId) {
                      <li>{{ month(t.date) }}, {{ t.eventTitle }}: “{{ t.chosenLabel }}” instead of “{{ t.historicalLabel }}”</li>
                    }
                  </ul>
                }
              </li>
            }
          </ol>
          <p>None of the people who really faced these decisions knew how they would end. History is what they chose, not the only thing that could have happened.</p>
        </section>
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

  protected readonly labels = LABELS;
  protected readonly verdicts = VERDICTS;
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
    return end ? formatYearMonth(end) : 'the end';
  });

  protected readonly summary = computed(() => {
    const phases = this.report().lookBack ?? [];
    const total = (key: 'decisions' | 'different' | 'onlyHere') => phases.reduce((sum, p) => sum + p[key], 0);
    const [decisions, different, onlyHere] = [total('decisions'), total('different'), total('onlyHere')];
    if (different === 0 && onlyHere === 0) return `You made ${count(decisions, 'decision')} and followed history every time. This is the world that people really made.`;
    const other = onlyHere === 0 ? '' : ` ${onlyHere === 1 ? 'One was' : `${onlyHere} were`} in events that history never had.`;
    return `You made ${count(decisions, 'decision')}. ${different === 0 ? 'None' : different} differed from history.${other}`;
  });

  protected readonly turned = computed(() => (this.report().lookBack ?? []).some((p) => p.turningPoints.length > 0));

  protected phaseText(p: PhaseLookBack): string {
    if (p.different === 0 && p.onlyHere === 0) return `${count(p.decisions, 'decision')}, all as in history.`;
    return `${count(p.decisions, 'decision')}, ${p.different} different from history${p.onlyHere ? `, ${p.onlyHere} in events that history never had` : ''}.`;
  }

  /** One sentence per changed fact, e.g. "New in your world: X, because of “Y” (June 1948)". */
  protected flagText(f: FlagDivergence): string {
    if (f.kind === 'lost') return `Missing from your world: ${f.description}`;
    const cause = f.cause ? `, because of “${f.cause.optionLabel}” (${formatYearMonth(f.cause.setAt)})` : '';
    return `New in your world: ${f.description}${cause}`;
  }
}
