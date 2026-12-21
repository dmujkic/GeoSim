import { Component, input, output } from '@angular/core';
import type { Alignment } from '@geosim/engine';
import { formatYearMonth } from '../shared/format';
import type { CountryDetails } from './country-details';

const BLOCS: Record<Alignment, string> = { west: 'West', east: 'East', nonaligned: 'Neutral / unaligned' };

@Component({
  selector: 'app-country-panel',
  template: `
    @if (details().state; as s) {
      <dl class="country-values">
        <dt>Bloc</dt><dd>{{ blocs[s.alignment] }} ({{ s.alignmentStrength }}/100)</dd>
        <dt>Government</dt><dd>{{ s.government }}</dd>
        <dt>Stability</dt><dd>{{ s.stability }}/100</dd>
        <dt>Economy</dt><dd>{{ s.economy }}/100</dd>
        <dt>Military</dt><dd>{{ s.military }}/100</dd>
        <dt>Freedom</dt><dd>{{ s.freedom }}/100</dd>
        <dt>Population</dt><dd>{{ s.population }} million</dd>
        <dt>Nuclear weapons</dt><dd>{{ s.nuclear ? 'Yes' : 'No' }}</dd>
      </dl>
    } @else {
      <p>GeoSim does not track values for this country yet.</p>
    }
    <h3>Recent events</h3>
    @if (details().events.length) {
      <ul class="country-events">
        @for (line of details().events; track $index) {
          <li>{{ month(line.date) }}: {{ line.title }} — {{ line.choice }}</li>
        }
      </ul>
    } @else {
      <p>No decided events involve this country yet.</p>
    }
    <button type="button" class="link-btn" (click)="back.emit()">All countries</button>
  `,
})
export class CountryPanel {
  readonly details = input.required<CountryDetails>();
  readonly back = output<void>();

  protected readonly blocs = BLOCS;
  protected readonly month = formatYearMonth;
}
