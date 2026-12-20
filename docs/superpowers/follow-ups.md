# Follow-ups from plan reviews

Findings from code reviews that were deliberately left for a later plan. Each plan should start by checking its section.

## Plan 2b (saves, encyclopedia, settings, About, hosting)

**Before hosting**
- Add a production-bundle smoke test (`ng build` + static server), since the dev e2e only covers draft content.
- Choose a public "Report an error" destination: the repo is private, so the GitHub issue link only works for its owner.
- Set `base-href` for the host. `CONTENT_URL` and `MAP_URL` are already relative.

**Saves and continue (GameService API)**
- `restore(save)`: replay the save's choices onto a new world. If the save no longer matches the content, use the spec §10 flow ("Replay from the last valid point, or start fresh?").
- `startPhase(id, { mode: 'historical' | 'continue', from?: WorldState })`.
- A readonly `choices` computed from `world().log`, and one autosave hook after `choose()`.
- The baseline for a "continue" phase must still start from history (`createWorld(content, phase)`).
- Derive the phase number and start date shown on the start screen from content instead of hard-coding "Phase 1" and "September 1945". Also derive `startPhase(1)` in `app.ts`.

**Dialogs and accessibility**
- Build one shared dialog primitive (focus return, `inert` background) for settings, the encyclopedia and import.
- Give the map a keyboard and screen-reader route (e.g. a country list) for the country panel. Hover is currently mouse-only.
- Heading levels: in `result-panel` the h3 comes before the h2, and in `phase-report` the headings go h1 → h3. The verdict `<th>` in the phase report is empty.
- Top bar: show tension as text as well, and drop the non-standard `aria-valuenow` on `<meter>`.

**Map and layout**
- Narrow-screen bottom sheet (spec §7.4).
- Smaller markers for upcoming events (§7.3).
- A small map in the full-screen event view (§7.4). If added, make the pattern ids unique per map.
- Stop the crisis marker growing with zoom by counter-scaling it by 1/k.
- Memoise unit paths per date: they are currently rebuilt on every world change.
- Layout pass for the small map and empty space at about 1200×900.
- Catch a malformed topology in `loadBorders` so the map banner shows instead of a TypeError.

**Tests**
- A "save survives a reload" e2e (spec §11).
- A diverged-path e2e (§11).
- No-divergence report test, report-URL encoding edge case, phase-end divergence test, and a log assertion for diverged `baselineAt`.

**Housekeeping**
- Remove unused `@angular/forms` and `@angular/router` (keep the router if 2b routes the encyclopedia or About page).
- Remove the stray blank line in `app.config.ts`.

## Plan 3 (phase 1 research and content)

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
