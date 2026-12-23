# Phase 6 fact-check log

**Date:** 2026-12-22 · **Content version:** 0.9.0 · **Scope:** 36 phase 6 events (1980–1991): 29 anchors, 4 variants
and echoes, 3 systemic events, plus 19 new encyclopedia entries.

## How the check was done

Each of three batches (A 1980–83, B 1984–88, C 1989–91) was drafted by a separate agent from sources it opened,
under a shared brief (`docs/research/phase6-brief.md`). Each batch was then checked by a separate agent that saw
only the drafts, `content/GUIDELINES.md` and the cited sources: it opened every source and marked every
real-history claim supported, unsupported or contradicted, with a short quote. One agent applied every proposed
fix; another re-checked every changed sentence against its source. A final whole-branch review on the strongest
model read the result again.

Some sites refuse plain automated reads (the American Presidency Project, UPI, Time, OpenEdition, World History
Commons); the checkers read them through a fetch tool that returns the page text. The Wilson Center Digital
Archive did not resolve during drafting, so its documents are cited from Wilson Center working papers and the
National Security Archive instead.

## Results

| Batch | Events | Flagged by the first check | Contradicted | Re-check |
|---|---|---|---|---|
| A, 1980–83 | 10 | 14 claims (plus 2 neutrality additions) | 4 (the Bundestag vote, 286 to 225 with one abstention per the plenary record; two, not four, years of Geneva talks; Schmidt's 1977 speech did not name the SS-20; Christopher's neutrality line) | all supported after 3 further rewordings (the Kahan Commission's findings, the Brnik date in batch C, Weinberger's attribution) |
| B, 1984–88 | 10 | 19 claims | 0 | all supported after one further rewording (the Chernobyl death estimates) |
| C, 1989–91 | 16 | 14 claims | 1 (the range of Iraqi military deaths, now about 20,000 to more than 100,000) | all supported |

Real alternatives: every anchor offers at least two options the sources show as really proposed. Two drafted
alternatives did not hold up and were replaced from the sources: Grishin's own bid for the succession in 1985
(he "even drew up his own list of the new Politburo", BBC Monitoring) and, at the Chernobyl Politburo session of
28 April 1986, the General Secretary's "we should say that there was an explosion" and "first of all we should
inform our own public", against the brief statement that was issued. Other alternatives come from FRUS (Mondale on
the grain embargo, Vance on the hostage rescue, Christopher on the Gulf), Politburo minutes (Kania and Kruczek in
August 1980), Hansard and Pym's War Cabinet paper (the Falklands), the Bundestag record (the Euromissiles), the
1984 National Security Planning Group minutes (the Contras), and the 1990–91 debates in Washington and Moscow.

The sensitive events give each side and the sources' figures: Sabra and Shatila (estimates from 460 to more than
3,000, the Kahan and MacBride commissions, the disputed genocide vote), Tiananmen (about 200 to 1,000 or more),
Chernobyl (up to 4,000 among the most exposed, other estimates far higher and disputed), the Iran–Iraq war
(Halabja, the Vincennes, Iran's view of it), Central America (hundreds of thousands dead; the International Court
of Justice's 1986 judgment), Romania, Kuwait under occupation and the Gulf War's dead, and Yugoslavia in 1991.

## Status

All 36 phase 6 events of plan 8 were `ai-verified`.

## Thin worlds (content 0.10.0)

Thirteen events were added so that two kinds of world read true to the end of the game, drafted and checked the
same way (a separate agent per file set, fixes applied, every fix re-checked, then a final review on the strongest
model):

- **A Soviet Union without Gorbachev** (`d_old_guard_1987_91.yaml`): five variants, all options speculative — arms
  talks under Grishin (1987), Afghanistan (1988; the war can now end in that world), Eastern Europe (1990), the
  Union (1991), and arms talks for a reformer who arrived only at the end of 1986. The first check flagged 9 claims
  (none contradicted; mostly notes saying more than their sources, such as Eastern Europe's debts); the re-check
  corrected the Soviet toll in Afghanistan (about 14,500 by the official count). The INF talks' resumption date
  follows the FAS chronology (12 March 1985), which Wikipedia's 1986 contradicts.
- **Four transitions of the 1980s** (`d_transitions_*.yaml`): Guatemala (1983), South Korea (1987), Pakistan
  (1988) and Chile (1988), each with an echo for the world where the generals stayed. The first check flagged 18
  claims, among them two wrong percentages in Chile's plebiscite (44 and 56) and a misattributed Kwangju toll.
  Guatemala's first alternative was not a documented proposal; it is now speculative, and a second real one was
  found (Envío and the Christian Science Monitor report Mejía Víctores briefly announcing earlier elections).
  Pakistan's martial-law option rests on General K. M. Arif's account ("One suggestion was to impose martial law
  in the country"), and Chile's on the declassified DIA report of the junta meeting (Matthei, Stange and Gordon
  refusing Pinochet).

All 49 phase 6 events are `ai-verified`.

## What-if worlds of the polish pass (content 0.11.0)

Eight variants across phases 2 to 6 were drafted for worlds that used to skip events: `edc_without_nato`, `nasser_unbowed_1957`,
`neutral_germany_1958`, `neutral_germany_1970`, `oil_price_1973`, `gdr_exodus_1989`, `german_unity_without_nato` and
`neutral_germany_1990`. All their options are speculative. Two separate agents saw only the drafts, the guidelines and the cited
pages. They found no statement about real history contradicted by its source, but about fifteen that said more than the source
did, and several that could not be true in every world where the event fires (for example "no American promise" where the
United States had backed a compact alliance). One claim was supported by Wikipedia and wrong: the oil producers' meeting of December
1973 was in Tehran, not Vienna (FRUS 1969–1976, Vol. XXXVI, Document 273). All were fixed and re-checked.

Eleven released events, nine of them anchors, cited only Wikipedia. Each now also cites a State Department or National Security
Archive document, checked the same way. That check also corrected Malenkov's title in March 1953 (chairman of the Council
of Ministers) and the year given for de Gaulle's election.
