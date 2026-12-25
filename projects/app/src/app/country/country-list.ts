import { Component, computed, input, output } from '@angular/core';
import type { CountryInfo } from '@geosim/engine';
import { language } from '../i18n/language';

@Component({
  selector: 'app-country-list',
  template: `
    <ul class="country-list">
      @for (country of sorted(); track country.id) {
        <li><button type="button" class="link-btn" (click)="selected.emit(country.id)">{{ country.name }}</button></li>
      }
    </ul>
  `,
})
export class CountryList {
  readonly countries = input.required<CountryInfo[]>();
  readonly selected = output<string>();

  protected readonly sorted = computed(() => [...this.countries()].sort((a, b) => a.name.localeCompare(b.name, language())));
}
