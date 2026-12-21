# Follow-ups from plan reviews

Findings from code reviews that were deliberately left for a later plan. Each plan should start by checking its section.

## Plan 2b (saves, encyclopedia, settings, About, hosting) — done

Plan 2b (`docs/superpowers/plans/2026-12-20-plan-2b-saves-codex-hosting.md`) resolved every item listed here before it, except one, which moves to the next plan that touches the event window:
- **Small map in the full-screen event view (§7.4).** Deferred: the full view names the location, the main map shows the marker as soon as the view shrinks, and a second D3 map needs per-instance pattern ids and its own zoom. Decide once real events show whether players miss it.

## Later (UI and saves polish, found in the plan 2b reviews)

**Accessibility**
- Focus return when a dialog's opener is `<body>`: Safari and Firefox do not focus a button on mouse click, and map paths are not focusable, so `DialogService` has nothing to return to. Let `open()` take an explicit opener, or track the last `pointerdown` target's `closest('button,a,[tabindex]')`.
- Dialogs have no focus trap (Tab can reach the credits link outside the inert `.app-body`). Acceptable for now.
- Deleting the last save focuses the "Your saves" heading, which then disappears; move focus to the start-screen heading instead.
- No `isComposing` check on the dialog's Escape (matters once a dialog has a text field).
- Replacing a `notice` with another `notice` reuses the dialog instance and does not re-focus its heading.

**Saves**
- `restore()` reads the cached save list; a resume within milliseconds of a pending autosave (or two overlapping refreshes) can use a stale list. Update `_saves` in `persist()` before awaiting the repository.
- After an IndexedDB failure the service falls back to memory: earlier IndexedDB saves vanish from the list, and `remove()` leaves the record in IndexedDB. The save-with-fallback block is duplicated in `persist` and `importText`.
- Importing a timeline silently overwrites local saves with the same `saveId` (can roll back progress); consider asking.
- `LocalSaveRepository` has no `onversionchange`/`onclose` handling; add it before the first schema bump (DB_VERSION 2).
- A save made with another content version that still replays restores silently (§10 allows it); a short "made with an older content version" note would be kinder.
- `GameService.enter()` sets the save before `advance()`; if `advance` ever threw, the state would be half-entered.

**Layout and polish**
- Phones: `.desk` keeps `padding-bottom: 62vh` even when no sheet is shown; the "Start screen" menu link wraps; the tension value touches its meter.
- Wide screens: the 2:1 map leaves an empty band below it at about 1200×900.
- The credits link opens `map/NOTICE.md` (served as text/markdown; Firefox may download it). Pointing it at the About dialog, which has the full credits, would be nicer.
- Codex: escape the entry id in the `button[data-entry=…]` selector (`CSS.escape`).

**Tests**
- Untested: "Replay from the last valid point", Cancel/Escape and `canReplay: false` in the recovery dialog through App; 'fresh' on a broken continue-mode save; a `persist` rejection; `App.start()` error notice; the `SAVE_REPOSITORY` factory; the settings panel's "does not keep settings" banner.
- `--text-size` set by `SettingsService` leaks between unit specs; reset it in `afterEach`.
- e2e: the map-click test does not check which country opened; the settings test has no baseline; the broken-import test does not assert that no save was created.
- The production smoke test only covers the not-ready start screen until production content has an `ai-verified` event; then its playable branch runs.

## Plan 3 (phase 1 research and content) — done

Plan 3 (`docs/superpowers/plans/2026-12-21-plan-3-phase1-content.md`) delivered 30 phase 1 events (20 anchors, 3 variants, 4 echoes, 3 systemic), 55 encyclopedia entries, a researched starting world for 24 countries and a complete 1945–1949 map, all `ai-verified` (content 0.2.0). It resolved these items from the list it inherited:
- About page and README now describe the research process as it was actually done (see the first item below).
- The live site has `ai-verified` events, and the production smoke test's playable branch runs.
- Germany on the map: two game countries (`DEU` western zones, `DDR` Soviet zone) with display names for the zones until the two states exist; Korea likewise. The legend says "Neutral / unaligned".
- `map-units.yaml` is complete for phase 1; a test checks every gwcode exists in the TopoJSON, and the validator requires a map unit for every country.
- The e2e UI tests run on a fixed bundle (`e2e/fixture-content.ts`), plus a content-agnostic test that follows history to a 0% report.
- Validator warning when exactly one option is `real` and one is historical.
- "Coming up" resolves slots like the scheduler.
- The Berlin seed wording ("eleven months") was rewritten during fact-checking.

Still open from that list (tooling polish, not content):
- Map-units validator polish: report each overlapping gwcode once; reject a repeated `--out=`; test an invalid `map-units.yaml`.
- The map tools test fixture calls the pre-1947 unit "British India", but the data calls it "India". Also export `RAW_FILE` from one module.
- **Small map in the full-screen event view (§7.4).** Still deferred; decide after play-testing with the real events.

## Found during plan 3

**Research and verification**
- **Independent re-check.** Plan 3 ran inline without subagents (a token-usage experiment), so the fact-check was a separate pass of the drafting session, not the independent check the spec's §6.4 step 2 describes. Before a wide release, have a fresh agent that sees only the YAML and its sources re-check every event and encyclopedia entry, then update `docs/research/phase1-fact-check.md` and the About text ("not an independent reviewer").
- Many events lean on Wikipedia as one of their sources. Add more scholarly or archival sources (FRUS documents, Wilson Center Digital Archive, academic articles) when revisiting events, especially for India/Pakistan, Kashmir, Palestine/Israel, Korea and Indonesia.
- Encyclopedia entries have no `review` field, so they cannot be marked draft or verified individually. Consider adding one.
- The nightly source-link check (§6.3, non-blocking) does not exist yet. The fact-check showed sources change (a Wikipedia rate limit, a GlobalSecurity page that now covers a different topic); a scheduled CI job that fetches every `url` would catch rot.
- Populations in `phases/phase1.yaml` are rounded estimates without a cited source, and the 0–100 values are design judgements (documented in the file). Cite a population source (for example the Maddison Project) when phase 2 adds its starting world.

**Content tooling and engine**
- `endWar` and `addCasualties` throw if the war does not exist. The new mixed-playthrough test catches this at test time; a static validator check (war referenced only on paths where it was started) would give clearer errors.
- Variant and systemic events have no historical option, so the report's "history chose" line has nothing to show for them; check how the report reads after a variant fires.
- The baseline world's prosperity indicator is low (about 23) because China and India dominate the population weighting with low economy values. Fine for comparisons with history, but revisit the scoring weights (§8.3) during play-testing.
