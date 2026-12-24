import { Injectable, computed, inject, signal } from '@angular/core';
import {
  baselineAt,
  choose as chooseOption,
  compareIndicators,
  contentFor,
  countryDifferences,
  countryName,
  createWorld,
  divergence as measureDivergence,
  endPhase,
  epilogue,
  findNextEvent,
  getPhase,
  indicators,
  keyDivergences,
  loadTimeline,
  lookBack,
  mapSigns,
  runBaseline,
  worldChanges,
  WORLD_RULES,
  type Choice,
  type ContentBundle,
  type CountryDifference,
  type EventDef,
  type IndicatorComparison,
  type PhaseDef,
  type PhaseDiff,
  type PhaseLookBack,
  type SaveGame,
  type Step,
  type WorldChange,
  type WorldState,
} from '@geosim/engine';
import { SaveService } from '../saves/save.service';
import { phaseProgress, type PhaseProgress } from './progress';

export interface ChoiceResult {
  event: EventDef;
  optionId: string;
  before: WorldState;
  after: WorldState;
}

export interface PhaseReport {
  phaseName: string;
  phaseEnd?: string;
  divergence: number;
  indicators: IndicatorComparison[];
  diff: PhaseDiff;
  /** The countries whose values differ most from history, by name. */
  countries: { name: string; values: CountryDifference['values'] }[];
  /** After the last phase: every phase played in this world, in short. */
  lookBack?: PhaseLookBack[];
  /** What became of the player's choices by the end of the phase, where the phase tells it. */
  epilogue?: { title: string; text: string }[];
}

export type GameStatus = 'loading' | 'start' | 'event' | 'result' | 'phase-end';
export type StartMode = SaveGame['startMode'];

/** Why a save could not be resumed as it was (spec §10). */
export interface RestoreProblem {
  message: string;
  /** How many of the save's decisions still replay with this content. */
  validChoices: number;
  totalChoices: number;
  /** False when nothing of the save can be rebuilt, so only starting fresh is possible. */
  canReplay: boolean;
}

interface PendingRestore {
  save: SaveGame | null;
  /** The starting world of the save's phase, when it can be rebuilt. */
  start: WorldState | null;
  /** The world after the decisions that still replay. */
  replayed: WorldState | null;
  applied: number;
}

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly saves = inject(SaveService);

  private readonly _content = signal<ContentBundle | null>(null);
  private readonly _world = signal<WorldState | null>(null);
  private readonly _currentEvent = signal<EventDef | null>(null);
  private readonly _lastResult = signal<ChoiceResult | null>(null);
  private readonly _save = signal<SaveGame | null>(null);
  /** The world this phase started from; its log length marks where this phase's decisions begin. */
  private readonly _phaseStart = signal<WorldState | null>(null);
  private readonly _restoreProblem = signal<RestoreProblem | null>(null);
  /** The world as the player last saw it, before time moved on to the current event. */
  private readonly _seen = signal<WorldState | null>(null);
  private pendingRestore: PendingRestore | null = null;

  readonly content = this._content.asReadonly();
  readonly world = this._world.asReadonly();
  readonly currentEvent = this._currentEvent.asReadonly();
  readonly lastResult = this._lastResult.asReadonly();
  readonly save = this._save.asReadonly();
  readonly restoreProblem = this._restoreProblem.asReadonly();

  readonly status = computed<GameStatus>(() => {
    if (!this.content()) return 'loading';
    if (!this.world()) return 'start';
    if (this.lastResult()) return 'result';
    if (this.currentEvent()) return 'event';
    return 'phase-end';
  });

  readonly phase = computed(() => {
    const content = this.content();
    const world = this.world();
    return content && world ? getPhase(content, world.phase) : null;
  });

  /** The world to compare with: before the decision while its result is shown, and otherwise as the player last saw it. */
  readonly previousWorld = computed<WorldState | null>(() => this.lastResult()?.before ?? (this.status() === 'event' ? this._seen() : null));

  /** What is new on the map: after a decision its own changes, and at the next event what has happened meanwhile. */
  readonly changes = computed<WorldChange[]>(() => {
    const [content, world, previous] = [this.content(), this.world(), this.previousWorld()];
    return content && world && previous ? worldChanges(content, previous, world) : [];
  });

  readonly signs = computed(() => {
    const [content, world] = [this.content(), this.world()];
    return content && world ? mapSigns(content, world) : [];
  });

  readonly firstPhase = computed<PhaseDef | null>(() => [...(this.content()?.phases ?? [])].sort((a, b) => a.id - b.id)[0] ?? null);

  /** The phase after the current one, when the content has events for it. */
  readonly nextPhase = computed<PhaseDef | null>(() => {
    const content = this.content();
    const world = this.world();
    const next = content && world ? content.phases.find((p) => p.id === world.phase + 1) : undefined;
    return next && this.playableEventCount(next.id) > 0 ? next : null;
  });

  /** Whether the current phase is the last one with events (the game ends after it, also while a later phase is being written). */
  readonly isLastPhase = computed<boolean>(() => this.world() !== null && this.nextPhase() === null);

  /** This phase's decisions, oldest first (a continued world's log also holds earlier phases). */
  readonly choices = computed<Choice[]>(() => {
    const world = this.world();
    const start = this._phaseStart();
    if (!world || !start) return [];
    return world.log.slice(start.log.length).map(({ eventId, optionId }) => ({ eventId, optionId }));
  });

  /** The content with each country under the name it has in the player's world. */
  readonly worldContent = computed<ContentBundle | null>(() => {
    const content = this.content();
    const world = this.world();
    return content && world ? { ...content, countries: content.countries.map((c) => ({ ...c, name: countryName(c, world) })) } : content;
  });

  /** The content's countries that exist in the current world (some first appear in later phases). */
  readonly countries = computed(() => {
    const world = this.world();
    return (this.worldContent()?.countries ?? []).filter((c) => world?.countries[c.id] !== undefined);
  });

  /** Decisions made, events still to come and months passed in the current phase. */
  readonly progress = computed<PhaseProgress | null>(() => {
    const content = this.content();
    const world = this.world();
    return content && world ? phaseProgress(world, content) : null;
  });

  /** How far the player's world has drifted from real history at the same date (0–100). */
  readonly divergence = computed(() => {
    const content = this.content();
    const world = this.world();
    return content && world ? measureDivergence(world, baselineAt(content, world)) : 0;
  });

  readonly report = computed<PhaseReport | null>(() => {
    const content = this.content();
    const world = this.world();
    if (!content || !world || this.status() !== 'phase-end') return null;
    const baseline = runBaseline(content, world.phase);
    return {
      phaseName: getPhase(content, world.phase).name,
      divergence: measureDivergence(world, baseline),
      indicators: compareIndicators(indicators(world), indicators(baseline)),
      diff: keyDivergences(content, world, baseline),
      countries: countryDifferences(world, baseline).map(({ country, values }) => ({ name: this.countries().find((c) => c.id === country)?.name ?? country, values })),
      phaseEnd: getPhase(content, world.phase).end,
      epilogue: epilogue(content, world),
      ...(this.isLastPhase() ? { lookBack: lookBack(content, world, baseline) } : {}),
    };
  });

  /** Every decision that made this world, with the world before and after it; for the family tree. */
  readonly steps = computed<Step[]>(() => {
    const content = this.content();
    const save = this.save();
    if (!content || !save) return [];
    const steps: Step[] = [];
    try {
      const earlier = save.previousSaveId ? this.saves.timeline(save.previousSaveId) : [];
      loadTimeline(content, [...earlier, save], (step) => steps.push(step));
    } catch {
      // An earlier phase that cannot be rebuilt has no tree; the rest of the report does not need it.
      return [];
    }
    return steps;
  });

  /** How many events the content offers for a phase (0 before content is loaded). */
  playableEventCount(phaseId: number): number {
    return this.content()?.events.filter((e) => e.phase === phaseId).length ?? 0;
  }

  load(content: ContentBundle): void {
    this._content.set(content);
    this.leave();
  }

  /** Back to the start screen. The game is already saved. */
  leave(): void {
    this._world.set(null);
    this._currentEvent.set(null);
    this._lastResult.set(null);
    this._save.set(null);
    this._phaseStart.set(null);
    this._seen.set(null);
    this.dismissRestore();
  }

  /**
   * Starts a phase in a new save. 'continue' carries the finished world of the phase before it
   * (status 'phase-end' on phase phaseId - 1); 'historical' starts from the phase's real starting world.
   */
  startPhase(phaseId: number, mode: StartMode = 'historical'): Promise<void> {
    const content = this.requireContent();
    let previous: WorldState | undefined;
    let previousSaveId: string | undefined;
    if (mode === 'continue') {
      const world = this.world();
      const save = this.save();
      if (!world || !save || this.status() !== 'phase-end' || world.phase !== phaseId - 1) {
        throw new Error(`Phase ${phaseId} can only continue from a finished phase ${phaseId - 1}`);
      }
      previous = world;
      previousSaveId = save.saveId;
    }
    const start = createWorld(content, phaseId, previous);
    const save = this.saves.create(phaseId, mode, content.version, previousSaveId);
    this.enter(save, start, start);
    this._seen.set(previous ?? null);
    return this.saves.persist(save);
  }

  choose(optionId: string): Promise<void> {
    const world = this.world();
    const event = this.currentEvent();
    if (!world || !event) throw new Error('There is no event to decide');
    const after = chooseOption(world, event, optionId);
    this._lastResult.set({ event, optionId, before: world, after });
    this._world.set(after);
    this._currentEvent.set(null);
    return this.autosave();
  }

  continue(): void {
    const world = this.world();
    if (!world) return;
    this._lastResult.set(null);
    this._seen.set(world);
    this.advance(world, this.save());
  }

  /** Rebuilds a save. If it no longer fits the content, sets `restoreProblem` and changes nothing else. */
  restore(saveId: string): void {
    this.dismissRestore();
    const content = this.requireContent();
    const known = this.saves.saves().find((s) => s.saveId === saveId) ?? null;
    try {
      const timeline = this.saves.timeline(saveId);
      const save = timeline[timeline.length - 1] as SaveGame;
      const loaded = loadTimeline(content, timeline);
      const start = createWorld(content, save.phase, loaded.previous);
      if (!loaded.error) {
        this.enter(save, start, loaded.world);
        return;
      }
      const fit = `${loaded.applied} of ${save.choices.length} decisions still fit.`;
      this.pendingRestore = { save, start, replayed: loaded.world, applied: loaded.applied };
      this._restoreProblem.set({
        message: loaded.versionMismatch
          ? `This save was made with content version ${save.contentVersion}, and the game now uses ${content.version}. ${fit}`
          : `This save does not match the game content. ${fit}`,
        validChoices: loaded.applied,
        totalChoices: save.choices.length,
        canReplay: true,
      });
    } catch (e) {
      this.pendingRestore = { save: known, start: null, replayed: null, applied: 0 };
      this._restoreProblem.set({
        message: `This save can't be rebuilt: ${(e as Error).message}`,
        validChoices: 0,
        totalChoices: known?.choices.length ?? 0,
        canReplay: false,
      });
    }
  }

  /**
   * 'replay': keep the decisions that still fit and play on from there (the save is rewritten).
   * 'fresh': clear the save's decisions and begin its phase again from the same starting world;
   * when that world cannot be rebuilt, start the phase (or the first phase) from history instead.
   */
  async resolveRestore(action: 'replay' | 'fresh'): Promise<void> {
    const pending = this.pendingRestore;
    if (!pending) return;
    const content = this.requireContent();
    this.dismissRestore();
    if (pending.save && pending.start) {
      if (action === 'replay' && pending.replayed) {
        this.enter({ ...pending.save, choices: pending.save.choices.slice(0, pending.applied) }, pending.start, pending.replayed);
      } else {
        this.enter({ ...pending.save, rules: WORLD_RULES, choices: [] }, pending.start, pending.start);
      }
      return this.autosave();
    }
    const phaseId = content.phases.some((p) => p.id === pending.save?.phase) ? (pending.save as SaveGame).phase : this.firstPhase()?.id;
    if (phaseId !== undefined) await this.startPhase(phaseId);
  }

  dismissRestore(): void {
    this.pendingRestore = null;
    this._restoreProblem.set(null);
  }

  /** Opens a finished save and starts the next phase from its world. */
  async continueFrom(saveId: string): Promise<void> {
    this.restore(saveId);
    if (this.restoreProblem()) return;
    const world = this.world();
    if (!world || this.status() !== 'phase-end') {
      this.leave();
      throw new Error('Only a finished phase can be continued');
    }
    await this.startPhase(world.phase + 1, 'continue');
  }

  /** Plays the current phase again from the same starting world, in a new save. */
  replayPhase(): Promise<void> {
    const content = this.requireContent();
    const save = this.save();
    const start = this._phaseStart();
    if (!save || !start) throw new Error('There is no phase to replay');
    const fresh = this.saves.create(save.phase, save.startMode, content.version, save.previousSaveId);
    this.enter(fresh, start, start);
    return this.saves.persist(fresh);
  }

  private enter(save: SaveGame, start: WorldState, world: WorldState): void {
    // Advance first: if it throws, the game stays as it was instead of half-entered.
    this.advance(world, save);
    this._save.set(save);
    this._phaseStart.set(start);
    this._lastResult.set(null);
    this._seen.set(null);
  }

  private autosave(): Promise<void> {
    const save = this.save();
    const content = this.content();
    if (!save || !content) return Promise.resolve();
    const mixed = save.mixed || (save.contentVersion !== content.version && save.choices.length > 0);
    const updated: SaveGame = { ...save, ...(mixed ? { mixed } : {}), contentVersion: content.version, choices: this.choices(), updatedAt: new Date().toISOString() };
    this._save.set(updated);
    return this.saves.persist(updated);
  }

  private advance(world: WorldState, save: SaveGame | null): void {
    // A save from before the world lived by itself is played on without that, until its phase ends.
    const content = contentFor(this.requireContent(), save ?? { rules: WORLD_RULES });
    const next = findNextEvent(world, content);
    if (next) {
      this._world.set(next.world);
      this._currentEvent.set(next.event);
    } else {
      this._world.set(endPhase(world, content));
      this._currentEvent.set(null);
    }
  }

  private requireContent(): ContentBundle {
    const content = this.content();
    if (!content) throw new Error('Content is not loaded');
    return content;
  }
}
