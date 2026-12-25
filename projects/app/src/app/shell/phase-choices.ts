import type { ContentBundle } from '@geosim/engine';
import type { SaveSummary } from '../saves/save-summary';

export interface PhaseChoice {
  id: number;
  name: string;
  start: string;
  /** The content has events for this phase. */
  ready: boolean;
  /** Its events are not yet in the language of the content. */
  untranslated: boolean;
  /** The newest finished save of the phase before, to continue from; null when there is none. */
  continueFrom: string | null;
}

/** The start screen's phase list. `summaries` must be newest first (SaveService order). */
export function phaseChoices(content: ContentBundle, summaries: SaveSummary[]): PhaseChoice[] {
  return [...content.phases]
    .sort((a, b) => a.id - b.id)
    .map((phase) => ({
      id: phase.id,
      name: phase.name,
      start: phase.start,
      ready: content.events.some((e) => e.phase === phase.id),
      untranslated: content.untranslatedPhases?.includes(phase.id) ?? false,
      continueFrom: summaries.find((s) => s.save.phase === phase.id - 1 && s.finished && s.problem === null)?.save.saveId ?? null,
    }));
}
