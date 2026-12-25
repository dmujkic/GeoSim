import { Component, DestroyRef, ElementRef, Injector, PendingTasks, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { loadContent } from './content/content-loader';
import { findEvent, isOthers, nameInText, type Language } from '@geosim/engine';
import { CONTENT_URL } from './config';
import { EventWindow } from './event/event-window';
import { ReportsPanel } from './event/reports-panel';
import { ResultPanel } from './event/result-panel';
import { GameService } from './game/game.service';
import { upcomingEvents } from './game/upcoming';
import { loadBorders, mapUrlFor, type MapUnitFeature } from './map/map-data';
import { WorldMap } from './map/world-map';
import { PhaseReportView } from './report/phase-report';
import { SaveService } from './saves/save.service';
import { summarizeSaves } from './saves/save-summary';
import { SettingsService } from './settings/settings.service';
import { DialogOutlet } from './shell/dialog-outlet';
import { DialogService } from './shell/dialog.service';
import { FileDownloader } from './shared/file-downloader';
import { phaseChoices } from './shell/phase-choices';
import { StartScreen, type StartRequest } from './shell/start-screen';
import { TopBar, type MenuItem } from './shell/top-bar';
import { language, t } from './i18n/language';

@Component({
  selector: 'app-root',
  imports: [TopBar, StartScreen, WorldMap, EventWindow, ResultPanel, ReportsPanel, PhaseReportView, DialogOutlet],
  template: `
    <div class="app-body" [attr.inert]="dialogs.isOpen() ? '' : null">
    @if (loadError(); as error) {
      <main class="fatal">
        <h1>{{ t().app.couldNotStart }}</h1>
        <p>{{ error }}</p>
      </main>
    } @else {
      @switch (game.status()) {
        @case ('loading') {
          <main class="loading"><p>{{ t().app.loading }}</p></main>
        }
        @case ('start') {
          <app-start-screen
              [phases]="phases()"
              [saves]="summaries()"
              [countries]="game.content()?.countries ?? []"
              [persistent]="saves.persistent()"
              (start)="start($event)"
              (resume)="resume($event)"
              (exported)="exportTimeline($event)"
              (deleted)="deleteSave($event)"
              (imported)="importTimeline($event)"
              (opened)="openMenu($event)"
              (languageChosen)="settings.update({ language: $event })"
            />
        }
        @default {
          @if (game.world(); as world) {
            <app-top-bar [attr.inert]="inertAttr()" [date]="world.date" [phaseName]="game.phase()?.name ?? ''" [tension]="world.world.tension" [divergence]="game.divergence()" [progress]="game.progress()" (opened)="openMenu($event)" />
            <main class="desk">
              <div class="map-area" [attr.inert]="inertAttr()">
                @if (mapError(); as error) {
                  <p class="banner">{{ t().app.mapFailed(error) }} <button type="button" class="secondary" (click)="retryMap()">{{ t().app.retry }}</button></p>
                }
                <app-world-map
                  [units]="borders()"
                  [world]="world"
                  [mapUnits]="game.content()?.mapUnits ?? []"
                  [countries]="game.worldContent()?.countries ?? []"
                  [placeNames]="game.content()?.placeNames ?? {}"
                  [marker]="marker()"
                  [upcoming]="upcomingPoints()"
                  [signs]="game.signs()"
                  [previous]="game.previousWorld()"
                  [changed]="changedCountries()"
                  [show]="changedPlaces()"
                  (countrySelected)="dialogs.open({ kind: 'country', countryId: $event })"
                />
              </div>
              <aside class="side">
                @switch (game.status()) {
                  @case ('event') {
                    @if (game.currentEvent(); as event) {
                      <app-event-window [event]="event" [world]="game.world()" [countries]="game.worldContent()?.countries ?? []" [codex]="game.content()?.codex ?? []" [showHistorical]="settings.settings().showHistorical" [contentVersion]="game.content()?.version ?? ''" [meanwhile]="meanwhile()" [causeBy]="causeBy()" [earlier]="game.earlier()" (openCodex)="dialogs.open({ kind: 'codex', entryId: $event })" (chose)="choose($event)" (expandedChange)="eventExpanded.set($event)">
                        @if (eventExpanded() && marker() && borders().length) {
                          <app-world-map
                            data-locator
                            [locator]="true"
                            [units]="borders()"
                            [world]="world"
                            [mapUnits]="game.content()?.mapUnits ?? []"
                            [countries]="game.worldContent()?.countries ?? []"
                            [placeNames]="game.content()?.placeNames ?? {}"
                            [marker]="marker()"
                          />
                        }
                      </app-event-window>
                    }
                  }
                  @case ('reports') {
                    @if (game.worldContent(); as content) {
                      <app-reports-panel [reports]="game.reports()" [content]="content" (continued)="continueReports($event)" (openCodex)="dialogs.open({ kind: 'codex', entryId: $event })" />
                    }
                  }
                  @case ('result') {
                    @if (game.lastResult(); as result) {
                      @if (game.worldContent(); as content) {
                        <app-result-panel [result]="result" [content]="content" (continued)="game.continue()" (openCodex)="dialogs.open({ kind: 'codex', entryId: $event })" />
                      }
                    }
                  }
                  @case ('phase-end') {
                    @if (game.report(); as report) {
                      <app-phase-report
                        [report]="report"
                        [nextPhaseName]="game.nextPhase()?.name ?? null"
                        [lastPhase]="game.isLastPhase()"
                        [persistent]="saves.persistent()"
                        [content]="game.worldContent()"
                        [role]="game.role()"
                        [steps]="game.steps()"
                        (continueNext)="continueNext()"
                        (replay)="replay()"
                        (exported)="exportCurrent()"
                        (leave)="game.leave()"
                      />
                    }
                  }
                }
              </aside>
            </main>
            @if (upcoming().length) {
              <footer class="coming-up" [attr.inert]="inertAttr()">
                {{ t().app.comingUp }}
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
    <p class="credits" #credits>{{ t().app.borders }} · <button type="button" class="link-btn" (click)="dialogs.open({ kind: 'about' })">{{ t().app.mapLicence }}</button></p>
  `,
})
export class App {
  protected readonly t = t;
  protected readonly game = inject(GameService);
  private readonly tasks = inject(PendingTasks);
  private readonly injector = inject(Injector);
  protected readonly dialogs = inject(DialogService);
  protected readonly settings = inject(SettingsService);

  protected readonly borders = signal<MapUnitFeature[]>([]);
  /** The map file of the phase being played; null on the start screen. */
  private readonly mapUrl = computed(() => {
    const phase = this.game.phase();
    return phase ? mapUrlFor(phase) : null;
  });
  /** The map file now drawn, and the one being fetched (so the same file is not fetched twice at once). */
  private loadedMapUrl: string | null = null;
  private loadingMapUrl: string | null = null;
  /** The language of the content now shown. */
  private loadedLanguage: Language = 'en';
  protected readonly loadError = signal<string | null>(null);
  protected readonly mapError = signal<string | null>(null);

  /** Whether the event window covers the screen; resets whenever the game moves to another status. */
  protected readonly eventExpanded = linkedSignal({ source: this.game.status, computation: () => false });
  /** `inert` as an attribute: jsdom (unit tests) does not implement the `inert` property. */
  protected readonly inertAttr = computed(() => (this.eventExpanded() ? '' : null));

  protected readonly saves = inject(SaveService);
  private readonly downloader = inject(FileDownloader);

  protected readonly summaries = computed(() => {
    const content = this.game.content();
    return content ? summarizeSaves(content, this.saves.saves()) : [];
  });
  protected readonly phases = computed(() => {
    const content = this.game.content();
    return content ? phaseChoices(content, this.summaries()) : [];
  });

  protected readonly marker = computed(() => this.game.currentEvent()?.location?.point ?? null);
  protected readonly changedCountries = computed(() => this.game.changes().flatMap((c) => (c.country ? [c.country] : [])));
  /** After a decision the map moves to what it changed; at an event the crisis marker is what matters. */
  protected readonly changedPlaces = computed(() => (this.game.status() === 'result' || this.game.status() === 'reports' ? this.game.changes().flatMap((c) => (c.point ? [c.point] : [])) : []));
  protected readonly meanwhile = computed(() => (this.game.status() === 'event' ? this.game.changes().map((c) => c.text) : []));
  /** The other country whose decision led to the current event, when the player plays only one. */
  protected readonly causeBy = computed(() => {
    const [content, world, cause] = [this.game.worldContent(), this.game.world(), this.game.currentEvent()?.because];
    const event = content && cause ? findEvent(content, cause.eventId) : undefined;
    if (!content || !world || !event || !isOthers(event, this.game.role())) return null;
    const country = content.countries.find((c) => c.id === event.decider);
    return country ? nameInText(country, world) : null;
  });
  protected readonly upcomingPoints = computed(() =>
    this.upcoming()
      .map((e) => e.location?.point)
      .filter((p): p is [number, number] => p !== undefined),
  );

  protected readonly upcoming = computed(() => {
    const content = this.game.content();
    const world = this.game.world();
    return content && world && this.game.status() !== 'phase-end' ? upcomingEvents(world, content, this.game.currentEvent()?.id ?? null, this.game.role()) : [];
  });

  private readonly credits = viewChild.required<ElementRef<HTMLElement>>('credits');

  constructor() {
    void this.tasks.run(() => this.init());
    effect(() => {
      const wanted = language();
      untracked(() => {
        if (this.game.content() && wanted !== this.loadedLanguage) void this.tasks.run(() => this.loadTexts());
      });
    });
    // An encyclopedia link opened in a new tab or bookmarked (#codex-<id>) opens that entry once content is loaded.
    effect(() => {
      const codex = this.game.content()?.codex;
      if (!codex) return;
      untracked(() => this.openCodexFromAddress(codex.map((e) => e.id)));
    });
    // Load the map of the current phase whenever the player moves to another phase.
    effect(() => {
      const url = this.mapUrl();
      if (url === null || url === this.loadedMapUrl || url === this.loadingMapUrl) return;
      untracked(() => {
        // Do not draw another phase's borders while this phase's map loads (or if it fails).
        this.borders.set([]);
        this.loadedMapUrl = null;
        void this.tasks.run(() => this.loadMap(url));
      });
    });
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // The credit line wraps on narrow screens and at larger text: everything that must stay clear of it follows its real height.
      const el = this.credits().nativeElement;
      const publish = () => document.documentElement.style.setProperty('--credits-height', `${el.offsetHeight}px`);
      publish();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(publish);
      observer.observe(el);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  private openCodexFromAddress(ids: string[]): void {
    const match = /^#codex-([a-z0-9_]+)$/.exec(location.hash);
    if (!match) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    if (ids.includes(match[1])) this.dialogs.open({ kind: 'codex', entryId: match[1] });
  }

  protected openMenu(item: MenuItem): void {
    if (item === 'start') {
      this.game.leave();
      return;
    }
    if (item === 'codex') {
      this.dialogs.open({ kind: 'codex', entryId: null });
      return;
    }
    this.dialogs.open({ kind: item });
  }

  protected choose(optionId: string): void {
    void this.tasks.run(() => this.game.choose(optionId));
  }

  protected continueReports(answers: Record<string, string>): void {
    void this.tasks.run(() => this.game.continueReports(answers));
  }

  protected replay(): void {
    void this.tasks.run(() => this.game.replayPhase());
  }

  protected continueNext(): void {
    const next = this.game.nextPhase();
    if (next) void this.tasks.run(() => this.game.startPhase(next.id, 'continue'));
  }

  protected exportCurrent(): void {
    const save = this.game.save();
    if (save) this.exportTimeline(save.saveId);
  }

  protected start(request: StartRequest): void {
    void this.tasks.run(async () => {
      try {
        if (request.mode === 'continue' && request.fromSaveId) await this.game.continueFrom(request.fromSaveId);
        else await this.game.startPhase(request.phaseId, 'historical', request.role);
        this.showRestoreProblem();
      } catch (e) {
        this.dialogs.open({ kind: 'notice', title: t().app.phaseNotStarted, message: (e as Error).message });
      }
    });
  }

  protected resume(saveId: string): void {
    this.game.restore(saveId);
    this.showRestoreProblem();
  }

  protected exportTimeline(saveId: string): void {
    try {
      const file = this.saves.exportTimeline(saveId);
      this.downloader.save(file.filename, file.text);
    } catch (e) {
      this.dialogs.open({ kind: 'notice', title: t().app.notExported, message: (e as Error).message });
    }
  }

  protected deleteSave(saveId: string): void {
    void this.tasks.run(async () => {
      await this.saves.remove(saveId);
      // With the last save the whole list goes, its focused heading too.
      if (!this.saves.saves().length) afterNextRender(() => document.querySelector<HTMLElement>('.start-screen h1')?.focus(), { injector: this.injector });
    });
  }

  protected importTimeline(text: string): void {
    void this.tasks.run(async () => {
      try {
        const pending = await this.saves.readImport(text);
        if (pending.conflicts.length) this.dialogs.open({ kind: 'import', pending });
        else this.resume((await this.saves.storeImport(pending, 'replace')).saveId);
      } catch (e) {
        this.dialogs.open({ kind: 'notice', title: t().app.notImported, message: (e as Error).message });
      }
    });
  }

  private showRestoreProblem(): void {
    if (this.game.restoreProblem()) this.dialogs.open({ kind: 'restore' });
  }

  protected retryMap(): void {
    const url = this.mapUrl();
    if (url !== null) void this.tasks.run(() => this.loadMap(url));
  }

  private async init(): Promise<void> {
    await this.loadTexts();
    if (!this.loadError()) await this.saves.refresh();
  }

  /** Loads the content in the language of the app. A game that is being played goes on where it stands. */
  private async loadTexts(): Promise<void> {
    const wanted = language();
    try {
      const content = await loadContent(CONTENT_URL[wanted]);
      // The player may have chosen another language meanwhile.
      if (wanted !== language()) return;
      this.loadedLanguage = wanted;
      if (this.game.content()) this.game.translateTo(content);
      else this.game.load(content);
    } catch (e) {
      if (wanted !== language()) return;
      if (!this.game.content()) this.loadError.set((e as Error).message);
      else {
        // The game goes on in the language it has.
        this.settings.update({ language: this.loadedLanguage });
        this.dialogs.open({ kind: 'notice', title: t().app.languageFailed, message: (e as Error).message });
      }
    }
  }

  private async loadMap(url: string): Promise<void> {
    this.loadingMapUrl = url;
    try {
      const units = await loadBorders(url);
      // The player may have left or moved to another phase meanwhile: then this result is not wanted,
      // and the effect loads the right file when that phase is played.
      if (url !== this.mapUrl()) return;
      this.borders.set(units);
      this.loadedMapUrl = url;
      this.mapError.set(null);
    } catch (e) {
      if (url === this.mapUrl()) this.mapError.set((e as Error).message);
    } finally {
      if (this.loadingMapUrl === url) this.loadingMapUrl = null;
    }
  }
}
