import { Component, inject } from '@angular/core';
import { SettingsService, TEXT_SIZES } from './settings.service';

@Component({
  selector: 'app-settings-panel',
  template: `
    <fieldset class="setting">
      <legend>Text size</legend>
      @for (size of sizes; track size.id) {
        <label><input type="radio" name="text-size" [checked]="service.settings().textSize === size.id" (change)="service.update({ textSize: size.id })" /> {{ size.label }}</label>
      }
    </fieldset>
    <div class="setting">
      <label><input type="checkbox" [checked]="service.settings().showHistorical" (change)="toggleHistorical($event)" /> Show which option history took, before I choose</label>
      <p class="hint">Off by default, so you decide without knowing what really happened.</p>
    </div>
    @if (!service.persistent) {
      <p class="banner">This browser does not keep settings, so they last until you close the page.</p>
    }
  `,
})
export class SettingsPanel {
  protected readonly service = inject(SettingsService);
  protected readonly sizes = TEXT_SIZES;

  protected toggleHistorical(e: Event): void {
    this.service.update({ showHistorical: (e.target as HTMLInputElement).checked });
  }
}
