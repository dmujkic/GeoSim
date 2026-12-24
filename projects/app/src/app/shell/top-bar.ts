import { Component, computed, input, output } from '@angular/core';
import type { PhaseProgress } from '../game/progress';
import { formatYearMonth } from '../shared/format';

export type MenuItem = 'start' | 'family' | 'countries' | 'codex' | 'settings' | 'about';

const MENU: { id: MenuItem; label: string }[] = [
  { id: 'start', label: 'Start screen' },
  { id: 'family', label: 'Family tree' },
  { id: 'countries', label: 'Countries' },
  { id: 'codex', label: 'Encyclopedia' },
  { id: 'settings', label: 'Settings' },
  { id: 'about', label: 'About' },
];

@Component({
  selector: 'app-top-bar',
  template: `
    <header class="top-bar">
      <div>
        <span class="date">{{ month() }}</span>
        <span class="phase"> · {{ phaseName() }}</span>
        @if (progress(); as p) {
          <progress class="phase-progress" [max]="p.monthsTotal" [value]="p.monthsDone" [attr.aria-label]="'Phase progress: month ' + (p.monthsDone + 1) + ' of ' + (p.monthsTotal + 1)"></progress>
        }
      </div>
      <div class="meters">
        <span class="tension">Tension <meter min="0" max="100" low="34" high="67" optimum="0" [value]="tension()" aria-hidden="true"></meter> <span class="tension-value">{{ tension() }}/100</span></span>
        <span>Divergence {{ divergence() }}%</span>
        @if (progress(); as p) {
          <span class="decisions">{{ p.decided }} decided · about {{ p.remaining }} to go</span>
          @if (p.withHistory > 0) {
            <span class="followed">Followed history {{ p.followedHistory }} of {{ p.withHistory }}</span>
          }
        }
      </div>
      <nav class="menu" aria-label="Game menu">
        @for (item of menu; track item.id) {
          <button type="button" class="link-btn" (click)="opened.emit(item.id)">{{ item.label }}</button>
        }
      </nav>
    </header>
  `,
})
export class TopBar {
  readonly date = input.required<string>();
  readonly phaseName = input.required<string>();
  readonly tension = input.required<number>();
  readonly divergence = input.required<number>();
  readonly progress = input<PhaseProgress | null>(null);
  readonly opened = output<MenuItem>();

  protected readonly menu = MENU;
  protected readonly month = computed(() => formatYearMonth(this.date()));
}
