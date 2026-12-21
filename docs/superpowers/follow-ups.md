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

## Plan 3 (phase 1 research and content)

- The About page and README describe the research process (AI research with cited sources, a separate AI fact-check that opens each source, only `ai-verified` events in production). Plan 3 must make that true, or the copy must change.
- The live site (GitHub Pages, once the repo is public) shows "No events are ready for this phase yet" until at least one phase 1 event is `ai-verified`.

- **Germany 1945–49 on the map.** Both occupation-era units map to DEU, which is non-aligned in phase 1, so the Soviet and western zones are drawn as "Non-aligned". CShapes also names them "German Federal Republic" and "German Democratic Republic" from 1945-06, before those states existed. Options:
  - Split the zones into separate game units.
  - Let `map-units.yaml` entries carry a display `name` override and a `bloc` (e.g. "Soviet occupation zone").
  - Also consider renaming the "Non-aligned" legend to something less anachronistic before 1955, e.g. "Neutral / unaligned".
- Complete `content/map-units.yaml` for phase 1. Validate that every gwcode exists in the TopoJSON and that every game country has at least one unit.
- **Decouple the e2e from seed content.**
  - Serve a fixed e2e bundle via `page.route` (reuse `src/testing/test-content.ts`) for the UI-mechanics test.
  - Add a content-agnostic smoke test that always takes the historical option until the report appears, then expects 0% divergence.
- Add a validator warning when an event has exactly one `plausibility: real` option. Otherwise the "What if" badges reveal the historical option, which the global constraint forbids.
- When slot variants are authored, make "Coming up" respect slot resolution, since it could list two variants of one slot.
- Map-units validator polish:
  - Report each overlapping gwcode once.
  - Reject a repeated `--out=`.
  - Add a test for an invalid `map-units.yaml`.
- The map tools test fixture calls the pre-1947 unit "British India", but the data calls it "India". Also export `RAW_FILE` from one module.
- Seed event wording: "over about eleven months" in `berlin_blockade.yaml` mixes the blockade's length with the airlift's tonnage. Fix it during fact-checking.
