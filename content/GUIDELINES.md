# Content guidelines

How GeoSim events and encyclopedia entries are written, sourced and checked. The format is in
`tools/content/src/schema.ts`; the design is in `docs/superpowers/specs/2026-12-20-geosim-design.md` (§5–6).

## Voice

- Plain English for a general reader. Short sentences; explain terms once or link an encyclopedia entry.
- `summary` and `context.whyNow` are in the present tense, as if the decision is happening now.
  `whatHappened` and `historiansDebate` are in the past tense.
- The decider is whoever really faced the decision. Options are written as that decider's choices.
- Neutral wording for contested events. Name both perspectives where communities remember an event
  differently (for example Israel's War of Independence and the Palestinian Nakba).

## Sources

- Every factual claim must be supported by a cited source. Claims that cannot be supported are cut.
  Where historians disagree, say so in `historiansDebate` instead of picking a side.
- Anchors need at least two independent sources; variants and echoes at least one. Prefer official or
  scholarly sources (Office of the Historian and FRUS, UN, Avalon Project, archives, academic
  encyclopedias) alongside Wikipedia; Wikipedia is never the only source of an anchor.
- Every source should be openable online, so the fact-check can read it. Books may be cited in addition.
  Sites that refuse automated reads (for example Britannica) are not used.
- Give `accessed` dates. Quote sparingly and exactly.

## Encyclopedia links

- Names of people and terms that have an encyclopedia entry are linked automatically in the full event
  view and in "What really happened": the first mention of each entry in each paragraph becomes a link.
- An entry is found by its `title`, its title without a trailing "(…)", and its `aliases` (for example
  `aliases: [Truman]` for "Harry S. Truman"). Give aliases for the short forms the texts use. A name or
  alias may belong to one entry only; the validator rejects duplicates.
- `codexLinks` on an event still lists the entries shown under "In the encyclopedia".

## Options

- At least two options are `plausibility: real` (really proposed or debated at the time, ideally with
  `proposedBy`), or the alternatives are all labelled `speculative`, so "What if" badges never give away
  the historical option. If the sources really show only one, label it truthfully: the app then hides the badges, `proposedBy` and the notes until
  the player asks for history, and says why. Never stretch a source to make a second option `real`.
- `plausibilityNote` explains who argued for an option, or why it is speculative.
- `outcomeText` of a non-historical option describes a plausible consequence; it must not contradict the
  sources. Variant and systemic events say in `whatHappened` that they did not happen.

### Say what it means (asked for by the owner in December 2026)

- **The label says what the player does,** so that it can be understood without the description: "Raise the price in steps over five years", not "Five years' time". No riddles, no quotations, no images.
- **The description says how, and what for,** in one or two sentences: who does what, by when, in return for what. No quip in place of an explanation ("Oil is oil"). It is shown beside the label at once.
- **The outcome says what follows:** who gains, who loses, what is different now. One concrete human detail is welcome beside that, never instead of it. An ending that is only a joke has to go.
- **A note about an earlier decision** (`inYourWorld`) says what was decided and what it means for the choice now.
- **The title names the subject,** without giving away what history decided.
- All options of one event are written alike in length, detail and tone, so that none stands out as history's.

## Sensitive topics (spec §6.6)

- Partitions, massacres, colonial wars and purges are described seriously and factually.
- Atrocities are never options that win points. Options that use force carry costs in the effects.

## No tilt

The player judges, not the narrator. (Asked for by the owner in December 2026.)

- Force may succeed where that is believable, for every side alike: what an American threat can win, a Soviet one can win too. It is neither cheap nor doomed.
- Talks, the United Nations, elections, markets and plans may fail as well as work.
- The dead are named in history's own options as in the invented ones, with the same words for every power.
- No verdicts and no moral at the end of an outcome. Judgements belong to somebody in the text ("Western newspapers call it conquest, and Moscow calls it help").
- A what-if may be bold and needs no source. Its consequences must be believable, and it is marked as speculative.
- Include the perspective of affected populations, not only of leaders.
- Speculative alternatives are always labelled `speculative`.

**Short texts (`inShort`).** Every event of history has one or two sentences that tell what history did, for the family tree. They stand on their own for somebody who knows nothing about it: who, where, when (with the year), and why it mattered. Name who acted ("the army killed", not "people died"), who began, and the dead of every side by the same measure: if a text counts 241 soldiers, the text about a famine or a war must not say "many".

**Links (`before`).** Name at most three earlier events that led to this one: causes, preconditions, direct precedents, not mere parallels. Do not name only one side's acts. Put what lies ahead into a sentence of its own with its year ("Communist rule lasted until 1989."): the game leaves such sentences out as long as they would give something away.

**People in the encyclopedia.** Offices, what they did in the events of the game, and what they are responsible for: crimes and victims by the same measure for everyone, with numbers and disputes as the sources give them. With living people say what a court has decided and what is not final.

## Effects

Values are game-design judgements, not measurements. Rough scale for one decision: ±1–3 small, ±5–8
notable, ±10–15 major, larger only for regime changes. `world.tension` on the historical path of phase 1
ends near 60; systemic events (war scare, sterling crisis, French cabinet crisis) are tuned to fire only
when the world leaves history. Wars referenced by `endWar` or `addCasualties` must exist on every path that
can reach the effect; `npm test` plays many mixed paths to catch this.

## Consequences: worlds that differ from history

Later events must read true in the world the player made, not only in history.

- **Facts.** A flag marked `fact: true` in `flags.yaml` is a historical outcome later events may take for
  granted (the People's Republic, NATO, a divided Germany…). Its `mentions` are the words that show a text
  relies on it, matched exactly (case included) as whole words. A choice that undoes a fact clears it (`clearFlags`) or never sets it.
- **The premise check.** `content:check` plays every single-choice deviation, and every world continued from
  the phase before, and chooses each option that has outcome branches after each of those, so branch texts and
  effects are covered too. If an event fires without a fact that history had at that point, and its player-facing
  text (title, summary, why now, background, options, outcomes) uses one of the fact's `mentions`, it is an
  error. Fix it by requiring the fact (skipping the event, or adding a variant for the other world), by
  rewording the text so it no longer assumes the fact, or, when the text still reads true, by listing the
  fact under the event's `regardless`.
- **Closed options.** An option can have `requires` with an `unavailableNote` saying why it is closed in the
  player's world. Every option must stay open on the historical path, and historical options never close.
- **Outcome branches.** An option's `branches` change its result in a world that differs from history: the
  first branch whose `if` holds (judged before the option's effects) adds its effects and replaces the
  outcome text. No branch of a historical option may apply on the historical path.
- **Phase transitions.** A phase's `transition` adds the real changes between two phases that no event covers, to
  every world continuing from the phase before. A change history had but a player's world may lack goes under
  `conditional`, with an `if` judged on the world before the transition (for example South Korea's military rule
  after Chun's 1979 coup, not in a Korea the North unified).
- Thresholds are game design. Check how often they bite across random playthroughs before settling on them:
  a closure or branch that never happens is dead content.
- `unavailableNote` and branch texts describe the player's world; like other outcome text they need no
  source, but they must not misstate real history.

## Fact-check and release (spec §6.4)

1. Draft with `review: { status: draft }`. Drafts show a DRAFT badge in development builds only.
2. Fact-check by a separate agent that sees only the drafts, these guidelines and the sources: it opens every
   source and marks every claim supported, unsupported or contradicted. Fix or cut what fails, have the fixes
   re-checked the same way, and record the result (`docs/research/phase<N>-fact-check.md`). Phase 1 was first
   checked by its drafting session and then re-checked this way.
3. Mark passing entries `review: { status: ai-verified, checkedAt, notes }`. Only `ai-verified` events
   reach production builds.
4. `npm run content:check` and `npm run content:check:production` must pass with no errors.
5. Bump `manifest.yaml`'s version for every release.
