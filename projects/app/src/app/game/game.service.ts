import { Injectable, computed, signal } from '@angular/core';
import {
  baselineAt,
  choose as chooseOption,
  compareIndicators,
  createWorld,
  divergence as measureDivergence,
  endPhase,
  findNextEvent,
  getPhase,
  indicators,
  keyDivergences,
  runBaseline,
  type ContentBundle,
  type EventDef,
  type IndicatorComparison,
  type PhaseDiff,
  type WorldState,
} from '@geosim/engine';

export interface ChoiceResult {
  event: EventDef;
  optionId: string;
  before: WorldState;
  after: WorldState;
}

export interface PhaseReport {
  phaseName: string;
  divergence: number;
  indicators: IndicatorComparison[];
  diff: PhaseDiff;
}

export type GameStatus = 'loading' | 'start' | 'event' | 'result' | 'phase-end';

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly _content = signal<ContentBundle | null>(null);
  private readonly _world = signal<WorldState | null>(null);
  private readonly _currentEvent = signal<EventDef | null>(null);
  private readonly _lastResult = signal<ChoiceResult | null>(null);

  readonly content = this._content.asReadonly();
  readonly world = this._world.asReadonly();
  readonly currentEvent = this._currentEvent.asReadonly();
  readonly lastResult = this._lastResult.asReadonly();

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
    };
  });

  /** How many events the content offers for a phase (0 before content is loaded). */
  playableEventCount(phaseId: number): number {
    return this.content()?.events.filter((e) => e.phase === phaseId).length ?? 0;
  }

  load(content: ContentBundle): void {
    this._content.set(content);
    this._world.set(null);
    this._currentEvent.set(null);
    this._lastResult.set(null);
  }

  startPhase(phaseId = 1): void {
    const content = this.requireContent();
    this._lastResult.set(null);
    this.advance(createWorld(content, phaseId));
  }

  choose(optionId: string): void {
    const world = this.world();
    const event = this.currentEvent();
    if (!world || !event) throw new Error('There is no event to decide');
    const after = chooseOption(world, event, optionId);
    this._lastResult.set({ event, optionId, before: world, after });
    this._world.set(after);
    this._currentEvent.set(null);
  }

  continue(): void {
    const world = this.world();
    if (!world) return;
    this._lastResult.set(null);
    this.advance(world);
  }

  private advance(world: WorldState): void {
    const content = this.requireContent();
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
