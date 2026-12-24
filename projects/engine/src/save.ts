import type { ContentBundle, WorldState } from './types';
import { createWorld, replay, type Choice, type ReplayResult, type Step } from './game';
import { EngineError } from './state';

/** The save layout this version reads and writes. Bump it when SaveGame changes incompatibly. */
export const SAVE_FORMAT = 1;

/**
 * How the world works by itself, counted up whenever that changes: 1 is the living world (yearly rules, and events that can
 * happen to any country). A save keeps the rules it was begun with, because the same decisions lead to another world under
 * others. Saves from before there was a number have none, and are played on without a living world to the end of their phase.
 */
export const WORLD_RULES = 1;

export interface SaveGame {
  format: number;
  /** See `WORLD_RULES`. */
  rules?: number;
  saveId: string;
  playerId: string;
  phase: number;
  startMode: 'continue' | 'historical';
  previousSaveId?: string;
  /** The one country the player decides for; without it, for every one. */
  role?: string;
  contentVersion: string;
  /** Some of the decisions were made with other content than `contentVersion`, so they are believed as they stand (see `replay`). */
  mixed?: boolean;
  choices: Choice[];
  createdAt: string;
  updatedAt: string;
}

/** Storage for saves. The app implements it with IndexedDB; the backend will add a remote version. */
export interface SaveRepository {
  list(): Promise<SaveGame[]>;
  load(saveId: string): Promise<SaveGame | undefined>;
  save(game: SaveGame): Promise<void>;
  delete(saveId: string): Promise<void>;
}

export class SaveFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveFormatError';
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function parseSave(input: unknown): SaveGame {
  if (!isObject(input)) throw new SaveFormatError('A save must be a JSON object');
  const str = (key: string): string => {
    const v = input[key];
    if (typeof v !== 'string' || v === '') throw new SaveFormatError(`"${key}" must be a non-empty string`);
    return v;
  };
  const format = input['format'] === undefined ? SAVE_FORMAT : input['format'];
  if (typeof format !== 'number') throw new SaveFormatError('"format" must be a number');
  if (format !== SAVE_FORMAT) throw new SaveFormatError(`Unsupported save format ${format}; this version reads format ${SAVE_FORMAT}`);
  const saveId = str('saveId');
  const playerId = str('playerId');
  const phase = input['phase'];
  if (typeof phase !== 'number' || !Number.isInteger(phase) || phase < 1) throw new SaveFormatError('"phase" must be a positive integer');
  const startMode = input['startMode'];
  if (startMode !== 'continue' && startMode !== 'historical') throw new SaveFormatError('"startMode" must be "continue" or "historical"');
  const previousSaveId = input['previousSaveId'];
  if (previousSaveId !== undefined && typeof previousSaveId !== 'string') throw new SaveFormatError('"previousSaveId" must be a string');
  if (startMode === 'continue' && phase === 1) throw new SaveFormatError('Phase 1 must start from history');
  if (startMode === 'continue' && !previousSaveId) throw new SaveFormatError('"previousSaveId" is required when startMode is "continue"');
  const role = input['role'];
  if (role !== undefined && (typeof role !== 'string' || !/^[A-Z]{3}$/.test(role))) throw new SaveFormatError('"role" must be a country code');
  const rules = input['rules'];
  if (rules !== undefined && (typeof rules !== 'number' || !Number.isInteger(rules) || rules < 1)) throw new SaveFormatError('"rules" must be a positive integer');
  if (!Array.isArray(input['choices'])) throw new SaveFormatError('"choices" must be a list');
  const choices = input['choices'].map((c, i) => {
    if (!isObject(c) || typeof c['eventId'] !== 'string' || typeof c['optionId'] !== 'string') throw new SaveFormatError(`Choice ${i + 1} is invalid`);
    return { eventId: c['eventId'], optionId: c['optionId'] };
  });
  return {
    format: SAVE_FORMAT,
    ...(rules === undefined ? {} : { rules }),
    saveId,
    playerId,
    phase,
    startMode,
    ...(previousSaveId ? { previousSaveId } : {}),
    ...(role === undefined ? {} : { role }),
    contentVersion: str('contentVersion'),
    ...(input['mixed'] === true ? { mixed: true } : {}),
    choices,
    createdAt: str('createdAt'),
    updatedAt: str('updatedAt'),
  };
}

export function exportSave(save: SaveGame): string {
  return JSON.stringify(save, null, 2);
}

export function importSave(text: string): SaveGame {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new SaveFormatError('This file is not valid JSON');
  }
  return parseSave(data);
}

export interface LoadedSave extends ReplayResult {
  versionMismatch: boolean;
}

/** The content as a save plays it: without the living world if the save is from before there was one. */
export function contentFor(content: ContentBundle, save: Pick<SaveGame, 'rules'>): ContentBundle {
  if (save.rules !== undefined || !content.templates) return content;
  const { templates: _templates, ...rest } = content;
  return rest;
}

export function loadSaveWorld(content: ContentBundle, save: SaveGame, previousWorld?: WorldState, onStep?: (step: Step) => void): LoadedSave {
  if (save.startMode === 'continue' && !previousWorld) {
    throw new EngineError(`Save "${save.saveId}" continues an earlier phase; pass that phase's final world`);
  }
  const start = createWorld(content, save.phase, save.startMode === 'continue' ? previousWorld : undefined);
  return { ...replay(contentFor(content, save), start, save.choices, save.mixed === true || save.contentVersion !== content.version, onStep), versionMismatch: save.contentVersion !== content.version };
}
