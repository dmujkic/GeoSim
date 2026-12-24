# Plan 11: Living history

**Asked for by the owner on 2026-12-23:** "The game needs to be reactive to everything that happens, ideally much of the history should be able to get completely rewritten. You would have to come up with realistic outcomes that create new circumstances for new events."

**Status:** approved by the owner on 2026-12-23. all five releases, 0.21.0 to 0.25.0, are merged. What is left of it goes on in plan 12. Baseline: `main` at content 0.20.0, 331 events.

## Where the game stands (measured on 0.20.0)

70 simulated games per row. "Random" picks any open option every time.

| Of history's own events, how many still happen | 1945–49 | 1950–55 | 1956–62 | 1963–72 | 1973–79 | 1980–91 | 1992–2001 | 2002–11 |
|---|---|---|---|---|---|---|---|---|
| Decisions follow history with 70% | 95% | 81% | 86% | 84% | 84% | 86% | 76% | 70% |
| 45% | 93% | 74% | 77% | 71% | 78% | 77% | 59% | 53% |
| Random | 86% | 56% | 64% | 59% | 67% | 64% | 40% | 40% |

- **82 of history's 208 events happened in every random game**, among them the invasion of Afghanistan, the Falklands, Yugoslavia's wars and Lehman. 72 have no condition at all.
- Of 862 choices, 305 change what happens later, 368 change a sentence, 55 a closing text, 134 nothing (nearly all of these are history's own).
- Only ten numbers are ever asked about. Eight to ten values of stability or economy stand at 5 or less at the end of a late phase, and nothing follows from most of them.

## Aim

A big change removes what depended on it and creates something new. Measured in the same way:

1. In random games at most **35%** of history's events still happen from 1963 on (now 40–67%), and at most 60% at 45%.
2. No more than **20** of history's 208 events happen in every random game, and each of them for a stated reason (Chernobyl's reactor does not ask who governs Bonn).
3. A country at the edge (stability or economy at 10 or less, for a year) always gets an event or an ending of its own.
4. Playing history stays exactly history.
5. Everything stays explainable: each new event says what in *your* world caused it, and names the real cases it is modelled on.

## How

### 1. Reactive events ("templates")
One hand-written event that can happen to any country, or any two, that fit its conditions: `{country}` and `{neighbour}` are filled in by the engine. First set: a coup, a revolution, a state bankruptcy, a change of sides, a border war, a new nuclear power, a secession, a superpower's client asking for help, a disarmament conference, an arms race that somebody cannot pay for.

- **Realistic:** each is drawn from two or three real cases with sources. "What really happened" tells those cases, so a new event still teaches history.
- **Not repetitive:** each has several texts by kind of country (ally, neutral, colony, one-party state), a limit per phase and a pause per country.
- **Consequences:** a coup changes the government, a change of sides changes the alliance on the map, a border war is a war. Later events ask about these facts, not about who caused them.
- The engine stays deterministic: no dice. The same choices give the same world.

### 2. A world that moves by itself
Small yearly rules, few and visible: an economy in ruins lowers stability; a stable, growing country recovers; tension fades when nothing feeds it. This also ends the high tension that builds up from the 1950s on.

### 3. Events need their causes
All 208 events of history get the causes that historians name as conditions. No communist government in Kabul, no Soviet invasion; no junta in Argentina, no Falklands war. Where a cause is missing, something else happens in its place: a template, or an event of its own.

### 4. New storylines
For the largest forks, chains of five to eight events in which each decision leads to the next, to the end of the game if need be. Candidates, by how often they occur and how much follows from them:

| Fork | What the line is about |
|---|---|
| The atom under international control (1946) | who inspects, who cheats, a world without an arms race |
| No NATO | a Europe that defends itself, or does not |
| Germany united and neutral | the richest country between two blocs |
| China without the People's Republic, or in two halves | the other great power of Asia |
| Korea united, north or south | the frontier on the Yalu |
| India never partitioned | the largest state on earth as a third force |
| No Israel, or another map of Palestine | what the region quarrels about instead |
| The Union survives | reform, war or slow decay to 2011 |

### 5. Let the player feel it
- **"Because of you":** every event that history did not have names the decision that led to it, with its year.
- **After a decision:** a line when it has made an event of history impossible ("The Berlin Wall will not be built").
- **A family tree of your world** in the report: which decision led to which.

## Order

| Release | Content | Why in this order |
|---|---|---|
| **0.21.0** | The engine for templates, yearly rules, "because of you"; the first six templates; the ten dead ends | the player notices it at once, in every phase |
| **0.22.0** | Causes for history's events, 1945–1979; four more templates | history can now fall away without leaving holes |
| **0.23.0** | The same for 1980–2011; the lines "The Union survives" and "Germany united and neutral" | the forks that most games meet |
| **0.24.0** | The other storylines, two or three at a time | each can be released on its own |
| **0.25.0** | The family tree, a full reading, balance | |

**0.21.0 as built**

- **Seven templates** (`content/templates/world.yaml`): a coup, a full square, an empty treasury, an envoy who wants the country to change sides, a secret bomb, two warships, a country that can mediate. The last is hopeful on purpose.
- **History stays exact by construction.** Triggers and yearly rules compare the world with real history at the same date (`historyAt` in `living.ts`) and look only at the difference. A test plays history through all phases and meets no living event.
- **At most two per phase**, 15 months apart, a template three times per game and once per country; never where history has an event of its own at that time. A game has 5 to 13 of them.
- **"Because of you"** names the decision that moved the value most compared with history's choice; recent decisions weigh more. An event without such a decision does not happen.
- **Yearly rules:** fear above history's fades, a ruined economy unsettles a country, quiet ones recover. Tension ends at a median of about 65 in diverged games (it was 75).
- **Saves** remember the rules they were begun under (`WORLD_RULES`). 480 saves of 0.20.0 were replayed, and all load; they are played on without the living world until their phase ends.
- **The ten dead ends** are gone. The living events are read by the treaty on non-proliferation, Helsinki, the arms treaty of 2010 and the closing report.
- **For 0.22.0:** history's events still happen as often as before. The templates change governments and sides, so causes written as conditions will find them.

**0.22.0 as built**

- **Eight events of 1960–1979 need their causes**, and nine others stand in their place: `old_friends_1960`, `cuba_between_1961`, `china_steady_1966`, `closed_door_1971`, `chile_vote_1973`, `kabul_holds_1978`, `tehran_votes_1978`, `river_without_war_1980`, `road_through_kabul_1984`.
- **What one decision does, with history followed otherwise:** backing Daoud in 1973 removes 15 later events (the Soviet invasion, the Taliban, September 11, the war in Iraq); supporting Mosaddegh 13; keeping silent about Stalin 8.
- **Four more templates:** an old map, a province that wants to vote, a bill for missiles that cannot be paid, quiet years.
- **Where history falls silent, the world speaks more often:** two living events per phase, and one more for every three of history's events that have not come up, up to six.
- **Saves are believed.** A save made with other content is followed as it stands: what the player decided has happened. In tests every save of 0.20.0 and 0.21.0 loads, can be played on, and loads again the same. This holds for later releases too.
- **Not reached yet:** with random choices about half of history's events from 1963 to 1991 still happen (aim: a third), and 74 always do. 0.23.0 goes on with 1980–2011.

**0.23.0 as built**

- **Germany united and neutral** now runs from 1952 to 2011: `neutral_germany_1965` (the time limit for the murders of the Nazi years), `neutral_germany_1981` (gas and rockets), `neutral_germany_1995` (blue helmets), `neutral_germany_2005` (a pipe under the Baltic), beside the four that were there.
- **The Union survives** has two more: `union_august_1998` and `union_network_2009`.
- **Three more events need their causes:** `beijing_spring_1989`, `letter_from_ljubljana_1991` and `island_1992` stand in for them.
- **The closing report** has Berlin, Robben Island and a village behind Kazan.
- **A renamed country can have its own capital** (`countryCapital`).
- **Not reached:** the share of history's events with random choices is almost unchanged, 51 to 58 per cent for 1956–1991 and 35 to 39 from 1992 on (aim: a third); 71 always happen (74 before). These worlds are richer, not freer. More events of 1956–1991 need causes; proposed as part of 0.24.0.

**0.24.0 as built**

- **An undivided India** had no event of its own between 1948 and 1996; now `one_india_1959` (languages), `one_india_1971` (Bengal) and `one_india_1984` (a prime minister from Lahore).
- **A Korea united by the North** had none before 1994; now `one_korea_1958`, `one_korea_1972` and `one_korea_1988`.
- **Five more events need their causes:** Lebanon 1958 (the Suez crisis), the U-2 incident, the test ban of 1963 (the Cuban missile crisis), the Final Act of Helsinki (the treaties with Moscow and Warsaw) and SALT II (SALT I). `beirut_1958`, `paris_summit_1960`, `milk_teeth_1963`, `promise_runs_out_1963`, `helsinki_table_1975` and `counting_missiles_1979` stand in for them.
- **An old mistake:** an undivided India was never made independent. It stayed a colony to 2011, with a Pakistan beside it. It is now a loose federation from June 1948 (`india_united`). A united Korea now has the people of both halves.
- **Measured, random choices:** 45 to 56 per cent of history's events of 1956–1991 happen (51 to 58 before), 36 to 39 from 1992 on; 66 always happen (71 before). The aim of a third is not reached for the earlier phases.
- **Left of the candidates:** the atom under international control, no NATO, no Israel, Korea united by the South.

**0.25.0 as built**

- **The family tree** (`projects/engine/src/family.ts`, `family-tree.ts` in the app). After each decision the engine plays on as history would, once from the player's choice and once from history's, and compares the events that come. What only the first road has was opened by the decision, what only the second has was closed by it. It takes about 15 ms per decision and is drawn in slices. Following history gives an empty tree. Systemic events are left out: they hang on many small values.
- **After a decision** the result names the events of history that will not come now, as things stand.
- **Options in a mixed order** (`shownOptions`). History's choice was the first option in all 208 events of history. The content still writes it first; the player no longer sees that.
- **The historians' debate is shown after the decision.** Before it, it often told what history chose. Eighteen titles and several labels did the same and were changed.
- **Balance:** tension in history rose to 76 by 2011, more than in 1962; the wars after 1998 now weigh less on it (59 at the end). Random games end near history up to 1991 and more peacefully after it (peace 15 to 19 points higher in 2011), mostly because they have fewer wars and fewer nuclear powers. Not evened out by invention.
- **A full reading** by two independent readers, half of the game each: 75 findings, nearly all worked in. One new event, `wall_and_free_prague_1989`.

Each release goes through the same steps as before: sources, draft, two independent fact-checks, re-check, simulation of 200 and more games, tests, and the owner's word.

## Rules for invented history

- **Every step must follow from something in the world**, and from how states really behaved in like cases. The note under an option names the case or says "speculative".
- **No invented crimes by real, living people.** Real people act only where they really were in office or plausibly could be, and only in ways that fit their public record. Otherwise the text speaks of "the president" or "the new government".
- **No atrocity as a reward**, no invented numbers of dead given as fact.
- **The real history stays visible** beside every event: that is what the game is for.

## Risks

- **Generic events can feel generic.** Hence several texts, limits, and a trial of the first six with the owner before more are written.
- **Too many worlds to check.** `content:check` must play templates too. It takes 23 seconds now and should stay under a minute.
- **Holes.** If causes fall away faster than new events arrive, late phases get empty. Every release measures that no world has fewer events than now.
- **Old saves** hold a list of choices. A game begun before a release may not fit the new events; to be settled in the first release (keep playing the old content, or say so clearly).
