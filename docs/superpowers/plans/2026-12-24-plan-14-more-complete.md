# Plan 14: A more complete game

**Asked for by the owner on 2026-12-24:** explore how the game could become more complete, give events more context, and let the family tree tell in a historical summary what did not happen, instead of a list of events.

**Status:** 0.33.0 to 0.35.0 are released. 0.36.0 approved by the owner on 2026-12-25 (building it; the pull request needs a word of its own).

## What was found (measured on 0.32.0)

**Family tree.** Under a decision stands a list such as "The Suez Canal (1956); The Straits of Tiran (1967); War in October (1973); …", up to thirteen titles without a word about what they were. The existing texts cannot simply be put in their place: `whatHappened` begins in the middle of things ("Bảo Đại signed the Élysée Accords on 8 March 1949").

**Context.**
- Every event of history says why it came up, what really happened and what historians debate. 14 of 208 have no background.
- Of the events that history never had, 144 of 181 have no background and 101 no link into the encyclopedia.
- An event says nothing about what came before it. Whoever starts in 1973 does not learn how things got there.
- What came of a decision in the long run is told only at the end of a phase, and only for the player's world.
- People who appear in several events are missing from the encyclopedia, among them Andropov, Churchill, Macmillan, Gromyko, Havel, Annan, Tuđman, Izetbegović, Rabin's successor Peres and Mullah Omar.

**Topics without an event of their own:**

| Period | Missing |
|---|---|
| 1945–49 | the founding of the UN, the Nuremberg and Tokyo trials, the Universal Declaration of Human Rights |
| 1950–62 | the hydrogen bomb, the Treaties of Rome, Tibet 1959, Sharpeville |
| 1963–72 | Rhodesia, Brazil 1964, the Greek colonels, the civil rights movement, the Moon landing, the end of the gold standard in 1971 |
| 1973–79 | the revolution in Portugal and the end of its empire, Spain after Franco, the Khmer Rouge, Soweto, the junta in Argentina |
| 1980–91 | the debt crisis, the famine in Ethiopia, Bhopal, the ozone layer, Panama, Namibia, AIDS |
| 1992–2011 | Maastricht and the euro, Algeria, Kyoto, the great Congo war, the enlargement of the EU, Iran's nuclear programme, Venezuela, Burma, Sri Lanka, Mumbai |

Latin America and Africa have few events, and almost none are about the economy, health or the environment.

## How

### 1. The family tree tells history
- Every event of history gets a short text (`inShort`, one or two sentences) that stands on its own: who did what, when, and what came of it. Sources are those of the event; no new claims without one.
- In the tree the texts of one branch read as one passage, in order of time. Long branches show the most important part first and open for the rest.
- The same passage appears after a decision, where only titles stand today.

Example, for a player who asked for a UN trusteeship in Palestine in 1947:

> **In history** the United Nations voted in November 1947 to divide Palestine. Israel was proclaimed on 14 May 1948, and war with the neighbouring Arab states followed. In 1956 Israel, Britain and France attacked Egypt over the Suez Canal. In 1967 Israel occupied the Sinai, Gaza, the West Bank, East Jerusalem and the Golan Heights. Egypt and Syria attacked in October 1973. In 1979 Egypt and Israel made peace. *Read on: from Beirut 1982 to Lebanon 2006.*
>
> **In your world** none of this came. Instead: Who may land? (1950) · A house for two peoples (1959) · …

### 2. More context for each event
- **"How it came to this":** up to three lines before the event. They come from the short texts of point 1, and where the player decided otherwise, from the player's own world. This helps most when starting in a later phase.
- **"What came of it later":** after the decision, one or two lines on how the matter went on in history.
- **People:** entries for about 40 people who appear often, and every person named in an event leads to their entry.
- **Backgrounds** for the 14 events of history without one, and for those of the others that are hard to follow without it.

### 3. The missing topics
- About 20 new events of history, chosen from the table above so that Latin America, Africa, the economy, health and the environment get more weight. Each with at least three options, links to later events, and the usual checks.

## Releases

| Version | Content |
|---|---|
| **0.33.0** | The family tree tells history (208 short texts, checked against the events' sources) |
| **0.34.0** | "How it came to this", "What came of it later", about 40 people, missing backgrounds |
| **0.35.0** | New events 1945–1979, about 10 |
| **0.36.0** | New events 1980–2011, about 10 |

**0.33.0 as built**

- **208 short texts** (`inShort`), one for each event of history, at most 300 characters. `content:check` demands one with its year for every event of history, and none for events that history never had.
- **The family tree** tells under each decision how it went on in history, a paragraph for each event: the first four, the rest to open. While the game goes on, what history had after the phase stays folded away. Below it stand the events that only the player's world had.
- **After a decision** "How it went on in history" can be opened instead of a list of titles.
- **Known limit:** some branches hold events that have little to do with each other (the Berlin Wall and the division of Czechoslovakia). They stand there because the decision did rule them out in this world.

**0.34.0 as built**

- **"How it came to this"** before an event and **"What came of it later in history"** after a decision use the same links (`before`), so they always agree. An event of history names up to three earlier ones that led to it; where more than three followed, `ledTo` picks the three that weigh most.
- **In the player's own world** (`cameBefore` in `projects/engine/src/context.ts`) the player's decision stands where it was another one than history's. If an earlier event did not come, what led to it takes its place. Events that history never had name the decisions that made them possible; 21 have links of their own.
- **Nothing is given away:** `toldBy` leaves out sentences of the short texts that name a year or month still to come.
- **54 encyclopedia entries** (53 people and the Khmer Rouge) and **backgrounds** for the 14 events of history that had none.
- **Not done:** backgrounds for events that history never had. "How it came to this" explains many of them; which ones still need more should show in playing.
- **Open:** the older 167 encyclopedia entries were not read again for the rule that crimes and victims are named alike for everyone.

**0.35.0 as built**

- **Eleven new events of history**, each with three ways and with consequences later on: the trials after Nuremberg (1946), the Universal Declaration of Human Rights (1948), the Treaties of Rome (1957), the Dalai Lama in India (1959), Sharpeville (1960), the coup in Brazil (1964), the dollar and gold (1971), Portugal after its revolution (1975), Argentina's junta (1976), South Africa after Soweto (1977) and the Khmer Rouge (1978).
- **Causes and effects:** China attacks Vietnam in 1979 only if Vietnam marched into Cambodia. Black Wednesday and the Greek crisis of the euro need the Common Market of 1957; without it `own_money_2010` takes their place in 2010.
- **Encyclopedia:** ten new entries. The 167 older ones were read again for the rule that crimes and victims are named alike for everyone; 54 say more now.
- **A rare living event** (`bill_for_the_missiles`) came up in about 2 of 100 random games, and now in about 10.
- **Known limits:** the wars of 1979 and the crisis of 1992 have no counterpart of their own when they do not come. Several topics of the table are still open (Iran 1963, Spain after Franco, the Six and Britain).

**0.36.0 as built**

- **Twelve new events of history**, seven of them decided outside Washington: Mexico's debts (1982), the famine in Ethiopia (1984), Bhopal (1985), the ozone layer (1987), Panama (1989), the common currency of Europe (1991), Algeria's cancelled election (1992), Kyoto (1997), the great Congo war (1998), AIDS in South Africa (2000), Iran's nuclear programme (2003) and Mumbai (2008).
- **Two counterparts that 0.35.0 had left open:** `boats_1979` comes where China has no reason of Cambodia to attack Vietnam, `pound_alone_1992` where there is no common market.
- **Causes and effects:** the Greek crisis of 2010 needs the common currency agreed on in 1991; Copenhagen no longer takes for granted how Kyoto went; Algeria's government follows the decision of 1992.
- **Encyclopedia:** eight new entries.
- **Known limits:** Bhopal has only Wikipedia as a source that could be opened. Burma, Sri Lanka, Venezuela, Namibia and the enlargement of the EU are still open.

Later, as the owner likes: aims for a country and more playable countries (plan 13), answers of their own for important moments.

## Risks

- **Too much to read.** Context is short, and what goes deeper opens on request.
- **Short texts simplify.** Two independent readers compare each with the event and its sources, with an eye on "No tilt": who began, who suffered, how many died.
- **New events of history move history's own path.** Values and later phase starts are derived again, and saves of the last release are tested, as in every release.
