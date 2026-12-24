import { findEvent, isOthers, loadTimeline, nameInText, SaveFormatError, type ContentBundle, type EventDef, type SaveGame, type Timeline } from '@geosim/engine';

export interface SaveSummary {
  save: SaveGame;
  phaseName: string;
  /** The name of the one country played, if not every one. */
  roleName?: string;
  /** The player's own decisions, without those the other countries took. */
  decisions: number;
  /** The world's date after the last decision ('' when the save cannot be rebuilt). */
  date: string;
  /** True when every event of the phase has been decided. */
  finished: boolean;
  /** Why the save cannot be resumed as it is, or null. */
  problem: string | null;
  /** How many saves continue this one (deleting it would break them). */
  continuedBy: number;
  /** The save still fits, but was last played with another content version. */
  otherVersion: boolean;
}

/** The save and the earlier-phase saves it continues, oldest first. */
export function timelineOf(saves: SaveGame[], saveId: string): Timeline {
  const byId = new Map(saves.map((s) => [s.saveId, s]));
  const timeline: SaveGame[] = [];
  let id: string | undefined = saveId;
  while (id !== undefined) {
    const save = byId.get(id);
    if (!save) throw new SaveFormatError(timeline.length ? 'The earlier phase this save continues from has been deleted' : 'This save no longer exists');
    if (timeline.includes(save)) throw new SaveFormatError('This save continues itself');
    timeline.unshift(save);
    id = save.previousSaveId;
  }
  return timeline;
}

export function summarizeSaves(content: ContentBundle, saves: SaveGame[]): SaveSummary[] {
  return saves.map((save) => {
    const continuedBy = saves.filter((s) => s.previousSaveId === save.saveId).length;
    const otherVersion = save.contentVersion !== content.version;
    const phaseName = content.phases.find((p) => p.id === save.phase)?.name ?? `Phase ${save.phase}`;
    const role = save.role;
    const country = role ? content.countries.find((c) => c.id === role) : undefined;
    const own = role ? save.choices.filter((c) => !isOthers(findEvent(content, c.eventId) ?? ({} as EventDef), role)) : save.choices;
    const about = { decisions: own.length, ...(role ? { roleName: country ? nameInText(country, { flags: [] }) : role } : {}) };
    try {
      const loaded = loadTimeline(content, timelineOf(saves, save.saveId));
      if (loaded.error) return { save, phaseName, ...about, date: loaded.world.date, finished: false, problem: 'This save no longer matches the game content', continuedBy, otherVersion };
      return { save, phaseName, ...about, date: loaded.world.date, finished: loaded.finished, problem: null, continuedBy, otherVersion };
    } catch (e) {
      return { save, phaseName, ...about, date: '', finished: false, problem: (e as Error).message, continuedBy, otherVersion };
    }
  });
}
