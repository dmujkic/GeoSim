# Plan 15: Play as the Soviet Union

**Asked for by the owner on 2026-12-25:** "more playable countries, start with the Soviet Union". Continues plan 13; its rules for choosing a country, for how the others decide and for answers stay as they are.

**Status:** 0.37.0 released; 0.38.0 released; 0.39.0 built on 2026-12-25, its pull request needs the owner's word. Baseline: `main` at content 0.36.0, 414 events.

## Where the game stands (measured on 0.36.0)

A playable country needs at least five decisions of history in every phase (`content:check`). Moscow has:

| Phase | 1945–49 | 1950–55 | 1956–62 | 1963–72 | 1973–79 | 1980–91 | 1992–2001 | 2002–11 |
|---|---|---|---|---|---|---|---|---|
| Decisions along history | 1 | 3 | 6 | 2 | 1 | 9 | 5 | 0 |
| Further ones in changed worlds | 0 | 1 | 5 | 3 | 1 | 10 | 10 | 4 |
| Missing at least | 4 | 2 | – | 3 | 4 | – | – | 5 |

So 18 new events of history are the least; 23 are planned, so that no phase stands exactly on the limit. Plan 13 had estimated 27.

**A gap that the numbers do not show:** in the early Cold War Washington answers Moscow's moves (the blockade of Berlin, the war in Korea, the troops in Iran), but nobody in the game decides on these moves. They simply happen.

## How

### 1. Moscow's half of the story
Where an American event answers a Soviet move, the move becomes a decision of its own that comes **before** it. If Moscow decides otherwise, the American event does not come, and another one takes its place. This makes the game richer for everybody, also for those who decide for all countries or for the United States: along history nothing changes for them, except that they can now ask why.

### 2. The new events

The list is a proposal; each event gets sources, at least three ways, consequences later on and two independent readers.

| Year | Moscow decides about | Comes before |
|---|---|---|
| 1945 | the bomb: how much a destroyed country pays for it | the Soviet bomb (1949) |
| 1946 | the troops in Iran | the crisis over Iran (1946) |
| 1947 | Poland's promised election | Prague (1948) |
| 1948 | Tito, who does not obey | the break with Tito (1948) |
| 1948 | the roads to West Berlin | the blockade (1948) |
| 1950 | Kim Il Sung's request to attack the South | the war in Korea (1950) |
| 1953 | the arrested Jewish doctors | Stalin's succession (1953) |
| 1955 | Austria: leave, and on what terms | the Warsaw Pact (1955) |
| 1964 | Khrushchev: may a leader be voted out? | the Prague Spring (1968) |
| 1965 | Kosygin's reform of the economy | the Prague Spring (1968) |
| 1967 | Egypt, beaten: arm it again? | October 1973 |
| 1971 | those who want to leave: emigration | Helsinki (1975) |
| 1973 | troops to the Suez Canal | the oil embargo (1973) |
| 1974 | Alexander Solzhenitsyn | Helsinki (1975) |
| 1975 | Angola and the Cubans | Angola's civil war (1975) |
| 1976 | the new SS-20 missiles | the missile vote (1983) |
| 1977 | Somalia or Ethiopia | the Ogaden war (1977–78) |
| 2003 | Mikhail Khodorkovsky and the oil | |
| 2004 | after the school in Beslan | |
| 2006 | gas for Ukraine | Bucharest (2008) |
| 2008 | the tanks at the tunnel: Georgia | the war in Georgia (2008) |
| 2011 | Libya in the Security Council | the road to Benghazi (2011) |
| 2011 | who is to be president in 2012 | |

The six events from 2003 on need the end of the Soviet Union; for worlds in which it survives there are already four, and at least one more is needed there.

### 3. What the player reads
- Choice at the start: "Soviet Union", with the line that the country becomes Russia if the Union ends. The save and the report keep the country.
- Every text that is shown to all players is read once from Moscow's side: phase introductions, report, "Meanwhile in the world", answers, living events. Where a text silently speaks for Washington, it is reworded.
- Events of changed worlds that need a Soviet decision are counted too: a simulated player who decides at random must also have at least four decisions in every phase, on average six.

### 4. Fairness
- Moscow is measured like Washington: reasons, fears and interests are told as the people there saw them, and the victims are named in the same words. No option is the good one, and none is there only to be refused.
- Crimes are not softened because the player's own side commits them, and no reward stands for them.
- The rule for the other countries now decides for **the United States** for the first time. Before the release it is measured over several hundred games: along history Washington must do what it did, and in changed worlds it must neither always give way nor always threaten.

## Releases

| Version | Content |
|---|---|
| **0.37.0** | Twelve events 1945–1971. For everyone at once: Moscow's moves can be decided and can fail to come |
| **0.38.0** | Eleven events 1973–2011, the choice "Soviet Union" at the start, Washington decided by the game, texts read from Moscow's side |

The country can be chosen only with 0.38.0, because a game runs through all phases and must not have empty ones. Each release: sources, two independent readers with a second reading, all tests, saves of the last release, and the owner's word before the pull request.

**0.37.0 as built**

- **Twelve decisions for Moscow** (1946–1971) and **six events for changed worlds.** Along history Moscow now decides 6, 6, 6 and 6 times in the first four phases (before: 1, 3, 6, 2).
- **Washington's answers need Moscow's move:** Iran, Tito, the blockade, the first Soviet bomb and the war in Korea do not come if Moscow decides otherwise, and another event takes their place. A test in `real-content.test.ts` holds this.
- **Khrushchev's fall was an automatism** (15 months after any decision of 1963). It is a decision now.
- **Not emptier** (60 random games each, 0.36.0 and 0.37.0): 25 → 30 events in 1945–49, 19 → 20, 27 → 27 and 22 → 25 in the following phases. Moscow decides 6, 4, 5 and 4 of them.
- **The archive** of the Wilson Center has moved to the University of Maryland (`digitalarchive.umd.edu`) and refuses automated access. The owner allowed both addresses. Four events cite it on the strength of its summaries as a search engine shows them, and say so.
- **For 0.38.0:** the events of 1979 and 1989 in a divided Austria have a note, and no variant of their own yet.

**0.38.0 as built**

- **The Soviet Union can be chosen at the start.** A line says that the player goes on as Russia if the Union ends.
- **Thirteen decisions for Moscow** instead of eleven, and three events for changed worlds. The two more, the Aral Sea (1960) and cars for private people (1966), are there because Moscow had only two decisions left in rare worlds between 1956 and 1972.
- **Answers that need Moscow's move:** the alert of October 1973, the war for the Ogaden, the missile vote of 1983, the talks of 1987 and the war in Georgia.
- **Washington decided by the game** (240 random games as Moscow): along history the others do what they did, 204 decisions of 204. In changed worlds Washington departs from history in a little under half of its decisions, takes the hardest option about as often as by lot (slightly less) and the mildest slightly more often.
- **Own decisions for a random Moscow player:** on average 6, 4.8, 6.2, 6.3, 4.6, 7.5, 6 and 4.8 per phase. The plan asked for at least four in every phase and six on average. The averages hold for the four, and the mean of all phases is just under six; but single games go down to two in 1973–79 and to three in four other phases. More events for changed worlds would help there.
- **Not in the encyclopedia:** Khodorkovsky and Medvedev. Entries can be read before the decision and would give it away.

**0.39.0 as built** (asked for by the owner on 2026-12-25: "continue 0.39.0 for moscow")

- **Why:** in changed worlds many of Moscow's decisions never come. In random games the treaty for Austria came in 24 per cent, the surrounded army of 1973 in 29, Beslan in 3 and the presidency of 2012 in 6, and nothing took their place.
- **Fifteen events:** five decisions of history (the first satellite, the Moon, the second railway through Siberia, the rouble in 1998, the airport of Pristina) and ten for changed worlds, nine of them for Moscow and one for a Washington that is first in orbit.
- **Own decisions for a random Moscow player** (240 games): at least four in every phase of every game (before: two or three in the thinnest). Averages per phase: 6, 5.5, 7.4, 7.7, 7.2, 7.3, 6.9 and 5.4 (before: 6, 4.8, 6.2, 6.3, 4.6, 7.5, 6 and 4.8).
- **Washington's answer to Sputnik** comes only if Moscow launched it.
- **Pristina is rare in changed worlds** (about one random game in a hundred), because it needs Yeltsin, the war over Kosovo and Russian soldiers in Bosnia. On history's path it always comes.

After that, as the owner decides: the United Kingdom, China or India; aims for a country (plan 13, section 3).

## Risks

- **Moscow's decisions close many American ones.** Without a blockade there is no airlift, and without Korea no war. Each such gap needs an event for the changed world, or the early years become empty. The simulated games count the events per phase before and after.
- **Existing games.** Saves of 0.36.0 must load; a new event inside a phase that has already been played must not break them.
- **Sources.** Much of it became known only after 1991. The American series of documents, the National Security Archive and Wikipedia can be opened; the Wilson Center's Digital Archive, the best collection of translated Soviet papers, is closed to this environment unless the owner allows `digitalarchive.wilsoncenter.org`.
- **The present.** The events from 2003 on touch on living people and a war that goes on today. Only what the sources carry is told, and what is disputed is called disputed.
