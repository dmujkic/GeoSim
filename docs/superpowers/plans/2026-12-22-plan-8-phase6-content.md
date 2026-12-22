# GeoSim Plan 8: Phase 6 (1980–1991) — Implementation Plan

> **For agentic workers:** drafting agents per batch (they do not run git), an independent fact-check
> subagent per batch (spec §6.4 step 2), an independent re-check of every fix, research for real
> alternatives where the drafting sources show only the historical option, a consequences pass, and a final
> whole-branch review subagent on the strongest model. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make phase 6, "Endgame" (January 1980 to December 1991), the last phase of the game, playable from
history or as a continuation of a phase 5 world: about 24 researched anchors plus echoes, variants and
systemic events, encyclopedia entries and a 1980–1991 map, following the consequence rules (every alternative
changes something later, phase 5 choices are read) and independently fact-checked before they are
`ai-verified`.

**Architecture:** As plans 5–7. The phase 6 start is derived from phase 5's historical end through a
`transition`. Phase 6 ends the game: its report is the last one (the app already shows no "next phase").

**Spec:** §3 (phase 6: Solidarity, Gorbachev, 1989 revolutions, Yugoslav crisis, Soviet collapse), §5.1, §6,
§7.2, §7.7. **Follows:** the consequences pass (main at 46633cc). **Follow-ups:** `docs/superpowers/follow-ups.md`
("After plan 7", "After the consequences pass").

## Decisions made while planning (2026-12-22)

- **Phase 6:** id 6, "Endgame", `1980-01` to `1991-12`.
- **New countries (`fromPhase: 6`):** `IRQ` Iraq (the Iran–Iraq war, the Gulf War) and `ARG` Argentina (the
  Falklands). Kuwait, Lebanon, Grenada, Nicaragua, the Philippines, South Africa, Romania and Yugoslavia's
  republics appear as map points or existing units only.
- **The Soviet–Afghan war** is not a war object: wars need a country on each side, and the insurgents are not
  one. It is modelled with a flag (`soviet_afghan_war`, set where phase 5's invasion happened), recurring
  costs (`later` effects) while it lasts, and an event that ends it (the withdrawal decision). Worlds where
  Moscow did not invade read that instead (phase 5's `aid_only`).
- **Phase 5 threads to pick up:** the hostage crisis (running at the start in history), the Afghan response
  (sanctions, Olympic boycott, aid to the insurgents), SALT II, and the phase 5 choices listed in the
  follow-ups (Camp David or Geneva, the Shah kept out, Kabul cut off, China normalisation delayed, the OAS force
  in Nicaragua, no Soviet invasion).
- **Germany and the Soviet Union on the map:** unification (October 1990 in history) and the Soviet breakup
  (Baltic states from September 1991; the rest at the end of 1991) depend on the player's world through
  flags (`ifFlag`), so a world where they did not happen keeps the old map.
- **Alternatives:** every anchor offers at least two options the sources show as really proposed or
  considered (FRUS where published for the period, Wilson Center, National Security Archive, Reagan and Bush
  library documents, Hansard, scholarly sources).
- **Verification:** as plan 7; results in `docs/research/phase6-fact-check.md`.
- **Content version:** `0.9.0`.

## Global Constraints

As plan 7 and `content/GUIDELINES.md`, including "Consequences". Sensitive topics: Afghanistan, the
Iran–Iraq war (chemical weapons), Lebanon 1982 (Sabra and Shatila), martial law in Poland, Central America,
Tiananmen, Romania 1989, the Yugoslav wars' beginning, the Gulf War. Full chain before merge.

---

### Task 1: Phase 6 world, countries and map
- [ ] `IRQ`, `ARG` with `fromPhase: 6`; `phases/phase6.yaml` derived from phase 5 (`npm run content:derive-start -- 6`)
  with 1980 populations and a `transition` (changes by 1980 that phase 5 has no events for); map units for
  1980–1991 (Germany and the Soviet successor states by `ifFlag`); `npm run map:build`.

### Task 2: Events (three batches)

| Batch | Events (research decides the final list) |
|---|---|
| A, 1980–83 | the answer to Afghanistan; the hostage rescue; the Gdańsk strikes and Solidarity; the Iran–Iraq war; martial law in Poland; the Falklands; Lebanon 1982; the Euromissiles; KAL 007 / Able Archer |
| B, 1984–88 | aid to the Contras; Gorbachev's succession; Chernobyl; Reykjavík; the Philippines 1986; sanctions on South Africa; the INF Treaty; leaving Afghanistan |
| C, 1989–91 | Tiananmen; Poland's Round Table; Hungary opens its border; the Berlin Wall falls; German unification; Romania; the Gulf War; the Baltic crackdown; Yugoslavia 1991; the August coup; the end of the Soviet Union; systemic events |

Each batch: research → draft → `content:check` → commit → independent check and alternatives research → fixes
→ re-check → commit.

### Task 3: Consequences, tune, review, release
- [ ] Every phase 6 alternative changes a later event; phase 5 choices are read (follow-ups list); the last
  events' choices show in the final report where no later event exists.
- [ ] Historical drift plausible (tension high in 1983, falling from 1987; the Soviet bloc gone by 1991).
- [ ] e2e for phase 6 from history and continued from phase 5; the game's end reads as an end.
- [ ] Final whole-branch review on the strongest model; fix findings.
- [ ] Content 0.9.0; log, README, follow-ups; full chain; merge; deploy.
