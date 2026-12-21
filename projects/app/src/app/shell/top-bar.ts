import { Component, computed, input, output } from '@angular/core';
import { formatYearMonth } from '../shared/format';

export type MenuItem = 'start' | 'countries' | 'codex' | 'settings' | 'about';

const MENU: { id: MenuItem; label: string }[] = [
  { id: 'start', label: 'Start screen' },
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
      </div>
      <div class="meters">
        <span class="tension">Tension <meter min="0" max="100" low="34" high="67" optimum="0" [value]="tension()" aria-hidden="true"></meter> <span class="tension-value">{{ tension() }}/100</span></span>
        <span>Divergence {{ divergence() }}%</span>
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
  readonly opened = output<MenuItem>();

  protected readonly menu = MENU;
  protected readonly month = computed(() => formatYearMonth(this.date()));
}
