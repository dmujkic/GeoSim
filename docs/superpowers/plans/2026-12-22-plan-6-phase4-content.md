# GeoSim Plan 6: Phase 4 (1963–1972) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans for drafting, with an independent fact-check subagent per content batch (spec §6.4 step 2), an independent re-check of every fix, research agents for real alternatives where the drafting sources show only the historical option, and a final whole-branch review subagent on the strongest model. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make phase 4, "Upheaval" (January 1963 to December 1972), playable from history or as a continuation of a phase 3 world: about 25 researched anchors plus variants, echoes and systemic events, encyclopedia entries and a 1963–1972 map, all following the consequence rules and independently fact-checked before they are `ai-verified`.

**Architecture:** As plan 5: YAML under `content/` checked by `tools/content`; no engine features expected. The phase 4 start is derived from phase 3's historical end through a `transition`. Map entries may use `ifFlag` for states whose independence depends on the player's world.

**Spec:** §3 (phase 4: Vietnam, Six-Day War, Prague Spring, Sino-Soviet split, détente), §5.1, §6, §7.2, §7.7. **Follows:** plan 5 and the phase 3 open items (main at 9344045). **Follow-ups:** `docs/superpowers/follow-ups.md`.

## Decisions made while planning (2026-12-22)

- **Phase 4:** id 4, "Upheaval", `1963-01` to `1972-12`.
- **New countries (`fromPhase: 4`):** `BGD` Bangladesh (territory from December 1971, by `ifFlag`), `CHL` Chile. Others (Laos, the Dominican Republic) appear only as map points.
- **Worlds from earlier phases:** every phase 4 event requires the facts its text relies on. In particular the Vietnam events need a divided Vietnam (`vietnam_partitioned` and not `vietnam_united_communist`); the Six-Day War needs Israel; the Prague Spring needs a communist Czechoslovakia in the Warsaw Pact; the Cuban and Berlin echoes need Castro's Cuba and the Wall. A war carried in from phase 3 (Algeria after "fight on") gets an echo that ends it.
- **Alternatives:** every anchor offers at least two options the sources show as really proposed or considered; where drafting sources show none, a research agent searches FRUS and similar sources before the batch is checked.
- **Verification:** as plan 5. Results in `docs/research/phase4-fact-check.md`.
- **Content version:** `0.6.0`.

## Global Constraints

As plan 5 and `content/GUIDELINES.md` (including "Consequences"). Sensitive topics in this phase: Vietnam (civilian deaths, My Lai), the Six-Day War and occupied territories, Indonesia 1965–66, the Cultural Revolution, Biafra, Bangladesh 1971, Chile 1970–73: name events plainly, give each side's view and figures from sources. Full chain before merge.

---

### Task 1: Phase 4 world, countries and map

- [ ] `countries.yaml`: `BGD`, `CHL` with `fromPhase: 4`; `phases/phase4.yaml` derived from phase 3 (`content:derive-start -- 4`) with 1963 populations and a `transition`; map units for the new countries and for colonies that become independent in 1963–72; `npm run map:build`.

### Task 2: Events (three batches)

| Batch | Events (research decides the final list) |
|---|---|
| A, 1963–65 | Partial Test Ban Treaty; the coup against Diệm; the Gulf of Tonkin; American ground troops in Vietnam (1965); the Dominican intervention; the India–Pakistan war of 1965; Indonesia 1965 |
| B, 1966–68 | France leaves NATO's command; the Cultural Revolution; the Six-Day War; the Tet Offensive and Johnson's choice; the Non-Proliferation Treaty; the Prague Spring |
| C, 1969–72 | The Sino-Soviet border clashes; Vietnamization; Ostpolitik; Chile 1970; Bangladesh 1971; Nixon to China; SALT I; echoes for worlds from earlier phases; three systemic events |

Each batch: research → draft → `content:check` → commit → independent check (and alternatives research where needed) → fixes → re-check → commit.

### Task 3: Tune, review, release

- [ ] Historical drift plausible (tension through the decade, détente by 1972); closures and branches measured; no war left running without a way out.
- [ ] e2e for phase 4 from history and continued from phase 3.
- [ ] Final whole-branch review on the strongest model; fix findings.
- [ ] Content 0.6.0; log, About, README, follow-ups; full chain; merge; deploy.
