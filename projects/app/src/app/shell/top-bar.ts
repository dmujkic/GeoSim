import { Component, computed, input, output } from '@angular/core';
import type { PhaseProgress } from '../game/progress';
import { formatYearMonth } from '../shared/format';
import { t } from '../i18n/language';

export type MenuItem = 'start' | 'family' | 'countries' | 'codex' | 'settings' | 'about';

const MENU: MenuItem[] = ['start', 'family', 'countries', 'codex', 'settings', 'about'];

@Component({
  selector: 'app-top-bar',
  template: `
    <header class="top-bar">
      <div>
        <span class="date">{{ month() }}</span>
        <span class="phase"> · {{ phaseName() }}</span>
        @if (progress(); as p) {
          <progress class="phase-progress" [max]="p.monthsTotal" [value]="p.monthsDone" [attr.aria-label]="t().top.progress(p.monthsDone + 1, p.monthsTotal + 1)"></progress>
        }
      </div>
      <div class="meters">
        <span class="tension">{{ t().top.tension }} <meter min="0" max="100" low="34" high="67" optimum="0" [value]="tension()" aria-hidden="true"></meter> <span class="tension-value">{{ tension() }}/100</span></span>
        <span>{{ t().top.divergence(divergence()) }}</span>
        @if (progress(); as p) {
          <span class="decisions">{{ t().top.decided(p.decided, p.remaining) }}</span>
          @if (p.withHistory > 0) {
            <span class="followed">{{ t().top.followed(p.followedHistory, p.withHistory) }}</span>
          }
        }
      </div>
      <nav class="menu" [attr.aria-label]="t().top.menu">
        @for (item of menu; track item) {
          <button type="button" class="link-btn" (click)="opened.emit(item)">{{ t().menu[item] }}</button>
        }
      </nav>
    </header>
  `,
})
export class TopBar {
  protected readonly t = t;
  readonly date = input.required<string>();
  readonly phaseName = input.required<string>();
  readonly tension = input.required<number>();
  readonly divergence = input.required<number>();
  readonly progress = input<PhaseProgress | null>(null);
  readonly opened = output<MenuItem>();

  protected readonly menu = MENU;
  protected readonly month = computed(() => formatYearMonth(this.date()));
}
