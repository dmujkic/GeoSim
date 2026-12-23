# GeoSim Plan 10: Phase 8 (2002–2011) — Implementation Plan

> **For the session that carries this out:** read "Start here" in plan 9 first (`2026-12-23-plan-9-phase7-content.md`): how to fetch sources, how the
> fact-check works and what it tends to find still hold. This file says only what is new. Tick the steps here as you go.

**Goal:** Make phase 8 (January 2002 to December 2011) playable from history or as a continuation of a phase 7 world: about 30 researched events, a storyline for
worlds where September 11 never happened, the surviving Union carried on, encyclopedia entries and a 2002–2011 map. Same rules as before: consequences, sources, independent fact-check.

**Status:** all tasks are done. Batches A (0.18.0) and B (0.19.0) are released; batch C (0.20.0) waits for the owner's word. Baseline: `main` at content 0.17.0, 276 events.

## Decisions of the owner (2026-12-23)

1. After this phase the owner wants work on making the game more fun, more interactive and richer in options. **That is the next plan, not part of this one.**
2. **End point:** December 2011, as the last American troops leave Iraq. A later phase may follow.

Carried over from phase 7 unless the owner says otherwise: release batch by batch, ask before every pull request and merge, the final report looks back and not ahead.

## What players bring into 2002

160 simulated games per column; each decision follows history with the given probability, otherwise any open option.

| World at the end of 2001 | History | 85% | 70% | 45% |
|---|---|---|---|---|
| Soviet Union dissolved | yes | 83% | 72% | 59% |
| Putin is president | yes | 74% | 59% | 38% |
| War in Afghanistan (`afghanistan_war_2001`) | yes | 72% | 53% | 29% |
| **No September 11** (`autumn_2001` fired) | no | 22% | 35% | 50% |
| Iraq bombed in 1998, still under sanctions | yes | 79% | 70% | 41% |
| Iraq holds Kuwait for good (`kuwait_given_up`) | no | 2% | 4% | 15% |
| Germany unified | yes | 73% | 59% | 39% |
| NATO exists | yes | 94% | 83% | 74% |
| Israel exists | yes | 86% | 76% | 69% |
| Oslo Accords signed | yes | 78% | 57% | 31% |
| India partitioned | yes | 94% | 88% | 84% |
| Pakistan tested in 1998 | yes | 80% | 55% | 50% |
| Korea united, north or south | no | 16% | 29% | 41% |
| Relations between Washington and Beijing | yes | 90% | 80% | 61% |
| World tension, median (90th percentile) | 62 | 75 (92) | 83 (99) | 89 (100) |

**Consequences for the design**

- **Three storylines, not two.** Much of the real decade follows from September 11. One diverged game in three has none, so "America without the war on terror" must exist from the first batch.
- **Tension is too high in diverged worlds**, and it is not the fault of phase 7. Measured over 140 games at 70%: the average exceeds history by 7 points at the end of phase 3, 10 after phase 4, 13 after phase 5,
  21 after phase 6 and 24 at the start of 1992; phase 7 itself adds less than history does. No single event causes it. Let the transitions into phases 7 and 8 ease very high tension, by condition, so that history is untouched.

## Decisions made while planning

- **Phase 8:** id 8, `2002-01` to `2011-12`. Working name "The new century".
- **Every phase can have an `epilogue`** (decided while building batch A). "Your world in December 2001" stays with phase 7. Phase 8 gets its own with the last batch.
- **Phase 7 must not feel like the end.** Read `september_11_2001`, `autumn_2001` and the texts of the last-phase report for sentences that assume the game is over.
- **`SUN` is Russia or the Union**, as in phase 7. **`YUG`** becomes Serbia and Montenegro (2003), then Serbia (2006): `renamed`, by flag.
- **New countries (`fromPhase: 8`), to be confirmed by research:** `GEO` Georgia, `SDN` Sudan, `LBY` Libya, `SYR` Syria, `TUN` Tunisia, `GRC` Greece, where they are not in the game yet.
- **Deciders.** Never the perpetrators of an atrocity. Darfur and Syria are decided by those who could answer.
- **Living people** are described only by documented public acts; a charge is a charge and a finding a finding. Many of them are still active, so private motives are never stated.
- **Contested wars.** Iraq, Georgia, Gaza, Libya: every event names who disputes what, and gives the dead as a range with who counted them.
- **Content versions:** 0.18.0 for the first released batch, then one minor version per batch.

## Sources

The State Department's *Milestones* and FRUS stop before 2002. The old Hansard site has debates up to early 2005 only. Reachable now: Wikipedia, the National Security Archive, the old Hansard (Iraq, March 2003).
Needed for a source that is not Wikipedia after 2005, to be asked for once through the environment tool:

- `georgewbush-whitehouse.archives.gov` and `obamawhitehouse.archives.gov` (speeches, strategy papers), `www.govinfo.gov` (Congress, the 9/11 Commission)
- `hansard.parliament.uk` (Commons after 2005), `webarchive.nationalarchives.gov.uk` (the Iraq Inquiry)
- `www.un.org` and `digitallibrary.un.org` (Darfur, Lebanon, Libya, Syria), `www.nato.int` (Bucharest, Libya)

Populations came from a GitHub copy of the World Bank's data in phase 7; `data.worldbank.org` is not needed.

---

## Event list

Candidates written from general knowledge. **Nothing here is researched yet.** Research decides the final list, the month, the decider and whether each option was really on the table. Aim for three real options, and a
fourth where one was seriously argued for.

### Storyline 1: the decade after September 11

**Batch A, 2002–2004**

| # | Event | Decider | Options to research | Needs | Otherwise |
|---|---|---|---|---|---|
| 1 | The prisoners, early 2002 | USA | outside the Geneva Conventions · apply them (State Department) · civilian courts | war in Afghanistan | W1 |
| 2 | Two bombs, one border, summer 2002 | India | stay mobilised and press · strike camps in Kashmir · accept mediation | India partitioned, both nuclear | I2 |
| 3 | Iraq, winter 2003 | USA | invade without a second resolution · give the inspectors more time · contain | Iraq as in 1998 | W2, Q2 |
| 4 | The Commons vote, March 2003 | Britain | join · support without troops · stay out | event 3 | skip |
| 5 | Iraq without a state, May 2003 | USA | dissolve the army · keep and pay it · hand over quickly | invasion | skip |
| 6 | North Korea leaves the treaty, 2003 | USA | six-party talks · direct talks · pressure | Korea divided | K2 |
| 7 | Libya's offer, December 2003 | USA, Britain | accept and lift sanctions · demand more · refuse | — | — |
| 8 | Darfur, 2004 | USA, in the Security Council | name it genocide and leave it to the African Union · a UN force · sanctions | — | — |
| 9 | Orange Revolution, winter 2004 | Ukraine | repeat the vote · hold to the result · federalise | Ukraine independent | U9 |

**Batch B, 2005–2008**

| # | Event | Decider | Options to research | Needs | Otherwise |
|---|---|---|---|---|---|
| 10 | After the wave, 2005: peace in Aceh | Indonesia | autonomy for peace · go on fighting · independence vote | — | — |
| 11 | France votes on Europe, May 2005 | France | referendum · parliament · put it off | European Union | skip |
| 12 | Leaving Gaza, summer 2005 | Israel | leave alone · leave by agreement · stay | territories, Gaza held | M2 |
| 13 | War in Lebanon, July 2006 | Israel | bomb and invade · limited reply · exchange of prisoners | Israel | skip |
| 14 | North Korea's test, October 2006 | China | sanctions with the US · shield · back to talks | Korea divided | K2 |
| 15 | The surge, January 2007 | USA | more troops · withdraw by stages (Baker–Hamilton) · divide Iraq | occupation | W2 |
| 16 | Kosovo's independence, February 2008 | USA | recognise · keep the UN · partition | UN rule in Kosovo | Y2 |
| 17 | Bucharest, April 2008 | Germany | promise without a date · membership plan now · no promise | NATO, dissolved Union | N2 |
| 18 | War in Georgia, August 2008 | Russia, or those who answer it | to be settled by research | dissolved Union | U9 |

**Batch C, 2008–2011**

| # | Event | Decider | Options to research | Needs | Otherwise |
|---|---|---|---|---|---|
| 19 | Lehman, September 2008 | USA | let it fail, then rescue the rest · save it · nationalise | — | — |
| 20 | Afghanistan again, December 2009 | USA | surge with an end date · fewer troops, only al-Qaeda · full counter-insurgency | war in Afghanistan | W1 |
| 21 | Copenhagen, December 2009 | China or USA | a short accord · binding targets · walk out | — | — |
| 22 | Greece and the euro, May 2010 | Germany | loans with austerity · write off debt · let Greece leave | euro | E1 |
| 23 | Tahrir Square, February 2011 | Egypt's army | push Mubarak out · defend him · hand over to civilians | — | — |
| 24 | Benghazi, March 2011 | USA | bomb with a UN mandate · no-fly zone only · stay out | Libya's regime | — |
| 25 | Syria, summer 2011 | USA and Europe | sanctions and a call to go · mediation · arm the opposition | — | — |
| 26 | Abbottabad, May 2011 | USA | raid · bomb · tell Pakistan | bin Laden at large | skip |
| 27 | Leaving Iraq, autumn 2011 | USA | leave on the agreed date · stay with a new treaty · leave a small force | occupation | variant, so that every game ends |

**Reserve:** the International Criminal Court (2002), the enlargement of the EU (2004), Hamas's election (2006), the American–Indian nuclear deal, Zimbabwe (2008), Iran's election (2009), South Sudan (2011), Fukushima (2011).

### Storyline 2: a world without September 11

| # | Event | Idea |
|---|---|---|
| W1 | The guest in Kandahar, 2002–03 | the Taliban still shelter bin Laden, or nobody knows his name; what does Washington do in peacetime? |
| W2 | Iraq without a war, 2003 and 2007 | sanctions crumble, or were traded; Saddam grows old |
| W3 | What the surplus is for, 2002 | tax cuts, health insurance or missile defence, with no war to pay for |
| W4 | The last evening of 2011 | the closing event of these games |

### Storyline 3: the Union goes on

| # | Event | Follows | Idea |
|---|---|---|---|
| U8 | Oil at a hundred dollars, 2004–05 | the leader chosen in 1999 | the reformer, the general or the policeman suddenly has money |
| U9 | The next one to ask, 2008 | the treaties of the 1990s | Georgia or Ukraine wants out, or closer in |
| N2 | Two alliances and the missile shield, 2007 | N1 | a treaty, a race or a joint radar |

### Other worlds

| # | For worlds | Idea |
|---|---|---|
| Q2 | Iraq still in Kuwait, or bought out | the second generation |
| M2 | without Oslo, without the territories or without Israel | what became of the choice of 2000 |
| K2 | Korea united or in two halves | ten years after 1994 |
| I2 | India never partitioned | the largest democracy asks for its seat |
| Y2 | Yugoslavia without its wars | Montenegro and Kosovo by ballot |
| E1 | Germany divided, or no common currency | the crisis of 2008 without the euro |

**Systemic (2):** a banking panic where tension or debt is high · an attack nobody claims.

**Total:** about 27 anchors, 15 variants, 2 systemic events. If it has to shrink, cut from storyline 1 first (7, 10, 11 and 21 lead to the least); do not cut W1–W4.

---

## Tasks

### Task 1: World, map and tension
- [x] Spec (§2, §3). README and the start screen change with the first released batch.
- [x] Ease very high tension in the transitions into phases 7 and 8 (see above). Aim: median below 70 at the end of 2001 in games at 70%, history unchanged at 62 ± 3.
- [x] `content/phases/phase8.yaml`: populations for 2002 with a cited source, `transition` with conditional parts, `historicalStart` derived.
- [x] New countries and `renamed` entries.
- [x] Map: `borders-2002-2011.topo.json`; East Timor 2002, Montenegro 2006, Kosovo 2008, South Sudan 2011, by date and by flag. The seven existing files do not change.
- [x] The last-phase test moved to phase 8. The `epilogue` did not have to move: every phase may now have one, shown in its own report. Until phase 8 has events the app and the content check treat phase 7 as the last one, so the branch can be released at any time.
- [x] `content:check` stays under a minute.

**What task 1 found and decided:**

- **Tension.** Three conditional parts in the transitions into phases 7 and 8 take off 6 points each at 70, 80 and 90. Players at 70% enter 2002 at a median of 71 (77 at the 90th percentile) instead of 79 (95); at 45% at 72 instead of
  83. History is unchanged (40 in 1992, 62 in 2002).
- **The nineties had left no trace** in countries without events. The transition now adds China's growth, South Korea's and Taiwan's democracy, Central Europe's recovery, Musharraf's coup, Argentina's default, Algeria's war, the fall of
  Milošević and Rwanda's rebuilding. The fact-check of batch A should read these comments too.
- **New countries:** Georgia, Libya, Syria, Sudan. Tunisia is left out, because no event is decided there. Georgia is a Soviet republic where the Union survives.
- **Map:** Serbia and Montenegro (2003), Montenegro (2006), Kosovo (2008) and East Timor (2002) by date and flag. South Sudan is drawn as "Other" from August 2011; if an event decides it, it needs a flag. Kosovo's independence needs one from
  event 16: until then the unit is drawn as part of Serbia.

### Task 2: Batch A (2002–2004) with W1–W3, U8, Q2, I2, K2
- [x] Research and draft; `content:check`; two independent fact-check agents; fixes; re-check; simulate 200 games at 70% and 45%.
- [x] Release as 0.18.0 once the owner asks for it.

**Batch A as built:** 9 anchors and echoes (events 1–9; the vote in the Commons and Iraq's army follow only from the invasion) and 10 variants: `surplus_2002` (W1 and W3 in one), `hunters_2002` (September 11 without a war in Afghanistan),
`iraq_ageing_2003` (W2 and Q2), `union_oil_2004` (U8), `one_india_2002` (I2), four Koreas (K2: `korea_no_deal_2003`, `one_korea_2003`, `korea_free_choice_2003`, `korea_fence_2003`) and `kiev_and_the_union_2004`.

- In 300 simulated games every world has at least 6 events in these three years (history 9). Only a world in which Kashmir went to Pakistan in 1947 has none about India in 2002.
- Tension rises from 62 to 70 along history, and by about 4 points in diverged games.
- **Batches B and C must read these choices.** `content:check` lists each as changing nothing later. Among them: the prisoners (20), `iraq_army_*`, `iraq_early_handover`, `iraq_inspected_2003`, `saddam_exile_2003` and `kurdish_state_built` (15, 27),
  `britain_*` (24), `korea_*` (14), `libya_*` (24), `darfur_*`, `orange_revolution`, `maidan_cleared_2004` and `ukraine_federation_2004` (17, 18), `union_oil_*` (U9, N2), `america_*_2002` (19, W4), `kashmir_*` (a later crisis).

### Task 3: Batch B (2005–2008) with M2, Y2, N2, U9
- [x] The same, 0.19.0.

**Batch B as built:** 8 anchors (events 10 and 12–18) and 10 variants: `holy_land_2005` (M2), `korea_afterwards_2006`, `old_kingdom_2006` and `old_kingdom_north_2006` (other Koreas), `iraq_without_war_2007`, `balkans_2008` (Y2),
`shield_and_union_2007` (N2), `western_door_2008`, `georgia_knocks_2008` and `caucasus_union_2008` (U9).

- **Event 11, France's vote on Europe, is left out:** no official source is reachable and little follows from it.
- In 240 simulated games every world has at least 6 events in these four years (history 8). Two gaps are deliberate: no war in Lebanon in 2006 without Israel, the war of 1982 or the Islamic Republic; no NATO question where there is no NATO, or where the Union still holds Poland.
- Tension along history goes from 70 to 76. Diverged games end with a median of about 60, one in ten above 90: batch C needs events that ease it.
- **Batch C must read these choices** (`content:check` lists them): `georgia_*` and `nato_*_2008`, `iraq_surge_2007`, `iraq_leaving_2007`, `iraq_three_regions` and the Iraq without a war (27), `kosovo_*` and `belgrade_*`, `gaza_*`, `holy_land_*` and `lebanon_*` (24, 25), `korea_*` of 2006, `shield_*`, `aceh_*`.
- `content:check` explores the phases on several threads now (`explore-all.ts`): about 40 seconds instead of 65 on four cores, with the same findings.

### Task 4: Batch C (2008–2011) with E1 and W4
- [x] The same, and the new epilogue, 0.20.0 (the release waits for the owner's word).

**Batch C as built:** 11 anchors (events 19–27, the arms treaty of 2010 and South Sudan from the reserve), 6 variants (`kandahar_2009`, `union_summit_2010`, `own_money_2010` (E1), `iraq_spring_2011`, `union_square_2011`, `last_evening_2011` (W4)) and
one systemic event (`false_alarm_2009`, at a tension of 80 or more). The second systemic event, an attack nobody claims, is left out: it would have raised tension where there is too much already.

- In 240 simulated games every world has 10 to 12 events in these years (history 11). In 360 games every event and every epilogue text of the phase came up, and all but two rare notes.
- The epilogue has 20 subjects and takes up the choices of 2002–2011 that no later event reads. A diverged game shows 2 to 12 of them, history none.
- Tension at the end: 80 or more in about a quarter of diverged games instead of four in ten; the median is about 70.
- `content:check` plays each situation once: worlds that agree in everything the events to come can ask about are not played again. 23 seconds instead of more than 90, with the same findings.

### Task 5: Consequences and final review
- [x] Every alternative of 2002–2010 is read later or in the epilogue, or is a variant's own end. Measured over 360 random games (see batch C).
- [x] Two games played from 1945 by the simulator and read from 2002 on: one without September 11 and with a surviving Union, one without Israel.
- [x] Browser tests, README, follow-ups, `docs/research/phase8-fact-check.md`.

## Risks

- **Nearness.** Archives for these years are mostly closed, and many of the people are alive. Say so in `historiansDebate`, and prefer the public record to memoirs.
- **Three storylines** make this the most branched phase. Batch A carries all three, so that no world waits for a repair.
- **Length.** A full game passes 200 decisions. The plan after this one should look at that together with fun and interaction.
