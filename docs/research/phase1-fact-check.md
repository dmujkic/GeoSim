# Phase 1 fact-check log

**Date:** 2026-12-21 · **Content version:** 0.2.0 · **Scope:** 30 events and 55 encyclopedia entries in `content/`.

## How the check was done

Plan 3 was carried out inline, without subagents (a token-usage experiment the user asked for). So the
check was not done by a separate agent that saw only the draft; it was a separate, later pass in the same
session that drafted the content. That is weaker than the spec's step 2 (§6.4), and the About page says so.
An independent re-check by a fresh agent is recommended before a wide release (see `docs/superpowers/follow-ups.md`).

The pass, for every event and encyclopedia entry:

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
