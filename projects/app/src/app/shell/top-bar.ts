import { Component, computed, input } from '@angular/core';
import { formatYearMonth } from '../shared/format';

@Component({
  selector: 'app-top-bar',
  template: `
    <header class="top-bar">
      <div>
        <span class="date">{{ month() }}</span>
        <span class="phase"> · {{ phaseName() }}</span>
      </div>
      <div class="meters">
        <label>Tension <meter min="0" max="100" low="34" high="67" optimum="0" [value]="tension()" [attr.aria-valuenow]="tension()"></meter></label>
        <span>Divergence {{ divergence() }}%</span>
      </div>
    </header>
  `,
})
export class TopBar {
  readonly date = input.required<string>();
  readonly phaseName = input.required<string>();
  readonly tension = input.required<number>();
  readonly divergence = input.required<number>();

  protected readonly month = computed(() => formatYearMonth(this.date()));
}
