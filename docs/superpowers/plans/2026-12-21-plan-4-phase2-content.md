# GeoSim Plan 4: Phase 2 (1950–1955) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans for the code tasks and drafting, with an independent fact-check subagent per content batch (spec §6.4 step 2) and a final whole-branch review subagent on the strongest model (the user's standing preference: keep review gates). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make phase 2, "The hot edges" (January 1950 to December 1955), playable from history or as a continuation of a phase 1 world, with about 20 researched anchor events plus variants, echoes and systemic events, encyclopedia entries, a 1950–1955 map, and an independent fact-check of every event before it is marked `ai-verified`.

**Architecture:** Three small code changes make a second phase possible: countries can first appear in a later phase, continuing into a phase adds the countries that are new in it, and the map file is chosen per phase. Everything else is YAML under `content/`, checked by `tools/content`, following `content/GUIDELINES.md` exactly as in plan 3.

**Tech Stack:** YAML content + zod (`tools/content`), the TypeScript engine, Angular 22 app, mapshaper (`tools/map`), Vitest 5.1.2, Playwright 1.66.1, Node 24.

**Spec:** §3 (phase 2 themes), §5.1, §6 (content, verification), §7.2 (continue or start from history), §7.7 (map). **Follows:** plan 3 and the post-plan-3 features (peek, encyclopedia links, progress, fit-to-window), all on main at 6497315. **Follow-ups:** `docs/superpowers/follow-ups.md`.

## Decisions made while planning (2026-12-21)

- **Phase 2:** id 2, "The hot edges", `1950-01` to `1955-12`.
- **New countries:** `TWN` Taiwan (the Republic of China after 1949), `GTM` Guatemala, `RVN` South Vietnam (from the 1954 partition; `VNM` stays the Democratic Republic in the north). `countries.yaml` gains an optional `fromPhase` (default 1). A phase's `historicalStart` must list exactly the countries with `fromPhase <= phase`; events may only use countries that exist in their phase. Kenya, Algeria and Austria stay outside the game as countries (Britain, France and the Soviet Union decide there).
- **Continuity:** `createWorld(content, 2, previous)` keeps the previous world and adds any country present in phase 2's `historicalStart` but missing from it.
- **Historical start of phase 2 = phase 1's historical end.** A script (`tools/content/src/derive-start.ts`, `npm run content:derive-start -- 2`) prints phase 1's baseline end world (values, flags, wars, relations) as YAML for `phases/phase2.yaml`; new countries and real 1950 changes (the People's Republic, Taiwan) are added by hand. So "start from history" and "continue a historical world" agree.
- **Map per phase:** `tools/map` builds one file per phase, `map/borders-<startYear>-<endYear>.topo.json`. The app loads the file for the current phase. The phase 1 file keeps its name.
- **Verification:** drafted by the main session; checked by a **separate subagent** that receives only the event YAML, `content/GUIDELINES.md` and the source URLs, fetches every source and reports per claim (supported / unsupported / contradicted). Fixes go back through the same check. This meets spec §6.4 step 2, and the phase 1 About note is updated to say phase 2 events were checked independently. (Re-checking phase 1 the same way stays a separate follow-up.)
- **Content version:** `0.3.0`.

## Global Constraints

Same as plan 3 (`docs/superpowers/plans/2026-12-21-plan-3-phase1-content.md`, Global Constraints) and `content/GUIDELINES.md`: cited, openable sources for every claim; two independent sources per anchor; two `real` options or speculative alternatives; sensitive-topic rules; only `ai-verified` ships; never change repo visibility; keep the user's email out; full chain before merge: `npm run typecheck && npm test && npm run content:check && npm run content:check:production && npm run app:build && npm run app:e2e && npm run app:e2e:prod`.

---

### Task 1: Countries that appear in later phases; continuity

**Files:** `projects/engine/src/types.ts` (`CountryInfo.fromPhase?`), `projects/engine/src/game.ts`, `tools/content/src/schema.ts`, `tools/content/src/validate.ts`; tests in `projects/engine/test/game.test.ts`, `tools/content/test/validate.test.ts`.

- [ ] Failing tests: (a) a country with `fromPhase: 2` must not be in phase 1's start and must be in phase 2's (two errors with exact messages `Phase 1: historicalStart has country "TWN", which starts in phase 2` and `Phase 2: historicalStart is missing country "TWN"`); (b) a phase 1 event using a `fromPhase: 2` country is an error `… country "TWN" does not exist in phase 1`; (c) `createWorld(content, 2, previous)` adds `TWN` from phase 2's start and keeps everything else from `previous`.
- [ ] Implement; `npm test`; commit `feat: countries can first appear in a later phase`.

### Task 2: One map per phase

**Files:** `tools/map/src/build-map.ts` (loop over phases read from `content/phases/*.yaml`), `projects/app/src/app/map/map-data.ts` (`mapUrlFor(phase)`), `projects/app/src/app/app.ts` (reload borders when the phase changes), `projects/app/public/map/borders-1950-1955.topo.json` (generated), `projects/app/public/map/NOTICE.md`, About text, `tools/content/test/real-content.test.ts` (each phase's units exist in that phase's file).

- [ ] Test `mapUrlFor({ start: '1950-01', end: '1955-12' })` is `map/borders-1950-1955.topo.json`.
- [ ] Build the phase 2 file (`npm run map:build`); check its size stays near the phase 1 file.
- [ ] App loads per phase; e2e unchanged; commit `feat: a map file per phase`.

### Task 3: Phase 2 world, countries and map units

- [ ] `countries.yaml`: add `TWN`, `GTM`, `RVN` with `fromPhase: 2`.
- [ ] `content:derive-start` script; `phases/phase2.yaml` from phase 1's historical end plus: China communist and `east`, Taiwan, Guatemala, South Vietnam values (South Vietnam only matters from 1954, values set for its territory), and a header explaining the derivation.
- [ ] `map-units.yaml`: 713 Taiwan → TWN; 90 Guatemala → GTM; 816 → VNM, 817 → RVN (from 1954-05); 851 West Irian → NLD; 550 Rhodesia federation → GBR; Libya 620 independent from 1951-12 (left out); Sudan, Tunisia and the rest unchanged. Every gwcode is checked against the phase file it appears in.
- [ ] `content:check` passes (phase 2 has no events yet). Commit `content: phase 2 starting world, countries and map units`.

### Task 4: Events — research and draft (three batches)

Rules as in plan 3 Task 5. Windows inside 1950-01..1955-12. Codex entries and aliases for every new person and term.

| # | id | type | window | decider | options (historical first) |
|---|---|---|---|---|---|
| 1 | `nsc68` | anchor | 1950-04 | USA | adopt NSC-68's rearmament / keep the budget ceiling / seek talks with Moscow |
| 2 | `schuman_plan` | anchor | 1950-05 | FRA | pool coal and steel with West Germany / keep controls on the Ruhr / wait for Britain |
| 3 | `korean_war` (slot `korea_1950`) | anchor | 1950-06 | USA | intervene under the UN / send air and naval support only / stay out |
| 4 | `korea_no_us_troops` (slot `korea_1950`) | variant | 1950-06 | USA | requires `korea_mutual_withdrawal` |
| 5 | `cross_38th_parallel` | echo | 1950-09 | USA | requires the intervention flag: cross into the North / stop at the parallel |
| 6 | `china_enters_korea` | echo | 1950-10 | CHN | requires crossing: send the "volunteers" / warn but stay out |
| 7 | `macarthur_dismissal` | echo | 1951-04 | USA | requires Chinese entry: relieve MacArthur / widen the war to China |
| 8 | `iran_oil_crisis` | anchor | 1951-05 | GBR | sanctions and boycott after nationalisation / seize Abadan by force / accept nationalisation and negotiate |
| 9 | `japan_peace_treaty` | anchor | 1951-09 | USA | San Francisco treaty with a security pact / punitive peace / wait for a Soviet-backed general peace |
| 10 | `stalin_note` | anchor | 1952-03 | USA | reject the offer of a neutral united Germany / test it in talks / accept |
| 11 | `kenya_emergency` | anchor | 1952-10 | GBR | state of emergency and detentions / political reforms and talks / … (sensitive) |
| 12 | `stalin_succession` | anchor | 1953-03 | SUN | collective leadership and a thaw / Beria's German line / Stalinist continuity |
| 13 | `east_german_uprising` | anchor | 1953-06 | SUN | send in tanks / concessions / let the SED fall |
| 14 | `korean_armistice` | anchor | 1953-07 | USA | sign the armistice / threaten wider (nuclear) escalation / … |
| 15 | `iran_coup` (slot `iran_1953`) | anchor | 1953-08 | USA | back the coup against Mosaddegh / negotiate with him / stay out |
| 16 | `iran_soviet_north` (slot `iran_1953`) | variant | 1953-08 | USA | requires `iran_soviet_sphere` |
| 17 | `dien_bien_phu` | anchor | 1954-04 | USA | requires `indochina_war`: no air strike without allies / Operation Vulture / "united action" |
| 18 | `guatemala_coup` | anchor | 1954-06 | USA | PBSuccess / work through the OAS / accept Árbenz |
| 19 | `geneva_accords` | anchor | 1954-07 | FRA | requires `indochina_war`: partition at the 17th parallel / fight on / … |
| 20 | `edc_vote` | anchor | 1954-08 | FRA | reject the European Defence Community / ratify it / postpone |
| 21 | `taiwan_strait_crisis` | anchor | 1954-09 | USA | defend Taiwan by treaty, not the offshore islands / defend the islands too / stay out |
| 22 | `algerian_war` | anchor | 1954-11 | FRA | repression and reinforcement / reforms / negotiate (sensitive) |
| 23 | `bandung` | anchor | 1955-04 | IND | non-alignment at Bandung / join a Western pact / lean to Moscow |
| 24 | `warsaw_pact` | anchor | 1955-05 | SUN | found the Warsaw Pact / offer a neutral Germany again / … |
| 25–27 | systemic: `war_scare_1950s`, `us_recession`, `colonial_revolt` | systemic | thresholds | — | fire only off the historical path |

Anchors that depend on phase 1 history (`dien_bien_phu`, `geneva_accords`) require the phase 1 flag, which phase 2's historical start contains. Batches: **A** 1–10, **B** 11–20, **C** 21–27 and the codex backlog. Each batch: draft → `content:check` → commit → independent check (Task 5) → fixes → commit.

### Task 5: Independent fact-check per batch

- [ ] For each batch, dispatch one subagent per 3–4 events with: the YAML files, `content/GUIDELINES.md`, and these instructions: fetch every cited URL; for each factual claim in `whyNow`, `background`, `actors`, `historiansDebate`, `whatHappened`, `proposedBy`, `plausibilityNote` and the codex entries, report supported / unsupported / contradicted with the quoting source; do not rely on memory; report sources that fail to load.
- [ ] Fix every unsupported or contradicted claim (rewrite, cut, add a source, or move to `historiansDebate`); re-check the fixed claims the same way.
- [ ] Log in `docs/research/phase2-fact-check.md`; mark passing events `ai-verified` with notes naming the independent check.

### Task 6: Tune, review, release

- [ ] Tuning report (scratch, not committed) for phase 2 from history and from three diverged phase 1 worlds: every anchor reached by the baseline, no systemic event on the baseline, tension ends near 60, no indicator pinned at 0 or 100; mixed-playthrough test covers phase 2 (it already loops all phases).
- [ ] e2e: the real-content history test also plays phase 2 from history; a continue test plays phase 1 historically, continues, and reaches phase 2's first event.
- [ ] Final whole-branch review by a subagent on the strongest model; fix findings.
- [ ] `manifest.yaml` 0.3.0; About and README text; follow-ups; full chain; fast-forward main; push; CI and deploy green.
