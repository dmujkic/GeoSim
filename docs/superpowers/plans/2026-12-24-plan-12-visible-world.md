# Plan 12: A world you can see, more to choose, the last big worlds

**Asked for by the owner on 2026-12-24:** of the five proposals after plan 11, first the visible world, then more options in the older events, then the remaining gaps of "Living history". Roles for the player come later (plan 13); shorter games are not wanted by the owner.

**Status:** approved by the owner on 2026-12-24. released in 0.26.0 to 0.31.0. Baseline: `main` at content 0.25.0, 362 events.

## Where the game stands (measured on 0.25.0)

- **The map** colours countries by bloc and marks the crisis and the ones to come. It does not show what a decision changed: no wars, no countries in trouble, no before and after. 183 options change a country's government or side, 37 start a war and 56 end one.
- **The family tree** stands only in the report at the end of a phase.
- **123 events have two options**, 80 of them events of history. By phase (history's / the game's own): 1945–49 3/6, 1950–55 3/5, 1956–62 8/9, 1963–72 17/5, 1973–79 19/5, 1980–91 29/9, 1992–2001 1/4. Five events have only one.
- **Four worlds have no story of their own.** How often they come up, with random choices and with 70 per cent of history's:

| World | Random | 70% history |
|---|---|---|
| No Israel | 64% | 28% |
| No NATO | 44% | 20% |
| Korea united by the South | 3% | 8% |
| The atom under international control | never: no choice leads there | never |

- With random choices 44 to 57 per cent of history's events of 1956–1991 still happen (aim: a third).

## How

### 1. The visible world
- **After a decision** the map shows what changed: countries that change sides fade from one colour to the other, a changed government or a new war gets a mark, and the view moves there. A line in words says the same, for everyone who does not see the map or the colours.
- **Wars and countries in trouble** are drawn on the map all the time: a sign for a war, another for a country close to collapse. Few signs, each in the legend.
- **The family tree grows during the game:** a button in the top bar opens the tree so far.
- Animations respect the system's setting for reduced motion. Everything stays usable by keyboard and at phone size.

### 2. A third option
- Each new option is one that was really discussed, with a source, or is honestly marked "What if". Where history offered only two ways, two stay: a false third is worse than none.
- Each has its own outcome, costs, and at least one consequence later. No dead ends (`content:check` reports them).
- Aim: at least 100 of the 123 events.

### 3. The last big worlds
- **No NATO:** who defends Western Europe, a German army without an alliance, the bomb in European hands, 1989 without two blocs.
- **No Israel, or another map of Palestine:** the most sensitive line in the game. Both peoples' losses are named, no people's existence is a mistake to be corrected, and neither side is the winner of a puzzle. It gets a third checker who looks only at fairness.
- **The atom under international control:** needs a new way in, in 1946; no choice leads there today. Then inspectors, a cheat, and a world with reactors and without an arms race.
- **Korea united by the South:** rare, so only two events for the years without any (1955–1991).
- **Causes:** each of these releases also gives causes to history's events of 1956–1991 that have none.

## Order

| Release | Content |
|---|---|
| **0.26.0** | The visible world |
| **0.27.0** | A third option, 1945–1972 |
| **0.28.0** | A third option, 1973–2001 |
| **0.28.1** | Fair outcomes, for every kind of decision and every side (added at the owner's word) |
| **0.29.0** | No NATO; Korea united by the South; more causes |
| **0.30.0** | A Palestine in which no state was proclaimed in 1948 |
| **0.31.0** | The atom under international control (split off: some 68 events are about bombs or missiles, and about half of them would go differently or not come at all) |

**0.26.0 as built**

- **`worldChanges`** (`projects/engine/src/changes.ts`) compares two worlds and says in sentences what a map can show: wars that begin and end, sides, governments, independence, new names, the bomb, countries close to falling apart (stability 10 or less). The result of a decision lists them, and the next event opens with what has happened **meanwhile**.
- **The map** outlines the countries that have just changed, fades from the old side to the new one, comes closer to the place after a decision and goes back afterwards. Who has moved the map by hand keeps it where it is. No movement where the system asks for reduced motion.
- **Signs** for wars and for countries close to falling apart, in the legend and in the map's description for screen readers.
- **`content/wars.yaml`** gives every war a name and a place. The validator requires it.
- **The family tree** is in the menu at any time.
- **Found on the way:** since 0.21.0 one kind of living event had put countries on a side that does not exist ("West" with a capital letter): no colour on the map, and no condition counted them as Western. Corrected, with a test and a check in every simulated game.
- **History's numbers:** Hungary from 1963 and Indonesia from 1973 no longer count as close to falling apart.

**0.27.0 as built**

- **55 of the 56 events of 1946–1972 with two options have a third.** The one left is China's decision on the war in Korea (`china_enters_korea`): no honest third way was found.
- **Nine of them are `real`:** cited sources show that they were proposed or debated, for example naming Israel's borders in 1948 (voted down five to four), fewer soldiers on Jinmen (Chiang agreed in principle in 1958), dividing Algeria (1961) and asking Moscow to help stop China's bomb (1964). The others say why they are speculative.
- **Each leaves a trace:** a new flag and a sentence in a later event. A few also lead into storylines that existed before.
- **Checks:** two independent readers and a second reading; see `docs/research/living-events-fact-check.md`.
- **`content:check` merges worlds that play out alike.** With the new options it took 85 seconds; it takes 45 now. Two worlds that differ only in what a note asks about are played once, and the notes of both are counted. An end of a phase goes on for all ends that no later event or transition can tell from it. The errors and dead ends found are the same; three notes that are reached are now reported as never applying.
- **History's part** of the events in games with random choices falls a little further (84/57/56/48/48/51/38/39 percent in the eight phases).

**0.28.0 as built**

- **67 events of 1973–1998 that had two options have a third.** With 0.27.0 that makes 122 events. Every event with a real choice now offers at least three ways, except China's decision on Korea in 1950.
- **Four events keep a single option** (`guatemala_generals_stay`, `korea_olympics_martial_law`, `chile_pinochet_stays`, `pakistan_aid_cut_1990`). They only tell what an earlier decision has led to.
- **`real` is used only where a cited page shows it.** Several options lost the mark in the checks and say in their note what really happened.
- **An option that was history in other words** was replaced: the East German Politburo did decide on visas and opening hours. The third way is now the single crossing near Schirnding that it had planned first.
- **Checks:** two independent readers and a second reading; see `docs/research/living-events-fact-check.md`.

**0.28.1 as built**

- **Why:** the owner wants no bias toward any outcome. A count showed that options with force came off badly almost everywhere, partly because of a rule of the author's own.
- **About 90 options changed:** some 30 forceful ones may now succeed where that is believable. An independent reader then went through every outcome of the game and found more: American threats always worked and Soviet ones never did; the dead were missing in history's own options (Chile 1973, the Great Leap, Kosovo, Moscow 1993); talks about nuclear alerts never failed; state spending was told warmly and tax cuts with a sneer; the narrator preached.
- **What stays:** wars still cost the world more than other choices do, and long wars that many later events build on stay long.
- **`content/GUIDELINES.md` has a section "No tilt"** for everything that is written from now on.
- **History's numbers** moved a little (Indonesia after 1965, China after 1989), and the starts of phases 5 to 8 with them.
- **Old saves:** a living event about a country and its great power is now rebuilt as of the time when it had one. Before, about one save in a hundred could not be loaded after the numbers moved.

**0.29.0 as built**

- **A world without a Western alliance** has six events: whose bomb (1957), the watch on the Rhine (1966), rockets on lorries (1977), nobody to be afraid of (1983), a club that does not exist (1997), four letters from Tbilisi (2008). In games with random choices 40 percent reach it, with 70 percent history 6 percent.
- **A Korea united by the South** has three more: whose rice (1957), money from Tokyo (1965), neighbours in the fog (1973). `china_enters_korea` has its third option, a strip without American soldiers, so this world is reached more often (14 percent of games with 45 percent history).
- **Two events of history got causes:** the treaty of 1968 (another one if three European states share a bomb) and Angola in 1975 (a vote if the United Nations set the dates). For the other 22 of 1956 to 1991 without a cause no earlier decision was found that could believably prevent them.
- **France has no bomb** in a world in which it took two promises instead.
- **`content:check` takes 24 seconds instead of 54.** Ends of a phase go on as one when their values lie about equally far from everything that later events ask about. On the content of 0.28.1 it reports exactly the same as before, and it still finds old mistakes that were put back on purpose.

**0.30.0 as built**

- **Four events between 1950 and 1987** for a world in which Israel was not proclaimed: who may land (1950), a house for two peoples (1959), the river is not enough (1974), born under a blue flag (1987). The events of 1993 to 2005 remember them, and the end of phase 7 tells what became of the choice of 1993.
- **Three readers instead of two,** one of them only for fairness. The first draft was rewritten after their reports, and all three read it again.
- **The country is called Palestine until Israel is proclaimed,** from 1945 on. Without Israel it counts all its people, Arabs and Jews.
- **Known limit:** the map data knows only real borders. In a world without the war of 1967 the map still shows Israel (or Palestine) with the Sinai from 1967 to 1979. (Solved in 0.31.0.)

**0.31.0 as built**

- **The way there:** offer the plan of 1946 without Baruch's punishments, accept Moscow's answer in 1947 (`atom_counteroffer_1947`), and do not end the treaty when a secret reactor is found in 1949 (`first_inspection_1949`). From then on nobody has nuclear weapons (`atom_under_control`).
- **Twelve events of that world:** besides those two, a fire in Cumberland (1957), forty thousand Soviet soldiers in Cuba (1962), four million soldiers (1963), a crater in Rajasthan (1974), the largest manoeuvre (1983), a house in the wind (1986) or fourteen years in Vienna (1987, where Gorbachev came late or never), the inspectors are asked to leave (1994), the letter from Pyongyang (2003) and who watches the watchers (2010).
- **Some 35 older events do not come there;** in others single options are closed or sentences changed. That the Soviet Union has the bomb is now a fact that the validator knows (`soviet_bomb`), so it finds every text that takes it for granted.
- **The risk of nuclear war cannot rise there through events that know nothing of that world** (`mutes` of a flag, `asHere` in the scheduler). In 60 simulated games it ended at 3 of 100 on average, and at 15 at most.
- **It is not simply a better world:** larger armies, more ways into a war, and an authority that nobody elected.
- **The map follows the player's world in 1967 and 1979.** Without the war the borders of June 1967 stay; without the peace between Egypt and Israel the Sinai stays occupied. Gaza and the West Bank stay areas of their own without the war. **Known limit:** without Israel the map still draws the armistice lines of 1949, because it knows no others.

Each release goes through the steps of plan 11: sources, draft, two independent fact-checks with a re-check, simulated games, all tests, saves of the last release, and the owner's word before a pull request.

## Risks

- **Too much on the map.** Hence few signs, and a look at real screenshots on a phone before the release.
- **Third options that nobody would choose.** Each is measured against the others: none may be better or worse in everything.
- **Longer games.** Third options add reading. The owner does not want shorter games, so events themselves stay short.
- **Old saves** are believed, as since 0.22.0.
