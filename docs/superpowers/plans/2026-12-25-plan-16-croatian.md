# Plan 16: GeoSim in Croatian

The owner asked on 25 December 2026: "can you implement croatian translation".

## How it works

- The app's own words are in `projects/app/src/app/i18n/` (`en.ts` gives the shape, `hr.ts` follows it). The language is chosen on the start
  screen or in the settings, also in the middle of a game.
- The texts of the game are in `content/translations/hr/`; the tools build `content.hr.json` from them (see `content/README.md`).
- What the engine says by itself (news on the map, answers to other countries) has a version per language next to the English one.
- The world keeps its values in English (kinds of government, ids); only what is shown is translated. The same decisions lead to the same
  world in both languages, and a test checks it.

## Batches

| Batch | Contents | State |
|---|---|---|
| 0.41.0 | the app, all names, the living events, phase 1 with its encyclopedia entries and report sentences | done |
| next | phases 2 to 8, each with its encyclopedia entries, report sentences and epilogues | open |

About 1.3 million characters of English are left. Each batch: `todo`, translate, `add`, `npm run content:check`, play it once in the browser.

## Rules for the translation

- Standard Croatian, short sentences, present tense for what the player reads now. Translate the sense, not the word order.
- The player is "ti", in forms that do not tell a man from a woman: "Tvoja odluka", not "Izabrao si".
- Options are commands: "Zadrži", "Pošalji", "Odbij".
- Living events: a country can be of any gender or plural. Use the cases (`{country:g}`, `{capital:d}`; g, d, a, i) and no verb in the past tense or
  adjective that would have to agree with it ("vlada {country:g}", "zemlja").
- Dates: "u lipnju 1948.", "24. lipnja 1948."; numbers: 6000, 25.000, 2,3 milijuna, 17 posto; quotation marks „…”.
- No sentence of a short text (`/short`) ends with a number: the app cuts these texts by sentences. Write "1948. godine" there.
- Sources stay in their own language.
- Names: Josif Staljin, Nikita Hruščov, Vjačeslav Molotov, Lavrentij Berija, Andrej Gromiko, Ho Ši Min, Bao Dai, Vo Nguyen Giap, Mao Zedong,
  Chiang Kai-shek, Zhou Enlai, Kim Il Sung, Peking, Kijev. Names in the Latin alphabet stay as they are.
- Terms: Hladni rat, Vijeće sigurnosti, State Department, državni tajnik, Kongres, obuzdavanje, Istočni blok, interesna sfera, nagađanje
  (speculative), "U ovome svijetu nagađanje." (speculative in this world), "Tako je postupio …" (this is what … did), "Ovo je izmišljena inačica
  događaja." (this is a speculative variant).
- Encyclopedia names: list the forms that occur in the texts. "Staljin~" stands for the word with any ending of up to three letters.
