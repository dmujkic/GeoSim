import { Component, PendingTasks, computed, inject, linkedSignal, signal } from '@angular/core';
import { MAP_NOTICE_URL } from './config';
import { loadContent } from './content/content-loader';
import { EventWindow } from './event/event-window';
import { ResultPanel } from './event/result-panel';
import { GameService } from './game/game.service';
import { upcomingEvents } from './game/upcoming';
import { loadBorders, type MapUnitFeature } from './map/map-data';
import { WorldMap } from './map/world-map';
import { PhaseReportView } from './report/phase-report';
import { SettingsService } from './settings/settings.service';
import { DialogOutlet } from './shell/dialog-outlet';
import { DialogService } from './shell/dialog.service';
import { StartScreen } from './shell/start-screen';
import { TopBar, type MenuItem } from './shell/top-bar';

@Component({
  selector: 'app-root',
  imports: [TopBar, StartScreen, WorldMap, EventWindow, ResultPanel, PhaseReportView, DialogOutlet],
  template: `
    <div class="app-body" [attr.inert]="dialogs.isOpen() ? '' : null">
    @if (loadError(); as error) {
      <main class="fatal">
        <h1>GeoSim could not start</h1>
        <p>{{ error }}</p>
      </main>
    } @else {
      @switch (game.status()) {
        @case ('loading') {
          <main class="loading"><p>Loading…</p></main>
        }
        @case ('start') {
          <app-start-screen [phaseName]="firstPhaseName()" [ready]="game.playableEventCount(game.firstPhase()?.id ?? 1) > 0" (start)="startFirstPhase()" />
        }
        @default {
          @if (game.world(); as world) {
            <app-top-bar [attr.inert]="inertAttr()" [date]="world.date" [phaseName]="game.phase()?.name ?? ''" [tension]="world.world.tension" [divergence]="game.divergence()" (opened)="openMenu($event)" />
            <main class="desk">
              <div class="map-area" [attr.inert]="inertAttr()">
                @if (mapError(); as error) {
                  <p class="banner">The map could not be loaded ({{ error }}). <button type="button" class="secondary" (click)="retryMap()">Retry</button></p>
                }
                <app-world-map
                  [units]="borders()"
                  [world]="world"
                  [mapUnits]="game.content()?.mapUnits ?? []"
                  [countries]="game.content()?.countries ?? []"
                  [marker]="marker()"
                />
              </div>
              <aside class="side">
                @switch (game.status()) {
                  @case ('event') {
                    @if (game.currentEvent(); as event) {
                      <app-event-window [event]="event" [countries]="game.content()?.countries ?? []" [showHistorical]="settings.settings().showHistorical" (chose)="game.choose($event)" (expandedChange)="eventExpanded.set($event)" />
                    }
                  }
                  @case ('result') {
                    @if (game.lastResult(); as result) {
                      @if (game.content(); as content) {
                        <app-result-panel [result]="result" [content]="content" (continued)="game.continue()" />
                      }
                    }
                  }
                  @case ('phase-end') {
                    @if (game.report(); as report) {
                      <app-phase-report [report]="report" (restart)="game.replayPhase()" />
                    }
                  }
                }
              </aside>
            </main>
            @if (upcoming().length) {
              <footer class="coming-up" [attr.inert]="inertAttr()">
                Coming up:
                @for (event of upcoming(); track event.id) {
                  <span>{{ event.title }}</span>
                }
              </footer>
            }
          }
        }
      }
    }
    </div>
    <app-dialog-outlet />
    <p class="credits">Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0 · <a [href]="noticeUrl" target="_blank" rel="noopener">Map data notice</a></p>
  `,
})
export class App {
  protected readonly game = inject(GameService);
  private readonly tasks = inject(PendingTasks);
  protected readonly dialogs = inject(DialogService);
  protected readonly settings = inject(SettingsService);

  protected readonly borders = signal<MapUnitFeature[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly mapError = signal<string | null>(null);
  protected readonly noticeUrl = MAP_NOTICE_URL;

  /** Whether the event window covers the screen; resets whenever the game moves to another status. */
  protected readonly eventExpanded = linkedSignal({ source: this.game.status, computation: () => false });
  /** `inert` as an attribute: jsdom (unit tests) does not implement the `inert` property. */
  protected readonly inertAttr = computed(() => (this.eventExpanded() ? '' : null));

  protected readonly firstPhaseName = computed(() => this.game.firstPhase()?.name ?? '');
  protected startFirstPhase(): void {
    const first = this.game.firstPhase();
    if (first) void this.game.startPhase(first.id);
  }

  protected readonly marker = computed(() => this.game.currentEvent()?.location?.point ?? null);
  protected readonly upcoming = computed(() => {
    const content = this.game.content();
    const world = this.game.world();
    return content && world && this.game.status() !== 'phase-end' ? upcomingEvents(world, content, this.game.currentEvent()?.id ?? null) : [];
  });

  constructor() {
    void this.tasks.run(() => this.init());
  }

  protected openMenu(item: MenuItem): void {
    this.dialogs.open({ kind: item });
  }

  protected retryMap(): void {
    void this.tasks.run(() => this.loadMap());
  }

  private async init(): Promise<void> {
    try {
      this.game.load(await loadContent());
    } catch (e) {
      this.loadError.set((e as Error).message);
      return;
    }
    await this.loadMap();
  }

  private async loadMap(): Promise<void> {
    try {
      this.borders.set(await loadBorders());
      this.mapError.set(null);
    } catch (e) {
      this.mapError.set((e as Error).message);
    }
  }
}
