# Plan 13: Play as a country

**Asked for by the owner on 2026-12-24:** "the roles idea is not bad, a player could play as a specific country". Shorter games are not wanted; this replaces that proposal of plan 12.

**Status:** 0.32.0 approved by the owner on 2026-12-24; 0.32.0 is released. On 2026-12-25 the owner chose the Soviet Union as the next country: see plan 15, which replaces the releases below from 0.33.0 on. Baseline: `main` at content 0.31.0, 389 events.

## Where the game stands (measured on 0.31.0)

Today the player decides for whichever country an event is about, about 200 times in a whole game. Decisions per game, by country (96 simulated games with 60 per cent of history's choices), and along history by phase (1945–49, 1950–55, 1956–62, 1963–72, 1973–79, 1980–91, 1992–2001, 2002–2011):

| Country | Per game | Along history, by phase |
|---|---|---|
| United States | 98 | 12, 11, 13, 16, 17, 10, 14, 18 |
| Soviet Union / Russia | 27 | 1, 3, 6, 2, 1, 9, 5, 0 |
| United Kingdom | 10 | 2, 2, 3, 0, 0, 1, 2, 1 |
| France | 9 | 2, 4, 2, 1, 0, 0, 0, 0 |
| China | 6 | 0, 1, 2, 1, 2, 1, 0, 1 |
| India, Germany, Yugoslavia, Israel | about 4 each | |
| All others | 3 or fewer | |

So the United States can be played at once. The Soviet Union has long gaps, and every other country needs a story of its own first.

## How

### 1. Choosing a country
- At the start of a game: "Decide for everyone" (as today, and still the default) or one country.
- Playable is only a country with at least five decisions of its own in every phase. The others are shown with "not yet".

### 2. The others decide for themselves
- Events of other countries are decided by the game. The player reads what happened as a short report, several at a time, and can open each one with everything it teaches: background, the options that country had, what happened in history, the sources. **Nothing that can be learned today gets lost.**
- **How the game decides:** history's option as long as the reasons for it still exist in the player's world. The further the world has moved from history, the more the other options count: how a country stands with the others, how strong and how stable it is. The same world always gives the same answer, so saves and the replay of a game keep working.
- **No tilt:** the rule knows no good and bad countries and no preferred outcome. A test counts over many games how often each side threatens, fights and gives way.
- A decision of another country is stored in the save like one of the player's own, with a mark. Old saves are not affected.

### 3. Something to aim for
- At the start the player picks two or three aims from a list for the country and the period, for example "No war on our own soil", "More allies than the other side", "Out of the colonies without a war", "Hold the Union together". Opposite aims stand side by side, and none is called the right one.
- The report at the end of a phase says for each aim how it stands and which decisions led there. No points and no marks for morality.
- Aims are optional and can also be used when deciding for everyone.

### 4. Answers instead of commentary
- With one country the player sees only their own side. Events of the other side that concern the country need an answer. Where an event of another country hits the player's, a decision is added: protest, help, answer in kind, or let it pass.

## Releases

| Version | Content |
|---|---|
| **0.32.0** | Choose a country, the others decide for themselves; playable: the United States |
| **0.33.0** | Aims for a country and a period, and what the report says about them |
| **0.34.0** | The Soviet Union 1945–1972: about 14 new events of history and of changed worlds |
| **0.35.0** | The Soviet Union and Russia 1973–2011: about 13 new events; playable from 1945 to 2011 |
| **0.36.0** and later | One more country at a time. Suggested: the United Kingdom (about 30 new events), then China or India. The owner decides the order |

**0.32.0 as built**

- **The start screen asks who the player decides for:** every country (as before) or the United States. A continued world and a repeated phase keep the country, and the save list names it. `playable` in `content/countries.yaml` marks such a country; `content:check` demands five decisions of history in every phase.
- **"Meanwhile in the world":** up to five decisions of other countries on one page, each with what else could have been done, what really happened and the sources (`reports-panel.ts`).
- **Answers** (section 4) came along with it. Where a decision clearly changes the relations with the player's country, or starts a war, the player can let it pass, offer talks, protest or cut trade; after a friendly one, help or keep a distance. The answer stands in the save (`answer:…`, `answers.ts`).
- **The rule** (`others.ts`) compares what an option means for the country here and at the same moment of history. On history's path the others do exactly what they did: 97 of 97 decisions. In worlds of a player who decides at random they do something else in 20 per cent of the cases in the first years and in up to half of them later; with 80 per cent of history's choices, 2 per cent at first and about a third later.
- **No tilt, measured over 459 games of a player who decides at random:** where the others depart from history or face an event that history never had, they choose force 396 times; drawn by lot it would be about 464. Western countries are at 233 of 233, countries outside the blocs at 163 of 231, because they avoid ruinous wars; no event offers the Eastern ones such a choice. Tension rises by about as much as by lot on every side. Two earlier versions were clearly too peaceful in events that history never had.
- **Saves:** 91 whole games with answers were rebuilt exactly from their saves (before the last change of the rule, which does not touch saves: they hold what was decided).
- **The report** tells the player's decisions from those of the others.

New events follow the rules of the earlier plans: sources, "No tilt", two independent readers with a second reading, simulated games, all tests, saves of the last release, and the owner's word before each pull request.

## Risks

- **The world runs without the player.** With the United States one decides about half of what happens, with the Soviet Union an eighth. Hence reports that can be opened, and answers (point 4).
- **The other countries seem stupid or always the same.** Before the release, simulated games measure how far the world moves from history when only one country is played, and whether big changes elsewhere really get answers.
- **Playing a dictatorship.** The Soviet Union and Russia decide about real crimes. The victims are named as before, the aims never reward them, and an outcome does not become harmless because the player's own side caused it.
- **Many new events.** The Soviet Union alone needs about 27. Hence two releases.
