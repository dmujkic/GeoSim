# GeoSim Plan 7: Phase 5 (1973–1979) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans for drafting, with an independent fact-check subagent per content batch (spec §6.4 step 2), an independent re-check of every fix, research agents for real alternatives where the drafting sources show only the historical option, and a final whole-branch review subagent on the strongest model. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make phase 5, "Détente and its cracks" (January 1973 to December 1979), playable from history or as a continuation of a phase 4 world: about 20 researched anchors plus echoes, variants and systemic events, encyclopedia entries and a 1973–1979 map, all following the consequence rules and independently fact-checked before they are `ai-verified`.

**Architecture:** As plans 5 and 6. The phase 5 start is derived from phase 4's historical end through a `transition`; the Vietnam War is running at that start and must be resolved in this phase.

**Spec:** §3 (phase 5: oil crisis, Helsinki Accords, Iranian Revolution, Afghanistan), §5.1, §6, §7.2, §7.7. **Follows:** plan 6 (main at 26c9d58). **Follow-ups:** `docs/superpowers/follow-ups.md`.

## Decisions made while planning (2026-12-22)

- **Phase 5:** id 5, "Détente and its cracks", `1973-01` to `1979-12`.
- **New countries (`fromPhase: 5`):** `AFG` Afghanistan, `AGO` Angola (territory from November 1975, by `ifFlag`). Ethiopia, Somalia, Nicaragua and Cyprus appear only as map points.
- **Vietnam:** the Paris Peace Accords event ends the American war; the war between North and South continues until the fall of Saigon event; worlds where there was no American war, or where Vietnam was already united, skip both or get echoes.
- **Alternatives:** every anchor offers at least two options the sources show as really proposed or considered, found by research agents in FRUS and similar sources where needed.
- **Verification:** as plan 6; results in `docs/research/phase5-fact-check.md`.
- **Content version:** `0.7.0`.

## Global Constraints

As plan 6 and `content/GUIDELINES.md`. Sensitive topics: Chile 1973 and the Pinochet regime, the Yom Kippur War, Cyprus 1974, the fall of Saigon and the boat people, Angola, the Iranian Revolution, Afghanistan. Full chain before merge.

---

### Task 1: Phase 5 world, countries and map
- [ ] `AFG`, `AGO` with `fromPhase: 5`; `phases/phase5.yaml` derived from phase 4 with 1973 populations and a `transition`; map units (Angola by `ifFlag`; colonies independent in 1973–79 leave their rulers); `npm run map:build`.

### Task 2: Events (three batches)

| Batch | Events (research decides the final list) |
|---|---|
| A, 1973–74 | Paris Peace Accords; the coup in Chile; the Yom Kippur War airlift; the oil embargo; Cyprus 1974 |
| B, 1975–77 | the fall of Saigon; the Helsinki Final Act; Angola; the Panama Canal treaties; the Ogaden war |
| C, 1978–79 | Camp David; normalisation with China; the Iranian Revolution; SALT II; Nicaragua; the hostage crisis; the Soviet invasion of Afghanistan; systemic events |

Each batch: research → draft → `content:check` → commit → independent check and alternatives research → fixes → re-check → commit.

### Task 3: Tune, review, release
- [ ] Historical drift plausible (détente's peak in the mid-1970s, rising tension by 1979); closures and branches measured; no war without a way out except history's own (Afghanistan at the end of 1979).
- [ ] e2e for phase 5 from history and continued from phase 4.
- [ ] Final whole-branch review on the strongest model; fix findings.
- [ ] Content 0.7.0; log, README, follow-ups; full chain; merge; deploy.
