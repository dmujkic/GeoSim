import type { ContentBundle, WorldState } from './types';
import { endPhase, type Step } from './game';
import { contentFor, loadSaveWorld, parseSave, SaveFormatError, type LoadedSave, type SaveGame } from './save';

/** A save together with the earlier-phase saves it continues, oldest first. */
export type Timeline = SaveGame[];

/** The export-file layout this version reads and writes. Bump it when the file changes incompatibly. */
export const TIMELINE_FORMAT = 1;
const KIND = 'geosim-timeline';

/** Thrown when an earlier phase of a timeline no longer replays to its end with this content. */
export class TimelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimelineError';
  }
}

/** Checks that the first save starts from history and every later save continues the one before it. */
export function checkTimeline(timeline: Timeline): void {
  if (timeline.length === 0) throw new SaveFormatError('A timeline needs at least one save');
  timeline.forEach((save, i) => {
    const prev = timeline[i - 1];
    if (!prev) {
      if (save.startMode !== 'historical' || save.previousSaveId !== undefined) throw new SaveFormatError(`Save "${save.saveId}" continues a save that is missing from the timeline`);
      return;
    }
    if (save.startMode !== 'continue' || save.previousSaveId !== prev.saveId || save.phase !== prev.phase + 1) {
      throw new SaveFormatError(`Save "${save.saveId}" does not continue save "${prev.saveId}"`);
    }
  });
}

export function exportTimeline(timeline: Timeline): string {
  checkTimeline(timeline);
  return JSON.stringify({ kind: KIND, format: TIMELINE_FORMAT, saves: timeline }, null, 2);
}

export function importTimeline(text: string): Timeline {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new SaveFormatError('This file is not valid JSON');
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data) || (data as Record<string, unknown>)['kind'] !== KIND) {
    throw new SaveFormatError('This file is not a GeoSim timeline');
  }
  const record = data as Record<string, unknown>;
  if (record['format'] !== TIMELINE_FORMAT) {
    throw new SaveFormatError(`Unsupported timeline format ${String(record['format'])}; this version reads format ${TIMELINE_FORMAT}`);
  }
  const saves = record['saves'];
  if (!Array.isArray(saves)) throw new SaveFormatError('"saves" must be a list');
  const timeline = saves.map((s, i) => {
    try {
      return parseSave(s);
    } catch (e) {
      throw new SaveFormatError(`Save ${i + 1}: ${(e as Error).message}`);
    }
  });
  checkTimeline(timeline);
  return timeline;
}

export interface LoadedTimeline extends LoadedSave {
  /** The final world of the previous phase (endPhase applied), when the last save continues one. */
  previous?: WorldState;
}

/**
 * Rebuilds the world of the timeline's last save. Every earlier save must replay to the end of its
 * phase (otherwise TimelineError); the last save may stop early, reported through `error` exactly
 * like loadSaveWorld. `onStep` is told of every decision of every phase. `versionMismatch` is true when any save was made with other content.
 */
export function loadTimeline(content: ContentBundle, timeline: Timeline, onStep?: (step: Step) => void): LoadedTimeline {
  checkTimeline(timeline);
  let previous: WorldState | undefined;
  for (const save of timeline.slice(0, -1)) {
    const loaded = loadSaveWorld(content, save, previous, onStep);
    // A phase that was finished with other content stays finished, even if this content has another event for its last months.
    if (loaded.error || (!loaded.finished && !loaded.versionMismatch && !save.mixed)) throw new TimelineError(`Phase ${save.phase} of this timeline no longer matches the game content`);
    previous = endPhase(loaded.world, contentFor(content, save));
  }
  const last = timeline[timeline.length - 1] as SaveGame;
  const loaded = loadSaveWorld(content, last, previous, onStep);
  return {
    ...loaded,
    versionMismatch: timeline.some((s) => s.contentVersion !== content.version),
    ...(previous ? { previous } : {}),
  };
}
