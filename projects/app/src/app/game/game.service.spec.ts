import { TestBed } from '@angular/core/testing';
import { compareIndicators, indicators, runBaseline, type SaveGame } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { MemorySaveRepository } from '../saves/memory-save-repository';
import { SAVE_REPOSITORY } from '../saves/save-repository';
import { SaveService } from '../saves/save.service';
import { GameService } from './game.service';

describe('GameService', () => {
  let game: GameService;
  let saves: SaveService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: SAVE_REPOSITORY, useFactory: () => new MemorySaveRepository() }] });
    game = TestBed.inject(GameService);
    saves = TestBed.inject(SaveService);
  });

  it('is loading until content arrives, then waits for a start', () => {
    expect(game.status()).toBe('loading');
    game.load(testContent);
    expect(game.status()).toBe('start');
  });

  it('goes on where it stands when the content comes in another language', async () => {
    game.load(testContent);
    await game.startPhase(1);
    const hr = { ...testContent, language: 'hr' as const, events: testContent.events.map((e) => ({ ...e, title: `hr ${e.title}` })) };
    game.translateTo(hr);
    expect(game.status()).toBe('event');
    expect(game.currentEvent()?.title).toBe('hr The future of occupied Germany');
    await game.choose('rebuild');
    const world = game.world();
    game.translateTo(testContent);
    expect(game.status()).toBe('result');
    expect(game.lastResult()?.event.title).toBe('The future of occupied Germany');
    expect(game.world()).toEqual(world);
    game.continue();
    expect(game.status()).toBe('event');
    expect(saves.saves()).toHaveLength(1);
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

  it('lists only the countries that exist in the current world', () => {
    game.load({ ...testContent, countries: [...testContent.countries, { id: 'TWN', name: 'Taiwan', fromPhase: 2 }] });
    game.startPhase(1);
    expect(game.countries().map((c) => c.id)).toEqual(['USA', 'SUN', 'DEU']);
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

  it('tells what a decision changed, and at the next event what happened meanwhile', () => {
    const content = {
      ...testContent,
      wars: [{ id: 'test_war', name: 'the war in the test', point: [0, 0] as [number, number] }],
      events: testContent.events.map((e) => (e.id === 'occupation_policy' ? { ...e, options: e.options.map((o) => ({ ...o, startWar: { id: 'test_war', sides: [['USA'], ['SUN']] as [string[], string[]], casualties: 1 }, later: [{ in: '2m', endWar: 'test_war' }] })) } : e)),
    };
    game.load(content);
    game.startPhase(1);
    expect(game.changes()).toEqual([]);
    game.choose('rebuild');
    expect(game.changes().map((c) => c.text)).toEqual(['The war in the test begins.']);
    expect(game.signs().map((s) => s.id)).toEqual(['test_war']);
    expect(game.steps().map((s) => s.event.id)).toEqual(['occupation_policy']);
    game.continue();
    expect(game.currentEvent()?.id).toBe('berlin_crisis');
    expect(game.changes().map((c) => c.text)).toEqual(['The war in the test ends.']);
    expect(game.signs()).toEqual([]);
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

  it('derives the first phase from content', () => {
    expect(game.firstPhase()).toBeNull();
    game.load({ ...testContent, phases: [...testContent.phases].reverse() });
    expect(game.firstPhase()?.id).toBe(1);
  });

  it('autosaves when a phase starts and after every choice', async () => {
    game.load(testContent);
    await game.startPhase(1);
    const id = game.save()?.saveId;
    expect(saves.saves()).toEqual([expect.objectContaining({ saveId: id, phase: 1, startMode: 'historical', choices: [] })]);
    await game.choose('rebuild');
    expect(game.choices()).toEqual([{ eventId: 'occupation_policy', optionId: 'rebuild' }]);
    expect(saves.saves()[0]?.choices).toEqual([{ eventId: 'occupation_policy', optionId: 'rebuild' }]);
  });

  it('resumes a save at the event that was waiting', async () => {
    game.load(testContent);
    await game.startPhase(1);
    await game.choose('rebuild');
    const id = game.save()!.saveId;
    game.leave();
    expect(game.status()).toBe('start');
    game.restore(id);
    expect(game.restoreProblem()).toBeNull();
    expect(game.status()).toBe('event');
    expect(game.currentEvent()?.id).toBe('berlin_crisis');
    expect(game.world()?.flags).toContain('germany_divided');
    expect(game.choices().length).toBe(1);
  });

  it('opens a finished save at its report', async () => {
    game.load(testContent);
    await game.startPhase(1);
    await game.choose('pastoralize');
    game.continue();
    const id = game.save()!.saveId;
    game.leave();
    game.restore(id);
    expect(game.status()).toBe('phase-end');
    expect(game.report()?.diff.choices.map((c) => c.eventId)).toEqual(['occupation_policy']);
  });

  it('offers to replay from the last valid point when the content changed', async () => {
    game.load(testContent);
    await game.startPhase(1);
    await game.choose('rebuild');
    const save = { ...game.save()!, contentVersion: 'old', choices: [...game.save()!.choices, { eventId: 'berlin_crisis', optionId: 'gone' }] };
    await saves.persist(save);
    game.leave();

    game.restore(save.saveId);
    expect(game.status()).toBe('start');
    expect(game.restoreProblem()).toEqual({
      message: 'This save was made with content version old, and the game now uses test-1. 1 of 2 decisions still fit.',
      validChoices: 1,
      totalChoices: 2,
      canReplay: true,
    });
    await game.resolveRestore('replay');
    expect(game.restoreProblem()).toBeNull();
    expect(game.currentEvent()?.id).toBe('berlin_crisis');
    expect(saves.saves()[0]).toMatchObject({ saveId: save.saveId, contentVersion: 'test-1', choices: [{ eventId: 'occupation_policy', optionId: 'rebuild' }] });
  });

  it('can start a broken save fresh, keeping the save', async () => {
    game.load(testContent);
    await game.startPhase(1);
    const save: SaveGame = { ...game.save()!, choices: [{ eventId: 'occupation_policy', optionId: 'gone' }] };
    await saves.persist(save);
    game.leave();
    game.restore(save.saveId);
    expect(game.restoreProblem()?.message).toBe('This save does not match the game content. 0 of 1 decisions still fit.');
    await game.resolveRestore('fresh');
    expect(game.save()?.saveId).toBe(save.saveId);
    expect(game.currentEvent()?.id).toBe('occupation_policy');
    expect(saves.saves()[0]?.choices).toEqual([]);
  });

  it('explains a save that cannot be rebuilt at all, and can only start fresh', async () => {
    game.load(testContent);
    const orphan = { ...saves.create(2, 'continue', 'test-1', 'deleted') };
    await saves.persist(orphan);
    game.restore(orphan.saveId);
    expect(game.restoreProblem()).toEqual({
      message: "This save can't be rebuilt: The earlier phase this save continues from has been deleted",
      validChoices: 0,
      totalChoices: 0,
      canReplay: false,
    });
    await game.resolveRestore('fresh');
    expect(game.save()).toMatchObject({ phase: 2, startMode: 'historical' });
    expect(game.currentEvent()?.id).toBe('aid_question');
  });

  it('can dismiss a restore problem', async () => {
    game.load(testContent);
    game.restore('missing');
    expect(game.restoreProblem()?.canReplay).toBe(false);
    game.dismissRestore();
    expect(game.restoreProblem()).toBeNull();
    expect(game.status()).toBe('start');
  });

  it('continues into the next phase with the player world, compared with history', async () => {
    game.load(testContent);
    await game.startPhase(1);
    await game.choose('pastoralize');
    game.continue();
    expect(game.nextPhase()?.id).toBe(2);
    expect(game.isLastPhase()).toBe(false);
    const first = game.save()!;

    await game.startPhase(2, 'continue');
    expect(game.save()).toMatchObject({ phase: 2, startMode: 'continue', previousSaveId: first.saveId });
    expect(game.world()?.flags).toContain('germany_neutral');
    expect(game.currentEvent()?.id).toBe('aid_question');
    expect(game.choices()).toEqual([]);
    // History has Germany divided, not neutral: the continued world starts out diverged.
    expect(game.divergence()).toBeGreaterThan(0);

    await game.choose('fund');
    expect(game.choices()).toEqual([{ eventId: 'aid_question', optionId: 'fund' }]);
    game.continue();
    expect(game.status()).toBe('phase-end');
    expect(game.nextPhase()).toBeNull();
    expect(game.isLastPhase()).toBe(true);
    expect(game.report()?.indicators).toEqual(compareIndicators(indicators(game.world()!), indicators(runBaseline(testContent, 2))));
    expect(game.report()?.divergence).toBeGreaterThan(0);
  });

  it('ends the game before a later phase that has no events yet', async () => {
    const last = testContent.phases.at(-1)!;
    game.load({ ...testContent, phases: [...testContent.phases, { ...last, id: last.id + 1, name: 'Unwritten' }] });
    await game.startPhase(last.id);
    expect(game.nextPhase()).toBeNull();
    expect(game.isLastPhase()).toBe(true);
  });

  it('only continues from a finished previous phase', async () => {
    game.load(testContent);
    expect(() => game.startPhase(2, 'continue')).toThrow('Phase 2 can only continue from a finished phase 1');
    await game.startPhase(1);
    expect(() => game.startPhase(2, 'continue')).toThrow('Phase 2 can only continue from a finished phase 1');
  });

  it('continues from a finished save chosen on the start screen', async () => {
    game.load(testContent);
    await game.startPhase(1);
    await game.choose('rebuild');
    game.continue();
    await game.choose('airlift');
    game.continue();
    const first = game.save()!.saveId;
    game.leave();
    await game.continueFrom(first);
    expect(game.save()).toMatchObject({ phase: 2, startMode: 'continue', previousSaveId: first });
    expect(game.currentEvent()?.id).toBe('aid_question');
  });

  it('replays a phase from the same start in a new save', async () => {
    game.load(testContent);
    await game.startPhase(1);
    await game.choose('pastoralize');
    game.continue();
    const first = game.save()!.saveId;
    await game.replayPhase();
    expect(game.save()?.saveId).not.toBe(first);
    expect(game.currentEvent()?.id).toBe('occupation_policy');
    expect(game.choices()).toEqual([]);
    expect(saves.saves().length).toBe(2);
  });

  it('keeps showing divergence at the end of a diverged phase', async () => {
    game.load(testContent);
    await game.startPhase(1);
    await game.choose('pastoralize');
    game.continue();
    expect(game.status()).toBe('phase-end');
    expect(game.divergence()).toBeGreaterThan(0);
    expect(game.divergence()).toBe(game.report()?.divergence);
  });

  it('clears an earlier restore problem when another save restores cleanly', async () => {
    game.load(testContent);
    await game.startPhase(1);
    const good = game.save()!.saveId;
    game.leave();
    game.restore('missing');
    expect(game.restoreProblem()).not.toBeNull();
    game.restore(good);
    expect(game.restoreProblem()).toBeNull();
    expect(game.currentEvent()?.id).toBe('occupation_policy');
  });

  it('goes back to the start screen when continuing an unfinished save', async () => {
    game.load(testContent);
    await game.startPhase(1);
    const id = game.save()!.saveId;
    game.leave();
    await expect(game.continueFrom(id)).rejects.toThrow('Only a finished phase can be continued');
    expect(game.status()).toBe('start');
  });

  describe('playing one country', () => {
    it('reports what the others decide, follows history with them, and says who decided in the save', async () => {
      game.load(testContent);
      await game.startPhase(1, 'historical', 'SUN');
      expect(game.role()).toBe('SUN');
      expect(game.status()).toBe('reports');
      expect(game.reports().map((r) => [r.event.id, r.optionId])).toEqual([['occupation_policy', 'rebuild'], ['berlin_crisis', 'airlift']]);
      expect(game.progress()?.decided).toBe(0);
      await game.continueReports();
      expect(game.status()).toBe('phase-end');
      expect(game.divergence()).toBe(0);
      expect(saves.saves()[0]).toMatchObject({ role: 'SUN', choices: [{ eventId: 'occupation_policy', optionId: 'rebuild' }, { eventId: 'berlin_crisis', optionId: 'airlift' }] });
    });

    it('leaves the player their own decisions, and keeps the country in the next phase and on replay', async () => {
      game.load(testContent);
      await game.startPhase(1, 'historical', 'USA');
      expect(game.status()).toBe('event');
      await game.choose('rebuild');
      game.continue();
      await game.choose('airlift');
      game.continue();
      await game.startPhase(2, 'continue');
      expect(game.save()?.role).toBe('USA');
      await game.replayPhase();
      expect(game.save()?.role).toBe('USA');
    });

    it('stores an answer, and rebuilds the same world from the save', async () => {
      const [first, ...rest] = testContent.events;
      const hostile = { ...first!, options: first!.options.map((o) => ({ ...o, effects: { ...o.effects, 'relations.SUN:USA': -20 } })) };
      game.load({ ...testContent, events: [hostile, ...rest] });
      await game.startPhase(1, 'historical', 'SUN');
      expect(game.reports().map((r) => r.answer?.options.length)).toEqual([undefined, 3]);
      await game.continueReports({ berlin_crisis: 'talk' });
      const world = game.world();
      expect(world?.relations['SUN:USA']).toBe(6);
      const id = game.save()!.saveId;
      expect(game.save()?.choices.at(-1)).toEqual({ eventId: 'answer:unfriendly:SUN:berlin_crisis', optionId: 'talk' });
      game.leave();
      game.restore(id);
      expect(game.restoreProblem()).toBeNull();
      expect(game.world()).toEqual(world);
    });
  });
});
