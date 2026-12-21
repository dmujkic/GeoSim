# GeoSim Plan 3: Phase 1 Researched Content — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. This plan is executed inline on purpose (a token-usage experiment the user asked for): no subagents. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill phase 1 (1945-09 to 1949-12) with researched, cited, fact-checked content: about 20 anchor events, the main variants, a starter set of echo and systemic events, encyclopedia entries linked from events, a researched starting world and a complete phase 1 map, so the game is playable end to end and the production build ships `ai-verified` events.

**Architecture:** Almost all work is YAML under `content/`, validated by `tools/content` (`npm run content:check`). A few small code changes make the content honest on screen: map units can carry a display `name`, Germany becomes two game countries (western zones / Soviet zone), the "Coming up" strip respects slot resolution, the validator warns about events whose "What if" badges would give away the historical option, and the e2e tests stop depending on the seed event.

**Tech Stack:** YAML content + zod schema (`tools/content`), the plain TypeScript engine, Angular 22 app, Vitest 5.1.2, Playwright 1.66.1, Node 24, TypeScript 6.0.3.

**Spec:** `docs/superpowers/specs/2026-12-20-geosim-design.md` (§3 phase 1 candidates, §5 model, §6 content, research and verification, §6.6 sensitive topics, §7.7 map, §12 v1 deliverable). **Follows:** Plan 2b (merged at 8662960). **Review follow-ups:** `docs/superpowers/follow-ups.md`, section "Plan 3"; mapped in the table at the end.

## Decisions made while planning (2026-12-21)

- **Event list (spec §13 item 2):** 20 anchors, 3 variants, 4 echoes, 3 systemic events (table in Task 5). The candidates in spec §3 are all covered except the "Marshall Plan: who participates" framing, which becomes the Soviet decision (the decider who really faced it). Kashmir 1947 and Israel's declaration of independence are added because they are the decisions behind two §3 anchors (partition of India, the 1948 war).
- **Germany = two game countries.** `DEU` "West Germany" (the western zones, from 1949 the Federal Republic) and `DDR` "East Germany" (the Soviet zone, from 1949 the GDR). CShapes already splits the units (gwcode 260 and 265 from 1945-06). Before 1949-10, `map-units.yaml` gives them display names "Western occupation zones" and "Soviet occupation zone", so the map no longer shows "German Federal Republic" in 1945. Western zones start `west` with low strength, the Soviet zone `east`. This fixes the follow-up without any bloc override in the engine.
- **Legend wording:** "Non-aligned" becomes "Neutral / unaligned" (the term "non-aligned" dates from 1961).
- **Colonies map to their ruler** (GBR, FRA, NLD, USA) until the CShapes unit for independence starts. Indonesia (850) and Vietnam (815) map to their own game countries `IDN` and `VNM`, because both declared independence in 1945 and the game plays their wars. Units of countries the game does not model stay "Other".
- **Starting values** (0–100 indicators) are game-design judgements, not historical measurements; they are documented as such in the phase file. Populations are rounded estimates for about 1946.
- **Fact-check without a second agent.** The spec's step 2 asks for a check that "sees only the draft and its sources". This plan runs inline (no subagents), so the check is a separate, later pass in the same session: for each event it re-opens every cited source fresh (downloaded to text), goes claim by claim, and records the result in `docs/research/phase1-fact-check.md`. Events that pass become `ai-verified` with `review.notes` stating the check was done in the drafting session. The About page and README are corrected to say exactly that (no claim of a separate agent), and follow-ups record that an independent re-check by a fresh agent is recommended before a wide release.
- **Sources must be openable online** so the check can open them: Office of the Historian (history.state.gov), Truman Library, Yale Avalon Project, UN, NATO, Marshall Foundation, Wikipedia (as a reputable encyclopedia, never the only source), and similar. Britannica refuses automated reads here, so it is not used. Books may be cited only in addition to two openable sources.
- **Content version** becomes `0.2.0`.

## Global Constraints

- Every node/npm command starts with `source ~/.nvm/nvm.sh && nvm use >/dev/null && `.
- No invented facts. Every factual claim in event text, codex entries and `whatHappened` is supported by a cited source; disputed claims go into `historiansDebate`.
- Anchor: exactly one `historical: true` option, at least two sources, window inside 1945-09..1949-12, `context` and `whatHappened` present. Variant: at least one source.
- Every event has at least two `plausibility: real` options or labels its alternatives `speculative`, so "What if" badges never reveal the historical option (Task 2 adds the warning).
- Sensitive topics (§6.6): atrocities are never options that win points; affected populations' perspectives appear in the text; speculative options are labelled.
- Only `ai-verified` events reach production builds; drafts show a "DRAFT" badge in development.
- Never change repository visibility; never run `gh repo edit`. Keep the user's email out of every file and request.
- Generated files that must not be committed: `projects/app/public/content/`, `projects/app/dist/`, Playwright output.
- Full chain before the merge: `npm run typecheck && npm test && npm run content:check && npm run content:check:production && npm run app:build && npm run app:e2e && npm run app:e2e:prod`.
- Commit messages end with the harness's Co-Authored-By attribution line.

---

## File Structure

```
content/
├─ GUIDELINES.md                 NEW style, sourcing, sensitive topics, verification procedure
├─ manifest.yaml                 version 0.2.0
├─ countries.yaml                24 countries (DEU/DDR split)
├─ flags.yaml                    every flag used by phase 1
├─ map-units.yaml                complete for 1945–1949, display names for the German zones
├─ phases/phase1.yaml            researched starting world
├─ events/phase1/*.yaml          one file per slot (anchor + variants), echoes and systemic events
└─ codex/*.yaml                  encyclopedia entries, one per file

docs/research/phase1-fact-check.md   NEW claim-by-claim fact-check log

projects/engine/src/types.ts         MapUnit.name?
tools/content/src/schema.ts          map unit `name`
tools/content/src/validate.ts        countries without map units; single-"real"-option warning
tools/content/test/                  tests for both, plus real-content map check
projects/app/src/app/map/            unit display name; legend wording
projects/app/src/app/game/upcoming.ts   slot resolution
projects/app/e2e/play.spec.ts        UI tests on a fixed bundle (page.route) + content-agnostic smoke test
projects/app/src/app/about/about-panel.ts, README.md   accurate research copy
```

---

### Task 1: Map units: display names, Germany split, completeness checks

**Files:**
- Modify: `projects/engine/src/types.ts` (`MapUnit`), `tools/content/src/schema.ts` (`mapUnitsFileSchema`), `tools/content/src/validate.ts`
- Modify: `projects/app/src/app/map/map-data.ts`, `projects/app/src/app/map/world-map.ts` (+ specs)
- Modify: `content/countries.yaml`, `content/map-units.yaml`
- Test: `tools/content/test/validate.test.ts`, new `tools/content/test/real-content.test.ts`, `projects/app/src/app/map/map-data.spec.ts`

**Interfaces:**
- Produces: `MapUnit { gwcode; country; from?; to?; name?: string }`; `unitName(gwcode, date, mapUnits): string | undefined` in `map-data.ts` (display-name override); validator error `Country "X" has no map unit` (only when `mapUnits` is non-empty).

- [ ] **Step 1: Failing tests.** In `validate.test.ts`: a bundle with `mapUnits: [{gwcode: 2, country: 'USA'}]` and countries USA+SUN gives the error `Country "SUN" has no map unit`; an empty `mapUnits` gives no such error. In `map-data.spec.ts`: `unitName(265, '1946-01', [{gwcode: 265, country: 'DDR', to: '1949-10', name: 'Soviet occupation zone'}])` returns `'Soviet occupation zone'`, and `undefined` for `'1950-01'`. In `real-content.test.ts`: load `content/` with `loadContent`, read `projects/app/public/map/borders-1945-1949.topo.json`, and assert every `map-units.yaml` gwcode exists in the TopoJSON geometries' `properties.gwcode`, each reported once.
- [ ] **Step 2: Run** `npm test -w @geosim/content-tools` and the app spec; expect the new tests to fail.
- [ ] **Step 3: Implement.** Add `name?: string` to `MapUnit` and `name: text.optional()` to the schema. In the validator, when `units.length > 0`, error for every country id with no unit. In `map-data.ts` add `unitName` (same matching as `countryForUnit`) and use it in `world-map.ts` in place of `properties.name` when defined. Change the legend text to `Neutral / unaligned`.
- [ ] **Step 4: Content.** `countries.yaml`: 24 countries — USA, SUN, GBR, FRA, DEU "West Germany", DDR "East Germany", ITA, POL, CSK "Czechoslovakia", YUG, GRC, TUR, IRN, ISR, EGY, IND, PAK, CHN, JPN, KOR "South Korea", PRK "North Korea", VNM "Vietnam", IDN "Indonesia", NLD. `map-units.yaml`: every 1945–1949 unit of these countries and their colonies (gwcode list from the TopoJSON: e.g. GBR 31, 51–53, 80, 110, 200, 338, 352, 420, 451, 452, 462, 472, 475, 500, 501, 510, 511, 521, 551–553, 570–572, 590, 663 to 1946-05, 665 to 1948-05, 681, 6812, 750 to 1947-08, 775 to 1948-01, 780 to 1948-02, 820–824, 827, 830, 835, 940, 950; FRA 65, 66, 120, 1201, 220, 432–439, 461, 471, 481–484, 522, 580, 581, 585, 600, 615, 616, 811, 812, 930, 960; NLD 210, 115; USA 2, 3, 4, 6, 840 to 1946-07; IND 750 from 1947-09; PAK 770; KOR 732; PRK 731; ISR 666; EGY 651; DEU 260 (name "Western occupation zones" to 1949-09); DDR 265 (name "Soviet occupation zone" to 1949-10); and the rest one unit each). The phase file gets the two German countries in Task 4; until then add placeholder rows so `content:check` passes.
- [ ] **Step 5: Run** `npm test` and `npm run content:check`; expect pass.
- [ ] **Step 6: Commit** `feat: German occupation zones as two countries, map-unit display names, complete phase 1 map units`.

### Task 2: Validator warning for give-away badges; slot-aware "Coming up"

**Files:**
- Modify: `tools/content/src/validate.ts`, `projects/app/src/app/game/upcoming.ts`
- Test: `tools/content/test/validate.test.ts`, `projects/app/src/app/game/upcoming.spec.ts`

**Interfaces:**
- Consumes: `resolveSlots(events: EventDef[]): EventDef[]` from `@geosim/engine` (exported by `scheduler.ts`).
- Produces: warning `Only one option is plausibility "real", so the "What if" badges reveal the historical option` (per event with ≥2 options and exactly one `real`).

- [ ] **Step 1: Failing tests.** Validator: an event with options `[real (historical), speculative]` gets that warning; `[real, real, speculative]` does not. Upcoming: two events in one slot (anchor without `requires`, variant with `requires: {flag: x}`), world with flag `x` → only the variant is listed; without the flag → only the anchor.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Validator: count `real` options. `upcomingEvents`: after the filter, run `resolveSlots(...)` before sorting and slicing.
- [ ] **Step 4: Run, expect PASS.** Commit `feat: warn when badges give away the historical option; Coming up respects slots`.

### Task 3: Decouple the e2e tests from the content

**Files:**
- Modify: `projects/app/e2e/play.spec.ts`; Create: `projects/app/e2e/fixture-content.ts`

**Interfaces:**
- Consumes: `testContent` (or the exported bundle) from `projects/app/src/testing/test-content.ts`.
- Produces: `useFixtureContent(page)` that answers `**/content/content.json` with the fixed bundle via `page.route`.

- [ ] **Step 1:** Read `test-content.ts` and check its bundle has a phase with `Begin in September 1945`, an event with an airlift-like option and a non-historical option; if names differ, rewrite the UI-mechanics tests to the fixture's titles and labels (not the real content's).
- [ ] **Step 2:** Every UI-mechanics test calls `useFixtureContent(page)` before `goto`. Add one content-agnostic test on the real content: begin phase 1, then loop — if the report shows, stop; otherwise turn on "show the historical option" beforehand and click the option marked `.historical`, confirm, continue — until "Divergence from history: 0%" appears. Cap the loop at 60 decisions.
- [ ] **Step 3: Run** `npm run app:e2e`; expect pass. Commit `test(e2e): run UI tests on a fixed bundle and add a content-agnostic history smoke test`.

### Task 4: Researched starting world, guidelines, version

**Files:** `content/phases/phase1.yaml`, `content/GUIDELINES.md`, `content/manifest.yaml`, `content/README.md`

- [ ] **Step 1:** `GUIDELINES.md`: voice (plain English, past tense in `whatHappened`, present tense in `whyNow`), sourcing rules (openable sources, two independent per anchor, no Britannica), sensitive-topic rules from §6.6, effect-size scale (±3 small, ±5–8 notable, ±10–15 major), and the fact-check procedure from "Decisions".
- [ ] **Step 2:** `phase1.yaml`: values for all 24 countries (government types such as `democracy`, `communist`, `occupied`, `colony`, `monarchy`, `authoritarian`; `nuclear: true` only for the USA), world `tension 25, nuclearRisk 15, decolonization 15`, flags `occupation_zones`, `korea_occupation_zones`, a header comment saying the indicators are design judgements and populations rounded estimates. Relations for key pairs only.
- [ ] **Step 3:** `manifest.yaml` → `0.2.0`. `npm run content:check` passes. Commit `content: researched phase 1 starting world and content guidelines`.

### Task 5: Events — research and draft (four batches)

Each batch: research with web search + the fetch helper, draft YAML with `review: { status: draft }`, add flags to `flags.yaml`, write the codex entries the batch links, run `npm run content:check`, commit `content: draft phase 1 events <years>`.

Rules per event: `title`, `summary` (one sentence), `context.whyNow`, `context.actors`, `context.background`, `historiansDebate`, 3 options (label, description, `proposedBy` where someone argued for it, `plausibilityNote` on non-historical options, `outcomeText`, effects), `whatHappened`, ≥2 openable sources with `accessed: 2026-12-21`, `codexLinks`. Windows are single months unless stated; same-month order by `priority`, then id.

| # | id (file) | type | window | decider | options (historical first) | flags set (historical / others) |
|---|---|---|---|---|---|---|
| 1 | `japan_occupation` | anchor | 1945-09 | USA | keep the emperor and reform through him / try Hirohito / abolish the monarchy | `japan_emperor_retained` / `japan_emperor_tried` / `japan_monarchy_abolished` |
| 2 | `marshall_mission` | anchor | 1945-12 | USA | mediate a coalition / back the Nationalists fully / pull out | `china_mediation` / `china_full_backing` / `china_us_withdrawal`; all start `chinese_civil_war` later |
| 3 | `iran_crisis` | anchor | 1946-03 | USA | press at the UN and back Iran / accept a Soviet sphere in the north / threaten force (speculative-ish, see debate) | `iran_crisis_un` / `iran_soviet_sphere` / `iran_ultimatum` |
| 4 | `baruch_plan` | anchor | 1946-06 | USA | Baruch Plan (sanctions, no veto) / Acheson–Lilienthal plan unchanged / keep the monopoly | `baruch_plan` / `acheson_lilienthal_offer` / `atomic_monopoly_kept` |
| 5 | `germany_policy` | anchor | 1946-09 | USA | rebuild the German economy (Byrnes, Stuttgart) / keep the punitive line / negotiate a neutral united Germany | `germany_rebuilding` / `germany_punitive` / `germany_neutral_talks` |
| 6 | `indochina_war` | anchor | 1946-11 | FRA | reassert control by force / keep the March 1946 accords / grant independence | `indochina_war` (starts war) / `indochina_negotiated` / `vietnam_independent` |
| 7 | `truman_doctrine` | anchor | 1947-03 | USA | aid Greece and Turkey / leave it to Britain and the UN / aid Turkey only | `truman_doctrine` / `greece_left_to_britain` / `turkey_only_aid` |
| 8 | `india_partition` | anchor | 1947-06 | GBR | Mountbatten plan, transfer in August / hold out for the Cabinet Mission union / keep the June 1948 date | `india_partitioned` / `india_union_attempt` / `india_transfer_1948` |
| 9 | `marshall_plan` | anchor | 1947-07 | SUN | walk out and keep Eastern Europe out / join on Soviet terms / let Eastern Europe join | `marshall_plan` + `marshall_soviet_boycott` / `marshall_soviet_join` / `marshall_east_allowed` |
| 10 | `indonesia_police_action` | anchor | 1947-07 | NLD | first "police action" / keep to the Linggadjati agreement / recognise the Republic | `dutch_police_action` / `linggadjati_kept` / `indonesia_recognised` |
| 11 | `kashmir_accession` | echo | 1947-10 | IND | accept accession and fly in troops / leave Kashmir to the Maharaja and Pakistan / call a plebiscite first | requires `india_partitioned`; `kashmir_war` / … |
| 12 | `palestine_partition` | anchor | 1947-11 | GBR | refuse to enforce, withdraw by May 1948 / enforce the UN plan / stay under a trusteeship | `british_withdrawal_palestine` / `partition_enforced` / `palestine_trusteeship` |
| 13 | `czech_coup` (slot `czech_crisis_1948`) | anchor | 1948-02 | CSK | Gottwald forces the crisis and takes power / accept the May elections / back down | `czech_coup` / `czech_elections` / `czech_coalition` |
| 14 | `czech_crisis_marshall` (same slot) | variant | 1948-02 | CSK | requires `marshall_east_allowed`: same decision with Marshall aid flowing | as above |
| 15 | `italy_election` | anchor | 1948-04 | USA | covert funding and open aid pressure / stay out / declare aid ends if communists win, without covert action | `italy_us_intervention` / `italy_hands_off` / `italy_open_pressure` |
| 16 | `korea_elections` | anchor | 1948-05 | USA | UN-observed elections in the south / keep negotiating with Moscow / withdraw | `korea_separate_elections` / `korea_joint_talks` / `korea_us_withdrawal` |
| 17 | `israel_independence` | anchor | 1948-05 | ISR | declare independence on 14 May / accept a truce and US trusteeship / delay | requires not `palestine_trusteeship`; `israel_founded` (starts war) / … |
| 18 | `berlin_blockade` (slot `berlin_crisis_1948`) | anchor | 1948-06 | USA | (rewritten, fact-checked) airlift / convoy / withdraw | existing flags |
| 19 | `tito_stalin_split` | anchor | 1948-06 | YUG | defy the Cominform / submit to Moscow / … | `tito_split` / `yugoslavia_submits` / … |
| 20 | `dutch_second_offensive` | echo | 1948-12 | NLD | requires `dutch_police_action`: second offensive / negotiate | … |
| 21 | `nato_founding` (slot `atlantic_alliance`) | anchor | 1949-04 | USA | sign the treaty / guarantees without a treaty / stay out | `nato_founded` / … |
| 22 | `nato_after_berlin` (same slot) | variant | 1949-04 | USA | requires `berlin_withdrawal` | … |
| 23 | `greek_border_closed` | echo | 1949-07 | YUG | requires `tito_split`: close the border to Greek guerrillas / keep supporting them | … |
| 24 | `china_white_paper` (slot `china_endgame`) | anchor | 1949-08 | USA | stop aid and publish the White Paper / large-scale aid / recognise the Communists early | `china_aid_ended` / … |
| 25 | `china_endgame_committed` (same slot) | variant | 1949-08 | USA | requires `china_full_backing` | … |
| 26 | `soviet_bomb` | anchor | 1949-09 | USA | build the hydrogen bomb / no crash programme (GAC) / new negotiations | `hbomb_program` / … |
| 27 | `elysee_accords` | echo | 1949-03 | FRA | requires `indochina_war`: the Bảo Đại solution / talk to Hồ Chí Minh / … | … |
| 28–30 | `war_scare`, `sterling_crisis`, `french_cabinet_crisis` | systemic | 1946-01..1949-12 | — | thresholds on `world.tension`, `GBR.economy`, `FRA.stability`, tuned so the historical baseline does not cross them but single deviations can | … |

Batches: **A** 1–6, **B** 7–12, **C** 13–20, **D** 21–30 and the codex backlog.

- [ ] Batch A drafted, checked, committed.
- [ ] Batch B drafted, checked, committed.
- [ ] Batch C drafted, checked, committed.
- [ ] Batch D drafted, checked, committed.

### Task 6: Tune the numbers

- [ ] **Step 1:** Write a scratch script (not committed) that runs `runBaseline` and every single-choice deviation, printing indicators and which systemic events fired.
- [ ] **Step 2:** Adjust effect sizes so: the baseline fires every anchor and no systemic event; each systemic event is reached by at least one deviation (no "not reached" warnings); tension in the baseline ends roughly 55–65; no indicator is pinned at 0 or 100.
- [ ] **Step 3:** `npm run content:check` with 0 errors and 0 warnings. Commit `content: tune phase 1 effects`.

### Task 7: Fact-check pass and promotion

- [ ] **Step 1:** For each event and codex entry, fetch every source to text again, list each factual claim, mark it supported (with the source), fix or remove it, or move it to `historiansDebate`. Log in `docs/research/phase1-fact-check.md`.
- [ ] **Step 2:** Set passing events to `review: { status: ai-verified, checkedAt: 2026-12-21, notes: … }`.
- [ ] **Step 3:** Correct the About copy and README to describe the check as done; update `about-panel.spec.ts`.
- [ ] **Step 4:** `npm run content:check:production` passes; the prod smoke test's playable branch now runs. Commit `content: fact-check phase 1 and mark verified events`.

### Task 8: Full chain, self-review, merge, follow-ups

- [ ] **Step 1:** Self-review against spec §3, §6.2–6.6 and this plan; play the historical path and one diverged path in the browser.
- [ ] **Step 2:** Full chain green.
- [ ] **Step 3:** Update `docs/superpowers/follow-ups.md`; commit.
- [ ] **Step 4:** Fast-forward `main`, push, confirm CI green.

---

## Follow-ups mapping (section "Plan 3")

| Follow-up | Where |
|---|---|
| About/README describe the research process | Task 7 step 3 |
| Live site shows "No events are ready" | Task 7 (ai-verified events) |
| Germany 1945–49 on the map; legend wording | Task 1 |
| Complete `map-units.yaml`; gwcodes exist; every country has a unit | Task 1 |
| Decouple e2e from seed content | Task 3 |
| Warning for exactly one `real` option | Task 2 |
| "Coming up" respects slots | Task 2 |
| Map-units validator polish (overlap reported once, repeated `--out=`, invalid file test) | Not in scope (tooling polish), stays in follow-ups |
| Map tools fixture name "British India"; export `RAW_FILE` | Not in scope, stays |
| Berlin seed wording "eleven months" | Task 5 batch C (#18) |
| Small map in the full event view | Not in scope; decide after play-testing |
