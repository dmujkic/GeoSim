# Phase 1 fact-check log

**Date:** 2026-12-21 · **Content version:** 0.2.0 · **Scope:** 30 events and 55 encyclopedia entries in `content/`.

## How the check was done

Plan 3 was carried out inline, without subagents (a token-usage experiment the user asked for). So the
first check was not done by a separate agent that saw only the draft; it was a separate, later pass in the
same session that drafted the content. That is weaker than the spec's step 2 (§6.4), so after plan 4 phase 1
was re-checked independently, the same way as phase 2: see "Independent re-check" below.

The first pass, for every event and encyclopedia entry:

1. Every cited URL was downloaded again and turned into plain text.
2. A script listed every checkable token in the entry (dates, numbers, quotations, multi-word names) and
   looked each one up in that entry's own sources.
3. Each token not found, and each qualitative claim (who proposed what, motives, historians' positions),
   was checked by hand against the source text. Claims that no cited source supports were rewritten,
   cut, or given an added source. Disputed points were kept in `historiansDebate`.
4. `outcomeText` of non-historical options is the game's consequence, not a historical claim; it was
   checked only for not contradicting the sources. Variant and systemic events state in `whatHappened`
   that they did not happen.

Sources that refuse automated reads (Britannica) are not cited. Every anchor has at least two openable
sources; most have an official or scholarly source (Office of the Historian, FRUS, UN, Avalon, BBC
History, Encyclopedia of Modern Asia, Atomic Heritage Foundation) besides Wikipedia.

## Fixes made during the check

| Entry | Problem | Fix |
|---|---|---|
| `czech_coup` | Masaryk's death date came from a source not cited by the event; the death's cause is disputed | "two weeks later", with the suicide-or-murder dispute stated |
| `czech_coup` | Envoy's first name and a historian's first name not in sources | removed ("Zorin", "the historian Grenville") |
| `indonesia_police_action`, `dutch_second_offensive` | "Simon Spoor" not in sources (source: "General H. Spoor") | "General Spoor" |
| `dutch_second_offensive` | Date of the transfer of sovereignty not in its sources | added "Indonesian National Revolution" source; date 27 December 1949 |
| `greek_border_closed` | "October 1949" not in readable source text | "later that year, ending the Greek civil war" |
| `nato_after_berlin` | Treaty date not in the variant's sources | "signed in 1949" |
| `kashmir_accession` | "Ladakh was largely Buddhist" overstated the source | "a significant Buddhist population" |
| `india_partition` | Mountbatten's conclusion "by spring 1947" not supported | rephrased to what the sources say |
| `germany_policy` | Morgenthau Plan description not in the event's sources | rewritten from, and sourced to, "Morgenthau Plan" |
| `elysee_accords` | "Bảo Đại solution" in quotation marks, not a sourced quote | quotation removed from the debate text |
| `alcide_de_gasperi`, `dean_acheson` (codex) | 1948 election and Acheson–Lilienthal role not in their sources | sources added |
| `kuomintang` (codex) | "united fronts" in quotation marks | quotation marks removed |

Earlier, while drafting, claims without support were already removed (for example "Ernest Bevin" and
"Andrei Gromyko" as actors, an unsupported Haiphong death toll, an unsupported claim that no French
government included Communists until 1981, and a mistaken reading of "Scholars generally agree" in the
China White Paper article).

## Result

All 30 events and 55 encyclopedia entries passed and are marked `ai-verified` with `checkedAt: 2026-12-21`.
The source texts used for the check were kept only for the session; the URLs are in the content files.

## Independent re-check (content 0.3.1)

Six separate fact-check agents received only the phase 1 files, `content/GUIDELINES.md` and the cited URLs,
none of the drafting reasoning: four for the events (1945–46, 1947, 1948, 1949 with the systemic events) and
two for the encyclopedia entries. Each opened every source (all loaded) and marked every claim supported,
unsupported or contradicted. Every flagged claim was rewritten, cut, or given an added source; two further
agents then re-checked every rewritten line.

| Group | Claims checked (approx.) | Flagged | Contradicted |
|---|---|---|---|
| Events 1945–46 (6) | 140 | 18 | 1: Marshall himself left China in 1946; only the mission ended in January 1947 |
| Events 1947 (6) | 170 | 17 | 1: Hari Singh had chosen to stay independent; the text said he "had not decided" |
| Events 1948 (8) | 185 | 17 | 0 |
| Events 1949 and systemic (10) | 180 | 23 | 1: Cripps did not "give way" on devaluation; it was decided in his absence |
| Encyclopedia A–J (28) | 120 | 3 | 0 |
| Encyclopedia J–Z (27) | 130 | 4 + 3 wording notes | 1: the western occupation of Germany did not end in 1949 but in 1955 |

Re-check of fixes: 58 of 62 rewritten event claims and 11 of 12 encyclopedia rewrites were supported at
once. The rest (one attribution of the Vandenberg Resolution's passage to Congress, a word the source
did not use for the Kuomintang's united fronts, and three sentences whose grammar the edits broke) were
corrected to the checkers' own source wording.

As in phase 2, most problems were attributions the sources do not make ("historians debate…",
"most historians…", "proposed by…"), motives or reactions no source states, and details from a page the
event does not cite. The sensitive events were reworded to stay within their sources: Palestine's
historians' debate now uses what its sources say is disputed (how to read the two sides' responses to the
plan) and names both the Israeli and the Palestinian name for the war, with the Wikipedia "Nakba" article
added as a source; Kashmir's states each side's position and what scholars cite, without an invented
debate.

All 30 events stay `ai-verified`; their review notes now record the independent re-check.

