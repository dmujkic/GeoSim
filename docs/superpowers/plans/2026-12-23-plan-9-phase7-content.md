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

**Status:** the owner has decided the open questions (see below); task 1 is done; tasks 2 (batch A, content 0.14.0), 3 (batch B, content 0.15.0), 4 (batch C, content 0.16.0) and 5 are done; the release waits for the owner's word. Baseline: `main` at content 0.13.0, 211 events.

---

## Start here

1. Read `content/GUIDELINES.md` in full, then this plan, then "After the polish pass" in `docs/superpowers/follow-ups.md`.
2. Read as models of finished work: `content/events/phase5/china_after_mao.yaml` (an anchor with three real options, and its variant),
   `content/events/phase6/other_germanys.yaml` and `content/events/phase5/paracels_1974.yaml` (variants), and
   `docs/research/phase5-fact-check.md` (what the checks tend to find).
3. Follow "Decisions of the owner" below.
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

## Decisions of the owner (2026-12-23)

1. **End point:** December 2001. The phase ends with the American answer to 11 September.
2. **Release:** batch by batch, as each is verified. Players see the phase end early until the last batch.
3. **Tone at the end:** the phase closes on the decision and its immediate result, and the final report looks back over the whole game
   rather than forward to later wars.
4. **Where Gorbachev fought for the Union by law:** the player decides in the first event of 1992 whether it ends or is refounded.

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
- [x] Update the design spec (§2 time span, §3 phase table) and the start screen text if it speaks of six phases.
- [x] **Population by world.** `createWorld` gives every existing country the phase file's population "whatever the player chose". In
  phase 7 that would shrink a surviving Soviet Union to Russia's size. Let a transition's `conditional` part set `population`
  (`CountryPatch`, the schema, `applyEffect`), with an engine test for both worlds.
- [x] Countries: `UKR`, `BIH`, `RWA`, `ZAF`; `renamed` entries for `SUN`, `CSK` and, where it applies, `UKR` and `BIH`.
- [x] `content/phases/phase7.yaml`: 1992 populations with a cited source, the `transition` with its conditional parts (Russia, Ukraine,
  Bosnia, a surviving union), then `npm run content:derive-start -- 7` for `historicalStart`. The test in `real-content.test.ts` checks that a
  continued historical world equals it.
- [x] Map: allow `icr.ethz.ch`, `npm run map:fetch`, `npm run map:build`. This writes `borders-1992-2001.topo.json`; make sure the six existing
  files do not change. Map units for the 15 Soviet successors, the Yugoslav republics, Czechia and Slovakia, Eritrea, Namibia, East
  Timor and Hong Kong, by date and by flag. Note that the last four depend on dates only.
- [x] Look at the map in the browser in three worlds: history, a surviving union, a divided Germany.
- [x] Keep `content:check` near a minute: it grows with every phase, because each explores the ends of the one before. If it passes 90
  seconds, run the phases in worker threads; they only share the memoised ends.
- [x] Add `npm run content:simulate` (plays N games at a given share of historical choices and prints events per phase, skipped anchors with
  the condition that failed, and end-of-phase worlds). This was written by hand three times in December 2026 and thrown away.

**What task 1 found and decided:**

- **Speed.** One thread per phase would not have helped: phase 6 alone took 73 of the 97 seconds. The cost was a deep copy of the world for
  every effect and a new scan of every text on every path. With both gone the check takes about 24 seconds, without threads.
- **`content:simulate`.** For the check at the end of each batch:
  `npm run content:simulate -- --history=85,70,45 --phase=7 --from=1992-01 --to=1994-12 --flags=soviet_union_dissolved,germany_unified,nato_founded`.
  It splits the games by the flags they start the phase with, and prints the average and the fewest events for each.
- **The surviving union is five worlds, not two.** Of 1,500 games (a third each at 85%, 70% and 45%), 961 dissolve it. In 197 Gorbachev
  fights for it by law (`union_fight_1991`), in 179 the plotters stormed the White House (`coup_white_house_stormed`), in 120 a hard man
  holds it by force (`union_held_by_force_1991`), and in 43 there is a looser treaty (`union_treaty_1991`). `gorbachev_leader` is still
  set after the storming, so **do not read it as "Gorbachev leads"** in U1–U7. The transition gives Ukraine and the Union a government for each.
- **`union_fight_1991`: the player decides (owner, 2026-12-23).** Its outcome says the Union "lingers on paper into the new year" after the
  republics have voted. The first event of 1992 in that world lets Gorbachev end the Union or try to refound it; it does not collapse by itself.
- **Communist Czechoslovakia.** 727 of the same 1,500 games still have it in 1992, 334 of them after the Union's end, a third of all
  the worlds that dissolve it. Event 3 needs a democratic one, so it needs a variant or a late Velvet Revolution, not just "skip".
- **Flags.** Event 3 must set `czechoslovakia_divided` for January 1993 (`later`, not at once): the map and the country's name read it, and until
  then history draws Czechoslovakia to 2001. It should also set `CSK`'s population to 10.3.
- **Map limits.** Croatia, Bosnia and Slovenia appear in May 1992. East Timor is part of Indonesia until May 2002 in the map data, and Hong
  Kong is not in it, so neither change can be shown. Eritrea appears in June 1993, and Namibia, already in phase 6, needs nothing.
- **Until batch A is released,** the public site has no phase 7 events: the start screen says so and the game ends after phase 6.
- **`npm run map:fetch`** needs `NODE_USE_ENV_PROXY=1` in the cloud environment. `icr.ethz.ch` and `nsarchive.gwu.edu` are now allowed.

### Task 2: Batch A (1992–1994)
- [x] Research and draft events 1–11 with U1–U3, Y1, M1 and K1. Draft storyline 2 together with the events it replaces.
- [x] Encyclopedia entries for the new people and terms (at most 8 per batch), each with one source that is not Wikipedia.
- [x] `content:check`, commit, independent check, fixes, re-check, commit.
- [x] Simulate 200 games at 85%, 70% and 45%. No world in the table above may have fewer than half the events of history in these years.
- [x] Release 0.14.0 if the owner chose batch by batch.

**Batch A as built** (`docs/research/phase7-fact-check.md` has the check):

- 11 anchors, and U1–U3, Y1, K1. M1 became two events (`palestine_1993` without Israel, `refugees_1993` for an Israel that never took the
  territories). New besides the plan: `union_on_paper_1992` (the owner's choice) and `prague_last_communists_1992` for worlds where the communists
  still rule Czechoslovakia after the Union's end.
- In 600 simulated games every world has at least 8 of history's 11 events in 1992–94.
- **Batches B and C must read these choices;** `content:check` lists each one as changing nothing later. Among them: `bosnia_lift_strike` and
  `bosnia_cantons` (13, 14, 26), `yugoslav_confederation` and `yugoslavia_serbian_grip` (26), `oslo_refused` and `israel_syria_track` (15, 30), `ukraine_kept_missiles` (20),
  the Russian and union choices of 1993 (12, 17, U4, U5), the Rwanda choices (19), the Korean ones, `britain_held_erm` and `erm_realigned` (the euro).

### Task 3: Batch B (1994–1997)
- [x] The same for events 12–21 with U4–U6 and N1.

**Batch B as built:** 10 anchors (events 12–21) and 6 variants: U4 (`caucasus_revolt_1994`), U5 (`union_election_1996`), U6 (`afghan_front_1996`), N1
(`two_alliances_1997`), and two for a Middle East without Oslo (`uprising_1996`, `jerusalem_1996`).

- In games far from history (45% historical choices) players get 7 to 8 of history's 11 events in these years, and 4 in the worst game.
- An Israel that never took the territories, and an India that was never divided (for the Taliban), have no event here.
- `russia_double_elections` means no election in 1996: that Russia votes again in 1998. Event 28 (Yeltsin's successor) must allow for it, and for `russia_zyuganov_president` and
  `russia_vote_cancelled`.
- **Batch C must read:** the Chechnya choices (28, a second war in 1999), `nato_partnership_only` and the alliances of N1 (26), the Bosnian endings (26), `oslo_late_1996`, `gaza_left_1996` and
  `oslo_frozen_1995` (30), the Afghan and Taliban choices (24, 31), `suharto_stepped_down` and `indonesia_currency_board` (27), the Taiwan choices (29), the union elections (U7).

### Task 4: Batch C (1998–2001)
- [x] The same for events 22–31 with U7, G1, I1 and Q1, and the systemic events.
- [x] The end: event 31 and the final report. The last events' choices change nothing later, so their outcome texts and the report must carry
  them. Consider a closing passage in the report that looks back over all seven phases.

**Batch C as built:** 10 anchors (events 22–31) and the echo `pakistan_answer_1998`; 7 variants: U7 (`union_leader_1999`), G1 (`two_germanys_1999`), I1 (`one_india_1998`), Q1 (`kuwait_held_1998`),
`kosovo_alone_1999`, `holy_land_2000` (no Oslo accord) and `autumn_2001` (no attack on New York, so that every game has an ending); 2 systemic events (`loose_warheads_1990s`, `breaking_away_1990s`).

- `september_11_2001` comes only to worlds that had the embassy bombings of 1998. It stops in December 2001 and names no later war.
- In 200 games far from history (45% historical choices) players get 9.6 of history's 11 events in these years, and 6 in the worst game.
- Along history tension stays between 35 and 43 until the summer of 1998, reaches 56 with Kosovo and ends at 62.
- A full game from 1945 in which the Union survives was played (180 decisions). All of its phase 7 texts were read, and of the earlier phases the "In your world" notes.

### Task 5: Consequences, tuning, release
- [x] Every alternative changes a later event; the phase 6 list above is read; standing warnings are explained in the follow-ups.
- [x] Historical drift is plausible: tension low through the 1990s, rising in 1999 and 2001; peace marked by Bosnia, Rwanda and the Congo.
- [x] Browser tests: phase 7 from history to the end of the game, and phase 6 continued into phase 7. The phase 6 test that expects
  "This was the last phase" moves to phase 7.
- [x] Play one full game from 1945 in a world where the Soviet Union survives, reading every text.
- [x] A final review of the whole branch, `docs/research/phase7-fact-check.md`, README, follow-ups, full chain, pull request.

## Risks

- **Sources for the 1990s** are thinner and more partisan than FRUS. Where the record is closed, say so in `historiansDebate`.
- **Two storylines** double the work on Russia. If time runs short, finish one batch with both rather than all batches with one.
- **Saves:** a new last phase does not break saves. A finished phase 6 save can continue into phase 7.
