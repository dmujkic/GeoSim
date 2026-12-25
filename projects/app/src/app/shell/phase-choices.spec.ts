import type { SaveGame } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import type { SaveSummary } from '../saves/save-summary';
import { phaseChoices } from './phase-choices';

const summary = (saveId: string, phase: number, finished: boolean, problem: string | null = null): SaveSummary => ({
  save: { saveId, phase } as SaveGame,
  phaseName: '',
  date: '',
  finished,
  problem,
  decisions: 0, continuedBy: 0,
  otherVersion: false,
});

describe('phaseChoices', () => {
  it('lists the content phases in order, with their start and whether they have events', () => {
    const content = { ...testContent, phases: [...testContent.phases].reverse(), events: testContent.events.filter((e) => e.phase === 1) };
    expect(phaseChoices(content, [])).toEqual([
      { id: 1, name: 'The postwar settlement', start: '1945-09', ready: true, untranslated: false, continueFrom: null },
      { id: 2, name: 'The hot edges', start: '1947-01', ready: false, untranslated: false, continueFrom: null },
    ]);
  });

  it('continues from the newest finished, healthy save of the phase before', () => {
    const summaries = [summary('broken', 1, true, 'This save no longer matches the game content'), summary('open', 1, false), summary('newest', 1, true), summary('older', 1, true)];
    expect(phaseChoices(testContent, summaries)[1]?.continueFrom).toBe('newest');
  });
});
