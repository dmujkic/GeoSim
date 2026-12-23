# GeoSim Plan 9: Phase 7 (1992–2001) — Implementation Plan

> **For the session that carries this out:** this file is meant to be enough on its own. Read "Start here" first. Steps use
> checkbox (`- [ ]`) syntax; tick them in this file as you go and commit it with the work.

**Goal:** Make phase 7, "After the Cold War" (January 1992 to December 2001), playable from history or as a continuation of a
phase 6 world: about 31 researched events, a full second storyline for worlds where the Soviet Union survived, encyclopedia
entries and a 1992–2001 map. All of it follows the consequence rules and is independently fact-checked before it is `ai-verified`.

**Architecture:** As plans 5–8. The phase 7 start is derived from phase 6's historical end through a `transition`. Phase 7 becomes the
last phase; the app finds the last phase from the content, so its end-of-game line moves by itself.

**Beyond the spec:** the design spec (§2, §3) ends the game in 1991 with six phases. The owner chose this seventh phase on
2026-12-23. Task 1 updates the spec.

**Status:** plan written, waiting for the owner's approval of the open decisions below. Nothing is implemented. Baseline: `main` at
content 0.13.0, 211 events.

---

## Start here

1. Read `content/GUIDELINES.md` in full, then this plan, then "After the polish pass" in `docs/superpowers/follow-ups.md`.
2. Read as models of finished work: `content/events/phase5/china_after_mao.yaml` (an anchor with three real options, and its variant),
   `content/events/phase6/other_germanys.yaml` and `content/events/phase5/paracels_1974.yaml` (variants), and
   `docs/research/phase5-fact-check.md` (what the checks tend to find).
3. Settle "Decisions for the owner" with them if they have not answered yet.
4. Work on a branch from `main`, in the order of the tasks. Each batch can be released on its own.

### What has been learned about working here

- **Sites.** The cloud environment reaches only allowed hosts. `history.state.gov`, `en.wikipedia.org`, `nsarchive2.gwu.edu` and
  `dmujkic.github.io` are allowed. This phase also needs `icr.ethz.ch` (the map) and probably `nsarchive.gwu.edu`, `www.un.org`,
  `digitallibrary.un.org`, `www.icty.org`, `digitalarchive.wilsoncenter.org`, `clinton.presidentiallibraries.us`, `www.govinfo.gov` and
  `api.parliament.uk`. Ask for them once, when needed, through the environment tool; the owner approves on a card.
- **Reading sources.** Fetch pages with `curl` and a plain user agent, one site at a time with a pause of 1–2 seconds: Wikipedia answers
  429 when hurried, and the file then holds an error page, so check its size. `https://history.state.gov/search?q=…&within=documents&volume-id=…`
  finds FRUS documents. Fetch tools that run outside the shell did not get the allowed hosts, so save pages as text and let agents read them.
- **Fact-check** (GUIDELINES, "Fact-check and release"). Save the text of every cited page in one folder. Give a separate agent the
  drafts, the guidelines and that folder, never the drafting reasoning. Ask for claim-by-claim verdicts with quotes, and ask it to
  trace every route that leads to an event and check the text on each. That last request found the worst mistakes. Send fixes back to
  the same agent. Two agents at a time is enough.
- **Typical findings:** a claim that says more than its source; a colourful detail nobody can source; an in-world text that is false on
  one route; a phase `transition` that already counts what a new event now gives; Wikipedia being wrong where a document is right.
- **Checks.** `npm run content:check` takes about 40 seconds. `npm run content:derive-start -- 7` prints the start of the phase. Browser
  tests take about 100 seconds; where the pinned Playwright browser is missing, use a git-ignored config that sets `executablePath`.
- **Play it.** Playing diverged games in a browser and simulating a few hundred games found things no test did: a united Germany called
  "West Germany", a South Vietnam that should not exist, and whole storylines without events.
- **GitHub.** The owner merges, or asks for it. Merging deploys. The session cannot delete branches.

## What players bring into 1992

From 600 simulated games (200 per column; each decision follows history with the given probability, otherwise picks any open option):

| World at the end of 1991 | History | 85% | 70% | 45% |
|---|---|---|---|---|
| Soviet Union dissolved (`soviet_union_dissolved`) | yes | 82% | 74% | 45% |
| Soviet Union survives, Gorbachev leads | no | 13% | 20% | 38% |
| Soviet Union survives, no Gorbachev | no | 6% | 7% | 18% |
| Baltic states independent (`baltic_independent`) | yes | 91% | 86% | 70% |
| Germany unified (`germany_unified`) | yes | 78% | 52% | 34% |
| Germany neutral since 1952 | no | 5% | 13% | 22% |
| Germany still divided | no | 18% | 36% | 44% |
| NATO exists (`nato_founded`) | yes | 96% | 80% | 72% |
| Israel exists (`israel_founded`) | yes | 86% | 82% | 61% |
| Territories occupied in 1967 | yes | 83% | 73% | 48% |
| Korea divided | yes | 83% | 64% | 39% |
| India partitioned | yes | 95% | 92% | 79% |
| Kuwait liberated | yes | 94% | 78% | 69% |
| War in Yugoslavia (`yugoslav_wars`) | yes | 96% | 92% | 79% |

**Consequence for the design:** seven of the 31 historical events need a dissolved Soviet Union, among them every one about Russia. Without a
second storyline, between one game in five and one in two would lose them all. That storyline is part of this phase from the first batch, not a later repair.

## Decisions made while planning

- **Phase 7:** id 7, "After the Cold War", `1992-01` to `2001-12`. It ends with the American answer to 11 September 2001.
- **`SUN` is Russia after the dissolution.** It keeps its code and gets `renamed: [{ ifFlag: soviet_union_dissolved, name: Russia }]`.
  A `conditional` part of the transition gives it Russia's values, alignment and government. Where the union survives, it stays as it is.
- **`YUG`** stays the rump Yugoslavia (Serbia and Montenegro) where the wars came. **`CSK`** follows the outcome of the 1992 event: the
  Czech Republic keeps the code, renamed by flag, and Slovakia is a map unit without a game country.
- **New countries (`fromPhase: 7`):** `UKR` Ukraine, `BIH` Bosnia and Herzegovina, `RWA` Rwanda, `ZAF` South Africa. In worlds where
  Ukraine or Bosnia is not independent, follow the pattern of `RVN`: another name by flag, and values set by the transition.
- **Map without an independent state:** a successor state's unit is drawn as `SUN` (or `YUG`) by default and as its own only by flag, the
  entry with `ifFlag` first. Inner borders stay faintly visible in one colour, as for a united Vietnam. That is accepted.
- **Deciders.** Never the perpetrators of an atrocity. Rwanda is decided by those who could have sent help, Srebrenica by those who
  answered it, and September 11 by those who had to respond.
- **Living people** are described only through documented public acts, with the source's own wording for anything contested. A court's
  finding is given as a finding, a charge as a charge.
- **Sources.** FRUS hardly covers these years. Prefer the National Security Archive's briefing books, UN reports (Carlsson on Rwanda,
  the Secretary-General on Srebrenica), judgments of the ICTY and ICTR, the 9/11 Commission Report, the Clinton Library, Hansard, NATO
  and EU documents. Every anchor needs one source that is not Wikipedia.
- **Content versions:** 0.14.0 for the first released batch, then one minor version per batch.

## Decisions for the owner

1. **End point.** December 2001 (recommended) or an earlier stop at the end of 1999, which leaves out September 11.
2. **Release.** Batch by batch as each is verified (recommended; players see the phase end early until the last batch), or all at once.
   If all at once, keep the work on its branch and merge only at the end.
3. **Tone at the end.** The phase closes on the response to an attack. The plan is to end on the decision and its immediate result, and to
   let the final report look back over the whole game rather than forward to later wars.

## Global constraints

`content/GUIDELINES.md`, including "Consequences" and spec §6.6. Topics that need the most care: the genocide in Rwanda, ethnic
cleansing and Srebrenica in Bosnia, Chechnya, Kosovo, sanctions on Iraq, the Congo wars, East Timor, September 11. Name the victims'
perspective in each, give figures as ranges with who gives them, and make no option about an atrocity a way to score.

---

## Event list

Candidates written from general knowledge. **Nothing here is researched yet:** research decides the final list, the month, the decider and
whether each option was really on the table. An option that cannot be sourced becomes `speculative` or goes.

"Needs" is what the world must still hold; the last column is what a world without it gets.

### Storyline 1: the world after the Soviet Union

**Batch A, 1992–1994**

| # | Event | Decider | Options to research | Needs | Otherwise |
|---|---|---|---|---|---|
| 1 | Shock therapy, January 1992 | Russia | free prices at once (Gaidar) · go gradually (parliament, industrialists) | dissolved | U1 |
| 2 | Bosnia goes to war, spring 1992 | USA | embargo and UN aid · lift the embargo and strike · a UN-run partition plan | `yugoslav_wars` | Y1 |
| 3 | The Velvet Divorce, summer 1992 | Czechoslovakia | divide the state · hold a referendum · a looser federation | democratic Czechoslovakia | skip |
| 4 | Black Wednesday, September 1992 | Britain | leave the exchange rate mechanism · raise rates and hold on · realign together | — | — |
| 5 | South Africa's transition, 1992–93 | South Africa | shared power for a time · majority rule at once · a federal veto for minorities | — | — |
| 6 | Oslo, summer 1993 | Israel | recognise the PLO · deal with Syria first · keep to the Washington talks | 1967 territories | M1 |
| 7 | Russia's parliament, October 1993 | Russia | storm it · early elections for both · let the court decide | dissolved | U2 |
| 8 | After Mogadishu, October 1993 | USA | set a date to leave · reinforce · leave at once | — | — |
| 9 | Ukraine's nuclear weapons, January 1994 | Ukraine | give them up for guarantees and aid · keep some · ask for a binding treaty | dissolved | U3 |
| 10 | Rwanda, April 1994 | USA, in the Security Council | cut the UN force · reinforce it · jam the radio and evacuate the threatened | — | — |
| 11 | North Korea's reactor, summer 1994 | USA | a deal: reactors for a freeze · sanctions · strike Yongbyon | Korea divided | K1 |

**Batch B, 1994–1997**

| # | Event | Decider | Options to research | Needs | Otherwise |
|---|---|---|---|---|---|
| 12 | Chechnya, December 1994 | Russia | invade · go on negotiating · blockade | dissolved | U4 |
| 13 | After Srebrenica, summer 1995 | USA | bomb and force talks · withdraw the UN and lift the embargo · defend only what is left | war in Bosnia | Y1 |
| 14 | Dayton, November 1995 | USA | one state in two parts, with NATO troops · partition · an interim truce | event 13 | skip |
| 15 | After Rabin, November 1995 | Israel | go on and vote on schedule · vote at once · pause Oslo | Oslo chosen | skip |
| 16 | Missiles near Taiwan, March 1996 | USA | send two carrier groups · one, and quiet talks · stay away | PRC, Taiwan | — |
| 17 | Yeltsin's election, spring 1996 | Russia | hold it · postpone it (considered in March) | dissolved | U5 |
| 18 | The Taliban in Kabul, autumn 1996 | USA | keep contacts · isolate them · back their opponents | Afghan war over | U6 |
| 19 | The fall of Mobutu, spring 1997 | South Africa | broker a handover · back the rebels · defend Mobutu's order | — | — |
| 20 | NATO moves east, 1997 | USA | invite three states · partnership only · wait for Russia | NATO, dissolved | N1 |
| 21 | The Asian crisis, winter 1997–98 | Indonesia | accept the IMF's terms · peg the currency · default | — | — |

**Batch C, 1998–2001**

| # | Event | Decider | Options to research | Needs | Otherwise |
|---|---|---|---|---|---|
| 22 | Good Friday, April 1998 | Britain | sign with the arms question open · disarm first · direct rule | — | — |
| 23 | India's tests, May 1998, and Pakistan's answer | India; an echo for Pakistan | test · stay ambiguous | partition | I1 |
| 24 | The embassies, August 1998 | USA | cruise missiles · courts and extradition · a raid | — | — |
| 25 | Iraq's inspectors, December 1998 | USA | bomb for four days · ease sanctions for access · contain | Kuwait liberated | Q1 |
| 26 | Kosovo, March 1999 | USA | bomb without a UN mandate · go back to the Council · ground troops | Yugoslav wars, NATO | Y1 |
| 27 | East Timor, September 1999 | Indonesia | accept foreign troops · refuse | — | — |
| 28 | Yeltsin's successor, 1999 | Russia | Putin · another heir · an open race | dissolved | U7 |
| 29 | China and the WTO, 1999–2000 | USA | permanent trade relations · yearly review tied to rights | PRC | — |
| 30 | Camp David, July 2000 | Israel | offer and summit · step by step · withdraw alone | Oslo chosen | M1 |
| 31 | September 11, 2001 | USA | ultimatum, then war in Afghanistan · special forces and police work only · seek the men through Pakistan and the UN | — | variant if Afghanistan differs |

**Reserve:** the Maastricht vote in France, the Mexican peso (1995), Kyoto (1997), Russia's default (1998), the euro (1999), Kargil (1999),
Pinochet's arrest (1998), Macedonia (2001).

**Systemic (3):** a currency crisis · a republic breaks away · a nuclear scare in a former superpower's arsenal.

### Storyline 2: the Cold War goes on

For worlds without `soviet_union_dissolved`. Most are variants that share a slot with the event they replace. Two kinds of world: a union
under Gorbachev, and one under the old guard (`grishin_leader`). Write one event with notes and branches for both where the text allows
it, and two where it does not.

| # | Event | Replaces | Idea |
|---|---|---|---|
| U1 | Bread and roubles, winter 1992 | 1 | a Soviet leadership faces the same empty shops: market, rationing or Western loans |
| U2 | Who rules the union?, autumn 1993 | 7 | the centre against the republics: a new treaty, an elected president or the army |
| U3 | Ukraine votes, 1994 | 9 | the largest republic asks for its own state: let it go, federate or forbid |
| U4 | Revolt in the Caucasus, winter 1994–95 | 12 | unrest inside the union: force, autonomy or talks |
| U5 | A Soviet election?, 1996 | 17 | the first real contest for power, or none |
| U6 | The endless Afghan front, 1996 | 18 | where the war or its militias still run |
| U7 | The next leader, 1999 | 28 | a reformer, a general or a secret policeman; settles what the union is by 2001 |
| N1 | Two alliances, 1997 | 20 | what NATO and the East are for now: a joint council, new members or arms cuts |
| G1 | Two Germanys at fifty, 1999 | — | where Germany is still divided: open the border, confederate or carry on |

### Other worlds

| # | Event | For worlds | Idea |
|---|---|---|---|
| Y1 | Yugoslavia holds together | without `yugoslav_wars` | a loose federation asks to join Europe, or Kosovo tests it |
| M1 | Palestine or the territories at peace | without Israel, or without Oslo | what the region's open question became |
| K1 | One Korea after the Cold War | `korea_unified_north` | famine and the bomb in a united communist Korea |
| I1 | One India's bomb | not partitioned | test or stay ambiguous without a rival next door |
| Q1 | Iraq still holds Kuwait | `kuwait_occupied` | sanctions, war after all, or a deal |

**Total:** about 31 anchors and echoes, 14 variants and 3 systemic events. If it has to shrink, cut from the reserve and from storyline 1 first
(events 3, 4, 22 and 27 lead to the least); do not cut U1–U7.

### Phase 6 choices that phase 7 should read

- `old_guard_union_1991` (iron hand, new treaty, Baltic exit): its choices change nothing today and cause two of the six standing
  `content:check` warnings. U1 and U2 should read them.
- `vilnius_1991`, `august_coup_1991`, `soviet_end_1991`: into 1, 7, U1 and U2.
- `gulf_war_1991` (sanctions): into 25 and Q1. `yugoslavia_1991` (full offensive, loose federation): into 2 and Y1.
- `tiananmen_1989` (dialogue): into 16 and 29. `german_unification` and its variants: into 20 and N1.
- `south_africa_sanctions_1986`: into 5. `pakistan_1988`: into 23. The Afghan endings of 1986–89: into 18, U6 and 31.

---

## Tasks

### Task 1: Engine, world and map
- [ ] Update the design spec (§2 time span, §3 phase table) and the start screen text if it speaks of six phases.
- [ ] **Population by world.** `createWorld` gives every existing country the phase file's population "whatever the player chose". In
  phase 7 that would shrink a surviving Soviet Union to Russia's size. Let a transition's `conditional` part set `population`
  (`CountryPatch`, the schema, `applyEffect`), with an engine test for both worlds.
- [ ] Countries: `UKR`, `BIH`, `RWA`, `ZAF`; `renamed` entries for `SUN`, `CSK` and, where it applies, `UKR` and `BIH`.
- [ ] `content/phases/phase7.yaml`: 1992 populations with a cited source, the `transition` with its conditional parts (Russia, Ukraine,
  Bosnia, a surviving union), then `npm run content:derive-start -- 7` for `historicalStart`. The test in `real-content.test.ts` checks that a
  continued historical world equals it.
- [ ] Map: allow `icr.ethz.ch`, `npm run map:fetch`, `npm run map:build`. This writes `borders-1992-2001.topo.json`; make sure the six existing
  files do not change. Map units for the 15 Soviet successors, the Yugoslav republics, Czechia and Slovakia, Eritrea, Namibia, East
  Timor and Hong Kong, by date and by flag. Note that the last four depend on dates only.
- [ ] Look at the map in the browser in three worlds: history, a surviving union, a divided Germany.
- [ ] Keep `content:check` near a minute: it grows with every phase, because each explores the ends of the one before. If it passes 90
  seconds, run the phases in worker threads; they only share the memoised ends.
- [ ] Add `npm run content:simulate` (plays N games at a given share of historical choices and prints events per phase, skipped anchors with
  the condition that failed, and end-of-phase worlds). This was written by hand three times in December 2026 and thrown away.

### Task 2: Batch A (1992–1994)
- [ ] Research and draft events 1–11 with U1–U3, Y1, M1 and K1. Draft storyline 2 together with the events it replaces.
- [ ] Encyclopedia entries for the new people and terms (at most 8 per batch), each with one source that is not Wikipedia.
- [ ] `content:check`, commit, independent check, fixes, re-check, commit.
- [ ] Simulate 200 games at 85%, 70% and 45%. No world in the table above may have fewer than half the events of history in these years.
- [ ] Release 0.14.0 if the owner chose batch by batch.

### Task 3: Batch B (1994–1997)
- [ ] The same for events 12–21 with U4–U6 and N1.

### Task 4: Batch C (1998–2001)
- [ ] The same for events 22–31 with U7, G1, I1 and Q1, and the systemic events.
- [ ] The end: event 31 and the final report. The last events' choices change nothing later, so their outcome texts and the report must carry
  them. Consider a closing passage in the report that looks back over all seven phases.

### Task 5: Consequences, tuning, release
- [ ] Every alternative changes a later event; the phase 6 list above is read; standing warnings are explained in the follow-ups.
- [ ] Historical drift is plausible: tension low through the 1990s, rising in 1999 and 2001; peace marked by Bosnia, Rwanda and the Congo.
- [ ] Browser tests: phase 7 from history to the end of the game, and phase 6 continued into phase 7. The phase 6 test that expects
  "This was the last phase" moves to phase 7.
- [ ] Play one full game from 1945 in a world where the Soviet Union survives, reading every text.
- [ ] A final review of the whole branch, `docs/research/phase7-fact-check.md`, README, follow-ups, full chain, pull request.

## Risks

- **Sources for the 1990s** are thinner and more partisan than FRUS. Where the record is closed, say so in `historiansDebate`.
- **Two storylines** double the work on Russia. If time runs short, finish one batch with both rather than all batches with one.
- **Saves:** a new last phase does not break saves. A finished phase 6 save can continue into phase 7.
