# GeoSim: Design Spec

**Date:** 2026-12-20
**Status:** Approved in brainstorming, waiting for the written-spec review
**Scope of this spec:** the whole product's direction, plus the detailed design of **v1 = Phase 1 (1945–1949)**

---

## 1. Concept

GeoSim is a **learning-first geopolitics simulator** that starts after World War II. The player sits at a **world desk**: as major crises come up around the world, the player makes the decision of **whoever really faced it**. They can follow real history or pick a historically grounded alternative. Choices change the world state, and that state decides which events come later and how they unfold.

Every event explains **why it happened**: the background, the people involved, what historians argue about, and the sources. After every choice the game shows **what really happened**.

### Goals
- Teach the post-war era through cause and effect, not memorization.
- Ground every event and alternative in cited sources.
- Make the consequences of choices visible: through an always-on divergence measure and an end-of-phase "your world vs. real history" report.
- Give players a sense of achievement through world-indicator scores compared with history.
- Be ready from day one for a later backend (statistics, comparing players).

### Non-goals (v1)
- Accounts, cloud saves, leaderboards, statistics (the backend comes later, but the design prepares for it; see §9).
- Phases 2–7 (content comes in later releases; the engine supports them).
- AI-generated events while the game is running.
- Randomness (the engine is fully deterministic; see §5.4).
- Languages other than English.
- Mobile app-store apps (it's a web app, usable on phones).

---

## 2. Decisions

| Topic | Decision |
|---|---|
| Purpose | Learning first; game mechanics serve understanding |
| Perspective | World desk: crises anywhere in the world |
| Player role | The **key decider**: each event is played from the side that faced the real decision |
| Time span | 1945–2001 in **7 phases**; an eighth, 2002–2011, is being written (the owner added both on 2026-12-23; the game first ended in 1991) |
| Phase start | **Continue my world** (from the previous phase) **or start from history** (the real state of that year) |
| Alternatives | Mostly options **really debated at the time**, plus occasional, clearly labeled **speculative "what ifs"** |
| Worlds that drift | Hand-written, fact-checked **variants** of key events, plus rule-based **systemic events** (coups, elections, recessions) |
| Randomness | **None.** A chosen option always happens as described |
| Content creation | AI researches and drafts with citations; a **separate AI fact-check** checks claims against the sources; no human historian review needed |
| Platform | Web browser |
| Stack | **Angular** + a plain-TypeScript engine + **D3** map + YAML content; no server in v1 |
| Backend | Planned later (statistics, player comparison); the architecture prepares for it now |
| Main screen | **Map-centric**; an event opens as a **side tile** and expands to **full screen** with one click |
| Historical option | **Not marked** before choosing by default; revealed afterwards; a setting can show it |
| Endings | A **comparison report** (most important) plus **world-indicator scores** compared with history |

---

## 3. Phases

| Phase | Years | Theme | Example anchor events |
|---|---|---|---|
| **1 (v1)** | 1945–1949 | The postwar settlement | Occupation of Germany, Baruch Plan, partition of India, Marshall Plan, Tito–Stalin split, Berlin Blockade, NATO, Chinese Civil War |
| 2 | 1950–1955 | The hot edges | Korean War, Stalin's death, Iran 1953, Guatemala 1954, Geneva Accords, Warsaw Pact |
| 3 | 1956–1962 | Thaw and brinkmanship | Suez, Hungary, Sputnik, African decolonization, Berlin Wall, Cuban Missile Crisis |
| 4 | 1963–1972 | Upheaval | Vietnam, Six-Day War, Prague Spring, Sino-Soviet split, détente |
| 5 | 1973–1979 | Détente and its cracks | Oil crisis, Helsinki Accords, Iranian Revolution, Afghanistan |
| 6 | 1980–1991 | Endgame | Solidarity, Gorbachev, 1989 revolutions, Yugoslav crisis, Soviet collapse |
| 7 | 1992–2001 | After the Cold War | Bosnia, Rwanda, Oslo, NATO's enlargement, Kosovo, September 11; a second storyline where the Soviet Union survived |

Each phase defines its date range, its events and a **historical starting world**. A phase can begin from:
- **continue**: the final world of the player's previous phase, or
- **historical**: the phase's historical starting world.

So every phase can be played and tested on its own.

The game now ends in December 2001, with the American answer to the attacks of 11 September. An eighth phase (2002–2011), which the owner added on
2026-12-23, is being written (plan 10); then it ends as the last American troops leave Iraq. The report after the last
phase looks back over the whole game, not forward to later wars.

### Phase 1 candidate events (finalized during research)
Roughly 20–25 anchor events. Candidates, with the decider:
- Occupation policy for Germany: Morgenthau Plan vs. rebuilding (USA, 1945–46)
- Retaining Emperor Hirohito / occupation reforms in Japan (USA, 1945–46)
- Iran crisis: Soviet troops in northern Iran (USA / USSR, 1946)
- Baruch Plan: international control of atomic energy (USA / USSR, 1946)
- Marshall mission to China: a coalition government? (USA, 1946)
- First Indochina War: return to colonial rule or negotiate with Hồ Chí Minh? (France, 1946)
- Cabinet Mission Plan vs. partition of India (UK, 1946–47)
- Truman Doctrine: aid to Greece and Turkey (USA, 1947)
- Marshall Plan: who participates? Soviet and Eastern European participation (USSR, 1947)
- UN partition plan for Palestine and the 1948 war (UK / UN, 1947–48)
- Indonesian independence: Dutch military actions (Netherlands, 1947–49)
- Italian election of 1948: US intervention (USA, 1948)
- Czechoslovak coup (USSR / Czechoslovak communists, 1948)
- Tito–Stalin split and the Balkan Federation idea (Yugoslavia, 1948)
- Berlin Blockade: airlift, armed convoy or withdrawal (USA, 1948)
- Division of Korea: separate elections (USA / USSR, 1948)
- Founding of NATO (USA / Western Europe, 1949)
- Soviet atomic bomb: response (USA, 1949)
- Chinese Civil War endgame (USA / Nationalists, 1949)

---

## 4. Architecture

### 4.1 Workspace layout (an npm workspaces monorepo)
```
geosim/
├─ projects/engine/      plain TypeScript simulation: no Angular, no browser APIs
├─ projects/app/         Angular app: map, event tile, reports, encyclopedia
├─ content/              YAML content
├─ tools/content/        content schema (zod, exportable as JSON Schema), checker, YAML → JSON build
└─ docs/
```

### 4.2 Key rule: the engine is independent
`projects/engine` is a plain TypeScript library with **no dependency on Angular or the DOM**. Its job: take a world state, the content and a choice, and return the next world state.
- It can be tested on its own, quickly and repeatably.
- **The future backend (e.g. NestJS) imports the same engine** to recompute submitted playthroughs and check them.
- The UI can change without touching the simulation.

### 4.3 App
- Current Angular, **standalone components**, **signals** for UI state.
- One `GameService` wraps the engine for the UI.
- Saving goes through a `SaveRepository` interface (§8).
- The content is loaded as compiled JSON and carries its content version.

### 4.4 Hosting (v1)
A static site (e.g. GitHub Pages or Netlify). No server.

---

## 5. Simulation model

### 5.1 World state
Plain, serializable data:
- **Clock:** month and year; the current phase.
- **Countries** (full values for about 25–30 key countries in v1; the rest get default values):
  - `stability`, `economy`, `military`, `freedom` (each 0–100)
  - `alignment`: `west | east | nonaligned`, plus how strongly it leans (0–100)
  - `government` type
  - `population` (used to weight indicators)
  - `nuclear`: whether the country has nuclear weapons
- **World:** `tension`, `nuclearRisk`, `decolonization` (each 0–100).
- **Flags:** facts that are true or false (e.g. `germany_divided`, `india_partitioned`). Every flag must be listed in `content/flags.yaml`.
- **Relations:** stored only for pairs of countries that matter.
- **Wars:** active conflicts, each with who is fighting, a start date and a running casualty estimate (used by the Peace indicator).
- **Pending effects:** delayed consequences scheduled for a future date.
- **History log:** the events that fired and the choices made (used for the report).

### 5.2 Event model (logic)
```yaml
id: berlin_blockade
slot: berlin_crisis_1948        # variants share a slot
type: anchor                    # anchor | variant | echo | systemic
window: { from: 1948-04, to: 1949-06 }
location: { country: DEU, point: [13.4, 52.5] }
decider: USA
requires:
  all: [ { flag: germany_divided }, { var: world.tension, gte: 40 } ]
options:
  - id: airlift
    historical: true
    plausibility: real          # real | speculative
    effects: { world.tension: +5, DEU.stability: +5 }
    setFlags: [ berlin_airlift ]
    later: [ { in: 12m, setFlags: [ nato_founded_early ] } ]   # same fields as an option's effects
```
The condition language is **data only**: `all`, `any`, `not`, flag checks, and number comparisons (`gte`, `lte`, `eq`) on world and country values. Content never contains code.

**Event types**
- **anchor:** a big real event, written by hand.
- **variant:** a different version of an anchor for a diverged world. It shares the anchor's `slot`.
- **echo:** a delayed consequence of earlier choices, triggered by flags.
- **systemic:** fires when values cross thresholds (coups, elections, recessions).

### 5.3 Turn cycle
1. Apply any pending effects that are due.
2. Collect the eligible events: inside their date window, conditions met, not yet fired.
3. Settle each slot: **the most specific matching variant wins**, where specificity means more conditions. If no variant matches, the slot is skipped.
4. Systemic events whose thresholds are crossed become eligible.
5. Present the earliest eligible event. The player chooses, and the effects are applied.
6. Move the clock to the next event's date. When the phase's end date is reached, the phase ends.

When several events share a date, they're ordered by a `priority` field, then by `id`.

### 5.4 Determinism
- **No randomness.** A chosen option always happens as described.
- Consequences still depend on the world: the same option can lead to different later effects in different worlds. That's cause and effect, not chance.
- **Start + content version + choices ⇒ always exactly the same world.**

### 5.5 Historical baseline
The engine can play any phase taking the `historical: true` option at every event. The resulting **baseline world** drives:
- the **divergence %**: a weighted difference between the player's world and the baseline at the same date (flags plus key values). Shown at all times.
- the **comparison report** (§7.5).
- the **indicator comparisons** (§8.3).

The comparison is therefore generated by the engine, not written by hand.

---

## 6. Content

### 6.1 File layout
```
content/
├─ phases/phase1.yaml        dates, events, historical starting world
├─ countries.yaml            countries, codes, starting values and population per phase
├─ flags.yaml                every allowed flag, with descriptions
├─ events/phase1/*.yaml      one file per event slot (anchor + variants)
├─ codex/*.yaml              encyclopedia entries (people, terms, organizations)
└─ GUIDELINES.md             style, sourcing, sensitive-topic rules
```

### 6.2 Event text fields
Alongside the logic in §5.2:
- `title`, `summary`: the side tile.
- `context.whyNow`, `context.actors`, `context.background`: the full-screen view.
- `historiansDebate`: where historians disagree, with the main positions.
- Per option: `label`, `description`, `proposedBy` (who argued for it at the time), `plausibilityNote`, `outcomeText` (shown after choosing).
- `whatHappened`: the real history, shown after any choice.
- `sources`: a list of `{ citation, url?, accessed }`. At least **two independent sources** for an anchor event.
- `codexLinks`: terms in the text linked to encyclopedia entries.
- `review`: `{ status: draft | ai-verified, checkedAt, notes }`.

### 6.3 Automatic checks (they run on every commit and in CI; a failure blocks the build)
- Every file matches the JSON Schema.
- Every flag, country code, encyclopedia link and event reference exists.
- Every anchor event has exactly one `historical: true` option, at least two sources, and a date window inside its phase.
- No two variants in a slot can both be the most specific match for the same world (checked against the baseline world and against the conditions themselves).
- **Reachability:** replaying the historical baseline must reach every anchor event in the phase.
- Source links resolve (a separate, non-blocking nightly check, since websites change).

### 6.4 Research and verification process
1. **Research and draft:** Claude researches each event online and drafts the YAML. Every factual claim has to be backed by a cited source (scholarly works, reputable encyclopedias, archives such as the Wilson Center Digital Archive, established histories). Status: `draft`.
2. **Independent fact-check:** a separate check that sees only the draft and its sources, not the drafting reasoning. It opens each source and confirms it supports each claim. Unsupported or contradicted claims are fixed or removed. Disputed claims are moved into `historiansDebate`. On success, the status becomes `ai-verified`.
3. **Automatic checks** (§6.3).
4. **Play-testing** by the project owner, for fun and clarity, not historical review.
5. **Release:** only `ai-verified` events go into production builds. Development builds show drafts with a "DRAFT" badge.
6. Each release bumps the **content version** (e.g. `0.3.0`), which goes into every save.

### 6.5 Safety net for players
- Every event shows its sources.
- A **"Report an error"** button on every event. In v1 it opens a pre-filled GitHub issue; later it goes to the backend.
- An **"About our research"** page explains how the content is AI-researched with cited sources, and how corrections are made.

### 6.6 Sensitive topics
Partitions, massacres, colonial wars and purges are covered seriously:
- Atrocities are never offered as options that win points.
- The perspectives of affected populations are included, not only those of leaders.
- Speculative alternatives are always labeled.
- These rules are written down in `content/GUIDELINES.md` and are part of the fact-check.

---

## 7. User interface

### 7.1 Flow
Start screen → main map → event tile → (full screen) → choice + confirmation → result and real history → next event → … → end-of-phase report

### 7.2 Start screen
- Pick a phase. For phases 2–6, choose **continue my world** or **start from history**.
- Load or import a save.
- Settings; "About our research".

### 7.3 Main map
- **Real world map** (§7.7) with countries colored by bloc. Borders change with the date.
- A **top bar** with the date, phase name, tension meter, divergence % and the menu.
- A **marker** shows the current crisis; smaller markers show the next events.
- A **"Coming up" strip** lists the next events.
- **Clicking a country** opens a small panel with its values, alignment and recent events affecting it.

### 7.4 Event window
Two states:
- **Side tile** (the default when an event comes up): title, "You decide as: [country]", a short summary, the options, and a "Read full context" button. The map stays visible.
- **Full screen** (one click): why now, the people involved, background, historians' debate, options with who proposed them and plausibility notes, sources, and a small map. One click shrinks it back to the tile.

Interaction:
- Choosing an option opens a **confirmation** before the choice is locked in.
- Keyboard: **Space** toggles tile/full screen, **1–4** pick an option, **Esc** closes the confirmation or the full-screen view.
- Adjustable text size.
- On narrow screens the tile becomes a sheet sliding up from the bottom; full screen stays full screen.
- The **historical option is not marked** before choosing by default; a setting can show it.

### 7.5 Result and real history
After confirming:
1. **Your outcome:** `outcomeText`, plus the visible value changes (e.g. "Tension +15").
2. **What really happened:** `whatHappened`, plus sources and "Report an error".
3. "Continue".

### 7.6 End-of-phase report
- **Divergence %** and the **five indicators**, each next to its historical value, marked ▲ better / ▼ worse / = same (§8.3).
- **Key divergences**, shown as cause → effect, taken from the history log and the delayed effects (e.g. "1948: armed convoy at Berlin → NATO founded 6 months earlier").
- Actions: **Continue to the next phase with my world**, **Replay this phase**, **Export my timeline**.

### 7.7 Map
- **Border data:** CShapes 2.0 (ETH Zürich), with every country's borders by year from 1886 to 2019.
  - **To confirm during planning:** the CShapes license (believed to be **non-commercial**). That's fine for a free game. If the game might ever be sold, switch to Natural Earth (public domain, modern borders, adjusted by hand for historical changes) or the historical-basemaps project, after checking its license.
- **Rendering:** D3 with an Equal Earth projection, borders simplified and compressed (TopoJSON) so the map loads fast.
- **Interaction:** zoom, pan, hover to see the country name, click to open the country panel.
- **Accessibility:** bloc colors are always paired with a pattern or label, so they don't rely on color alone.

### 7.8 Encyclopedia
Entries for people, terms and organizations. Opens from links in event text or from the menu. An entry unlocks when it first appears in an event, but every entry can always be browsed.

---

## 8. Saves and scoring

### 8.1 Save format
```ts
interface SaveGame {
  saveId: string;
  playerId: string;          // random local ID; linked to an account once the backend exists
  phase: number;
  startMode: 'continue' | 'historical';
  previousSaveId?: string;   // for 'continue'
  contentVersion: string;
  choices: { eventId: string; optionId: string }[];
  createdAt: string;
  updatedAt: string;
}
```
The world is **rebuilt by replaying** the choices through the deterministic engine.

### 8.2 Storage
- A `SaveRepository` interface: `list`, `load`, `save`, `delete`, `export`, `import`.
- v1: `LocalSaveRepository` (browser storage, IndexedDB).
- **Export/import** as a small JSON file, so players can share a timeline or move it to another device.

### 8.3 Indicators
Each indicator is 0–100, worked out from the world state at the end of a phase:
| Indicator | Based on |
|---|---|
| Peace | active wars and their casualties, plus world tension |
| Prosperity | country economies, weighted by population |
| Stability | coups and civil wars, plus country stability weighted by population |
| Freedom | country freedom values, weighted by population |
| Nuclear risk | the nuclear-risk value, the number of nuclear powers, nuclear crises (lower is better) |

Each indicator is compared with the **historical baseline** at the same date. The formulas live in a single engine file (`scoring.ts`) with tests, so they can be tuned.

---

## 9. Preparing for the backend

A later backend (likely NestJS, so it shares TypeScript with the engine) will provide **statistics** (e.g. "62% of players chose the airlift") and **player comparison** (e.g. "your peace score beats 80% of players"). v1 prepares for it with:
- An **engine independent of Angular and the browser**, so the server can import it.
- **Deterministic saves made of choice lists**: small, replayable, and the server can check them by recomputing the world and scores.
- **Content version numbers in every save**, so only playthroughs on the same content are compared.
- **The `SaveRepository` interface**, so a `RemoteSaveRepository` can be added without touching the rest of the app.
- **An anonymous `playerId`** that can later be linked to an account.

The backend itself is out of scope for this spec.

---

## 10. Error handling

| Situation | Behavior |
|---|---|
| Invalid content | The build fails; it never reaches players |
| A save from an older content version refers to a missing event or option | The game replays up to the last valid choice and offers: "Replay from the last valid point, or start fresh?" Never crash, never silently produce a wrong world |
| A corrupted or tampered import file | Rejected with a clear message (checked against a schema, then replayed) |
| Map data fails to load | The game stays playable through the event tiles, with a retry banner |
| Browser storage unavailable (e.g. private mode) | A warning; the game can still be played, with export as the only way to save |

---

## 11. Testing

- **Engine tests:** conditions, effects, picking a variant within a slot, delayed effects, systemic thresholds, phase transitions, scoring formulas, divergence.
- **Replay tests:** saved example playthroughs (the full historical path plus several diverged ones) whose resulting world is stored. Any unintended change in outcomes fails the test.
- **Content tests:** every check in §6.3.
- **App tests:** component tests for the event tile, full-screen view, reveal and report.
- **End-to-end tests (Playwright):** play through phase 1 with all historical choices, and with a diverged path. Check that the tile ↔ full-screen switch and the confirmation work, and that a save survives a page reload.
- **CI:** GitHub Actions runs everything on every push and pull request.

---

## 12. v1 deliverable

- An Angular workspace with `engine`, `app`, content tooling and CI.
- The full engine (§5), able to run all phases, with phase 1 content: about 20–25 anchor events, the main variants, a starter set of systemic and echo events, and encyclopedia entries, all `ai-verified`.
- The real historical map for 1945–1949.
- All screens in §7, saves in §8, error handling in §10, tests in §11.
- Static hosting.

## 13. Open items (to settle during planning)
1. Confirm the CShapes 2.0 license and decide between CShapes, Natural Earth plus manual changes, or historical-basemaps.
2. The final list of phase 1 events and key countries (taken from §3 during research).
3. The visual style (colors, typography). Decided during implementation with mockups.
4. The exact weights of the scoring and divergence formulas. Tuned during play-testing.
