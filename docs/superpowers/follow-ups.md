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
- ~~**Independent re-check.**~~ Done after plan 4: separate agents re-checked all 30 phase 1 events and 55 encyclopedia entries, and every fix was re-checked; see `docs/research/phase1-fact-check.md`.
- Many events lean on Wikipedia as one of their sources. Add more scholarly or archival sources (FRUS documents, Wilson Center Digital Archive, academic articles) when revisiting events, especially for India/Pakistan, Kashmir, Palestine/Israel, Korea and Indonesia.
- Encyclopedia entries have no `review` field, so they cannot be marked draft or verified individually. Consider adding one.
- The nightly source-link check (§6.3, non-blocking) does not exist yet. The fact-check showed sources change (a Wikipedia rate limit, a GlobalSecurity page that now covers a different topic); a scheduled CI job that fetches every `url` would catch rot.
- Populations in `phases/phase1.yaml` are rounded estimates without a cited source, and the 0–100 values are design judgements (documented in the file). Cite a population source (for example the Maddison Project) when phase 2 adds its starting world.

**Content tooling and engine**
- `endWar` and `addCasualties` throw if the war does not exist. The new mixed-playthrough test catches this at test time; a static validator check (war referenced only on paths where it was started) would give clearer errors.
- Variant and systemic events have no historical option, so the report's "history chose" line has nothing to show for them; check how the report reads after a variant fires.
- The baseline world's prosperity indicator is low (about 23) because China and India dominate the population weighting with low economy values. Fine for comparisons with history, but revisit the scoring weights (§8.3) during play-testing.

## Plan 4 (phase 2, 1950–1955)

Plan 4 (`docs/superpowers/plans/2026-12-21-plan-4-phase2-content.md`) added phase 2 "The hot edges": 27 events (21 anchors, 2 variants that depend on phase 1 choices, 3 echoes, 3 systemic), 28 encyclopedia entries, Taiwan, Guatemala and South Vietnam as countries that start in phase 2, a 1950–1955 map, and a starting world derived from phase 1's historical end. Phase 2 events were fact-checked independently (spec §6.4), with every fix re-checked; see `docs/research/phase2-fact-check.md`.

Still open:
- The final review found that a continued historical world did not match "start from history" in phase 2 (China's relations, governments, a running civil war). Fixed: phase 1's China endgame now ends the civil war and sets the People's Republic's relations, phases can define a `transition` applied when continuing (phase 2 uses it for the 1949 German states, postwar governments and North Korea's army), and a content test asserts both starts are the same world, with nothing pending. A real phase 1 echo for the founding of the two German states in 1949 would still be better than the transition for that part.
- The reachability explorer looks only one phase back and plays only history after a continued start. Once phase 3 exists, a variant needing a phase 1 deviation carried through phase 2 would be reported unreachable; chain end worlds across phases (with deduplication) then.
- South Vietnam (`RVN`) exists from January 1950 with its own population, although its territory is on the map only from May 1954 and Vietnam's population is also counted in `VNM`. Indicators weight by population, so this double-counts about 12 million people until 1954.
- Subagents share the session's scratchpad: one fact-checker overwrote a helper script there. Tell agents to use their own `mktemp -d` folder (done for later checks).

## After the consequences pass

Later events now follow the player's world: fact flags with mention words and a premise check in `content:check`, options that close in a world that rules them out, and outcome branches that depend on the world or on earlier choices (see `content/GUIDELINES.md`, "Consequences"). Open:

- The explorer still checks only one deviation before an event (plus one chosen branch option, and one phase back). Chains of several deviations are covered only by the random playthroughs in `real-content.test.ts`, which check that nothing breaks, not the premise check.
- Mention words are matched exactly; a fact whose text is phrased in a new way can slip through. Review `mentions` when adding events that build on a fact.
- Context text (why now, background) cannot vary with the world; a world that needs different context needs a variant. If variants multiply, consider conditional context paragraphs.
- Several what-ifs skip later events (a neutral Germany skips the East German uprising, the European army vote and the Warsaw Pact). Variants written for those worlds would make them richer than a gap.

## After plan 5

Plan 5 (`docs/superpowers/plans/2026-12-21-plan-5-phase3-content.md`) added phase 3 "Thaw and brinkmanship" (1956–1962): 32 events (variants for worlds without Israel or without the Warsaw Pact), 11 encyclopedia entries, Hungary, Cuba, Ghana, the Congo and Algeria as countries, a 1956–1962 map, and a starting world derived from phase 2's historical end through a transition. Every event was checked independently and every fix re-checked; see `docs/research/phase3-fact-check.md`. The explorer now carries choices from all earlier phases forward. Open:

- ~~Eleven phase 3 events offered only one real option.~~ Research in FRUS and other sources found real alternatives for ten (Wilson and Humphrey on Suez, Senator Russell on treaties, the NLM's federal constitution for Ghana, Mansfield's UN route for Lebanon, Peng's supporters at Lushan, Norstad's line on Berlin, Suslov's limited aid to China, Bonsal on Cuba, Bowles and the Pentagon on the Bay of Pigs, Clay's bulldozers in Berlin). ~~Kenya's January 1960 conference still lacks a sourced alternative.~~ Done in the consequences pass: the United Party's objection and Lord Salisbury's restricted franchise, from Hansard.
- The Checkpoint standoff's month is not in its source; its window spans September to December 1961.
- The final review of plan 5 found phase 3 texts that phase 2 choices made false (Beria or a Stalinist line in power, Taiwan's offshore islands given up, Suez never invaded), an Algerian war that never ended on some paths, the Mau Mau war still running on the historical path, colonies drawn as France or Britain after independence, and gaps in the explorer. All were fixed; a "Khrushchev leads" fact now makes the premise check enforce the Soviet texts.
- ~~Wars from phase 2 deviations left running.~~ Phase 3 echoes now settle the Indochina and Korean wars in those worlds, and offer talks in a world that kept Algeria French. Only an explicit "fight on" in Algeria (1961) carries a war into phase 4, which plan 6 must pick up.
- ~~Algeria after phase 2's talks; map labels by date.~~ An echo now settles Algeria's future in that world, and map entries can depend on a flag (`ifFlag`): Ghana and Algeria are drawn as their own countries only once independent in the player's world.
- A world in which the Bay of Pigs succeeded with American air support skips the missile crisis (Castro is gone). A variant for that Cuba (a Soviet answer elsewhere, Berlin perhaps) would make the path richer than a gap.

## After plan 6

Plan 6 (`docs/superpowers/plans/2026-12-22-plan-6-phase4-content.md`) added phase 4 "Upheaval" (1963–1972): 22 events, 9 encyclopedia entries, Chile and Bangladesh as countries (Bangladesh drawn only once independent in the player's world), a 1963–1972 map, and real alternatives from FRUS for most decisions; see `docs/research/phase4-fact-check.md`. Open:

- ~~The Vietnam War is still running at the end of 1972.~~ Phase 5 opens with the Paris Peace Accords and the fall of Saigon.
- Several phase 4 events are skipped rather than replaced in worlds from earlier phases (no Vietnam events after a united communist Vietnam, no Prague Spring without a Warsaw Pact, no Six-Day War without Israel). Variants for those worlds would make them richer.
- ~~Indonesia 1965–66 and Biafra are not in the game.~~ Both are anchors since content 0.8.0, sourced from FRUS and checked independently.

## After plan 7

Plan 7 (`docs/superpowers/plans/2026-12-22-plan-7-phase5-content.md`) added phase 5 "Détente and its cracks" (1973–1979): 24 events, 10 encyclopedia entries, Afghanistan and Angola as countries (Angola drawn only once independent in the player's world), a 1973–1979 map, and real alternatives from FRUS and other sources for every decision but one; see `docs/research/phase5-fact-check.md`. Open:

- ~~Phase 6 must model the Afghan war, the American response and the hostage crisis.~~ Done in plan 8 (see below).
- The map draws a unified Vietnam from April 1975 in every world, because CShapes has one unit for it from then on. In the one path where the South survives past April 1975 (bombers rushed in after phase 4's "bombing only"), the map shows it united a few months early.
- ~~Daoud's coup of July 1973 has no event.~~ It is an anchor since content 0.8.0.
- Phase 5 alternatives feed few later phase 5 events (the airlift decides the embargo; a carrier in the Horn colours SALT II). Phase 6 should read more of them (Camp David or Geneva, the Shah kept out, Kabul cut off, China normalisation delayed).
- The two systemic events for nuclear risk and a weakened Soviet bloc are not reached by any single deviation from history in this phase; only worlds far from history reach them.
- The Helsinki Final Act has no sourced Soviet alternative, so its decider is the United States.


## After the consequences pass (content 0.8.0)

Every non-historical choice in phases 1–5 now changes something later ("In your world" notes, outcome branches,
closed options, variants and echoes), and `content:check` warns when one does not. The explorer also plays
every option of events that fire only off history (systemic events, echoes, variants) on each deviation path
and in the worlds carried into the next phase, so notes about their choices are checked too; `content:check`
now takes about three minutes. Open:

- `content:check` keeps five warnings, each deliberate: `nicaragua_1979:oas_force` (June 1979) has no later
  Latin American event to change, and the 1970s bloc crisis (`bloc_crisis_1970s`) is reached by no single
  deviation, so its own note and the two Helsinki notes about its choices are never seen by the explorer.
  Phase 6 should read `oas_force_proposed` (relations with the Sandinistas) and the phase 5 choices listed
  under "After plan 7".
- Branches that need two independent deviations were removed as dead content; the explorer still sees only
  one deviation per phase (plus off-history events' options). Multi-deviation worlds are covered only by the
  random playthroughs in `real-content.test.ts`.
- Some events can show several notes at once (Soviet Afghanistan up to four, the Congo two). The engine shows
  them all; if play-testing finds that heavy, cap or merge them.
- `content:check:production` warns about notes and branches that read flags only draft events set; with no
  drafts left this is quiet again, but new drafts will bring such warnings back until they are verified.

## After plan 8

Plan 8 (`docs/superpowers/plans/2026-12-22-plan-8-phase6-content.md`) added phase 6 "Endgame" (1980–1991), the last
phase: 36 events (29 anchors, 4 variants and echoes, 3 systemic), 19 encyclopedia entries, Iraq and Argentina as
countries, and a 1980–1991 map on which Germany's unification and the Soviet breakup appear only where they happen
(map entries without a country, by `ifFlag`). The map build now keeps units drawn with earlier borders (`shapeAt`).
Every event was checked independently and every fix re-checked; see `docs/research/phase6-fact-check.md`. The last
report says the game ends there. Open:

- The Soviet–Afghan war is a flag, not a war object (wars need a country on each side), and has no recurring cost
  while it lasts; its costs sit in the events around it. In a world without Gorbachev it can now end in 1988–89.
- ~~A world without Gorbachev is thin after 1986.~~ Content 0.10.0 adds five variants for 1987–91 (arms talks, Afghanistan, Eastern Europe, the Union, and a late reformer's arms talks). Its last event's choices (September 1991) change nothing later, as the game ends.
- ~~Chile, South Korea, Pakistan and Guatemala keep their 1980 labels.~~ Content 0.10.0 adds their transitions
  (1983–88) with echoes for the worlds where the generals stayed. Still open: phase 6's `transition` sets South
  Korea to "military rule" in every world, including one where the North unified Korea in phase 2.
- Ukraine, Kazakhstan, Armenia and Azerbaijan stay inside the Soviet unit on the map even after dissolution: CShapes
  starts them on 26 December 1991, which the month rule counts as 1992.
- Yugoslavia keeps its communist government label in 1991; Macedonia stays part of it in every world.
- The systemic US slump (`western_slump_1980s`, USA stability ≤ 36) is reached by only one single deviation (the
  Gulf "sanctions only" option); tuning US stability effects later can make it unreachable.
- Running four drafting or checking agents at once hit the 5-hour usage limit once; two at a time was enough.
