import { Component, computed, input, output, signal } from '@angular/core';
import { nameInText, type CountryInfo } from '@geosim/engine';
import type { StartMode } from '../game/game.service';
import { SaveList } from '../saves/save-list';
import type { SaveSummary } from '../saves/save-summary';
import { formatYearMonth } from '../shared/format';
import type { PhaseChoice } from './phase-choices';
import type { MenuItem } from './top-bar';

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
      <p>
        The war is over. As each crisis of the early Cold War arrives, you make the decision of whoever really faced it: follow
        history, or try one of the roads not taken. Every event explains why it happened, and the end of each phase compares
        your world with the real one.
      </p>
      @if (!persistent()) {
        <p class="banner">This browser is not keeping saves (private browsing can do this). You can still play; export your timeline from the phase report to keep it.</p>
      }
      @if (playable().length) {
        <fieldset class="role">
          <legend>Who do you decide for?</legend>
          <label><input type="radio" name="role" [checked]="role() === null" (change)="role.set(null)" /> <strong>Every country.</strong> You make every decision, whoever really faced it.</label>
          @for (country of playable(); track country.id) {
            <label><input type="radio" name="role" [checked]="role() === country.id" (change)="role.set(country.id)" /> <strong>{{ named(country) }}.</strong> The other countries decide for themselves. You read what they do, and can answer when it touches you.{{ country.playNote ? ' ' + country.playNote : '' }}</label>
          }
          <p class="hint">This counts for a new world. A world that you continue keeps its choice.</p>
        </fieldset>
      }
      @for (phase of phases(); track phase.id) {
        <section class="phase-card" [attr.aria-labelledby]="'phase-' + phase.id">
          <h2 [id]="'phase-' + phase.id">Phase {{ phase.id }}: {{ phase.name }}</h2>
          @if (!phase.ready) {
            <p class="not-ready">No events are ready for this phase yet. Check back soon.</p>
          }
          <div class="phase-actions">
            <button type="button" class="primary" [disabled]="!phase.ready" (click)="begin(phase)">
              {{ phase.id === firstId() ? 'Begin' : 'Start from history' }} in {{ month(phase.start) }}
            </button>
            @if (phase.id !== firstId()) {
              <button type="button" class="secondary" [disabled]="!phase.ready || !phase.continueFrom" (click)="continueWorld(phase)">Continue my world</button>
            }
          </div>
          @if (phase.id !== firstId() && phase.ready && !phase.continueFrom) {
            <p class="hint">Finish phase {{ phase.id - 1 }} to continue your own world here.</p>
          }
        </section>
      }
      <app-save-list [saves]="saves()" (resume)="resume.emit($event)" (exported)="exported.emit($event)" (deleted)="deleted.emit($event)" />
      <p class="import">
        <label>Import a timeline file <input type="file" accept=".json,application/json" (change)="onFile($event)" /></label>
      </p>
      <nav class="start-links" aria-label="More">
        <button type="button" class="link-btn" (click)="opened.emit('settings')">Settings</button>
        <button type="button" class="link-btn" (click)="opened.emit('about')">About our research</button>
      </nav>
    </main>
  `,
})
export class StartScreen {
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

  protected readonly firstId = computed(() => this.phases()[0]?.id);
  protected readonly month = formatYearMonth;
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
