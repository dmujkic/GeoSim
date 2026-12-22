# Consequences pass 2: shared brief for writing agents

Repository: this repo, branch feat/consequences-2 (you do NOT run git commands: no add, commit, stash, checkout or reset).
Prefix every node/npm command with `source ~/.nvm/nvm.sh && nvm use >/dev/null && `.
Scratch files: only in your own `mktemp -d` folder.

## The problem

`npm run content:check` warns `Choosing "X" changes no later event` for 143 alternative (non-historical) options: choosing them moves numbers but nothing later fires, closes or reads differently. Your job: give every listed alternative of your phase a real consequence in a LATER event (same phase after the decision, or the next phase), so the warning disappears for it.

Read first: content/GUIDELINES.md (especially "Consequences"), and a few existing events with `branches`, option `requires`/`unavailableNote` and the new `inYourWorld` notes.

## Tools you have

- `inYourWorld: [{ if: <condition>, text: "..." }]` on any event (new): a line shown under the summary, tagged "In your world", only where the condition holds. Use it so a later event acknowledges what the player did ("Because Washington kept its distance from the junta, ..."). 1–2 sentences, plain and concrete, written about the player's world. Never true in history (the validator errors if a note applies on the historical path).
- Option `branches` on a later event's options: a different outcome text and extra effects where the condition holds (first match wins; applied after the option's own effects). Never on the historical option's historical path (validator).
- Option `requires` + `unavailableNote`: close an option in worlds where it makes no sense.
- Event `requires`: make an event skip in a world; then add a short variant or echo (type `echo`) for that world if the gap would feel empty.
- New flags: if an alternative sets no flag, add `setFlags: [new_flag]` to it and APPEND the flag to content/flags.yaml with a shell append only (`cat >> content/flags.yaml <<'EOF' ... EOF`), never by rewriting the file: another agent appends to it too.

## Quality rules

- A consequence must be plausible and proportionate: modest effects (typically 1–8 points), the kind of thing the alternative would really have changed. Prefer the most natural later event (same region, same actors, within a few years). Several alternatives may share one note with `any:`.
- Notes and branch texts describe the player's world; they make NO new claims about real history (no invented dates, numbers, quotes or real-world facts). Name real people only as the decision-makers of the time, in the counterfactual.
- Do not change historical options' effects, flags or texts; history must play exactly as now (the validator checks).
- Do not weaken sources, fact checks or `review` fields. Existing events stay `ai-verified`; notes are game consequences, not historical claims. NEW events you add (echoes/variants) need `sources`, and any real-history sentence in them (historiansDebate, whatHappened) must be supported by those sources (open them; never from memory). Mark new events `review: { status: draft }`; the main session will fact-check them.
- Keep the premise check passing: a later text must not assume a fact a choice undid.
- Sensitive topics stay neutral.

## Done means

- `npm run content:check` → 0 errors, and no `changes no later event` warnings for any event of your phase, and no new `never applies` warnings for your notes/branches.
- `npm test -w @geosim/content-tools` passes.
- Report (final message): per alternative, one line: `event:option → where the consequence shows (event, note/branch/requires/new event)`; then any new events (ids, files) and any alternative you could not give a consequence, with why.

## Status (handover)
Branch feat/consequences-2, work up to commit d54b6c3 (pushed to origin, not merged).
Done: notes engine feature + impact warning; phase 1 and phase 3 alternatives all have consequences; variants for skipped worlds; Indonesia 1965, Biafra 1969, Daoud 1973 drafts; Vietnam map shapeAt; phase 5 systemic reachable.
Left:
1. Round 2: same brief for phase 2 (edit phase 2+3 files) and phase 4 (edit phase 4+5 files) — 71 "changes no later event" warnings remain across phases 2, 4, 5.
2. Round 3: phase 5 (edit phase 5 only); Kenya alternative research (phase3/echoes.yaml).
3. Fact-check all `review: draft` events (Indonesia, Biafra, Daoud, the five variants/echoes) and mark ai-verified; re-check fixes.
4. Final opus review, docs (follow-ups, fact-check log, README counts, content version 0.8.0), full chain, merge, deploy.
5. Phase 6 must model the Afghan war and the hostage crisis.
