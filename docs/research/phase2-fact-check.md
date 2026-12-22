# Phase 2 fact-check log

**Date:** 2026-12-21 · **Content version:** 0.3.0 · **Scope:** 27 events and 28 new encyclopedia entries for phase 2 (1950–1955).

## How the check was done

Unlike phase 1, phase 2 was checked **independently**, as spec §6.4 step 2 asks. For each batch, separate
fact-check agents received only the event and encyclopedia files, `content/GUIDELINES.md` and the cited
URLs, with none of the drafting reasoning. Each agent opened every source, listed every factual claim
(context, actors, historians' debate, what happened, who proposed each option, plausibility notes,
encyclopedia text), and marked each one supported, unsupported or contradicted, quoting the source.
Every flagged claim was rewritten, cut, given an added source, or moved into the historians' debate.
A second independent agent then re-checked every rewritten line against the sources.

Option `outcomeText` and `effects` are game consequences and were only checked for not contradicting a
source. Variants and systemic events describe other worlds on purpose; only their statements about real
history were checked.

## Results

| Batch | Events | Claims checked (approx.) | Flagged | Contradicted | Re-check of fixes |
|---|---|---|---|---|---|
| A, 1950–52 | 10 events, 13 entries | 320 | 25 | 1 (Iran: the £100 million figure was a loss estimate, not earnings) | 24 of 24 supported |
| B, 1952–54 | 10 events, 12 entries | 330 | 26 | 1 (Molotov was not in the leading trio after Stalin; Khrushchev was) | 22 of 22 supported |
| C, 1954–55 | 7 events, 3 entries | 150 | 7 | 0 | 8 of 8 supported |

Typical problems found and fixed: attributions the sources do not make ("historians debate…" where no
source mentions a debate, "proposed by" for someone the sources only show as involved), details from a
page not cited by that event (fixed by adding the source or cutting the detail), and wording stronger than
the source ("turning point", "apology" for a statement of regret, "rearm" for "rebuild").

## Status

All 27 phase 2 events are `ai-verified`. The batch C check was interrupted once by an account usage
limit and resumed after the reset. One of its findings turned a "speculative" option into a real one:
Molotov did propose a European collective-security treaty in 1954.

## Consequences pass (content 0.8.0)

One new variant, `warsaw_pact_neutral_germany` (the Warsaw Pact in a world where Germany is neutral), was
checked by an independent agent that saw only the drafts, `content/GUIDELINES.md` and the sources: every
claim was supported. It is `ai-verified`. The "In your world" notes and outcome branches added in this pass
describe the player's world and make no claims about real history; the final review read them for that.
