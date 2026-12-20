# GeoSim Plan 1: Engine and Content Tools — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the deterministic simulation engine and the content toolchain (schema, loader, validator, build CLI) that every later part of GeoSim depends on.

**Architecture:** An npm-workspaces monorepo. `projects/engine` is a plain TypeScript library with no Angular, DOM or Node dependency: it takes a world state, the content and a choice, and returns the next world state. `tools/content` loads YAML content, validates it with zod plus semantic checks (references, rules, reachability via the engine), and builds `dist/content/content.json`. The Angular app (plan 2) and the phase 1 research (plan 3) come later.

**Tech Stack:** Node 24 LTS, TypeScript 6.0.3, Vitest 5.1.2, zod 4.6.7, yaml 2.9.1, tsx 4.23.16, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-20-geosim-design.md`

## Global Constraints

- Node `>=24` (Angular 22, used in plan 2, needs `^22.22.3 || ^24.15.0`); pinned via `.nvmrc` = `24`.
- TypeScript `6.0.3` (Angular 22's compiler requires `>=6.0 <6.1`).
- The engine (`projects/engine/src`) must not import Angular, DOM APIs or Node APIs. Its tsconfig sets `"types": []` to enforce this.
- The engine is **fully deterministic**: no `Math.random`, no `Date.now`, no randomness of any kind. Same start + content + choices ⇒ identical world.
- Dates are year-month strings `YYYY-MM`.
- Country codes are 3 uppercase letters (ISO alpha-3 style; the USSR is `SUN`).
- Content and flag ids are `lower_snake_case`.
- Numeric country values and world values are clamped to `0..100`; relations to `-100..100`.
- Content never contains code: conditions use only `all`, `any`, `not`, `flag`, and `var` with `gte` / `lte` / `eq`.
- Only events with `review.status: ai-verified` go into production builds (`--production`).
- Anchor events: exactly one `historical: true` option, at least 2 sources, `context` and `whatHappened` required.
- Commit messages end with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

---

## File Structure

```
.nvmrc                                   Node version (24)
package.json                             root: npm workspaces + scripts
tsconfig.base.json                       shared compiler options
.github/workflows/ci.yml                 typecheck, tests, content check

projects/engine/
├─ package.json                          @geosim/engine (exports src/index.ts)
├─ tsconfig.json
├─ src/
│  ├─ index.ts                           public API (re-exports)
│  ├─ time.ts                            YearMonth helpers, durations
│  ├─ types.ts                           world state + content model types
│  ├─ state.ts                           EngineError, value paths, clone, clamp
│  ├─ conditions.ts                      evaluate(), specificity()
│  ├─ effects.ts                         applyEffect(), scheduleLater(), applyDue()
│  ├─ content.ts                         getPhase(), getEvent()
│  ├─ scheduler.ts                       eligibleAt(), resolveSlots(), findNextEvent()
│  ├─ game.ts                            createWorld(), choose(), endPhase(), replay()
│  ├─ baseline.ts                        runBaseline(), divergence(), keyDivergences()
│  ├─ scoring.ts                         indicators(), compareIndicators()
│  └─ save.ts                            SaveGame, SaveRepository, parse/import/export, loadSaveWorld()
└─ test/
   ├─ fixtures.ts                        makeWorld()
   ├─ fixture-content.ts                 makeEvent(), fixtureContent (a tiny test phase)
   └─ *.test.ts

tools/content/
├─ package.json                          @geosim/content-tools
├─ tsconfig.json
├─ src/
│  ├─ issues.ts                          Issue type
│  ├─ schema.ts                          zod schemas for every content file
│  ├─ loader.ts                          loadContent(dir) → { bundle, issues }
│  ├─ explore.ts                         explorePhase(): baseline + single-deviation paths
│  ├─ validate.ts                        validateContent(bundle) → Issue[]
│  ├─ run.ts                             runCli(), filterForProduction(), formatIssue()
│  └─ cli.ts                             entry point (tsx)
└─ test/
   ├─ helpers.ts                         VALID_FILES, writeContent()
   └─ *.test.ts

content/                                 real game content (seeded with one draft event)
├─ README.md
├─ manifest.yaml
├─ countries.yaml
├─ flags.yaml
├─ phases/phase1.yaml
├─ events/phase1/berlin_blockade.yaml
└─ codex/.gitkeep
```

---

### Task 1: Workspace, toolchain and time helpers

**Files:**
- Create: `.nvmrc`, `package.json`, `tsconfig.base.json`, `.github/workflows/ci.yml`
- Create: `projects/engine/package.json`, `projects/engine/tsconfig.json`
- Create: `projects/engine/src/time.ts`, `projects/engine/src/index.ts`
- Test: `projects/engine/test/time.test.ts`

**Interfaces:**
- Produces: `type YearMonth = string`; `isYearMonth(v: string): boolean`; `toIndex(ym: YearMonth): number`; `fromIndex(i: number): YearMonth`; `addMonths(ym: YearMonth, n: number): YearMonth`; `compareYM(a: YearMonth, b: YearMonth): number`; `parseDuration(d: string): number` (months).

- [ ] **Step 1: Install Node 24 and make it the default for this project**

Run:
```bash
source ~/.nvm/nvm.sh && nvm install 24 && nvm use 24 && node -v
```
Expected: `v24.x.x`

- [ ] **Step 2: Create root config files**

`.nvmrc`:
```
24
```

`package.json`:
```json
{
  "name": "geosim",
  "private": true,
  "type": "module",
  "workspaces": ["projects/engine"],
  "engines": { "node": ">=24" },
  "scripts": {
    "test": "npm run test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present"
  },
  "devDependencies": {
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

`tsconfig.base.json`:
```json
{
  "compilerOptions": {
    "target": "es2022",
    "module": "esnext",
    "moduleResolution": "bundler",
    "lib": ["es2023"],
    "strict": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": []
  }
}
```

`projects/engine/package.json`:
```json
{
  "name": "@geosim/engine",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json"
  }
}
```

`projects/engine/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "types": [] },
  "include": ["src", "test"]
}
```

`.github/workflows/ci.yml`:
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
```

- [ ] **Step 3: Install dependencies**

Run: `npm install`
Expected: creates `package-lock.json` and `node_modules/`, no errors.

- [ ] **Step 4: Write the failing test**

`projects/engine/test/time.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { isYearMonth, toIndex, fromIndex, addMonths, compareYM, parseDuration } from '../src/time';

describe('time', () => {
  it('validates year-month strings', () => {
    expect(isYearMonth('1948-06')).toBe(true);
    expect(isYearMonth('1948-13')).toBe(false);
    expect(isYearMonth('1948-6')).toBe(false);
  });

  it('round-trips through month indexes', () => {
    expect(fromIndex(toIndex('1948-06'))).toBe('1948-06');
    expect(toIndex('1948-01') - toIndex('1947-12')).toBe(1);
  });

  it('throws on invalid input', () => {
    expect(() => toIndex('June 1948')).toThrow('Invalid year-month: "June 1948"');
  });

  it('adds months across years', () => {
    expect(addMonths('1948-11', 3)).toBe('1949-02');
    expect(addMonths('1948-01', -1)).toBe('1947-12');
  });

  it('compares dates', () => {
    expect(compareYM('1948-01', '1948-02')).toBeLessThan(0);
    expect(compareYM('1949-01', '1948-12')).toBeGreaterThan(0);
    expect(compareYM('1948-05', '1948-05')).toBe(0);
  });

  it('parses durations in months or years', () => {
    expect(parseDuration('12m')).toBe(12);
    expect(parseDuration('2y')).toBe(24);
    expect(() => parseDuration('12d')).toThrow('Invalid duration: "12d"');
  });
});
```

- [ ] **Step 5: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/time`.

- [ ] **Step 6: Implement**

`projects/engine/src/time.ts`:
```ts
export type YearMonth = string;

const YM = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isYearMonth(v: string): boolean {
  return YM.test(v);
}

export function toIndex(ym: YearMonth): number {
  const m = YM.exec(ym);
  if (!m) throw new Error(`Invalid year-month: "${ym}"`);
  return Number(m[1]) * 12 + Number(m[2]) - 1;
}

export function fromIndex(i: number): YearMonth {
  const year = Math.floor(i / 12);
  const month = (i % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function addMonths(ym: YearMonth, n: number): YearMonth {
  return fromIndex(toIndex(ym) + n);
}

export function compareYM(a: YearMonth, b: YearMonth): number {
  return toIndex(a) - toIndex(b);
}

export function parseDuration(d: string): number {
  const m = /^(\d+)(m|y)$/.exec(d);
  if (!m) throw new Error(`Invalid duration: "${d}"`);
  return m[2] === 'y' ? Number(m[1]) * 12 : Number(m[1]);
}
```

`projects/engine/src/index.ts`:
```ts
export * from './time';
```

- [ ] **Step 7: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: 6 tests PASS; typecheck has no errors.

- [ ] **Step 8: Commit**

```bash
git add .nvmrc package.json package-lock.json tsconfig.base.json .github projects/engine
git commit -m "chore: set up workspace, CI and engine time helpers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Types, world state and value paths

**Files:**
- Create: `projects/engine/src/types.ts`, `projects/engine/src/state.ts`
- Create: `projects/engine/test/fixtures.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/state.test.ts`

**Interfaces:**
- Consumes: `YearMonth` (Task 1).
- Produces (types): `Alignment`, `CountryState`, `WorldValues`, `War`, `FlagSource`, `Effect`, `LaterEffect`, `CountryPatch`, `PendingEffect`, `LogEntry`, `WorldState`, `Condition`, `EventType`, `Plausibility`, `Source`, `OptionDef`, `EventContext`, `ReviewInfo`, `EventDef`, `WorldInit`, `PhaseDef`, `FlagDef`, `CountryInfo`, `CodexEntry`, `ContentBundle`.
- Produces (functions): `class EngineError extends Error`; `relationKey(a: string, b: string): string`; `parsePath(path: string): ParsedPath`; `isNumericPath(p: ParsedPath): boolean`; `getValue(world: WorldState, path: string): number | string | boolean`; `hasFlag(world: WorldState, flag: string): boolean`; `clone<T>(v: T): T`; `clamp(v: number, lo: number, hi: number): number`; `COUNTRY_NUMERIC_KEYS`; `WORLD_KEYS`; type `NumericCountryKey`.
- Test helper: `makeWorld(overrides?: Partial<WorldState>): WorldState`.

- [ ] **Step 1: Create the types**

`projects/engine/src/types.ts`:
```ts
import type { YearMonth } from './time';

export type Alignment = 'west' | 'east' | 'nonaligned';

export interface CountryState {
  stability: number;
  economy: number;
  military: number;
  freedom: number;
  alignment: Alignment;
  alignmentStrength: number;
  government: string;
  population: number; // millions
  nuclear: boolean;
}

export interface WorldValues {
  tension: number;
  nuclearRisk: number;
  decolonization: number;
}

export interface War {
  id: string;
  sides: [string[], string[]];
  start: YearMonth;
  end?: YearMonth;
  casualties: number;
}

export interface FlagSource {
  eventId: string;
  optionId: string;
  setAt: YearMonth;
}

export interface CountryPatch {
  alignment?: Alignment;
  alignmentStrength?: number;
  government?: string;
  nuclear?: boolean;
}

export interface Effect {
  /** Value path → delta, e.g. { "world.tension": 5, "DEU.economy": -10 } */
  effects?: Record<string, number>;
  setFlags?: string[];
  clearFlags?: string[];
  setCountry?: Record<string, CountryPatch>;
  startWar?: { id: string; sides: [string[], string[]]; casualties?: number };
  endWar?: string;
  addCasualties?: Record<string, number>;
}

export interface LaterEffect extends Effect {
  /** Delay such as "12m" or "2y" */
  in: string;
}

export interface PendingEffect {
  due: YearMonth;
  effect: Effect;
  eventId: string;
  optionId: string;
}

export interface LogEntry {
  date: YearMonth;
  eventId: string;
  optionId: string;
}

export interface WorldState {
  date: YearMonth;
  phase: number;
  countries: Record<string, CountryState>;
  world: WorldValues;
  flags: string[]; // sorted, unique
  flagSources: Record<string, FlagSource>;
  relations: Record<string, number>; // key from relationKey()
  wars: War[];
  pending: PendingEffect[];
  log: LogEntry[];
  firedEvents: string[];
  firedSlots: string[];
}

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { flag: string }
  | { var: string; gte?: number; lte?: number; eq?: number | string | boolean };

export type EventType = 'anchor' | 'variant' | 'echo' | 'systemic';
export type Plausibility = 'real' | 'speculative';

export interface Source {
  citation: string;
  url?: string;
  accessed?: string;
}

export interface OptionDef extends Effect {
  id: string;
  label: string;
  description: string;
  proposedBy?: string;
  historical?: boolean;
  plausibility: Plausibility;
  plausibilityNote?: string;
  outcomeText: string;
  later?: LaterEffect[];
}

export interface EventContext {
  whyNow: string;
  actors: string[];
  background?: string;
}

export interface ReviewInfo {
  status: 'draft' | 'ai-verified';
  checkedAt?: string;
  notes?: string;
}

export interface EventDef {
  id: string;
  phase: number;
  slot?: string;
  type: EventType;
  window: { from: YearMonth; to: YearMonth };
  priority?: number;
  location?: { country?: string; point?: [number, number] };
  decider?: string;
  requires?: Condition;
  title: string;
  summary: string;
  context?: EventContext;
  historiansDebate?: string;
  whatHappened?: string;
  sources: Source[];
  codexLinks?: string[];
  review: ReviewInfo;
  options: OptionDef[];
}

export interface WorldInit {
  countries: Record<string, CountryState>;
  world: WorldValues;
  flags: string[];
  relations: Record<string, number>;
  wars: War[];
}

export interface PhaseDef {
  id: number;
  name: string;
  start: YearMonth;
  end: YearMonth;
  historicalStart: WorldInit;
}

export interface FlagDef {
  id: string;
  description: string;
}

export interface CountryInfo {
  id: string;
  name: string;
}

export interface CodexEntry {
  id: string;
  title: string;
  kind: 'person' | 'term' | 'organization' | 'place';
  body: string;
  sources?: Source[];
}

export interface ContentBundle {
  version: string;
  phases: PhaseDef[];
  events: EventDef[];
  flags: FlagDef[];
  countries: CountryInfo[];
  codex: CodexEntry[];
}
```

- [ ] **Step 2: Create the test fixture helper**

`projects/engine/test/fixtures.ts`:
```ts
import type { WorldState } from '../src/types';

export function makeWorld(overrides: Partial<WorldState> = {}): WorldState {
  return {
    date: '1945-09',
    phase: 1,
    countries: {
      USA: { stability: 80, economy: 85, military: 90, freedom: 80, alignment: 'west', alignmentStrength: 100, government: 'democracy', population: 140, nuclear: true },
      SUN: { stability: 70, economy: 40, military: 95, freedom: 10, alignment: 'east', alignmentStrength: 100, government: 'communist', population: 170, nuclear: false },
      DEU: { stability: 40, economy: 20, military: 0, freedom: 30, alignment: 'nonaligned', alignmentStrength: 0, government: 'occupied', population: 65, nuclear: false },
    },
    world: { tension: 30, nuclearRisk: 20, decolonization: 10 },
    flags: [],
    flagSources: {},
    relations: { 'SUN:USA': 20 },
    wars: [],
    pending: [],
    log: [],
    firedEvents: [],
    firedSlots: [],
    ...overrides,
  };
}
```

- [ ] **Step 3: Write the failing test**

`projects/engine/test/state.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parsePath, getValue, relationKey, hasFlag, clone, clamp, isNumericPath, EngineError } from '../src/state';
import { makeWorld } from './fixtures';

describe('relationKey', () => {
  it('sorts the pair', () => {
    expect(relationKey('USA', 'SUN')).toBe('SUN:USA');
    expect(relationKey('SUN', 'USA')).toBe('SUN:USA');
  });
});

describe('parsePath', () => {
  it('parses world paths', () => {
    expect(parsePath('world.tension')).toEqual({ kind: 'world', key: 'tension' });
  });
  it('parses country paths', () => {
    expect(parsePath('DEU.stability')).toEqual({ kind: 'country', country: 'DEU', key: 'stability' });
  });
  it('parses and normalizes relation paths', () => {
    expect(parsePath('relations.USA:SUN')).toEqual({ kind: 'relation', key: 'SUN:USA' });
  });
  it.each(['tension', 'world.prestige', 'DEU.prestige', 'deu.stability', 'relations.USA', 'relations.USA:SU'])(
    'rejects "%s"',
    (p) => {
      expect(() => parsePath(p)).toThrow(EngineError);
    },
  );
  it('knows which paths are numeric', () => {
    expect(isNumericPath(parsePath('DEU.economy'))).toBe(true);
    expect(isNumericPath(parsePath('DEU.alignment'))).toBe(false);
    expect(isNumericPath(parsePath('world.tension'))).toBe(true);
    expect(isNumericPath(parsePath('relations.USA:SUN'))).toBe(true);
  });
});

describe('getValue', () => {
  const w = makeWorld();
  it('reads world values', () => {
    expect(getValue(w, 'world.tension')).toBe(30);
  });
  it('reads country values', () => {
    expect(getValue(w, 'DEU.economy')).toBe(20);
    expect(getValue(w, 'USA.alignment')).toBe('west');
  });
  it('reads relations, defaulting to 0', () => {
    expect(getValue(w, 'relations.USA:SUN')).toBe(20);
    expect(getValue(w, 'relations.USA:DEU')).toBe(0);
  });
  it('throws on unknown countries', () => {
    expect(() => getValue(w, 'FRA.economy')).toThrow('Unknown country "FRA"');
  });
});

describe('helpers', () => {
  it('hasFlag', () => {
    expect(hasFlag(makeWorld({ flags: ['a'] }), 'a')).toBe(true);
    expect(hasFlag(makeWorld(), 'a')).toBe(false);
  });
  it('clone is deep', () => {
    const w = makeWorld();
    const c = clone(w);
    c.countries.DEU.economy = 99;
    expect(w.countries.DEU.economy).toBe(20);
  });
  it('clamp', () => {
    expect(clamp(120, 0, 100)).toBe(100);
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(clamp(50, 0, 100)).toBe(50);
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/state`.

- [ ] **Step 5: Implement**

`projects/engine/src/state.ts`:
```ts
import type { WorldState, CountryState, WorldValues } from './types';

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineError';
  }
}

export const COUNTRY_NUMERIC_KEYS = ['stability', 'economy', 'military', 'freedom', 'alignmentStrength'] as const;
export type NumericCountryKey = (typeof COUNTRY_NUMERIC_KEYS)[number];
const COUNTRY_OTHER_KEYS = ['alignment', 'government', 'nuclear'] as const;
type CountryKey = NumericCountryKey | (typeof COUNTRY_OTHER_KEYS)[number];
export const WORLD_KEYS = ['tension', 'nuclearRisk', 'decolonization'] as const;
type WorldKey = (typeof WORLD_KEYS)[number] & keyof WorldValues;

const CODE = /^[A-Z]{3}$/;

export type ParsedPath =
  | { kind: 'world'; key: WorldKey }
  | { kind: 'country'; country: string; key: CountryKey & keyof CountryState }
  | { kind: 'relation'; key: string };

export function relationKey(a: string, b: string): string {
  return [a, b].sort().join(':');
}

export function parsePath(path: string): ParsedPath {
  const dot = path.indexOf('.');
  if (dot > 0) {
    const head = path.slice(0, dot);
    const key = path.slice(dot + 1);
    if (head === 'world' && (WORLD_KEYS as readonly string[]).includes(key)) {
      return { kind: 'world', key: key as WorldKey };
    }
    if (head === 'relations') {
      const parts = key.split(':');
      if (parts.length === 2 && parts.every((p) => CODE.test(p))) {
        return { kind: 'relation', key: relationKey(parts[0] as string, parts[1] as string) };
      }
    }
    if (CODE.test(head) && ([...COUNTRY_NUMERIC_KEYS, ...COUNTRY_OTHER_KEYS] as readonly string[]).includes(key)) {
      return { kind: 'country', country: head, key: key as CountryKey };
    }
  }
  throw new EngineError(`Invalid value path "${path}"`);
}

export function isNumericPath(p: ParsedPath): boolean {
  return p.kind !== 'country' || (COUNTRY_NUMERIC_KEYS as readonly string[]).includes(p.key);
}

export function getValue(world: WorldState, path: string): number | string | boolean {
  const p = parsePath(path);
  switch (p.kind) {
    case 'world':
      return world.world[p.key];
    case 'relation':
      return world.relations[p.key] ?? 0;
    case 'country': {
      const c = world.countries[p.country];
      if (!c) throw new EngineError(`Unknown country "${p.country}"`);
      return c[p.key];
    }
  }
}

export function hasFlag(world: WorldState, flag: string): boolean {
  return world.flags.includes(flag);
}

/** World state and content are plain JSON, so a JSON round-trip is a safe deep copy. */
export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
```

Replace `projects/engine/src/index.ts` with:
```ts
export * from './time';
export * from './types';
export * from './state';
```

- [ ] **Step 6: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS, no type errors.

- [ ] **Step 7: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): add content/world types and value paths

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Conditions

**Files:**
- Create: `projects/engine/src/conditions.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/conditions.test.ts`

**Interfaces:**
- Consumes: `Condition`, `WorldState` (Task 2); `getValue`, `hasFlag`, `EngineError` (Task 2).
- Produces: `evaluate(cond: Condition | undefined, world: WorldState): boolean`; `specificity(cond: Condition | undefined): number`.

- [ ] **Step 1: Write the failing test**

`projects/engine/test/conditions.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { evaluate, specificity } from '../src/conditions';
import { makeWorld } from './fixtures';

const w = makeWorld({ flags: ['germany_divided'] });

describe('evaluate', () => {
  it('treats a missing condition as true', () => {
    expect(evaluate(undefined, w)).toBe(true);
  });
  it('checks flags', () => {
    expect(evaluate({ flag: 'germany_divided' }, w)).toBe(true);
    expect(evaluate({ flag: 'marshall_plan' }, w)).toBe(false);
  });
  it('compares numbers', () => {
    expect(evaluate({ var: 'world.tension', gte: 30 }, w)).toBe(true);
    expect(evaluate({ var: 'world.tension', gte: 31 }, w)).toBe(false);
    expect(evaluate({ var: 'DEU.stability', lte: 40 }, w)).toBe(true);
    expect(evaluate({ var: 'DEU.stability', gte: 10, lte: 39 }, w)).toBe(false);
  });
  it('compares with eq, including strings', () => {
    expect(evaluate({ var: 'USA.alignment', eq: 'west' }, w)).toBe(true);
    expect(evaluate({ var: 'SUN.alignment', eq: 'west' }, w)).toBe(false);
    expect(evaluate({ var: 'USA.nuclear', eq: true }, w)).toBe(true);
  });
  it('combines with all, any and not', () => {
    expect(evaluate({ all: [{ flag: 'germany_divided' }, { var: 'world.tension', gte: 20 }] }, w)).toBe(true);
    expect(evaluate({ all: [{ flag: 'germany_divided' }, { flag: 'x' }] }, w)).toBe(false);
    expect(evaluate({ any: [{ flag: 'x' }, { flag: 'germany_divided' }] }, w)).toBe(true);
    expect(evaluate({ not: { flag: 'germany_divided' } }, w)).toBe(false);
  });
  it('throws on invalid paths', () => {
    expect(() => evaluate({ var: 'world.prestige', gte: 1 }, w)).toThrow('Invalid value path "world.prestige"');
  });
});

describe('specificity', () => {
  it('counts leaf conditions', () => {
    expect(specificity(undefined)).toBe(0);
    expect(specificity({ flag: 'a' })).toBe(1);
    expect(specificity({ all: [{ flag: 'a' }, { flag: 'b' }, { var: 'world.tension', gte: 1 }] })).toBe(3);
  });
  it('uses the least specific branch of any', () => {
    expect(specificity({ any: [{ flag: 'a' }, { all: [{ flag: 'b' }, { flag: 'c' }] }] })).toBe(1);
  });
  it('counts inside not', () => {
    expect(specificity({ not: { all: [{ flag: 'a' }, { flag: 'b' }] } })).toBe(2);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/conditions`.

- [ ] **Step 3: Implement**

`projects/engine/src/conditions.ts`:
```ts
import type { Condition, WorldState } from './types';
import { getValue, hasFlag, EngineError } from './state';

export function evaluate(cond: Condition | undefined, world: WorldState): boolean {
  if (!cond) return true;
  if ('all' in cond) return cond.all.every((c) => evaluate(c, world));
  if ('any' in cond) return cond.any.some((c) => evaluate(c, world));
  if ('not' in cond) return !evaluate(cond.not, world);
  if ('flag' in cond) return hasFlag(world, cond.flag);
  if ('var' in cond) {
    const v = getValue(world, cond.var);
    if (cond.eq !== undefined && v !== cond.eq) return false;
    if (cond.gte !== undefined && !(typeof v === 'number' && v >= cond.gte)) return false;
    if (cond.lte !== undefined && !(typeof v === 'number' && v <= cond.lte)) return false;
    return true;
  }
  throw new EngineError(`Unknown condition: ${JSON.stringify(cond)}`);
}

/** How specific a condition is: the number of leaf checks (an "any" counts as its least specific branch). */
export function specificity(cond: Condition | undefined): number {
  if (!cond) return 0;
  if ('all' in cond) return cond.all.reduce((n, c) => n + specificity(c), 0);
  if ('any' in cond) return cond.any.length ? Math.min(...cond.any.map(specificity)) : 0;
  if ('not' in cond) return specificity(cond.not);
  return 1;
}
```

Append to `projects/engine/src/index.ts`:
```ts
export * from './conditions';
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): evaluate conditions and measure specificity

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Effects and delayed effects

**Files:**
- Create: `projects/engine/src/effects.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/effects.test.ts`

**Interfaces:**
- Consumes: `Effect`, `LaterEffect`, `WorldState`, `PendingEffect` (Task 2); `parsePath`, `isNumericPath`, `clone`, `clamp`, `EngineError`, `NumericCountryKey` (Task 2); `addMonths`, `compareYM`, `parseDuration` (Task 1).
- Produces: `interface EffectSource { eventId: string; optionId: string }`; `applyEffect(world: WorldState, effect: Effect, source: EffectSource): WorldState`; `scheduleLater(world: WorldState, later: LaterEffect[], source: EffectSource): WorldState`; `applyDue(world: WorldState, upTo: YearMonth): WorldState`. All are pure: they return a new world and never mutate their input.

- [ ] **Step 1: Write the failing test**

`projects/engine/test/effects.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { applyEffect, scheduleLater, applyDue } from '../src/effects';
import { makeWorld } from './fixtures';

const src = { eventId: 'e1', optionId: 'o1' };

describe('applyEffect', () => {
  it('applies deltas and clamps them', () => {
    const w = applyEffect(makeWorld(), { effects: { 'world.tension': 80, 'DEU.economy': -50, 'relations.USA:DEU': -150 } }, src);
    expect(w.world.tension).toBe(100);
    expect(w.countries.DEU.economy).toBe(0);
    expect(w.relations['DEU:USA']).toBe(-100);
  });

  it('rejects deltas on non-numeric values', () => {
    expect(() => applyEffect(makeWorld(), { effects: { 'DEU.alignment': 1 } }, src)).toThrow('"DEU.alignment" is not a numeric value');
  });

  it('rejects unknown countries', () => {
    expect(() => applyEffect(makeWorld(), { effects: { 'FRA.economy': 1 } }, src)).toThrow('Unknown country "FRA"');
  });

  it('sets flags once, sorted, and records their source', () => {
    const w1 = applyEffect(makeWorld({ date: '1948-06' }), { setFlags: ['b', 'a'] }, src);
    expect(w1.flags).toEqual(['a', 'b']);
    expect(w1.flagSources.a).toEqual({ eventId: 'e1', optionId: 'o1', setAt: '1948-06' });
    const w2 = applyEffect({ ...w1, date: '1949-01' }, { setFlags: ['a'] }, { eventId: 'e2', optionId: 'o2' });
    expect(w2.flags).toEqual(['a', 'b']);
    expect(w2.flagSources.a?.eventId).toBe('e1');
  });

  it('clears flags and their source', () => {
    const w = applyEffect(applyEffect(makeWorld(), { setFlags: ['a'] }, src), { clearFlags: ['a'] }, src);
    expect(w.flags).toEqual([]);
    expect(w.flagSources.a).toBeUndefined();
  });

  it('patches countries', () => {
    const w = applyEffect(makeWorld(), { setCountry: { DEU: { alignment: 'west', alignmentStrength: 60 } } }, src);
    expect(w.countries.DEU.alignment).toBe('west');
    expect(w.countries.DEU.alignmentStrength).toBe(60);
  });

  it('starts, escalates and ends wars', () => {
    let w = applyEffect(makeWorld({ date: '1950-06' }), { startWar: { id: 'korea', sides: [['USA'], ['SUN']] } }, src);
    expect(w.wars).toEqual([{ id: 'korea', sides: [['USA'], ['SUN']], start: '1950-06', casualties: 0 }]);
    w = applyEffect(w, { addCasualties: { korea: 1000 } }, src);
    expect(w.wars[0]?.casualties).toBe(1000);
    w = applyEffect({ ...w, date: '1953-07' }, { endWar: 'korea' }, src);
    expect(w.wars[0]?.end).toBe('1953-07');
    expect(() => applyEffect(w, { startWar: { id: 'korea', sides: [['USA'], ['SUN']] } }, src)).toThrow('War "korea" already exists');
  });

  it('does not mutate its input', () => {
    const before = makeWorld();
    applyEffect(before, { effects: { 'world.tension': 10 }, setFlags: ['x'] }, src);
    expect(before.world.tension).toBe(30);
    expect(before.flags).toEqual([]);
  });
});

describe('delayed effects', () => {
  it('schedules later effects relative to the current date', () => {
    const w = scheduleLater(makeWorld({ date: '1948-06' }), [{ in: '12m', setFlags: ['nato_early'] }], src);
    expect(w.pending).toEqual([{ due: '1949-06', effect: { setFlags: ['nato_early'] }, eventId: 'e1', optionId: 'o1' }]);
  });

  it('applies due effects in date order and advances the date', () => {
    let w = makeWorld({ date: '1948-06' });
    w = scheduleLater(w, [{ in: '6m', effects: { 'world.tension': 10 } }, { in: '2m', setFlags: ['a'] }, { in: '2y', setFlags: ['far'] }], src);
    const after = applyDue(w, '1948-12');
    expect(after.date).toBe('1948-12');
    expect(after.world.tension).toBe(40);
    expect(after.flagSources.a?.setAt).toBe('1948-08');
    expect(after.pending.map((p) => p.due)).toEqual(['1950-06']);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/effects`.

- [ ] **Step 3: Implement**

`projects/engine/src/effects.ts`:
```ts
import type { Effect, LaterEffect, WorldState } from './types';
import { parsePath, isNumericPath, clone, clamp, EngineError, type NumericCountryKey } from './state';
import { addMonths, compareYM, parseDuration, type YearMonth } from './time';

export interface EffectSource {
  eventId: string;
  optionId: string;
}

export function applyEffect(world: WorldState, effect: Effect, source: EffectSource): WorldState {
  const w = clone(world);

  for (const [path, delta] of Object.entries(effect.effects ?? {})) {
    const p = parsePath(path);
    if (!isNumericPath(p)) throw new EngineError(`"${path}" is not a numeric value`);
    if (p.kind === 'world') {
      w.world[p.key] = clamp(w.world[p.key] + delta, 0, 100);
    } else if (p.kind === 'relation') {
      w.relations[p.key] = clamp((w.relations[p.key] ?? 0) + delta, -100, 100);
    } else {
      const c = w.countries[p.country];
      if (!c) throw new EngineError(`Unknown country "${p.country}"`);
      const key = p.key as NumericCountryKey;
      c[key] = clamp(c[key] + delta, 0, 100);
    }
  }

  for (const flag of effect.setFlags ?? []) {
    if (!w.flags.includes(flag)) {
      w.flags.push(flag);
      w.flags.sort();
      w.flagSources[flag] = { ...source, setAt: w.date };
    }
  }

  for (const flag of effect.clearFlags ?? []) {
    w.flags = w.flags.filter((f) => f !== flag);
    delete w.flagSources[flag];
  }

  for (const [id, patch] of Object.entries(effect.setCountry ?? {})) {
    const c = w.countries[id];
    if (!c) throw new EngineError(`Unknown country "${id}"`);
    Object.assign(c, patch);
  }

  if (effect.startWar) {
    const { id, sides, casualties } = effect.startWar;
    if (w.wars.some((war) => war.id === id)) throw new EngineError(`War "${id}" already exists`);
    w.wars.push({ id, sides, start: w.date, casualties: casualties ?? 0 });
  }

  for (const [id, amount] of Object.entries(effect.addCasualties ?? {})) {
    const war = w.wars.find((x) => x.id === id);
    if (!war) throw new EngineError(`Unknown war "${id}"`);
    war.casualties += amount;
  }

  if (effect.endWar) {
    const war = w.wars.find((x) => x.id === effect.endWar);
    if (!war) throw new EngineError(`Unknown war "${effect.endWar}"`);
    war.end = w.date;
  }

  return w;
}

export function scheduleLater(world: WorldState, later: LaterEffect[], source: EffectSource): WorldState {
  const w = clone(world);
  for (const item of later) {
    const { in: delay, ...effect } = item;
    w.pending.push({ due: addMonths(w.date, parseDuration(delay)), effect, ...source });
  }
  return w;
}

/** Apply every pending effect due on or before `upTo`, in date order, then move the clock to `upTo`. */
export function applyDue(world: WorldState, upTo: YearMonth): WorldState {
  const due = world.pending.filter((p) => compareYM(p.due, upTo) <= 0).sort((a, b) => compareYM(a.due, b.due));
  let w = clone(world);
  w.pending = w.pending.filter((p) => compareYM(p.due, upTo) > 0);
  for (const p of due) {
    if (compareYM(p.due, w.date) > 0) w.date = p.due;
    w = applyEffect(w, p.effect, { eventId: p.eventId, optionId: p.optionId });
  }
  if (compareYM(upTo, w.date) > 0) w.date = upTo;
  return w;
}
```

Append to `projects/engine/src/index.ts`:
```ts
export * from './effects';
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): apply effects and delayed effects

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Event scheduling and test content

**Files:**
- Create: `projects/engine/src/content.ts`, `projects/engine/src/scheduler.ts`
- Create: `projects/engine/test/fixture-content.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/scheduler.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: `getPhase(content: ContentBundle, id: number): PhaseDef`; `getEvent(content: ContentBundle, id: string): EventDef`; `eligibleAt(world: WorldState, content: ContentBundle, date: YearMonth): EventDef[]` (before slot resolution); `resolveSlots(events: EventDef[]): EventDef[]`; `interface NextEvent { event: EventDef; world: WorldState }`; `findNextEvent(world: WorldState, content: ContentBundle): NextEvent | null`. The `world` returned in `NextEvent` has its clock moved to the event's month and all due delayed effects applied; pass **that** world to `choose()`.
- Test helpers: `makeEvent(p: Partial<EventDef> & { id: string }): EventDef`; `fixtureContent: ContentBundle`.

The test phase in `fixtureContent` (1945-09 to 1946-12):
- **Historical path:** `occupation_policy:rebuild` (1945-09) sets `germany_divided` and schedules `marshall_aid` in 6 months → `berlin_crisis:airlift` (1946-03, priority 10) → `marshall_echo:accept` (1946-03).
- **Diverged path:** `occupation_policy:pastoralize` sets `germany_neutral`, drops DEU stability to 10 → systemic `stability_crisis_deu` fires the same month → the variant `neutrality_talks` (same slot as `berlin_crisis`) fires in 1946-03.

- [ ] **Step 1: Create the fixture content**

`projects/engine/test/fixture-content.ts`:
```ts
import type { ContentBundle, EventDef } from '../src/types';
import { makeWorld } from './fixtures';

export function makeEvent(p: Partial<EventDef> & { id: string }): EventDef {
  return {
    type: 'anchor',
    phase: 1,
    window: { from: '1945-09', to: '1946-12' },
    title: p.id,
    summary: `Summary of ${p.id}`,
    sources: [],
    review: { status: 'draft' },
    options: [{ id: 'ok', label: 'OK', description: 'Continue', plausibility: 'real', outcomeText: 'Done', historical: true }],
    ...p,
  };
}

const start = makeWorld();

export const fixtureContent: ContentBundle = {
  version: 'test-1',
  phases: [
    {
      id: 1,
      name: 'Test phase',
      start: '1945-09',
      end: '1946-12',
      historicalStart: { countries: start.countries, world: start.world, flags: [], relations: start.relations, wars: [] },
    },
  ],
  countries: [
    { id: 'USA', name: 'United States' },
    { id: 'SUN', name: 'Soviet Union' },
    { id: 'DEU', name: 'Germany' },
  ],
  flags: ['germany_divided', 'germany_neutral', 'marshall_aid', 'marshall_plan', 'berlin_airlift', 'berlin_convoy', 'nato_early', 'neutral_germany_treaty'].map(
    (id) => ({ id, description: id.replace(/_/g, ' ') }),
  ),
  codex: [],
  events: [
    makeEvent({
      id: 'occupation_policy',
      window: { from: '1945-09', to: '1945-12' },
      decider: 'USA',
      options: [
        {
          id: 'rebuild', label: 'Rebuild Germany', description: 'Restore industry.', historical: true, plausibility: 'real', outcomeText: 'Recovery begins.',
          effects: { 'DEU.economy': 10 }, setFlags: ['germany_divided'], later: [{ in: '6m', setFlags: ['marshall_aid'] }],
        },
        {
          id: 'pastoralize', label: 'Deindustrialize Germany', description: 'The Morgenthau Plan.', plausibility: 'real', outcomeText: 'Industry is dismantled.',
          effects: { 'DEU.economy': -20, 'DEU.stability': -30, 'world.tension': -5 }, setFlags: ['germany_neutral'],
        },
      ],
    }),
    makeEvent({
      id: 'berlin_crisis',
      slot: 'berlin',
      priority: 10,
      window: { from: '1946-03', to: '1946-09' },
      requires: { flag: 'germany_divided' },
      decider: 'USA',
      options: [
        { id: 'airlift', label: 'Airlift', description: 'Fly in supplies.', historical: true, plausibility: 'real', outcomeText: 'Planes land.', effects: { 'world.tension': 5 }, setFlags: ['berlin_airlift'] },
        {
          id: 'convoy', label: 'Armed convoy', description: 'Force the road open.', plausibility: 'real', outcomeText: 'Tension spikes.',
          effects: { 'world.tension': 15 }, setFlags: ['berlin_convoy'], later: [{ in: '3m', setFlags: ['nato_early'] }],
        },
      ],
    }),
    makeEvent({
      id: 'neutrality_talks',
      type: 'variant',
      slot: 'berlin',
      window: { from: '1946-03', to: '1946-09' },
      requires: { flag: 'germany_neutral' },
      decider: 'SUN',
      options: [
        { id: 'accept_neutrality', label: 'Accept', description: 'Sign the treaty.', plausibility: 'speculative', outcomeText: 'Germany is neutral.', effects: { 'world.tension': -10 }, setFlags: ['neutral_germany_treaty'] },
        { id: 'refuse', label: 'Refuse', description: 'Walk away.', plausibility: 'speculative', outcomeText: 'Talks collapse.', effects: { 'world.tension': 10 } },
      ],
    }),
    makeEvent({
      id: 'marshall_echo',
      type: 'echo',
      window: { from: '1946-01', to: '1946-12' },
      requires: { flag: 'marshall_aid' },
      options: [{ id: 'accept', label: 'Accept aid', description: 'Take the aid.', historical: true, plausibility: 'real', outcomeText: 'Aid arrives.', effects: { 'DEU.economy': 15 }, setFlags: ['marshall_plan'] }],
    }),
    makeEvent({
      id: 'stability_crisis_deu',
      type: 'systemic',
      requires: { var: 'DEU.stability', lte: 20 },
      decider: 'USA',
      options: [
        { id: 'send_aid', label: 'Send aid', description: 'Emergency aid.', plausibility: 'speculative', outcomeText: 'Order returns.', effects: { 'DEU.stability': 15, 'USA.economy': -5 } },
        { id: 'ignore', label: 'Ignore', description: 'Do nothing.', plausibility: 'speculative', outcomeText: 'Unrest grows.', effects: { 'DEU.freedom': -10 } },
      ],
    }),
  ],
};
```

- [ ] **Step 2: Write the failing test**

`projects/engine/test/scheduler.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { eligibleAt, resolveSlots, findNextEvent } from '../src/scheduler';
import { getPhase, getEvent } from '../src/content';
import { makeWorld } from './fixtures';
import { fixtureContent, makeEvent } from './fixture-content';

describe('content lookups', () => {
  it('finds phases and events or throws', () => {
    expect(getPhase(fixtureContent, 1).name).toBe('Test phase');
    expect(() => getPhase(fixtureContent, 9)).toThrow('Unknown phase 9');
    expect(getEvent(fixtureContent, 'berlin_crisis').slot).toBe('berlin');
    expect(() => getEvent(fixtureContent, 'nope')).toThrow('Unknown event "nope"');
  });
});

describe('resolveSlots', () => {
  it('keeps the most specific event per slot and all unslotted events', () => {
    const a = makeEvent({ id: 'a', slot: 's', requires: { flag: 'x' } });
    const b = makeEvent({ id: 'b', slot: 's', requires: { all: [{ flag: 'x' }, { flag: 'y' }] } });
    const c = makeEvent({ id: 'c' });
    expect(resolveSlots([a, b, c]).map((e) => e.id).sort()).toEqual(['b', 'c']);
  });
  it('breaks specificity ties by id', () => {
    const a = makeEvent({ id: 'a', slot: 's' });
    const b = makeEvent({ id: 'b', slot: 's' });
    expect(resolveSlots([b, a]).map((e) => e.id)).toEqual(['a']);
  });
});

describe('eligibleAt', () => {
  it('returns every matching event before slot resolution', () => {
    const w = makeWorld({ date: '1946-03', flags: ['germany_divided', 'germany_neutral'], firedEvents: ['occupation_policy'] });
    expect(eligibleAt(w, fixtureContent, '1946-03').map((e) => e.id).sort()).toEqual(['berlin_crisis', 'neutrality_talks']);
  });
});

describe('findNextEvent', () => {
  it('starts with the first event of the phase', () => {
    const next = findNextEvent(makeWorld(), fixtureContent);
    expect(next?.event.id).toBe('occupation_policy');
    expect(next?.world.date).toBe('1945-09');
  });

  it('skips ahead to the next eligible month and applies due effects first', () => {
    const w = makeWorld({
      date: '1945-10',
      flags: ['germany_divided'],
      firedEvents: ['occupation_policy'],
      pending: [{ due: '1946-03', effect: { setFlags: ['marshall_aid'] }, eventId: 'occupation_policy', optionId: 'rebuild' }],
    });
    const next = findNextEvent(w, fixtureContent);
    expect(next?.event.id).toBe('berlin_crisis'); // priority 10 beats marshall_echo
    expect(next?.world.date).toBe('1946-03');
    expect(next?.world.flags).toContain('marshall_aid');
    expect(next?.world.pending).toEqual([]);
  });

  it('picks the variant that matches the world', () => {
    const w = makeWorld({ date: '1945-10', flags: ['germany_neutral'], firedEvents: ['occupation_policy'] });
    expect(findNextEvent(w, fixtureContent)?.event.id).toBe('neutrality_talks');
  });

  it('does not fire a second event from a slot that already fired', () => {
    const w = makeWorld({ date: '1946-03', flags: ['germany_divided', 'germany_neutral'], firedEvents: ['occupation_policy', 'berlin_crisis'], firedSlots: ['berlin'] });
    expect(findNextEvent(w, fixtureContent)).toBeNull();
  });

  it('lets windows expire', () => {
    const w = makeWorld({ date: '1946-10', flags: ['germany_divided'], firedEvents: ['occupation_policy'] });
    expect(findNextEvent(w, fixtureContent)).toBeNull();
  });

  it('fires systemic events when a threshold is crossed', () => {
    const w = makeWorld({ firedEvents: ['occupation_policy'] });
    w.countries.DEU.stability = 10;
    expect(findNextEvent(w, fixtureContent)?.event.id).toBe('stability_crisis_deu');
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/scheduler`.

- [ ] **Step 4: Implement**

`projects/engine/src/content.ts`:
```ts
import type { ContentBundle, EventDef, PhaseDef } from './types';
import { EngineError } from './state';

export function getPhase(content: ContentBundle, id: number): PhaseDef {
  const phase = content.phases.find((p) => p.id === id);
  if (!phase) throw new EngineError(`Unknown phase ${id}`);
  return phase;
}

export function getEvent(content: ContentBundle, id: string): EventDef {
  const event = content.events.find((e) => e.id === id);
  if (!event) throw new EngineError(`Unknown event "${id}"`);
  return event;
}
```

`projects/engine/src/scheduler.ts`:
```ts
import type { ContentBundle, EventDef, WorldState } from './types';
import { evaluate, specificity } from './conditions';
import { applyDue } from './effects';
import { getPhase } from './content';
import { compareYM, fromIndex, toIndex, type YearMonth } from './time';

export interface NextEvent {
  event: EventDef;
  world: WorldState;
}

/** Events that could fire on `date` in this world, before slots are resolved. */
export function eligibleAt(world: WorldState, content: ContentBundle, date: YearMonth): EventDef[] {
  return content.events.filter(
    (e) =>
      e.phase === world.phase &&
      !world.firedEvents.includes(e.id) &&
      !(e.slot !== undefined && world.firedSlots.includes(e.slot)) &&
      compareYM(e.window.from, date) <= 0 &&
      compareYM(date, e.window.to) <= 0 &&
      evaluate(e.requires, world),
  );
}

/** Keep all unslotted events, and for each slot only its most specific event (ties: lowest id). */
export function resolveSlots(events: EventDef[]): EventDef[] {
  const result: EventDef[] = [];
  const bySlot = new Map<string, EventDef[]>();
  for (const e of events) {
    if (e.slot === undefined) result.push(e);
    else bySlot.set(e.slot, [...(bySlot.get(e.slot) ?? []), e]);
  }
  for (const group of bySlot.values()) {
    const sorted = [...group].sort((a, b) => specificity(b.requires) - specificity(a.requires) || a.id.localeCompare(b.id));
    result.push(sorted[0] as EventDef);
  }
  return result;
}

function byPriority(a: EventDef, b: EventDef): number {
  return (b.priority ?? 0) - (a.priority ?? 0) || a.id.localeCompare(b.id);
}

/** Walk month by month from the world's date to the phase end and return the first event to fire. */
export function findNextEvent(world: WorldState, content: ContentBundle): NextEvent | null {
  const phase = getPhase(content, world.phase);
  let w = world;
  for (let m = toIndex(world.date); m <= toIndex(phase.end); m++) {
    const date = fromIndex(m);
    w = applyDue(w, date);
    const ready = resolveSlots(eligibleAt(w, content, date)).sort(byPriority);
    const first = ready[0];
    if (first) return { event: first, world: w };
  }
  return null;
}
```

Append to `projects/engine/src/index.ts`:
```ts
export * from './content';
export * from './scheduler';
```

- [ ] **Step 5: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): schedule events with slots, windows and priorities

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Choices, phases and replay

**Files:**
- Create: `projects/engine/src/game.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/game.test.ts`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: `createWorld(content: ContentBundle, phaseId: number, previous?: WorldState): WorldState`; `choose(world: WorldState, event: EventDef, optionId: string): WorldState`; `historicalOption(event: EventDef): OptionDef` (the `historical: true` option, else the first); `endPhase(world: WorldState, content: ContentBundle): WorldState`; `interface Choice { eventId: string; optionId: string }`; `interface ReplayResult { world: WorldState; applied: number; finished: boolean; error?: string }`; `replay(content: ContentBundle, start: WorldState, choices: Choice[]): ReplayResult`.

- [ ] **Step 1: Write the failing test**

`projects/engine/test/game.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createWorld, choose, historicalOption, endPhase, replay } from '../src/game';
import { getEvent } from '../src/content';
import type { ContentBundle } from '../src/types';
import { fixtureContent } from './fixture-content';

const HISTORICAL = [
  { eventId: 'occupation_policy', optionId: 'rebuild' },
  { eventId: 'berlin_crisis', optionId: 'airlift' },
  { eventId: 'marshall_echo', optionId: 'accept' },
];

describe('createWorld', () => {
  it('builds the historical starting world', () => {
    const w = createWorld(fixtureContent, 1);
    expect(w.date).toBe('1945-09');
    expect(w.phase).toBe(1);
    expect(w.countries.DEU.economy).toBe(20);
    expect(w.log).toEqual([]);
  });

  it('continues from a previous phase', () => {
    const content: ContentBundle = {
      ...fixtureContent,
      phases: [...fixtureContent.phases, { ...fixtureContent.phases[0]!, id: 2, name: 'Phase 2', start: '1947-01', end: '1947-12' }],
    };
    const prev = { ...createWorld(content, 1), flags: ['germany_divided'], date: '1946-12' };
    const w = createWorld(content, 2, prev);
    expect(w.phase).toBe(2);
    expect(w.date).toBe('1947-01');
    expect(w.flags).toEqual(['germany_divided']);
    expect(() => createWorld(content, 2, { ...prev, phase: 2 })).toThrow('Phase 2 can only continue from phase 1');
  });

  it('throws on unknown phases', () => {
    expect(() => createWorld(fixtureContent, 7)).toThrow('Unknown phase 7');
  });
});

describe('choose', () => {
  it('applies the option, logs it and marks the event and slot as fired', () => {
    const w0 = { ...createWorld(fixtureContent, 1), date: '1946-03', flags: ['germany_divided'] };
    const w = choose(w0, getEvent(fixtureContent, 'berlin_crisis'), 'convoy');
    expect(w.world.tension).toBe(45);
    expect(w.flags).toContain('berlin_convoy');
    expect(w.pending).toHaveLength(1);
    expect(w.log).toEqual([{ date: '1946-03', eventId: 'berlin_crisis', optionId: 'convoy' }]);
    expect(w.firedEvents).toEqual(['berlin_crisis']);
    expect(w.firedSlots).toEqual(['berlin']);
  });

  it('rejects unknown options', () => {
    expect(() => choose(createWorld(fixtureContent, 1), getEvent(fixtureContent, 'berlin_crisis'), 'nuke')).toThrow(
      'Event "berlin_crisis" has no option "nuke"',
    );
  });
});

describe('historicalOption', () => {
  it('returns the historical option, else the first', () => {
    expect(historicalOption(getEvent(fixtureContent, 'berlin_crisis')).id).toBe('airlift');
    expect(historicalOption(getEvent(fixtureContent, 'neutrality_talks')).id).toBe('accept_neutrality');
  });
});

describe('endPhase', () => {
  it('applies remaining due effects and moves to the phase end', () => {
    const w = endPhase(
      { ...createWorld(fixtureContent, 1), pending: [{ due: '1946-06', effect: { setFlags: ['nato_early'] }, eventId: 'x', optionId: 'y' }] },
      fixtureContent,
    );
    expect(w.date).toBe('1946-12');
    expect(w.flags).toContain('nato_early');
  });
});

describe('replay', () => {
  it('replays the historical path to the end of the phase', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), HISTORICAL);
    expect(r.error).toBeUndefined();
    expect(r.applied).toBe(3);
    expect(r.finished).toBe(true);
    expect(r.world.log.map((l) => `${l.date} ${l.eventId}:${l.optionId}`)).toEqual([
      '1945-09 occupation_policy:rebuild',
      '1946-03 berlin_crisis:airlift',
      '1946-03 marshall_echo:accept',
    ]);
  });

  it('is deterministic', () => {
    const a = replay(fixtureContent, createWorld(fixtureContent, 1), HISTORICAL);
    const b = replay(fixtureContent, createWorld(fixtureContent, 1), HISTORICAL);
    expect(a).toEqual(b);
  });

  it('stops at the last valid choice when the save does not match the content', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [HISTORICAL[0]!, { eventId: 'marshall_echo', optionId: 'accept' }]);
    expect(r.applied).toBe(1);
    expect(r.error).toBe('Choice 2: expected event "berlin_crisis" but the save has "marshall_echo"');
    expect(r.world.log).toHaveLength(1);
  });

  it('reports unknown options', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [{ eventId: 'occupation_policy', optionId: 'annex' }]);
    expect(r.applied).toBe(0);
    expect(r.error).toBe('Choice 1: event "occupation_policy" has no option "annex"');
  });

  it('reports choices after the end of the phase', () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), [...HISTORICAL, { eventId: 'extra', optionId: 'x' }]);
    expect(r.applied).toBe(3);
    expect(r.error).toBe('Choice 4 (extra) comes after the end of the phase');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/game`.

- [ ] **Step 3: Implement**

`projects/engine/src/game.ts`:
```ts
import type { ContentBundle, EventDef, OptionDef, WorldState } from './types';
import { applyEffect, applyDue, scheduleLater } from './effects';
import { findNextEvent } from './scheduler';
import { getPhase } from './content';
import { clone, EngineError } from './state';

export interface Choice {
  eventId: string;
  optionId: string;
}

export interface ReplayResult {
  world: WorldState;
  applied: number;
  finished: boolean;
  error?: string;
}

export function createWorld(content: ContentBundle, phaseId: number, previous?: WorldState): WorldState {
  const phase = getPhase(content, phaseId);
  if (previous) {
    if (previous.phase !== phaseId - 1) {
      throw new EngineError(`Phase ${phaseId} can only continue from phase ${phaseId - 1}`);
    }
    return { ...clone(previous), date: phase.start, phase: phase.id };
  }
  const init = clone(phase.historicalStart);
  return {
    date: phase.start,
    phase: phase.id,
    countries: init.countries,
    world: init.world,
    flags: [...init.flags].sort(),
    flagSources: {},
    relations: init.relations,
    wars: init.wars,
    pending: [],
    log: [],
    firedEvents: [],
    firedSlots: [],
  };
}

export function historicalOption(event: EventDef): OptionDef {
  return event.options.find((o) => o.historical) ?? (event.options[0] as OptionDef);
}

export function choose(world: WorldState, event: EventDef, optionId: string): WorldState {
  const option = event.options.find((o) => o.id === optionId);
  if (!option) throw new EngineError(`Event "${event.id}" has no option "${optionId}"`);
  const source = { eventId: event.id, optionId };
  let w = applyEffect(world, option, source);
  w = scheduleLater(w, option.later ?? [], source);
  w.log.push({ date: w.date, eventId: event.id, optionId });
  w.firedEvents.push(event.id);
  if (event.slot !== undefined) w.firedSlots.push(event.slot);
  return w;
}

export function endPhase(world: WorldState, content: ContentBundle): WorldState {
  return applyDue(world, getPhase(content, world.phase).end);
}

export function replay(content: ContentBundle, start: WorldState, choices: Choice[]): ReplayResult {
  let w = start;
  for (let i = 0; i < choices.length; i++) {
    const choice = choices[i] as Choice;
    const next = findNextEvent(w, content);
    if (!next) {
      return { world: w, applied: i, finished: true, error: `Choice ${i + 1} (${choice.eventId}) comes after the end of the phase` };
    }
    if (next.event.id !== choice.eventId) {
      return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: expected event "${next.event.id}" but the save has "${choice.eventId}"` };
    }
    if (!next.event.options.some((o) => o.id === choice.optionId)) {
      return { world: w, applied: i, finished: false, error: `Choice ${i + 1}: event "${choice.eventId}" has no option "${choice.optionId}"` };
    }
    w = choose(next.world, next.event, choice.optionId);
  }
  return { world: w, applied: choices.length, finished: findNextEvent(w, content) === null };
}
```

Append to `projects/engine/src/index.ts`:
```ts
export * from './game';
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): make choices, start phases and replay saves

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Historical baseline, divergence and key divergences

**Files:**
- Create: `projects/engine/src/baseline.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/baseline.test.ts`

**Interfaces:**
- Consumes: Tasks 1–6.
- Produces: `runBaseline(content: ContentBundle, phaseId: number, until?: YearMonth): WorldState` (always from the phase's historical start); `divergence(player: WorldState, baseline: WorldState): number` (0–100); `interface FlagCause { eventId; eventTitle; optionId; optionLabel; setAt }`; `interface FlagDivergence { flag: string; description: string; kind: 'gained' | 'lost'; cause?: FlagCause }`; `interface DivergentChoice { date; eventId; eventTitle; chosenLabel; historicalLabel }`; `interface PhaseDiff { choices: DivergentChoice[]; flags: FlagDivergence[] }`; `keyDivergences(content: ContentBundle, player: WorldState, baseline: WorldState): PhaseDiff`.

Divergence formula: `round(100 × (0.6 × flagDiff + 0.4 × valueDiff))`, where `flagDiff` = flags present in exactly one world ÷ flags present in either (0 if none), and `valueDiff` = the mean of |Δ|/100 over the 3 world values and, per baseline country, its 4 core values plus 1 if the alignment differs (a country missing from the player's world counts as 1).

- [ ] **Step 1: Write the failing test**

`projects/engine/test/baseline.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { runBaseline, divergence, keyDivergences } from '../src/baseline';
import { createWorld, replay, endPhase } from '../src/game';
import { makeWorld } from './fixtures';
import { fixtureContent } from './fixture-content';

const DIVERGED = [
  { eventId: 'occupation_policy', optionId: 'pastoralize' },
  { eventId: 'stability_crisis_deu', optionId: 'send_aid' },
  { eventId: 'neutrality_talks', optionId: 'accept_neutrality' },
];

function playDiverged() {
  const r = replay(fixtureContent, createWorld(fixtureContent, 1), DIVERGED);
  expect(r.error).toBeUndefined();
  return endPhase(r.world, fixtureContent);
}

describe('runBaseline', () => {
  it('plays the whole phase with historical choices', () => {
    const w = runBaseline(fixtureContent, 1);
    expect(w.log.map((l) => `${l.eventId}:${l.optionId}`)).toEqual(['occupation_policy:rebuild', 'berlin_crisis:airlift', 'marshall_echo:accept']);
    expect(w.date).toBe('1946-12');
  });

  it('can stop at a date', () => {
    const w = runBaseline(fixtureContent, 1, '1945-12');
    expect(w.log.map((l) => l.eventId)).toEqual(['occupation_policy']);
    expect(w.date).toBe('1945-12');
  });
});

describe('divergence', () => {
  it('is 0 for identical worlds', () => {
    expect(divergence(makeWorld(), makeWorld())).toBe(0);
  });
  it('weights flags at 60%', () => {
    expect(divergence(makeWorld({ flags: ['a'] }), makeWorld({ flags: ['b'] }))).toBe(60);
  });
  it('weights values at 40%', () => {
    const player = makeWorld();
    player.world.tension = 80; // one of 18 compared values differs by 0.5
    expect(divergence(player, makeWorld())).toBe(1);
  });
  it('is above 0 for the diverged fixture path', () => {
    const d = divergence(playDiverged(), runBaseline(fixtureContent, 1));
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThanOrEqual(100);
  });
});

describe('keyDivergences', () => {
  it('lists non-historical choices and the flags they changed', () => {
    const diff = keyDivergences(fixtureContent, playDiverged(), runBaseline(fixtureContent, 1));
    expect(diff.choices).toEqual([
      { date: '1945-09', eventId: 'occupation_policy', eventTitle: 'occupation_policy', chosenLabel: 'Deindustrialize Germany', historicalLabel: 'Rebuild Germany' },
    ]);
    const gained = diff.flags.find((f) => f.flag === 'germany_neutral');
    expect(gained).toMatchObject({ kind: 'gained', description: 'germany neutral', cause: { eventId: 'occupation_policy', optionLabel: 'Deindustrialize Germany', setAt: '1945-09' } });
    const lost = diff.flags.find((f) => f.flag === 'germany_divided');
    expect(lost).toMatchObject({ kind: 'lost', cause: { eventId: 'occupation_policy', optionLabel: 'Rebuild Germany' } });
    expect(diff.flags.map((f) => f.flag).sort()).toEqual(
      ['berlin_airlift', 'germany_divided', 'germany_neutral', 'marshall_aid', 'marshall_plan', 'neutral_germany_treaty'].sort(),
    );
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/baseline`.

- [ ] **Step 3: Implement**

`projects/engine/src/baseline.ts`:
```ts
import type { ContentBundle, FlagSource, WorldState } from './types';
import { createWorld, choose, historicalOption, endPhase } from './game';
import { findNextEvent } from './scheduler';
import { applyDue } from './effects';
import { compareYM, type YearMonth } from './time';

export interface FlagCause {
  eventId: string;
  eventTitle: string;
  optionId: string;
  optionLabel: string;
  setAt: YearMonth;
}

export interface FlagDivergence {
  flag: string;
  description: string;
  kind: 'gained' | 'lost';
  cause?: FlagCause;
}

export interface DivergentChoice {
  date: YearMonth;
  eventId: string;
  eventTitle: string;
  chosenLabel: string;
  historicalLabel: string;
}

export interface PhaseDiff {
  choices: DivergentChoice[];
  flags: FlagDivergence[];
}

/** Play a phase from its historical start, always taking the historical option. */
export function runBaseline(content: ContentBundle, phaseId: number, until?: YearMonth): WorldState {
  let w = createWorld(content, phaseId);
  for (;;) {
    const next = findNextEvent(w, content);
    if (!next || (until !== undefined && compareYM(next.world.date, until) > 0)) break;
    w = choose(next.world, next.event, historicalOption(next.event).id);
  }
  return until !== undefined ? applyDue(w, until) : endPhase(w, content);
}

export function divergence(player: WorldState, baseline: WorldState): number {
  const a = new Set(player.flags);
  const b = new Set(baseline.flags);
  const union = new Set([...a, ...b]);
  const flagDiff = union.size === 0 ? 0 : [...union].filter((f) => a.has(f) !== b.has(f)).length / union.size;

  const diffs: number[] = [];
  for (const k of ['tension', 'nuclearRisk', 'decolonization'] as const) {
    diffs.push(Math.abs(player.world[k] - baseline.world[k]) / 100);
  }
  for (const [id, base] of Object.entries(baseline.countries)) {
    const p = player.countries[id];
    if (!p) {
      diffs.push(1);
      continue;
    }
    for (const k of ['stability', 'economy', 'military', 'freedom'] as const) {
      diffs.push(Math.abs(p[k] - base[k]) / 100);
    }
    diffs.push(p.alignment === base.alignment ? 0 : 1);
  }
  const valueDiff = diffs.length ? diffs.reduce((s, x) => s + x, 0) / diffs.length : 0;
  return Math.round(100 * (0.6 * flagDiff + 0.4 * valueDiff));
}

export function keyDivergences(content: ContentBundle, player: WorldState, baseline: WorldState): PhaseDiff {
  const choices: DivergentChoice[] = [];
  for (const entry of player.log) {
    const event = content.events.find((e) => e.id === entry.eventId);
    if (!event || event.phase !== player.phase) continue;
    const historical = event.options.find((o) => o.historical);
    if (!historical || historical.id === entry.optionId) continue;
    const chosen = event.options.find((o) => o.id === entry.optionId);
    choices.push({
      date: entry.date,
      eventId: event.id,
      eventTitle: event.title,
      chosenLabel: chosen?.label ?? entry.optionId,
      historicalLabel: historical.label,
    });
  }

  const describe = (flag: string) => content.flags.find((f) => f.id === flag)?.description ?? flag;
  const cause = (src: FlagSource | undefined): FlagCause | undefined => {
    if (!src) return undefined;
    const event = content.events.find((e) => e.id === src.eventId);
    const option = event?.options.find((o) => o.id === src.optionId);
    return {
      eventId: src.eventId,
      eventTitle: event?.title ?? src.eventId,
      optionId: src.optionId,
      optionLabel: option?.label ?? src.optionId,
      setAt: src.setAt,
    };
  };

  const inPlayer = new Set(player.flags);
  const inBaseline = new Set(baseline.flags);
  const flags: FlagDivergence[] = [
    ...player.flags
      .filter((f) => !inBaseline.has(f))
      .map((f) => ({ flag: f, description: describe(f), kind: 'gained' as const, cause: cause(player.flagSources[f]) })),
    ...baseline.flags
      .filter((f) => !inPlayer.has(f))
      .map((f) => ({ flag: f, description: describe(f), kind: 'lost' as const, cause: cause(baseline.flagSources[f]) })),
  ];

  return { choices, flags };
}
```

Append to `projects/engine/src/index.ts`:
```ts
export * from './baseline';
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): historical baseline, divergence and key divergences

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: World-indicator scores

**Files:**
- Create: `projects/engine/src/scoring.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/scoring.test.ts`

**Interfaces:**
- Consumes: `WorldState` (Task 2), `clamp` (Task 2).
- Produces: `type IndicatorKey = 'peace' | 'prosperity' | 'stability' | 'freedom' | 'nuclearRisk'`; `const INDICATOR_KEYS: IndicatorKey[]`; `const LOWER_IS_BETTER: IndicatorKey[]` (= `['nuclearRisk']`); `type Indicators = Record<IndicatorKey, number>`; `indicators(world: WorldState): Indicators`; `interface IndicatorComparison { key: IndicatorKey; player: number; history: number; verdict: 'better' | 'worse' | 'same' }`; `compareIndicators(player: Indicators, history: Indicators): IndicatorComparison[]`.

Formulas (all rounded, clamped 0–100; "weighted" = population-weighted mean over all countries):
- peace = 100 − 0.5 × tension − min(40, total war casualties ÷ 250,000) − 5 × active wars
- prosperity = weighted economy
- stability = weighted stability − 3 × active wars
- freedom = weighted freedom
- nuclearRisk = 0.7 × world.nuclearRisk + 6 × nuclear powers (lower is better)

- [ ] **Step 1: Write the failing test**

`projects/engine/test/scoring.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { indicators, compareIndicators } from '../src/scoring';
import { makeWorld } from './fixtures';

describe('indicators', () => {
  it('computes all five indicators for a peaceful world', () => {
    // population 375: economy (85*140+40*170+20*65)/375 = 53.3, stability 68.5, freedom 39.6
    expect(indicators(makeWorld())).toEqual({ peace: 85, prosperity: 53, stability: 69, freedom: 40, nuclearRisk: 20 });
  });

  it('lowers peace and stability during wars', () => {
    const w = makeWorld({ wars: [{ id: 'x', sides: [['USA'], ['SUN']], start: '1945-09', casualties: 1_000_000 }] });
    const i = indicators(w);
    expect(i.peace).toBe(76); // 100 - 15 - 4 - 5
    expect(i.stability).toBe(66); // 68.5 - 3
  });

  it('keeps counting casualties of ended wars, but not their active-war penalty', () => {
    const w = makeWorld({ wars: [{ id: 'x', sides: [['USA'], ['SUN']], start: '1945-09', end: '1946-01', casualties: 1_000_000 }] });
    expect(indicators(w).peace).toBe(81); // 100 - 15 - 4
  });
});

describe('compareIndicators', () => {
  it('marks each indicator better, worse or the same, inverting nuclear risk', () => {
    const history = { peace: 62, prosperity: 55, stability: 48, freedom: 44, nuclearRisk: 30 };
    const player = { peace: 71, prosperity: 51, stability: 48, freedom: 44, nuclearRisk: 41 };
    expect(compareIndicators(player, history)).toEqual([
      { key: 'peace', player: 71, history: 62, verdict: 'better' },
      { key: 'prosperity', player: 51, history: 55, verdict: 'worse' },
      { key: 'stability', player: 48, history: 48, verdict: 'same' },
      { key: 'freedom', player: 44, history: 44, verdict: 'same' },
      { key: 'nuclearRisk', player: 41, history: 30, verdict: 'worse' },
    ]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/scoring`.

- [ ] **Step 3: Implement**

`projects/engine/src/scoring.ts`:
```ts
import type { WorldState } from './types';
import { clamp } from './state';

export type IndicatorKey = 'peace' | 'prosperity' | 'stability' | 'freedom' | 'nuclearRisk';
export const INDICATOR_KEYS: IndicatorKey[] = ['peace', 'prosperity', 'stability', 'freedom', 'nuclearRisk'];
export const LOWER_IS_BETTER: IndicatorKey[] = ['nuclearRisk'];
export type Indicators = Record<IndicatorKey, number>;

export interface IndicatorComparison {
  key: IndicatorKey;
  player: number;
  history: number;
  verdict: 'better' | 'worse' | 'same';
}

function weighted(world: WorldState, key: 'economy' | 'stability' | 'freedom'): number {
  let total = 0;
  let sum = 0;
  for (const c of Object.values(world.countries)) {
    total += c.population;
    sum += c[key] * c.population;
  }
  return total ? sum / total : 0;
}

const score = (v: number) => Math.round(clamp(v, 0, 100));

export function indicators(world: WorldState): Indicators {
  const activeWars = world.wars.filter((w) => w.end === undefined).length;
  const casualties = world.wars.reduce((s, w) => s + w.casualties, 0);
  const nuclearPowers = Object.values(world.countries).filter((c) => c.nuclear).length;
  return {
    peace: score(100 - 0.5 * world.world.tension - Math.min(40, casualties / 250_000) - 5 * activeWars),
    prosperity: score(weighted(world, 'economy')),
    stability: score(weighted(world, 'stability') - 3 * activeWars),
    freedom: score(weighted(world, 'freedom')),
    nuclearRisk: score(0.7 * world.world.nuclearRisk + 6 * nuclearPowers),
  };
}

export function compareIndicators(player: Indicators, history: Indicators): IndicatorComparison[] {
  return INDICATOR_KEYS.map((key) => {
    const diff = player[key] - history[key];
    const signed = LOWER_IS_BETTER.includes(key) ? -diff : diff;
    return { key, player: player[key], history: history[key], verdict: signed === 0 ? 'same' : signed > 0 ? 'better' : 'worse' };
  });
}
```

Append to `projects/engine/src/index.ts`:
```ts
export * from './scoring';
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): world-indicator scores and comparison with history

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Save format, import/export and the repository interface

**Files:**
- Create: `projects/engine/src/save.ts`
- Modify: `projects/engine/src/index.ts`
- Test: `projects/engine/test/save.test.ts`

**Interfaces:**
- Consumes: `Choice`, `ReplayResult`, `createWorld`, `replay` (Task 6); `EngineError` (Task 2).
- Produces: `interface SaveGame { saveId; playerId; phase: number; startMode: 'continue' | 'historical'; previousSaveId?: string; contentVersion; choices: Choice[]; createdAt; updatedAt }`; `class SaveFormatError extends Error`; `parseSave(input: unknown): SaveGame`; `exportSave(save: SaveGame): string`; `importSave(text: string): SaveGame`; `interface SaveRepository { list(): Promise<SaveGame[]>; load(saveId: string): Promise<SaveGame | undefined>; save(game: SaveGame): Promise<void>; delete(saveId: string): Promise<void> }` (implemented by the app in plan 2, and by the backend later); `interface LoadedSave extends ReplayResult { versionMismatch: boolean }`; `loadSaveWorld(content: ContentBundle, save: SaveGame, previousWorld?: WorldState): LoadedSave`.

- [ ] **Step 1: Write the failing test**

`projects/engine/test/save.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parseSave, exportSave, importSave, loadSaveWorld, SaveFormatError, type SaveGame } from '../src/save';
import { fixtureContent } from './fixture-content';

const valid: SaveGame = {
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

describe('parseSave', () => {
  it('accepts a valid save', () => {
    expect(parseSave(JSON.parse(JSON.stringify(valid)))).toEqual(valid);
  });
  it.each([
    [{ ...valid, saveId: '' }, '"saveId" must be a non-empty string'],
    [{ ...valid, phase: 0 }, '"phase" must be a positive integer'],
    [{ ...valid, startMode: 'random' }, '"startMode" must be "continue" or "historical"'],
    [{ ...valid, choices: [{ eventId: 'x' }] }, 'Choice 1 is invalid'],
    [{ ...valid, phase: 2, startMode: 'continue' }, '"previousSaveId" is required when startMode is "continue"'],
    [{ ...valid, startMode: 'continue', previousSaveId: 's0' }, 'Phase 1 must start from history'],
    ['hello', 'A save must be a JSON object'],
  ])('rejects invalid saves (%#)', (input, message) => {
    expect(() => parseSave(input)).toThrow(SaveFormatError);
    expect(() => parseSave(input)).toThrow(message);
  });
});

describe('import and export', () => {
  it('round-trips', () => {
    expect(importSave(exportSave(valid))).toEqual(valid);
  });
  it('rejects text that is not JSON', () => {
    expect(() => importSave('not json')).toThrow('This file is not valid JSON');
  });
});

describe('loadSaveWorld', () => {
  it('rebuilds the world by replaying choices', () => {
    const loaded = loadSaveWorld(fixtureContent, valid);
    expect(loaded.finished).toBe(true);
    expect(loaded.versionMismatch).toBe(false);
    expect(loaded.world.flags).toContain('marshall_plan');
  });
  it('flags saves made with other content versions', () => {
    expect(loadSaveWorld(fixtureContent, { ...valid, contentVersion: 'old' }).versionMismatch).toBe(true);
  });
  it('needs the previous world to continue a phase', () => {
    expect(() => loadSaveWorld(fixtureContent, { ...valid, phase: 2, startMode: 'continue', previousSaveId: 's0' })).toThrow(
      'Save "s1" continues an earlier phase; pass that phase\'s final world',
    );
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/engine`
Expected: FAIL, cannot resolve `../src/save`.

- [ ] **Step 3: Implement**

`projects/engine/src/save.ts`:
```ts
import type { ContentBundle, WorldState } from './types';
import { createWorld, replay, type Choice, type ReplayResult } from './game';
import { EngineError } from './state';

export interface SaveGame {
  saveId: string;
  playerId: string;
  phase: number;
  startMode: 'continue' | 'historical';
  previousSaveId?: string;
  contentVersion: string;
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
  const saveId = str('saveId');
  const playerId = str('playerId');
  const phase = input.phase;
  if (typeof phase !== 'number' || !Number.isInteger(phase) || phase < 1) throw new SaveFormatError('"phase" must be a positive integer');
  const startMode = input.startMode;
  if (startMode !== 'continue' && startMode !== 'historical') throw new SaveFormatError('"startMode" must be "continue" or "historical"');
  const previousSaveId = input.previousSaveId;
  if (previousSaveId !== undefined && typeof previousSaveId !== 'string') throw new SaveFormatError('"previousSaveId" must be a string');
  if (startMode === 'continue' && phase === 1) throw new SaveFormatError('Phase 1 must start from history');
  if (startMode === 'continue' && !previousSaveId) throw new SaveFormatError('"previousSaveId" is required when startMode is "continue"');
  if (!Array.isArray(input.choices)) throw new SaveFormatError('"choices" must be a list');
  const choices = input.choices.map((c, i) => {
    if (!isObject(c) || typeof c.eventId !== 'string' || typeof c.optionId !== 'string') throw new SaveFormatError(`Choice ${i + 1} is invalid`);
    return { eventId: c.eventId, optionId: c.optionId };
  });
  return {
    saveId,
    playerId,
    phase,
    startMode,
    ...(previousSaveId ? { previousSaveId } : {}),
    contentVersion: str('contentVersion'),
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

export function loadSaveWorld(content: ContentBundle, save: SaveGame, previousWorld?: WorldState): LoadedSave {
  if (save.startMode === 'continue' && !previousWorld) {
    throw new EngineError(`Save "${save.saveId}" continues an earlier phase; pass that phase's final world`);
  }
  const start = createWorld(content, save.phase, save.startMode === 'continue' ? previousWorld : undefined);
  return { ...replay(content, start, save.choices), versionMismatch: save.contentVersion !== content.version };
}
```

Append to `projects/engine/src/index.ts`:
```ts
export * from './save';
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -w @geosim/engine && npm run typecheck`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/engine
git commit -m "feat(engine): save format, import/export and repository interface

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Golden replay tests

**Files:**
- Test: `projects/engine/test/replay.golden.test.ts`
- Create (generated): `projects/engine/test/__snapshots__/replay.golden.test.ts.snap`

**Interfaces:**
- Consumes: `createWorld`, `replay`, `endPhase` (Task 6); `runBaseline`, `divergence`, `keyDivergences` (Task 7); `indicators`, `compareIndicators` (Task 8); public entry `../src/index` (checks that the public API exports everything).

These tests lock in full outcomes. If a future change alters any outcome, the snapshot fails and the change has to be reviewed and the snapshot updated on purpose (`npx vitest run -u`).

- [ ] **Step 1: Write the test**

`projects/engine/test/replay.golden.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createWorld, replay, endPhase, runBaseline, divergence, keyDivergences, indicators, compareIndicators, type Choice } from '../src/index';
import { fixtureContent } from './fixture-content';

const PATHS: Record<string, Choice[]> = {
  historical: [
    { eventId: 'occupation_policy', optionId: 'rebuild' },
    { eventId: 'berlin_crisis', optionId: 'airlift' },
    { eventId: 'marshall_echo', optionId: 'accept' },
  ],
  convoy: [
    { eventId: 'occupation_policy', optionId: 'rebuild' },
    { eventId: 'berlin_crisis', optionId: 'convoy' },
    { eventId: 'marshall_echo', optionId: 'accept' },
  ],
  neutral: [
    { eventId: 'occupation_policy', optionId: 'pastoralize' },
    { eventId: 'stability_crisis_deu', optionId: 'ignore' },
    { eventId: 'neutrality_talks', optionId: 'refuse' },
  ],
};

describe.each(Object.entries(PATHS))('golden path: %s', (name, choices) => {
  const run = () => {
    const r = replay(fixtureContent, createWorld(fixtureContent, 1), choices);
    expect(r.error).toBeUndefined();
    expect(r.finished).toBe(true);
    return endPhase(r.world, fixtureContent);
  };

  it('produces the recorded end-of-phase world and report', () => {
    const world = run();
    const baseline = runBaseline(fixtureContent, 1);
    expect({
      world,
      indicators: compareIndicators(indicators(world), indicators(baseline)),
      divergence: divergence(world, baseline),
      diff: keyDivergences(fixtureContent, world, baseline),
    }).toMatchSnapshot();
  });

  it('is identical on every run', () => {
    expect(run()).toEqual(run());
  });

  if (name === 'historical') {
    it('matches the baseline exactly', () => {
      expect(divergence(run(), runBaseline(fixtureContent, 1))).toBe(0);
    });
  }
});
```

- [ ] **Step 2: Run it to record the snapshots**

Run: `npm test -w @geosim/engine`
Expected: PASS, with "3 snapshots written".

- [ ] **Step 3: Review the snapshot**

Open `projects/engine/test/__snapshots__/replay.golden.test.ts.snap` and check:
- `historical`: `divergence: 0`, every indicator verdict `"same"`, `diff.choices` empty.
- `convoy`: world tension 45, flags include `berlin_convoy` and `nato_early` (`setAt: "1946-06"`), peace verdict `"worse"`.
- `neutral`: flags include `germany_neutral`, no `germany_divided`, DEU freedom 20.

If anything differs, stop and investigate before continuing.

- [ ] **Step 4: Run again to confirm the snapshots match**

Run: `npm test -w @geosim/engine`
Expected: PASS, no snapshots written.

- [ ] **Step 5: Commit**

```bash
git add projects/engine/test
git commit -m "test(engine): golden replay snapshots for three paths

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Content tools package, schema and loader

**Files:**
- Modify: `package.json` (root: add workspace and scripts)
- Create: `tools/content/package.json`, `tools/content/tsconfig.json`
- Create: `tools/content/src/issues.ts`, `tools/content/src/schema.ts`, `tools/content/src/loader.ts`
- Create: `tools/content/test/helpers.ts`
- Test: `tools/content/test/loader.test.ts`

**Interfaces:**
- Consumes: engine types (`ContentBundle`, `EventDef`, `Condition`, …) via `@geosim/engine`.
- Produces: `interface Issue { level: 'error' | 'warning'; message: string; file?: string; eventId?: string }`; zod schemas `conditionSchema`, `eventFileSchema`, `phaseSchema`, `countriesFileSchema`, `flagsFileSchema`, `codexEntrySchema`, `manifestSchema`; `loadContent(dir: string): Promise<{ bundle: ContentBundle | null; issues: Issue[] }>` (`bundle` is `null` if any file failed to load).
- Test helpers: `VALID_FILES: Record<string, string>` (relative path → YAML); `writeContent(files: Record<string, string>): Promise<string>` (writes to a new temp dir, returns its path).

Content file formats:
- `manifest.yaml`: `{ version }`
- `countries.yaml`: `{ countries: [{ id, name }] }`
- `flags.yaml`: `{ flags: [{ id, description }] }`
- `phases/*.yaml`: one `PhaseDef`
- `events/phase<N>/*.yaml`: `{ events: [EventDef without phase] }`. The loader sets `phase` from the folder name.
- `codex/*.yaml`: one `CodexEntry`

- [ ] **Step 1: Register the workspace and create the package**

Replace the root `package.json` with:
```json
{
  "name": "geosim",
  "private": true,
  "type": "module",
  "workspaces": ["projects/engine", "tools/content"],
  "engines": { "node": ">=24" },
  "scripts": {
    "test": "npm run test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "content:check": "npm run check -w @geosim/content-tools",
    "content:build": "npm run build -w @geosim/content-tools"
  },
  "devDependencies": {
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

`tools/content/package.json`:
```json
{
  "name": "@geosim/content-tools",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json",
    "check": "tsx src/cli.ts check",
    "build": "tsx src/cli.ts build --production"
  },
  "dependencies": {
    "@geosim/engine": "*",
    "yaml": "2.9.1",
    "zod": "4.6.7"
  },
  "devDependencies": {
    "@types/node": "^24",
    "tsx": "4.23.16"
  }
}
```

`tools/content/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "types": ["node"] },
  "include": ["src", "test"]
}
```

Run: `npm install`
Expected: installs yaml, zod, tsx, @types/node; links `@geosim/engine`.

- [ ] **Step 2: Create the test helpers**

`tools/content/test/helpers.ts`:
```ts
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export async function writeContent(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'geosim-content-'));
  for (const [path, text] of Object.entries(files)) {
    const full = join(dir, path);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, text);
  }
  return dir;
}

export const VALID_FILES: Record<string, string> = {
  'manifest.yaml': 'version: 0.0.1-test\n',
  'countries.yaml': `countries:
  - { id: USA, name: United States }
  - { id: SUN, name: Soviet Union }
  - { id: DEU, name: Germany }
`,
  'flags.yaml': `flags:
  - { id: germany_divided, description: Germany is divided into Western and Soviet-run states }
  - { id: germany_neutral, description: Germany is unified and neutral }
  - { id: berlin_airlift, description: The Western powers supplied Berlin by air }
  - { id: berlin_convoy, description: The Western powers forced an armed convoy to Berlin }
  - { id: neutral_germany_treaty, description: A treaty guarantees a neutral Germany }
  - { id: never_set, description: A flag that no event sets }
`,
  'phases/phase1.yaml': `id: 1
name: Test phase
start: 1945-09
end: 1946-12
historicalStart:
  world: { tension: 30, nuclearRisk: 20, decolonization: 10 }
  flags: []
  relations: { "SUN:USA": 20 }
  wars: []
  countries:
    USA: { stability: 80, economy: 85, military: 90, freedom: 80, alignment: west, alignmentStrength: 100, government: democracy, population: 140, nuclear: true }
    SUN: { stability: 70, economy: 40, military: 95, freedom: 10, alignment: east, alignmentStrength: 100, government: communist, population: 170, nuclear: false }
    DEU: { stability: 40, economy: 20, military: 0, freedom: 30, alignment: nonaligned, alignmentStrength: 0, government: occupied, population: 65, nuclear: false }
`,
  'events/phase1/occupation_policy.yaml': `events:
  - id: occupation_policy
    type: anchor
    window: { from: 1945-09, to: 1945-12 }
    decider: USA
    location: { country: DEU, point: [10.4, 51.1] }
    title: The future of occupied Germany
    summary: The Allies must decide whether to rebuild Germany or strip its industry.
    context:
      whyNow: Germany surrendered in May 1945 and is divided into four occupation zones.
      actors: [Harry Truman, Henry Morgenthau Jr., James Byrnes]
    whatHappened: The United States moved toward rebuilding the western zones.
    sources:
      - { citation: Test source A }
      - { citation: Test source B }
    review: { status: ai-verified }
    options:
      - id: rebuild
        label: Rebuild Germany
        description: Restore German industry under Allied supervision.
        historical: true
        plausibility: real
        outcomeText: German recovery begins in the western zones.
        effects: { DEU.economy: 10 }
        setFlags: [germany_divided]
      - id: pastoralize
        label: Deindustrialize Germany
        description: Dismantle heavy industry, as the Morgenthau Plan proposed.
        proposedBy: Henry Morgenthau Jr.
        plausibility: real
        outcomeText: The economy collapses further, but the Allies stay united.
        effects: { DEU.economy: -20, world.tension: -5 }
        setFlags: [germany_neutral]
`,
  'events/phase1/berlin_crisis.yaml': `events:
  - id: berlin_crisis
    slot: berlin
    type: anchor
    priority: 10
    window: { from: 1946-03, to: 1946-09 }
    requires: { flag: germany_divided }
    decider: USA
    title: Berlin is cut off
    summary: Soviet forces block road and rail access to West Berlin.
    context:
      whyNow: A new currency in the western zones alarms Moscow.
      actors: [Harry Truman, Joseph Stalin, Lucius Clay]
    whatHappened: The Western powers supplied the city by air.
    sources:
      - { citation: Test source C }
      - { citation: Test source D }
    review: { status: draft }
    options:
      - id: airlift
        label: Organize an airlift
        description: Supply the city by air.
        historical: true
        plausibility: real
        outcomeText: Planes land in Berlin around the clock.
        effects: { world.tension: 5 }
        setFlags: [berlin_airlift]
      - id: convoy
        label: Force an armed convoy through
        description: Send an armed column down the autobahn.
        proposedBy: Lucius Clay
        plausibility: real
        outcomeText: Soviet troops block the convoy and tension spikes.
        effects: { world.tension: 15 }
        setFlags: [berlin_convoy]
  - id: neutrality_talks
    slot: berlin
    type: variant
    window: { from: 1946-03, to: 1946-09 }
    requires: { flag: germany_neutral }
    decider: SUN
    title: Talks on a neutral Germany
    summary: Moscow proposes a unified, neutral Germany.
    context:
      whyNow: With German industry dismantled, a neutral Germany seems possible.
      actors: [Joseph Stalin, Harry Truman]
    whatHappened: This did not happen; Germany was divided.
    sources:
      - { citation: Test source E }
    review: { status: draft }
    options:
      - id: accept_neutrality
        label: Accept neutrality
        description: Sign a treaty for a neutral Germany.
        plausibility: speculative
        outcomeText: Germany becomes neutral.
        effects: { world.tension: -10 }
        setFlags: [neutral_germany_treaty]
      - id: refuse
        label: Refuse
        description: Reject the proposal.
        plausibility: speculative
        outcomeText: Talks collapse.
        effects: { world.tension: 10 }
`,
  'codex/containment.yaml': `id: containment
title: Containment
kind: term
body: The US strategy of preventing the spread of Soviet influence.
`,
};
```

- [ ] **Step 3: Write the failing test**

`tools/content/test/loader.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { loadContent } from '../src/loader';
import { VALID_FILES, writeContent } from './helpers';

describe('loadContent', () => {
  it('loads a valid content folder', async () => {
    const { bundle, issues } = await loadContent(await writeContent(VALID_FILES));
    expect(issues).toEqual([]);
    expect(bundle?.version).toBe('0.0.1-test');
    expect(bundle?.phases.map((p) => p.id)).toEqual([1]);
    expect(bundle?.events.map((e) => [e.id, e.phase])).toEqual([
      ['berlin_crisis', 1],
      ['neutrality_talks', 1],
      ['occupation_policy', 1],
    ]);
    expect(bundle?.codex.map((c) => c.id)).toEqual(['containment']);
    expect(bundle?.events.find((e) => e.id === 'occupation_policy')?.options[0]?.effects).toEqual({ 'DEU.economy': 10 });
  });

  it('reports YAML syntax errors with the file name', async () => {
    const { bundle, issues } = await loadContent(await writeContent({ ...VALID_FILES, 'events/phase1/bad.yaml': 'events: [ {' }));
    expect(bundle).toBeNull();
    expect(issues[0]).toMatchObject({ level: 'error', file: 'events/phase1/bad.yaml' });
    expect(issues[0]?.message).toContain('YAML error');
  });

  it('reports schema errors', async () => {
    const broken = VALID_FILES['events/phase1/occupation_policy.yaml']!.replace('    title: The future of occupied Germany\n', '');
    const { bundle, issues } = await loadContent(await writeContent({ ...VALID_FILES, 'events/phase1/occupation_policy.yaml': broken }));
    expect(bundle).toBeNull();
    expect(issues[0]?.file).toBe('events/phase1/occupation_policy.yaml');
    expect(issues[0]?.message).toContain('title');
  });

  it('reports a missing manifest', async () => {
    const { 'manifest.yaml': _omit, ...rest } = VALID_FILES;
    const { bundle, issues } = await loadContent(await writeContent(rest));
    expect(bundle).toBeNull();
    expect(issues[0]).toMatchObject({ file: 'manifest.yaml' });
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `npm test -w @geosim/content-tools`
Expected: FAIL, cannot resolve `../src/loader`.

- [ ] **Step 5: Implement**

`tools/content/src/issues.ts`:
```ts
export interface Issue {
  level: 'error' | 'warning';
  message: string;
  file?: string;
  eventId?: string;
}
```

`tools/content/src/schema.ts`:
```ts
import { z } from 'zod';
import type { Condition, EventDef, PhaseDef, CodexEntry } from '@geosim/engine';

const ym = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'must be YYYY-MM');
const code = z.string().regex(/^[A-Z]{3}$/, 'must be a 3-letter country code');
const id = z.string().regex(/^[a-z0-9_]+$/, 'must be lower_snake_case');
const text = z.string().min(1);
const pct = z.number().min(0).max(100);
const alignment = z.enum(['west', 'east', 'nonaligned']);
const sides = z.tuple([z.array(code).min(1), z.array(code).min(1)]);

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.strictObject({ all: z.array(conditionSchema).min(1) }),
    z.strictObject({ any: z.array(conditionSchema).min(1) }),
    z.strictObject({ not: conditionSchema }),
    z.strictObject({ flag: id }),
    z
      .strictObject({
        var: z.string(),
        gte: z.number().optional(),
        lte: z.number().optional(),
        eq: z.union([z.number(), z.string(), z.boolean()]).optional(),
      })
      .refine((v) => v.gte !== undefined || v.lte !== undefined || v.eq !== undefined, 'a "var" condition needs gte, lte or eq'),
  ]),
);

const effectShape = {
  effects: z.record(z.string(), z.number()).optional(),
  setFlags: z.array(id).optional(),
  clearFlags: z.array(id).optional(),
  setCountry: z
    .record(
      code,
      z.strictObject({ alignment: alignment.optional(), alignmentStrength: pct.optional(), government: text.optional(), nuclear: z.boolean().optional() }),
    )
    .optional(),
  startWar: z.strictObject({ id, sides, casualties: z.number().min(0).optional() }).optional(),
  endWar: id.optional(),
  addCasualties: z.record(id, z.number().min(0)).optional(),
};

const sourceSchema = z.strictObject({ citation: text, url: z.url().optional(), accessed: z.string().optional() });

const optionSchema = z.strictObject({
  id,
  label: text,
  description: text,
  proposedBy: text.optional(),
  historical: z.boolean().optional(),
  plausibility: z.enum(['real', 'speculative']),
  plausibilityNote: text.optional(),
  outcomeText: text,
  later: z.array(z.strictObject({ in: z.string().regex(/^\d+(m|y)$/, 'must look like 12m or 2y'), ...effectShape })).optional(),
  ...effectShape,
});

export const eventSchema = z.strictObject({
  id,
  slot: id.optional(),
  type: z.enum(['anchor', 'variant', 'echo', 'systemic']),
  window: z.strictObject({ from: ym, to: ym }),
  priority: z.number().int().optional(),
  location: z.strictObject({ country: code.optional(), point: z.tuple([z.number(), z.number()]).optional() }).optional(),
  decider: code.optional(),
  requires: conditionSchema.optional(),
  title: text,
  summary: text,
  context: z.strictObject({ whyNow: text, actors: z.array(text).min(1), background: text.optional() }).optional(),
  historiansDebate: text.optional(),
  whatHappened: text.optional(),
  sources: z.array(sourceSchema),
  codexLinks: z.array(id).optional(),
  review: z.strictObject({ status: z.enum(['draft', 'ai-verified']), checkedAt: z.string().optional(), notes: z.string().optional() }),
  options: z.array(optionSchema).min(1),
});

export const eventFileSchema = z.strictObject({ events: z.array(eventSchema).min(1) });

const countryState = z.strictObject({
  stability: pct,
  economy: pct,
  military: pct,
  freedom: pct,
  alignment,
  alignmentStrength: pct,
  government: text,
  population: z.number().positive(),
  nuclear: z.boolean(),
});

export const phaseSchema = z.strictObject({
  id: z.number().int().min(1),
  name: text,
  start: ym,
  end: ym,
  historicalStart: z.strictObject({
    countries: z.record(code, countryState),
    world: z.strictObject({ tension: pct, nuclearRisk: pct, decolonization: pct }),
    flags: z.array(id),
    relations: z.record(z.string().regex(/^[A-Z]{3}:[A-Z]{3}$/, 'must look like SUN:USA'), z.number().min(-100).max(100)),
    wars: z.array(z.strictObject({ id, sides, start: ym, end: ym.optional(), casualties: z.number().min(0) })),
  }),
});

export const manifestSchema = z.strictObject({ version: text });
export const countriesFileSchema = z.strictObject({ countries: z.array(z.strictObject({ id: code, name: text })).min(1) });
export const flagsFileSchema = z.strictObject({ flags: z.array(z.strictObject({ id, description: text })) });
export const codexEntrySchema = z.strictObject({
  id,
  title: text,
  kind: z.enum(['person', 'term', 'organization', 'place']),
  body: text,
  sources: z.array(sourceSchema).optional(),
});

// Compile-time checks that the schemas match the engine's types.
export const _eventMatches = (e: z.infer<typeof eventSchema>): Omit<EventDef, 'phase'> => e;
export const _phaseMatches = (p: z.infer<typeof phaseSchema>): PhaseDef => p;
export const _codexMatches = (c: z.infer<typeof codexEntrySchema>): CodexEntry => c;
```

`tools/content/src/loader.ts`:
```ts
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import type { ContentBundle, EventDef, PhaseDef, CodexEntry } from '@geosim/engine';
import type { Issue } from './issues';
import { manifestSchema, countriesFileSchema, flagsFileSchema, phaseSchema, eventFileSchema, codexEntrySchema } from './schema';

async function listYaml(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith('.yaml')).sort();
  } catch {
    return [];
  }
}

async function listDirs(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch {
    return [];
  }
}

export async function loadContent(dir: string): Promise<{ bundle: ContentBundle | null; issues: Issue[] }> {
  const issues: Issue[] = [];

  async function read<T>(file: string, schema: z.ZodType<T>): Promise<T | undefined> {
    let raw: unknown;
    try {
      raw = parse(await readFile(join(dir, file), 'utf8'));
    } catch (e) {
      const err = e as NodeJS.ErrnoException;
      issues.push({ level: 'error', file, message: err.code === 'ENOENT' ? 'File is missing' : `YAML error: ${err.message}` });
      return undefined;
    }
    const result = schema.safeParse(raw);
    if (!result.success) {
      issues.push({ level: 'error', file, message: z.prettifyError(result.error) });
      return undefined;
    }
    return result.data;
  }

  const manifest = await read('manifest.yaml', manifestSchema);
  const countries = await read('countries.yaml', countriesFileSchema);
  const flags = await read('flags.yaml', flagsFileSchema);

  const phases: PhaseDef[] = [];
  for (const f of await listYaml(join(dir, 'phases'))) {
    const phase = await read(`phases/${f}`, phaseSchema);
    if (phase) phases.push(phase);
  }
  phases.sort((a, b) => a.id - b.id);

  const events: EventDef[] = [];
  for (const sub of await listDirs(join(dir, 'events'))) {
    const m = /^phase(\d+)$/.exec(sub);
    if (!m) {
      issues.push({ level: 'error', file: `events/${sub}`, message: 'Event folders must be named phase<N>' });
      continue;
    }
    for (const f of await listYaml(join(dir, 'events', sub))) {
      const file = await read(`events/${sub}/${f}`, eventFileSchema);
      for (const e of file?.events ?? []) events.push({ ...e, phase: Number(m[1]) });
    }
  }
  events.sort((a, b) => a.id.localeCompare(b.id));

  const codex: CodexEntry[] = [];
  for (const f of await listYaml(join(dir, 'codex'))) {
    const entry = await read(`codex/${f}`, codexEntrySchema);
    if (entry) codex.push(entry);
  }

  if (issues.length > 0 || !manifest || !countries || !flags) return { bundle: null, issues };
  return {
    bundle: { version: manifest.version, phases, events, flags: flags.flags, countries: countries.countries, codex },
    issues,
  };
}
```

- [ ] **Step 6: Run tests and typecheck**

Run: `npm test -w @geosim/content-tools && npm run typecheck`
Expected: 4 loader tests PASS; no type errors (this also proves the schemas match the engine types).

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tools/content
git commit -m "feat(content): content schema and YAML loader

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Content validator (references, rules, reachability, ambiguity)

**Files:**
- Create: `tools/content/src/explore.ts`, `tools/content/src/validate.ts`
- Test: `tools/content/test/validate.test.ts`

**Interfaces:**
- Consumes: `loadContent` (Task 11), `Issue` (Task 11); from `@geosim/engine`: `createWorld`, `findNextEvent`, `choose`, `historicalOption`, `eligibleAt`, `specificity`, `parsePath`, `isNumericPath`, `compareYM`, types.
- Produces: `interface Exploration { baselineFired: Set<string>; anyFired: Set<string>; ambiguities: string[]; errors: string[] }`; `explorePhase(content: ContentBundle, phaseId: number): Exploration` (runs the historical baseline plus every path that differs from it in exactly one choice); `validateContent(bundle: ContentBundle): Issue[]`.

Rules checked (all errors unless marked warning):
1. Duplicate ids for events, flags, countries, codex entries.
2. Every flag, country code, codex link and value path used anywhere exists and is valid; effect paths must be numeric.
3. Every country in `countries.yaml` appears in each phase's `historicalStart.countries`, and vice versa.
4. Phases: `start <= end`. Events: their phase exists, `window.from <= window.to`, window inside the phase.
5. Variants need a `slot`. Option ids are unique within an event.
6. Anchors: exactly one historical option, at least 2 sources. Anchors and variants: `context` and `whatHappened` present. Variants: at least 1 source.
7. If any of rules 1–6 failed, stop here (simulation would only produce noise).
8. Simulation: engine errors on explored paths; slot ambiguity (two events in one slot both eligible with the same highest specificity); anchors never reached by the baseline; (warning) events not reached on any explored path.

- [ ] **Step 1: Write the failing test**

`tools/content/test/validate.test.ts`:
```ts
import { describe, it, expect, beforeAll } from 'vitest';
import type { ContentBundle, EventDef } from '@geosim/engine';
import { loadContent } from '../src/loader';
import { validateContent } from '../src/validate';
import { VALID_FILES, writeContent } from './helpers';

let base: ContentBundle;

beforeAll(async () => {
  const { bundle } = await loadContent(await writeContent(VALID_FILES));
  if (!bundle) throw new Error('fixture content failed to load');
  base = bundle;
});

const edit = (fn: (b: ContentBundle) => void): ContentBundle => {
  const b = structuredClone(base);
  fn(b);
  return b;
};
const event = (b: ContentBundle, id: string): EventDef => {
  const e = b.events.find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};
const errors = (b: ContentBundle) => validateContent(b).filter((i) => i.level === 'error').map((i) => i.message);

describe('validateContent', () => {
  it('accepts valid content', () => {
    expect(validateContent(base)).toEqual([]);
  });

  it('rejects duplicate ids', () => {
    const b = edit((b) => b.events.push(structuredClone(event(b, 'occupation_policy'))));
    expect(errors(b)).toContain('Duplicate event id "occupation_policy"');
  });

  it('rejects unknown flags', () => {
    const b = edit((b) => event(b, 'berlin_crisis').options[0]!.setFlags!.push('nope'));
    expect(errors(b)).toContain('Option "airlift": unknown flag "nope"');
  });

  it('rejects unknown countries and non-numeric effect paths', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').options[0]!.effects = { 'FRA.economy': 1, 'DEU.alignment': 1 };
    });
    expect(errors(b)).toEqual(expect.arrayContaining(['Option "airlift": unknown country "FRA"', 'Option "airlift": "DEU.alignment" is not a numeric value']));
  });

  it('rejects invalid condition paths', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').requires = { var: 'world.prestige', gte: 1 };
    });
    expect(errors(b)).toContain('Requires: Invalid value path "world.prestige"');
  });

  it('requires countries in every phase start', () => {
    const b = edit((b) => b.countries.push({ id: 'FRA', name: 'France' }));
    expect(errors(b)).toContain('Phase 1: historicalStart is missing country "FRA"');
  });

  it('checks windows against the phase', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').window = { from: '1946-03', to: '1947-06' };
    });
    expect(errors(b)).toContain('Window 1946-03..1947-06 is outside phase 1 (1945-09..1946-12)');
  });

  it('requires a slot on variants', () => {
    const b = edit((b) => {
      delete event(b, 'neutrality_talks').slot;
    });
    expect(errors(b)).toContain('A variant needs a slot');
  });

  it('requires exactly one historical option and two sources on anchors', () => {
    const b = edit((b) => {
      const e = event(b, 'berlin_crisis');
      e.options[1]!.historical = true;
      e.sources = e.sources.slice(0, 1);
    });
    expect(errors(b)).toEqual(expect.arrayContaining(['An anchor needs exactly one historical option (found 2)', 'An anchor needs at least 2 sources (found 1)']));
  });

  it('requires context and whatHappened on anchors and variants', () => {
    const b = edit((b) => {
      delete event(b, 'neutrality_talks').whatHappened;
    });
    expect(errors(b)).toContain('Needs "whatHappened"');
  });

  it('rejects anchors the historical baseline never reaches', () => {
    const b = edit((b) => {
      const ghost = structuredClone(event(b, 'occupation_policy'));
      ghost.id = 'ghost';
      ghost.window = { from: '1946-03', to: '1946-12' };
      ghost.requires = { flag: 'berlin_convoy' };
      b.events.push(ghost);
    });
    expect(errors(b)).toContain('Anchor "ghost" is never reached by the historical baseline');
  });

  it('rejects ambiguous slots', () => {
    const b = edit((b) => {
      const alt = structuredClone(event(b, 'neutrality_talks'));
      alt.id = 'berlin_alt';
      alt.requires = { flag: 'germany_divided' };
      b.events.push(alt);
    });
    expect(errors(b)).toContain('Slot "berlin" is ambiguous on 1946-03: berlin_alt and berlin_crisis match equally');
  });

  it('warns about events no explored path reaches', () => {
    const b = edit((b) => {
      const echo = structuredClone(event(b, 'neutrality_talks'));
      echo.id = 'lonely_echo';
      echo.type = 'echo';
      delete echo.slot;
      echo.requires = { flag: 'never_set' };
      b.events.push(echo);
    });
    const issues = validateContent(b);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(issues).toContainEqual({
      level: 'warning',
      eventId: 'lonely_echo',
      message: 'Not reached by the historical path or any single-choice deviation',
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/content-tools`
Expected: FAIL, cannot resolve `../src/validate`.

- [ ] **Step 3: Implement the explorer**

`tools/content/src/explore.ts`:
```ts
import { createWorld, findNextEvent, choose, historicalOption, eligibleAt, specificity, type ContentBundle, type WorldState } from '@geosim/engine';

export interface Exploration {
  baselineFired: Set<string>;
  anyFired: Set<string>;
  ambiguities: string[];
  errors: string[];
}

interface Step {
  eventId: string;
  optionIds: string[];
  historicalId: string;
}

function checkAmbiguity(world: WorldState, content: ContentBundle, found: Set<string>): void {
  const bySlot = new Map<string, { id: string; spec: number }[]>();
  for (const e of eligibleAt(world, content, world.date)) {
    if (e.slot === undefined) continue;
    bySlot.set(e.slot, [...(bySlot.get(e.slot) ?? []), { id: e.id, spec: specificity(e.requires) }]);
  }
  for (const [slot, group] of bySlot) {
    const top = Math.max(...group.map((g) => g.spec));
    const tied = group.filter((g) => g.spec === top).map((g) => g.id).sort();
    if (tied.length > 1) found.add(`Slot "${slot}" is ambiguous on ${world.date}: ${tied.join(' and ')} match equally`);
  }
}

/** Play one path. `deviation` swaps the option at one step; every other step takes the historical option. */
function runPath(content: ContentBundle, phaseId: number, ambiguities: Set<string>, deviation?: { step: number; optionId: string }) {
  let w = createWorld(content, phaseId);
  const steps: Step[] = [];
  for (;;) {
    const next = findNextEvent(w, content);
    if (!next) break;
    checkAmbiguity(next.world, content, ambiguities);
    const historicalId = historicalOption(next.event).id;
    const optionId = deviation && deviation.step === steps.length ? deviation.optionId : historicalId;
    steps.push({ eventId: next.event.id, optionIds: next.event.options.map((o) => o.id), historicalId });
    w = choose(next.world, next.event, optionId);
  }
  return steps;
}

export function explorePhase(content: ContentBundle, phaseId: number): Exploration {
  const ambiguities = new Set<string>();
  const errors: string[] = [];
  const baselineFired = new Set<string>();
  const anyFired = new Set<string>();

  let baseline: Step[];
  try {
    baseline = runPath(content, phaseId, ambiguities);
  } catch (e) {
    errors.push(`Historical baseline failed: ${(e as Error).message}`);
    return { baselineFired, anyFired, ambiguities: [...ambiguities], errors };
  }
  for (const s of baseline) {
    baselineFired.add(s.eventId);
    anyFired.add(s.eventId);
  }

  baseline.forEach((step, i) => {
    for (const optionId of step.optionIds) {
      if (optionId === step.historicalId) continue;
      try {
        for (const s of runPath(content, phaseId, ambiguities, { step: i, optionId })) anyFired.add(s.eventId);
      } catch (e) {
        errors.push(`Path with ${step.eventId}:${optionId} failed: ${(e as Error).message}`);
      }
    }
  });

  return { baselineFired, anyFired, ambiguities: [...ambiguities], errors };
}
```

- [ ] **Step 4: Implement the validator**

`tools/content/src/validate.ts`:
```ts
import { parsePath, isNumericPath, compareYM, type ContentBundle, type Condition, type Effect } from '@geosim/engine';
import type { Issue } from './issues';
import { explorePhase } from './explore';

export function validateContent(b: ContentBundle): Issue[] {
  const issues: Issue[] = [];
  const error = (message: string, eventId?: string) => issues.push({ level: 'error', message, ...(eventId ? { eventId } : {}) });

  const flagIds = new Set(b.flags.map((f) => f.id));
  const countryIds = new Set(b.countries.map((c) => c.id));
  const codexIds = new Set(b.codex.map((c) => c.id));

  const dupes = (ids: string[], kind: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) error(`Duplicate ${kind} id "${id}"`);
      seen.add(id);
    }
  };
  dupes(b.events.map((e) => e.id), 'event');
  dupes(b.flags.map((f) => f.id), 'flag');
  dupes(b.countries.map((c) => c.id), 'country');
  dupes(b.codex.map((c) => c.id), 'codex entry');

  const checkFlag = (flag: string, where: string, eventId?: string) => {
    if (!flagIds.has(flag)) error(`${where}: unknown flag "${flag}"`, eventId);
  };
  const checkCountry = (code: string, where: string, eventId?: string) => {
    if (!countryIds.has(code)) error(`${where}: unknown country "${code}"`, eventId);
  };
  const checkPath = (path: string, where: string, eventId: string, numeric: boolean) => {
    try {
      const p = parsePath(path);
      if (p.kind === 'country') checkCountry(p.country, where, eventId);
      if (p.kind === 'relation') p.key.split(':').forEach((c) => checkCountry(c, where, eventId));
      if (numeric && !isNumericPath(p)) error(`${where}: "${path}" is not a numeric value`, eventId);
    } catch (e) {
      error(`${where}: ${(e as Error).message}`, eventId);
    }
  };
  const checkCondition = (c: Condition, where: string, eventId: string): void => {
    if ('all' in c) c.all.forEach((x) => checkCondition(x, where, eventId));
    else if ('any' in c) c.any.forEach((x) => checkCondition(x, where, eventId));
    else if ('not' in c) checkCondition(c.not, where, eventId);
    else if ('flag' in c) checkFlag(c.flag, where, eventId);
    else checkPath(c.var, where, eventId, false);
  };
  const checkEffect = (e: Effect, where: string, eventId: string) => {
    Object.keys(e.effects ?? {}).forEach((p) => checkPath(p, where, eventId, true));
    [...(e.setFlags ?? []), ...(e.clearFlags ?? [])].forEach((f) => checkFlag(f, where, eventId));
    Object.keys(e.setCountry ?? {}).forEach((c) => checkCountry(c, where, eventId));
    e.startWar?.sides.flat().forEach((c) => checkCountry(c, where, eventId));
  };

  for (const phase of b.phases) {
    const where = `Phase ${phase.id}`;
    if (compareYM(phase.start, phase.end) > 0) error(`${where}: start ${phase.start} is after end ${phase.end}`);
    const start = phase.historicalStart;
    for (const id of countryIds) if (!start.countries[id]) error(`${where}: historicalStart is missing country "${id}"`);
    for (const id of Object.keys(start.countries)) checkCountry(id, `${where} historicalStart`);
    start.flags.forEach((f) => checkFlag(f, `${where} historicalStart`));
    for (const key of Object.keys(start.relations)) key.split(':').forEach((c) => checkCountry(c, `${where} relations`));
    start.wars.forEach((w) => w.sides.flat().forEach((c) => checkCountry(c, `${where} wars`)));
  }

  for (const e of b.events) {
    const phase = b.phases.find((p) => p.id === e.phase);
    if (!phase) error(`Phase ${e.phase} does not exist`, e.id);
    if (compareYM(e.window.from, e.window.to) > 0) error(`Window starts after it ends (${e.window.from}..${e.window.to})`, e.id);
    else if (phase && (compareYM(e.window.from, phase.start) < 0 || compareYM(e.window.to, phase.end) > 0)) {
      error(`Window ${e.window.from}..${e.window.to} is outside phase ${phase.id} (${phase.start}..${phase.end})`, e.id);
    }
    if (e.type === 'variant' && e.slot === undefined) error('A variant needs a slot', e.id);

    if (e.type === 'anchor') {
      const historical = e.options.filter((o) => o.historical).length;
      if (historical !== 1) error(`An anchor needs exactly one historical option (found ${historical})`, e.id);
      if (e.sources.length < 2) error(`An anchor needs at least 2 sources (found ${e.sources.length})`, e.id);
    }
    if (e.type === 'variant' && e.sources.length < 1) error('A variant needs at least 1 source', e.id);
    if (e.type === 'anchor' || e.type === 'variant') {
      if (!e.context) error('Needs "context"', e.id);
      if (!e.whatHappened) error('Needs "whatHappened"', e.id);
    }

    const optionIds = new Set<string>();
    for (const o of e.options) {
      if (optionIds.has(o.id)) error(`Duplicate option id "${o.id}"`, e.id);
      optionIds.add(o.id);
      checkEffect(o, `Option "${o.id}"`, e.id);
      (o.later ?? []).forEach((l) => checkEffect(l, `Option "${o.id}" later`, e.id));
    }
    if (e.decider) checkCountry(e.decider, 'Decider', e.id);
    if (e.location?.country) checkCountry(e.location.country, 'Location', e.id);
    if (e.requires) checkCondition(e.requires, 'Requires', e.id);
    for (const link of e.codexLinks ?? []) if (!codexIds.has(link)) error(`Unknown codex entry "${link}"`, e.id);
  }

  if (issues.some((i) => i.level === 'error')) return issues;

  for (const phase of b.phases) {
    const result = explorePhase(b, phase.id);
    result.errors.forEach((m) => error(`Phase ${phase.id}: ${m}`));
    result.ambiguities.forEach((m) => error(m));
    for (const e of b.events.filter((x) => x.phase === phase.id)) {
      if (e.type === 'anchor' && !result.baselineFired.has(e.id)) {
        error(`Anchor "${e.id}" is never reached by the historical baseline`, e.id);
      }
      if (!result.anyFired.has(e.id)) {
        issues.push({ level: 'warning', eventId: e.id, message: 'Not reached by the historical path or any single-choice deviation' });
      }
    }
  }

  return issues;
}
```

- [ ] **Step 5: Run tests and typecheck**

Run: `npm test -w @geosim/content-tools && npm run typecheck`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add tools/content
git commit -m "feat(content): validate references, rules, reachability and slot ambiguity

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Check/build CLI, seed content and CI content check

**Files:**
- Create: `tools/content/src/run.ts`, `tools/content/src/cli.ts`
- Test: `tools/content/test/run.test.ts`
- Create: `content/README.md`, `content/manifest.yaml`, `content/countries.yaml`, `content/flags.yaml`, `content/phases/phase1.yaml`, `content/events/phase1/berlin_blockade.yaml`, `content/codex/.gitkeep`
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `loadContent` (Task 11), `validateContent` (Task 12), `Issue` (Task 11).
- Produces: `filterForProduction(b: ContentBundle): ContentBundle`; `formatIssue(i: Issue): string`; `interface CliOptions { contentDir: string; outFile: string; log?: (line: string) => void }`; `runCli(argv: string[], opts: CliOptions): Promise<number>` (exit code: 0 OK, 1 content errors, 2 usage). `npm run content:check` validates `content/` including drafts; `npm run content:build` builds production content (only `ai-verified` events) to `dist/content/content.json` for plan 2's app.

- [ ] **Step 1: Write the failing test**

`tools/content/test/run.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runCli, formatIssue } from '../src/run';
import { VALID_FILES, writeContent } from './helpers';

async function setup(files = VALID_FILES) {
  const contentDir = await writeContent(files);
  const lines: string[] = [];
  return { contentDir, outFile: join(contentDir, 'out', 'content.json'), log: (l: string) => lines.push(l), lines };
}

describe('runCli', () => {
  it('checks valid content', async () => {
    const opts = await setup();
    expect(await runCli(['check'], opts)).toBe(0);
    expect(opts.lines.at(-1)).toBe('0 error(s), 0 warning(s)');
  });

  it('builds all events, or only ai-verified ones with --production', async () => {
    const opts = await setup();
    expect(await runCli(['build'], opts)).toBe(0);
    expect(JSON.parse(await readFile(opts.outFile, 'utf8')).events).toHaveLength(3);
    expect(await runCli(['build', '--production'], opts)).toBe(0);
    const built = JSON.parse(await readFile(opts.outFile, 'utf8'));
    expect(built.version).toBe('0.0.1-test');
    expect(built.events.map((e: { id: string }) => e.id)).toEqual(['occupation_policy']);
  });

  it('fails on invalid content', async () => {
    const opts = await setup({ ...VALID_FILES, 'flags.yaml': 'flags: []\n' });
    expect(await runCli(['check'], opts)).toBe(1);
    expect(opts.lines.some((l) => l.startsWith('ERROR [occupation_policy]: Option "rebuild": unknown flag "germany_divided"'))).toBe(true);
  });

  it('prints usage for unknown commands', async () => {
    const opts = await setup();
    expect(await runCli(['deploy'], opts)).toBe(2);
    expect(opts.lines).toEqual(['Usage: content <check|build> [--production]']);
  });
});

describe('formatIssue', () => {
  it('includes the file and event when present', () => {
    expect(formatIssue({ level: 'warning', message: 'm', file: 'f.yaml', eventId: 'e' })).toBe('WARNING [f.yaml e]: m');
    expect(formatIssue({ level: 'error', message: 'm' })).toBe('ERROR: m');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -w @geosim/content-tools`
Expected: FAIL, cannot resolve `../src/run`.

- [ ] **Step 3: Implement**

`tools/content/src/run.ts`:
```ts
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ContentBundle } from '@geosim/engine';
import type { Issue } from './issues';
import { loadContent } from './loader';
import { validateContent } from './validate';

export interface CliOptions {
  contentDir: string;
  outFile: string;
  log?: (line: string) => void;
}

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
  if (command !== 'check' && command !== 'build') {
    log('Usage: content <check|build> [--production]');
    return 2;
  }

  const { bundle, issues } = await loadContent(opts.contentDir);
  const content = bundle && flags.includes('--production') ? filterForProduction(bundle) : bundle;
  const all: Issue[] = [...issues, ...(content ? validateContent(content) : [])];

  for (const issue of all) log(formatIssue(issue));
  const errorCount = all.filter((i) => i.level === 'error').length;
  log(`${errorCount} error(s), ${all.length - errorCount} warning(s)`);
  if (errorCount > 0 || !content) return 1;

  if (command === 'build') {
    await mkdir(dirname(opts.outFile), { recursive: true });
    await writeFile(opts.outFile, JSON.stringify(content));
    log(`Wrote ${content.events.length} events (content ${content.version}) to ${opts.outFile}`);
  }
  return 0;
}
```

`tools/content/src/cli.ts`:
```ts
import { fileURLToPath } from 'node:url';
import { runCli } from './run';

const root = new URL('../../../', import.meta.url);

process.exitCode = await runCli(process.argv.slice(2), {
  contentDir: fileURLToPath(new URL('content/', root)),
  outFile: fileURLToPath(new URL('dist/content/content.json', root)),
});
```

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -w @geosim/content-tools && npm run typecheck`
Expected: all PASS.

- [ ] **Step 5: Create the seed content**

The seed holds one realistic draft event so the toolchain runs on real files. Plan 3 replaces the provisional starting values and adds the researched phase 1 events.

`content/manifest.yaml`:
```yaml
version: 0.1.0
```

`content/countries.yaml`:
```yaml
countries:
  - { id: USA, name: United States }
  - { id: SUN, name: Soviet Union }
  - { id: GBR, name: United Kingdom }
  - { id: FRA, name: France }
  - { id: DEU, name: Germany }
```

`content/flags.yaml`:
```yaml
flags:
  - { id: occupation_zones, description: Germany is divided into four Allied occupation zones }
  - { id: berlin_airlift, description: The Western powers supplied West Berlin by air }
  - { id: berlin_convoy, description: The Western powers tried to force an armed convoy into Berlin }
  - { id: berlin_withdrawal, description: The Western powers withdrew from Berlin }
```

`content/phases/phase1.yaml`:
```yaml
# Starting values are provisional placeholders; plan 3 researches and replaces them.
id: 1
name: The postwar settlement
start: 1945-09
end: 1949-12
historicalStart:
  world: { tension: 25, nuclearRisk: 15, decolonization: 10 }
  flags: [occupation_zones]
  relations: { "SUN:USA": 30, "GBR:USA": 80, "FRA:USA": 60, "GBR:SUN": 35 }
  wars: []
  countries:
    USA: { stability: 80, economy: 90, military: 90, freedom: 75, alignment: west, alignmentStrength: 100, government: democracy, population: 140, nuclear: true }
    SUN: { stability: 65, economy: 35, military: 95, freedom: 5, alignment: east, alignmentStrength: 100, government: communist, population: 170, nuclear: false }
    GBR: { stability: 70, economy: 45, military: 60, freedom: 80, alignment: west, alignmentStrength: 90, government: democracy, population: 49, nuclear: false }
    FRA: { stability: 50, economy: 30, military: 35, freedom: 70, alignment: west, alignmentStrength: 60, government: democracy, population: 40, nuclear: false }
    DEU: { stability: 20, economy: 10, military: 0, freedom: 20, alignment: nonaligned, alignmentStrength: 0, government: occupied, population: 65, nuclear: false }
```

`content/events/phase1/berlin_blockade.yaml`:
```yaml
events:
  - id: berlin_blockade
    slot: berlin_crisis_1948
    type: anchor
    window: { from: 1948-06, to: 1948-07 }
    location: { country: DEU, point: [13.4, 52.5] }
    decider: USA
    requires: { flag: occupation_zones }
    title: Berlin Blockade
    summary: The Soviet Union has cut all road, rail and canal access to West Berlin.
    context:
      whyNow: >-
        On 20 June 1948 the Western powers introduced the Deutsche Mark in their zones. Stalin saw
        this as a step toward a separate West German state, and on 24 June Soviet forces blocked
        all land and water routes into the western sectors of Berlin, which lay deep inside the
        Soviet zone.
      actors: [Harry S. Truman, Joseph Stalin, Lucius D. Clay, Ernst Reuter]
    whatHappened: >-
      The United States and Britain chose an airlift. Over about eleven months they flew some
      2.3 million tons of supplies into the city. Stalin lifted the blockade on 12 May 1949.
      General Lucius Clay had proposed forcing an armed convoy through, but Truman rejected it as
      too risky.
    sources:
      - citation: 'Office of the Historian, U.S. Department of State, "The Berlin Airlift, 1948–1949"'
        url: https://history.state.gov/milestones/1945-1952/berlin-airlift
      - citation: 'Daniel F. Harrington, "Berlin on the Brink: The Blockade, the Airlift, and the Early Cold War" (University Press of Kentucky, 2012)'
    review: { status: draft }
    options:
      - id: airlift
        label: Organize an airlift
        description: Supply the two million people of West Berlin entirely by air.
        historical: true
        plausibility: real
        outcomeText: Cargo planes begin landing in West Berlin around the clock.
        effects: { world.tension: 5 }
        setFlags: [berlin_airlift]
      - id: convoy
        label: Force an armed convoy through
        description: Send an armed column down the autobahn and dare the Soviets to stop it.
        proposedBy: Lucius D. Clay
        plausibility: real
        plausibilityNote: General Clay proposed this; Truman and his advisers judged it too likely to start a war.
        outcomeText: Soviet troops block the road. Neither side fires, but tension soars.
        effects: { world.tension: 15 }
        setFlags: [berlin_convoy]
      - id: withdraw
        label: Negotiate a withdrawal from Berlin
        description: Accept that Berlin cannot be held and negotiate an exit.
        plausibility: real
        plausibilityNote: Some officials in Washington doubted that Berlin could be held.
        outcomeText: The Western powers leave Berlin, and allies across Europe question American resolve.
        effects: { world.tension: -5, USA.stability: -5 }
        setFlags: [berlin_withdrawal]
```

`content/codex/.gitkeep`: empty file.

`content/README.md`:
````markdown
# GeoSim content

Game content as YAML. The format is defined in `tools/content/src/schema.ts`, and the design in `docs/superpowers/specs/2026-12-20-geosim-design.md` (§5–6).

| Path | Contents |
|---|---|
| `manifest.yaml` | Content version (bump on every release; saves record it) |
| `countries.yaml` | Countries: 3-letter code and name |
| `flags.yaml` | Every allowed flag, with a description (shown in reports) |
| `phases/*.yaml` | A phase: dates and its historical starting world |
| `events/phase<N>/*.yaml` | Events of phase N; one file per slot (an anchor and its variants) |
| `codex/*.yaml` | Encyclopedia entries, one per file |

## Commands

```bash
npm run content:check   # validate everything, including drafts
npm run content:build   # build production content (ai-verified events only) to dist/content/content.json
```

Only events with `review.status: ai-verified` reach players.
````

- [ ] **Step 6: Run the content check on the real content**

Run: `npm run content:check`
Expected: `0 error(s), 0 warning(s)`, exit code 0.

Run: `npm run content:build`
Expected: `Wrote 0 events (content 0.1.0) to …/dist/content/content.json` (the seed event is a draft, so production has none yet).

- [ ] **Step 7: Add the content check to CI**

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
```

- [ ] **Step 8: Run everything once more**

Run: `npm run typecheck && npm test && npm run content:check`
Expected: all PASS.

- [ ] **Step 9: Commit**

```bash
git add tools/content content .github/workflows/ci.yml
git commit -m "feat(content): check/build CLI, seed content and CI content check

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Follow-up plans

- **Plan 2: Angular app and map.** The Angular 22 app in `projects/app`: `GameService` wrapping the engine, the map (D3 and historical borders; settle the CShapes license first, spec §13.1), the side tile ↔ full-screen event window, the result/reveal screen, the end-of-phase report, the encyclopedia, `LocalSaveRepository` (IndexedDB), export/import, error handling (spec §10), Playwright tests, and static hosting.
- **Plan 3: Phase 1 research and content.** Research the phase 1 events (spec §3) and starting values, and write `content/GUIDELINES.md`. Each event goes through research → independent fact-check → `ai-verified` (spec §6.4), plus encyclopedia entries, the "About our research" text, and the nightly, non-blocking source-link check (spec §6.3).
