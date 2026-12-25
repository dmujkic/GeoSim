import { Component, input, output } from '@angular/core';
import { formatYearMonth } from '../shared/format';
import type { CountryDetails } from './country-details';
import { t } from '../i18n/language';

@Component({
  selector: 'app-country-panel',
  template: `
    @if (details().state; as s) {
      <dl class="country-values">
        <dt>{{ t().country.bloc }}</dt><dd>{{ t().blocs[s.alignment] }} ({{ s.alignmentStrength }}/100)</dd>
        <dt>{{ t().country.government }}</dt><dd>{{ details().government }}</dd>
        <dt>{{ t().country.stability }}</dt><dd>{{ s.stability }}/100</dd>
        <dt>{{ t().country.economy }}</dt><dd>{{ s.economy }}/100</dd>
        <dt>{{ t().country.military }}</dt><dd>{{ s.military }}/100</dd>
        <dt>{{ t().country.freedom }}</dt><dd>{{ s.freedom }}/100</dd>
        <dt>{{ t().country.population }}</dt><dd>{{ t().country.millions(s.population) }}</dd>
        <dt>{{ t().country.nuclear }}</dt><dd>{{ s.nuclear ? t().country.yes : t().country.no }}</dd>
      </dl>
    } @else {
      <p>{{ t().country.untracked }}</p>
    }
    <h3>{{ t().country.recent }}</h3>
    @if (details().events.length) {
      <ul class="country-events">
        @for (line of details().events; track $index) {
          <li>{{ month(line.date) }}: {{ line.title }} — {{ line.choice }}</li>
        }
      </ul>
    } @else {
      <p>{{ t().country.none }}</p>
    }
    <button type="button" class="link-btn" (click)="back.emit()">{{ t().country.all }}</button>
  `,
})
export class CountryPanel {
  protected readonly t = t;
  readonly details = input.required<CountryDetails>();
  readonly back = output<void>();

  protected readonly month = formatYearMonth;
}
