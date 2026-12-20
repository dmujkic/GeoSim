# GeoSim Plan 2a: First Playable (Angular app and map) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable browser version of phase 1: a historical world map, an event tile that expands to full screen, the choice → result → real-history loop, and an end-of-phase report, playable with the seed content.

**Architecture:** An Angular 22 app in `projects/app` (npm workspace) consumes the engine's TypeScript source through a tsconfig path, so the engine stays a plain library. A new `tools/map` workspace turns CShapes 2.0 border data into a small TopoJSON file committed under `projects/app/public/map/`. The content CLI gains `--out=` so builds write `content.json` straight into the app's `public/content/` (gitignored). A `GameService` (signals) drives the game loop; components are standalone and use signal inputs and outputs.

**Tech Stack:** Angular 22.3 (standalone, zoneless, signals, Vitest + jsdom via `@angular/build:unit-test`), d3-geo 3.1.2, d3-zoom 3.0.1, d3-selection 3.0.1, topojson-client 3.1.0, mapshaper 0.8.24, Playwright 1.66.1, Node 24, TypeScript 6.0.3.

**Spec:** `docs/superpowers/specs/2026-12-20-geosim-design.md` (§4, §7, §10, §11). **Follows:** Plan 1 (engine and content tools, merged).

**Not in this plan (plan 2b):** saves (IndexedDB, export/import, continue to the next phase), encyclopedia, country panel, settings (text size, historical marker), About page, retrying failed saves, hosting.

## Global Constraints

- Node `>=24`; every shell command that uses node/npm/npx starts with `source ~/.nvm/nvm.sh && nvm use >/dev/null && `.
- TypeScript `6.0.3`. Angular `^22.3.0` (CLI `22.3.2`). Vitest `5.1.2`.
- The engine (`projects/engine/src`) stays free of Angular, DOM and Node APIs, with no randomness. The app imports it only as `@geosim/engine`.
- Map data: CShapes 2.0, licensed **CC BY-NC-SA 4.0**. The app must show the credit line `Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0`, and the derived map file ships with `NOTICE.md`. The raw 26 MB download lives in `.cache/` (gitignored) and is never committed.
- Visual style: **classic atlas**: paper background `#f4efe3`, ink `#2b2a26`, serif type (Georgia stack), muted bloc colours. Bloc colours are always paired with a pattern or legend label (West = solid, East = hatched, Non-aligned = dotted).
- The historical option is **not** marked before choosing (the `showHistorical` input defaults to `false`).
- Every choice needs a confirmation step before it is locked in.
- Generated files that must not be committed: `projects/app/public/content/`, `.cache/`, Playwright output.
- Commit messages end with your harness's Co-Authored-By attribution line.

---

## File Structure

```
package.json                                  workspaces + app/map scripts
tsconfig.base.json                            + noImplicitReturns/Override, noFallthroughCasesInSwitch
.gitignore                                    + .cache/, app content, Playwright output
.github/workflows/ci.yml                      + app build, e2e job

projects/engine/
├─ tsconfig.src.json                          src under the app's stricter settings
└─ src/types.ts, src/save.ts                  MapUnit type; index-signature-safe access

tools/content/src/{schema,loader,validate,run}.ts   map-units.yaml, --out=
content/map-units.yaml                        CShapes unit → game country

tools/map/                                    @geosim/map-tools
├─ src/cshapes.ts                             pure: dates → months, unit selection
├─ src/fetch-cshapes.ts                       downloads raw data to .cache/
├─ src/build-map.ts                           filter + simplify → TopoJSON
├─ src/mapshaper.d.ts
└─ test/cshapes.test.ts

projects/app/                                 @geosim/app (Angular)
├─ public/map/borders-1945-1949.topo.json     generated, committed
├─ public/map/NOTICE.md
├─ playwright.config.ts, e2e/play.spec.ts
└─ src/
   ├─ styles.css                              atlas design tokens + all component styles
   ├─ app/app.ts (+ app.spec.ts)              composition, loading, error states
   ├─ app/config.ts                           URLs
   ├─ app/shared/format.ts                    dates and deltas
   ├─ app/content/content-loader.ts           fetch content.json
   ├─ app/game/game.service.ts                game loop (signals)
   ├─ app/game/value-changes.ts               before/after differences
   ├─ app/game/upcoming.ts                    "Coming up" list
   ├─ app/map/map-data.ts                     TopoJSON → features; unit/date/country helpers
   ├─ app/map/world-map.ts                    D3 map component
   ├─ app/event/event-window.ts               tile ↔ full screen, options, confirmation
   ├─ app/event/result-panel.ts               outcome + real history
   ├─ app/report/phase-report.ts              end-of-phase report
   ├─ app/shell/top-bar.ts, start-screen.ts
   └─ testing/test-content.ts                 small ContentBundle for unit tests
```

---

### Task 1: Engine ready for the app (stricter settings, MapUnit type)

**Files:**
- Modify: `tsconfig.base.json`, `projects/engine/package.json`, `projects/engine/src/save.ts`, `projects/engine/src/types.ts`
- Create: `projects/engine/tsconfig.src.json`

**Interfaces:**
- Produces: `interface MapUnit { gwcode: number; country: string; from?: YearMonth; to?: YearMonth }`; `ContentBundle.mapUnits?: MapUnit[]`.

Why: the Angular app compiles the engine's source under its own settings, which include `noPropertyAccessFromIndexSignature`. Under it, `save.ts` fails with TS4111. A second engine tsconfig keeps the engine source compatible without forcing the setting onto tests.

- [ ] **Step 1: Add the strict source config (this is the failing "test")**

`projects/engine/tsconfig.src.json`:
```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "noPropertyAccessFromIndexSignature": true },
  "include": ["src"]
}
```

In `projects/engine/package.json` change the `typecheck` script to:
```json
"typecheck": "tsc -p tsconfig.json && tsc -p tsconfig.src.json"
```

In `tsconfig.base.json` add to `compilerOptions`:
```json
"noImplicitReturns": true,
"noImplicitOverride": true,
"noFallthroughCasesInSwitch": true
```

- [ ] **Step 2: Run the typecheck to see it fail**

Run: `npm run typecheck`
Expected: FAIL with TS4111 errors in `projects/engine/src/save.ts` (lines in `parseSave`: `input.format`, `input.phase`, `input.startMode`, `input.previousSaveId`, `input.choices`, `c.eventId`, `c.optionId`). No other file fails.

- [ ] **Step 3: Use bracket access in `parseSave`**

In `projects/engine/src/save.ts`, inside `parseSave`, replace every property access on the `input` record and on `c` with bracket access. The changed lines become:
```ts
  const format = input['format'] === undefined ? SAVE_FORMAT : input['format'];
```
```ts
  const phase = input['phase'];
```
```ts
  const startMode = input['startMode'];
```
```ts
  const previousSaveId = input['previousSaveId'];
```
```ts
  if (!Array.isArray(input['choices'])) throw new SaveFormatError('"choices" must be a list');
  const choices = input['choices'].map((c, i) => {
    if (!isObject(c) || typeof c['eventId'] !== 'string' || typeof c['optionId'] !== 'string') throw new SaveFormatError(`Choice ${i + 1} is invalid`);
    return { eventId: c['eventId'], optionId: c['optionId'] };
  });
```
Nothing else in the file changes.

- [ ] **Step 4: Add the MapUnit type**

In `projects/engine/src/types.ts`, add above `export interface ContentBundle`:
```ts
/** Links a CShapes map unit (Gleditsch–Ward code) to a game country, optionally for part of the time. */
export interface MapUnit {
  gwcode: number;
  country: string;
  from?: YearMonth;
  to?: YearMonth;
}
```
and add this field at the end of `ContentBundle`:
```ts
  mapUnits?: MapUnit[];
```

- [ ] **Step 5: Verify**

Run: `npm run typecheck && npm test`
Expected: typecheck clean; engine 106 and content-tools 32 tests pass, golden snapshots unchanged.

- [ ] **Step 6: Commit**

```bash
git add tsconfig.base.json projects/engine
git commit -m "feat(engine): stricter source settings for the app and a MapUnit type"
```

---

### Task 2: Content tools: map units and `--out=`

**Files:**
- Modify: `tools/content/src/schema.ts`, `tools/content/src/loader.ts`, `tools/content/src/validate.ts`, `tools/content/src/run.ts`, `tools/content/package.json`
- Modify: `tools/content/test/loader.test.ts`, `tools/content/test/validate.test.ts`, `tools/content/test/run.test.ts`
- Create: `content/map-units.yaml`

**Interfaces:**
- Consumes: `MapUnit` (Task 1).
- Produces: `mapUnitsFileSchema`; `loadContent` fills `bundle.mapUnits` from an optional `map-units.yaml` (else `[]`); validator rules for map units; `runCli` accepts `--out=<file>` (resolved against `CliOptions.cwd ?? process.cwd()`); new usage line `Usage: content <check|build> [--production] [--out=<file>]`; package scripts `build:app` and `build:app:production`.

Validator rules (errors):
- `Map unit <gwcode>: unknown country "<id>"`
- `Map unit <gwcode>: from <from> is after to <to>`
- `Map unit <gwcode> has overlapping entries` (two entries for the same gwcode whose month ranges overlap; a missing `from` means "always before", a missing `to` means "always after")

- [ ] **Step 1: Write the failing tests**

Append to `tools/content/test/loader.test.ts` inside `describe('loadContent', …)`:
```ts
  it('loads optional map units', async () => {
    const { bundle, issues } = await loadContent(
      await writeContent({ ...VALID_FILES, 'map-units.yaml': 'units:\n  - { gwcode: 2, country: USA }\n  - { gwcode: 750, country: USA, to: 1947-08 }\n' }),
    );
    expect(issues).toEqual([]);
    expect(bundle?.mapUnits).toEqual([{ gwcode: 2, country: 'USA' }, { gwcode: 750, country: 'USA', to: '1947-08' }]);
  });

  it('defaults map units to an empty list', async () => {
    const { bundle } = await loadContent(await writeContent(VALID_FILES));
    expect(bundle?.mapUnits).toEqual([]);
  });
```

Append to `tools/content/test/validate.test.ts` inside `describe('validateContent', …)`:
```ts
  it('checks map units', () => {
    const b = edit((b) => {
      b.mapUnits = [
        { gwcode: 2, country: 'USA' },
        { gwcode: 220, country: 'FRA' },
        { gwcode: 750, country: 'USA', from: '1947-09', to: '1947-08' },
        { gwcode: 365, country: 'SUN', to: '1946-01' },
        { gwcode: 365, country: 'SUN', from: '1945-12' },
      ];
    });
    expect(errors(b)).toEqual(
      expect.arrayContaining([
        'Map unit 220: unknown country "FRA"',
        'Map unit 750: from 1947-09 is after to 1947-08',
        'Map unit 365 has overlapping entries',
      ]),
    );
  });

  it('accepts non-overlapping map unit periods', () => {
    const b = edit((b) => {
      b.mapUnits = [
        { gwcode: 365, country: 'SUN', to: '1945-12' },
        { gwcode: 365, country: 'USA', from: '1946-01' },
      ];
    });
    expect(validateContent(b)).toEqual([]);
  });
```

In `tools/content/test/run.test.ts`, replace the usage test with:
```ts
  it('prints usage for unknown commands', async () => {
    const opts = await setup();
    expect(await runCli(['deploy'], opts)).toBe(2);
    expect(opts.lines).toEqual(['Usage: content <check|build> [--production] [--out=<file>]']);
  });
```
In the same file, update every other place that asserts the old usage text `Usage: content <check|build> [--production]` to the new one. Then add inside `describe('runCli', …)`:
```ts
  it('writes to --out=, resolved against cwd', async () => {
    const opts = await setup();
    expect(await runCli(['build', '--out=custom/out.json'], { ...opts, cwd: opts.contentDir })).toBe(0);
    expect(JSON.parse(await readFile(join(opts.contentDir, 'custom', 'out.json'), 'utf8')).version).toBe('0.0.1-test');
  });

  it('rejects an empty --out=', async () => {
    const opts = await setup();
    expect(await runCli(['build', '--out='], opts)).toBe(2);
  });
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npm test -w @geosim/content-tools`
Expected: FAIL. The new loader, validator and run tests fail (no `mapUnits`, unknown flag `--out=`, old usage text).

- [ ] **Step 3: Implement**

In `tools/content/src/schema.ts`, change the engine import to include `MapUnit`:
```ts
import type { Condition, EventDef, PhaseDef, CodexEntry, MapUnit } from '@geosim/engine';
```
and add after `codexEntrySchema`:
```ts
export const mapUnitsFileSchema = z.strictObject({
  units: z.array(z.strictObject({ gwcode: z.number().int().positive(), country: code, from: ym.optional(), to: ym.optional() })),
});
```
and next to the other compile-time checks:
```ts
export const _mapUnitMatches = (u: z.infer<typeof mapUnitsFileSchema>['units'][number]): MapUnit => u;
```

In `tools/content/src/loader.ts`, add `mapUnitsFileSchema` to the schema import and `type MapUnit` to the engine import. Before the final `if (issues.length > 0 …)`, add:
```ts
  let mapUnits: MapUnit[] = [];
  if ((await listYaml(dir)).includes('map-units.yaml')) {
    mapUnits = (await read('map-units.yaml', mapUnitsFileSchema))?.units ?? [];
  }
```
and add `mapUnits` to the returned bundle object:
```ts
    bundle: { version: manifest.version, phases, events, flags: flags.flags, countries: countries.countries, codex, mapUnits },
```

In `tools/content/src/validate.ts`, directly before the line `if (issues.some((i) => i.level === 'error')) return issues;`, add:
```ts
  const units = b.mapUnits ?? [];
  const lo = (u: { from?: string }) => u.from ?? '0000-01';
  const hi = (u: { to?: string }) => u.to ?? '9999-12';
  units.forEach((u, i) => {
    if (!countryIds.has(u.country)) error(`Map unit ${u.gwcode}: unknown country "${u.country}"`);
    if (u.from && u.to && compareYM(u.from, u.to) > 0) error(`Map unit ${u.gwcode}: from ${u.from} is after to ${u.to}`);
    const overlaps = units.some(
      (o, j) => j > i && o.gwcode === u.gwcode && compareYM(lo(u), hi(o)) <= 0 && compareYM(lo(o), hi(u)) <= 0,
    );
    if (overlaps) error(`Map unit ${u.gwcode} has overlapping entries`);
  });
```
(`countryIds`, `compareYM` and `error` already exist in that file. `compareYM` accepts `'0000-01'` and `'9999-12'`.)

Replace `tools/content/src/run.ts` with:
```ts
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { ContentBundle } from '@geosim/engine';
import type { Issue } from './issues';
import { loadContent } from './loader';
import { validateContent } from './validate';

export interface CliOptions {
  contentDir: string;
  outFile: string;
  /** Directory that a relative --out= path is resolved against. Defaults to process.cwd(). */
  cwd?: string;
  log?: (line: string) => void;
}

const USAGE = 'Usage: content <check|build> [--production] [--out=<file>]';

export function filterForProduction(b: ContentBundle): ContentBundle {
  return { ...b, events: b.events.filter((e) => e.review.status === 'ai-verified') };
}

export function formatIssue(i: Issue): string {
  const where = [i.file, i.eventId].filter(Boolean).join(' ');
  return `${i.level.toUpperCase()}${where ? ` [${where}]` : ''}: ${i.message}`;
}

export async function runCli(argv: string[], opts: CliOptions): Promise<number> {
  const log = opts.log ?? console.log;
  const [command, ...flags] = argv;
  const outFlag = flags.find((f) => f.startsWith('--out='));
  const unknown = flags.filter((f) => f !== '--production' && !f.startsWith('--out='));
  if ((command !== 'check' && command !== 'build') || unknown.length > 0 || outFlag === '--out=') {
    log(USAGE);
    return 2;
  }
  const outFile = outFlag ? resolve(opts.cwd ?? process.cwd(), outFlag.slice('--out='.length)) : opts.outFile;

  const { bundle, issues } = await loadContent(opts.contentDir);
  const content = bundle && flags.includes('--production') ? filterForProduction(bundle) : bundle;
  const all: Issue[] = [...issues, ...(content ? validateContent(content) : [])];

  for (const issue of all) log(formatIssue(issue));
  const errorCount = all.filter((i) => i.level === 'error').length;
  log(`${errorCount} error(s), ${all.length - errorCount} warning(s)`);
  if (errorCount > 0 || !content) return 1;

  if (command === 'build') {
    await mkdir(dirname(outFile), { recursive: true });
    await writeFile(outFile, JSON.stringify(content));
    log(`Wrote ${content.events.length} events (content ${content.version}) to ${outFile}`);
  }
  return 0;
}
```

In `tools/content/package.json` add these scripts:
```json
"build:app": "tsx src/cli.ts build --out=../../projects/app/public/content/content.json",
"build:app:production": "tsx src/cli.ts build --production --out=../../projects/app/public/content/content.json"
```

Create `content/map-units.yaml`:
```yaml
# Which game country each CShapes map unit belongs to, by Gleditsch–Ward code (gwcode).
# Colonies map to the country that ruled them. `from`/`to` limit an entry to part of the time.
# Plan 3 completes this list for phase 1.
units:
  - { gwcode: 2, country: USA }    # United States of America
  - { gwcode: 3, country: USA }    # Alaska
  - { gwcode: 4, country: USA }    # Hawaii
  - { gwcode: 365, country: SUN }  # Russia (Soviet Union)
  - { gwcode: 200, country: GBR }  # United Kingdom
  - { gwcode: 220, country: FRA }  # France
  - { gwcode: 260, country: DEU }  # German Federal Republic (western zones before 1949)
  - { gwcode: 265, country: DEU }  # German Democratic Republic (Soviet zone before 1949)
  - { gwcode: 615, country: FRA }  # Algeria
  - { gwcode: 616, country: FRA }  # Tunisia
  - { gwcode: 600, country: FRA }  # Morocco (French protectorate)
  - { gwcode: 501, country: GBR }  # Kenya
  - { gwcode: 475, country: GBR }  # Nigeria
  - { gwcode: 750, country: GBR, to: 1947-08 }  # British India, until independence
```

- [ ] **Step 4: Run the tests and checks**

Run: `npm test -w @geosim/content-tools && npm run typecheck && npm run content:check`
Expected: all pass; content check `0 error(s), 0 warning(s)`.

- [ ] **Step 5: Commit**

```bash
git add tools/content content/map-units.yaml
git commit -m "feat(content): map units and --out= for app builds"
```

---

### Task 3: Map tools and the phase 1 border file

**Files:**
- Modify: `package.json` (workspace + scripts), `.gitignore`
- Create: `tools/map/package.json`, `tools/map/tsconfig.json`, `tools/map/src/cshapes.ts`, `tools/map/src/fetch-cshapes.ts`, `tools/map/src/build-map.ts`, `tools/map/src/mapshaper.d.ts`, `tools/map/test/cshapes.test.ts`
- Create (generated, committed): `projects/app/public/map/borders-1945-1949.topo.json`
- Create: `projects/app/public/map/NOTICE.md`

**Interfaces:**
- Produces: `interface CShapesProperties`, `interface UnitProperties { gwcode: number; name: string; from: YearMonth; to: YearMonth }`, `firstMonth(year, month, day): YearMonth`, `lastMonth(year, month): YearMonth`, `toUnit(p: CShapesProperties): UnitProperties | null`, `selectUnits(features, from, to)`; the TopoJSON file with one object named `borders` whose geometries carry `UnitProperties`.

Month rule: a unit is shown in month M when it exists on the 1st of M. So a unit starting 15 Aug 1947 first shows in September 1947, and a unit ending 14 Aug 1947 last shows in August 1947. This avoids two shapes for the same place in one month. Units that never exist on a 1st are dropped.

The raw data facts this task relies on (checked against the real file): `CShapes-2.0.geojson` is a FeatureCollection of 710 MultiPolygon features with properties `cntry_name`, `gwcode`, `gwsyear`, `gwsmonth`, `gwsday`, `gweyear`, `gwemonth`, `gweday` (and others not needed). 211 features overlap Sept 1945–Dec 1949. Simplified at 5% this is about 200 KB of TopoJSON.

- [ ] **Step 1: Create the package**

Root `package.json`: add `"tools/map"` to `workspaces` (after `"tools/content"`) and add scripts:
```json
"map:fetch": "npm run fetch -w @geosim/map-tools",
"map:build": "npm run build -w @geosim/map-tools"
```

`.gitignore`: add
```
# Raw downloads (map data)
.cache/
```

`tools/map/package.json`:
```json
{
  "name": "@geosim/map-tools",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json",
    "fetch": "tsx src/fetch-cshapes.ts",
    "build": "tsx src/build-map.ts"
  },
  "dependencies": {
    "@geosim/engine": "*",
    "mapshaper": "0.8.24"
  },
  "devDependencies": {
    "@types/geojson": "7946.0.16",
    "@types/node": "^24",
    "tsx": "4.23.16"
  }
}
```

`tools/map/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "types": ["node"] },
  "include": ["src", "test"]
}
```

`tools/map/src/mapshaper.d.ts`:
```ts
declare module 'mapshaper' {
  const mapshaper: { runCommands(commands: string): Promise<void> };
  export default mapshaper;
}
```

Run: `npm install`
Expected: installs mapshaper and links the workspace; no errors.

- [ ] **Step 2: Write the failing test**

`tools/map/test/cshapes.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import type { Feature, MultiPolygon } from 'geojson';
import { firstMonth, lastMonth, toUnit, selectUnits, type CShapesProperties } from '../src/cshapes';

function props(name: string, gwcode: number, start: [number, number, number], end: [number, number, number]): CShapesProperties {
  return { cntry_name: name, gwcode, gwsyear: start[0], gwsmonth: start[1], gwsday: start[2], gweyear: end[0], gwemonth: end[1], gweday: end[2] };
}

const geometry: MultiPolygon = { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]] };
const feature = (p: CShapesProperties): Feature<MultiPolygon, CShapesProperties> => ({ type: 'Feature', geometry, properties: p });

describe('month rule', () => {
  it('starts in the month a unit exists on the 1st', () => {
    expect(firstMonth(1947, 8, 1)).toBe('1947-08');
    expect(firstMonth(1947, 8, 15)).toBe('1947-09');
    expect(firstMonth(1947, 12, 2)).toBe('1948-01');
  });
  it('ends in its last month', () => {
    expect(lastMonth(1947, 8)).toBe('1947-08');
  });
});

describe('toUnit', () => {
  it('converts dates to months and keeps code and name', () => {
    expect(toUnit(props('India', 750, [1947, 8, 15], [1949, 1, 4]))).toEqual({ gwcode: 750, name: 'India', from: '1947-09', to: '1949-01' });
  });
  it('drops units that never exist on the 1st of a month', () => {
    expect(toUnit(props('Brief', 1, [1946, 3, 5], [1946, 3, 20]))).toBeNull();
  });
});

describe('selectUnits', () => {
  it('keeps units overlapping the range, sorted by code then start', () => {
    const units = selectUnits(
      [
        feature(props('Later', 9, [1950, 1, 1], [1960, 1, 1])),
        feature(props('India', 750, [1947, 8, 15], [1949, 1, 4])),
        feature(props('British India', 750, [1937, 4, 1], [1947, 8, 14])),
        feature(props('Earlier', 8, [1930, 1, 1], [1945, 8, 31])),
        feature(props('USA', 2, [1886, 1, 1], [1959, 1, 2])),
      ],
      '1945-09',
      '1949-12',
    );
    expect(units.map((u) => `${u.properties.gwcode} ${u.properties.name} ${u.properties.from}..${u.properties.to}`)).toEqual([
      '2 USA 1886-01..1959-01',
      '750 British India 1937-04..1947-08',
      '750 India 1947-09..1949-01',
    ]);
    expect(units[0]?.geometry).toBe(geometry);
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `npm test -w @geosim/map-tools`
Expected: FAIL, cannot resolve `../src/cshapes`.

- [ ] **Step 4: Implement the pure module**

`tools/map/src/cshapes.ts`:
```ts
import type { Feature, Geometry } from 'geojson';
import { compareYM, fromIndex, toIndex, type YearMonth } from '@geosim/engine';

/** The CShapes 2.0 properties this tool uses. */
export interface CShapesProperties {
  cntry_name: string;
  gwcode: number;
  gwsyear: number;
  gwsmonth: number;
  gwsday: number;
  gweyear: number;
  gwemonth: number;
  gweday: number;
}

export interface UnitProperties {
  gwcode: number;
  name: string;
  from: YearMonth;
  to: YearMonth;
}

const ym = (year: number, month: number): YearMonth => `${year}-${String(month).padStart(2, '0')}`;

/** First month in which the unit exists on the 1st of the month. */
export function firstMonth(year: number, month: number, day: number): YearMonth {
  const i = toIndex(ym(year, month));
  return fromIndex(day === 1 ? i : i + 1);
}

/** Last month in which the unit exists on the 1st of the month (an end date is always on or after the 1st). */
export function lastMonth(year: number, month: number): YearMonth {
  return ym(year, month);
}

export function toUnit(p: CShapesProperties): UnitProperties | null {
  const from = firstMonth(p.gwsyear, p.gwsmonth, p.gwsday);
  const to = lastMonth(p.gweyear, p.gwemonth);
  return compareYM(from, to) <= 0 ? { gwcode: p.gwcode, name: p.cntry_name, from, to } : null;
}

export function selectUnits<G extends Geometry>(
  features: Feature<G, CShapesProperties>[],
  from: YearMonth,
  to: YearMonth,
): Feature<G, UnitProperties>[] {
  const out: Feature<G, UnitProperties>[] = [];
  for (const f of features) {
    const unit = toUnit(f.properties);
    if (unit && compareYM(unit.from, to) <= 0 && compareYM(from, unit.to) <= 0) {
      out.push({ type: 'Feature', geometry: f.geometry, properties: unit });
    }
  }
  return out.sort((a, b) => a.properties.gwcode - b.properties.gwcode || compareYM(a.properties.from, b.properties.from));
}
```

- [ ] **Step 5: Run the tests**

Run: `npm test -w @geosim/map-tools && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Write the fetch and build scripts**

`tools/map/src/fetch-cshapes.ts`:
```ts
import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson';
const root = fileURLToPath(new URL('../../../', import.meta.url));
export const RAW_FILE = join(root, '.cache', 'cshapes', 'CShapes-2.0.geojson');

const exists = await access(RAW_FILE).then(
  () => true,
  () => false,
);
if (exists) {
  console.log(`Already downloaded: ${RAW_FILE}`);
} else {
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`);
  await mkdir(dirname(RAW_FILE), { recursive: true });
  await writeFile(RAW_FILE, Buffer.from(await res.arrayBuffer()));
  console.log(`Downloaded ${SOURCE} to ${RAW_FILE}`);
}
```

`tools/map/src/build-map.ts`:
```ts
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FeatureCollection, MultiPolygon } from 'geojson';
import mapshaper from 'mapshaper';
import { selectUnits, type CShapesProperties } from './cshapes';

const FROM = '1945-09';
const TO = '1949-12';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const RAW_FILE = join(root, '.cache', 'cshapes', 'CShapes-2.0.geojson');
const OUT_FILE = join(root, 'projects', 'app', 'public', 'map', 'borders-1945-1949.topo.json');

const raw = JSON.parse(await readFile(RAW_FILE, 'utf8')) as FeatureCollection<MultiPolygon, CShapesProperties>;
const units = selectUnits(raw.features, FROM, TO);

const dir = await mkdtemp(join(tmpdir(), 'geosim-map-'));
try {
  // The input file name becomes the TopoJSON object name: "borders".
  const input = join(dir, 'borders.geojson');
  await writeFile(input, JSON.stringify({ type: 'FeatureCollection', features: units }));
  await mkdir(dirname(OUT_FILE), { recursive: true });
  await mapshaper.runCommands(`-i "${input}" -simplify 5% keep-shapes -o format=topojson quantization=100000 "${OUT_FILE}"`);
} finally {
  await rm(dir, { recursive: true, force: true });
}
console.log(`Wrote ${units.length} map units (${FROM}..${TO}) to ${OUT_FILE}`);
```

- [ ] **Step 7: Download the data and build the map file**

This downloads `CShapes-2.0.geojson` (26 MB) from ETH Zürich's official CShapes page into `.cache/` (gitignored).

Run: `npm run map:fetch && npm run map:build`
Expected: `Downloaded …` then `Wrote 211 map units (1945-09..1949-12) to …/projects/app/public/map/borders-1945-1949.topo.json`.

Check the output:
Run: `node -e "const t=require('./projects/app/public/map/borders-1945-1949.topo.json');const g=t.objects.borders.geometries;console.log(Object.keys(t.objects), g.length, JSON.stringify(g.find(x=>x.properties.gwcode===750).properties))" && ls -l projects/app/public/map/`
Expected: `[ 'borders' ] 211` (the count may differ slightly if a unit is dropped by the month rule; report the real number), a property object with `gwcode`, `name`, `from`, `to` only, and a file of roughly 150–250 KB. If the object is not named `borders` or the file is far outside that size, stop and report.

- [ ] **Step 8: Add the licence notice**

`projects/app/public/map/NOTICE.md`:
```markdown
# Map data notice

The country borders in `borders-1945-1949.topo.json` are derived from **CShapes 2.0** by the International Conflict Research group at ETH Zürich:

Schvitz, Guy, Seraina Rüegger, Luc Girardin, Lars-Erik Cederman, Nils Weidmann, and Kristian Skrede Gleditsch. 2022. "Mapping The International System, 1886-2017: The CShapes 2.0 Dataset." *Journal of Conflict Resolution* 66(1): 144–61. https://icr.ethz.ch/data/cshapes/

**Licence:** Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0), https://creativecommons.org/licenses/by-nc-sa/4.0/

**Changes made:** kept only units that exist between September 1945 and December 1949; reduced start and end dates to months; kept only the code, name and dates; simplified the shapes (mapshaper, 5%) and converted them to TopoJSON. This derived file is shared under the same licence.
```

- [ ] **Step 9: Verify and commit**

Run: `npm run typecheck && npm test`
Expected: all pass.

```bash
git add package.json package-lock.json .gitignore tools/map projects/app/public/map
git commit -m "feat(map): CShapes map tools and the 1945-1949 border file"
```
(`projects/app/public/map` is the only part of `projects/app` that exists yet; Task 4 creates the app around it.)

---

### Task 4: Angular app scaffold, design tokens and formatting helpers

**Files:**
- Create: `projects/app/**` via `ng new` (then edited as below)
- Create: `projects/app/src/app/shared/format.ts`, `projects/app/src/app/shared/format.spec.ts`, `projects/app/src/app/config.ts`
- Modify: root `package.json`, `.gitignore`, `.github/workflows/ci.yml`

**Interfaces:**
- Produces: `formatYearMonth(ym: string): string` (e.g. `'June 1948'`); `formatDelta(n: number): string` (`'+5'`, `'-3'`, `'0'`); `REPORT_ISSUE_URL`, `CONTENT_URL = 'content/content.json'`, `MAP_URL = 'map/borders-1945-1949.topo.json'`; the app can import `@geosim/engine`; root scripts `app:content`, `app:start`, `app:build`.

- [ ] **Step 1: Generate the app**

`projects/app/public/map/` already exists from Task 3, so generate into a temporary folder and move the files in:
```bash
source ~/.nvm/nvm.sh && nvm use >/dev/null && npx -y @angular/cli@22.3.2 new app --directory .tmp-app --defaults --skip-git --skip-install --style=css --ssr=false --routing=false
```
Then move everything from `.tmp-app/` into `projects/app/` (merging `public/`, keeping the existing `public/map/`), and delete `.tmp-app/`. Delete `projects/app/README.md`, `projects/app/src/app/app.html` and `projects/app/src/app/app.css`.

- [ ] **Step 2: Wire it into the workspace**

Edit `projects/app/package.json`:
- set `"name": "@geosim/app"` and remove the `packageManager` field;
- in `devDependencies`, set `"typescript": "6.0.3"` and `"vitest": "5.1.2"`;
- add to `dependencies`: `"@geosim/engine": "*"`, `"d3-geo": "3.1.2"`, `"d3-selection": "3.0.1"`, `"d3-zoom": "3.0.1"`, `"topojson-client": "3.1.0"`;
- add to `devDependencies`: `"@types/d3-geo": "3.1.1"`, `"@types/d3-selection": "3.0.14"`, `"@types/d3-zoom": "3.0.9"`, `"@types/geojson": "7946.0.16"`, `"@types/topojson-client": "3.1.5"`, `"@types/topojson-specification": "1.0.5"`;
- set the scripts to:
```json
"scripts": {
  "ng": "ng",
  "start": "ng serve",
  "build": "ng build",
  "test": "ng test --watch=false",
  "typecheck": "tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.spec.json --noEmit"
}
```

In `projects/app/tsconfig.json`, add to `compilerOptions`:
```json
"paths": { "@geosim/engine": ["../engine/src/index.ts"] }
```

Root `package.json`: add `"projects/app"` to `workspaces` and add scripts:
```json
"app:content": "npm run build:app -w @geosim/content-tools",
"app:start": "npm run app:content && npm run start -w @geosim/app",
"app:build": "npm run build:app:production -w @geosim/content-tools && npm run build -w @geosim/app"
```

`.gitignore`: add
```
# App build inputs and test output
projects/app/public/content/
projects/app/test-results/
projects/app/playwright-report/
```

Run: `npm install`
Expected: no errors (an `install-scripts` warning from npm is fine).

- [ ] **Step 3: Write the failing test**

`projects/app/src/app/shared/format.spec.ts`:
```ts
import { formatDelta, formatYearMonth } from './format';

describe('formatYearMonth', () => {
  it('formats a year-month for players', () => {
    expect(formatYearMonth('1948-06')).toBe('June 1948');
    expect(formatYearMonth('1945-09')).toBe('September 1945');
  });
});

describe('formatDelta', () => {
  it('always shows the sign of a change', () => {
    expect(formatDelta(5)).toBe('+5');
    expect(formatDelta(-3)).toBe('-3');
    expect(formatDelta(0)).toBe('0');
  });
});
```

Replace `projects/app/src/app/app.spec.ts` with a placeholder that Task 9 replaces:
```ts
import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  it('creates the app', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });
});
```

Replace `projects/app/src/app/app.ts` with a placeholder that proves the engine import works (Task 9 replaces it):
```ts
import { Component } from '@angular/core';
import { formatYearMonth } from './shared/format';
import { compareIds } from '@geosim/engine';

@Component({
  selector: 'app-root',
  template: `<p>GeoSim {{ start }} {{ order }}</p>`,
})
export class App {
  protected readonly start = formatYearMonth('1945-09');
  protected readonly order = compareIds('a', 'b');
}
```

- [ ] **Step 4: Run it to see it fail**

Run: `npm test -w @geosim/app`
Expected: FAIL, cannot resolve `./format` (and `./shared/format`).

- [ ] **Step 5: Implement**

`projects/app/src/app/shared/format.ts`:
```ts
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** '1948-06' → 'June 1948' */
export function formatYearMonth(ym: string): string {
  const [year, month] = ym.split('-');
  return `${MONTHS[Number(month) - 1] ?? ''} ${year ?? ''}`.trim();
}

/** +5, -3, 0 */
export function formatDelta(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}
```

`projects/app/src/app/config.ts`:
```ts
export const CONTENT_URL = 'content/content.json';
export const MAP_URL = 'map/borders-1945-1949.topo.json';
export const MAP_NOTICE_URL = 'map/NOTICE.md';
/** Where "Report an error" sends players (a pre-filled GitHub issue). */
export const REPORT_ISSUE_URL = 'https://github.com/dmujkic/GeoSim/issues/new';
```

Replace `projects/app/src/index.html` `<title>` with `<title>GeoSim</title>`.

Replace `projects/app/src/styles.css` with the atlas design system (all component styles live here, so components carry no style budgets):
```css
:root {
  --paper: #f4efe3;
  --paper-dark: #e8dfcc;
  --paper-edge: #d8cdb4;
  --ink: #2b2a26;
  --ink-soft: #5c574c;
  --accent: #8c2f1b;
  --accent-ink: #fff8ee;
  --west: #7d9cb8;
  --east: #c98b7a;
  --east-line: #9b5a4a;
  --nonaligned: #c9bf8f;
  --nonaligned-dot: #8f855a;
  --other: #ddd5c2;
  --sea: #dfe7e3;
  --better: #2f6b3a;
  --worse: #9b2f1f;
  --text-size: 1rem;
  font-family: Georgia, 'Iowan Old Style', 'Times New Roman', serif;
  color: var(--ink);
  background: var(--paper);
}
* { box-sizing: border-box; }
body { margin: 0; font-size: var(--text-size); line-height: 1.5; }
h1, h2, h3 { font-weight: normal; letter-spacing: 0.01em; margin: 0 0 0.4em; }
h3 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ink-soft); margin-top: 1.2em; }
button { font: inherit; color: inherit; cursor: pointer; }
a { color: var(--accent); }
button:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.primary { background: var(--accent); color: var(--accent-ink); border: 1px solid var(--accent); padding: 0.4em 1em; border-radius: 3px; }
.secondary { background: transparent; border: 1px solid var(--ink-soft); padding: 0.4em 1em; border-radius: 3px; }
.link-btn { background: none; border: none; color: var(--accent); padding: 0; text-decoration: underline; }
.icon-btn { background: none; border: 1px solid var(--paper-edge); border-radius: 3px; width: 2em; height: 2em; }

/* Layout */
.top-bar { display: flex; justify-content: space-between; align-items: baseline; gap: 1em; padding: 0.6em 1.2em; border-bottom: 1px solid var(--paper-edge); background: var(--paper-dark); }
.top-bar .date { font-size: 1.3rem; }
.top-bar .meters { display: flex; gap: 1.5em; font-size: 0.9rem; color: var(--ink-soft); }
.desk { display: grid; grid-template-columns: minmax(0, 1fr) 26rem; gap: 1em; padding: 1em 1.2em; }
.side { min-width: 0; }
.coming-up { padding: 0.4em 1.2em; font-size: 0.85rem; color: var(--ink-soft); border-top: 1px solid var(--paper-edge); }
.coming-up span + span::before { content: ' · '; }
.credits { padding: 0.4em 1.2em 1em; font-size: 0.75rem; color: var(--ink-soft); }
.banner { background: #f3e2c7; border: 1px solid var(--paper-edge); padding: 0.5em 0.8em; }
.loading, .fatal, .start-screen { max-width: 40rem; margin: 10vh auto; padding: 0 1.2em; }
@media (max-width: 900px) { .desk { grid-template-columns: 1fr; } }

/* Map */
.map { margin: 0; }
.map svg { width: 100%; height: auto; display: block; background: var(--sea); border: 1px solid var(--paper-edge); touch-action: none; }
.map .sphere { fill: var(--sea); }
.map .unit { stroke: var(--paper); stroke-width: 0.4; vector-effect: non-scaling-stroke; }
.map .unit:hover { filter: brightness(0.9); }
.bloc-west { fill: var(--west); }
.bloc-east { fill: url(#hatch-east); }
.bloc-nonaligned { fill: url(#dots-nonaligned); }
.bloc-none { fill: var(--other); }
.hatch-bg { fill: var(--east); }
.hatch-line { stroke: var(--east-line); stroke-width: 1.5; }
.dots-bg { fill: var(--nonaligned); }
.dots-dot { fill: var(--nonaligned-dot); }
.crisis-marker { fill: var(--accent); stroke: #fff; stroke-width: 2; vector-effect: non-scaling-stroke; }
.map-caption { display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--ink-soft); padding-top: 0.3em; }
.swatch { display: inline-block; width: 0.9em; height: 0.9em; margin: 0 0.3em 0 0.8em; vertical-align: -0.1em; border: 1px solid var(--paper-edge); }
.swatch.bloc-west { background: var(--west); }
.swatch.bloc-east { background: repeating-linear-gradient(45deg, var(--east) 0 3px, var(--east-line) 3px 4px); }
.swatch.bloc-nonaligned { background: radial-gradient(var(--nonaligned-dot) 25%, var(--nonaligned) 30%) 0 0 / 4px 4px; }
.swatch.bloc-none { background: var(--other); }

/* Event window */
.event-window { background: #fbf8f1; border: 1px solid var(--paper-edge); padding: 1em 1.2em; box-shadow: 0 2px 8px rgba(43, 42, 38, 0.15); position: relative; }
.event-window.expanded { position: fixed; inset: 0; z-index: 10; overflow: auto; padding: 2em max(1.5em, calc((100vw - 52rem) / 2)); box-shadow: none; }
.ew-head { display: flex; justify-content: space-between; gap: 1em; }
.decider { font-size: 0.9rem; color: var(--ink-soft); margin: 0; }
.badge-draft { font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; background: #e9c46a; padding: 0.1em 0.5em; border-radius: 2px; }
.options { list-style: none; padding: 0; margin: 1em 0; display: grid; gap: 0.5em; }
.option { display: flex; gap: 0.6em; align-items: baseline; width: 100%; text-align: left; background: #fff; border: 1px solid var(--paper-edge); padding: 0.5em 0.7em; border-radius: 3px; }
.option:hover { border-color: var(--accent); }
.option .key { font-family: ui-monospace, monospace; font-size: 0.8rem; color: var(--ink-soft); }
.historical, .speculative { margin-left: auto; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-soft); }
.option-desc, .proposed, .note { margin: 0.3em 0 0 2em; font-size: 0.9rem; }
.proposed, .note { color: var(--ink-soft); font-style: italic; }
.sources { font-size: 0.85rem; padding-left: 1.2em; }
.confirm { position: absolute; inset: auto 1em 1em 1em; background: var(--paper); border: 2px solid var(--accent); padding: 1em; display: grid; gap: 0.5em; justify-items: start; }
.expanded .confirm { position: fixed; inset: auto 2em 2em auto; max-width: 26rem; }
.confirm .hint { font-size: 0.85rem; color: var(--ink-soft); margin: 0; }
.confirm-actions { display: flex; gap: 0.5em; }

/* Result and report */
.result-panel, .phase-report { background: #fbf8f1; border: 1px solid var(--paper-edge); padding: 1em 1.2em; }
.phase-report { position: fixed; inset: 0; z-index: 10; overflow: auto; padding: 2em max(1.5em, calc((100vw - 52rem) / 2)); }
.changes { display: flex; flex-wrap: wrap; gap: 0.4em; list-style: none; padding: 0; }
.change { font-size: 0.8rem; padding: 0.1em 0.5em; border-radius: 2px; background: var(--paper-dark); }
.what-happened { border-top: 1px solid var(--paper-edge); margin-top: 1em; padding-top: 0.6em; }
.indicators { border-collapse: collapse; width: 100%; margin: 0.5em 0 1em; }
.indicators th, .indicators td { text-align: left; padding: 0.3em 0.5em; border-bottom: 1px solid var(--paper-edge); }
.verdict-better { color: var(--better); }
.verdict-worse { color: var(--worse); }
.verdict-same { color: var(--ink-soft); }
.divergences { padding-left: 1.2em; }
```

- [ ] **Step 6: Run the tests and build**

Run: `npm test -w @geosim/app && npm run typecheck && npm run build -w @geosim/app`
Expected: tests pass; typecheck clean (this also compiles the engine source under the app's settings); `Application bundle generation complete`.

- [ ] **Step 7: Add the app build to CI**

In `.github/workflows/ci.yml`, after `- run: npm run content:check:production`, add:
```yaml
      - run: npm run app:build
```

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json .gitignore .github/workflows/ci.yml projects/app
git commit -m "feat(app): Angular app scaffold with atlas styles and engine import"
```

---

### Task 5: Game service, value changes and upcoming events

**Files:**
- Create: `projects/app/src/testing/test-content.ts`
- Create: `projects/app/src/app/game/game.service.ts`, `game.service.spec.ts`
- Create: `projects/app/src/app/game/value-changes.ts`, `value-changes.spec.ts`
- Create: `projects/app/src/app/game/upcoming.ts`, `upcoming.spec.ts`

**Interfaces:**
- Consumes (from `@geosim/engine`): `createWorld`, `findNextEvent`, `choose`, `endPhase`, `runBaseline`, `divergence`, `indicators`, `compareIndicators`, `keyDivergences`, `getPhase`, `evaluate`, `compareYM`, `compareIds`, types.
- Produces:
  - `interface ChoiceResult { event: EventDef; optionId: string; before: WorldState; after: WorldState }`
  - `interface PhaseReport { phaseName: string; divergence: number; indicators: IndicatorComparison[]; diff: PhaseDiff }`
  - `type GameStatus = 'loading' | 'start' | 'event' | 'result' | 'phase-end'`
  - `GameService` (root): signals `content`, `world`, `currentEvent`, `lastResult`; computed `status`, `phase`, `divergence`, `report`; methods `load(content)`, `startPhase(phaseId = 1)`, `choose(optionId)`, `continue()`.
  - `interface ValueChange { label: string; delta: number }`; `valueChanges(before, after, content): ValueChange[]` (world values, then countries in world order, then relations sorted by key; zero changes omitted).
  - `upcomingEvents(world, content, excludeId: string | null, limit = 3): EventDef[]`.
  - Test fixtures: `testContent`, `occupationEvent`, `berlinEvent`.

- [ ] **Step 1: Create the test content**

`projects/app/src/testing/test-content.ts`:
```ts
import type { ContentBundle, EventDef } from '@geosim/engine';

const sources = [{ citation: 'Test source A' }, { citation: 'Test source B', url: 'https://example.org/b' }];

export const occupationEvent: EventDef = {
  id: 'occupation_policy',
  phase: 1,
  type: 'anchor',
  window: { from: '1945-09', to: '1945-12' },
  decider: 'USA',
  location: { country: 'DEU', point: [10.4, 51.1] },
  title: 'The future of occupied Germany',
  summary: 'Rebuild Germany, or strip its industry?',
  context: { whyNow: 'Germany has surrendered.', actors: ['Harry Truman', 'Henry Morgenthau Jr.'], background: 'Germany is split into four zones.' },
  historiansDebate: 'How far Washington planned ahead.',
  whatHappened: 'The United States moved toward rebuilding the western zones.',
  sources,
  review: { status: 'ai-verified' },
  options: [
    {
      id: 'rebuild', label: 'Rebuild Germany', description: 'Restore industry under Allied supervision.', historical: true,
      plausibility: 'real', outcomeText: 'Recovery begins.', effects: { 'DEU.economy': 10 }, setFlags: ['germany_divided'],
    },
    {
      id: 'pastoralize', label: 'Deindustrialize Germany', description: 'Dismantle heavy industry.', proposedBy: 'Henry Morgenthau Jr.',
      plausibility: 'real', plausibilityNote: 'Seriously debated in 1944.', outcomeText: 'Industry is dismantled.',
      effects: { 'DEU.economy': -20, 'world.tension': -5, 'relations.USA:SUN': 10 }, setFlags: ['germany_neutral'],
    },
  ],
};

export const berlinEvent: EventDef = {
  id: 'berlin_crisis',
  phase: 1,
  type: 'anchor',
  window: { from: '1946-03', to: '1946-09' },
  requires: { flag: 'germany_divided' },
  decider: 'USA',
  location: { country: 'DEU', point: [13.4, 52.5] },
  title: 'Berlin is cut off',
  summary: 'Soviet forces block road and rail access to West Berlin.',
  context: { whyNow: 'A new currency alarms Moscow.', actors: ['Harry Truman', 'Joseph Stalin'] },
  whatHappened: 'The Western powers supplied the city by air.',
  sources,
  review: { status: 'draft' },
  options: [
    {
      id: 'airlift', label: 'Organize an airlift', description: 'Supply the city by air.', historical: true,
      plausibility: 'real', outcomeText: 'Planes land around the clock.', effects: { 'world.tension': 5 }, setFlags: ['berlin_airlift'],
    },
    {
      id: 'convoy', label: 'Force an armed convoy through', description: 'Send an armed column down the autobahn.',
      plausibility: 'speculative', outcomeText: 'Tension soars.', effects: { 'world.tension': 15 }, setFlags: ['berlin_convoy'],
    },
  ],
};

export const testContent: ContentBundle = {
  version: 'test-1',
  phases: [
    {
      id: 1,
      name: 'The postwar settlement',
      start: '1945-09',
      end: '1946-12',
      historicalStart: {
        world: { tension: 30, nuclearRisk: 20, decolonization: 10 },
        flags: [],
        relations: { 'SUN:USA': 20 },
        wars: [],
        countries: {
          USA: { stability: 80, economy: 85, military: 90, freedom: 80, alignment: 'west', alignmentStrength: 100, government: 'democracy', population: 140, nuclear: true },
          SUN: { stability: 70, economy: 40, military: 95, freedom: 10, alignment: 'east', alignmentStrength: 100, government: 'communist', population: 170, nuclear: false },
          DEU: { stability: 40, economy: 20, military: 0, freedom: 30, alignment: 'nonaligned', alignmentStrength: 0, government: 'occupied', population: 65, nuclear: false },
        },
      },
    },
  ],
  countries: [
    { id: 'USA', name: 'United States' },
    { id: 'SUN', name: 'Soviet Union' },
    { id: 'DEU', name: 'Germany' },
  ],
  flags: [
    { id: 'germany_divided', description: 'Germany is divided' },
    { id: 'germany_neutral', description: 'Germany is neutral' },
    { id: 'berlin_airlift', description: 'Berlin was supplied by air' },
    { id: 'berlin_convoy', description: 'An armed convoy was sent to Berlin' },
  ],
  codex: [],
  mapUnits: [
    { gwcode: 2, country: 'USA' },
    { gwcode: 365, country: 'SUN' },
    { gwcode: 260, country: 'DEU' },
  ],
  events: [berlinEvent, occupationEvent],
};
```

- [ ] **Step 2: Write the failing tests**

`projects/app/src/app/game/value-changes.spec.ts`:
```ts
import { choose, createWorld } from '@geosim/engine';
import { testContent, occupationEvent } from '../../testing/test-content';
import { valueChanges } from './value-changes';

describe('valueChanges', () => {
  it('lists world, country and relation changes with readable labels', () => {
    const before = createWorld(testContent, 1);
    const after = choose(before, occupationEvent, 'pastoralize');
    expect(valueChanges(before, after, testContent)).toEqual([
      { label: 'Tension', delta: -5 },
      { label: 'Germany economy', delta: -20 },
      { label: 'Soviet Union–United States relations', delta: 10 },
    ]);
  });

  it('is empty when nothing changed', () => {
    const w = createWorld(testContent, 1);
    expect(valueChanges(w, w, testContent)).toEqual([]);
  });
});
```

`projects/app/src/app/game/upcoming.spec.ts`:
```ts
import { createWorld } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { upcomingEvents } from './upcoming';

describe('upcomingEvents', () => {
  it('lists events whose conditions hold now, excluding the current one', () => {
    const w = createWorld(testContent, 1);
    expect(upcomingEvents(w, testContent, 'occupation_policy')).toEqual([]);
    expect(upcomingEvents(w, testContent, null).map((e) => e.id)).toEqual(['occupation_policy']);
  });

  it('includes events unlocked by earlier choices, in date order', () => {
    const w = { ...createWorld(testContent, 1), date: '1945-10', flags: ['germany_divided'], firedEvents: ['occupation_policy'] };
    expect(upcomingEvents(w, testContent, null).map((e) => e.id)).toEqual(['berlin_crisis']);
  });

  it('leaves out events whose window has passed', () => {
    const w = { ...createWorld(testContent, 1), date: '1946-10', flags: ['germany_divided'], firedEvents: ['occupation_policy'] };
    expect(upcomingEvents(w, testContent, null)).toEqual([]);
  });
});
```

`projects/app/src/app/game/game.service.spec.ts`:
```ts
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
```

- [ ] **Step 3: Run them to see them fail**

Run: `npm test -w @geosim/app`
Expected: FAIL, cannot resolve `./value-changes`, `./upcoming`, `./game.service`.

- [ ] **Step 4: Implement**

`projects/app/src/app/game/value-changes.ts`:
```ts
import type { ContentBundle, WorldState } from '@geosim/engine';

export interface ValueChange {
  label: string;
  delta: number;
}

const WORLD_LABELS = { tension: 'Tension', nuclearRisk: 'Nuclear risk', decolonization: 'Decolonization' } as const;
const COUNTRY_LABELS = {
  stability: 'stability',
  economy: 'economy',
  military: 'military',
  freedom: 'freedom',
  alignmentStrength: 'alignment strength',
} as const;

export function valueChanges(before: WorldState, after: WorldState, content: ContentBundle): ValueChange[] {
  const name = (id: string) => content.countries.find((c) => c.id === id)?.name ?? id;
  const out: ValueChange[] = [];

  for (const key of Object.keys(WORLD_LABELS) as (keyof typeof WORLD_LABELS)[]) {
    const delta = after.world[key] - before.world[key];
    if (delta !== 0) out.push({ label: WORLD_LABELS[key], delta });
  }

  for (const [id, now] of Object.entries(after.countries)) {
    const then = before.countries[id];
    if (!then) continue;
    for (const key of Object.keys(COUNTRY_LABELS) as (keyof typeof COUNTRY_LABELS)[]) {
      const delta = now[key] - then[key];
      if (delta !== 0) out.push({ label: `${name(id)} ${COUNTRY_LABELS[key]}`, delta });
    }
  }

  const keys = [...new Set([...Object.keys(before.relations), ...Object.keys(after.relations)])].sort();
  for (const key of keys) {
    const delta = (after.relations[key] ?? 0) - (before.relations[key] ?? 0);
    if (delta === 0) continue;
    const [a = '', b = ''] = key.split(':');
    out.push({ label: `${name(a)}–${name(b)} relations`, delta });
  }

  return out;
}
```

`projects/app/src/app/game/upcoming.ts`:
```ts
import { compareIds, compareYM, evaluate, type ContentBundle, type EventDef, type WorldState } from '@geosim/engine';

/** Events that could still come up in this phase, given the world as it is now. */
export function upcomingEvents(world: WorldState, content: ContentBundle, excludeId: string | null, limit = 3): EventDef[] {
  return content.events
    .filter(
      (e) =>
        e.phase === world.phase &&
        e.id !== excludeId &&
        !world.firedEvents.includes(e.id) &&
        !(e.slot !== undefined && world.firedSlots.includes(e.slot)) &&
        compareYM(e.window.to, world.date) >= 0 &&
        evaluate(e.requires, world),
    )
    .sort((a, b) => compareYM(a.window.from, b.window.from) || (b.priority ?? 0) - (a.priority ?? 0) || compareIds(a.id, b.id))
    .slice(0, limit);
}
```

`projects/app/src/app/game/game.service.ts`:
```ts
import { Injectable, computed, signal } from '@angular/core';
import {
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
  readonly content = signal<ContentBundle | null>(null);
  readonly world = signal<WorldState | null>(null);
  readonly currentEvent = signal<EventDef | null>(null);
  readonly lastResult = signal<ChoiceResult | null>(null);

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
    return content && world ? measureDivergence(world, runBaseline(content, world.phase, world.date)) : 0;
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

  load(content: ContentBundle): void {
    this.content.set(content);
    this.world.set(null);
    this.currentEvent.set(null);
    this.lastResult.set(null);
  }

  startPhase(phaseId = 1): void {
    const content = this.requireContent();
    this.lastResult.set(null);
    this.advance(createWorld(content, phaseId));
  }

  choose(optionId: string): void {
    const world = this.world();
    const event = this.currentEvent();
    if (!world || !event) throw new Error('There is no event to decide');
    const after = chooseOption(world, event, optionId);
    this.lastResult.set({ event, optionId, before: world, after });
    this.world.set(after);
    this.currentEvent.set(null);
  }

  continue(): void {
    const world = this.world();
    if (!world) return;
    this.lastResult.set(null);
    this.advance(world);
  }

  private advance(world: WorldState): void {
    const content = this.requireContent();
    const next = findNextEvent(world, content);
    if (next) {
      this.world.set(next.world);
      this.currentEvent.set(next.event);
    } else {
      this.world.set(endPhase(world, content));
      this.currentEvent.set(null);
    }
  }

  private requireContent(): ContentBundle {
    const content = this.content();
    if (!content) throw new Error('Content is not loaded');
    return content;
  }
}
```

- [ ] **Step 5: Run the tests**

Run: `npm test -w @geosim/app && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): game service, value changes and upcoming events"
```

---

### Task 6: Map data and the world map component

**Files:**
- Create: `projects/app/src/app/map/map-data.ts`, `map-data.spec.ts`
- Create: `projects/app/src/app/map/world-map.ts`, `world-map.spec.ts`

**Interfaces:**
- Consumes: `MAP_URL` (Task 4); engine types `MapUnit`, `CountryInfo`, `WorldState`, `compareYM`.
- Produces:
  - `interface UnitProperties { gwcode: number; name: string; from: string; to: string }`; `type MapUnitFeature = Feature<Polygon | MultiPolygon, UnitProperties>`
  - `loadBorders(url = MAP_URL): Promise<MapUnitFeature[]>` (throws `Error('Could not load the map (<status>)')`)
  - `unitsAt(units, date): MapUnitFeature[]`; `countryForUnit(gwcode, date, mapUnits): string | undefined`; `unitLabel(unitName, countryName?): string`
  - `WorldMap` component `app-world-map`, inputs `units` (required), `world` (required), `mapUnits` (`[]`), `countries` (`[]`), `marker` (`[lon, lat] | null`). It renders `path.unit` elements with class `unit bloc-<west|east|nonaligned|none>`, a `circle.crisis-marker`, a legend, and the hovered unit's label in `.hover-name`. Zoom and pan use d3-zoom on the `<svg>`.

Label rule: show the unit name; when it belongs to a game country whose name neither contains nor is contained in the unit name, add it in brackets ("Algeria (France)", "German Federal Republic (Germany)", but "United States of America").

- [ ] **Step 1: Write the failing tests**

`projects/app/src/app/map/map-data.spec.ts`:
```ts
import type { MapUnit } from '@geosim/engine';
import { countryForUnit, loadBorders, unitLabel, unitsAt, type MapUnitFeature } from './map-data';

const square = (gwcode: number, name: string, from: string, to: string): MapUnitFeature => ({
  type: 'Feature',
  properties: { gwcode, name, from, to },
  geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] },
});

describe('unitsAt', () => {
  it('keeps units that exist in the given month', () => {
    const units = [square(750, 'British India', '1937-04', '1947-08'), square(750, 'India', '1947-09', '1949-01')];
    expect(unitsAt(units, '1947-08').map((u) => u.properties.name)).toEqual(['British India']);
    expect(unitsAt(units, '1947-09').map((u) => u.properties.name)).toEqual(['India']);
  });
});

describe('countryForUnit', () => {
  const mapUnits: MapUnit[] = [
    { gwcode: 2, country: 'USA' },
    { gwcode: 750, country: 'GBR', to: '1947-08' },
  ];
  it('finds the country, respecting from/to', () => {
    expect(countryForUnit(2, '1948-06', mapUnits)).toBe('USA');
    expect(countryForUnit(750, '1947-08', mapUnits)).toBe('GBR');
    expect(countryForUnit(750, '1947-09', mapUnits)).toBeUndefined();
    expect(countryForUnit(999, '1947-09', mapUnits)).toBeUndefined();
  });
});

describe('unitLabel', () => {
  it('adds the ruling country only when the names differ', () => {
    expect(unitLabel('Algeria', 'France')).toBe('Algeria (France)');
    expect(unitLabel('United States of America', 'United States')).toBe('United States of America');
    expect(unitLabel('Iceland')).toBe('Iceland');
  });
});

describe('loadBorders', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('turns the TopoJSON "borders" object into features', async () => {
    const topology = {
      type: 'Topology',
      arcs: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]],
      objects: {
        borders: {
          type: 'GeometryCollection',
          geometries: [{ type: 'Polygon', arcs: [[0]], properties: { gwcode: 2, name: 'United States of America', from: '1886-01', to: '1959-01' } }],
        },
      },
    };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(topology))));
    const units = await loadBorders('map.json');
    expect(units).toHaveLength(1);
    expect(units[0]?.properties.name).toBe('United States of America');
    expect(units[0]?.geometry.type).toBe('Polygon');
  });

  it('reports a failed download', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    await expect(loadBorders('map.json')).rejects.toThrow('Could not load the map (404)');
  });
});
```

`projects/app/src/app/map/world-map.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { createWorld } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import type { MapUnitFeature } from './map-data';
import { WorldMap } from './world-map';

const square = (gwcode: number, name: string, from: string, to: string, x: number): MapUnitFeature => ({
  type: 'Feature',
  properties: { gwcode, name, from, to },
  geometry: { type: 'Polygon', coordinates: [[[x, 0], [x + 10, 0], [x + 10, 10], [x, 10], [x, 0]]] },
});

const units = [
  square(2, 'United States of America', '1886-01', '1959-01', -100),
  square(365, 'Russia (Soviet Union)', '1945-08', '1991-08', 60),
  square(265, 'German Democratic Republic', '1949-10', '1990-10', 12),
  square(999, 'Elsewhere', '1886-01', '2019-12', 20),
];

async function render(marker: [number, number] | null = null) {
  const fixture = TestBed.createComponent(WorldMap);
  fixture.componentRef.setInput('units', units);
  fixture.componentRef.setInput('world', createWorld(testContent, 1));
  fixture.componentRef.setInput('mapUnits', testContent.mapUnits);
  fixture.componentRef.setInput('countries', testContent.countries);
  fixture.componentRef.setInput('marker', marker);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('WorldMap', () => {
  it('draws the units that exist on the world date, coloured by bloc', async () => {
    const { el } = await render();
    const paths = [...el.querySelectorAll('path.unit')];
    expect(paths.map((p) => p.getAttribute('class'))).toEqual(['unit bloc-west', 'unit bloc-east', 'unit bloc-none']);
    expect(paths.every((p) => (p.getAttribute('d') ?? '').startsWith('M'))).toBe(true);
    expect(paths.map((p) => p.querySelector('title')?.textContent)).toEqual([
      'United States of America',
      'Russia (Soviet Union)',
      'Elsewhere',
    ]);
  });

  it('marks the current crisis', async () => {
    expect((await render()).el.querySelector('circle.crisis-marker')).toBeNull();
    expect((await render([13.4, 52.5])).el.querySelector('circle.crisis-marker')).not.toBeNull();
  });

  it('shows the hovered unit', async () => {
    const { fixture, el } = await render();
    el.querySelector('path.unit')?.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();
    expect(el.querySelector('.hover-name')?.textContent?.trim()).toBe('United States of America');
  });

  it('has a legend for every bloc', async () => {
    const { el } = await render();
    expect(el.querySelector('.legend')?.textContent).toContain('West');
    expect(el.querySelector('.legend')?.textContent).toContain('East');
    expect(el.querySelector('.legend')?.textContent).toContain('Non-aligned');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -w @geosim/app`
Expected: FAIL, cannot resolve `./map-data` and `./world-map`.

- [ ] **Step 3: Implement**

`projects/app/src/app/map/map-data.ts`:
```ts
import { compareYM, type MapUnit } from '@geosim/engine';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { MAP_URL } from '../config';

export interface UnitProperties {
  gwcode: number;
  name: string;
  from: string;
  to: string;
}

export type MapUnitFeature = Feature<Polygon | MultiPolygon, UnitProperties>;

export async function loadBorders(url = MAP_URL): Promise<MapUnitFeature[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load the map (${res.status})`);
  const topology = (await res.json()) as Topology<{ borders: GeometryCollection<UnitProperties> }>;
  const collection = feature(topology, topology.objects.borders) as FeatureCollection<Polygon | MultiPolygon, UnitProperties>;
  return collection.features;
}

export function unitsAt(units: MapUnitFeature[], date: string): MapUnitFeature[] {
  return units.filter((u) => compareYM(u.properties.from, date) <= 0 && compareYM(date, u.properties.to) <= 0);
}

export function countryForUnit(gwcode: number, date: string, mapUnits: MapUnit[]): string | undefined {
  return mapUnits.find(
    (u) => u.gwcode === gwcode && (u.from === undefined || compareYM(u.from, date) <= 0) && (u.to === undefined || compareYM(date, u.to) <= 0),
  )?.country;
}

export function unitLabel(unitName: string, countryName?: string): string {
  if (!countryName) return unitName;
  const a = unitName.toLowerCase();
  const b = countryName.toLowerCase();
  return a.includes(b) || b.includes(a) ? unitName : `${unitName} (${countryName})`;
}
```

`projects/app/src/app/map/world-map.ts`:
```ts
import { Component, ElementRef, afterNextRender, computed, input, signal, viewChild } from '@angular/core';
import type { Alignment, CountryInfo, MapUnit, WorldState } from '@geosim/engine';
import { geoEqualEarth, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, type ZoomTransform } from 'd3-zoom';
import { countryForUnit, unitLabel, unitsAt, type MapUnitFeature } from './map-data';

const WIDTH = 960;
const HEIGHT = 500;

interface Shape {
  key: string;
  d: string;
  label: string;
  bloc: Alignment | 'none';
}

@Component({
  selector: 'app-world-map',
  template: `
    <figure class="map">
      <svg #svg [attr.viewBox]="viewBox" role="img" aria-label="World map">
        <defs>
          <pattern id="hatch-east" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect class="hatch-bg" width="6" height="6"></rect>
            <line class="hatch-line" x1="0" y1="0" x2="0" y2="6"></line>
          </pattern>
          <pattern id="dots-nonaligned" width="5" height="5" patternUnits="userSpaceOnUse">
            <rect class="dots-bg" width="5" height="5"></rect>
            <circle class="dots-dot" cx="2.5" cy="2.5" r="1"></circle>
          </pattern>
        </defs>
        <g [attr.transform]="transform()">
          <path class="sphere" [attr.d]="spherePath"></path>
          @for (shape of shapes(); track shape.key) {
            <path
              [attr.class]="'unit bloc-' + shape.bloc"
              [attr.d]="shape.d"
              (mouseenter)="hovered.set(shape.label)"
              (mouseleave)="hovered.set(null)"
            >
              <title>{{ shape.label }}</title>
            </path>
          }
          @if (markerPoint(); as point) {
            <circle class="crisis-marker" [attr.cx]="point[0]" [attr.cy]="point[1]" r="6"></circle>
          }
        </g>
      </svg>
      <figcaption class="map-caption">
        <span class="legend">
          <i class="swatch bloc-west"></i>West <i class="swatch bloc-east"></i>East
          <i class="swatch bloc-nonaligned"></i>Non-aligned <i class="swatch bloc-none"></i>Other
        </span>
        <span class="hover-name">{{ hovered() ?? '' }}</span>
      </figcaption>
    </figure>
  `,
})
export class WorldMap {
  readonly units = input.required<MapUnitFeature[]>();
  readonly world = input.required<WorldState>();
  readonly mapUnits = input<MapUnit[]>([]);
  readonly countries = input<CountryInfo[]>([]);
  readonly marker = input<[number, number] | null>(null);

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly projection = geoEqualEarth().fitSize([WIDTH, HEIGHT], { type: 'Sphere' });
  private readonly path = geoPath(this.projection);

  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  protected readonly spherePath = this.path({ type: 'Sphere' }) ?? '';
  protected readonly transform = signal('');
  protected readonly hovered = signal<string | null>(null);

  protected readonly shapes = computed<Shape[]>(() => {
    const world = this.world();
    return unitsAt(this.units(), world.date).map((unit) => {
      const country = countryForUnit(unit.properties.gwcode, world.date, this.mapUnits());
      const countryName = country ? this.countries().find((c) => c.id === country)?.name : undefined;
      return {
        key: `${unit.properties.gwcode}-${unit.properties.from}`,
        d: this.path(unit) ?? '',
        label: unitLabel(unit.properties.name, countryName),
        bloc: (country ? world.countries[country]?.alignment : undefined) ?? 'none',
      };
    });
  });

  protected readonly markerPoint = computed(() => {
    const marker = this.marker();
    return marker ? this.projection(marker) : null;
  });

  constructor() {
    afterNextRender(() => {
      const behavior = zoom<SVGSVGElement, unknown>()
        .scaleExtent([1, 8])
        .translateExtent([
          [0, 0],
          [WIDTH, HEIGHT],
        ])
        .on('zoom', (event: { transform: ZoomTransform }) => this.transform.set(event.transform.toString()));
      select(this.svg().nativeElement).call(behavior);
    });
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test -w @geosim/app && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): historical world map with bloc colours, crisis marker and zoom"
```

---

### Task 7: Event window (tile ↔ full screen, options, confirmation, keyboard)

**Files:**
- Create: `projects/app/src/app/event/event-window.ts`, `event-window.spec.ts`

**Interfaces:**
- Consumes: engine types `EventDef`, `OptionDef`, `CountryInfo`.
- Produces: `EventWindow` component `app-event-window`. Inputs: `event` (required), `countries` (`[]`), `showHistorical` (`false`). Output: `chose: string` (option id, emitted only after confirmation). The full-screen state is the `expanded` CSS class on `section.event-window`. Both the expanded state and the pending choice reset when `event` changes.

Keyboard (listened on `document`): `Space` toggles tile ↔ full screen; `1`–`9` asks to confirm that option; `Enter` confirms; `Escape` cancels a pending choice, or else leaves full screen. Space and Enter are ignored while focus is on a button, link or form field, so they keep their normal meaning there.

- [ ] **Step 1: Write the failing test**

`projects/app/src/app/event/event-window.spec.ts`:
```ts
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { berlinEvent, occupationEvent, testContent } from '../../testing/test-content';
import { EventWindow } from './event-window';

describe('EventWindow', () => {
  let fixture: ComponentFixture<EventWindow>;
  let el: HTMLElement;
  let chosen: string[];

  async function setup(event = occupationEvent, showHistorical = false) {
    fixture = TestBed.createComponent(EventWindow);
    fixture.componentRef.setInput('event', event);
    fixture.componentRef.setInput('countries', testContent.countries);
    fixture.componentRef.setInput('showHistorical', showHistorical);
    chosen = [];
    fixture.componentInstance.chose.subscribe((id) => chosen.push(id));
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
  }

  const key = async (k: string) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    await fixture.whenStable();
  };
  const click = async (selector: string) => {
    (el.querySelector(selector) as HTMLElement).click();
    await fixture.whenStable();
  };
  const buttonByText = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as HTMLButtonElement;

  it('starts as a tile with the summary, decider and options', async () => {
    await setup();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
    expect(el.querySelector('h2')?.textContent).toBe('The future of occupied Germany');
    expect(el.textContent).toContain('You decide as: United States');
    expect(el.textContent).toContain('Rebuild Germany, or strip its industry?');
    expect([...el.querySelectorAll('.option .label')].map((e) => e.textContent)).toEqual(['Rebuild Germany', 'Deindustrialize Germany']);
    expect(el.textContent).not.toContain('Why now?');
  });

  it('expands to full screen with context, debate, option details and sources', async () => {
    await setup();
    await click('.link-btn');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(true);
    for (const text of ['Why now?', 'Germany has surrendered.', 'Harry Truman · Henry Morgenthau Jr.', 'Historians debate', 'Proposed by Henry Morgenthau Jr.', 'Seriously debated in 1944.', 'Test source A']) {
      expect(el.textContent).toContain(text);
    }
    expect(el.querySelector('.sources a')?.getAttribute('href')).toBe('https://example.org/b');
    await click('.icon-btn');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
  });

  it('hides the historical marker unless asked, and labels speculative options', async () => {
    await setup(berlinEvent);
    expect(el.querySelector('.historical')).toBeNull();
    expect(el.querySelector('.speculative')?.textContent).toContain('What if');
    await setup(berlinEvent, true);
    expect(el.querySelector('.historical')?.textContent).toContain('Historical');
  });

  it('marks draft events', async () => {
    await setup(berlinEvent);
    expect(el.querySelector('.badge-draft')).not.toBeNull();
    await setup(occupationEvent);
    expect(el.querySelector('.badge-draft')).toBeNull();
  });

  it('asks for confirmation before emitting a choice', async () => {
    await setup();
    await click('.option');
    expect(el.querySelector('.confirm')?.textContent).toContain('Rebuild Germany');
    expect(chosen).toEqual([]);
    buttonByText('Cancel').click();
    await fixture.whenStable();
    expect(el.querySelector('.confirm')).toBeNull();
    await click('.option');
    buttonByText('Confirm').click();
    await fixture.whenStable();
    expect(chosen).toEqual(['rebuild']);
    expect(el.querySelector('.confirm')).toBeNull();
  });

  it('supports the keyboard', async () => {
    await setup();
    await key(' ');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(true);
    await key('2');
    expect(el.querySelector('.confirm')?.textContent).toContain('Deindustrialize Germany');
    await key('Escape');
    expect(el.querySelector('.confirm')).toBeNull();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(true);
    await key('Escape');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
    await key('1');
    await key('Enter');
    expect(chosen).toEqual(['rebuild']);
    await key('9');
    expect(el.querySelector('.confirm')).toBeNull();
  });

  it('resets when the event changes', async () => {
    await setup();
    await key(' ');
    await key('1');
    fixture.componentRef.setInput('event', berlinEvent);
    await fixture.whenStable();
    expect(el.querySelector('.confirm')).toBeNull();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npm test -w @geosim/app`
Expected: FAIL, cannot resolve `./event-window`.

- [ ] **Step 3: Implement**

`projects/app/src/app/event/event-window.ts`:
```ts
import { Component, computed, input, linkedSignal, output } from '@angular/core';
import type { CountryInfo, EventDef, OptionDef } from '@geosim/engine';

const INTERACTIVE = new Set(['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT']);

@Component({
  selector: 'app-event-window',
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <section class="event-window" [class.expanded]="expanded()" role="region" aria-labelledby="event-title">
      <header class="ew-head">
        <div>
          @if (isDraft()) {
            <span class="badge-draft">Draft</span>
          }
          <h2 id="event-title">{{ event().title }}</h2>
          @if (deciderName(); as name) {
            <p class="decider">You decide as: <strong>{{ name }}</strong></p>
          }
        </div>
        <button type="button" class="icon-btn" (click)="toggle()" [attr.aria-label]="expanded() ? 'Back to the map' : 'Read the full context'">
          {{ expanded() ? '⤡' : '⤢' }}
        </button>
      </header>

      <p class="summary">{{ event().summary }}</p>

      @if (expanded()) {
        @if (event().context; as context) {
          <h3>Why now?</h3>
          <p>{{ context.whyNow }}</p>
          <h3>Key people</h3>
          <p>{{ context.actors.join(' · ') }}</p>
          @if (context.background) {
            <h3>Background</h3>
            <p>{{ context.background }}</p>
          }
        }
        @if (event().historiansDebate; as debate) {
          <h3>Historians debate</h3>
          <p>{{ debate }}</p>
        }
        <h3>Your options</h3>
      }

      <ol class="options">
        @for (option of event().options; track option.id; let i = $index) {
          <li>
            <button type="button" class="option" (click)="ask(option)">
              <span class="key">{{ i + 1 }}</span>
              <span class="label">{{ option.label }}</span>
              @if (showHistorical() && option.historical) {
                <span class="historical">Historical</span>
              } @else if (option.plausibility === 'speculative') {
                <span class="speculative">What if</span>
              }
            </button>
            @if (expanded()) {
              <p class="option-desc">{{ option.description }}</p>
              @if (option.proposedBy) {
                <p class="proposed">Proposed by {{ option.proposedBy }}</p>
              }
              @if (option.plausibilityNote) {
                <p class="note">{{ option.plausibilityNote }}</p>
              }
            }
          </li>
        }
      </ol>

      @if (expanded()) {
        @if (event().sources.length) {
          <h3>Sources</h3>
          <ul class="sources">
            @for (source of event().sources; track source.citation) {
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
      } @else {
        <button type="button" class="link-btn" (click)="toggle()">Read the full context ⤢</button>
      }

      @if (pending(); as option) {
        <div class="confirm" role="alertdialog" aria-labelledby="confirm-title">
          <p id="confirm-title">Decide: <strong>{{ option.label }}</strong>?</p>
          <p class="hint">This choice can't be undone.</p>
          <div class="confirm-actions">
            <button type="button" class="primary" (click)="confirm()">Confirm</button>
            <button type="button" class="secondary" (click)="cancel()">Cancel</button>
          </div>
        </div>
      }
    </section>
  `,
})
export class EventWindow {
  readonly event = input.required<EventDef>();
  readonly countries = input<CountryInfo[]>([]);
  readonly showHistorical = input(false);
  readonly chose = output<string>();

  protected readonly expanded = linkedSignal<EventDef, boolean>({ source: this.event, computation: () => false });
  protected readonly pending = linkedSignal<EventDef, OptionDef | null>({ source: this.event, computation: () => null });

  protected readonly deciderName = computed(() => {
    const id = this.event().decider;
    return id ? (this.countries().find((c) => c.id === id)?.name ?? id) : null;
  });
  protected readonly isDraft = computed(() => this.event().review.status === 'draft');

  protected toggle(): void {
    this.expanded.update((v) => !v);
  }

  protected ask(option: OptionDef): void {
    this.pending.set(option);
  }

  protected cancel(): void {
    this.pending.set(null);
  }

  protected confirm(): void {
    const option = this.pending();
    if (!option) return;
    this.pending.set(null);
    this.chose.emit(option.id);
  }

  protected onKey(e: KeyboardEvent): void {
    const target = e.target instanceof HTMLElement ? e.target : null;
    const onControl = target !== null && INTERACTIVE.has(target.tagName);
    if (e.key === 'Escape') {
      if (this.pending()) this.cancel();
      else if (this.expanded()) this.expanded.set(false);
      return;
    }
    if (onControl) return;
    if (this.pending()) {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.confirm();
      }
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      this.toggle();
      return;
    }
    const n = Number(e.key);
    const option = Number.isInteger(n) && n >= 1 ? this.event().options[n - 1] : undefined;
    if (option) this.ask(option);
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test -w @geosim/app && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): event window with full-screen context, confirmation and keyboard"
```

---

### Task 8: Result panel, phase report, top bar and start screen

**Files:**
- Create: `projects/app/src/app/event/result-panel.ts`, `result-panel.spec.ts`
- Create: `projects/app/src/app/report/phase-report.ts`, `phase-report.spec.ts`
- Create: `projects/app/src/app/shell/top-bar.ts`, `top-bar.spec.ts`
- Create: `projects/app/src/app/shell/start-screen.ts`, `start-screen.spec.ts`

**Interfaces:**
- Consumes: `ChoiceResult`, `PhaseReport` (Task 5), `valueChanges` (Task 5), `formatYearMonth`, `formatDelta`, `REPORT_ISSUE_URL` (Task 4).
- Produces:
  - `ResultPanel` `app-result-panel`: inputs `result: ChoiceResult` (required), `content: ContentBundle` (required); output `continued: void`. The "Report an error" link goes to `REPORT_ISSUE_URL?title=<encoded "Content error: <event title>">&body=<encoded "Event: <id>\nContent version: <version>\n\nWhat is wrong:\n">`.
  - `PhaseReportView` `app-phase-report`: input `report: PhaseReport` (required); output `restart: void`.
  - `TopBar` `app-top-bar`: inputs `date`, `phaseName`, `tension`, `divergence` (all required).
  - `StartScreen` `app-start-screen`: input `phaseName` (required); output `start: void`.

- [ ] **Step 1: Write the failing tests**

`projects/app/src/app/event/result-panel.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { choose, createWorld } from '@geosim/engine';
import { occupationEvent, testContent } from '../../testing/test-content';
import { ResultPanel } from './result-panel';

describe('ResultPanel', () => {
  async function setup() {
    const before = createWorld(testContent, 1);
    const fixture = TestBed.createComponent(ResultPanel);
    fixture.componentRef.setInput('result', { event: occupationEvent, optionId: 'pastoralize', before, after: choose(before, occupationEvent, 'pastoralize') });
    fixture.componentRef.setInput('content', testContent);
    let continued = 0;
    fixture.componentInstance.continued.subscribe(() => continued++);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, count: () => continued, fixture };
  }

  it('shows the choice, its outcome and the value changes', async () => {
    const { el } = await setup();
    expect(el.textContent).toContain('Deindustrialize Germany');
    expect(el.textContent).toContain('Industry is dismantled.');
    expect([...el.querySelectorAll('.change')].map((c) => c.textContent?.trim())).toEqual([
      'Tension -5',
      'Germany economy -20',
      'Soviet Union–United States relations +10',
    ]);
  });

  it('reveals what really happened, with sources and an error report link', async () => {
    const { el } = await setup();
    expect(el.querySelector('.what-happened')?.textContent).toContain('The United States moved toward rebuilding the western zones.');
    expect(el.textContent).toContain('Test source A');
    const href = el.querySelector('a.report-error')?.getAttribute('href') ?? '';
    expect(href.startsWith('https://github.com/dmujkic/GeoSim/issues/new?title=')).toBe(true);
    expect(decodeURIComponent(href)).toContain('Content error: The future of occupied Germany');
    expect(decodeURIComponent(href)).toContain('Content version: test-1');
  });

  it('continues', async () => {
    const { el, count, fixture } = await setup();
    (el.querySelector('button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(count()).toBe(1);
  });
});
```

`projects/app/src/app/report/phase-report.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import type { PhaseReport } from '../game/game.service';
import { PhaseReportView } from './phase-report';

const report: PhaseReport = {
  phaseName: 'The postwar settlement',
  divergence: 31,
  indicators: [
    { key: 'peace', player: 71, history: 62, verdict: 'better' },
    { key: 'prosperity', player: 51, history: 55, verdict: 'worse' },
    { key: 'stability', player: 48, history: 48, verdict: 'same' },
    { key: 'freedom', player: 44, history: 44, verdict: 'same' },
    { key: 'nuclearRisk', player: 41, history: 30, verdict: 'worse' },
  ],
  diff: {
    choices: [{ date: '1945-09', eventId: 'occupation_policy', eventTitle: 'The future of occupied Germany', chosenLabel: 'Deindustrialize Germany', historicalLabel: 'Rebuild Germany' }],
    flags: [
      { flag: 'germany_neutral', description: 'Germany is neutral', kind: 'gained', cause: { eventId: 'occupation_policy', eventTitle: 'The future of occupied Germany', optionId: 'pastoralize', optionLabel: 'Deindustrialize Germany', setAt: '1945-09' } },
      { flag: 'germany_divided', description: 'Germany is divided', kind: 'lost' },
    ],
  },
};

describe('PhaseReportView', () => {
  async function setup() {
    const fixture = TestBed.createComponent(PhaseReportView);
    fixture.componentRef.setInput('report', report);
    let restarts = 0;
    fixture.componentInstance.restart.subscribe(() => restarts++);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, restarts: () => restarts, fixture };
  }

  it('compares the five indicators with history', async () => {
    const { el } = await setup();
    const rows = [...el.querySelectorAll('.indicators tbody tr')].map((r) => [...r.querySelectorAll('td')].map((td) => td.textContent?.trim()));
    expect(rows).toEqual([
      ['Peace', '71', '62', '▲ better'],
      ['Prosperity', '51', '55', '▼ worse'],
      ['Stability', '48', '48', '= same'],
      ['Freedom', '44', '44', '= same'],
      ['Nuclear risk (lower is better)', '41', '30', '▼ worse'],
    ]);
    expect(el.querySelector('.verdict-better')).not.toBeNull();
  });

  it('shows divergence, the choices that differed and what changed because of them', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')?.textContent).toContain('The postwar settlement');
    expect(el.textContent).toContain('Divergence from history: 31%');
    expect(el.textContent).toContain('September 1945: you chose “Deindustrialize Germany”; history chose “Rebuild Germany”');
    expect(el.textContent).toContain('New in your world: Germany is neutral, because of “Deindustrialize Germany” (September 1945)');
    expect(el.textContent).toContain('Missing from your world: Germany is divided');
  });

  it('can play the phase again', async () => {
    const { el, restarts, fixture } = await setup();
    (el.querySelector('button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(restarts()).toBe(1);
  });
});
```

`projects/app/src/app/shell/top-bar.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { TopBar } from './top-bar';

describe('TopBar', () => {
  it('shows the date, phase, tension and divergence', async () => {
    const fixture = TestBed.createComponent(TopBar);
    fixture.componentRef.setInput('date', '1948-06');
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    fixture.componentRef.setInput('tension', 42);
    fixture.componentRef.setInput('divergence', 12);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.date')?.textContent).toBe('June 1948');
    expect(el.textContent).toContain('The postwar settlement');
    expect(el.querySelector('meter')?.getAttribute('aria-valuenow')).toBe('42');
    expect(el.textContent).toContain('Divergence 12%');
  });
});
```

`projects/app/src/app/shell/start-screen.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { StartScreen } from './start-screen';

describe('StartScreen', () => {
  it('starts the phase', async () => {
    const fixture = TestBed.createComponent(StartScreen);
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    let started = 0;
    fixture.componentInstance.start.subscribe(() => started++);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('The postwar settlement');
    (el.querySelector('button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(started).toBe(1);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -w @geosim/app`
Expected: FAIL, the four component modules cannot be resolved.

- [ ] **Step 3: Implement**

`projects/app/src/app/event/result-panel.ts`:
```ts
import { Component, computed, input, output } from '@angular/core';
import type { ContentBundle } from '@geosim/engine';
import { REPORT_ISSUE_URL } from '../config';
import type { ChoiceResult } from '../game/game.service';
import { valueChanges } from '../game/value-changes';
import { formatDelta } from '../shared/format';

@Component({
  selector: 'app-result-panel',
  template: `
    <section class="result-panel" aria-labelledby="result-title">
      <h3>You chose</h3>
      <h2 id="result-title">{{ option()?.label }}</h2>
      <p>{{ option()?.outcomeText }}</p>
      @if (changes().length) {
        <ul class="changes">
          @for (change of changes(); track change.label) {
            <li class="change">{{ change.label }} {{ delta(change.delta) }}</li>
          }
        </ul>
      }
      <div class="what-happened">
        <h3>What really happened</h3>
        <p>{{ result().event.whatHappened }}</p>
        @if (result().event.sources.length) {
          <ul class="sources">
            @for (source of result().event.sources; track source.citation) {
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
        <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">Report an error</a></p>
      </div>
      <button type="button" class="primary" (click)="continued.emit()">Continue</button>
    </section>
  `,
})
export class ResultPanel {
  readonly result = input.required<ChoiceResult>();
  readonly content = input.required<ContentBundle>();
  readonly continued = output<void>();

  protected readonly option = computed(() => this.result().event.options.find((o) => o.id === this.result().optionId));
  protected readonly changes = computed(() => valueChanges(this.result().before, this.result().after, this.content()));
  protected readonly reportUrl = computed(() => {
    const event = this.result().event;
    const title = encodeURIComponent(`Content error: ${event.title}`);
    const body = encodeURIComponent(`Event: ${event.id}\nContent version: ${this.content().version}\n\nWhat is wrong:\n`);
    return `${REPORT_ISSUE_URL}?title=${title}&body=${body}`;
  });
  protected readonly delta = formatDelta;
}
```

`projects/app/src/app/report/phase-report.ts`:
```ts
import { Component, input, output } from '@angular/core';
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
      <h1 id="report-title">{{ report().phaseName }}: your world vs. history</h1>
      <p>Divergence from history: {{ report().divergence }}%</p>

      <table class="indicators">
        <thead>
          <tr><th>Indicator</th><th>Your world</th><th>History</th><th></th></tr>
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
        <h3>Where your world went its own way</h3>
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

      <button type="button" class="primary" (click)="restart.emit()">Play this phase again</button>
    </section>
  `,
})
export class PhaseReportView {
  readonly report = input.required<PhaseReport>();
  readonly restart = output<void>();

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

`projects/app/src/app/shell/top-bar.ts`:
```ts
import { Component, computed, input } from '@angular/core';
import { formatYearMonth } from '../shared/format';

@Component({
  selector: 'app-top-bar',
  template: `
    <header class="top-bar">
      <div>
        <span class="date">{{ month() }}</span>
        <span class="phase"> · {{ phaseName() }}</span>
      </div>
      <div class="meters">
        <label>Tension <meter min="0" max="100" low="34" high="67" optimum="0" [value]="tension()" [attr.aria-valuenow]="tension()"></meter></label>
        <span>Divergence {{ divergence() }}%</span>
      </div>
    </header>
  `,
})
export class TopBar {
  readonly date = input.required<string>();
  readonly phaseName = input.required<string>();
  readonly tension = input.required<number>();
  readonly divergence = input.required<number>();

  protected readonly month = computed(() => formatYearMonth(this.date()));
}
```

`projects/app/src/app/shell/start-screen.ts`:
```ts
import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-start-screen',
  template: `
    <main class="start-screen">
      <h1>GeoSim</h1>
      <p>
        The war is over. As each crisis of the early Cold War arrives, you make the decision of whoever really faced it: follow
        history, or try one of the roads not taken. Every event explains why it happened, and the end of each phase compares
        your world with the real one.
      </p>
      <h2>Phase 1: {{ phaseName() }}</h2>
      <button type="button" class="primary" (click)="start.emit()">Begin in September 1945</button>
    </main>
  `,
})
export class StartScreen {
  readonly phaseName = input.required<string>();
  readonly start = output<void>();
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test -w @geosim/app && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): result panel with real history, phase report, top bar and start screen"
```

---

### Task 9: App composition, loading and error states

**Files:**
- Create: `projects/app/src/app/content/content-loader.ts`, `content-loader.spec.ts`
- Modify: `projects/app/src/app/app.ts`, `projects/app/src/app/app.spec.ts`

**Interfaces:**
- Consumes: everything from Tasks 4–8.
- Produces: `loadContent(url = CONTENT_URL): Promise<ContentBundle>` (throws `Error('Could not load the game content (<status>)')`); the composed `App`. Status → screen: `loading` → "Loading…"; `start` → start screen; `event`/`result`/`phase-end` → top bar + map + side panel (event window, result panel, or phase report) + "Coming up" strip. A content load failure shows "GeoSim could not start" with the message. A map load failure shows a banner with a Retry button while the game stays playable. The credit line is always visible.

- [ ] **Step 1: Write the failing tests**

`projects/app/src/app/content/content-loader.spec.ts`:
```ts
import { testContent } from '../../testing/test-content';
import { loadContent } from './content-loader';

describe('loadContent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the content bundle', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(testContent))));
    expect((await loadContent('content.json')).version).toBe('test-1');
  });

  it('reports a failed download', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    await expect(loadContent('content.json')).rejects.toThrow('Could not load the game content (404)');
  });
});
```

Replace `projects/app/src/app/app.spec.ts`:
```ts
import { TestBed } from '@angular/core/testing';
import { testContent } from '../testing/test-content';
import { App } from './app';

const topology = {
  type: 'Topology',
  arcs: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]],
  objects: {
    borders: {
      type: 'GeometryCollection',
      geometries: [{ type: 'Polygon', arcs: [[0]], properties: { gwcode: 260, name: 'German Federal Republic', from: '1945-05', to: '1949-09' } }],
    },
  },
};

function stubFetch(routes: Record<string, () => Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const route = Object.keys(routes).find((r) => url.includes(r));
      return route ? routes[route]!() : new Response('', { status: 404 });
    }),
  );
}

async function render() {
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('App', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads content and the map, then plays an event through to the result', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    const { fixture, el } = await render();
    expect(el.querySelector('.start-screen')).not.toBeNull();
    expect(el.querySelector('.credits')?.textContent).toContain('Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0');

    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.top-bar .date')?.textContent).toBe('September 1945');
    expect(el.querySelector('app-event-window h2')?.textContent).toBe('The future of occupied Germany');
    expect(el.querySelectorAll('path.unit').length).toBe(1);
    expect(el.querySelector('circle.crisis-marker')).not.toBeNull();

    (el.querySelector('.option') as HTMLButtonElement).click();
    await fixture.whenStable();
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Confirm')) as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('app-result-panel')?.textContent).toContain('Rebuild Germany');
    expect(el.querySelector('.coming-up')?.textContent).toContain('Berlin is cut off');
  });

  it('shows a fatal message when the content cannot load', async () => {
    stubFetch({});
    const { el } = await render();
    expect(el.querySelector('.fatal')?.textContent).toContain('GeoSim could not start');
    expect(el.querySelector('.fatal')?.textContent).toContain('Could not load the game content (404)');
  });

  it('stays playable when the map cannot load, and can retry', async () => {
    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)) });
    const { fixture, el } = await render();
    (el.querySelector('.start-screen button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.banner')?.textContent).toContain('The map could not be loaded');
    expect(el.querySelector('app-event-window')).not.toBeNull();

    stubFetch({ 'content/': () => new Response(JSON.stringify(testContent)), 'map/': () => new Response(JSON.stringify(topology)) });
    (el.querySelector('.banner button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.banner')).toBeNull();
    expect(el.querySelectorAll('path.unit').length).toBe(1);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -w @geosim/app`
Expected: FAIL (no `content-loader`; the placeholder `App` has none of this).

- [ ] **Step 3: Implement**

`projects/app/src/app/content/content-loader.ts`:
```ts
import type { ContentBundle } from '@geosim/engine';
import { CONTENT_URL } from '../config';

export async function loadContent(url = CONTENT_URL): Promise<ContentBundle> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load the game content (${res.status})`);
  return (await res.json()) as ContentBundle;
}
```

Replace `projects/app/src/app/app.ts`:
```ts
import { Component, PendingTasks, computed, inject, signal } from '@angular/core';
import { MAP_NOTICE_URL } from './config';
import { loadContent } from './content/content-loader';
import { EventWindow } from './event/event-window';
import { ResultPanel } from './event/result-panel';
import { GameService } from './game/game.service';
import { upcomingEvents } from './game/upcoming';
import { loadBorders, type MapUnitFeature } from './map/map-data';
import { WorldMap } from './map/world-map';
import { PhaseReportView } from './report/phase-report';
import { StartScreen } from './shell/start-screen';
import { TopBar } from './shell/top-bar';

@Component({
  selector: 'app-root',
  imports: [TopBar, StartScreen, WorldMap, EventWindow, ResultPanel, PhaseReportView],
  template: `
    @if (loadError(); as error) {
      <main class="fatal">
        <h1>GeoSim could not start</h1>
        <p>{{ error }}</p>
      </main>
    } @else {
      @switch (game.status()) {
        @case ('loading') {
          <main class="loading"><p>Loading…</p></main>
        }
        @case ('start') {
          <app-start-screen [phaseName]="firstPhaseName()" (start)="game.startPhase(1)" />
        }
        @default {
          @if (game.world(); as world) {
            <app-top-bar [date]="world.date" [phaseName]="game.phase()?.name ?? ''" [tension]="world.world.tension" [divergence]="game.divergence()" />
            <main class="desk">
              <div class="map-area">
                @if (mapError(); as error) {
                  <p class="banner">The map could not be loaded ({{ error }}). <button type="button" class="secondary" (click)="retryMap()">Retry</button></p>
                }
                <app-world-map
                  [units]="borders()"
                  [world]="world"
                  [mapUnits]="game.content()?.mapUnits ?? []"
                  [countries]="game.content()?.countries ?? []"
                  [marker]="marker()"
                />
              </div>
              <aside class="side">
                @switch (game.status()) {
                  @case ('event') {
                    @if (game.currentEvent(); as event) {
                      <app-event-window [event]="event" [countries]="game.content()?.countries ?? []" (chose)="game.choose($event)" />
                    }
                  }
                  @case ('result') {
                    @if (game.lastResult(); as result) {
                      @if (game.content(); as content) {
                        <app-result-panel [result]="result" [content]="content" (continued)="game.continue()" />
                      }
                    }
                  }
                  @case ('phase-end') {
                    @if (game.report(); as report) {
                      <app-phase-report [report]="report" (restart)="game.startPhase(1)" />
                    }
                  }
                }
              </aside>
            </main>
            @if (upcoming().length) {
              <footer class="coming-up">
                Coming up:
                @for (event of upcoming(); track event.id) {
                  <span>{{ event.title }}</span>
                }
              </footer>
            }
          }
        }
      }
    }
    <p class="credits">Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0 · <a [href]="noticeUrl" target="_blank" rel="noopener">Map data notice</a></p>
  `,
})
export class App {
  protected readonly game = inject(GameService);
  private readonly tasks = inject(PendingTasks);

  protected readonly borders = signal<MapUnitFeature[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly mapError = signal<string | null>(null);
  protected readonly noticeUrl = MAP_NOTICE_URL;

  protected readonly firstPhaseName = computed(() => this.game.content()?.phases[0]?.name ?? '');
  protected readonly marker = computed(() => this.game.currentEvent()?.location?.point ?? null);
  protected readonly upcoming = computed(() => {
    const content = this.game.content();
    const world = this.game.world();
    return content && world && this.game.status() !== 'phase-end' ? upcomingEvents(world, content, this.game.currentEvent()?.id ?? null) : [];
  });

  constructor() {
    void this.tasks.run(() => this.init());
  }

  protected retryMap(): void {
    void this.tasks.run(() => this.loadMap());
  }

  private async init(): Promise<void> {
    try {
      this.game.load(await loadContent());
    } catch (e) {
      this.loadError.set((e as Error).message);
      return;
    }
    await this.loadMap();
  }

  private async loadMap(): Promise<void> {
    try {
      this.borders.set(await loadBorders());
      this.mapError.set(null);
    } catch (e) {
      this.mapError.set((e as Error).message);
    }
  }
}
```

- [ ] **Step 4: Run the tests and build**

Run: `npm test -w @geosim/app && npm run typecheck && npm run app:build`
Expected: all tests pass; production build completes (with 0 verified events, production content still builds).

- [ ] **Step 5: Try it in a browser**

Run: `npm run app:start` (dev content including drafts), open `http://localhost:4200`, and check by hand: start screen → "Begin" → map shows 1948 borders (India and Pakistan, two German units), Berlin Blockade tile with a DRAFT badge and a marker on Berlin → full screen → choose → confirm → result with "What really happened" → Continue → report with 0% divergence after the airlift. Stop the server afterwards. Note anything that looks wrong in your report (layout problems are worth reporting even if tests pass).

- [ ] **Step 6: Commit**

```bash
git add projects/app/src
git commit -m "feat(app): compose the playable loop with loading and error states"
```

---

### Task 10: End-to-end test and CI

**Files:**
- Modify: `projects/app/package.json`, root `package.json`, `.github/workflows/ci.yml`
- Create: `projects/app/playwright.config.ts`, `projects/app/e2e/play.spec.ts`

**Interfaces:**
- Consumes: the running app with dev content (seed: one draft Berlin Blockade event in phase 1, Sept 1945–Dec 1949).
- Produces: root script `app:e2e`; CI job `e2e`.

- [ ] **Step 1: Add Playwright**

In `projects/app/package.json`, add `"@playwright/test": "1.66.1"` to `devDependencies` and the script `"e2e": "playwright test"`. In the root `package.json` add:
```json
"app:e2e": "npm run app:content && npm run e2e -w @geosim/app"
```
Run: `npm install && npx playwright install chromium`
Expected: installs Playwright and downloads Chromium (about 150 MB, from Playwright's CDN).

`projects/app/playwright.config.ts`:
```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:4300' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npx ng serve --port 4300',
    url: 'http://localhost:4300',
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});
```

- [ ] **Step 2: Write the test**

`projects/app/e2e/play.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('plays the seed event from the start screen to the phase report', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'GeoSim' })).toBeVisible();
  await expect(page.getByText('Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0')).toBeVisible();

  await page.getByRole('button', { name: 'Begin in September 1945' }).click();
  await expect(page.locator('.top-bar .date')).toHaveText('June 1948');
  await expect(page.getByRole('heading', { name: 'Berlin Blockade' })).toBeVisible();
  await expect(page.locator('.badge-draft')).toBeVisible();
  expect(await page.locator('path.unit').count()).toBeGreaterThan(100);
  await expect(page.locator('circle.crisis-marker')).toHaveCount(1);

  await page.getByRole('button', { name: 'Read the full context ⤢' }).click();
  await expect(page.getByText('Why now?')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('section.event-window.expanded')).toHaveCount(0);

  await page.getByRole('button', { name: /Organize an airlift/ }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('What really happened')).toBeVisible();

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Divergence from history: 0%')).toBeVisible();
  await expect(page.getByText('You followed history exactly.')).toBeVisible();
});
```

- [ ] **Step 3: Run it**

Run: `npm run app:e2e`
Expected: 1 passed. If it fails, read the Playwright trace/screenshot under `projects/app/test-results/` before changing anything, and report what you found.

- [ ] **Step 4: Add the e2e job to CI**

Append to `.github/workflows/ci.yml` (as a second job under `jobs:`):
```yaml
  e2e:
    runs-on: ubuntu-latest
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
```

- [ ] **Step 5: Verify everything**

Run: `npm run typecheck && npm test && npm run content:check && npm run app:build && npm run app:e2e`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json projects/app .github/workflows/ci.yml
git commit -m "test(app): end-to-end playthrough of the seed event, in CI"
```

---

## Follow-up: Plan 2b

Saves (IndexedDB `LocalSaveRepository`, export/import, resume, continue into the next phase with `startMode: 'continue'`), encyclopedia, country panel on map click, settings (text size, show historical option), About page with full credits and "About our research", handling old/corrupted saves in the UI (spec §10), and hosting. Note before hosting: the repo is private, so the "Report an error" link only works for its owner; choose a public issue destination first.
