import { TestBed } from '@angular/core/testing';
import { testContent } from '../../testing/test-content';
import { GameService } from './game.service';

describe('GameService', () => {
  let game: GameService;

  beforeEach(() => {
    game = TestBed.inject(GameService);
  });

  it('is loading until content arrives, then waits for a start', () => {
    expect(game.status()).toBe('loading');
    game.load(testContent);
    expect(game.status()).toBe('start');
  });

  it('counts the playable events of a phase', () => {
    expect(game.playableEventCount(1)).toBe(0);
    game.load(testContent);
    expect(game.playableEventCount(1)).toBe(2);
    expect(game.playableEventCount(2)).toBe(1);
    expect(game.playableEventCount(3)).toBe(0);
    game.load({ ...testContent, events: [] });
    expect(game.playableEventCount(1)).toBe(0);
  });

  it('exposes its state read-only', () => {
    for (const state of [game.content, game.world, game.currentEvent, game.lastResult]) {
      expect('set' in state).toBe(false);
    }
    // @ts-expect-error state changes only through the service's methods
    expect(() => game.world.set(null)).toThrow();
  });

  it('refuses to start without content', () => {
    expect(() => game.startPhase(1)).toThrow('Content is not loaded');
  });

  it('plays the historical path to the end of the phase', () => {
    game.load(testContent);
    game.startPhase(1);
    expect(game.status()).toBe('event');
    expect(game.currentEvent()?.id).toBe('occupation_policy');
    expect(game.world()?.date).toBe('1945-09');
    expect(game.phase()?.name).toBe('The postwar settlement');

    game.choose('rebuild');
    expect(game.status()).toBe('result');
    expect(game.lastResult()?.optionId).toBe('rebuild');
    expect(game.lastResult()?.before.flags).toEqual([]);
    expect(game.world()?.flags).toContain('germany_divided');
    expect(game.divergence()).toBe(0);

    game.continue();
    expect(game.status()).toBe('event');
    expect(game.currentEvent()?.id).toBe('berlin_crisis');
    expect(game.world()?.date).toBe('1946-03');

    game.choose('airlift');
    game.continue();
    expect(game.status()).toBe('phase-end');
    expect(game.world()?.date).toBe('1946-12');
    const report = game.report();
    expect(report?.phaseName).toBe('The postwar settlement');
    expect(report?.divergence).toBe(0);
    expect(report?.indicators.every((i) => i.verdict === 'same')).toBe(true);
    expect(report?.diff.choices).toEqual([]);
  });

  it('shows no divergence while following history, even with an event pending', () => {
    game.load(testContent);
    game.startPhase(1);
    expect(game.status()).toBe('event');
    expect(game.divergence()).toBe(0);
    game.choose('rebuild');
    expect(game.divergence()).toBe(0);
    game.continue();
    expect(game.currentEvent()?.id).toBe('berlin_crisis');
    expect(game.divergence()).toBe(0);
    game.choose('airlift');
    expect(game.divergence()).toBe(0);
  });

  it('measures divergence and reports a diverged path', () => {
    game.load(testContent);
    game.startPhase(1);
    game.choose('pastoralize');
    expect(game.divergence()).toBeGreaterThan(0);
    game.continue();
    expect(game.status()).toBe('phase-end');
    expect(game.report()?.diff.choices.map((c) => c.eventId)).toEqual(['occupation_policy']);
  });

  it('refuses a choice when there is no event', () => {
    game.load(testContent);
    expect(() => game.choose('rebuild')).toThrow('There is no event to decide');
  });

  it('starts over cleanly', () => {
    game.load(testContent);
    game.startPhase(1);
    game.choose('pastoralize');
    game.startPhase(1);
    expect(game.status()).toBe('event');
    expect(game.lastResult()).toBeNull();
    expect(game.world()?.log).toEqual([]);
  });
});
