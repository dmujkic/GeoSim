# Phase 6 drafting: shared brief for writing agents

Repository: this repo, branch `feat/phase-6` (you do NOT run git commands that change state: no add, commit,
stash, checkout or reset). Prefix every node/npm command with `source ~/.nvm/nvm.sh && nvm use >/dev/null && `.
Scratch files only in your own `mktemp -d` folder, never in the repo. `npm run content:check` takes about a
minute: run it with a Bash timeout of 600000 ms and write its output to a file in your folder.

## Read first

- `docs/superpowers/plans/2026-12-22-plan-8-phase6-content.md` (decisions for phase 6).
- `content/GUIDELINES.md`, all of it: voice, sources, options, sensitive topics, effects, consequences.
- `tools/content/src/schema.ts` (the event format).
- Three phase 5 events as models of finished, verified work: `content/events/phase5/middle_east_1978_79.yaml`,
  `content/events/phase5/asia_1978_79.yaml`, `content/events/phase5/systemic.yaml`.
- `content/phases/phase6.yaml` (the starting world: countries, flags, wars at January 1980) and
  `content/flags.yaml` (facts and their `mentions`).

## What to write

Anchors for your batch in `content/events/phase6/<topic>.yaml` (one file per topic or two-three related events;
only files you create). For each anchor:

- The real decider at the real moment; `summary`/`whyNow` in the present tense, `whatHappened` and
  `historiansDebate` in the past tense; plain English for a general reader.
- **Sources you actually opened** (never from memory): at least two independent sources per anchor, at least one
  of them not Wikipedia; prefer Office of the Historian and FRUS (published for 1977–80 and some 1981–88
  volumes), the Wilson Center Digital Archive, the National Security Archive (nsarchive.gwu.edu), presidential
  libraries, UN documents, Hansard, academic sources. Every factual claim must be supported by a cited source;
  cut what you cannot support. Give `accessed: 2026-12-22`. Sites that refuse automated reads are not used.
- **At least two options really proposed or considered at the time** (`plausibility: real`, `proposedBy`, a
  `plausibilityNote` saying what the source says, short exact quotes allowed). If you cannot find a second real
  one, use a `speculative` alternative and say so in your report.
- Effects on the guideline scale; options that use force carry costs; atrocities never win points.
- `review: { status: draft }`.
- Consequences: each non-historical option sets a flag (append new flags to `content/flags.yaml` with a shell
  append only — `cat >> content/flags.yaml <<'EOF' ... EOF` — never rewrite it; other agents append too), and
  later events of YOUR batch read them where natural (notes, branches, requires). Cross-batch consequences are
  added later by the main session; list in your report which flags later events should read.
- Worlds that differ from history: before writing an event that builds on an earlier outcome (Soviet troops in
  Afghanistan, the hostage crisis, Solidarity, Gorbachev in power, the Wall open…), check which flag marks it,
  `requires` it, and if it is a fact other texts rely on, mark it `fact: true` with `mentions` in your appended
  flag entry. Phase 5's alternatives that matter here: `soviet_invasion_afghanistan:aid_only` (no invasion),
  `shah_admitted:keep_out` (no hostage crisis), `salt_ii:no_treaty`, `camp_david:geneva`,
  `china_normalization:wait`, `nicaragua_1979:oas_force`. Where a big phase 5 deviation removes an anchor's
  premise, either require the fact (the event skips) or write a short variant/echo for that world.
- Sensitive topics: neutral, each side's perspective and that of affected populations, figures as the sources'
  ranges.

## Done means

- `npm run content:check` → 0 errors; no warnings from your events except "changes no later event" for options
  whose consequence belongs in another batch (list them).
- `npm test -w @geosim/content-tools` passes.
- Report (final message, compact): per event: id, date, decider, options (historical marked; each option's
  `proposedBy` and source), sources; new flags and facts; flags other batches should read; anything you could
  not source.
