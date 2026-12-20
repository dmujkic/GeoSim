# GeoSim Plan 2b: Saves, Encyclopedia, Settings, About and Hosting — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the first playable into a complete v1 shell: saves that survive reloads (IndexedDB, autosave, resume, export/import, the spec §10 recovery flow), continuing into the next phase, an encyclopedia, a country panel with a keyboard route, persisted settings, an About page, a shared accessible dialog, a narrow-screen sheet, and static hosting on GitHub Pages with a production-bundle smoke test.

**Architecture:** The engine gains a pure `timeline.ts` (a save plus the earlier-phase saves it continues, export/import and rebuild) so a future backend can reuse it. The app gets a `saves/` area (IndexedDB repository behind the engine's `SaveRepository`, a memory fallback, and a `SaveService`), and `GameService` grows phase modes, autosave and restore. All dialogs render in one `DialogOutlet` outside an `.app-body` wrapper that becomes `inert` while a dialog is open; a root `DialogService` owns which dialog is open and returns focus to the opener. Hosting is a GitHub Actions job that builds with `--base-href /GeoSim/`, smoke-tests that exact bundle with Playwright and deploys it to GitHub Pages once the repo is public.

**Tech Stack:** Angular 22.3 (standalone, zoneless, signals, Vitest + jsdom), fake-indexeddb 6.2.9 (tests only), Playwright 1.66.1, Node 24, TypeScript 6.0.3, GitHub Pages (actions/upload-pages-artifact v5, actions/deploy-pages v5).

**Spec:** `docs/superpowers/specs/2026-12-20-geosim-design.md` (§3, §6.5, §7, §8, §9, §10, §11). **Follows:** Plan 2a (merged). **Review follow-ups:** `docs/superpowers/follow-ups.md`, section "Plan 2b" — every item is mapped in the table at the end of this plan.

## Decisions made while planning (2026-12-20)

- **Host:** GitHub Pages at `https://dmujkic.github.io/GeoSim/`. The repo is private today; **the user flips it to public themself** (no `gh repo edit` by an agent). Until then the deploy job is skipped, and the production smoke test still runs in CI.
- **"Report an error":** a GitHub issue form (`.github/ISSUE_TEMPLATE/content-error.yml`, label `content-error`) in `dmujkic/GeoSim`, pre-filled through query parameters.
- **No code licence** for now (all rights reserved). Map data stays CC BY-NC-SA 4.0.
- **Saves:** one save per phase playthrough, autosaved after every choice (and when a phase starts). Continuing into the next phase creates a new save whose `previousSaveId` points at the finished one.
- **Export file = timeline:** the save plus the earlier-phase saves it continues, oldest first: `{ "kind": "geosim-timeline", "format": 1, "saves": [...] }`.
- **Dialogs instead of routes** for settings, encyclopedia, countries, About, import errors and restore problems. `@angular/router` and `@angular/forms` are removed.
- **Settings** live in `localStorage` (`geosim.settings`). If storage is blocked they last for the visit.
- **"Start fresh"** in the §10 flow keeps the same save and clears its decisions, starting its phase from the same starting world when that world can still be rebuilt, otherwise from history.

## Prototype findings (scratchpad, 2026-12-20)

- jsdom 31 (the unit-test DOM) has **no** `HTMLDialogElement.showModal/close` and no `inert` property. So the dialog is a custom `role="dialog"` element, and `inert` is always set as an attribute (`[attr.inert]`), as plan 2a already does.
- `globalThis.indexedDB` is undefined in jsdom. `new IDBFactory()` from `fake-indexeddb` gives an isolated database per test. `structuredClone`, `File.text()` and `URL.createObjectURL` exist.
- `ng build --base-href /GeoSim/` writes `<base href="/GeoSim/">`; the relative `content/…` and `map/…` URLs then resolve under `/GeoSim/`. Output folder: `projects/app/dist/app/browser`.

## Global Constraints

- Node `>=24`; every shell command that uses node/npm/npx starts with `source ~/.nvm/nvm.sh && nvm use >/dev/null && `.
- TypeScript `6.0.3`. Angular `^22.3.0`. Vitest `5.1.2`. Playwright `1.66.1`. `fake-indexeddb` `6.2.9` (devDependency of `@geosim/app` only).
- The engine (`projects/engine/src`) stays free of Angular, DOM and Node APIs, with no randomness. The app imports it only as `@geosim/engine`.
- Map credit line `Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0` stays a fixed footer that nothing covers: dialogs and backdrops stop `2.4rem` above the bottom.
- Visual style: classic atlas (paper `#f4efe3`, ink `#2b2a26`, Georgia serif, muted bloc colours paired with patterns). New CSS goes into `projects/app/src/styles.css`, using the existing custom properties.
- The historical option is **not** marked before choosing unless the player turns on the "show the historical option" setting (default off). Every choice still needs confirmation.
- `inert` is always set with `[attr.inert]` (value `''` or `null`), never the property.
- Components are standalone, use signal `input()`/`output()`, and keep services out of presentational components where an output does the job (plan 2a pattern).
- Generated files that must not be committed: `projects/app/public/content/`, `projects/app/dist/`, `.cache/`, Playwright output.
- Run the full chain before the final merge: `npm run typecheck && npm test && npm run content:check && npm run app:build && npm run app:e2e && npm run app:e2e:prod`.
- Commit messages end with your harness's Co-Authored-By attribution line.

---

## File Structure

```
projects/engine/
├─ src/timeline.ts                     NEW timeline: check, export/import, loadTimeline, TimelineError
├─ src/index.ts                        + export timeline
└─ test/timeline.test.ts, baseline.test.ts (+ diverged baselineAt log)

projects/app/
├─ package.json                        + fake-indexeddb; − @angular/forms, @angular/router; + build:pages, e2e:prod
├─ playwright.prod.config.ts           NEW production-bundle smoke test config
├─ e2e/play.spec.ts                    + reload, diverged path, export/import, settings, countries, narrow screen
├─ e2e-prod/serve.mjs, smoke.spec.ts   NEW static server under /GeoSim/ and the smoke test
└─ src/
   ├─ styles.css                       dialogs, start screen, save list, codex, country panel, sheet, layout
   ├─ testing/test-content.ts          + phase 2 + one phase-2 event + codex entries + codexLinks
   └─ app/
      ├─ app.ts (+ spec)               .app-body wrapper, dialog outlet, saves wiring, phase choices
      ├─ app.config.ts                 housekeeping
      ├─ config.ts                     + CONTENT_ERROR_TEMPLATE
      ├─ saves/save-repository.ts      AppSaveRepository, SAVE_REPOSITORY token, sortSaves
      ├─ saves/memory-save-repository.ts
      ├─ saves/local-save-repository.ts IndexedDB
      ├─ saves/save-summary.ts         timelineOf, summarizeSaves
      ├─ saves/save.service.ts         playerId, list, persist (fallback), export/import
      ├─ saves/save-list.ts            "Your saves" list
      ├─ game/game.service.ts          phases, autosave, restore (§10), next phase, leave
      ├─ shell/dialog.service.ts       which dialog is open; focus return
      ├─ shell/dialog.ts               shared dialog primitive
      ├─ shell/dialog-outlet.ts        renders the open dialog
      ├─ shell/top-bar.ts              tension text, menu
      ├─ shell/start-screen.ts         phases from content, saves, import, links
      ├─ shell/phase-choices.ts        phase list with "continue my world"
      ├─ shared/file-downloader.ts     download a text file
      ├─ shared/report-url.ts          pre-filled issue-form URL
      ├─ settings/settings.service.ts, settings-panel.ts
      ├─ codex/codex-panel.ts          encyclopedia
      ├─ country/country-details.ts, country-panel.ts, country-list.ts
      ├─ about/about-panel.ts
      ├─ event/event-window.ts         codex links, report link, ignores keys under a dialog
      ├─ event/result-panel.ts         heading order, shared report URL
      ├─ report/phase-report.ts        continue / replay / export / start screen; headings
      └─ map/world-map.ts, map-data.ts  click → country, upcoming markers, counter-scaled markers, memoised paths, damaged-file error

.github/ISSUE_TEMPLATE/content-error.yml   NEW issue form
.github/workflows/ci.yml                    + prod-smoke job, deploy job (public repo only)
README.md                                   status, play link, commands, credits
docs/superpowers/follow-ups.md              updated at the end
```

---
### Task 1: Engine timelines (a save plus the saves it continues)

**Files:**
- Create: `projects/engine/src/timeline.ts`, `projects/engine/test/timeline.test.ts`
- Modify: `projects/engine/src/index.ts`, `projects/engine/test/baseline.test.ts`

**Interfaces:**
- Consumes (existing): `SaveGame`, `SaveFormatError`, `parseSave`, `loadSaveWorld`, `LoadedSave` from `save.ts`; `endPhase` from `game.ts`.
- Produces:
  - `type Timeline = SaveGame[]` (oldest first)
  - `const TIMELINE_FORMAT = 1`
  - `checkTimeline(timeline: Timeline): void` (throws `SaveFormatError`)
  - `exportTimeline(timeline: Timeline): string`
  - `importTimeline(text: string): Timeline` (throws `SaveFormatError`)
  - `class TimelineError extends Error`
  - `interface LoadedTimeline extends LoadedSave { previous?: WorldState }`
  - `loadTimeline(content: ContentBundle, timeline: Timeline): LoadedTimeline` (throws `SaveFormatError`, `TimelineError`, or `EngineError` for a phase the content does not have)

Why: a "continue" save cannot be rebuilt without the final world of the phase before it, so every place that rebuilds, exports or imports a save needs the whole chain. Keeping this in the engine lets the future backend check submitted timelines the same way.

- [ ] **Step 1: Write the failing tests**

`projects/engine/test/timeline.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { checkTimeline, exportTimeline, importTimeline, loadTimeline, TimelineError, TIMELINE_FORMAT } from '../src/timeline';
import { SaveFormatError, type SaveGame } from '../src/save';
import type { ContentBundle } from '../src/types';
import { fixtureContent } from './fixture-content';

const twoPhases: ContentBundle = {
  ...fixtureContent,
  phases: [...fixtureContent.phases, { ...fixtureContent.phases[0]!, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12' }],
};

const phase1: SaveGame = {
  format: 1,
  saveId: 's1',
  playerId: 'p1',
  phase: 1,
  startMode: 'historical',
  contentVersion: 'test-1',
  choices: [
    { eventId: 'occupation_policy', optionId: 'rebuild' },
    { eventId: 'berlin_crisis', optionId: 'airlift' },
    { eventId: 'marshall_echo', optionId: 'accept' },
  ],
  createdAt: '2026-12-20T10:00:00Z',
  updatedAt: '2026-12-20T10:05:00Z',
};
const phase2: SaveGame = { ...phase1, saveId: 's2', phase: 2, startMode: 'continue', previousSaveId: 's1', choices: [] };

describe('checkTimeline', () => {
  it('accepts a historical save, and a save that continues the one before it', () => {
    expect(() => checkTimeline([phase1])).not.toThrow();
    expect(() => checkTimeline([phase1, phase2])).not.toThrow();
    expect(() => checkTimeline([{ ...phase1, phase: 3 }])).not.toThrow();
  });
  it.each([
    [[], 'A timeline needs at least one save'],
    [[phase2], 'Save "s2" continues a save that is missing from the timeline'],
    [[phase1, { ...phase2, previousSaveId: 'other' }], 'Save "s2" does not continue save "s1"'],
    [[phase1, { ...phase2, phase: 3 }], 'Save "s2" does not continue save "s1"'],
    [[phase1, { ...phase2, startMode: 'historical' as const }], 'Save "s2" does not continue save "s1"'],
  ])('rejects broken chains (%#)', (timeline, message) => {
    expect(() => checkTimeline(timeline)).toThrow(SaveFormatError);
    expect(() => checkTimeline(timeline)).toThrow(message);
  });
});

describe('export and import', () => {
  it('round-trips a timeline', () => {
    const text = exportTimeline([phase1, phase2]);
    expect(JSON.parse(text)).toMatchObject({ kind: 'geosim-timeline', format: TIMELINE_FORMAT });
    expect(importTimeline(text)).toEqual([phase1, phase2]);
  });
  it('refuses to export a broken chain', () => {
    expect(() => exportTimeline([phase2])).toThrow(SaveFormatError);
  });
  it.each([
    ['not json', 'This file is not valid JSON'],
    ['[]', 'This file is not a GeoSim timeline'],
    [JSON.stringify(phase1), 'This file is not a GeoSim timeline'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 2, saves: [] }), 'Unsupported timeline format 2; this version reads format 1'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 1, saves: 'x' }), '"saves" must be a list'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 1, saves: [phase1, { ...phase2, phase: 0 }] }), 'Save 2: "phase" must be a positive integer'],
    [JSON.stringify({ kind: 'geosim-timeline', format: 1, saves: [phase2] }), 'Save "s2" continues a save that is missing from the timeline'],
  ])('rejects bad files (%#)', (text, message) => {
    expect(() => importTimeline(text)).toThrow(SaveFormatError);
    expect(() => importTimeline(text)).toThrow(message);
  });
});

describe('loadTimeline', () => {
  it('rebuilds a phase-1 save like loadSaveWorld', () => {
    const loaded = loadTimeline(fixtureContent, [phase1]);
    expect(loaded.finished).toBe(true);
    expect(loaded.error).toBeUndefined();
    expect(loaded.previous).toBeUndefined();
    expect(loaded.world.flags).toContain('marshall_plan');
  });

  it('carries the final world of the previous phase into a continued phase', () => {
    const loaded = loadTimeline(twoPhases, [phase1, phase2]);
    expect(loaded.previous?.phase).toBe(1);
    expect(loaded.previous?.date).toBe('1946-12');
    expect(loaded.world.phase).toBe(2);
    expect(loaded.world.date).toBe('1947-01');
    expect(loaded.world.flags).toContain('marshall_plan');
    expect(loaded.finished).toBe(true);
  });

  it('reports where the last save stops matching the content', () => {
    const broken = { ...phase1, choices: [phase1.choices[0]!, { eventId: 'berlin_crisis', optionId: 'gone' }] };
    const loaded = loadTimeline(fixtureContent, [broken]);
    expect(loaded.applied).toBe(1);
    expect(loaded.error).toContain('has no option "gone"');
  });

  it('throws when an earlier phase no longer replays to its end', () => {
    const unfinished = { ...phase1, choices: phase1.choices.slice(0, 1) };
    expect(() => loadTimeline(twoPhases, [unfinished, phase2])).toThrow(TimelineError);
    expect(() => loadTimeline(twoPhases, [unfinished, phase2])).toThrow('Phase 1 of this timeline no longer matches the game content');
  });

  it('flags a version mismatch in any save of the timeline', () => {
    expect(loadTimeline(twoPhases, [phase1, phase2]).versionMismatch).toBe(false);
    expect(loadTimeline(twoPhases, [{ ...phase1, contentVersion: 'old' }, phase2]).versionMismatch).toBe(true);
  });
});
```

In `projects/engine/test/baseline.test.ts`, inside `describe('baselineAt', ...)`, after the test `'includes events in the player month once the player has decided them'`, add:
```ts
  it('on a diverged path, keeps only the history before the player month', () => {
    const player = pending([
      { eventId: 'occupation_policy', optionId: 'pastoralize' },
      { eventId: 'stability_crisis_deu', optionId: 'send_aid' },
    ]);
    expect(player.date).toBe('1946-03');
    const base = baselineAt(fixtureContent, player);
    expect(base.log).toEqual([{ date: '1945-09', eventId: 'occupation_policy', optionId: 'rebuild' }]);
    expect(divergence(player, base)).toBeGreaterThan(0);
  });
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/engine`
Expected: FAIL: `timeline.test.ts` cannot resolve `../src/timeline`. The new `baselineAt` test passes already (it pins existing behaviour; if it fails, stop and report the actual log instead of changing the engine).

- [ ] **Step 3: Implement `timeline.ts`**

`projects/engine/src/timeline.ts`:
```ts
import type { ContentBundle, WorldState } from './types';
import { endPhase } from './game';
import { loadSaveWorld, parseSave, SaveFormatError, type LoadedSave, type SaveGame } from './save';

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
      if (save.startMode !== 'historical') throw new SaveFormatError(`Save "${save.saveId}" continues a save that is missing from the timeline`);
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
 * like loadSaveWorld. `versionMismatch` is true when any save was made with other content.
 */
export function loadTimeline(content: ContentBundle, timeline: Timeline): LoadedTimeline {
  checkTimeline(timeline);
  let previous: WorldState | undefined;
  for (const save of timeline.slice(0, -1)) {
    const loaded = loadSaveWorld(content, save, previous);
    if (loaded.error || !loaded.finished) throw new TimelineError(`Phase ${save.phase} of this timeline no longer matches the game content`);
    previous = endPhase(loaded.world, content);
  }
  const last = timeline[timeline.length - 1] as SaveGame;
  const loaded = loadSaveWorld(content, last, previous);
  return {
    ...loaded,
    versionMismatch: timeline.some((s) => s.contentVersion !== content.version),
    ...(previous ? { previous } : {}),
  };
}
```

In `projects/engine/src/index.ts` add a last line:
```ts
export * from './timeline';
```

- [ ] **Step 4: Run the engine tests and typecheck**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/engine && npm run typecheck -w @geosim/engine`
Expected: PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add projects/engine/src/timeline.ts projects/engine/src/index.ts projects/engine/test/timeline.test.ts projects/engine/test/baseline.test.ts
git commit -m "feat(engine): timelines of saves for continue, export and import"
```

---

### Task 2: Save storage (IndexedDB repository, memory fallback) and dependency housekeeping

**Files:**
- Create: `projects/app/src/app/saves/save-order.ts`, `projects/app/src/app/saves/save-repository.ts`, `projects/app/src/app/saves/memory-save-repository.ts`, `projects/app/src/app/saves/local-save-repository.ts`, `projects/app/src/app/saves/save-repositories.spec.ts`
- Modify: `projects/app/package.json`, `package-lock.json`, `projects/app/src/app/app.config.ts`

**Interfaces:**
- Consumes: `SaveGame`, `SaveRepository`, `parseSave`, `compareIds` from `@geosim/engine`.
- Produces:
  - `interface AppSaveRepository extends SaveRepository { readonly persistent: boolean }` and `sortSaves` (in `save-order.ts`, re-exported from `save-repository.ts`)
  - `const SAVE_REPOSITORY: InjectionToken<AppSaveRepository>` (root default: IndexedDB when `indexedDB` exists, otherwise memory)
  - `sortSaves(saves: SaveGame[]): SaveGame[]` (newest `updatedAt` first, then `saveId`)
  - `class MemorySaveRepository implements AppSaveRepository` (`persistent = false`)
  - `class LocalSaveRepository implements AppSaveRepository` (`persistent = true`), `constructor(factory: IDBFactory, name = 'geosim')`. `list()` skips stored records that fail `parseSave`; `load()` returns `undefined` for them.

- [ ] **Step 1: Housekeeping and the test dependency**

Run:
```bash
source ~/.nvm/nvm.sh && nvm use >/dev/null && npm uninstall -w @geosim/app @angular/forms @angular/router && npm install -D -w @geosim/app fake-indexeddb@6.2.9
```
Check `projects/app/package.json`: `@angular/forms` and `@angular/router` are gone from `dependencies`, and `"fake-indexeddb": "6.2.9"` is in `devDependencies` (pin the exact version; remove a `^` if npm added one, then run `npm install` again).

Replace `projects/app/src/app/app.config.ts` with:
```ts
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners()],
};
```

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm run typecheck -w @geosim/app && npm test -w @geosim/app`
Expected: PASS (nothing imported forms or the router).

- [ ] **Step 2: Write the failing tests**

`projects/app/src/app/saves/save-repositories.spec.ts`:
```ts
import { IDBFactory } from 'fake-indexeddb';
import type { SaveGame } from '@geosim/engine';
import { LocalSaveRepository } from './local-save-repository';
import { MemorySaveRepository } from './memory-save-repository';
import { sortSaves, type AppSaveRepository } from './save-repository';

const save = (saveId: string, updatedAt: string, choices = 0): SaveGame => ({
  format: 1,
  saveId,
  playerId: 'p1',
  phase: 1,
  startMode: 'historical',
  contentVersion: 'test-1',
  choices: Array.from({ length: choices }, (_, i) => ({ eventId: `e${i}`, optionId: 'o' })),
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt,
});

describe('sortSaves', () => {
  it('puts the most recently updated save first, then orders by id', () => {
    const a = save('a', '2026-12-20T10:00:00.000Z');
    const b = save('b', '2026-12-20T11:00:00.000Z');
    const c = save('c', '2026-12-20T10:00:00.000Z');
    expect(sortSaves([a, c, b]).map((s) => s.saveId)).toEqual(['b', 'a', 'c']);
  });
});

describe.each([
  ['MemorySaveRepository', () => new MemorySaveRepository(), false],
  ['LocalSaveRepository', () => new LocalSaveRepository(new IDBFactory()), true],
] as const)('%s', (_name, make, persistent) => {
  let repo: AppSaveRepository;
  beforeEach(() => {
    repo = make();
  });

  it('says whether it survives a reload', () => {
    expect(repo.persistent).toBe(persistent);
  });

  it('saves, loads, overwrites and deletes', async () => {
    expect(await repo.list()).toEqual([]);
    expect(await repo.load('a')).toBeUndefined();
    await repo.save(save('a', '2026-12-20T10:00:00.000Z'));
    await repo.save(save('b', '2026-12-20T11:00:00.000Z'));
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['b', 'a']);
    await repo.save(save('a', '2026-12-20T12:00:00.000Z', 2));
    expect((await repo.load('a'))?.choices.length).toBe(2);
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['a', 'b']);
    await repo.delete('a');
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['b']);
  });

  it('hands out copies, so callers cannot change stored saves', async () => {
    const original = save('a', '2026-12-20T10:00:00.000Z', 1);
    await repo.save(original);
    original.choices.push({ eventId: 'x', optionId: 'y' });
    const loaded = await repo.load('a');
    loaded!.choices.push({ eventId: 'z', optionId: 'z' });
    expect((await repo.load('a'))?.choices.length).toBe(1);
  });
});

describe('LocalSaveRepository', () => {
  it('keeps saves across instances on the same database', async () => {
    const factory = new IDBFactory();
    await new LocalSaveRepository(factory).save(save('a', '2026-12-20T10:00:00.000Z'));
    expect((await new LocalSaveRepository(factory).list()).map((s) => s.saveId)).toEqual(['a']);
  });

  it('skips stored records that are not valid saves', async () => {
    const factory = new IDBFactory();
    const repo = new LocalSaveRepository(factory);
    await repo.save(save('a', '2026-12-20T10:00:00.000Z'));
    await repo.save({ ...save('broken', '2026-12-20T11:00:00.000Z'), phase: 0 });
    expect((await repo.list()).map((s) => s.saveId)).toEqual(['a']);
    expect(await repo.load('broken')).toBeUndefined();
  });

  it('rejects when storage cannot be opened, and tries again next time', async () => {
    let attempts = 0;
    const real = new IDBFactory();
    const factory = {
      open: (name: string, version?: number) => {
        attempts++;
        if (attempts === 1) throw new DOMException('denied', 'SecurityError');
        return real.open(name, version);
      },
    } as unknown as IDBFactory;
    const repo = new LocalSaveRepository(factory);
    await expect(repo.list()).rejects.toThrow('denied');
    expect(await repo.list()).toEqual([]);
    expect(attempts).toBe(2);
  });
});
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && cd projects/app && npx ng test --watch=false --include='src/app/saves/**'`
Expected: FAIL: the three modules cannot be resolved.

- [ ] **Step 4: Implement**

`projects/app/src/app/saves/save-order.ts`:
```ts
import { compareIds, type SaveGame, type SaveRepository } from '@geosim/engine';

export interface AppSaveRepository extends SaveRepository {
  /** False when saves only last until the page is closed. */
  readonly persistent: boolean;
}

/** Most recently updated first; ties ordered by id so the list never jumps around. */
export function sortSaves(saves: SaveGame[]): SaveGame[] {
  return [...saves].sort((a, b) => (a.updatedAt === b.updatedAt ? compareIds(a.saveId, b.saveId) : a.updatedAt < b.updatedAt ? 1 : -1));
}
```

`projects/app/src/app/saves/save-repository.ts`:
```ts
import { InjectionToken } from '@angular/core';
import { LocalSaveRepository } from './local-save-repository';
import { MemorySaveRepository } from './memory-save-repository';
import type { AppSaveRepository } from './save-order';

export { sortSaves, type AppSaveRepository } from './save-order';

/** Where saves live. Defaults to IndexedDB, or to memory when the browser has no IndexedDB. */
export const SAVE_REPOSITORY = new InjectionToken<AppSaveRepository>('SAVE_REPOSITORY', {
  providedIn: 'root',
  factory: () => (typeof indexedDB === 'undefined' ? new MemorySaveRepository() : new LocalSaveRepository(indexedDB)),
});
```

`projects/app/src/app/saves/memory-save-repository.ts`:
```ts
import type { SaveGame } from '@geosim/engine';
import { sortSaves, type AppSaveRepository } from './save-order';

/** Keeps saves in memory: the fallback when browser storage is unavailable, and handy in tests. */
export class MemorySaveRepository implements AppSaveRepository {
  readonly persistent = false;
  private readonly saves = new Map<string, SaveGame>();

  async list(): Promise<SaveGame[]> {
    return sortSaves([...this.saves.values()].map((s) => structuredClone(s)));
  }

  async load(saveId: string): Promise<SaveGame | undefined> {
    const save = this.saves.get(saveId);
    return save ? structuredClone(save) : undefined;
  }

  async save(game: SaveGame): Promise<void> {
    this.saves.set(game.saveId, structuredClone(game));
  }

  async delete(saveId: string): Promise<void> {
    this.saves.delete(saveId);
  }
}
```

`projects/app/src/app/saves/local-save-repository.ts`:
```ts
import { parseSave, type SaveGame } from '@geosim/engine';
import { sortSaves, type AppSaveRepository } from './save-order';

const DB_VERSION = 1;
const STORE = 'saves';

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Browser storage request failed'));
  });
}

/** A stored record that no longer parses (edited by hand, or written by a broken build) is ignored. */
function valid(record: unknown): SaveGame | undefined {
  try {
    return parseSave(record);
  } catch {
    return undefined;
  }
}

/** Saves in the browser's IndexedDB, one record per save keyed by saveId. */
export class LocalSaveRepository implements AppSaveRepository {
  readonly persistent = true;
  private db: Promise<IDBDatabase> | null = null;

  constructor(
    private readonly factory: IDBFactory,
    private readonly name = 'geosim',
  ) {}

  async list(): Promise<SaveGame[]> {
    const records = await this.run('readonly', (store) => store.getAll());
    return sortSaves(records.map(valid).filter((s): s is SaveGame => s !== undefined));
  }

  async load(saveId: string): Promise<SaveGame | undefined> {
    return valid(await this.run('readonly', (store) => store.get(saveId)));
  }

  async save(game: SaveGame): Promise<void> {
    await this.run('readwrite', (store) => store.put(game));
  }

  async delete(saveId: string): Promise<void> {
    await this.run('readwrite', (store) => store.delete(saveId));
  }

  private open(): Promise<IDBDatabase> {
    if (!this.db) {
      const opening = new Promise<IDBDatabase>((resolve, reject) => {
        const req = this.factory.open(this.name, DB_VERSION);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'saveId' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Could not open browser storage'));
        req.onblocked = () => reject(new Error('Browser storage is blocked by another GeoSim tab'));
      });
      // Forget a failed attempt so the next call tries again.
      opening.catch(() => {
        if (this.db === opening) this.db = null;
      });
      this.db = opening;
    }
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.open();
    const tx = db.transaction(STORE, mode);
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Browser storage failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Browser storage was interrupted'));
    });
    const [result] = await Promise.all([done(request(tx.objectStore(STORE))), finished]);
    return result;
  }
}
```

`save-order.ts` exists so the two repository classes and the token module do not import each other in a cycle.

- [ ] **Step 5: Run the tests and typecheck**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && cd projects/app && npx ng test --watch=false --include='src/app/saves/**' && cd ../.. && npm run typecheck -w @geosim/app`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add projects/app/package.json package-lock.json projects/app/src/app/app.config.ts projects/app/src/app/saves
git commit -m "feat(app): IndexedDB save repository with a memory fallback"
```

---

### Task 3: SaveService, save summaries and a second test phase

**Files:**
- Create: `projects/app/src/app/saves/save-summary.ts`, `projects/app/src/app/saves/save-summary.spec.ts`, `projects/app/src/app/saves/save.service.ts`, `projects/app/src/app/saves/save.service.spec.ts`
- Modify: `projects/app/src/testing/test-content.ts`, `projects/app/src/app/game/game.service.spec.ts` (one expectation)

**Interfaces:**
- Consumes: `SAVE_REPOSITORY`, `AppSaveRepository`, `MemorySaveRepository` (Task 2); `Timeline`, `loadTimeline`, `exportTimeline`, `importTimeline` (Task 1); `SAVE_FORMAT`, `SaveFormatError`, `SaveGame` from `@geosim/engine`.
- Produces:
  - `timelineOf(saves: SaveGame[], saveId: string): Timeline` (throws `SaveFormatError` with `'This save no longer exists'`, `'The earlier phase this save continues from has been deleted'` or `'This save continues itself'`)
  - `interface SaveSummary { save: SaveGame; phaseName: string; date: string; finished: boolean; problem: string | null }`
  - `summarizeSaves(content: ContentBundle, saves: SaveGame[]): SaveSummary[]` (same order as `saves`)
  - `SaveService` (root): `saves: Signal<SaveGame[]>`, `persistent: Signal<boolean>`, `playerId: string`, `refresh(): Promise<void>`, `persist(save): Promise<void>`, `remove(saveId): Promise<void>`, `create(phase: number, startMode: 'historical' | 'continue', contentVersion: string, previousSaveId?: string): SaveGame`, `timeline(saveId): Timeline`, `exportTimeline(saveId): TimelineFile`, `importText(text): Promise<SaveGame>`
  - `interface TimelineFile { filename: string; text: string }`
  - Test content: `testContent.phases[1]` = phase 2 "The hot edges" (1947-01 → 1947-12) and `aidEvent` (`aid_question`, options `fund` historical / `withhold`).

- [ ] **Step 1: Add a second phase to the test content**

In `projects/app/src/testing/test-content.ts`:

1. Add this event after `berlinEvent`:
```ts
export const aidEvent: EventDef = {
  id: 'aid_question',
  phase: 2,
  type: 'anchor',
  window: { from: '1947-03', to: '1947-06' },
  decider: 'USA',
  location: { country: 'DEU', point: [10.4, 51.1] },
  title: 'Aid for Europe',
  summary: 'Fund the recovery of Western Europe?',
  whatHappened: 'Congress funded the Marshall Plan.',
  sources,
  review: { status: 'ai-verified' },
  options: [
    { id: 'fund', label: 'Fund recovery', description: 'Large grants.', historical: true, plausibility: 'real', outcomeText: 'Aid flows.', effects: { 'DEU.economy': 10 } },
    { id: 'withhold', label: 'Withhold aid', description: 'Keep the money at home.', plausibility: 'real', outcomeText: 'Europe struggles.', effects: { 'DEU.economy': -10, 'world.tension': 5 } },
  ],
};
```

2. Move the phase-1 `historicalStart` object into a constant above `testContent` (same values as today) and add phase 2:
```ts
const historicalStart: PhaseDef['historicalStart'] = {
  world: { tension: 30, nuclearRisk: 20, decolonization: 10 },
  flags: [],
  relations: { 'SUN:USA': 20 },
  wars: [],
  countries: {
    USA: { stability: 80, economy: 85, military: 90, freedom: 80, alignment: 'west', alignmentStrength: 100, government: 'democracy', population: 140, nuclear: true },
    SUN: { stability: 70, economy: 40, military: 95, freedom: 10, alignment: 'east', alignmentStrength: 100, government: 'communist', population: 170, nuclear: false },
    DEU: { stability: 40, economy: 20, military: 0, freedom: 30, alignment: 'nonaligned', alignmentStrength: 0, government: 'occupied', population: 65, nuclear: false },
  },
};
```
and in `testContent`:
```ts
  phases: [
    { id: 1, name: 'The postwar settlement', start: '1945-09', end: '1946-12', historicalStart },
    { id: 2, name: 'The hot edges', start: '1947-01', end: '1947-12', historicalStart: { ...historicalStart, flags: ['germany_divided'] } },
  ],
```
and `events: [berlinEvent, occupationEvent, aidEvent],`. Change the import line to `import type { ContentBundle, EventDef, PhaseDef } from '@geosim/engine';`.

3. In `projects/app/src/app/game/game.service.spec.ts`, test `'counts the playable events of a phase'`: change `expect(game.playableEventCount(2)).toBe(0);` to `expect(game.playableEventCount(2)).toBe(1);` and add `expect(game.playableEventCount(3)).toBe(0);` below it.

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app`
Expected: PASS.

- [ ] **Step 2: Write the failing tests**

`projects/app/src/app/saves/save-summary.spec.ts`:
```ts
import type { SaveGame } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { summarizeSaves, timelineOf } from './save-summary';

const base: SaveGame = {
  format: 1,
  saveId: 'p1',
  playerId: 'player',
  phase: 1,
  startMode: 'historical',
  contentVersion: 'test-1',
  choices: [],
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
};
const finished1: SaveGame = { ...base, choices: [{ eventId: 'occupation_policy', optionId: 'rebuild' }, { eventId: 'berlin_crisis', optionId: 'airlift' }] };
const continued2: SaveGame = { ...base, saveId: 'p2', phase: 2, startMode: 'continue', previousSaveId: 'p1' };

describe('timelineOf', () => {
  it('walks back to the first save, oldest first', () => {
    expect(timelineOf([continued2, finished1], 'p2').map((s) => s.saveId)).toEqual(['p1', 'p2']);
  });
  it('explains missing and looping saves', () => {
    expect(() => timelineOf([], 'p1')).toThrow('This save no longer exists');
    expect(() => timelineOf([continued2], 'p2')).toThrow('The earlier phase this save continues from has been deleted');
    expect(() => timelineOf([{ ...base, previousSaveId: 'p1' }], 'p1')).toThrow('This save continues itself');
  });
});

describe('summarizeSaves', () => {
  it('describes saves in progress and finished ones', () => {
    const [inProgress, done] = summarizeSaves(testContent, [{ ...base, choices: finished1.choices.slice(0, 1) }, { ...finished1, saveId: 'p9' }]);
    expect(inProgress).toMatchObject({ phaseName: 'The postwar settlement', date: '1945-09', finished: false, problem: null });
    expect(done).toMatchObject({ finished: true, problem: null });
  });

  it('describes a continued phase through the save it continues', () => {
    const summaries = summarizeSaves(testContent, [continued2, finished1]);
    expect(summaries[0]).toMatchObject({ phaseName: 'The hot edges', date: '1947-01', finished: false, problem: null });
  });

  it('flags saves that no longer fit the content', () => {
    const broken = { ...base, choices: [{ eventId: 'occupation_policy', optionId: 'gone' }] };
    expect(summarizeSaves(testContent, [broken])[0]).toMatchObject({ finished: false, problem: 'This save no longer matches the game content' });
    expect(summarizeSaves(testContent, [continued2])[0]?.problem).toBe('The earlier phase this save continues from has been deleted');
    expect(summarizeSaves(testContent, [{ ...base, phase: 9 }])[0]).toMatchObject({ phaseName: 'Phase 9', problem: 'Unknown phase 9' });
  });
});
```

`projects/app/src/app/saves/save.service.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import type { SaveGame } from '@geosim/engine';
import { MemorySaveRepository } from './memory-save-repository';
import { SAVE_REPOSITORY, type AppSaveRepository } from './save-repository';
import { SaveService } from './save.service';

class FailingRepository implements AppSaveRepository {
  readonly persistent = true;
  list = (): Promise<SaveGame[]> => Promise.reject(new Error('denied'));
  load = (): Promise<SaveGame | undefined> => Promise.reject(new Error('denied'));
  save = (): Promise<void> => Promise.reject(new Error('denied'));
  delete = (): Promise<void> => Promise.reject(new Error('denied'));
}

function setup(repo: AppSaveRepository = new MemorySaveRepository()): SaveService {
  TestBed.configureTestingModule({ providers: [{ provide: SAVE_REPOSITORY, useValue: repo }] });
  return TestBed.inject(SaveService);
}

describe('SaveService', () => {
  beforeEach(() => localStorage.clear());

  it('keeps one anonymous player id per browser', () => {
    const first = setup().playerId;
    TestBed.resetTestingModule();
    expect(setup().playerId).toBe(first);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('creates new saves for this player', () => {
    const saves = setup();
    const save = saves.create(2, 'continue', 'test-1', 'prev');
    expect(save).toMatchObject({ format: 1, phase: 2, startMode: 'continue', previousSaveId: 'prev', contentVersion: 'test-1', choices: [], playerId: saves.playerId });
    expect(save.createdAt).toBe(save.updatedAt);
    expect(saves.create(1, 'historical', 'test-1')).not.toHaveProperty('previousSaveId');
    expect(saves.create(1, 'historical', 'test-1').saveId).not.toBe(save.saveId);
  });

  it('persists, lists and removes saves', async () => {
    const saves = setup();
    const save = saves.create(1, 'historical', 'test-1');
    await saves.persist(save);
    expect(saves.saves().map((s) => s.saveId)).toEqual([save.saveId]);
    expect(saves.persistent()).toBe(false); // memory repository in this test
    await saves.remove(save.saveId);
    expect(saves.saves()).toEqual([]);
  });

  it('falls back to memory when browser storage fails, and keeps playing', async () => {
    const saves = setup(new FailingRepository());
    expect(saves.persistent()).toBe(true);
    await saves.refresh();
    expect(saves.persistent()).toBe(false);
    const save = saves.create(1, 'historical', 'test-1');
    await saves.persist(save);
    expect(saves.saves().map((s) => s.saveId)).toEqual([save.saveId]);
  });

  it('exports a timeline and imports it again', async () => {
    const saves = setup();
    const first = { ...saves.create(1, 'historical', 'test-1'), saveId: 'a', updatedAt: '2026-12-20T10:00:00.000Z' };
    const second = { ...saves.create(2, 'continue', 'test-1', 'a'), saveId: 'b', updatedAt: '2026-12-21T09:00:00.000Z' };
    await saves.persist(first);
    await saves.persist(second);
    const file = saves.exportTimeline('b');
    expect(file.filename).toBe('geosim-phase2-2026-12-21.json');
    expect(JSON.parse(file.text).saves.map((s: SaveGame) => s.saveId)).toEqual(['a', 'b']);

    await saves.remove('a');
    await saves.remove('b');
    const imported = await saves.importText(file.text);
    expect(imported.saveId).toBe('b');
    expect(saves.saves().map((s) => s.saveId)).toEqual(['b', 'a']);
  });

  it('rejects files that are not timelines without storing anything', async () => {
    const saves = setup();
    await expect(saves.importText('{"hello": 1}')).rejects.toThrow('This file is not a GeoSim timeline');
    expect(saves.saves()).toEqual([]);
  });
});
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && cd projects/app && npx ng test --watch=false --include='src/app/saves/**'`
Expected: FAIL: `save-summary` and `save.service` cannot be resolved.

- [ ] **Step 4: Implement**

`projects/app/src/app/saves/save-summary.ts`:
```ts
import { loadTimeline, SaveFormatError, type ContentBundle, type SaveGame, type Timeline } from '@geosim/engine';

export interface SaveSummary {
  save: SaveGame;
  phaseName: string;
  /** The world's date after the last decision ('' when the save cannot be rebuilt). */
  date: string;
  /** True when every event of the phase has been decided. */
  finished: boolean;
  /** Why the save cannot be resumed as it is, or null. */
  problem: string | null;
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
    const phaseName = content.phases.find((p) => p.id === save.phase)?.name ?? `Phase ${save.phase}`;
    try {
      const loaded = loadTimeline(content, timelineOf(saves, save.saveId));
      if (loaded.error) return { save, phaseName, date: loaded.world.date, finished: false, problem: 'This save no longer matches the game content' };
      return { save, phaseName, date: loaded.world.date, finished: loaded.finished, problem: null };
    } catch (e) {
      return { save, phaseName, date: '', finished: false, problem: (e as Error).message };
    }
  });
}
```

`projects/app/src/app/saves/save.service.ts`:
```ts
import { Injectable, inject, signal } from '@angular/core';
import { exportTimeline, importTimeline, SAVE_FORMAT, type SaveGame, type Timeline } from '@geosim/engine';
import { MemorySaveRepository } from './memory-save-repository';
import { SAVE_REPOSITORY, type AppSaveRepository } from './save-repository';
import { timelineOf } from './save-summary';

const PLAYER_KEY = 'geosim.playerId';

function loadPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(PLAYER_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export interface TimelineFile {
  filename: string;
  text: string;
}

@Injectable({ providedIn: 'root' })
export class SaveService {
  private repo: AppSaveRepository = inject(SAVE_REPOSITORY);
  private readonly _saves = signal<SaveGame[]>([]);
  private readonly _persistent = signal(this.repo.persistent);

  /** Every save, most recently updated first, as of the last refresh. */
  readonly saves = this._saves.asReadonly();
  /** False when saves only last until the page is closed (no usable browser storage). */
  readonly persistent = this._persistent.asReadonly();
  /** Anonymous id kept in this browser; linked to an account once a backend exists (spec §9). */
  readonly playerId = loadPlayerId();

  async refresh(): Promise<void> {
    try {
      this._saves.set(await this.repo.list());
    } catch {
      this.fallBack();
      this._saves.set(await this.repo.list());
    }
  }

  /** Writes a save and refreshes the list. If browser storage fails, carries on in memory. */
  async persist(save: SaveGame): Promise<void> {
    try {
      await this.repo.save(save);
    } catch {
      this.fallBack();
      await this.repo.save(save);
    }
    await this.refresh();
  }

  async remove(saveId: string): Promise<void> {
    try {
      await this.repo.delete(saveId);
    } catch {
      this.fallBack();
    }
    await this.refresh();
  }

  create(phase: number, startMode: 'historical' | 'continue', contentVersion: string, previousSaveId?: string): SaveGame {
    const now = new Date().toISOString();
    return {
      format: SAVE_FORMAT,
      saveId: crypto.randomUUID(),
      playerId: this.playerId,
      phase,
      startMode,
      ...(previousSaveId ? { previousSaveId } : {}),
      contentVersion,
      choices: [],
      createdAt: now,
      updatedAt: now,
    };
  }

  /** The save and the earlier saves it continues, oldest first (from the last refreshed list). */
  timeline(saveId: string): Timeline {
    return timelineOf(this.saves(), saveId);
  }

  exportTimeline(saveId: string): TimelineFile {
    const timeline = this.timeline(saveId);
    const last = timeline[timeline.length - 1] as SaveGame;
    return { filename: `geosim-phase${last.phase}-${last.updatedAt.slice(0, 10)}.json`, text: exportTimeline(timeline) };
  }

  /** Checks a timeline file, stores all of its saves and returns the last one. Throws SaveFormatError. */
  async importText(text: string): Promise<SaveGame> {
    const timeline = importTimeline(text);
    for (const save of timeline) {
      try {
        await this.repo.save(save);
      } catch {
        this.fallBack();
        await this.repo.save(save);
      }
    }
    await this.refresh();
    return timeline[timeline.length - 1] as SaveGame;
  }

  private fallBack(): void {
    if (!this.repo.persistent) return;
    this.repo = new MemorySaveRepository();
    this._persistent.set(false);
  }
}
```

- [ ] **Step 5: Run the tests and typecheck**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add projects/app/src/app/saves projects/app/src/testing/test-content.ts projects/app/src/app/game/game.service.spec.ts
git commit -m "feat(app): save service with summaries, export and import"
```

---

### Task 4: GameService: phase modes, autosave, restore (spec §10), next phase

**Files:**
- Modify: `projects/app/src/app/game/game.service.ts` (full replacement below), `projects/app/src/app/game/game.service.spec.ts`

**Interfaces:**
- Consumes: `SaveService` (Task 3); `loadTimeline`, `Timeline` (Task 1).
- Produces (all existing members keep their names and behaviour):
  - `type StartMode = 'historical' | 'continue'`
  - `interface RestoreProblem { message: string; validChoices: number; totalChoices: number; canReplay: boolean }`
  - signals: `save: Signal<SaveGame | null>`, `choices: Signal<Choice[]>` (this phase's decisions, from `world().log`), `restoreProblem: Signal<RestoreProblem | null>`, `firstPhase: Signal<PhaseDef | null>`, `nextPhase: Signal<PhaseDef | null>` (the next phase when it has events)
  - `startPhase(phaseId: number, mode: StartMode = 'historical'): Promise<void>` — `'continue'` needs status `'phase-end'` on phase `phaseId - 1`; throws otherwise
  - `choose(optionId: string): Promise<void>` — state changes synchronously; the promise settles after the autosave
  - `restore(saveId: string): void` — never throws for a bad save; sets `restoreProblem` instead
  - `resolveRestore(action: 'replay' | 'fresh'): Promise<void>`, `dismissRestore(): void`
  - `continueFrom(saveId: string): Promise<void>` — restore a finished save, then start the next phase with `'continue'`
  - `replayPhase(): Promise<void>` — a new save of the same phase from the same starting world
  - `leave(): void` — back to the start screen (status `'start'`)

Rules this task pins down:
- The divergence and the report of a continued phase compare with **history** (`baselineAt`/`runBaseline` start from `createWorld(content, phase)`), never with the continued start.
- A save's `contentVersion` is rewritten to the current content version at every autosave, because its decisions have just been replayed against that content.

- [ ] **Step 1: Write the failing tests**

In `projects/app/src/app/game/game.service.spec.ts`:

1. Replace the imports and the `beforeEach` with:
```ts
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
```
(The existing tests stay as they are, inside this `describe`.)

2. Add these tests at the end of the `describe`:
```ts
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
    expect(game.report()?.indicators).toEqual(compareIndicators(indicators(game.world()!), indicators(runBaseline(testContent, 2))));
    expect(game.report()?.divergence).toBeGreaterThan(0);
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
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && cd projects/app && npx ng test --watch=false --include='src/app/game/**'`
Expected: FAIL: `save`, `choices`, `firstPhase`, `leave`, `restore` … do not exist.

- [ ] **Step 3: Replace `game.service.ts`**

`projects/app/src/app/game/game.service.ts`:
```ts
import { Injectable, computed, inject, signal } from '@angular/core';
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
  loadTimeline,
  runBaseline,
  type Choice,
  type ContentBundle,
  type EventDef,
  type IndicatorComparison,
  type PhaseDef,
  type PhaseDiff,
  type SaveGame,
  type WorldState,
} from '@geosim/engine';
import { SaveService } from '../saves/save.service';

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

  readonly firstPhase = computed<PhaseDef | null>(() => [...(this.content()?.phases ?? [])].sort((a, b) => a.id - b.id)[0] ?? null);

  /** The phase after the current one, when the content has events for it. */
  readonly nextPhase = computed<PhaseDef | null>(() => {
    const content = this.content();
    const world = this.world();
    const next = content && world ? content.phases.find((p) => p.id === world.phase + 1) : undefined;
    return next && this.playableEventCount(next.id) > 0 ? next : null;
  });

  /** This phase's decisions, oldest first (a continued world's log also holds earlier phases). */
  readonly choices = computed<Choice[]>(() => {
    const world = this.world();
    const start = this._phaseStart();
    if (!world || !start) return [];
    return world.log.slice(start.log.length).map(({ eventId, optionId }) => ({ eventId, optionId }));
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
    this.leave();
  }

  /** Back to the start screen. The game is already saved. */
  leave(): void {
    this._world.set(null);
    this._currentEvent.set(null);
    this._lastResult.set(null);
    this._save.set(null);
    this._phaseStart.set(null);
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
    this.advance(world);
  }

  /** Rebuilds a save. If it no longer fits the content, sets `restoreProblem` and changes nothing else. */
  restore(saveId: string): void {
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
        this.enter({ ...pending.save, choices: [] }, pending.start, pending.start);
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
    if (!world || this.status() !== 'phase-end') throw new Error('Only a finished phase can be continued');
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
    this._save.set(save);
    this._phaseStart.set(start);
    this._lastResult.set(null);
    this.advance(world);
  }

  private autosave(): Promise<void> {
    const save = this.save();
    const content = this.content();
    if (!save || !content) return Promise.resolve();
    const updated: SaveGame = { ...save, contentVersion: content.version, choices: this.choices(), updatedAt: new Date().toISOString() };
    this._save.set(updated);
    return this.saves.persist(updated);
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
```

In the existing test `'refuses to start without content'`, `startPhase` still throws synchronously (`requireContent` runs before any promise), so it stays unchanged.

In `projects/app/src/app/app.ts`, keep the app compiling and stop hard-coding phase 1 (the start screen is rebuilt in Task 6):
- `(start)="game.startPhase(1)"` → `(start)="startFirstPhase()"`
- `(restart)="game.startPhase(1)"` → `(restart)="game.replayPhase()"`
- add to the class:
```ts
  protected startFirstPhase(): void {
    const first = this.game.firstPhase();
    if (first) void this.game.startPhase(first.id);
  }
```
- `firstPhaseName` becomes `computed(() => this.game.firstPhase()?.name ?? '')`, and `[ready]="game.playableEventCount(1) > 0"` becomes `[ready]="game.playableEventCount(game.firstPhase()?.id ?? 1) > 0"`.

- [ ] **Step 4: Run the tests and typecheck**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app`
Expected: PASS (the app spec still passes; it now uses the default memory repository because jsdom has no IndexedDB).

- [ ] **Step 5: Commit**

```bash
git add projects/app/src/app/game projects/app/src/app/app.ts
git commit -m "feat(app): autosave, resume, continue into the next phase and the save recovery flow"
```

---

### Task 5: Shared dialog, settings, and the top-bar menu

**Files:**
- Create: `projects/app/src/app/shell/dialog.service.ts`, `projects/app/src/app/shell/dialog.ts`, `projects/app/src/app/shell/dialog-outlet.ts`, `projects/app/src/app/settings/settings.service.ts`, `projects/app/src/app/settings/settings-panel.ts`, and specs `shell/dialog.service.spec.ts`, `shell/dialog.spec.ts`, `settings/settings.service.spec.ts`, `settings/settings-panel.spec.ts`
- Modify: `projects/app/src/app/shell/top-bar.ts` (+ spec), `projects/app/src/app/event/event-window.ts` (+ spec), `projects/app/src/app/app.ts` (+ spec), `projects/app/src/styles.css`

**Interfaces:**
- Produces:
  - `type DialogRequest = { kind: 'settings' } | { kind: 'notice'; title: string; message: string }` (later tasks add kinds)
  - `DialogService` (root): `current: Signal<DialogRequest | null>`, `isOpen: Signal<boolean>`, `open(request: DialogRequest): void` (remembers the focused element when no dialog was open), `close(): void` (returns focus to it after the next render)
  - `<app-dialog [heading]="…" (closed)="…">` — `role="dialog"`, `aria-modal`, labelled by its `<h2>`, focuses the heading on open, emits `closed` on Escape, the × button or a backdrop click
  - `<app-dialog-outlet />` — renders the open dialog; lives outside `.app-body`
  - `type TextSize = 'normal' | 'large' | 'larger'`, `interface Settings { textSize: TextSize; showHistorical: boolean }`, `TEXT_SIZES`
  - `SettingsService` (root): `settings: Signal<Settings>`, `persistent: boolean`, `update(patch: Partial<Settings>): void`; sets `--text-size` on `<html>`
  - `TopBar`: `type MenuItem = 'settings'` (later tasks add items), `opened = output<MenuItem>()`

The pattern every later dialog follows: a component asks `DialogService.open(...)` (directly, or through an output that `App` turns into a call); `DialogOutlet` renders the dialog; `App` puts `inert` on `.app-body` while `isOpen()`; `close()` gives focus back to whatever had it.

- [ ] **Step 1: Write the failing tests**

`projects/app/src/app/shell/dialog.service.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { DialogService } from './dialog.service';

describe('DialogService', () => {
  it('opens one dialog at a time and gives focus back to the element that opened the first one', () => {
    const dialogs = TestBed.inject(DialogService);
    const opener = document.createElement('button');
    const elsewhere = document.createElement('button');
    document.body.append(opener, elsewhere);
    opener.focus();

    dialogs.open({ kind: 'settings' });
    expect(dialogs.isOpen()).toBe(true);
    elsewhere.focus();
    dialogs.open({ kind: 'notice', title: 'T', message: 'M' });
    expect(dialogs.current()).toEqual({ kind: 'notice', title: 'T', message: 'M' });

    dialogs.close();
    expect(dialogs.isOpen()).toBe(false);
    TestBed.tick();
    expect(document.activeElement).toBe(opener);
    opener.remove();
    elsewhere.remove();
  });

  it('ignores close when nothing is open', () => {
    const dialogs = TestBed.inject(DialogService);
    expect(() => dialogs.close()).not.toThrow();
  });
});
```

`projects/app/src/app/shell/dialog.spec.ts`:
```ts
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: `<app-dialog heading="Encyclopedia" (closed)="closed.set(closed() + 1)"><p>Body text</p></app-dialog>`,
})
class Host {
  readonly closed = signal(0);
}

describe('Dialog', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('is a modal dialog labelled by its heading, which gets focus', async () => {
    const { el } = await setup();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const heading = el.querySelector(`#${dialog.getAttribute('aria-labelledby')}`);
    expect(heading?.textContent).toBe('Encyclopedia');
    expect(document.activeElement).toBe(heading);
    expect(dialog.textContent).toContain('Body text');
  });

  it('asks to close on Escape, the close button or the backdrop', async () => {
    const { fixture, el } = await setup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    (el.querySelector('button[aria-label="Close"]') as HTMLButtonElement).click();
    (el.querySelector('.dialog-backdrop') as HTMLElement).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.closed()).toBe(3);
  });

  it('gives every dialog its own title id', async () => {
    const a = (await setup()).el.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby');
    const b = (await setup()).el.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby');
    expect(a).not.toBe(b);
  });
});
```

`projects/app/src/app/settings/settings.service.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('starts with normal text and the historical option hidden', () => {
    const settings = TestBed.inject(SettingsService);
    expect(settings.settings()).toEqual({ textSize: 'normal', showHistorical: false });
    expect(settings.persistent).toBe(true);
  });

  it('remembers changes and applies the text size to the page', () => {
    const settings = TestBed.inject(SettingsService);
    settings.update({ textSize: 'larger', showHistorical: true });
    TestBed.tick();
    expect(document.documentElement.style.getPropertyValue('--text-size')).toBe('130%');
    expect(JSON.parse(localStorage.getItem('geosim.settings')!)).toEqual({ textSize: 'larger', showHistorical: true });

    TestBed.resetTestingModule();
    expect(TestBed.inject(SettingsService).settings()).toEqual({ textSize: 'larger', showHistorical: true });
  });

  it('ignores stored values it does not understand', () => {
    localStorage.setItem('geosim.settings', JSON.stringify({ textSize: 'huge', showHistorical: 'yes' }));
    expect(TestBed.inject(SettingsService).settings()).toEqual({ textSize: 'normal', showHistorical: false });
    localStorage.setItem('geosim.settings', '{broken');
    TestBed.resetTestingModule();
    expect(TestBed.inject(SettingsService).settings()).toEqual({ textSize: 'normal', showHistorical: false });
  });

  it('keeps working for this visit when the browser refuses storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const settings = TestBed.inject(SettingsService);
    expect(settings.persistent).toBe(false);
    settings.update({ showHistorical: true });
    expect(settings.settings().showHistorical).toBe(true);
  });
});
```

`projects/app/src/app/settings/settings-panel.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { SettingsPanel } from './settings-panel';
import { SettingsService } from './settings.service';

describe('SettingsPanel', () => {
  beforeEach(() => localStorage.clear());

  it('changes the text size and the historical-option setting', async () => {
    const fixture = TestBed.createComponent(SettingsPanel);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(SettingsService);

    const radios = [...el.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    expect(radios.map((r) => r.parentElement?.textContent?.trim())).toEqual(['Normal', 'Large', 'Larger']);
    expect(radios[0]?.checked).toBe(true);
    radios[1]!.click();
    await fixture.whenStable();
    expect(settings.settings().textSize).toBe('large');

    const box = el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(box.checked).toBe(false);
    box.click();
    await fixture.whenStable();
    expect(settings.settings().showHistorical).toBe(true);
    expect(el.textContent).not.toContain('does not keep settings');
  });
});
```

In `projects/app/src/app/shell/top-bar.spec.ts`, replace the `aria-valuenow` line with:
```ts
    expect(el.querySelector('meter')?.hasAttribute('aria-valuenow')).toBe(false);
    expect(el.querySelector('.tension-value')?.textContent).toBe('42/100');
```
and add a test:
```ts
  it('opens menu items', async () => {
    const fixture = TestBed.createComponent(TopBar);
    fixture.componentRef.setInput('date', '1948-06');
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    fixture.componentRef.setInput('tension', 42);
    fixture.componentRef.setInput('divergence', 12);
    const opened: string[] = [];
    fixture.componentInstance.opened.subscribe((item) => opened.push(item));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Game menu');
    ([...el.querySelectorAll('nav button')].find((b) => b.textContent?.trim() === 'Settings') as HTMLButtonElement).click();
    expect(opened).toEqual(['settings']);
  });
```

In `projects/app/src/app/event/event-window.spec.ts`, add (inside the `describe`, using its `setup`, `key` and `el` helpers):
```ts
  it('ignores its keys while a dialog is open', async () => {
    await setup();
    const dialogs = TestBed.inject(DialogService);
    dialogs.open({ kind: 'settings' });
    await key('1');
    await key(' ');
    expect(el.querySelector('.confirm')).toBeNull();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
    dialogs.close();
    await key('1');
    expect(el.querySelector('.confirm')).not.toBeNull();
  });
```
with `import { DialogService } from '../shell/dialog.service';` at the top.

In `projects/app/src/app/app.spec.ts`, add `beforeEach(() => localStorage.clear());` next to the existing `afterEach`, and add:
```ts
  it('opens settings over an inert page, applies them, and gives focus back on close', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.historical')).toBeNull();

    const settingsBtn = [...el.querySelectorAll('.top-bar nav button')].find((b) => b.textContent?.trim() === 'Settings') as HTMLButtonElement;
    settingsBtn.focus();
    settingsBtn.click();
    await fixture.whenStable();
    expect(el.querySelector('.app-body')?.hasAttribute('inert')).toBe(true);
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.closest('.app-body')).toBeNull();
    expect(document.activeElement?.tagName).toBe('H2');

    (dialog.querySelector('input[type="checkbox"]') as HTMLInputElement).click();
    await fixture.whenStable();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('.app-body')?.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(settingsBtn);
    expect(el.querySelector('.historical')?.textContent).toContain('Historical');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
  });
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app`
Expected: FAIL: the new modules do not exist; top bar and app assertions fail.

- [ ] **Step 3: Implement the dialog primitive**

`projects/app/src/app/shell/dialog.service.ts`:
```ts
import { Injectable, Injector, afterNextRender, computed, inject, signal } from '@angular/core';

export type DialogRequest = { kind: 'settings' } | { kind: 'notice'; title: string; message: string };

/** Which dialog is open. Only one at a time; opening another replaces it. */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly injector = inject(Injector);
  private readonly _current = signal<DialogRequest | null>(null);
  private opener: HTMLElement | null = null;

  readonly current = this._current.asReadonly();
  readonly isOpen = computed(() => this._current() !== null);

  open(request: DialogRequest): void {
    if (!this._current()) this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._current.set(request);
  }

  /** Closes the dialog and, once the page is no longer inert, gives focus back to what opened it. */
  close(): void {
    if (!this._current()) return;
    this._current.set(null);
    const opener = this.opener;
    this.opener = null;
    afterNextRender(() => {
      if (opener?.isConnected) opener.focus();
    }, { injector: this.injector });
  }
}
```

`projects/app/src/app/shell/dialog.ts`:
```ts
import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';

let nextId = 0;

/**
 * The shared modal dialog. The parent decides when it exists (usually DialogOutlet) and removes it
 * on `closed`. The page behind is made inert by App, and DialogService returns focus on close.
 */
@Component({
  selector: 'app-dialog',
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <div class="dialog-backdrop" (click)="closed.emit()"></div>
    <section class="dialog" role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId">
      <header class="dialog-head">
        <h2 [id]="titleId" tabindex="-1" #heading>{{ heading() }}</h2>
        <button type="button" class="icon-btn" aria-label="Close" (click)="closed.emit()">×</button>
      </header>
      <div class="dialog-body"><ng-content /></div>
    </section>
  `,
})
export class Dialog {
  readonly heading = input.required<string>();
  readonly closed = output<void>();

  protected readonly titleId = `dialog-title-${++nextId}`;
  private readonly headingEl = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.headingEl().nativeElement.focus());
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    this.closed.emit();
  }
}
```

`projects/app/src/app/shell/dialog-outlet.ts`:
```ts
import { Component, inject } from '@angular/core';
import { SettingsPanel } from '../settings/settings-panel';
import { Dialog } from './dialog';
import { DialogService, type DialogRequest } from './dialog.service';

/** Renders whichever dialog DialogService has open. Placed outside `.app-body`, which goes inert meanwhile. */
@Component({
  selector: 'app-dialog-outlet',
  imports: [Dialog, SettingsPanel],
  template: `
    @if (request('settings')) {
      <app-dialog heading="Settings" (closed)="dialogs.close()"><app-settings-panel /></app-dialog>
    } @else if (request('notice'); as notice) {
      <app-dialog [heading]="notice.title" (closed)="dialogs.close()">
        <p>{{ notice.message }}</p>
        <div class="dialog-actions"><button type="button" class="primary" (click)="dialogs.close()">OK</button></div>
      </app-dialog>
    }
  `,
})
export class DialogOutlet {
  protected readonly dialogs = inject(DialogService);

  /** The open request if it is of this kind, typed for the template. */
  protected request<K extends DialogRequest['kind']>(kind: K): Extract<DialogRequest, { kind: K }> | null {
    const current = this.dialogs.current();
    return current?.kind === kind ? (current as Extract<DialogRequest, { kind: K }>) : null;
  }
}
```

- [ ] **Step 4: Implement settings**

`projects/app/src/app/settings/settings.service.ts`:
```ts
import { Injectable, effect, signal } from '@angular/core';

export type TextSize = 'normal' | 'large' | 'larger';

export interface Settings {
  textSize: TextSize;
  /** Mark the historical option before the player chooses (spec §7.4; off by default). */
  showHistorical: boolean;
}

export const TEXT_SIZES: { id: TextSize; label: string; css: string }[] = [
  { id: 'normal', label: 'Normal', css: '100%' },
  { id: 'large', label: 'Large', css: '115%' },
  { id: 'larger', label: 'Larger', css: '130%' },
];

const KEY = 'geosim.settings';

function readSettings(): Settings {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const r = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<string, unknown>;
    const textSize = TEXT_SIZES.find((s) => s.id === r['textSize'])?.id ?? 'normal';
    return { textSize, showHistorical: r['showHistorical'] === true };
  } catch {
    return { textSize: 'normal', showHistorical: false };
  }
}

function canStore(): boolean {
  try {
    localStorage.setItem('geosim.probe', '1');
    localStorage.removeItem('geosim.probe');
    return true;
  } catch {
    return false;
  }
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _settings = signal<Settings>(readSettings());
  readonly settings = this._settings.asReadonly();
  /** False when the browser refuses localStorage: settings then last for this visit only. */
  readonly persistent = canStore();

  constructor() {
    effect(() => {
      const size = TEXT_SIZES.find((s) => s.id === this.settings().textSize) ?? TEXT_SIZES[0];
      document.documentElement.style.setProperty('--text-size', size?.css ?? '100%');
    });
  }

  update(patch: Partial<Settings>): void {
    const next = { ...this._settings(), ...patch };
    this._settings.set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage refused: the setting still applies for this visit.
    }
  }
}
```

`projects/app/src/app/settings/settings-panel.ts`:
```ts
import { Component, inject } from '@angular/core';
import { SettingsService, TEXT_SIZES } from './settings.service';

@Component({
  selector: 'app-settings-panel',
  template: `
    <fieldset class="setting">
      <legend>Text size</legend>
      @for (size of sizes; track size.id) {
        <label><input type="radio" name="text-size" [checked]="service.settings().textSize === size.id" (change)="service.update({ textSize: size.id })" /> {{ size.label }}</label>
      }
    </fieldset>
    <div class="setting">
      <label><input type="checkbox" [checked]="service.settings().showHistorical" (change)="toggleHistorical($event)" /> Show which option history took, before I choose</label>
      <p class="hint">Off by default, so you decide without knowing what really happened.</p>
    </div>
    @if (!service.persistent) {
      <p class="banner">This browser does not keep settings, so they last until you close the page.</p>
    }
  `,
})
export class SettingsPanel {
  protected readonly service = inject(SettingsService);
  protected readonly sizes = TEXT_SIZES;

  protected toggleHistorical(e: Event): void {
    this.service.update({ showHistorical: (e.target as HTMLInputElement).checked });
  }
}
```

- [ ] **Step 5: Top bar, event window and App**

`projects/app/src/app/shell/top-bar.ts` — replace the file:
```ts
import { Component, computed, input, output } from '@angular/core';
import { formatYearMonth } from '../shared/format';

export type MenuItem = 'settings';

const MENU: { id: MenuItem; label: string }[] = [{ id: 'settings', label: 'Settings' }];

@Component({
  selector: 'app-top-bar',
  template: `
    <header class="top-bar">
      <div>
        <span class="date">{{ month() }}</span>
        <span class="phase"> · {{ phaseName() }}</span>
      </div>
      <div class="meters">
        <span class="tension">Tension <meter min="0" max="100" low="34" high="67" optimum="0" [value]="tension()" aria-hidden="true"></meter> <span class="tension-value">{{ tension() }}/100</span></span>
        <span>Divergence {{ divergence() }}%</span>
      </div>
      <nav class="menu" aria-label="Game menu">
        @for (item of menu; track item.id) {
          <button type="button" class="link-btn" (click)="opened.emit(item.id)">{{ item.label }}</button>
        }
      </nav>
    </header>
  `,
})
export class TopBar {
  readonly date = input.required<string>();
  readonly phaseName = input.required<string>();
  readonly tension = input.required<number>();
  readonly divergence = input.required<number>();
  readonly opened = output<MenuItem>();

  protected readonly menu = MENU;
  protected readonly month = computed(() => formatYearMonth(this.date()));
}
```

`projects/app/src/app/event/event-window.ts`:
- import `DialogService` from `'../shell/dialog.service'`;
- add the field `private readonly dialogs = inject(DialogService);` next to `host`;
- make the first line of `onKey`:
```ts
    if (this.dialogs.isOpen()) return;
```

`projects/app/src/app/app.ts`:
- imports: add `DialogOutlet` (`./shell/dialog-outlet`), `DialogService` (`./shell/dialog.service`), `SettingsService` (`./settings/settings.service`), `type MenuItem` (`./shell/top-bar`); add `DialogOutlet` to the component `imports`.
- In the template, wrap everything from `@if (loadError(); as error) {` down to (not including) the `<p class="credits">` line in:
```html
    <div class="app-body" [attr.inert]="dialogs.isOpen() ? '' : null">
      …existing content…
    </div>
    <app-dialog-outlet />
```
- On `<app-top-bar …>` add `(opened)="openMenu($event)"`.
- On `<app-event-window …>` add `[showHistorical]="settings.settings().showHistorical"`.
- Class members:
```ts
  protected readonly dialogs = inject(DialogService);
  protected readonly settings = inject(SettingsService);

  protected openMenu(item: MenuItem): void {
    this.dialogs.open({ kind: item });
  }
```

- [ ] **Step 6: Styles**

In `projects/app/src/styles.css`:
- in `:root`, change `--text-size: 1rem;` to `--text-size: 100%;`;
- after the `* { box-sizing: border-box; }` line add `html { font-size: var(--text-size); }`;
- in the `body` rule change `font-size: var(--text-size);` to `font-size: 1rem;`;
- append:
```css
/* Top bar menu */
.top-bar { flex-wrap: wrap; }
.top-bar .menu { display: flex; gap: 1em; font-size: 0.9rem; }
.tension-value { font-variant-numeric: tabular-nums; }

/* Dialogs: the backdrop stops above the credit line, which must stay uncovered */
.dialog-backdrop { position: fixed; inset: 0 0 2.4rem 0; z-index: 30; background: rgba(43, 42, 38, 0.35); }
.dialog { position: fixed; z-index: 31; top: 6vh; left: 50%; transform: translateX(-50%); width: min(40rem, calc(100vw - 2rem)); max-height: calc(94vh - 3.4rem); overflow: auto; background: #fbf8f1; border: 1px solid var(--paper-edge); padding: 1em 1.2em; box-shadow: 0 6px 24px rgba(43, 42, 38, 0.3); }
.dialog-head { display: flex; justify-content: space-between; align-items: baseline; gap: 1em; }
.dialog-actions { display: flex; flex-wrap: wrap; gap: 0.5em; margin-top: 1em; }
.setting { border: none; padding: 0; margin: 0 0 1em; display: grid; gap: 0.3em; }
.setting legend { padding: 0; margin-bottom: 0.3em; }
.hint { font-size: 0.85rem; color: var(--ink-soft); margin: 0; }
input[type='radio']:focus-visible, input[type='checkbox']:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
```

- [ ] **Step 7: Run the tests, typecheck and build**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app && npm run app:build`
Expected: PASS; the build has no new warnings.

- [ ] **Step 8: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): shared dialog with focus return and inert page, persisted settings"
```

---

### Task 6: Start screen: phases from content, saves, import, and the recovery dialog

**Files:**
- Create: `projects/app/src/app/shell/phase-choices.ts` (+ spec), `projects/app/src/app/saves/save-list.ts` (+ spec), `projects/app/src/app/shared/file-downloader.ts` (+ spec)
- Modify: `projects/app/src/app/shell/start-screen.ts` (replace; + spec replaced), `projects/app/src/app/shell/dialog.service.ts`, `projects/app/src/app/shell/dialog-outlet.ts`, `projects/app/src/app/shell/top-bar.ts`, `projects/app/src/app/app.ts` (+ spec), `projects/app/src/styles.css`

**Interfaces:**
- Consumes: `SaveService`, `summarizeSaves`, `SaveSummary` (Task 3); `GameService.startPhase/continueFrom/restore/resolveRestore/dismissRestore/leave/restoreProblem` (Task 4); `DialogService`, `DialogOutlet`, `MenuItem` (Task 5).
- Produces:
  - `interface PhaseChoice { id: number; name: string; start: string; ready: boolean; continueFrom: string | null }`, `phaseChoices(content: ContentBundle, summaries: SaveSummary[]): PhaseChoice[]` (sorted by id; `continueFrom` = newest finished, problem-free save of phase `id - 1`)
  - `interface StartRequest { phaseId: number; mode: StartMode; fromSaveId?: string }`
  - `StartScreen` inputs `phases: PhaseChoice[]` (required), `saves: SaveSummary[]`, `persistent: boolean`; outputs `start: StartRequest`, `resume: string`, `exported: string`, `deleted: string`, `imported: string` (file text), `opened: MenuItem`
  - `SaveList` inputs `saves: SaveSummary[]`; outputs `resume`, `exported`, `deleted` (save ids)
  - `FileDownloader` (root): `save(filename: string, text: string): void`
  - `DialogRequest` gains `{ kind: 'restore' }`; `MenuItem` gains `'start'` ("Start screen")
  - `App` wraps game actions in `PendingTasks` so `fixture.whenStable()` waits for autosaves.

- [ ] **Step 1: Write the failing tests**

`projects/app/src/app/shell/phase-choices.spec.ts`:
```ts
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
});

describe('phaseChoices', () => {
  it('lists the content phases in order, with their start and whether they have events', () => {
    const content = { ...testContent, phases: [...testContent.phases].reverse(), events: testContent.events.filter((e) => e.phase === 1) };
    expect(phaseChoices(content, [])).toEqual([
      { id: 1, name: 'The postwar settlement', start: '1945-09', ready: true, continueFrom: null },
      { id: 2, name: 'The hot edges', start: '1947-01', ready: false, continueFrom: null },
    ]);
  });

  it('continues from the newest finished, healthy save of the phase before', () => {
    const summaries = [summary('broken', 1, true, 'This save no longer matches the game content'), summary('open', 1, false), summary('newest', 1, true), summary('older', 1, true)];
    expect(phaseChoices(testContent, summaries)[1]?.continueFrom).toBe('newest');
  });
});
```

`projects/app/src/app/saves/save-list.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import type { SaveGame } from '@geosim/engine';
import { SaveList } from './save-list';
import type { SaveSummary } from './save-summary';

const save = (saveId: string, choices: number): SaveGame => ({
  format: 1, saveId, playerId: 'p', phase: 1, startMode: 'historical', contentVersion: 'test-1',
  choices: Array.from({ length: choices }, () => ({ eventId: 'e', optionId: 'o' })), createdAt: '', updatedAt: '',
});
const summaries: SaveSummary[] = [
  { save: save('a', 1), phaseName: 'The postwar settlement', date: '1945-09', finished: false, problem: null },
  { save: save('b', 2), phaseName: 'The postwar settlement', date: '1946-03', finished: true, problem: null },
  { save: save('c', 1), phaseName: 'The postwar settlement', date: '', finished: false, problem: 'This save no longer matches the game content' },
];

describe('SaveList', () => {
  async function setup(list = summaries) {
    const fixture = TestBed.createComponent(SaveList);
    fixture.componentRef.setInput('saves', list);
    const events: string[] = [];
    fixture.componentInstance.resume.subscribe((id) => events.push(`resume ${id}`));
    fixture.componentInstance.exported.subscribe((id) => events.push(`export ${id}`));
    fixture.componentInstance.deleted.subscribe((id) => events.push(`delete ${id}`));
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement, events };
  }

  it('shows nothing when there are no saves', async () => {
    expect((await setup([])).el.querySelector('.save-list')).toBeNull();
  });

  it('describes each save', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('.save-state')].map((s) => s.textContent?.trim())).toEqual([
      'September 1945 · 1 decision',
      'Finished · 2 decisions',
      'This save no longer matches the game content',
    ]);
    expect([...el.querySelectorAll('.save-actions .primary')].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Resume Phase 1: The postwar settlement',
      'View the report of Phase 1: The postwar settlement',
      'Resume Phase 1: The postwar settlement',
    ]);
  });

  it('resumes and exports', async () => {
    const { fixture, el, events } = await setup();
    (el.querySelector('.save-actions .primary') as HTMLButtonElement).click();
    (el.querySelector('button[aria-label="Export Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual(['resume a', 'export a']);
  });

  it('asks before deleting', async () => {
    const { fixture, el, events } = await setup();
    (el.querySelector('button[aria-label="Delete Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.textContent).toContain('Delete this save for good?');
    expect(document.activeElement?.textContent?.trim()).toBe('Delete');
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Keep') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual([]);
    (el.querySelector('button[aria-label="Delete Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    (document.activeElement as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(events).toEqual(['delete a']);
  });
});
```

`projects/app/src/app/shared/file-downloader.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { FileDownloader } from './file-downloader';

describe('FileDownloader', () => {
  afterEach(() => vi.restoreAllMocks());

  it('downloads text through a temporary link', () => {
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    TestBed.inject(FileDownloader).save('timeline.json', '{"a":1}');
    expect(createUrl).toHaveBeenCalledOnce();
    expect(clicked.map((a) => [a.download, a.getAttribute('href')])).toEqual([['timeline.json', 'blob:test']]);
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
```

`projects/app/src/app/shell/start-screen.spec.ts` — replace the file:
```ts
import { TestBed } from '@angular/core/testing';
import type { PhaseChoice } from './phase-choices';
import { StartScreen, type StartRequest } from './start-screen';

const phases: PhaseChoice[] = [
  { id: 1, name: 'The postwar settlement', start: '1945-09', ready: true, continueFrom: null },
  { id: 2, name: 'The hot edges', start: '1947-01', ready: true, continueFrom: 'save-1' },
  { id: 3, name: 'Thaw and brinkmanship', start: '1956-01', ready: false, continueFrom: null },
];

describe('StartScreen', () => {
  async function setup(list = phases, persistent = true) {
    const fixture = TestBed.createComponent(StartScreen);
    fixture.componentRef.setInput('phases', list);
    fixture.componentRef.setInput('persistent', persistent);
    const starts: StartRequest[] = [];
    const imported: string[] = [];
    const opened: string[] = [];
    fixture.componentInstance.start.subscribe((r) => starts.push(r));
    fixture.componentInstance.imported.subscribe((t) => imported.push(t));
    fixture.componentInstance.opened.subscribe((i) => opened.push(i));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement | undefined;
    return { fixture, el, starts, imported, opened, button };
  }

  it('offers every phase from the content, with its start date', async () => {
    const { el, button, starts } = await setup();
    expect([...el.querySelectorAll('h2')].map((h) => h.textContent)).toEqual([
      'Phase 1: The postwar settlement',
      'Phase 2: The hot edges',
      'Phase 3: Thaw and brinkmanship',
    ]);
    button('Begin in September 1945')!.click();
    button('Start from history in January 1947')!.click();
    button('Continue my world')!.click();
    expect(starts).toEqual([
      { phaseId: 1, mode: 'historical' },
      { phaseId: 2, mode: 'historical' },
      { phaseId: 2, mode: 'continue', fromSaveId: 'save-1' },
    ]);
  });

  it('cannot begin a phase without events, or continue without a finished world', async () => {
    const { el, button } = await setup([phases[0]!, { ...phases[1]!, continueFrom: null }, phases[2]!]);
    expect(button('Start from history in January 1956')?.disabled).toBe(true);
    expect(el.textContent).toContain('No events are ready for this phase yet. Check back soon.');
    const continues = [...el.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Continue my world');
    expect(continues.map((b) => b.disabled)).toEqual([true, true]);
    expect(el.textContent).toContain('Finish phase 1 to continue your own world here.');
  });

  it('warns when saves will not survive closing the page', async () => {
    expect((await setup()).el.textContent).not.toContain('not keeping saves');
    expect((await setup(phases, false)).el.textContent).toContain('This browser is not keeping saves');
  });

  it('reads an imported file and opens settings', async () => {
    const { fixture, el, imported, opened, button } = await setup();
    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['{"kind":"geosim-timeline"}'], 't.json')] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(imported).toEqual(['{"kind":"geosim-timeline"}']));
    button('Settings')!.click();
    await fixture.whenStable();
    expect(opened).toEqual(['settings']);
  });
});
```

In `projects/app/src/app/app.spec.ts`:
1. Add imports:
```ts
import { FileDownloader } from './shared/file-downloader';
import { SaveService } from './saves/save.service';
```
2. Add a helper below `render`:
```ts
const byText = (root: ParentNode, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;
```
3. Add tests:
```ts
  it('saves as the player goes and resumes from the start screen', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    (el.querySelector('.option') as HTMLButtonElement).click();
    await fixture.whenStable();
    byText(el, 'Confirm').click();
    await fixture.whenStable();

    byText(el.querySelector('.top-bar nav')!, 'Start screen').click();
    await fixture.whenStable();
    expect(el.querySelector('.save-state')?.textContent?.trim()).toBe('September 1945 · 1 decision');
    (el.querySelector('button[aria-label="Resume Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('Berlin is cut off');
  });

  it('asks how to recover a save that no longer fits the content', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const saves = TestBed.inject(SaveService);
    await saves.persist({ ...saves.create(1, 'historical', 'old'), choices: [{ eventId: 'occupation_policy', optionId: 'gone' }] });
    const { fixture, el } = await render();
    expect(el.querySelector('.save-state')?.textContent).toContain('This save no longer matches the game content');

    (el.querySelector('button[aria-label="Resume Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('This save was made with content version old, and the game now uses test-1. 0 of 1 decisions still fit.');
    expect(dialog.textContent).toContain('Replay from the last valid point, or start fresh?');
    expect(el.querySelector('.app-body')?.hasAttribute('inert')).toBe(true);

    byText(dialog, 'Start fresh').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('The future of occupied Germany');
    expect(saves.saves()[0]?.choices).toEqual([]);
  });

  it('exports a timeline, and explains a file it cannot import', async () => {
    const downloads: [string, string][] = [];
    TestBed.configureTestingModule({ providers: [{ provide: FileDownloader, useValue: { save: (name: string, text: string) => downloads.push([name, text]) } }] });
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const saves = TestBed.inject(SaveService);
    await saves.persist(saves.create(1, 'historical', 'test-1'));
    const { fixture, el } = await render();

    (el.querySelector('button[aria-label="Export Phase 1: The postwar settlement"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(downloads.length).toBe(1);
    expect(downloads[0]![0]).toMatch(/^geosim-phase1-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(downloads[0]![1]).kind).toBe('geosim-timeline');

    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['not json'], 'bad.json')] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(el.querySelector('[role="dialog"]')).not.toBeNull());
    await fixture.whenStable();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('This file could not be imported');
    expect(dialog.textContent).toContain('This file is not valid JSON');
  });
```
4. In the existing tests, every `(el.querySelector('.start-screen button.primary') as HTMLButtonElement).click()` keeps working (the first primary button is still "Begin in September 1945"). In `'does not let the player begin a phase without events'` the content has no events at all, so both phases show the not-ready text; keep the existing assertions (they use `toContain` and the first primary button).

- [ ] **Step 2: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app`
Expected: FAIL: new modules missing; start-screen and app assertions fail.

- [ ] **Step 3: Implement the helpers**

`projects/app/src/app/shell/phase-choices.ts`:
```ts
import type { ContentBundle } from '@geosim/engine';
import type { SaveSummary } from '../saves/save-summary';

export interface PhaseChoice {
  id: number;
  name: string;
  start: string;
  /** The content has events for this phase. */
  ready: boolean;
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
      continueFrom: summaries.find((s) => s.save.phase === phase.id - 1 && s.finished && s.problem === null)?.save.saveId ?? null,
    }));
}
```

`projects/app/src/app/shared/file-downloader.ts`:
```ts
import { Injectable } from '@angular/core';

/** Offers text to the player as a file download. A service so tests can replace it. */
@Injectable({ providedIn: 'root' })
export class FileDownloader {
  save(filename: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
```

`projects/app/src/app/saves/save-list.ts`:
```ts
import { Component, ElementRef, afterRenderEffect, input, output, signal, viewChild } from '@angular/core';
import { formatYearMonth } from '../shared/format';
import type { SaveSummary } from './save-summary';

@Component({
  selector: 'app-save-list',
  template: `
    @if (saves().length) {
      <section class="save-list" aria-labelledby="saves-title">
        <h2 id="saves-title">Your saves</h2>
        <ul>
          @for (summary of saves(); track summary.save.saveId) {
            <li class="save">
              <div>
                <span class="save-name">{{ title(summary) }}</span>
                <span class="save-state">{{ state(summary) }}</span>
              </div>
              @if (confirming() === summary.save.saveId) {
                <div class="save-actions">
                  <span>Delete this save for good?</span>
                  <button type="button" class="primary" #confirmDelete (click)="remove(summary)">Delete</button>
                  <button type="button" class="secondary" (click)="confirming.set(null)">Keep</button>
                </div>
              } @else {
                <div class="save-actions">
                  <button type="button" class="primary" [attr.aria-label]="(summary.finished ? 'View the report of ' : 'Resume ') + title(summary)" (click)="resume.emit(summary.save.saveId)">
                    {{ summary.finished ? 'View report' : 'Resume' }}
                  </button>
                  <button type="button" class="secondary" [attr.aria-label]="'Export ' + title(summary)" (click)="exported.emit(summary.save.saveId)">Export</button>
                  <button type="button" class="secondary" [attr.aria-label]="'Delete ' + title(summary)" (click)="confirming.set(summary.save.saveId)">Delete</button>
                </div>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class SaveList {
  readonly saves = input<SaveSummary[]>([]);
  readonly resume = output<string>();
  readonly exported = output<string>();
  readonly deleted = output<string>();

  protected readonly confirming = signal<string | null>(null);
  private readonly confirmBtn = viewChild<ElementRef<HTMLElement>>('confirmDelete');

  constructor() {
    afterRenderEffect(() => this.confirmBtn()?.nativeElement.focus());
  }

  protected title(summary: SaveSummary): string {
    return `Phase ${summary.save.phase}: ${summary.phaseName}`;
  }

  protected state(summary: SaveSummary): string {
    if (summary.problem) return summary.problem;
    const n = summary.save.choices.length;
    const decisions = `${n} decision${n === 1 ? '' : 's'}`;
    return summary.finished ? `Finished · ${decisions}` : `${formatYearMonth(summary.date)} · ${decisions}`;
  }

  protected remove(summary: SaveSummary): void {
    this.confirming.set(null);
    this.deleted.emit(summary.save.saveId);
  }
}
```

- [ ] **Step 4: Replace the start screen**

`projects/app/src/app/shell/start-screen.ts`:
```ts
import { Component, computed, input, output } from '@angular/core';
import type { StartMode } from '../game/game.service';
import { SaveList } from '../saves/save-list';
import type { SaveSummary } from '../saves/save-summary';
import { formatYearMonth } from '../shared/format';
import type { PhaseChoice } from './phase-choices';
import type { MenuItem } from './top-bar';

export interface StartRequest {
  phaseId: number;
  mode: StartMode;
  fromSaveId?: string;
}

@Component({
  selector: 'app-start-screen',
  imports: [SaveList],
  template: `
    <main class="start-screen">
      <h1>GeoSim</h1>
      <p>
        The war is over. As each crisis of the early Cold War arrives, you make the decision of whoever really faced it: follow
        history, or try one of the roads not taken. Every event explains why it happened, and the end of each phase compares
        your world with the real one.
      </p>
      @if (!persistent()) {
        <p class="banner">This browser is not keeping saves (private browsing can do this). You can still play; export your timeline from the phase report to keep it.</p>
      }
      @for (phase of phases(); track phase.id) {
        <section class="phase-card" [attr.aria-labelledby]="'phase-' + phase.id">
          <h2 [id]="'phase-' + phase.id">Phase {{ phase.id }}: {{ phase.name }}</h2>
          @if (!phase.ready) {
            <p class="not-ready">No events are ready for this phase yet. Check back soon.</p>
          }
          <div class="phase-actions">
            <button type="button" class="primary" [disabled]="!phase.ready" (click)="start.emit({ phaseId: phase.id, mode: 'historical' })">
              {{ phase.id === firstId() ? 'Begin' : 'Start from history' }} in {{ month(phase.start) }}
            </button>
            @if (phase.id !== firstId()) {
              <button type="button" class="secondary" [disabled]="!phase.ready || !phase.continueFrom" (click)="continueWorld(phase)">Continue my world</button>
            }
          </div>
          @if (phase.id !== firstId() && phase.ready && !phase.continueFrom) {
            <p class="hint">Finish phase {{ phase.id - 1 }} to continue your own world here.</p>
          }
        </section>
      }
      <app-save-list [saves]="saves()" (resume)="resume.emit($event)" (exported)="exported.emit($event)" (deleted)="deleted.emit($event)" />
      <p class="import">
        <label>Import a timeline file <input type="file" accept=".json,application/json" (change)="onFile($event)" /></label>
      </p>
      <nav class="start-links" aria-label="More">
        <button type="button" class="link-btn" (click)="opened.emit('settings')">Settings</button>
      </nav>
    </main>
  `,
})
export class StartScreen {
  readonly phases = input.required<PhaseChoice[]>();
  readonly saves = input<SaveSummary[]>([]);
  readonly persistent = input(true);
  readonly start = output<StartRequest>();
  readonly resume = output<string>();
  readonly exported = output<string>();
  readonly deleted = output<string>();
  readonly imported = output<string>();
  readonly opened = output<MenuItem>();

  protected readonly firstId = computed(() => this.phases()[0]?.id);
  protected readonly month = formatYearMonth;

  protected continueWorld(phase: PhaseChoice): void {
    if (phase.continueFrom) this.start.emit({ phaseId: phase.id, mode: 'continue', fromSaveId: phase.continueFrom });
  }

  protected async onFile(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.imported.emit(await file.text());
  }
}
```

- [ ] **Step 5: Dialogs, menu and App wiring**

`projects/app/src/app/shell/dialog.service.ts`: change the union to
```ts
export type DialogRequest = { kind: 'settings' } | { kind: 'restore' } | { kind: 'notice'; title: string; message: string };
```

`projects/app/src/app/shell/dialog-outlet.ts`: inject `GameService` (`protected readonly game = inject(GameService);`, import from `'../game/game.service'`) and add this branch before the `notice` branch:
```html
    } @else if (request('restore')) {
      @if (game.restoreProblem(); as problem) {
        <app-dialog heading="This save needs attention" (closed)="cancelRestore()">
          <p>{{ problem.message }}</p>
          <p>{{ problem.canReplay ? 'Replay from the last valid point, or start fresh?' : 'You can start this phase again from the beginning.' }}</p>
          <div class="dialog-actions">
            @if (problem.canReplay) {
              <button type="button" class="primary" (click)="resolveRestore('replay')">Replay from the last valid point</button>
            }
            <button type="button" [class]="problem.canReplay ? 'secondary' : 'primary'" (click)="resolveRestore('fresh')">Start fresh</button>
            <button type="button" class="secondary" (click)="cancelRestore()">Cancel</button>
          </div>
        </app-dialog>
      }
```
and these methods:
```ts
  private readonly tasks = inject(PendingTasks);

  protected resolveRestore(action: 'replay' | 'fresh'): void {
    this.dialogs.close();
    void this.tasks.run(() => this.game.resolveRestore(action));
  }

  protected cancelRestore(): void {
    this.game.dismissRestore();
    this.dialogs.close();
  }
```
(`PendingTasks` and `inject` from `@angular/core`.)

`projects/app/src/app/shell/top-bar.ts`:
```ts
export type MenuItem = 'start' | 'settings';

const MENU: { id: MenuItem; label: string }[] = [
  { id: 'start', label: 'Start screen' },
  { id: 'settings', label: 'Settings' },
];
```

`projects/app/src/app/app.ts`:
- imports: `FileDownloader`, `SaveService`, `summarizeSaves`, `phaseChoices`, `type StartRequest`.
- Replace the whole `@case ('start') { … }` block with:
```html
          @case ('start') {
            <app-start-screen
              [phases]="phases()"
              [saves]="summaries()"
              [persistent]="saves.persistent()"
              (start)="start($event)"
              (resume)="resume($event)"
              (exported)="exportTimeline($event)"
              (deleted)="deleteSave($event)"
              (imported)="importTimeline($event)"
              (opened)="openMenu($event)"
            />
          }
```
- `(chose)="game.choose($event)"` → `(chose)="choose($event)"`.
- Remove `firstPhaseName` and `startFirstPhase` (added in Task 4).
- In `init()`, replace `await this.loadMap();` with `await Promise.all([this.saves.refresh(), this.loadMap()]);`.
- Class members:
```ts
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

  protected openMenu(item: MenuItem): void {
    if (item === 'start') {
      this.game.leave();
      return;
    }
    this.dialogs.open({ kind: item });
  }

  protected choose(optionId: string): void {
    void this.tasks.run(() => this.game.choose(optionId));
  }

  protected start(request: StartRequest): void {
    void this.tasks.run(async () => {
      if (request.mode === 'continue' && request.fromSaveId) await this.game.continueFrom(request.fromSaveId);
      else await this.game.startPhase(request.phaseId);
      this.showRestoreProblem();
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
      this.dialogs.open({ kind: 'notice', title: 'This timeline could not be exported', message: (e as Error).message });
    }
  }

  protected deleteSave(saveId: string): void {
    void this.tasks.run(() => this.saves.remove(saveId));
  }

  protected importTimeline(text: string): void {
    void this.tasks.run(async () => {
      try {
        const save = await this.saves.importText(text);
        this.resume(save.saveId);
      } catch (e) {
        this.dialogs.open({ kind: 'notice', title: 'This file could not be imported', message: (e as Error).message });
      }
    });
  }

  private showRestoreProblem(): void {
    if (this.game.restoreProblem()) this.dialogs.open({ kind: 'restore' });
  }
```
- `(restart)="game.replayPhase()"` → `(restart)="replay()"` with
```ts
  protected replay(): void {
    void this.tasks.run(() => this.game.replayPhase());
  }
```

- [ ] **Step 6: Styles**

Append to `projects/app/src/styles.css`:
```css
/* Start screen and saves */
.phase-card { border-top: 1px solid var(--paper-edge); padding: 0.8em 0; }
.phase-actions, .save-actions { display: flex; flex-wrap: wrap; gap: 0.5em; align-items: center; }
.save-list ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.6em; }
.save { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5em; padding: 0.6em 0.8em; background: #fbf8f1; border: 1px solid var(--paper-edge); }
.save-name { display: block; }
.save-state { display: block; font-size: 0.85rem; color: var(--ink-soft); }
.import { margin-top: 1.2em; font-size: 0.9rem; }
.start-links { display: flex; gap: 1.2em; margin-top: 1em; }
.start-screen { margin-top: 6vh; margin-bottom: 4rem; }
```

- [ ] **Step 7: Run the tests, typecheck, build and the dev e2e**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app && npm run app:build && npm run app:e2e`
Expected: PASS. (The existing e2e clicks "Begin in September 1945", which still exists.)

- [ ] **Step 8: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): start screen with phases from content, saves, import and save recovery"
```

---

### Task 7: Phase report: continue, replay, export, headings

**Files:**
- Modify: `projects/app/src/app/report/phase-report.ts` (replace), `projects/app/src/app/report/phase-report.spec.ts`, `projects/app/src/app/app.ts` (+ spec), `projects/app/src/styles.css`

**Interfaces:**
- Consumes: `GameService.nextPhase/startPhase/replayPhase/save/leave` (Task 4); `App.exportTimeline`, `App.replay` (Task 6).
- Produces: `PhaseReportView` inputs `report: PhaseReport` (required), `nextPhaseName: string | null` (default `null`), `persistent: boolean` (default `true`); outputs `continueNext`, `replay`, `exported`, `leave` (all `void`). The old `restart` output is gone.

- [ ] **Step 1: Write the failing tests**

In `projects/app/src/app/report/phase-report.spec.ts`:
1. Replace `setup` with:
```ts
  async function setup(input: Partial<{ report: PhaseReport; nextPhaseName: string | null; persistent: boolean }> = {}) {
    const fixture = TestBed.createComponent(PhaseReportView);
    fixture.componentRef.setInput('report', input.report ?? report);
    fixture.componentRef.setInput('nextPhaseName', input.nextPhaseName ?? null);
    fixture.componentRef.setInput('persistent', input.persistent ?? true);
    const events: string[] = [];
    fixture.componentInstance.continueNext.subscribe(() => events.push('continue'));
    fixture.componentInstance.replay.subscribe(() => events.push('replay'));
    fixture.componentInstance.exported.subscribe(() => events.push('export'));
    fixture.componentInstance.leave.subscribe(() => events.push('leave'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement | undefined;
    return { el, events, fixture, button };
  }
```
2. Replace the test `'can play the phase again'` with:
```ts
  it('offers the next phase, a replay, an export and the start screen', async () => {
    const { fixture, events, button } = await setup({ nextPhaseName: 'The hot edges' });
    expect(button('Continue to The hot edges with my world')?.classList.contains('primary')).toBe(true);
    for (const text of ['Continue to The hot edges with my world', 'Replay this phase', 'Export my timeline', 'Start screen']) button(text)!.click();
    await fixture.whenStable();
    expect(events).toEqual(['continue', 'replay', 'export', 'leave']);
  });

  it('makes replay the main action when there is no next phase', async () => {
    const { el, button } = await setup();
    expect(el.textContent).not.toContain('Continue to');
    expect(button('Replay this phase')?.classList.contains('primary')).toBe(true);
  });

  it('reminds the player to export when saves do not survive the page', async () => {
    expect((await setup()).el.textContent).not.toContain('not keeping saves');
    expect((await setup({ persistent: false })).el.textContent).toContain('This browser is not keeping saves. Export your timeline to keep this world.');
  });

  it('uses a heading outline and labelled columns', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('h1, h2, h3')].map((h) => h.tagName)).toEqual(['H1', 'H2']);
    expect([...el.querySelectorAll('thead th')].map((th) => [th.textContent?.trim(), th.getAttribute('scope')])).toEqual([
      ['Indicator', 'col'],
      ['Your world', 'col'],
      ['History', 'col'],
      ['Compared with history', 'col'],
    ]);
  });

  it('says so when the player followed history exactly', async () => {
    const { el } = await setup({ report: { ...report, divergence: 0, diff: { choices: [], flags: [] } } });
    expect(el.textContent).toContain('Divergence from history: 0%');
    expect(el.textContent).toContain('You followed history exactly.');
    expect(el.querySelector('h2')).toBeNull();
  });
```
3. The other tests call `setup()` with no arguments and keep working.

In `projects/app/src/app/app.spec.ts` add (the `FileDownloader` and `byText` helpers come from Task 6):
```ts
  it('continues into the next phase from the report, and exports from it', async () => {
    const downloads: string[] = [];
    TestBed.configureTestingModule({ providers: [{ provide: FileDownloader, useValue: { save: (name: string) => downloads.push(name) } }] });
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    for (const option of ['Deindustrialize Germany']) {
      ([...el.querySelectorAll('.option')].find((b) => b.textContent?.includes(option)) as HTMLButtonElement).click();
      await fixture.whenStable();
      byText(el, 'Confirm').click();
      await fixture.whenStable();
      byText(el, 'Continue').click();
      await fixture.whenStable();
    }
    expect(el.querySelector('#report-title')?.textContent).toContain('The postwar settlement');
    byText(el, 'Export my timeline').click();
    expect(downloads.length).toBe(1);

    byText(el, 'Continue to The hot edges with my world').click();
    await fixture.whenStable();
    expect(el.querySelector('.top-bar .phase')?.textContent).toContain('The hot edges');
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('Aid for Europe');
  });
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app`
Expected: FAIL (no `continueNext`, `nextPhaseName`, … yet).

- [ ] **Step 3: Replace the report component**

`projects/app/src/app/report/phase-report.ts`:
```ts
import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';
import type { FlagDivergence, IndicatorKey } from '@geosim/engine';
import type { PhaseReport } from '../game/game.service';
import { formatYearMonth } from '../shared/format';

const LABELS: Record<IndicatorKey, string> = {
  peace: 'Peace',
  prosperity: 'Prosperity',
  stability: 'Stability',
  freedom: 'Freedom',
  nuclearRisk: 'Nuclear risk (lower is better)',
};
const VERDICTS = { better: '▲ better', worse: '▼ worse', same: '= same' } as const;

@Component({
  selector: 'app-phase-report',
  template: `
    <section class="phase-report" aria-labelledby="report-title">
      <h1 id="report-title" tabindex="-1" #heading>{{ report().phaseName }}: your world vs. history</h1>
      <p>Divergence from history: {{ report().divergence }}%</p>

      <table class="indicators">
        <thead>
          <tr>
            <th scope="col">Indicator</th>
            <th scope="col">Your world</th>
            <th scope="col">History</th>
            <th scope="col">Compared with history</th>
          </tr>
        </thead>
        <tbody>
          @for (row of report().indicators; track row.key) {
            <tr>
              <td>{{ labels[row.key] }}</td>
              <td>{{ row.player }}</td>
              <td>{{ row.history }}</td>
              <td [class]="'verdict-' + row.verdict">{{ verdicts[row.verdict] }}</td>
            </tr>
          }
        </tbody>
      </table>

      @if (report().diff.choices.length || report().diff.flags.length) {
        <h2>Where your world went its own way</h2>
        <ul class="divergences">
          @for (c of report().diff.choices; track c.eventId) {
            <li>{{ month(c.date) }}: you chose “{{ c.chosenLabel }}”; history chose “{{ c.historicalLabel }}”</li>
          }
          @for (f of report().diff.flags; track f.flag) {
            <li>{{ flagText(f) }}</li>
          }
        </ul>
      } @else {
        <p>You followed history exactly.</p>
      }

      @if (!persistent()) {
        <p class="banner">This browser is not keeping saves. Export your timeline to keep this world.</p>
      }

      <div class="report-actions">
        @if (nextPhaseName(); as next) {
          <button type="button" class="primary" (click)="continueNext.emit()">Continue to {{ next }} with my world</button>
        }
        <button type="button" [class]="nextPhaseName() ? 'secondary' : 'primary'" (click)="replay.emit()">Replay this phase</button>
        <button type="button" class="secondary" (click)="exported.emit()">Export my timeline</button>
        <button type="button" class="secondary" (click)="leave.emit()">Start screen</button>
      </div>
    </section>
  `,
})
export class PhaseReportView {
  readonly report = input.required<PhaseReport>();
  readonly nextPhaseName = input<string | null>(null);
  readonly persistent = input(true);
  readonly continueNext = output<void>();
  readonly replay = output<void>();
  readonly exported = output<void>();
  readonly leave = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected readonly labels = LABELS;
  protected readonly verdicts = VERDICTS;
  protected readonly month = formatYearMonth;

  /** One sentence per changed fact, e.g. "New in your world: X, because of “Y” (June 1948)". */
  protected flagText(f: FlagDivergence): string {
    if (f.kind === 'lost') return `Missing from your world: ${f.description}`;
    const cause = f.cause ? `, because of “${f.cause.optionLabel}” (${formatYearMonth(f.cause.setAt)})` : '';
    return `New in your world: ${f.description}${cause}`;
  }
}
```

- [ ] **Step 4: Wire it in App**

In `projects/app/src/app/app.ts`, replace the `<app-phase-report …/>` element with:
```html
                      <app-phase-report
                        [report]="report"
                        [nextPhaseName]="game.nextPhase()?.name ?? null"
                        [persistent]="saves.persistent()"
                        (continueNext)="continueNext()"
                        (replay)="replay()"
                        (exported)="exportCurrent()"
                        (leave)="game.leave()"
                      />
```
and add:
```ts
  protected continueNext(): void {
    const next = this.game.nextPhase();
    if (next) void this.tasks.run(() => this.game.startPhase(next.id, 'continue'));
  }

  protected exportCurrent(): void {
    const save = this.game.save();
    if (save) this.exportTimeline(save.saveId);
  }
```

Append to `projects/app/src/styles.css`:
```css
.phase-report h2 { font-size: 1.15rem; margin-top: 1.2em; }
.report-actions { display: flex; flex-wrap: wrap; gap: 0.5em; margin-top: 1.5em; }
```

- [ ] **Step 5: Run the tests, typecheck and the dev e2e**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app && npm run app:e2e`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): phase report continues, replays and exports; fix its heading outline"
```

---

### Task 8: Encyclopedia

**Files:**
- Create: `projects/app/src/app/codex/codex-panel.ts` (+ spec)
- Modify: `projects/app/src/testing/test-content.ts`, `projects/app/src/app/event/event-window.ts` (+ spec), `projects/app/src/app/shell/dialog.service.ts`, `projects/app/src/app/shell/dialog-outlet.ts`, `projects/app/src/app/shell/top-bar.ts`, `projects/app/src/app/app.ts` (+ spec), `projects/app/src/styles.css`

**Interfaces:**
- Consumes: `CodexEntry` from `@geosim/engine`; `DialogService`, `DialogOutlet`, `MenuItem` (Tasks 5–6).
- Produces:
  - `CodexPanel` inputs `entries: CodexEntry[]` (required), `entryId: string | null` (default `null`): a list grouped by kind (People, Terms, Organizations, Places), or one entry with a way back
  - `EventWindow` input `codex: CodexEntry[]` (default `[]`), output `openCodex: string` (entry id); shows the event's `codexLinks` that exist in `codex` under "In the encyclopedia"
  - `DialogRequest` gains `{ kind: 'codex'; entryId: string | null }`; `MenuItem` gains `'codex'` ("Encyclopedia")
  - Test content: `testContent.codex` has `morgenthau_plan` (term) and `harry_truman` (person); `occupationEvent.codexLinks = ['morgenthau_plan', 'harry_truman']`

Spec §7.8 says an entry "unlocks when it first appears in an event, but every entry can always be browsed". Since every entry can always be browsed, unlocking would change nothing visible; this plan lists all entries and does not track unlocking.

- [ ] **Step 1: Test content**

In `projects/app/src/testing/test-content.ts`:
- add to `occupationEvent`: `codexLinks: ['morgenthau_plan', 'harry_truman'],`
- set `codex` in `testContent` to:
```ts
  codex: [
    { id: 'morgenthau_plan', title: 'Morgenthau Plan', kind: 'term', body: 'A 1944 proposal to turn Germany into an agricultural country.', sources: [{ citation: 'Test source A' }] },
    { id: 'harry_truman', title: 'Harry S. Truman', kind: 'person', body: 'President of the United States from 1945 to 1953.' },
  ],
```

- [ ] **Step 2: Write the failing tests**

`projects/app/src/app/codex/codex-panel.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { testContent } from '../../testing/test-content';
import { CodexPanel } from './codex-panel';

describe('CodexPanel', () => {
  async function setup(entryId: string | null = null, entries = testContent.codex) {
    const fixture = TestBed.createComponent(CodexPanel);
    fixture.componentRef.setInput('entries', entries);
    fixture.componentRef.setInput('entryId', entryId);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;
    return { fixture, el, button };
  }

  it('lists every entry grouped by kind', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['People', 'Terms']);
    expect([...el.querySelectorAll('.codex-list button')].map((b) => b.textContent?.trim())).toEqual(['Harry S. Truman', 'Morgenthau Plan']);
  });

  it('opens an entry and goes back to the list, keeping focus in place', async () => {
    const { fixture, el, button } = await setup();
    button('Morgenthau Plan').click();
    await fixture.whenStable();
    expect(el.querySelector('.codex-entry h3')?.textContent).toBe('Morgenthau Plan');
    expect(document.activeElement).toBe(el.querySelector('.codex-entry h3'));
    expect(el.textContent).toContain('A 1944 proposal');
    expect(el.textContent).toContain('Test source A');
    button('← All entries').click();
    await fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Morgenthau Plan');
  });

  it('can open straight at an entry', async () => {
    const { el } = await setup('harry_truman');
    expect(el.querySelector('.codex-entry h3')?.textContent).toBe('Harry S. Truman');
    expect(el.textContent).toContain('Person');
  });

  it('says when there are no entries yet', async () => {
    expect((await setup(null, [])).el.textContent).toContain('No encyclopedia entries yet.');
  });
});
```

In `projects/app/src/app/event/event-window.spec.ts`:
- in `setup`, add `fixture.componentRef.setInput('codex', testContent.codex);` after the `countries` line, and collect `openCodex`: declare `let codexOpened: string[];`, set `codexOpened = [];` and subscribe `fixture.componentInstance.openCodex.subscribe((id) => codexOpened.push(id));`.
- add:
```ts
  it('links to its encyclopedia entries', async () => {
    await setup();
    const links = [...el.querySelectorAll('.codex-links button')];
    expect(links.map((b) => b.textContent?.trim())).toEqual(['Morgenthau Plan', 'Harry S. Truman']);
    (links[0] as HTMLButtonElement).click();
    expect(codexOpened).toEqual(['morgenthau_plan']);
  });

  it('skips encyclopedia links it cannot resolve, and hides the row when none are left', async () => {
    await setup({ ...occupationEvent, codexLinks: ['unknown'] });
    expect(el.querySelector('.codex-links')).toBeNull();
  });
```
- The encyclopedia links are `.link-btn` buttons and come before "Read the full context", so give that button its own class: replace every `click('.link-btn')` in `event-window.spec.ts` (four places today, e.g. in `'expands to full screen with context, debate, option details and sources'`) with `click('.read-more')`, and in `app.spec.ts` test `'makes the page behind a full-screen event inert'` change `'app-event-window .link-btn'` to `'app-event-window .read-more'`.

In `projects/app/src/app/app.spec.ts` add:
```ts
  it('opens the encyclopedia from an event link and from the menu', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    const link = byText(el.querySelector('.codex-links')!, 'Harry S. Truman');
    link.focus();
    link.click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] .codex-entry h3')?.textContent).toBe('Harry S. Truman');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(document.activeElement).toBe(link);

    byText(el.querySelector('.top-bar nav')!, 'Encyclopedia').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Encyclopedia');
    expect(el.querySelectorAll('[role="dialog"] .codex-list button').length).toBe(2);
  });
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app`
Expected: FAIL.

- [ ] **Step 4: Implement the panel**

`projects/app/src/app/codex/codex-panel.ts`:
```ts
import { Component, ElementRef, afterRenderEffect, computed, inject, input, linkedSignal, untracked } from '@angular/core';
import type { CodexEntry } from '@geosim/engine';

const KINDS: { kind: CodexEntry['kind']; label: string; singular: string }[] = [
  { kind: 'person', label: 'People', singular: 'Person' },
  { kind: 'term', label: 'Terms', singular: 'Term' },
  { kind: 'organization', label: 'Organizations', singular: 'Organization' },
  { kind: 'place', label: 'Places', singular: 'Place' },
];

@Component({
  selector: 'app-codex-panel',
  template: `
    @if (selected(); as entry) {
      <button type="button" class="link-btn" (click)="selectedId.set(null)">← All entries</button>
      <article class="codex-entry">
        <h3 tabindex="-1">{{ entry.title }}</h3>
        <p class="codex-kind">{{ kindLabel(entry.kind) }}</p>
        <p>{{ entry.body }}</p>
        @if (entry.sources?.length) {
          <ul class="sources">
            @for (source of entry.sources; track source.citation) {
              <li>
                @if (source.url) {
                  <a [href]="source.url" target="_blank" rel="noopener">{{ source.citation }}</a>
                } @else {
                  {{ source.citation }}
                }
              </li>
            }
          </ul>
        }
      </article>
    } @else {
      @if (!entries().length) {
        <p>No encyclopedia entries yet.</p>
      }
      @for (group of groups(); track group.kind) {
        <h3>{{ group.label }}</h3>
        <ul class="codex-list">
          @for (entry of group.entries; track entry.id) {
            <li><button type="button" class="link-btn" [attr.data-entry]="entry.id" (click)="selectedId.set(entry.id)">{{ entry.title }}</button></li>
          }
        </ul>
      }
    }
  `,
})
export class CodexPanel {
  readonly entries = input.required<CodexEntry[]>();
  readonly entryId = input<string | null>(null);

  protected readonly selectedId = linkedSignal(() => this.entryId());
  protected readonly selected = computed(() => this.entries().find((e) => e.id === this.selectedId()) ?? null);
  protected readonly groups = computed(() =>
    KINDS.map((k) => ({
      ...k,
      entries: this.entries()
        .filter((e) => e.kind === k.kind)
        .sort((a, b) => a.title.localeCompare(b.title, 'en')),
    })).filter((g) => g.entries.length > 0),
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private lastOpened: string | null = null;
  private firstRender = true;

  constructor() {
    // Opening an entry focuses its title; going back focuses the entry's button in the list.
    afterRenderEffect(() => {
      const entry = this.selected();
      untracked(() => {
        const first = this.firstRender;
        this.firstRender = false;
        if (entry) {
          this.lastOpened = entry.id;
          if (!first) this.host.nativeElement.querySelector<HTMLElement>('.codex-entry h3')?.focus();
        } else if (this.lastOpened) {
          this.host.nativeElement.querySelector<HTMLElement>(`button[data-entry="${this.lastOpened}"]`)?.focus();
        }
      });
    });
  }

  protected kindLabel(kind: CodexEntry['kind']): string {
    return KINDS.find((k) => k.kind === kind)?.singular ?? kind;
  }
}
```
On the first render the dialog's own heading takes focus (from `Dialog`), so the panel leaves focus alone then.

- [ ] **Step 5: Event window links, dialog, menu and App**

`projects/app/src/app/event/event-window.ts`:
- import `CodexEntry` in the engine type import;
- inputs/outputs: `readonly codex = input<CodexEntry[]>([]);` and `readonly openCodex = output<string>();`
- computed:
```ts
  protected readonly codexLinks = computed(() => {
    const entries = this.codex();
    return (this.event().codexLinks ?? []).map((id) => entries.find((e) => e.id === id)).filter((e): e is CodexEntry => e !== undefined);
  });
```
- the tile's "Read the full context" button becomes `<button type="button" class="link-btn read-more" (click)="toggle()">Read the full context ⤢</button>`;
- in the template, directly after `<p class="summary">{{ event().summary }}</p>`:
```html
      @if (codexLinks().length) {
        <p class="codex-links">
          In the encyclopedia:
          @for (entry of codexLinks(); track entry.id) {
            <button type="button" class="link-btn" (click)="openCodex.emit(entry.id)">{{ entry.title }}</button>
          }
        </p>
      }
```

`projects/app/src/app/shell/dialog.service.ts` union: add `| { kind: 'codex'; entryId: string | null }`.

`projects/app/src/app/shell/dialog-outlet.ts`: import `CodexPanel` (add to `imports`) and add this branch after the settings branch:
```html
    } @else if (request('codex'); as codex) {
      <app-dialog heading="Encyclopedia" (closed)="dialogs.close()">
        <app-codex-panel [entries]="game.content()?.codex ?? []" [entryId]="codex.entryId" />
      </app-dialog>
```

`projects/app/src/app/shell/top-bar.ts`:
```ts
export type MenuItem = 'start' | 'codex' | 'settings';

const MENU: { id: MenuItem; label: string }[] = [
  { id: 'start', label: 'Start screen' },
  { id: 'codex', label: 'Encyclopedia' },
  { id: 'settings', label: 'Settings' },
];
```

`projects/app/src/app/app.ts`:
- `openMenu`: before the last line add
```ts
    if (item === 'codex') {
      this.dialogs.open({ kind: 'codex', entryId: null });
      return;
    }
```
- on `<app-event-window …>` add `[codex]="game.content()?.codex ?? []"` and `(openCodex)="dialogs.open({ kind: 'codex', entryId: $event })"`.

Append to `projects/app/src/styles.css`:
```css
/* Encyclopedia */
.codex-links { font-size: 0.85rem; color: var(--ink-soft); display: flex; flex-wrap: wrap; gap: 0.2em 0.8em; align-items: baseline; }
.codex-list { list-style: none; padding: 0; margin: 0 0 0.6em; columns: 2 12rem; }
.codex-list li { margin: 0.15em 0; }
.codex-entry h3 { font-size: 1.2rem; text-transform: none; letter-spacing: 0.01em; color: var(--ink); }
.codex-kind { font-size: 0.8rem; color: var(--ink-soft); margin-top: -0.4em; }
```

- [ ] **Step 6: Run the tests, typecheck and build**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app && npm run app:build`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): encyclopedia from event links and the menu"
```

---

### Task 9: Country panel, from the map and from a country list

**Files:**
- Create: `projects/app/src/app/country/country-details.ts` (+ spec), `projects/app/src/app/country/country-panel.ts` (+ spec), `projects/app/src/app/country/country-list.ts` (+ spec)
- Modify: `projects/app/src/app/map/world-map.ts` (+ spec), `projects/app/src/app/shell/dialog.service.ts`, `projects/app/src/app/shell/dialog-outlet.ts`, `projects/app/src/app/shell/top-bar.ts`, `projects/app/src/app/app.ts` (+ spec), `projects/app/src/styles.css`

**Interfaces:**
- Consumes: `CountryInfo`, `CountryState`, `ContentBundle`, `WorldState` from `@geosim/engine`; `countryForUnit` (map-data).
- Produces:
  - `interface CountryEventLine { date: string; title: string; choice: string }`
  - `interface CountryDetails { id: string; name: string; state: CountryState | null; events: CountryEventLine[] }`
  - `countryDetails(content: ContentBundle, world: WorldState, countryId: string): CountryDetails` — `events`: up to 5 decided events, newest first, whose `decider` or `location.country` is the country
  - `CountryPanel` input `details: CountryDetails` (required), output `back: void`
  - `CountryList` input `countries: CountryInfo[]` (required, shown sorted by name), output `selected: string`
  - `WorldMap` output `countrySelected: string`; units mapped to a game country get the class `has-country`
  - `DialogRequest` gains `{ kind: 'countries' }` and `{ kind: 'country'; countryId: string }`; `MenuItem` gains `'countries'` ("Countries")

The country list is the keyboard and screen-reader route to the same panel that a map click opens (the SVG map stays a single `role="img"`; its units are not focusable).

- [ ] **Step 1: Write the failing tests**

`projects/app/src/app/country/country-details.spec.ts`:
```ts
import { choose, createWorld } from '@geosim/engine';
import { berlinEvent, occupationEvent, testContent } from '../../testing/test-content';
import { countryDetails } from './country-details';

describe('countryDetails', () => {
  it('gives the country values and the decided events that involve it, newest first', () => {
    let world = choose(createWorld(testContent, 1), occupationEvent, 'rebuild');
    world = choose({ ...world, date: '1946-03' }, berlinEvent, 'airlift');
    const deu = countryDetails(testContent, world, 'DEU');
    expect(deu.name).toBe('Germany');
    expect(deu.state?.economy).toBe(30);
    expect(deu.events).toEqual([
      { date: '1946-03', title: 'Berlin is cut off', choice: 'Organize an airlift' },
      { date: '1945-09', title: 'The future of occupied Germany', choice: 'Rebuild Germany' },
    ]);
    expect(countryDetails(testContent, world, 'SUN').events).toEqual([]);
  });

  it('handles countries the world does not track', () => {
    const details = countryDetails(testContent, createWorld(testContent, 1), 'XYZ');
    expect(details).toEqual({ id: 'XYZ', name: 'XYZ', state: null, events: [] });
  });

  it('keeps only the five most recent events', () => {
    let world = createWorld(testContent, 1);
    for (let i = 0; i < 7; i++) world = { ...world, log: [...world.log, { date: `1945-0${i + 1}`, eventId: 'occupation_policy', optionId: 'rebuild' }] };
    expect(countryDetails(testContent, world, 'USA').events.map((e) => e.date)).toEqual(['1945-07', '1945-06', '1945-05', '1945-04', '1945-03']);
  });
});
```

`projects/app/src/app/country/country-panel.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { createWorld } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { countryDetails } from './country-details';
import { CountryPanel } from './country-panel';

describe('CountryPanel', () => {
  async function setup(id: string) {
    const fixture = TestBed.createComponent(CountryPanel);
    fixture.componentRef.setInput('details', countryDetails(testContent, createWorld(testContent, 1), id));
    let back = 0;
    fixture.componentInstance.back.subscribe(() => back++);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, back: () => back };
  }

  it('lists the values with their scale', async () => {
    const { el } = await setup('SUN');
    const rows = [...el.querySelectorAll('dt')].map((dt) => `${dt.textContent?.trim()}: ${dt.nextElementSibling?.textContent?.trim()}`);
    expect(rows).toEqual([
      'Bloc: East (100/100)',
      'Government: communist',
      'Stability: 70/100',
      'Economy: 40/100',
      'Military: 95/100',
      'Freedom: 10/100',
      'Population: 170 million',
      'Nuclear weapons: No',
    ]);
    expect(el.textContent).toContain('No decided events involve this country yet.');
  });

  it('explains untracked countries and goes back to the list', async () => {
    const { el, back } = await setup('XYZ');
    expect(el.textContent).toContain('GeoSim does not track values for this country yet.');
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'All countries') as HTMLButtonElement).click();
    expect(back()).toBe(1);
  });
});
```

`projects/app/src/app/country/country-list.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { testContent } from '../../testing/test-content';
import { CountryList } from './country-list';

describe('CountryList', () => {
  it('lists countries by name and picks one', async () => {
    const fixture = TestBed.createComponent(CountryList);
    fixture.componentRef.setInput('countries', testContent.countries);
    const picked: string[] = [];
    fixture.componentInstance.selected.subscribe((id) => picked.push(id));
    await fixture.whenStable();
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Germany', 'Soviet Union', 'United States']);
    buttons[1]!.click();
    expect(picked).toEqual(['SUN']);
  });
});
```

In `projects/app/src/app/map/world-map.spec.ts` add:
```ts
  it('reports clicks on units that belong to a game country', async () => {
    const { fixture, el } = await render();
    const picked: string[] = [];
    fixture.componentInstance.countrySelected.subscribe((id) => picked.push(id));
    const paths = [...el.querySelectorAll('path.unit')];
    expect(paths.map((p) => p.classList.contains('has-country'))).toEqual([true, true, false]);
    paths[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    paths[2]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toEqual(['SUN']);
  });
```

In `projects/app/src/app/app.spec.ts` add:
```ts
  it('reaches the country panel from the country list, with the keyboard route', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    const menuBtn = byText(el.querySelector('.top-bar nav')!, 'Countries');
    menuBtn.focus();
    menuBtn.click();
    await fixture.whenStable();
    byText(el.querySelector('[role="dialog"]')!, 'Germany').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Germany');
    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('Bloc: ');
    byText(el.querySelector('[role="dialog"]')!, 'All countries').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Countries');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(document.activeElement).toBe(menuBtn);
  });

  it('opens the country panel when a map unit is clicked', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    el.querySelector('path.unit')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('Germany');
  });
```
(The app-spec topology has one unit, gwcode 260, which test content maps to DEU.)

- [ ] **Step 2: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app`
Expected: FAIL.

- [ ] **Step 3: Implement**

`projects/app/src/app/country/country-details.ts`:
```ts
import type { ContentBundle, CountryState, WorldState } from '@geosim/engine';

export interface CountryEventLine {
  date: string;
  title: string;
  choice: string;
}

export interface CountryDetails {
  id: string;
  name: string;
  /** Null for countries the world has no values for. */
  state: CountryState | null;
  /** Decided events this country decided or that happened there, newest first (at most 5). */
  events: CountryEventLine[];
}

export function countryDetails(content: ContentBundle, world: WorldState, countryId: string): CountryDetails {
  const events: CountryEventLine[] = [];
  for (const entry of [...world.log].reverse()) {
    const event = content.events.find((e) => e.id === entry.eventId);
    if (!event || (event.decider !== countryId && event.location?.country !== countryId)) continue;
    events.push({ date: entry.date, title: event.title, choice: event.options.find((o) => o.id === entry.optionId)?.label ?? entry.optionId });
    if (events.length === 5) break;
  }
  return {
    id: countryId,
    name: content.countries.find((c) => c.id === countryId)?.name ?? countryId,
    state: world.countries[countryId] ?? null,
    events,
  };
}
```

`projects/app/src/app/country/country-panel.ts`:
```ts
import { Component, input, output } from '@angular/core';
import type { Alignment } from '@geosim/engine';
import { formatYearMonth } from '../shared/format';
import type { CountryDetails } from './country-details';

const BLOCS: Record<Alignment, string> = { west: 'West', east: 'East', nonaligned: 'Non-aligned' };

@Component({
  selector: 'app-country-panel',
  template: `
    @if (details().state; as s) {
      <dl class="country-values">
        <dt>Bloc</dt><dd>{{ blocs[s.alignment] }} ({{ s.alignmentStrength }}/100)</dd>
        <dt>Government</dt><dd>{{ s.government }}</dd>
        <dt>Stability</dt><dd>{{ s.stability }}/100</dd>
        <dt>Economy</dt><dd>{{ s.economy }}/100</dd>
        <dt>Military</dt><dd>{{ s.military }}/100</dd>
        <dt>Freedom</dt><dd>{{ s.freedom }}/100</dd>
        <dt>Population</dt><dd>{{ s.population }} million</dd>
        <dt>Nuclear weapons</dt><dd>{{ s.nuclear ? 'Yes' : 'No' }}</dd>
      </dl>
    } @else {
      <p>GeoSim does not track values for this country yet.</p>
    }
    <h3>Recent events</h3>
    @if (details().events.length) {
      <ul class="country-events">
        @for (line of details().events; track $index) {
          <li>{{ month(line.date) }}: {{ line.title }} — {{ line.choice }}</li>
        }
      </ul>
    } @else {
      <p>No decided events involve this country yet.</p>
    }
    <button type="button" class="link-btn" (click)="back.emit()">All countries</button>
  `,
})
export class CountryPanel {
  readonly details = input.required<CountryDetails>();
  readonly back = output<void>();

  protected readonly blocs = BLOCS;
  protected readonly month = formatYearMonth;
}
```

`projects/app/src/app/country/country-list.ts`:
```ts
import { Component, computed, input, output } from '@angular/core';
import type { CountryInfo } from '@geosim/engine';

@Component({
  selector: 'app-country-list',
  template: `
    <ul class="country-list">
      @for (country of sorted(); track country.id) {
        <li><button type="button" class="link-btn" (click)="selected.emit(country.id)">{{ country.name }}</button></li>
      }
    </ul>
  `,
})
export class CountryList {
  readonly countries = input.required<CountryInfo[]>();
  readonly selected = output<string>();

  protected readonly sorted = computed(() => [...this.countries()].sort((a, b) => a.name.localeCompare(b.name, 'en')));
}
```

`projects/app/src/app/map/world-map.ts`:
- `Shape` gains `country?: string`;
- in `shapes`, add `country,` to the returned object;
- import `output` from `@angular/core` and add `readonly countrySelected = output<string>();`
- the unit path becomes:
```html
            <path
              [attr.class]="'unit bloc-' + shape.bloc + (shape.country ? ' has-country' : '')"
              [attr.d]="shape.d"
              (mouseenter)="hovered.set(shape.label)"
              (mouseleave)="hovered.set(null)"
              (click)="select(shape)"
            >
```
- method:
```ts
  protected select(shape: Shape): void {
    if (shape.country) this.countrySelected.emit(shape.country);
  }
```
- In the existing world-map test `'draws the units that exist on the world date, coloured by bloc'`, the expected classes become `['unit bloc-west has-country', 'unit bloc-east has-country', 'unit bloc-none']`.

`projects/app/src/app/shell/dialog.service.ts` union: add `| { kind: 'countries' } | { kind: 'country'; countryId: string }`.

`projects/app/src/app/shell/dialog-outlet.ts`: import `CountryList`, `CountryPanel`, `countryDetails` and `type CountryDetails` (add the components to `imports`), add after the codex branch:
```html
    } @else if (request('countries')) {
      <app-dialog heading="Countries" (closed)="dialogs.close()">
        <app-country-list [countries]="game.content()?.countries ?? []" (selected)="dialogs.open({ kind: 'country', countryId: $event })" />
      </app-dialog>
    } @else if (request('country'); as country) {
      @if (details(country.countryId); as info) {
        <app-dialog [heading]="info.name" (closed)="dialogs.close()">
          <app-country-panel [details]="info" (back)="dialogs.open({ kind: 'countries' })" />
        </app-dialog>
      }
```
and:
```ts
  protected details(countryId: string): CountryDetails | null {
    const content = this.game.content();
    const world = this.game.world();
    return content && world ? countryDetails(content, world, countryId) : null;
  }
```

`projects/app/src/app/shell/top-bar.ts`:
```ts
export type MenuItem = 'start' | 'countries' | 'codex' | 'settings';

const MENU: { id: MenuItem; label: string }[] = [
  { id: 'start', label: 'Start screen' },
  { id: 'countries', label: 'Countries' },
  { id: 'codex', label: 'Encyclopedia' },
  { id: 'settings', label: 'Settings' },
];
```

`projects/app/src/app/app.ts`: on `<app-world-map …>` add `(countrySelected)="dialogs.open({ kind: 'country', countryId: $event })"`. `openMenu` needs no change (`{ kind: 'countries' }` fits the union).

Append to `projects/app/src/styles.css`:
```css
/* Countries */
.map .unit.has-country { cursor: pointer; }
.country-values { display: grid; grid-template-columns: max-content 1fr; gap: 0.2em 1em; margin: 0 0 1em; }
.country-values dt { color: var(--ink-soft); }
.country-values dd { margin: 0; font-variant-numeric: tabular-nums; }
.country-list { list-style: none; padding: 0; margin: 0; columns: 2 12rem; }
.country-list li, .country-events li { margin: 0.15em 0; }
```

- [ ] **Step 4: Run the tests, typecheck and build**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app && npm run app:build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): country panel from the map and a keyboard-friendly country list"
```

---

### Task 10: About page and "Report an error" through a GitHub issue form

**Files:**
- Create: `.github/ISSUE_TEMPLATE/content-error.yml`, `projects/app/src/app/shared/report-url.ts` (+ spec), `projects/app/src/app/about/about-panel.ts` (+ spec)
- Modify: `projects/app/src/app/config.ts`, `projects/app/src/app/event/result-panel.ts` (+ spec), `projects/app/src/app/event/event-window.ts` (+ spec), `projects/app/src/app/shell/dialog.service.ts`, `projects/app/src/app/shell/dialog-outlet.ts`, `projects/app/src/app/shell/top-bar.ts`, `projects/app/src/app/shell/start-screen.ts` (+ spec), `projects/app/src/app/app.ts` (+ spec), `projects/app/src/styles.css`

**Interfaces:**
- Produces:
  - `const CONTENT_ERROR_TEMPLATE = 'content-error.yml'` in `config.ts`
  - `reportErrorUrl(contentVersion: string, event?: { id: string; title: string }): string` — `https://github.com/dmujkic/GeoSim/issues/new?template=content-error.yml&title=…&content-version=…[&event=…]`, every value `encodeURIComponent`-encoded
  - `AboutPanel` input `contentVersion: string` (required)
  - `EventWindow` input `contentVersion: string` (default `''`): the full view gets a "Report an error" link
  - `DialogRequest` gains `{ kind: 'about' }`; `MenuItem` gains `'about'` ("About"); the start screen gets an "About our research" link
- Result panel heading order: a `<p class="kicker">You chose</p>` replaces the `<h3>` that came before the `<h2>`.

- [ ] **Step 1: The issue form and its label**

`.github/ISSUE_TEMPLATE/content-error.yml`:
```yaml
name: Content error
description: Report a factual mistake, a wrong source or misleading text in GeoSim.
title: "Content error"
labels: ["content-error"]
body:
  - type: markdown
    attributes:
      value: |
        Thank you for helping keep GeoSim accurate. Corrections are checked against sources and released in a new content version.
  - type: input
    id: event
    attributes:
      label: Event
      description: Filled in by the game when you report from an event. Leave it empty for general problems.
  - type: input
    id: content-version
    attributes:
      label: Content version
      description: Filled in by the game.
  - type: textarea
    id: problem
    attributes:
      label: What is wrong?
      description: Quote the text if you can, and say what you think is correct.
    validations:
      required: true
  - type: textarea
    id: sources
    attributes:
      label: Sources
      description: Books, articles or archives that support the correction (optional, but very helpful).
```

Create the label (safe to repeat):
```bash
gh label create content-error --repo dmujkic/GeoSim --color B60205 --description "A player reported a content error" || gh label list --repo dmujkic/GeoSim | grep content-error
```
Expected: the label exists.

- [ ] **Step 2: Write the failing tests**

`projects/app/src/app/shared/report-url.spec.ts`:
```ts
import { reportErrorUrl } from './report-url';

describe('reportErrorUrl', () => {
  it('opens the content-error issue form, pre-filled', () => {
    const url = new URL(reportErrorUrl('0.1.0', { id: 'berlin_blockade', title: 'Berlin Blockade' }));
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/dmujkic/GeoSim/issues/new');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      template: 'content-error.yml',
      title: 'Content error: Berlin Blockade',
      'content-version': '0.1.0',
      event: 'berlin_blockade',
    });
  });

  it('keeps characters that mean something in URLs inside their value', () => {
    const url = new URL(reportErrorUrl('1.0 & beta', { id: 'q&a', title: 'Q&A #1: 50% "off" / + more?' }));
    expect(url.searchParams.get('title')).toBe('Content error: Q&A #1: 50% "off" / + more?');
    expect(url.searchParams.get('event')).toBe('q&a');
    expect(url.searchParams.get('content-version')).toBe('1.0 & beta');
    expect(url.hash).toBe('');
  });

  it('works without an event', () => {
    const url = new URL(reportErrorUrl('0.1.0'));
    expect(url.searchParams.get('title')).toBe('Content error');
    expect(url.searchParams.has('event')).toBe(false);
  });
});
```

`projects/app/src/app/about/about-panel.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { AboutPanel } from './about-panel';

describe('AboutPanel', () => {
  it('explains the research, cites the map data in full, and links to error reports', async () => {
    const fixture = TestBed.createComponent(AboutPanel);
    fixture.componentRef.setInput('contentVersion', '0.1.0');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect([...el.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['About GeoSim', 'About our research', 'Map data', 'Found a mistake?']);
    expect(el.textContent).toContain('separate AI fact-check');
    expect(el.textContent).toContain('content version 0.1.0');
    expect(el.textContent).toContain('Schvitz, Guy, Seraina Rüegger, Luc Girardin, Lars-Erik Cederman, Nils Weidmann, and Kristian Skrede Gleditsch. 2022.');
    expect(el.textContent).toContain('Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)');
    const hrefs = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('https://icr.ethz.ch/data/cshapes/');
    expect(hrefs).toContain('https://creativecommons.org/licenses/by-nc-sa/4.0/');
    expect(hrefs).toContain('map/NOTICE.md');
    expect(hrefs.some((h) => h?.startsWith('https://github.com/dmujkic/GeoSim/issues/new?template=content-error.yml'))).toBe(true);
  });
});
```

In `projects/app/src/app/event/result-panel.spec.ts`, replace the test `'reveals what really happened, with sources and an error report link'` with:
```ts
  it('reveals what really happened, with sources and an error report link', async () => {
    const { el } = await setup();
    expect(el.querySelector('.what-happened')?.textContent).toContain('The United States moved toward rebuilding the western zones.');
    expect(el.textContent).toContain('Test source A');
    const url = new URL(el.querySelector('a.report-error')?.getAttribute('href') ?? '');
    expect(url.searchParams.get('template')).toBe('content-error.yml');
    expect(url.searchParams.get('title')).toBe('Content error: The future of occupied Germany');
    expect(url.searchParams.get('event')).toBe('occupation_policy');
    expect(url.searchParams.get('content-version')).toBe('test-1');
  });

  it('puts its heading first', async () => {
    const { el } = await setup();
    expect([...el.querySelectorAll('h2, h3')].map((h) => h.tagName)).toEqual(['H2', 'H3']);
    expect(el.querySelector('.kicker')?.textContent).toBe('You chose');
  });
```

In `projects/app/src/app/event/event-window.spec.ts`: in `setup` add `fixture.componentRef.setInput('contentVersion', 'test-1');`, and add:
```ts
  it('offers an error report in the full view', async () => {
    await setup();
    expect(el.querySelector('a.report-error')).toBeNull();
    await click('.link-btn.read-more');
    const url = new URL(el.querySelector('a.report-error')?.getAttribute('href') ?? '');
    expect(url.searchParams.get('event')).toBe('occupation_policy');
  });
```
(The "Read the full context" button has the class `read-more` since Task 8.)

In `projects/app/src/app/shell/start-screen.spec.ts`, test `'reads an imported file and opens settings'`: after the Settings click add
```ts
    button('About our research')!.click();
    await fixture.whenStable();
    expect(opened).toEqual(['settings', 'about']);
```
and remove the old `expect(opened).toEqual(['settings']);`.

In `projects/app/src/app/app.spec.ts` add:
```ts
  it('shows the About page from the start screen and the menu', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    byText(el, 'About our research').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('About');
    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('content version test-1');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    byText(el, 'Begin in September 1945').click();
    await fixture.whenStable();
    byText(el.querySelector('.top-bar nav')!, 'About').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"] h2')?.textContent).toBe('About');
  });
```

- [ ] **Step 3: Implement**

`projects/app/src/app/config.ts`: below `REPORT_ISSUE_URL` add
```ts
/** The issue form (in .github/ISSUE_TEMPLATE) that "Report an error" pre-fills. */
export const CONTENT_ERROR_TEMPLATE = 'content-error.yml';
```
and change the comment on `REPORT_ISSUE_URL` to `/** Where "Report an error" sends players: a new GitHub issue in the public repo. */`.

`projects/app/src/app/shared/report-url.ts`:
```ts
import { CONTENT_ERROR_TEMPLATE, REPORT_ISSUE_URL } from '../config';

/** A link to the pre-filled "Content error" issue form. Field names match .github/ISSUE_TEMPLATE/content-error.yml. */
export function reportErrorUrl(contentVersion: string, event?: { id: string; title: string }): string {
  const params: [string, string][] = [
    ['template', CONTENT_ERROR_TEMPLATE],
    ['title', event ? `Content error: ${event.title}` : 'Content error'],
    ['content-version', contentVersion],
  ];
  if (event) params.push(['event', event.id]);
  return `${REPORT_ISSUE_URL}?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
```

`projects/app/src/app/about/about-panel.ts`:
```ts
import { Component, computed, input } from '@angular/core';
import { MAP_NOTICE_URL } from '../config';
import { reportErrorUrl } from '../shared/report-url';

@Component({
  selector: 'app-about-panel',
  template: `
    <h3>About GeoSim</h3>
    <p>
      GeoSim is a free, non-commercial game for learning how the post-war world was shaped. You make the decisions of the people
      who really faced each crisis, see what happened instead, and compare your world with history.
    </p>

    <h3>About our research</h3>
    <p>
      Every event is researched and drafted by an AI model from cited sources: scholarly histories, reputable encyclopedias and
      archives such as the Wilson Center Digital Archive. A separate AI fact-check then sees only the draft and its sources, opens
      each source and confirms each claim. Unsupported claims are corrected or removed, and claims historians disagree about move
      to the "Historians debate" section. Only events that pass this check reach this site.
    </p>
    <p>
      Every event lists its sources. Alternatives marked "What if" are speculative; the others were really debated at the time.
      When an error is reported, the correction is checked the same way and released as a new content version. You are playing
      content version {{ contentVersion() }}.
    </p>

    <h3>Map data</h3>
    <p>The country borders are derived from <strong>CShapes 2.0</strong> by the International Conflict Research group at ETH Zürich:</p>
    <p class="citation">
      Schvitz, Guy, Seraina Rüegger, Luc Girardin, Lars-Erik Cederman, Nils Weidmann, and Kristian Skrede Gleditsch. 2022.
      “Mapping The International System, 1886-2017: The CShapes 2.0 Dataset.” <em>Journal of Conflict Resolution</em> 66(1): 144–61.
      <a href="https://icr.ethz.ch/data/cshapes/" target="_blank" rel="noopener">https://icr.ethz.ch/data/cshapes/</a>
    </p>
    <p>
      Licence: Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0),
      <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">https://creativecommons.org/licenses/by-nc-sa/4.0/</a>.
      GeoSim keeps only the units that exist between September 1945 and December 1949, reduces their dates to months, keeps only
      their code, name and dates, and simplifies the shapes. The derived map is shared under the same licence; see the
      <a [href]="noticeUrl" target="_blank" rel="noopener">map data notice</a>.
    </p>

    <h3>Found a mistake?</h3>
    <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">Report an error</a> (opens a GitHub issue form; you need a free GitHub account).</p>
  `,
})
export class AboutPanel {
  readonly contentVersion = input.required<string>();

  protected readonly noticeUrl = MAP_NOTICE_URL;
  protected readonly reportUrl = computed(() => reportErrorUrl(this.contentVersion()));
}
```

`projects/app/src/app/event/result-panel.ts`:
- replace `<h3>You chose</h3>` with `<p class="kicker">You chose</p>`;
- replace the `reportUrl` computed with `protected readonly reportUrl = computed(() => reportErrorUrl(this.content().version, this.result().event));`
- imports: drop `REPORT_ISSUE_URL`, add `import { reportErrorUrl } from '../shared/report-url';`

`projects/app/src/app/event/event-window.ts`:
- `readonly contentVersion = input('');` and `protected readonly reportUrl = computed(() => reportErrorUrl(this.contentVersion(), this.event()));` (import `reportErrorUrl`);
- in the full view, after the sources `</ul>` and still inside `@if (expanded())`, add:
```html
        <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">Report an error</a></p>
```

`projects/app/src/app/shell/dialog.service.ts` union: add `| { kind: 'about' }`.

`projects/app/src/app/shell/dialog-outlet.ts`: import `AboutPanel` (add to `imports`), add after the settings branch:
```html
    } @else if (request('about')) {
      <app-dialog heading="About" (closed)="dialogs.close()">
        <app-about-panel [contentVersion]="game.content()?.version ?? ''" />
      </app-dialog>
```

`projects/app/src/app/shell/top-bar.ts`:
```ts
export type MenuItem = 'start' | 'countries' | 'codex' | 'settings' | 'about';

const MENU: { id: MenuItem; label: string }[] = [
  { id: 'start', label: 'Start screen' },
  { id: 'countries', label: 'Countries' },
  { id: 'codex', label: 'Encyclopedia' },
  { id: 'settings', label: 'Settings' },
  { id: 'about', label: 'About' },
];
```

`projects/app/src/app/shell/start-screen.ts`: in `<nav class="start-links">` add after the Settings button:
```html
        <button type="button" class="link-btn" (click)="opened.emit('about')">About our research</button>
```

`projects/app/src/app/app.ts`: on `<app-event-window …>` add `[contentVersion]="game.content()?.version ?? ''"`.

Append to `projects/app/src/styles.css`:
```css
.kicker { margin: 0; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ink-soft); }
.citation { font-size: 0.9rem; }
```

- [ ] **Step 4: Run the tests, typecheck, build and the dev e2e**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app && npm run app:build && npm run app:e2e`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .github/ISSUE_TEMPLATE projects/app/src
git commit -m "feat(app): About page with full map credits, and error reports through an issue form"
```

---

### Task 11: Map polish, narrow-screen sheet and layout

**Files:**
- Modify: `projects/app/src/app/map/world-map.ts` (+ spec), `projects/app/src/app/map/map-data.ts` (+ spec), `projects/app/src/app/app.ts`, `projects/app/src/styles.css`

**Interfaces:**
- Produces: `WorldMap` input `upcoming: [number, number][]` (lon/lat points, default `[]`); markers keep their on-screen size at every zoom level; unit outlines are computed once per unit (`protected computePath(unit)`, cached in a `WeakMap`); `loadBorders` rejects with `'The map file is damaged'` for a file that is not a usable topology.

- [ ] **Step 1: Write the failing tests**

In `projects/app/src/app/map/world-map.spec.ts`, add `import { zoomIdentity, type ZoomTransform } from 'd3-zoom';` and these tests:
```ts
  it('draws smaller markers for upcoming events', async () => {
    const { fixture, el } = await render([13.4, 52.5]);
    fixture.componentRef.setInput('upcoming', [[0, 10], [20, 40]]);
    await fixture.whenStable();
    const upcoming = [...el.querySelectorAll('circle.upcoming-marker')];
    expect(upcoming.length).toBe(2);
    expect(upcoming.map((c) => c.getAttribute('r'))).toEqual(['3.5', '3.5']);
    expect(el.querySelector('circle.crisis-marker')?.getAttribute('r')).toBe('6');
  });

  it('keeps markers the same size on screen when zoomed in', async () => {
    const { fixture, el } = await render([13.4, 52.5]);
    fixture.componentRef.setInput('upcoming', [[0, 10]]);
    (fixture.componentInstance as unknown as { onZoom(t: ZoomTransform): void }).onZoom(zoomIdentity.scale(4));
    await fixture.whenStable();
    expect(el.querySelector('svg > g')?.getAttribute('transform')).toBe('translate(0,0) scale(4)');
    expect(el.querySelector('circle.crisis-marker')?.getAttribute('r')).toBe('1.5');
    expect(el.querySelector('circle.upcoming-marker')?.getAttribute('r')).toBe('0.875');
  });

  it('computes each unit outline once, however often the world changes', async () => {
    const spy = vi.spyOn(WorldMap.prototype as unknown as { computePath(unit: MapUnitFeature): string }, 'computePath');
    const { fixture } = await render();
    expect(spy).toHaveBeenCalledTimes(3);
    fixture.componentRef.setInput('world', { ...createWorld(testContent, 1), world: { tension: 50, nuclearRisk: 20, decolonization: 10 } });
    await fixture.whenStable();
    expect(spy).toHaveBeenCalledTimes(3);
    spy.mockRestore();
  });
```

In `projects/app/src/app/map/map-data.spec.ts` add (import `loadBorders` if the file does not already):
```ts
describe('loadBorders', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reports a damaged map file instead of failing with a TypeError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"type":"Topology"}')));
    await expect(loadBorders('map.json')).rejects.toThrow('The map file is damaged');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not json')));
    await expect(loadBorders('map.json')).rejects.toThrow('The map file is damaged');
  });

  it('still reports HTTP failures with their status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    await expect(loadBorders('map.json')).rejects.toThrow('Could not load the map (503)');
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && cd projects/app && npx ng test --watch=false --include='src/app/map/**'`
Expected: FAIL.

- [ ] **Step 3: Implement the map changes**

`projects/app/src/app/map/map-data.ts`, `loadBorders` becomes:
```ts
export async function loadBorders(url = MAP_URL): Promise<MapUnitFeature[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load the map (${res.status})`);
  try {
    const topology = (await res.json()) as Topology<{ borders: GeometryCollection<UnitProperties> }>;
    const collection = feature(topology, topology.objects.borders) as FeatureCollection<Polygon | MultiPolygon, UnitProperties>;
    if (!Array.isArray(collection.features)) throw new Error('no features');
    return collection.features;
  } catch {
    throw new Error('The map file is damaged');
  }
}
```

`projects/app/src/app/map/world-map.ts`:
- add the input `readonly upcoming = input<[number, number][]>([]);` and `protected readonly scale = signal(1);`
- add the cache and the path helpers:
```ts
  private readonly paths = new WeakMap<MapUnitFeature, string>();

  /** Projects one unit outline. Cached per unit, because outlines never change while the world does. */
  protected computePath(unit: MapUnitFeature): string {
    return this.path(unit) ?? '';
  }

  private pathOf(unit: MapUnitFeature): string {
    let d = this.paths.get(unit);
    if (d === undefined) {
      d = this.computePath(unit);
      this.paths.set(unit, d);
    }
    return d;
  }
```
- in `shapes`, `d: this.path(unit) ?? '',` becomes `d: this.pathOf(unit),`
- add:
```ts
  protected readonly upcomingPoints = computed(() =>
    this.upcoming()
      .map((p) => this.projection(p))
      .filter((p): p is [number, number] => p !== null),
  );

  protected onZoom(t: ZoomTransform): void {
    this.transform.set(t.toString());
    this.scale.set(t.k);
  }
```
- in the constructor, `.on('zoom', (event: { transform: ZoomTransform }) => this.transform.set(event.transform.toString()));` becomes `.on('zoom', (event: { transform: ZoomTransform }) => this.onZoom(event.transform));`
- the marker part of the template becomes (upcoming markers first, so the current crisis is drawn on top):
```html
          @for (point of upcomingPoints(); track $index) {
            <circle class="upcoming-marker" [attr.cx]="point[0]" [attr.cy]="point[1]" [attr.r]="3.5 / scale()"></circle>
          }
          @if (markerPoint(); as point) {
            <circle class="crisis-marker" [attr.cx]="point[0]" [attr.cy]="point[1]" [attr.r]="6 / scale()"></circle>
          }
```

`projects/app/src/app/app.ts`: add
```ts
  protected readonly upcomingPoints = computed(() =>
    this.upcoming()
      .map((e) => e.location?.point)
      .filter((p): p is [number, number] => p !== undefined),
  );
```
and `[upcoming]="upcomingPoints()"` on `<app-world-map>`.

- [ ] **Step 4: Styles: upcoming markers, narrow-screen sheet, wide layout**

Append to `projects/app/src/styles.css`:
```css
.upcoming-marker { fill: var(--paper); stroke: var(--accent); stroke-width: 1.5; vector-effect: non-scaling-stroke; opacity: 0.85; }

/* Wide screens: give the map more room and keep it in view while the side column scrolls */
@media (min-width: 901px) {
  .desk { grid-template-columns: minmax(0, 1fr) clamp(22rem, 30vw, 28rem); align-items: start; }
  .map-area { position: sticky; top: 0.5rem; }
  .map svg { max-height: calc(100vh - 9rem); }
}

/* Narrow screens (spec §7.4): the tile and the result become a sheet sliding up from the bottom;
   full screen stays full screen. The sheet stops above the credit line. */
@media (max-width: 700px) {
  .side { position: fixed; left: 0; right: 0; bottom: 2.4rem; z-index: 5; max-height: 60vh; overflow: auto; }
  .side .event-window:not(.expanded), .side .result-panel { border-radius: 10px 10px 0 0; box-shadow: 0 -4px 16px rgba(43, 42, 38, 0.2); animation: sheet-in 0.25s ease-out; }
  .desk { padding-bottom: 62vh; }
  .top-bar .menu { width: 100%; overflow-x: auto; }
}
@keyframes sheet-in {
  from { transform: translateY(100%); }
  to { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .side .event-window, .side .result-panel { animation: none; }
}
```
(`.side` has no transform, so the expanded event window and the report, which are `position: fixed`, still cover the viewport. The animation runs on the tile itself and stops when the tile expands.)

- [ ] **Step 5: Look at it**

Run the dev server in the background (`source ~/.nvm/nvm.sh && nvm use >/dev/null && npm run app:start`), then save this as `/tmp/geosim-shots.mjs` (outside the repo) and run it with `node /tmp/geosim-shots.mjs` from `projects/app` (it uses the app's Playwright):
```js
import { chromium } from '@playwright/test';
const browser = await chromium.launch();
for (const [name, width, height] of [['wide', 1200, 900], ['narrow', 375, 812]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto('http://localhost:4200/');
  await page.getByRole('button', { name: /^Begin in/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `/tmp/geosim-${name}.png` });
}
await browser.close();
```
Open both screenshots. Check: at 1200×900 the map fills its column without a large empty band below it and the event tile sits beside it; at 375×812 the tile is a sheet at the bottom with the map visible above it, and the credit line is fully visible under the sheet. Fix the CSS if not, and describe what you changed in your report. Stop the dev server afterwards.

- [ ] **Step 6: Run the tests, typecheck, build and the dev e2e**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm test -w @geosim/app && npm run typecheck -w @geosim/app && npm run app:build && npm run app:e2e`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): upcoming-event markers, zoom-stable markers, cached outlines, narrow-screen sheet"
```

---

### Task 12: End-to-end tests: reload, diverged path, export/import, settings, countries, phone

**Files:**
- Modify: `projects/app/e2e/play.spec.ts`

**Interfaces:**
- Consumes: the whole UI from Tasks 4–11 and the seed content (one draft event, "Berlin Blockade", June 1948, options "Organize an airlift" (historical), "Force an armed convoy through", "Negotiate a withdrawal from Berlin"; countries include "United States").

These tests are seed-dependent like the existing one; plan 3 decouples the e2e from seed content (see follow-ups).

- [ ] **Step 1: Add helpers and tests**

In `projects/app/e2e/play.spec.ts`, below `expectCreditUncovered`, add:
```ts
async function begin(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Begin in September 1945' }).click();
  await expect(page.getByRole('heading', { name: 'Berlin Blockade' })).toBeVisible();
}

async function decide(page: Page, option: RegExp): Promise<void> {
  await page.getByRole('button', { name: option }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('What really happened')).toBeVisible();
}

/** Going to the start screen waits for the autosave: the save list refreshes only after a write. */
async function toStartScreen(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Start screen' }).click();
  await expect(page.getByRole('heading', { name: 'Your saves' })).toBeVisible();
}
```
and append these tests:
```ts
test('a save survives a page reload', async ({ page }) => {
  await begin(page);
  await toStartScreen(page);
  await page.reload();
  await page.getByRole('button', { name: 'Resume Phase 1: The postwar settlement' }).click();
  await expect(page.getByRole('heading', { name: 'Berlin Blockade' })).toBeVisible();
  await expect(page.locator('.top-bar .date')).toHaveText('June 1948');

  await decide(page, /Organize an airlift/);
  await toStartScreen(page);
  await page.reload();
  await page.getByRole('button', { name: 'View the report of Phase 1: The postwar settlement' }).click();
  await expect(page.getByText('You followed history exactly.')).toBeVisible();
});

test('a diverged path shows up in the report', async ({ page }) => {
  await begin(page);
  await decide(page, /Force an armed convoy through/);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByText(/Divergence from history: [1-9]\d*%/)).toBeVisible();
  await expect(page.getByText('you chose “Force an armed convoy through”; history chose “Organize an airlift”')).toBeVisible();
});

test('a timeline can be exported, deleted and imported again', async ({ page }) => {
  await begin(page);
  await decide(page, /Organize an airlift/);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export my timeline' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^geosim-phase1-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();

  await page.locator('.report-actions').getByRole('button', { name: 'Start screen' }).click();
  await page.getByRole('button', { name: 'Delete Phase 1: The postwar settlement' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your saves' })).toHaveCount(0);

  await page.getByLabel('Import a timeline file').setInputFiles(file);
  await expect(page.getByText('You followed history exactly.')).toBeVisible();
});

test('a broken import file gets a clear message', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Import a timeline file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
  const dialog = page.getByRole('dialog', { name: 'This file could not be imported' });
  await expect(dialog).toContainText('This file is not a GeoSim timeline');
  await expectCreditUncovered(page);
});

test('settings persist, scale the text and can mark the historical option', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByLabel('Larger').check();
  await dialog.getByLabel('Show which option history took, before I choose').check();
  await expectCreditUncovered(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();

  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20.8px');
  await page.getByRole('button', { name: 'Begin in September 1945' }).click();
  await expect(page.locator('.option', { hasText: 'Organize an airlift' }).locator('.historical')).toBeVisible();
});

test('the country panel opens from the keyboard and from the map', async ({ page }) => {
  await begin(page);
  const countries = page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Countries' });
  await countries.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Countries' }).getByRole('button', { name: 'United States' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'United States' })).toContainText('Bloc');
  await page.keyboard.press('Escape');
  await expect(countries).toBeFocused();

  await expect.poll(() => page.locator('path.unit.has-country').count()).toBeGreaterThan(0);
  await page.locator('path.unit.has-country').first().click({ force: true });
  await expect(page.getByRole('dialog')).toContainText('Bloc');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the event tile is a bottom sheet above the credit line', async ({ page }) => {
    await begin(page);
    const side = page.locator('.side');
    expect(await side.evaluate((e) => getComputedStyle(e).position)).toBe('fixed');
    const box = await side.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(812 - 30);
    await expectCreditUncovered(page);
    await page.getByRole('button', { name: 'Read the full context ⤢', exact: true }).click();
    await expect(page.locator('section.event-window.expanded')).toBeVisible();
    await expectCreditUncovered(page);
  });
});
```

`click({ force: true })` on the map: the first unit with a country may be partly under the crisis marker or the legend; forcing the click at the path's centre is what a player's tap does. If that lands on a different element (Playwright reports which), click the path through `dispatchEvent('click')` instead and say so in your report.

- [ ] **Step 2: Run the e2e**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm run app:e2e`
Expected: all e2e tests PASS. If one fails, read the Playwright error and trace (`projects/app/test-results/`), fix the cause (test or app), and note any app change in your report.

- [ ] **Step 3: Commit**

```bash
git add projects/app/e2e/play.spec.ts
git commit -m "test(e2e): reload, diverged path, export/import, settings, countries and phone layout"
```

---

### Task 13: Hosting on GitHub Pages with a production-bundle smoke test

**Files:**
- Create: `projects/app/e2e-prod/serve.mjs`, `projects/app/e2e-prod/smoke.spec.ts`, `projects/app/playwright.prod.config.ts`
- Modify: `package.json`, `projects/app/package.json`, `.github/workflows/ci.yml`, `.gitignore`, `README.md`

**Interfaces:**
- Produces: `npm run app:build:pages` (production content + `ng build --base-href /GeoSim/`), `npm run app:e2e:prod` (that build, served under `/GeoSim/`, smoke-tested); CI jobs `prod-smoke` (every push/PR) and `deploy` (push to `main`, only when the repo is public).

- [ ] **Step 1: Scripts and ignore rules**

Root `package.json` `scripts`, add after `app:build`:
```json
    "app:build:pages": "npm run build:app:production -w @geosim/content-tools && npm run build:pages -w @geosim/app",
    "app:e2e:prod": "npm run app:build:pages && npm run e2e:prod -w @geosim/app",
```
`projects/app/package.json` `scripts`, add:
```json
    "build:pages": "ng build --base-href /GeoSim/",
    "e2e:prod": "playwright test -c playwright.prod.config.ts",
```
`.gitignore`, under "App build inputs and test output", add `projects/app/test-results-prod/`.

- [ ] **Step 2: The static server and the smoke test**

`projects/app/e2e-prod/serve.mjs`:
```js
// Serves a built app under a base path, the way GitHub Pages serves https://<user>.github.io/GeoSim/.
// Usage: node e2e-prod/serve.mjs <dir> <base path> <port>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const [dirArg, base, portArg] = process.argv.slice(2);
if (!dirArg || !base || !portArg) {
  console.error('Usage: node serve.mjs <dir> <base path> <port>');
  process.exit(1);
}
const root = resolve(dirArg);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (!path.startsWith(base)) {
    res.writeHead(404).end('Not found');
    return;
  }
  let file = resolve(root, `.${sep}${path.slice(base.length)}`);
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  if (path.endsWith('/')) file = join(file, 'index.html');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(Number(portArg), () => console.log(`Serving ${root} at http://localhost:${portArg}${base}`));
```

`projects/app/playwright.prod.config.ts`:
```ts
import { defineConfig, devices } from '@playwright/test';

/** Smoke test of the exact bundle GitHub Pages serves: production content, base href /GeoSim/. */
export default defineConfig({
  testDir: './e2e-prod',
  outputDir: './test-results-prod',
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  use: { baseURL: 'http://localhost:4310/GeoSim/', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e-prod/serve.mjs dist/app/browser /GeoSim/ 4310',
    url: 'http://localhost:4310/GeoSim/',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
```

`projects/app/e2e-prod/smoke.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('the production bundle starts under the Pages base path', async ({ page }) => {
  const errors: string[] = [];
  const failed: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });

  const content = page.waitForResponse((r) => r.url().endsWith('/GeoSim/content/content.json'));
  await page.goto('./');
  expect((await content).ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'GeoSim', level: 1 })).toBeVisible();
  await expect(page.getByText('Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0')).toBeVisible();

  // Production content holds only ai-verified events, so phase 1 may not be playable yet.
  const begin = page.getByRole('button', { name: /^Begin in / });
  await expect(begin).toBeVisible();
  if (await begin.isEnabled()) {
    await begin.click();
    await expect(page.locator('app-event-window h2')).toBeVisible();
    await expect(page.locator('.badge-draft')).toHaveCount(0);
    await expect.poll(() => page.locator('path.unit').count()).toBeGreaterThan(100);
    await page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Start screen' }).click();
  } else {
    await expect(page.getByText('No events are ready for this phase yet. Check back soon.').first()).toBeVisible();
    expect((await page.request.get('map/borders-1945-1949.topo.json')).ok()).toBe(true);
  }

  await page.getByRole('button', { name: 'About our research' }).click();
  await expect(page.getByRole('dialog', { name: 'About' })).toContainText('CShapes 2.0');
  expect((await page.request.get('map/NOTICE.md')).ok()).toBe(true);

  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});
```

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm run app:e2e:prod`
Expected: 1 passed. Then check that `projects/app/dist/app/browser/index.html` contains `<base href="/GeoSim/">`.

- [ ] **Step 3: CI and deploy**

Replace `.github/workflows/ci.yml` with:
```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
      - run: npm run content:check
      - run: npm run content:check:production
      - run: npm run app:build
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run app:e2e
        env:
          CI: 'true'
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-results
          path: |
            projects/app/test-results/
            projects/app/playwright-report/
  # Builds the exact bundle GitHub Pages serves (production content, base href /GeoSim/) and smoke-tests it.
  prod-smoke:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run app:e2e:prod
        env:
          CI: 'true'
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-results-prod
          path: projects/app/test-results-prod/
      - uses: actions/upload-pages-artifact@v5
        if: github.event_name == 'push' && github.ref == 'refs/heads/main'
        with:
          path: projects/app/dist/app/browser
  # Publishes to https://dmujkic.github.io/GeoSim/. Skipped while the repository is private
  # (GitHub Pages for private repositories needs a paid plan).
  deploy:
    needs: [test, e2e, prod-smoke]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main' && !github.event.repository.private
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    concurrency:
      group: pages
      cancel-in-progress: false
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

Check the YAML parses (the `yaml` package is already installed for the content tools):
```bash
source ~/.nvm/nvm.sh && nvm use >/dev/null && node --input-type=module -e "import { parse } from 'yaml'; import { readFileSync } from 'node:fs'; const ci = parse(readFileSync('.github/workflows/ci.yml', 'utf8')); console.log(Object.keys(ci.jobs).join(' '))"
```
Expected: `test e2e prod-smoke deploy`.

- [ ] **Step 4: README**

Replace `README.md` with:
```markdown
# GeoSim

A learning-first geopolitics simulator covering 1945–1991. At each major crisis you make the decision of whoever really faced it: follow real history or choose a historically grounded alternative. Every event explains why it happened, shows what really happened, and each phase ends with a "your world vs. history" report.

**Play:** https://dmujkic.github.io/GeoSim/ (once the repository is public; see "Hosting").

**Status:** v1 is in development. Phase 1 (1945–1949) is playable with draft content in development builds; the public site shows only events that passed the AI fact-check.

## How the content is made

Events are researched and drafted by AI from cited sources, then checked by a separate AI fact-check that opens each source. Only `ai-verified` events reach the public site. Players can report errors from any event (a GitHub issue form).

## Development

Node 24 (`.nvmrc`). Common commands from the repository root:

```bash
npm ci
npm run app:start          # dev server with draft content at http://localhost:4200
npm test                   # unit tests (engine, content tools, map tools, app)
npm run typecheck
npm run content:check      # validate content, including drafts
npm run app:e2e            # Playwright against the dev server
npm run app:e2e:prod       # build for GitHub Pages and smoke-test that bundle
```

Workspaces: `projects/engine` (deterministic simulation), `projects/app` (Angular), `tools/content` (YAML schema, checks, build), `tools/map` (CShapes → TopoJSON). Design: `docs/superpowers/specs/2026-12-20-geosim-design.md`.

## Hosting

CI builds the site with `--base-href /GeoSim/`, smoke-tests it, and deploys it to GitHub Pages on every push to `main` once the repository is public. One-time setup by the owner: make the repository public, then in Settings → Pages set "Source" to "GitHub Actions".

## Credits and licence

Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0. See `projects/app/public/map/NOTICE.md`; the game is free and non-commercial because of this licence. The code has no open-source licence yet (all rights reserved).
```

- [ ] **Step 5: Run everything**

Run: `source ~/.nvm/nvm.sh && nvm use >/dev/null && npm run typecheck && npm test && npm run content:check && npm run app:build && npm run app:e2e && npm run app:e2e:prod`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json projects/app/package.json projects/app/playwright.prod.config.ts projects/app/e2e-prod .github/workflows/ci.yml .gitignore README.md
git commit -m "build: GitHub Pages deploy with a production-bundle smoke test"
```

---

## After the last task (controller)

1. Final whole-branch review on Opus (`superpowers:requesting-code-review`), then one fix pass.
2. Run the full chain from Global Constraints.
3. Update `docs/superpowers/follow-ups.md`: remove the resolved "Plan 2b" items, keep the deferred ones below with their reasons, and add new findings for plan 3.
4. Merge `feat/plan-2b` into `main` with `--ff-only`, push, and check that CI is green (`deploy` shows as skipped while the repo is private).
5. Tell the user the two one-time steps: make the repository public, then Settings → Pages → Source: "GitHub Actions"; the next push to `main` (or re-running the latest CI run) deploys.

## Review follow-ups: where each "Plan 2b" item went

| Follow-up (docs/superpowers/follow-ups.md) | Where |
|---|---|
| Production-bundle smoke test | Task 13 |
| Public "Report an error" destination | Decisions; Task 10 (issue form); public repo (user) |
| `base-href` for the host | Task 13 |
| `restore(save)` with the §10 flow | Tasks 1, 4, 6 |
| `startPhase(id, { mode, from })` | Task 4 (`startPhase(id, mode)`; "from" is the finished current world or `continueFrom(saveId)`) |
| Readonly `choices` from the log, one autosave hook after `choose()` | Task 4 |
| Baseline of a continued phase starts from history | Task 4 (test) |
| Phase number and start date from content; no hard-coded `startPhase(1)` | Tasks 4, 6 |
| Shared dialog primitive (focus return, `inert`) | Task 5 |
| Keyboard / screen-reader route to the country panel | Task 9 (country list) |
| Heading levels in result panel and phase report; empty verdict `<th>` | Tasks 7, 10 |
| Tension as text; drop `aria-valuenow` | Task 5 |
| Narrow-screen bottom sheet | Task 11 |
| Smaller markers for upcoming events | Task 11 |
| Counter-scale the crisis marker | Task 11 |
| Memoise unit paths | Task 11 |
| Layout pass at about 1200×900 | Task 11 |
| Malformed topology shows the banner | Task 11 |
| "Save survives a reload" e2e; diverged-path e2e | Task 12 |
| No-divergence report test; report-URL encoding edge case; phase-end divergence test; diverged `baselineAt` log assertion | Tasks 7, 10, 4, 1 |
| Remove `@angular/forms` and `@angular/router`; blank line in `app.config.ts` | Task 2 |
| **Deferred:** small map in the full-screen event view (§7.4) | Plan 3 or later: the full view already names the location, the main map behind it shows the marker as soon as the view shrinks, and a second D3 map needs per-instance pattern ids and its own zoom handling; worth doing once real events show whether players miss it. |
