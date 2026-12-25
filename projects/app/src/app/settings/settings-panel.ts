import { Component, inject } from '@angular/core';
import { SettingsService, TEXT_SIZES } from './settings.service';
import { LANGUAGES, t } from '../i18n/language';

@Component({
  selector: 'app-settings-panel',
  template: `
    <fieldset class="setting">
      <legend>{{ t().settings.language }}</legend>
      @for (l of languages; track l.id) {
        <label [attr.lang]="l.id"><input type="radio" name="settings-language" [checked]="service.settings().language === l.id" (change)="service.update({ language: l.id })" /> {{ l.name }}</label>
      }
    </fieldset>
    <fieldset class="setting">
      <legend>{{ t().settings.textSize }}</legend>
      @for (size of sizes; track size.id) {
        <label><input type="radio" name="text-size" [checked]="service.settings().textSize === size.id" (change)="service.update({ textSize: size.id })" /> {{ t().settings.sizes[size.id] }}</label>
      }
    </fieldset>
    <div class="setting">
      <label><input type="checkbox" [checked]="service.settings().showHistorical" (change)="toggleHistorical($event)" /> {{ t().settings.showHistorical }}</label>
      <p class="hint">{{ t().settings.showHistoricalHint }}</p>
    </div>
    @if (!service.persistent) {
      <p class="banner">{{ t().settings.notPersistent }}</p>
    }
  `,
})
export class SettingsPanel {
  protected readonly t = t;
  protected readonly service = inject(SettingsService);
  protected readonly sizes = TEXT_SIZES;
  protected readonly languages = LANGUAGES;

  protected toggleHistorical(e: Event): void {
    this.service.update({ showHistorical: (e.target as HTMLInputElement).checked });
  }
}
