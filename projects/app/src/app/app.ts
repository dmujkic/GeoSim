import { Component } from '@angular/core';
import { formatYearMonth } from './shared/format';
import { compareIds } from '@geosim/engine';

@Component({
  selector: 'app-root',
  template: `<p>GeoSim {{ start }} {{ order }}</p>`,
})
export class App {
  protected readonly start = formatYearMonth('1945-09');
  protected readonly order = compareIds('a', 'b');
}
