import { Component, computed, input, output, signal } from '@angular/core';
import { nameInText, type CountryInfo, type Language } from '@geosim/engine';
import type { StartMode } from '../game/game.service';
import { SaveList } from '../saves/save-list';
import type { SaveSummary } from '../saves/save-summary';
import { inYearMonth } from '../shared/format';
import type { PhaseChoice } from './phase-choices';
import type { MenuItem } from './top-bar';
import { LANGUAGES, language, t } from '../i18n/language';

export interface StartRequest {
  phaseId: number;
  mode: StartMode;
  fromSaveId?: string;
  /** The one country to play; without it, every one. */
  role?: string;
}

@Component({
  selector: 'app-start-screen',
  imports: [SaveList],
  template: `
    <main class="start-screen">
      <h1 tabindex="-1">GeoSim</h1>
      <p>{{ t().start.intro }}</p>
      <fieldset class="language">
        <legend>{{ t().settings.language }}</legend>
        @for (l of languages; track l.id) {
          <label [attr.lang]="l.id"><input type="radio" name="language" [checked]="language() === l.id" (change)="languageChosen.emit(l.id)" /> {{ l.name }}</label>
        }
      </fieldset>
      @if (!persistent()) {
        <p class="banner">{{ t().start.notPersistent }}</p>
      }
      @if (playable().length) {
        <fieldset class="role">
          <legend>{{ t().start.who }}</legend>
          <label><input type="radio" name="role" [checked]="role() === null" (change)="role.set(null)" /> <strong>{{ t().start.every }}</strong> {{ t().start.everyHow }}</label>
          @for (country of playable(); track country.id) {
            <label><input type="radio" name="role" [checked]="role() === country.id" (change)="role.set(country.id)" /> <strong>{{ named(country) }}.</strong> {{ t().start.oneHow }}{{ country.playNote ? ' ' + country.playNote : '' }}</label>
          }
          <p class="hint">{{ t().start.roleHint }}</p>
        </fieldset>
      }
      @for (phase of phases(); track phase.id) {
        <section class="phase-card" [attr.aria-labelledby]="'phase-' + phase.id">
          <h2 [id]="'phase-' + phase.id">{{ t().start.phase(phase.id, phase.name) }}</h2>
          @if (!phase.ready) {
            <p class="not-ready">{{ t().start.notReady }}</p>
          } @else if (phase.untranslated && t().start.otherLanguage) {
            <p class="hint">{{ t().start.otherLanguage }}</p>
          }
          <div class="phase-actions">
            <button type="button" class="primary" [disabled]="!phase.ready" (click)="begin(phase)">
              {{ t().start.begin(phase.id === firstId(), month(phase.start)) }}
            </button>
            @if (phase.id !== firstId()) {
              <button type="button" class="secondary" [disabled]="!phase.ready || !phase.continueFrom" (click)="continueWorld(phase)">{{ t().start.continueWorld }}</button>
            }
          </div>
          @if (phase.id !== firstId() && phase.ready && !phase.continueFrom) {
            <p class="hint">{{ t().start.finishFirst(phase.id - 1) }}</p>
          }
        </section>
      }
      <app-save-list [saves]="saves()" (resume)="resume.emit($event)" (exported)="exported.emit($event)" (deleted)="deleted.emit($event)" />
      <p class="import">
        <label>{{ t().start.import }} <input type="file" accept=".json,application/json" (change)="onFile($event)" /></label>
      </p>
      <nav class="start-links" [attr.aria-label]="t().start.more">
        <button type="button" class="link-btn" (click)="opened.emit('settings')">{{ t().common.settings }}</button>
        <button type="button" class="link-btn" (click)="opened.emit('about')">{{ t().start.research }}</button>
      </nav>
    </main>
  `,
})
export class StartScreen {
  protected readonly t = t;
  readonly phases = input.required<PhaseChoice[]>();
  readonly saves = input<SaveSummary[]>([]);
  readonly countries = input<CountryInfo[]>([]);
  readonly persistent = input(true);
  readonly start = output<StartRequest>();
  readonly resume = output<string>();
  readonly exported = output<string>();
  readonly deleted = output<string>();
  readonly imported = output<string>();
  readonly opened = output<MenuItem>();
  readonly languageChosen = output<Language>();

  protected readonly languages = LANGUAGES;
  protected readonly language = language;

  protected readonly firstId = computed(() => this.phases()[0]?.id);
  protected readonly month = inYearMonth;
  protected readonly playable = computed(() => this.countries().filter((c) => c.playable));
  protected readonly role = signal<string | null>(null);

  protected named(country: CountryInfo): string {
    const name = nameInText(country, { flags: [] });
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  protected begin(phase: PhaseChoice): void {
    const role = this.role();
    this.start.emit({ phaseId: phase.id, mode: 'historical', ...(role ? { role } : {}) });
  }


  protected continueWorld(phase: PhaseChoice): void {
    if (phase.continueFrom) this.start.emit({ phaseId: phase.id, mode: 'continue', fromSaveId: phase.continueFrom });
  }

  protected async onFile(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.imported.emit(await file.text());
  }
}
