# GeoSim Plan 5: Phase 3 (1956–1962) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans for the code tasks and drafting, with an independent fact-check subagent per content batch (spec §6.4 step 2), an independent re-check of every fix, and a final whole-branch review subagent on the strongest model (the user's standing preference: keep review gates). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make phase 3, "Thaw and brinkmanship" (January 1956 to December 1962), playable from history or as a continuation of a phase 2 world: about 22 researched anchors plus variants, echoes and systemic events, encyclopedia entries, a 1956–1962 map, and the consequence rules from the consequences pass (facts, closed options, outcome branches), all independently fact-checked before they are marked `ai-verified`.

**Architecture:** No new engine features are expected. Phase 3 is YAML under `content/` (a phase file derived from phase 2's historical end, countries, map units, events, encyclopedia entries, flags), checked by `tools/content`. The map file for 1956–1962 comes from the existing per-phase map build.

**Tech Stack:** as plan 4 (YAML + zod, TypeScript engine, Angular 22, mapshaper, Vitest, Playwright, Node 24).

**Spec:** §3 (phase 3: Suez, Hungary, Sputnik, African decolonization, Berlin Wall, Cuban Missile Crisis), §5.1, §6, §7.2, §7.7. **Follows:** plan 4, the phase 1 re-check and the consequences pass (main at 20fc29f). **Follow-ups:** `docs/superpowers/follow-ups.md`.

## Decisions made while planning (2026-12-21)

- **Phase 3:** id 3, "Thaw and brinkmanship", `1956-01` to `1962-12`.
- **New countries (`fromPhase: 3`):** `HUN` Hungary, `CUB` Cuba, `GHA` Ghana (territory from its independence in March 1957), `COD` the Congo (Léopoldville; territory from June 1960), `DZA` Algeria (territory from July 1962; France decides until then). Other new states of 1956–62 are drawn on the map as land outside the game, as before.
- **Historical start of phase 3 = phase 2's historical end,** continued through a phase 3 `transition` for real changes by 1956 that phase 2 has no events for. `npm run content:derive-start -- 3` prints it; the continuity test in `real-content.test.ts` already covers every phase.
- **Consequences:** every phase 3 event is written for the world it fires in. New facts get `fact: true` and `mentions` (for example the Suez invasion, a Soviet-controlled Hungary, the Berlin Wall, Castro's Cuba). Earlier facts phase 3 relies on (NATO, the Warsaw Pact, a divided Germany, Israel, the People's Republic, West Berlin) are required or handled. At least one closed option and two outcome branches per batch where the world plausibly changes the choice.
- **Verification:** as plan 4 and the phase 1 re-check: drafted by the main session; separate checker agents per batch see only the files, the guidelines and the sources; fixes are re-checked by another agent; results go in `docs/research/phase3-fact-check.md`.
- **Content version:** `0.5.0`.

## Global Constraints

As plan 4 and `content/GUIDELINES.md` (including "Consequences"): cited, openable sources for every claim; two independent sources per anchor; at least two `real` options or a speculative alternative per anchor; sensitive-topic rules (Hungary 1956, the Congo and Lumumba, Algeria, the Great Leap famine are named plainly with each side's view, figures from sources); only `ai-verified` ships; never change repo visibility; keep the user's email out; full chain before merge: `npm run typecheck && npm test && npm run content:check && npm run content:check:production && npm run app:build && npm run app:e2e && npm run app:e2e:prod`.

---

### Task 1: Phase 3 world, countries and map

- [ ] `countries.yaml`: `HUN`, `CUB`, `GHA`, `COD`, `DZA` with `fromPhase: 3`.
- [ ] `phases/phase3.yaml` from `content:derive-start -- 3`, plus values for the new countries and a `transition` (for example Austria's neutrality treaty of 1955 is outside the game; Khrushchev's rise is modelled by events). Header comment as in phase 2.
- [ ] `map-units.yaml`: Hungary 310 → HUN; Cuba 40 → CUB; Ghana 452 → GHA (from 1957-03); Congo 490 → COD (from 1960-06); Algeria 615 → DZA (from 1962-07). `npm run map:build` writes `borders-1956-1962.topo.json`; check its size.
- [ ] `content:check` passes; the continuity test passes for phase 3. Commit.

### Task 2: Events — research and draft (three batches)

| # | id | type | window | decider | options (historical first) |
|---|---|---|---|---|---|
| 1 | `secret_speech` | anchor | 1956-02 | SUN | denounce Stalin's crimes in a closed session / keep silent / publish openly |
| 2 | `aswan_dam` | anchor | 1956-07 | USA | withdraw the Aswan Dam offer / keep funding it / … |
| 3 | `suez_crisis` (slot `suez`) | anchor | 1956-10 | GBR | invade with France and Israel / negotiate at the UN / accept the nationalisation |
| 4 | `suez_without_israel` (slot `suez`) | variant | 1956-10 | GBR | requires no Israel (phase 1 trusteeship worlds) |
| 5 | `suez_us_response` | echo | 1956-11 | USA | requires the invasion: force a withdrawal (financial pressure, UN) / back the allies / … |
| 6 | `polish_october` | anchor | 1956-10 | SUN | accept Gomułka / intervene |
| 7 | `hungarian_revolution` (slot `hungary`) | anchor | 1956-11 | SUN | crush the revolution / let Hungary leave the Warsaw Pact / negotiate with Nagy |
| 8 | `hungary_without_pact` (slot `hungary`) | variant | 1956-11 | SUN | requires no Warsaw Pact |
| 9 | `eisenhower_doctrine` | anchor | 1957-01 | USA | ask Congress for the doctrine / … |
| 10 | `ghana_independence` | anchor | 1957-03 | GBR | independence on schedule / delay |
| 11 | `sputnik` | anchor | 1957-10 | USA | crash programme (NASA, education act) / … |
| 12 | `great_leap_forward` | anchor | 1958-05 | CHN | (sensitive) |
| 13 | `lebanon_1958` | anchor | 1958-07 | USA | land the Marines / stay out |
| 14 | `taiwan_strait_1958` | anchor | 1958-08 | USA | requires the People's Republic and Taiwan |
| 15 | `berlin_ultimatum` | anchor | 1958-11 | USA | requires West Berlin |
| 16 | `algeria_self_determination` | anchor | 1959-09 | FRA | requires the Algerian war |
| 17 | `cuba_embargo` | anchor | 1960-10 | USA | after the revolution |
| 18 | `u2_incident` | anchor | 1960-05 | USA | |
| 19 | `congo_crisis` | anchor | 1960-07 | USA | (sensitive) |
| 20 | `sino_soviet_split` | anchor | 1960-07 | SUN | requires the People's Republic |
| 21 | `bay_of_pigs` | anchor | 1961-04 | USA | requires Castro's Cuba |
| 22 | `berlin_wall` | anchor | 1961-08 | SUN | requires West Berlin and a divided Germany |
| 23 | `evian_accords` | anchor | 1962-03 | FRA | requires the Algerian war |
| 24 | `cuban_missile_crisis` | anchor | 1962-10 | USA | quarantine / air strike / accept the missiles |
| 25 | `missile_crisis_deal` | echo | 1962-10 | SUN | requires the quarantine |
| 26–28 | systemic | systemic | thresholds | — | fire only off the historical path |

The table is a starting point: research decides the final options, deciders and windows. Batches: **A** 1–11 (1956–57), **B** 12–20 (1958–60), **C** 21–28 (1961–62). Each batch: research from sources → draft → `content:check` → commit → independent check → fixes → re-check → commit.

### Task 3: Tune, review, release

- [ ] Tuning: every anchor reached by the baseline; no systemic event on the baseline; closures and branches measured across random playthroughs (each happens, none on history); tension ends near its 1962 level.
- [ ] e2e: the real-content tests also cover phase 3 (start from history; continue from phase 2).
- [ ] Final whole-branch review by a subagent on the strongest model; fix findings.
- [ ] `manifest.yaml` 0.5.0; About, README; follow-ups; full chain; fast-forward main; push; CI and deploy green.
